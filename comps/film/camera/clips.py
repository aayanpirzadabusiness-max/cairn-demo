"""Short clips for socials, cut from the finished film with a hook line and the same ending. python3 clips.py a|b|c"""
import sys; sys.path.insert(0,'/tmp/w/vid/mk'); from tour import *; from scipy.io import wavfile
CL={'a':('Clip 1 - who goes to Nairn',6.35,13.55,(64,1296),(.10,2.05)),'b':('Clip 2 - 24 days left',14.05,20.75,(64,1392),(.35,2.35)),'c':('Clip 3 - one screen',.25,6.95,(64,1330),(.55,3.0))}
name,g0,g1,(hx,hy),(h0,h1)=CL[sys.argv[1]]; hook=load(V+f'hook-{sys.argv[1]}.png',-1).astype(np.float32); so=lambda x:(lambda q:q*q*(3-2*q))(np.clip(x,0,1)); W,H=1080,1920; E0,E1=22.10,24.95
S=None
if sys.argv[1]=='a': S=Film(); S.cap=np.zeros_like(S.cap)
cap=cv2.VideoCapture(V+'out/master-v.mp4'); FR=[]; tmp=V+f'social/{sys.argv[1]}.tmp.mp4'
ff=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s','1080x1920','-r','30','-i','-','-c:v','libx264','-preset','medium','-crf','18','-maxrate','16M','-bufsize','32M','-pix_fmt','yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-vf','scale=out_color_matrix=bt709:out_range=tv','-threads','2',tmp],stdin=subprocess.PIPE)
def run(a,b):
    f0,f1=round(a*30),round(b*30); cap.set(cv2.CAP_PROP_POS_FRAMES,f0)
    for f in range(f0,f1): ok,im=cap.read(); assert ok; yield f/30,im.astype(np.float32)
n=0
for g,im in run(g0,g1):
    u=g-g0
    if S is not None and g<8.35: im=S.frame(scrf(g-1.5),g-1.5)
    k=so((u-h0)/.35)*(1-so((u-h1)/.3))
    if k>0:
        dy=int(round(22*(1-so((u-h0)/.45)))); h,w=hook.shape[:2]; r=im[hy+dy:hy+dy+h,hx:hx+w]; a=hook[...,3:]/255*k; r[:]=r*(1-a)+hook[...,:3]*a
    im=im*so((u+.02)/.18)*(1-so((g-g1+.42)/.40)); ff.stdin.write(np.clip(im,0,255).astype(np.uint8).tobytes()); n+=1
for g,im in run(E0,E1): ff.stdin.write(np.clip(im,0,255).astype(np.uint8).tobytes()); n+=1
ff.stdin.close(); assert ff.wait()==0
sr,x=wavfile.read(V+'out/sound.wav'); x=x.astype(np.float32)/32768; A=x[round(round(g0*30)/30*sr):round(round(g1*30)/30*sr)].copy(); B=x[round(round(E0*30)/30*sr)-int(.25*sr):round(E1*30)*sr//30].copy(); f=lambda n:np.linspace(0,1,n)[:,None]; A[:int(.12*sr)]*=f(int(.12*sr)); q=int(.35*sr); A[-q:]*=f(q)[::-1]; q=int(.25*sr); B[:q]*=f(q); q=int(.5*sr); B[-q:]*=f(q)[::-1]; o=np.zeros((round(n/30*sr),2),np.float32); o[:len(A)]+=A; s=len(A)-int(.25*sr); m=min(len(B),len(o)-s); o[s:s+m]+=B[:m]; o=np.clip(o,-.98,.98); wavfile.write(tmp+'.wav',sr,(o*32767).astype(np.int16))
subprocess.run(['ffmpeg','-v','error','-y','-i',tmp,'-i',tmp+'.wav','-c:v','copy','-c:a','aac','-b:a','256k','-movflags','+faststart',V+f'social/{name}.mp4'],check=True); os.remove(tmp); os.remove(tmp+'.wav'); print(name,round(n/30,2),'s')
