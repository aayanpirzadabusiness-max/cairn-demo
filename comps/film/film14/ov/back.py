"""Skye: about 09:30, first light, cold and grey. Same place. Hazards off, right-hand indicator, out of the lay-by and away"""
sys.path.insert(0,D); import lamps as LP
def pic(t):
    d=SEG['back']['d']; e=io((t+.45)/(d+.9)); ind=(lambda p: float(np.clip(p/.07,0,1)*(1-np.clip((p-.50)/.14,0,1))))(((t+.10)*1.4)%1.)*(1-io((t-1.05)/.12)); go=t+.0; u=10+55*go+13*go*go; m=io((t+.45)/1.75)
    return LP.shot(152-9*t,1330*(1950/1330.)**e,.53-.03*e,.55+.03*e,u=LP.A.STOP+u,lat=1-m,yaw=7.5*math.sin(math.pi*m),haz=(0.,ind),tail=.34,head=.9,look='dawn',amb=.86)
def post(im,u,t):
    o=io((u-.95)/.4)*(1-io((u-SEG['back']['d']+.30)/.28)); x,y=1150.,742.
    lay(im,word('Wheel re-torque check booked',48),x,y,o); lay(im,word('After 30 minutes standing, or 25 to 50 miles',32,pl=True),x+1,y+50,.88*o); return im
