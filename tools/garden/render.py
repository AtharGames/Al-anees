# مجسّمات البستان: يصوّر كل نبتة وحوض ومعلم من كاميرا واحدة مائلة، بلا خلفية
# التشغيل (pip install bpy numpy pillow): python3 tools/garden/render.py nakhla-4 sidr-3 px=140 s=44 out=out
# ثم: python3 tools/garden/pack.py out public/garden .86 .34 80
import os; exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'kit.py')).read())
import json
def setup(w,h,cx,cz,catch=True):
    S.render.engine='CYCLES'; c=S.cycles; c.samples=SAM; c.use_denoising=True; c.device='CPU'; c.max_bounces=5; c.use_adaptive_sampling=True
    S.render.film_transparent=True; S.render.resolution_x=int(w*PX); S.render.resolution_y=int(h*PX); S.render.image_settings.file_format='PNG'; S.render.image_settings.color_mode='RGBA'
    S.view_settings.view_transform='Standard'; S.view_settings.look='None'; S.view_settings.exposure=0
    wd=bpy.data.worlds.new('w'); S.world=wd; wd.use_nodes=True; bg=wd.node_tree.nodes['Background']; bg.inputs[0].default_value=(.74,.84,1,1); bg.inputs[1].default_value=.75
    def sun(e,ang,rot,col): l=bpy.data.lights.new('s','SUN'); l.energy=e; l.angle=ang; l.color=col; o=bpy.data.objects.new('s',l); o.rotation_euler=rot; COL.objects.link(o)
    sun(3.1,.14,(math.radians(16),0,math.radians(-28)),(1,.93,.80)); sun(.55,.8,(math.radians(60),0,math.radians(150)),(.8,.9,1))
    cam=bpy.data.cameras.new('c'); cam.type='ORTHO'; cam.ortho_scale=max(w,h); o=bpy.data.objects.new('c',cam); COL.objects.link(o); S.camera=o
    el=math.radians(30); az=math.radians(-45); d=Vector((math.cos(el)*math.cos(az),math.cos(el)*math.sin(az),math.sin(el))); up=Vector((-math.sin(el)*math.cos(az),-math.sin(el)*math.sin(az),math.cos(el))); rt=Vector((-math.sin(az),math.cos(az),0))
    o.location=d*30+rt*cx+up*cz; o.rotation_euler=d.to_track_quat('Z','Y').to_euler()
    if catch:
        bpy.ops.mesh.primitive_plane_add(size=12); p=bpy.context.object; p.is_shadow_catcher=True
import numpy as np
from PIL import Image
def clean(f,solid):
    """يخفف الظل ويزيل ضبابه، ويفصله عن النبتة فلا يبقى خط داكن حولها. m: تغطية النبتة وحدها"""
    if solid: return
    im=np.asarray(Image.open(f).convert('RGBA')).astype(np.float32)/255; cov=np.asarray(Image.open(f+'.m.png').convert('RGBA')).astype(np.float32)[...,3]/255; os.remove(f+'.m.png')
    a=im[...,3]; s=np.clip((a-cov)/np.maximum(1-cov,1e-3),0,1); s=np.clip((s-.13)/.87,0,1)*.62; o=cov+s*(1-cov); rgb=im[...,:3]*(a/np.maximum(o,1e-4))[...,None]
    lin=im[...,:3]; rgb=np.where(cov[...,None]>.02,np.clip(rgb,0,1),0.02); Image.fromarray((np.dstack([rgb,o])*255).clip(0,255).astype(np.uint8)).save(f)
def go(name):
    global R; t=time.time(); reset(); R=random.Random(hash(name.split('-')[0])%1000 if False else sum(map(ord,name.split('-')[0])))
    if name in TILES: TILES[name](0); setup(5.8,3.6,0,-.22,False)
    elif name in LAND: LAND[name](0); setup(5.8,5.4,0,.72,False)
    else:
        n,_,s=name.partition('-'); (PLANTS.get(n) or dict(seed=seed,sprout=sprout)[n])(int(s or 0)); setup(*((3.9,3.4,.28,1.05) if n not in ('seed','sprout','ward','yasmin') else (2.2,1.7,.14,.45)))
    S.render.filepath=os.path.abspath(f'{OUT}/{name}.png'); bpy.ops.render.render(write_still=True); solid=name in TILES or name in LAND
    if not solid:
        [(setattr(o,'is_shadow_catcher',False),setattr(o,'is_holdout',True)) for o in COL.objects if o.is_shadow_catcher]; f=S.render.filepath; S.render.filepath=f+'.m.png'; c=S.cycles; c.samples=24; c.use_denoising=False; c.max_bounces=0; bpy.ops.render.render(write_still=True); S.render.filepath=f
    clean(S.render.filepath,solid); print('••',name,round(time.time()-t,1),'ث',flush=True)
LAND=globals().get("LAND",{})
for a in A: go(a)
