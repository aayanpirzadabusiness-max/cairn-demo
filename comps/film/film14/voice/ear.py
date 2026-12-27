"""the listeners: five models trained on people's ratings, plus two others. ear(files) -> dict of scores"""
import sys,os,json,torch,numpy as np,soundfile as sf,librosa; torch.set_num_threads(2); sys.path[:0]=['/tmp/w/dl/vj/repo','/tmp/w/voice/sm/SpeechMOS-1.2.0']
from transformers import AutoModel
from voicejudge import modeling as MD
S=AutoModel.from_pretrained('/tmp/w/dl/vj/hub'); S.requires_grad_(False); S.eval()
DIM=['naturalness','expressiveness','punctuation_pause','in_sentence_pause','intelligibility']; HD={}
class H(torch.nn.Module):
    def __init__(s,d):
        super().__init__(); w=torch.load(f'/tmp/w/dl/vj/{d}/model.pt',map_location='cpu',weights_only=True); c=json.load(open(f'/tmp/w/dl/vj/{d}/config.json'))['model']; s.ix=c['ssl_layer_indices']; s.w=w['layer_logits'].softmax(0); s.p=torch.nn.Sequential(torch.nn.Linear(768,256),torch.nn.LayerNorm(256)); s.p.load_state_dict({k[11:]:v for k,v in w.items() if k.startswith('projection.')}); L=torch.nn.TransformerEncoderLayer(256,8,1024,.1,'gelu',batch_first=True,norm_first=True); s.t=torch.nn.TransformerEncoder(L,2,norm=torch.nn.LayerNorm(256),enable_nested_tensor=False); s.t.load_state_dict({k[17:]:v for k,v in w.items() if k.startswith('head.transformer.')}); s.c=w['head.scorer.weight'][0]; s.eval()
    def forward(s,hs): x=sum(a*hs[i] for a,i in zip(s.w,s.ix)); x=s.t(torch.nn.functional.gelu(s.p(x)))[0]; return float(torch.cat([x.mean(0),x.amax(0),x.var(0,unbiased=False).clamp_min(1e-5).sqrt()])@s.c)
for d in DIM: HD[d]=H(d)
from speechmos.utmos22.strong.model import UTMOS22Strong
UT=UTMOS22Strong(); UT.load_state_dict(torch.load('/tmp/w/voice/utm/u.pt',map_location='cpu',weights_only=True)); UT.eval()
def ear(y,sr):
    y=librosa.resample(y.astype(np.float32),orig_sr=sr,target_sr=16000); z=(y-y.mean())/np.sqrt(y.var()+1e-7)
    with torch.no_grad(): hs=S(torch.tensor(z)[None].float(),output_hidden_states=True).hidden_states; o={d:HD[d](hs) for d in DIM}; o['utmos']=float(UT(torch.tensor(y/np.abs(y).max()*.7)[None],16000)[0])
    return o
def chunks(y,sr,lo=3.,hi=9.):
    iv=librosa.effects.split(y,top_db=34,frame_length=2048,hop_length=512); o=[]; a=None
    for s,e in iv:
        if a is None: a,b=s,e
        elif (e-a)/sr>hi or ((s-b)/sr>.35 and (b-a)/sr>lo): o.append((a,b)); a,b=s,e
        else: b=e
    if a is not None: o.append((a,b))
    return [y[max(0,int(a-.05*sr)):int(b+.1*sr)] for a,b in o if (b-a)/sr>1.6]
if __name__=='__main__':
    import glob
    G='/tmp/w/r5/'; g=lambda *p: sorted(sum([glob.glob(q) for q in p],[]))
    P={'dean (liked)':[G+f for f in('d0.wav','h0.wav','n0.wav','k0b.wav','j0.wav')],'george (now)':[G+'g/'+v+'.wav' for v in json.load(open(G+'pick.json')).values()],'old film voice (very bad)':['/tmp/w/tl/cam/voice12.wav'],'voxcpm2':g(G+'nv/vx_*.wav'),'kokoro george':[G+'nv/ko_george.wav'],'kokoro fable':[G+'nv/ko_fable.wav'],'kokoro lewis':[G+'nv/ko_lewis.wav'],'real: Midlands':['/tmp/w/v2/don/Midlands_Bedfordshire_Dialect.wav'],'real: Louis':['/tmp/w/v2/don/Louis.wav'],'real: Sp46':['/tmp/w/v2/don/Sp46.wav'],'real: 60 people':g('/tmp/w/v2/don/*.wav')[:60]}
    for n,fs in P.items():
        R=[]
        for f in fs:
            y,sr=sf.read(f); y=y if y.ndim==1 else y.mean(1); R+=[ear(c,sr) for c in chunks(y,sr)[:14]]
        if R: print(f"{n:28} n{len(R):3} "+' '.join(f"{k[:9]} {np.mean([r[k] for r in R]):6.2f}±{np.std([r[k] for r in R])/len(R)**.5:.2f}" for k in R[0]),flush=True)
