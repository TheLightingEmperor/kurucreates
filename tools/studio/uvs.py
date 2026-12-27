"""Turns the modelled objects into plain meshes with smoothing and box-projected UVs measured in metres."""
import bpy,math,numpy as np
from mathutils import Matrix
from bk import M
def prepare():
    dg=bpy.context.evaluated_depsgraph_get()
    for o in [o for o in bpy.context.scene.objects if o.type=='MESH']:
        me=bpy.data.meshes.new_from_object(o.evaluated_get(dg));me.transform(o.matrix_world)
        if o.matrix_world.determinant()<0: me.flip_normals()
        old=o.data;o.modifiers.clear();o.data=me;o.matrix_world=Matrix()
        if old.users==0: bpy.data.meshes.remove(old)
        n=len(me.polygons)
        if not n: continue
        me.polygons.foreach_set('use_smooth',[True]*n)
        ang=o.get('smooth',.6)
        if ang<3: me.set_sharp_from_angle(angle=ang)
        d=M[me.materials[0].name];t=d['tile'] or 1;r=math.radians(d['rot']);c,s=math.cos(r)/t,math.sin(r)/t
        co=np.empty(len(me.vertices)*3,np.float32);me.vertices.foreach_get('co',co);co=co.reshape(-1,3);nr=np.empty(n*3,np.float32);me.polygons.foreach_get('normal',nr);nr=np.abs(nr.reshape(-1,3));lt=np.empty(n,int);me.polygons.foreach_get('loop_total',lt);vi=np.empty(len(me.loops),int);me.loops.foreach_get('vertex_index',vi)
        ax=np.repeat(nr.argmax(1),lt);p=co[vi];u=np.where(ax==0,p[:,1],p[:,0]);v=np.where(ax==2,p[:,1],p[:,2]);uv=np.stack([u*c-v*s,u*s+v*c],1)
        l=me.uv_layers.get('UVMap') or me.uv_layers.new(name='UVMap');l.data.foreach_set('uv',uv.astype(np.float32).ravel())
