exec(open('/tmp/w/dl/ming/run1.py').read().split("T=")[0])
import json,os
def _ld(p,*a,**k): y,r=sf.read(p,dtype="float32",always_2d=True); return torch.tensor(y.T),r
torchaudio.load=_ld
for o,s,t,kw in json.load(open(sys.argv[1])):
    if os.path.exists(o): continue
    try:
        torch.manual_seed(s*131+7); random.seed(s); np.random.seed(s); b=dict(task='IP',controls={'ip':'UK_George'},use_zero_spk_emb=True); b.update(kw); b={k:v for k,v in b.items() if v is not None}; w=m.synthesize(text=t,raw_text=True,**b).float().cpu().numpy().squeeze(); sf.write(o,w,m.sample_rate); print(os.path.basename(o),round(len(w)/m.sample_rate,1),flush=True)
    except Exception as e: print(os.path.basename(o),'ERR',repr(e)[:200],flush=True)
