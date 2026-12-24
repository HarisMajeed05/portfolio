import bmesh
# The gallery, one function per room. x goes right, y goes into the picture, z goes up, in metres.
# The back wall of every room is at y = 0 and the visitor looks from the front.
#   vis:   what the site shows (gets baked light)       block: only stops light
# Every room returns its sun and its camera, so a preview here shows what the site shows.
from lib import *
T=.5          # half a dividing wall
STONE=(.56,.5,.43); PALE=(.66,.61,.54); DARK=(.17,.165,.165); WHITE=(.74,.71,.66); STEEL=(.5,.5,.5); BLUE=(.012,.03,.42)

class Room:
    def __init__(s,w,h,sun_dir=None,sun_k=6,sun_c=(1,.91,.78),sky=((.45,.58,.88),.5),exp=0,angle=.7):
        s.w,s.h,s.objs,s.exp=w,h,[],exp; s.sun=None
        if sun_dir: s.sun=sun(sun_dir,sun_k,angle,sun_c); s.sd,s.sk,s.sc=sun_dir,sun_k,sun_c
        world(*sky); s.sky=sky
    def add(s,o,tint=STONE,tex=1.0,kind=0):
        "tint: colour. tex: how much of the concrete picture shows. kind 0 stone, 1 metal, 2 smooth"
        key=f"m{tint}{tex}{kind}"; m=bpy.data.materials.get(key)
        if not m:
            m=mat(key,tint,.35 if kind==1 else .75,1 if kind==1 else 0) if tex==0 else mat(key,tex="concrete_wall_008",scale=4,bump=.1,flat=tint,keep=.6*tex)
        o.data.materials.clear(); o.data.materials.append(m); o["tint"]=tint; o["tex"]=tex; o["kind"]=kind; s.objs.append(o); return o
    def box(s,x0,x1,y0,y1,z0,z1,tint=STONE,tex=1.0,kind=0,bevel=.012): return s.add(box("b",x0,x1,y0,y1,z0,z1,None,bevel),tint,tex,kind)
    def block(s,*a): o=box("block",*a); o.data.materials.append(mat("bl",STONE)); return o
    def cyl(s,x,y,z,r,h,tint=STONE,tex=1.0,kind=0,v=64,r2=None):
        bpy.ops.mesh.primitive_cone_add(vertices=v,radius1=r,radius2=r if r2 is None else r2,depth=h,location=(x,y,z+h/2)); o=bpy.context.object; mod(o,"BEVEL",width=min(.008,h*.2),segments=2,limit_method="ANGLE"); shade(o); return s.add(o,tint,tex,kind)
    def tube(s,pts,r,tint=STEEL,kind=1):
        c=bpy.data.curves.new("t","CURVE"); c.dimensions="3D"; c.bevel_depth=r; c.bevel_resolution=6; c.resolution_u=14; p=c.splines.new("NURBS"); p.points.add(len(pts)-1); p.use_endpoint_u=True; p.order_u=3
        for q,v in zip(p.points,pts): q.co=(*v,1)
        o=link(bpy.data.objects.new("t",c)); act(o); bpy.ops.object.convert(target="MESH"); shade(o); return s.add(o,tint,0,kind)
    def model(s,name,loc,rot=0,scale=1,tint=WHITE,kind=0,ratio=1):
        d=PH+name+"/"; bpy.ops.import_scene.gltf(filepath=d+name+".gltf"); os_=[o for o in bpy.context.selected_objects if o.type=="MESH"]
        for o in bpy.context.selected_objects:
            if o.type!="MESH": o.select_set(False)
        bpy.context.view_layer.objects.active=os_[0]
        if len(os_)>1: bpy.ops.object.join()
        o=bpy.context.object; bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM"); bpy.ops.object.transform_apply(location=True,rotation=True,scale=True); o.data.transform(Matrix.Translation(loc)@Matrix.Rotation(rot,4,"Z")@Matrix.Scale(scale,4)); 
        if ratio<1: mod(o,"DECIMATE",ratio=ratio)
        return s.add(o,tint,0,kind)
    def shell(s,left=True,right=True,ceil=True,depth=6.5,front=15,hole=None):
        "floor, back wall, half of both dividing walls and a roof. hole cuts the roof: (kind, x, y, size...)"
        w,h=s.w,s.h; s.box(-T,w+T,-front,0,-.3,0,STONE,1,0,0); s.box(-T,w+T,0,.4,0,h+(.6 if ceil else 0),bevel=0)
        if left: s.box(-T+.015,0,-depth,0,0,h+(.6 if ceil else 0))
        if right: s.box(w,w+T-.015,-depth,0,0,h+(.6 if ceil else 0))
        if ceil:
            r=s.box(0,w,-depth,0,h,h+.6)
            if hole: cut(r,hole)
            return r
def shade(o,a=.6):
    act(o); bpy.ops.object.shade_smooth_by_angle(angle=a)
def cut(o,*holes):
    for h in holes:
        if h[0]=="round": bpy.ops.mesh.primitive_cylinder_add(vertices=96,radius=h[3],depth=40,location=(h[1],h[2],0)); c=bpy.context.object
        elif h[0]=="box": c=box("c",*h[1:])
        m=o.modifiers.new("b","BOOLEAN"); m.operation="DIFFERENCE"; m.object=c; m.solver="EXACT"; act(o); bpy.ops.object.modifier_apply(modifier=m.name); bpy.data.objects.remove(c)
def letters(r,lines,x,z,size,depth=.3,lead=.92,track=.955,y=0,tint=PALE):
    f=bpy.data.fonts.load(ROOT+"/fonts/fam.ttf",check_existing=True)
    for i,t in enumerate(lines):
        c=bpy.data.curves.new("txt","FONT"); c.body=t; c.font=f; c.size=size; c.extrude=depth/2; c.bevel_depth=.012; c.bevel_resolution=1; c.resolution_u=10; c.space_character=track; o=link(bpy.data.objects.new("txt",c)); o.rotation_euler=(math.pi/2,0,0); o.location=(x,y-depth/2,z-i*size*lead); act(o); bpy.ops.object.convert(target="MESH"); bpy.ops.object.transform_apply(location=True,rotation=True,scale=True); shade(o,.5); r.add(o,tint,.5)

def hero(night=False,tall=False):
    r=Room(18,5.4,(.74,.62,-.5),7.5,(1,.86,.68),((.62,.68,.8),.62)) if not night else Room(18,5.4,None,sky=((.05,.08,.2),.28))
    w,h=(18,8.4) if not tall else (7,11.5); r.w,r.h=w,h
    r.box(-T if not tall else -6,w+T if not tall else w+6,-26,0,-.3,0,STONE,1,0,0); r.box(-T if not tall else -6,w+T if not tall else w+6,0,.5,0,h,bevel=.02)
    if tall: letters(r,["Haris","Majeed","Raja"],.72,6.35,2.28,.34)
    else: letters(r,["Haris","Majeed Raja"],4.55,2.95,2.02,.34)
    if not tall: r.box(w,w+T-.015,-6.5,0,0,h)
    if night:
        for x in ([1.6,3.4,5.2] if tall else [4.6,6.6,8.6,10.6,12.6]):
            l=bpy.data.lights.new("up","AREA"); l.energy=55; l.size=.5; l.color=(1,.78,.52); o=link(bpy.data.objects.new("up",l)); o.location=(x,-1.1,.06); o.rotation_euler=(math.radians(180-28),0,0); r.box(x-.3,x+.3,-1.2,-1.0,0,.05,DARK,0)
    r.cam=((9,-15.5,1.7),(9,0,2.05),24) if not tall else ((3.5,-19,1.8),(3.5,0,4.0),30); return r
def me():
    r=Room(11,5.0,(.34,.5,-.8),7,(1,.89,.74),((.55,.64,.88),1.0)); r.shell(hole=None)
    roof=r.objs[-1]
    cut(roof,*[("box",.5+i*.7,.86+i*.7,-5.8,-1.2,4,7) for i in range(5)])
    r.box(6.15,8.75,-.1,0,.95,4.35,WHITE,0,2,.004)      # panel behind the photo
    r.box(1.2,3.6,-3.1,-2.55,.38,.46); r.box(1.45,1.6,-3.05,-2.6,0,.38); r.box(3.2,3.35,-3.05,-2.6,0,.38)
    r.cam=((5.5,-11.8,1.65),(5.5,0,2.35),24); return r
def table():
    r=Room(12,5.2,(-.2,.36,-.9),9,(1,.95,.86),((.55,.66,.92),1.1)); r.shell(hole=("round",8.2,-4.25,1.55))
    x,y=7.4,-2.6
    r.box(x-.95,x+.95,y-.43,y+.43,.84,.9,WHITE,.3,2,.01); r.box(x-.8,x-.62,y-.36,y+.36,0,.84); r.box(x+.62,x+.8,y-.36,y+.36,0,.84)
    r.model("tea_set_01",(x+.62,y-.1,.9),.4,1,WHITE,2,.5)
    for i,(a,b) in enumerate([(x-1.9,y-.6),(x+1.75,y-.75)]): r.cyl(a,b,0,.2,.45,PALE,.6)
    r.cam=((6.2,-10.6,2.3),(6.2,0,1.75),24); return r
def sink():
    r=Room(12,5.0,(.9,.2,-.3),9,(1,.93,.82),((.55,.66,.92),.95)); r.shell()
    lw=r.objs[2]; cut(lw,("box",-2,1,-5.1,-2.3,1.55,3.95)); X,Y=4.3,-2.8    # counter as in the old scene: x -1.5..1.5, z .27...92 with a basin
    c=r.box(X-1.6,X+1.6,Y-.92,Y-.27,.84,.92,WHITE,.3,2,.008); cut(c,("box",X-.29,X+.29,Y-.74,Y-.36,0,2)); r.box(X-1.5,X-.34,Y-.86,Y-.3,0,.84); r.box(X+.34,X+1.5,Y-.86,Y-.3,0,.84)
    b=r.box(X-.31,X+.31,Y-.76,Y-.34,.66,.90,STEEL,0,1,0); cut(b,("box",X-.285,X+.285,Y-.735,Y-.365,.675,2))
    r.tube([(X-.24,Y-.84,.9),(X-.24,Y-.84,1.1),(X-.24,Y-.84,1.27),(X-.2,Y-.8,1.325),(X-.08,Y-.7,1.325),(X,Y-.635,1.29),(X,Y-.635,1.2)],.014); r.cyl(X-.24,Y-.84,.92,.027,.05,STEEL,0,1)
    r.box(X+.86,X+.99,Y-.66,Y-.53,.92,.945,DARK,0,2,.01)                                             # the whole computer
    r.box(X-2.6,X+1.9,-.42,0,2.25,2.33); 
    for i,(a,s) in enumerate([(-2.1,1.1),(-1.6,.8),(-.9,1.25),(.95,1),(1.5,.85)]): r.model("pot_enamel_01",(X+a,-.21,2.33),i*1.3,s,WHITE,2,.35)
    r.cam=((6.1,-10.4,1.75),(6.1,0,1.8),23); return r
def pitch():
    r=Room(15,5.6,(.5,.72,-.62),7.5,(1,.9,.76),((.5,.62,.9),.65)); r.shell(ceil=False)
    r.box(3.6,14.2,-7.4,-.9,0,.5,PALE,.7); r.box(3.75,14.05,-7.25,-1.05,.5,.56,WHITE,.2,2,.004)
    r.cam=((6.9,-13.2,5.6),(6.9,-2.6,1.2),28); return r
def mat_():
    r=Room(13,5.4,(-.5,.82,-.42),9,(1,.78,.52),((.5,.56,.85),.42)); r.shell(ceil=False)
    r.box(1.3,8.9,-5.6,-.5,0,.05,DARK,.5,0,.01)
    r.cam=((6.4,-10.8,1.15),(6.4,0,1.75),23); return r
def bust():
    r=Room(11,5.6,(.86,.42,-.3),8.5,(1,.62,.34),((.42,.46,.85),.42)); r.shell(ceil=False)
    bpy.ops.mesh.primitive_cylinder_add(vertices=128,radius=2.5,depth=5.6,location=(7.2,.55,2.8),end_fill_type="NOTHING"); a=bpy.context.object
    cut(r.objs[1],("round",7.2,.55,2.5)); act(a)
    # only the half behind the wall is a niche, the front half would hide the head
    bm=bmesh.new(); bm.from_mesh(a.data); bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=(0,-a.location.y,0),plane_no=(0,-1,0),clear_outer=True); [f.normal_flip() for f in bm.faces]; bm.to_mesh(a.data); bm.free(); shade(a); r.add(a,STONE,1)
    r.box(4.4,10,.02,3.3,-.3,0,STONE,1,0,0); bw=r.block(3,11,3.4,3.8,0,6); r.cyl(7.2,-.5,0,.72,.8,PALE,.8,0,96)
    r.cam=((5.5,-10.6,1.55),(5.5,0,2.2),24.5); return r
def rice():
    r=Room(13,6.0,None,sky=((.12,.16,.36),.42)); r.shell(hole=("box",4.9,12.3,-3.5,-3.25,5,8))
    l=bpy.data.lights.new("slot","AREA"); l.shape="RECTANGLE"; l.size=7.2; l.size_y=.2; l.energy=620; l.color=(1,.8,.58); o=link(bpy.data.objects.new("slot",l)); o.location=(8.6,-3.38,6.55)
    for i in range(5): x=5.35+i*1.5; t=r.box(x-.62,x+.62,-4.1,-2.6,0,.42,PALE,.8); cut(t,("box",x-.55,x+.55,-4.03,-2.67,.1,2))
    r.cam=((6.4,-11.6,2.2),(6.4,0,2.35),27); return r
def cell():
    "the story room: one plinth in one patch of sun. Thirty models take turns on it"
    r=Room(13,5.4,(-.42,.5,-.9),8.5,(1,.9,.74),((.55,.64,.88),1.0)); r.shell(hole=("box",5.2,12.4,-7.4,-2.9,4,8))
    r.box(5.0,9.0,-3.9,-1.5,0,.5,PALE,.8,0,.014); r.box(4.7,9.3,-4.2,-1.2,0,.08,PALE,.8,0,.01); r.box(1.1,3.3,-1.0,-.45,.36,.45); r.box(1.35,1.5,-.95,-.5,0,.36); r.box(2.9,3.05,-.95,-.5,0,.36)
    r.cam=((6.5,-11.2,1.9),(6.5,0,1.9),24); return r
def wall():
    r=Room(27,5.6,None,sky=((.1,.14,.34),.4)); r.shell(front=14); bpy.data.objects.remove(r.objs.pop())
    r.box(0,27,-6.5,-2.2,5.6,6.2); r.box(0,27,-1.9,0,5.6,6.2); r.block(0,27,-2.3,-1.8,6.4,6.6)
    l=bpy.data.lights.new("cove","AREA"); l.shape="RECTANGLE"; l.size=26.6; l.size_y=.2; l.energy=1500; l.color=(1,.84,.64); o=link(bpy.data.objects.new("cove",l)); o.location=(13.5,-2.05,6.1); o.rotation_euler=(math.radians(18),0,0)
    r.cam=((6,-9.8,1.8),(6,0,2.35),29); return r
ROOMS={"hero":hero,"herom":lambda:hero(False,True),"me":me,"table":table,"sink":sink,"pitch":pitch,"mat":mat_,"bust":bust,"rice":rice,"cell":cell,"wall":wall,"night":lambda:hero(True),"nightm":lambda:hero(True,True)}
