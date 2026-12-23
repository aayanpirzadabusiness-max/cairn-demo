import sys; sys.path.insert(0,'/tmp/w/vid/b'); from kit import *; import json
TEST='test' in sys.argv; WIDE='wide' in sys.argv; tag='w' if WIDE else 'v'; s=reset()
try: F=bpy.data.fonts.load('/usr/share/fonts/opentype/inter/Inter-Medium.otf')
except Exception as e: F=None; print(e)
root,sc,SW,SH=laptop(107,F); root.rotation_euler=(0,0,math.radians(-9))
desk=mat('desk',(.020,.019,.018),0,.34,spec=.5,bump=(38,.10,.0012),rnoise=(9,.20,.52)); quad('desk',5,3,desk,None,(0,.3,-.0005))
wall=mat('wall',(.16,.155,.15),0,.8,bump=(6,.35,.02)); w=quad('wall',7,4,wall,None,(0,2.1,1.2)); w.rotation_euler=(math.radians(90),0,0)
tyre('t-drive',None,(.52,.95,.50),(0,0,math.radians(58))); tyre('t-steer',None,(-.75,1.35,.42),(0,0,math.radians(-28)))
env=[area((-.35,1.55,.95),(-.1,2.1,.95),.9,(1,.045,.075),15,sy=.5),area((1.3,1.75,1.0),(.45,.7,.5),.7,(1,.05,.085),15),area((-1.5,-.2,1.9),(0,.05,.05),1.1,(.66,.80,1),1.9),area((.9,-.9,1.4),(0,0,0),.8,(1,.86,.72),.5)]
if WIDE: camera((-.30,-.98,.40),(.02,.05,.115),50,36,4.0,(0,.09,.12))
else: camera((-.235,-.80,.405),(.002,.03,.092),56,24,4.5,(0,.09,.12))
X,Y=(1920,1080) if WIDE else (1080,1920); s.render.resolution_x,s.render.resolution_y=X,Y; json.dump({'q':corners(sc,SW,SH),'size':[X,Y]},open(f'/tmp/w/vid/b/lap-{tag}.json','w'))
gx,gy=(4,3); cells=[]
em=mat('cell',(0,0,0),emit=(1,1,1),estr=6.0)
for j in range(gy):
    for i in range(gx):
        c=quad(f'c{j}{i}',SW/gx,SH/gy,em,sc,((i+.5)/gx*SW-SW/2,SH/2-(j+.5)/gy*SH,.00005)); c.visible_camera=False; c.hide_render=True; cells.append(c)
if TEST:
    render(f'/tmp/w/vid/b/{tag}-env-t.exr',X,Y,48,40)
    for l in env: l.hide_render=True
    for c in cells: c.hide_render=False
    render(f'/tmp/w/vid/b/{tag}-all-t.exr',X,Y,48,40)
else:
    # the room and an all-white screen at full size; each patch of the screen small, as a share of the white one
    render(f'/tmp/w/vid/b/{tag}-env.exr',X,Y,56)
    for l in env: l.hide_render=True
    for c in cells: c.hide_render=False
    render(f'/tmp/w/vid/b/{tag}-all.exr',X,Y,48)
    for c in cells: c.hide_render=True
    for k,c in enumerate(cells):
        c.hide_render=False; render(f'/tmp/w/vid/b/{tag}-c{k:02d}.exr',X,Y,64,25); c.hide_render=True
