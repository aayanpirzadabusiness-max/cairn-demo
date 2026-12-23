"""Trace HTS's own logo artwork (1052 px) into vectors: one dark/white layer and one pink-red layer."""
import numpy as np, cv2, potrace
from PIL import Image
im=np.array(Image.open('/tmp/w/vid/o-hts-logo-colour.png').convert('RGBA')).astype(np.float32); H,W=im.shape[:2]; a=im[...,3]/255
red=((im[...,0]-im[...,1])>60).astype(np.float32); red=cv2.dilate(red,np.ones((3,3)))
K=8
def path(m):
    u=cv2.resize(m,(W*K,H*K),interpolation=cv2.INTER_CUBIC); u=cv2.GaussianBlur(u,(0,0),1.6); pl=potrace.Bitmap(u<=.5).trace(turdsize=30,alphamax=1.0,opttolerance=.35); o=''
    P=lambda q:f'{q.x/K:.2f} {q.y/K:.2f}'
    for c in pl:
        o+=f'M{P(c.start_point)}'
        for s in c.segments: o+=(f'L{P(s.c)}L{P(s.end_point)}' if s.is_corner else f'C{P(s.c1)} {P(s.c2)} {P(s.end_point)}')
        o+='Z'
    return o
ink,pink=path(a*(1-red)),path(a*red); print(len(ink),len(pink))
def svg(c1,c2): return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}"><path fill="{c1}" fill-rule="evenodd" d="{ink}"/><path fill="{c2}" fill-rule="evenodd" d="{pink}"/></svg>'
open('logo-rev.svg','w').write(svg('#fff','#ED1651')); open('logo-dark.svg','w').write(svg('#383839','#ED1651')); open('logo-white.svg','w').write(svg('#fff','#fff'))
# the three letters alone, for the big ghost word
let=path(a*(1-red)*np.where((np.arange(W)>184)&(np.arange(W)<815),1,0)[None]); open('letters.svg','w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="188 35 620 156"><path fill="#fff" fill-rule="evenodd" d="{let}"/></svg>')
