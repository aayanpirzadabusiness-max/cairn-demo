import sys,torch,torchaudio,numpy as np,soundfile as sf,librosa
if not hasattr(torchaudio,'list_audio_backends'): torchaudio.list_audio_backends=lambda:['soundfile']
from speechbrain.inference.classifiers import EncoderClassifier
c=EncoderClassifier.from_hparams(source='Jzuluaga/accent-id-commonaccent_ecapa',savedir='accm'); le=c.hparams.label_encoder
for f in sys.argv[1:]:
    y,sr=sf.read(f); y=y if y.ndim==1 else y.mean(1); y=librosa.resample(y.astype(np.float32),orig_sr=sr,target_sr=16000); S=[]
    for i in range(0,max(1,len(y)-24000),32000): S.append(c.classify_batch(torch.tensor(y[i:i+80000])[None])[0].squeeze().numpy())
    s=np.mean(S,0); o=np.argsort(-s)[:4]; g=lambda n: round(float(s[le.encode_label(n)]),2); print(f,'england',g('england'),'scotland',g('scotland'),'us',g('us'),'| top',[(le.decode_ndim(int(i)),round(float(s[i]),2)) for i in o])
