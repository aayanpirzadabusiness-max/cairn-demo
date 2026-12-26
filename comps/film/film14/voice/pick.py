"""score every take: words heard, how well they line up, how it sounds, how it fits its places"""
import sys,os,json,re,glob,numpy as np,soundfile as sf,librosa,torch,torchaudio; os.chdir('/tmp/w/voice'); sys.path[:0]=['/tmp/w/voice']; torch.set_num_threads(2)
from fa import align
exec(open('/tmp/w/r5/scr.py').read()); from faster_whisper import WhisperModel; WM=WhisperModel('small.en',device='cpu',compute_type='int8',cpu_threads=2)
from audiobox_aesthetics.infer import initialize_predictor; PR=initialize_predictor(); sys.path.insert(0,'sm/SpeechMOS-1.2.0'); from speechmos.utmos22.strong.model import UTMOS22Strong; M=UTMOS22Strong(); M.load_state_dict(torch.load('utm/u.pt',map_location='cpu',weights_only=True)); M.eval()
OLD=json.load(open('/tmp/w/r5/wordsE.dean.json')); F='/tmp/w/r5/takes.json'; R=json.load(open(F)) if os.path.exists(F) else {}
for n,ids,L in P:
    for f in sorted(glob.glob(f'/tmp/w/r5/g/{n}_*.wav')):
        k=os.path.basename(f)[:-4]
        if k in R: continue
        y,sr=sf.read(f); y=y.astype(np.float32); y6=librosa.resample(y,orig_sr=sr,target_sr=16000); T=' '.join(L); A=align(y6,T); C=[len(re.sub(r"[^A-Z' ]",' ',q.upper().replace('-',' ')).split()) for q in L]; B=[];c=0
        for q in C: B.append(A[c:c+q]); c+=q
        q=PR.forward([{'path':torch.tensor(y)[None],'sample_rate':sr}])[0]
        with torch.no_grad(): mo=float(M(torch.tensor(y6)[None],16000)[0])
        import parselmouth; p=parselmouth.Sound(y.astype(np.float64),sr).to_pitch(time_step=.01,pitch_floor=60,pitch_ceiling=350).selected_array['frequency']; v=p[p>0]
        tx=' '.join(s.text.strip() for s in WM.transcribe(y6,beam_size=3)[0])
        over=[]
        for i,b in zip(ids,B): d=b[-1][1]-b[0][0]; o=OLD[i][-1][2]-OLD[i][0][1]; nx=(OLD[i+1][0][1] if i+1<len(OLD) else 1e9)-OLD[i][0][1]; over.append((i,round(d,2),round(o,2),round(nx-d,2)))
        R[k]=dict(pq=round(q['PQ'],2),mos=round(mo,2),f0=round(float(np.median(v))),low=round(min(a[2] for a in A),2),mean=round(float(np.mean([a[2] for a in A])),2),lines=[[list(map(float,a)) for a in b] for b in B],over=over,tx=tx); json.dump(R,open(F,'w'))
        print(f"{k:9} PQ {R[k]['pq']} MOS {R[k]['mos']} f0 {R[k]['f0']} fit(min gap) {min(o[3] for o in over)} tight {[o for o in over if o[3]<.24]} low {R[k]['low']} | {tx}",flush=True)
