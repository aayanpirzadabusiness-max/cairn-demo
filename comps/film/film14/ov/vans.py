# Ines: the race. The land is filmed alone (land4.py vans, night, 07:35); the vans, their roads and the clock go on here at full rate, so nothing smears.
# Every place and time is the software's own at 07:35 (ov/vans.race.json: its roads, when each van can leave, when it gets there). The panel is the real one, captured.
import json as _j
RC=_j.load(open(D+'ov/vans.race.json')); RV=RC['v']; S0,S1,M0,M1=.60,3.19,455.,530.
W_=WT('vans'); BL=(255,89,43); WH=(250,246,244)
def clockm(u):
    """minutes past midnight on the big clock: eases off the mark, then runs flat and stops dead when Van 1 arrives"""
    a=.42; x=cl((u-S0)/(S1-S0))*(S1-S0); q=x*x/(2*a) if x<a else x-a/2; return M0+(M1-M0)*q/(S1-S0-a/2)
VEIL=np.repeat((255*(1-.58*np.exp(-(np.maximum(0,xx-560)/250.)**2-(np.maximum(0,yy-240)/95.)**2)))[...,None].astype(np.uint8),3,2)   # the sky behind the clock, a little darker
_pc={}
def places(u):
    def g(i):
        i=max(0,min(181,i))
        if i not in _pc:
            if len(_pc)>6: _pc.clear()
            z=np.load(f'{D}site/land/vans/p{i:04d}.npz'); _pc[i]={k:z[k] for k in z.files}
        return _pc[i]
    x=max(0.,u*30); i=int(x); k=x-i; a,b=g(i),g(i+1); return {n:a[n]*(1-k)+b[n]*k for n in a}
def onroad(R,f): x=cl(f)*(len(R)-1); i=min(int(x),len(R)-2); return R[i,:2]*(1-(x-i))+R[i+1,:2]*(x-i)
def stroke(im,P,col,wd,o,glow=0.):
    if len(P)<2 or o<=.01: return im
    m=np.zeros((H,W),np.uint8); cv2.polylines(m,[np.int32(np.round(P*16))],False,255,wd,cv2.LINE_AA,4); x0,y0=np.maximum(P.min(0).astype(int)-90,0); x1,y1=P.max(0).astype(int)+90; r=im[y0:y1,x0:x1]; m=m[y0:y1,x0:x1]; f=r.astype(np.float32)
    if glow:
        h,w=m.shape; g=cv2.resize(cv2.GaussianBlur(cv2.resize(m,(max(1,w//4),max(1,h//4)),interpolation=cv2.INTER_AREA),(0,0),4.5),(w,h)).astype(np.float32)[...,None]/255; f+=g*np.array(col,np.float32)*glow*o
    k=m[...,None].astype(np.float32)/255*o; r[:]=np.clip(f*(1-k)+np.array(col,np.float32)*k,0,255).astype(np.uint8); return im
def glowat(im,x,y,s,col,o):
    """light added where a lamp is"""
    if o<=.01: return
    R=int(s*4.5); X,Y=int(x)-R,int(y)-R; x0,y0,x1,y1=max(X,0),max(Y,0),min(X+2*R,W),min(Y+2*R,H)
    if x1<=x0 or y1<=y0: return
    yy_,xx_=np.mgrid[y0:y1,x0:x1].astype(np.float32); g=np.exp(-np.hypot(xx_-x,yy_-y)/s)[...,None]*o; r=im[y0:y1,x0:x1]; r[:]=np.clip(r+g*np.array(col,np.float32),0,255).astype(np.uint8)
def dot(im,x,y,r,col,t=-1): cv2.circle(im,(int(x*16),int(y*16)),int(r*16),col,t,cv2.LINE_AA,4)
haz=lambda s:(lambda p:float(np.clip(p/.07,0,1)*(1-np.clip((p-.50)/.14,0,1))))((s*1.4)%1.)
def share(v,m): q=RV[v]; return cl((m-q['leave'])/(q['arrive']-q['leave']))
def pre(im,u,t):
    im=cv2.multiply(base('vans',u),VEIL,scale=1/255.); m=clockm(u); P=places(u); win=io((u-W_['first']+.10)/.50); sent=io((u-W_['goes']+.02)/.35); o0=.35+.65*io(u/.35)
    for v in('V2','V3','V1'):
        R=P[v][:,:2]; f=share(v,m); q=onroad(R,f); lose=1. if v=='V1' else (1-.45*win)*(1-.88*sent); stroke(im,R[::2],(205,186,170),2,.42*o0*lose)
        n=int(f*(len(R)-1));
        if n>1: stroke(im,np.vstack([R[:n+1],q]),WH,4,.94*lose,.60)
        if v=='V1' and win>0:
            k=int(win*(len(R)-1)); stroke(im,R[:max(2,k)],(255,255,255),13,1.); stroke(im,R[:max(2,k)],BL,8,1.,.9+1.0*sent*(1-io((u-W_['goes']-.30)/.6)))
    x,y=P['U']; h=haz(u+.06); hit=cl((u-S1)/.55) if u>S1 else 0.
    glowat(im,x,y,34,(46,56,255),.30+.75*h); dot(im,x,y,9,(70,75,240)); dot(im,x,y,17,(255,255,255),3)
    if 0<hit<1: dot(im,x,y,17+70*out(hit),tuple(int(c*1) for c in WH),2) if hit<.02 else stroke(im,np.stack([x+(17+64*out(hit))*np.cos(np.linspace(0,6.2832,80)),y+(17+64*out(hit))*np.sin(np.linspace(0,6.2832,80))],-1),WH,3,(1-hit)**1.5)
    for v in('V2','V3','V1'):
        q=onroad(P[v],share(v,m)); lose=1. if v=='V1' else (1-.35*win)*(1-sent);
        if v=='V1' and share(v,m)>=1: glowat(im,q[0],q[1],20,(255,235,215),.7*(1-hit)); continue
        glowat(im,q[0],q[1],19,(225,232,250),.95*lose*o0); lose>.03 and dot(im,q[0],q[1],7.5*lose**.5,(255,253,250))
    return im
@functools.lru_cache(16)
def cutbox(w,h,c=16):
    """the software's own label shape: one corner off"""
    m=np.zeros((h*4,w*4),np.uint8); cv2.fillPoly(m,[np.int32([[0,0],[(w-c)*4,0],[w*4,c*4],[w*4,h*4],[0,h*4]])],255); return cv2.resize(m,(w,h),interpolation=cv2.INTER_AREA).astype(np.float32)/255
def label(im,x,y,a,b,o,hot,dx,dy,k=1.):
    """who, and when; the box hangs from the van by a line"""
    if o<=.01: return
    ma,mb=word(a,int(36*k),500),word(b,int(54*k),400) if b else None; wa=ma.shape[1]-14; wb=mb.shape[1]-14 if b else 0; w=int(wa+(wb+24*k if b else 0)+44*k); h=int((78 if b else 60)*k); X,Y=int(round(x+dx)),int(round(y+dy)); q=im.copy(); sx=X+min(max(x-X,18),w-18); sy=Y+h if dy<0 else Y; cv2.line(q,(int(x*16),int(y*16)),(int(sx*16),int(sy*16)),(255,255,255),2,cv2.LINE_AA,4)
    r=q[Y:Y+h,X:X+w]; g=cutbox(w,h)[...,None]*(1. if hot else .90); r[:]=(r*(1-g)+np.array(BL if hot else(36,23,17),np.float32)*g).astype(np.uint8); lay(q,ma,X+22*k,Y+h/2+12.5*k); b and lay(q,mb,X+22*k+wa+24*k,Y+h/2+19*k); y0,y1,x0,x1=max(0,int(min(Y,y))-4),int(max(Y+h,y))+4,max(0,int(min(X,x))-4),int(max(X+w,x))+4; im[y0:y1,x0:x1]=cv2.addWeighted(q[y0:y1,x0:x1],o,im[y0:y1,x0:x1],1-o,0)
@functools.lru_cache(2)
def digs(s): return {c:word(c,s,400) for c in '0123456789:'}
def bigclock(im,m,x,y,s,o):
    z=digs(s); a=max(z[c].shape[1]-14 for c in '0123456789'); c_=z[':'].shape[1]-14; t='%02d:%02d'%(int(m+1e-6)//60,int(m+1e-6)%60)
    for c in t: w=c_ if c==':' else a; lay(im,z[c],x+(w-(z[c].shape[1]-14))/2,y-(s*.055 if c==':' else 0),o,(255,252,250)); x+=w
@functools.lru_cache(4)
def glass(f,w,h):
    """the real "Who goes to Ullapool?" panel, cut out of the real screen"""
    p='/tmp/w/tl/app/scr/who/'; b,q=(cv2.imread(f'{p}{f}.{c}.png')[108:1234,1834:2512] for c in 'bw'); a=255-(q.astype(np.int16)-b).max(2).clip(0,255); return cv2.resize(b,(w,h),interpolation=cv2.INTER_AREA).astype(np.float32),cv2.resize(a.astype(np.uint8),(w,h),interpolation=cv2.INTER_AREA).astype(np.float32)[...,None]/255
def post(im,u,t):
    m=clockm(u); P=places(u); won=u>=S1; win=io((u-W_['first']+.10)/.35); sent=io((u-W_['goes']+.02)/.35)
    # who is who, then who gets there when
    for v,(d0,d1) in dict(V2=((-40,-118),(24,52)),V3=((-34,-118),(26,-128))).items():
        q=onroad(P[v],share(v,m)); k=io((m-M0-20)/45); label(im,q[0],q[1],'Van '+v[1],'',io((u-.12)/.25)*(1-io((u-S1-.02)/.14)),False,d0[0],d0[1] if v=='V3' else mix(d0[1],d1[1],k))
        hm='%02d:%02d'%(RV[v]['arrive']//60,RV[v]['arrive']%60); label(im,q[0],q[1],'Van '+v[1],hm,io((u-S1-.02)/.12)*(1-.18*win)*(1-sent),False,d0[0] if v=='V3' else d0[0],d0[1]-18 if v=='V3' else d1[1])
    q=onroad(P['V1'],share('V1',m)); label(im,q[0],q[1],'Van 1','',io((u-.12)/.25)*(1-io((u-S1+.02)/.10)),False,mix(-60,-190,io((m-510)/18)),mix(-124,66,io((m-506)/20)))
    if won: label(im,q[0],q[1],'Van 1','',io((u-S1+.02)/.10),True,-206,66,1.25)
    # one clock
    bigclock(im,m,124,246,186,io((u+.06)/.20)); pl=word('Ullapool',38,500); lay(im,pl,P['U'][0]-36-(pl.shape[1]-14),P['U'][1]+13,io((u+.02)/.25))
    lay(im,word('Van 1 can be there at',46),130,82,io((u-S1-.04)/.22)); lay(im,word('21 min sooner than the next van',46),130,312,io((u-W_['first']+.06)/.22))
    # the software says it, and one press sends him
    a=io((u-3.72)/.42)
    if a>0:
        N=mp('who'); g=W_['goes']; tt=294+(u-(g-.42))*60 if u>g-.42 else 190; f=N[int(max(0,min(tt,372,len(N)-1)))]; w,h=572,950; b,al=glass(f,w,h); X,Y=1222+int(round(56*(1-out((u-3.72)/.55)))),34; r=im[Y:Y+h,X:min(W,X+w)]; k=r.shape[1]; al=al[:,:k]; b=b[:,:k]; bg=cv2.resize(cv2.GaussianBlur(cv2.resize(r,(k//4,h//4),interpolation=cv2.INTER_AREA),(0,0),7),(k,h)).astype(np.float32)*.55; s=np.clip(al*4,0,1)*a; r[:]=np.clip((r*(1-s)+bg*s)*(1-al*a)+b*a,0,255).astype(np.uint8)
    return im
