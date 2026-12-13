import bpy,json,math
from pathlib import Path
bpy.ops.wm.read_factory_settings(use_empty=True)
out=[]
for level in range(3):
    lod=[]
    def part(kind,x,y,z,w,h,d,color):
        if kind=='pine':
            bpy.ops.mesh.primitive_cone_add(vertices=8-level*2,radius1=1,depth=2)
        elif kind=='roof':
            bpy.ops.mesh.primitive_cone_add(vertices=4,radius1=1,depth=2,rotation=(0,0,math.pi/4))
            bpy.ops.object.transform_apply(location=False,rotation=True,scale=False)
        else:bpy.ops.mesh.primitive_cube_add()
        obj=bpy.context.object
        mesh=obj.data
        mesh.calc_loop_triangles()
        verts=[]
        for tri in mesh.loop_triangles:
            for i in tri.vertices:
                a,b,c=mesh.vertices[i].co
                verts.extend([round(a,4),round(c,4),round(-b,4)])
        lod.append([kind,x,y,z,w,h,d,color,verts])
    part('wall',0,3,0,5,3,4,0xb29d80)
    part('roof',0,7,0,7.9,1.8,6.5,0x834431)
    if level<2:
        part('door',0,1.5,4,1,1.5,.12,0x543825)
        for x in [-3,3]:
            for s in [-1,1]:part('glass',x,3,s*4,.78,1,.11,0x304653)
    if level==0:
        part('chimney',3,8,0,.5,1.6,.55,0x653628)
        for x in [-3,3]:part('sill',x,2,4,1,.12,.35,0xe6d3ae)
    part('pine',0,4,0,2.7,5,2.7,0x32432b)
    out.append(lod)
Path(__file__).with_name('src').joinpath('coastLod.json').write_text(json.dumps(out,separators=(',',':'))+'\n')
