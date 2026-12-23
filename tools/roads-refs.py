"""True road numbers. The road service drops the number when a road changes name without a turn (it calls the A99 at Wick the A9), so
the numbers are read from CAIRN's own offline OpenStreetMap packs instead, and matched piece by piece.
Writes tools/data/build/refs.pkl for roads-pack.py.   python3 tools/roads-refs.py   (needs: pip install mapbox-vector-tile scipy)"""
import json, glob, gzip, base64, math, os, pickle, struct, collections
import mapbox_vector_tile as mvt, numpy as np
from scipy.spatial import cKDTree
HERE=os.path.dirname(os.path.abspath(__file__)); M=os.path.join(HERE,'..','site','data','map'); W=os.path.join(HERE,'data','build'); C=math.cos(math.radians(57.6))
lines=[]; zs=collections.Counter()
for f in glob.glob(M+'/*.json'):
    if f.endswith('index.json'): continue
    b=gzip.decompress(base64.b64decode(json.load(open(f))['gz'])); assert b[:4]==b'CPK1'; n=struct.unpack('<I',b[4:8])[0]; ix=json.loads(b[8:8+n]); body=b[8+n:]
    ix={k:v for k,v in ix.items() if k[:2]=='v/'}
    if not ix: continue
    top=max(int(k.split('/')[1]) for k in ix)
    for k,(o,l) in ix.items():
        _,z,x,y=k.split('/'); z,x,y=int(z),int(x),int(y); zs[z]+=1
        if z!=top: continue
        t=body[o:o+l]; t=gzip.decompress(t) if t[:2]==b'\x1f\x8b' else t; d=mvt.decode(t,default_options={'y_coord_down':True}); r=d.get('road'); 
        if not r: continue
        e=r['extent']; k2=2**z
        def ll(p): X=(x+p[0]/e)/k2; Y=(y+p[1]/e)/k2; return X*360-180, math.degrees(math.atan(math.sinh(math.pi*(1-2*Y))))
        for q in r['features']:
            p=q['properties']; g=q['geometry']; L=[g['coordinates']] if g['type']=='LineString' else g['coordinates'] if g['type']=='MultiLineString' else []
            for c in L: lines.append((p.get('ref',''),p.get('name',''),p.get('cls',''),[ll(a) for a in c]))
print('tiles by zoom',dict(zs),'lines',len(lines))
P=[];I=[];H=[]
for i,(ref,nm,cls,c) in enumerate(lines):
    for a,b in zip(c,c[1:]):
        d=math.hypot((b[0]-a[0])*C,b[1]-a[1])*111195; h=math.atan2(b[1]-a[1],(b[0]-a[0])*C)%math.pi
        for s in range(max(1,int(d/8))+1): t=s/max(1,int(d/8)); P.append(((a[0]+(b[0]-a[0])*t)*C*111195,(a[1]+(b[1]-a[1])*t)*111195)); I.append(i); H.append(h)
P=np.array(P); H=np.array(H); I=np.array(I); tree=cKDTree(P); N=pickle.load(open(W+'/net.pkl','rb')); xy=N['xy']; seg=list(N['seg']); E=[e for e in seg if e[0]!=e[1]]
mid=np.array([((xy[u][0]+xy[v][0])/2*C*111195,(xy[u][1]+xy[v][1])/2*111195) for u,v in E]); head=np.array([math.atan2(xy[v][1]-xy[u][1],(xy[v][0]-xy[u][0])*C)%math.pi for u,v in E])
D,J=tree.query(mid,k=12,distance_upper_bound=14); out={}; miss=0; m0=0
for n,e in enumerate(E):
    best=None
    for d,j in zip(D[n],J[n]):
        if j>=len(P): break
        a=abs(H[j]-head[n]); a=min(a,math.pi-a)
        if a<.45 or N['seg'][e][2]<6: best=I[j]; break
    if best is None: miss+=1; m0+=N['seg'][e][2]; continue
    r,nm,cls,_=lines[best]; out[e]=(r.split(';')[0],nm,cls)
print('pieces',len(E),'not matched',miss,'(%.0f miles)'%(m0/3218)); diff=collections.Counter()
for e,(r,nm,cls) in out.items():
    o=N['name'].get(e,'')
    if r[:1] in 'AB' and r[1:2].isdigit() and o!=r: diff[(o if o[:1] in 'AB' and o[1:2].isdigit() else '-',r)]+=N['seg'][e][2]
print('number put right, miles:',[(k,round(v/3218,1)) for k,v in diff.most_common(16)]); pickle.dump(out,open(W+'/refs.pkl','wb'))
