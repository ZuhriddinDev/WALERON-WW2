"""Meter-based frontage modules and furnishing variations for Free World."""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent))
from kit_tools import *

def finish(name):
    bpy.ops.object.select_all(action='DESELECT')
    for p in parts:p.select_set(True)
    bpy.context.view_layer.objects.active=parts[0]
    bpy.ops.object.join()
    obj=bpy.context.object
    obj.name=name
    bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    models.append(obj)
    parts.clear()

for i in range(20):
    box(0,0,2,10,8,4,[2,5,6,7,4][i%5])
    for s in [-1,1]:
        box(4.9*s,0,2,.28,8.18,4,i//5)
        box(0,4*s,.23,10,.2,.46,1)
        for j in range(i//5+1):box(0,4*s,3.1+j*.23,10,.17,.1,6)
    finish('front'+str(i))
for i in range(15):
    for s in [-1,1]:
        a=.12+i%5*.1
        box(0,2.15*s,2.15*math.tan(a),10.8,4.5/cos(a),.29,[10,0,3][i//5],(a*s,0,0))
    box(i%4-3,1,1.2,.72,.7,2.45,3)
    finish('roof'+str(i))
for i in range(30):
    w=1.05+.12*(i%5)
    box(0,0,0,w,.16,1.55,11)
    for s in [-1,1]:
        box(0,0,s*.8,w+.26,.26,.14,6)
        box(s*w/2,0,0,.12,.23,1.6,6)
    for j in range(i//10+1):box(-w/2+w*(j+1)/(i//10+2),0,0,.06,.21,1.5,5)
    if i%10>=5:box(0,0,.2,w,.24,.08,5)
    finish('pane'+str(i))
for i in range(20):
    box(0,0,1.2,1.55,.18,2.4,[3,8,10,14][i%4])
    for j in range(i//4+1):box(0,-.1,.35+j*.38,1.27,.09,.28,5)
    box(.58,-.18,1,.14,.13,.16,9)
    finish('door'+str(i))
for i in range(108):
    w=.65+i%6*.12
    h=.45+i//36*.22
    for s in [-1,1]:
        for t in [-1,1]:box(s*(w/2-.06),t*.29,h/2,.09,.09,h,14)
    box(0,0,h,w,.75,.1,[3,5,8][i//36])
    k=i//6%6
    if k==0:box(0,.32,h+.35,w,.09,.7,3)
    if k in [1,2,3]:
        box(0,0,h*.5,w,.67,h*.94,3)
        for j in range(k):box(0,-.36,h*(j+.5)/k,w*.93,.08,h*.8/k,5)
    if k==4:box(0,0,h+.14,w,.72,.24,6)
    if k==5:
        for j in range(3):box(0,0,h+.1+j*.09,.41,.31,.084,7+j,(0,0,j*.23))
    finish('furniture'+str(i))
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=str(root/'public/models/life/city.glb'),export_format='GLB',export_animations=False,export_texcoords=False)
for i,o in enumerate(models):o.location=(i%14*12,i//14*11,0)
bpy.ops.wm.save_as_mainfile(filepath=str(root/'art/city.blend'))
