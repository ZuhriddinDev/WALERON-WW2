"""Blender 4.2 modular scenery. Each node has its own hinge or ground pivot."""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent))
from kit_tools import *
def part(name):
    bpy.ops.object.select_all(action='DESELECT')
    for item in parts:item.select_set(True)
    bpy.context.view_layer.objects.active=parts[0]
    bpy.ops.object.join()
    o=bpy.context.object
    o.name=name
    bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    models.append(o)
    parts.clear()

for row in range(5):
    box(0,0,.3+row*.6,1.99,.26,.595,5 if row%2 else 3)
for x in [-.88,.88]:box(x,0,1.5,.14,.34,3,14)
part('timber')
for i in range(8):box(.125+.25*i,0,1.45,.244,.15,2.9,3 if i%2 else 4)
for z in [.36,2.47]:box(1,-.093,z,2,.08,.13,14)
box(1.75,-.16,1.36,.2,.12,.07,9)
part('hinge')
box(0,0,.75,2,.2,1.5,5)
box(0,0,2.85,2,.2,.3,5)
for x in [-.91,.91]:box(x,0,2.08,.18,.19,1.2,3)
part('sill')
box(0,0,2.1,1.67,.04,1.19,13)
box(0,0,2.1,.06,.12,1.2,6)
part('glass')
for s in [-1,1]:
    box(0,1.67*s,.65,10.8,3.72,.19,10,(-s*.38,0,0))
    for i in range(-5,6):box(i,s*1.68,.75,.06,3.7,.08,14,(-s*.38,0,0))
part('gable')
cyl(0,0,3.7,.19,7.4,3,8,.13)
for z in [6,7]:
    box(0,0,z,3,.16,.2,3)
    for x in [-1.28,1.28]:cyl(x,0,z+.21,.09,.31,6)
part('utility')
for s in [-1,1]:
    box(s*1,0,.46,.12,4.6,.78,3)
    box(0,2.25*s,.4,2,.12,.65,5)
for y in [-1,1]:box(0,y,.61,2,.44,.12,3)
box(0,0,.1,2,4.4,.2,14)
part('boat')
for s in [-1,1]:
    box(0,4*s,1.65,2.8,.14,3.3,3)
    for y in [-2.55,2.55]:
        box(s*1.36,y,1.25,.16,2.85,1.25,10)
        for j in [-1,1]:box(1.36*s,y+j*1.22,2.4,.12,.16,1.2,3)
        box(0,y,.89,2.55,.62,.3,3)
    for y in [-3,3]:cyl(1.15*s,y,.4,.4,.18,11,10,rot=(0,pi/2,0))
box(0,0,.54,2.86,8,.18,14)
box(0,0,3.11,3,8,.17,0)
part('coach')
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=str(root/'public/models/life/interact.glb'),export_format='GLB',export_animations=False,export_texcoords=False)
for i,o in enumerate(models):o.location.x=i*8
bpy.ops.wm.save_as_mainfile(filepath=str(root/'art/interactive.blend'))
