import sys,time,os; sys.path.insert(0,'/tmp/w/walk'); from script import GROUPS,BY; from say import say
M={'pitch.pitch_range':1.0,'expressive.expressive':1.5,'delivery.conversational':1.5,'mood.arousal':1.2,'mood.valence':1.2,'room.clean':1.5}
L={'pitch.pitch_range':1.4,'expressive.expressive':2.5,'delivery.conversational':1.5,'mood.arousal':1.8,'mood.valence':1.5,'room.clean':1.5}
MOOD={0:{'mood.valence':-.5},8:{'mood.arousal':.7,'mood.valence':-1.4},9:{'mood.arousal':.3},4:{'mood.valence':-.5},13:{'mood.valence':.5},12:{'mood.valence':.4,'mood.arousal':-.2}}
def text(g): return ' '.join(BY[i][3] for i in GROUPS[g]).replace('Uhlapool','Ullapool')
if __name__=='__main__':
    gs=[int(x) for x in sys.argv[1].split(',')] if sys.argv[1]!='all' else range(len(GROUPS)); a,b=int(sys.argv[2]),int(sys.argv[3]); t0=time.time()
    for s in range(a,b):
        for g in gs:
            c=dict(M if s%2 else L)
            for k,v in MOOD.get(g,{}).items(): c[k]=round(c.get(k,0)+v,2)
            f=f'tk3/g{g:02d}_{s:02d}.wav'
            if not os.path.exists(f): say(f,1000+s*17+g,text(g),c)
        print('pass',s,round(time.time()-t0),'s',flush=True)
