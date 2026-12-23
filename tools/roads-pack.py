"""Packs the proved road network for the app: site/data/roads.json, and the place-to-place table inside src/locked/js/engine.js.
Ferries are left out: a tyre van cannot count on one in winter. Single-track roads are held to 35 mph,
because the service gives them the speed of an ordinary main road (Lairg to Tongue came out 15 minutes too quick).   python3 tools/roads-pack.py && node tools/roads-table.mjs"""
import json, math, os, pickle, collections, base64, importlib.util, sys
import numpy as np
HERE=os.path.dirname(os.path.abspath(__file__)); sp=importlib.util.spec_from_file_location('rn',os.path.join(HERE,'roads-net.py')); rn=importlib.util.module_from_spec(sp); sp.loader.exec_module(rn)
K=rn.K; T=rn.T; V=rn.V; SLOW=35/2.236936; WORKS=38/2.236936; SIDE=float(os.environ.get('SIDE','1.08'))
N=rn.Net(); N.__dict__.update(pickle.load(open(rn.WORK+'/net.pkl','rb'))); N.unk=set(); N.ends()
REF=pickle.load(open(rn.WORK+'/refs.pkl','rb')); isn=lambda z:z[:1] in('A','B') and z[1:2].isdigit()
for e in N.seg:                                       # true road numbers (tools/roads-refs.py); local names are not needed
    r=REF.get(e) or REF.get(e[::-1]); q=r[0] if r else N.name.get(e,''); N.name[e]=q if isn(q) else ''
# the service scores a single-track road at twice its time; that marks them. The A897 and B9007 are as slow, though the map does not say so
seg={}; slowed=0
for (u,v),(w,s,m) in N.seg.items():
    if (u,v) in N.ferry: continue
    nm=N.name.get((u,v)) or N.name.get((v,u)) or ''; main=nm[:1] in 'AB' and nm[1:2].isdigit()
    if nm=='A9' and 29<m/max(s,.1)*2.237<34 and m>0: x=m/WORKS-s; s+=x; w+=x           # the 40 mph roadworks at Tomatin: vans do 38 there, not 32
    if (s>0 and w/s>1.8) or nm in('A897','B9007'):
        if m/SLOW>s: s=m/SLOW; slowed+=m
        if main: w=s                                 # its slowness is now in the time, so it is not counted twice when choosing the way
        w=max(w,s)
    if nm[:1]!='A' or not nm[1:2].isdigit(): w*=SIDE                                   # drivers stay on the main road unless a side road clearly saves time
    seg[(u,v)]=(w,s,m)
print('single-track held to 35 mph: %d miles (both ways)'%(slowed/1609.344))
nb=collections.defaultdict(set); [ (nb[u].add(v),nb[v].add(u)) for u,v in seg ]
# a vehicle or place that stands part-way along a piece of road is threaded into it, in order
xy=N.xy; pts={n for k in N.end for n in N.end[k]}; host=collections.defaultdict(list); C=math.cos(math.radians(57.6))
def near(p,a,b):
    A,B,P=[(xy[i][0]*C,xy[i][1]) for i in(a,b,p)]; d=(B[0]-A[0],B[1]-A[1]); L=d[0]**2+d[1]**2
    if not L: return 9,0
    t=((P[0]-A[0])*d[0]+(P[1]-A[1])*d[1])/L; return math.hypot(P[0]-A[0]-t*d[0],P[1]-A[1]-t*d[1])*111195,t
def beyond(p):                                       # the two real ends of the stretch a point stands on, looking past any other vehicle on it
    seen={p}; st=[p]; ends=set()
    while st:
        for z in nb[st.pop()]:
            if z in seen: continue
            seen.add(z)
            if z in pts: st.append(z)
            else: ends.add(z)
    return ends,seen&pts
ruled=set()
for p in sorted(pts):
    if p in ruled: continue
    ends,grp=beyond(p)
    if len(ends)!=2: continue
    a,b=sorted(ends)
    if all(near(q,a,b)[0]<2 and 0<near(q,a,b)[1]<1 for q in grp): host[(a,b)]+=sorted(grp); ruled|=grp
thread=0
for (a,b),ps in host.items():
    ps.sort(key=lambda p:near(p,a,b)[1]); f=[0]+[near(p,a,b)[1] for p in ps]+[1]; ch=[a]+ps+[b]
    whole={k:seg[k] for k in((a,b),(b,a)) if k in seg}
    for d in (0,1):
        e=(b,a) if d else (a,b)
        on={p:near(p,a,b)[1] if not d else 1-near(p,a,b)[1] for p in ps}; on[e[0]]=0; on[e[1]]=1; part=[]
        for x in list(on):
            for y in list(on):
                if on[y]>on[x] and (x,y)!=e and (x,y) in seg: part.append((on[y]-on[x],seg.pop((x,y))))
        x=seg.pop(e,None)
        if not x and part: r,z=max(part); x=whole.get((a,b)) or whole.get((b,a)) or tuple(q/r for q in z)     # no route has gone right along it this way, but one has gone part of it
        if not x: continue
        for i in range(len(ch)-1):
            k=(ch[i+1],ch[i]) if d else (ch[i],ch[i+1]); r=f[i+1]-f[i]; seg[k]=tuple(z*r for z in x)
        for p in ps: N.timed[(ch[ch.index(p)-1],p,ch[ch.index(p)+1])]=0; N.timed[(ch[ch.index(p)+1],p,ch[ch.index(p)-1])]=0
        # the turns at each end now meet the first and last vehicle on it instead
    for o,old,new in((a,b,ch[1]),(b,a,ch[-2])):
        for z in list(nb[o]):
            for t,q in(((z,o,old),(z,o,new)),((old,o,z),(new,o,z))):
                c=N.turn(*t)
                if c is not None: N.timed[q]=c; N.gone.add(q)
                elif q not in N.timed: N.timed[q]=None
    thread+=len(ps)
print('threaded in',thread,'of',len(pts))
turn=lambda u,v,w: N.timed[(u,v,w)] if (u,v,w) in N.timed else N.turn(u,v,w)
nb=collections.defaultdict(set); inn=collections.defaultdict(list); out=collections.defaultdict(list)
for u,v in seg: nb[u].add(v); nb[v].add(u); out[u].append(v); inn[v].append(u)
def plain(n):                                        # a bend in the road: nothing to decide, straight on both ways
    if n in pts or len(nb[n])!=2: return False
    a,b=nb[n]; ok=0
    q=[N.name.get((n,z)) or N.name.get((z,n)) or '' for z in(a,b)]
    if q[0]!=q[1] and any(z[:1] in('A','B') and z[1:2].isdigit() for z in q): return False      # the road changes number here
    for x,y in((a,b),(b,a)):
        i=(x,n) in seg; o=(n,y) in seg
        if i!=o: return False
        if i:
            if turn(x,n,y) is None: return False
            ok+=1
    return ok>0
keep=[n for n in nb if not plain(n)]; ID={n:i for i,n in enumerate(keep)}; chains={}
for n in keep:
    for v in out[n]:
        c=[n,v]; w,s,m=seg[(n,v)]; cum=[0,s]
        while c[-1] not in ID:
            a,b=c[-2],c[-1]; z=next(x for x in nb[b] if x!=a)
            if (b,z) not in seg: c=None; break
            t=turn(a,b,z); x=seg[(b,z)]; w+=x[0]+t; s+=x[1]+t; m+=x[2]; c.append(z); cum.append(s)
        if c: chains[tuple(c)]=(w,s,m,cum)
print('junctions',len(keep),'stretches (each way)',len(chains))
one={}; edges=[]
for c in chains:
    if c[::-1] in one: continue
    one[c]=len(edges); edges.append(c)
def thin(c,cum):
    """fewest points that keep the line within 4 m and the clock within 1.5 s"""
    P=[(xy[i][0]*C*111195,xy[i][1]*111195) for i in c]; keepi={0,len(c)-1}; st=[(0,len(c)-1)]
    while st:
        i,j=st.pop()
        if j-i<2: continue
        A,B=P[i],P[j]; d=(B[0]-A[0],B[1]-A[1]); L=d[0]**2+d[1]**2; worst=0; at=None
        for k in range(i+1,j):
            t=((P[k][0]-A[0])*d[0]+(P[k][1]-A[1])*d[1])/L if L else 0; t=min(1,max(0,t)); e=max(math.hypot(P[k][0]-A[0]-t*d[0],P[k][1]-A[1]-t*d[1])/4,abs(cum[k]-(cum[i]+(cum[j]-cum[i])*t))/1.5)
            if e>worst: worst,at=e,k
        if worst>1: keepi.add(at); st+=[(i,at),(at,j)]
    return sorted(keepi)
buf=bytearray(); bend=bytearray()
def var(n,buf=buf):
    n=int(n); n=n*2 if n>=0 else -n*2-1
    while n>127: buf.append(n&127|128); n>>=7
    buf.append(n)
names=['']; nid={'':0}; x0=y0=0; vert=0
for n in keep: x=round(xy[n][0]*1e5); y=round(xy[n][1]*1e5); var(x-x0); var(y-y0); x0,y0=x,y
nodesB=len(buf); last=0; num={}; ne=0
for c in edges:
    f=chains[c]; b=chains.get(c[::-1]); a,z=ID[c[0]],ID[c[-1]]; var(a-last); var(z-a); last=a
    nm=N.name.get((c[len(c)//2-1],c[len(c)//2])) or N.name.get((c[len(c)//2],c[len(c)//2-1])) or ''
    if nm not in nid: nid[nm]=len(names); names.append(nm)
    var(nid[nm]); var(round(f[2])); var(round(f[1]*10)); var(round((f[0]-f[1])*10)); 
    if b: var(round((b[1]-f[1])*10)); var(round((b[0]-b[1])*10)); 
    else: var(1<<20)
    k=thin(c,f[3])[1:-1]; var(len(k),bend); px,py,pt=round(xy[c[0]][0]*1e5),round(xy[c[0]][1]*1e5),0
    for i in k: x,y,t=round(xy[c[i]][0]*1e5),round(xy[c[i]][1]*1e5),round(f[3][i]*10); var(x-px,bend); var(y-py,bend); var(t-pt,bend); px,py,pt=x,y,t
    vert+=len(k); num[c]=ne*2
    if b: num[c[::-1]]=ne*2+1
    ne+=1
edgeB=len(buf)-nodesB
# at each junction: from each way in, which ways out may be taken and what the turn costs, in tenths of a second
by=collections.defaultdict(lambda:([],[]))
for c,i in num.items(): by[c[-1]][0].append((i,c[-2])); by[c[0]][1].append((i,c[1]))
nt=0
for n in keep:
    I,O=by[n]; I.sort(); O.sort()
    for i,a in I:
        for o,z in O:
            t=turn(a,n,z); var(-1 if t is None else round(t*10)); nt+=1
print('bytes: junctions',nodesB,'stretches',edgeB,'turns',len(buf)-nodesB-edgeB,'bends',len(bend),'| shape points',vert,'turns',nt,'names',len(names))
at={}
for k in rn.K+['v:'+v for v in V]: q=sorted(ID[n] for n in N.end[k]); at[k.replace('v:','')]=q[0] if len(q)==1 else q
J=dict(meta=dict(source='Roads from OpenStreetMap, timed by the OSRM public server (car profile). No ferries. Single-track roads held to 35 mph.',date='2026-12-23'),n=len(keep),e=ne,names=names,at=at,b=base64.b64encode(bytes(buf)).decode())
b64=lambda x:base64.b64encode(bytes(x)).decode()
open(os.path.join(HERE,'..','site','data','roads.json'),'w').write(json.dumps(dict(meta='Bends of the roads in CAIRN_ROADS: for each stretch, a count, then longitude, latitude and time steps. Map data from OpenStreetMap contributors, ODbL.',b=b64(bend)),separators=(',',':')))
json.dump(J,open(rn.WORK+'/roads-page.json','w'),separators=(',',':')); print('in the page %d KB, bends %d KB'%(len(json.dumps(J,separators=(',',':')))/1024,len(b64(bend))/1024))
pickle.dump(dict(seg=seg,chains=chains,keep=keep,num=num,edges=edges,xy=xy),open(rn.WORK+'/pack.pkl','wb'))
