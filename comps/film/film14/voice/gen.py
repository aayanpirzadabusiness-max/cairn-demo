exec(open('/tmp/w/dl/ming/run1.py').read().split("T=")[0])
import os; exec(open('/tmp/w/r5/scr.py').read()); os.makedirs('/tmp/w/r5/g',exist_ok=True)
for s in map(int,sys.argv[1].split(',')):
    for n,_,L in P:
        o=f'/tmp/w/r5/g/{n}_{s}.wav'
        if os.path.exists(o) or (len(sys.argv)>2 and n not in sys.argv[2].split(',')): continue
        torch.manual_seed(s*131+len(L)); random.seed(s); np.random.seed(s); t=time.time(); w=m.synthesize(text=' '.join(L),raw_text=True,task='IP',controls={'ip':'UK_George'},use_zero_spk_emb=True).float().cpu().numpy().squeeze(); sf.write(o,w,m.sample_rate); print(n,s,round(len(w)/m.sample_rate,1),'s in',round(time.time()-t),flush=True)
print('ALL',flush=True)
