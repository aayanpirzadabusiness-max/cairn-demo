"""The opening: the laptop in the dark workshop, lit by the light its own screen throws, then the push in."""
import walk as w, numpy as np, cv2, json, math; from view import rd,tm
W,H,S=w.W,w.H,w.S; B=w.V+'b/'; END=4.45; GO=2.75
class Lap:
    def __init__(s):
        s.q=np.array(json.load(open(B+'lap-w.json'))['q'],float)*S; s.env=rd(B+'w-env.exr')+rd(B+'w-env2.exr')*1.35; al=rd(B+'w-all.exr'); c=np.stack([rd(B+f'w-c{i:02d}.exr').mean(2) for i in range(12)]); c=np.maximum(np.stack([cv2.GaussianBlur(x,(0,0),2.2) for x in c]),0)+1e-7; c/=c.sum(0); s.r=np.stack([cv2.resize(x,(1920,1080),interpolation=cv2.INTER_CUBIC) for x in c]); s.al=np.minimum(al,14.)
        m=np.zeros((1080,1920),np.uint8); cv2.fillConvexPoly(m,(s.q/S*16).round().astype(np.int32),255,cv2.LINE_AA,4); s.m=m.astype(np.float32)[...,None]/255; s.al=s.al*(1-cv2.dilate(s.m[...,0],np.ones((5,5)))[...,None]); s.boot=cv2.resize(cv2.imread(w.V+'lboot.png'),(2880,1800),interpolation=cv2.INTER_CUBIC); s.scm=rr=w.rr(1440,900,10,2); s.noise=[np.random.default_rng(i).normal(0,1,(H,W,1)).astype(np.float32) for i in range(5)]; s.up=np.array([[S,0,(S-1)/2],[0,S,(S-1)/2],[0,0,1]])
        fr=w.squad(w.TAB,w.cam(w.C(END)),w.TP); s.fr=fr; Hm=cv2.getPerspectiveTransform(np.float32([[0,0],[1440,0],[1440,900],[0,900]]),s.q.astype(np.float32)); a=Hm@np.array([720,442,1]); s.a=a[:2]/a[2]; s.Z1=np.linalg.norm(fr[1]-fr[0])/np.linalg.norm(s.q[1]-s.q[0])
        yy,xx=np.mgrid[0:H,0:W].astype(np.float32); s.vig=(1-.22*np.clip(np.sqrt(((xx-W/2)/(W*.62))**2+((yy-H*.45)/(H*.8))**2)-.5,0,1.2)**1.5)[...,None]
    def content(s,g):
        a=w.cl((g-.62)/.35)*(1-w.cl((g-1.42)/.22)); im=s.boot.astype(np.float32)*a
        if g>1.4: j=w.shot('over',max(g-1.45,0),False); im=im+cv2.resize(j,(2880,1800),interpolation=cv2.INTER_AREA).astype(np.float32)*w.cl((g-1.45)/.35)
        return np.clip(im,0,255)
    def pose(s,g):
        k=w.cl((g-GO)/(END-GO)); e=k*k*k*(k*(6*k-15)+10); d=1+.035*min(1.4,max(0,g/GO)); Z=math.exp(math.log(d)*(1-e)+math.log(s.Z1)*e); hx,hy=2.1*math.sin(g*1.7)+1.4*math.sin(g*2.9+1),2*math.sin(g*1.3+2)+1.2*math.sin(g*3.3); c=s.a*(1-e)+np.array([W/2,H/2])*e+np.array([hx,hy])*(1-e); c=np.array([W/2,H/2])*(1-(1-e)**1.0)+ (s.a+np.array([hx,hy]))*(1-e); ql=c+Z*(s.q-s.a); v=w.so((e-.25)/.75); return Z,c-Z*s.a,ql*(1-v)+s.fr*v,e
    def frame(s,g):
        T=s.content(g); small=cv2.resize(T,(480,300),interpolation=cv2.INTER_AREA)/255; lc=cv2.resize(small**2.2,(4,3),interpolation=cv2.INTER_AREA)[...,::-1].reshape(12,3); room=w.cl((g-.05)/.75)**1.5; img=s.env*(.80*room)+np.einsum('kyx,kc->yxc',s.r,lc.astype(np.float32))*s.al; base=tm(img,1.)[...,::-1].astype(np.float32); refl=tm(s.env*room*.8,1.)[...,::-1].astype(np.float32)*s.m
        dt=w.SHUT; p0,p1=s.pose(g-dt/2),s.pose(g+dt/2); lim=lambda q:np.clip(q,[-400,-400],[W+400,H+400]); disp=max(np.abs(lim(p1[2])-lim(p0[2])).max(),(p1[0]/p0[0]-1)*W/2); N=int(np.clip(math.ceil(disp/1.9),1,44)); sc=np.linalg.norm(p0[2][1]-p0[2][0])/1440; Tu=T.astype(np.uint8); full=None
        if sc>1.7 and g>1.8: Tu=w.shot('over',g-1.45,False); mk=w.rr(1440,900,10,3) if Tu.shape[1]==4320 else s.scm
        else: k=min(1,sc*1.35/2); Tu=cv2.resize(Tu,None,fx=k,fy=k,interpolation=cv2.INTER_AREA) if k<.97 else Tu; mk=cv2.resize(s.scm,Tu.shape[1::-1],interpolation=cv2.INTER_AREA)
        mk=cv2.resize(mk,Tu.shape[1::-1]) if mk.shape!=Tu.shape[:2] else mk; X=np.dstack([cv2.multiply(Tu,cv2.merge([mk]*3),scale=1/255.),mk]); acc=np.zeros((H,W,3),np.float32); e=s.pose(g)[3]; bb=cv2.GaussianBlur(base,(0,0),.2+3.6*e) if e>.02 else base
        for i in range(N):
            Z,o,q,ee=s.pose(g-dt/2+dt*(i+.5)/N); M=(np.array([[Z,0,o[0]],[0,Z,o[1]],[0,0,1]])@s.up)[:2]; im=cv2.warpAffine(bb,M,(W,H),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE); u=w.wp(X,q,W,H).astype(np.float32); a=u[...,3:]/255; im=im*(1-a)+u[...,:3]
            if ee<.97: im+=cv2.warpAffine(refl,M,(W,H))*a*(.55*(1-ee)); gl=cv2.GaussianBlur(cv2.resize(u[...,:3],(W//4,H//4)),(0,0),16); im+=cv2.resize(gl,(W,H))*(.16*(1-ee))
            acc+=im
        im=acc/N; im*=1+(s.vig-1)*(1-e*.4); im+=s.noise[int(round(g*30))%5]*(2.4*(1-e)+.6*e); return np.clip(im,0,255).astype(np.uint8)
