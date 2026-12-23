import json, math, heapq
d=json.load(open('/tmp/w/ref/triage.json')); g=[f for f in d['way']['features'] if f['properties']['k']=='go'][0]['geometry']['coordinates']
def km(a,b): return math.hypot((a[0]-b[0])*59.9,(a[1]-b[1])*111.3)
def seg(p,a,b):
    ax,ay,bx,by,px,py=a[0]*59.9,a[1]*111.3,b[0]*59.9,b[1]*111.3,p[0]*59.9,p[1]*111.3; L=(bx-ax)**2+(by-ay)**2 or 1e-9; t=max(0,min(1,((px-ax)*(bx-ax)+(py-ay)*(by-ay))/L)); return math.hypot(px-ax-t*(bx-ax),py-ay-t*(by-ay))
key=lambda c:(round(c[0],4),round(c[1],4)); G={}; pos={}
def add(a,b,w): G.setdefault(a,[]).append((b,w)); G.setdefault(b,[]).append((a,w))
ends=[]
for f in d['roads']['features']:
    c=f['geometry']['coordinates']; c=c if isinstance(c[0][0],(int,float)) else [q for l in c for q in l]
    for a,b in zip(c,c[1:]):
        ka,kb=key(a),key(b); pos[ka]=a; pos[kb]=b; add(ka,kb,km(a,b))
    ends+= [key(c[0]),key(c[-1])]
N=list(pos)
for e in ends:                       # join road ends to the nearest other road
    c=sorted(N,key=lambda n:km(pos[n],pos[e]))[1:14]
    for n in c:
        if n!=e and km(pos[n],pos[e])<1.6: add(e,n,km(pos[n],pos[e])*1.5+.05)
near=lambda p:min(N,key=lambda n:km(pos[n],p))
def path(s,t):
    D={s:0};prev={};h=[(0,s)]
    while h:
        x,u=heapq.heappop(h)
        if u==t: break
        if x>D[u]: continue
        for v,w in G[u]:
            if x+w<D.get(v,1e9): D[v]=x+w; prev[v]=u; heapq.heappush(h,(x+w,v))
    o=[t]
    while o[-1]!=s: o.append(prev[o[-1]])
    return [pos[k] for k in o[::-1]],D[t]
via=[g[0],[-5.2317,57.5088],[-5.5444,57.3307],[-5.9154,57.2436],[-6.1779,57.2905],g[-1]]; out=[]
for a,b in zip(via,via[1:]):
    p,L=path(near(a),near(b)); out+=p if not out else p[1:]; print(len(p),round(L/1.609,1))
# drop there-and-back spurs, then even out the points
ch=True
while ch:
    ch=False
    for i in range(1,len(out)-1):
        if key(out[i-1])==key(out[i+1]): del out[i:i+2]; ch=True; break
L=[0]
for a,b in zip(out,out[1:]): L.append(L[-1]+km(a,b))
print(len(out),'points,',round(L[-1]/1.609,1),'miles; furthest from stored route %.2f km'%max(min(seg(p,a,b) for a,b in zip(g,g[1:])) for p in out))
def ck(p,it=2):
    for _ in range(it):
        q=[p[0]]
        for a,b in zip(p,p[1:]): q+=[[.75*a[0]+.25*b[0],.75*a[1]+.25*b[1]],[.25*a[0]+.75*b[0],.25*a[1]+.75*b[1]]]
        p=q+[p[-1]]
    return p
json.dump({'type':'Feature','properties':{},'geometry':{'type':'LineString','coordinates':ck(out)}},open('/tmp/w/ref/fine.json','w'))
T=L[-1]
for n,c in {'Achnasheen':(-5.075,57.579),'Kyle of Lochalsh':(-5.713,57.283),'Broadford':(-5.911,57.243),'Sligachan':(-6.172,57.290),'Portree':(-6.196,57.413),'Dornie':(-5.516,57.281)}.items():
    i=min(range(len(out)),key=lambda i:km(out[i],c)); m=13*60+10+L[i]/T*140; print(n,round(km(out[i],c),1),'km off; %d:%02d'%(m//60,m%60), out[i], round(L[i]/T,3))
