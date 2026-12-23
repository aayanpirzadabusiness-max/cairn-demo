"""Highland survey map for the study: relief from height data, with contours, sea depths, lochs, coast and graded roads drawn as lines. North up, no camera, no sky."""
import numpy as np, cv2, json, math, sys, cairocffi as cairo
R=6378137.0; mx=lambda lo:R*np.radians(lo); my=lambda la:R*np.arcsinh(np.tan(np.radians(la)))
X0,X1,Y0,Y1=mx(-6.6796875),mx(-2.4609375),my(56.55948248376224),my(58.81374171570782)
DPR=2; W,H=1440,900
# frame: lon at x=0 and px (css) per degree of longitude, latitude at y=0
PX=float(sys.argv[1]) if len(sys.argv)>1 else 262.; LON0=float(sys.argv[2]) if len(sys.argv)>2 else -7.18; LAT0=float(sys.argv[3]) if len(sys.argv)>3 else 58.93
k=PX/(math.radians(1)*R); fx=lambda lo:(np.asarray(lo)-LON0)*PX; fy=lambda la:(my(LAT0)-my(np.asarray(la)))*k
z=np.fromfile('/tmp/land/clean.f32',np.float32).reshape(3072,3072); n=3072; w=W*DPR; h=H*DPR
gx=np.arange(w)/DPR/PX+LON0; ym=my(LAT0)-np.arange(h)/DPR/k; u=((mx(gx)-X0)/(X1-X0)*n-.5).astype(np.float32); v=((Y1-ym)/(Y1-Y0)*n-.5).astype(np.float32)
uu,vv=np.meshgrid(u,v); e=cv2.remap(cv2.GaussianBlur(z,(0,0),.8),uu,vv,cv2.INTER_CUBIC,borderMode=cv2.BORDER_CONSTANT,borderValue=0)
cell=1/DPR/k*math.cos(math.radians(57.7)); dx=cv2.Sobel(e,cv2.CV_32F,1,0,ksize=3)/8/cell; dy=cv2.Sobel(e,cv2.CV_32F,0,1,ksize=3)/8/cell
def shade(az,alt,ex): a,b=math.radians(az),math.radians(alt); nx,ny,nz=-dx*ex,-dy*ex,1.0; l=np.sqrt(nx*nx+ny*ny+1); return np.clip((nx*math.sin(a)*math.cos(b)-ny*math.cos(a)*math.cos(b)+nz*math.sin(b))/l,0,1)
flat=math.sin(math.radians(42)); hs=.62*shade(315,42,2.6)+.23*shade(355,42,2.6)+.15*shade(270,42,2.6); hs=(hs-flat)  # 0 on flat ground
M=json.load(open('roads.json'))['out']
TH={'paper':dict(sea=(205,212,217),land=(238,240,241),sh=.98,hl=.32,shc=(96,108,118),coast=(70,82,92,.95),bathy=(150,162,171,.55),cont=(120,132,141,.30),loch=(196,205,211),lochl=(110,124,134,.7),r=[(38,46,54,1.55),(70,80,89,1.0),(120,131,140,.7)],case=(244,246,247)),
    'graphite':dict(sea=(15,19,23),land=(40,46,52),sh=1.25,hl=.55,shc=(12,15,18),coast=(128,144,156,.9),bathy=(60,72,82,.65),cont=(128,142,152,.16),loch=(20,25,30),lochl=(86,100,111,.7),r=[(196,206,214,1.35),(140,152,162,.9),(96,108,118,.6)],case=(26,31,36))}
for name,t in TH.items():
    land=np.array(t['land'],np.float32); I=np.repeat(land[None,None],h,0).repeat(w,1); s=np.clip(-hs*t['sh']*1.5,0,.92)[...,None]; I=I*(1-s)+np.array(t['shc'],np.float32)*s; hl=np.clip(hs*t['hl']*1.6,0,1)[...,None]; I=I*(1-hl)+np.array((255,255,255) if name=='paper' else (112,124,134),np.float32)*hl
    el=np.clip(e/1100,0,1)[...,None]; I=I*(1-el*(.10 if name=='paper' else 0))+ (np.array((150,122,90),np.float32) if name=='paper' else I)*el*(.10 if name=='paper' else 0) if False else I
    # land mask from the coast polygons
    surf=cairo.ImageSurface(cairo.FORMAT_A8,w,h); c=cairo.Context(surf); c.scale(DPR,DPR)
    def path(c,g,close=False):
        xs,ys=fx(np.array(g[0::2])),fy(np.array(g[1::2])); c.move_to(xs[0],ys[0]); [c.line_to(a,b) for a,b in zip(xs[1:],ys[1:])]; close and c.close_path()
    c.set_fill_rule(cairo.FILL_RULE_WINDING); c.set_source_rgba(0,0,0,1)
    for p,g in M['land']: c.new_path(); path(c,g,True); c.fill()
    m=np.frombuffer(surf.get_data(),np.uint8).reshape(h,surf.get_stride())[:,:w].astype(np.float32)/255; m=np.maximum(m,(e>1.2).astype(np.float32)*0); m=m[...,None]
    sea=np.repeat(np.array(t['sea'],np.float32)[None,None],h,0).repeat(w,1); I=I*m+sea*(1-m); 
    rgba=np.dstack([np.clip(I,0,255)[...,::-1].astype(np.uint8),np.full((h,w),255,np.uint8)]).copy(); S=cairo.ImageSurface.create_for_data(bytearray(rgba.tobytes()),cairo.FORMAT_ARGB32,w,h,w*4); c=cairo.Context(S); c.scale(DPR,DPR); c.set_line_join(cairo.LINE_JOIN_ROUND); c.set_line_cap(cairo.LINE_CAP_ROUND)
    col=lambda q,a=None:c.set_source_rgba(q[0]/255,q[1]/255,q[2]/255,a if a is not None else (q[3] if len(q)>3 else 1))
    # tile seams: drop the pieces that run along a tile edge
    def seam(g):
        N=512; xs=(np.array(g[0::2])+180)/360*N; return np.abs(xs-np.round(xs))<4e-4
    def line(g,wd):
        lo,la=np.array(g[0::2]),np.array(g[1::2]); N=512; tx=(lo+180)/360*N; ty=(.5-np.arcsinh(np.tan(np.radians(la)))/(2*math.pi))*N; ex=(np.abs(tx-np.round(tx))<.0165),(np.abs(ty-np.round(ty))<.0165); c.set_line_width(wd); pen=False; X,Y=fx(lo),fy(la)
        for i in range(len(X)):
            on=i>0 and not((ex[0][i]and ex[0][i-1]and abs(tx[i]-tx[i-1])<1e-5)or(ex[1][i]and ex[1][i-1]and abs(ty[i]-ty[i-1])<1e-5))
            c.line_to(X[i],Y[i]) if on else c.move_to(X[i],Y[i])
        c.stroke()
    for p,g in M['bathy']: col(t['bathy']); line(g,.6)
    for p,g in M['contour']:
        if p.get('ele',0)%250==0: col(t['cont']); line(g,.5)
    for p,g in M['water']: c.new_path(); path(c,g,True); col(t['loch'],1); c.fill(); col(t['lochl']); line(list(g)+list(g[:2]),.55)
    for p,g in M['land']: col(t['coast']); line(list(g)+list(g[:2]),.85)
    for tier in(3,2,1):
        q=t['r'][min(tier,3)-1]
        for p,g in M['road']:
            if min(p.get('tier',3),3)!=tier: continue
            if tier==1: col(t['case'],.9); c.set_line_width(q[3]+1.6); path(c,g); c.stroke()
        for p,g in M['road']:
            if min(p.get('tier',3),3)!=tier: continue
            col(q[:3],1 if tier<3 else .7); c.set_line_width(q[3]); path(c,g); c.stroke()
    S.flush(); a=np.frombuffer(S.get_data(),np.uint8).reshape(h,w,4)[...,:3]; cv2.imwrite(f'map-{name}.png',a); cv2.imwrite(f'map-{name}-prev.jpg',cv2.resize(a,(W,H),interpolation=cv2.INTER_AREA))
json.dump({'px':PX,'lon0':LON0,'lat0':LAT0},open('frame.json','w'))
print('ok', fx(-3.52),fy(58.59),fx(-4.22),fy(57.48),fx(-6.68),fx(-2.46))
