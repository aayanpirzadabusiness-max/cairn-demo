"""the new clock: which line goes where, scene by scene.  Everything not named here keeps its place"""
import json; D='/tmp/w/tl/cam/'; CK=json.load(open(D+'clock.json')); N=json.load(open('/tmp/w/r5/n.json'))['n0']; dur=lambda k: N[k][-1][2]-N[k][0][1]
# scene -> [(line of the new read, seconds into the scene)]
SAY=dict(driver=[(0,.45),(1,2.98)],call=[(2,.40),(3,2.98),(4,3.86),(5,5.02),(6,6.20)],vans=[(7,.35),(8,3.62),(9,6.02),(10,8.82)],bill=[(11,.45),(12,1.66),(13,2.98),(14,4.02),(15,6.92),(16,8.66),(17,11.28),(18,12.72)])
DUR=dict(driver=5.2,call=9.1,vans=11.2,bill=15.7); t=0.; seg=[]
for s in CK['seg']:
    d=DUR.get(s['n'],s['d']); d=round(d*30)/30 if s['n'] in DUR else d; seg.append(dict(n=s['n'],t=round(t,4),d=d)); t+=d
    if s['n']=='back': seg.append(dict(n='bill',t=round(t,4),d=round(DUR['bill']*30)/30)); t+=seg[-1]['d']
json.dump(dict(end=t,seg=seg),open(D+'clockE.json','w')); W=lambda sc,li,j,e=0: next(s for k,s in SAY[sc] if k==li)+N[li][j][1+e]-N[li][0][1]
M={'driver':dict(stuck=W('driver',1,2),ull=W('driver',1,4),end1=W('driver',0,6,1),who=W('driver',1,0),first=W('driver',1,1),end2=W('driver',1,4,1),dur=DUR['driver']),
 'call':dict(sh=.85,asks=W('call',3,2,1)+.10,what=0.,youd=W('call',4,3,1)+.12,ask=0.,end1=W('call',5,1,1)-.02,tells=W('call',6,0)-.10,go=W('call',6,7),now=W('call',6,8),end2=99.,leave=99.,morn=99.,end3=99.,dur=DUR['call']),
 'vans':dict(then=W('vans',7,0),times=W('vans',8,2),road=W('vans',8,6),end1=W('vans',8,6,1),one=W('vans',9,1),first=W('vans',9,4),so=W('vans',9,5),goes=W('vans',10,1)+.18,end=W('vans',10,7,1),dur=DUR['vans']),
 'bill':dict(who=W('bill',11,1),payg=W('bill',12,0),every=W('bill',13,0),man=W('bill',14,0),fewer=W('bill',15,4),full=W('bill',16,0),incl=W('bill',16,6),price=W('bill',17,0),best=W('bill',18,0),never=W('bill',18,8),dur=DUR['bill'])}
json.dump(M,open('/tmp/w/r5/marks.json','w')); json.dump(SAY,open('/tmp/w/r5/say.json','w'))
if __name__=='__main__': print('film',round(t,2)); [print(s['n'],s['t'],round(s['d'],2)) for s in seg if s['n'] in('driver','call','vans','phone','bill','end','quiet')]; print({k:{a:round(b,2) for a,b in v.items()} for k,v in M.items()})
