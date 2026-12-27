import sys; sys.path.insert(0,'/tmp/w/r6'); from ph import *
SR=Y[0][1]; assert SR==Y[1][1]==Y[2][1]; ref=lambda x: np.sqrt(np.mean(x[np.abs(x)>.01]**2)); r=[ref(Y[c][0]) for c in range(3)]; a=Y[0][0]; b=Y[2][0]*r[0]/r[2]; d=Y[1][0]*r[0]/r[1]; ix=lambda t: int(round(t*SR))
def join(x,y,tx,ty,xf=.012,srch=.006):
    """x up to tx, then y from ty; slide y a little so the waves line up"""
    n=ix(xf); i=ix(tx); u=x[i-n:i]; best=None
    for k in range(-ix(srch),ix(srch)): j=ix(ty)+k; v=y[j-n:j]; c=float((u*v).sum()/np.sqrt((u*u).sum()*(v*v).sum()+1e-12)); best=max(best or (-9,0),(c,j))
    c,j=best; w=.5-.5*np.cos(np.linspace(0,np.pi,n)); print('fit',round(c,2),'level',round(20*np.log10(np.sqrt((y[j-n:j]**2).mean()/(u**2).mean())),1),'dB'); return np.concatenate([x[:i-n],u*(1-w)+y[j-n:j]*w]),j
B=None
for tx in np.arange(14.05,14.095,.005):
    for ty in np.arange(32.015,32.05,.005):
        n=ix(.012); u=a[ix(tx)-n:ix(tx)]
        for k in range(-ix(.004),ix(.004),3): v=b[ix(ty)+k-n:ix(ty)+k]; c=float((u*v).sum()/np.sqrt((u*u).sum()*(v*v).sum())); lv=20*np.log10(np.sqrt((v**2).mean()/(u**2).mean())); q=c-.04*abs(lv); B=max(B or (-9,),(q,c,lv,tx,ix(ty)+k))
q,c,lv,tx,j=B; print('your>reg',round(c,2),round(lv,1),'dB at',round(tx,3),round(j/SR,3)); n=ix(.012); w=.5-.5*np.cos(np.linspace(0,np.pi,n)); i=ix(tx); head=np.concatenate([a[:i-n],a[i-n:i]*(1-w)+b[j-n:j]*w])
B=None
for te in np.arange(32.64,32.685,.004):
    for ts in np.arange(42.44,42.52,.004):
        n2=ix(.016); u=b[ix(te)-n2:ix(te)]; v=d[ix(ts)-n2:ix(ts)]; c=float((u*v).sum()/np.sqrt((u*u).sum()*(v*v).sum())); lv=20*np.log10(np.sqrt((v**2).mean()/(u**2).mean())); B=max(B or (-9,),(c-.03*abs(lv),c,lv,ix(te),ix(ts)))
q,c,lv,i2,j2=B; print('n>s',round(c,2),round(lv,1),'dB at',round(i2/SR,3),round(j2/SR,3)); w2=.5-.5*np.cos(np.linspace(0,np.pi,n2)); g=10**(-np.clip(lv,-4,4)/20); tail=d[j2-n2:ix(42.70)]*np.linspace(g,.9,ix(42.70)-j2+n2); f=ix(.03); tail[-f:]*=np.linspace(1,0,f)
out=np.concatenate([head,b[j:i2-n2],b[i2-n2:i2]*(1-w2)+tail[:n2],tail[n2:],np.zeros(ix(.12))]); st=ix(14.52); f=ix(.02); rest=a[st:].copy(); rest[:f]*=np.linspace(0,1,f); full=np.concatenate([out,rest]); sf.write('/tmp/w/r6/c0f.wav',full,SR); sf.write('/tmp/w/r6/reg.wav',out[ix(13.6):],SR); print('phrase',round((len(out)-ix(13.6))/SR,2),'s')
from faster_whisper import WhisperModel; W=WhisperModel('small.en',device='cpu',compute_type='int8',cpu_threads=2)
for f in('reg.wav','c0f.wav'): y,s=sf.read('/tmp/w/r6/'+f); y=y[ix(13.4):ix(18.5)] if f=='c0f.wav' else y; print(f,'|',' '.join(q.text for q in W.transcribe(np.pad(librosa.resample(y.astype(np.float32),orig_sr=s,target_sr=16000),4000),beam_size=5)[0]))
Y['x']=(full,SR,None); show('x',13.6,15.0)
