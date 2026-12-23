"""The walkthrough's own soundtrack, made from scratch so nobody else owns any of it. Clock is the film's (seconds)."""
import numpy as np,re; from scipy.signal import butter,sosfilt,fftconvolve; from scipy.io import wavfile
src=open('/tmp/w/vid/mk/sound.py').read(); head=src[:src.index('# the room, before anything is on')].replace('DUR=25.6','DUR=136.5'); exec(head)   # the same instruments as the first film
bar=4*B; at=lambda k:D0+k*bar; pads=np.zeros((N,2)); bus=dict(m=mix)
def duckpad(notes,t,d,g,a,b,att=.25,rel=.8):
    global mix
    keep=mix; mix=np.zeros((N,2)) if False else pads; globals()['mix']=pads; pad(notes,t,d,g,a,b,att,rel); globals()['mix']=keep
def clap(t,g): n=int(.35*SR); e=sum(np.where(np.arange(n)>=int(o*SR),np.exp(-(np.arange(n)-int(o*SR)).clip(0)/SR/d),0) for o,d in((0,.004),(.011,.004),(.023,.07))); put(np.stack([bp(rng.normal(0,1,n),850,3600) for _ in(0,1)],1)*e[:,None],t,g,w=.5)
def shake(t,g,pan): n=int(.08*SR); put(hp(rng.normal(0,1,n),7000)*env(n,.012,.018),t,g,pan,.1)
def bass(m,t,d,g,cut=240): n=int(d*SR); s=(saw(f(m),n)*.5+np.sin(2*np.pi*f(m)*np.arange(n)/SR))*env(n,.012,d*.55); put(lp(s,cut),t,g)
def riser(t,d,g,notes=(74,77,81,86)):
    n=int(d*SR); u=np.arange(n)/n; x=np.zeros((n,2)); tt=np.arange(n)/SR
    for m in notes: x+=np.stack([np.sin(2*np.pi*f(m)*(1+.0015*s)*tt) for s in(-1,1)],1)
    put(x*(u**3)[:,None]*.25,t,g,w=.8); whoosh(t,d*1.02,g*2.2,260,5200,.97,(0,0))
def thud(t,g=.30): n=int(.5*SR); tt=np.arange(n)/SR; put(np.sin(2*np.pi*np.cumsum(52+58*np.exp(-tt/.03))/SR)*env(n,.003,.12),t,g)
# ---------------------------------------------------------------- the room and the laptop
n=N; air=lp(rng.normal(0,1,(n,2)),520); put(air*(np.clip(T/.8,0,1)*np.clip((5.2-T)/1.2,0,1))[:,None],0,.045,w=.2); hum=np.sin(2*np.pi*49*T)+.4*np.sin(2*np.pi*98*T); put(hum*np.clip(T/1.,0,1)*np.clip((4.9-T)/.8,0,1),0,.028)
boom(.60,.42,62,40,.5); bell(74,.64,.055); bell(81,.72,.035,pan=.3); pad([38,50,57,65],.8,3.6,.30,180,1900,1.4,.35); whoosh(1.35,1.5,.16,300,2200,.45)
for i in range(14): tick(1.75+i*.17,.10+.05*(i/14),(-1)**i*.4,5200+i*120)
whoosh(2.75,1.75,.50,180,4200,.93,(0,0)); boom(D0,.66)
# ---------------------------------------------------------------- the music, bar by bar
A=[([50,57,64,65],38),([53,58,62,69],34),([53,60,64,69],41),([52,55,62,67],36)]; BK=[([50,57,62,65],38),([50,55,58,62],43),([50,53,58,65],34),([49,52,57,64],33)]; BR=[([53,60,65,69],41),([52,60,64,67],36),([53,57,62,69],38),([53,58,62,65],34)]
AR=[[62,69,74,77,81,77,74,69],[58,65,70,74,77,74,70,65],[60,65,69,72,77,72,69,65],[60,64,67,72,76,72,67,64]]; AK=[[62,65,69,74,69,65,62,57],[62,67,70,74,70,67,62,58],[62,65,70,74,70,65,62,58],[61,64,69,73,69,64,61,57]]; AB=[[65,72,77,81,84,81,77,72],[64,72,76,79,84,79,76,72],[65,69,74,77,81,77,74,69],[65,70,74,77,82,77,74,70]]
KS=[]
for k in range(48):
    t=at(k); sec='a' if k<3 else 'b' if k<8 else 'c' if k<17 else 'd' if k<20 else 'e' if k<23 else 'f' if k<27 else 'g' if k<33 else 'h' if k<37 else 'i' if k<39 else 'j' if k<46 else 'z'
    CHS,ARS=(BK,AK) if sec in 'fghi' else (BR,AB) if sec in 'jz' else (A,AR); ch,b=CHS[k%4]; ar=ARS[k%4]; pg,pa,pb=dict(a=(.20,600,1100),b=(.23,650,1500),c=(.25,800,2100),d=(.25,500,900),e=(.27,700,2700),f=(.30,300,620),g=(.24,420,1000),h=(.24,300,600),i=(.27,420,2200),j=(.27,1000,2600),z=(.32,1300,3400))[sec]
    duckpad(ch,t,bar,pg,pa,pb)
    for q in range(4):
        tt=t+q*B; four=sec in 'abcegj' or sec=='z'
        if four or (sec in 'fi' and q in(0,2)) or (sec=='d' and q==0): kick(tt,.46 if sec!='z' else .55); KS.append(tt)
        if sec in 'gj' or sec=='z' or (sec in 'ce' and k%8>3):
            if q in(1,3): clap(tt,.085 if sec!='g' else .11)
        if sec in 'gjz':
            for e_ in(0,.5): bass(b if not(q==3 and e_) else b+12,tt+e_*B,B*.46,.27)
        elif sec in 'fh': (bass(b,tt,B*1.8,.30,200) if q in(0,2) else None)
        else: bass(b,tt,B*.92,.27)
        if sec!='a' and sec not in 'dh': tick(tt+B/2,.15,.25,7600); tick(tt+B*.75,.07,-.3,8800)
        elif sec=='a': tick(tt+B/2,.10,.25,7600)
        if sec in 'cgjz':
            for j in range(4): shake(tt+j*B/4,.05+.03*(j==2),.4*(-1)**j)
    for i in range(8):
        tt=t+i*B/2; m=ar[i] if sec not in 'cj' or k%4<2 else ar[(i*3)%8]; g=dict(a=.032,b=.040,c=.044,d=.050,e=.046,f=.040,g=.030,h=.052,i=.052,j=.044,z=.060)[sec]; up_=12 if sec in 'ez' and k%2 else 0; pluck(m+up_,tt,g,.55*np.sin(i*1.3+k)); pluck(m+up_,tt+B*.75,g*.38,-.6*np.sin(i*1.3+k))
        if sec in 'jz' and i%4==0: bell(m+12,tt,.018,.6,.3*(-1)**i)
    if sec in 'f': bell((81,79,77,76)[k%4],t+B*2,.028,1.4,.4); 
duck=np.ones(N)
for t in KS: i=int(t*SR); n=int(.42*SR); duck[i:i+n]=np.minimum(duck[i:i+n],1-.42*np.exp(-np.arange(len(duck[i:i+n]))/SR/.13))
mix+=pads*duck[:,None]
# the turns: down into the dark, up into the light, the finale, the name
riser(at(22)+B*1.0,bar-B,.085); boom(at(23),.62,66,33,1.3); riser(at(38)+B,bar-B,.095,(77,81,84,89)); boom(at(39),.55,74,37,1.0); riser(at(45)+B,bar-B,.10,(77,81,86,89)); boom(at(46),.58,72,36,1.1)
whoosh(at(48)-1.05,1.05,.30,200,2400,.92,(0,0)); boom(at(48),.72,70,33,1.6); pad([38,50,57,62,66,69],at(48),2.6,.36,800,2700,.05,2.2); [bell(m,at(48)+.10+i*.11,.07,1.8,-.3+.2*i) for i,m in enumerate((74,78,81,86))]; bell(93,at(48)+1.4,.03,1.6,.4)
# ---------------------------------------------------------------- what happens on the screen
import ast; W=open('/tmp/w/walk/walk.py').read(); KT=[float(x) for x in re.findall(r'\((\d+\.\d+),(?:\*|720)',W[W.index('K=[('):W.index('K=np.array')])]
for i,(a,b_) in enumerate(zip(KT,KT[1:])):
    if .35<b_-a<1.0 and a>5 and not any(abs(a-c)<.9 for c in(64.75,107.3,125.65)): s=(-1)**i; whoosh(a-.18,(b_-a)+.45,.20+.05*(i%3==0),240,2600,.58,(-.55*s,.55*s)); 
def ok(t,m=(76,79,84,88),g=.060): [bell(x,t+i*.07,g,.8,-.2+.2*i) for i,x in enumerate(m)]
for t in(11.95,13.70,26.6,37.3,46.2,54.3,56.2,74.6,82.6,88.4,97.9,99.2,103.3,105.4,110.9,122.7): tap(t,.55)
for t0,n_,gap in((12.25,8,.1),(111.2,6,.12)):
    for i in range(n_): tap(t0+i*gap,.16); tick(t0+i*gap,.20,.1,3000+i*60)
for i in range(9): tick(13.95+i*.37,.12,-.4+i*.1,4200+i*160); bell((62,65,69,72,74,77,79,81,84)[i],13.95+i*.37,.016,.35,-.4+i*.1)
ok(17.55); bell(81,29.0,.05,1.2); [bell(m,37.45+i*.08,.055,.9) for i,m in enumerate((77,81,84))]
for a,d,n_ in((21.45,1.3,10),(43.1,2.4,34),(58.4,1.1,9),(62.4,1.0,8),(95.0,1.3,12),(103.35,.75,8),(117.2,1.1,9),(121.2,1.1,9)):
    for i in range(n_): u=(i+.5)/n_; v=.5+.5*np.cbrt(2*u-1); tick(a+d*(1-v if False else (.5+np.sign(u-.5)*.5*(1-(1-abs(2*u-1))**.5))),.075,-.2+.4*u,3400)
ok(46.35,(79,84,86,91),.058)
for i in range(12): tick(60.3+1.5*i/12,.12,.2,2600+i*90)
for i in range(24): tick(67.0+6.2*(i/24),.07,-.4+.8*i/24,3000+i*70)
for r in range(2):  # the phone rings: softly, twice
    for j in range(12): bell(83 if j%2 else 79,77.75+r*1.15+j*.055,.030,.07,.15)
[bell(m,84.95+i*.16,.030,.6,-.3+i*.12) for i,m in enumerate((74,77,81,86))]; ok(88.55,(74,77,81,86),.060)
for i in range(16): tick(101.1+1.5*i/16,.045,.1*(-1)**i,5200)
bell(69,103.45,.05,.7); bell(74,103.53,.05,.7); [bell(m,105.55+i*.085,.062,1.1,-.35+.14*i) for i,m in enumerate((74,77,81,86,89,93))]
ok(111.95,(81,84,89),.045); [bell((65,69,72,77,81,84,89)[min(6,i//2)],122.9+i*.27,.026,.5,-.5+i*.07) for i in range(14)]
# ---------------------------------------------------------------- one hall for everything, then a gentle master
Lr=int(3.0*SR); ir=rng.normal(0,1,(Lr,2))*np.exp(-np.arange(Lr)/SR/.62)[:,None]; ir=hp(lp(ir,5200),230); ir[:int(.012*SR)]=0; ir/=np.sqrt((ir**2).sum(0)); rv=np.stack([fftconvolve(wet[:,c],ir[:,c])[:N] for c in(0,1)],1); m=mix+rv*.62
m=hp(m,28); m=m+.50*hp(m,1200)-.20*bp(m,160,400,1); e=np.sqrt(lp((m**2).mean(1),5).clip(0)+1e-9); thr=np.median(e); g=np.where(e>thr,(thr/e)**.30,1); m*=g[:,None]
db=np.interp(T,[0,4.4,4.5,12.3,12.5,25,49.3,49.7,57,65.3,65.5,77.4,77.8,91.6,92.2,102,107.7,107.9,126.3,126.4,136.5],[-3,-1.5,-3.2,-3.2,-2.4,-1.4,-1.2,-4.6,-3.6,-1.5,-2.6,-2.6,-1.0,-1.0,-5.2,-4.6,-2.4,-.8,-.8,0,0]); m*=10**(db/20)[:,None]
pk=np.percentile(np.abs(m),99.9); m=m/pk*.70; m=np.where(np.abs(m)>.55,np.sign(m)*(.55+.33*np.tanh((np.abs(m)-.55)/.33)),m); m*=np.clip((DUR-T)/1.8,0,1)[:,None]**.8; wavfile.write('/tmp/w/walk/out/sound.wav',SR,(m*32767).astype(np.int16)); r=lambda a,b:20*np.log10(np.sqrt((m[int(a*SR):int(b*SR)]**2).mean())+1e-9)
print('peak',np.abs(m).max().round(3),[(a,round(r(a,a+6),1)) for a in range(0,136,6)])
