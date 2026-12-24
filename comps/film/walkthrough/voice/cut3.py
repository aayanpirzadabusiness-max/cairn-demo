"""listens to every take, cuts it into lines, marks each line on its own: words, sound, where the stress falls, how it ends, pace"""
import sys,json,glob,re,os,numpy as np,soundfile as sf,librosa,torch,parselmouth,difflib; sys.path.insert(0,'/tmp/w/walk'); sys.path.insert(0,'/tmp/w/v2'); from script import GROUPS,BY; from judge import W,M,norm; from fa import align
KEY={1:['good','never'],2:['coming','see'],3:['whole','one','fleet'],4:['one'],5:['history','before'],6:['nine','three'],7:['why','vehicle'],8:['once','countdown'],9:['wheel','any'],10:['this','days','four'],11:['planned','roadside','thousand'],12:['proof'],13:['tread','shows','nineteen','changes'],14:['sums','before'],15:['jumps','steadier'],16:['miles','save'],17:['our'],18:['first','real','planned'],19:['phone'],20:['down','ullapool','first'],21:['quick','road'],22:['done','one'],23:['signal','carries'],24:['big','cold'],25:['spot'],26:["signal's",'ten','in'],27:['based','town','where'],28:['breakdown','never'],29:['share',"don't"],30:['highlands','moving'],31:['registrations','start'],32:['confidence','every']}
RISE={10:'one',23:'there',28:'breakdown'}
OUT='/tmp/w/voice/cut3.json'; R=json.load(open(OUT)) if os.path.exists(OUT) else {}
def f0(y,sr): p=parselmouth.Sound(y.astype(np.float64),sr).to_pitch(time_step=.01,pitch_floor=65,pitch_ceiling=380); return p.xs(),p.selected_array['frequency']
for f in sorted(glob.glob('/tmp/w/v2/tk3/g*.wav')):
    k=os.path.basename(f)[:-4]; g=int(k[1:3])
    if k in R or (len(sys.argv)>1 and sys.argv[1]!='all' and str(g) not in sys.argv[1].split(',')): continue
    y,sr=sf.read(f); y=(y if y.ndim==1 else y.mean(1)).astype(np.float32); y16=librosa.resample(y,orig_sr=sr,target_sr=16000); L=GROUPS[g]; tx=[BY[i][3].replace('Uhlapool','Ullapool') for i in L]; W_=[re.sub(r"[^A-Za-z' ]",' ',t.replace('-',' ')).split() for t in tx]
    try: fa=align(y16,' '.join(tx))
    except Exception as e: R[k]={'bad':str(e)[:80]}; print(k,'could not be read',str(e)[:60]); continue
    hop=int(.005*sr); en=np.sqrt(np.convolve(y**2,np.ones(int(.02*sr))/int(.02*sr),'same'))[::hop]; fl=max(.0015,.012*np.percentile(en,98)); q=en<fl; X,F=f0(y,sr); v=F[F>0]; med=float(np.median(v)); st=np.where(F>0,12*np.log2(np.maximum(F,1)/med),np.nan); lines=[]; j=0; edges=[]
    for w in W_: edges.append((j,j+len(w)-1)); j+=len(w)
    B=[]
    for n in range(len(L)-1):  # the quietest stretch between the last word of one line and the first of the next
        lo,hi=fa[edges[n][1]][1]-.02,fa[edges[n+1][0]][0]+.02; i=int(lo/.005); e=max(i+1,int(hi/.005)); best=(0,i,i)
        while i<e:
            if q[i]:
                z=i
                while z<len(q) and q[z]: z+=1
                if z-i>best[0]: best=(z-i,i,z)
                i=z
            else: i+=1
        B.append(best)
    on=np.where(~q)[0]
    for n,l in enumerate(L):
        a=on[0]*.005 if n==0 else B[n-1][2]*.005; b=on[-1]*.005 if n==len(L)-1 else B[n][1]*.005; ok=(n==0 or B[n-1][0]>=12) and (n==len(L)-1 or B[n][0]>=12); a=max(0,a-.03); b=min(len(y)/sr,b+.05); s=y16[int(a*16000):int(b*16000)]
        if len(s)<4000: lines.append(dict(l=l,ok=False,miss=['cut'])); continue
        seg,_=W.transcribe(np.concatenate([np.zeros(4000,np.float32),s,np.zeros(4000,np.float32)]),beam_size=5,condition_on_previous_text=False); seg=list(seg); heard=' '.join(x.text.strip() for x in seg); e,h=norm(BY[l][3]),norm(heard); sm=difflib.SequenceMatcher(None,e,h,False); miss=[' '.join(e[i1:i2])+'>'+' '.join(h[j1:j2]) for o,i1,i2,j1,j2 in sm.get_opcodes() if o!='equal']; conf=float(np.exp(np.mean([x.avg_logprob for x in seg]))) if seg else 0
        with torch.no_grad(): mos=float(M(torch.tensor(np.concatenate([s,np.zeros(max(0,24000-len(s)),np.float32)]))[None],16000)[0])
        ws=[(w.lower(),*fa[edges[n][0]+i]) for i,w in enumerate(W_[n])]; pk=[]
        for w,x0,x1,sc in ws: m=st[(X>=x0-.03)&(X<=x1+.05)]; m=m[~np.isnan(m)]; pk.append(float(np.percentile(m,90)) if len(m)>2 else -9)
        r=np.argsort(np.argsort(pk))/max(1,len(pk)-1); key=max([r[i] for i,(w,*_) in enumerate(ws) if w in KEY[l]] or [0]); c=ws[-1]; m=st[(X>=(c[1]+c[2])/2)&(X<=b)]; m=m[~np.isnan(m)]; end=float(np.median(m)) if len(m)>1 else 0
        rise=None
        if l in RISE: c2=[w for w in ws if w[0]==RISE[l]][-1 if l!=10 else 0]; m=st[(X>=(c2[1]+c2[2])/2-.03)&(X<=c2[2]+.10)]; m=m[~np.isnan(m)]; rise=float(m[-3:].mean()-m[:3].mean()) if len(m)>5 else 0
        z=st[(X>=a)&(X<=b)]; z=z[~np.isnan(z)]; lines.append(dict(l=l,ok=bool(ok),a=round(a,3),b=round(b,3),dur=round(b-a,2),miss=miss,heard=heard,conf=round(conf,2),mos=round(mos,2),key=round(float(key),2),end=round(end,1),rise=None if rise is None else round(rise,1),sd=round(float(z.std()),2) if len(z) else 0,med=round(float(np.median(F[(X>=a)&(X<=b)&(F>0)])),0) if len(z) else 0,fa=round(min(w[3] for w in ws),2),words=[(w,round(x0-a,3),round(x1-a,3)) for w,x0,x1,_ in ws]))
    R[k]={'lines':lines,'med':round(med)}; json.dump(R,open(OUT,'w')); print(k,round(med),[(x['l'],x.get('mos'),x['miss']) for x in lines],flush=True)
