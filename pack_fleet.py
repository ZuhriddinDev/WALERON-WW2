sources=['samalyot/us_spitfire_lf_mk_ixc_war_thunder.glb', 'xarita uchun/flak37_aa_gun_mit_sdah52.glb', 'zirhli texnika/cromwell_iv.glb', 'zirhli texnika/flakpanzer_iv_wirbelwind.glb', 'zirhli texnika/jagdpanzer_iv_late_prod..glb', 'zirhli texnika/m10_wolverine_late_prod..glb', 'zirhli texnika/sd._kfz.25121.glb', 'zirhli texnika/t-34_1941_war_thunder.glb', 'zirhli texnika/t-34_85_tank.glb']
import bpy,math,re
from pathlib import Path
root=Path(__file__).parent
out=root/'public/models/fleet'
out.mkdir(exist_ok=True)
for index,path in enumerate(sources):
 bpy.ops.wm.read_factory_settings(use_empty=True)
 bpy.ops.import_scene.gltf(filepath=str(root/path))
 objects=[o for o in bpy.context.scene.objects if o.type=='MESH' and len(o.data.polygons)]
 bpy.ops.object.select_all(action='DESELECT')
 for o in objects:
  o.select_set(True)
  o.data=o.data.copy()
  mat=bpy.data.materials.new('finish')
  name=(o.name+' '+str(o.active_material)).lower()
  col=(.16,.21,.24) if index==0 else (.145,.17,.081) if index in (2,5,7,8) else (.135,.155,.15)
  if re.search('track|wheel|tire|rubber|chain',name):col=(.041,.044,.039)
  elif re.search('glass|window',name):col=(.14,.29,.34)
  elif re.search('metal|steel|detail',name):col=(.084,.09,.081)
  mat.diffuse_color=(*col,1)
  o.data.materials.clear();o.data.materials.append(mat)
 bpy.context.view_layer.objects.active=objects[0]
 bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
 bpy.ops.object.join()
 ob=bpy.context.object
 bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
 ob.name='Fleet_'+str(index)
 mod=ob.modifiers.new('LOD','DECIMATE');mod.ratio=min(1,10000/max(1,len(ob.data.polygons)))
 bpy.ops.object.modifier_apply(modifier=mod.name)
 mesh=ob.data
 colors=[m.diffuse_color[:] for m in mesh.materials]
 for a in list(mesh.color_attributes):mesh.color_attributes.remove(a)
 attr=mesh.color_attributes.new(name='Color',type='BYTE_COLOR',domain='CORNER')
 for p in mesh.polygons:
  p.use_smooth=False
  for k in p.loop_indices:attr.data[k].color=colors[p.material_index]
 mesh.materials.clear()
 print('FLEET',index,len(mesh.polygons),list(ob.dimensions),flush=True)
 bpy.ops.export_scene.gltf(filepath=str(out/(str(index)+'.glb')),use_selection=True,export_texcoords=False,export_materials='NONE',export_vertex_color='ACTIVE',export_animations=False)
