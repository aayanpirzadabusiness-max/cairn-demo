"""lays the chosen lines on the film, treats the voice like a broadcast read, and tucks the music under it"""
import json,numpy as np,soundfile as sf,librosa,subprocess,sys; from scipy.signal import butter,sosfilt,sosfiltfilt,lfilter,fftconvolve; from scipy.ndimage import minimum_filter1d,maximum_filter1d,uniform_filter1d
SR=48000; DUR=136.5; N=int(SR*DUR); L=json.load(open('lines.json')); G=json.load(open('groups.json')); P=json.load(open('pick.json')); CH=json.load(open('choice.json'))  # line -> take name
def peq(x,f,g,q): A=10**(g/40); w=2*np.pi*f/SR; a=np.sin(w)/(2*q); b=[1+a*A,-2*np.cos(w),1-a*A]; c=[1+a/A,-2*np.cos(w),1-a/A]; return lfilter(np.array(b)/c[0],np.array(c)/c[0],x)
def shelf(x,f,g): A=10**(g/40); w=2*np.pi*f/SR; cs=np.cos(w); al=np.sin(w)/2*np.sqrt(2); s=2*np.sqrt(A)*al; b=[A*((A+1)+(A-1)*cs+s),-2*A*((A-1)+(A+1)*cs),A*((A+1)+(A-1)*cs-s)]; c=[(A+1)-(A-1)*cs+s,2*((A-1)-(A+1)*cs),(A+1)-(A-1)*cs-s]; return lfilter(np.array(b)/c[0],np.array(c)/c[0],x)
def env(x,a,r):  # peak follower, block based for speed
    B=48; e=np.abs(x[:len(x)//B*B]).reshape(-1,B).max(1); o=np.zeros_like(e); ka,kr=np.exp(-B/(a*SR)),np.exp(-B/(r*SR)); y=0.
    for i,v in enumerate(e): y=v+(y-v)*(ka if v>y else kr); o[i]=y
    return np.interp(np.arange(len(x)),np.arange(len(o))*B+B/2,o)
vo=np.zeros(N); T=[]; end=0
for i,(a,b,t) in enumerate(L):
    k=CH[str(i)]; g,s=k.split('_'); c=P[k]['cuts'][G[int(g)].index(i)]; y,sr=sf.read(f'tk/g{int(g):02d}_{s}.wav'); y=y[int(c[0]*sr):int(c[1]*sr)]; y=librosa.resample(y.astype(np.float64),orig_sr=sr,target_sr=SR,res_type='soxr_vhq'); n=len(y); f=int(.012*SR); y[:f]*=np.linspace(0,1,f); f=int(.05*SR); y[-f:]*=np.linspace(1,0,f)**1.5
    st=max(a,end+.22); room=b-st; d=n/SR
    if d>room+.05:  # a touch quicker, never more than 7%
        r=min(1.07,d/room); sf.write('/tmp/w/voice/_a.wav',y,SR); subprocess.run(['ffmpeg','-v','error','-y','-i','_a.wav','-af',f'rubberband=tempo={r:.4f}:formant=preserved:pitchq=quality','_b.wav']).returncode==0 or subprocess.run(['ffmpeg','-v','error','-y','-i','_a.wav','-af',f'atempo={r:.4f}','_b.wav'],check=True); y,_=sf.read('_b.wav'); d=len(y)/SR
    e=np.sqrt(uniform_filter1d(y**2,int(.05*SR))); y=y*(.085/np.sqrt(np.mean(y[e>.25*e.max()]**2))); j=int(st*SR); vo[j:j+len(y)]+=y[:N-j]; end=st+d; T.append((round(st,2),round(end,2),t)); print(f'{st:6.2f} {end:6.2f} (window {b}) {k:5s} {t}')
json.dump(T,open('timing.json','w'))
x=sosfilt(butter(3,72/(SR/2),'high',output='sos'),vo); x=peq(x,210,-2.2,.9); x=peq(x,3100,2.4,.8); x=shelf(x,7500,3.0)
s=sosfilt(butter(2,[5200/(SR/2),9800/(SR/2)],'band',output='sos'),x); es=env(s,.002,.05); ex=env(x,.005,.12)+1e-6; cut=np.clip(es/(ex*.42),1,2.4); x=x-s*(1-1/cut)
e=env(x,.004,.11); th=.10; gr=np.where(e>th,(th/np.maximum(e,1e-6))**(1-1/3.),1); x=x*gr*1.75
rng=np.random.default_rng(3); n=int(.42*SR); ir=rng.normal(0,1,(n,2))*np.exp(-np.arange(n)/SR/.075)[:,None]; ir=sosfilt(butter(2,[260/(SR/2),6500/(SR/2)],'band',output='sos'),ir,axis=0); ir[:int(.009*SR)]=0; ir/=np.sqrt((ir**2).sum(0)); V=np.stack([x,x],1)+np.stack([fftconvolve(x,ir[:,c])[:N] for c in(0,1)],1)*.085
mu,sr=sf.read('/tmp/w/walk/out/sound.wav'); assert sr==SR; mu=mu[:N]; a=(env(vo,.01,.18)>.012).astype(float); a=maximum_filter1d(a,int(.34*SR)); a=np.clip(uniform_filter1d(uniform_filter1d(a,int(.22*SR)),int(.22*SR)),0,1)
md=sosfiltfilt(butter(1,[700/(SR/2),4200/(SR/2)],'band',output='sos'),mu,axis=0); mu=(mu-md*.34*a[:,None])*(10**((-1.6-9.6*a)/20))[:,None]
V=V*2.35; m=V+mu; pk=maximum_filter1d(np.abs(m).max(1),int(.004*SR)); g=np.minimum(1,.84/np.maximum(pk,1e-6)); g=uniform_filter1d(minimum_filter1d(g,int(.006*SR)),int(.006*SR)); m=np.clip(m*g[:,None],-.89,.89); sf.write('voice-only.wav',V,SR); sf.write('/tmp/w/walk/out/mix.wav',m,SR,subtype='PCM_16'); q=lambda z:20*np.log10(np.sqrt((z**2).mean())+1e-9); on=a>.9; print('voice',round(q(V[on]),1),'music under it',round(q(mu[on]),1),'music alone',round(q(mu[a<.05]),1),'limiter max',round(-20*np.log10(g.min()),1),'dB')
