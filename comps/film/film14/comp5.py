"""the whole film on one clock.  comp4.py still t t ... | run seg out.mp4 [nocap]"""
import sys,os,json,subprocess,math,functools; import cv2,numpy as np; from PIL import Image,ImageDraw,ImageFont
cv2.setNumThreads(1); D='/tmp/w/tl/cam/'; W,H=1920,1080; FPS=60; CK=json.load(open(D+'clock.json')); SEG={s['n']:s for s in CK['seg']}; END=CK['end']; OLD=dict(fleets='all',perf='all')
@functools.lru_cache(64)
def WT(n): return json.load(open(f'{D}v1/{OLD[n]}.json' if n in OLD else f'{D}sc/{n}.json'))
NEW=lambda n: json.load(open(f'{D}sc/{n}.json'))
KEYS=dict(price='four1 end1 onroad num2 end2 tyre call day end3',phone='no signal end1 does end2 big butt cold end3 driver signs end4 sends itself can end5',save='pay jumps end1 con top end2',proof='end1 change figure shows end2 put back match end3',fleets='place end1',perf='see planned what wasnt end3',today='today end1 three light end2 but plan punct end',vans='then times road end1 one first so goes end')
@functools.lru_cache(16)
def wtab(n):
    """film time in the scene -> the time the picture was drawn for, through the words they share"""
    a,b=NEW(n),WT(n); K=[(a[k],b[k]) for k in KEYS[n].split()]; X=[0.]+[p[0] for p in K]; Y=[max(5.87 if n=='perf' else 0.,K[0][1]-K[0][0])]+[p[1] for p in K]; L=dict(fleets=b.get('just',9)-.14,perf=b['dur']-.04).get(n,b['dur']-.02); X.append(X[-1]+5.); Y.append(Y[-1]+5.); u=np.arange(0,a['dur']+1.,1/240); y=np.interp(u,X,Y); from scipy.ndimage import gaussian_filter1d; y=np.maximum.accumulate(gaussian_filter1d(y,.13*240,mode='nearest')); y+=(Y[0]-y[0])*np.exp(-u/.3); return u,np.minimum(y,L)
def warp(n,u): x,y=wtab(n); return float(np.interp(u,x,y))
INK=np.array([22,12,9],np.float32)
cl=lambda x:max(0.,min(1.,x)); io=lambda x:(lambda x:x*x*x*(x*(x*6-15)+10))(cl(x)); out=lambda x:1-(1-cl(x))**4; mix=lambda a,b,k:a+(b-a)*k
RATE=dict(phone60=60,book=10,loyal=15,call=60,save=60,proof=60,count=60); DIRS=dict(fleets='fr4/all',perf='fr4/all'); PY=('hook','driver','back')
def seq(n): return f'{D}site/land/{n}' if n in('today','vans') else D+DIRS.get(n,'fr5/'+n)
@functools.lru_cache(4)
def cnt(n): f=[int(f[:-4]) for f in os.listdir(seq(n)) if f.endswith('.jpg') and f[:-4].isdigit()]; return max(f)+1
@functools.lru_cache(6)
def fr(n,i):
    i=max(0,min(i,cnt(n)-1)); a=cv2.imread(f'{seq(n)}/{i:04d}.jpg'); a=cv2.resize(a,(W,H),interpolation=cv2.INTER_CUBIC) if a.shape[1]!=W else a
    if a.shape[1]==W and n not in('today','vans'): s=cv2.GaussianBlur(a,(0,0),1.1); a=cv2.addWeighted(a,1.30,s,-.30,0)
    return a
dis=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_FAST); GR=np.stack(np.meshgrid(np.arange(W,dtype=np.float32),np.arange(H,dtype=np.float32)),-1)
@functools.lru_cache(2)
def fl(n,i):
    g=[cv2.resize(cv2.cvtColor(fr(n,j),cv2.COLOR_BGR2GRAY),(W//2,H//2),interpolation=cv2.INTER_AREA) for j in(i,i+1)]; P=n in('name','call','phone','phone60','proof','book','save','price')
    def f(a,b): o=dis.calc(a,b,None); o=flat(o,a,b,n in('save','price')) if P else o; return cv2.resize(o,(W,H),interpolation=cv2.INTER_LINEAR)*2
    return f(*g),f(*g[::-1])
GH=np.stack(np.meshgrid(np.arange(W//2,dtype=np.float32),np.arange(H//2,dtype=np.float32)),-1)
SI=cv2.SIFT_create(1600,contrastThreshold=.012,edgeThreshold=14)
@functools.lru_cache(4)
def kp(key): k,d=SI.detectAndCompute(KA[key],None); return np.float32([q.pt for q in k]).reshape(-1,2),d
KA={}
def flat(o,a,b,only=False):
    """a screen is a flat thing: find the way each flat piece of the picture moves as one, and use that, so words never wobble or tear"""
    ka,kb=hash(a[::9,::9].tobytes()),hash(b[::9,::9].tobytes()); KA[ka]=a; KA[kb]=b; pa,da=kp(ka); pb,db=kp(kb)
    while len(KA)>4: KA.pop(next(iter(KA)))
    if da is None or db is None or len(pa)<40 or len(pb)<40: return o
    mt=[m[0] for m in cv2.BFMatcher(cv2.NORM_L2).knnMatch(da,db,k=2) if len(m)==2 and m[0].distance<.80*m[1].distance]
    if len(mt)<30: return o
    S=pa[[m.queryIdx for m in mt]]; Q=pb[[m.trainIdx for m in mt]]; C=[]; af=a.astype(np.float32)
    err=lambda f: cv2.boxFilter(np.minimum(cv2.absdiff(cv2.remap(b,GH+f,None,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE),a),70).astype(np.float32),-1,(23,23))
    for _ in range(4):
        if len(S)<18: break
        cv2.setRNGSeed(3); M,inl=cv2.findHomography(S,Q,cv2.USAC_MAGSAC,1.0,maxIters=3000,confidence=.999)
        if M is None or inl.sum()<16: break
        w=M[2,0]*GH[...,0]+M[2,1]*GH[...,1]+M[2,2]
        r=inl.ravel()==0; S,Q=S[r],Q[r]
        if w.min()<.2: continue
        h=cv2.perspectiveTransform(GH.reshape(1,-1,2),M).reshape(GH.shape).astype(np.float32)-GH
        if np.abs(h).max()<900: C.append(h)
    if not C: return o
    E=[err(f) for f in C]; eo=err(o)*(1.6 if only else 1.12)+(3. if only else .7); L=np.argmin(np.stack([E[0]*.90-.35]+E[1:]+[eo]),0).astype(np.uint8); L=cv2.medianBlur(cv2.medianBlur(L,21),21); F=C+[o]; out_=np.zeros_like(o); W_=np.zeros(o.shape[:2],np.float32)
    for q,f in enumerate(F):
        m=(L==q)
        if not m.any(): continue
        m=cv2.blur(m.astype(np.float32),(9,9)); out_+=f*m[...,None]; W_+=m
    return (out_/np.maximum(W_,1e-6)[...,None]).astype(np.float32)
CUT={}
def smear(im,f,g):
    """fill the steps between the looks: a short blur along the way things are moving"""
    m=cv2.resize(f,(480,270),interpolation=cv2.INTER_AREA)
    v=np.percentile(np.abs(m).max(2),92)*g
    if v<.8: return im
    N=int(np.clip(math.ceil(v/5),4,15))
    m=np.dstack([cv2.blur(cv2.medianBlur(m[...,j].copy(),5),(41,41)) for j in(0,1)]); m=cv2.resize(m,(W,H),interpolation=cv2.INTER_LINEAR); ac=None
    for q in((j+.5)/N-.5 for j in range(N)): r=cv2.remap(im,GR+m*(q*g),None,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE); ac=r.astype(np.uint16) if ac is None else cv2.add(ac,r,dtype=cv2.CV_16U)
    return cv2.convertScaleAbs(ac,alpha=1/N)
def base(n,t):
    fr_=RATE.get(n,30); x=min(t*fr_,cnt(n)-1); i=int(x+1e-4); k=x-i; g=.26 if n in('today','vans') else .14*min(fr_,30)/30
    if i>=cnt(n)-1: return smear(fr(n,i),fl(n,i-1)[0],g).copy()
    a,b=fl(n,i)
    if k<.02: return smear(fr(n,i),a,g).copy()
    p=cv2.remap(fr(n,i),GR-a*k,None,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE); q=cv2.remap(fr(n,i+1),GR-b*(1-k),None,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE); return smear(cv2.addWeighted(p,1-k,q,k,0),a,g)
# ---- the road from above
def road(n,t):
    import air3 as A
    d=SEG[n]['d']; haz=lambda s: (lambda p: float(np.clip(p/.07,0,1)*(1-np.clip((p-.50)/.14,0,1))))((s*1.4)%1.)
    if n=='hook':
        go=WT('hook')['go']+.32; v,stop=88.,2.05; u0=A.STOP-v*go-v*stop/2; s=t-go; u=u0+v*t if s<=0 else u0+v*go+v*min(s,stop)*(1-min(s,stop)/(2*stop)); tail=.20 if s<.08 else .95 if s<stop+.15 else 0.; on=haz(s-stop+.45) if s>stop-.45 else 0.; T=d+.9; e=t+.25
        return A.frame(e,T,on,min(u,A.STOP),tail if on==0 else tail*.5,1920,zoom=lambda q:win2(A,e,T,.44+.50*io(.08+.84*t/d)),expo=1.22,shift=30*max(0,1-t/2.9),lat=io((u-A.STOP+84)/84))
    if n=='driver': d2=d; return A.frame(3.9+t*.62,7.4,haz(t+.25),A.STOP,0,1920,zoom=lambda q:win2(A,3.9+t*.62,7.4,.80+.16*t/d),expo=1.75,lat=1.)
    if n=='back':  g=max(0,t-.35); u=A.STOP+62*g*g/(1+.55*g); return A.frame(4.2+t*.55,7.4,0,u,.17,1920,zoom=lambda q:win2(A,4.2+t*.55,7.4,.95-.22*io(t/d)),expo=1.85,lat=1-io((u-A.STOP)/70))
    if n=='quiet': u=A.STOP-150+92*t; return A.frame(.9+t*.8,8.0,0,u,.17,1920,zoom=lambda q:win2(A,.9+t*.8,8.0,.66-.20*t/d),expo=1.22)
def calm(im):
    s=cv2.resize(im,(W//4,H//4),interpolation=cv2.INTER_AREA); g=cv2.max(cv2.max(s[...,0],s[...,1]),s[...,2]); hot=(g>112).astype(np.uint8); hot=cv2.morphologyEx(hot,cv2.MORPH_OPEN,np.ones((3,3),np.uint8)); hot[:H//16]=0
    k,L,st,_=cv2.connectedComponentsWithStats(hot); m=np.zeros_like(g)
    for i in range(1,k):
        x,y,w,h,a=st[i]
        if a>90 and a/(w*h)>.3 and w>h*.6 and x+w<W/4*.515: 
            q=s[L==i].mean(0)
            if q[0]>q[2]-6: m[L==i]=255
    core=cv2.dilate(m,np.ones((3,3),np.uint8)); ring=cv2.dilate(m,cv2.getStructuringElement(2,(17,17)))
    xr=np.where(m.any(0))[0]; xr=min(.545*W,(xr[-1]*4+4 if len(xr) else 0)+.115*W); lim=np.clip((xr-xx)/(.05*W),0,1); core=cv2.resize(cv2.GaussianBlur(core,(0,0),1.1),(W,H),interpolation=cv2.INTER_CUBIC).astype(np.float32)/255; ring=cv2.resize(cv2.GaussianBlur(ring,(0,0),5),(W,H)).astype(np.float32)/255*lim
    f=im.astype(np.float32); y=f@np.array([.11,.59,.30],np.float32); y=y[...,None]
    ys=np.where(m.any(1))[0]; o=f
    if len(ys):
        a,b=ys[0]*4,ys[-1]*4+4; gr=np.clip((np.arange(H,dtype=np.float32)-a)/max(1,b-a),0,1)[:,None,None]
        o=f+(y*np.array([1.06,1.,.95],np.float32)-f)*np.clip(ring*1.3,0,1)[...,None]*.85          # the blue halo goes
        xs=np.where(m.any(0))[0]; c,d=xs[0]*4,xs[-1]*4+4; w_=d-c; h_=b-a; zz=np.zeros((H//4,W//4),np.uint8); cv2.ellipse(zz,(int((c+d)/8),int((a+b)/8)),(int(w_*.95/4),int(h_*.95/4)),0,0,360,255,-1); zz=cv2.resize(cv2.GaussianBlur(zz,(0,0),7),(W,H)).astype(np.float32)[...,None]/255*np.clip((xr-xx)/(.07*W),0,1)[...,None]   # never as far as the road
        k_=np.where(y>46,46+(y-46)/(1+np.maximum(y-46,0)/22.),y)/np.maximum(y,1); o=o*(1-zz)+(o*.35+y*.65*np.array([1.03,1.,.95],np.float32))*k_*zz          # nothing round it shines either
        t=y/(1+y/62.)*np.array([1.05,1.,.92],np.float32)*(1.10-.46*gr)                             # sky, seen in still water at dusk
        o=o*(1-core[...,None])+t*core[...,None]
    return np.clip(o,0,255).astype(np.uint8)
def win2(A,t,T,e):
    e=io(e) if 0<e<1 else e; w=2360-1110*e-260*max(0,e-.6); fx=.61-.035*e; fy=.60-.045*e; f=A.F0+(A.F1-A.F0)*min(1,t/T); q=A.h_(f)@np.array([A.REF[0],A.REF[1],1.]); q=q[:2]/q[2]; s=2560/w; return f,s,np.array([[s,0,fx*2560-q[0]*s],[0,s,fy*1440-q[1]*s],[0,0,1]])
# ---- the real Live Ops panels over the land
import glob
@functools.lru_cache(6)
def pane(s,f):
    b=cv2.imread(f'/tmp/w/tl/app/scr/{s}/{f}.b.png'); w=cv2.imread(f'/tmp/w/tl/app/scr/{s}/{f}.w.png'); a=255-(w.astype(np.int16)-b).max(2).clip(0,255); q=np.dstack([b,a.astype(np.uint8)]); return cv2.resize(q,(1920,960),interpolation=cv2.INTER_AREA).astype(np.float32)
@functools.lru_cache(4)
def mp(s): return json.load(open(f'/tmp/w/tl/app/scr/{s}/map.json'))
def over(im,s,tt,o,z=1.):
    if o<=.004: return im
    m=mp(s); q=pane(s,m[max(0,min(len(m)-1,int(tt*60)))]); 
    if abs(z-1)>.0005: M=np.float32([[z,0,960*(1-z)],[0,z,480*(1-z)]]); q=cv2.warpAffine(q,M,(1920,960),flags=cv2.INTER_LINEAR)
    al=q[...,3:]/255*o; r=im[:960].astype(np.float32); m4=np.clip(al*3,0,1); r=r*(1-al)+q[...,:3]*o; im[:960]=np.clip(r,0,255).astype(np.uint8); return im
def slidet(m):
    """when the screen's own clock reads m minutes past midnight"""
    x=(m-426)/228.; k=x/.9 if x<.45 else .5+(x-.45)/1.1; return 1.9+5.3*cl(k)
def panels(im,n,t):
    T=WT(n)
    if n=='today': m=434+(654-434)*io((t-T['three']-.3)/(T['punct']-.35-T['three']-.3)); a=io((t-T['light']+.25)/.7); return over(im,'day',slidet(m),a,1+.07*(1-out((t-T['light']+.25)/1.0)))
    if n=='vans': a=io((t-1.15)/.6)*(1-io((t-T['goes']-.05)/.45)); g=T['so']; tt=3.0+cl((t-1.2)/1.)*.4 if t<g else 4.9+(t-g)*1.0; return over(im,'who',min(tt,6.2),a,1+.07*(1-out((t-1.15)/.9))+.10*io((t-T['goes'])/.6))
    return im
# ---- the portal, piece by piece, as in the shot he liked
exec(open(D+'comp.py').read().split('# ------------------------------------------------ the interface, piece by piece')[1].split('# ------------------------------------------------ the words')[0])
ZM=[1.,0.,0.]
_put=put
def put(im,n,o=1.,dx=0.,dy=0.,z=1.,blur=0.,**k):
    Z,fx,fy=ZM
    if Z<=1.0005 or n=='veil': return _put(im,n,o,dx,dy,z,blur,**k) if n!='veil' or Z<=1.0005 else _put(im,n,o,960*(Z-1)+fx*(1-Z)+dx,480*(Z-1)+fy*(1-Z)+dy,Z,blur,**k)
    return _put(im,n,o,960*(Z-1)+fx*(1-Z)+dx*Z,480*(Z-1)+fy*(1-Z)+dy*Z,z*Z,blur,**k)
FA_=lambda s,w=400: (lambda f:(f.set_variation_by_axes([w if a['name'] in(b'Weight','Weight') else 100 for a in f.get_variation_axes()]),f)[1])(ImageFont.truetype('/tmp/w/tl/archivo.ttf',s))
@functools.lru_cache(64)
def word(s,size,wt=400,pl=False): f=ImageFont.truetype('/tmp/w/tl/plex-400.ttf',size) if pl else FA_(size,wt); w=int(f.getlength(s))+14; im=Image.new('L',(w,int(size*1.5)),0); ImageDraw.Draw(im).text((4,int(size*1.1)),s,font=f,fill=255,anchor='ls'); return np.asarray(im,np.float32)/255
def lay(im,m,x,y,o=1.,col=(250,247,244)):
    """a word with its left end and baseline at x, y"""
    if o<=.004: return
    h=m.shape[0]; b=int(h/1.5*1.1); fx,fy=x-4-math.floor(x-4),y-b-math.floor(y-b); m=cv2.warpAffine(m,np.float32([[1,0,fx],[0,1,fy]]),(m.shape[1]+1,h+1),flags=cv2.INTER_LINEAR); X,Y=int(math.floor(x-4)),int(math.floor(y-b)); x0,y0=max(0,X),max(0,Y); r=im[y0:Y+m.shape[0],x0:X+m.shape[1]]
    if r.size==0: return
    q=(m[y0-Y:y0-Y+r.shape[0],x0-X:x0-X+r.shape[1]]*o)[...,None]; r[:]=(r*(1-q)+np.array(col,np.float32)*q).astype(np.uint8)
@functools.lru_cache(1)
def daybox():
    p=D+'daybox5.json'
    if os.path.exists(p): return json.load(open(p))
    o={}
    for i in range(254,354):
        a=cv2.imread(f'{D}fr5/tyre/{i:04d}.jpg').min(2); a=(a>228).astype(np.uint8); a[:120]=0; n,_,st,_=cv2.connectedComponentsWithStats(a); g=[st[j] for j in range(1,n) if st[j,3]>200 and st[j,2]<360]
        if len(g)>=2: x0=min(s[0] for s in g); y0=min(s[1] for s in g); y1=max(s[1]+s[3] for s in g); o[i]=[float(x0),float(y0),float(y1),float(max(s[0]+s[2] for s in g))]
    ks=sorted(o); q=np.array([o[k] for k in ks]); from scipy.ndimage import gaussian_filter1d; q=gaussian_filter1d(q,2.2,axis=0,mode='nearest'); o=[ks,q.tolist()]; json.dump(o,open(p,'w')); return o
def about(im,t):
    if not 8.1<t<11.95: return
    ks,q=daybox(); q=np.array(q); f=min(max(t*30,ks[0]),ks[-1]); x0,y0,y1,x1=[float(np.interp(f,ks,q[:,j]))*1.2 for j in range(4)]; off=1-io((t-11.62)/.20); lay(im,word('About',66),x0+2,y0-26,io((t-8.24)/.25)*off); lay(im,word('Likely 13 to 18 January',50),x1+18+ (y1-y0)*.86+64,y1-1,io((t-8.95)/.35)*off)
# ---- the words
LN=json.load(open(D+'words12.json')); SH=(np.clip((np.arange(H)-790)/290,0,1)**1.35*.80); SH8=np.repeat(((1-SH)[:,None,None]*255).astype(np.uint8),W,1).repeat(3,2)
SHX=np.repeat(((1-np.clip((np.arange(H)-775)/200,0,1)**1.15*.965)[:,None,None]*255).astype(np.uint8),W,1).repeat(3,2)
F46=FA_(54)
CS=54
def rrect(w,h,r=16): m=np.zeros((h*2,w*2),np.uint8); cv2.rectangle(m,(r*2,0),(w*2-r*2,h*2),255,-1); cv2.rectangle(m,(0,r*2),(w*2,h*2-r*2),255,-1); [cv2.circle(m,c,r*2,255,-1) for c in((r*2,r*2),(w*2-r*2-1,r*2),(r*2,h*2-r*2-1),(w*2-r*2-1,h*2-r*2-1))]; return cv2.resize(m,(w,h),interpolation=cv2.INTER_AREA).astype(np.float32)/255
@functools.lru_cache(8)
def pill(w): return rrect(w,86)[...,None]
def words(im,t):
    k_=seg_at(t)['n']
    if k_=='last': return          # there the words themselves are the picture
    for i,L in enumerate(LN):
        a0=L[0][1]; a1=L[-1][2]; nx=LN[i+1][0][1]-.19 if i+1<len(LN) else 1e9; off=min(a1+.55,nx); a=cl((t-a0+.10)/.10)*(1-cl((t-off+.02)/.10))
        if a<=0: continue
        x=130.; y=H-46
        if k_ in('call','phone','proof'):
            w=int(F46.getlength(' '.join(q[0] for q in L)))+60; m=pill(w)*a*.88; r=im[y-62:y+24,100:100+w].astype(np.float32); im[y-62:y+24,100:100+w]=np.clip(r*(1-m)+INK*m,0,255).astype(np.uint8)
        for s,b,e in L: k=.36+.64*cl((t-b+.045)/.09); lay(im,word(s,CS),x,y,a*k); x+=F46.getlength(s+' ')
def side(im,o):
    """the software's side bar runs to the foot of the picture"""
    a=cv2.blur(im[938:950,:118],(1,12))[6:7].astype(np.float32); r=im[950:1080,:118].astype(np.float32); m=np.clip(np.arange(130)/10.,0,1)[:,None,None]*o*.9; im[950:1080,:118]=(r*(1-m)+a*m).astype(np.uint8)
def torque(im,t):
    """what the software books when a wheel has been off"""
    o=io((t-.95)/.4)*(1-io((t-SEG['back']['d']+.35)/.3)); lay(im,word('Wheel re-torque check booked',44),1235,300,o); lay(im,word('After 30 minutes standing, or 25 to 50 miles',30,pl=True),1236,348,.80*o)
def note(im,n,t):
    """what the money is"""
    if n not in('price','book','save','fleets','today','vans'): return
    d=SEG[n]['d']; m=word('Sample fleet, estimated costs' if n in('price','book','save') else 'Sample fleets',30,pl=True); lay(im,m,1790-m.shape[1]+10,H-48,.78*io((t-.4)/.4)*(1-io((t-d+.35)/.3)),(214,206,198))
yy,xx=np.mgrid[0:H,0:W].astype(np.float32); VG=(1-.20*np.clip(((xx/W-.5)**2*1.2+(yy/H-.5)**2)*2-.12,0,1)); VG8=np.repeat((VG[...,None]*249).astype(np.uint8),3,2); rn=np.random.default_rng(5); NZ=[np.repeat(np.round(cv2.GaussianBlur(rn.normal(0,1,(H+64,W+64)).astype(np.float32),(0,0),.7)*3.3)[...,None],3,2).astype(np.int8) for _ in range(3)]
FULL=dict(tyre=(12.75,.95))   # when the real screen has fully arrived, the picture is left as the screen has it
def seg_at(t):
    for s in CK['seg']:
        if t<s['t']+s['d']-1e-6: return s
    return CK['seg'][-1]
def rubber(im,o):
    """warm dust off the tread, so close up it is black rubber and nothing else; the words on it a touch crisper"""
    f=im.astype(np.float32); y=(f@np.array([.11,.59,.30],np.float32))[...,None]; k=np.clip((165-y)/50,0,1)*np.clip((f[...,2:]-f[...,:1]+22)/16,0,1)*o
    q=(f*(1-.85*k)+y*np.array([1.05,1.,.965],np.float32)*.85*k)*(1-.16*k); q=np.clip(q,0,255).astype(np.uint8); return q
def crisp(im,o): b=cv2.GaussianBlur(im,(0,0),1.7); return cv2.addWeighted(im,1+.9*o,b,-.9*o,0)
FOOT=np.repeat((255*(1-.93*np.clip((np.arange(H)-946)/46.,0,1)**1.2))[:,None,None].astype(np.float32),W,1).repeat(3,2).astype(np.uint8)
FOOT2=np.repeat((255*(1-np.clip((np.arange(H)-905)/62.,0,1)**1.1))[:,None,None].astype(np.float32),W,1).repeat(3,2).astype(np.uint8); INKF=cv2.add(np.zeros((H,W,3),np.uint8),(22,12,9,0)); INKF=cv2.multiply(INKF,cv2.subtract(np.full_like(FOOT2,255),FOOT2),scale=1/255.)
class OV:
    f={}
    for q_ in sorted(glob.glob(D+'ov/*.py')):
        g_=dict(globals()); exec(compile(open(q_).read(),q_,'exec'),g_); f[os.path.basename(q_)[:-3]]=g_
def ex(name,fn,im,*a): g=OV.f.get(name); return g[fn](im,*a) if g and fn in g else im
def frame(n,cap=True):
    t=n/FPS; s=seg_at(t); k=s['n']; u=u0=t-s['t']
    if k in OLD: u=warp(k,u)
    if k=='hook': im=OV.f['hook']['shot'](u)
    elif k in PY: im=OV.f[k]['pic'](u); im=cv2.convertScaleAbs(im,alpha=1.20,beta=-20) if k=='back' else im
    elif k=='vans': im=np.zeros((H,W,3),np.uint8)
    elif k=='phone': im=base('phone60',u0)
    elif k=='price' and u0<6.03: im=base('count',u0)
    else: im=base(k,u)
    if k=='tyre' and 5.9<u<12.35: im=rubber(im,io((u-5.9)/1.0)*(1-io((u-12.0)/.35)))
    if k=='tyre' and 9.8<u<12.0: im=crisp(im,io((u-9.8)/.4)*(1-io((u-11.7)/.3)))
    if k=='quiet': im=rubber(im,.62)
    if k in('price','end','book','check','loyal'): im=cv2.convertScaleAbs(im,alpha=dict(price=1.20,end=1.12,book=1.0,check=1.08,loyal=1.12)[k]*(1 if k!='check' else 1-.074*io((u-WT('check')['end4']+.6)/.8)))
    im=ex('_grade','grade',im,k,u0,t); im=ex(k,'pre',im,u0,t)
    scr={'tyre':12.75,'burst':9e9,'name':9e9,'save':WT('save')['top']+.9 if k=='save' else 9e9,'proof':WT('proof')['match']+.1 if k=='proof' else 9e9,'fleets':WT('fleets')['place']-.3 if k=='fleets' else 9e9,'perf':WT('perf')['end3']+.5 if k=='perf' else 9e9,'last':0}.get(k,9e9); v=io((u-scr)/.7)
    if k=='perf': v=io((u-WT('perf')['end3']-.5)/.6)
    page=1-io((u-WT('proof')['end1']-.25)/.35) if k=='proof' else 0.
    if page>0: im=cv2.convertScaleAbs(im,alpha=1-.17*page)
    if v<1 and k not in('phone',) and page<1:
        b=cv2.subtract(cv2.resize(im,(W//4,H//4),interpolation=cv2.INTER_AREA),(150,150,150,0)); b=cv2.addWeighted(cv2.GaussianBlur(b,(0,0),4),.18*(1-v)*(1-page),cv2.GaussianBlur(b,(0,0),20),.18*(1-v)*(1-page),0); im=cv2.add(im,cv2.resize(b,(W,H),interpolation=cv2.INTER_LINEAR))
    dk=1-v if k not in('last',) else 0
    return [fin(im.copy(),n,t,k,u,dk,c,v,u0) for c in(True,False)] if cap=='both' else fin(im,n,t,k,u,dk,cap,v,u0)
@functools.lru_cache(1)
def askp():
    a,x,y=piece('card'); X0,Y0,X1,Y1=[int(round(q)) for q in((1404-x)/.6,(612-y)/.6,(1886-x)/.6,(803-y)/.6)]; a=a[max(0,Y0):Y1,max(0,X0):X1].copy(); a[...,3]=np.maximum(a[...,3],0); return a
def ask(im,u,x=1036.,y=606.,z=1.64):
    """the software's own sentence and its one button, brought down under the four tyres it is about"""
    o=io((u-14.66)/.42)
    if o<=.004: return
    a=askp(); k=.6*z*(1+.03*(1-out((u-14.66)/.8))); h,w=int(a.shape[0]*k),int(a.shape[1]*k); y+=26*(1-out((u-14.66)/.8)); M=np.float32([[k,0,x-int(x)],[0,k,y-int(y)]]); q=cv2.warpAffine(a,M,(w,h),flags=cv2.INTER_LINEAR if k>.8 else cv2.INTER_AREA); X,Y=int(x),int(y); r=im[Y:Y+h,X:X+w].astype(np.float32); al=q[...,3:]/255*o; m=np.clip(al*4,0,1); r=r*(1-m)+cv2.GaussianBlur(r,(0,0),12)*m; im[Y:Y+h,X:X+w]=np.clip(r*(1-al)+q[...,:3]*o,0,255).astype(np.uint8)
def fin(im,n,t,k,u,dk,cap,v,u0):
    if dk>0 and cap and k not in('call','phone','proof','last'): sh=SH8; im=cv2.addWeighted(cv2.multiply(im,sh,scale=1/255.),dk,im,1-dk,0) if dk<1 else cv2.multiply(im,sh,scale=1/255.)
    if k=='tyre':
        about(im,u); ZM[:]=[1.,0.,0.]; go_=io((u-14.08)/.44)
        if go_<1: q=ui(im.copy(),u); im=q if go_<=0 else cv2.addWeighted(im,go_,q,1-go_,0)
        ask(im,u)
    if k in('save','fleets','perf','tyre') and v>.01: side(im,v*(1-go_) if k=='tyre' else v)
    im=ex(k,'post',im,u0,t); im=ex('_cuts','cut',im,k,u0,t)
    note(im,k,u0)
    if cap: words(im,t)
    im=cv2.multiply(im,VG8,scale=1/255.); im=cv2.add(im,(5,5,5,0)); g=NZ[n%3][(n*37)%64:,(n*23)%64:][:H,:W]; im=cv2.add(im,g,dtype=cv2.CV_8U)
    f=cl(t/.5)*(1-cl((t-END+.9)/.85)); f*=1-FADE(t); return im if f>=.999 else cv2.convertScaleAbs(im,alpha=f)
def FADE(t):
    """a breath of black where the story changes"""
    o=0.
    for n,a,b in(('name',.10,.10),('price',.12,.16),('fleets',.14,.16),('end',.14,.20),('quiet',.16,.22),('loyal',.22,.30),('last',.14,.10)): c=SEG[n]['t']; o=max(o,io((t-c+a)/a)*(t<c),(1-io((t-c)/b))*(t>=c))
    return o
if __name__=='__main__':
    if sys.argv[1]=='still':
        for t in sys.argv[2:]: cv2.imwrite(f'{D}st/k{t}.jpg',frame(int(round(float(t)*FPS))),[1,92])
    else:
        def enc(o): return subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r','60','-i','-','-c:v','libx264','-preset','fast','-crf','20','-x264-params','aq-mode=3','-pix_fmt','yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-vf','scale=out_color_matrix=bt709','-g','120','-threads','1',o+'.tmp.mp4'],stdin=subprocess.PIPE)
        import time
        for nm in sys.argv[2:]:
            q=SEG[nm]; a=int(q['t']*FPS+.5); b=min(int(END*FPS),int((q['t']+q['d'])*FPS+.5)); O=[f'{D}parts5/{nm}.mp4',f'{D}parts5/{nm}.n.mp4']
            if os.path.exists(O[1]): continue
            P=[enc(o) for o in O]; t0=time.time()
            for n in range(a,b):
                for p,f in zip(P,frame(n,'both')): p.stdin.write(cv2.cvtColor(f,cv2.COLOR_BGR2RGB).data)
            for p,o in zip(P,O): p.stdin.close(); assert p.wait()==0; os.replace(o+'.tmp.mp4',o)
            print('DONE',nm,b-a,'frames',round((time.time()-t0)/(b-a),2),'s a frame',time.strftime('%T'),flush=True)
