exec(open('/tmp/w/dl/ming/run1.py').read().split("T=")[0])
import json,os
for o,s,t in json.load(open(sys.argv[1])):
    if os.path.exists(o): continue
    torch.manual_seed(s*131+7); random.seed(s); np.random.seed(s); w=m.synthesize(text=t,raw_text=True,task='IP',controls={'ip':'UK_George'},use_zero_spk_emb=True).float().cpu().numpy().squeeze(); sf.write(o,w,m.sample_rate); print(o,round(len(w)/m.sample_rate,1),flush=True)
