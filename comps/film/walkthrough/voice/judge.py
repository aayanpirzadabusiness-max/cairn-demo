"""marks takes: right words, British accent, natural sound, pitch movement, pace, steadiness.  python judge.py out.json 'text or @file' take.wav…"""
import sys,json,re,difflib,numpy as np,soundfile as sf,librosa,torch,parselmouth,torchaudio
from faster_whisper import WhisperModel
if not hasattr(torchaudio,'list_audio_backends'): torchaudio.list_audio_backends=lambda:['soundfile']
sys.path.insert(0,'/tmp/w/voice/sm/SpeechMOS-1.2.0'); from speechmos.utmos22.strong.model import UTMOS22Strong; from speechbrain.inference.classifiers import EncoderClassifier; from fa import align
torch.set_num_threads(2); W=WhisperModel('small.en',device='cpu',compute_type='int8',cpu_threads=2); M=UTMOS22Strong(); M.load_state_dict(torch.load('/tmp/w/voice/utm/u.pt',map_location='cpu',weights_only=True)); M.eval(); A=EncoderClassifier.from_hparams(source='Jzuluaga/accent-id-commonaccent_ecapa',savedir='/tmp/w/voice/accm'); LE=A.hparams.label_encoder
NUM={'1700':'seventeen hundred','1,700':'seventeen hundred','24':'twenty four','19':'nineteen','4720':'four thousand seven hundred and twenty','4,720':'four thousand seven hundred and twenty','hts':'h t s','tire':'tyre','laurie':'lorry','lori':'lorry','lorry':'lorry','ullapool':'uhlapool','9':'nine','3':'three','10':'ten','1':'one','vehicles':'vehicles','callout':'callout','callouts':'callouts','£1700':'seventeen hundred pounds','£1,700':'seventeen hundred pounds','£4,720':'four thousand seven hundred and twenty','£4720':'four thousand seven hundred and twenty'}
def norm(t): t=re.sub(r"[^\w\s'£,]",' ',t.lower().replace('’',"'").replace('-',' ').replace('call outs','callouts').replace('h.t.s','hts').replace('a lapool','ullapool').replace('ola pool','ullapool').replace('ullapull','ullapool')); return [y for x in t.split() for y in NUM.get(x.strip(','),x.strip(",'")).split() if y]
def judge(f,text):
    y,sr=sf.read(f); y=(y if y.ndim==1 else y.mean(1)).astype(np.float32); y16=librosa.resample(y,orig_sr=sr,target_sr=16000); seg,_=W.transcribe(y16,beam_size=5,condition_on_previous_text=False); heard=' '.join(s.text.strip() for s in seg); e,h=norm(text),norm(heard); sm=difflib.SequenceMatcher(None,e,h,False); miss=[' '.join(e[a:b])+'>'+' '.join(h[c:d]) for o,a,b,c,d in sm.get_opcodes() if o!='equal']
    fa=align(y16,text); S=[]
    for i in range(0,max(1,len(y16)-24000),32000): S.append(A.classify_batch(torch.tensor(y16[i:i+80000])[None])[0].squeeze().numpy())
    s=np.mean(S,0); g=lambda n: round(float(s[LE.encode_label(n)]),2)
    with torch.no_grad(): mos=float(M(torch.tensor(y16)[None],16000)[0])
    p=parselmouth.Sound(y.astype(np.float64),sr).to_pitch(time_step=.01,pitch_floor=65,pitch_ceiling=350).selected_array['frequency']; v=p[p>0]; st=12*np.log2(v/np.median(v)); n=len(fa); talk=sum(b-a for a,b,_ in fa); span=fa[-1][1]-fa[0][0]; gaps=[fa[i+1][0]-fa[i][1] for i in range(n-1)]; rate=n/max(.1,span-sum(x-.12 for x in gaps if x>.25))
    r=dict(f=f.split('/')[-1],mos=round(mos,2),eng=g('england'),sco=g('scotland'),us=g('us'),f0=round(float(np.median(v))),rng=round(float(np.percentile(st,95)-np.percentile(st,5)),1),sd=round(float(st.std()),2),rate=round(rate,2),dur=round(span,2),fa=round(min(x[2] for x in fa),2),miss=miss,peak=round(float(np.abs(y).max()),2)); return r,fa,heard
if __name__=='__main__':
    t=sys.argv[2]; t=open(t[1:]).read() if t[0]=='@' else t; R=[]
    for f in sys.argv[3:]: r,fa,heard=judge(f,t); R.append(r); print({k:v for k,v in r.items()},flush=True)
    json.dump(R,open(sys.argv[1],'w'))
