import sys; sys.path.insert(0,'/tmp/w/vid/mk'); from lap import *
L=Lap(False); L.content=lambda g: scrf(10.33).astype(np.float32); im=L.frame(2.55); cv2.imwrite(V+'ads/lap-nairn.jpg',im,[1,95])
