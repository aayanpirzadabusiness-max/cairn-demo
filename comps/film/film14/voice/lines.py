import sys; sys.path.insert(0,'/tmp/w/r5'); from ear import *; import parselmouth
W=json.load(open('/tmp/w/tl/cam/wordsE.json')); O=json.load(open('/tmp/w/r5/wordsE.dean.json')); y,sr=sf.read('/tmp/w/tl/cam/voiceE0.wav'); y=y[:,0]
def f0(x): p=parselmouth.Sound(x.astype(np.float64),sr).to_pitch(time_step=.01,pitch_floor=65,pitch_ceiling=300).selected_array['frequency']; v=p[p>0]; return v
R=[]
for i,L in enumerate(W):
    a,b=L[0][1],L[-1][2]; x=y[int((a-.12)*sr):int((b+.18)*sr)]; v=f0(x); s=12*np.log2(v/np.median(v)) if len(v)>5 else np.zeros(6); e=ear(np.pad(x,int(.1*sr)),sr); od=O[i][-1][2]-O[i][0][1]
    R.append(dict(i=i,t=round(a,1),nat=e['naturalness'],ex=e['expressiveness'],pa=e['in_sentence_pause'],ut=e['utmos'],rng=float(np.percentile(s,95)-np.percentile(s,5)),end=float(np.median(s[-12:])),med=float(np.median(v)) if len(v) else 0,d=b-a,od=od,tx=' '.join(q[0] for q in L)))
json.dump(R,open('/tmp/w/r5/lines.json','w'))
z=lambda k:(lambda q:(q-q.mean())/q.std())(np.array([r[k] for r in R])); T=z('nat')+.6*z('ex')+.6*z('pa')+.8*z('ut')
for j in np.argsort(T): r=R[j]; print(f"{T[j]:5.1f} {r['i']:2} {r['t']:5} nat {r['nat']:5.2f} ex {r['ex']:5.2f} pa {r['pa']:5.2f} ut {r['ut']:.2f} rng {r['rng']:4.1f}st med {r['med']:3.0f} dur {r['d']:.2f} (dean {r['od']:.2f}) {r['tx']}")
