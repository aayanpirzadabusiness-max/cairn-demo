import sys; sys.path.insert(0,'/tmp/w/tl/cam'); import cv2,numpy as np,lamps as LP,math
P0=LP.passes; _e=[None]
def none():
    if _e[0] is None: q=P0(); _e[0]={k:(np.ones_like(v) if k=='sh' else np.zeros_like(v)) if isinstance(v,np.ndarray) else v for k,v in q.items()}
    return _e[0]
def bill(t):
    k=1-math.exp(-t/3.55); w=1330*(1950/1330)**.876+700*(1-math.exp(-t/3.57)); g=dict(yaw=0.,lat=0.,haz=(0.,0.),look='dawn',amb=.86); ax,ay=.504-.02*k,.576+.06*k
    if t<5.:                                        # starts at exactly the place and speed the shot before it ends with
        K=math.exp(-5./3.55); K2=math.exp(-5./3.57); H_=lambda a,m0,b,m1: (lambda x: a*(2*x**3-3*x*x+1)+5*m0*(x**3-2*x*x+x)+b*(3*x*x-2*x**3)+5*m1*(x**3-x*x))(t/5.); w=H_(1938.362,73.49,1330*(1950/1330)**.876+700*(1-K2),700/3.57*K2); ax=H_(.500469,-.0012,.504-.02*(1-K),-.02/3.55*K); ay=H_(.579531,.0012,.576+.06*(1-K),.06/3.55*K)
    c=(127.4-32*k,w,ax,ay); o=min(1.,max(0.,(t-.25)/.6))   # he goes round the bend; then it is only the road
    a=LP.shot(*c,u=LP.A.STOP+257+34*t,tail=.34,head=.9*(1-o),**g) if o<1 else None
    if o>0: LP.passes=none; b=LP.shot(*c,u=LP.A.STOP,tail=0.,head=0.,**g); LP.passes=P0; a=b if a is None else cv2.addWeighted(a,1-o,b,o,0)
    return a
def quiet(t): return LP.shot(150-4.2*t,1180+26*t,.46,.56,u=LP.A.STOP-250+128*t,lat=0.,yaw=0.,haz=(0.,0.),tail=.5,head=1.,look='night',amb=1.8)
