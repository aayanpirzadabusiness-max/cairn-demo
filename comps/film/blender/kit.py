"""Blender parts for the HTS film and stills: unbranded laptop, tablet and phone, the lorry tyre, a workshop bench. Metres."""
import bpy, bmesh, math, numpy as np, os, sys, time
from mathutils import Vector, Matrix
C=bpy.context
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.device='CPU'; s.cycles.use_denoising=True; s.cycles.denoiser='OPENIMAGEDENOISE'; s.cycles.sample_clamp_indirect=6; s.cycles.max_bounces=6; s.cycles.diffuse_bounces=3; s.cycles.glossy_bounces=4; s.cycles.transmission_bounces=4; s.cycles.caustics_reflective=False; s.cycles.caustics_refractive=False; s.view_settings.view_transform='Raw'; s.render.threads_mode='FIXED'; s.render.threads=2
    w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True; bg=[n for n in w.node_tree.nodes if n.type=='BACKGROUND']; bg=bg[0] if bg else None
    if bg: bg.inputs[0].default_value=(0,0,0,1); bg.inputs[1].default_value=0
    return s
def mat(name,base=(.02,.02,.02),metal=0,rough=.5,coat=0,spec=.5,emit=None,estr=0,bump=None,rnoise=None,alpha=None):
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree; b=[n for n in nt.nodes if n.type=='BSDF_PRINCIPLED'][0]; I=b.inputs
    I['Base Color'].default_value=(*base,1); I['Metallic'].default_value=metal; I['Roughness'].default_value=rough; I['Coat Weight'].default_value=coat; I['Coat Roughness'].default_value=.05; I['Specular IOR Level'].default_value=spec
    if emit: I['Emission Color'].default_value=(*emit,1); I['Emission Strength'].default_value=estr
    if bump or rnoise:
        tc=nt.nodes.new('ShaderNodeTexCoord')
        if bump:
            n=nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=bump[0]; n.inputs['Detail'].default_value=8; bp=nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=bump[1]; bp.inputs['Distance'].default_value=bump[2]; nt.links.new(tc.outputs['Object'],n.inputs['Vector']); nt.links.new(n.outputs[0],bp.inputs['Height']); nt.links.new(bp.outputs[0],I['Normal'])
        if rnoise:
            n=nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=rnoise[0]; n.inputs['Detail'].default_value=10; n.inputs['Roughness'].default_value=.62; r=nt.nodes.new('ShaderNodeMapRange'); r.inputs[1].default_value=.3; r.inputs[2].default_value=.7; r.inputs[3].default_value=rnoise[1]; r.inputs[4].default_value=rnoise[2]; nt.links.new(tc.outputs['Object'],n.inputs['Vector']); nt.links.new(n.outputs[0],r.inputs[0]); nt.links.new(r.outputs[0],I['Roughness'])
    return m
def obj(name,me,m=None,par=None,loc=(0,0,0)):
    o=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(o); o.location=loc
    if m: o.data.materials.append(m)
    if par: o.parent=par
    return o
def rrect(w,d,r,n=10):
    P=[]
    for cx,cy,a0 in((w/2-r,d/2-r,0),(-w/2+r,d/2-r,90),(-w/2+r,-d/2+r,180),(w/2-r,-d/2+r,270)):
        for i in range(n+1): a=math.radians(a0+90*i/n); P.append((cx+r*math.cos(a),cy+r*math.sin(a)))
    return P
def slab(name,w,d,h,r,bev,m,par=None,loc=(0,0,0),n=10,seg=3):
    bm=bmesh.new(); vs=[bm.verts.new((x,y,0)) for x,y in rrect(w,d,r,n)]; f=bm.faces.new(vs); q=bmesh.ops.extrude_face_region(bm,geom=[f]); up=[v for v in q['geom'] if isinstance(v,bmesh.types.BMVert)]; bmesh.ops.translate(bm,verts=up,vec=(0,0,h)); bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    if bev:
        E=[e for e in bm.edges if abs(e.verts[0].co.z-e.verts[1].co.z)<1e-7]; bmesh.ops.bevel(bm,geom=E,offset=bev,segments=seg,profile=.6,affect='EDGES')
    me=bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth=True
    o=obj(name,me,m,par,loc); md=o.modifiers.new('wn','WEIGHTED_NORMAL'); md.keep_sharp=True; return o
def quad(name,w,d,m,par=None,loc=(0,0,0)):
    me=bpy.data.meshes.new(name); me.from_pydata([(-w/2,-d/2,0),(w/2,-d/2,0),(w/2,d/2,0),(-w/2,d/2,0)],[],[(0,1,2,3)]); me.uv_layers.new(name='uv'); 
    for i,uv in enumerate(((0,0),(1,0),(1,1),(0,1))): me.uv_layers[0].data[i].uv=uv
    return obj(name,me,m,par,loc)
def face(name,w,d,r,m,par=None,loc=(0,0,0),n=12):
    P=rrect(w,d,r,n); me=bpy.data.meshes.new(name); me.from_pydata([(x,y,0) for x,y in P],[],[tuple(range(len(P)))]); uv=me.uv_layers.new(name='uv')
    for i,(x,y) in enumerate(P): uv.data[i].uv=(x/w+.5,y/d+.5)
    return obj(name,me,m,par,loc)
def empty(name,loc=(0,0,0),rot=(0,0,0),par=None):
    o=bpy.data.objects.new(name,None); bpy.context.scene.collection.objects.link(o); o.location=loc; o.rotation_euler=rot; o.parent=par; return o
def text(s,size,m,par,loc,align='CENTER',font=None,rot=(0,0,0)):
    c=bpy.data.curves.new('t','FONT'); c.body=s; c.size=size; c.align_x=align; c.align_y='CENTER'; c.resolution_u=3
    if font: c.font=font
    o=bpy.data.objects.new('t',c); bpy.context.scene.collection.objects.link(o); o.data.materials.append(m); o.parent=par; o.location=loc; o.rotation_euler=rot; return o
def area(loc,look,size,col,power,shape='RECTANGLE',sy=None,cam=False,spread=180):
    l=bpy.data.lights.new('a','AREA'); l.shape=shape; l.size=size; l.size_y=sy or size; l.color=col; l.energy=power; l.spread=math.radians(spread); o=bpy.data.objects.new('a',l); bpy.context.scene.collection.objects.link(o); o.location=loc; o.rotation_euler=(Vector(look)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); o.visible_camera=cam; return o
def camera(loc,look,lens,sw,fstop=None,focus=None,roll=0):
    s=bpy.context.scene; c=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',c); s.collection.objects.link(o); s.camera=o; c.lens=lens; c.sensor_fit='HORIZONTAL'; c.sensor_width=sw; o.location=loc; q=(Vector(look)-Vector(loc)).to_track_quat('-Z','Y'); o.rotation_euler=(q.to_matrix()@Matrix.Rotation(roll,3,'Z')).to_euler(); c.clip_start=.01
    if fstop: c.dof.use_dof=True; c.dof.aperture_fstop=fstop; c.dof.focus_distance=(Vector(focus or look)-Vector(loc)).length
    return o
RUB=None
def tyre(kind,par=None,loc=(0,0,0),rot=(0,0,0),R=.538,w=.315,rim=True):
    global RUB
    d=np.load(f'/tmp/w/veh/{kind}.npz'); e=empty('tyre',loc,rot,par)
    M={'rubber':mat('rub',(.017,.017,.018),0,.72,spec=.35,bump=(260,.25,.0006))}
    for k in [k[:-2] for k in d.files if k.endswith('_v')]:
        V=d[k+'_v'].astype(np.float32)*np.array([R,w/2,R],np.float32); F=d[k+'_f'].astype(np.int32); N=d[k+'_n'].astype(np.float32); N=N/127 if np.abs(N).max()>2 else N; N=N/np.array([R,w/2,R]); N/=np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-6)
        me=bpy.data.meshes.new(k); me.vertices.add(len(V)); me.vertices.foreach_set('co',V.ravel()); me.loops.add(len(F)*3); me.loops.foreach_set('vertex_index',F.ravel()); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start',np.arange(0,len(F)*3,3)); me.update(calc_edges=True); me.polygons.foreach_set('use_smooth',np.ones(len(F),bool)); me.normals_split_custom_set_from_vertices(N.tolist())
        rub=any(x in k.lower() for x in('rub','tyre','tread','side')); m=M['rubber'] if rub else mat(k,(.30,.31,.32) if 'nut' not in k else (.5,.5,.5),1,.38); obj('ty_'+k,me,m,e)
    return e
ROWS=[(.52,[('esc',1.0)]+[(f'F{i}',1) for i in range(1,13)]+[('',1.0)]),(1,[(c,1) for c in '`1234567890-=']+[('del',1.0)]),(1,[('tab',1.5)]+[(c,1) for c in 'QWERTYUIOP[]']+[('\\',.5+.0)]),(1,[('caps',1.75)]+[(c,1) for c in "ASDFGHJKL;'"]+[('enter',1.25)]),(1,[('shift',2.2)]+[(c,1) for c in 'ZXCVBNM,./']+[('shift',1.8)]),(1,[('fn',1),('ctrl',1),('alt',1),('win',1.2),('',5.3),('alt',1.2),('ctrl',1),('<',.8),('v',.8),('>',.7)])]
def laptop(open_deg=106,font=None):
    root=empty('laptop'); W,D=.314,.2215; al=mat('alu',(.105,.110,.118),1,.36,bump=(900,.06,.0001)); kb=mat('key',(.010,.010,.011),0,.46,spec=.45); well=mat('well',(.006,.006,.007),0,.6); leg=mat('leg',(.5,.5,.5),0,.6,emit=(.80,.88,1),estr=.055); gl=mat('glass',(.0015,.0015,.002),0,.045,spec=.5); pad=mat('pad',(.085,.090,.097),1,.27)
    slab('base',W,D,.0115,.011,.0022,al,root,(0,0,0),12,4); top=.0115
    kw,kd=.2745,.1085; ky=.036; slab('well',kw+.004,kd+.004,.0006,.004,0,well,root,(0,ky,top-.0004)); u=kw/14.0; y=ky+kd/2; rh=kd/5.55
    for hh,row in ROWS:
        h=rh*hh if hh==1 else rh*.55; tot=sum(x for _,x in row); k=14.0/tot; x=-kw/2
        for s,wd in row:
            wd*=k; ww=wd*u-.0022; slab('k',ww,h-.0022,.0011,.0017,.0004,kb,root,(x+wd*u/2,y-h/2,top+.0002),5,2)
            if s: text(s if len(s)>1 else s.upper(),.0031 if len(s)>1 else .0052,leg,root,(x+wd*u/2,y-h/2,top+.00136),font=font)
            x+=wd*u
        y-=h
    slab('pad',.128,.0745,.0004,.005,.0001,pad,root,(0,-.0665,top-.00012))
    # speaker dots each side of the keys
    hinge=empty('hinge',(0,D/2-.004,top-.001),(math.radians(open_deg-90),0,0),root) # lid stands up along local z
    lid=empty('lid',(0,0,0),(math.radians(90),0,0),hinge) # local x right, y up the lid, z toward the viewer
    LH=.2165; slab('lidback',W,LH,.0048,.011,.0014,al,lid,(0,LH/2+.002,-.0048),12,3); face('lidglass',W-.0022,LH-.0022,.0100,gl,lid,(0,LH/2+.002,.00006))
    SW,SH=.3015,.3015*.625; sc=empty('screen',(0,LH/2+.002+.0025,.00012),(0,0,0),lid); return root,sc,SW,SH
def corners(sc,w,h,s=None):
    from bpy_extras.object_utils import world_to_camera_view as wc
    s=bpy.context.scene; bpy.context.view_layer.update(); X,Y=s.render.resolution_x,s.render.resolution_y; o=[]
    for x,y in((-w/2,h/2),(w/2,h/2),(w/2,-h/2),(-w/2,-h/2)): v=wc(s,s.camera,sc.matrix_world@Vector((x,y,0))); o.append([v.x*X,(1-v.y)*Y])
    return o
def render(path,x,y,spp,pct=100):
    s=bpy.context.scene; r=s.render; r.resolution_x,r.resolution_y,r.resolution_percentage=x,y,pct; s.cycles.samples=spp; i=r.image_settings
    try: i.media_type='IMAGE'
    except Exception: pass
    i.file_format='OPEN_EXR'; i.color_depth='16'; i.color_mode='RGB'; i.exr_codec='ZIP'; r.filepath=path; t=time.time(); bpy.ops.render.render(write_still=True); print('RENDER',os.path.basename(path),round(time.time()-t,1),'s',flush=True)
