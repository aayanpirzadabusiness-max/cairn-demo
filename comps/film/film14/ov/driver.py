"""Skye: 07:24, black. We open on his hazards, close, then leave him: back and back until he is one blink in the whole dark country"""
sys.path.insert(0,D); import lamps as LP
def pic(t):
    haz=(lambda p: float(np.clip(p/.07,0,1)*(1-np.clip((p-.50)/.14,0,1))))(((t+.25)*1.4)%1.); e=io((t-.25)/3.75)
    return LP.shot(168-12.6*t,900*(2350/900.)**e,.56+.045*e,.45+.15*e,haz=(haz,haz),tail=.10)
def post(im,u,t):
    o=io((u-1.93)/.34); x,y=LP.POS; x+=96; y+=4      # the software's own words for this callout; they come up on his hazards, on "Ullapool"
    lay(im,word('Callout in Ullapool',54),x,y,o); lay(im,word('Layby, loaded, since 07:24',36,pl=True),x+1,y+54,.86*o); return im
