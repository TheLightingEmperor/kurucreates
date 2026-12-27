"""A small modelling kit over Blender's Python: every call makes one bevelled, named object in metres (x right, y into the room, z up)."""
import bpy, bmesh, math, random, os
from mathutils import Vector, Matrix, Euler, noise
HERE=os.path.dirname(os.path.abspath(__file__));TEX=os.path.join(HERE,'../../studio/tex/')
R=random.Random(7);TAU=math.tau
def srgb(h):
    h=h.lstrip('#');c=[int(h[i:i+2],16)/255 for i in(0,2,4)];return tuple(x/12.92 if x<=.04045 else((x+.055)/1.055)**2.4 for x in c)
# name: colour or (texture, tint), roughness, metalness, normal map + strength, tile size in metres, emission colour + strength
M={}
def mat(name,color='#ffffff',rough=.5,metal=0,tex=None,nrm=None,ns=1.,tile=1.,rtex=None,emit=None,es=0,rot=0,alpha=1,sheen=0,clear=0):
    M[name]=dict(color=color,rough=rough,metal=metal,tex=tex,nrm=nrm,ns=ns,tile=tile,rtex=rtex,emit=emit,es=es,rot=rot,alpha=alpha,sheen=sheen,clear=clear);return name
_img={}
def image(n,data=False):
    if n not in _img: _img[n]=bpy.data.images.load(os.path.abspath(TEX+n+'.webp'));_img[n].colorspace_settings.name='Non-Color' if data else 'sRGB'
    return _img[n]
def material(name):
    if name in bpy.data.materials: return bpy.data.materials[name]
    d=M[name];m=bpy.data.materials.new(name);m.use_nodes=True;nt=m.node_tree;b=nt.nodes['Principled BSDF'];L=nt.links.new
    b.inputs['Base Color'].default_value=(*srgb(d['color']),1);b.inputs['Roughness'].default_value=d['rough'];b.inputs['Metallic'].default_value=d['metal']
    if d['emit']: b.inputs['Emission Color'].default_value=(*srgb(d['emit']),1);b.inputs['Emission Strength'].default_value=d['es']
    if d['tex'] or d['nrm'] or d['rtex']:
        uv=nt.nodes.new('ShaderNodeUVMap');uv.uv_map='UVMap'
        def t(n,data):
            i=nt.nodes.new('ShaderNodeTexImage');i.image=image(n,data);L(uv.outputs[0],i.inputs[0]);return i
        if d['tex']:
            mx=nt.nodes.new('ShaderNodeMix');mx.data_type='RGBA';mx.blend_type='MULTIPLY';mx.inputs[0].default_value=1;mx.inputs[7].default_value=(*srgb(d['color']),1);L(t(d['tex'],False).outputs[0],mx.inputs[6]);L(mx.outputs[2],b.inputs['Base Color'])
        if d['rtex']: L(t(d['rtex'],True).outputs[0],b.inputs['Roughness'])
        if d['nrm']:
            nm=nt.nodes.new('ShaderNodeNormalMap');nm.inputs[0].default_value=d['ns'];nm.uv_map='UVMap';L(t(d['nrm'],True).outputs[0],nm.inputs[1]);L(nm.outputs[0],b.inputs['Normal'])
    return m
# ---------- where new objects go ----------
class S: n=0;m=0;group='furn';at=Matrix();stack=[]
class at:
    """with at((x,y,z), rz=..): everything inside is placed relative to it"""
    def __init__(s,p=(0,0,0),rz=0,rx=0,ry=0,sc=1): s.m=Matrix.Translation(p)@Euler((rx,ry,rz)).to_matrix().to_4x4()@Matrix.Scale(sc,4)
    def __enter__(s): S.stack.append(S.at);S.at=S.at@s.m
    def __exit__(s,*a): S.at=S.stack.pop()
class group:
    def __init__(s,g): s.g=g
    def __enter__(s): s.o=S.group;S.group=s.g
    def __exit__(s,*a): S.group=s.o
def put(me,mt,p=(0,0,0),rot=(0,0,0),bevel=0,seg=2,smooth=.6,sub=0,solid=0,name=None):
    S.n+=1;o=bpy.data.objects.new('%05d'%S.n,me);bpy.context.scene.collection.objects.link(o);me.materials.clear();me.materials.append(material(mt))
    o.matrix_world=S.at@Matrix.Translation(p)@Euler(rot).to_matrix().to_4x4();o['g']=S.group
    if solid: a=o.modifiers.new('s','SOLIDIFY');a.thickness=solid;a.offset=0
    if bevel: a=o.modifiers.new('b','BEVEL');a.width=bevel;a.segments=seg;a.limit_method='ANGLE';a.angle_limit=.6;a.harden_normals=False
    if sub: a=o.modifiers.new('u','SUBSURF');a.levels=a.render_levels=sub
    o['smooth']=smooth;return o
def from_bm(bm): S.m+=1;me=bpy.data.meshes.new('m%05d'%S.m);bm.to_mesh(me);bm.free();return me
def box(mt,s,p,bevel=.004,rot=(0,0,0),seg=2,**k):
    """s = size, p = centre of the underside"""
    bm=bmesh.new();bmesh.ops.create_cube(bm,size=1);bmesh.ops.scale(bm,vec=s,verts=bm.verts);bmesh.ops.translate(bm,vec=(0,0,s[2]/2),verts=bm.verts);return put(from_bm(bm),mt,p,rot,bevel=min(bevel,min(s)*.45),seg=seg,**k)
def cyl(mt,r,h,p,n=32,r2=None,bevel=.003,rot=(0,0,0),**k):
    bm=bmesh.new();bmesh.ops.create_cone(bm,cap_ends=True,segments=n,radius1=r,radius2=r if r2 is None else r2,depth=h);bmesh.ops.translate(bm,vec=(0,0,h/2),verts=bm.verts);return put(from_bm(bm),mt,p,rot,bevel=bevel,**k)
def sph(mt,r,p,sc=(1,1,1),n=28,**k):
    bm=bmesh.new();bmesh.ops.create_uvsphere(bm,u_segments=n,v_segments=n//2,radius=r);bmesh.ops.scale(bm,vec=sc,verts=bm.verts);return put(from_bm(bm),mt,p,smooth=3,**k)
def lathe(mt,pts,p,n=40,rot=(0,0,0),smooth=.7,**k):
    bm=bmesh.new();rows=[]
    for r,z in pts: rows.append([bm.verts.new((0,0,z))] if r<1e-5 else [bm.verts.new((r*math.cos(i/n*TAU),r*math.sin(i/n*TAU),z)) for i in range(n)])
    for a,b in zip(rows,rows[1:]):
        for i in range(n):
            j=(i+1)%n
            if len(a)==1 and len(b)==1:break
            if len(a)==1: bm.faces.new((a[0],b[j],b[i]))
            elif len(b)==1: bm.faces.new((a[i],a[j],b[0]))
            else: bm.faces.new((a[i],a[j],b[j],b[i]))
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces);return put(from_bm(bm),mt,p,rot,smooth=smooth,**k)
def tube(mt,pts,r,n=10,p=(0,0,0),closed=False,res=6,**k):
    """a round bar along a smooth curve through the points"""
    P=[Vector(q) for q in pts];m=len(P);C=[]
    if m==2: C=[P[0],P[1]]
    else:
        for i in range(m if closed else m-1):
            g=(lambda j:P[j%m]) if closed else (lambda j:P[max(0,min(m-1,j))]);a,b,c,d=g(i-1),g(i),g(i+1),g(i+2)
            for j in range(res): t=j/res;C.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
        if not closed:C.append(P[-1])
    bm=bmesh.new();L=len(C);rows=[];up=None
    for i in range(L):
        t=(C[(i+1)%L]-C[i-1]) if closed else (C[min(L-1,i+1)]-C[max(0,i-1)]);t.normalize()
        if up is None: up=t.orthogonal().normalized()
        up=(up-t*up.dot(t)).normalized();s=t.cross(up);rows.append([bm.verts.new(C[i]+(up*math.cos(q/n*TAU)+s*math.sin(q/n*TAU))*r) for q in range(n)])
    for i in range(L if closed else L-1):
        A,B=rows[i],rows[(i+1)%L]
        for j in range(n): bm.faces.new((A[j],A[(j+1)%n],B[(j+1)%n],B[j]))
    if not closed: bm.faces.new(rows[0][::-1]);bm.faces.new(rows[-1])
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces);k.setdefault('smooth',1.2);return put(from_bm(bm),mt,p,**k)
def rod(mt,a,b,r,n=12,**k):
    a,b=Vector(a),Vector(b);d=b-a;o=cyl(mt,r,d.length,(0,0,0),n=n,bevel=0,**k);o.matrix_world=S.at@Matrix.Translation(a)@d.to_track_quat('Z','Y').to_matrix().to_4x4();return o
def rrect(w,h,r,cx=0,cy=0,n=6):
    out=[]
    for (x,y,a) in((w/2-r,h/2-r,0),(-w/2+r,h/2-r,1),(-w/2+r,-h/2+r,2),(w/2-r,-h/2+r,3)):
        for i in range(n+1): t=(a+i/n)*math.pi/2;out.append((cx+x+r*math.cos(t),cy+y+r*math.sin(t)))
    return out
def plate(mt,outer,holes,depth,p,rot=(0,0,0),bevel=0,**k):
    """a flat shape in its own xy plane, with holes, extruded upward by depth"""
    from mathutils.geometry import tessellate_polygon
    loops=[[(q[0],q[1]) for q in l] for l in [outer]+list(holes)];flat=[q for l in loops for q in l];tri=tessellate_polygon([[Vector((x,y,0)) for x,y in l] for l in loops])
    bm=bmesh.new();lo=[bm.verts.new((x,y,0)) for x,y in flat];hi=[bm.verts.new((x,y,depth)) for x,y in flat]
    for t in tri:
        for vs in((lo[t[0]],lo[t[1]],lo[t[2]]),(hi[t[2]],hi[t[1]],hi[t[0]])):
            try: bm.faces.new(vs)
            except ValueError: pass
    i=0
    for l in loops:
        n=len(l)
        for j in range(n): bm.faces.new((lo[i+j],lo[i+(j+1)%n],hi[i+(j+1)%n],hi[i+j]))
        i+=n
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bmesh.ops.dissolve_limit(bm,angle_limit=.01,verts=bm.verts,edges=bm.edges,delimit={'NORMAL'}) if not holes else None
    return put(from_bm(bm),mt,p,rot,bevel=bevel,**k)
def cushion(mt,s,p,rot=(0,0,0),puff=.5,wr=.006,n=14,seed=0,**k):
    """an upholstered block: soft edges, a little sag, a few wrinkles"""
    bm=bmesh.new();bmesh.ops.create_cube(bm,size=2);bmesh.ops.subdivide_edges(bm,edges=bm.edges,cuts=n,use_grid_fill=True)
    e=2.0+6*(1-puff)
    for v in bm.verts:
        x,y,z=v.co;m=max(abs(x),abs(y),abs(z));l=(abs(x)**e+abs(y)**e+abs(z)**e)**(1/e);q=Vector((x,y,z))*(m/l) ;v.co=Vector((q.x*s[0]/2,q.y*s[1]/2,q.z*s[2]/2))
    for v in bm.verts:
        q=v.co;nz=noise.noise(Vector((q.x*5+seed*3.1,q.y*5,q.z*7)))*wr+noise.noise(Vector((q.x*17+seed,q.y*17,q.z*17)))*wr*.4;v.co+=q.normalized()*nz
    bmesh.ops.translate(bm,vec=(0,0,s[2]/2),verts=bm.verts);return put(from_bm(bm),mt,p,rot,smooth=3,**k)
def leaf(bm,base,direction,up,L,W,bend=.5,fold=.18,n=6,cut=0):
    d=Vector(direction).normalized();s=d.cross(Vector(up)).normalized();u=s.cross(d).normalized();prev=None
    for i in range(n+1):
        t=i/n;w=W*math.sin(math.pi*min(1,t**.75))**.9*(1 if not cut else (1-.35*(i%2)*(0<i<n)));c=Vector(base)+d*(L*t)*(1-bend*t*.25)-u*0+Vector((0,0,-1))*(bend*L*t*t*.6);r=[bm.verts.new(c-s*w*.5+u*w*fold),bm.verts.new(c),bm.verts.new(c+s*w*.5+u*w*fold)]
        if prev:
            for a in(0,1): bm.faces.new((prev[a],prev[a+1],r[a+1],r[a]))
        prev=r
# ---------- lights, only for baking ----------
def area(p,rot,size,watts,color='#ffffff',shape='RECTANGLE',spread=None):
    l=bpy.data.lights.new('l','AREA');l.shape=shape;l.size=size[0];l.size_y=size[1];l.energy=watts;l.color=srgb(color)
    if spread:l.spread=spread
    o=bpy.data.objects.new('l',l);o.matrix_world=S.at@Matrix.Translation(p)@Euler(rot).to_matrix().to_4x4();bpy.context.scene.collection.objects.link(o);return o
def spot(p,to,watts,color='#ffd9a8',angle=.8,blend=.6,r=.04):
    l=bpy.data.lights.new('l','SPOT');l.energy=watts;l.color=srgb(color);l.spot_size=angle;l.spot_blend=blend;l.shadow_soft_size=r;o=bpy.data.objects.new('l',l);p=S.at@Vector(p);to=S.at@Vector(to);o.matrix_world=Matrix.Translation(p)@(to-p).to_track_quat('-Z','Y').to_matrix().to_4x4();bpy.context.scene.collection.objects.link(o);return o
def point(p,watts,color='#ffc98a',r=.05):
    l=bpy.data.lights.new('l','POINT');l.energy=watts;l.color=srgb(color);l.shadow_soft_size=r;o=bpy.data.objects.new('l',l);o.location=S.at@Vector(p);bpy.context.scene.collection.objects.link(o);return o
