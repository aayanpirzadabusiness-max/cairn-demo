"""the drone shot again, with the lorry able to drive: down the lane, a bang, on to the verge, hazards; or hazards off and away. frame(t) -> any size"""
import sys; sys.path[:0]=['/tmp/w/tl/road','/tmp/w/tl/air']; import air,cv2,numpy as np; from air import *
T5=5.2
def base_(t,T): f,s,C=win(t,T); return f,s,C
# the lane, picked on the picture at t=5.1 (1280 wide), and how big the lorry is at each place
_f,_s,_C=win(5.1,T5); _M=np.linalg.inv(_C@h_(_f)); PTS=np.array([(759,980),(751,850),(739,719),(732,600),(730,550),(734,500),(745.5,450),(763.5,400),(778,368),(806,322),(850,268),(900,226),(938,200)],float); SC=np.array([1.66,1.52,1.41,1.33,1.27,1.21,1.14,1.05,1.0,.92,.83,.76,.70]); ROT=np.array([-9,-8,-7,-6,-5,-4,-3,-1,0,5,13,19,23],float)
RP=[(lambda q:q[:2]/q[2])(_M@np.array([x*2,y*2,1.])) for x,y in PTS]; RP=np.array(RP); DS=np.r_[0,np.cumsum(np.hypot(*np.diff(PTS,axis=0).T)/((SC[1:]+SC[:-1])/2)**1.5)]; STOP=DS[8]
def at(u): return np.array([np.interp(u,DS,RP[:,0]),np.interp(u,DS,RP[:,1])]),float(np.interp(u,DS,SC)),float(np.interp(u,DS,ROT))
GP=np.array([345.,186.,1.])
def RPg(u): a=np.array([np.interp(v,DS,c) for v in(u-14,u+30) for c in(PTS[:,0],PTS[:,1])])*2; d=a[2:]-a[:2]; return d/np.hypot(*d)
# ---- somewhere safe: a lay-by beside the lane, tracked to the ground. Everything is worked out once on the picture at t=5.1 (2560 wide), along the white line and out from it
_LN=np.array([(1419.5,1440.3),(1413.4,1407.2),(1408.3,1378.9),(1403.0,1345.7),(1398.2,1312.4),(1394.8,1283.8),(1391.9,1250.3),(1390.2,1221.5),(1389.2,1187.9),(1389.4,1154.3),(1390.7,1125.5),(1393.4,1092.1),(1397.6,1059.0),(1402.6,1030.9),(1409.6,998.1),(1417.2,965.4),(1424.7,937.6),(1434.8,905.5),(1446.0,873.8),(1456.3,846.8),(1469.4,815.8),(1481.4,789.6),(1496.2,759.4),(1511.6,729.5),(1525.5,704.1),(1543.2,675.3),(1562.0,647.3),(1579.4,624.2),(1600.8,598.1),(1623.3,572.9),(1643.0,551.7),(1666.9,527.8),(1691.4,504.7),(1713.0,485.5),(1738.8,463.7),(1761.5,445.8),(1788.9,425.9),(1817.1,407.2),(1841.8,392.2),(1870.9,375.4)],float)
def _dense(P,n=260):
    d=np.r_[0,np.cumsum(np.hypot(*np.diff(P,axis=0).T))]; q=np.linspace(0,d[-1],n); L=np.c_[np.interp(q,d,P[:,0]),np.interp(q,d,P[:,1])]; h=np.hanning(23); h/=h.sum(); return np.c_[[np.convolve(np.pad(c,11,mode='reflect',reflect_type='odd'),h,'valid') for c in L.T]].T
_L=_dense(_LN); _T=np.gradient(_L,axis=0); _T/=np.hypot(*_T.T)[:,None]; _N=np.c_[_T[:,1],-_T[:,0]]      # to the left of travel
_sm=lambda a,b,x:(lambda q:q*q*(3-2*q))(np.clip((x-a)/(b-a),0,1))
RX0,RY0,RX1,RY1=1060,370,1980,1440; _st=np.argmin(np.hypot(*(_L-PTS[8]*2).T)); LATV=_N[_st]*101.
# the real road stands above the ground the tracker follows, so it slides against it: how far, out from the line, at each picture and each place along (air/drift.npz)
_DR=np.load('/tmp/w/tl/air/drift.npz')
def drift(f): F,S=_DR['f'],_DR['s']; x=np.clip((f-F[0])/(F[1]-F[0]),0,len(F)-1.001); i=int(x); return S[i]*(1-(x-i))+S[i+1]*(x-i)
def _plan():
    """the lay-by drawn once: where each point of it borrows its tarmac from, how solid it is, and how dark"""
    h2,w2=(RY1-RY0)//2,(RX1-RX0)//2; yy,xx=np.mgrid[0:h2,0:w2].astype(np.float32); X=xx*2+RX0+.5; Y=yy*2+RY0+.5; best=np.full((h2,w2),1e9,np.float32); q=np.zeros((h2,w2),np.float32); w=np.zeros((h2,w2),np.float32)
    for i,(p,n,t_) in enumerate(zip(_L,_N,_T)):
        dx,dy=X-p[0],Y-p[1]; d=dx*dx+dy*dy; m=d<best; best[m]=d[m]; al=dx*t_[0]+dy*t_[1]; q[m]=i; w[m]=(dx*n[0]+dy*n[1])[m]
    q=G(q,2.); w=G(w,1.2); yl=np.interp(q,np.arange(len(_L)),_L[:,1]).astype(np.float32); pm=np.interp(yl,[380,500,736,900,1100,1440],[.62,.80,1.,1.16,1.32,1.62]).astype(np.float32)      # how big a yard is there
    r=np.random.default_rng(5); ns=lambda s: (lambda a:a/a.std())(G(r.normal(0,1,(h2,w2)).astype(np.float32),s)); n1,n2,n3,n4=ns(1.1),ns(3.2),ns(11),ns(1.)
    W_=(24+78*_sm(1235,905,yl)*(1-_sm(600,462,yl)))*pm; on=_sm(1290,1170,yl)*(1-_sm(500,452,yl))
    ed=W_+pm*(1.2*n2+.35*n1+2.8*n3); al=_sm(5.5,9.5,w/np.maximum(pm,.8))*(1-_sm(-2.8,2.8,w-ed))                                      # tarmac, with a broken edge
    gv=(1-_sm(2.,17.,(w-ed)/pm+3.*n2))*np.clip(.62+.30*n1,0,1)*_sm(-4,2,w-ed)                                # and the grit thrown off it, thinning into the grass
    dash=((yl-1240)*0+q)%1; s_=np.r_[0,np.cumsum(np.hypot(*np.diff(_L,axis=0).T))]; sl=np.interp(q,np.arange(len(_L)),s_); ph=(np.cumsum(1/np.interp(_L[:,1],[380,736,1440],[.55,1.,1.75])*np.gradient(s_)))/27.; f=np.interp(q,np.arange(len(_L)),ph)%1.
    gap=(1-_sm(6.5,9.5,np.abs(w)/np.maximum(pm,.8)))*_sm(.42,.52,f)*(1-_sm(.90,1.,f))*_sm(1200,1150,yl)*(1-_sm(540,500,yl))
    lane=np.interp(yl,[380,500,600,736,900,1100,1440],[52,62,66,84,98,124,140]).astype(np.float32); ws=-(.17*lane+np.clip(w-9.5*pm,0,None)/np.maximum(W_,1)*.50*lane); ws=np.where(np.abs(w)<9.5*pm,-(.17*lane)+0*w,ws)
    P_=np.interp(q,np.arange(len(_L)),_L[:,0]),np.interp(q,np.arange(len(_L)),_L[:,1]); N_=np.interp(q,np.arange(len(_L)),_N[:,0]),np.interp(q,np.arange(len(_L)),_N[:,1]); off=(X-(P_[0]+N_[0]*w)),(Y-(P_[1]+N_[1]*w)); sx=G((P_[0]+N_[0]*ws+off[0]).astype(np.float32),1.5); sy=G((P_[1]+N_[1]*ws+off[1]).astype(np.float32),1.5)
    A_=np.clip(np.maximum(np.maximum(al,gv*.80)*on,gap),0,1); br=.985+.010*n3+.010*n2-.10*_sm(.12,.95,w/np.maximum(ed,1)); br=br*(1-_sm(-3,5,w-ed))+(.88+.035*n4+.04*n2)*_sm(-3,5,w-ed); warm=_sm(-6,6,w-ed); tint=np.dstack([br*(1-.20*warm),br*(1-.07*warm),br*(1+.02*warm)]); g_=(1-_sm(9.,12.,np.abs(w)/pm))[...,None]; tint=tint*(1-g_)+.985*g_
    up=lambda a: cv2.resize(a.astype(np.float32),(w2*2,h2*2),interpolation=cv2.INTER_CUBIC); return up(np.dstack([sx,sy])),np.clip(up(A_),0,1),up(tint),cv2.resize(q,(w2//4,h2//4),interpolation=cv2.INTER_AREA)
_PL=None
def layby(I,HC,f):
    global _PL
    if _PL is None: _PL=_plan()
    SXY,AL,TN,QM=_PL; H2,W2=I.shape[:2]; K=HC@_M@np.array([[1,0,RX0],[0,1,RY0],[0,0,1.]]); K2=HC@_M; c=cv2.perspectiveTransform(np.array([[[0,0],[RX1-RX0,0],[RX1-RX0,RY1-RY0],[0,RY1-RY0]]],float),K)[0]; x0,y0=np.maximum(np.floor(c.min(0)).astype(int),0); x1,y1=np.minimum(np.ceil(c.max(0)).astype(int),[W2,H2])
    if x1-x0<8 or y1-y0<8: return I
    dr=drift(f); ix=np.arange(len(_L)); D=np.dstack([np.interp(QM,ix,_N[:,j]*dr) for j in(0,1)]).astype(np.float32); D=G(D,1.2); sz=(int(x1-x0),int(y1-y0)); Ki=np.linalg.inv(K)@np.array([[1,0,x0+.5],[0,1,y0+.5],[0,0,1.]]); yy,xx=np.mgrid[0:sz[1],0:sz[0]].astype(np.float32)
    w_=(Ki[2,0]*xx+Ki[2,1]*yy+Ki[2,2]); px=((Ki[0,0]*xx+Ki[0,1]*yy+Ki[0,2])/w_).astype(np.float32); py=((Ki[1,0]*xx+Ki[1,1]*yy+Ki[1,2])/w_).astype(np.float32); Dd=cv2.remap(D,px/8-.5,py/8-.5,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE); px=px-Dd[...,0]-.5; py=py-Dd[...,1]-.5; wp=lambda a_,m=cv2.BORDER_CONSTANT: cv2.remap(a_,px,py,cv2.INTER_LINEAR,borderMode=m)
    a=wp(AL)[...,None]; q=wp(SXY,cv2.BORDER_REPLICATE)+Dd; X,Y=q[...,0],q[...,1]; d=K2[2,0]*X+K2[2,1]*Y+K2[2,2]; d=np.where(np.abs(d)<1e-6,1,d); mx=((K2[0,0]*X+K2[0,1]*Y+K2[0,2])/d).astype(np.float32); my=((K2[1,0]*X+K2[1,1]*Y+K2[1,2])/d).astype(np.float32)
    tx=cv2.remap(I,mx,my,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE).astype(np.float32)*wp(TN,cv2.BORDER_REPLICATE); o=I.copy(); r=o[y0:y1,x0:x1].astype(np.float32); o[y0:y1,x0:x1]=np.clip(r*(1-a)+tx*a+.5,0,255).astype(np.uint8); return o
# ---- the head lamps, lying on the road and the verge in front of him
def beam(I,HC,p1,g,z,k_):
    """p1 where his tail is on the picture, g which way the lane runs there (on the picture at t=5.1)"""
    H2,W2=I.shape[:2]; K=HC@_M; p=np.linalg.inv(K)@np.array([*p1,1.]); p=p[:2]/p[2]; q=cv2.perspectiveTransform(np.array([p,p+g*20,p+np.array([g[1],-g[0]])*20]).reshape(1,-1,2),K)[0]; ef=(q[1]-q[0])/20*14.5*z; el=(q[2]-q[0])/20*23*z; h,w=H2//2,W2//2
    yy,xx=np.mgrid[0:h,0:w].astype(np.float32); dx=xx*2+.5-p1[0]; dy=yy*2+.5-p1[1]; dt=ef[0]*el[1]-ef[1]*el[0]; a=(dx*el[1]-dy*el[0])/dt; b=(ef[0]*dy-ef[1]*dx)/dt; far=np.clip(1-a/150.,.12,None); X=a/far-8.; Y=b/far      # yards ahead of the lamps, yards to the left
    wd=1.15+.17*np.maximum(X,0); m=np.exp(-((Y-.06*np.maximum(X,0)*.5)/wd)**2)*_sm(-.6,3.,X)/(1+(np.maximum(X,0)/15.)**2)*(1-_sm(48,80,X)); m+=.10*np.exp(-(Y/(wd*2.6))**2)*_sm(-.5,5,X)/(1+(np.maximum(X,0)/11.)**2)
    m=cv2.resize(G(m.astype(np.float32),1.2),(W2,H2),interpolation=cv2.INTER_LINEAR)[...,None]; A=LIN[I]; lu=(A*np.array([.10,.62,.28],np.float32)).sum(2,keepdims=True); g=np.clip((A[...,1:2]-np.maximum(A[...,:1],A[...,2:]*.98))/(lu+1e-3)*4.,0,1); A=A*(1-g)+lu*np.array([.62,.86,1.05],np.float32)*g; return A*m*np.array([.80,.95,1.06],np.float32)*k_
def frame(t,T,on,u=None,tail=0.,OW=1920,k_=1.,zoom=None,expo=1.,shift=0.,lat=0.,head=0.,cold=None):
    if air.PS is None: air.PS=passes()
    PS=air.PS; f,s,C=win(t,T) if zoom is None else zoom(t); q_=OW/2560.; W2,H2=OW,OW*9//16; C=np.diag([q_,q_,1.])@C; s*=q_; k=int(f); uu=f-k; a,b=src(k),src(k+1); M=(C@np.array([[1,0,X0],[0,1,Y0],[0,0,1.]])); Mi=np.linalg.inv(M); yy,xx=np.mgrid[0:H2,0:W2].astype(np.float32); x=(xx*Mi[0,0]+Mi[0,2]).astype(np.float32); y=(yy*Mi[1,1]+Mi[1,2]).astype(np.float32)
    fl=cv2.remap(flow(k)*4,(x/4-.375).astype(np.float32),(y/4-.375).astype(np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
    A=cv2.remap(a,x-uu*fl[...,0],y-uu*fl[...,1],cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE); Bb=cv2.remap(b,x+(1-uu)*fl[...,0],y+(1-uu)*fl[...,1],cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE); I=cv2.addWeighted(A,1-uu,Bb,uu,0); HC=C@h_(f); I=layby(I,HC,f); L=grade(LIN[I])*expo
    if cold is not None: L=L*np.array(cold,np.float32)
    P0=np.array([[280/640.,0,2025],[0,280/640.,1656],[0,0,1.]]); 
    if u is not None:
        p,z,r=at(u); g0=HC@P0@GP; g0=g0[:2]/g0[2]; p1=HC@np.array([*p,1.]); r1=np.linalg.inv(_M)@np.array([*p,1.]); r1=r1[:2]/r1[2]; i1=int(np.argmin(np.hypot(*(_L-r1).T))); r1=r1+_N[i1]*drift(f)[i1]; p1=HC@_M@np.array([*r1,1.]); p1=p1[:2]/p1[2]; _z=(PTS[8]*2)[None]; _k=cv2.perspectiveTransform(np.array([_z,_z+LATV[None]]).reshape(1,-1,2),HC@_M)[0]; dx=p1-g0+np.array([shift,0.])+(_k[1]-_k[0])*lat; c_,s_=np.cos(np.radians(r))*z,np.sin(np.radians(r))*z; Q=np.array([[c_,-s_,g0[0]+dx[0]-c_*g0[0]+s_*g0[1]],[s_,c_,g0[1]+dx[1]-s_*g0[0]-c_*g0[1]],[0,0,1.]]); P=Q@HC@P0
    else: P=HC@P0; z=1.
    if head>0 and u is not None: g_=RPg(u); L=L+beam(I,HC,p1+dx-(p1-g0),g_,z,head)
    sc=abs(np.sqrt(abs(np.linalg.det(P/P[2,2]))))*640/280.
    wp=lambda q,bv=0.: cv2.warpPerspective(q,P,(W2,H2),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT,borderValue=(bv,)*3); sf=lambda q: G(q,max(.3,.95*sc/2.05)); al=sf(wp(PS['al'])); al=al[...,None] if al.ndim==2 else al
    o=L*wp(PS['sh'],1.)+LIN[I]*wp(PS['amb'])*on*4.2*k_; o=o*(1-al)+sf(wp(PS['l0']))*np.array([1.05,.95,.88],np.float32)*.30*expo+wp(PS['l1'])*on*2.0*k_; o=o.astype(np.float32)
    def glow(u_,v_,col,g_,sz=1.):
        q=P@np.array([u_,v_,1.]); x_,y_=q[:2]/q[2]; R=170; xi,yi=int(x_),int(y_); a0,b0,a1,b1=max(xi-R,0),max(yi-R,0),min(xi+R,W2),min(yi+R,H2)
        if a1<=a0 or b1<=b0: return
        yy,xx=np.mgrid[b0:b1,a0:a1].astype(np.float32); d=np.hypot(xx-x_,yy-y_); k2=sc/1.6*sz; o[b0:b1,a0:a1]+=(((5.5*np.exp(-(d/(2.6*k2))**2)+.42*np.exp(-d/(8*k2))+.075*np.exp(-d/(36*k2)))*np.clip((R-d)/40,0,1))[...,None]*np.array(col,np.float32)*g_)
    if on>0:
        for (u_,v_),g_ in LAMPS.items(): glow(u_,v_,(.035,.30,1.),on*k_*g_)
    if tail>0:
        for u_,v_ in((317.,181.),(374.,189.)): glow(u_,v_,(.02,.025,1.),tail,.8)
    return finish2(o)
def finish2(o):
    H2,W2=o.shape[:2]; r=W2/2560.; b=np.minimum(np.maximum(o-.42,0),5.); s=cv2.resize(b,(W2//4,H2//4),interpolation=cv2.INTER_AREA); g=G(s,3*r)*.55+G(s,11*r)*.65+G(s,38*r)*.55; o=o+cv2.resize(g,(W2,H2),interpolation=cv2.INTER_LINEAR); o=o/(1+o*.22)*1.12; return (np.clip(o,0,1)**(1/2.2)*255+.5).astype(np.uint8)
if __name__=='__main__':
    print('stop',STOP,DS); o=[]
    for t,u,on,tl in((.2,60,0,.16),(1.2,260,0,.16),(2.2,430,0,.16),(3.0,520,0,.9),(4.2,STOP,1,0),(4.6,STOP+150,0,.16)): o.append(cv2.resize(frame(t,T5,on,u,tl),(960,540),interpolation=cv2.INTER_AREA))
    cv2.imwrite('/tmp/w/r3/air2.jpg',np.vstack([np.hstack(o[i:i+2]) for i in(0,2,4)]),[1,90])
