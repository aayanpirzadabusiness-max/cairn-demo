"""today, as one winter night (Ewan).  python3 land_today.py still t t ... | pos | run [every]     same as land4.py ... today"""
from land4 import *; import land4; _c=land4._c
TN=json.load(open('/tmp/w/tl/cam/sc/today.json'))
DARK=dict(MOON,sun=(316,9.),sunc=whx('#C6D6F0',.30),amb=whx('#6C86B8',.034),skyh=whx('#33456B',.17),skyz=whx('#0B1020',.30),glow=whx('#C6D6F0',.0),mist=.4,fogd=300000.,water=whx('#070C18',.30),glit=.12)
TOWNS=[(-4.170,57.6885,230,1.5,.45),(-4.258,57.6955,170,1.0,.8),(-4.339,57.6625,50,.7,.5),(-4.428,57.597,260,1.1,.9),(-4.225,57.478,1500,3.2,2.6),(-4.262,57.485,300,1.6,1.),(-4.055,57.811,170,1.0,.7),(-4.028,57.881,70,.7,.6),(-3.977,57.973,80,1.0,.5),(-3.852,58.011,60,.7,.5),(-4.034,57.6805,60,.5,.4),(-4.460,57.517,120,.9,.7),(-4.461,57.483,60,.6,.5),(-4.539,57.589,60,.7,.5),(-4.436,57.567,120,.9,.7),(-4.131,57.582,90,.9,.5),(-3.870,57.584,300,1.4,.9),(-3.913,57.756,50,.6,.6),(-4.345,57.891,30,.7,.3),(-4.400,58.024,40,.7,.5),(-5.159,57.8965,34,.45,.3),(-4.100,57.742,30,.9,.9),(-4.02,57.742,24,1.2,1.0),(-4.1415,57.6957,34,1.1,.28),(-4.53,57.60,16,1.5,1.0)]
def towns(w):
    """the street lights of the real towns, where the towns are"""
    if 'tw' in _c: return _c['tw']
    r=np.random.default_rng(4); o=[]
    for lon,lat,n,sx,sy in TOWNS:
        x,y=xy(lon,lat); a=r.normal(0,1,(n*3,2))*[sx*330,sy*330]; g=0
        for u,v in a:
            X,Y=x+u,y+v; z=w.z(X,Y)
            if z<4 or g>=n: continue
            o.append((X,Y,z+14,r.uniform(.25,1.)**1.6,r.uniform())); g+=1
    _c['tw']=np.array(o); return _c['tw']
def tcam(w,t):
    e=io((t-2.45)/2.35); f=max(0.,t-TN['punct']+.02); lo=w.eye(xy(-4.0945+.0012*t,57.6850),430+12*t,6.2,285.3+.3*t,W,H,40); hi=w.eye(xy(-3.536,57.574),17000.,15.6,292.5,W,H,58); c=camlerp(lo,hi,e)
    if f>0:     # it starts to fall towards it, and the eye is pulled there: the point ends where Skye's lorry begins, 56 across and 45 down
        U=P_(w,*ULL,0)[0]; k=.31*(f/1.62)**2.; c['E']=np.asarray(c['E'])*(1-k)+(U+np.array([0,0,3000.]))*k; q=w.proj(c,U[None])[0]; g=io(f/1.75); c['cx']+=(.56*W-q[0])*g; c['cy']+=(.45*H-q[1])*g
    return c
def today(w,t):
    c=tcam(w,t); p,d=w.draw(c,DARK); e=io((t-2.45)/2.35); im=wt(p,mix(1.35,1.42,e)); y=cv2.cvtColor(im,cv2.COLOR_BGR2GRAY)[...,None].astype(np.float32); im=np.clip((im*.42+y*np.array([.66,.585,.52],np.float32))*mix(.92,.90,e),0,255).astype(np.uint8);     # by night the colour goes out of the grass
    T=towns(w); s=w.proj(c,T[:,:3]); m=w.proj(c,T[:,:3]*[1,1,-1]); lay=np.zeros((H,W,3),np.float32); re=np.zeros((H//2,W//2,3),np.float32)
    for i in np.where((s[:,2]>300)&(s[:,0]>4)&(s[:,0]<W-5)&(s[:,1]>4)&(s[:,1]<H-5))[0]:
        x,y,z=s[i]; b=T[i,3]*mix(min(1.6,(9000/z)**.55),1.25,e); col=np.array((175,205,238) if T[i,4]>.35 else (150,190,235),np.float32)
        if d[int(y),int(x)]<z*.985-60: continue
        rr_=max(.7,min(2.6,7000/z*1.1)); k=min(1.,b); cv2.circle(lay,(int(x*16),int(y*16)),int(rr_*16),tuple(float(v)*k for v in col),-1,cv2.LINE_AA,4)
        X,Y=m[i,0],m[i,1]
        if z<14000 and 0<X<W-1 and 0<Y<H-1:
            D=np.asarray(c['R'])*((X-c['cx'])/c['f'])+np.asarray(c['D'])*((Y-c['cy'])/c['f'])+np.asarray(c['F']); Q=np.asarray(c['E'])+D*d[int(Y),int(X)]
            if w.z(Q[0],Q[1])<1.5: h=int(26+60*(4000/z)); cv2.line(re,(int(X/2),int(Y/2)-4),(int(X/2),int(Y/2)+h//2),tuple(float(v)*.34*k for v in col),1,cv2.LINE_AA)
    re=cv2.GaussianBlur(cv2.blur(re,(3,17)),(0,0),1.6); g=cv2.GaussianBlur(cv2.resize(lay,(W//4,H//4),interpolation=cv2.INTER_AREA),(0,0),5)
    a=im.astype(np.float32)+lay+cv2.resize(g,(W,H))*1.5+cv2.resize(re,(W,H))*1.8; im=np.clip(a,0,255).astype(np.uint8); return im
def tmin(t):
    """the screen's own clock, minutes past midnight, at t seconds"""
    a,j,b=1.45,2.70,TN['punct']-.12; q=lambda t:420+.58*max(0.,t-a)**2/(max(0.,t-a)+.35); z=q(j); v=(q(j)-q(j-.01))/.01
    if t<=j: return q(t)
    k=min(1.,(t-j)/(b-j)); S=(444-z); r=v*(b-j)/S; return z+S*(r*k+(1-r)*(3*k*k-2*k**3)*1.0) if k<1 else 444.
def save_pos(w):
    """where each van, its road and the red point stand in the picture, 60 a second"""
    N=int(DUR_*60)+3; o=dict(vans={v:[] for v in VAN},trail={v:[] for v in VAN},red=[],m=[],flat=[])
    for i in range(N):
        t=i/60.; c=tcam(w,t); m=tmin(t); o['m'].append(round(float(m),3)); k=1920/W; q=w.proj(c,P_(w,*ULL,40))[0]; o['red'].append([round(float(v),2) for v in(q[0]*k,q[1]*k,q[2])])
        for v in VAN:
            mm=max(420.,m-LAG[v]*max(0.,1-max(0.,m-420.9)/1.3)); a=np.linspace(420.,mm,90) if mm>420.02 else np.array([420.,420.]); P=np.array([[*xy(*van(v,q)),0] for q in a]); P[:,2]=[w.z(*r[:2])+12 for r in P]; s=w.proj(c,P); s[:,:2]*=k
            o['vans'][v].append([round(float(z),2) for z in s[-1]]); o['trail'][v].append([[round(float(x),1),round(float(y),1)] for x,y,z in s if z>200] if len(a)>2 else [])
    json.dump(o,open(O4+'today.json','w'),separators=(',',':'))
LAG=dict(V1=0.,V2=.18,V3=0.); DUR_=6.95
if __name__=='__main__':
    w=WLD(); j=sys.argv[1]
    if j=='still':
        for t in sys.argv[2:]: a=time.time(); im=today(w,float(t)); cv2.imwrite(f'/tmp/w/tl/cam/st/today_{t}.jpg',cv2.resize(im,(1920,1080),interpolation=cv2.INTER_AREA)); print(t,round(time.time()-a,1),flush=True)
        save_pos(w)
    elif j=='pos': save_pos(w)
    else:
        T0_=time.time(); O=O4+'today/'; N=int(DUR_*30)+2; os.makedirs(O,exist_ok=True)
        for i in range(N):
            q=f'{O}{i:04d}.jpg'
            if os.path.exists(q) and os.path.getsize(q)>1000: continue
            if time.time()-T0_>float(sys.argv[2]): print('STOPPED at',i,'of',N); break
            cv2.imwrite(q,cv2.resize(today(w,i/30.),(1920,1080),interpolation=cv2.INTER_AREA),[1,95])
        else: print('DONE today',N)
        print(round((time.time()-T0_)/60,1),'min')
