"""ranks every take of every line and keeps the best"""
import json,sys,numpy as np; sys.path.insert(0,'/tmp/w/walk'); from script import BY
R=json.load(open('cut3.json')); T=[]; OKW={'uhlapool','ullapool'}; RISE={10,23,28}; TGT=float(sys.argv[1]) if len(sys.argv)>1 else 120.; HOM={"signal's>signals",'uhlapool>ulapool','van one\'s>van ones','one\'s>ones','van\'s>vans',"goes>go's",'a tyre>attire','anyone>any one','callouts>call outs'}; BAN=set(sys.argv[2].split(',')) if len(sys.argv)>2 else set()
def score(x,l):
    if not x.get('ok') or 'mos' not in x: return -99,'cut'
    s=0; miss=[m for m in x['miss'] if m not in HOM]; s-=6*len(miss); s+=3*min(0.,x['mos']-4.42)+1.0*(x['mos']-4.3); s+=1.1*x['key']; s+=1.5*(x['conf']-.8)
    if l in RISE: s+=.6 if (x['rise'] or 0)>1.5 else 0 if (x['rise'] or 0)>-.5 else -.6
    e=x['end']; s+=.7 if e<=-2.5 else .35 if e<=-1 else 0 if e<=.5 else -.6
    sd=x['sd']; s+=.5-.35*max(0,3.8-sd)-.3*max(0,sd-6.8); st=12*np.log2(x['med']/(TGT*(1.09 if l in(19,20) else 1))); s-=.22*max(0,abs(st)-1.0)
    room=BY[l][2]-BY[l][1]; s-=3*max(0,x['dur']-.08-room); s-=.8*max(0,.35-x['fa']); return round(float(s),2),''
C={}
for k,v in R.items():
    if k in BAN: continue
    for x in v.get('lines',[]):
        if x['l'] in (15,27) and int(k[4:])<20: continue
        if f"{k}:{x['l']}" in BAN: continue
        s,_=score(x,x['l']); C.setdefault(x['l'],[]).append((s,k,x))
best={}
for l in sorted(C):
    c=sorted(C[l],key=lambda t:-t[0]); best[l]=dict(take=c[0][1],**c[0][2]); s,k,x=c[0]; print(f"{l:2d} {s:5.2f} {k} mos {x.get('mos')} key {x.get('key')} end {x.get('end')} rise {x.get('rise')} sd {x.get('sd')} f0 {x.get('med')} {x.get('dur')}s/{BY[l][2]-BY[l][1]:.1f} {x['miss']} | next {[(a,b) for a,b,_ in c[1:3]]} good {sum(a>0 for a,_,_ in c)}/{len(c)}")
json.dump(best,open('best3.json','w'))
