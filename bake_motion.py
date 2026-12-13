# blender --background --python bake_motion.py
import bpy, math, json
from pathlib import Path
from math import sin,cos,pi
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
def skeleton(name, bones):
    arm=bpy.data.armatures.new(name)
    obj=bpy.data.objects.new(name,arm)
    scene.collection.objects.link(obj)
    bpy.context.view_layer.objects.active=obj
    bpy.ops.object.mode_set(mode='EDIT')
    for name,parent,head,length in bones:
        b=arm.edit_bones.new(name)
        b.head=head
        b.tail=(head[0],head[1]+length,head[2])
        if parent:b.parent=arm.edit_bones[parent]
    bpy.ops.object.mode_set(mode='OBJECT')
    obj.animation_data_create()
    return obj

bones=[('hips',None,(0,.9,0),.08),('torso','hips',(0,.98,0),.47),('head','torso',(0,1.61,0),.2)]
for side,x in [('left',-1),('right',1)]:
    for joint,parent,dx,y,length in [('Hip','hips',.115,.86,-.43),('Knee',side+'HipPivot',.115,.43,-.4),('Shoulder','torso',.27,1.39,-.27),('Elbow',side+'ShoulderPivot',.27,1.12,-.26)]:
        bones.append((side+joint+'Pivot',parent,(x*dx,y,0),length))
actor=skeleton('Infantry',bones)
clips={}
for name,amplitude,lean in [('idle',0,0),('walk',.54,.09),('run',.82,.22),('carry',.43,.28),('tired',.39,.21),('crouch',.34,.25)]:
    action=bpy.data.actions.new(name)
    action.use_fake_user=True
    actor.animation_data.action=action
    for i in range(17):
        t=i*pi/8
        for b in actor.pose.bones:
            n=b.name
            side=1 if n.startswith('right') else -1
            a=side*sin(t)*amplitude
            x=y=z=0
            if 'Hip' in n:x=a
            if 'Knee' in n:x=max(0,a)*1.18
            if 'Shoulder' in n:x=-a*.12
            if 'Elbow' in n:x=abs(a)*.09
            if n=='torso':x,y,z=lean+.014*sin(t),.12*amplitude*sin(t),.05*amplitude*cos(t)
            if n=='head':x=-lean*.45
            if n=='hips':
                b.location.y=.055*amplitude*abs(sin(t))+.006*sin(t)
                b.keyframe_insert('location',frame=i*4,index=1)
            b.rotation_mode='XYZ'
            b.rotation_euler=(x,y,z)
            b.keyframe_insert('rotation_euler',frame=i*4)
    curves=[f for f in action.fcurves if any(abs(k.co.y)>.0001 for k in f.keyframe_points)]
    clips[name]=[[f.data_path.split(chr(34))[1],'position' if 'location' in f.data_path else 'rotation','xyz'[f.array_index],[round(f.evaluate(i),5) for i in range(65)]] for f in curves]

gear=skeleton('Rolling stock',[('wheel',None,(0,0,0),1),('shoe',None,(1,0,0),1)])
action=bpy.data.actions.new('Drive')
gear.animation_data.action=action
wheel,shoe=gear.pose.bones
for i in range(65):
    t=pi*i/64
    for b in (wheel,shoe):
        b.rotation_mode='XYZ'
        b.rotation_euler.x=-t*(2 if b==wheel else 1)
        b.keyframe_insert('rotation_euler',index=0,frame=i)
    shoe.location=(0,-cos(t),sin(t))
    shoe.keyframe_insert('location',frame=i)
clips['drive']=[[round(f.evaluate(i),6) for i in range(65)] for f in action.fcurves]
Path(__file__).with_name('src').joinpath('motion.json').write_text(json.dumps(clips,separators=(',',':'))+'\n')
