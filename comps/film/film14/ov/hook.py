"""Isla: the opening. The road from above, the tyre going, then down beside the lorry among its other wheels. shot(u) is the whole picture before the grade"""
CUTW=5.2; _d=[None]; _have=lambda n,k: os.path.exists(f'{D}fr5/{n}/{k:04d}.jpg')
def _haz(s): p=(s*1.4)%1.; return float(np.clip(p/.07,0,1)*(1-np.clip((p-.50)/.14,0,1)))
def _air(t):
    import air3 as A
    d=SEG['hook']['d']; go=WT('hook')['go']+.32; v,stop=88.,2.05; u0=A.STOP-v*go-v*stop/2; s=t-go; u=u0+v*t if s<=0 else u0+v*go+v*min(s,stop)*(1-min(s,stop)/(2*stop)); on=_haz(t+.12-d+7/1.4) if t>4.5 else 0.; tail=.20 if s<.08 else .95*(1-io((s-stop-.10)/.14))+.10; T=d+.9; e=t+.25
    return A.frame(e,T,on,min(u,A.STOP),tail if on<.02 else tail*.5,1920,zoom=lambda q:win2(A,e,T,.44+.50*io(.08+.84*t/d)),expo=.78,lat=io((u-A.STOP+84)/84),head=1.,cold=(1.10,1.,.90))
def shot(u):
    _d[0]=u; bu=u-WT('hook')['go']+.08
    if 0<=bu<1.25:
        if _have('burst2',74): RATE['burst2']=60; return base('burst2',bu)
        return base('burst',bu)
    if u>=CUTW and _have('wheels',47): return base('wheels',u-CUTW)
    return cv2.convertScaleAbs(_air(u),alpha=1.16,beta=-13)
def pre(im,u,t): return im if _d[0]==u else shot(u)
