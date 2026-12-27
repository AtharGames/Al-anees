# يجمع الصور في لوحين (كبير وصغير) مع أماكنها ونقطة الجذر، بالمتر × 100
import json,sys,os; from PIL import Image; import numpy as np
PX=140; src=sys.argv[1]; dst=sys.argv[2]; big=float(sys.argv[3]) if len(sys.argv)>3 else 1.; small=float(sys.argv[4]) if len(sys.argv)>4 else .34; q=int(sys.argv[5]) if len(sys.argv)>5 else 82
SZ=lambda n:(5.8,3.6,0,-.22) if n[:2]=='t_' else (5.8,5.4,0,.72) if n in('bir','arish','bayt','burj') else (2.2,1.7,.14,.45) if n.split('-')[0] in('seed','sprout','ward','yasmin') else (3.9,3.4,.28,1.05)
os.makedirs(dst,exist_ok=True); L=[]
for f in sorted(os.listdir(src)):
    n=f[:-4]; im=Image.open(f'{src}/{f}').convert('RGBA'); a=np.asarray(im)[...,3]; ys,xs=np.where(a>6); b=(max(0,xs.min()-2),max(0,ys.min()-2),min(im.width,xs.max()+3),min(im.height,ys.max()+3)); w,h,cx,cz=SZ(n)
    L.append((n,im.crop(b),(w/2-cx)*PX-b[0],(h/2+cz)*PX-b[1]))
def sheet(k,name,W):
    it=[(n,i.resize((max(1,round(i.width*k)),max(1,round(i.height*k))),Image.LANCZOS),ax*k,ay*k) for n,i,ax,ay in L]; it.sort(key=lambda t:-t[1].height); x=y=rh=0; pos={}
    for n,i,ax,ay in it:
        if x+i.width+2>W: x=0; y+=rh+2; rh=0
        pos[n]=(x,y,i,ax,ay); x+=i.width+2; rh=max(rh,i.height)
    H=y+rh; s=Image.new('RGBA',(W,H))
    for n,(x,y,i,_,_) in pos.items(): s.paste(i,(x,y))
    s.save(f'{dst}/{name}.webp',quality=q,method=6,alpha_quality=88); print(name,W,H,os.path.getsize(f'{dst}/{name}.webp')//1024,'KB'); return dict(w=W,h=H,m=round(PX*k,2),s={n:[x,y,i.width,i.height,round(ax,1),round(ay,1)] for n,(x,y,i,ax,ay) in pos.items()})
M=dict(big=sheet(big,'big',2600 if big>.9 else 2048),small=sheet(small,'small',1024)); p=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','public','garden-map.js')
open(p,'w').write('// أماكن صور البستان في اللوحين، وتولّدها tools/garden/pack.py. m نقاط المتر، وكل صورة: [يسار، أعلى، عرض، طول، جذرها أفقياً، جذرها رأسياً]\nexport const MAP = '+json.dumps(M,separators=(',',':'))+';\n')
# بعد أي تغيير في الصور ارفع V في garden.js، فهي محفوظة على الأجهزة برقمها
