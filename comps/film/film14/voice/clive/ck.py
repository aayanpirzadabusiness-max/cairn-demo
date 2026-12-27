import sys; sys.path[:0]=['/tmp/w/r5']; from ear import *; f=sys.argv[1]; os.chdir('/tmp/w/voice'); import torchaudio,parselmouth
if not hasattr(torchaudio,'list_audio_backends'): torchaudio.list_audio_backends=lambda:['soundfile']
from speechbrain.inference.classifiers import EncoderClassifier; from faster_whisper import WhisperModel
A=EncoderClassifier.from_hparams(source='Jzuluaga/accent-id-commonaccent_ecapa',savedir='accm'); le=A.hparams.label_encoder
y,sr=librosa.load(f,sr=None,mono=True); y6=librosa.resample(y,orig_sr=sr,target_sr=16000); print(' '.join(s.text.strip() for s in WhisperModel('small.en',device='cpu',compute_type='int8',cpu_threads=2).transcribe(y6,beam_size=5)[0]))
S=np.mean([A.classify_batch(torch.tensor(y6[i:i+80000])[None])[0].squeeze().numpy() for i in range(0,len(y6)-24000,32000)],0); print('accent',{q:round(float(S[le.encode_label(q)]),2) for q in('england','scotland','us','australia','ireland')},le.decode_ndim(int(S.argmax())))
E=[ear(c,sr) for c in chunks(y,sr,2.5,7.)]; print({k:round(float(np.mean([e[k] for e in E])),2) for k in E[0]}); p=parselmouth.Sound(y.astype(np.float64),sr).to_pitch(time_step=.01,pitch_floor=60,pitch_ceiling=330).selected_array['frequency']; v=p[p>0]; print('pitch',round(float(np.median(v))),'spread',round(float(12*np.std(np.log2(v/np.median(v)))),1),'length',round(len(y)/sr,1))
