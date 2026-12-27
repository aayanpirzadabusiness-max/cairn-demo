"""the film in 4K: pictures enlarged, captions drawn fresh at 4K.  cap4.py scene ... | cap4.py test scene n"""
import sys,os,json,subprocess,functools; A=sys.argv[1:]; sys.argv=['comp5.py']; import comp5 as M; import cv2,numpy as np; cv2.setNumThreads(1)
D='/tmp/w/tl/cam/'; OUT=D+'parts4/'; os.makedirs(OUT,exist_ok=True); LN=json.load(open(D+'wordsE.json')); CE={s['n']:s for s in json.load(open(D+'clockE.json'))['seg']}; W,H=3840,2160; cl=M.cl; FT=M.FA_(108); INK=M.INK
SRC=lambda n: next(p for p in(f'{D}partsC/{n}0.mp4',f'{D}partsC/{n}.mp4',f'{D}parts5/{n}.n.mp4') if os.path.exists(p))
up=lambda m,w,h: cv2.resize(m,(w,h),interpolation=cv2.INTER_CUBIC)
@functools.lru_cache(12)
def SH(w): m=np.zeros((230,min(1920,w+330)),np.float32); m[95:190,90:min(1920,w+170)]=1; m=cv2.GaussianBlur(m,(0,0),34); return 1-.62*np.clip(up(m,m.shape[1]*2,460),0,1)
@functools.lru_cache(12)
def PL(w): m=M.pill(w+60)[...,0]; return up(m,m.shape[1]*2,m.shape[0]*2).clip(0,1)[...,None]
@functools.lru_cache(200)
def WD(s): return M.word(s,108)
def caps(im,t,n):
    if n=='last': return
    for i,L in enumerate(LN):
        a0=L[0][1]; nx=LN[i+1][0][1]-.19 if i+1<len(LN) else 1e9; off=min(L[-1][2]+.55,nx); a=cl((t-a0+.10)/.10)*(1-cl((t-off+.02)/.10))
        if a<=0: continue
        w=int(M.F46.getlength(' '.join(q[0] for q in L))); x=260.; y=H-92
        if n in('call','phone','proof'): m=PL(w)*(a*.88); r=im[y-124:y-124+m.shape[0],200:200+m.shape[1]]; r[:]=np.clip(r.astype(np.float32)*(1-m)+INK*m,0,255).astype(np.uint8)
        else: m=SH(w); m=1-(1-m)*a; r=im[H-m.shape[0]:,:m.shape[1]]; r[:]=(r.astype(np.float32)*m[...,None]).astype(np.uint8)
        for s,b,e in L: k=.36+.64*cl((t-b+.045)/.09); M.lay(im,WD(s),x,y,a*k); x+=FT.getlength(s+' ')
def run(n,o,N=10**9,f0=0,crf='20'):
    c=cv2.VideoCapture(SRC(n)); c.set(cv2.CAP_PROP_POS_FRAMES,f0) if f0 else None; f=f0
    p=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r','60','-i','-','-c:v','libx264','-preset','veryfast','-profile:v','high','-crf',crf,'-x264-params','aq-mode=3','-pix_fmt','yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-vf','scale=out_color_matrix=bt709','-g','120','-threads','1',o+'.tmp.mp4'],stdin=subprocess.PIPE)
    while f-f0<N:
        ok,im=c.read()
        if not ok: break
        t=CE[n]['t']+f/60; g=int(round(t*60))
        if n in('hook','name') and 400<=g<=416: im=cv2.imread(f'/tmp/w/r5/j{g}.png')
        im=cv2.resize(im,(W,H),interpolation=cv2.INTER_LANCZOS4); caps(im,t,n); p.stdin.write(cv2.cvtColor(im,cv2.COLOR_BGR2RGB).data); f+=1
    p.stdin.close(); assert p.wait()==0; os.replace(o+'.tmp.mp4',o); return f-f0
if __name__=='__main__':
    if A[0]=='test':
        import time; t=time.time(); k=run(A[1],'/tmp/w/r6/t4.mp4',int(A[2]),int(A[3])); s=os.path.getsize('/tmp/w/r6/t4.mp4'); print(k,'frames',round(k/(time.time()-t),1),'fps',round(s/k*60*8/1e6),'Mbps')
    else:
        for n in A:
            o=f'{OUT}{n}.mp4'
            if os.path.exists(o): continue
            k=run(n,o); N=int(round((CE[n]['t']+CE[n]['d'])*60))-int(round(CE[n]['t']*60)); print(n,k,'' if k==N else f'want {N} <<<',flush=True)
