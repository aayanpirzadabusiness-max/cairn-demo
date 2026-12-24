"""ranks every take of every line for plain, natural speech and keeps the best"""
import json,sys,numpy as np; sys.path.insert(0,'/tmp/w/walk'); from script import BY
R=json.load(open('cut5.json')); BAN=set(sys.argv[1].split(',')) if len(sys.argv)>1 else set(); HOM={"one's>1's",'four thousand seven hundred>4,700','seventeen hundred>1,700','callout>call out',"one's>1s","van one's>van 1's","signal's>signals","tyre's>tyre is","tyre's>tire's","tyre's>tires",'uhlapool>ulapool','one>1','callout>call out',"that's>thats","we've>we have","contract's>contracts",'a tyre>attire',"van one>van 1","tyre's>tyres",'uhlapool>ulapul','ones>one is',"it's>its","uhlapool>ullapool","spot>spots","one's>ones","one's>one is"}
TGT=float(np.median([v['med'] for v in R.values() if 'med' in v])); C={}
def rate(x):  # words a second, not counting the pauses
    w=x['words']; g=[w[i+1][1]-w[i][2] for i in range(len(w)-1)]; return len(w)/max(.1,w[-1][2]-w[0][1]-sum(q-.12 for q in g if q>.25))
def score(x,l,same):
    if not x.get('ok') or 'mos' not in x: return -99
    miss=[m for m in x['miss'] if m not in HOM]; s=-6*len(miss)+2.5*(x['mos']-3.8)+1.2*(x['conf']-.8)+.4*x['key']; e=x['end']; s+=.5 if e<=-1.5 else .2 if e<=.3 else -.5
    s-=.45*max(0,x['sd']-4.0)+.45*max(0,2.0-x['sd']); st=12*np.log2(x['med']/TGT); s-=.25*max(0,abs(st)-1.0); room=BY[l][2]-BY[l][1]; rt=rate(x); s-=2.2*max(0,abs(rt-4.15)-.35); s-=1.5*max(0,x['dur']-.35-room); s-=.8*max(0,.35-x['fa']); s+=2.5*min(0,same-.72); return round(float(s),2)
for k,v in R.items():
    for x in v.get('lines',[]):
        if f"{k}:{x['l']}" in BAN or k in BAN: continue
        C.setdefault(x['l'],[]).append((score(x,x['l'],v.get('same',0)),k,x))
best={}; print('usual pitch',round(TGT))
for l in sorted(C):
    c=sorted(C[l],key=lambda t:-t[0]); s,k,x=c[0]; best[l]=dict(take=k,**x); print(f"{l:2d} {s:5.2f} {k} same {R[k]['same']} mos {x.get('mos')} end {x.get('end')} sd {x.get('sd')} rate {rate(x):.1f} f0 {x.get('med')} fa {x.get('fa')} {x.get('dur')}s/{BY[l][2]-BY[l][1]:.2f} {x['miss']} | next {[(a,b) for a,b,_ in c[1:3]]}")
json.dump(best,open('best5.json','w'))
