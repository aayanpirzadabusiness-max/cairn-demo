"""The see-through lorry at any angle. python3 turn.py HOT az0 az1 n [outdir] -> f000.png ... (1800x1120, transparent) and anchors"""
import numpy as np, ctypes, json, math, cv2, sys, os, time
from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
cv2.setNumThreads(1); L=ctypes.CDLL('/tmp/w/vid/lor/rast.so'); p_=lambda a:a.ctypes.data_as(ctypes.c_void_p)
HOT,A0,A1,NF,OUT=sys.argv[1],float(sys.argv[2]),float(sys.argv[3]),int(sys.argv[4]),sys.argv[5]; EL=math.radians(float(sys.argv[6]) if len(sys.argv)>6 else 15); os.makedirs(OUT,exist_ok=True); part=[int(x) for x in (sys.argv[7].split('/') if len(sys.argv)>7 else ('0','1'))]
SCL=float(os.environ.get('SCL','1')); CW,CH,PPM=int(900*SCL),int(560*SCL),104.0*SCL; SS=int(os.environ.get('SS','4')); K=PPM*SS; W,H=CW*SS,CH*SS; ORG=np.array([-.24,0,1.72]); c0=math.cos; HOTC=(255,92,98) if len(sys.argv)>8 and sys.argv[8]=='red' else (255,178,62)
d=np.load('/tmp/w/veh/unit.npz'); SH=['paint','glass','gloss','trim','chrome','lens','drl','amber','plate','platew','tail']; IN=['steel','frame','alu','hose','hosey']
def comps(V,F):
    k=np.round(V*2000).astype(np.int64); _,w=np.unique(k,axis=0,return_inverse=True); f=w.ravel()[F]; n=f.max()+1; g=coo_matrix((np.ones(len(f)*2),(np.r_[f[:,0],f[:,1]],np.r_[f[:,1],f[:,2]])),shape=(n,n)); _,l=connected_components(g,directed=False); return l[f[:,0]]
class G:
    def __init__(s): s.V=[];s.N=[];s.F=[];s.I=[];s.n=0;s.i=1;s.mat={}
    def add(s,V,N,F,m,tag=None):
        ids=comps(V,F)+s.i
        for q in np.unique(ids): s.mat[int(q)]=(m,tag)
        s.V.append(V.astype(np.float32)); s.N.append(N.astype(np.float32)); s.F.append((F+s.n).astype(np.int32)); s.I.append(ids.astype(np.int32)); s.n+=len(V); s.i=int(ids.max())+1
    def fin(s): s.V,s.N,s.F,s.I=[np.ascontiguousarray(np.concatenate(x)) for x in(s.V,s.N,s.F,s.I)]; return s
    def draw(s,M,far=0):
        q=(s.V-ORG.astype(np.float32))@M.T; V=np.ascontiguousarray(np.c_[W/2+q[:,0]*K,H/2-q[:,1]*K,q[:,2]].astype(np.float32)); N=np.ascontiguousarray((s.N@M.T).astype(np.float32)); Z=np.full((H,W),1e9 if far else -1e9,np.float32); X=np.zeros((H,W,3),np.float32); J=np.zeros((H,W),np.int32)
        L.rast(p_(V),p_(N),p_(s.F),p_(s.I),len(s.F),W,H,far,p_(Z),p_(X),p_(J)); X/=np.maximum(np.linalg.norm(X,axis=2,keepdims=True),1e-6); return Z,X,J
shell,inner,tyre=G(),G(),G()
for m in SH+IN:
    V,N,F=d[m+'_v'],d[m+'_n'].astype(np.float32),d[m+'_f'].astype(np.int32); N=N/127 if np.abs(N).max()>2 else N; (shell if m in SH else inner).add(V,N,F,m)
AX=[1.9,-1.72,-3.06]; R=.538; w=.315; OUTX=1.19; kinds={1:'t-steer',2:'t-drive',3:'t-drive'}; tl={}
for name,a,s,inn in [('1OS',1,-1,0),('1NS',1,1,0),('2OSO',2,-1,0),('2OSI',2,-1,1),('2NSO',2,1,0),('2NSI',2,1,1),('3OS',3,-1,0),('3NS',3,1,0)]:
    t=np.load(f'/tmp/w/veh/{kinds[a]}.npz'); cy=s*(OUTX-w/2-(w+.035 if inn else 0)); tl[name]=(AX[a-1],cy)
    for m in [k[:-2] for k in t.files if k.endswith('_v')]:
        V,N,F=t[m+'_v'].astype(np.float32),t[m+'_n'].astype(np.float32),t[m+'_f'].astype(np.int32); N=N/127 if np.abs(N).max()>2 else N; sg=np.array([s,s,1.]); P=V*sg*np.array([R,w/2,R])+np.array([AX[a-1],cy,R]); n=N*sg/np.array([R,w/2,R]); n/=np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-6); tyre.add(P,n,F,m,name)
for g in(shell,inner,tyre): g.fin()
down=lambda x: cv2.resize(x.astype(np.float32),(CW*2,CH*2),interpolation=cv2.INTER_AREA)
def soft(m,wc):
    k=max(1,int(round(wc*SCL*SS))); m=cv2.dilate(m,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(k,k))) if k>1 else m; return down(m)/255
def edges(b,ang=24): E=np.zeros((H,W),np.uint8); S=np.zeros((H,W),np.uint8); L.edg(p_(b[0]),p_(b[1]),p_(b[2]),W,H,ctypes.c_float(math.cos(math.radians(ang))),ctypes.c_float(.03),p_(E),p_(S)); return E,S
def lut(d,f): a=np.zeros(max(d)+2,np.float32); [a.__setitem__(k,f(v)) for k,v in d.items()]; return a
Lg=np.array([-.35,.62,.70]); Lg/=np.linalg.norm(Lg); LG,LH,LR=lut(shell.mat,lambda v:v[0]=='glass'),lut(tyre.mat,lambda v:v[1]==HOT),lut(tyre.mat,lambda v:v[0]=='rubber'); an=[]
ez=lambda u:u*u*(3-2*u)
for f in range(NF):
    u=f/(NF-1) if NF>1 else 0; az=math.radians(A0+(A1-A0)*((1-(1-u)**2.3) if 'ease' in sys.argv else u)); c=np.array([math.sin(az)*math.cos(EL),-math.cos(az)*math.cos(EL),math.sin(EL)]); r=np.array([math.cos(az),math.sin(az),0.]); M=np.stack([r,np.cross(c,r),c]).astype(np.float32)
    q=(np.array([[x,y+np.sign(y)*w/2,R] for x,y in tl.values()])-ORG)@M.T; an.append({k:[round(float(CW/2+v[0]*PPM),1),round(float(CH/2-v[1]*PPM),1)] for k,v in zip(tl,q)})
    if f%part[1]!=part[0]: continue
    t0=time.time(); nz,fz,iz,ty=shell.draw(M),shell.draw(M,1),inner.draw(M),tyre.draw(M); e={}
    for k,b,an_,we,ws in(('n',nz,24,.5,1.05),('f',fz,34,.4,.6),('i',iz,24,.45,.8),('t',ty,30,.4,1.1)): E,S=edges(b,an_); e[k+'E'],e[k+'S']=soft(E,we),soft(S,ws)
    nZ,nN,nI=nz; iZ,iN,iI=iz; tZ,tN,tI=ty; cov=nI>0; ax=M@np.array([0,1,0],np.float32); rub=LR[tI]; tc_=tI>0
    sol=ez(max(0,1-(f/(NF-1) if NF>1 else 1)/.42)) if 'solid' in sys.argv else (1 if 'full' in sys.argv else 0)
    if sol: shade=np.where(cov,(.16+.84*np.clip(nN@Lg,0,1)**1.15)+.35*np.clip(nN[...,1],0,1)**3,0)
    else: shade=0*nZ
    A={k:down(v) for k,v in dict(cov=cov,shade=shade,fres=np.where(cov,np.clip(1-nN[...,2],0,1)**1.6,0),up=np.where(cov,np.clip(nN[...,1],0,1),0),isg=LG[nI]*cov,icov=iI>0,ilit=np.where(iI>0,.35+.65*np.clip(iN@Lg,0,1),0),tcov=tc_,tlit=np.where(tc_,.18+.82*np.clip(tN@Lg,0,1)**1.2,0),hot=LH[tI]*tc_,rub=rub*tc_,side=np.abs(tN@ax)**1.5*tc_).items()}
    C=np.zeros((CH*2,CW*2,3),np.float32); al=np.zeros((CH*2,CW*2),np.float32)
    def over(col,x):
        global C,al
        x=np.clip(x,0,1)[...,None]; C=np.asarray(col,np.float32)*x+C*(1-x); al=x[...,0]+al*(1-x[...,0])
    line,far,ish,tdk,tlt,tln=(232,240,246),(150,166,178),(120,134,146),np.array((16,19,22),np.float32),np.array((62,68,74),np.float32),(150,162,172); tm=np.maximum(A['tcov'],1e-3)
    over(far,e['fE']*.20+e['fS']*.26); over(np.asarray(ish,np.float32)*(A['ilit']/np.maximum(A['icov'],1e-3))[...,None],A['icov']*.30); over(line,e['iE']*.30+e['iS']*.38)
    ti=(A['tlit']/tm)[...,None]; tc=tdk+(tlt-tdk)*ti; rim=np.clip(1-A['rub']/tm,0,1)[...,None]; tc=tc*(1+rim*.9); sd=np.clip(A['side']/tm,0,1)[...,None]; h=(A['hot']/tm)[...,None]*(1-rim)*(1-.62*sd); tc=tc*(1-h)+np.asarray(HOTC,np.float32)*(.42+.72*ti)*h
    over(np.clip(tc,0,255),A['tcov']); over(tln,e['tE']*.42+e['tS']*.85); sc=(A['shade']/np.maximum(A['cov'],1e-3))[...,None]*np.array((196,206,214),np.float32); g_=np.clip(A['isg']/np.maximum(A['cov'],1e-3),0,1)[...,None]; sc=sc*(1-g_)+(np.array((26,34,42),np.float32)+sc*.35)*g_; over(np.clip(sc,0,255),A['cov']*sol); over((214,228,238),A['cov']*.045+A['fres']*.30+A['up']*.10+A['isg']*.05); over(line,e['nE']*.58+e['nS']*.88); over(HOTC,e['tS']*np.clip(cv2.GaussianBlur(A['hot'],(0,0),2)*1.8,0,1))
    o=np.dstack([np.where(al[...,None]>1e-3,C/np.maximum(al[...,None],1e-3),0)[...,::-1],al*255]); cv2.imwrite(f'{OUT}/f{f:03d}.png',np.clip(o,0,255).astype(np.uint8))
    if f<3: print(f,round(time.time()-t0,1),'s',flush=True)
json.dump(an,open(f'{OUT}/anchors.json','w')); print('done')
