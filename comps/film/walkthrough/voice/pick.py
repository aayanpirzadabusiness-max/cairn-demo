"""listens to every take, checks it word for word, cuts it into lines and scores each one"""
import json,sys,glob,re,difflib,numpy as np,soundfile as sf,librosa,torch; from faster_whisper import WhisperModel
sys.path.insert(0,'sm/SpeechMOS-1.2.0'); from speechmos.utmos22.strong.model import UTMOS22Strong; torch.set_num_threads(2)
W=WhisperModel('small.en',device='cpu',compute_type='int8',cpu_threads=2); M=UTMOS22Strong(); M.load_state_dict(torch.load('utm/u.pt',map_location='cpu',weights_only=True)); M.eval()
L=json.load(open('lines.json')); G=json.load(open('groups.json')); NUM={'1700':'seventeen hundred','1,700':'seventeen hundred','5000':'five thousand','5,000':'five thousand','24':'twenty four','hts':'h t s','tire':'tyre','tires':'tyres','£1700':'seventeen hundred','£1,700':'seventeen hundred','three':'three','3':'three','9':'nine'}
norm=lambda t:[y for x in re.sub(r"[^\w\s'£,]",' ',t.lower().replace('-',' ')).split() for y in NUM.get(x.strip(','),NUM.get(x.strip(',').strip("'"),x.strip(","))).split()]
R={}
for f in sorted(glob.glob('tk/g*.wav')):
    g,s=map(int,re.findall(r'g(\d+)_(\d+)',f)[0])
    if len(sys.argv)>1 and f'{g}' not in sys.argv[1].split(','): continue
    y,sr=sf.read(f); y=y.astype(np.float32); y16=librosa.resample(y,orig_sr=sr,target_sr=16000); seg,_=W.transcribe(y16,word_timestamps=True,beam_size=5,condition_on_previous_text=False); ws=[]
    for x in seg:
        for w in x.words:
            n=norm(w.word)
            for i,q in enumerate(n): ws.append((q,w.start+(w.end-w.start)*i/len(n),w.start+(w.end-w.start)*(i+1)/len(n),w.probability))
    exp=[(q,i) for i in G[g] for q in norm(L[i][2])]; sm=difflib.SequenceMatcher(None,[e[0] for e in exp],[w[0] for w in ws],False); al={}
    for a,b,n in sm.get_matching_blocks():
        for k in range(n): al[a+k]=b+k
    bad=[e[0] for k,e in enumerate(exp) if k not in al]; extra=[w[0] for k,w in enumerate(ws) if k not in al.values()]; hop=int(.01*sr); en=np.sqrt(np.convolve(y**2,np.ones(int(.03*sr))/int(.03*sr),'same'))[::hop]; cuts=[]
    for i in G[g]:
        k=[al[j] for j,e in enumerate(exp) if e[1]==i and j in al]
        cuts.append((ws[min(k)][1],ws[max(k)][2]) if k else None)
    out=[]; fl=max(.0035,.022*en.max()); q=en<fl; on=np.where(~q)[0]; st,ed=on[0]/100,on[-1]/100; B=[]
    for n in range(len(G[g])-1):  # the real breath between two lines: the longest quiet stretch around the join
        if cuts[n] is None or cuts[n+1] is None: B.append(None); continue
        lo,hi=int((cuts[n][1]-.18)*100),int((cuts[n+1][0]+.30)*100); best=(0,lo,lo); i=lo
        while i<hi:
            if q[i]:
                j=i
                while j<len(q) and q[j]: j+=1
                if j-i>best[0]: best=(j-i,i,j)
                i=j
            else: i+=1
        B.append((best[1]/100,best[2]/100))
    for n in range(len(G[g])):
        l=st if n==0 else (B[n-1][1] if B[n-1] else None); r=ed if n==len(G[g])-1 else (B[n][0] if B[n] else None); out.append((round(max(0,l-.035),3),round(min(len(y)/sr,r+.07),3)) if l is not None and r is not None else None)
    with torch.no_grad(): mos=float(M(torch.tensor(y16)[None],16000)[0])
    R[f'{g}_{s}']=dict(cuts=out,bad=bad,extra=extra,mos=round(mos,2),conf=round(float(np.mean([w[3] for w in ws])),3)); print(g,s,'mos',round(mos,2),'conf',R[f'{g}_{s}']['conf'],'missing',bad,'extra',extra,'|',[round(c[1]-c[0],2) if c else None for c in out],flush=True)
try: old=json.load(open('pick.json'))
except Exception: old={}
old.update(R); json.dump(old,open('pick.json','w'))
