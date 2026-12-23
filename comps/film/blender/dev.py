import sys; sys.path.insert(0,'/tmp/w/vid/b'); from view import *
a=tm(rd(sys.argv[1]),float(sys.argv[3]))[...,::-1].astype(np.float32); a+=cv2.resize(cv2.GaussianBlur(np.maximum(a-150,0),(0,0),22),(a.shape[1],a.shape[0]))*.12; a+=np.random.default_rng(1).normal(0,1.5,a.shape[:2]+(1,)); cv2.imwrite(sys.argv[2],np.clip(a,0,255).astype(np.uint8),[1,95]); print(a.shape)
