"""The laptop in the dark workshop: the room's own light, plus the light the screen really throws for whatever is on it."""
import sys; sys.path.insert(0,'/tmp/w/vid/mk'); sys.path.insert(0,'/tmp/w/vid/b'); from tour import *; from view import rd,tm
CUT=2.95; OFF=1.5  # film clock = tour clock + 1.5
class Lap:
    def __init__(s,wide=False):
        s.wide=wide; k='w' if wide else 'v'; s.W,s.H=(1920,1080) if wide else (1080,1920); B=V+'b/'; j=json.load(open(B+f'lap-{k}.json')); s.q=np.array(j['q'],float); s.env=rd(B+f'{k}-env.exr')+rd(B+f'{k}-env2.exr')*1.7; al=rd(B+f'{k}-all.exr'); c=np.stack([rd(B+f'{k}-c{i:02d}.exr').mean(2) for i in range(12)]); c=np.maximum(np.stack([cv2.GaussianBlur(x,(0,0),2.2) for x in c]),0)+1e-7; c/=c.sum(0); s.r=np.stack([cv2.resize(x,(s.W,s.H),interpolation=cv2.INTER_CUBIC) for x in c]); s.al=np.minimum(al,14.); s.film=Film(wide)
        m=np.zeros((s.H,s.W),np.uint8); cv2.fillConvexPoly(m,(s.q*16).round().astype(np.int32),255,cv2.LINE_AA,4); s.m=m.astype(np.float32)[...,None]/255; s.al*=(1-cv2.dilate(s.m[...,0],np.ones((5,5)))[...,None]); L=load(V+'lboot.png'); s.boot=L
        s.scm=rr(SW,SH,10,2)
    def content(s,g):
        t=g-OFF; a=np.clip((g-.62)/.35,0,1)*(1-np.clip((g-1.42)/.22,0,1)); im=s.boot.astype(np.float32)*a
        if t>-.1: im=im+scrf(max(t,0)).astype(np.float32)*np.clip((g-1.45)/.35,0,1)
        return np.clip(im,0,255)
    def frame(s,g,dt=.6/30):
        W,H=s.W,s.H; T=s.content(g); lin=(cv2.resize(T,(4,3),interpolation=cv2.INTER_AREA)/255)[...,::-1]; small=cv2.resize(T,(480,300),interpolation=cv2.INTER_AREA)/255; lc=cv2.resize(small**2.2,(4,3),interpolation=cv2.INTER_AREA)[...,::-1].reshape(12,3)
        room=np.clip((g-.05)/.75,0,1)**1.5; spill=np.einsum('kyx,kc->yxc',s.r,lc.astype(np.float32))*s.al*1.0; img=s.env*(.80*room)+spill; base=tm(img,1.0)[...,::-1].astype(np.float32)
        def pose(g):
            k=np.clip((g-2.75)/(CUT+OFF-2.75),0,1); e=k*k*k*(k*(6*k-15)+10); f=cam(s.film.C(CUT),W,H); fr=f(np.array([[-SW/2,-SH/2,0],[SW/2,-SH/2,0],[SW/2,SH/2,0],[-SW/2,SH/2,0]],float)); Hm=cv2.getPerspectiveTransform(np.array([[0,0],[SW,0],[SW,SH],[0,SH]],np.float32),s.q.astype(np.float32)); a=Hm@np.array([640,440,1]); a=a[:2]/a[2]; sc0=np.linalg.norm(s.q[1]-s.q[0])/SW; Z1=s.film.C(CUT)[2]/sc0; d=1+.035*np.clip(g/2.75,0,1.4); Z=math.exp(math.log(d)*(1-e)+math.log(Z1)*e); hx,hy=1.6*math.sin(g*1.7)+1.1*math.sin(g*2.9+1),1.5*math.sin(g*1.3+2)+.9*math.sin(g*3.3); c=a*(1-e)+np.array([W/2,H/2])*e+np.array([hx,hy])*(1-e); ql=c+Z*(s.q-a); w=np.clip((e-.25)/.75,0,1); w=w*w*(3-2*w); return Z,c-Z*a,ql*(1-w)+fr*w,e
        p0,p1=pose(g-dt/2),pose(g+dt/2); disp=max(np.abs(np.clip(p1[2],[-300,-300],[W+300,H+300])-np.clip(p0[2],[-300,-300],[W+300,H+300])).max(),(p1[0]/p0[0]-1)*W/2); N=int(np.clip(math.ceil(disp/1.9),1,36)); acc=np.zeros((H,W,3),np.float32); Tu=T.astype(np.uint8); Tu=Tu if Tu.shape[1]==SW*2 else cv2.resize(Tu,(SW*2,SH*2)); tx=lev(Tu,p0[2]); mk=lev(s.scm,p0[2]); refl=tm(s.env*room*.8,1.0)[...,::-1].astype(np.float32)*s.m
        for i in range(N):
            Z,o,q,e=pose(g-dt/2+dt*(i+.5)/N); M=np.array([[Z,0,o[0]],[0,Z,o[1]]],np.float64); im=cv2.warpAffine(base,M,(W,H),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
            if e>.02: im=cv2.GaussianBlur(im,(0,0),.3+5*e)
            a=warp(mk,q,W,H).astype(np.float32)[...,None]/255; u=warp(tx,q,W,H).astype(np.float32); rf=cv2.warpAffine(refl,M,(W,H)); im=im*(1-a)+(u+rf*.55*(1-e))*a; gl=cv2.GaussianBlur(cv2.resize(u*a,(W//4,H//4)),(0,0),16); im+=cv2.resize(gl,(W,H))*.16*(1-e); acc+=im
        im=acc/N; e=pose(g)[3]; im=im*(1+(s.film.vig-1)*1.0); im+=s.film.noise[int(round(g*30))%6]*(2.6*(1-e)+1.5*e); return np.clip(im,0,255)
if __name__=='__main__':
    L=Lap(len(sys.argv)>1 and sys.argv[1]=='w')
    for a in sys.argv[2:]: cv2.imwrite(f'{V}out/lap-{sys.argv[1]}-{a}.jpg',L.frame(float(a)),[1,92])
