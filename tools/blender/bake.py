# Bakes the light of a room and writes what the site loads: <room>.bin.gz (geometry), <room>_l.webp (all light), <room>_s.webp (only the sun)
#   blender -b --factory-startup -P bake.py -- size samples room room ...
import sys,os,gzip,struct; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from rooms import *
A=sys.argv[sys.argv.index("--")+1:]; SIZE,SAMP=int(A[0]),int(A[1]); OUT=ROOT+"/out/"; os.makedirs(OUT,exist_ok=True); RANGE=5.0
def join(objs):
    for o in objs:
        me=o.data; good=[m for m in me.materials if m][0]; me.materials.clear(); me.materials.append(good); me.polygons.foreach_set("material_index",np.zeros(len(me.polygons),np.int32)); k=me.color_attributes.new("tint","BYTE_COLOR","CORNER"); t=o["tint"]; a=(o["tex"]*.45)+(.5 if o["kind"]==1 else 0)
        k.data.foreach_set("color",np.tile(np.array([*t,a],np.float32),len(me.loops)))
        while me.uv_layers: me.uv_layers.remove(me.uv_layers[0])
        me.uv_layers.new(name="l")
    for x in bpy.context.selected_objects: x.select_set(False)
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active=objs[0]; bpy.ops.object.join(); return bpy.context.object
def prune(o,r):
    "faces nobody can see get no light and no download"
    import bmesh; b=bmesh.new(); b.from_mesh(o.data); c=Vector(r.cam[0]); kill=[]
    for f in b.faces:
        m=f.calc_center_median(); n=f.normal
        if (m.z<-.02) or (m.z<.02 and n.z<-.5) or (n.y>.7 and m.y>.05) or (n.y>.5 and m.y<-.0 and m.y>-20 and f.calc_area()>6): kill.append(f)
        elif n.z>.7 and m.z>5.2 and f.calc_area()>.5: kill.append(f)
    bmesh.ops.delete(b,geom=kill,context="FACES"); b.to_mesh(o.data); b.free()
def pack(o,name,r,extra):
    me=o.data; me.calc_loop_triangles(); n=len(me.loops); g=lambda c,a,k,d=np.float32:(lambda z:(c.foreach_get(a,z),z)[1])(np.empty(n*k if c is not me.loop_triangles else len(c)*k,d)).reshape(-1,k)
    vi=np.empty(n,np.int32); me.loops.foreach_get("vertex_index",vi); co=np.empty(len(me.vertices)*3,np.float32); me.vertices.foreach_get("co",co); co=co.reshape(-1,3)[vi]
    nr=np.empty(n*3,np.float32); me.corner_normals.foreach_get("vector",nr); nr=nr.reshape(-1,3); uv=np.empty(n*2,np.float32); me.uv_layers["l"].data.foreach_get("uv",uv); uv=uv.reshape(-1,2); cl=np.empty(n*4,np.float32); me.color_attributes["tint"].data.foreach_get("color",cl); cl=cl.reshape(-1,4)
    tr=np.empty(len(me.loop_triangles)*3,np.int32); me.loop_triangles.foreach_get("loops",tr)
    P=np.stack([co[:,0],co[:,2],-co[:,1]],1); N=np.stack([nr[:,0],nr[:,2],-nr[:,1]],1); S=1000.0
    row=np.concatenate([np.round(P*S).astype(np.int16).view(np.uint8).reshape(n,6),np.round(N*127).astype(np.int8).view(np.uint8).reshape(n,3),np.zeros((n,1),np.uint8),np.round(np.clip(uv,0,1)*65535).astype(np.uint16).view(np.uint8).reshape(n,4),np.round(np.concatenate([np.sqrt(np.clip(cl[:,:3],0,1)),cl[:,3:]],1)*255).astype(np.uint8)],1)
    u,inv=np.unique(row,axis=0,return_inverse=True); ix=inv.reshape(-1)[tr].astype(np.uint32); p=u[:,0:6].copy().view(np.int16)
    head=json.dumps({"n":len(u),"i":len(ix),"scale":S,**extra}).encode(); head+=b" "*(-len(head)%4); ixb=ix.astype(np.uint16 if len(u)<65536 else np.uint32).tobytes()
    body=b"".join(u[:,a:b].tobytes() for a,b in((0,6),(6,10),(10,14),(14,18))); body=u[:,0:6].tobytes()+b"\0"*(-len(u)*6%4)+u[:,6:10].tobytes()+u[:,10:14].tobytes()+u[:,14:18].tobytes()+ixb
    open(OUT+name+".bin.gz","wb").write(gzip.compress(struct.pack("<I",len(head))+head+body,9)); print("GEO",name,len(u),"v",len(ix)//3,"t",flush=True)
def bake(o,img,sunonly):
    s=bpy.context.scene; s.cycles.bake_type="DIFFUSE"; b=s.render.bake; b.use_pass_direct=True; b.use_pass_indirect=not sunonly; b.use_pass_color=False; b.margin=6; b.margin_type="EXTEND"; act(o)
    for m in o.data.materials:
        n=m.node_tree.nodes; t=n.get("target") or n.new("ShaderNodeTexImage"); t.name="target"; t.image=img; t.select=True; n.active=t; n["Principled BSDF"].inputs["Metallic"].default_value=0
    u=np.empty(len(o.data.loops)*2,np.float32); o.data.uv_layers.active.data.foreach_get("uv",u); pass
    bpy.ops.object.bake(type="DIFFUSE",pass_filter={"DIRECT"} if sunonly else {"DIRECT","INDIRECT"},margin=6,margin_type="EXTEND"); a=np.empty(SIZE*SIZE*4,np.float32); img.pixels.foreach_get(a); return a.reshape(SIZE,SIZE,4)[::-1,:,:3]
for name in A[2:]:
    t=time.time(); clear(); s=gpu(SAMP); s.cycles.use_adaptive_sampling=False; r=ROOMS[name](); o=join(r.objs); prune(o,r); act(o)
    bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.uv.smart_project(angle_limit=math.radians(60),island_margin=3/SIZE,area_weight=0,correct_aspect=False,scale_to_bounds=False); bpy.ops.object.mode_set(mode="OBJECT")
    img=bpy.data.images.new("b",SIZE,SIZE,float_buffer=True,alpha=False); img.colorspace_settings.name="Non-Color"; L=bake(o,img,False); np.save(OUT+name+"_l.npy",L.astype(np.float16)); top=0
    if r.sun:
        for x in bpy.data.objects:
            if x.type=="LIGHT" and x is not r.sun: x.hide_render=True
        bpy.context.scene.world.node_tree.nodes["Background"].inputs[1].default_value=0; s.cycles.samples=max(32,SAMP//4); S=bake(o,img,True); top=float(np.percentile(S.max(2),99.9)); np.save(OUT+name+"_s.npy",(S.max(2)/max(top,1e-6)).astype(np.float16))
    p,l,f=r.cam; sd=Vector(r.sd).normalized() if r.sun else None
    pack(o,name,r,{"range":RANGE,"w":r.w,"h":r.h,"sun":r.sun and [-sd.x,-sd.z,sd.y],"sunk":r.sun and [top*c/max(r.sc) for c in r.sc],"sunc":r.sun and [r.sk/math.pi*c for c in r.sc],"cam":[[p[0],p[2],-p[1]],[l[0],l[2],-l[1]],f]})
    print("BAKED",name,round(time.time()-t,1),"s mean",round(float(L.mean()),3),"max",round(float(np.percentile(L,99.9)),2),flush=True)
