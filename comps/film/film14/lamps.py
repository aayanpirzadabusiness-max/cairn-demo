"""Skye: the same real road and the same tanker as air3, but lit by what is really there: at 07:24 only its own hazards, at 09:30 the first grey light.
shot(f,w,ax,ay,...) -> 1920x1080 uint8.  Ground light is worked out in metres round the lorry (inverse square, lamp height, which way each lamp faces), laid on the real picture."""
import sys; sys.path[:0]=['/tmp/w/tl/road','/tmp/w/tl/air','/tmp/w/tl/cam']
import cv2,numpy as np,functools,air; import air3 as A; from ex import rd
W,H=1920,1080; LIN=air.LIN; G=lambda a,s: cv2.GaussianBlur(a,(0,0),s); LU=np.array([.10,.62,.28],np.float32)
P0=np.array([[280/960.,0,2025],[0,280/960.,1656],[0,0,1.]]); GP=np.array([345*1.5,186*1.5,1.])
sm=lambda a,b,x: (lambda q:q*q*(3-2*q))(np.clip((x-a)/(b-a),0,1))
@functools.lru_cache(1)
def passes():
    q={k:rd(f'/tmp/w/tl/road/air_{k}.exr') for k in('lon','loff','roff','e')}; e=np.maximum(q['e'][...,2::-1],1e-4); hh,ww=e.shape[:2]; yy,xx=np.mgrid[0:hh,0:ww].astype(np.float32); ed=np.clip(np.minimum(np.minimum(xx,ww-1-xx)/75,np.minimum(yy,hh-1-yy)/60),0,1)[...,None]
    return dict(sh=(1+(np.clip(q['roff'][...,2::-1]/e,0,1.6)-1)*ed).astype(np.float32),l0=q['loff'][...,2::-1].astype(np.float32).copy(),l1=np.maximum(q['lon'][...,2::-1]-q['loff'][...,2::-1],0).astype(np.float32),al=np.clip(q['loff'][...,3:],0,1).astype(np.float32))
def camera(f,w,ax,ay):
    """w = how many picture points of the drone film fill the frame; ax, ay = where the lorry's stopping place sits"""
    p=air.h_(f)@np.array([*A.at(A.STOP)[0],1.]); p=p[:2]/p[2]-np.array([air.X0,air.Y0]); s=W/w; h=H/s; x0=np.clip(p[0]-ax*w,1,2798-w); y0=np.clip(p[1]-ay*h,1,1558-h); return s,np.array([[s,0,-(x0+air.X0)*s],[0,s,-(y0+air.Y0)*s],[0,0,1.]])
def plate(f,C):
    k=int(f); u=f-k; a,b=air.src(k),air.src(k+1); s=C[0,0]; yy,xx=np.mgrid[0:H,0:W].astype(np.float32); x=(xx-C[0,2])/s-air.X0; y=(yy-C[1,2])/s-air.Y0; x=x.astype(np.float32); y=y.astype(np.float32)
    fl=cv2.remap(air.flow(k)*4,x/4-.375,y/4-.375,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
    A_=cv2.remap(a,x-u*fl[...,0],y-u*fl[...,1],cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE); B_=cv2.remap(b,x+(1-u)*fl[...,0],y+(1-u)*fl[...,1],cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE); return cv2.addWeighted(A_,1-u,B_,u,0),y
def place(f,C,u,lat,yaw):
    """the lorry's own picture plane -> the frame"""
    HC=C@air.h_(f); p,z,r=A.at(u); r+=yaw; dv=lambda q: q[:2]/q[2]; g0=dv(HC@P0@GP); r1=dv(np.linalg.inv(A._M)@np.array([*p,1.])); i1=int(np.argmin(np.hypot(*(A._L-r1).T))); r1=r1+A._N[i1]*A.drift(f)[i1]; p1=dv(HC@A._M@np.array([*r1,1.])); _z=(A.PTS[8]*2)[None]; k_=cv2.perspectiveTransform(np.array([_z,_z+A.LATV[None]]).reshape(1,-1,2),HC@A._M)[0]; dx=p1-g0+(k_[1]-k_[0])*lat
    c,s=np.cos(np.radians(r))*z,np.sin(np.radians(r))*z; TAIL[:]=[g0+dx,A.RPg(u),z]; return np.array([[c,-s,g0[0]+dx[0]-c*g0[0]+s*g0[1]],[s,c,g0[1]+dx[1]-s*g0[0]-c*g0[1]],[0,0,1]])@HC@P0,HC
def aim(f,w,ax,ay):
    """the camera, set by the lorry itself where it stands in the lay-by"""
    s,C=camera(f,w,ax,ay); q=place(f,C,A.STOP,1.,0.)[0]@np.array([345*1.5,172*1.5,1.]); q=q[:2]/q[2]; return camera(f,w,2*ax-q[0]/W,2*ay-q[1]/H)
# metres on the ground <-> the lorry's picture plane (960 wide).  X to its offside, Y forward, nought at the front axle
M2P=np.array([[29.2,2.83,364.],[.40,-6.58,164.5]])*1.5
LAMP=[(-1.12,-7.7,1.0,(-.25,-1.),1.),(1.12,-7.7,1.0,(.25,-1.),1.),(-1.15,1.35,1.1,(-.45,1.),.8),(1.15,1.35,1.1,(.45,1.),.8),(-1.27,.1,1.5,(-1.,0.),.45),(1.27,.1,1.5,(1.,0.),.45)]
def metres(P):
    Pi=np.linalg.inv(P/P[2,2]); yy,xx=np.mgrid[0:H//2,0:W//2].astype(np.float32); xx=xx*2+.5; yy=yy*2+.5; d=Pi[2,0]*xx+Pi[2,1]*yy+Pi[2,2]; d=np.where(d<.04,1e-4,d); u=(Pi[0,0]*xx+Pi[0,1]*yy+Pi[0,2])/d-M2P[0,2]; v=(Pi[1,0]*xx+Pi[1,1]*yy+Pi[1,2])/d-M2P[1,2]; J=np.linalg.inv(M2P[:,:2]); return (J[0,0]*u+J[0,1]*v).astype(np.float32),(J[1,0]*u+J[1,1]*v).astype(np.float32)
def light(X,Y,veg,lamps,sharp=1.9):
    """how much of these lamps' light falls on each bit of ground; standing grass catches it full on, flat road only at a graze"""
    E=np.zeros_like(X)
    for x,y,h,(dx,dy),p in lamps:
        n=np.hypot(dx,dy); a=X-x; b=Y-y; r2=a*a+b*b+h*h; r=np.sqrt(r2); c=(a*dx+b*dy)/n/r; c=np.clip(.5+.5*c,0,1)**sharp if sharp<6 else np.clip(c,0,1)**sharp; E+=p*c/(r2+.35)*(h/r*(1-veg)+.42*veg)
    return E*(1-sm(26,46,np.hypot(X,Y)))
POS=[0.,0.]; TAIL=[None]*3
UP=lambda a: cv2.resize(a,(W,H),interpolation=cv2.INTER_LINEAR)
def shot(f,w,ax,ay,u=None,lat=1.,yaw=0.,haz=(0.,0.),tail=0.,head=0.,look='night',amb=1.,air_=1.):
    u=A.STOP if u is None else u; s,C=aim(f,w,ax,ay); I,sy=plate(f,C); P,HC=place(f,C,u,lat,yaw); TL=list(TAIL); I=A.layby(I,HC,f); L=LIN[I]; lu=(L*LU).sum(2,keepdims=True); wet=sm(.14,.50,G(lu[...,0],.9*s))[...,None]*sm(380,460,sy)[...,None]; Q=passes(); P=P/P[2,2]; k=abs(np.linalg.det(P))**.5
    sf=lambda q:(lambda b: G(q,b) if b>.35 else q)(.5*max(0,1/k**2-1)**.5); wp=lambda q,bv=0.,fl=cv2.INTER_LINEAR: cv2.warpPerspective(q,P,(W,H),flags=fl,borderMode=cv2.BORDER_CONSTANT,borderValue=(bv,)*4)
    q=P@np.array([345*1.5,172*1.5,1.]); POS[:]=q[:2]/q[2]; al=wp(sf(Q['al'])); al=al[...,None] if al.ndim==2 else al; l0=wp(sf(Q['l0'])); green=np.clip((L[...,1:2]-np.maximum(L[...,:1],L[...,2:]*.98))/(lu+1e-3)*3.2,0,1)
    if look=='night':
        o=(L*.15+lu*.85)*np.array([1.42,1.,.72],np.float32); o=o/(1+o*1.1); o=o*(np.maximum(o.mean(2,keepdims=True),1e-4)/.12)**.35*(1-.78*wet)*(1-.45*sm(720,420,sy)*sm(150,330,sy))[...,None]*.036*amb*wp(Q['sh'],1.); o=np.maximum(o-np.array([.0010,.0010,.0011],np.float32),0); lc=np.array([1.35,1.,.75],np.float32)*.060*amb
    else:
        n_=np.array([1.19,1.,.87],np.float32); x=L*(1-green*.80)+lu*np.array([.86,.97,1.06],np.float32)*green*.80; x=x*.80+lu*.20; x=x*n_; x=x*(np.maximum(x.mean(2,keepdims=True),.004)/.10)**.32; x=x/(1+x*2.6)*1.18*amb*(1-.52*wet); o=x*wp(Q['sh'],1.)
        far=sm(700,300,sy)[...,None]*.50+sm(980,560,sy)[...,None]*.10; o=o*(1-far)+np.array([.285,.246,.212],np.float32)*amb*far; lc=np.array([1.12,1.0,.92],np.float32)*1.5*amb
    hz=max(haz); X=Y=None
    if head>0: o=o+A.beam(I,HC,*TL,head)
    if hz>0:
        X,Y=metres(P); vg=cv2.resize(np.clip(green[...,0]*1.2,0,1),(W//2,H//2),interpolation=cv2.INTER_AREA); alb=np.minimum(L*.35+lu*.65,.30)*(1-.94*wet)
        if hz>0:
            E=light(X,Y,vg,[(x,y,h,d,p*(haz[0] if x<0 else haz[1])) for x,y,h,d,p in LAMP]); o=o+alb*UP(E)[...,None]*np.array([.020,.30,1.],np.float32)*62.*(1. if look=='night' else .34)
            if air_>0: rr=np.sqrt((X+0)**2+((Y+3.2)*.55)**2); o=o+UP((np.exp(-rr/4.2)*.010+np.exp(-rr/13.)*.0022)*(1-sm(26,46,np.hypot(X,Y))))[...,None]*np.array([.03,.32,1.],np.float32)*hz*air_
    o=o*(1-al)+l0*lc*1.0+wp(Q['l1'])*np.array([.8,1.,1.1],np.float32)*(3.6*hz); o=o.astype(np.float32)
    def glow(a,b,col,g_,z=1.):
        q=P@np.array([a*1.5,b*1.5,1.]); x_,y_=q[:2]/q[2]; R=200; xi,yi=int(x_),int(y_); a0,b0,a1,b1=max(xi-R,0),max(yi-R,0),min(xi+R,W),min(yi+R,H)
        if a1<=a0 or b1<=b0: return
        yy,xx=np.mgrid[b0:b1,a0:a1].astype(np.float32); d=np.hypot(xx-x_,yy-y_); k2=max(.55,k*1.5/1.6)*z; o[b0:b1,a0:a1]+=((6.5*np.exp(-(d/(2.5*k2))**2)+.40*np.exp(-d/(7*k2))+.050*np.exp(-d/(30*k2)))*np.clip((R-d)/50,0,1))[...,None]*np.array(col,np.float32)*g_
    for (a,b),g_ in air.LAMPS.items():
        q=haz[0] if a<345 else haz[1]
        if q>0: glow(a,b,(.03,.30,1.),q*g_)
    if tail>0:
        for a,b in((317.,181.),(374.,189.)): glow(a,b,(.02,.022,1.),tail,.75)
    return finish(o,look)
def finish(o,look):
    o=np.nan_to_num(o,nan=.05,posinf=5.,neginf=0.); b=np.minimum(np.maximum(o-.45,0),5.); s=cv2.resize(b,(W//4,H//4),interpolation=cv2.INTER_AREA); g=G(s,2.2)*.5+G(s,9)*.5+G(s,30)*.35; o=o+cv2.resize(g,(W,H),interpolation=cv2.INTER_LINEAR); o=o/(1+o*.22)*1.12; return (np.clip(o,0,1)**(1/2.2)*255+.5).astype(np.uint8)
