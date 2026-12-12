import bpy, math, json
from pathlib import Path
from mathutils import Vector
from math import sin,cos,pi
root=Path(__file__).resolve().parents[1]
def output(folder):
    global out
    out=root/'public/models'/folder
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


def save_scene(name,width,eye,target,resolution):
    (out/'manifest.json').write_text(json.dumps(manifest,indent=2))
    scene.render.engine='CYCLES'
    scene.cycles.samples=5
    scene.render.resolution_x=resolution[0]
    scene.render.resolution_y=resolution[1]
    scene.render.resolution_percentage=100
    scene.world=bpy.data.worlds.new('Cloud')
    scene.world.color=(.46,.56,.69)
    bpy.ops.object.light_add(type='SUN',rotation=(.48,-.63,-.4))
    bpy.context.object.data.energy=2.8
    bpy.context.object.data.color=(1,.86,.7)
    bpy.ops.object.camera_add(location=eye)
    cam=bpy.context.object
    cam.rotation_euler=(Vector(target)-cam.location).to_track_quat('-Z','Y').to_euler()
    cam.data.type='ORTHO'
    cam.data.ortho_scale=width
    scene.camera=cam
    bpy.ops.mesh.primitive_plane_add(size=260,location=(0,0,-.04))
    bpy.context.object.data.materials.append(materials[7])
    scene.render.filepath='//'+name+'_preview.png'
    bpy.ops.wm.save_as_mainfile(filepath=str(root/'art'/(name+'_landmarks.blend')))
    bpy.ops.render.render(write_still=True)
