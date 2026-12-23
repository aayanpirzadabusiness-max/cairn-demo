import sys,cv2,numpy as np,os
os.environ['OPENCV_IO_ENABLE_OPENEXR']='1'
import OpenEXR
def rd(p):
    f=OpenEXR.File(p); c=f.channels(); k=list(c.keys())[0]; a=c[k].pixels; return np.asarray(a,np.float32)[...,:3]
def tm(x,e=1.): x=np.maximum(x*e,0); x=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14); return (np.clip(x,0,1)**(1/2.2)*255).astype(np.uint8)
if __name__=='__main__':
    e=float(sys.argv[2]); L=[tm(rd(p),e) for p in sys.argv[3:]]; cv2.imwrite(sys.argv[1],np.hstack(L)[...,::-1])
