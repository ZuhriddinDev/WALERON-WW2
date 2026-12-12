"""Run from Blender 4.2 with --background --python art/build_life.py."""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent))
from kit_tools import *
output('life')
def cross(x,y,z,k):
    box(x,y,z,k,.05,k*.31,10)
    box(x,y,z,k*.31,.06,k,10)

def make(name,l):
    fine=l==0
    mid=l<2
    if name in ['hospital','school','church','hotel']:
        H={'hospital':6,'school':4,'church':6,'hotel':9}[name]
        c={'hospital':6,'school':4,'church':5,'hotel':2}[name]
        box(0,0,H/2,11,7,H,c)
        for s in [-1,1]:
            box(0,s*1.85,H+.85,11.7,4.35,.26,10 if c!=4 else 11,(-s*.46,0,0))
        box(0,-3.56,1.3,1.9,.18,2.6,14)
        if mid:
            for y in [-3.55,3.55]:
                for x in [-4,-2,2,4]:
                    for z in range(2,H+1,3):
                        box(x,y,z-.4,1.13,.17,1.43,11)
                        if fine:
                            box(x,y*1.03,z-.4,.075,.08,1.44,6)
                            box(x,y*1.03,z-.45,1.15,.08,.06,6)
            box(0,-3.94,2.8,3,1.1,.2,3)
            box(0,-3.82,.16,2.6,.6,.32,2)
            box(3,1,H+1.6,.6,.7,2.4,4)
        if name=='hospital':cross(0,-3.7,4.5,1.6)
        if name in ['school','church']:
            box(0,-2.1,H+1.5,2.3,2.6,4,c)
            cyl(0,-2.1,H+5,2.2,3.5,11,4,0)
            if mid:cyl(0,-3.46,H+2,.66,.13,6,12,rot=(pi/2,0,0))
            if name=='church':cross(0,-2.1,H+7,1)
        if name=='hotel' and mid:
            for z in [3,6]:
                box(0,-4,z,10,1,.22,0)
                box(0,-4.45,z+.55,10,.08,.10,0)
                if fine:
                    for i in range(-10,11):box(i/2,-4.45,z+.3,.06,.06,.6,0)
    elif name in ['ambulance','wagon','cart']:
        cart=name=='cart'
        w,d,h=(1.4,2,.58) if cart else (2.7,8,2.8) if name=='wagon' else (2.2,4,1.85)
        c=3 if cart else 10 if name=='wagon' else 6
        box(0,0,.66,w,d,.25,11)
        box(0,0,.8+h*.5,w,d,h,c)
        if name=='ambulance':
            box(0,-2.9,1.24,2.1,1.95,1,7)
            box(0,-2.45,1.97,2,1,.64,11)
            box(0,-2.45,2.38,2.23,1.2,.16,7)
            cross(0,2.04,1.75,1)
            for s in [-1,1]:
                box(s*1.12,0,1.75,.05,1,.32,10)
                box(s*1.12,0,1.75,.06,.32,1,10)
                if fine:cyl(s*.76,-3.91,1.26,.16,.1,12,8,rot=(pi/2,0,0))
        if name=='wagon':box(0,0,h+.9,w+.22,d+.25,.2,0)
        for s in [-1,1]:
            if cart:box(.53*s,-1.6,.7,.08,3,.08,3)
            for y in ([0] if cart else [-2.9,1.3] if d==4 else [-3,3]):
                cyl(w*.48*s,y,.52,.52,.32,11,12 if fine else 6,rot=(0,pi/2,0))
                if mid:cyl((w*.48+.17)*s,y,.52,.27,.05,2,8,rot=(0,pi/2,0))
            if mid and d==8:
                for y in range(-3,4):box(s*1.38,y,2.2,.12,.1,2.8,0)
    elif name in ['bike','motorbike']:
        for y in [-.72,.72]:
            for i in range(12 if mid else 6):
                a=i*2*pi/(12 if mid else 6)
                box(0,y+.37*cos(a),.4+.37*sin(a),.12,.09,.26 if mid else .46,11,(a,0,0))
                if fine:beam((0,y,.4),(0,y+.34*cos(a),.4+.34*sin(a)),.022,2)
            beam((0,y,.4),(0,.22,1),.07,7)
            beam((0,y,.4),(0,0,.38),.07,0)
        beam((0,-.72,.4),(0,-.46,1.25),.06,1)
        beam((0,-.46,1.05),(0,.22,1),.07,7)
        box(0,-.46,1.25,.7,.06,.06,0)
        box(0,.22,1.08,.25,.32,.09,14)
        if name=='motorbike':box(0,0,.72,.43,.83,.59,7)
    elif name in ['refugee','doctor','farmer']:
        c={'doctor':6,'refugee':1,'farmer':3}[name]
        for s in [-1,1]:
            box(.13*s,0,.44,.2,.27,.85,11)
            box(.32*s,0,1.09,.15,.24,.66,c)
            if fine:box(.32*s,0,.74,.13,.18,.16,5)
        box(0,0,1.08,.51,.35,.72,c)
        cyl(0,0,1.62,.21,.38,5,7)
        cyl(0,0,1.84,.34 if name=='farmer' else .23,.14,c,8)
        if name=='doctor' and mid:cross(.12,-.2,1.26,.18)
        if name=='refugee':box(0,.21,1.2,.43,.32,.51,14)
    elif name in ['pine','bush','wheat','marsh']:
        if name=='pine':
            cyl(0,0,2,.21,4,3,6)
            for i in range(4-l):cyl(0,0,3+i*1.35,2-i*.32,4,8 if i%2==0 else 7,7,0)
        else:
            for i in range([16,8,4][l]):
                x,y=sin(i*7)*.8,cos(i*13)*.8
                if name=='bush':cyl(x,y,.54,.5,1.1,7 if i%3 else 8,5,.23)
                else:
                    box(x,y,.52,.055,.055,1.05,7 if name=='marsh' else 5,(.1*sin(i),0,0))
                    cyl(x,y,1.12,.08,.36,3 if name=='marsh' else 9,5,.04)
            if name=='marsh':cyl(0,0,.015,1.6,.03,1,9)
    elif name=='rail':
        for s in [-1,1]:box(1.03*s,0,.15,.12,10,.18,2)
        for i in range(-4,5,1 if mid else 2):box(0,i,.07,2.8,.3,.14,3)
    elif name=='table':
        box(0,0,.92,4.6,2.72,.16,3)
        for x in [-2,2]:
            for y in [-1,1]:box(x,y,.46,.18,.18,.92,14)
        if fine:
            for i in range(-4,5):box(0,.3*i,1,4.55,.28,.016,5 if i%3==1 else 3)
    elif name=='bed':
        box(0,0,.32,1,2,.6,14)
        box(0,0,.68,1,2,.14,6)
        box(0,-.38,.8,1,1.23,.14,7)
        box(0,.7,.85,.76,.39,.22,6)
    elif name=='cabinet':
        box(0,0,1.32,2.4,.52,2.64,14)
        box(0,-.27,1.58,2.2,.06,1.84,11)
        for z in [.65,1.25,1.85,2.45]:
            box(0,-.32,z,2.35,.26,.064,5)
            if mid and z<2:
                for i in range(-2,3):
                    box(.41*i,-.34,z+.32,.2,.055,.24,10 if i%2 else 1)
                    cyl(.41*i,-.4,z+.19,.12,.06,9,8,rot=(pi/2,0,0))
    elif name=='lamp':
        cyl(0,0,.08,.18,.16,11)
        cyl(0,0,.34,.125,.4,12)
        cyl(0,0,.59,.21,.14,0,8,.09)
        for x in [-.15,.15]:box(x,0,.33,.027,.03,.46,11)
        if mid:box(0,0,.72,.28,.04,.04,2)
    elif name=='radio':
        box(0,0,.27,.83,.42,.54,8)
        box(-.12,-.217,.27,.46,.04,.39,11)
        if mid:
            for i in range(6):box(-.12,-.24,.12+.06*i,.44,.02,.014,1)
        for x in [.2,.32]:cyl(x,-.24,.15,.05,.06,9,8,rot=(pi/2,0,0))
        box(.26,-.225,.36,.23,.02,.1,12)
        box(-.34,.12,.94,.018,.018,.94,2)
    elif name=='books':
        for i in range(4-l):
            box(0,0,.05+i*.1,.42,.32,.094,[3,7,10,5][i],(0,0,i*.14))
            if fine:box(0,0,.05+i*.1,.413,.33,.06,6,(0,0,i*.14))
    elif name in ['map','paper']:
        box(0,0,.01,.52,.38,.02,6)
        for i in range(5 if mid else 2):box(-.17+i*.08,0,.021,.05,.29,.004,2 if name=='paper' else 7)
    elif name=='case':
        box(0,0,.32,1,.42,.6,3)
        for s in [-1,1]:box(.32*s,0,.32,.08,.45,.64,14)
        box(0,0,.68,.34,.09,.12,9)
    elif name in ['sign','flag']:
        box(0,0,1.5,.11,.11,3,3)
        if name=='flag':box(.84,0,2.4,1.7,.06,1.1,10)
        else:
            for i in range(2):box(.21*(-1)**i,0,2.22+i*.48,2,.22,.4,6)
    elif name in ['chute','balloon']:
        cyl(0,0,4,2.6,2,7,10,1.36)
        if name=='balloon':cyl(0,0,2,1,2,5,10,2.6)
        box(0,0,.33,.82,.82,.66,3)
        for x in [-1,1]:
            for y in [-1,1]:beam((.37*x,.37*y,.6),(1.68*x,1.68*y,3.1),.025,11)

names='hospital school church hotel ambulance wagon cart bike motorbike refugee doctor farmer pine bush wheat marsh rail table bed cabinet lamp radio books map paper case sign flag chute balloon'.split()
for i,name in enumerate(names):
    for level in range(3):
        make(name,level)
        bpy.ops.object.select_all(action='DESELECT')
        for obj in parts:obj.select_set(True)
        bpy.context.view_layer.objects.active=parts[0]
        bpy.ops.object.join()
        o=bpy.context.object
        o.name=name+'_'+str(level)
        bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
        models.append(o)
        parts.clear()
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=str(root/'public/models/life/frontlife.glb'),export_format='GLB',export_animations=False,export_texcoords=False)
for i,obj in enumerate(models):
    obj.location=(i//3%6*14,i//18*14,0)
    obj.hide_set(i%3!=0)
    obj.hide_render=i%3!=0
bpy.ops.wm.save_as_mainfile(filepath=str(root/'art/frontlife.blend'))
