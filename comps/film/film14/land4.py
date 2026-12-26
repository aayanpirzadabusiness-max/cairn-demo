"""the land, flown over: today, the vans, all the fleets, the loch.  python3 land4.py still name t t ... | run name [step k]"""
import sys,os,time; sys.path[:0]=['/tmp/w/tl','/tmp/w/tl/land']; from landr import *; import landr; from scipy.spatial.transform import Rotation as Ro
O4='/tmp/w/tl/cam/site/land/'; T4={n:json.load(open(f'/tmp/w/tl/cam/v1/{n}.json')) for n in('today','vans','all')}
def mat(c): return np.stack([c['R'],-np.asarray(c['D']),c['F']])
def camlerp(a,b,e,piv=None):
    """from one camera to another: the height grows by the same share every moment, the view turns by the shortest way"""
    r=Ro.from_matrix([mat(a),mat(b)]); q=(r[1]*r[0].inv()).as_rotvec(); m=(Ro.from_rotvec(q*e)*r[0]).as_matrix(); za,zb=a['E'][2],b['E'][2]; z=za*(zb/za)**e; k=(z-za)/(zb-za) if abs(zb-za)>1 else e; k=.5*k+.5*e; E=np.asarray(a['E'])*(1-k)+np.asarray(b['E'])*k; E[2]=z
    f=np.exp(np.log(a['f'])*(1-e)+np.log(b['f'])*e); return dict(E=E,R=m[0],D=-m[1],F=m[2],f=f,cx=a['cx']*(1-e)+b['cx']*e,cy=a['cy']*(1-e)+b['cy']*e,W=W,H=H)
def tag2(im,x,y,a,b='',o=1.,hot=False,dx=36,dy=-104,k=1.):
    if o<=.01: return
    f,g=font(int(30*k),500,'P'),font(int(50*k),400); wa=f.getlength(a); wb=g.getlength(b)*.98 if b else 0; w=int(wa+(wb+22*k if b else 0)+44*k); h=int((74 if b else 54)*k); X,Y=int(x+dx),int(y+dy); q=im.copy(); cv2.line(q,(int(x),int(y)),(X+int(18*k) if dx>-w*.5 else X+w-int(18*k),Y+h),(255,255,255),max(2,int(2*k)),cv2.LINE_AA); a_=rr(w,h,0,int(14*k)); r=q[Y:Y+h,X:X+w]
    if r.shape[:2]!=(h,w): return
    bg=np.array(BLUE if hot else (38,24,18),np.float32); r[:]=(r*(1-a_[...,None]*(1. if hot else .86))+bg*a_[...,None]*(1. if hot else .86)).astype(np.uint8); say(q,a,X+int(20*k),Y+h/2+11*k,int(30*k),500,1.,fam='P',track=0.); b and say(q,b,X+20*k+wa+22*k,Y+h/2+18*k,int(50*k),400)
    im[:]=cv2.addWeighted(q,o,im,1-o,0) if o<1 else q
def P_(w,lon,lat,h=60): x,y=xy(lon,lat); return np.array([[x,y,w.z(x,y)+h]])
_c={}
def fitday(w):
    if 'd' not in _c: _c['d']=fit(w,[(-4.166,57.701),(-4.43,57.56),(-3.12,58.44),ULL],[(960,690),(760,790),(1560,300),(300,640)],[172,96,150,24,0],50)
    return _c['d']
def trail(im,w,c,d,v,m,wd,o):
    """the road behind a van, still warm"""
    R=_c.setdefault('T'+v,drape(w,np.array([van(v,q) for q in np.arange(420.5,660,.5)]),22.,90.)) ; p=van(v,m); x,y=xy(*p); i=int(np.argmin(np.hypot(R[:,0]-x,R[:,1]-y))); a=max(0,i-420)
    return a,i
def today(w,t):
    T=T4['today']; v0=fitday(w); e=io((t-T['three']+.15)/(T['light']+.55-T['three']+.15)); lo=w.eye(xy(-4.075+.012*t,57.668),900+70*t,9.5,291+1.6*t,W,H,44); hi=w.cam(np.array(v0[:2])*1000,v0[2]*1000*(1.0-.012*max(0,t-T['light'])),v0[3]+.8,v0[4]+1.,W,H,50); c=camlerp(lo,hi,e)
    m=421+13*ss(-.3,T['three']+.8,t)+ (654-434)*io((t-T['three']-.3)/(T['punct']-.35-T['three']-.3)); p,d=w.draw(c,light(m)); im=wt(p,mix(1.25,.86,ss(520,620,m))); k=ss(535,620,m); veil(im,.5*(.2+.8*e),.5*(.2+.8*e)); near=1-e
    for v in VAN:
        P=np.array([van(v,q) for q in np.linspace(420.5,m,160)]); R=np.array([[*xy(*q),0] for q in P]); 
        for r in R: r[2]=w.z(r[0],r[1])+18
        s=w.proj(c,R); ok=s[:,2]>150; lay=np.zeros((H,W),np.uint8)
        for i in range(len(s)-1):
            if ok[i] and ok[i+1] and abs(s[i+1]-s[i])[:2].max()<900: cv2.line(lay,tuple(int(x*16) for x in s[i,:2]),tuple(int(x*16) for x in s[i+1,:2]),255,max(1,int(mix(3.6,3.,e))),cv2.LINE_AA,4)
        g=cv2.resize(cv2.GaussianBlur(cv2.resize(lay,(W//4,H//4),interpolation=cv2.INTER_AREA),(0,0),4),(W,H)); im[:]=np.clip(im+(g[...,None]/255.*np.array((150,175,205),np.float32)*(.9*near+.45)+lay[...,None]/255.*np.array((150,165,180),np.float32)*(.45+.35*e)),0,255).astype(np.uint8)
    s0=w.proj(c,P_(w,-4.166,57.701,20))[0]
    for v in VAN:
        q=van(v,m); s=w.proj(c,P_(w,*q,30))[0]
        if s[2]<100: continue
        r=mix(26,12,e); lamp(im,s[0],s[1],r,(225,240,255),.95); lamp(im,s[0],s[1],r*2.4,(70,90,120),.5*near,core=(255,255,255)); 
        o=ss(T['three']-.05+.16*int(v[1]),T['three']+.25+.16*int(v[1]),t); dx,dy=dict(V1=(-190,-120),V2=(50,-120),V3=(-60,-210))[v]; dx2,dy2=dict(V1=(-240,-130),V2=(-60,-170),V3=(60,-130))[v]; tag2(im,s[0],s[1],'Van '+v[1],o=o,dx=mix(dx,dx2,e),dy=mix(dy,dy2,e),k=1.45)
    b=io((t-T['punct']+.10)/.22)
    if b>0:
        s=w.proj(c,P_(w,*ULL))[0]; pu=np.exp(-((t-T['punct'])%.9)*2.6); lamp(im,s[0],s[1],mix(90,34,b)+16*pu,(50,60,255),b,(70,75,240)); cv2.circle(im,(int(s[0]*16),int(s[1]*16)),int(mix(60,17,b))*16,(255,255,255),4,cv2.LINE_AA,4)
    shade(im,.76*H,H,.8); return im
RACE=json.load(open('/tmp/w/tl/cam/ov/vans.race.json')); T_RC=[(560,585),(1290,850),(1575,770),(1650,455)]
def vancam(w,t):
    """one still, high look at the three roads; it only leans in, slowly, on the place that matters"""
    v=_c.setdefault('vc',None)
    if v is None: v=_c['vc']=fit(w,[ULL,RACE['v']['V1']['p'][0],RACE['v']['V3']['p'][0],RACE['v']['V2']['p'][0]],T_RC,[178,110,120,34,12],40)
    c=w.cam(np.array(v[:2])*1000,v[2]*1000,v[3],v[4],W,H,40); c['cx']-=175*W/1920; c['cy']-=40*W/1920; k=1+.05*(1-(1-cl(t/6.4))**1.6); s=w.proj(c,P_(w,*ULL))[0]; c['f']*=k; c['cx']+=(s[0]-c['cx'])*(1-k); c['cy']+=(s[1]-c['cy'])*(1-k); return c
def vans(w,t):
    """the land alone, 07:35, night. Vans, roads, clock and words go on in ov/vans.py from the places saved here beside each picture.
    The eye never moves, it only leans in, so the land is drawn once and scaled about Ullapool"""
    if 'vb' not in _c:
        c=_c['vb0']=vancam(w,0.); L=dict(light(455),fogd=700000.,maxd=1500000.,mist=.35); L.update(NV); p,d=w.draw(c,L); f=wt(p,EV).astype(np.float32); y=(f@np.array([.11,.59,.30],np.float32))[...,None]; _c['vb']=np.clip((f*.33+y*np.array([1.33,1.0,.80],np.float32)*.67)*(.74+.30*np.clip(y/150,0,1)),0,255).astype(np.uint8)
        _c['RC']={k:np.array([[*xy(*q),w.z(*xy(*q))+40] for q in v['p']]) for k,v in RACE['v'].items()}
        for k,r in _c['RC'].items(): q=w.proj(c,r); xi=np.clip(q[:,0].astype(int),0,W-1); yi=np.clip(q[:,1].astype(int),0,H-1); print(k,'hidden behind hills',round(float((d[yi,xi]<q[:,2]*.985-260).mean()),3))
    c=vancam(w,t); k=c['f']/_c['vb0']['f']; u0=w.proj(_c['vb0'],P_(w,*ULL))[0]; im=cv2.warpAffine(_c['vb'],np.float32([[k,0,u0[0]*(1-k)],[0,k,u0[1]*(1-k)]]),(W,H),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE) if k>1.00001 else _c['vb'].copy()
    o={n:np.c_[w.proj(c,r)[:,:2]*1920/W,np.ones(len(r))].astype(np.float32) for n,r in _c['RC'].items()}; o['U']=(w.proj(c,P_(w,*ULL))[0][:2]*1920/W).astype(np.float32); np.savez(f'{O4}vans/p{int(round(t*30)):04d}.npz',**o); return im
NV=dict(sun=(246,15.),sunc=whx('#C9D8F2',.42),amb=whx('#5F7BB4',.062),skyh=whx('#33456B',.42),water=whx('#070C18',.30)); EV=1.42
def ap(w,v):
    lon,lat,d,pi,he,f,cx,cy=v; s=max(1920/1440,1080/900); c=World.cam(w,xy(lon,lat),d*1000,pi,he,1920,1080,tz=0.); k=W/1920.; c['f']=f*s*k; c['cx']=(960+(cx-720)*s)*k; c['cy']=(540+(cy-450)*s)*k; c['W'],c['H']=W,H; return c
FIRST=dict(DAY,sun=(148,5.2),sunc=whx('#EAF0FA',1.9),amb=whx('#8FA9D0',.46),skyh=whx('#9FB2CC',.50),skyz=whx('#141F38',.9),fogd=210000.,maxd=700000.,mist=.6)
def lights(w,c,d):
    """where each client's light stands on the ground, read back from the real screen"""
    if 'L' in _c: return _c['L']
    a=cv2.imread('/tmp/w/tl/cam/site/g/clients/lights.png',-1); q=a[...,:3].astype(np.float32); al=(q.max(2)>205).astype(np.uint8); n,_,st,ct=cv2.connectedComponentsWithStats(al); o=[]
    for i in range(1,n):
        if st[i,4]<12: continue
        x,y=ct[i]/3.; px,py=(x*1.2)*W/1920.,((y+50)*1.2)*W/1920.; z=d[int(py),int(px)]; D=np.array(c['R'])*((px-c['cx'])/c['f'])+np.array(c['D'])*((py-c['cy'])/c['f'])+np.array(c['F']); o.append((np.array(c['E'])+D*z,q[int(ct[i][1]),int(ct[i][0])]))
    print(len(o),'lights'); _c['L']=o; return o
def all_(w,t):
    c1=ap(w,np.load('/tmp/w/m3/w_north.npy')); K=dict(FIRST,fogd=150000.)
    if 'L' not in _c: _,d1=w.draw(c1,K); lights(w,c1,d1)
    T=T4['all']; c0=w.eye(xy(-4.36,57.545),2300,9.5,22,W,H,44); e=io((t+.35)/(T['place']+.45)); e=1-(1-e)**1.25; c=camlerp(c0,c1,e); p,d=w.draw(c,K); im=wt(p,.46)
    for P,col in _c['L']:
        s=w.proj(c,P[None])[0]
        if s[2]<300 or not(-50<s[0]<W+50 and -50<s[1]<H+50): continue
        xi,yi=min(max(int(s[0]),0),W-1),min(max(int(s[1]),0),H-1)
        if d[yi,xi]<s[2]*.97-250: continue
        r=np.clip(8*(30000/s[2])**.6,7,26); lamp(im,s[0],s[1],r,(60,170,255),1.,core=(190,232,255)); 
    return im
def loch(w,t):
    c1=w.eye(xy(-5.23,57.955),1500,6.5,150,W,H,40); K=dict(FIRST,sun=(150,6.5),mist=.9,glit=.42); c0=w.eye(xy(-5.262,58.005),2300,9.5,157,W,H,44); e=1-(1-cl((t+.3)/1.9))**3; c=camlerp(c0,c1,e); p,d=w.draw(c,K); return wt(p,.44)
DUR=dict(today=T4['today']['end']+.9,vans=6.07,all_=T4['all']['place']+.25,loch=1.7)
if __name__=='__main__':
    n=sys.argv[2]; w=WLD(); f=globals()[n]; os.makedirs(O4+n,exist_ok=True)
    if sys.argv[1]=='still':
        for t in sys.argv[3:]: a=time.time(); im=f(w,float(t)); cv2.imwrite(f'/tmp/w/tl/cam/st/{n}_{t}.jpg',cv2.resize(im,(960,540),interpolation=cv2.INTER_AREA)); print(t,round(time.time()-a,1))
    else:
        N=int(DUR[n]*30)+2; a=time.time()
        for i in range(N):
            q=f'{O4}{n}/{i:04d}.jpg'
            if os.path.exists(q) and os.path.getsize(q)>1000: continue
            cv2.imwrite(q,cv2.resize(f(w,i/30.),(1920,1080),interpolation=cv2.INTER_AREA),[1,95])
            if i%30==0: print(n,i,'of',N,round((time.time()-a)/60,1),'min',flush=True)
        print('DONE',n)
