"""when each word starts and ends, to a fiftieth of a second"""
import torch,numpy as np,re,librosa; from transformers import Wav2Vec2ForCTC; from huggingface_hub import hf_hub_download; import json
from torchaudio.functional import forced_align,merge_tokens
_n='facebook/wav2vec2-base-960h'; _m=None
def _load():
    global _m,_v
    if _m is None: _m=Wav2Vec2ForCTC.from_pretrained(_n).eval(); _v=json.load(open(hf_hub_download(_n,'vocab.json')))
def align(y16,text):
    """y16: mono 16 kHz.  text: the words as spelt. returns [(start,end,score)] for every word"""
    _load(); ws=re.sub(r"[^A-Z' ]",' ',text.upper().replace('’',"'").replace('-',' ')).split(); ids=[]; own=[]
    for i,w in enumerate(ws):
        if i: ids.append(_v['|']); own.append(-1)
        for ch in w: ids.append(_v[ch]); own.append(i)
    x=(y16-y16.mean())/(y16.std()+1e-7)
    with torch.no_grad(): lp=_m(torch.tensor(x,dtype=torch.float32)[None]).logits.log_softmax(-1)
    a,s=forced_align(lp,torch.tensor([ids]),blank=0); sp=merge_tokens(a[0],s[0].exp()); k=len(y16)/16000/lp.shape[1]; R=[[1e9,0,[]] for _ in ws]
    assert len(sp)==len(ids),(len(sp),len(ids))
    for t,o in zip(sp,own):
        if o>=0: r=R[o]; r[0]=min(r[0],t.start*k); r[1]=max(r[1],t.end*k); r[2].append(float(t.score))
    return [(r[0],r[1],float(np.mean(r[2]))) for r in R]
