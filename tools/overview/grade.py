import cv2, numpy as np, json, math
R=6378137
def merc(lo,la): return R*math.radians(lo), R*math.asinh(math.tan(math.radians(la)))
def fit(tag,W,H):
    g=json.load(open(f'/tmp/ov/{tag}-0.json')); A=[];B=[]
    for j in range(g['ny']):
        for k in range(g['nx']):
            x,y=g['at'][j*g['nx']+k]
            if -200<x<W+200 and H*0.15<y<H+200: A.append(merc(g['lon0']+k*g['dx'],g['lat0']+j*g['dy'])); B.append((x,y))
    A=np.array(A);B=np.array(B); x0,y0=merc(-4.17,57.69); a=(A-[x0,y0])/1e4
    M,inl=cv2.findHomography(a.astype(np.float64),B.astype(np.float64),cv2.RANSAC,0.35*W/1440); 
    inl=inl.ravel()>0; M,_=cv2.findHomography(a[inl],B[inl],0)
    h=np.c_[a,np.ones(len(a))]@M.T; q=h[:,2]; e=np.hypot(*(h[:,:2]/q[:,None]-B).T); print(tag,len(A),inl.sum(),'sea err',e[inl].max().round(2),'all p90',np.percentile(e,90).round(1),'q',q.min(),q.max())
    s=6/M[2,2]; M=M*s   # q = 6 at the workshop
    m0=2*M[0]/W-M[2]; m1=M[2]-2*M[1]/H
    f=lambda r:[round(float(r[0]),6),round(float(r[1]),6),0,round(float(r[2]),6)]
    return {'m':[f(m0),f(m1),f(M[2]),f(M[2])],'x0':round(x0),'y0':round(y0),'s':[W,H]}
W={'ops':fit('desk',2880,1800),'ops-p':fit('phone',1170,2340)}
print(json.dumps(W,separators=(',',':')))
json.dump(W,open('/tmp/ov/world.json','w'),separators=(',',':'))
def grade(src,dst,w,q,lift=1.0):
    a=cv2.imread(src).astype(np.float32)/255
    g=a@np.array([.114,.587,.299],np.float32); a=g[...,None]+(a-g[...,None])*0.74           # calmer colour
    a=np.power(np.clip(a,0,1),1.06)*0.86*lift; a*=np.array([1.08,1.0,.93],np.float32)         # evening, a little cooler
    base=np.array([0x18,0x12,0x0C],np.float32)/255                                             # the app's own dark (BGR)
    a=base*0.55+a*(1-base*0.55); H=a.shape[0]
    a=(np.clip(a,0,1)*255+0.5).astype(np.uint8); 
    if a.shape[1]!=w: a=cv2.resize(a,(w,round(H*w/a.shape[1])),interpolation=cv2.INTER_AREA)
    cv2.imwrite(dst,a,[cv2.IMWRITE_WEBP_QUALITY,q]); import os; print(dst,a.shape,os.path.getsize(dst)//1024,'KB')
O='/home/claude/cairn-demo/site/img/'
grade('desk-0.png',O+'ops.webp',2880,74); grade('phone-0.png',O+'ops-p.webp',1170,74)
