import sys,time,random,torch
torch.jit.script=getattr(torch.jit,'script',lambda f=None,*a,**k:f if f else (lambda g:g))
torch.jit.script_method=getattr(torch.jit,'script_method',lambda f:f)
sys.path[:0]=['/tmp/w/dl/ming/site','/tmp/w/dl/ming/repo']
import numpy as np,torch; torch.set_num_threads(2)
import torchaudio,soundfile as sf
from ming_tts import MingTTS
t=time.time(); m=MingTTS('/tmp/w/dl/ming/m',device='cpu',text_normalization=False); print('loaded',round(time.time()-t,1),flush=True)
T="You never know when a tyre's going to go. But what if you knew which ones were close?"
for tag,kw in (('george',dict(task='IP',controls={'ip':'UK_George'},use_zero_spk_emb=True)),):
    torch.manual_seed(7); t=time.time(); w=m.synthesize(text=T,raw_text=True,**kw); w=w.float().cpu().numpy().squeeze(); sf.write(f'/tmp/w/r5/nv/mg_{tag}.wav',w,m.sample_rate); print(tag,m.sample_rate,round(len(w)/m.sample_rate,1),'s in',round(time.time()-t,1),flush=True)
