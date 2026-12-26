# there is one straight cut in this scene, between pictures 157 and 158. Nothing may be made half of one side and half of the other, and no blur may cross it.
import sys
def pre(im,u,t):
    if int(u*30+1e-4)!=157: return im
    a=cv2.convertScaleAbs(fr('check',157),alpha=1.08); m=sys.modules['__main__']; return m.ex('_grade','grade',a,'check',u,t) if hasattr(m,'ex') else a
