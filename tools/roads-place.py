"""Puts every sample vehicle where a van can reach it. The generator scatters vehicles round their town, which left some in a field,
in a loch, in the firth or on the far shore. Each goes to the nearest point that is on a proper two-way road (not a track, not the
A9 or another fast main road) and no more than nine minutes' drive from the middle of its own town. No two share a spot.
Writes the list into src/locked/data.html between the PLACED marks.   python3 tools/roads-place.py"""
import json, math, os, pickle, importlib.util, re, subprocess
import numpy as np
HERE=os.path.dirname(os.path.abspath(__file__)); sp=importlib.util.spec_from_file_location('rn',os.path.join(HERE,'roads-net.py')); rn=importlib.util.module_from_spec(sp); sp.loader.exec_module(rn)
WANT=json.load(open(rn.OUT+'/scatter.json')); N=rn.Net(); N.__dict__.update(pickle.load(open(rn.WORK+'/net.pkl','rb'))); N.build(False)
MIN=9*60; APART=60; C=math.cos(math.radians(57.7)); xy=N.xy
home=json.loads(subprocess.check_output(['node','-e',"import('"+HERE+"/../tests/load-data.mjs').then(m=>{const D=m.loadCairn().CAIRN.data;console.log(JSON.stringify(Object.fromEntries(D.assets.map(a=>[a.id,D.clientById[a.clientId].districtKey]))))})"]))
def mph(e): return N.seg[e][2]/max(.1,N.seg[e][1])*2.237
use=[]
for i,(u,v) in enumerate(N.E):
    if u>v or (v,u) not in N.seg or N.seg[(u,v)][2]<24: continue
    m=min(mph((u,v)),mph((v,u))); nm=N.name.get((u,v)) or N.name.get((v,u)) or ''
    if m<17 or nm in('A9','A96') or (nm[:1]=='A' and m>42): continue
    use.append((u,v,i,N.ix[(v,u)]))
A=np.array([[xy[u][0]*C,xy[u][1],xy[v][0]*C,xy[v][1]] for u,v,_,_ in use])*111195; F=np.array([f for _,_,f,_ in use]); B=np.array([b for *_,b in use])
taken=[]; out={}; far=[]
for v in sorted(WANT):
    p=np.array([WANT[v][0]*C,WANT[v][1]])*111195; row=rn.K.index(home[v]); near=np.minimum(N.D[row][F],N.D[row][B])<=MIN
    d=A[:,2:]-A[:,:2]; t=np.clip(((p-A[:,:2])*d).sum(1)/(d**2).sum(1),.12,.88); q=A[:,:2]+d*t[:,None]; g=np.hypot(*(q-p).T); g[~near]=1e9
    for k in np.argsort(g)[:4000]:
        if all((q[k][0]-a)**2+(q[k][1]-b)**2>=APART**2 for a,b in taken): break
    assert g[k]<1e8,v; taken.append(tuple(q[k])); out[v]=[round(float(q[k][0])/111195/C,6),round(float(q[k][1])/111195,6)]; far.append(g[k])
far.sort(); print(len(out),'vehicles placed; from where they were scattered: typical %d m, furthest %d m'%(far[len(far)//2],far[-1]))
s=','.join('"%s":[%s,%s]'%(v,repr(p[0]),repr(p[1])) for v,p in out.items()); f=os.path.join(HERE,'..','src','locked','data.html'); h=open(f).read(); assert '/* PLACED:' in h
h=re.sub(r'/\* PLACED:.*?/\* END PLACED \*/',lambda m:'/* PLACED: where every vehicle stands: on a proper road, close to its own town by road (tools/roads-place.py) */ var PLACED = {'+s+'}; /* END PLACED */',h,flags=re.S); open(f,'w').write(h)
