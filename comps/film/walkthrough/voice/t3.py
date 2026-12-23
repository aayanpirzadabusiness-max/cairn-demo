import torch,sys,time,json,soundfile as sf; torch.set_num_threads(2)
from qwen_tts import Qwen3TTSModel
S=["Ullerpool","Ulla-pool","Ullah-pool","Uhlapool"]; T=[f"A loaded lorry, down in {x}. Who goes? A few quick questions, and every van is timed, on the road it would really take. And the one that gets there first, goes." for x in S]
m=Qwen3TTSModel.from_pretrained('base',device_map='cpu',dtype=torch.bfloat16,attn_implementation='sdpa')
REF="A tyre never fails at a good time. So let's see it coming. Your whole fleet, on one screen. Out here, the signal drops. The job doesn't. Because the best breakdown is the one that never happens."
p=m.create_voice_clone_prompt(ref_audio='aud/k_bm_lewis.wav',ref_text=REF); torch.manual_seed(4242); w,sr=m.generate_voice_clone(text=T,language=['English']*4,voice_clone_prompt=p*4 if isinstance(p,list) else p,max_new_tokens=260)
for j,x in enumerate(w): sf.write(f'tk/g06_{20+j}.wav',x,sr)
print('ok',[round(len(x)/sr,1) for x in w])
