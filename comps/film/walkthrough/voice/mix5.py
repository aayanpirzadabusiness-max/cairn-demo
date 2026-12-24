"""lays the chosen lines on the film, treats the voice like a broadcast read, tucks the music under it, and writes when every word is heard"""
import json,sys,numpy as np,soundfile as sf,librosa,subprocess; sys.path.insert(0,'/tmp/w/walk'); from script import S as SC,BY
src=open('/tmp/w/voice/mix.py').read(); a=src.index('def peq'); b=src.index('vo=np.zeros'); from scipy.signal import butter,sosfilt,sosfiltfilt,lfilter,fftconvolve; from scipy.ndimage import minimum_filter1d,maximum_filter1d,uniform_filter1d
SR=48000; DUR=136.5; N=int(SR*DUR); exec(src[a:b]); B={int(k):v for k,v in json.load(open('best5.json')).items()}
# lines that wait for the picture: from this word on, start again at this second
WAIT={13:[('if',45.25),('all',47.55)],16:[('and',62.95)],21:[('and',84.35)],27:[('you',111.35)]}; SLOW=json.load(open('pace3.json')) if len(sys.argv)>1 and sys.argv[1]=='pace' else {}
vo=np.zeros(N); T={}; end=0; C={}
def treat(y):  # each line to the same loudness, by its louder half
    e=np.sqrt(np.maximum(0,uniform_filter1d(y**2,int(.05*SR)))); return y*(.085/np.sqrt(np.mean(y[e>.25*e.max()]**2)))
for l,s0,s1,text,*_ in SC:
    x=B[l]
    if x['take'] not in C: y,sr=sf.read(f"/tmp/w/v2/tk5/{x['take']}.wav"); y=y if y.ndim==1 else y.mean(1); C[x['take']]=librosa.resample(y.astype(np.float64),orig_sr=sr,target_sr=SR,res_type='soxr_vhq')
    y=C[x['take']][int(x['a']*SR):int(x['b']*SR)].copy(); f=int(.010*SR); y[:f]*=np.linspace(0,1,f); f=int(.045*SR); y[-f:]*=np.linspace(1,0,f)**1.5; y=treat(y); W=[list(w) for w in x['words']]
    parts=[(0,len(W),max(s0,end+.20),s1)]
    for w,t in WAIT.get(l,[]): i=[k for k,q in enumerate(W) if q[0]==w and k>parts[-1][0]][-1]; p=parts.pop(); parts+=[(p[0],i,p[2],t-.25),(i,p[1],t,s1)]
    en=np.sqrt(np.maximum(0,uniform_filter1d(y**2,int(.02*SR))))
    cut=[0]
    for p in parts[1:]:  # cut in the middle of the quiet before that word
        i=p[0]; lo,hi=int((W[i-1][2]-.01)*SR),int((W[i][1]+.02)*SR); q=en[lo:hi]; m=q<max(1.6*q.min(),.004); r=np.where(m)[0]; c=lo+int(r[-1]) if len(r) else (lo+hi)//2; cut.append(max(lo,c-int(.03*SR)))
    cut.append(len(y))
    for n,p in enumerate(parts):
        z=y[cut[n]:cut[n+1]].copy(); off=cut[n]/SR; d=len(z)/SR; room=p[3]-p[2]; r=1.
        if n: f=int(.008*SR); z[:f]*=np.linspace(0,1,f)
        if n<len(parts)-1: f=int(.03*SR); z[-f:]*=np.linspace(1,0,f)
        # too long for its scene: first the longer pauses are trimmed, and only then is he hurried, by 3% at the most
        idx=list(range(p[0],p[1])); need=d-.05-room
        for q in sorted(range(len(idx)-1),key=lambda q:-(W[idx[q+1]][1]-W[idx[q]][2])):
            if need<=0: break
            g0,g1=W[idx[q]][2],W[idx[q+1]][1]; take=min(need,g1-g0-.30)
            if take<=.03: continue
            i0,i1=int((g0+.06-off)*SR),int((g1-.05-off)*SR); w_=int(.03*SR); E_=np.convolve(z[i0:i1]**2,np.ones(w_)/w_,'same'); cutn=int(take*SR); best=min(range(0,max(1,len(E_)-cutn),240),key=lambda a:E_[a]+E_[min(len(E_)-1,a+cutn)]); a0=i0+best; f=int(.012*SR); left=z[:a0].copy(); right=z[a0+cutn:].copy(); left[-f:]*=np.linspace(1,0,f); right[:f]*=np.linspace(0,1,f); z=np.concatenate([left[:-f],left[-f:]+right[:f],right[f:]]); sh=(cutn+f)/SR; need-=sh
            for k in range(idx[q+1],p[1]): W[k][1]-=sh; W[k][2]-=sh
        d=len(z)/SR; ww=[W[k] for k in idx]; gg=[ww[q+1][1]-ww[q][2] for q in range(len(ww)-1)]; rate=len(ww)/max(.1,ww[-1][2]-ww[0][1]-sum(q-.12 for q in gg if q>.25))
        if len(ww)>=4 and rate>4.55: r=max(.90,4.45/rate)  # the quick ones are eased back towards the pace he liked
        if (d-.05)/r>room: r=min(1.03,(d-.05)/room)
        if str(l) in SLOW: r=SLOW[str(l)]
        if abs(r-1)>.004: sf.write('_a.wav',z,SR); subprocess.run(['ffmpeg','-v','error','-y','-i','_a.wav','-af',f'rubberband=tempo={r:.4f}:formant=preserved:pitchq=quality','_b.wav']).returncode==0 or subprocess.run(['ffmpeg','-v','error','-y','-i','_a.wav','-af',f'atempo={r:.4f}','_b.wav'],check=True); z,_=sf.read('_b.wav'); d=len(z)/SR
        st=max(p[2],end+.12) if n else p[2]; j=int(st*SR); vo[j:j+len(z)]+=z[:N-j]; end=st+d; T.setdefault(l,[]); T[l]+=[[round(st+(w[1]-off)/r,3),round(st+(w[2]-off)/r,3)] for w in W[p[0]:p[1]]]; print(f"{l:2d} {st:6.2f} {T[l][-1][1]:6.2f} (done by {p[3]:6.2f}{'  LATE' if T[l][-1][1]>p[3]+.02 else ''}) x{r:.2f} {x['take']} {' '.join(w[0] for w in W[p[0]:p[1]])}")
json.dump(T,open('/tmp/w/walk/words.json','w'))
exec(src[src.index("x=sosfilt(butter(3,72"):].replace("x=peq(x,3100,2.4,.8); x=shelf(x,7500,3.0)","x=peq(x,3100,1.5,.8); x=shelf(x,8000,.8)").replace("*.085\nmu","*.07\nmu"))
