import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from rooms import *
for n in sys.argv[sys.argv.index("--")+1:]:
    clear(); gpu(96); r=ROOMS[n](); p,l,f=r.cam; cam(p,l,f); m="m" if n.endswith("m") else ""
    if n in("table","sink"): o=load_ply(ROOT+f"/slab/{'wipe' if n=='table' else 'wash'}_h.ply","f",mat("blue",BLUE,.5)); o.location=(7.4,-2.0 if n=="table" else -2.8,0)
    if n=="mat":
        for i,k in enumerate(("k1_4.77","k0_4.77")): o=load_ply(ROOT+f"/solid/{k}.ply","f",mat("b"+k,BLUE if i==0 else WHITE,.5)); o.location=(8.3,-2.6,.05)
    shot(ROOT+f"/shots/room-{n}.jpg",*((390,844) if n in("herom","nightm") else (1000,625)),exp=-.5+r.exp)
