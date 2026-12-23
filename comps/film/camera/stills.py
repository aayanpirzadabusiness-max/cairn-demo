"""Large stills of the tablet and phone on the granite wall. python3 stills.py name..."""
import os,sys; os.environ['TD']='3'; sys.path.insert(0,'/tmp/w/vid/mk'); from tour import *
def plate(out,W,H,scr,c,bg='granite',ghost=None,phone=None,pscr=None,shade=.62,sheen=9):
    yy,xx=np.mgrid[0:H,0:W].astype(np.float32); r=np.sqrt(((xx-W*.5)/(W*.80))**2+((yy-H*.40)/(H*.62))**2); k=np.clip(1-r,0,1)**1.2
    lo,hi={'granite':((101,91,82),(182,172,162)),'red':((52,14,150),(92,34,238)),'dark':((24,17,12),(58,46,36))}[bg]; im=(np.array(lo,np.float32)+(np.array(hi,np.float32)-np.array(lo,np.float32))*k[...,None])*(1.06-.24*(yy/H))[...,None]
    if ghost:
        p,x,y,w,o=ghost; g=load(V+p,-1).astype(np.float32); h=int(g.shape[0]*w/g.shape[1]); g=cv2.resize(g,(w,h),interpolation=cv2.INTER_AREA); fade=np.clip(1.05-np.linspace(0,1,h)*1.0,0,1)[:,None]; al=g[...,3]/255*fade*o; x0,y0=max(x,0),max(y,0); sl=im[y0:min(y+h,H),x0:min(x+w,W)]; al=al[y0-y:y0-y+sl.shape[0],x0-x:x0-x+sl.shape[1]]; sl+=al[...,None]*(255-sl)
    f=cam(c,W,H)
    def body(dev,place,img,shade,off,blur):
        nonlocal im
        t=np.clip(dev.tex(img),0,255).astype(np.uint8); sq=quad(dev,f,(place[0]+off[0],place[1]+off[1],place[2]+off[2],place[3],0,0),0,0,dev.pad*2)/8; sh=warp(cv2.GaussianBlur(dev.shadow,(0,0),blur),sq,W//8,H//8); im*=(1-shade*np.clip(cv2.resize(sh,(W,H)),0,1))[...,None]; mk=lev(dev.mask,quad(dev,f,place)); t=lev(t,quad(dev,f,place))
        for j in range(12,0,-1): a=warp(mk,quad(dev,f,place,dev.th*j/12),W,H).astype(np.float32)[...,None]/255; lum=1.25 if j in(1,2) else .72+.05*abs(j-6); im=im*(1-a)+np.array((78,73,68),np.float32)*a*lum
        q=quad(dev,f,place); a=warp(mk,q,W,H,cv2.INTER_CUBIC).astype(np.float32)[...,None]/255; im=im*(1-a)+warp(t,q,W,H,cv2.INTER_CUBIC).astype(np.float32)*a; return q,a
    tab=Dev(SW,SH,BZ,RAD,TH,24); q,am=body(tab,(0,0,0,1,0,0),load(scr),shade,(16,70,60),17)
    h,w=tab.h//12,tab.w//12; y,x=np.mgrid[0:h,0:w].astype(np.float32); sn=np.clip(1-np.abs((x-.70*w+.55*(y-h/2))/(.36*w)),0,1)**1.6*np.clip(1-y/h*.8,0,1); im+=warp(sn,q,W,H)[...,None]*sheen*am
    if phone: body(Dev(390,844,11,64,17,54),phone,load(pscr or V+'set/phone4.png'),.62,(16,50,80),14)
    im+=np.random.default_rng(3).normal(0,1.6,(H,W,1)).astype(np.float32); cv2.imwrite(f'{V}ads/{out}.jpg',np.clip(im,0,255),[1,94]); print(out,im.shape)
S4=V+'out/hi/'
JOBS={ # the tablet held at an angle over the big letters
 'pl-hero':lambda:plate('pl-hero',2160,2700,S4+'wide.jpg',(745,470,1.36,14,-20,-11.5,1115,1560),'granite',('l2.png',130,330,1900,.34)),
 'pl-hero-story':lambda:plate('pl-hero-story',2160,3840,S4+'wide.jpg',(745,470,1.36,14,-20,-11.5,1115,2050),'granite',('l2.png',130,820,1900,.34)),
 'pl-question':lambda:plate('pl-question',2160,2700,S4+'ask.jpg',(1235,330,3.05,10,16,-4,1110,1880),'granite'),
 'pl-pair':lambda:plate('pl-pair',2400,1254,S4+'port.jpg',(690,440,.96,12,-18,-5,1570,640),'granite',None,(590,130,-140,1.0,-10,3)),
 'pl-red':lambda:plate('pl-red',2160,2700,S4+'port.jpg',(745,470,1.36,14,-20,-11.5,1115,1580),'red',('l2.png',130,330,1900,.22),None,None,.55),
 'pl-banner':lambda:plate('pl-banner',3168,792,S4+'wide.jpg',(745,470,1.05,14,-22,-7,2330,470),'granite',None,None,None)}
if __name__=='__main__':
    for n in sys.argv[1:]: JOBS[n]()
