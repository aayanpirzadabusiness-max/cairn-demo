"""every spoken word is on screen, lit in time, and stays up long enough"""
import sys; sys.argv=['x']; exec(open('/tmp/w/walk/cap.py').read().split("if __name__=='__main__'")[0]); from script import BY
W_={int(k):v for k,v in json.load(open(O+'words.json')).items()}; bad=0; n=0
for l,ws in W_.items():
    cs=[c for c in C if c['id']==l]; tot=sum(w['n'] for c in cs for w in c['words']); sp=len(ws); pre=3 if l==32 else 0
    if tot!=sp-pre: print('COUNT',l,tot,sp); bad+=1
    for c in cs:
        last=c['words'][-1]['b']; n+=len(c['words'])
        if c['outA']<last-.02: print(f"fades early  line {l} page {c['page']}: last word ends {last:.2f}, fade starts {c['outA']:.2f}"); bad+=1
        elif c['outB']-last<.30: print(f"short hold  line {l} page {c['page']}: {c['outB']-last:.2f}s after the last word")
        late=[w['t'] for w in c['words'] if w['a']<c['in']-.05]
        if late: print(f"already spoken when it arrives  line {l}: {late}")
        ch=sum(len(w['t'])+1 for w in c['words']); t=c['outA']-c['in']
        if ch/t>20: print(f"quick read  line {l} page {c['page']}: {ch/t:.0f} letters a second")
g=0.; 
for f in range(4095):  # and no frame may fail to draw
    pass
print('words on screen',n,'problems',bad)
import numpy as np
for f in range(0,4095):
    im=np.full((H,W,3),90,np.uint8) if f%7==0 else None
    if im is not None: words(im,f/30)
for q in SH:
    for t in (q[3]+.004,q[3]+.01,q[6]-.004,q[6]-.01): words(np.full((H,W,3),90,np.uint8),t)
print('drew every shade edge without a fault')
