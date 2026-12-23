"""Films the screens on a real-looking tablet: true perspective, thickness, soft shadow, glass, shutter blur. python3 tour.py [v|w] f0 f1 out.mp4  (or: still f out.png)"""
import numpy as np, cv2, json, math, subprocess, sys, os
cv2.setNumThreads(int(os.environ.get("CVT","2"))); R2=math.radians; V='/tmp/w/vid/'
def load(p,flag=cv2.IMREAD_COLOR): return cv2.imread(p,flag)
SW,SH=1440,900; BZ=27; BW,BH=SW+2*BZ,SH+2*BZ; RAD=48; TH=17; D=int(os.environ.get("TD","2"))   # css sizes of the tablet, texture scale
def rr(w,h,r,s=1,ss=4):
    m=np.zeros((int(h*s*ss),int(w*s*ss)),np.uint8); a=int(r*s*ss); H,W=m.shape; cv2.rectangle(m,(a,0),(W-a,H),255,-1); cv2.rectangle(m,(0,a),(W,H-a),255,-1)
    for x,y in((a,a),(W-a-1,a),(a,H-a-1),(W-a-1,H-a-1)): cv2.circle(m,(x,y),a,255,-1)
    return cv2.resize(m,(int(w*s),int(h*s)),interpolation=cv2.INTER_AREA)
class Dev:
    """a slab with a screen: css size of the screen, bezel, corner, thickness; pos/scale/turn in the world (tablet css units)"""
    def __init__(s,sw,sh,bz,rad,th,inner,tone=(20,21,23)):
        s.sw,s.sh,s.bz,s.th=sw,sh,bz,th; s.bw,s.bh=sw+2*bz,sh+2*bz; P=6; s.P=P; s.mask=np.pad(rr(s.bw,s.bh,rad,D),P*D); s.scr=rr(sw,sh,inner,D); w,h=s.bw*D+2*P*D,s.bh*D+2*P*D
        b=np.zeros((h,w,3),np.float32); b[:]=(9,8,8); m=s.mask.astype(np.float32)/255; e=np.clip(m-cv2.erode(m,np.ones((3,3)),iterations=3),0,1); e2=np.clip(m-cv2.erode(m,np.ones((3,3)),iterations=2),0,1); yy=np.linspace(1,0,h)[:,None]; b+=e[...,None]*np.array((44,41,39))*(.35+.65*yy[...,None]); b+=e2[...,None]*np.array((128,122,116))*(.45+.75*yy[...,None]); s.base=b; s.w,s.h=w,h
        s.metal=np.zeros((h,w,3),np.float32); s.metal[:]=(96,90,84); s.metal*=(.55+.75*np.abs(np.linspace(-1,1,w))[None,:,None])
        s.x0=(P+bz)*D; s.sm=(s.scr.astype(np.float32)/255)[...,None]; pad=280; s.pad=pad; sh_=np.pad(rr(s.bw,s.bh,rad,.25).astype(np.float32)/255,pad//2); s.shadow=sh_
    def tex(s,img):
        t=s.base.copy(); H,W=s.sh*D,s.sw*D
        if img.shape[1]!=W: img=cv2.resize(img,(W,H),interpolation=cv2.INTER_AREA if img.shape[1]>W else cv2.INTER_CUBIC)
        q=t[s.x0:s.x0+H,s.x0:s.x0+W]; q[:]=q*(1-s.sm)+img.astype(np.float32)*s.sm; return t
def rot(rx,ry,rz):
    a,b,c=map(R2,(rx,ry,rz)); X=np.array([[1,0,0],[0,math.cos(a),-math.sin(a)],[0,math.sin(a),math.cos(a)]]); Y=np.array([[math.cos(b),0,math.sin(b)],[0,1,0],[-math.sin(b),0,math.cos(b)]]); Z=np.array([[math.cos(c),-math.sin(c),0],[math.sin(c),math.cos(c),0],[0,0,1]]); return Z@X@Y
F=3000.0
def cam(c,W,H):
    """world css point -> frame pixel. c: look x, look y, zoom, rx, ry, rz, frame x, frame y"""
    M=rot(c[3],c[4],c[5]); L=np.array([c[0]-SW/2,c[1]-SH/2,0])
    def f(P):
        q=(np.asarray(P,float)-L)@M.T*c[2]; k=F/(F+q[...,2]); return np.stack([c[6]+q[...,0]*k,c[7]+q[...,1]*k],-1)
    return f
def quad(dev,f,place,z=0,grow=0,pad=None):
    """corners of the device texture in the frame"""
    x,y,z0,sc,ry,rz=place; w,h=(dev.bw/2+dev.P+grow),(dev.bh/2+dev.P+grow)
    if pad is not None: w,h=dev.bw/2+pad,dev.bh/2+pad
    P=np.array([[-w,-h,0],[w,-h,0],[w,h,0],[-w,h,0]],float)*sc; P=P@rot(0,ry,rz).T+np.array([x,y,z0+z*sc]); return f(P)
def warp(t,q,W,H,inter=cv2.INTER_LINEAR,ox=0,oy=0):
    h,w=t.shape[:2]; M=cv2.getPerspectiveTransform(np.array([[0,0],[w,0],[w,h],[0,h]],np.float32)-.5,(q-.5).astype(np.float32)); return cv2.warpPerspective(t,M,(W,H),flags=inter,borderMode=cv2.BORDER_CONSTANT,borderValue=0)
def lev(t,q):
    """shrink the texture first so fine text stays clean"""
    s=max(np.linalg.norm(q[1]-q[0])/t.shape[1],np.linalg.norm(q[3]-q[0])/t.shape[0])
    if s<.9: k=max(s*1.35,.12); k=min(k,1); return cv2.resize(t,None,fx=k,fy=k,interpolation=cv2.INTER_AREA) if k<.97 else t
    return t
from scipy.interpolate import PchipInterpolator as PC
KV=[ # t, look x, look y, zoom, tilt x, tilt y, roll, frame x, frame y
 (2.6,640,440,2.9,0,0,0,540,960),(2.95,640,440,2.88,0,0,0,540,960),(4.25,722,450,.668,6,-9,.6,540,925),(5.45,735,450,.690,3.5,-4,0,540,925),(5.75,745,452,.70,3.5,-3,0,540,925),(6.55,985,505,1.40,5,8,-1,560,930),(6.80,1000,505,1.45,5,8,-1,560,930),(7.22,1229,332,2.32,2,5,0,540,880),(8.35,1230,352,2.37,2,4,0,540,880),(9.25,566,545,1.125,5,-6,.5,540,930),(10.15,585,548,1.145,4,-2,0,540,930),(10.72,1226,715,2.22,2,6,0,540,960),(11.65,1230,700,2.26,2,5,0,540,960),(13.0,588,468,.98,5,-8,.6,540,925),(14.75,630,478,1.06,4,-3,0,540,925),(15.7,1212,330,2.06,2,6,0,540,900),(17.0,1222,352,2.10,2,4,0,540,900),(18.5,735,455,.655,5,-7,.5,540,905),(20.6,735,455,.672,3,-3,0,540,905)]
KW=[(2.6,640,440,2.0,0,0,0,960,540),(2.95,640,440,1.98,0,0,0,960,540),(4.25,720,450,.92,7,-12,.6,960,540),(5.45,720,450,.95,4,-6,0,960,540),(5.75,725,452,.96,4,-5,0,960,540),(6.55,930,500,1.42,5,9,-1,960,540),(6.80,940,500,1.45,5,8,-1,960,540),(7.22,1120,330,1.98,3,6,0,960,520),(8.35,1125,345,2.0,3,5,0,960,520),(9.25,720,480,1.12,5,-7,.6,960,540),(10.15,735,482,1.15,4,-1,0,960,540),(10.72,1110,650,1.90,3,7,0,960,540),(11.65,1115,640,1.93,3,5,0,960,540),(13.0,680,468,1.14,5,-9,.6,960,540),(14.75,710,472,1.18,4,-3,0,960,540),(15.7,1080,360,1.80,3,7,0,960,540),(17.0,1090,372,1.83,3,5,0,960,540),(18.5,720,455,.90,6,-9,.5,900,540),(20.6,720,455,.92,3,-4,0,900,540)]
class Film:
    def __init__(s,wide=False):
        s.wide=wide; s.W,s.H=(1920,1080) if wide else (1080,1920); K=np.array(KW if wide else KV,float); s.ip=[PC(K[:,0],np.log(K[:,i]) if i==3 else K[:,i]) for i in range(1,9)]
        s.tab=Dev(SW,SH,BZ,RAD,TH,24); s.pho=Dev(390,844,11,64,17,54); W,H=s.W,s.H
        yy,xx=np.mgrid[0:H,0:W].astype(np.float32); gx,gy=(W*.5,H*.42); r=np.sqrt(((xx-gx)/(W*(.62 if wide else .95)))**2+((yy-gy)/(H*(.85 if wide else .52)))**2); k=np.clip(1-r,0,1)**1.2; lo,hi=np.array((101,91,82),np.float32),np.array((176,166,156),np.float32); g=lo+(hi-lo)*k[...,None]; g*=(1.06-.26*(yy/H))[...,None]; s.bg=g
        L=load(V+('gw.png' if wide else 'gv.png'),-1).astype(np.float32)[...,3]/255; s.gh=L; s.logo=load(V+'lrw.png',-1).astype(np.float32); s.cap=load(V+('capw.png' if wide else 'capv.png'),-1).astype(np.float32)
        s.noise=[np.random.default_rng(i).normal(0,1,(H,W,1)).astype(np.float32) for i in range(6)]; s.vig=(1-.20*np.clip(r-.55,0,1.2)**1.5)[...,None]; s.phimg=load(V+'set/phone.png')
        h,w=s.tab.h//8,s.tab.w//8; y,x=np.mgrid[0:h,0:w].astype(np.float32); s.sheen=np.clip(1-np.abs((x-.62*w+.55*(y-h/2))/(.34*w)),0,1)**1.6*np.clip(1-y/h*.8,0,1)
    def C(s,t): c=[f(t) for f in s.ip]; c[2]=math.exp(c[2]); return [float(x) for x in c]
    def phone(s,t):
        k=np.clip((t-17.75)/1.15,0,1); k=1-(1-k)**3; y1,x1=((SH/2-118),470) if not s.wide else (30,838); return (x1+60*(1-k),y1+760*(1-k),-95,(.86 if not s.wide else 1.02),-6+14*(1-k),2.2) if k>0 else None
    def frame(s,scr,t,dt=.6/30):
        W,H=s.W,s.H; c0,c1=s.C(t-dt/2),s.C(t+dt/2); q0,q1=[quad(s.tab,cam(c,W,H),(0,0,0,1,0,0)) for c in(c0,c1)]; inside=lambda q:np.clip(q,[-200,-200],[W+200,H+200]); ce=[cam(c,W,H)(np.array([[c0[0]-SW/2+a/c0[2],c0[1]-SH/2+b/c0[2],0] for a in(-W/2,W/2) for b in(-H/2,H/2)])) for c in(c0,c1)]; disp=np.abs(ce[1]-ce[0]).max(); ph=[s.phone(t-dt/2),s.phone(t+dt/2)]
        if ph[1]: disp=max(disp,abs(ph[1][1]-(ph[0] or (0,ph[1][1]+30))[1])*c0[2])
        N=int(np.clip(math.ceil(disp/1.9),1,40)); T=np.clip(s.tab.tex(scr),0,255).astype(np.uint8); T=lev(T,q0); m=lev(s.tab.mask,q0); acc=np.zeros((H,W,3),np.float32)
        if ph[1]: P=np.clip(s.pho.tex(s.phimg),0,255).astype(np.uint8); qq=quad(s.pho,cam(c0,W,H),ph[1]); P=lev(P,qq); pm=lev(s.pho.mask,qq)
        for i in range(N):
            tt=t-dt/2+dt*(i+.5)/N; c=s.C(tt); f=cam(c,W,H); z=c[2]/(.95 if s.wide else .68); im=s.bg.copy()
            ga=np.clip((1.62-z)/.5,0,1)*np.clip((tt-3.2)/.9,0,1)
            if ga>0:
                k=1+(z-1)*.35; dx=-(c[4])*3.2; M=np.array([[k,0,W/2*(1-k)+dx],[0,k,H*.32*(1-k)]],np.float32); g=cv2.warpAffine(s.gh,M,(W,H)); im+=(g*ga)[...,None]*62
            def body(dev,place,tx,mk,shade,off):
                nonlocal im
                # soft shadow on the wall behind
                sq=quad(dev,f,(place[0]+off[0],place[1]+off[1],place[2]+off[2],place[3],0,0),0,0,dev.pad*2)/4; w4,h4=W//4,H//4; sh=warp(dev.blur,sq,w4,h4); sh=cv2.resize(sh,(W,H)); im*=(1-shade*np.clip(sh,0,1))[...,None]
                if abs(c[3])+abs(c[4])+abs(place[4])>.4 and c[2]<1.9:
                    for j in range(4,0,-1): a=warp(mk,quad(dev,f,place,dev.th*j/4),W,H).astype(np.float32)[...,None]/255; im=im*(1-a)+dev.side*a*(1.15-.12*j)
                a=warp(mk,quad(dev,f,place),W,H).astype(np.float32)[...,None]/255; q=quad(dev,f,place); u=warp(tx,q,W,H).astype(np.float32); im=im*(1-a)+u*a; return a
            for d in(s.tab,s.pho):
                if not hasattr(d,'blur'): d.blur=cv2.GaussianBlur(d.shadow,(0,0),15 if d is s.tab else 13); d.side=np.array((70,65,60),np.float32)
            am=body(s.tab,(0,0,0,1,0,0),T,m,.62,(6,46,40)); shq=quad(s.tab,f,(0,0,0,1,0,0)); im+=warp(np.roll(s.sheen,int(c[4]*4),1),shq,W,H)[...,None]*(11 if z<2 else 6)*am
            p=s.phone(tt)
            if p: body(s.pho,p,P,pm,.55,(10,34,60))
            acc+=im
        im=acc/N; z=s.C(t)[2]/(.95 if s.wide else .68); o=np.clip((1.42-z)/.32,0,1)*np.clip((t-3.7)/.6,0,1)
        if o>0:
            for L,(x,y) in((s.logo,(72,150) if not s.wide else (64,54)),(s.cap,(72,H-420) if not s.wide else (W-64-s.cap.shape[1],H-54-s.cap.shape[0]))):
                h,w=L.shape[:2]; a=L[...,3:]/255*o; r=im[y:y+h,x:x+w]; r[:]=r*(1-a)+L[...,:3]*a
        im=im*s.vig; im+=s.noise[int(round(t*30))%6]*1.5; return np.clip(im,0,255)
def scrf(t): return load(f'{V}out/scr/{int(round(np.clip(t,0,20.4)*30)):04d}.jpg')
if __name__=='__main__':
    if sys.argv[1]=='still':
        F_=Film('w' in sys.argv[2]); 
        for a in sys.argv[3:]: cv2.imwrite(f'{V}out/tour-{sys.argv[2]}-{a}.jpg',F_.frame(scrf(float(a)),float(a)),[1,90])
