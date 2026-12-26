"""one-line scorecard per file"""
import sys,torch,torchaudio,numpy as np,soundfile as sf,librosa,parselmouth; torch.set_num_threads(2)
if not hasattr(torchaudio,'list_audio_backends'): torchaudio.list_audio_backends=lambda:['soundfile']
from speechbrain.inference.classifiers import EncoderClassifier
A=EncoderClassifier.from_hparams(source='Jzuluaga/accent-id-commonaccent_ecapa',savedir='accm'); le=A.hparams.label_encoder
from audiobox_aesthetics.infer import initialize_predictor
P=initialize_predictor()
sys.path.insert(0,'sm/SpeechMOS-1.2.0')
from speechmos.utmos22.strong.model import UTMOS22Strong
M=UTMOS22Strong(); M.load_state_dict(torch.load('utm/u.pt',map_location='cpu',weights_only=True)); M.eval()
from faster_whisper import WhisperModel
W=WhisperModel('small.en',device='cpu',compute_type='int8',cpu_threads=2)
for f in sys.argv[1:]:
    y,sr=sf.read(f); y=(y if y.ndim==1 else y.mean(1)).astype(np.float32)[:sr*20]; y6=librosa.resample(y,orig_sr=sr,target_sr=16000); S=np.mean([A.classify_batch(torch.tensor(y6[i:i+80000])[None])[0].squeeze().numpy() for i in range(0,max(1,len(y6)-24000),32000)],0); g=lambda n: round(float(S[le.encode_label(n)]),2)
    q=P.forward([{'path':torch.tensor(y)[None],'sample_rate':sr}])[0]
    with torch.no_grad(): mo=float(M(torch.tensor(y6)[None],16000)[0])
    p=parselmouth.Sound(y.astype(np.float64),sr).to_pitch(time_step=.01,pitch_floor=60,pitch_ceiling=350).selected_array['frequency']; v=p[p>0]
    sp=np.abs(librosa.stft(y,n_fft=2048)); fr=librosa.fft_frequencies(sr=sr,n_fft=2048); e=(sp**2).mean(1); hf=10*np.log10(e[(fr>2000)&(fr<5000)].sum()/e[(fr>150)&(fr<1000)].sum())
    seg,_=W.transcribe(y6,beam_size=3); tx=' '.join(s.text.strip() for s in seg)
    print(f"{f.split('/')[-1]:22} Eng {g('england')} Sco {g('scotland')} US {g('us')} Aus {g('australia')} top {le.decode_ndim(int(S.argmax()))} | PQ {q['PQ']:.2f} CE {q['CE']:.2f} MOS {mo:.2f} | pitch {np.median(v):.0f} var {(12*np.log2(v/np.median(v))).std():.1f}st | clarity {hf:.1f}dB | {len(y)/sr:.1f}s | {tx}",flush=True)
