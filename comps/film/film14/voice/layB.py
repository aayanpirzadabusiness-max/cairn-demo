"""lay the new voice on the film: every phrase starts where the picture expects it. nothing stretched, nothing re-coloured"""
import json,re,sys,numpy as np,soundfile as sf,librosa; from scipy.signal import butter,sosfilt
O='/tmp/w/tl/cam/'; SR=48000; CK=json.load(open(O+'clockE.json')); END=CK['end']; EN={q['n']:q['t'] for q in CK['seg']}; OLD=json.load(open('/tmp/w/r5/wordsE.dean.json')); exec(open('/tmp/w/r5/scr.py').read()); R=json.load(open('/tmp/w/r5/takes.json')); PICK=json.load(open('/tmp/w/r5/pick.json')); N=int(SR*END); vo=np.zeros(N)
cnt=lambda s: 2 if s.startswith(('TyrelogIQ','Ullapool')) else len(re.sub(r"[^A-Z' ]",' ',s.upper().replace('’',"'").replace('-',' ')).split())
LT=EN['last']; LAST=[[['TyrelogIQ.',.55],['Predict.',1.71],['Plan.',2.46],['Protect.',3.14]],[['Send',4.25],['us',4.5],['one',4.77],['registration.',4.95],['We’ll',5.98],['show',6.22],['you.',6.44]]]; ref=lambda x: np.sqrt(np.mean(x[np.abs(x)>.01]**2)); TK=[]
PL={int(k):v for k,v in json.load(open('/tmp/w/r5/pickline.json')).items()}; BB=json.load(open('/tmp/w/r5/best.json')); YC={}
def take(k):
    if k not in YC: y,sr=sf.read(BB[k]['f']); y=librosa.resample(y,orig_sr=sr,target_sr=SR,res_type='soxr_hq'); YC[k]=y*.12/ref(y)
    return YC[k]
for n,ids,L in P:
    ws=[]; k0=None
    for i in ids:
        k=PL[i]
        if k!=k0 and ws: TK.append((take(k0),ws)); ws=[]
        k0=k; B=BB[k]['lines'][str(i)]; T=LAST[i-70] if i>=70 else [[w[0],w[1]] for w in OLD[i]]; c=0
        for q in T: m=cnt(q[0]); b=B[c:c+m]; c+=m; ws.append([i,q[0],b[0][0],b[-1][1],q[1]+(LT if i>=70 else 0)])
        assert c==len(B),(i,c,len(B))
    TK.append((take(k0),ws))
PH=[]                                                       # a phrase runs to the next real pause
for y,ws in TK:
    s=0
    for j,w in enumerate(ws):
        nx=ws[j+1] if j+1<len(ws) else None
        if nx is None or (nx[2]-w[3]>=.11 and re.search(r'[.,?]$',w[1])) or nx[0]!=w[0]: PH.append((y,ws,s,j+1)); s=j+1
NEW=[[] for _ in OLD]; pe=-9; dev=[]; pw=None
for n,(y,ws,s,e) in enumerate(PH):
    W=ws[s:e]; a,b=W[0][2],W[-1][3]; pv=ws[s-1][3] if s else max([w[1] for l in BB[PL[W[0][0]]]['lines'].values() for w in l if w[1]<=a+.001 and w[0]<a-.001] or [0.]); fw=ws[e][2] if e<len(ws) else min([w[0] for l in BB[PL[W[0][0]]]['lines'].values() for w in l if w[0]>=b-.001] or [len(y)/SR]); same=s>0; nat=a-pv if same else .3
    off=float(np.median([w[4]-(w[2]-a) for w in W])) if len(W)>2 else W[0][4]; want=.5*off+.5*W[0][4]; at=max(want,pe+(min(nat,.26) if same else .3))
    ca=max(pv+(a-pv)*.45,a-.16) if a-pv>.05 else (a+pv)/2; cb=min(b+(fw-b)*.55,b+.40) if fw-b>.05 else (b+fw)/2
    x=y[int(ca*SR):int(cb*SR)].copy(); f=int(min(.02,(a-ca)*.8)*SR)+1; x[:f]*=np.linspace(0,1,f); f=int(min(.10,(cb-b)*.7)*SR)+1; x[-f:]*=np.linspace(1,0,f)**1.5; j=int((at-(a-ca))*SR); vo[j:j+len(x)]+=x[:N-j]
    for w in W: t0,t1=at+w[2]-a,at+w[3]-a; NEW[w[0]].append([w[1],round(t0,3),round(t1,3)]); dev.append((abs(t0-w[4]),w[0],w[1],round(t0-w[4],2)))
    pe=at+b-a
g=[(round(NEW[i+1][0][1]-NEW[i][-1][2],2),i) for i in range(len(NEW)-1)]; print('shortest gaps',sorted(g)[:6]); print('furthest from the picture',[d[1:] for d in sorted(dev,reverse=True)[:18]]); print('average',round(float(np.mean([d[0] for d in dev])),3),'words',len(dev))
json.dump(NEW,open(O+'wordsE.json','w'))
vo=sosfilt(butter(2,65/(SR/2),'high',output='sos'),vo); r=ref(vo); vo*=.16/r
from scipy.ndimage import uniform_filter1d as uf,maximum_filter1d as mx,minimum_filter1d as mn
q=np.sqrt(np.maximum(1e-12,uf(vo**2,int(.03*SR)))); G=np.where(q>.16,(.16/q)**.45,1.); G=uf(G,int(.05*SR)); vo*=G; pk=mx(np.abs(vo),int(.003*SR)); l=np.minimum(1,.92/np.maximum(pk,1e-6)); l=uf(mn(l,int(.004*SR)),int(.004*SR)); vo*=l; print('most held back',round(-20*np.log10(G.min()),1),'dB; peaks',round(-20*np.log10(l.min()),1),'dB')
sf.write(O+'voiceE0.wav',np.stack([vo,vo],1),SR,subtype='PCM_24')
