# turns the baked numbers into small pictures: square root of light / range, 8 bit, with a little noise against banding
import sys,os,numpy as np
from PIL import Image
from scipy.ndimage import median_filter
import pyoidn  # Intel's free denoiser
R=os.environ["GALLERY"]+"/out/"; dst,names=sys.argv[1],sys.argv[2:]; rng=np.random.default_rng(1)
def clean(a): return pyoidn.denoise(a,lightmap=True,hdr=True) if 'lightmap' in pyoidn.denoise.__code__.co_varnames else pyoidn.denoise(a,hdr=True)
for n in names:
    a=np.ascontiguousarray(np.load(R+n+"_l.npy")[...,:3],np.float32); a=np.asarray(clean(a)); m=median_filter(a,size=(3,3,1)); d=np.abs(a-m).max(2,keepdims=True); a=np.where(d>.3*m.max(2,keepdims=True)+.02,m,a); v=np.sqrt(np.clip(a/5.0,0,1))*255+rng.random(a.shape)-.5
    Image.fromarray(np.clip(np.round(v),0,255).astype(np.uint8)).save(f"{dst}/{n}_l.webp",quality=88,method=6); k=[os.path.getsize(f"{dst}/{n}_l.webp")//1024]
    if os.path.exists(R+n+"_s.npy"): s=np.load(R+n+"_s.npy").astype(np.float32); Image.fromarray(np.clip(s*255,0,255).astype(np.uint8)).save(f"{dst}/{n}_s.webp",quality=82,method=6); k.append(os.path.getsize(f"{dst}/{n}_s.webp")//1024)
    print(n,k,"KB")
