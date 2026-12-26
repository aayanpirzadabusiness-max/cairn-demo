import json,numpy as np,soundfile as sf,re; from scipy.signal import butter,sosfilt
SR=48000; O='/tmp/w/tl/cam/'; LN=json.load(open(O+'words12.json')); END=json.load(open(O+'clock.json'))['end']; A=json.load(open('/tmp/w/r5/al.json'))['1']; y1,_=sf.read('/tmp/w/r5/d1.wav'); yh,_=sf.read('/tmp/w/r5/h1.wav'); AH=json.load(open('/tmp/w/r5/hg.json'))['1']; A1=A; LN[3]=[['HGVs,' if q[0]=='lorries,' else q[0]]+q[1:] for q in LN[3]]; rr=lambda x:np.sqrt(np.mean(x[np.abs(x)>.01]**2)); yh=yh*rr(y1)/rr(yh); N=int(SR*END); vo=np.zeros(N); NEW=[]; pe=-9; dev=[]
J=[]
for i,L in enumerate(LN):
    c=0
    for j,q in enumerate(L):
        if q[0].endswith(('.','?')) or j==len(L)-1: J.append((i,c,j+1)); c=j+1
for n_,(i,c0,c1) in enumerate(J):
    A,y=(AH,yh) if i in(2,3,4) else (A1,y1); L=LN[i][c0:c1]; z=[q for q in A if q[0]==i and c0<=q[1]<c1]; W=[]
    for j,q in enumerate(L): p=[k for k in z if k[1]==j+c0]; W.append([q[0],p[0][3],p[-1][4]])
    off=float(np.median([q[1]-w[1] for q,w in zip(L,W)])); a,b=W[0][1],W[-1][2]; nx=LN[J[n_+1][0]][J[n_+1][1]][1] if n_+1<len(J) else END
    # stay inside the line's own room: never before the old start by more than a tenth, and out before the next line
    lo=max(L[0][1]-.10,pe+.24); hi=max(lo,nx-.30-(b-a)); s=min(max(a+off,lo),hi); k=A.index(z[0]); e=A.index(z[-1]); pv=A[k-1][4] if k else 0.; fw=A[e+1][3] if e+1<len(A) else len(y)/SR
    ca=max(pv+(a-pv)*.4,a-.18) if a-pv>.06 else (a+pv)/2; cb=min(b+(fw-b)*.7,b+.42) if fw-b>.06 else (b+fw)/2
    x=y[int(ca*SR):int(cb*SR)].copy(); f=int(min(.015,(a-ca)*.8)*SR)+1; x[:f]*=np.linspace(0,1,f); f=int(min(.09,(cb-b)*.7)*SR)+1; x[-f:]*=np.linspace(1,0,f)**1.5; j=int((s-(a-ca))*SR); vo[j:j+len(x)]+=x[:N-j]
    T=[[w[0],round(w[1]-a+s,3),round(w[2]-a+s,3)] for w in W]; (NEW.append(T) if c0==0 else NEW[-1].extend(T)); pe=T[-1][2]; dev+=[(abs(t[1]-q[1]),i,t[0],round(t[1]-q[1],2)) for t,q in zip(T,L)]
gaps=[round(NEW[i+1][0][1]-NEW[i][-1][2],2) for i in range(len(NEW)-1)]; print('shortest gaps',sorted((g,i) for i,g in enumerate(gaps))[:6]); print('words furthest from before',[d[1:] for d in sorted(dev,reverse=True)[:14]]); print('average',round(float(np.mean([d[0] for d in dev])),3))
json.dump(NEW,open(O+'wordsD.json','w'))
vo=sosfilt(butter(2,65/(SR/2),'high',output='sos'),vo); r=np.sqrt(np.mean(vo[np.abs(vo)>.01]**2)); vo*=.16/r
from scipy.ndimage import uniform_filter1d as uf,maximum_filter1d as mx,minimum_filter1d as mn
e=np.sqrt(np.maximum(1e-12,uf(vo**2,int(.03*SR)))); g=np.where(e>.16,(.16/e)**.45,1.); g=uf(g,int(.05*SR)); vo*=g; pk=mx(np.abs(vo),int(.003*SR)); l=np.minimum(1,0.92/np.maximum(pk,1e-6)); l=uf(mn(l,int(.004*SR)),int(.004*SR)); vo*=l; print('most held back',round(-20*np.log10(g.min()),1),'dB; peaks',round(-20*np.log10(l.min()),1),'dB for',round(float((l<.9).mean()*END),2),'s')
sf.write(O+'voiceD0.wav',np.stack([vo,vo],1),SR,subtype='PCM_24')
