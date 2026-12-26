"""the same pictures with new captions.  capD.py scene ..."""
import sys,json,os,subprocess; A=sys.argv[1:]; sys.argv=['comp5.py']; import comp5 as M; import cv2,numpy as np
D='/tmp/w/tl/cam/'; LN=json.load(open(D+'wordsE.json')); M.LN=LN; W,H=M.W,M.H; cv2.setNumThreads(1)
def under(im,t,k):
    if k in('call','phone','proof','last'): return
    for i,L in enumerate(LN):
        a0=L[0][1]; nx=LN[i+1][0][1]-.19 if i+1<len(LN) else 1e9; off=min(L[-1][2]+.55,nx); a=M.cl((t-a0+.10)/.10)*(1-M.cl((t-off+.02)/.10))
        if a<=0: continue
        w=int(M.F46.getlength(' '.join(q[0] for q in L))); m=SH(w); y=H-m.shape[0]; r=im[y:,:m.shape[1]]; im[y:,:m.shape[1]]=cv2.convertScaleAbs(cv2.multiply(r.astype(np.float32),1-m*a*.62))
import functools
@functools.lru_cache(8)
def SH(w): m=np.zeros((230,min(W,w+330)),np.float32); m[95:190,90:min(W,w+170)]=1; m=cv2.GaussianBlur(m,(0,0),34); return np.repeat(m[...,None],3,2)
for n in A:
    o=f'{D}partsE/{n}.mp4'
    if os.path.exists(o): continue
    q=M.SEG[n]; a=int(q['t']*60+.5); c=cv2.VideoCapture(f'{D}parts5/{n}.n.mp4'); f=a
    p=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r','60','-i','-','-c:v','libx264','-preset','fast','-crf','20','-x264-params','aq-mode=3','-pix_fmt','yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-vf','scale=out_color_matrix=bt709','-g','120','-threads','1',o+'.tmp.mp4'],stdin=subprocess.PIPE)
    while True:
        ok,im=c.read()
        if not ok: break
        t=f/60; fade=1-M.FADE(t)
        if 400<=f<=416: im=cv2.imread(f'/tmp/w/r5/j{f}.png'); fade=1.   # wheel to wheel, with no breath of black
        under(im,t,n)
        if fade>.02: M.words(im,t)
        p.stdin.write(cv2.cvtColor(im,cv2.COLOR_BGR2RGB).data); f+=1
    p.stdin.close(); assert p.wait()==0; os.replace(o+'.tmp.mp4',o); print(n,f-a,flush=True)
