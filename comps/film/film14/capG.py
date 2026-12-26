"""captions over the clean pictures, any voice.  capG.py scene ...   | capG.py still t ..."""
import sys,json,os,subprocess,functools; A=sys.argv[1:]; sys.argv=['comp5.py']; import comp5 as M; import cv2,numpy as np
D='/tmp/w/tl/cam/'; LN=json.load(open(D+'wordsE.json')); CE={s['n']:s for s in json.load(open(D+'clockE.json'))['seg']}; W,H=M.W,M.H; cl=M.cl; cv2.setNumThreads(1); OUT=D+'partsG/'; os.makedirs(OUT,exist_ok=True)
SRC=lambda n: next(p for p in(f'{D}partsC/{n}0.mp4',f'{D}partsC/{n}.mp4',f'{D}parts5/{n}.n.mp4') if os.path.exists(p))
@functools.lru_cache(8)
def SH(w): m=np.zeros((230,min(W,w+330)),np.float32); m[95:190,90:min(W,w+170)]=1; m=cv2.GaussianBlur(m,(0,0),34); return np.repeat(m[...,None],3,2)
def caps(im,t,n):
    if n=='last': return
    for i,L in enumerate(LN):
        a0=L[0][1]; nx=LN[i+1][0][1]-.19 if i+1<len(LN) else 1e9; off=min(L[-1][2]+.55,nx); a=cl((t-a0+.10)/.10)*(1-cl((t-off+.02)/.10))
        if a<=0: continue
        w=int(M.F46.getlength(' '.join(q[0] for q in L))); x=130.; y=H-46
        if n in('call','phone','proof'): m=M.pill(w+60)*a*.88; r=im[y-62:y+24,100:160+w].astype(np.float32); im[y-62:y+24,100:160+w]=np.clip(r*(1-m)+M.INK*m,0,255).astype(np.uint8)
        else: m=SH(w); r=im[H-m.shape[0]:,:m.shape[1]]; r[:]=cv2.convertScaleAbs(r.astype(np.float32)*(1-m*a*.62))
        for s,b,e in L: k=.36+.64*cl((t-b+.045)/.09); M.lay(im,M.word(s,M.CS),x,y,a*k); x+=M.F46.getlength(s+' ')
def one(n,f,im):
    t=CE[n]['t']+f/60; g=int(round(t*60))
    if n in('hook','name') and 400<=g<=416: im=cv2.imread(f'/tmp/w/r5/j{g}.png')
    caps(im,t,n); return im
for n in A:
    o=f'{OUT}{n}.mp4'
    if os.path.exists(o): continue
    N=int(round((CE[n]['t']+CE[n]['d'])*60))-int(round(CE[n]['t']*60)); c=cv2.VideoCapture(SRC(n)); f=0
    p=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r','60','-i','-','-c:v','libx264','-preset','fast','-crf','20','-x264-params','aq-mode=3','-pix_fmt','yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-vf','scale=out_color_matrix=bt709','-g','120','-threads','1',o+'.tmp.mp4'],stdin=subprocess.PIPE)
    while True:
        ok,im=c.read()
        if not ok: break
        p.stdin.write(cv2.cvtColor(one(n,f,im),cv2.COLOR_BGR2RGB).data); f+=1
    p.stdin.close(); assert p.wait()==0; os.replace(o+'.tmp.mp4',o); print(n,f,'want',N,'' if f==N else '<<<',os.path.relpath(SRC(n),D),flush=True)
