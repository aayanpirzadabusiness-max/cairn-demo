"""python3 film.py v|w part first last : one encoded piece. Clock: film seconds = tour seconds + 1.5"""
import sys; sys.path.insert(0,'/tmp/w/vid/mk'); from tour import *
k,part,a,b=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4]); wide=k=='w'; W,H=(1920,1080) if wide else (1080,1920); tmp=f'{V}out/{k}-{part}.tmp.mp4'
ff=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s',f'{W}x{H}','-r','30','-i','-','-c:v','libx264','-preset','medium','-crf','18','-pix_fmt','yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-vf','scale=out_color_matrix=bt709:out_range=tv','-r','30','-threads','2',tmp],stdin=subprocess.PIPE)
S=None; L=None; lg=load(V+'lend.png',-1).astype(np.float32); tg=load(V+'tag.png',-1).astype(np.float32); wb=load(V+'web.png',-1).astype(np.float32); so=lambda x:(lambda q:q*q*(3-2*q))(np.clip(x,0,1))
def put(im,p,cx,cy,sc,o):
    if o<=0: return
    h,w=p.shape[:2]; M=np.array([[sc,0,cx-w*sc/2],[0,sc,cy-h*sc/2]],np.float64); q=cv2.warpAffine(p,M,(W,H),flags=cv2.INTER_AREA if sc<1 else cv2.INTER_CUBIC); al=q[...,3:]/255*o; im[:]=im*(1-al)+q[...,:3]*al
import time; t0=time.time()
for f in range(a,b+1):
    g=f/30
    if g<4.45:
        if L is None: from lap import Lap; L=Lap(wide)
        im=L.frame(g)
    elif g<22.05:
        if S is None: S=Film(wide)
        im=S.frame(scrf(g-1.5),g-1.5); im=im*(1-so((g-21.25)/.75))
    else:
        im=np.zeros((H,W,3),np.float32); im[:]=0; o=so((g-22.30)/.55); x=W/2; y=H*.462; out=1-so((g-24.95)/.45); put(im,lg,x,y,(.5 if not wide else .46)*(1.035-.035*so((g-22.3)/2.4)),o*out); put(im,tg,x,y+(158 if not wide else 140),.5,so((g-22.85)/.6)*out*.94); put(im,wb,x,H-(230 if not wide else 96),.5,so((g-23.35)/.6)*out*.62)
    ff.stdin.write(np.clip(im,0,255).astype(np.uint8).tobytes())
    if (f-a)%30==29: print(part,f,round((time.time()-t0)/(f-a+1),2),'s a frame',flush=True)
ff.stdin.close(); assert ff.wait()==0; os.rename(tmp,f'{V}out/{k}-{part}.mp4'); print(part,'done')
