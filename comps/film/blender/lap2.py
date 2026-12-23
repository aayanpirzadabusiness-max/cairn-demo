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
for l in env: l.hide_render=True
m=bpy.data.materials['leg']; [setattr(n.inputs['Emission Strength'],'default_value',.38) for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED']
area((-.15,.15,1.35),(.52,.80,.62),.35,(.78,.88,1),5.5); area((.95,.20,1.10),(.60,.85,.55),.30,(1,.10,.14),7.5); area((-.55,.25,.95),(-.05,.10,.10),.25,(.80,.90,1),.55)
render(f'/tmp/w/vid/b/{tag}-env2.exr',X,Y,40 if not TEST else 24,100 if not TEST else 40)
