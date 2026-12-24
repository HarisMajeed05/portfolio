# Turns the stills of my small projects into one colour prints and puts all 36 on one sheet, 6 by 6. The colour is the kind of the project.
# usage: atlas.py folder-with-stills order.json kinds.txt out-folder
import sys,json,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
src,order,kf,out=sys.argv[1:5]; ids=json.load(open(order)); kinds=open(kf).read().split(); C=dict(vision=(184,84,8),language=(190,46,20),web=(168,26,44),systems=(124,24,70),games=(86,24,78)); W,H=512,384; rng=np.random.default_rng(5); sheet=Image.new("RGB",(W*6,H*6))
PAPER=np.array([226,222,211.]); LIGHT=np.array([250,236,220.])
def noise(s): n=gaussian_filter(rng.normal(size=(H,W)),s); return n/n.std()
for i,f in enumerate(ids):
    INK=np.array(C[kinds[i]],float); DEEP=INK*.62
    a=np.asarray(Image.open(f"{src}/{f}.png").convert("RGB")).astype(np.float32)
    bg=np.median(a.reshape(-1,3),0) if f.startswith("s_") else a[2,2]; d=np.abs(a-bg).max(2)>(46 if f.startswith("s_") else 14); ys,xs=np.where(d); x0,x1,y0,y1=xs.min(),xs.max()+1,ys.min(),ys.max()+1
    w,h=x1-x0,y1-y0; k=min((W-84)/w,(H-76)/h); im=Image.fromarray(a.astype(np.uint8)).crop((x0,y0,x1,y1)).resize((max(1,int(w*k)),max(1,int(h*k))),Image.LANCZOS)
    full=Image.new("RGB",(W,H),tuple(int(v) for v in bg)); full.paste(im,((W-im.width)//2,(H-im.height)//2)); g=np.asarray(full).astype(np.float32); l=(g@np.array([.4,.45,.15])); b=float(bg@np.array([.4,.45,.15])); l=np.clip((l-b)/(225-b),0,1)**.72
    tone=noise(26)*.05+noise(3)*.02+noise(.6)*.03; l=np.clip(l+tone*(1-l),0,1)[...,None]; c=np.where(l<.12,DEEP+(INK-DEEP)*(l/.12),INK+(LIGHT-INK)*((l-.12)/.88))
    y,x=np.mgrid[0:H,0:W]; e=np.minimum(np.minimum(x,W-1-x)-17,np.minimum(y,H-1-y)-15).astype(np.float32); streak=gaussian_filter(rng.normal(size=(H,W)),(1.2,14)); streak/=streak.std(); e+=noise(9)*1.3+streak*1.3; m=np.clip(e/2.5+.5,0,1)[...,None]
    p=PAPER+noise(1)[...,None]*2.2+noise(40)[...,None]*3; o=p*(1-m)+c*m; sheet.paste(Image.fromarray(np.clip(o,0,255).astype(np.uint8)),((i%6)*W,(i//6)*H))
sheet.save(f"{out}/prints.webp",quality=80,method=6); sheet.resize((1536,1152),Image.LANCZOS).save(f"{out}/prints-s.webp",quality=78,method=6); sheet.resize((1536,1152)).save(f"{src}/sheet.jpg")
