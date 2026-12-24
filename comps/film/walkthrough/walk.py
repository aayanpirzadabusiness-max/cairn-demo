"""The full walkthrough film. python3 walk.py still g… | python3 walk.py part name f0 f1   (film seconds g, 30 a second, 2560x1440)"""
import sys,os,json,math,subprocess,time; sys.path.insert(0,'/tmp/w/vid/mk'); sys.path.insert(0,'/tmp/w/vid/b')
import numpy as np, cv2; from scipy.interpolate import PchipInterpolator as PC
cv2.setNumThreads(int(os.environ.get('CVT','1'))); O='/tmp/w/walk/'; V='/tmp/w/vid/'; W,H=2560,1440; S=W/1920; FPS=30; FP=3000.*S; SHUT=.6/30
so=lambda x:(lambda q:q*q*(3-2*q))(min(1.,max(0.,x))); cl=lambda x:min(1.,max(0.,x)); out3=lambda k:1-(1-cl(k))**3
from tour import rr,rot
# ---------------------------------------------------------------- the devices
class Dev:
    def __init__(s,sw,sh,bz,rad,th,inner):
        s.sw,s.sh,s.bz,s.th,s.rad=sw,sh,bz,th,rad; s.P=6; s.bw,s.bh=sw+2*bz,sh+2*bz; D=3; P=s.P*D; m=np.pad(rr(s.bw,s.bh,rad,D),P); h,w=m.shape; mf=m.astype(np.float32)/255
        b=np.zeros((h,w,3),np.float32); b[:]=(9,8,8); k=np.ones((3,3),np.uint8); e=np.clip(mf-cv2.erode(m,k,iterations=5)/255.,0,1); e2=np.clip(mf-cv2.erode(m,k,iterations=3)/255.,0,1); yy=np.linspace(1,0,h,dtype=np.float32)[:,None]; b+=e[...,None]*np.array((44,41,39),np.float32)*(.35+.65*yy[...,None])+e2[...,None]*np.array((128,122,116),np.float32)*(.45+.75*yy[...,None])
        s.full=np.dstack([np.clip(b*mf[...,None],0,255),m]).astype(np.uint8); s.scr=rr(sw,sh,inner,D); s.lv={}; s.pad=280; s.blur=cv2.GaussianBlur(np.pad(rr(s.bw,s.bh,rad,.25),140),(0,0),14); a=[]; r=rad
        for cx,cy,t0 in((s.bw/2-r,-s.bh/2+r,-90),(s.bw/2-r,s.bh/2-r,0),(-s.bw/2+r,s.bh/2-r,90),(-s.bw/2+r,-s.bh/2+r,180)): a+=[(cx+r*math.cos(math.radians(t0+q)),cy+r*math.sin(math.radians(t0+q)),0) for q in range(0,91,9)]
        s.line=np.array(a)
        hh,ww=int(s.bh/8),int(s.bw/8); y,x=np.mgrid[0:hh,0:ww].astype(np.float32); s.sheen=(np.clip(1-np.abs((x-.62*ww+.55*(y-hh/2))/(.34*ww)),0,1)**1.6*np.clip(1-y/hh*.8,0,1)*255).astype(np.uint8)
    def level(s,q):
        if q not in s.lv:
            f=q/3; b=s.full if q==3 else cv2.resize(s.full,None,fx=f,fy=f,interpolation=cv2.INTER_AREA); m=s.scr if q==3 else cv2.resize(s.scr,(int(round(s.sw*q)),int(round(s.sh*q))),interpolation=cv2.INTER_AREA); s.lv[q]=(b,cv2.merge([m,m,m]),int(round((s.P+s.bz)*q)))
        return s.lv[q]
    def tex(s,img,q):
        """the whole device face, screen in place, premultiplied"""
        b,m,o=s.level(q); h,w=m.shape[:2]
        if img.shape[1]!=w or img.shape[0]!=h: img=cv2.resize(img,(w,h),interpolation=cv2.INTER_AREA if img.shape[1]>w else cv2.INTER_CUBIC)
        t=b.copy(); r=t[o:o+h,o:o+w]; r[...,:3]=cv2.add(cv2.multiply(img,m,scale=1/255.),cv2.multiply(r[...,:3].copy(),255-m,scale=1/255.)); return t
TAB=Dev(1440,900,27,48,17,24); PHO=Dev(390,844,11,64,17,54); PX=2400.  # the phone stands to the right of the tablet
def cam(c,W=W,H=H,S=S):
    M=rot(c[3],c[4],c[5]); L=np.array([c[0]-720,c[1]-450,0.]); fp=3000.*S
    def f(P): q=(np.asarray(P,float)-L)@M.T*(c[2]*S); k=fp/(fp+q[...,2]); return np.stack([c[6]*S+q[...,0]*k,c[7]*S+q[...,1]*k],-1)
    return f
def quad(d,f,pl,pad=None,z=0):
    x,y,z0,sc,ry,rz=pl; g=d.P if pad is None else pad; w,h=d.bw/2+g,d.bh/2+g; P=np.array([[-w,-h,0],[w,-h,0],[w,h,0],[-w,h,0]],float)*sc; return f(P@rot(0,ry,rz).T+np.array([x,y,z0+z*sc]))
def squad(d,f,pl): x,y,z0,sc,ry,rz=pl; w,h=d.sw/2,d.sh/2; return f(np.array([[-w,-h,0],[w,-h,0],[w,h,0],[-w,h,0]],float)*sc@rot(0,ry,rz).T+np.array([x,y,z0]))
def wp(t,q,w,h,flags=cv2.INTER_LINEAR): a,b=t.shape[:2]; return cv2.warpPerspective(t,cv2.getPerspectiveTransform(np.array([[0,0],[b,0],[b,a],[0,a]],np.float32)-.5,(q-.5).astype(np.float32)),(w,h),flags=flags,borderMode=cv2.BORDER_CONSTANT,borderValue=0)
# ---------------------------------------------------------------- the camera (1920 wide figures)
R=lambda ry,rx=4,rz=0,z=.78,dx=0: (720+dx,450,z,rx,ry,rz,1272,548)   # tablet on the right, words on the left
L=lambda ry,rx=4,rz=0,z=.78,dx=0: (720+dx,450,z,rx,ry,rz,650,548)    # tablet on the left, words on the right
X=lambda x,y,z,rx=2,ry=5,rz=0,fx=960,fy=540: (x,y,z,rx,ry,rz,fx,fy)  # close up
Pw=lambda ry,rx=3,z=1.04: (720+PX,450,z,rx,ry,0,1310,546)
Pc=lambda x,y,z,rx=2,ry=5,rz=0: (720+PX+x-195,450+y-422,z,rx,ry,rz,1230,540)
K=[(4.45,*X(720,442,1.36,0,0)),(5.15,*X(724,443,1.37,.3,.5)),(5.85,*X(722,410,1.46,3,5)),(7.05,*X(712,404,1.53,2,2)),(7.75,*R(-17,6,.7)),(10.65,*R(-9,3,0,.80)),
 (11.25,*X(545,362,1.82,3,6)),(13.70,*X(556,368,1.89,2,3)),(14.42,*L(17,6,-.7)),(17.55,*L(9,3,0,.80)),
 (18.15,*X(775,385,1.31,3,-6)),(20.95,*X(782,378,1.36,2,-3)),(21.75,*X(700,430,1.22,4,5,.4)),(24.25,*X(712,450,1.27,3,2)),
 (24.95,*R(-17,6,.7)),(28.2,*R(-9,3,0,.80)),(28.85,*X(600,430,1.88,3,7)),(31.15,*X(630,450,1.98,2,4)),
 (31.75,*X(1235,300,1.98,3,-6)),(34.35,*X(1242,318,2.04,2,-3)),(34.95,*X(1170,640,1.98,2,5)),(39.15,*X(1180,655,2.05,2,2)),
 (39.85,*L(17,6,-.7)),(42.75,*L(9,3,0,.80)),(43.4,*X(900,430,1.36,4,-5,.3)),(45.35,*X(900,450,1.38,3,-2)),(45.95,*X(880,560,1.86,2,5)),(48.95,*X(890,570,1.92,2,2)),
 (49.6,*R(-17,6,.7)),(53.2,*R(-9,3,0,.80)),(53.8,*X(780,420,1.30,3,6)),(57.75,*X(800,425,1.35,2,2)),(58.55,*X(700,460,1.28,4,-5)),(59.7,*X(692,430,1.40,3,-3)),(61.95,*X(700,425,1.46,2,-1)),(62.9,*X(1165,330,1.86,3,5)),(64.75,*X(1172,336,1.92,2,2)),
 (65.5,*L(17,6,-.7)),(68.65,*L(9,3,0,.80)),(69.35,*X(700,560,1.28,4,5)),(73.6,*X(738,572,1.36,2,-1)),(74.2,*X(330,400,1.95,3,6)),(76.95,*X(340,415,2.02,2,3)),
 (77.6,*R(-17,6,.7)),(81.45,*R(-9,3,0,.80)),(82.05,*X(330,430,1.98,3,6)),(84.05,*X(340,440,2.03,2,3)),(84.75,*X(690,450,1.72,3,-6)),(87.15,*X(880,500,1.78,2,-3)),(87.75,*X(1095,470,1.58,3,5)),(91.55,*X(1105,476,1.66,2,2)),
 (92.25,*Pw(-20,6)),(96.65,*Pw(-9,3,1.07)),(97.3,*Pc(195,428,1.72,3,9)),(100.2,*Pc(195,440,1.77,2,4)),(100.85,*Pc(200,470,1.86,3,-8)),(103.2,*Pc(200,480,1.92,2,-4)),(103.95,*Pc(195,215,1.92,3,8)),(107.3,*Pc(195,225,1.99,2,3)),
 (108.1,*L(17,6,-.7)),(110.55,*L(10,3,0,.80)),(111.15,*X(700,315,1.40,3,5)),(113.1,*X(770,330,1.45,2,1)),
 (113.75,*R(-17,6,.7)),(116.95,*R(-9,3,0,.80)),(117.75,*X(740,380,1.36,4,6)),(120.8,*X(760,372,1.41,2,1)),(121.7,*X(700,440,1.22,4,-4)),(125.65,*X(740,450,1.30,2,0)),
 (126.4,720,450,.70,6,-13,.5,900,500),(131.6,720,450,.735,3,-5,0,900,500)]
K=np.array(K,float); IP=[PC(K[:,0],np.log(K[:,i]) if i==3 else K[:,i]) for i in range(1,9)]
def C(g): c=[float(f(g)) for f in IP]; c[2]=math.exp(c[2]); return c
# ---------------------------------------------------------------- what is on each screen: (from, to, scene, local time)
TSC=[(0,24.62,'over',lambda g:g-1.45),(24.62,39.52,'portal',lambda g:g-24.9),(39.52,49.27,'report',lambda g:max(g-39.8,.2)),(49.27,65.2,'savings',lambda g:max(g-49.4,.4)),(65.2,77.27,'map',lambda g:g-65.4),(77.27,95,'dispatch',lambda g:g-77.6),(95,113.42,'clients',lambda g:max(g-108.1,.35)),(113.42,126.05,'perf',lambda g:max(g-113.7,.3)),(126.05,999,'over',lambda g:g-121.6)]
PSC=[(0,100.52,'phone1',lambda g:g-92.6),(100.52,112,'phone2',lambda g:g-100.4),(112,999,'endp',lambda g:g-126)]
MAPS={}; IMG={}
def shot(sc,t,small):
    if sc not in MAPS: d='scr' if os.path.exists(f'{O}scr/{sc}/map.json') else 'tst'; MAPS[sc]=(d,json.load(open(f'{O}{d}/{sc}/map.json')))
    d,m=MAPS[sc]; small=small and d=='scr'; p=f'{O}{d}/{sc}/{m[int(np.clip(math.floor(t*30+.5+1e-4),0,len(m)-1))]}.jpg'; k=(sc,small)
    if IMG.get(k,(0,0))[0]!=p: IMG[k]=(p,cv2.imread(p,cv2.IMREAD_REDUCED_COLOR_2 if small else cv2.IMREAD_COLOR))
    return IMG[k][1]
def screen(T,g,q):
    small=q<=1.5; i=[n for n,a in enumerate(T) if a[0]<=g<a[1]][0]; a=T[i]; im=shot(a[2],a[3](g),small)
    if i+1<len(T) and a[1]-g<.10: b=T[i+1]; j=shot(b[2],b[3](g),small); j=j if j.shape==im.shape else cv2.resize(j,im.shape[1::-1]); k=.5-.5*(a[1]-g)/.10; im=cv2.addWeighted(im,1-k,j,k,0)
    if i>0 and g-a[0]<.10: b=T[i-1]; j=shot(b[2],b[3](g),small); j=j if j.shape==im.shape else cv2.resize(j,im.shape[1::-1]); k=.5+.5*(g-a[0])/.10; im=cv2.addWeighted(im,k,j,1-k,0)
    return im
# ---------------------------------------------------------------- the studio, lit and dark
def studio(lo,hi,glow=None,seed=0):
    yy,xx=np.mgrid[0:H,0:W].astype(np.float32); r=np.sqrt(((xx-W*.5)/(W*.62))**2+((yy-H*.42)/(H*.85))**2); k=np.clip(1-r,0,1)**1.2; g=np.array(lo,np.float32)+(np.array(hi,np.float32)-np.array(lo,np.float32))*k[...,None]; g*=(1.06-.26*(yy/H))[...,None]
    if glow: q=np.exp(-(((xx-W*glow[0])/(W*glow[2]))**2+((yy-H*glow[1])/(H*glow[3]))**2)); g+=q[...,None]*np.array(glow[4],np.float32)
    g*=(1-.20*np.clip(r-.55,0,1.2)**1.5)[...,None]; return [np.clip(g+np.random.default_rng(seed+i).normal(0,1.0,(H,W,1)).astype(np.float32),0,255).astype(np.uint8) for i in range(1)]
BG=None
def lights(g): return so((g-65.0)/1.3)*(1-so((g-107.35)/1.2))
def back(g,n):
    global BG
    if BG is None: BG=(studio((74,66,58),(146,135,124)),studio((17,14,13),(44,37,33),(.52,1.0,.50,.55,(16,10,58)),9))
    k=lights(g); a,b=BG[0][0],BG[1][0]; return a.copy() if k<=0 else b.copy() if k>=1 else cv2.addWeighted(a,1-k,b,k,0)
yy,xx=np.mgrid[0:H,0:W].astype(np.float32); VG=cv2.merge([(255*(1-.30*np.clip(np.sqrt(((xx-W/2)/(W*.62))**2+((yy-H/2)/(H*.72))**2)-.42,0,1)**1.6)).astype(np.uint8)]*3); del yy,xx
# ---------------------------------------------------------------- words
def plate(n): p=cv2.imread(f'{O}pl/{n}.png',-1).astype(np.float32); p[...,:3]*=p[...,3:]/255; return p
PL={}
def put(im,p,x,y,o=1.,blur=0.):
    """a premultiplied plate at x,y (output pixels, part pixels allowed)"""
    if o<=.003: return
    if blur>.25: p=cv2.GaussianBlur(cv2.copyMakeBorder(p,40,40,40,40,cv2.BORDER_CONSTANT),(0,0),blur); x-=40; y-=40
    h,w=p.shape[:2]; ix,iy=int(math.floor(x)),int(math.floor(y)); fx,fy=x-ix,y-iy
    if fx or fy: p=cv2.warpAffine(p,np.float32([[1,0,fx],[0,1,fy]]),(w+1,h+1)); h+=1; w+=1
    x0,y0,x1,y1=max(ix,0),max(iy,0),min(ix+w,W),min(iy+h,H)
    if x1<=x0 or y1<=y0: return
    q=p[y0-iy:y1-iy,x0-ix:x1-ix]*o; r=im[y0:y1,x0:x1]; r[:]=np.clip(r*(1-q[...,3:]/255)+q[...,:3],0,255).astype(np.uint8)
WORDS=[(7.55,10.75,0,'l'),(14.3,17.65,1,'r'),(24.8,28.3,2,'l'),(39.7,42.85,3,'r'),(49.45,53.3,4,'l'),(65.75,68.75,5,'r'),(77.45,81.55,6,'l'),(92.1,96.75,7,'l'),(108.0,110.65,8,'r'),(113.6,117.05,9,'l')]
CAPS=json.load(open(O+'caps.json'))
def scrim(p):
    """a soft shade under one caption, only as wide as its words"""
    w=np.where(p[...,3].max(0)>8)[0].max()+64*S; h4,w4=H//4,W//4; y=np.linspace(0,1,h4,dtype=np.float32)[:,None]; x=(np.arange(w4,dtype=np.float32)*4)[None]; v=np.clip((y-.77)/.13,0,1); v=v*v*(3-2*v); u=np.clip((x-w-30*S)/(560*S),0,1); u=1-u*u*(3-2*u); m=cv2.resize(255*(1-.93*v*u),(W,H),interpolation=cv2.INTER_CUBIC); m=np.clip(m+np.random.default_rng(5).normal(0,.7,m.shape),0,255).astype(np.uint8); return cv2.merge([m]*3)
def captions(im,g):
    for i,c in enumerate(CAPS):
        a,b=c[0],c[1]
        if not(a<g<b+.05): continue
        key=f'c{i}'; PL.setdefault(key,plate(key)); u=out3((g-a)/.5); z=so((g-(b-.26))/.26); p=c[3:]==['p']; t=c[3:]==['t']
        if not p:
            if 's'+key not in PL: [PL.pop(k) for k in list(PL) if k[:2]=='sc']; PL['s'+key]=cv2.flip(scrim(PL[key]),-1) if t else scrim(PL[key])
            v=u*(1-z)*(.8 if t else 1); q=PL['s'+key]; b_=slice(0,int(H*.26)) if t else slice(int(H*.74),H); cv2.multiply(im[b_],cv2.addWeighted(q[b_],v,np.full_like(q[b_],255),1-v,0),im[b_],1/255.)
        x0=1920-64-np.where(PL[key][...,3].max(0)>8)[0].max()/S if t else 92 if p else 64
        put(im,PL[key],x0*S+(g-a)*1.6*S*(1 if t else -1),((548-85) if p else 58 if t else 1080-64-62)*S+(1-u)*22*S,u*(1-z),(1-u)*9*S+z*7*S)
def words(im,g):
    for a,b,i,s in WORDS:
        if not(a-.1<g<b+.1): continue
        x0=(92 if s=='l' else 1290)*S; y0=(548-240)*S; leave=so((g-(b-.34))/.34); dr=-(g-a)*2.2*S*(1 if s=='l' else -1)
        for n,(k,d) in enumerate((('a',.10),('b',.20),('s',.42))):
            key=f't{i}{k}'; PL.setdefault(key,plate(key)); u=out3((g-a-d)/.62); put(im,PL[key],x0+dr-leave*50*S,y0+(1-u)*34*S,u*(1-leave)*(1 if k!='s' else .96),(1-u)*13*S+leave*10*S)
        PL.setdefault('logo',plate('logo')); u=out3((g-a-.05)/.6); put(im,PL['logo'],x0+4*S,58*S,u*(1-leave),(1-u)*8*S+leave*8*S)
# ---------------------------------------------------------------- one frame of the studio
TP=(0,0,0,1,0,0)
def pplace(g):
    if g<120: return (PX,0,0,1,0,0)
    k=out3((g-126.25)/1.25); return (640+70*(1-k),86+900*(1-k),-150,1.0,-5+15*(1-k),2.0)
SIDE=((62,57,53),(96,90,84))
def device(im,d,T,g,pf,shade):
    """draws one device with true shutter blur; returns True when its screen covers the whole frame"""
    t0,t1=g-SHUT/2,g+SHUT/2; q0,q1=[squad(d,cam(C(t)),pf(t)) for t in(t0,t1)]; qb=quad(d,cam(C(g)),pf(g),60)
    if qb[:,0].max()<-200 or qb[:,0].min()>W+200 or qb[:,1].min()>H+200 or qb[:,1].max()<-200: return False
    # how far things move while the shutter is open, over the part we can see
    Hm=cv2.getPerspectiveTransform(q0.astype(np.float32),q1.astype(np.float32)); G=np.float32([[[x,y]] for x in(0,W/2,W) for y in(0,H/2,H)]); lo,hi=q0.min(0),q0.max(0); G[...,0]=np.clip(G[...,0],lo[0],hi[0]); G[...,1]=np.clip(G[...,1],lo[1],hi[1]); disp=float(np.abs(cv2.perspectiveTransform(G,Hm)-G).max()); half=disp>26; w,h=(W//2,H//2) if half else (W,H); f=.5 if half else 1.
    s=max(np.linalg.norm(q0[1]-q0[0])/d.sw,np.linalg.norm(q0[3]-q0[0])/d.sh)*f; q=next((v for v in(1.5,2,2.5,3) if v>=s*1.18),3); N=int(np.clip(math.ceil(disp*f/1.05),1,64)); img=screen(TSC if d is TAB else PSC,g,q)
    m=np.float32([[0,0],[W,0],[W,H],[0,H]]); cover=all(cv2.pointPolygonTest((a+(a.mean(0)-a)*.03).astype(np.float32),(float(x),float(y)),False)>0 for a in(q0,q1) for x,y in m); acc=np.zeros((h,w,3 if cover else 4),np.float32); si=np.zeros((h,w,4),np.float32); sh=np.zeros((H//4,W//4),np.float32); ts=[t0+SHUT*(i+.5)/N for i in range(N)]
    if cover:
        if img.shape[1]!=int(d.sw*q): img=cv2.resize(img,(int(d.sw*q),int(d.sh*q)),interpolation=cv2.INTER_AREA if img.shape[1]>d.sw*q else cv2.INTER_CUBIC)
        for t in ts:
            u=wp(img,squad(d,cam(C(t)),pf(t))*f,w,h)
            if N==1: acc=u; break
            cv2.accumulate(u,acc)
    else:
        X_=d.tex(img,q); tilt=False
        for n,t in enumerate(ts):
            c=C(t); fc=cam(c); p=pf(t); u=wp(X_,quad(d,fc,p)*f,w,h)
            if N>1: cv2.accumulate(u,acc)
            else: acc=u
            if n%max(1,N//6)==0: z=wp(d.blur,quad(d,fc,(p[0]+6,p[1]+46,p[2]+44,p[3],p[4]*.6,p[5]),d.pad*2)/4,W//4,H//4); sh+=z.astype(np.float32)
            ln=d.line*p[3]@rot(0,p[4],p[5]).T+np.array([p[0],p[1],p[2]]); a=[fc(ln+np.array([0,0,z*p[3]]))*f for z in(0,d.th*.45,d.th)]
            z=np.zeros((h,w,4),np.uint8)
            for pts,col in((np.vstack([a[0],a[2]]),SIDE[0]),(np.vstack([a[0],a[1]]),SIDE[1])): cv2.fillConvexPoly(z,cv2.convexHull((pts*16).round().astype(np.int32)),(*col,255),cv2.LINE_AA,4)
            if N>1: cv2.accumulate(z,si)
            else: si=z
    if N>1: acc=cv2.convertScaleAbs(acc,alpha=1/N); si=si if cover else cv2.convertScaleAbs(si,alpha=1/N)
    if half: acc=cv2.resize(acc,(W,H),interpolation=cv2.INTER_CUBIC); si=si if cover else cv2.resize(si,(W,H),interpolation=cv2.INTER_LINEAR)
    if cover: im[:]=acc; return True
    sh=cv2.resize(sh/max(1,len(range(0,N,max(1,N//6)))),(W,H),interpolation=cv2.INTER_LINEAR); k=np.clip(255-shade*sh,0,255).astype(np.uint8); cv2.multiply(im,cv2.merge([k,k,k]),im,1/255.)
    for lay in(si,acc): a=255-lay[...,3]; cv2.add(cv2.multiply(im,cv2.merge([a,a,a]),scale=1/255.),lay[...,:3],im)
    c=C(g)
    if c[2]*(1 if d is TAB else .7)<1.6:  # a soft light across the glass
        z=wp(np.roll(d.sheen,int(c[4]*4),1),quad(d,cam(c),pf(g),0)/4,W//4,H//4); z=cv2.resize(z,(W,H),interpolation=cv2.INTER_LINEAR); z=cv2.multiply(z,lay[...,3],scale=1/255.); z=cv2.convertScaleAbs(z,alpha=.030); cv2.add(im,cv2.merge([z,z,z]),im)
    return False
GH=None
def studio_frame(g):
    global GH
    n=int(round(g*30)); im=back(g,n)
    if g>126.1:
        if GH is None: GH=cv2.imread(O+'pl/ghost.png',-1)[...,3]
        c=C(g); k=1+(c[2]-.72)*.5; dx=-c[4]*3.4*S; a=so((g-126.5)/1.0)*.30; z=cv2.warpAffine(GH,np.float32([[k,0,W/2*(1-k)+dx],[0,k,H*.32*(1-k)]]),(W,H)); z=cv2.convertScaleAbs(z,alpha=a); cv2.add(im,cv2.merge([z,z,z]),im)
    dk=lights(g); cov=device(im,TAB,None,g,lambda t:TP,.62+.2*dk)
    if not cov and(90<g<110 or g>126.2): device(im,PHO,None,g,pplace,.58+.2*dk)
    z=C(g)[2]*(1 if g<91.5 or g>108 else .75)
    if z>1.1: v=cl((z-1.1)/.3); im=cv2.multiply(im,VG if v>=1 else cv2.addWeighted(VG,v,np.full_like(VG,255),1-v,0),scale=1/255.)
    if os.environ.get('CLEAN'): return im if g<=130.75 else cv2.convertScaleAbs(im,alpha=1-so((g-130.75)/.75))
    captions(im,g); words(im,g)
    if g>126:
        PL.setdefault('line',plate('line')); u=out3((g-127.5)/.7); put(im,PL['line'],460*S,(1080-128)*S+(1-u)*24*S,u,(1-u)*10*S)
    if g>130.75: k=1-so((g-130.75)/.75); im=cv2.convertScaleAbs(im,alpha=k)
    return im
def endcard(g):
    im=np.zeros((H,W,3),np.uint8); x,y=W/2,H*.455; off=1-so((g-135.9)/.5)
    for n,cy,a,d,o in(('end',y,131.75,.7,1),('tag',y+150*S,132.35,.7,.94),('web',H-118*S,132.95,.7,.72),('note',H-76*S,132.95,.7,.72)):
        PL.setdefault(n,plate(n)); p=PL[n]; u=out3((g-a)/d); put(im,p,x-p.shape[1]/2,cy-p.shape[0]/2+(1-u)*18*S,u*off*o,(1-u)*9*S)
    return im
def frame(g):
    if g<4.45-1e-6:
        global LAP
        if 'LAP' not in globals(): sys.modules['walk']=sys.modules['__main__'] if 'walk' not in sys.modules else sys.modules['walk']; from laptop import Lap; LAP=Lap()
        a=LAP.frame(g); return a if g<4.27 else cv2.addWeighted(a,1-(g-4.27)/.18,studio_frame(g),(g-4.27)/.18,0)
    return studio_frame(g) if g<131.5 else endcard(g)
if __name__=='__main__':
    if sys.argv[1]=='still':
        for a in sys.argv[2:]: t=time.time(); im=frame(float(a)); t=time.time()-t; cv2.imwrite(f'{O}st/{float(a):07.2f}.jpg',im,[1,92]); print(a,round(t,2),'s')
    else:
        name,a,b=sys.argv[2],int(sys.argv[3]),int(sys.argv[4]); tmp=f'{O}out/{name}.tmp.mp4'; ff=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s',f'{W}x{H}','-r','30','-i','-','-vf','scale=out_color_matrix=bt709:out_range=tv','-c:v','libx264','-preset',os.environ.get('PRE','medium'),'-crf',os.environ.get('CRF','18'),'-g','60','-pix_fmt','yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-r','30','-threads','2',tmp],stdin=subprocess.PIPE); t0=time.time()
        for f in range(a,b):
            ff.stdin.write(frame(f/30).tobytes())
            if (f-a)%60==59: print(name,f,'of',b,round((time.time()-t0)/(f-a+1),2),'s a frame',flush=True)
        ff.stdin.close(); assert ff.wait()==0; os.rename(tmp,f'{O}out/{name}.mp4'); print(name,'done',round((time.time()-t0)/60,1),'min',flush=True)
