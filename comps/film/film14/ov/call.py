# "Out of hours" on the second answer, drawn a third larger so a phone can read it: the filmed words themselves, lifted off the glass and set back
def big(im,s=1.34):
    x0,x1,y0,y1=1122,1470,352,442; p=im[y0:y1,x0:x1]; k=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(17,17))
    bg=cv2.GaussianBlur(cv2.morphologyEx(p,cv2.MORPH_OPEN,k),(0,0),5); tx=cv2.subtract(p,cv2.add(bg,(4,4,4,0))); ax,ay=1146-x0,411-y0
    tx=cv2.warpAffine(tx,np.float32([[s,0,ax*(1-s)],[0,s,ay*(1-s)]]),(x1-x0,y1-y0),flags=cv2.INTER_CUBIC); im=im.copy(); im[y0:y1,x0:x1]=cv2.add(bg,cv2.convertScaleAbs(tx,alpha=1.12)); return im
# a slow lean in that eases to a stop on "go". The glass itself stands still
def pre(im,u,t):
    if u>3.84: im=big(im)
    z=1+.034*float(np.sin(np.pi/2*cl(u/WT('call')['go'])))
    return cv2.warpAffine(im,np.float32([[z,0,960*(1-z)],[0,z,470*(1-z)]]),(W,H),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
