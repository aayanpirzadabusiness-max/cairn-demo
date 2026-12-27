import sys; sys.path[:0]=['/tmp/w/voice','/tmp/w/r6']; import os,soundfile as sf,librosa,numpy as np,re,parselmouth; os.chdir('/tmp/w/voice'); from fa import align; from s import S,CH
norm=lambda s: re.sub(r"[^a-z' ]",' ',s.lower().replace('-',' ')).split()
SP={'£460.':'four hundred sixty pounds','£1,440.':'one thousand four hundred forty pounds','1':'one'}
Y={}
for c,(a,b) in enumerate(CH):
    y,sr=sf.read(f'/tmp/w/r6/c{c}.wav'); W=[(i,j,w,n) for i in sorted(S) if a<=i<=b for j,w in enumerate(S[i].split()) for n in norm(SP.get(w,w))]; A=align(librosa.resample(y.astype(np.float32),orig_sr=sr,target_sr=16000),' '.join(x[3] for x in W)); Y[c]=(y,sr,[(x[0],x[1],x[3],round(float(q[0]),3),round(float(q[1]),3)) for x,q in zip(W,A)])
def show(c,a,b):
    y,sr,_=Y[c]; x=y[int(a*sr):int(b*sr)]; hop=int(sr*.01); F=np.abs(librosa.stft(x,n_fft=1024,hop_length=hop))**2; fr=librosa.fft_frequencies(sr=sr,n_fft=1024); e=lambda l,h: np.round(10*np.log10(F[(fr>=l)&(fr<h)].sum(0)+1e-9)).astype(int); p=parselmouth.Sound(x.astype(np.float64),sr).to_pitch(time_step=.01,pitch_floor=65,pitch_ceiling=300).selected_array['frequency']
    n=F.shape[1]; print('t   ',[round(a+i*.01,2) for i in range(0,n,5)]); print('low ',e(80,500).tolist()); print('mid ',e(500,2200).tolist()); print('sh  ',e(2200,4500).tolist()); print('s   ',e(5000,9000).tolist()); print('f0  ',np.round(p).astype(int).tolist())
if __name__=='__main__':
    for c,w in((0,(5,)),(2,(71,)),(1,(48,))): print(c,[q for q in Y[c][2] if q[0] in w])
    g=lambda c,i,w: next(q for q in Y[c][2] if q[0]==i and q[2]==w)
    a=g(0,5,'give'); b=g(0,5,'regs'); print('GIVE US YOUR REGS'); show(0,a[3]-.05,b[4]+.1); a=g(2,71,'one'); b=g(2,71,'registration'); print('ONE REGISTRATION'); show(2,a[3]-.05,b[4]+.2); b=g(1,48,'buttons'); print('BUTTONS'); show(1,b[3]-.05,b[4]+.3)
