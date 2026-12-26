"""cuts the chosen takes into phrases, brings each to one pace, lays them on the film's clock, times every word, and tells every scene when its words fall.   python3 time10.py [plan]"""
import json,re,subprocess,sys,numpy as np,soundfile as sf,librosa,os; from scipy.ndimage import uniform_filter1d; sys.path.insert(0,'/tmp/w/tl/cam'); from script12 import P
SR=48000; D='/tmp/w/tl/cam/'; FA={f'{d}/{k}':v for d,f in(('v','fa10'),('v2','fa12')) for k,v in json.load(open(f'/tmp/w/voice/{f}.json')).items()}; TAKE=json.load(open(D+'takes12.json')); PACE=4.75
_w=[]
for L_ in json.load(open(D+'words_tyre.json')):
    for w_,a_,b_ in L_:
        q_=re.sub(r"[^A-Za-z' ]",' ',w_.replace('’',"'").replace('-',' ')).split(); n_=len(q_); _w+=[(x_,a_+(b_-a_)*i_/n_,a_+(b_-a_)*(i_+1)/n_,1) for i_,x_ in enumerate(q_)]
FA['vt']=dict(w=_w,dur=15.3)
LO,HI=.92,1.08; EST='est' in sys.argv
# segment: [lead in, [(passage, phrase as written, gap after)...], tail, caption lines as counts of phrases]
SEG=[('hook',.95,[('open',"You never know when a tyre’s going to go.",1.34),('open',"But what if you knew which ones were close?",0)],.55,[1,1]),
('name',.40,[('name',"This is TyrelogIQ.",.55),('name',"Fleet tyre management,",.28),('name',"for lorries, vans, tractors and telehandlers.",.60),('name0',"It tells you which tyres need changing,",.16),('name0',"and when.",0)],1.1,[1,2,2]),
('check',.42,[('check',"Give us your registrations,",.32),('check',"and we pull up every past test,",.26),('check',"and every advisory.",.75),('check',"Then we rank them, worst first.",.45),('check',"You’d start with these three.",.70),('check',"This one’s been close to the limit before.",0)],.36,[1,2,1,1,1]),
('tyre',0,[],0,[]),
('price',.50,[('price',"Planned, that’s four hundred and sixty.",.75),('price',"On the road, it’s fourteen hundred and forty.",.80),('price',"That’s the tyre, the callout, and a day stood still.",0)],1.7,[1,1,1]),
('book',.60,[('book',"So say yes once,",.24),('book',"and we do the rest.",.50),('book',"All four get done on the thirty-first,",.20),('book',"in one visit.",.60),('book',"No phone calls.",.42),('book',"And it fits the system you already use.",0)],1.25,[2,2,1,1]),
('save',.55,[('save',"Paying tyre by tyre jumps about.",.62),('save',"A monthly contract takes the top off it.",0)],2.0,[1,1]),
('proof',.45,[('proof',"Your tyre records are done for you,",.22),('proof',"every month.",.60),('proof',"Change one figure, and it shows.",.65),('proof',"Put it back, and they all match.",0)],1.5,[2,1,1]),
('fleets',.35,[('side',"And on our side,",.20),('side',"it’s every fleet,",.18),('side',"in one place.",0)],1.0,[3]),
('today',.35,[('today',"And this is today.",.45),('today',"Three vans, out before it’s light.",.65),('today',"But you can’t plan a puncture.",0)],1.15,[1,1,1]),
('driver',.45,[('call0',"There’s a driver stuck outside Ullapool.",.40),('call0',"Who can get there first?",0)],.45,[1,1]),
('call',.25,[('call',"It asks what you’d ask.",.60),('call',"Then it tells you,",.30),('call',"go now,",.35),('call',"or leave it till morning.",0)],1.15,[1,3]),
('vans',.35,[('vans',"Then it times every van, by road.",.55),('vans',"Van One’s there first,",.26),('vans',"so Van One goes.",0)],.95,[1,2]),
('phone',.35,[('phone',"No signal up there.",.38),('phone',"Doesn’t matter.",.55),('phone',"Big buttons, for cold hands.",.55),('phone',"The driver signs,",.32),('phone',"and it sends itself when it can.",0)],.60,[1,1,1,2]),
('back',.25,[('phone',"And he’s back on the road.",0)],1.35,[1]),
('end',.55,[('end',"And that first tyre?",.55),('end',"Changed,",.26),('end',"with fifteen days to spare.",0)],1.0,[1,2]),
('quiet',1.15,[('noth',"Nothing happened.",0)],2.6,[1]),
('loyal',.70,[('loyal',"Already got someone for your tyres?",.70),('loyal',"Ask them which one goes next.",0)],2.3,[1,1]),
('last',.55,[('nameq',"TyrelogIQ.",.55),('last',"Know before it goes.",.85),('last',"Send us one registration.",.55),('last',"We’ll show you.",0)],3.0,[2,2])]
TYRE_LEN=17.4
MARK={'name':dict(this=(0,0),tl=(0,2),end1=(0,-1,1),fleet=(1,0),mgmt=(1,2),lorr=(2,1),vans=(2,2),trac=(2,3),tele=(2,5),endt=(2,-1,1),tells=(3,0),which=(3,3),chang=(3,6),when=(4,1),end2=(4,-1,1)),
'check':dict(give=(0,0),regs=(0,3),end1=(0,-1,1),back=(1,2),every=(1,4),test=(1,6),endt=(1,-1,1),adv=(2,2),end2=(2,-1,1),rank=(3,2),worst=(3,4),firstw=(3,5),endr=(3,-1,1),start=(4,0),three=(4,4),end3=(4,-1,1),this=(5,0),close=(5,3),limit=(5,6),before=(5,7),end4=(5,-1,1)),
'price':dict(four1=(0,2),end1=(0,-1,1),onroad=(1,0),num2=(1,4),end2=(1,-1,1),tyre=(2,2),call=(2,4),day=(2,7),end3=(2,-1,1)),
'book':dict(yes=(0,2),once=(0,3),rest=(1,4),endy=(1,-1,1),all=(2,0),done=(2,3),first=(2,7),visit=(3,2),end1=(3,-1,1),no=(4,0),end2=(4,-1,1),job=(5,1),draft=(5,4),end3=(5,-1,1)),
'save':dict(pay=(0,0),jumps=(0,4),end1=(0,-1,1),con=(1,2),top=(1,5),end2=(1,-1,1)),
'proof':dict(every=(0,0),month=(1,1),all=(0,4),writing=(1,1),end1=(1,-1,1),change=(2,0),figure=(2,2),shows=(2,5),end2=(2,-1,1),put=(3,0),back=(3,2),match=(3,6),end3=(3,-1,1)),
'fleets':dict(side=(0,3),every=(1,1),fleet=(1,2),place=(2,2),end1=(2,-1,1)),'perf':dict(see=(0,2),planned=(0,5),what=(1,1),wasnt=(1,2),end3=(1,-1,1)),'loyal':dict(already=(0,0),some=(0,2),tyres=(0,5),end1=(0,-1,1),ask=(1,0),which=(1,2),next=(1,5),end2=(1,-1,1)),
'today':{'and':(0,0),'today':(0,3),'end1':(0,-1,1),'three':(1,0),'out':(1,2),'light':(1,5),'end2':(1,-1,1),'but':(2,0),'plan':(2,3),'punct':(2,5),'end':(2,-1,1)},
'call':dict(asks=(0,1),what=(0,2),youd=(0,3),ask=(0,4),end1=(0,-1,1),tells=(1,2),go=(2,0),now=(2,1),end2=(2,-1,1),leave=(3,1),morn=(3,4),end3=(3,-1,1)),
'vans':dict(then=(0,0),times=(0,2),road=(0,6),end1=(0,-1,1),one=(1,1),first=(1,3),so=(2,0),goes=(2,3),end=(2,-1,1)),
'phone':dict(no=(0,0),signal=(0,1),end1=(0,-1,1),does=(1,0),end2=(1,-1,1),big=(2,0),butt=(2,1),cold=(2,3),end3=(2,-1,1),driver=(3,1),signs=(3,2),end4=(3,-1,1),sends=(4,2),itself=(4,3),can=(4,6),end5=(4,-1,1)),
'all':dict(every=(0,1),fleet=(0,2),place=(0,8),end1=(0,-1,1),just=(1,0),type=(1,1),town=(1,3),end2=(1,-1,1),see=(2,2),planned=(2,5),what=(3,1),wasnt=(3,2),end3=(3,-1,1)),
'end':dict(that=(0,1),tyre=(0,3),end1=(0,-1,1),chang=(1,0),end2=(1,-1,1),fift=(2,1),days=(2,2),spare=(2,4),end3=(2,-1,1)),
'last':dict(tl=(0,0),end1=(0,-1,1),know=(1,0),goes=(1,3),end2=(1,-1,1),send=(2,0),one=(2,2),reg=(2,3),end3=(2,-1,1),show=(3,1),end4=(3,-1,1)),
'hook':dict(never=(0,1),go=(0,7),end1=(0,-1,1),but=(1,0),close=(1,8),end2=(1,-1,1)),'driver':dict(stuck=(0,3),ull=(0,5),end1=(0,-1,1),who=(1,0),first=(1,4),end2=(1,-1,1)),'back':dict(back=(0,2),road=(0,5),end=(0,-1,1)),'quiet':dict(noth=(0,0),end=(0,-1,1))}
def syl(w): w=re.sub(r"[^a-z]","",w.lower()); n=len(re.findall(r"[aeiouy]+",w)); n-=w.endswith('e') and not w.endswith(('le','ee')) and n>1; n-=(w=='every'); n-=w in('changed','stuck','planned') and n>1; return max(1,n)
wl=lambda s:re.sub(r"[^A-Za-z' ]",' ',s.replace('’',"'").replace('TyrelogIQ','Tyre Logic').replace('-',' ')).split()
TY=(.42,[('tyre',"Then we come out regularly,",.14),('tyre',"and measure every tyre.",(None,0)),('vt',"Tread.",0),('vt',"Pressure.",0),('vt',"Age.",0),('vt',"And each one’s got a date.",0),('vt',"About twenty-four days,",0),('vt',"till this one’s down to three mil.",0),('port',"It’s all on your portal.",0),('port',"Four are due in the next month.",0)],0,[2,1,1,1,1,1,1,1,1])
AT={'Tread.':4.3,'Pressure.':5.05,'Age.':5.85,'And each one’s got a date.':6.47,'About twenty-four days,':8.22,'till this one’s down to three mil.':9.82,'It’s all on your portal.':12.75,'Four are due in the next month.':14.55}
C={}
def treat(y): e=np.sqrt(np.maximum(0,uniform_filter1d(y**2,int(.05*SR)))); return y*(.085/np.sqrt(np.mean(y[e>.25*e.max()]**2)))
def load(k):
    if k=='vt' and k not in C: C[k]=sf.read(D+'voice_tyre_dry.wav')[0]
    if k not in C and not os.path.exists(f'{D}{k}.wav'): (print('NOFILE',k) if not EST else None); C[k]=np.random.default_rng(0).normal(0,1e-4,int(12*SR))
    if k not in C: y,sr=sf.read(f'{D}{k}.wav'); y=y if y.ndim==1 else y.mean(1); C[k]=treat(librosa.resample(y.astype(np.float64),orig_sr=sr,target_sr=SR,res_type='soxr_vhq') if sr!=SR else y.astype(np.float64))
    return C[k]
used={'last':3,'vt':5,'nameq':2,'all':13,'name0':4,'call':11,'noth':6}; clock=[]; LINES=[]; t0=0.; bits=[]; rep=[]
for name,lead,PH,tail,cap in SEG:
    tyre=name=='tyre'
    if tyre: lead,PH,tail,cap=TY
    at=lead; ph=[]
    for pas,txt,gap in PH:
        if tyre: at=AT.get(txt,at); gap=.14 if not isinstance(gap,(int,float)) else gap
        k=TAKE.get(pas,f"v2/{pas}_1")
        if k not in FA:
            assert EST,k; F=[]; q=0.
            for w_ in wl(' '.join(P[pas])): e_=syl(w_)/4.9; F.append((w_,q,q+e_-.02,1)); q+=e_
            FA[k]=dict(w=F,dur=q+.3)
        F=FA[k]['w']; ws=wl(txt); i=used.get(pas,0); assert [f[0].lower().replace('uhla','ulla') for f in F[i:i+len(ws)]]==[w.lower() for w in ws],(pas,ws,[f[0] for f in F[i:i+len(ws)]]); used[pas]=i+len(ws); f=F[i:i+len(ws)]
        pv=F[i-1][2] if i else 0; nx=F[i+len(ws)][1] if i+len(ws)<len(F) else FA[k]['dur']; y=load(k); a=max(pv+(f[0][1]-pv)*.45,f[0][1]-.14); b=min(f[-1][2]+(nx-f[-1][2])*.62,f[-1][2]+.34); z=y[int(a*SR):int(b*SR)].copy(); q=int(.012*SR); z[:q]*=np.linspace(0,1,q); q=int(min(.07,(b-f[-1][2])*.7)*SR); z[-q:]*=np.linspace(1,0,q)**1.5
        n=sum(syl(w) for w in ws); inner=sum(max(0,f[j+1][1]-f[j][2]-.12) for j in range(len(f)-1)); rate=n/(f[-1][2]-f[0][1]-inner); r=float(np.clip(PACE/rate,LO,HI)) if n>2 and pas!='vt' else 1.
        if abs(r-1)>.012: sf.write('/tmp/w/_a.wav',z,SR); subprocess.run(['ffmpeg','-v','error','-y','-i','/tmp/w/_a.wav','-af',f'rubberband=tempo={r:.4f}:formant=preserved:pitchq=quality','/tmp/w/_b.wav'],check=True); z,_=sf.read('/tmp/w/_b.wav')
        T=[(at+(g[1]-f[0][1])/r,at+(g[2]-f[0][1])/r) for g in f]; bits.append((t0+at-(f[0][1]-a)/r,z)); ph.append((txt,T)); rep.append(f'{name:7s} {t0+at:7.2f} {T[-1][1]-at:5.2f}s  {rate:4.1f} -> {rate*r:4.1f}  {txt}'); at=T[-1][1]+gap
    d=round(at+tail,3); d=np.ceil(d*30)/30; d=TYRE_LEN if tyre else d; m={}
    for k,v in MARK.get(name,{}).items(): T=ph[v[0]][1]; m[k]=round(float(T[v[1]][v[2] if len(v)>2 else 0]),3)
    m['dur']=float(d); json.dump(m,open(f'{D}sc/{name}.json','w')); i=0
    for c in cap:
        L=[]
        for txt,T in ph[i:i+c]:
            j=0
            for tok in txt.split(): c_=len(wl(tok)); L.append([tok,round(t0+T[j][0],3),round(t0+T[j+c_-1][1],3)]); j+=c_
        LINES.append(L); i+=c
    clock.append(dict(n=name,t=round(t0,4),d=float(d))); t0+=d
json.dump(dict(end=t0,seg=clock),open(D+'clock.json','w'),indent=0); json.dump(LINES,open(D+'words12.json','w')); print('\n'.join(rep)); print('END',round(t0,2)); 
N=int(SR*t0); vo=np.zeros(N)
for s,z in bits: j=int(s*SR); e=min(N,j+len(z)); vo[j:e]+=z[:e-j]
sf.write(D+'dry12.wav',vo,SR)
