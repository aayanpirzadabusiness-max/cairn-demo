"""choose the most human read of every sentence across all takes; stay in one take unless changing clearly helps"""
import sys; sys.path[:0]=['/tmp/w/r5','/tmp/w/voice']; import os,glob,re; os.chdir('/tmp/w/voice'); from ear import *; from fa import align; import parselmouth
exec(open('/tmp/w/r5/scr.py').read()); OLD=json.load(open('/tmp/w/r5/wordsE.dean.json')); F='/tmp/w/r5/best.json'; C=json.load(open(F)) if os.path.exists(F) else {}
GR={'call':[[36],[37],[38,39,40],[41]],'tyre':[[10],[11,12,13],[14,15,16],[17],[18]],'phone':[[46,47],[48],[49],[50]],'bill':[[51],[52,53,54],[55,56]],'bill2':[[57,58,59,60],[61,62],[63],[64]],'end':[[65],[66],[67]],'name':[[2],[3],[4]],'check':[[5,6],[7],[8],[9]],'last':[[70,71]],'book':[[22],[23,24],[25]],'today':[[31],[32,33],[34],[35]]}
cnt=lambda q: len(re.sub(r"[^A-Z' ]",' ',q.upper().replace('-',' ')).split())
for n,ids,L in P:
    fs=sorted(glob.glob(f'/tmp/w/r5/g/{n}_*.wav')+glob.glob(f'/tmp/w/r5/x/*_{n}.wav'))
    for f in fs:
        k=os.path.basename(f)[:-4]
        if k.startswith(('brth',)) or k in C: continue
        y,sr=sf.read(f); y=y.astype(np.float32); y6=librosa.resample(y,orig_sr=sr,target_sr=16000); A=align(y6,' '.join(L)); B={};c=0
        for i,q in zip(ids,L): B[i]=[list(map(float,a)) for a in A[c:c+cnt(q)]]; c+=cnt(q)
        assert c==len(A); p=parselmouth.Sound(y.astype(np.float64),sr).to_pitch(time_step=.01,pitch_floor=65,pitch_ceiling=300).selected_array['frequency']; G=[]
        for g in GR.get(n,[[i] for i in ids]):
            a,b=B[g[0]][0][0],B[g[-1]][-1][1]; e=ear(np.pad(y[max(0,int((a-.1)*sr)):int((b+.15)*sr)],int(.1*sr)),sr); v=p[int(a*100):int(b*100)]; v=v[v>0]
            over=0
            for i in g:
                d=B[i][-1][1]-B[i][0][0]; nx=(OLD[i+1][0][1] if i+1<len(OLD) else 1e9)-OLD[i][0][1]; over+=max(0,d+.22-nx)
            G.append(dict(g=g,e=e,f0=float(np.median(v)),f0e=float(np.median(v[-25:])),f0s=float(np.median(v[:25])),low=min(w[2] for i in g for w in B[i]),mean=float(np.mean([w[2] for i in g for w in B[i]])),over=over))
        C[k]=dict(f=f,n=n,lines={str(i):v for i,v in B.items()},G=G,whole=ear(y,sr)); json.dump(C,open(F,'w')); print(k,round(C[k]['whole']['naturalness'],2),flush=True)
sc=lambda e: e['naturalness']/.8+.6*e['expressiveness']/1.6+.6*e['in_sentence_pause']/1.1+.3*e['punctuation_pause']/.8+.8*e['utmos']/.28
OUT={}; tot=[[],[]]; NOW=json.load(open('/tmp/w/r5/pick.json')) if len(sys.argv)<2 else {}
for n,ids,L in P:
    T=[k for k in C if C[k]['n']==n]; N=len(C[T[0]]['G']); S={k:[sc(q['e'])+.35*sc(C[k]['whole'])-6*q['over']-4*max(0,.35-q['low'])-3*max(0,.8-q['mean'])-.12*abs(12*np.log2(q['f0']/104)) for q in C[k]['G']] for k in T}
    B=[{k:(S[k][0],None) for k in T}]
    for j in range(1,N): B.append({k:max(((B[-1][m][0]+S[k][j]-(0 if m==k else 1.0+.35*abs(12*np.log2(C[k]['G'][j]['f0']/C[m]['G'][j-1]['f0']))),m) for m in T)) for k in T})
    k=max(T,key=lambda q:B[-1][q][0]); path=[k]
    for j in range(N-1,0,-1): k=B[j][k][1]; path.append(k)
    path=path[::-1]; now=NOW.get(n); av=np.mean([np.mean(S[k]) for k in T]); a=np.mean([S[k][j] for j,k in enumerate(path)]); b=np.mean(S[now]) if now in S else 0; tot[0].append(b); tot[1].append(a)
    print(f"{n:6} takes {len(T):2} average {av:5.2f} used before {b:5.2f} now {a:5.2f} {path}")
    for j,k in enumerate(path):
        for i in C[k]['G'][j]['g']: OUT[i]=k
print('all',np.mean(tot[0]),np.mean(tot[1])); json.dump(OUT,open('/tmp/w/r5/pickline.json','w'))
