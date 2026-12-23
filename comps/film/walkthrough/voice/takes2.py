import torch,sys,time,json,soundfile as sf; torch.set_num_threads(2)
from qwen_tts import Qwen3TTSModel
g,n,tag=int(sys.argv[1]),int(sys.argv[2]),int(sys.argv[3]); L=json.load(open('lines.json')); G=json.load(open('groups.json')); t=' '.join(L[i][2] for i in G[g])
m=Qwen3TTSModel.from_pretrained('base',device_map='cpu',dtype=torch.bfloat16,attn_implementation='sdpa')
REF="A tyre never fails at a good time. So let's see it coming. Your whole fleet, on one screen. Out here, the signal drops. The job doesn't. Because the best breakdown is the one that never happens."
p=m.create_voice_clone_prompt(ref_audio='aud/k_bm_lewis.wav',ref_text=REF); torch.manual_seed(7000+g*31+tag); s=time.time(); w,sr=m.generate_voice_clone(text=[t]*n,language=['English']*n,voice_clone_prompt=p*n if isinstance(p,list) else p,max_new_tokens=int(len(t.split())*7+45))
for j,x in enumerate(w): sf.write(f'tk/g{g:02d}_{tag+j}.wav',x,sr)
print('T2',g,[round(len(x)/sr,1) for x in w],'in',round(time.time()-s),flush=True)
