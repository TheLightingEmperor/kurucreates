import sys,os;sys.path.insert(0,os.environ['S']+'/bpy');sys.path.insert(0,'.')
import bpy,time;bpy.ops.wm.read_factory_settings(use_empty=True)
import arch,furnish as f
T=time.time()
def t(n,g):
    a=time.time();g();print(n,round(time.time()-a,2),len(bpy.data.objects),flush=True)
t('arch',arch.build);t('mats',f.mats)
for n in 'sofa lounge cinema board desk plinth shelf entrance windowside ghosts'.split(): t(n,getattr(f,n))
import uvs;t('uv',uvs.prepare);print(sum(len(o.data.polygons) for o in bpy.context.scene.objects if o.type=='MESH'))
