"""Ray-traces the room's stored light.   S=scratch python bake.py [samples] [wall atlas] [furniture atlas]
   Reads _shots/room* (dump.cjs), writes $S/st/room.npz; pack.py turns that into room/light/."""
import sys,os,time;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
T0=time.time();log=lambda *a:print(round(time.time()-T0),*a,flush=True)
from scene import *
import scene,importlib.util as u
SPP=int(sys.argv[1]) if len(sys.argv)>1 else 64;SIZE={'A':int(sys.argv[2]) if len(sys.argv)>2 else 3072,'B':int(sys.argv[3]) if len(sys.argv)>3 else 2048}
import pyoidn,xatlas
bpy.ops.wm.read_factory_settings(use_empty=True);objs=scene.build();sc=bpy.context.scene
sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=SPP;sc.cycles.use_denoising=False;sc.cycles.max_bounces=6;sc.cycles.diffuse_bounces=5;sc.cycles.caustics_reflective=sc.cycles.caustics_refractive=False;sc.cycles.sample_clamp_indirect=5;sc.cycles.use_adaptive_sampling=False
SHELL=('walls/','brickwall','frontWall/','ceiling/','floor@','rug','beam');DENS={'floor':1.25,'rug':1.25,'ceiling/':.5,'frontWall/':.5,'beam':.7,'brickwall':.9,'walls/':.8}
sets={'A':[],'B':[],'V':[]}
for x in L:
    if x['kind']!='bake': continue
    p=P[x['v0']:x['v1']];t=I[x['i0']//3:x['i1']//3]-x['v0'];q=p[t];e=np.stack([np.linalg.norm(q[:,i]-q[:,(i+1)%3],axis=1) for i in range(3)],1).max(1);a=np.linalg.norm(np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0]),axis=1)/2;ba=a[e>.14].sum()
    shell=x['path']=='floor' or any(k in x['path'] for k in SHELL)
    x['t']=t;x['set']='A' if shell else 'B' if (not x['inst'] and x['vis'] and x['alpha']==1 and ba>.03 and ba>.3*a.sum() and x['n']<9000) else 'V'
    if x['set']!='V':   # faces nobody can see (backs of walls, the slab under the floor) get no texels
        c=q.mean(1);x['ok']=(np.abs(c[:,0])<3.601)&(c[:,1]>-3.001)&(c[:,1]<3.001)&(c[:,2]>-.002)&(c[:,2]<2.902)&(a>1e-9)
        if x['ok'].sum()==0: x['set']='V'
    sets[x['set']].append(x)
log({k:(len(v),sum(x['n']*max(1,x['inst']) for x in v)) for k,v in sets.items()})
def dens(x): return next((v for k,v in DENS.items() if k in x['path']),1.)
def pack(k):
    SZ=SIZE[k];co=xatlas.ChartOptions();co.max_iterations=1;co.max_cost=2.5;co.normal_seam_weight=4;lo,hi=10.,260.;best=None
    ms=[((P[x['v0']:x['v1']]*dens(x)).astype('f4'),x['t'][x['ok']].astype('u4'),N[x['v0']:x['v1']].astype('f4')) for x in sets[k]]
    for _ in range(8):
        t=(lo+hi)/2;at=xatlas.Atlas();[at.add_mesh(p,f,n) for p,f,n in ms];po=xatlas.PackOptions();po.resolution=SZ;po.padding=3;po.bilinear=True;po.texels_per_unit=t;at.generate(co,po)
        if at.atlas_count==1 and at.width<=SZ and at.height<=SZ: lo=t;best=(t,at)
        else: hi=t
        if best and hi-lo<3: break
    t,at=best;log(k,'texels/m',round(t),'use',round(at.utilization,2),'charts',at.chart_count,'verts',sum(len(at[i][0]) for i in range(len(ms))))
    for i,x in enumerate(sets[k]): vm,ix,uv=at[i];x['vm']=vm.astype('i4');x['ix']=ix.astype('i4');x['uv']=uv*[at.width/SZ,at.height/SZ]
for k in'AB': pack(k)
# receivers: their own meshes, invisible to every ray, so the room's real surfaces do all the blocking and bouncing
R={}
flat=bpy.data.materials.new('recv');flat.use_nodes=True
def recv(name,p,n,tri,uv=None):
    o=mesh(name,p,tri,np.ones((len(p),3))*.8,flat,n);o.visible_camera=o.visible_diffuse=o.visible_glossy=o.visible_transmission=o.visible_shadow=False
    if uv is not None: l=o.data.uv_layers.new(name='LM');l.data.foreach_set('uv',uv[tri.ravel()].astype('f4').ravel())
    R[name]=o;return o
for k in'AB':
    o=0;p=[];n=[];t=[];w=[]
    for x in sets[k]: p.append(P[x['v0']:x['v1']][x['vm']]);n.append(N[x['v0']:x['v1']][x['vm']]);t.append(x['ix']+o);w.append(x['uv']);o+=len(x['vm'])
    p=np.concatenate(p);n=np.concatenate(n);recv(k,p+n*.0006,n,np.concatenate(t),np.concatenate(w))
# vertices: every distinct point and direction once
idx=np.concatenate([np.arange(x['v0'],x['v1']) for x in sets['V']]);key=np.round(np.c_[P[idx]*2500,N[idx]*6]).astype('i4');_,fi,iv=np.unique(key,axis=0,return_index=True,return_inverse=True);iv=iv.ravel();up=P[idx][fi];un=np.nan_to_num(N[idx][fi]);un[np.linalg.norm(un,axis=1)<.5]=(0,0,1)
un/=np.maximum(np.linalg.norm(un,axis=1,keepdims=True),1e-6);log('vertices',len(idx),'distinct',len(fi))
# each becomes a tiny triangle lying on the surface
a=np.where(np.abs(un[:,2:3])<.9,[[0,0,1.]],[[1.,0,0]]);u_=np.cross(a,un);u_/=np.linalg.norm(u_,axis=1,keepdims=True);v_=np.cross(un,u_);r=.0012;c=up+un*.0012
W=int(np.ceil(np.sqrt(len(up))));tp=np.stack([c+u_*r,c-u_*r*.5+v_*r*.87,c-u_*r*.5-v_*r*.87],1).reshape(-1,3);g=np.arange(len(up));cx=(g%W+.5)/W;cy=(g//W+.5)/W;h=.4/W;k_=.95/W
tu=np.stack([np.c_[cx-h,cy-h],np.c_[cx+k_,cy-h],np.c_[cx-h,cy+k_]],1).reshape(-1,2)   # covers its own texel's centre and no other
recv('V',tp,np.repeat(un,3,0),np.arange(len(tp)).reshape(-1,3),tu);SIZE['V']=W
def bake(k,which,spp):
    sz=SIZE[k];scene.layer(which);sc.cycles.samples=spp;im=bpy.data.images.new('b',sz,sz,float_buffer=True,alpha=True);im.colorspace_settings.name='Non-Color';nt=flat.node_tree;q=nt.nodes.get('BAKE') or nt.nodes.new('ShaderNodeTexImage');q.name='BAKE';q.image=im;nt.nodes.active=q
    for n,o in R.items(): o.hide_render=n!=k
    bpy.ops.object.select_all(action='DESELECT');o=R[k];o.select_set(True);bpy.context.view_layer.objects.active=o
    bpy.ops.object.bake(type='DIFFUSE',pass_filter={'DIRECT','INDIRECT'},margin=0 if k=='V' else 6,margin_type='EXTEND',use_clear=True);a=np.empty(sz*sz*4,'f4');im.pixels.foreach_get(a);bpy.data.images.remove(im);a=np.nan_to_num(np.clip(a.reshape(sz,sz,4)[...,:3],0,40))
    if k!='V': a=np.maximum(pyoidn.denoise(np.ascontiguousarray(a),hdr=True,filter_type='RTLightmap'),0)
    log('baked',k,which,'99%',round(float(np.percentile(a,99)),2));return a
from scipy.spatial import cKDTree
near=cKDTree(np.c_[up,un*.035]).query(np.c_[up,un*.035],k=12,distance_upper_bound=.045,workers=-1)
def smooth(v):
    """blend each point with close neighbours that face the same way: removes grain, keeps edges and contact shadows"""
    d,j=near;ok=np.isfinite(d);j=np.where(ok,j,0);w=np.exp(-(d/.018)**2)*ok
    for _ in range(2):
        q=np.sqrt(v)[j];m=np.median(np.where(ok[...,None],q,q[:,:1]),1);dl=np.abs(q-m[:,None]).sum(-1);ww=w*np.exp(-(dl/(.10+.35*m.mean(1,keepdims=True)))**2)+1e-6*ok;v=((q*ww[...,None]).sum(1)/ww.sum(1,keepdims=True))**2
    return v
out={}
for which in('warm','cool'):
    for k in'AB': out[f'{k}_{which}']=bake(k,which,SPP).astype('f2')
    v=smooth(bake('V',which,SPP*4).reshape(-1,3)[:len(up)]);out[f'V_{which}']=v[iv].astype('f2')
np.savez(os.environ['S']+'/st/room.npz',idx=idx,**out)
import pickle;pickle.dump([{k:x.get(k) for k in('id','set','n','inst','v0','v1','vm','ix','uv','path')} for x in L if x['kind']=='bake'],open(os.environ['S']+'/st/room.pkl','wb'));log('done')
