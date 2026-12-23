"""The film's own sound, made from scratch so nobody else owns any of it. Clock is the film's (seconds)."""
import numpy as np; from scipy.signal import butter,sosfilt,fftconvolve,sosfiltfilt; from scipy.io import wavfile
SR=48000; DUR=25.6; N=int(SR*DUR); rng=np.random.default_rng(7); T=np.arange(N)/SR; mix=np.zeros((N,2)); wet=np.zeros((N,2)); f=lambda m:440*2**((m-69)/12)
def put(x,t,g=1.,pan=0.,w=0.,bus=None):
    i=int(t*SR); x=np.asarray(x); x=x if x.ndim==2 else np.stack([x*np.cos((pan+1)*np.pi/4)*1.414,x*np.sin((pan+1)*np.pi/4)*1.414],1); a=max(0,-i); i=max(i,0); n=min(len(x)-a,N-i)
    if n>0: mix[i:i+n]+=x[a:a+n]*g*(1-w*.35); wet[i:i+n]+=x[a:a+n]*g*w
def bp(x,a,b,o=2): return sosfilt(butter(o,[a/(SR/2),min(b/(SR/2),.99)],'band',output='sos'),x,axis=0)
def lp(x,a,o=2): return sosfilt(butter(o,min(a/(SR/2),.99),output='sos'),x,axis=0)
def hp(x,a,o=2): return sosfilt(butter(o,a/(SR/2),'high',output='sos'),x,axis=0)
def env(n,a,d,p=2.): t=np.arange(n)/SR; return np.clip(t/max(a,1e-4),0,1)*np.exp(-np.maximum(t-a,0)/d)
def saw(fr,n,det=0,ph=0.):
    p=(fr*(1+det)*np.arange(n)/SR+ph)%1; dt=fr/SR; y=2*p-1; m=p<dt; q=p[m]/dt; y[m]-=q+q-q*q-1; m=p>1-dt; q=(p[m]-1)/dt; y[m]-=q*q+q+q+1; return y
def pad(notes,t,d,g,cut0,cut1,att=.9,rel=1.4):
    n=int((d+rel)*SR); x=np.zeros((n,2))
    for m in notes:
        for k in range(5):
            s=saw(f(m),n,(k-2)*.0032+rng.normal(0,.0004),rng.random()); a=(k-2)/2*.8; x[:,0]+=s*(1-a)/2; x[:,1]+=s*(1+a)/2
    x/=len(notes)*2.2; t_=np.arange(n)/SR; e=np.clip(t_/att,0,1)**1.3*np.clip((d+rel-t_)/rel,0,1)**1.3; B=2048; o=np.zeros_like(x); K=10; # gliding filter in overlapping blocks
    L=[lp(x,cut0*(cut1/cut0)**(j/(K-1)),3) for j in range(K)]; p=np.clip(t_/d,0,1)*(K-1); i=np.minimum(p.astype(int),K-2); w=(p-i)[:,None]; S=np.stack(L); o=S[i,np.arange(n)]*(1-w)+S[i+1,np.arange(n)]*w; put(o*e[:,None],t,g,w=.55)
def pluck(m,t,g,pan=0,d=.32,br=5.): n=int(1.4*SR); t_=np.arange(n)/SR; x=np.sin(2*np.pi*f(m)*t_+br*.25*np.sin(2*np.pi*f(m)*2.0*t_)*np.exp(-t_/.07))*env(n,.003,d); put(x,t,g,pan,.6)
def bell(m,t,g,d=1.1,pan=0): n=int(3.2*SR); t_=np.arange(n)/SR; x=sum(a*np.sin(2*np.pi*f(m)*r*t_)*np.exp(-t_/(d*q)) for r,a,q in((1,1,1),(2.0,.45,.7),(3.01,.18,.45),(4.2,.09,.3)))*np.clip(t_/.004,0,1); put(x,t,g,pan,.8)
def boom(t,g,f0=74,f1=36,d=.9): n=int(3*SR); t_=np.arange(n)/SR; fr=f1+(f0-f1)*np.exp(-t_/.07); x=np.sin(2*np.pi*np.cumsum(fr)/SR)*env(n,.004,d); x+=lp(rng.normal(0,1,n),190)*env(n,.003,.09)*1.1; put(np.tanh(x*1.5)*.8,t,g,0,.22)
def kick(t,g): n=int(.5*SR); t_=np.arange(n)/SR; fr=45+75*np.exp(-t_/.028); put(np.sin(2*np.pi*np.cumsum(fr)/SR)*env(n,.002,.13),t,g)
def tick(t,g,pan=0,c=6200): n=int(.05*SR); put(bp(rng.normal(0,1,n),c*.7,c*1.35)*env(n,.0008,.009),t,g,pan,.18)
def whoosh(t,d,g,a=260,b=3000,peak=.6,pan=(-.5,.5)):
    n=int(d*SR); u=np.arange(n)/n; x=rng.normal(0,1,(n,2)); K=9; S=np.stack([bp(x,a*(b/a)**(j/(K-1))*.6,a*(b/a)**(j/(K-1))*1.7) for j in range(K)]); q=np.where(u<peak,u/peak,1-(u-peak)/(1-peak)); p=np.clip(q,0,1)*(K-1); i=np.minimum(p.astype(int),K-2); w=(p-i)[:,None]; y=S[i,np.arange(n)]*(1-w)+S[i+1,np.arange(n)]*w; e=np.clip(q,0,1)**2.2; pn=pan[0]+(pan[1]-pan[0])*u; y*=e[:,None]; y[:,0]*=np.cos((pn+1)*np.pi/4)*1.4; y[:,1]*=np.sin((pn+1)*np.pi/4)*1.4; put(y,t,g,w=.35)
def tap(t,g=1.): n=int(.12*SR); t_=np.arange(n)/SR; put(np.sin(2*np.pi*(190+240*np.exp(-t_/.006))*t_)*env(n,.0008,.018)*1.0+bp(rng.normal(0,1,n),1800,5200)*env(n,.0005,.005)*.55,t,g,.1,.22)
B=.6625; D0=4.45
# the room, before anything is on
n=N; air=lp(rng.normal(0,1,(n,2)),520); put(air*(np.clip(T/.8,0,1)*np.clip((5.2-T)/1.2,0,1))[:,None],0,.045,w=.2); hum=np.sin(2*np.pi*49*T)+.4*np.sin(2*np.pi*98*T); put(hum*np.clip(T/1.,0,1)*np.clip((4.9-T)/.8,0,1),0,.028)
boom(.60,.42,62,40,.5); bell(74,.64,.055); bell(81,.72,.035,pan=.3)
pad([38,50,57,65],.8,3.6,.30,180,1900,1.4,.35); whoosh(1.35,1.5,.16,300,2200,.45)
for i in range(14): tick(1.75+i*.17,.10+.05*(i/14),(-1)**i*.4,5200+i*120)
whoosh(2.75,1.75,.50,180,4200,.93,(0,0))
# out of the dive: the pulse starts
boom(D0,.95); CH=[([38,50,57,64,65],38),([34,53,58,62,69],34),([41,53,60,64,69],41),([36,52,55,62,67],36)]
bar=4*B
for k in range(7):
    ch,b=CH[k%4]; t=D0+k*bar
    if t>21.6: break
    d=min(bar,21.9-t); pad(ch[1:],t,d,.24,650,1500 if k<3 else 2100,.25,.8)
    for q in range(4):
        tt=t+q*B
        if tt<21.4:
            kick(tt,.50); n_=int(B*.92*SR); s=(saw(f(b),n_)*.5+np.sin(2*np.pi*f(b)*np.arange(n_)/SR))*env(n_,.02,.34); put(lp(s,240),tt,.30)
            tick(tt+B/2,.17,.25,7600); tick(tt+B*.75,.08,-.3,8800)
ARP=[[62,69,74,77,81,77,74,69],[58,65,70,74,77,74,70,65],[60,65,69,72,77,72,69,65],[60,64,67,72,76,72,67,64]]
for i in range(int((21.2-D0)/(B/2))):
    t=D0+i*B/2; k=int((t-D0+1e-6)//bar); m=ARP[k%4][i%8]+(12 if 9.5<t<11.75 else 0); g=.040+.03*(9.5<t<11.75); pluck(m,t,g,.55*np.sin(i*1.3)); pluck(m,t+B*.75,g*.4,-.6*np.sin(i*1.3))
# what happens on the screen
def up(t,g=.42,d=1.0): whoosh(t,d,g,220,2600,.55)
bell(86,7.10,.12,.5,.25); bell(81,7.27,.12,.6,.25); bell(86,7.80,.07,.4,.25); bell(81,7.97,.07,.5,.25); up(7.3,.34,1.0); up(8.3,.36,.8); tap(9.35,.55); up(9.80,.34,1.0)
for i in range(22): tick(9.65+2.05*(i/22)**.93,.10+.10*i/22,-.5+i/22,3600+i*110)
bell(81,11.66,.09); up(11.72,.36,.8); tap(12.40,.6); [bell(m,12.50+i*.075,.075,.9,-.2+.2*i) for i,m in enumerate((76,79,84,88))]
up(13.55,.44,1.2); rs=int(1.5*SR); r=np.zeros((rs,2)); t_=np.arange(rs)/SR
for m in(86,89,93,98): r+=np.stack([np.sin(2*np.pi*f(m)*(1+.0015*s)*t_) for s in(-1,1)],1)
put(r[::1]*((t_/1.5)**3)[:,None]*.25,14.15,.10,w=.8); bell(93,15.65,.05,.9)
up(16.55,.36,.95); up(19.0,.44,1.3)
# black, and the name
whoosh(21.35,1.05,.30,200,2400,.9,(0,0)); boom(22.35,1.05,70,33,1.5); pad([38,50,57,62,66,69],22.35,1.7,.34,700,2600,.05,1.5); [bell(m,22.45+i*.11,.07,1.6,-.3+.2*i) for i,m in enumerate((74,78,81,86))]
# one hall for everything, then a gentle master
L=int(3.0*SR); ir=rng.normal(0,1,(L,2))*np.exp(-np.arange(L)/SR/.62)[:,None]; ir=hp(lp(ir,5200),230); ir[:int(.012*SR)]=0; ir/=np.sqrt((ir**2).sum(0)); rv=np.stack([fftconvolve(wet[:,c],ir[:,c])[:N] for c in(0,1)],1); m=mix+rv*.62
m=hp(m,28); e=np.sqrt(lp((m**2).mean(1),6)+1e-9); thr=.13; g=np.where(e>thr,(thr/e)**.45,1); m*=g[:,None]; m=np.tanh(m*1.75/np.abs(m).max()*1.15)/np.tanh(1.75*1.15); m*=np.clip((DUR-T)/1.6,0,1)[:,None]**.8*.76; wavfile.write('/tmp/w/vid/out/sound.wav',SR,(m*32767).astype(np.int16)); r=lambda a,b:20*np.log10(np.sqrt((m[int(a*SR):int(b*SR)]**2).mean())+1e-9)
print('peak',np.abs(m).max().round(3),[(a,round(r(a,a+2),1)) for a in range(0,25,2)])
