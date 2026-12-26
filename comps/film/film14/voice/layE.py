import json,numpy as np,soundfile as sf,re; from scipy.signal import butter,sosfilt
SR=48000; O='/tmp/w/tl/cam/'; LN=json.load(open(O+'words12.json')); CO={q['n']:q for q in json.load(open(O+'clock.json'))['seg']}; CE=json.load(open(O+'clockE.json')); EN={q['n']:q for q in CE['seg']}; END=CE['end']; NW=json.load(open('/tmp/w/r5/n.json'))['n0'][:11]+json.load(open('/tmp/w/r5/k0b.json')); SAY=json.load(open('/tmp/w/r5/say.json')); A=json.load(open('/tmp/w/r5/al.json'))['1']; y1,_=sf.read('/tmp/w/r5/d1.wav'); yh,_=sf.read('/tmp/w/r5/h1.wav'); AH=json.load(open('/tmp/w/r5/hg.json'))['1']; A1=A; LN[3]=[['HGVs,' if q[0]=='lorries,' else q[0]]+q[1:] for q in LN[3]]; rr=lambda x:np.sqrt(np.mean(x[np.abs(x)>.01]**2)); yh=yh*rr(y1)/rr(yh); N=int(SR*END); vo=np.zeros(N); NEW=[]; pe=-9; dev=[]
sc=lambda t:next(q['n'] for q in CO.values() if t<q['t']+q['d'])
yn,_=sf.read('/tmp/w/r5/n0.wav'); yn=yn*rr(y1)/rr(yn); yk,_=sf.read('/tmp/w/r5/k0b.wav'); yk=yk*rr(y1)/rr(yk); L2=[]; SRC=[]; JJ=json.load(open('/tmp/w/r5/jj.json'))['j1']; yj,_=sf.read('/tmp/w/r5/j1.wav'); yj=yj*rr(y1)/rr(yj); OVR={14:(3,0.),15:(4,0.),16:(5,-.12),47:(9,0.)}
for i,L in enumerate(LN):
    n_=sc(L[0][1])
    if n_ in SAY: continue
    d=EN[n_]['t']-CO[n_]['t']
    if i in OVR: W0=JJ[OVR[i][0]]; o=L[0][1]+d+OVR[i][1]-W0[0][1]; L2.append([[w[0],w[1]+o,w[2]+o] for w in W0]); SRC.append((yj,[(len(L2)-1,j,w[0],w[1],w[2],1.) for j,w in enumerate(W0)])); continue
    L2.append([[q[0],q[1]+d,q[2]+d] for q in L]); SRC.append((yh,[(len(L2)-1,)+tuple(q[1:]) for q in AH if q[0]==i]) if i in(2,3,4) else (y1,[(len(L2)-1,)+tuple(q[1:]) for q in A1 if q[0]==i]))
for n_,q in SAY.items():
    for li,at in q: W0=NW[li]; o=EN[n_]['t']+at-W0[0][1]; L2.append([[w[0],w[1]+o,w[2]+o] for w in W0]); SRC.append((yk if li>=11 else yn,[(len(L2)-1,j,w[0],w[1],w[2],1.) for j,w in enumerate(W0)]))
AL={}; 
for y_,a_ in SRC: AL.setdefault(id(y_),[y_,[]])[1].extend(a_)
KEY={i:id(SRC[i][0]) for i in range(len(L2))}
for k_ in AL: AL[k_][1].sort(key=lambda q:q[3])
od=sorted(range(len(L2)),key=lambda i:L2[i][0][1]); LN=L2; FIX={i for i in range(len(L2)) if SRC[i][0] is yn or SRC[i][0] is yk or SRC[i][0] is yj}
J=[]
for i in od:
    L=LN[i]; c=0
    for j,q in enumerate(L):
        if q[0].endswith(('.','?')) or j==len(L)-1: J.append((i,c,j+1)); c=j+1
for n_,(i,c0,c1) in enumerate(J):
    y,A=AL[KEY[i]]; L=LN[i][c0:c1]; z=[q for q in A if q[0]==i and c0<=q[1]<c1]; W=[]
    for j,q in enumerate(L): p=[k for k in z if k[1]==j+c0]; W.append([q[0],p[0][3],p[-1][4]])
    off=float(np.median([q[1]-w[1] for q,w in zip(L,W)])); a,b=W[0][1],W[-1][2]; nx=LN[J[n_+1][0]][J[n_+1][1]][1] if n_+1<len(J) else END
    # stay inside the line's own room: never before the old start by more than a tenth, and out before the next line
    lo=max(L[0][1]-.10,pe+.24); hi=max(lo,nx-.30-(b-a)); s=a+off if i in FIX else min(max(a+off,lo),hi); k=A.index(z[0]); e=A.index(z[-1]); pv=A[k-1][4] if k else 0.; fw=A[e+1][3] if e+1<len(A) else len(y)/SR
    ca=max(pv+(a-pv)*.4,a-.18) if a-pv>.06 else (a+pv)/2; cb=min(b+(fw-b)*.7,b+.42) if fw-b>.06 else (b+fw)/2
    x=y[int(ca*SR):int(cb*SR)].copy(); f=int(min(.015,(a-ca)*.8)*SR)+1; x[:f]*=np.linspace(0,1,f); f=int(min(.09,(cb-b)*.7)*SR)+1; x[-f:]*=np.linspace(1,0,f)**1.5; j=int((s-(a-ca))*SR); vo[j:j+len(x)]+=x[:N-j]
    T=[[w[0],round(w[1]-a+s,3),round(w[2]-a+s,3)] for w in W]; (NEW.append(T) if c0==0 else NEW[-1].extend(T)); pe=T[-1][2]; dev+=[(abs(t[1]-q[1]),i,t[0],round(t[1]-q[1],2)) for t,q in zip(T,L)]
gaps=[round(NEW[i+1][0][1]-NEW[i][-1][2],2) for i in range(len(NEW)-1)]; print('shortest gaps',sorted((g,i) for i,g in enumerate(gaps))[:6]); print('words furthest from before',[d[1:] for d in sorted(dev,reverse=True)[:14]]); print('average',round(float(np.mean([d[0] for d in dev])),3))
json.dump(NEW,open(O+'wordsE.json','w'))
vo=sosfilt(butter(2,65/(SR/2),'high',output='sos'),vo); r=np.sqrt(np.mean(vo[np.abs(vo)>.01]**2)); vo*=.16/r
from scipy.ndimage import uniform_filter1d as uf,maximum_filter1d as mx,minimum_filter1d as mn
e=np.sqrt(np.maximum(1e-12,uf(vo**2,int(.03*SR)))); g=np.where(e>.16,(.16/e)**.45,1.); g=uf(g,int(.05*SR)); vo*=g; pk=mx(np.abs(vo),int(.003*SR)); l=np.minimum(1,0.92/np.maximum(pk,1e-6)); l=uf(mn(l,int(.004*SR)),int(.004*SR)); vo*=l; print('most held back',round(-20*np.log10(g.min()),1),'dB; peaks',round(-20*np.log10(l.min()),1),'dB for',round(float((l<.9).mean()*END),2),'s')
sf.write(O+'voiceE0.wav',np.stack([vo,vo],1),SR,subtype='PCM_24')
