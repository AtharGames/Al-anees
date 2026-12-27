# عدّة البستان: نباتات بمراحلها وأحواض ومعالم، تُصوَّر صوراً شفافة بكاميرا متساوية القياس (2:1)
# python3 kit.py [اسم اسم…] [px=134] [s=48] [style=clay|toon|paper] [out=out]
import bpy, math, random, sys, os, time
from mathutils import Vector, noise, Matrix
A=[a for a in sys.argv[1:] if '=' not in a]; O=dict(a.split('=') for a in sys.argv[1:] if '=' in a)
PX=int(O.get('px',134)); SAM=int(O.get('s',48)); STYLE=O.get('style','clay'); OUT=O.get('out','out'); os.makedirs(OUT,exist_ok=True)
R=random.Random(7)
def srgb(h): h=h.lstrip('#'); f=lambda v:(v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4); return tuple(f(int(h[i:i+2],16)/255) for i in (0,2,4))
def reset():
    global S,COL,MAT
    bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; COL=S.collection; MAT={}
def mat(rough=.85,sss=0,name='v',spec=.25):
    k=(name,rough,sss)
    if k in MAT: return MAT[k]
    m=bpy.data.materials.new(name); m.use_nodes=True; t=m.node_tree; b=t.nodes['Principled BSDF']; b.inputs['Roughness'].default_value=rough; b.inputs['Specular IOR Level'].default_value=spec
    a=t.nodes.new('ShaderNodeVertexColor'); a.layer_name='Col'
    if STYLE=='toon':
        d=t.nodes.new('ShaderNodeBsdfDiffuse'); 
        t.links.new(a.outputs[0],b.inputs['Base Color']); b.inputs['Roughness'].default_value=1; b.inputs['Specular IOR Level'].default_value=0
    else: t.links.new(a.outputs[0],b.inputs['Base Color'])
    if sss: b.inputs['Subsurface Weight'].default_value=sss; b.inputs['Subsurface Radius'].default_value=(.06,.09,.03)
    MAT[k]=m; return m
class M:
    """مجمّع أوجه بلون لكل وجه"""
    def __init__(s): s.v=[];s.f=[];s.c=[]
    def face(s,pts,col): n=len(s.v); s.v+=[tuple(p) for p in pts]; s.f.append(tuple(range(n,n+len(pts)))); s.c.append(col)
    def add(s,v,f,cols):
        n=len(s.v); s.v+=[tuple(p) for p in v]
        for i,q in enumerate(f): s.f.append(tuple(n+k for k in q)); s.c.append(cols(i) if callable(cols) else cols)
    def obj(s,name,smooth=False,rough=.85,sss=0,matn='v'):
        if not s.f: return
        me=bpy.data.meshes.new(name); me.from_pydata(s.v,[],s.f); me.materials.append(mat(rough,sss,matn))
        ca=me.color_attributes.new('Col','FLOAT_COLOR','CORNER'); i=0
        for p,c in zip(me.polygons,s.c):
            p.use_smooth=smooth
            for _ in p.loop_indices: ca.data[i].color=(*c,1); i+=1
        o=bpy.data.objects.new(name,me); COL.objects.link(o); return o
def mix(a,b,t): return tuple(x+(y-x)*t for x,y in zip(a,b))
def vary(c,k=.12): f=1+R.uniform(-k,k); g=1+R.uniform(-k,k)*.4; return (max(0,c[0]*f*g),max(0,c[1]*f),max(0,c[2]*f/g))
def tube(m,pts,rads,cols,n=9,ring=0):
    v=[];f=[]
    for i,(p,r) in enumerate(zip(pts,rads)):
        T=(pts[min(i+1,len(pts)-1)]-pts[max(i-1,0)]).normalized(); U=T.cross(Vector((.13,1,.07))).normalized(); W=T.cross(U)
        rr=r*(1+(ring if i%2 else 0))
        for k in range(n): a=k*2*math.pi/n; v.append(p+U*rr*math.cos(a)+W*rr*math.sin(a))
    for i in range(len(pts)-1):
        for k in range(n): f.append((i*n+k,i*n+(k+1)%n,(i+1)*n+(k+1)%n,(i+1)*n+k))
    f.append(tuple(range((len(pts)-1)*n,len(pts)*n)))
    m.add(v,f,cols if callable(cols) else (lambda i:vary(cols,.1)))
_ico={}
def ico(sub):
    if sub not in _ico:
        import bmesh; b=bmesh.new(); bmesh.ops.create_icosphere(b,subdivisions=sub,radius=1); _ico[sub]=([v.co.copy() for v in b.verts],[tuple(v.index for v in f.verts) for f in b.faces]); b.free()
    return _ico[sub]
def ball(m,c,r,col,sub=2,sz=(1,1,1),j=0,var=.08,seed=0):
    v,f=ico(sub); vv=[]
    for p in v: k=1+j*noise.noise(p*1.7+Vector((seed,seed*2,seed*3))); vv.append(Vector(c)+Vector((p.x*sz[0],p.y*sz[1],p.z*sz[2]))*r*k)
    m.add(vv,f,(lambda i:vary(col,var)))
def leaf(m,p,d,up,L,W,col,bend=.25):
    d=d.normalized(); s=d.cross(up); s=s.normalized() if s.length>1e-4 else Vector((1,0,0)); n=s.cross(d)
    a=p; b=p+d*L*.45+n*L*bend*.35; c=p+d*L
    m.face([a,b+s*W*.5,c],col); m.face([a,c,b-s*W*.5],mix(col,(0,0,0),.12))
def canopy(m,blobs,cols,n,L,W,inner):
    """تاج كثيف: كتل داكنة من الداخل، وأوراق على السطح"""
    for i,(c,r,sz) in enumerate(blobs): ball(m,c,r*.86,inner,3,sz,.16,.1,i+1)
    tot=sum(r*r for _,r,_ in blobs)
    for i,(c,r,sz) in enumerate(blobs):
        k=int(n*r*r/tot); c=Vector(c)
        for q in range(k):
            z=1-2*(q+.5)/k; t=q*2.39996; s=math.sqrt(1-z*z); d=Vector((s*math.cos(t),s*math.sin(t),z)); 
            if d.z<-.72: continue
            p=c+Vector((d.x*sz[0],d.y*sz[1],d.z*sz[2]))*r*R.uniform(.82,1.03)
            dirn=(d+Vector((R.uniform(-.7,.7),R.uniform(-.7,.7),R.uniform(-.35,.75)))).normalized()
            h=(d.z+1)/2; col=vary(mix(cols[0],cols[1],min(1,max(0,h*.9+R.uniform(-.22,.22)))),.12)
            leaf(m,p,dirn,d+Vector((.01,.02,.01)),L*R.uniform(.75,1.2),W*R.uniform(.8,1.15),col)
def trunk(m,h,r0,r1,col,lean=(0,0),wob=.05,n=9,seed=1,z0=-.04):
    N=9; pts=[Vector((lean[0]*(i/N)**1.6+wob*noise.noise(Vector((i*.7,seed,0))),lean[1]*(i/N)**1.6+wob*noise.noise(Vector((i*.7,0,seed))),z0+(h-z0)*i/N)) for i in range(N+1)]
    rads=[(r0*(1.55-.55*min(1,i/1.6)) if i<2 else r0+(r1-r0)*i/N) for i in range(N+1)]
    tube(m,pts,rads,col,n); return pts[-1]
def surf(blobs,k,seed,low=-.35,front=True):
    q=random.Random(seed); out=[]
    while len(out)<k:
        c,r,sz=q.choice(blobs); d=Vector((q.gauss(0,1),q.gauss(0,1),q.gauss(0,1))).normalized()
        if d.z<low or d.z>.8 or (front and d.x-d.y*1<-.2 and q.random()<.8): continue
        p=Vector(c)+Vector((d.x*sz[0],d.y*sz[1],d.z*sz[2]))*r*1.0
        if any((p-o).length<.13 for o in out): 
            if q.random()<.85: continue
        out.append(p+d*.03)
    return out
C=srgb
BARK=C('#7a5a3c'); BARK2=C('#8d7355')
def T_tree(st,h,blobs,cols,inner,n,L,W,bark=BARK,tr=.075,lean=(0,0),multi=0,scale=1):
    k={2:.56,3:.9,4:1}[st]*scale; b=[(Vector(c)*k,r*k*(1.12 if st==2 else 1),s) for c,r,s in blobs]; w=M()
    if multi:
        for i in range(multi): a=i*2*math.pi/multi+.4; trunk(w,h*k,tr*k*.8,tr*k*.35,bark,(.24*k*math.cos(a),.24*k*math.sin(a)),.06*k,7,i+2)
    else:
        top=trunk(w,h*k,tr*k,tr*k*.62,bark,(lean[0]*k,lean[1]*k),.09*k)
        for i,(c,r,s) in enumerate(b[:4]): tube(w,[top-Vector((0,0,.16*k)),(top+Vector(c))/2,Vector(c)],[tr*k*.5,tr*k*.36,tr*k*.2],bark,6)
    w.obj('trunk',True,.95); m=M(); canopy(m,b,cols,int(n*(.4 if st==2 else 1)),L*(.95 if st==2 else 1),W,inner); m.obj('leaves',False,.7,.0); return b
# ---- النباتات ----
def nakhla(st):
    k={2:.5,3:.93,4:1}[st]; h={2:.50,3:1.80,4:1.95}[st]; w=M(); N=26 if st>2 else 7; pts=[Vector((.13*k*(i/N)**2,-.05*k*(i/N)**2,-.03+h*i/N)) for i in range(N+1)]
    tube(w,pts,[(.125-.035*i/N+(.05*(1-i/3) if i<3 else 0))*(1 if st>2 else .85) for i in range(N+1)],lambda i:vary(mix(C('#94744d'),C('#6a4c30'),(i//10)%2*.85),.12),10,.17)
    top=pts[-1]; q=random.Random(5)
    if st>2:
        for j in range(34): a=j*2.4; z=q.uniform(-.34,.0); d=Vector((math.cos(a),math.sin(a),0)); p=top+Vector((0,0,z)); tube(w,[p+d*.06,p+d*.16+Vector((0,0,.09))],[.036,.018],C('#a98a5c'),5)
    w.obj('trunk',False,.95); m=M(); F={2:16,3:38,4:40}[st]
    for j in range(F):
        a=j*2.39996+q.random()*.25; u=(j+.5)/F; up=1.42-({2:1.35,3:1.66,4:1.5}[st])*u**1.05; Ln=(1.0 if st>2 else .86)*q.uniform(.9,1.08); D=Vector((math.cos(a),math.sin(a),0)); sd=Vector((-D.y,D.x,0))
        P=lambda t:top+D*Ln*(t*(math.cos(up)*.9+.1)+.03)+Vector((0,0,Ln*(math.sin(up)*t-.50*t*t*(1.1-.3*math.sin(up)))))
        col=mix(C('#93a95a'),C('#4c7444'),min(1,u*1.25)); tube(m,[P(t/7) for t in range(8)],[.015*(1-t/9) for t in range(8)],mix(col,C('#d2be78'),.5),4)
        G=30 if st>2 else 18
        for i in range(3,G):
            t=i/(G-1); c=P(t); T=(P(min(1,t+.03))-P(t-.03)).normalized(); l=.27*Ln*math.sin(math.pi*min(1,t*.82+.16))**.6; nr=sd.cross(T)
            for g in (-1,1): e=c+(sd*g*.75+T*.75+nr*(.22 if i%2 else -.05)).normalized()*l*q.uniform(.88,1.1); w2=.017; m.face([c-T*w2,c+T*w2,e],vary(mix(col,(1,1,.6),.05*q.random()),.15))
    m.obj('fronds',False,.55)
    if st==4:
        f=M(); s_=M()
        for j in range(9):
            a=j*.698+.2; D=Vector((math.cos(a),math.sin(a),0)); b=top+D*.08+Vector((0,0,.02)); e=top+D*.43+Vector((0,0,-.10)); tube(s_,[b,(b+e)/2+Vector((0,0,.10)),e],[.020,.016,.013],C('#e0a03a'),5)
            for g in range(60): t=q.random()**.8; rr=.125*math.sin(math.pi*(.18+.72*t))*math.sqrt(q.random()); an=q.random()*6.283; ball(f,e+Vector((math.cos(an)*rr,math.sin(an)*rr,.03-.46*t)),.034,q.choice([C('#d07a22'),C('#b5561c'),C('#e0962f'),C('#8a3f19')]),1,(1,1,1.3),0,.1)
        s_.obj('stalk',True,.6); f.obj('dates',True,.32)
def sidr(st):
    B=[((0,0,1.35),.52,(1.15,1.15,.72)),((.48,.1,1.22),.38,(1.1,1.1,.7)),((-.45,-.14,1.25),.40,(1.1,1.1,.7)),((.08,-.48,1.18),.38,(1.1,1.1,.68)),((-.05,.48,1.24),.38,(1.1,1.1,.68)),((0,0,1.62),.34,(1.2,1.2,.62))]
    b=T_tree(st,.98,B,(C('#4c6f2c'),C('#9dbb55')),C('#33501f'),1500,.13,.075,C('#6f543b'),.105,(.05,0))
    if st==4:
        f=M(); [ball(f,p,.042,R.choice([C('#e2a63a'),C('#d6812c'),C('#c9b444')]),1) for p in surf(b,64,3)]; f.obj('fr',True,.4)
def zaytun(st):
    B=[((0,0,1.18),.42,(1,1,.95)),((.36,-.1,1.02),.33,(1,1,.9)),((-.34,.08,1.06),.34,(1,1,.9)),((.02,.34,1.12),.32,(1,1,.9)),((-.02,-.34,.98),.31,(1,1,.9)),((.05,0,1.5),.29,(1,1,.9))]
    b=T_tree(st,.8,B,(C('#5d7350'),C('#b3c095')),C('#44573a'),1700,.15,.042,C('#8a7a66'),.115,(.07,.02))
    if st==4:
        f=M(); [ball(f,p,.036,R.choice([C('#3a2a3d'),C('#58663a'),C('#4b3350')]),1,(1,1,1.3)) for p in surf(b,60,4)]; f.obj('fr',True,.3)
def rumman(st):
    B=[((0,0,1.0),.40,(1,1,1)),((.32,.12,.84),.32,(1,1,1)),((-.30,-.14,.86),.33,(1,1,1)),((.08,-.32,.80),.30,(1,1,1)),((-.08,.32,.86),.31,(1,1,1)),((.02,0,1.3),.27,(1,1,1))]
    b=T_tree(st,.68,B,(C('#3f7a35'),C('#9cc24f')),C('#2c5526'),1500,.12,.05,C('#8a6d52'),.075,multi=3)
    if st==4:
        f=M()
        for p in surf(b,17,8,-.45): ball(f,p,.088,R.choice([C('#c4302b'),C('#b3262a'),C('#d6493a')]),2,(1,1,.96)); [leaf(f,p+Vector((0,0,-.075)),Vector((math.cos(a),math.sin(a),-1.6)),Vector((0,0,1)),.06,.03,C('#b04a30')) for a in (0,1.6,3.1,4.7)]
        f.obj('fr',True,.3)
def laymun(st):
    B=[((0,0,1.12),.50,(1,1,1.02)),((.25,.12,1.0),.36,(1,1,1)),((-.25,-.1,1.02),.36,(1,1,1)),((.05,-.26,1.0),.36,(1,1,1)),((0,0,1.42),.31,(1,1,1))]
    b=T_tree(st,.74,B,(C('#2f7034'),C('#86bd4c')),C('#24502a'),1350,.145,.075,C('#7f6a50'),.08)
    if st==4:
        f=M(); [ball(f,p,.066,R.choice([C('#f2c933'),C('#f7da55'),C('#ecb927')]),2,(1,1,1.22)) for p in surf(b,34,6)]; f.obj('fr',True,.35)
def lawz(st):
    B=[((0,0,1.25),.42,(1.1,1.1,.85)),((.40,.06,1.08),.33,(1,1,.85)),((-.38,-.08,1.12),.34,(1,1,.85)),((.04,-.38,1.06),.32,(1,1,.85)),((-.04,.38,1.12),.32,(1,1,.85)),((.04,0,1.56),.29,(1,1,.85))]
    if st<4: return T_tree(st,.86,B,(C('#5b8a3e'),C('#a8c768')),C('#456b30'),1300,.12,.045,C('#5d4636'),.085,(-.05,.03))
    b=T_tree(st,.86,B,(C('#e79ab4'),C('#fff0f3')),C('#c98299'),1900,.085,.075,C('#5d4636'),.085,(-.05,.03))
    f=M(); [ball(f,p,.02,C('#c93f6b'),1) for p in surf(b,60,2)]; f.obj('ce',True)
    g=M(); q=random.Random(2)
    for _ in range(40): a=q.random()*6.283; r=q.uniform(.1,.62); leaf(g,Vector((r*math.cos(a),r*math.sin(a),.012)),Vector((q.uniform(-1,1),q.uniform(-1,1),.02)),Vector((0,0,1)),.05,.045,C('#f6c3d2'),.05)
    g.obj('petals')
def ward(st):
    B=[((0,0,.42),.34,(1.05,1.05,.95)),((.27,.05,.32),.26,(1,1,.95)),((-.26,-.06,.34),.27,(1,1,.95)),((.02,-.27,.31),.26,(1,1,.95)),((-.02,.27,.34),.26,(1,1,.95))]
    k={2:.66,3:.95,4:1}[st]; b=[(Vector(c)*k,r*k,s) for c,r,s in B]; w=M(); [trunk(w,.3*k,.022,.014,C('#6b5a3a'),(.16*math.cos(a),.16*math.sin(a)),.02,6) for a in (0,1.3,2.6,3.9,5.2)]; w.obj('s'); m=M(); canopy(m,b,(C('#2f6b3a'),C('#7fb255')),int(1000*(.55 if st==2 else 1)),.105,.07,C('#22492a')); m.obj('l',False,.7)
    if st==4:
        f=M(); q=random.Random(9)
        for p in surf(b,25,12,-.1):
            col=q.choice([C('#e0558a'),C('#ee7fa6'),C('#d63f78')]); ball(f,p,.045,mix(col,(.3,0,.05),.35),1); up=(p-Vector((0,0,.2))).normalized(); X=up.cross(Vector((.2,.1,1))).normalized(); Y=up.cross(X)
            for ly,(n,r,o) in enumerate(((5,.055,.02),(7,.085,-.005))):
                for i in range(n): a=i*6.283/n+ly*.4; d=X*math.cos(a)+Y*math.sin(a); c=p+up*o+d*r*.55; f.face([p+up*(o-.02),c+up*.035-up.cross(d)*r*.55,c+d*r*.5+up*.02,c+up*.035+up.cross(d)*r*.55],vary(mix(col,(1,1,1),.12*ly),.08))
        f.obj('roses',False,.6)
def yasmin(st):
    B=[((0,0,.5),.33,(1,1,1.05)),((.24,.06,.36),.27,(1,1,1)),((-.24,-.05,.38),.27,(1,1,1)),((.03,-.24,.34),.26,(1,1,1)),((-.03,.24,.4),.26,(1,1,1)),((.02,0,.78),.21,(1,1,1.05))]
    k={2:.62,3:.94,4:1}[st]; b=[(Vector(c)*k,r*k,s) for c,r,s in B]; w=M(); [trunk(w,.35*k,.02,.012,C('#7a6a45'),(.12*math.cos(a),.12*math.sin(a)),.02,6) for a in (0,1.6,3.1,4.7)]; w.obj('s'); m=M(); canopy(m,b,(C('#3b7d45'),C('#a5cf74')),int(1200*(.55 if st==2 else 1)),.10,.042,C('#2b5b34')); m.obj('l',False,.7)
    if st==4:
        f=M()
        for p in surf(b,58,15,-.2):
            up=(p-Vector((0,0,.3))).normalized(); X=up.cross(Vector((.2,.1,1))).normalized(); Y=up.cross(X); p=p+up*.02; ball(f,p+up*.008,.014,C('#f3cf57'),1)
            for i in range(5): a=i*1.2566; d=X*math.cos(a)+Y*math.sin(a); s=up.cross(d); f.face([p,p+d*.035-s*.022+up*.008,p+d*.068,p+d*.035+s*.022+up*.008],vary(C('#fffdf4'),.03))
        f.obj('fl',False,.6)
def talh(st):
    B=[((0,0,1.50),.55,(1.25,1.25,.30)),((.58,.1,1.40),.42,(1.25,1.25,.30)),((-.56,-.12,1.44),.43,(1.25,1.25,.30)),((.08,-.58,1.38),.41,(1.25,1.25,.30)),((-.08,.58,1.45),.42,(1.25,1.25,.30))]
    k={2:.58,3:.92,4:1}[st]; b=[(Vector(c)*k,r*k*(1.05 if st==2 else 1),z) for c,r,z in B]; w=M(); top=trunk(w,.72*k,.085*k,.06*k,C('#6f5644'),(.08*k,-.02*k),.08*k)
    for c,r,z in b: c=Vector(c); tube(w,[top-Vector((0,0,.06*k)),top+(c-top)*.5+Vector((0,0,-.05*k)),c],[.045*k,.032*k,.018*k],C('#6f5644'),6)
    w.obj('trunk',True,.95); m=M(); canopy(m,b,(C('#5f7d33'),C('#bccb66')),int(3600*(.45 if st==2 else 1)),.085,.05,C('#4c662c')); m.obj('leaves')
    if st==4:
        f=M(); [ball(f,p,.036,R.choice([C('#f4cb47'),C('#f8dd7c')]),1) for p in surf(b,85,21,-.1)]; f.obj('fr',True,.7)
def seed(st):
    m=M(); q=random.Random(1); v,f=ico(3); m.add([Vector((p.x*.24,p.y*.24,max(-.02,p.z*.10)))*(1+.10*noise.noise(p*3)) for p in v],f,lambda i:vary(C('#7a5334'),.16)); [ball(m,(q.uniform(-.26,.26),q.uniform(-.26,.26),.012),q.uniform(.012,.028),C('#8d6a48'),1) for _ in range(16)]; m.obj('mound',False,1)
def sprout(st):
    seed(0); m=M(); tube(m,[Vector((0,0,.07)),Vector((.01,0,.2)),Vector((.0,.01,.31))],[.016,.013,.01],C('#8fb75a'),6); q=random.Random(3)
    for a,z,L in ((.6,.30,.24),(3.7,.30,.24),(2.1,.22,.17),(5.3,.21,.16)): leaf(m,Vector((0,0,z)),Vector((math.cos(a),math.sin(a),.75)),Vector((0,0,1)),L,.13,vary(C('#86bd4c'),.1),.5)
    m.obj('sprout',False,.6)
PLANTS=dict(nakhla=nakhla,sidr=sidr,zaytun=zaytun,rumman=rumman,laymun=laymun,lawz=lawz,ward=ward,yasmin=yasmin,talh=talh)
# ---- الأحواض: مربع ضلعه 4 م ----
def box(m,x0,x1,y0,y1,z0,z1,col,var=.05):
    v=[(x,y,z) for z in (z0,z1) for y in (y0,y1) for x in (x0,x1)]; m.add([Vector(p) for p in v],[(4,5,7,6),(0,1,5,4),(1,3,7,5),(3,2,6,7),(2,0,4,6),(0,2,3,1)],lambda i:vary(col,var))
def ground(col,col2,z=0,h=.5,amp=.02,n=40,side=(C('#b98a5a'),C('#8d6440')),size=2):
    m=M(); g=lambda x,y:z+amp*noise.noise(Vector((x*2.1,y*2.1,3)))+amp*.6*noise.noise(Vector((x*6,y*6,1))); e=lambda i:-size+2*size*i/n
    v=[Vector((e(i),e(j),g(e(i),e(j)))) for j in range(n+1) for i in range(n+1)]
    m.add(v,[(j*(n+1)+i,j*(n+1)+i+1,(j+1)*(n+1)+i+1,(j+1)*(n+1)+i) for j in range(n) for i in range(n)],lambda q:vary(mix(col,col2,min(1,max(0,.5+.9*noise.noise(Vector((q%n*.17,q//n*.17,5)))))),.05))
    for (ax,sg) in (('y',-1),('x',1)): # الوجهان الظاهران
        for i in range(n):
            for l in range(5):
                za,zb=z-h*l/5,z-h*(l+1)/5; p=lambda t,zz:(Vector((e(t),sg*size,zz)) if ax=='y' else Vector((sg*size,e(t),zz)))
                a,b=p(i,za),p(i+1,za)
                if l==0: a.z=g(a.x,a.y); b.z=g(b.x,b.y)
                q=[a,p(i,zb),p(i+1,zb),b]; m.face(q if ax=='y' else q[::-1] if False else q,vary(mix(side[0],side[1],l/4+.12*noise.noise(Vector((i*.4,l,sg)))),.05))
    m.obj('ground',False,1); return g
def tufts(g,n,cols,rng,hmin=.05,hmax=.11,seed=2,keep=lambda x,y:True):
    m=M(); q=random.Random(seed)
    for _ in range(n):
        x,y=q.uniform(-rng,rng),q.uniform(-rng,rng)
        if not keep(x,y): continue
        for k in range(5): a=q.random()*6.283; leaf(m,Vector((x+q.uniform(-.03,.03),y+q.uniform(-.03,.03),g(x,y)-.01)),Vector((math.cos(a)*.5,math.sin(a)*.5,1)),Vector((0,0,1)),q.uniform(hmin,hmax),.022,vary(q.choice(cols),.12),.3)
    m.obj('tufts',False,.8)
def stones(g,n,rng,seed,r=(.02,.05),col=C('#c9b08c'),keep=lambda x,y:True):
    m=M(); q=random.Random(seed)
    for _ in range(n):
        x,y=q.uniform(-rng,rng),q.uniform(-rng,rng)
        if keep(x,y): ball(m,(x,y,g(x,y)+.005),q.uniform(*r),col,1,(1,1,.6),.5)
    m.obj('st',False,1)
def rim(z,h=.10,w=.17,col=C('#c79a68'),col2=C('#a97c4e')):
    m=M(); n=26; E=2.02
    for sx,sy in ((0,-1),(1,0),(0,1),(-1,0)):
        L=E if sy else 2-w
        for i in range(n):
            t0,t1=-L+2*L*i/n,-L+2*L*(i+1)/n; hh=h*(1+.22*noise.noise(Vector((i*.8,sx*3+sy,2)))); a=2-w; c=mix(col,col2,R.random()*.7)
            if sy: ys=sorted((sy*a,sy*E)); box(m,t0,t1,ys[0],ys[1],z-.09,z+hh,c,.06)
            else: xs=sorted((sx*a,sx*E)); box(m,xs[0],xs[1],t0,t1,z-.09,z+hh,c,.06)
    m.obj('rim',False,1)
SPOT=lambda x,y:all((x-a)**2+(y-b)**2>.10 for a,b in ((-1,-1),(1,1),(-1,1),(1,-1),(0,0)))
def t_sand(_): g=ground(C('#e3c795'),C('#d3b17c'),amp=.03); stones(g,14,1.8,4)
def t_soil(_): g=ground(C('#a5774c'),C('#8a5f3a'),amp=.045); rim(0); stones(g,26,1.65,5,(.015,.035),C('#b58a60')); tufts(g,26,[C('#9db455'),C('#7f9c45')],1.7,.04,.08,3)
def t_green(_):
    g=ground(C('#86a94a'),C('#6c9440'),amp=.045); rim(0,.12,.17,C('#d2a872'),C('#b98a58')); tufts(g,420,[C('#8fb64e'),C('#a9c95e'),C('#6f9a42')],1.72,.05,.12,4)
    w=M(); 
    for a in (1.52,):  # ساقية ماء حول الحوض
        for sx,sy in ((0,-1),(1,0),(0,1),(-1,0)):
            n=30
            for i in range(n):
                t0,t1=-a-.09+(2*a+.18)*i/n,-a-.09+(2*a+.18)*(i+1)/n; z=lambda t:.075+.006*math.sin(t*22)
                P=[(t0,-1),(t1,-1),(t1,1),(t0,1)]; q=[Vector((t,sy*a+s*.085,z(t))) if sy else Vector((sx*a+s*.085,t,z(t))) for t,s in P]; w.face(q if (sy or 1) else q,vary(C('#3f9fb2'),.05))
    w.obj('water',True,.06,0,'water'); b=M()
    for sx,sy in ((0,-1),(1,0),(0,1),(-1,0)):
        for off in (-.15,.15):
            for i in range(26):
                t=-1.7+3.4*(i+.5)/26; x,y=(t,sy*(1.52+off)) if sy else (sx*(1.52+off),t)
                if max(abs(x),abs(y))>1.72 or min(abs(x),abs(y))>1.62: continue
                ball(b,(x,y,.055),.062,C('#d9c09a'),1,(1,1,.75),.4,.1,i)
    b.obj('edge',False,1); f=M(); q=random.Random(8)
    for _ in range(46):
        x,y=q.uniform(-1.25,1.25),q.uniform(-1.25,1.25)
        if not SPOT(x,y): continue
        c=q.choice([C('#fff4d8'),C('#f4c85a'),C('#ef9db6')]); z=g(x,y)+q.uniform(.07,.11); [f.face([Vector((x,y,z)),Vector((x+.035*math.cos(a),y+.035*math.sin(a),z+.012)),Vector((x+.035*math.cos(a+1),y+.035*math.sin(a+1),z+.012))],c) for a in (0,1.256,2.513,3.77,5.03)]
    f.obj('fl',False,.8)
def t_rest(_):
    g=ground(C('#a8ba66'),C('#92a855'),amp=.04); rim(0); tufts(g,230,[C('#a9c069'),C('#8ba850')],1.7,.04,.09,6); m=M(); q=random.Random(1); red,crm,blk=C('#9c2f2a'),C('#efe0c0'),C('#2f2723')
    for i in range(22): # بساط سدو
        c=[red,red,blk,crm,red,red,crm,blk][i%8]; x0=-1.05+2.1*i/22; box(m,x0,x0+2.1/22,-.62,.62,.045,.062,c,.05)
    for y in (-.42,.42): 
        for z in (0,): box(m,-1.02,-.72,y-.30,y+.30,.06,.30,red,.05); box(m,-1.03,-.71,y-.06,y+.06,.055,.305,crm,.05)
    m.obj('rug',False,.95); d=M(); tube(d,[Vector((.35,.0,.06)),Vector((.35,0,.09))],[.20,.21],C('#c9a24a'),20); # صينية ودلة
    pr=[(.075,.09),(.085,.13),(.05,.22),(.045,.27),(.06,.31),(.02,.36)]; tube(d,[Vector((.35,.0,z)) for _,z in pr],[r for r,_ in pr],C('#d9ad52'),16); tube(d,[Vector((.35,-.04,.25)),Vector((.35,-.13,.31)),Vector((.35,-.16,.29))],[.016,.013,.008],C('#d9ad52'),8); tube(d,[Vector((.35,.05,.28)),Vector((.35,.13,.25)),Vector((.35,.07,.15))],[.012,.012,.012],C('#b98a34'),8)
    for x,y in ((.24,.13),(.47,.10)): tube(d,[Vector((x,y,.09)),Vector((x,y,.13))],[.022,.032],C('#fbf6ea'),12)
    d.obj('dallah',True,.25)
def t_grass(_):
    g=ground(C('#93ad57'),C('#7a9a48'),amp=.045); rim(0,.11,.17,C('#cda36c'),C('#b08452')); tufts(g,250,[C('#9dbb5a'),C('#86a64c'),C('#b3c56c')],1.75,.05,.10,7); stones(g,10,1.6,9,(.015,.03))
TILES=dict(t_grass=t_grass,t_sand=t_sand,t_soil=t_soil,t_green=t_green,t_rest=t_rest)

# ---- المعالم: تُبنى على حوض أخضر ----
MUD,MUD2,GYP,WOOD=C('#c99b68'),C('#b98552'),C('#f3e6cc'),C('#6b4526')
def lawn():
    g=ground(C('#86a94a'),C('#6c9440'),amp=.04); rim(0,.12,.17,C('#d2a872'),C('#b98a58')); tufts(g,260,[C('#8fb64e'),C('#a9c95e'),C('#6f9a42')],1.72,.05,.11,4); return g
def path(m,x0,x1,y0,y1):
    n=9
    for i in range(n):
        for k in range(3): a=x0+(x1-x0)*(k+.08)/3; b=x0+(x1-x0)*(k+.92)/3; c=y0+(y1-y0)*(i+.08)/n; d=y0+(y1-y0)*(i+.92)/n; box(m,a,b,c,d,.0,.05,C('#d9c09a'),.09)
def bir(_):
    lawn(); m=M(); n=18
    for l in range(4):
        for i in range(n): a0,a1=(i+.04+l%2*.5)*2*math.pi/n,(i+.96+l%2*.5)*2*math.pi/n; ri,ro=.56,.80; z0,z1=.0+l*.15,.14+l*.15; c=vary(C('#cbb28b'),.13); P=lambda a,r,z:Vector((r*math.cos(a),r*math.sin(a),z)); q=[P(a0,ri,z0),P(a1,ri,z0),P(a1,ro,z0),P(a0,ro,z0),P(a0,ri,z1),P(a1,ri,z1),P(a1,ro,z1),P(a0,ro,z1)]; m.add(q,[(4,5,6,7),(3,2,6,7),(1,0,4,5),(0,3,7,4),(2,1,5,6)],c)
    m.obj('ring',False,1); w=M(); w.face([Vector((.57*math.cos(a*.3491),.57*math.sin(a*.3491),.34)) for a in range(18)],C('#2f8496')); w.obj('water',False,.05,0,'water'); t=M()
    for sx in (-1,1): 
        tube(t,[Vector((sx*.95,.38,0)),Vector((sx*.80,.0,1.75))],[.055,.045],WOOD,7); tube(t,[Vector((sx*.95,-.38,0)),Vector((sx*.80,.0,1.75))],[.055,.045],WOOD,7)
    tube(t,[Vector((-1,0,1.68)),Vector((1,0,1.68))],[.05,.05],WOOD,8); n=14 # المحالة
    for sx in (-.07,.07):
        for i in range(n): a,b=i*2*math.pi/n,(i+1)*2*math.pi/n; tube(t,[Vector((sx,.24*math.cos(a),1.68+.24*math.sin(a))),Vector((sx,.24*math.cos(b),1.68+.24*math.sin(b)))],[.022,.022],C('#8a5c34'),5)
        for i in range(6): a=i*1.0472; tube(t,[Vector((sx,0,1.68)),Vector((sx,.24*math.cos(a),1.68+.24*math.sin(a)))],[.014,.014],C('#8a5c34'),4)
    tube(t,[Vector((0,-.24,1.68)),Vector((0,-.24,.88))],[.012,.012],C('#d8c08a'),5); tube(t,[Vector((0,-.24,.86)),Vector((0,-.24,.62))],[.13,.10],C('#7a4a2a'),12); t.obj('frame',True,.8); p=M(); path(p,-.35,.35,-1.75,-.85); p.obj('path',False,1)
def arish(_):
    lawn(); t=M()
    for x in (-1.05,1.05):
        for y in (-.8,.8): N=12; tube(t,[Vector((x,y,i*1.45/N)) for i in range(N+1)],[.075]*(N+1),lambda i:vary(mix(C('#94744d'),C('#6a4c30'),(i//8)%2*.8),.1),8,.14)
    for y in (-.8,.8): tube(t,[Vector((-1.3,y,1.47)),Vector((1.3,y,1.47))],[.05,.05],WOOD,7)
    for i in range(9): x=-1.2+2.4*i/8; tube(t,[Vector((x,-1.1,1.55)),Vector((x,1.1,1.55))],[.03,.03],C('#8a5c34'),6)
    t.obj('posts',False,.9); m=M(); q=random.Random(4)
    for i in range(620):
        x,y=q.uniform(-1.32,1.32),q.uniform(-1.15,1.15); a=q.choice([0,math.pi])+q.uniform(-.4,.4)+(math.pi/2 if i%5==0 else 0); leaf(m,Vector((x,y,1.60+q.uniform(0,.12))),Vector((math.cos(a),math.sin(a),q.uniform(-.28,.12))),Vector((0,0,1)),q.uniform(.35,.6),.05,vary(q.choice([C('#b9a45c'),C('#9c9a4c'),C('#c9b777'),C('#7f8f45')]),.12),.2)
    m.obj('roof',False,.8); r=M(); red,crm,blk=C('#9c2f2a'),C('#efe0c0'),C('#2f2723')
    for i in range(20): c=[red,red,blk,crm,red,red,crm,blk][i%8]; x0=-.85+1.7*i/20; box(r,x0,x0+1.7/20,-.6,.6,.05,.075,c,.05)
    for x in (-.55,.0,.55): box(r,x-.24,x+.24,.42,.62,.07,.36,red,.05); box(r,x-.05,x+.05,.415,.625,.07,.365,crm,.05)
    r.obj('rug',False,.95); d=M(); tube(d,[Vector((0,-.1,.075)),Vector((0,-.1,.11))],[.2,.21],C('#c9a24a'),20); pr=[(.075,.11),(.085,.15),(.05,.24),(.045,.29),(.06,.33),(.02,.38)]; tube(d,[Vector((0,-.1,z)) for _,z in pr],[x for x,_ in pr],C('#d9ad52'),16); tube(d,[Vector((0,-.14,.27)),Vector((0,-.23,.33)),Vector((0,-.26,.31))],[.016,.013,.008],C('#d9ad52'),8); d.obj('dallah',True,.25)
def tris(m,x0,x1,y,z,n,s,col,ax='y',sg=-1,d=.012):
    for i in range(n):
        c=x0+(x1-x0)*(i+.5)/n; P=lambda u,v:(Vector((u,y+sg*d,v)) if ax=='y' else Vector((y+sg*d,u,v))); m.face([P(c-s*.5,z),P(c+s*.5,z),P(c,z+s*.95)],col)
def shuraf(m,x0,x1,y0,y1,z,n,ax):
    """شُرَف نجدية مدرجة"""
    for i in range(n):
        for l,(ww,hh) in enumerate(((.86,.07),(.56,.07),(.26,.07))):
            zz=z+l*.07
            if ax=='x': a=x0+(x1-x0)*(i+.5)/n; h=(x1-x0)/n*ww/2; box(m,a-h,a+h,y0,y1,zz,zz+hh,GYP,.03)
            else: a=y0+(y1-y0)*(i+.5)/n; h=(y1-y0)/n*ww/2; box(m,x0,x1,a-h,a+h,zz,zz+hh,GYP,.03)
def mudbox(m,x0,x1,y0,y1,z1,tp=.05):
    n=12
    for l in range(n):
        a,b=l/n,(l+1)/n; i0,i1=tp*a,tp*b; z_0,z_1=z1*a-.05,z1*b
        q0=[(x0+i0,y0+i0),(x1-i0,y0+i0),(x1-i0,y1-i0),(x0+i0,y1-i0)]; q1=[(x0+i1,y0+i1),(x1-i1,y0+i1),(x1-i1,y1-i1),(x0+i1,y1-i1)]
        for k in range(4): j=(k+1)%4; m.face([Vector((*q0[k],z_0)),Vector((*q0[j],z_0)),Vector((*q1[j],z_1)),Vector((*q1[k],z_1))],vary(mix(MUD,MUD2,.3+.5*noise.noise(Vector((l*.6,k*2,1)))),.03))
    m.face([Vector((x0+tp,y0+tp,z1-.06)),Vector((x1-tp,y0+tp,z1-.06)),Vector((x1-tp,y1-tp,z1-.06)),Vector((x0+tp,y1-tp,z1-.06))],C('#d9b684'))
def najd_door(m,x,y,z,w,h):
    box(m,x-w/2-.05,x+w/2+.05,y-.02,y+.05,z,z+h+.06,GYP,.02); box(m,x-w/2,x+w/2,y-.045,y+.02,z,z+h,WOOD,.05)
    for i in range(5): zz=z+h*(i+.5)/5; tris(m,x-w/2+.03,x+w/2-.03,y-.045,zz-.03,4,.06,C('#d98b2b') if i%2 else C('#e9dcc0'))
def bayt(_):
    lawn(); m=M(); mudbox(m,-1.35,1.35,-.55,1.35,1.35); mudbox(m,-1.35,-.15,.05,1.35,2.15,.05)
    for x0,x1,y0,y1,z,n,ax in ((-1.28,1.28,-.50,-.42,1.35,9,'x'),(1.22,1.30,-.50,1.28,1.35,6,'y'),(-1.28,-.22,.10,.18,2.15,4,'x'),(-.28,-.20,.10,1.28,2.15,4,'y')): shuraf(m,x0,x1,y0,y1,z,n,ax)
    najd_door(m,.45,-.53,0,.46,.82); DK=C('#5b3a22')
    tris(m,-1.05,.05,-.525,.92,5,.11,DK); tris(m,.85,1.2,-.525,.92,2,.11,DK); tris(m,-.35,1.15,1.325,.92,7,.11,DK,'x',1); tris(m,-1.15,-.35,.085,1.72,4,.11,DK); tris(m,.3,1.15,-.185,1.72,4,.11,DK,'x',1)
    for x in (-.85,-.35): box(m,x-.10,x+.10,-.56,-.50,.42,.70,GYP,.02); box(m,x-.07,x+.07,-.575,-.51,.45,.67,WOOD,.05)
    m.obj('house',False,1); w=M(); [tube(w,[Vector((x,-.72,1.18)),Vector((x,-.3,1.18))],[.03,.03],WOOD,7) for x in (-1.1,-.75,-.4,-.05,.3,.65,1.0)]; w.obj('beams',True,.9); p=M(); path(p,.2,.7,-1.78,-.62); p.obj('path',False,1)
def burj(_):
    lawn(); m=M(); n=28; H=2.75; N=20; rr=lambda z:.88-.27*z/H
    for l in range(N):
        z0,z1=l*H/N-.04*(l==0),(l+1)*H/N
        for i in range(n): a,b=i*2*math.pi/n,(i+1)*2*math.pi/n; m.face([Vector((rr(z0)*math.cos(a),rr(z0)*math.sin(a),z0)),Vector((rr(z0)*math.cos(b),rr(z0)*math.sin(b),z0)),Vector((rr(z1)*math.cos(b),rr(z1)*math.sin(b),z1)),Vector((rr(z1)*math.cos(a),rr(z1)*math.sin(a),z1))],vary(mix(MUD,MUD2,.3+.5*noise.noise(Vector((l*.5,i*.3,1)))),.03))
    m.face([Vector((rr(H)*math.cos(i*2*math.pi/n),rr(H)*math.sin(i*2*math.pi/n),H-.05)) for i in range(n)],C('#d9b684'))
    for (z,k,s,c) in ((.95,16,.13,C('#5b3a22')),(1.75,15,.12,C('#5b3a22')),(2.35,14,.15,GYP)):
        for i in range(k): a=i*2*math.pi/k; T=Vector((-math.sin(a),math.cos(a),0)); P=lambda zz:Vector((math.cos(a),math.sin(a),0))*(rr(zz)+.012); m.face([P(z)-T*s*.5+Vector((0,0,z)),P(z)+T*s*.5+Vector((0,0,z)),P(z+s*.95)+Vector((0,0,z+s*.95))],c)
    for i in range(11):
        a=i*2*math.pi/11
        for l,(ww,hh) in enumerate(((.15,.08),(.10,.08),(.05,.08))):
            z=H+l*.08; T=Vector((-math.sin(a),math.cos(a),0)); D=Vector((math.cos(a),math.sin(a),0)); r0,r1=rr(H)-.10,rr(H)+.01; q=[D*r0-T*ww,D*r1-T*ww,D*r1+T*ww,D*r0+T*ww]; m.add([x+Vector((0,0,z)) for x in q]+[x+Vector((0,0,z+hh)) for x in q],[(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],GYP)
    m.obj('tower',False,1); d=M(); a=math.radians(-62); D=Vector((math.cos(a),math.sin(a),0)); T=Vector((-math.sin(a),math.cos(a),0))
    for ww,hh,o,c in ((.24,.78,.0,GYP),(.18,.70,.03,WOOD)): q=[D*(.80+o)-T*ww,D*(.92+o)-T*ww,D*(.92+o)+T*ww,D*(.80+o)+T*ww]; d.add([x for x in q]+[x+Vector((0,0,hh)) for x in q],[(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6)],c)
    d.obj('door',False,1)
LAND=dict(bir=bir,arish=arish,bayt=bayt,burj=burj)
