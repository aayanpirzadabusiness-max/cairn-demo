import sys; sys.path.insert(0,'/tmp/w/vid/b'); from kit import *
MODE=sys.argv[1]; TEST='test' in sys.argv; s=reset(); V='/tmp/w/vid/'
def screenmat(img,strn):
    m=bpy.data.materials.new('scr'); m.use_nodes=True; nt=m.node_tree; nt.nodes.clear(); o=nt.nodes.new('ShaderNodeOutputMaterial'); e=nt.nodes.new('ShaderNodeEmission'); t=nt.nodes.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(img); t.interpolation='Cubic'; e.inputs[1].default_value=strn; nt.links.new(t.outputs[0],e.inputs[0]); g=nt.nodes.new('ShaderNodeBsdfGlossy'); g.inputs['Roughness'].default_value=.06; g.inputs[0].default_value=(.03,.03,.03,1); a=nt.nodes.new('ShaderNodeAddShader'); nt.links.new(e.outputs[0],a.inputs[0]); nt.links.new(g.outputs[0],a.inputs[1]); nt.links.new(a.outputs[0],o.inputs[0]); return m
def device(name,w,h,bz,r,ri,th,img,strn,metal):
    root=empty(name); body=mat(name+'m',metal,1,.30); gl=mat(name+'g',(.0015,.0015,.002),0,.05); slab(name+'b',w,h,th,r,.0011,body,root,(0,0,-th),14,4); face(name+'f',w-.0018,h-.0018,r-.0009,gl,root,(0,0,.00005),14); face(name+'s',w-2*bz,h-2*bz,ri,screenmat(img,strn),root,(0,0,.00012),14); return root
def stand(o,x,y,z,lean,yaw,h):
    """stands on its lower edge, leaning back by `lean`, turned by `yaw`"""
    p=empty('st',(x,y,z),(0,0,math.radians(yaw))); q=empty('st2',(0,0,0),(math.radians(90-lean),0,0),p); o.parent=q; o.location=(0,h/2,0); return p
floor=mat('floor',(.055,.054,.053),0,.62,spec=.4,bump=(60,.35,.0022),rnoise=(14,.48,.80)); quad('floor',8,8,floor); wall=mat('wall',(.10,.098,.095),0,.85,bump=(5,.4,.03)); w=quad('wall',10,6,wall,None,(0,3.2,2)); w.rotation_euler=(math.radians(90),0,0)
TW,TH=.281,.1802; tab=device('tab',TW,TH,.0049,.0092,.0046,.0056,V+'out/hi/wide.jpg',1.25,(.30,.31,.33)); PW,PH=.0742,.1546; 
if MODE=='tall':
    # the tablet on the workshop floor, leaning on the tread of a lorry tyre
    tyre('t-drive',None,(.015,.655,.538),(math.radians(37),0,math.radians(90))); tyre('t-steer',None,(-.95,1.75,.538),(0,math.radians(20),math.radians(52))); stand(tab,0,.045,.0055,15,-7,TH)
    area((-1.15,.50,.80),(0,.25,.35),.55,(1,.035,.10),21,sy=1.0); area((.95,.75,.95),(.05,.2,.3),.45,(1,.05,.12),15,sy=.9); area((-.55,-.10,1.25),(.0,.40,.45),.30,(.80,.90,1),12); area((.55,-.25,1.0),(.15,.35,.35),.25,(.80,.90,1),2.2); area((-.25,-.75,1.75),(0,.2,.18),.8,(.74,.86,1),9); area((0,2.6,1.9),(0,3.2,1.4),1.6,(1,.05,.11),8,sy=.6); area((.55,-.9,.35),(0,.1,.1),.5,(1,.90,.80),.9)
    camera((.050,-.93,.205),(.004,.05,.158),70,24,5.0,(0,.05,.1)); X,Y=1620,2025
else:
    # wide, with room for words on the left
    tyre('t-drive',None,(.22,.655,.538),(math.radians(37),0,math.radians(90))); tyre('t-drive',None,(-.52,1.55,.538),(math.radians(10),0,math.radians(66))); stand(tab,.158,.045,.0055,15,-9,TH); pho=device('pho',PW,PH,.0021,.0118,.0100,.0074,V+'set/phone4.png',1.25,(.22,.225,.24)); stand(pho,-.022,-.030,.0074,13,14,PH)
    area((-.95,.42,.80),(.2,.25,.35),.55,(1,.035,.10),21,sy=1.0); area((1.25,.75,.95),(.35,.2,.3),.45,(1,.05,.12),15,sy=.9); area((-.25,-.10,1.25),(.3,.40,.45),.30,(.80,.90,1),12); area((-.9,.6,1.4),(-.5,1.3,.5),.4,(.80,.90,1),5); area((-.05,-.75,1.75),(.2,.2,.18),.8,(.74,.86,1),9); area((-.4,2.6,1.7),(-.4,3.2,1.2),1.8,(1,.05,.11),9,sy=.6); area((.75,-.9,.35),(.2,.1,.1),.5,(1,.90,.80),.9)
    camera((-.02,-1.02,.215),(-.02,.05,.118),50,36,5.0,(.2,.045,.1)); X,Y=2400,1050
if TEST: render(f'{V}b/hero-{MODE}-t.exr',X,Y,40,34)
else: render(f'{V}b/hero-{MODE}.exr',X,Y,56)
