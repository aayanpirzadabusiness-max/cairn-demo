"""Collects what the road network is built from. Sources: OpenStreetMap roads, routed by the OSRM public server (car profile).
One request a second, everything kept in tools/data/roads so nothing is asked for twice.
python3 tools/roads-fetch.py table      place-to-place and place-to-vehicle times and distances, both ways
python3 tools/roads-fetch.py legs a|b,a|c,...   the road and the time for every piece of it, there and back"""
import json, os, sys, time, urllib.request, subprocess, hashlib
HERE=os.path.dirname(os.path.abspath(__file__)); OUT=os.path.join(HERE,'data','roads'); UA={'User-Agent':'CAIRN-demo-build/1.0 (one-off build, personal project)'}; last=[0]
def get(path,keep=True):
    f=os.path.join(OUT,'r-'+hashlib.sha1(path.encode()).hexdigest()[:16]+'.json')
    if os.path.exists(f): return json.load(open(f))
    for n in range(5):
        time.sleep(max(0,1.1-(time.time()-last[0]))); last[0]=time.time()
        try:
            j=json.load(urllib.request.urlopen(urllib.request.Request('https://router.project-osrm.org/'+path,headers=UA),timeout=90))
            if j.get('code')=='Ok':
                if keep: json.dump(j,open(f,'w'))
                return j
            print('service said',j.get('code'),j.get('message'))
        except Exception as e: print('retry',e)
        time.sleep(3+4*n)
    raise SystemExit('no answer for '+path[:90])
def points():
    P=json.loads(subprocess.check_output(['node',os.path.join(HERE,'roads-points.mjs')])); return P
fmt=lambda p:'%.6f,%.6f'%(p[0],p[1])
def table():
    P=points(); pl=P['places']; ve=P['vehicles']; K=list(pl); T=dict(places=K,at={k:pl[k] for k in K})
    j=get('table/v1/driving/'+';'.join(fmt(pl[k]) for k in K)+'?annotations=duration,distance'); T['s']=j['durations']; T['m']=j['distances']; T['snap']=[[w['location'],w['distance']] for w in j['sources']]
    V=list(ve); T['vehicles']={}; n=48
    for i in range(0,len(V),n):
        part=V[i:i+n]; co=';'.join(fmt(pl[k]) for k in K)+';'+';'.join(fmt(ve[v]) for v in part); a=';'.join(map(str,range(len(K)))); b=';'.join(map(str,range(len(K),len(K)+len(part))))
        to=get(f'table/v1/driving/{co}?sources={a}&destinations={b}&annotations=duration,distance'); fr=get(f'table/v1/driving/{co}?sources={b}&destinations={a}&annotations=duration,distance')
        for q,v in enumerate(part): T['vehicles'][v]=dict(at=ve[v],snap=to['destinations'][q]['location'],off=to['destinations'][q]['distance'],to=[r[q] for r in to['durations']],tom=[r[q] for r in to['distances']],fr=fr['durations'][q],frm=fr['distances'][q])
        print(min(i+n,len(V)),'of',len(V),'vehicles',flush=True)
    json.dump(T,open(os.path.join(OUT,'table.json'),'w'))
def legs(pairs,at):
    """chains a,b,a,c,a... and is allowed to turn round at each place, so no leg carries a detour from the one before.
    Every leg comes back with its road, the time, distance and road score of each piece, and every junction it goes through:
    the roads that meet there, which of them may be entered, and which one it came in by and left by"""
    out=[]; by={}
    for a,b in pairs: by.setdefault(a,[]).append(b)
    for a,bs in by.items():
        for i in range(0,len(bs),6):
            w=[a]
            for b in bs[i:i+6]: w+=[b,a]
            path='route/v1/driving/'+';'.join(fmt(at[k]) for k in w)+'?overview=false&steps=true&geometries=geojson&annotations=duration,distance,weight&continue_straight=false'
            f=os.path.join(OUT,'l-'+hashlib.sha1(path.encode()).hexdigest()[:16]+'.json')
            if os.path.exists(f): rows=json.load(open(f))
            else:
                j=get(path,keep=False); rows=[]
                for l in j['routes'][0]['legs']:
                    c=[]; X=[]; S=[]
                    for q in l['steps']:
                        g=q['geometry']['coordinates']; n0=max(0,len(c)-1); c+=g if not c else (g[1:] if g[0]==c[-1] else g); S.append([n0,len(c)-1,q['duration'],q['weight'],q['mode'],q.get('ref') or q.get('name') or ''])
                        for x in q['intersections']: X.append([x['location'],x['bearings'],[int(e) for e in x['entry']],x.get('in',-1),x.get('out',-1)])
                    # the last step is a single repeated point
                    an=l['annotation']; rows.append([c,an['duration'],an['distance'],an['weight'],l['duration'],l['distance'],l['weight'],S,X])
                json.dump(rows,open(f,'w'),separators=(',',':'))
            for q,l in enumerate(rows): out.append([w[q],w[q+1]]+l)
    return out
def through(w):
    """one trip through the points given, passing straight on at each"""
    path='route/v1/driving/'+';'.join(fmt(p) for p in w)+'?overview=false&steps=true&geometries=geojson&annotations=duration,distance,weight&continue_straight=true'; j=get(path); rows=[]
    for q,l in enumerate(j['routes'][0]['legs']):
        c=[]; X=[]; S=[]
        for t in l['steps']:
            g=t['geometry']['coordinates']; n0=max(0,len(c)-1); c+=g if not c else (g[1:] if g[0]==c[-1] else g); S.append([n0,len(c)-1,t['duration'],t['weight'],t['mode'],t.get('ref') or t.get('name') or ''])
            for x in t['intersections']: X.append([x['location'],x['bearings'],[int(e) for e in x['entry']],x.get('in',-1),x.get('out',-1)])
        an=l['annotation']; rows.append(['t%d'%q,'t%d'%(q+1),c,an['duration'],an['distance'],an['weight'],l['duration'],l['distance'],l['weight'],S,X])
    return rows
if __name__=='__main__':
    if sys.argv[1]=='table': table()
