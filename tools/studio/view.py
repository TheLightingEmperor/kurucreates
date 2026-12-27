"""python view.py out.png w h samples "x,y,z,tx,ty,tz,fov;..."  — quick ray-traced stills of the scene, denoised"""
import sys,os;sys.path.insert(0,os.environ['S']+'/bpy');sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import bpy,numpy as np,time,math
from PIL import Image
from mathutils import Vector
def setup(samples):
    sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=samples;sc.cycles.use_denoising=False;sc.cycles.max_bounces=6;sc.cycles.diffuse_bounces=4;sc.cycles.glossy_bounces=3;sc.cycles.caustics_reflective=sc.cycles.caustics_refractive=False;sc.cycles.sample_clamp_indirect=6;sc.cycles.use_adaptive_sampling=True;sc.cycles.adaptive_threshold=.04;return sc
def denoise(col,lightmap=False):
    import pyoidn
    return pyoidn.denoise(np.ascontiguousarray(col.astype(np.float32)),hdr=True,filter_type='RTLightmap' if lightmap else 'RT')
def tonemap(c):
    c=c*1.05;a=c*(c+.0245786)-.000090537;b=c*(.983729*c+.4329510)+.238081;c=np.clip(a/b,0,1);return np.where(c<=.0031308,c*12.92,1.055*np.maximum(c,1e-6)**(1/2.4)-.055)
def finish():
    """apply modifiers, set smoothing and unit-true UVs"""
    import uvs;uvs.prepare()
def shots(out,w,h,samples,cams,cols=2):
    sc=setup(samples);sc.render.resolution_x=w;sc.render.resolution_y=h;sc.render.image_settings.file_format='OPEN_EXR';sc.view_settings.view_transform='Raw' if 'Raw' in [x.name for x in type(sc.view_settings).bl_rna.properties['view_transform'].enum_items] else sc.view_settings.view_transform
    c=bpy.data.cameras.new('c');co=bpy.data.objects.new('c',c);sc.collection.objects.link(co);sc.camera=co;ims=[]
    for k in cams:
        co.location=k[:3];co.rotation_euler=(Vector(k[3:6])-Vector(k[:3])).to_track_quat('-Z','Y').to_euler();c.sensor_fit='VERTICAL';c.angle=math.radians(k[6]);c.clip_start=.02;t=time.time();p=out+'.exr';sc.render.filepath=p;bpy.ops.render.render(write_still=True);im=bpy.data.images.load(p);a=np.array(im.pixels[:],np.float32).reshape(h,w,-1)[::-1,:,:3];bpy.data.images.remove(im);ims.append(tonemap(denoise(a)));print('shot',round(time.time()-t,1))
    n=len(ims);cols=min(cols,n);rows=-(-n//cols);S_=np.zeros((h*rows,w*cols,3))
    for i,a in enumerate(ims): S_[i//cols*h:(i//cols+1)*h,i%cols*w:(i%cols+1)*w]=a
    Image.fromarray((np.clip(S_,0,1)*255).astype(np.uint8)).save(out)
if __name__=='__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True)
    T0=time.time();import arch
    arch.build()
    try:
        import furnish;furnish.build()
    except ImportError as e: print('no furniture yet',e)
    print('built',round(time.time()-T0,1),len(bpy.data.objects));finish();print('finished',round(time.time()-T0,1),sum(len(o.data.polygons) for o in bpy.context.scene.objects if o.type=='MESH'));o,w,h,s,c=sys.argv[1:6];shots(o,int(w),int(h),int(s),[list(map(float,x.split(','))) for x in c.split(';')])
