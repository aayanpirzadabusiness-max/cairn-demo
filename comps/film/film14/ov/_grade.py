"""one look for the whole film: clean blacks, a little more depth in the lower middle, whites left alone. The software's own screens keep their colours"""
_x=np.arange(256)/255.; _y=_x**1.07; _y=_y-.013*np.exp(-(_x/.11)**2)*(_x/.11)**.5; LG=np.clip(_y*255+.5,0,255).astype(np.uint8)
def grade(im,k,u,t): return cv2.LUT(im,LG)
