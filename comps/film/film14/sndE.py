"""the sound of the film, third pass.  /tmp/w/voice/v/bin/python3 snd13.py
   voice first: every line levelled to its neighbours, music and effects step back before each word and come up after it.
   no made-up whooshes. Real recordings for the lorry, the brakes, the wheel gun, the van door, the wind and the press (Mixkit, see /tmp/w/dl/theo/LICENCE.txt).
   piano and strings: VSCO 2 Community Edition (CC0)."""
import json,sys; from subprocess import run as sh
O='/tmp/w/tl/cam/'; CK=json.load(open(O+'clockE.json')); END=CK['end']; SG={s['n']:s for s in CK['seg']}; W=json.load(open(O+'words12E.json'))
src=open('/tmp/w/walk/sound6.py').read(); K=src[src.index('import numpy'):src.index('# ================= 2. the score')].replace('DUR=136.5',f'DUR={END:.4f}').replace('dry=np.zeros((N,2)); wet=np.zeros((N,2)); ',''); exec(K); exec(open('/tmp/w/tl/inst.py').read())
import soundfile as sf; from scipy.ndimage import uniform_filter1d as uf,maximum_filter1d as mx,minimum_filter1d as mn
N=int(END*SR); NV=N
s8=open('/tmp/w/tl/sound8.py').read(); exec(s8[s8.index('def drag'):s8.index('def blast')]); exec(s8[s8.index('def bang'):s8.index('def crack')])
BUS={k:[np.zeros((N,2),np.float32),np.zeros((N,2),np.float32)] for k in('mus','fx')}
def put(x,t,db,pan=0.,send=.2,bus='fx',w=.05):
    x=np.asarray(x,np.float32); x=x if x.ndim==2 else np.stack([x,x],1); x=x*np.array([np.cos((pan+1)*np.pi/4),np.sin((pan+1)*np.pi/4)],np.float32)*1.414
    x=x*10**((V+db-loud(x,w))/20); i=max(0,int(round(t*SR))); n=min(len(x),N-i); d,h=BUS[bus]; d[i:i+n]+=x[:n]*(1-.4*send); h[i:i+n]+=x[:n]*send
w=lambda i,j=0,e=0: W[i][j][1+e]; end=lambda i: W[i][-1][2]; T=lambda n,o=0.: SG[n]['t']+o; E=lambda n: SG[n]['t']+SG[n]['d']
PN=lambda t,ns,db,d=4.,soft=.35,sp=.012,send=.55: [put(felt(m,d,soft),t+i*sp,db-i*.8,(i-(len(ns)-1)/2)*.22,send,'mus') for i,m in enumerate(ns)]
SG_=lambda t,d,ns,db,c0,c1,att=.8,rel=1.1: put(bow(ns,d,c0,c1,att=att,rel=rel),t-.08,db,0,.45,'mus',.4)
def LOW(t,db=-9): x=tt(.6); put(np.sin(2*np.pi*(58+22*np.exp(-x/.02))*x)*np.minimum(x/.004,1)*np.exp(-x/.12)+.5*np.sin(2*np.pi*116*x)*np.minimum(x/.004,1)*np.exp(-x/.07),t,db,0,.1)   # weight, below his voice, no noise in it
# ---- real recordings
D_='/tmp/w/dl/theo/wav/'
@__import__('functools').lru_cache(None)
def raw(i): x,r=sf.read(f'{D_}{i}.wav',always_2d=True); return np.stack([_lr.resample(x[:,c],orig_sr=r,target_sr=SR,res_type='soxr_hq') for c in(0,1)],1)
def real(i,a=0,b=None,fi=.02,fo=.1,lo=None,hi=None,semi=0.):
    x=raw(i); x=x[int(a*SR):int(b*SR) if b else None].copy()
    if semi: x=np.stack([_lr.resample(x[:,c],orig_sr=SR*2**(semi/12),target_sr=SR,res_type='soxr_hq') for c in(0,1)],1)
    if lo: x=hp(x,lo)
    if hi: x=lp(x,hi)
    n=len(x); f1,f2=int(fi*SR),int(fo*SR); x[:f1]*=np.linspace(0,1,f1)[:,None]**1.5; x[n-f2:]*=(np.linspace(1,0,f2)**1.5)[:,None]; return x
def press(t,db=-16,pan=.0): put(real(2585,0,.30,.0005,.2,90,4200,-7),t,db,pan,.12)         # a finger on glass
def relay(a,b,ph,db=-31):                                                                       # the lorry's hazard relay, on the lamps: on, off
    for k in np.arange(np.ceil((a-ph)*1.4)/1.4+ph,b,1/1.4): [put(real(2585,0,.05,.0004,.03,700,5200,s),k+o,db-q,.15,.3) for o,q,s in((0,0,-2),(.357,3,-4)) if k+o<b]
_c=dict(globals()); exec(open(O+'cueE.py').read(),_c); HIT,OUTG=_c['HIT'],_c['OUTG']
W=json.load(open(O+'wordsE.json'))   # the cues keep to the pictures; the ducking follows the new voice
# ================= the mix
TT=np.arange(N)/SR; vo,_=sf.read(O+'voiceE0.wav',always_2d=True,dtype='float32'); vo=np.pad(vo,((0,max(0,N-len(vo))),(0,0)))[:N]
pw=(kw(vo.astype(np.float64))**2).sum(1); G=[]; TG={}
for i,q in enumerate(W): a,z=int(q[0][1]*SR),int(q[-1][2]*SR); p=pw[a:z]; g=p[:len(p)//960*960].reshape(-1,960).mean(1); G.append(TG.get(i,-14.2)-(-.691+10*np.log10(g[g>g.max()*10**-2.5].mean())))
mid=[(end(i)+w(i+1))/2 for i in range(len(W)-1)]; gg=np.zeros(N,np.float32); e_=[0]+[int(m*SR) for m in mid]+[N]
for i in range(len(W)): gg[e_[i]:e_[i+1]]=np.clip(G[i],-3.0,3.0)
gg=uf(gg,int(.05*SR)); vo=vo*(10**(gg/20))[:,None]; sf.write(O+'voiceE.wav',vo,SR,subtype='PCM_24')
# where he is speaking: down before the word, up after it, never pumping between words
on=np.zeros(N,np.float32); sp=[]
for q in W:
    for _,a,b in q:
        if sp and a-sp[-1][1]<.42: sp[-1][1]=b
        else: sp.append([a,b])
for a,b in sp: on[max(0,int((a-.17)*SR)):int((b+.12)*SR)]=1
on=np.clip(uf(uf(on,int(.20*SR)),int(.20*SR)),0,1)
n=int(2.4*SR); r2=np.random.default_rng(5); ir=r2.normal(0,1,(n,2))*np.exp(-np.arange(n)/SR/.42)[:,None]; ir=bp(ir,240,3600); ir[:int(.02*SR)]=0; ir/=np.sqrt((ir**2).sum(0))
def bus(k,cut): d,h=BUS[k]; y=d+(np.stack([fftconvolve(h[:,c],ir[:,c].astype(np.float32))[:N] for c in(0,1)],1)*.55).astype(np.float32); y=hp(y,34).astype(np.float32); m=bp(y,350,3400,1).astype(np.float32); y=y-m*(.42*on)[:,None]; return y*(10**(-cut*on/20))[:,None].astype(np.float32)
mus=bus('mus',6.5)*10**(7.6/20); fx=bus('fx',4.5)*10**(6.2/20)
sb=butter(4,[300,4500],'band',fs=SR,output='sos'); vb=sosfilt(sb,vo.mean(1))**2; bb=sosfilt(sb,(mus+fx).mean(1))**2; gx=np.zeros(N)
for q in W:                                             # and a floor under it all: his voice at least 20 dB clear of everything else in the band speech lives in
    a,b=int(q[0][1]*SR),int(q[-1][2]*SR); r=10*np.log10(vb[a:b].mean()/(bb[a:b].mean()+1e-12)); gx[max(0,a-int(.14*SR)):b+int(.10*SR)]=min(0,r-20.)
gx=uf(uf(gx,int(.18*SR)),int(.18*SR)); g=(10**(gx/20))[:,None].astype(np.float32); bed=(mus+fx)*g+HIT.astype(np.float32); del mus,fx
M=vo+bed; M*=OUTG; pk=mx(np.abs(M).max(1),int(.004*SR)); g_=np.minimum(1,.80/np.maximum(pk,1e-6)); g_=uf(mn(g_,int(.006*SR)),int(.006*SR)); M=M*g_[:,None]; k_=np.clip((END-.03-TT)/2.2,0,1); M*=(np.minimum(TT/.02,1)*k_*k_*(3-2*k_))[:,None]
sf.write(O+'bedE.wav',bed,SR,subtype='PCM_24'); sf.write(O+'mixE.wav',M,SR,subtype='PCM_24'); print('limiter at most',round(-20*np.log10(g_.min()),1),'dB at',round(float(g_.argmin()/SR),2),'| line gains',np.round(G,1).tolist())
print(sh(['ffmpeg','-hide_banner','-i',O+'mixE.wav','-af','ebur128=peak=true','-f','null','-'],capture_output=True,text=True).stderr[-420:])
