# Two small geometry files for the site: the marble bust cut into real slabs, and football players in seven poses.
import os,json,gzip,struct,sys,numpy as np,trimesh
G=os.environ["GALLERY"]+"/"; OUT=sys.argv[1]+"/"
def write(name,parts,S):
    v0=0; P=[];N=[];K=[];I=[]; hp=[]
    for p,n,k,f in parts:
        row=np.concatenate([np.round(p*S).astype(np.int16).view(np.uint8).reshape(len(p),6),np.round(n*127).astype(np.int8).view(np.uint8).reshape(len(p),3),k.astype(np.uint8).reshape(-1,1)],1); u,inv=np.unique(row,axis=0,return_inverse=True); ix=inv.reshape(-1)[f.reshape(-1)]; hp.append([v0,len(u),sum(len(i) for i in I),len(ix)]); P.append(u[:,:6]); N.append(u[:,6:10]); I.append(ix.astype(np.uint32)); v0+=len(u)
    P,N,I=np.concatenate(P),np.concatenate(N),np.concatenate(I); h=json.dumps({"n":len(P),"i":len(I),"scale":S,"parts":hp}).encode(); h+=b" "*(-len(h)%4); b=struct.pack("<I",len(h))+h+P.tobytes()+b"\0"*(-len(P)*6%4)+N.tobytes()+I.astype(np.uint32).tobytes(); open(OUT+name+".bin.gz","wb").write(gzip.compress(b,9)); print(name,len(P),"v",len(I)//3,"t",os.path.getsize(OUT+name+".bin.gz")//1024,"KB")
yup=lambda a:np.stack([a[:,0],a[:,2],-a[:,1]],1)
# bust: slabs of 3.6 mm with 1.2 mm of air, on a head of 51 cm. The site shows it 4.6 times larger
m=trimesh.load(G+"solid/bust.ply",process=True); TH,GAP=.0036,.0012; lo,hi=m.bounds[:,2]; hs=lo+(np.arange(int((hi-lo)/(TH+GAP)))+.5)*(TH+GAP); ps,ns,ks,fs=[],[],[],[]; o=0
for j,(h,s) in enumerate(zip(hs,m.section_multiplane([0,0,0],[0,0,1],hs))):
    if s is None: continue
    M=s.metadata.get("to_3D",np.eye(4))
    for q in s.polygons_full:
        q=q.buffer(.0006).buffer(-.0006).simplify(.00022)
        for g in (q.geoms if hasattr(q,"geoms") else [q]):
            if g.is_empty or g.area<4e-6: continue
            e=trimesh.creation.extrude_polygon(g,TH); e.apply_translation([0,0,-TH/2]); e.apply_transform(M); e.merge_vertices(); e=trimesh.graph.smooth_shade(e,angle=.6); ps.append(np.asarray(e.vertices)); ns.append(np.asarray(e.vertex_normals)); ks.append(np.full(len(e.vertices),j)); fs.append(np.asarray(e.faces)+o); o+=len(e.vertices)
p,n=np.concatenate(ps),np.concatenate(ns)
# the edges of the slabs take the direction of the real skin, so the face can be read. The length of a normal says how much sky it sees
from scipy.ndimage import gaussian_filter,map_coordinates
near,_,tri=trimesh.proximity.closest_point(m,p); bary=trimesh.triangles.points_to_barycentric(m.triangles[tri],near); skin=(m.vertex_normals[m.faces[tri]]*bary[...,None]).sum(1); skin/=np.linalg.norm(skin,axis=1,keepdims=True)
v=m.voxelized(.002).fill(); g=np.pad(v.matrix.astype(np.float32),20); at=lambda q:(trimesh.transform_points(q,np.linalg.inv(v.transform))+20).T; ao=np.ones(len(p))
for sg in (.003,.007,.016): ao*=1-np.clip(map_coordinates(gaussian_filter(g,sg/.002),at(near+skin*sg*1.1),order=1)*2.1,0,.8)
ao=np.clip(ao/np.percentile(ao,92),.12,1); print("ao",np.percentile(ao,[5,25,50,75,95]).round(2)); wall=np.abs(n[:,2])<.7; n=np.where(wall[:,None],skin,n)*(np.where(wall,ao,ao*.6))[:,None]
write("head",[(yup(p),yup(n),np.concatenate(ks),np.concatenate(fs))],50000)
crew=[]
for f in ["p_r0","p_r1","p_r2","p_r3","p_r4","p_r5","p_idle"]:
    e=trimesh.load(G+f"solid/low_{f}.ply",process=True); p=np.asarray(e.vertices); c=(p[:,:2].min(0)+p[:,:2].max(0))/2; p=p-np.array([c[0],c[1],p[:,2].min()]); crew.append((yup(p),yup(np.asarray(e.vertex_normals)),np.zeros(len(p)),np.asarray(e.faces)))
write("crew",crew,8000)
