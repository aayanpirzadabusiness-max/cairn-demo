import numpy as np, cv2, pickle, sys
CW,CH,SS=900,560,5; W,H=CW*SS,CH*SS
TAG=sys.argv[1] if len(sys.argv)>1 else ''; b=np.load(f'g{TAG}.npz'); g=pickle.load(open(f'g{TAG}.pkl','rb')); down=lambda x: cv2.resize(x.astype(np.float32),(CW*2,CH*2),interpolation=cv2.INTER_AREA)
TH={'graphite':dict(line=(232,240,246),far=(150,166,178),ish=(120,134,146),ibase=.30,tlight=(62,68,74),tdark=(16,19,22),tline=(150,162,172),hot=(255,178,62),glassy=(214,228,238),k=1.0),
    'paper':dict(line=(30,38,46),far=(120,132,142),ish=(150,160,168),ibase=.42,tlight=(92,98,104),tdark=(34,38,42),tline=(20,24,28),hot=(200,104,0),glassy=(120,142,158),k=.8)}
hotname=g['hot']
nZ,nN,nI=g['nz']; iZ,iN,iI=g['iz']; tZ,tN,tI=g['ty']; L=np.array([-.35,.62,.70]); L/=np.linalg.norm(L)
smat=g['smat']; tm=g['tmat']; ids=np.zeros(max(max(smat),max(tm),max(g['imat']))+2)
def lut(d,f): a=np.zeros(max(d)+2,np.float32); [a.__setitem__(k,f(v)) for k,v in d.items()]; return a
isg=lut(smat,lambda v:v[0]=='glass')[nI]; hot=lut(tm,lambda v:v[1]==hotname)[tI]; rub=lut(tm,lambda v:v[0]=='rubber')[tI]
cover=(nI>0); fres=np.where(cover,np.clip(1-nN[...,2],0,1)**1.6,0); up=np.where(cover,np.clip(nN[...,1],0,1),0); lit=np.where(cover,np.clip(nN@L,0,1),0)
ilit=np.where(iI>0,.35+.65*np.clip(iN@L,0,1),0); tlit=np.where(tI>0,.18+.82*np.clip(tN@L,0,1)**1.2,0)
hid=((nI>0)&(nZ>tZ+.02)).astype(np.float32)   # a tyre behind the bodywork
ax=g['M']@np.array([0,1,0],np.float32); side=np.abs(tN@ax)**1.5*(tI>0)
A={k:down(v) for k,v in dict(cov=cover,fres=fres,up=up,lit=lit*cover,isg=isg*cover,icov=iI>0,ilit=ilit,tcov=tI>0,tlit=tlit,hot=hot*(tI>0),rub=rub*(tI>0),hid=hid*(tI>0),side=side).items()}
for name,t in TH.items():
    C=np.zeros((CH*2,CW*2,3),np.float32); a=np.zeros((CH*2,CW*2),np.float32)
    def over(col,al):
        global C,a
        al=np.clip(al,0,1)[...,None]; col=np.asarray(col,np.float32); col=col if col.ndim==3 else np.broadcast_to(col,C.shape); C=col*al+C*(1-al); a=al[...,0]+a*(1-al[...,0])
    over(t['far'],b['fE']*.20*t['k']+b['fS']*.26*t['k'])
    ic=np.asarray(t['ish'],np.float32)*(A['ilit']/np.maximum(A['icov'],1e-3))[...,None]; over(ic,A['icov']*t['ibase']); over(t['line'],b['iE']*.30+b['iS']*.38)
    tl=(A['tlit']/np.maximum(A['tcov'],1e-3))[...,None]; tc=np.asarray(t['tdark'],np.float32)+(np.asarray(t['tlight'],np.float32)-np.asarray(t['tdark'],np.float32))*tl; rim=np.clip(1-A['rub']/np.maximum(A['tcov'],1e-3),0,1)[...,None]; tc=tc*(1+rim*(.9 if name=='graphite' else .55))
    sd=np.clip(A['side']/np.maximum(A['tcov'],1e-3),0,1)[...,None]; h=(A['hot']/np.maximum(A['tcov'],1e-3))[...,None]*(1-rim)*(1-.80*sd); tc=tc*(1-h)+(np.asarray(t['hot'],np.float32)*(.42+.72*tl))*h
    over(np.clip(tc,0,255),A['tcov']); over(t['tline'],(b['tE']*.42+b['tS']*.85)); 0
    over(t['glassy'],A['cov']*(.045 if name=='graphite' else .07)+A['fres']*.30*t['k']+A['up']*.10*t['k']+A['isg']*.05); over(t['line'],b['nE']*.58+b['nS']*.88); over(t['hot'],b['tS']*np.clip(cv2.GaussianBlur(A['hot'],(0,0),2)*1.8,0,1))
    out=np.dstack([np.where(a[...,None]>1e-3,C/np.maximum(a[...,None],1e-3),0),a*255]); cv2.imwrite(f'lorry{TAG}-{name}.png',cv2.cvtColor(np.clip(out,0,255).astype(np.uint8),cv2.COLOR_RGBA2BGRA))
    bg={'graphite':(20,24,28),'paper':(233,236,238)}[name]; f=C+np.array(bg,np.float32)*(1-a[...,None]); cv2.imwrite(f'prev{TAG}-{name}.jpg',cv2.cvtColor(np.clip(f,0,255).astype(np.uint8),cv2.COLOR_RGB2BGR))
