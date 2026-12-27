import sys; sys.path[:0]=['/tmp/w/r5','/tmp/w/voice']; import os,glob; os.chdir('/tmp/w/voice'); from ear import *; from fa import align; import re,parselmouth
C=json.load(open('/tmp/w/r5/best.json')); PL={int(k):v for k,v in json.load(open('/tmp/w/r5/pickline.json')).items()}; sc=lambda e: e['naturalness']/.8+.6*e['expressiveness']/1.6+.6*e['in_sentence_pause']/1.1+.3*e['punctuation_pause']/.8+.8*e['utmos']/.28
D={'mj':([14,15,16],["And each one's got a date.","Likely mid-January,","this one's down to three mil."]),'pl':([19,20],["Planned, that's four hundred and sixty.","On the road, it's fourteen hundred and forty."]),'dr':([49,50],["The driver signs, and it sends itself when it can.","And he's back on the road."]),'cr':([36,37],["This driver's stuck outside Ulla-pool.","His call comes straight into our control room."])}
OLD=json.load(open('/tmp/w/r5/wordsE.dean.json')); cnt=lambda q: len(re.sub(r"[^A-Z' ]",' ',q.upper().replace('-',' ')).split())
def seg(f,B,ids):
    y,sr=sf.read(f); a,b=B[ids[0]][0][0],B[ids[-1]][-1][1]; x=y[max(0,int((a-.1)*sr)):int((b+.15)*sr)].astype(np.float32); e=ear(np.pad(x,int(.1*sr)),sr); p=parselmouth.Sound(x.astype(np.float64),sr).to_pitch(time_step=.01,pitch_floor=65,pitch_ceiling=300).selected_array['frequency']; return sc(e),e['naturalness'],float(np.median(p[p>0]))
for k,(ids,L) in D.items():
    c=PL[ids[0]]; B={i:C[c]['lines'][str(i)] for i in ids}; now=seg(C[c]['f'],B,ids) if all(PL[i]==c for i in ids) else None; print(k,'now',c,now and [round(v,2) for v in now]); R=[]
    for f in sorted(glob.glob(f'/tmp/w/r5/x2/{k}_*.wav')):
        y,sr=sf.read(f); A=align(librosa.resample(y.astype(np.float32),orig_sr=sr,target_sr=16000),' '.join(L)); B={};q=0
        for i,t in zip(ids,L): B[i]=[list(map(float,a)) for a in A[q:q+cnt(t)]]; q+=cnt(t)
        s=seg(f,B,ids); over=max(B[i][-1][1]-B[i][0][0]+.22-(OLD[i+1][0][1]-OLD[i][0][1]) for i in ids); n=os.path.basename(f)[:-4]; R.append((s[0]-6*max(0,over),n)); C[n]=dict(f=f,n='x2',lines={str(i):v for i,v in B.items()},G=[],whole={}); print('  ',n,[round(v,2) for v in s],'over',round(over,2),'low',round(min(a[2] for a in A),2))
    b=max(R)
    if now is None or b[0]>now[0]+.4: print('   ->',b[1]); [PL.__setitem__(i,b[1]) for i in ids]
json.dump(C,open('/tmp/w/r5/best.json','w')); json.dump(PL,open('/tmp/w/r5/pickline.json','w'))
