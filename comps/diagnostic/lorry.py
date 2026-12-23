"""CAD-style lorry for the study: true (orthographic) projection, see-through shell, solid tyres, line weights as on a drawing.
python3 lorry.py -> gbuf.npz-like cache in memory, writes lorry-<theme>.png and anchors.json"""
import numpy as np, ctypes, json, math, cv2, sys
from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
L=ctypes.CDLL('./rast.so'); fp=ctypes.POINTER(ctypes.c_float); ip=ctypes.POINTER(ctypes.c_int32)
AZ,EL=math.radians(36),math.radians(17); HOT=sys.argv[1] if len(sys.argv)>1 else '1OS'; TAG=sys.argv[2] if len(sys.argv)>2 else ''; GHOST={'2OSI':'2OSO','2NSI':'2NSO'}.get(HOT)
CW,CH,PPM=900,560,104.0; SS=5; K=PPM*SS; W,H=CW*SS,CH*SS   # css size, css px per metre, supersampling (2x out = SS/2.5)
c=np.array([math.sin(AZ)*math.cos(EL),-math.cos(AZ)*math.cos(EL),math.sin(EL)]); r=np.array([math.cos(AZ),math.sin(AZ),0.]); u=np.cross(c,r)
M=np.stack([r,u,c]).astype(np.float32); ORG=np.array([-.24,0,1.72])
def proj(P): q=(np.asarray(P)-ORG)@M.T; return q
def scr(P): q=proj(P); return np.c_[W/2+q[...,0]*K,H/2-q[...,1]*K,q[...,2]].astype(np.float32)
d=np.load('/tmp/w/veh/unit.npz'); SH=['paint','glass','gloss','trim','chrome','lens','drl','amber','plate','platew','tail']; IN=['steel','frame','alu','hose','hosey']; mats=SH+IN+['inside']
def comps(V,F):
    k=np.round(V*2000).astype(np.int64); _,w=np.unique(k,axis=0,return_inverse=True); w=w.ravel(); f=w[F]; n=w.max()+1; g=coo_matrix((np.ones(len(f)*2),(np.r_[f[:,0],f[:,1]],np.r_[f[:,1],f[:,2]])),shape=(n,n)); _,l=connected_components(g,directed=False); return l[f[:,0]]
class G:
    def __init__(s): s.V=[];s.N=[];s.F=[];s.I=[];s.n=0;s.i=1;s.mat={}
    def add(s,V,N,F,m,tag=None):
        cc=comps(V,F); ids=cc+s.i
        for q in np.unique(ids): s.mat[int(q)]=(m,tag)
        s.V.append(scr(V)); s.N.append((N@M.T).astype(np.float32)); s.F.append((F+s.n).astype(np.int32)); s.I.append(ids.astype(np.int32)); s.n+=len(V); s.i+=int(cc.max())+1
    def draw(s,far=0):
        V,N,F,I=[np.ascontiguousarray(np.concatenate(x)) for x in (s.V,s.N,s.F,s.I)]; Z=np.full((H,W),1e9 if far else -1e9,np.float32); Nx=np.zeros((H,W,3),np.float32); J=np.zeros((H,W),np.int32)
        L.rast(V.ctypes.data_as(fp),N.ctypes.data_as(fp),F.ctypes.data_as(ip),I.ctypes.data_as(ip),len(F),W,H,far,Z.ctypes.data_as(fp),Nx.ctypes.data_as(fp),J.ctypes.data_as(ip)); Nx/=np.maximum(np.linalg.norm(Nx,axis=2,keepdims=True),1e-6); return Z,Nx,J
shell,inner,tyre,room=G(),G(),G(),G()
for m in mats:
    V,N,F=d[m+'_v'],d[m+'_n'].astype(np.float32),d[m+'_f'].astype(np.int32)
    if np.abs(N).max()>2: N=N/127
    (shell if m in SH else inner if m in IN else room).add(V,N,F,m)
AX=[1.9,-1.72,-3.06]; R=.538; w=.315; OUT=1.19; kinds={1:'t-steer',2:'t-drive',3:'t-drive'}; tl={}
POS=[('1OS',1,-1,0),('1NS',1,1,0),('2OSO',2,-1,0),('2OSI',2,-1,1),('2NSO',2,1,0),('2NSI',2,1,1),('3OS',3,-1,0),('3NS',3,1,0)]
T={k:np.load(f'/tmp/w/veh/{k}.npz') for k in set(kinds.values())}
for name,a,s,inn in POS:
    t=T[kinds[a]]; cy=s*(OUT-w/2-(w+.035 if inn else 0)); tl[name]=(AX[a-1],cy,R)
    for m in [k[:-2] for k in t.files if k.endswith('_v')]:
        V,N,F=t[m+'_v'].astype(np.float32),t[m+'_n'].astype(np.float32),t[m+'_f'].astype(np.int32)
        if np.abs(N).max()>2: N=N/127
        sg=np.array([s,s,1.]) # turned half round for the offside
        P=V*sg*np.array([R,w/2,R])+np.array([AX[a-1],cy,R]); n=N*sg/np.array([R,w/2,R]); n/=np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-6); (shell if name==GHOST else tyre).add(P,n,F,m,name)
def edges(Z,N,I,ang=24,dz=.03):
    """silhouettes (2), part edges and creases (1)"""
    E=np.zeros((H,W),np.uint8); S=np.zeros((H,W),np.uint8); c0=math.cos(math.radians(ang)); bg=I==0
    for dy,dx in((0,1),(1,0),(1,1),(1,-1)):
        a=(slice(0,H-dy),slice(max(0,-dx),W-max(0,dx))); b=(slice(dy,H),slice(max(0,dx),W-max(0,-dx)))
        ia,ib=I[a],I[b]; both=(ia>0)&(ib>0); sil=(ia>0)!=(ib>0); dot=(N[a]*N[b]).sum(2); jump=np.abs(Z[a]-Z[b])>dz
        e=both&((dot<c0)|(ia!=ib)|jump); big=sil|(both&(np.abs(Z[a]-Z[b])>.35)); E[a]|=e; S[a]|=big
    return E,S
def soft(mask,wcss):
    """a line of a given css width, smoothed down to 2x"""
    k=max(1,int(round(wcss*SS))); m=mask*255
    if k>1: m=cv2.dilate(m,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(k,k)))
    return down(m.astype(np.float32)/255)
def down(x): return cv2.resize(x,(CW*2,CH*2),interpolation=cv2.INTER_AREA)
print('raster'); nz=shell.draw(); fz=shell.draw(1); iz=inner.draw(); ty=tyre.draw(); rm=room.draw()
buf={}
E,S=edges(*nz); buf['nE'],buf['nS']=soft(E,.5),soft(S,1.05); E,S=edges(*fz,ang=34); buf['fE'],buf['fS']=soft(E,.4),soft(S,.6); E,S=edges(*iz); buf['iE'],buf['iS']=soft(E,.45),soft(S,.8)
E,S=edges(*ty,ang=30); buf['tE'],buf['tS']=soft(E,.4),soft(S,1.1)
np.savez(f'/tmp/w/cad/g{TAG}.npz',**buf); 
import pickle; pickle.dump({'nz':(nz[0],nz[1],nz[2]),'iz':iz,'ty':ty,'smat':shell.mat,'imat':inner.mat,'tmat':tyre.mat,'M':M,'hot':HOT},open(f'/tmp/w/cad/g{TAG}.pkl','wb'),4)
an={k:(scr(np.array([[x,y,R],[x,y+np.sign(y)*w/2,R],[x,y,0],[x,y+np.sign(y)*w/2,2*R],[x,y+np.sign(y)*w/2,0]]))[:,:2]/SS).round(1).tolist() for k,(x,y,_) in tl.items()}
json.dump({'size':[CW,CH],'ppm':PPM,'tyres':an},open(f'/tmp/w/cad/anchors{TAG}.json','w')); print('ok')
