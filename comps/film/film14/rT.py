"""the changed scenes on the new clock, captions in one pass.  rE.py scene ... | rE.py still scene:sec ..."""
import sys; A=sys.argv[1:]; sys.argv=['comp5.py']; sys.path[:0]=['/tmp/w/tl/cam','/tmp/w/r5']; import comp5 as M,cv2,numpy as np,json,os,subprocess,functools; from scipy.interpolate import PchipInterpolator as PC; import q2
D=M.D; W,H=M.W,M.H; io,cl,lay,word=M.io,M.cl,M.lay,M.word; CE={s['n']:s for s in json.load(open(D+'clockE.json'))['seg']}; MK=json.load(open('/tmp/w/r5/marks.json')); LN=json.load(open(D+'wordsE.json')); M.LN=LN; cv2.setNumThreads(1)
M.RATE['callE']=60; exec(open(D+'capD.py').read().split('import functools')[0].split('def under')[1].join(['def under','']) if 0 else ''); 
@functools.lru_cache(8)
def SH(w): m=np.zeros((230,min(W,w+330)),np.float32); m[95:190,90:min(W,w+170)]=1; m=cv2.GaussianBlur(m,(0,0),34); return np.repeat(m[...,None],3,2)
def caps(im,t,pill):
    for i,L in enumerate(LN):
        a0=L[0][1]; nx=LN[i+1][0][1]-.19 if i+1<len(LN) else 1e9; off=min(L[-1][2]+.55,nx); a=cl((t-a0+.10)/.10)*(1-cl((t-off+.02)/.10))
        if a<=0: continue
        w=int(M.F46.getlength(' '.join(q[0] for q in L))); x=130.; y=H-46
        if pill: m=M.pill(w+60)*a*.88; r=im[y-62:y+24,100:160+w].astype(np.float32); im[y-62:y+24,100:160+w]=np.clip(r*(1-m)+M.INK*m,0,255).astype(np.uint8)
        else: m=SH(w); r=im[H-m.shape[0]:,:m.shape[1]]; r[:]=cv2.convertScaleAbs(r.astype(np.float32)*(1-m*a*.62))
        for s,b,e in L: k=.36+.64*cl((t-b+.045)/.09); lay(im,word(s,M.CS),x,y,a*k); x+=M.F46.getlength(s+' ')
class Fl(float):                                    # a moment between two frames; the grain still changes every frame
    def __new__(c,v,i): o=float.__new__(c,v); o.i=i; return o
    def __mod__(s,k): return s.i%k
    def __mul__(s,k): return s.i*k
m=MK['vans']; WV=PC([0,.6,m['first']-.05,m['first']+.42,m['goes'],m['goes']+.9,11.2],[0,.6,3.19,3.70,4.844,5.55,5.99]); OW=M.OV.f['vans']; hz0=OW['haz']; REAL=[0.]; OW['haz']=lambda s: hz0(REAL[0]+.06)
seg0=M.seg_at; HOLD=[None]; M.seg_at=lambda t: M.SEG[HOLD[0]] if HOLD[0] else seg0(t); CW=M.OV.f['call']; OLDWT=CW['WT']; CW['WT']=lambda n: MK['call'] if n=='call' else OLDWT(n); CW['big']=lambda im,s=1: im
DK=np.repeat(np.clip(1-(np.arange(W)-300)/1150.,0,1)[None,:]**1.2,H,0)*np.repeat(np.clip(1-(np.arange(H)-420)/520.,0,1)[:,None],W,1); DK=np.repeat((DK*.62)[...,None],3,2).astype(np.float32)
def big(im,s,x,y,z,o,col=(255,252,250)): lay(im,word(s,z,400),x,y,o,col)
def bill(im,u):
    m=MK['bill']; on=io((u-m['payg']+.12)/.4)*(1-io((u-m['best']+.35)/.5)); im=cv2.convertScaleAbs(im.astype(np.float32)*(1-DK*on)); a=io((u-m['payg']+.10)/.3)*(1-io((u-m['man']+.22)/.2)); b=io((u-m['man']+.02)/.3)*(1-io((u-m['full']+.22)/.2)); e=1-io((u-m['best']+.35)/.4); c=io((u-m['full']+.02)/.3)*e
    for s,o in(('Pay as you go',a),('Managed contract',b),('Full contract',c)): o>.01 and lay(im,word(s,62,500),130,190,o)
    z=io((u-m['incl']+.06)/.16); n=io((u-m['payg']-.28)/.3)*e; big(im,'£180',122,430,264,n*(1-z)); big(im,'£0',122,430,264,n*z)
    for s,o in(('each callout, every time',a*io((u-m['every']+.05)/.25)),('each callout, but fewer to expect',b*io((u-m['fewer']+.05)/.25)),('callouts included, for a higher monthly price',c*io((u-m['incl']-.06)/.25))): o>.01 and lay(im,word(s,46,pl=True),132,516,o,(235,230,226))
    lay(im,word('Sample prices',30,pl=True),1600,H-48,.78*io((u-m['payg'])/.4)*e,(214,206,198)); return im
def pic(n,U,i):
    """one finished picture, no captions, no fade"""
    if n in('driver','vans','back'):
        HOLD[0]=n; REAL[0]=U; u={'driver':U*4.3333/5.2,'vans':float(WV(min(U,11.2))) if n=='vans' else 0,'back':U}[n]; F=M.FADE; M.FADE=lambda t:0.; r=M.frame(Fl((M.SEG[n]['t']+u)*60,i),False); M.FADE=F; HOLD[0]=None; return r
    if n=='call': im=M.base('callE',U); im=M.ex('_grade','grade',im,'call',min(U,3.),0.); im=M.ex('call','pre',im,U,0.)
    if n=='bill': im=cv2.convertScaleAbs(q2.bill(U),alpha=1.20,beta=-20); im=M.ex('_grade','grade',im,'back',2.7,0.); im=bill(im,U)
    if n=='quiet':
        im=q2.quiet(U); im=M.ex('_grade','grade',im,'driver',2.,0.); im=cv2.convertScaleAbs(im,alpha=1.18); o=io((U-2.05)/.35); lay(im,word('No callout',48),1120.,700.,o); lay(im,word('Tyre changed 31 December',32,pl=True),1121.,750.,.88*o)
    im=cv2.multiply(im,M.VG8,scale=1/255.); im=cv2.add(im,(5,5,5,0)); return cv2.add(im,M.NZ[i%3][(i*37)%64:,(i*23)%64:][:H,:W],dtype=cv2.CV_8U)
def fade(n,U):
    d=CE[n]['d']; o=0.
    if n=='bill': o=io((U-d+.14)/.14)
    if n=='quiet': o=max(1-io(U/.22),io((U-d+.22)/.22))
    return 1-o
def out(n,U,i): im=pic(n,U,i); caps(im,CE[n]['t']+U,n=='call'); f=fade(n,U); return im if f>.999 else cv2.convertScaleAbs(im,alpha=f)
CE_=CE
b0=M.base; M.base=lambda k,u,*a: b0('tyreE' if k=='tyre' and 7.99<u<12.17 else 'endE' if k=='end' else k,u,*a)
def about(im,t):
    if not 8.1<t<11.95: return
    ks,q=M.daybox(); q=np.array(q); f=min(max(t*30,ks[0]),ks[-1]); x0,y0,y1,x1=[float(np.interp(f,ks,q[:,j]))*1.2 for j in range(4)]; off=1-io((t-11.62)/.20); o=io((t-8.30)/.3); up=22*(1-M.out((t-8.30)/.5))
    lay(im,word('Likely',66),x0+2,y1-330,io((t-8.18)/.25)*off); lay(im,word('Mid-January',228),x0-10,y1-112+up,o*off); lay(im,word('Between 7 and 28 January',50),x0+4,y1-26,io((t-9.25)/.35)*off)
M.about=about; OUT='partsE'
def full(n,U,i): HOLD[0]=n; F=M.FADE; c=M.SEG[n]['t']; dd=CE[n]['t']-c; r=M.frame(Fl((c+U)*60,i),False); HOLD[0]=None; caps(r,CE[n]['t']+U,False); return r
if A[0]=='still':
    r=[cv2.resize(full(a.split(':')[0],float(a.split(':')[1]),7),(640,360),interpolation=cv2.INTER_AREA) for a in A[1:]]
    while len(r)%3: r.append(np.zeros_like(r[0]))
    cv2.imwrite('/tmp/w/r5/st.jpg',np.vstack([np.hstack(r[k:k+3]) for k in range(0,len(r),3)]),[1,88])
else:
    for q in A:
        n,_,rg=q.partition('@'); N=int(round((M.SEG[n]['t']+M.SEG[n]['d'])*60))-int(round(M.SEG[n]['t']*60)); i0,i1=(int(z or N) for z in rg.split(':')); o=f'{D}partsE/{n}{i0}.mp4'; v=cv2.VideoCapture(f'{D}parts5/{n}.n.mp4'); v.set(cv2.CAP_PROP_POS_FRAMES,i0)
        p=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r','60','-i','-','-c:v','libx264','-preset','fast','-crf','20','-x264-params','aq-mode=3','-pix_fmt','yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-vf','scale=out_color_matrix=bt709','-g','120','-threads','1',o+'.tmp.mp4'],stdin=subprocess.PIPE)
        for i in range(i0,i1):
            ok,im=v.read()
            if n=='end' or 478<=i<892 or not ok: im=full(n,i/60,i)
            else: caps(im,CE[n]['t']+i/60,False)
            p.stdin.write(cv2.cvtColor(im,cv2.COLOR_BGR2RGB).data)
        p.stdin.close(); assert p.wait()==0; os.replace(o+'.tmp.mp4',o); print(n,i0,i1,N,flush=True)
