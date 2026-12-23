"""Joins every road piece and junction the service returned into one network and proves it: the best way through the network
between any two places, and between any place and any vehicle, must match the service's own time and distance.
Only turns the service says may be made are allowed, and each costs what the service charges for it.   python3 tools/roads-net.py"""
import json, math, os, pickle, sys, collections, importlib.util
import numpy as np
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import dijkstra
HERE=os.path.dirname(os.path.abspath(__file__)); OUT=os.path.join(HERE,'data','roads'); WORK=os.path.join(HERE,'data','build'); os.makedirs(WORK,exist_ok=True)
sp=importlib.util.spec_from_file_location('rf',os.path.join(HERE,'roads-fetch.py')); rf=importlib.util.module_from_spec(sp); sp.loader.exec_module(rf)
T=json.load(open(OUT+'/table.json')); K=T['places']; V=list(T['vehicles'])
AT=json.load(open(OUT+'/spots.json'))                       # every spot a route has ever been asked for from: those roads all count
def spot(k):
    """the name to ask under for a place, or for a vehicle ('v:' and its id), as it stands today"""
    c=T['at'][k] if k in T['at'] else T['vehicles'][k[2:]]['at']
    for q in (k,'n:'+k,k.replace('v:','w:')):
        if AT.get(q)==c: return q
    q='%s@%.6f,%.6f'%(k,c[0],c[1]); AT[q]=c; return q
def penalty(a):
    """seconds for a turn of a degrees (+ is right), as the service's car profile works it out"""
    if a==180: return 27.5                                   # turning round
    a=-a; b=1/1.075; return 7.5/(1+math.exp(-((13/b)*a/180-6.5*b))) if a>=0 else 7.5/(1+math.exp(-((13*b)*-a/180-6.5/b)))
class Net:
    def __init__(s): s.node={}; s.xy=[]; s.seg={}; s.end=collections.defaultdict(set); s.leg=[]; s.ferry=set(); s.name={}; s.jn={}; s.ent={}; s.arm={}; s.light={}; s.steps=[]; s.odd=[]; s.gone=set()
    def nid(s,c):
        c=(round(c[0],6),round(c[1],6))
        if c not in s.node: s.node[c]=len(s.xy); s.xy.append(c)
        return s.node[c]
    def find(s,c,r=1):
        """the point at c, allowing for the last decimal place"""
        x,y=round(c[0]*1e6),round(c[1]*1e6); best=None
        for g in range(r+1):
            for i in range(-g,g+1):
                for j in range(-g,g+1):
                    n=s.node.get(((x+i)/1e6,(y+j)/1e6))
                    if n is not None: return n
        return None
    def add(s,L):
        for a,b,c,d,m,w,sec,dist,wt,S,X in L:
            c=c[:len(d)+1]; ids=[s.nid(x) for x in c]; s.end[a].add(ids[0]); s.end[b].add(ids[-1])
            def prev(k):                                     # the point before, and after, ignoring repeats of the same point
                i=k-1
                while i>=0 and ids[i]==ids[k]: i-=1
                return ids[i] if i>=0 else None
            def nxt(k):
                i=k+1
                while i<len(ids) and ids[i]==ids[k]: i+=1
                return ids[i] if i<len(ids) else None
            where=collections.defaultdict(list)
            for i,q in enumerate(ids): where[q].append(i)
            for n0,n1,du,we,mode,name in S:
                for i in range(n0,min(n1,len(d))):
                    e=(ids[i],ids[i+1])
                    if e[0]==e[1]: continue
                    if e not in s.seg or s.seg[e][0]>w[i]: s.seg[e]=(w[i],d[i],m[i])
                    if mode=='ferry': s.ferry.add(e)
                    if name: s.name[e]=name
            # junctions, matched in order along the leg
            at=0; turns=[]
            for loc,br,en,i,o in X:
                q=s.find(loc); k=next((z for z in where[q] if z>=at),None) if q is not None else None
                if k is None: s.odd.append((a,b,loc)); continue
                at=k
                if len(br)>2: s.jn[q]=br
                u=prev(k); w1=nxt(k)
                if u is not None and w1 is not None and i>=0 and o>=0:
                    s.arm.setdefault(q,{})[u]=i; s.arm[q][w1]=o
                    if len(br)>2: s.ent[(q,i)]=en
                    turns.append((k,u,q,w1,(180 if i==o else (br[o]-(br[i]+180)+540)%360-180) if len(br)>2 or u==w1 else None))
            one=[x for i,x in enumerate(ids) if not i or x!=ids[i-1]]; s.gone|=set(zip(one,one[1:],one[2:]))    # every turn a real route made
            for n0,n1,du,we,mode,name in S:
                n1=min(n1,len(d))
                if n1>n0: s.steps.append((du-sum(d[n0:n1]),[t[1:] for t in turns if n0<t[0]<=n1],mode))
            s.leg.append((a,b,sec,sum(d),dist,sum(m),wt,sum(w),any(q[4]=='ferry' for q in S)))
    def lights(s):
        """junctions with traffic lights: two seconds more than the turn alone explains, every time"""
        cand=collections.defaultdict(list)
        for ex,tt,mode in s.steps:
            r=ex-sum(penalty(t[3]) for t in tt if t[3] is not None); n=round(r/2)
            for t in tt: cand[t[1]].append((n if abs(r-2*n)<.7 else None,len(tt)))
        off={q for q,l in cand.items() if any(n==0 for n,_ in l)}; s.light={}
        for ex,tt,mode in s.steps:
            r=ex-sum(penalty(t[3]) for t in tt if t[3] is not None); n=round(r/2); u=[t[1] for t in tt if t[1] not in off]
            if n>0 and len(u)==n:
                for q in u: s.light[q]=2
        left=[]
        for ex,tt,mode in s.steps:
            r=ex-sum(penalty(t[3]) for t in tt if t[3] is not None)-sum(s.light.get(t[1],0) for t in tt)
            if abs(r)>1.2 and mode!='ferry': left.append((round(r,1),len(tt),[s.xy[t[1]] for t in tt if t[1] not in off][:4]))
        # the angles the service gives are rounded to 15 degrees, so where it has timed a turn, its own seconds are used:
        # start from the rule and shift the turns on each stretch, least where the rule is surest, until every stretch adds up
        x={}; sure={}
        for ex,tt,mode in s.steps:
            for t in tt:
                if t[:3] in x: continue
                a=t[3]; x[t[:3]]=(penalty(a) if a is not None else 0)+s.light.get(t[1],0)
                sure[t[:3]]=.02+(max(abs(penalty(a+8)-penalty(a)),abs(penalty(a-8)-penalty(a))) if a is not None and a!=180 else 0)
        eq=[(ex,[t[:3] for t in tt]) for ex,tt,mode in s.steps if tt and mode!='ferry']
        for r in range(60):
            for ex,k in eq:
                g=ex-sum(x[q] for q in k)
                if abs(g)<.05: continue
                w=sum(sure[q] for q in k)
                for q in k: x[q]=max(0,x[q]+g*sure[q]/w)
        s.timed=x; return sorted((round(ex-sum(x[q] for q in k),1) for ex,k in eq),key=lambda g:-abs(g))
    def turn(s,u,v,w):
        """seconds to go u, v, w, or None when it may not be done"""
        if v in s.jn:
            A=s.arm.get(v,{}); i=A.get(u); o=A.get(w)
            if i is None or o is None:                      # a point where someone's stop splits the road next to a junction: go by direction
                i=i if i is not None else s.near(v,u); o=o if o is not None else s.near(v,w)
            if (u,v,w) in s.timed: return s.timed[(u,v,w)]
            en=s.ent.get((v,i))
            if (u,v,w) not in s.gone:
                if i==o: return None
                if en is None: s.unk.add((v,i)); return None      # no route has ever come in this way, so it is not guessed
                if not en[o]: return None
            br=s.jn[v]; return penalty(180 if i==o else (br[o]-(br[i]+180)+540)%360-180)+s.light.get(v,0)
        if (u,v,w) in s.timed: return s.timed[(u,v,w)]
        if u==w: return None
        return s.light.get(v,0)
    def near(s,v,u):
        a,b=s.xy[v],s.xy[u]; g=math.degrees(math.atan2((b[0]-a[0])*math.cos(math.radians(a[1])),b[1]-a[1]))%360
        return min(range(len(s.jn[v])),key=lambda k:abs((s.jn[v][k]-g+540)%360-180))
    def ends(s):
        """each place and vehicle sits where the service puts it on the road"""
        from scipy.spatial import cKDTree
        used=sorted({n for e in s.seg for n in e}); C=math.cos(math.radians(57.6)); tree=cKDTree([(s.xy[n][0]*C,s.xy[n][1]) for n in used])
        s.end=collections.defaultdict(set); s.lost=[]
        for k,q in [(K[i],T['snap'][i][0]) for i in range(len(K))]+[('v:'+v,T['vehicles'][v]['snap']) for v in V]:
            near=[n for n in tree.query_ball_point((q[0]*C,q[1]),1.5/111195) ]      # it can put arriving and leaving half a metre apart
            if near: s.end[k]={used[n] for n in near}
            else: s.lost.append(k)
    def build(s,ferries=True):
        s.ends()
        s.unk=set(); s.E=[e for e in s.seg if ferries or e not in s.ferry]; s.ix={e:i for i,e in enumerate(s.E)}; out=collections.defaultdict(list); s.inn=collections.defaultdict(list)
        for i,(u,v) in enumerate(s.E): out[u].append(i); s.inn[v].append(i)
        s.out=out; r=[];c=[];x=[]; s.tc={}
        for i,(u,v) in enumerate(s.E):
            for j in out[v]:
                t=s.turn(u,v,s.E[j][1])
                if t is not None: r.append(i); c.append(j); x.append(max(1e-4,s.seg[s.E[j]][0]+t)); s.tc[(i,j)]=t
        n=len(s.E); s.K0=n
        for q,k in enumerate(K):                             # one start per place, free to set off either way
            for p in s.end[k]:
                for j in out[p]: r.append(n+q); c.append(j); x.append(max(1e-4,s.seg[s.E[j]][0]))
        s.G=csr_matrix((x,(r,c)),shape=(n+len(K),n+len(K)))
        s.D,s.P=dijkstra(s.G,indices=range(n,n+len(K)),return_predecessors=True)
        r=[];c=[];x=[]                                       # the same the other way: from anywhere back to each place
        for (i,j),t in s.tc.items(): r.append(j); c.append(i); x.append(max(1e-4,s.seg[s.E[j]][0]+t))
        for q,k in enumerate(K):
            for p in s.end[k]:
                for i in s.inn[p]: r.append(n+q); c.append(i); x.append(1e-4)
        s.BD,s.BP=dijkstra(csr_matrix((x,(r,c)),shape=(n+len(K),n+len(K))),indices=range(n,n+len(K)),return_predecessors=True)
    def back(s,row,key):
        """the pieces from a point back to place `row`"""
        st=[j for p in s.end[key] for j in s.out[p]]
        if not st: return None
        i=min(st,key=lambda j:s.BD[row][j]+s.seg[s.E[j]][0])
        if not np.isfinite(s.BD[row][i]): return None
        w=[]
        while i<s.K0: w.append(i); i=s.BP[row][i]
        return w
    def way(s,row,key):
        """the pieces from place `row` to a point"""
        ends=[i for p in s.end[key] for i in s.inn[p]]
        if not ends: return None
        i=min(ends,key=lambda i:s.D[row][i])
        if not np.isfinite(s.D[row][i]): return None
        w=[]
        while i<s.K0: w.append(i); i=s.P[row][i]
        return w[::-1]
    def cost(s,w):
        t=sum(s.seg[s.E[i]][1] for i in w)+sum(s.tc[(a,b)] for a,b in zip(w,w[1:])); return t,sum(s.seg[s.E[i]][2] for i in w),any(s.E[i] in s.ferry for i in w)
def check(N,kind):
    bad=[]; ok=[]
    for i,a in enumerate(K):
        for j,b in enumerate(K if kind=='places' else V):
            if kind=='places':
                if i==j: continue
                ts,tm,kb=T['s'][i][j],T['m'][i][j],b
            else: q=T['vehicles'][b]; ts,tm,kb=(q['to'][i],q['tom'][i],'v:'+b) if kind=='vehicles' else (q['fr'][i],q['frm'][i],'v:'+b)
            if ts<1: continue
            w=N.back(i,kb) if kind=='back' else N.way(i,kb)
            if w is None: bad.append((9999,a,kb,None,None)); continue
            t,m,f=N.cost(w); r=(a,kb,round(ts-t,1),round(tm-m),f,ts)
            (ok if abs(ts-t)<=max(4,.004*ts) and abs(tm-m)<=max(30,.002*tm) else bad).append((abs(ts-t)+abs(tm-m)/15,)+r)
    return bad,ok
def load(pairs,N=None):
    N=N or Net(); by={}
    for a,b in pairs: by.setdefault(a,[]).append(b)
    for a in by: N.add(rf.legs([(a,b) for b in by[a]],AT))
    return N
def report(N,kinds=('places','vehicles','back'),show=10):
    res={}
    for kind in kinds:
        bad,ok=check(N,kind); bad.sort(key=lambda x:-x[0]); res[kind]=bad; d=np.array([abs(x[3]) for x in ok]) if ok else np.zeros(1)
        print(kind,'match',len(ok),'do not',len(bad),'| cut off',sum(x[3] is None for x in bad),'| in those that match: seconds out, typical %.1f worst %.1f'%(np.median(d),d.max()),flush=True)
        for x in bad[:show]: print('    ',x[1],'->',x[2],'service minus network:',x[3],'s',x[4],'m',('ferry' if len(x)>5 and x[5] else ''),'of',x[6] if len(x)>6 else '')
    return res
if __name__=='__main__':
    P=[tuple(x) for x in json.load(open(OUT+'/pairs.json'))]; N=load(P); rounds=int(sys.argv[1]) if len(sys.argv)>1 else 0
    via=json.load(open(OUT+'/through.json')) if os.path.exists(OUT+'/through.json') else []      # roads the service avoids, asked for by name of a point on them
    for w in via: N.add(rf.through(w))
    for r in range(rounds+1):
        left=N.lights(); print('\nround',r,'points',len(N.xy),'pieces',len(N.seg),'ferry',len(N.ferry),'junctions',len(N.jn),'lights',len(N.light),'| stretches over 1 s out:',sum(abs(g)>1 for g in left),'of',len(left),flush=True)
        N.build(); print('ways in no route has used',len(N.unk),'| not on the network yet',len(N.lost)); bad=report(N,show=4 if r<rounds else 12)
        if r==rounds or not any(bad.values()): break
        have=set(P); pick=[]; seen=set()                     # the worst trip for each place or vehicle that does not match
        for x in bad['places']+bad['vehicles']+bad['back']:
            a,b=spot(x[1]),spot(x[2])
            if b in seen or (a,b) in have: continue
            seen.add(b); pick.append((a,b))
        if not pick: print('nothing left to ask for'); break
        P+=pick; json.dump(P,open(OUT+'/pairs.json','w')); json.dump(AT,open(OUT+'/spots.json','w')); print('fetching',len(pick),flush=True); load(pick,N)
    pickle.dump(dict(N.__dict__,D=None,P=None,BD=None,BP=None,G=None),open(WORK+'/net.pkl','wb')); pickle.dump(bad,open(WORK+'/bad.pkl','wb'))
