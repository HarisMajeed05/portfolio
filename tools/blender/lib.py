import bpy,sys,os,math,time,json
import numpy as np
from mathutils import Vector,Matrix
# folder with the downloaded Poly Haven assets, the font and the outputs. It is not part of the repo
ROOT=os.environ["GALLERY"].replace("\\","/")
PH=ROOT+"/ph/"; FIG=ROOT+"/fig/"
def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)
def gpu(samples=128,denoise=True):
    s=bpy.context.scene; s.render.engine="CYCLES"; p=bpy.context.preferences.addons["cycles"].preferences; p.compute_device_type="OPTIX"; p.get_devices()
    for d in p.devices: d.use=d.type=="OPTIX"
    s.cycles.device="GPU"; s.cycles.samples=samples; s.cycles.use_denoising=denoise; s.cycles.denoiser="OPENIMAGEDENOISE"; s.cycles.max_bounces=10; s.cycles.diffuse_bounces=6; s.cycles.use_adaptive_sampling=True
    return s
def link(o): bpy.context.scene.collection.objects.link(o); return o
def mean(tex):
    i=bpy.data.images.load(PH+tex+"/Diffuse.jpg",check_existing=True); i.colorspace_settings.name="sRGB"; a=np.array(i.pixels[:],np.float32).reshape(-1,4)[::97,:3]; a=np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4); return a.mean(0)
def mat(name,color=(.8,.78,.74),rough=.7,metal=0,tex=None,scale=1.0,bump=.3,coat=0,tint=None,rs=None,flat=None,keep=.35):
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; b=n["Principled BSDF"]
    b.inputs["Base Color"].default_value=(*color,1); b.inputs["Roughness"].default_value=rough; b.inputs["Metallic"].default_value=metal
    if coat: b.inputs["Coat Weight"].default_value=coat; b.inputs["Coat Roughness"].default_value=.08
    if tex:
        co=n.new("ShaderNodeNewGeometry"); mp=n.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value=(1/scale,)*3; l.new(co.outputs["Position"],mp.inputs[0])
        def im(f,cs):
            t=n.new("ShaderNodeTexImage"); t.image=bpy.data.images.load(PH+tex+"/"+f,check_existing=True); t.image.colorspace_settings.name=cs; t.projection="BOX"; t.projection_blend=.15; l.new(mp.outputs[0],t.inputs[0]); return t
        d=im("Diffuse.jpg","sRGB"); 
        if flat:
            mc=mean(tex); dv=n.new("ShaderNodeVectorMath"); dv.operation="DIVIDE"; l.new(d.outputs[0],dv.inputs[0]); dv.inputs[1].default_value=tuple(float(x) for x in mc)
            mx=n.new("ShaderNodeMix"); mx.data_type="RGBA"; mx.inputs["Factor"].default_value=keep; mx.inputs["A"].default_value=(1,1,1,1); l.new(dv.outputs[0],mx.inputs["B"])
            m2=n.new("ShaderNodeMix"); m2.data_type="RGBA"; m2.blend_type="MULTIPLY"; m2.inputs["Factor"].default_value=1; l.new(mx.outputs["Result"],m2.inputs["A"]); m2.inputs["B"].default_value=(*flat,1); l.new(m2.outputs["Result"],b.inputs["Base Color"])
        elif tint:
            mx=n.new("ShaderNodeMix"); mx.data_type="RGBA"; mx.blend_type="MULTIPLY"; mx.inputs["Factor"].default_value=1; l.new(d.outputs[0],mx.inputs["A"]); mx.inputs["B"].default_value=(*tint,1); l.new(mx.outputs["Result"],b.inputs["Base Color"])
        else: l.new(d.outputs[0],b.inputs["Base Color"])
        if bump and os.path.exists(PH+tex+"/Displacement.jpg"):
            h=im("Displacement.jpg","Non-Color"); bp=n.new("ShaderNodeBump"); bp.inputs["Strength"].default_value=bump; bp.inputs["Distance"].default_value=.02; l.new(h.outputs[0],bp.inputs["Height"]); l.new(bp.outputs[0],b.inputs["Normal"])
        if rs is None and os.path.exists(PH+tex+"/Rough.jpg"): l.new(im("Rough.jpg","Non-Color").outputs[0],b.inputs["Roughness"])
    return m
def ply(name,parts=None):
    "all parts of a figure as one object, y up turned to z up"
    vs,fs,o=[],[],0
    for f in sorted(os.listdir(FIG)):
        if not f.startswith(name+".") or not f.endswith(".ply"): continue
        part=f[len(name)+1:-4]
        if parts and part not in parts: continue
        d=open(FIG+f,"rb").read(); e=d.index(b"end_header\n")+11; h=d[:e].decode(); nv=int(h.split("element vertex ")[1].split()[0]); nf=int(h.split("element face ")[1].split()[0])
        v=np.frombuffer(d,np.float32,nv*3,e).reshape(-1,3); t=np.frombuffer(d,np.dtype([("n","u1"),("i","<i4",3)]),nf,e+nv*12)["i"]
        vs.append(np.stack([v[:,0],-v[:,2],v[:,1]],1)); fs.append(t+o); o+=nv
    me=bpy.data.meshes.new(name); me.from_pydata(np.concatenate(vs).tolist(),[],np.concatenate(fs).tolist()); me.validate(); return link(bpy.data.objects.new(name,me))
def act(o):
    for x in bpy.context.selected_objects: x.select_set(False)
    o.select_set(True); bpy.context.view_layer.objects.active=o
def mod(o,t,**k):
    m=o.modifiers.new(t,t); [setattr(m,a,b) for a,b in k.items()]; act(o); bpy.ops.object.modifier_apply(modifier=m.name)
def statue(o,voxel=.008,smooth=4,noise=.0):
    mod(o,"WELD",merge_threshold=.0002); act(o); bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode="OBJECT"); mod(o,"SUBSURF",levels=1); mod(o,"SOLIDIFY",thickness=.022,offset=-.9); mod(o,"REMESH",mode="VOXEL",voxel_size=voxel); mod(o,"SMOOTH",factor=.5,iterations=smooth)
    if noise:
        t=bpy.data.textures.new("n","CLOUDS"); t.noise_scale=.06; mod(o,"DISPLACE",texture=t,strength=noise,texture_coords="GLOBAL")
    for p in o.data.polygons: p.use_smooth=True
    return o
def box(name,x0,x1,y0,y1,z0,z1,m=None,bevel=0):
    v=[(x,y,z) for x in(x0,x1) for y in(y0,y1) for z in(z0,z1)]; f=[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]
    me=bpy.data.meshes.new(name); me.from_pydata(v,[],f); o=link(bpy.data.objects.new(name,me)); 
    if m: me.materials.append(m)
    if bevel: mod(o,"BEVEL",width=bevel,segments=3)
    return o
def cam(pos,look,fov=35,name="cam"):
    c=bpy.data.cameras.new(name); c.sensor_fit="VERTICAL"; c.angle=math.radians(fov); o=link(bpy.data.objects.new(name,c)); o.location=pos; o.rotation_euler=(Vector(look)-Vector(pos)).to_track_quat("-Z","Y").to_euler(); bpy.context.scene.camera=o; return o
def sun(dirn,strength=4,angle=1.0,color=(1,.93,.82)):
    s=bpy.data.lights.new("sun","SUN"); s.energy=strength; s.angle=math.radians(angle); s.color=color; o=link(bpy.data.objects.new("sun",s)); o.rotation_euler=Vector(dirn).to_track_quat("-Z","Y").to_euler(); return o
def world(color=(.5,.62,.85),k=1.0):
    w=bpy.data.worlds.new("w"); bpy.context.scene.world=w; w.use_nodes=True; b=w.node_tree.nodes["Background"]; b.inputs[0].default_value=(*color,1); b.inputs[1].default_value=k; return w
def shot(path,w=1280,h=720,view="AgX",look="AgX - Medium High Contrast",exp=0):
    s=bpy.context.scene; s.render.resolution_x=w; s.render.resolution_y=h; s.render.resolution_percentage=100; s.view_settings.view_transform=view
    try: s.view_settings.look=look
    except Exception as e: print("look",e)
    s.view_settings.exposure=exp; s.render.image_settings.file_format="JPEG"; s.render.image_settings.quality=90; s.render.filepath=path; t=time.time(); bpy.ops.render.render(write_still=True); print("RENDER",path,round(time.time()-t,1),"s",flush=True)
def solid(name,voxel=.006,smooth=2):
    o=ply(name); B=json.load(open(FIG+name+".bones.json")); P=lambda n:Vector((B[n][0],-B[n][2],B[n][1]))
    mod(o,"WELD",merge_threshold=.0002); act(o); bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode="OBJECT"); mod(o,"SUBSURF",levels=1); mod(o,"SOLIDIFY",thickness=.024,offset=-.9)
    parts=[o]
    for s in "LR":
        for a,b,r0,r1 in(("arm","fore",.046,.038),("fore","hand",.038,.026),("thigh","shin",.075,.052),("shin","foot",.05,.036)):
            p,q=P(a+s),P(b+s); d=q-p; bpy.ops.mesh.primitive_cone_add(vertices=24,radius1=r0,radius2=r1,depth=d.length+.03,location=(p+q)/2,rotation=d.to_track_quat("Z","Y").to_euler()); parts.append(bpy.context.object)
    p,q=P("hips"),P("neck"); d=q-p
    for a,b,r0,r1 in(("hips","chest",.11,.12),("chest","neck",.12,.055),("neck","head",.052,.05)):
        p,q=P(a),P(b); d=q-p; bpy.ops.mesh.primitive_cone_add(vertices=24,radius1=r0,radius2=r1,depth=d.length+.03,location=(p+q)/2,rotation=d.to_track_quat("Z","Y").to_euler()); parts.append(bpy.context.object)
    for x in bpy.context.selected_objects: x.select_set(False)
    for x in parts: x.select_set(True)
    bpy.context.view_layer.objects.active=o; bpy.ops.object.join(); mod(o,"REMESH",mode="VOXEL",voxel_size=voxel); mod(o,"SMOOTH",factor=.5,iterations=smooth)
    return o
def save_ply(o,path):
    act(o); bpy.ops.wm.ply_export(filepath=path,export_selected_objects=True,export_uv=False,export_normals=False,export_colors="NONE",export_triangulated_mesh=True)
def load_ply(path,name,m=None):
    bpy.ops.wm.ply_import(filepath=path); o=bpy.context.object; o.name=name; o.data.materials.clear(); m and o.data.materials.append(m); return o
