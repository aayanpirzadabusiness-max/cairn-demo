import json, math, re
src=open('/tmp/w/ref/fine.py').read(); src=src[:src.index('via=[')]          # same road graph
src=src.replace("json.load(open('/tmp/w/ref/triage.json')); g=","json.load(open('/tmp/w/ref/triage.json')); g0=")
exec(src)
def ck(p,it=2):
    for _ in range(it):
        q=[p[0]]
        for a,b in zip(p,p[1:]): q+=[[.75*a[0]+.25*b[0],.75*a[1]+.25*b[1]],[.25*a[0]+.75*b[0],.25*a[1]+.75*b[1]]]
        p=q+[p[-1]]
    return p
W=json.load(open('/tmp/w/ref/ways.json')); out={}
for k,w in W.items():
    c=w['xy']; tot=sum(km(a,b) for a,b in zip(c,c[1:])); n=max(2,int(tot/14)); via=[c[0]]; s=0; t=1
    for a,b in zip(c,c[1:]):
        s+=km(a,b)
        if s>=tot*t/n and t<n: via.append(b); t+=1
    via.append(c[-1]); o=[]
    for a,b in zip(via,via[1:]):
        p,L=path(near(a),near(b)); o+=p if not o else p[1:]
    ch=True
    while ch:
        ch=False
        for i in range(1,len(o)-1):
            if key(o[i-1])==key(o[i+1]): del o[i:i+2]; ch=True; break
    far=max(min(seg(p,a,b) for a,b in zip(c,c[1:])) for p in o); back=max(min(seg(p,a,b) for a,b in zip(o,o[1:])) for p in c)
    L=sum(km(a,b) for a,b in zip(o,o[1:])); print(k,len(c),'->',len(o),'points; stored %.1f mi, fine %.1f mi; furthest apart %.2f / %.2f km'%(tot/1.609,L/1.609,far,back)); out[k]=ck(o)
json.dump(out,open('/tmp/w/ref/ways-fine.json','w'))
