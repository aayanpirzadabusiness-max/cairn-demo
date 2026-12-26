"""one yes: the software's own sentence and button (ask), pressed; what it answers; then the line about the system they already use"""
@functools.lru_cache(1)
def low():
    a=cv2.imread(D+'site/g/approved/low.png',-1).astype(np.float32); return a if a.shape[2]==4 else np.dstack([a,np.full(a.shape[:2],255,np.float32)])
def card(im,a,x,y,k,o,lit=None):
    h,w=int(a.shape[0]*k),int(a.shape[1]*k); q=cv2.warpAffine(a,np.float32([[k,0,x-int(x)],[0,k,y-int(y)]]),(w,h),flags=cv2.INTER_AREA if k<.8 else cv2.INTER_LINEAR); X,Y=int(x),int(y); r=im[Y:Y+h,X:X+w].astype(np.float32); q=q[:r.shape[0],:r.shape[1]].copy()
    if lit is not None: q[...,:3]*=lit(q.shape[0],q.shape[1])
    al=q[...,3:]/255*o; m=np.clip(al*4,0,1); r=r*(1-m)+cv2.GaussianBlur(r,(0,0),12)*m; im[Y:Y+h,X:X+w]=np.clip(r*(1-al)+q[...,:3]*o,0,255).astype(np.uint8)
def post(im,u,t):
    T=WT('book'); pr=T['yes']+.22; import __main__ as MM; a=MM.askp(); k=.6*1.64; h,w=a.shape[0]*k,a.shape[1]*k
    d=io((u-pr+.10)/.10)*(1-io((u-pr-.04)/.16)); go=io((u-pr-.16)/.30)      # down, up, and it is done
    if go<1:
        z=1-.022*d; q=a
        if d>.01 or u>pr:
            q=a.copy(); y0=int(a.shape[0]*.60); q[y0:,:,:3]=np.clip(q[y0:,:,:3]*(1+.34*max(d,1-go if u>pr else 0)),0,255)
        card(im,q,1036+w*(1-z)/2,606+h*(1-z)/2-14*go,k*z,1-go)
    b=io((u-pr-.30)/.40); K=T['job']-.20; f=io((u-K)/.36)
    if b>0:
        L=low(); n=L.shape[0]
        if f<1: kk=.90+.03*io((u-T['first']+.6)/1.2); A=L[:int(n*.590)]; card(im,A,1836-A.shape[1]*kk,600+26*(1-out((u-pr-.30)/.7))-22*f,kk,b*(1-f))
        g=io((u-K-.20)/.40)
        if g>0:
            B=L[int(n*.590):int(n*.872)].copy(); kk=1.06; B[...,:3]=np.clip(24+(B[...,:3]-24)*1.75,0,255); card(im,B,1836-B.shape[1]*kk,676+24*(1-out((u-K-.20)/.7)),kk,g)
    return im
