"""is it the same man? 1 = the same recording, above about .5 = same speaker"""
import sys,soundfile as sf,librosa,torch,torchaudio,numpy as np
if not hasattr(torchaudio,'list_audio_backends'): torchaudio.list_audio_backends=lambda:['soundfile']
from speechbrain.inference.speaker import EncoderClassifier
E=EncoderClassifier.from_hparams(source='speechbrain/spkrec-ecapa-voxceleb',savedir='/tmp/w/voice/spk')
def e(f): y,sr=sf.read(f); y=y if y.ndim==1 else y.mean(1); v=E.encode_batch(torch.tensor(librosa.resample(y.astype(np.float32),orig_sr=sr,target_sr=16000))[None])[0,0]; return v/v.norm()
def floor(f):
    y,sr=sf.read(f); y=y if y.ndim==1 else y.mean(1); n=int(.01*sr); d=20*np.log10(np.sqrt((y[:len(y)//n*n].reshape(-1,n)**2).mean(1))+1e-9); return round(float(np.percentile(d,95)-np.percentile(d,8)),1)
if __name__=='__main__':
  r=e(sys.argv[1])
  for f in sys.argv[2:]: print(f.split('/')[-1],'same man',round(float((e(f)*r).sum()),2),'noise below speech',floor(f),'dB')
