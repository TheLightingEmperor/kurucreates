"""Rebuilds the captured room (_shots/room*, see dump.cjs) in Blender and lights it. Two layers of light:
   'warm' is everything the wall switch controls; 'cool' is the night outside, the neon and the screens."""
import sys,os;sys.path.insert(0,os.environ['S']+'/bpy')
import bpy,numpy as np,json,math
from mathutils import Vector
HERE=os.path.dirname(os.path.abspath(__file__));IN=os.path.join(HERE,'../../_shots/')
L=json.load(open(IN+'room.json'))
P3=np.fromfile(IN+'room_P.bin','f4').reshape(-1,3);N3=np.fromfile(IN+'room_N.bin','f4').reshape(-1,3);I=np.fromfile(IN+'room_I.bin','u4').reshape(-1,3)
toB=lambda a:np.stack([a[...,0],-a[...,2],a[...,1]],-1)       # three.js (y up) to Blender (z up)
P=toB(P3);N=toB(N3);V=lambda x,y,z:Vector((x,-z,y))
for x in L:
    x.setdefault('path','')
    if x['path'].startswith('walls/') and max(x['col'])<.06: x['path']='brickwall'
def lin(h): h=h.lstrip('#');return [((int(h[i:i+2],16)/255+.055)/1.055)**2.4 for i in(0,2,4)]
# what a surface gives back. The painted textures in the browser are richer than their average, so nudge a few.
def albedo(x):
    c=np.array(x['col'][:3]);m=c.max();q=x['path']
    for k,v in PAINT.items():
        if (k in q or (k=='floor@' and q=='floor')) and (k!='couch/' or (c[1]>c[0] and 'cat' not in q)): return np.array(v)
    if x['metal']>.5: c=c*.6
    return np.clip(np.maximum(c,.012),0,.82)
PAINT={'velvet@':(.10,.14,.05)}
GLOW_K={'neon':7.,'screen':10.,'aiScreen':16.,'zoneAI':5.,'pc':2.2,'arcade':2.4,'ledPanel':1.5,'vanraj':5.,'fridge':1.2,'ugcRig':3.,'uiMonitor':14.,'uiTablet':8.,'uiPhone':8.,'streamDeck':1.,'hologram':1.2,'console':8.,'pegboard':2.5,'printer':1.5}
def material(name,kind):
    m=bpy.data.materials.new(name);m.use_nodes=True;nt=m.node_tree;b=nt.nodes['Principled BSDF'];a=nt.nodes.new('ShaderNodeAttribute');a.attribute_name='Col'
    if kind=='surface': nt.links.new(a.outputs['Color'],b.inputs['Base Color']);b.inputs['Roughness'].default_value=.75;b.inputs['Specular IOR Level'].default_value=.3
    else:
        e=nt.nodes.new('ShaderNodeEmission');nt.links.new(a.outputs['Color'],e.inputs['Color']);nt.links.new(e.outputs['Emission'],nt.nodes['Material Output'].inputs['Surface'])
    return m
def mesh(name,p,tri,col,mat,n=None):
    me=bpy.data.meshes.new(name);me.vertices.add(len(p));me.vertices.foreach_set('co',p.astype('f4').ravel());k=len(tri);me.loops.add(k*3);me.loops.foreach_set('vertex_index',tri.astype('i4').ravel());me.polygons.add(k);me.polygons.foreach_set('loop_start',np.arange(0,k*3,3,dtype='i4'));me.materials.append(mat)
    ca=me.color_attributes.new('Col','FLOAT_COLOR','POINT');ca.data.foreach_set('color',np.c_[col,np.ones(len(col))].astype('f4').ravel());me.update()
    if n is not None: me.normals_split_custom_set_from_vertices([tuple(v) for v in n])
    o=bpy.data.objects.new(name,me);bpy.context.scene.collection.objects.link(o);return o
def lamp(kind,p,color,watts,layer,size=.05,at=None,**k):
    d=bpy.data.lights.new(layer,kind);d.color=color;d.energy=watts*GAIN[layer];o=bpy.data.objects.new(layer,d);o.location=V(*p);bpy.context.scene.collection.objects.link(o);o['layer']=layer
    if kind in('POINT','SPOT'): d.shadow_soft_size=size
    if kind=='AREA': d.shape='RECTANGLE';d.size,d.size_y=size
    if kind=='SUN': d.angle=size
    if kind=='SPOT': d.spot_size=k.get('cone',1.);d.spot_blend=k.get('blend',.6)
    if at is not None: o.rotation_euler=(V(*at)-V(*p)).to_track_quat('-Z','Y').to_euler()
    return o
WARM=(1,.66,.37);AMBER=(1,.56,.25)
def find(s): return [x for x in L if s in x['path']]
GAIN={'warm':2.7,'cool':2.9}
def lights():
    # ---- warm: the lamps
    lamp('POINT',(1.28,1.50,-.86),WARM,40,'warm',.07)                                   # floor lamp, inside its shade
    lamp('POINT',(1.28,1.44,-.86),WARM,13,'warm',.16).data['through']=1                  # what comes through the linen
    lamp('POINT',(-1.75,1.96,.05),(1,.72,.46),30,'warm',.20).data['through']=1           # paper pendant
    lamp('SPOT',(-1.56,1.31,-2.55),WARM,30,'warm',.03,at=(-1.35,.72,-2.42),cone=1.9,blend=.7).data['through']=1
    lamp('SPOT',(-1.81,2.48,1.67),(1,.80,.58),75,'warm',.05,at=(-2.05,.2,1.98),cone=.85,blend=.8)   # over the scrambler
    lamp('POINT',(1.82,.56,.6),AMBER,1.6,'warm',.015).data['through']=1                  # candle
    b=[x for x in L if x['kind']=='glow' and x.get('inst')==79][0];q=P3[b['v0']:b['v1']].reshape(79,-1,3).mean(1)
    for p in q: lamp('POINT',tuple(p),AMBER,.42,'warm',.03).data['through']=1            # the string of bulbs
    lamp('AREA',(-2.2,2.62,-2.72),WARM,5,'warm',(.9,.05),at=(-2.2,1.2,-2.85))            # a strip over the bookshelf
    lamp('POINT',(2.45,2.45,2.2),WARM,9,'warm',.25).data['through']=1;lamp('POINT',(2.9,2.4,-.1),WARM,5,'warm',.25).data['through']=1   # so the door and the console are not left in the dark
    # ---- cool: what stays when the lamps go off
    lamp('SUN',(4.6,5.4,-8.2),(.50,.66,1),2.6,'cool',.02,at=(.9,0,.6))
    lamp('AREA',(2.2,1.68,-3.12),(.33,.48,1),70,'cool',(2.0,1.45),at=(2.2,1.3,0))        # night sky in the window
    lamp('AREA',(3.36,1.65,-.1),(.72,.82,1),16,'cool',(1.7,1.0),at=(0,1.2,-.1))         # the film on the wall
    lamp('AREA',(-.75,1.22,-2.60),(.66,.80,1),11,'cool',(1.1,.34),at=(-.75,1.15,-1.2))   # monitors on his face
    lamp('AREA',(-3.36,1.62,-.75),(.62,1,.70),6,'cool',(1.9,.95),at=(0,1.2,-.75))        # agent wall
def build(emit=True):
    """all surfaces that block or bounce light, as one mesh; glowing things as another; both without the lightless extras"""
    S=material('surface','surface');G={k:material('glow_'+k,'glow') for k in('warm','cool')};objs={}
    def join(items,name,mat,colf,ns=None):
        if not items: return
        ps=[];ts=[];cs=[];o=0
        for x in items: a=P[x['v0']:x['v1']];t=I[x['i0']//3:x['i1']//3]-x['v0'];ps.append(a);ts.append(t+o);cs.append(np.repeat(np.asarray(colf(x))[None],len(a),0));o+=len(a)
        objs[name]=mesh(name,np.concatenate(ps),np.concatenate(ts),np.concatenate(cs),mat);return objs[name]
    solid=[x for x in L if x['kind']=='bake' and x['vis'] and 'moonShaft' not in x['path']]
    live=[x for x in L if x['kind']=='live' and ('man' in x['path'] or 'cat' in x['path']) and x['alpha']==1 and x['vis'] and x['n']>200]
    shade=[x for x in solid if max(x['em'])>.05 and any(k in x['path'] for k in('floorLamp','pendant'))];
    join([x for x in solid if x not in shade and 'frontWall' not in x['path']],'room',S,albedo);join([x for x in solid if 'frontWall' in x['path']],'front',S,albedo).visible_camera=False;join(live,'man',S,albedo)
    if emit:
        def g(x):
            k=next((v for n,v in GLOW_K.items() if n in x['path']),1.);c=np.array(x['em'][:3]);return c*k
        cool=[x for x in L if x['kind']=='glow' and x['vis'] and not x['add'] and x['alpha']==1 and not x.get('inst') and max(x['em'])>.02 and not any(k in x['path'] for k in('floorLamp','deskLamp','coffeeTable','designSpot','cat','projector'))]
        join(cool,'glow_cool',G['cool'],g)
        o=join(shade,'glow_warm',G['warm'],lambda x:np.array([1,.62,.32])*(5. if 'pendant' in x['path'] else 4.))
        if o: o.visible_shadow=False;o.visible_diffuse=False
    lights()
    for o in bpy.context.scene.objects:
        if o.type=='LIGHT' and o.data.get('through'): o.visible_shadow=True
    return objs
def layer(which):
    """light only one layer: 'warm', 'cool' or 'both'"""
    for o in bpy.context.scene.objects:
        k=o.get('layer') or ('warm' if o.name=='glow_warm' else 'cool' if o.name=='glow_cool' else None)
        if k: o.hide_render=which!='both' and k!=which
