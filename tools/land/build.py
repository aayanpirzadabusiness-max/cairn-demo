"""Builds site/data/land: real satellite land for Live Operations, lit by a low winter sun.
Sources: Copernicus Sentinel-2 (free to use with a credit line), ESA WorldCover 2021 (CC BY 4.0), the project's own elevation packs.
Run fetch.py first (it leaves its pictures in /tmp/land), then: gcc -O3 -march=native -ffast-math -fopenmp light.c -o /tmp/land/light -lm
Output (out/land, then bundled into site/data/land by pack.py): 1024 px WebP tiles used at tileSize 512, z5 to z10 (20 m a pixel), z11 (10 m) for the land nearest the camera, plus n6 to n9 for after dark.
python3 build.py = everything; python3 build.py near = only the z11 tiles; python3 build.py plain = the land without light or shadow, for tools/world."""
import cv2, numpy as np, os, sys, json, math, shutil, subprocess
from fetch import NEAR
W='/tmp/land/'; OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','out','land'); N=12288; X0,Y0=493,304
ORD=['30VVJ','30VWJ','30VUJ','30VUK','30VVK','30VUH','29VPD','29VPC','30VVH','30VWH','30VVL','30VUL','29VPE','30VWK','30VWL','29VPF']
os.chdir(W); subprocess.run([W+'light','3072','3072'],check=True)
L=np.fromfile('light2.rgba',np.uint8).reshape(3072,3072,4)[...,2::-1].copy(); hh=np.fromfile('clean.f32',np.float32).reshape(3072,3072); wide=np.fromfile('wide.f32',np.float32).reshape(3072,3072)
def rd(q,k,x=None):
    p=f'{W}{('q' if q[0]!='n' else '')+q}_{k}.png'; return cv2.imread(p,0 if k=='cls' else 1) if os.path.exists(p) else None
# 1. one 164 m overview of every scene, to match their colours and decide who shows where
S=1536; small={}; cls_s=np.zeros((S,S),np.uint8)
for qy in(0,1):
    for qx in(0,1):
        q=f'{qy}{qx}'; c=rd(q,'cls')[256:-256,256:-256]; cls_s[qy*768:qy*768+768,qx*768:qx*768+768]=cv2.resize(c,(768,768),interpolation=cv2.INTER_NEAREST)
        for k in ORD:
            i=rd(q,k)
            if i is None: continue
            small.setdefault(k,np.zeros((S,S,3),np.uint8))[qy*768:qy*768+768,qx*768:qx*768+768]=cv2.resize(i[256:-256,256:-256],(768,768),interpolation=cv2.INTER_AREA)
land=(cls_s!=80)&(cls_s!=0); out=None; WT={}; LUT={}
for k in ORD:
    if k not in small: continue
    i=small[k]; v=cv2.erode(cv2.morphologyEx((i.max(2)>0).astype(np.uint8),cv2.MORPH_CLOSE,np.ones((5,5),np.uint8)),np.ones((3,3),np.uint8))
    if v.sum()<40: continue
    lut=np.dstack([np.arange(256)]*3).reshape(256,1,3).astype(np.uint8)
    if out is None: out=i.astype(np.float32); cov=v.copy(); WT[k]=v.astype(np.float32); LUT[k]=lut; continue
    m=(v>0)&(cov>0)&land&(i.max(2)<170)
    if m.sum()>60:
        for c in range(3):
            a,b=i[...,c][m].astype(np.float32),out[...,c][m]; g=.5*min(1.7,max(.6,b.std()/max(a.std(),1)))+.5; lut[:,0,c]=np.clip((np.arange(256)-a.mean())*g+b.mean(),0,255)
    j=cv2.LUT(i,lut).astype(np.float32); al=np.clip(cv2.distanceTransform(cov,cv2.DIST_L2,3)/15,0,1); al[v==0]=1; al[cov==0]=0
    for z in WT: WT[z]*=al
    WT[k]=(1-al)*(v>0); LUT[k]=lut; out=out*al[...,None]+j*(1-al[...,None]); cov|=v
print('scenes',{k:round(float(w.mean()),3) for k,w in WT.items()})
# 2. slow-changing fields: cloud shadow, sea swell, glen mist, distance to the coast
def noise(cells,seed,stretch=1):
    r=np.random.default_rng(seed); o=np.zeros((S,S),np.float32); a=.5
    for _ in range(5): o+=a*cv2.resize(r.random((max(2,int(cells*stretch)),cells),np.float32),(S,S),interpolation=cv2.INTER_CUBIC); cells=int(cells*2.1); a*=.5
    return o
CL=np.clip((noise(9,5)-.47)/.13,0,1); SW=np.clip((noise(60,8,.35)-.36)/.28,0,1)
low=np.clip((wide-hh)/140.,0,1)*np.clip(1-hh/420.,0,1)*(hh>1); low=(cv2.GaussianBlur(low,(0,0),4)*np.clip((cv2.resize(noise(26,3),(3072,3072))-.40)/.2,0,1)).astype(np.float32)
sea_s=((cls_s==80)|((cls_s==0)&(cv2.resize(hh,(S,S),interpolation=cv2.INTER_AREA)<2))).astype(np.uint8); DC=(cv2.distanceTransform(sea_s,cv2.DIST_L2,3)*164).astype(np.float32)
def part(a,c0,r0,w):
    k=a.shape[0]/NN; return cv2.warpAffine(a,np.float32([[k,0,(c0+.5)*k-.5],[0,k,(r0+.5)*k-.5]]),(w,w),flags=cv2.INTER_CUBIC|cv2.WARP_INVERSE_MAP,borderMode=cv2.BORDER_REPLICATE)
NN=N; H=np.arange(256); BR=np.exp(-((H-20)/8.)**2); LM=np.exp(-((H-35)/9.)**2); GR=np.exp(-((H-62)/14.)**2); HS=np.clip(255*(1-.42*BR)*(1-.26*LM)*(1-.20*GR),0,255).astype(np.uint8); HV=np.clip(255*(1-.30*BR)*(1-.10*LM)*(1-.06*GR),0,255).astype(np.uint8)
edge=np.ones(N,np.float32); ramp=np.linspace(0,1,260,dtype=np.float32); ramp=ramp*ramp*(3-2*ramp); edge[:260]=ramp; edge[-260:]=ramp[::-1]
def block(Q,cls,c0,r0,qc,qr,w):
    y,x=r0-qr,c0-qc; k80=cls[y:y+w,x:x+w]; f=np.zeros((w,w,3),np.float32); tot=np.zeros((w,w,1),np.float32)
    for k,i in Q.items():
        a=part(WT[k],c0,r0,w)[...,None]
        if a.max()<.003: continue
        s=i[y:y+w,x:x+w]; a=np.clip(a,0,1)*(s.max(2,keepdims=True)>0); f+=cv2.LUT(s,LUT[k]).astype(np.float32)*a; tot+=a
    f=f/np.maximum(tot,.02)/255; e=part(hh,c0,r0,w); wt=cv2.GaussianBlur(((k80==80)|((k80==0)&(e<2))).astype(np.float32),(0,0),1.1*NN/N)[...,None]
    g=f.mean(2,keepdims=True); f=np.clip(g+(f-g)*1.12,0,1)*np.float32([2.25,2.35,2.25]); f=f/(1+.42*f)
    g=f.mean(2,keepdims=True); f=g+(f-g)*.80; br=np.clip((f[...,2:3]-f[...,1:2])*5,0,1); f=f*(1-br*.34)*np.float32([1.0,.97,.95])
    if PLAIN: return np.clip(f*255,0,255).astype(np.uint8),wt
    l=np.clip(part(L,c0,r0,w).astype(np.float32)/127.5,0,3.2); o=f*l*(1.10-.62*np.clip(part(CL,c0,r0,w),0,1)[...,None])
    m=np.clip(part(low,c0,r0,w),0,1)[...,None]*.42; o=o*(1-m)+np.float32([.62,.55,.50])*m*(.75+.35*np.clip(l.mean(2,keepdims=True),0,1))
    t=np.exp(-np.clip(part(DC,c0,r0,w),0,None)/2600.)[...,None]; sea=np.float32([.150,.092,.040])*(.98+.24*np.clip(part(SW,c0,r0,w),0,1))[...,None]+np.float32([.115,.095,.05])*t
    o=np.clip(o*(1-wt)+sea*wt,0,None); o=np.clip(o*(1+.12*o)/(1+.46*o)*1.18,0,1); o=(o*255).astype(np.uint8); h=cv2.cvtColor(o,cv2.COLOR_BGR2HSV)
    return cv2.cvtColor(cv2.merge([h[...,0],cv2.multiply(h[...,1],cv2.LUT(h[...,0],HS),scale=1/255.),cv2.multiply(h[...,2],cv2.LUT(h[...,0],HV),scale=1/255.)]),cv2.COLOR_HSV2BGR),float((wt<.5).mean())
def light_tile(cls,c0,r0,qc,qr,w):
    pad=128; y,x=r0-qr-pad,c0-qc-pad; b=(cls[y:y+w+2*pad,x:x+w+2*pad]==50).astype(np.float32); near=cv2.GaussianBlur(b,(0,0),1.4); wd=cv2.GaussianBlur(cv2.resize(b,None,fx=.25,fy=.25,interpolation=cv2.INTER_AREA),(0,0),5.2); wd=cv2.resize(wd,(b.shape[1],b.shape[0]))
    r=np.random.default_rng((c0*7919+r0)&0xffff); sp=cv2.GaussianBlur((r.random(b.shape,np.float32)>.80).astype(np.float32),(0,0),.8); m=np.clip(near*(.28+1.9*sp)+wd*.55,0,1.35)[pad:-pad,pad:-pad]
    return cv2.resize(m,(w//2,w//2),interpolation=cv2.INTER_AREA)
NEAR_ONLY='near' in sys.argv; names=[] if not NEAR_ONLY or 'plain' in sys.argv else [n for n in json.load(open(OUT+'/index.json'))['t'] if not n.startswith('d11/')]; LV={}; LT={}
if not NEAR_ONLY and 'plain' not in sys.argv: shutil.rmtree(OUT,ignore_errors=True)
def save(kind,z,x,y,im,q):
    d=f'{OUT}/{kind}{z}'; os.makedirs(d,exist_ok=True)
    if im.shape[2]==4 and im[...,3].min()==255: im=im[...,:3]
    cv2.imwrite(f'{d}/{x}-{y}.webp',im,[cv2.IMWRITE_WEBP_QUALITY,q]); names.append(f'{kind}{z}/{x}-{y}')
def up(prev,half,ch):
    nxt={}
    for x,y in {(a>>1,b>>1) for a,b in prev}:
        c=np.zeros((half*2,half*2,ch),prev[next(iter(prev))].dtype) if ch>1 else np.zeros((half*2,half*2),np.float32)
        for i in(0,1):
            for j in(0,1):
                p=prev.get((x*2+i,y*2+j))
                if p is not None: c[j*half:(j+1)*half,i*half:(i+1)*half]=p
        nxt[(x,y)]=c
    return nxt
PLAIN='plain' in sys.argv
def plain():
    A=np.zeros((6144,6144,3),np.uint8); M=np.zeros((6144,6144),np.uint8)
    for qy in(0,1):
        for qx in(0,1):
            q=f'{qy}{qx}'; Q={k:i for k in WT for i in [rd(q,k)] if i is not None}; cls=rd(q,'cls'); qc,qr=qx*6144-256,qy*6144-256
            for ty in range(3):
                for tx in range(3):
                    c0,r0=qx*6144+tx*2048,qy*6144+ty*2048; f,wt=block(Q,cls,c0,r0,qc,qr,2048); A[r0//2:r0//2+1024,c0//2:c0//2+1024]=cv2.resize(f,(1024,1024),interpolation=cv2.INTER_AREA); M[r0//2:r0//2+1024,c0//2:c0//2+1024]=cv2.resize((wt*255).astype(np.uint8),(1024,1024),interpolation=cv2.INTER_AREA)
            print(q,flush=True); del Q
    cv2.imwrite(W+'plain.png',A,[cv2.IMWRITE_PNG_COMPRESSION,1]); cv2.imwrite(W+'water.png',M,[cv2.IMWRITE_PNG_COMPRESSION,1])
def region():
    for qy in(0,1):
        for qx in(0,1):
            q=f'{qy}{qx}'; Q={k:i for k in WT for i in [rd(q,k)] if i is not None}; cls=rd(q,'cls'); qc,qr=qx*6144-256,qy*6144-256
            for ty in range(6):
                for tx in range(6):
                    c0,r0=qx*6144+tx*1024,qy*6144+ty*1024; o,ld=block(Q,cls,c0-16,r0-16,qc,qr,1056); o=o[16:-16,16:-16]
                    al=(edge[r0:r0+1024,None]*edge[None,c0:c0+1024]*255).astype(np.uint8); o=np.dstack([o,al]); zx,zy=X0+qx*6+tx,Y0+qy*6+ty
                    if ld>.004: save('d',10,zx,zy,o,76)
                    LV[(zx,zy)]=cv2.resize(o,(512,512),interpolation=cv2.INTER_AREA); LT[(zx,zy)]=light_tile(cls,c0,r0,qc,qr,1024)
            print(q,len(names),flush=True); del Q
    cur=LV
    for z in range(9,4,-1):
        full=up(cur,512,4)
        for (x,y),im in full.items(): save('d',z,x,y,im,80)
        cur={k:cv2.resize(im,(512,512),interpolation=cv2.INTER_AREA) for k,im in full.items()}
    cur=LT
    for z in range(9,5,-1):
        full=up(cur,512,1)
        for (x,y),m in full.items():
            if m.max()<.03: continue
            a=np.clip(m*1.05,0,1); col=np.zeros(m.shape+(4,),np.uint8); col[...,0]=np.clip(96+60*m,0,255); col[...,1]=np.clip(176+30*m,0,255); col[...,2]=255; col[...,3]=(a*255).astype(np.uint8); save('n',z,x,y,col,60)
        cur={k:cv2.resize(m,(512,512),interpolation=cv2.INTER_AREA) for k,m in full.items()}
def near():
    """the closest land again at 10 m a pixel, through the same colours and light, so it joins the rest without a line"""
    global NN; NN=N*2; shutil.rmtree(OUT+'/d11',ignore_errors=True)
    for tag,(x0,y0,nx,ny) in NEAR.items():
        Q={k:i for k in WT for i in [rd(tag,k)] if i is not None}; cls=rd(tag,'cls'); qc,qr=(x0-986)*1024-256,(y0-608)*1024-256
        for y in range(y0,y0+ny):
            for x in range(x0,x0+nx):
                if f'd11/{x}-{y}' in names: continue
                o,ld=block(Q,cls,(x-986)*1024-16,(y-608)*1024-16,qc,qr,1056)
                if ld>.004: save('d',11,x,y,o[16:-16,16:-16],74)
        print(tag,len(names),flush=True); del Q
if PLAIN: plain(); sys.exit()
if not NEAR_ONLY: region()
near()
json.dump({'v':1,'t':sorted(names)},open(OUT+'/index.json','w'),separators=(',',':')) # then: python3 pack.py out/land site/data/land; print(len(names),'tiles')
