# Ewan: this is today. The land is filmed alone, at night (land_today.py); the vans, the panel and the red point go on here at full rate, so nothing smears.
# Every place is the software's own for 07:00 to 07:24 on 22 December (site/land/today.json). The panel is the real one, captured.
import json as _j
_J=[None]; P_=NEW('today')['punct']; ONV=dict(V1=1.36,V2=1.72,V3=2.06); WH=(250,246,244)
def J_():
    if _J[0] is None:
        q=_j.load(open(D+'site/land/today.json')); _J[0]=dict(q,vans={k:np.array(v,np.float32) for k,v in q['vans'].items()},red=np.array(q['red'],np.float32))
    return _J[0]
def at(a,u): x=min(max(u*60,0),len(a)-1.001); i=int(x); return a[i]*(1-(x-i))+a[i+1]*(x-i)
def glowat(im,x,y,s,col,o):
    if o<=.01: return
    R=int(s*4.5); X,Y=int(x)-R,int(y)-R; x0,y0,x1,y1=max(X,0),max(Y,0),min(X+2*R,W),min(Y+2*R,H)
    if x1<=x0 or y1<=y0: return
    yy_,xx_=np.mgrid[y0:y1,x0:x1].astype(np.float32); g=np.exp(-np.hypot(xx_-x,yy_-y)/s)[...,None]*o; r=im[y0:y1,x0:x1]; r[:]=np.clip(r+g*np.array(col,np.float32),0,255).astype(np.uint8)
def dot(im,x,y,r,col):
    if -50<x<W+50 and -50<y<H+50: cv2.circle(im,(int(x*16),int(y*16)),int(r*16),col,-1,cv2.LINE_AA,4)
@functools.lru_cache(16)
def cutbox(w,h,c=16):
    m=np.zeros((h*4,w*4),np.uint8); cv2.fillPoly(m,[np.int32([[0,0],[(w-c)*4,0],[w*4,c*4],[w*4,h*4],[0,h*4]])],255); return cv2.resize(m,(w,h),interpolation=cv2.INTER_AREA).astype(np.float32)/255
def label(im,x,y,a,o,dx,dy):
    """the same label as on the next map"""
    if o<=.01: return
    ma=word(a,36,500); wa=ma.shape[1]-14; w,h=int(wa+44),60; X,Y=int(round(x+dx)),int(round(y+dy))
    if X<4 or Y<4 or X+w>W-4 or Y+h>H-4: return
    q=im.copy(); sx=X+min(max(x-X,18),w-18); sy=Y+h if dy<0 else Y; cv2.line(q,(int(x*16),int(y*16)),(int(sx*16),int(sy*16)),(255,255,255),2,cv2.LINE_AA,4); r=q[Y:Y+h,X:X+w]; g=cutbox(w,h)[...,None]*.90; r[:]=(r*(1-g)+np.array((36,23,17),np.float32)*g).astype(np.uint8); lay(q,ma,X+22,Y+h/2+12.5); im[:]=cv2.addWeighted(q,o,im,1-o,0) if o<1 else q
def tail(im,T,o,wd):
    """the road each van has covered, fading behind it"""
    if len(T)<3 or o<=.01: return
    T=np.float32(T); n=len(T); m=np.zeros((H,W),np.uint8)
    for a in range(0,n-1,6):
        q=T[a:a+7]; 
        if np.abs(np.diff(q,axis=0)).max()<700: cv2.polylines(m,[np.int32(np.round(q*16))],False,int(255*(.22+.78*((a+6)/n)**1.5)),wd,cv2.LINE_AA,4)
    g=cv2.resize(cv2.GaussianBlur(cv2.resize(m,(W//4,H//4),interpolation=cv2.INTER_AREA),(0,0),3.5),(W,H)).astype(np.float32); f=im.astype(np.float32); k=m[...,None].astype(np.float32)/255*o*.85; f=f*(1-k)+np.array((225,228,238),np.float32)*k+g[...,None]/255*np.array((120,150,185),np.float32)*.9*o; im[:]=np.clip(f,0,255).astype(np.uint8)
haz=lambda s:(lambda p:float(np.clip(p/.07,0,1)*(1-np.clip((p-.50)/.14,0,1))))((s*1.4)%1.)
@functools.lru_cache(4)
def cut(f,x0,y0,x1,y1,z):
    """a piece of the real screen, off its two captures"""
    b,q=(cv2.imread(f'/tmp/w/tl/app/scr/day/{f}.{c}.png')[y0:y1,x0:x1] for c in 'bw'); a=(255-(q.astype(np.int16)-b).max(2).clip(0,255)).astype(np.uint8); s=lambda i:cv2.resize(i,None,fx=z,fy=z,interpolation=cv2.INTER_CUBIC if z>1 else cv2.INTER_AREA).astype(np.float32); return s(b),s(a)[...,None]/255
def piece(im,f,box,x,y,z,o):
    if o<=.01: return
    b,a=cut(f,*box,z); h,w=b.shape[:2]; r=im[y:y+h,x:x+w]; b,a=b[:r.shape[0],:r.shape[1]],a[:r.shape[0],:r.shape[1]]; r[:]=np.clip(r*(1-a*o)+b*o,0,255).astype(np.uint8)
CLK={426:'0114',427:'0114'}
def cap(m):
    """the capture whose own clock reads m"""
    k=slidet(max(426.,m+.45)); M=mp('day'); return M[min(len(M)-1,int(k*60))]
def pre(im,u,t):
    j=J_(); im=im.copy(); hit=u-P_+.02; e=io((u-2.45)/2.35); off=io((hit+.10)/.22); m=at(np.float32(j['m'])[:,None],u)[0]
    if off>0: im=cv2.convertScaleAbs(im,alpha=1-.42*off)          # everything we knew goes quiet
    i=min(int(round(u*60)),len(j['m'])-1)
    for v in('V1','V2','V3'): tail(im,j['trail'][v][i],io((u-ONV[v]-.25)/.3)*(1-.75*off)*(1-.9*io((u-P_-.35)/.5))*mix(.38,1.,io(e*2.5)),3 if e<.3 else 4)
    for v in('V3','V2','V1'):
        x,y,z=at(j['vans'][v],u); o=out((u-ONV[v])/.12); k=1-.72*off
        if o<=0 or z<100: continue
        if e<.6:                                                   # its headlights, on the road in front of it
            x2,y2,_=at(j['vans'][v],u+.10); dx,dy=x2-x,y2-y; n=max(1e-3,np.hypot(dx,dy)); w=min(1.,n/6.)*(1-e/.6)
            for q in range(1,7): glowat(im,x+dx/n*q*8*w,y+dy/n*q*5*w,5+q*1.5,(150,190,225),.10*o*w)
        glowat(im,x,y,mix(8.5,19,e),(205,226,250),.95*o*k); dot(im,x,y,mix(4.8,6.6,e)*(.6+.4*o),tuple(int(c*(.25+.75*k)) for c in(252,253,255)))
    # which is which: once as they leave, once from above
    low=1-io((u-2.62)/.30); hi=io((u-4.02)/.30)*(1-io((hit+.16)/.16))
    for v,a,b in(('V1',(-168,-128),(-150,-118)),('V2',(44,-150),(-40,-122)),('V3',(-92,74),(46,-108))):
        x,y,_=at(j['vans'][v],u); label(im,x,y,'Van '+v[1],io((u-ONV[v]-.03)/.16)*low,*a); label(im,x,y,'Van '+v[1],hi,*b)
    # the software's own words for it, and its own clock
    o=io((u-3.36)/.42)*(1-io((hit+.20)/.20))
    if o>0: f=cap(m); piece(im,f,(180,100,960,300),130,int(66+10*(1-o)),1.10,o); piece(im,f,(188,1124,2520,1246),131,842,.75,o)
    # and then this
    if hit>0:
        x,y,_=at(j['red'],u); on=out(hit/.07); h=haz(hit*1.0+.03) if hit>.08 else 1.; g=on*(.22+.78*h); s=1+.5*io(hit/1.6)
        glowat(im,x,y,95*s,(14,16,120),.55*g); glowat(im,x,y,21*s,(44,50,255),1.05*g); glowat(im,x,y,5.5*s,(190,195,255),1.1*g); dot(im,x,y,(4.2+8*(1-out(hit/.30)))*s*(.8+.2*h),(int(50+165*h*on),int(55+165*h*on),int(165+90*h))) 
    return im
