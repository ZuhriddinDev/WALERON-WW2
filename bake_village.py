import bpy,json,math
from pathlib import Path
bpy.ops.wm.read_factory_settings(use_empty=True)
pack={}
def block(x,y,z,a,b,c,color,angle=0,ring=False):
    if ring:bpy.ops.mesh.primitive_torus_add(major_segments=12,minor_segments=4,major_radius=.9,minor_radius=.09)
    else:bpy.ops.mesh.primitive_cube_add(size=1)
    ob=bpy.context.object
    ob.rotation_euler.z=angle
    ob.scale=(a,b,c)
    ob.location=(x,y,z)
    bpy.context.view_layer.update()
    ob.data.calc_loop_triangles()
    for tri in ob.data.loop_triangles:
        for i in tri.vertices:
            v=ob.matrix_world@ob.data.vertices[i].co
            model.extend([round(k,3) for k in v]+[color])
def start(key):
    global model
    model=pack[key]=[]
start('mill')
block(0,4,0,4,8,4,0xc7ad85)
block(0,8.3,0,5,.8,5,0x803e2a)
for i in range(4):
    a=.43+i*math.pi/2
    block(2.5*math.cos(a),6+2.5*math.sin(a),2.3,5,.64,.16,0x674128,a)
start('bike')
for x in [-.65,.65]:block(x,.39,0,.42,.42,.42,0x2c2924,ring=True)
for x in [-.42,0,.42]:block(x,.66,0,.08,.83,.07,0x50483a,.6 if x else -.6)
block(0,.83,0,.94,.07,.07,0x484f39)
block(-.25,1.04,0,.36,.1,.15,0x452c18)
block(.46,1.08,0,.08,.08,.52,0x393d34)
start('car')
block(0,.7,0,4.1,.84,1.84,0x36463d)
block(.24,1.36,0,2.16,.72,1.6,0x626c68)
block(.24,1.77,0,2.36,.19,1.74,0x344038)
for x in [-1.3,1.3]:
    for z in [-.94,.94]:block(x,.44,z,.45,.45,1,0x231f1b,ring=True)
start('orchard')
block(0,1.4,0,.45,2.8,.45,0x4a321c)
for i in range(3):block(0,3.4,0,3.2,2.65,3,0x546832,i*.7)
for x in [-1,0,1]:block(x,3+x*.36,1.55,.28,.31,.31,0xaf4423)
start('vine')
for x in [-5,0,5]:block(x,.85,0,.1,1.7,.1,0x604029)
block(0,1,0,10,.75,.7,0x627536)
Path(__file__).with_name('src').joinpath('village.json').write_text(json.dumps(pack,separators=(',',':'))+'\n')
