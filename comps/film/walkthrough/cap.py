"""lays the word-timed captions, the logo and the end card over the clean picture
python3 cap.py still g… | python3 cap.py part name f0 f1"""
import sys,os,json,math,subprocess,time,numpy as np,cv2; sys.path.insert(0,'/tmp/w/walk'); from script import S as SC
cv2.setNumThreads(int(os.environ.get('CVT','1'))); O='/tmp/w/walk/'; W,H=2560,1440; k43=4/3; FPS=30
C=json.load(open(O+'pc/caps.json')); INK=np.array((18,14,10),np.float32)  # #0A0E12, blue first
so=lambda x:(lambda q:q*q*(3-2*q))(min(1.,max(0.,x))); cl=lambda x:min(1.,max(0.,x)); out3=lambda k:1-(1-cl(k))**3
try: WT={int(a):b for a,b in json.load(open(O+'words.json')).items()}
except Exception: WT={}
def spoken(l):  # when each spoken word of a line starts and ends; an even guess until the voice is in
    if l in WT: return WT[l]
    s=[x for x in SC if x[0]==l][0]; w=s[3].replace('-',' ').split(); a,b=s[1],min(s[2],s[1]+len(w)*.38); return [[a+(b-a)*i/len(w),a+(b-a)*(i+1)/len(w)] for i in range(len(w))]
LIGHT={3,5,8,10,12,14,28,30,31}  # behind these the studio is pale grey, so waiting words are a little stronger
def load(n): p=cv2.imread(f'{O}pc/{n}.png',-1); return p
# ---- every phrase becomes one little plate with a soft mask for each word
class Ph: pass
P=[]; N=[]; SH=[]
idx={}
for c in C:
    if c['page']==0: idx[c['id']]=1 if False else 0
for ci,c in enumerate(C):
    sp=spoken(c['id']); j=idx[c['id']]; pre=len(sp)-sum(w['n'] for d in C if d['id']==c['id'] for w in d['words'])  # "H T S" before the strapline is the logo itself
    if c['page']==0 and pre>0: j+=pre
    for w in c['words']: w['a'],w['b']=sp[min(j,len(sp)-1)][0],sp[min(j+w['n']-1,len(sp)-1)][1]; j+=w['n']
    idx[c['id']]=j
for ci,c in enumerate(C):
    im=load(f"c{c['id']}_{c['page']}"); al=im[...,3].astype(np.float32)/255; wait=.76 if c['id'] in LIGHT or (c['id']==27 and c['page']==0) else .60
    nxt=C[ci+1] if ci+1<len(C) and C[ci+1]['id']==c['id'] else None; prv=C[ci-1] if c['page'] else None
    on=c['on'] if not prv else c['words'][0]['a']-.167; first=max(on,c['words'][0]['a']-.167); c['in']=first
    if nxt: t=nxt['words'][0]['a']-.167; c['outA'],c['outB']=(t-.10,t+.067) if nxt['place']==c['place'] else (min(t-.3,110.45),min(t-.1,110.65))
    else: c['outA'],c['outB']=c['off']-.2,c['off']
    for ph in sorted({w['ph'] for w in c['words']}):
        ws=[w for w in c['words'] if w['ph']==ph]; x0=int(min(w['box'][0] for w in ws))-14; x1=int(max(w['box'][2] for w in ws))+14; y0=int(min(w['box'][1] for w in ws))-6; y1=int(max(w['box'][3] for w in ws))+10
        q=Ph(); q.x,q.y=max(x0,0),max(y0,0); h,w_=min(y1,H)-q.y,min(x1,W)-q.x; q.a=np.zeros((h,w_),np.float32); q.m=[]; q.t=[]; rows=sorted({w['row'] for w in ws}); 
        lh=c['words'][0]['box'][3]-c['words'][0]['box'][1]; X=np.arange(w_,dtype=np.float32)+q.x
        for r in rows:
            rw=[w for w in ws if w['row']==r]; ty=int(round(rw[0]['box'][1]))-q.y; pitch=(78 if c['words'][0]['box'][3]-c['words'][0]['box'][1]>85 else 66)*k43; ya=max(0,int(round(ty+ (rw[0]['box'][3]-rw[0]['box'][1])/2-pitch/2))); yb=min(h,int(round(ya+pitch)))
            if r==rows[-1]: yb=h
            if r==rows[0]: ya=0
            # rows of other phrases on the same line are cut off at the word gaps
            allr=[w for w in c['words'] if w['row']==r]
            for w in rw:
                i=allr.index(w); L=-1e9 if i==0 else (allr[i-1]['box'][2]+w['box'][0])/2; R=1e9 if i==len(allr)-1 else (w['box'][2]+allr[i+1]['box'][0])/2; g=np.clip((X-L)/8+.5,0,1)*np.clip((R-X)/8+.5,0,1); m=np.zeros((h,w_),np.float32); m[ya:yb]=g[None]; q.m.append(m*al[q.y:q.y+h,q.x:q.x+w_]); q.t.append((w['a'],w['b']))
        q.M=np.stack(q.m); fw=min(w['a'] for w in ws); q.on=max(on,fw-.167); q.oa,q.ob=c['outA'],c['outB']; q.wait=wait; q.c=c; P.append(q)
NP={21:1}
# the small note stays through all the pages of its line
for l in {c['id'] for c in C}:
    g=[c for c in C if c['id']==l]; 
    for c in g:
        if not c['note']: continue
        if len({d['place'] for d in g})==1 and c['page']!=NP.get(l,0): continue
        im=load(f"n{l}_{c['page']}"); x0,y0,x1,y1=[int(v) for v in c['note']]; x0-=4; y1+=4; x1=min(W,x1+6); same=len({d['place'] for d in g})==1; end=g[-1]['outB'] if same else c['outB']; N.append((im[y0:y1,x0:x1,:3].astype(np.float32)*(im[y0:y1,x0:x1,3:].astype(np.float32)/255),im[y0:y1,x0:x1,3:].astype(np.float32)/255,x0,y0,c['in']+.25,end))
# ---- the shade: one smooth fall of light at the foot of the frame, and the picture softened just behind the words
yy=np.arange(H//4,dtype=np.float32)*4+2; xx=np.arange(W//4,dtype=np.float32)*4+2; sm=lambda v:(lambda q:q*q*(3-2*q))(np.clip(v,0,1))
for ci,c in enumerate(C):
    if not c['shade']: continue
    kind=c['shade']; b=c['box']; top=b[1]; st={'soft':.52,'soft1':.52,'deep':.62,'low':.50,'page':.88}[kind]; r=max(b[2],c['note'][2] if c['note'] else 0)
    v=sm((yy-(top-(150 if kind!='low' else 70)*k43))/((150 if kind!='low' else 90)*k43)); u=1-sm((xx-(r+60*k43))/(460*k43)) if kind!='page' else np.ones_like(xx)
    m=v[:,None]*u[None]*st; y0=int(max(0,(top-160*k43)//4)); bt=sm((yy-(top-40*k43))/(40*k43))[:,None]*(1-sm((xx-(b[2]+24*k43))/(150*k43)))[None]
    lf=sm((xx-(b[0]-170*k43))/(146*k43)) if b[0]>300*k43 else np.ones_like(xx); bt=bt*lf[None]
    prev=C[ci-1] if ci and C[ci-1]['shade'] and (C[ci]['in']-C[ci-1]['outB'])<.35 and C[ci-1]['place']==c['place'] else None; nx=C[ci+1] if ci+1<len(C) and C[ci+1]['shade'] and C[ci+1]['place']==c['place'] and ('on' in C[ci+1]) else None
    a0=c['in']-(.30 if prev is not None else .32 if c['id']==27 else .05); a1=a0+.30; z0,z1=c['outA'],c['outB']+.1
    if nx is not None and nx['in']-c['outB']<.35: z0,z1=nx['in']+.05,nx['in']+.35
    if kind=='soft1': a0,a1=max(a0,3.0),max(a1,3.5)
    if kind=='page': z0,z1=(45.80,46.10) if c['page']==0 else (45.80,46.10)
    def add(st_,A0,A1,Z0,Z1): SH.append((cv2.resize((m*bt)[y0:]*(st_/st),(W,H-y0*4),interpolation=cv2.INTER_CUBIC),cv2.resize(bt[y0:].astype(np.float32),(W,H-y0*4),interpolation=cv2.INTER_LINEAR),y0*4,A0,A1,Z0,Z1))
    if kind=='page' and c['page']==1: add(.30,c['in']-.05,c['in']+.25,c['outA'],c['outB']+.1)
    if kind=='page' and c['page']==2: add(.30,c['in']-.35,c['in']-.05,c['outA'],c['outB']+.1); continue
    SH.append((cv2.resize(m[y0:],(W,H-y0*4),interpolation=cv2.INTER_CUBIC),cv2.resize(bt[y0:].astype(np.float32),(W,H-y0*4),interpolation=cv2.INTER_LINEAR),y0*4,a0,a1,z0,z1))
WIDE=[(7.55,10.75),(14.3,17.65),(24.8,28.3),(39.7,42.85),(49.45,53.3),(65.75,68.75),(77.45,81.55),(92.1,107.75),(108.0,110.65),(113.6,117.05)]; WIDEX=[96,1304,96,1304,96,1304,96,96,1304,96]; ST={}
def plate(n):
    if n not in ST: p=load(n).astype(np.float32); a=p[...,3:]/255; ST[n]=(p[...,:3]*a,a)
    return ST[n]
def lay(im,pre,a,x,y,o):
    if o<=.003: return
    h,w=a.shape[:2]; x,y=int(round(x)),int(round(y)); y1,x1=min(H,y+h),min(W,x+w); r=im[y:y1,x:x1].astype(np.float32); A=a[:y1-y,:x1-x]; r*=1-A*o; r+=(pre[:y1-y,:x1-x] if pre is not None else A*255)*o; im[y:y1,x:x1]=np.clip(r+.5,0,255).astype(np.uint8)
RNG=np.random.default_rng(4).normal(0,.6,(H,W)).astype(np.float32)
def words(im,g):
    live=[(s,min(so((g-s[3])/(s[4]-s[3])),1-so((g-s[5])/(s[6]-s[5])))) for s in SH if s[3]<g<s[6]]
    if live:
        y0=min(s[2] for s,_ in live); D=np.zeros((H-y0,W),np.float32); B=np.zeros_like(D)
        for s,v in live: o=s[2]-y0; np.maximum(D[o:],s[0]*v,out=D[o:]); np.maximum(B[o:],s[1]*v,out=B[o:])
        r=im[y0:]; xs=np.where(B.max(0)>.01)[0]; ys=np.where(B.max(1)>.01)[0]
        if len(xs):
            a,b,c,d=max(0,ys[0]-80),min(H-y0,ys[-1]+80),max(0,xs[0]-80),min(W,xs[-1]+80); z=r[a:b,c:d]; q=cv2.resize(z,None,fx=.25,fy=.25,interpolation=cv2.INTER_AREA); q=cv2.GaussianBlur(q,(0,0),4.6); q=cv2.resize(q,(z.shape[1],z.shape[0]),interpolation=cv2.INTER_CUBIC); t=(B[a:b,c:d]*256).astype(np.uint16)[...,None]; r[a:b,c:d]=((z*(256-t)+q*t)>>8).astype(np.uint8)
        hit=np.where(D.max(0)>.002)[0]; x1=min(W,int(hit.max())+1) if len(hit) else 1; f=r[:,:x1].astype(np.float32); d=D[:,:x1,None]; f=f*(1-d)+INK*d+RNG[y0:,:x1,None]*np.minimum(1,d*6); r[:,:x1]=np.clip(f+.5,0,255).astype(np.uint8)
    for (a,b),x in zip(WIDE,WIDEX):
        if a<g<b: lay(im,*plate('logo'),x*k43,58*k43,min(so((g-a)/.3),1-so((g-b+.3)/.3)))
    for pre,a,x,y,t0,t1 in N:
        if t0<g<t1: lay(im,pre,a,x,y,.92*min(so((g-t0)/.267),1-so((g-t1+.2)/.2)))
    for q in P:
        if not(q.on<g<q.ob): continue
        u=cl((g-q.on)/.267); u=1-(1-u)**3; z=1-so((g-q.oa)/(q.ob-q.oa)); o=np.array([q.wait+(1-q.wait)*so((g-(a-.067))/.167) for a,b in q.t],np.float32); A=np.tensordot(o,q.M,1)[...,None]; lay(im,None,A,q.x,q.y+round((1-u)*16),u*z)
def endcard(im,g):
    off=1-so((g-135.9)/.5)
    for n,cy,a,d in(('end',H*.455,131.75,.6),('web',H-124*k43,132.75,.6),('fin',H-74*k43,132.75,.6)): p=plate(n); u=out3((g-a)/d); lay(im,*p,W/2-p[1].shape[1]/2,cy-p[1].shape[0]/2+(1-u)*14,u*off*(.85 if n=='web' else 1))
def frame(im,g):
    if g>=131.5-1e-6: im=np.zeros((H,W,3),np.uint8); endcard(im,g)
    words(im,g)
    if g>135.9: im=cv2.convertScaleAbs(im,alpha=1-so((g-135.9)/.5))
    return im
PIECES=[('k1',0,700),('k2',700,1400),('k3',1400,2100),('k4',2100,2800),('k5',2800,3400),('k6',3400,3945)]
def reader(f0,f1):  # clean frames f0..f1, exactly
    f=f0
    while f<f1:
        if f>=3945: yield np.zeros((H,W,3),np.uint8); f+=1; continue
        n,a,b=next(p for p in PIECES if p[1]<=f<p[2]); e=min(b,f1); pr=subprocess.Popen(['ffmpeg','-v','error','-ss',f'{max(0,(f-a)/30-.001):.4f}','-i',f'{O}out/{n}.mp4','-frames:v',str(e-f),'-vf','scale=in_color_matrix=bt709:in_range=tv:out_range=pc','-f','rawvideo','-pix_fmt','bgr24','-'],stdout=subprocess.PIPE)
        for _ in range(e-f):
            z=pr.stdout.read(W*H*3); assert len(z)==W*H*3,(n,f); yield np.frombuffer(z,np.uint8).reshape(H,W,3).copy(); f+=1
        pr.stdout.close(); pr.wait()
if __name__=='__main__':
    if sys.argv[1]=='still':
        os.makedirs(O+'st',exist_ok=True)
        for a in sys.argv[2:]: g=float(a); fr=next(reader(int(round(g*30)),int(round(g*30))+1)); t=time.time(); im=frame(fr,g); print(a,round(time.time()-t,2),end='  ',flush=True); cv2.imwrite(f'{O}st/{g:07.2f}.jpg',im,[1,92])
        print()
    elif sys.argv[1]=='part':
        n,a,b=sys.argv[2],int(sys.argv[3]),int(sys.argv[4]); t0=time.time(); com=['-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-pix_fmt','yuv420p','-g','60','-r','30','-threads','2']
        ff=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s',f'{W}x{H}','-r','30','-i','-','-filter_complex','[0:v]scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,split[a][b];[b]scale=1920:1080:flags=lanczos[c]','-map','[a]','-c:v','libx264','-preset','medium','-crf','18',*com,f'{O}out/{n}_a.tmp.mp4','-map','[c]','-c:v','libx264','-preset','medium','-crf','18',*com,f'{O}out/{n}_b.tmp.mp4'],stdin=subprocess.PIPE)
        for f,im in zip(range(a,b),reader(a,b)):
            ff.stdin.write(frame(im,f/30).tobytes())
            if (f-a)%90==89: print(n,f,'of',b,round((time.time()-t0)/(f-a+1),2),'s a frame',flush=True)
        ff.stdin.close(); assert ff.wait()==0
        for x in 'ab': os.rename(f'{O}out/{n}_{x}.tmp.mp4',f'{O}out/{n}_{x}.mp4')
        print(n,'done',round((time.time()-t0)/60,1),'min',flush=True)
