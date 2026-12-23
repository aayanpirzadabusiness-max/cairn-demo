import json,sys,torch,numpy as np,soundfile as sf,librosa,urllib.request; from transformers import Wav2Vec2ForCTC; from huggingface_hub import hf_hub_download
n='facebook/wav2vec2-lv-60-espeak-cv-ft'; m=Wav2Vec2ForCTC.from_pretrained(n).eval(); v={i:t for t,i in json.load(open(hf_hub_download(n,'vocab.json'))).items()}; P=json.load(open('pick.json')); G=json.load(open('groups.json'))
def ph(f,a,b):
    y,sr=sf.read(f); y=librosa.resample(y[int(a*sr):int(b*sr)].astype(np.float32),orig_sr=sr,target_sr=16000); y=(y-y.mean())/(y.std()+1e-7)
    with torch.no_grad(): i=m(torch.tensor(y)[None]).logits[0].argmax(-1).tolist()
    return ' '.join(v[k] for j,k in enumerate(i) if (j==0 or k!=i[j-1]) and v[k][0]!='<')
for a in sys.argv[1:]:
    k,l=a.split(':'); g,s=k.split('_'); c=P[k]['cuts'][G[int(g)].index(int(l))]; print(a,ph(f'tk/g{int(g):02d}_{s}.wav',*c),flush=True)
