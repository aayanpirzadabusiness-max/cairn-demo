"""lay the ElevenLabs read (three parts) on the film. phrases start where the picture expects them; nothing stretched or re-coloured"""
import sys; sys.path[:0]=['/tmp/w/r6','/tmp/w/voice']; import os,json,re,numpy as np,soundfile as sf,librosa; from scipy.signal import butter,sosfilt; from scipy.ndimage import uniform_filter1d as uf,maximum_filter1d as mx,minimum_filter1d as mn
from s import S,CH; os.chdir('/tmp/w/voice'); from fa import align
O='/tmp/w/tl/cam/'; SR=48000; END=json.load(open(O+'clockE.json'))['end']; OLD=json.load(open('/tmp/w/r5/wordsE.dean.json')); N=int(SR*END); vo=np.zeros(N)
SP={'£460.':'four hundred sixty pounds','£1,440.':'one thousand four hundred forty pounds','1':'one','Van':'van'}
SHOW=lambda t: t.replace('Tyre Logic.','TyrelogIQ.').replace("'",'’')
# where the picture wants the first word of a phrase: (line, word number) -> second
T={(0,0):.88,(1,0):4.30,(2,0):7.10,(3,0):8.79,(3,3):10.10,(4,0):13.50,(5,0):17.32,(6,0):18.85,(7,0):22.44,(8,0):24.60,(10,0):29.62,(11,0):32.80,(12,0):33.55,(13,0):34.35,(15,0):36.72,(16,0):38.20,(17,0):41.60,(18,0):42.9,(19,0):46.73,(20,0):49.57,(21,0):52.75,(21,1):53.51,(21,2):54.25,(22,0):58.0,(23,0):60.95,(25,0):65.25,(26,0):69.41,(27,0):72.15,(28,0):77.09,(29,0):80.41,(31,0):86.75,(33,0):92.19,(34,0):94.62,(35,0):97.65,(36,0):100.18,(37,0):103.0,(38,0):105.38,(39,0):106.26,(40,0):107.42,(41,0):108.60,(42,0):112.3,(44,0):118.0,(45,0):120.32,(46,0):123.13,(47,0):124.56,(48,0):125.69,(49,0):127.77,(50,0):131.22,(51,0):134.08,(52,0):135.66,(53,0):136.72,(54,0):137.50,(55,0):138.70,(56,0):139.86,(57,0):142.09,(58,0):143.49,(59,0):145.23,(60,0):146.07,(61,0):148.55,(61,2):149.6,(62,0):150.95,(63,0):152.59,(64,0):154.15,(65,0):157.96,(66,0):159.43,(67,0):163.65,(68,0):168.26,(69,0):171.09,(70,0):175.55,(70,2):176.71,(70,3):177.46,(70,4):178.14,(71,0):179.25,(71,4):180.98}
ref=lambda x: np.sqrt(np.mean(x[np.abs(x)>.01]**2)); norm=lambda s: re.sub(r"[^a-z' ]",' ',s.lower().replace('-',' ')).split()
PH=[]
for c,(a,b) in enumerate(CH):
    y,sr=sf.read(f'/tmp/w/r6/c{c}.wav'); y=y if y.ndim==1 else y.mean(1); y=librosa.resample(y.astype(np.float64),orig_sr=sr,target_sr=SR,res_type='soxr_hq'); y*=.12/ref(y); y6=librosa.resample(y.astype(np.float32),orig_sr=SR,target_sr=16000); W=[]
    for i in sorted(S):
        if a<=i<=b:
            for j,w in enumerate(S[i].split()): W.append([i,j,w,norm(SP.get(w,w))])
    A=align(y6,' '.join(' '.join(w[3]) for w in W)); k=0; ws=[]
    for i,j,w,n in W: q=A[k:k+len(n)]; k+=len(n); ws.append([i,j,w,q[0][0],q[-1][1],min(z[2] for z in q)])
    assert k==len(A),(k,len(A)); s=0
    for z,w in enumerate(ws):
        nx=ws[z+1] if z+1<len(ws) else None
        if nx is None or (nx[0],nx[1]) in T: PH.append((y,ws,s,z+1)); s=z+1
    print('part',c,round(len(y)/SR,1),'s; least sure words',sorted([(round(w[5],2),w[2]) for w in ws])[:6])
NEW={i:[] for i in S}; pe=-9; late=[]
for y,ws,s,e in PH:
    W=ws[s:e]; a,b=W[0][3],W[-1][4]; pv=ws[s-1][4] if s else 0.; fw=ws[e][3] if e<len(ws) else len(y)/SR; tg=T[(W[0][0],W[0][1])]; same=s and ws[s-1][0]==W[0][0]; at=max(tg,pe+(min(a-pv,.22) if same or (s and not re.search(r'[.?!]$',ws[s-1][2])) else .30)); late.append((round(at-tg,2),W[0][0],W[0][2],round(b-a,2)))
    ca=max(pv+(a-pv)*.45,a-.22) if a-pv>.05 else (a+pv)/2; cb=min(b+(fw-b)*.6,b+.45) if fw-b>.05 else (b+fw)/2
    x=y[int(ca*SR):int(cb*SR)].copy(); f=int(min(.02,(a-ca)*.8)*SR)+1; x[:f]*=np.linspace(0,1,f); f=int(min(.12,(cb-b)*.7)*SR)+1; x[-f:]*=np.linspace(1,0,f)**1.5; j=int((at-(a-ca))*SR); vo[j:j+len(x)]+=x[:N-j]
    for w in W: NEW[w[0]].append([SHOW(w[2]),round(at+w[3]-a,3),round(at+w[4]-a,3)])
    pe=at+b-a
for i,w in ((2,3),(70,3)):                       # the name is one word on screen
    q=NEW[i]; k=next(z for z,v in enumerate(q) if v[0].lower()=='tyre' and q[z+1][0].startswith('Logic')); q[k:k+2]=[['TyrelogIQ.',q[k][1],q[k+1][2]]]
L=[NEW[i] for i in sorted(NEW)]; json.dump(L,open(O+'wordsE.json','w')); print('later than the picture',sorted(late,reverse=True)[:12]); g=[(round(L[i+1][0][1]-L[i][-1][2],2),' '.join(w[0] for w in L[i])[-22:]) for i in range(len(L)-1)]; print('shortest gaps',sorted(g)[:4],'longest',sorted(g)[-7:])
vo=sosfilt(butter(2,65/(SR/2),'high',output='sos'),vo); vo*=.16/ref(vo); q=np.sqrt(np.maximum(1e-12,uf(vo**2,int(.03*SR)))); G=np.where(q>.16,(.16/q)**.45,1.); G=uf(G,int(.05*SR)); vo*=G; pk=mx(np.abs(vo),int(.003*SR)); l=np.minimum(1,.92/np.maximum(pk,1e-6)); l=uf(mn(l,int(.004*SR)),int(.004*SR)); vo*=l; print('held back',round(-20*np.log10(G.min()),1),round(-20*np.log10(l.min()),1)); sf.write(O+'voiceE0.wav',np.stack([vo,vo],1),SR,subtype='PCM_24')
