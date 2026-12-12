"""Run with Blender 4.2 --background --factory-startup --python art/build_front.py."""
import bpy, math, json
from pathlib import Path
from mathutils import Vector
from math import sin,cos,pi
root=Path(__file__).resolve().parents[1]
out=root/'public/models/landmarks'
out.mkdir(exist_ok=True,parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
bpy.context.preferences.filepaths.save_version=0
scene.unit_settings.system='METRIC'
palette=['303940','556463','939996','714533','b76641','b59a69','ded4b7','626b49','36392a','dd9b45','73362e','263034','f9e296','a8b2ac','48332c']
materials=[]
for hexcode in palette:
    mat=bpy.data.materials.new(hexcode)
    mat.diffuse_color=tuple((int(hexcode[i:i+2],16)/255)**2.2 for i in (0,2,4))+(1,)
    mat.roughness=.92
    materials.append(mat)
manifest=[]
models=[]
parts=[]

def finish(o,col):
    o.data.materials.append(materials[col])
    parts.append(o)
    return o

def box(x,y,z,w,d,h,c=0,rot=(0,0,0)):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z),rotation=rot)
    o=finish(bpy.context.object,c)
    o.scale=(w,d,h)
    return o

def beam(a,b,w,c=0,d=None):
    v=Vector(b)-Vector(a)
    o=box(*((Vector(a)+Vector(b))*.5),w,d or w,v.length,c)
    o.rotation_euler=v.to_track_quat('Z','Y').to_euler()

def cyl(x,y,z,r,h,c=0,n=10,top=None,rot=(0,0,0)):
    bpy.ops.mesh.primitive_cone_add(vertices=n,radius1=r,radius2=r if top is None else top,
        depth=h,location=(x,y,z),rotation=rot)
    return finish(bpy.context.object,c)

def export(name,offset,solid=True):
    bpy.ops.object.select_all(action='DESELECT')
    for p in parts:p.select_set(True)
    bpy.context.view_layer.objects.active=parts[0]
    bpy.ops.object.join()
    obj=bpy.context.object
    obj.name=name
    bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    obj.data.update()
    obj.data.calc_loop_triangles()
    assert not obj.data.validate(),name
    dims=list(obj.dimensions)
    manifest.append(dict(file=name+'.glb',triangles=len(obj.data.loop_triangles),solid=solid,
                         size=[round(dims[i],3) for i in (0,2,1)]))
    bpy.ops.export_scene.gltf(filepath=str(out/(name+'.glb')),export_format='GLB',
        use_selection=True,export_yup=True,export_animations=False,export_texcoords=False)
    obj.location=offset
    models.append(obj)
    parts.clear()

# Riveted through-truss. The road deck and its collisions belong to the terrain.
for s in (-1,1):
    x=s*3.15
    for z in (.29,5.5):box(x,0,z,.32,24,.32,1)
    for i in range(7):
        y=-12+4*i
        box(x,y,2.9,.26,.26,5.5,0)
        for z in (.44,5.33):
            box(x,y,z,.38,.59,.58,2)
            for dy in (-.17,.17):box(x-s*.2,y+dy,z,.06,.08,.08,0)
        if i<6:
            beam((x,y,.44 if i%2 else 5.3),(x,y+4,5.3 if i%2 else .44),.2,1)
        if s==1:
            box(0,y,5.61,6.4,.26,.29,0)
            if i<6:beam((-3,y,5.58),(3,y+4,5.58),.13,1)
    for end in (-12,12):
        beam((x,end,4.1),(s*1.65,end,5.5),.21,1)
        box(x,end,1.25,.4,.4,1.3,9)
        for z in (.86,1.37):box(x,end,z,.42,.42,.19,11)
export('iron_span',(-17,1,0),False)

# Station freight wagon with sliding doors, running boards and steel hoops.
box(0,0,1.02,3,9,.33,0)
box(0,0,2.32,2.84,8.7,2.46,10)
for s in (-1,1):
    for j in range(9):box(s*1.45,0,1.29+j*.26,.08,8.68,.232,3 if j%3 else 4)
    for y in (-4.3,-2.45,-1.38,1.38,2.45,4.3):box(s*1.52,y,2.36,.13,.14,2.55,0)
    box(s*1.54,0,2.38,.14,2.59,2.38,14)
    for j in range(8):box(s*1.63,-1.12+j*.32,2.38,.09,.292,2.19,3)
    beam((s*1.71,-1.12,1.32),(s*1.71,1.12,3.39),.11,1)
    box(s*1.53,3.38,2.8,.12,1.1,.54,6)
    for y in (-3.58,-3.28,-3.05):box(s*1.61,-y,2.8,.05,.13,.34,11)
    for y in (-3.4,-2.35,2.35,3.4):
        cyl(s*1.12,y,.52,.52,.26,11,12,rot=(0,pi/2,0))
        cyl(s*1.3,y,.52,.23,.16,2,8,rot=(0,pi/2,0))
    box(s*.8,0,3.79,1.71,9.24,.19,1,(0,s*.16,0))
    box(0,s*4.65,.84,.5,.8,.3,0)
export('freight_wagon',(-6,-7,0))

# Timber water tower with a tapered tank and maintenance ladder.
for x in (-1.6,1.6):
    for y in (-1.6,1.6):
        beam((x,y,0),(x*.76,y*.76,8),.34,3)
        box(x,y,.28,.8,.8,.56,2)
    for k in (0,4):
        beam((x,-1.6,k),(x,1.6,k+4),.17,14)
        beam((-1.6,x,k),(1.6,x,k+4),.17,14)
for z in (4,8):box(0,0,z,3.8,3.8,.24,14)
cyl(0,0,10,2.42,4,1,14,2.62)
for z in (8.3,9.6,10.9,11.9):cyl(0,0,z,2.49+(z-8)*.05,.15,0,14)
cyl(0,0,12.72,2.92,1.43,10,14,.24)
cyl(0,0,13.57,.27,.4,0)
for x in (-.32,.32):box(x,-2,4,.07,.07,8,1)
for i in range(21):box(0,-2,.25+i*.38,.68,.08,.07,9)
export('water_tower',(-4,7,0))

# Whitewashed mill with sailcloth, timber spars and slate cap.
cyl(0,0,4.25,3.3,8.5,6,12,2)
cyl(0,0,.4,3.36,.8,2,12,3.25)
cyl(0,0,9.95,2.62,3,0,12,.2)
for i in range(4):
    a=i*pi/2
    for z in (3.1,6.7):
        r=3.31-z*.15
        box(sin(a)*r,-cos(a)*r,z,.8,.34,1.1,11,(0,0,a))
        box(sin(a)*(r+.19),-cos(a)*(r+.19),z,.07,.06,1.07,5,(0,0,a))
box(0,-3.17,1.2,1.41,.36,2.4,3)
cyl(0,-3.4,7,.43,2.4,14,10,rot=(pi/2,0,0))
export('village_mill',(7,7,0))
cyl(0,0,0,.34,.4,14,10,rot=(pi/2,0,0))
for i in range(4):
    a=i*pi/2+.54
    def sail(t,w):return (cos(a)*t-sin(a)*w,0,sin(a)*t+cos(a)*w)
    beam(sail(0,0),sail(6.6,0),.21,3)
    beam(sail(1.8,1.13),sail(6.5,1.13),.09,3)
    for k in range(9):
        t=1.9+k*.55
        beam(sail(t,0),sail(t,1.13),.085,14)
        if k<8:beam(sail(t+.27,.08),sail(t+.27,1.08),.49,5 if k%3 else 6,.08)
export('mill_sails',(7,2.68,7),False)

# Open field aid tent, folding stretchers, supplies and canvas seams.
for side in (-1,1):
    box(side*2.93,0,1.15,.12,7,2.3,7)
    box(side*1.5,0,3.05,3.57,7.4,.14,7,(0,side*.46,0))
    for y in (-3.45,0,3.45):
        box(side*2.8,y,1.17,.14,.14,2.34,3)
        beam((side*3,y,2.31),(0,y,3.88),.12,5)
    for y in (-2,1.35):
        box(side*1.9,y,.64,1,2.12,.19,6)
        box(side*1.9,y+.7,.8,.79,.48,.18,13)
        for dy in (-.83,.83):box(side*1.9,y+dy,.28,.88,.13,.56,0)
    box(side*2,-3.56,1.17,1.9,.1,2.34,7)
    box(side*2,-3.64,1.5,.86,.09,.86,6)
    for w,h in ((.62,.19),(.19,.62)):box(side*2,-3.7,1.5,w,.05,h,10)
export('aid_tent',(6,-6,0))

# Hill outpost and semaphore.
for x in (-1.5,1.5):
    for y in (-1.5,1.5):box(x,y,1.8,.3,.3,3.6,3)
    beam((x,-1.5,0),(x,1.5,3.4),.16,3)
box(0,0,3.6,4,4,.28,14)
for s in (-1,1):
    box(s*1.88,0,4.25,.17,4,1.2,7)
    box(0,s*1.88,4.25,4,.17,1.2,7)
cyl(0,0,7.5,.14,8,0)
for z,c,a in ((10.6,10,.67),(9.3,9,-.45)):
    box(0,0,z,3.1,.21,.44,c,(0,a,0))
    cyl(0,-.22,z,.27,.25,2,10,rot=(pi/2,0,0))
export('signal_post',(15,5,0))

# Route markers.
box(0,0,1.4,.18,.18,2.8,3)
for i,(s,z) in enumerate(((1,2.48),(-1,1.9))):
    box(s*.33,0,z,1.76,.16,.42,5)
    box(s*.33,-.09,z,.96,.045,.075,14)
    for k in (-1,1):beam((s*.84,-.11,z),(s*.66,-.11,z+k*.13),.063,14)
export('direction_post',(12,-5,0))
(out/'manifest.json').write_text(json.dumps(manifest,indent=2))
scene.render.engine='CYCLES'
scene.cycles.samples=5
scene.render.resolution_x=1100
scene.render.resolution_y=720
scene.render.resolution_percentage=100
scene.world=bpy.data.worlds.new('Cloud')
scene.world.color=(.46,.56,.69)
bpy.ops.object.light_add(type='SUN',rotation=(.48,-.63,-.4))
bpy.context.object.data.energy=2.8
bpy.context.object.data.color=(1,.86,.7)
bpy.ops.object.camera_add(location=(28,-58,37))
cam=bpy.context.object
cam.rotation_euler=(Vector((0,0,4))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.type='ORTHO'
cam.data.ortho_scale=51
scene.camera=cam
bpy.ops.mesh.primitive_plane_add(size=260,location=(0,0,-.04))
bpy.context.object.data.materials.append(materials[7])
scene.render.filepath='//front_preview.png'
bpy.ops.wm.save_as_mainfile(filepath=str(root/'art/front_landmarks.blend'))
bpy.ops.render.render(write_still=True)
