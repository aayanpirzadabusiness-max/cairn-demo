"""who pays, second telling: the yearly callout bill falls while what they get builds up beside it.  Figures: the software's own Savings page, sample fleet of 22"""
DKR=np.repeat(np.clip((np.arange(W)-900)/700.,0,1)[None,:]**.8,H,0)*np.repeat(np.clip(1-(np.arange(H)-520)/420.,0,1)[:,None],W,1); DKR=np.repeat((DKR*.50)[...,None],3,2).astype(np.float32)
def tick(im,x,y,o,k):
    """a tick drawn in one stroke"""
    if o<=.01: return
    P=np.array([[0,0],[13,14],[38,-20]],np.float32)+[x,y]; a=min(1.,k*2.6); b=max(0.,(k*2.6-1)/1.6); m=np.zeros((H,W),np.uint8); q=[P[0],P[0]+(P[1]-P[0])*a]+([P[1]+(P[2]-P[1])*b] if b>0 else []); x0,y0=int(x)-14,int(y)-36; r=np.zeros((72,72),np.uint8); cv2.polylines(r,[np.int32(np.round((np.array(q)-[x0,y0])*16))],False,255,6,cv2.LINE_AA,4); al=r[...,None].astype(np.float32)/255*o; z=im[y0:y0+72,x0:x0+72]; z[:]=np.clip(z*(1-al)+np.array((255,190,150),np.float32)*al,0,255).astype(np.uint8)
def bill(im,u):
    m=MK['bill']; X=1090; end=io((u-m['best']+.35)/.4); on=io((u-m['payg']+.12)/.4)*(1-io((u-m['best']+.35)/.5)); r=io((u-m['man']+.1)/.5)*(1-io((u-m['best']+.35)/.5)); im=cv2.convertScaleAbs(im.astype(np.float32)*(1-DK*on)*(1-DKR*r))
    a=io((u-m['payg']+.10)/.3)*(1-io((u-m['man']+.22)/.2)); b=io((u-m['man']+.02)/.3)*(1-io((u-m['full']+.22)/.2)); c=io((u-m['full']+.02)/.3)*(1-end)
    for s,o in(('Pay as you go',a),('Managed contract',b),('Full contract',c)): o>.01 and lay(im,word(s,62,500),130,190,o)
    v=1188-(1188-475)*M.out((u-m['need']+.55)/.75)-475*M.out((u-m['incl']+.45)/.60); lay(im,word('£'+format(int(round(v)),','),264,400),122,430,io((u-m['do']+.14)/.22)*(1-end),(255,252,250))
    for s,o in(('a year in callouts, about 7 of them',a*io((u-m['every']+.05)/.25)),('a year in callouts, about 3 of them',b*io((u-m['need']+.1)/.25)),('a year in callouts. They are included',c*io((u-m['incl']-.06)/.25))): o>.01 and lay(im,word(s,46,pl=True),132,516,o,(235,230,226))
    for s,o in(('£167 a vehicle a month, all costs',a*io((u-m['every']-.15)/.25)),('£161 a vehicle a month, all costs',b*io((u-m['need']-.1)/.25)),('£192 a vehicle a month, all costs',c*io((u-m['price']+.1)/.25))): o>.01 and lay(im,word(s,36,pl=True),132,578,.86*o,(225,220,216))
    for i,(s,k) in enumerate((('Every tyre checked','check'),('Changed before they wear out','change'),('Visits booked for you','book'),('A report every month','report'))):
        k=(u-m[k]+.08)/.32; o=io(k)*(1-end)*(1-.45*io((u-m['full']+.02)/.3)); y=236+i*86; tick(im,X,y-16,o,cl(k)); o>.01 and lay(im,word(s,50),X+66,y+10*(1-M.out(k)),o)
    k=(u-m['incl']+.08)/.32; o=io(k)*(1-end); tick(im,X,236+4*86-16,o,cl(k)); o>.01 and lay(im,word('Callouts included',50,500),X+66,236+4*86+10*(1-M.out(k)),o)
    lay(im,word('Sample fleet, estimated costs',30,pl=True),1430,H-48,.78*io((u-m['payg'])/.4)*(1-end),(214,206,198)); return im
