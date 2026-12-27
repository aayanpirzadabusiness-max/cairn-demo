import sys,os,json; sys.path.insert(0,'/tmp/w/voice'); os.chdir('/tmp/w/voice')
import librosa,numpy as np,parselmouth,re,torch; torch.set_num_threads(2); from faster_whisper import WhisperModel; from fa import align
W=WhisperModel('small.en',device='cpu',compute_type='int8',cpu_threads=2); V=json.load(open('/tmp/w/r6/v.json'))
ST=set('but just one some come love much up us such trust done stuck cup other brother mother london run under lunch won month none nothing does because above enough young country money something someone sun fun cut shut hundred'.split()); FT=set('good look book put could should would took full pull push foot'.split()); BA=set('ask last past fast after class path bath grass answer dance chance plant laugh half afternoon rather example master glass pass branch'.split()); TR=set('and that back can have has at map man bad stand family'.split()); GO=set('go so no know home whole don\'t most own show over open only road phone alone hope won\'t slow'.split()); FA=set('day way say make take place same great wait name today late face stay change'.split())
F=[('DEAN','/tmp/w/r5/d0.wav'),('DEAN2','/tmp/w/r5/h0.wav'),('GEORGE','/tmp/w/tl/cam/voiceE0.wav')]+[(V[k]['name'][:26],f'/tmp/w/r6/pv/{k}.mp3') for k in ('4oKyx8FUaNzrMOtlPnMz','ybXKpLSv6Tnlmoczge4o','Ioq2c1GJee5RyqeoBIH3','QHVR8kWmcgjuH7bAkhM1','ESDuPqgyZIDDVZTlIrH7','G7ILShrCNLfmS0A37SXS','ZzBnwUd5N5vZp018EN64','l30f87tf05uxyknGdDw6','tF1R1MgMSoEOSq7PYN8r','bHMGij7OhWM9CNyCNeSn','pNfnAQgnLYm8d8OQ2UuS','WkVhWA2EqSfUAWAZG7La','TMMEY7KSfMP1EWBG0kM1')]
for n,f in F:
    y,sr=librosa.load(f,sr=16000,mono=True); y=y[:sr*60]; tx=' '.join(s.text.strip() for s in W.transcribe(y,beam_size=3)[0]); t=re.sub(r'\d+[\w,.%]*','',tx).replace('-',' '); ws=re.sub(r"[^a-z' ]",' ',t.lower()).split(); A=align(y,' '.join(ws)); fm=parselmouth.Sound(y.astype(np.float64),sr).to_formant_burg(time_step=.005,max_number_of_formants=5,maximum_formant=5000)
    I=parselmouth.Sound(y.astype(np.float64),sr).to_intensity(time_step=.005)
    def vow(a,b):
        ts=np.arange(a,b,.005); q=np.array([I.get_value(x) or 0 for x in ts]); q=np.nan_to_num(q); c=ts[int(np.argmax(q))]; g=[(fm.get_value_at_time(1,x),fm.get_value_at_time(2,x)) for x in np.arange(c-.015,c+.02,.005)]; g=np.array(g); return np.nanmedian(g,0)
    def move(a,b): ts=np.linspace(a+.35*(b-a),b-.1*(b-a),6); g=np.array([(fm.get_value_at_time(1,x),fm.get_value_at_time(2,x)) for x in ts]); return g[-1]-g[0]
    R={}
    for nm,S in(('strut',ST),('foot',FT),('bath',BA),('trap',TR)): v=[vow(A[i][0],A[i][1]) for i,w in enumerate(ws) if w in S and A[i][1]-A[i][0]>.06]; R[nm]=(np.nanmedian(np.array(v),0),len(v)) if v else (np.array([np.nan]*2),0)
    s,fo,ba,tr=[R[k] for k in('strut','foot','bath','trap')]
    print(f"{n:27} strut F1 {s[0][0]:4.0f} F2 {s[0][1]:4.0f} n{s[1]:2} | foot F1 {fo[0][0]:4.0f} F2 {fo[0][1]:4.0f} n{fo[1]:2} | gap {s[0][0]-fo[0][0]:4.0f} | bath F2 {ba[0][1]:4.0f} n{ba[1]} trap F2 {tr[0][1]:4.0f} | {tx[:230]}",flush=True)
