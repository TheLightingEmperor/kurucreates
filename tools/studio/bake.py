"""Bakes the studio's light and writes studio/studio.glb + studio/light*.webp + studio/layout.json.
   python bake.py [samples] [atlas size]      about 15 minutes on four cores"""
import sys,os;sys.path.insert(0,os.environ.get('S','')+'/bpy');sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import bpy,numpy as np,time,json,struct,math
from PIL import Image
from view import setup,denoise
from bk import M,srgb,HERE
OUT=os.path.join(HERE,'../../studio/');T0=time.time();log=lambda *a:print(round(time.time()-T0),*a,flush=True)
SPP=int(sys.argv[1]) if len(sys.argv)>1 else 64;SZ=int(sys.argv[2]) if len(sys.argv)>2 else 2048;SIZE={'L0':int(sys.argv[3]) if len(sys.argv)>3 else SZ,'L1':SZ}
bpy.ops.wm.read_factory_settings(use_empty=True)
import arch,furnish,uvs
arch.build();furnish.build();uvs.prepare();sc=setup(SPP);sc.cycles.use_adaptive_sampling=False
DENS={'oak':1.35,'ceiling':.36,'plaster':.62,'clay':.8,'concrete':.7,'walnutv':.30,'black':.45,'steel':.3,'void':.1,'joinery':1.05,'rug':1.2}
sets={'L0':[],'L1':[],'V':[]}
for o in list(sc.objects):
    if o.type!='MESH': continue
    if o['g']=='ghost' or not len(o.data.polygons): continue
    n=len(o.data.vertices);co=np.empty(n*3,np.float32);o.data.vertices.foreach_get('co',co);co=co.reshape(-1,3);d=(co.max(0)-co.min(0));m=M[o.data.materials[0].name]
    if m['es']: k='V'
    elif d.max()<.46 or (o['g']!='arch' and n>1500 and d.max()<1.0) or m['metal']>.5: k='V'
    elif o.data.materials[0].name in('leaf','leafd','leafl','sage','stem'): k='V'
    else: k='L0' if o['g']=='arch' else 'L1'
    o['dens']=DENS.get(o.data.materials[0].name,1.);sets[k].append(o)
log({k:(len(v),sum(len(o.data.polygons) for o in v)) for k,v in sets.items()})
def arrays(obs):
    """triangulated arrays for a set: per corner position, normal, uv; per triangle material"""
    P=[];N_=[];U=[];T=[];D=[]
    for o in obs:
        me=o.data;me.calc_loop_triangles();nt=len(me.loop_triangles);li=np.empty(nt*3,int);me.loop_triangles.foreach_get('loops',li);vi=np.empty(len(me.loops),int);me.loops.foreach_get('vertex_index',vi);co=np.empty(len(me.vertices)*3,np.float32);me.vertices.foreach_get('co',co);cn=np.empty(len(me.loops)*3,np.float32);me.corner_normals.foreach_get('vector',cn);uv=np.empty(len(me.loops)*2,np.float32);me.uv_layers['UVMap'].data.foreach_get('uv',uv)
        P.append(co.reshape(-1,3)[vi[li]]);N_.append(cn.reshape(-1,3)[li]);U.append(uv.reshape(-1,2)[li]);T+= [me.materials[0].name]*nt;D.append(np.full(nt,o['dens'],np.float32))
    return np.concatenate(P),np.concatenate(N_),np.concatenate(U),np.array(T),np.concatenate(D)
def mesh_from(P,T,name,uv=None):
    me=bpy.data.meshes.new(name);n=len(P);me.vertices.add(n);me.vertices.foreach_set('co',P.astype(np.float32).ravel());me.loops.add(n);me.loops.foreach_set('vertex_index',np.arange(n));me.polygons.add(n//3);me.polygons.foreach_set('loop_start',np.arange(0,n,3))
    names=sorted(set(T));ix={m:i for i,m in enumerate(names)};[me.materials.append(bpy.data.materials[m]) for m in names];me.polygons.foreach_set('material_index',np.array([ix[t] for t in T]))
    if uv is not None:
        for nm,a in uv.items(): l=me.uv_layers.new(name=nm);l.data.foreach_set('uv',a.astype(np.float32).ravel())
    me.update();return me
import xatlas
A={k:arrays(v) for k,v in sets.items()};UV2={}
def pack(k):
    SZ=SIZE[k]
    P,_,_,T,D=A[k];key=np.round(P*20000).astype(np.int64);_,first,inv=np.unique(np.c_[key],axis=0,return_index=True,return_inverse=True);inv=inv.ravel()
    # objects must stay apart even where they touch: number them into the key
    best=None;co=xatlas.ChartOptions();co.max_iterations=1;co.max_cost=2.5;co.normal_seam_weight=4
    s=np.repeat(np.sqrt(1.0)*D,3)[:,None]   # denser parts are drawn larger in the atlas
    F=np.arange(len(P)).reshape(-1,3);V=(P*s).astype(np.float32);k2=np.round(np.c_[V,np.repeat(D,3)]*20000).astype(np.int64);_,fi,iv=np.unique(k2,axis=0,return_index=True,return_inverse=True);iv=iv.ravel();VV=V[fi];FF=iv.reshape(-1,3).astype(np.uint32);good=(FF[:,0]!=FF[:,1])&(FF[:,1]!=FF[:,2])&(FF[:,0]!=FF[:,2])
    at=xatlas.Atlas();at.add_mesh(VV,FF[good]);at.compute_charts(co) if hasattr(at,'compute_charts') else None
    lo,hi=4.,240.
    for _ in range(8):
        t=(lo+hi)/2;at=xatlas.Atlas();at.add_mesh(VV,FF[good]);po=xatlas.PackOptions();po.resolution=SZ;po.padding=3;po.bilinear=True;po.texels_per_unit=t;at.generate(co,po)
        ok=at.atlas_count==1 and at.width<=SZ and at.height<=SZ
        if ok: lo=t;best=(t,at)
        else: hi=t
        if best and hi-lo<4: break
    t,at=best;vm,idx,uv=at[0];uv=uv*[at.width/SZ,at.height/SZ];out=np.zeros((len(P),2));out[np.nonzero(np.repeat(good,3))[0]]=uv[idx.ravel()];log(k,'texels/m',round(t,1),'use',round(at.utilization,2),'charts',at.chart_count);return out
for k in('L0','L1'): UV2[k]=pack(k)
# the bake sees plain surfaces: no bump, and one mesh per set
for m in bpy.data.materials:
    if m.use_nodes:
        b=m.node_tree.nodes.get('Principled BSDF')
        for l in list(b.inputs['Normal'].links): m.node_tree.links.remove(l)
obj={}
for k in sets:
    P,_,U,T,_=A[k];me=mesh_from(P,T,k,{'UVMap':U,**({'LM':UV2[k]} if k in UV2 else {})});o=bpy.data.objects.new(k,me);obj[k]=o
for v in sets.values():
    for o in v: bpy.data.objects.remove(o)
for o in obj.values(): sc.collection.objects.link(o)
def select(o): bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o
LIGHT={}
for k in('L0','L1'):
    SZ=SIZE[k];im=bpy.data.images.new('bake'+k,SZ,SZ,float_buffer=True,alpha=True);im.colorspace_settings.name='Non-Color';o=obj[k]
    for m in o.data.materials:
        nt=m.node_tree;n=nt.nodes.get('BAKE') or nt.nodes.new('ShaderNodeTexImage');n.name='BAKE';n.image=im;nt.nodes.active=n
    o.data.uv_layers.active=o.data.uv_layers['LM'];select(o);log('baking',k);bpy.ops.object.bake(type='DIFFUSE',pass_filter={'DIRECT','INDIRECT'},margin=6,margin_type='EXTEND',use_clear=True)
    a=np.array(im.pixels[:],np.float32).reshape(SZ,SZ,4)[...,:3];np.save(os.environ.get('S','/tmp')+f'/st/{k}.npy',a);LIGHT[k]=np.maximum(denoise(np.nan_to_num(np.clip(a,0,60)),True),0);log('baked',k,float(np.percentile(a,99)))
o=obj['V'];at=o.data.color_attributes.new('vl','FLOAT_COLOR','CORNER');o.data.color_attributes.active_color=at;sc.render.bake.target='VERTEX_COLORS';select(o);sc.cycles.samples=SPP*3;log('baking V');bpy.ops.object.bake(type='DIFFUSE',pass_filter={'DIRECT','INDIRECT'},target='VERTEX_COLORS');v=np.empty(len(o.data.loops)*4,np.float32);at.data.foreach_get('color',v);v=np.clip(v.reshape(-1,4)[:,:3],0,40)
# average the light where corners meet smoothly
P,N_,_,T,_=A['V'];key=np.round(np.c_[P*4000,N_*8]).astype(np.int64);_,iv=np.unique(key,axis=0,return_inverse=True);iv=iv.ravel();c=np.bincount(iv);v=np.stack([np.bincount(iv,v[:,q])/c for q in range(3)],1)[iv];log('baked V')
np.savez(os.environ.get('S','/tmp')+'/st/baked.npz',V=v,L0=LIGHT['L0'],L1=LIGHT['L1'],**{f'{k}_{n}':a for k in A for n,a in zip('PNUT',A[k])},**{f'{k}_LM':UV2[k] for k in UV2})
json.dump(M,open(os.environ.get('S','/tmp')+'/st/mats.json','w'));log('done')
