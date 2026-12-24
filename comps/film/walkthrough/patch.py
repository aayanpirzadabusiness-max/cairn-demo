"""takes ' for the CAIRN demo' off the foot of the report (the film is HTS's)"""
import cv2,json,numpy as np,glob,shutil,os
d='scr/report/'; F=sorted(glob.glob(d+'*.jpg')); m=json.load(open(d+'map.json')); os.makedirs('scr_report_orig',exist_ok=True)
L=cv2.imread(d+m[-1]+'.jpg'); g=cv2.cvtColor(L,cv2.COLOR_BGR2GRAY); r=g[1330:1395,1540:2200]; ink=r<200; xs=np.where(ink.any(0))[0]; ys=np.where(ink.any(1))[0]; print('text',xs.min()+1540,xs.max()+1540,ys.min()+1330,ys.max()+1330)
gaps=[]; c=ink.any(0); i=xs.min()
while i<xs.max():
    if not c[i]:
        j=i
        while not c[j]: j+=1
        if j-i>=7: gaps.append((i+1540,j+1540))
        i=j
    i+=1
print('word gaps',gaps); T=g[ys.min()+1330-4:ys.max()+1330+5,xs.min()+1540-4:xs.max()+1540+5]; x0=[a for a,b in gaps][2]; n=0
for f in F:
    im=cv2.imread(f); G=cv2.cvtColor(im,cv2.COLOR_BGR2GRAY); s=G[:,1500:2230]; q=cv2.matchTemplate(s,T,cv2.TM_CCOEFF_NORMED); _,v,_,(x,y)=cv2.minMaxLoc(q)
    if v>.8:
        x+=1500; dx=x0-(xs.min()+1540-4); y1=y+T.shape[0]; w=im[y:y1,x-14:x-4].reshape(-1,3).mean(0)
        shutil.copy(f,'scr_report_orig/'); im[y-2:y1+2,x+dx:x+T.shape[1]+4]=w.round(); cv2.imwrite(f,im,[1,93]); n+=1
print('patched',n,'of',len(F)); a=cv2.imread(d+m[-1]+'.jpg')[1200:1460,1450:2600]; b=cv2.imread(sorted(glob.glob('scr_report_orig/*.jpg'))[0].replace('scr_report_orig','scr/report')); cv2.imwrite('/tmp/w/crit/rep.jpg',a)
