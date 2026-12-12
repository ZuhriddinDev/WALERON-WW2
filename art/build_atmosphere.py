"""Generate compact vertex-painted Blender scenery. Z up, metres."""
from pathlib import Path
import sys,json
sys.path.insert(0,str(Path(__file__).parent))
from kit_tools import *
from mathutils import Euler
out=root/'public/models/life'
counts=dict(ruin=25,works=20,camp=25,wreck=15,street=35,farm=30,room=40,tree=25,ground=30,rail=20,port=15,person=20)
def shape(x,y,z,w,d,h,c,angle=0,n=4,top=1,tilt=0):
    base=len(v)
    R=Euler((tilt,0,angle)).to_matrix()
    for layer,k in enumerate([1,top]):
        for i in range(n):
            a=2*pi*(i+.5)/n
            s=.70710678 if n==4 else .5
            v.append(tuple(Vector((x,y,z))+R@Vector((w*s*k*cos(a),d*s*k*sin(a),h*(layer-.5)))))
            colors.append(tuple(materials[c].diffuse_color))
    f.extend([tuple(range(base+n-1,base-1,-1)),tuple(range(base+n,base+2*n))])
    for i in range(n):
        j=(i+1)%n
        f.append((base+i,base+j,base+j+n,base+i+n))
b=shape
def make(cat,i,l,stage):
    k=i%5; a=i//5; col=[3,4,5,6,7,10,2,1][a%8];detail=l==0
    if cat=='ruin':
        floors=1+i%4;w=6+a
        if stage==3:
            for j in range(8-l*3):b((j%4-1.5)*1.5,(j//4-.5)*2,.36,2,2,.7+j%3*.28,col,j*.7,5,.43)
            return
        h=floors*3
        for j in range(3):
            height=h*(1 if j==0 else [1,.82,.36][stage])
            b((j-1)*w/3,0,height/2,w/3,6,height,[10,4,5,2,3][k])
        if stage<2:
            for s in [-1,1]:b(0,1.57*s,h+.6,w+.45,3.55,.23,0 if i%2 else 3,tilt=-s*.37)
        if l<2:
            for j in range(floors):
                for x in [-w*.32,0,w*.32]:
                    if x>=0 and (j+1)/floors>[1,.82,.36][stage]:continue
                    for s in [-1,1]:
                        b(x,3.04*s,j*3+1.52,1.13,.13,1.48,11)
                        if detail:
                            b(x,3.14*s,j*3+.78,1.29,.25,.12,6)
                            b(x,3.12*s,j*3+1.5,.085,.14,1.42,5)
            if floors>1:b(-2,-3.51,3.26,2.4,1,.24,2,tilt=stage*.32)
            b(0,-3.13,1,1.34,.18,2,14)
        if detail and k in (0,1):
            for j in range(floors*5):
                for s in [-1,1]:
                    if stage and s==1:continue
                    b(s*(w/2-.34),-3.08,.24+j*.57,.58 if j%2 else .36,.22,.24,4 if j%2 else 3)
        if detail and stage:
            for j in range(6):b(j*.6-1,-3.6-j%2,.16,.6,.34,.3,4,j)
    elif cat=='works':
        w=2+.35*a
        b(0,0,.38,w,.8,.76,[2,3,1,5,14][k])
        if k<3:b(-w*.33,0,1,.44,.76,.55,2)
        if k==2:b(0,0,1.43,w,1,.29,1)
        if k==3:b(0,0,1.1,w,.62,.76,3)
        for j in range(4-l):b((j-1.5)*w/4,-.41,.45,.13,.15,1.06,14)
    elif cat=='camp':
        if k<2:
            b(0,0,.62,4,4+a*.5,1.24,7 if k==0 else 6)
            b(0,0,1.97,4.45,4.5+a*.5,1.6,8 if k==0 else 5,top=.36)
            b(0,-2.04-a*.25,.9,1.38,.2,1.79,11)
            if k==1:
                for w,h in [(.74,.19),(.19,.74)]:b(1.39,-2.07-a*.25,.79,w,.1,h,10)
        if k==2:
            b(0,0,.48,1.1,1.1,.94,0,n=8,top=1.22)
            b(0,0,.97,1.12,1.12,.06,5,n=8)
            b(.58,.29,1.25,.17,.17,1.74+a*.12,11)
        if k==3:
            b(0,0,.53,2,.92,.12,3);b(0,0,.72,1.98,.87,.27,7)
            for s in [-1,1]:b(.82*s,0,.26,.14,.76,.52,14)
        if k==4:
            b(0,0,.8,2,1,.18,3);b(0,0,.98,.91,.68,.08,6)
            for s in [-1,1]:b(.86*s,0,.39,.13,.84,.78,14)
            if detail:b(.54,.12,1.22,.45,.38,.68,8)
        if detail:
            b(.9,-.25,.26,.37,.38,.52,col)
            if k<2:
                for s in [-1,1]:
                    for j in range(3):b(s*2.04,-1.6+j*1.58,.72,.09,.14,1.55,14)
            if k==4 and a%2:
                b(.52,.15,1.57,.026,.026,1.4,0)
                for j in range(4):b(.4+j*.09,-.09,1.22,.043,.04,.28,9)
    elif cat=='wreck' or cat=='rail' and k==0:
        tram=cat=='rail';length=8 if tram else 3.6+a*.8
        b(0,0,.77,2.25,length,.66,1)
        b(0,0,1.51,2.19,length*(1 if tram else .66),1.28,10 if tram else [0,7,3,8,14][k],tilt=0 if tram else .08*k)
        if l<2:
            for s in [-1,1]:
                for z in [-length*.32,length*.32]:b(1.05*s,z,.5,.96,.96,.39,11,pi/2,8,1,pi/2)
                for j in range(6 if tram else 2):b(1.1*s,j*1.2-(3 if tram else .6),1.82,.05,.91,.55,11)
        if detail:
            b(0,0,2.27,2.35,length if tram else 2,.19,1)
            if tram:
                for s in [-1,1]:
                    b(0,s*length*.5,1.76,1.81,.07,.62,11)
                    b(0,s*length*.5,1.14,2.16,.09,.16,6)
                    b(0,s*.53,2.9,.11,.1,1.67,0,tilt=s*.73)
            else:
                b(.98,-1.2,1.17,.19,1.6,1.4,3,.58+k*.21)
                b(-.9,-1.25,1.49,.09,1.24,.94,11,-.6)
    elif cat=='street':
        h=2.2+a*.33
        if k==0:
            b(0,0,h/2,.16,.16,h,1);b(0,0,h,.54,.54,.66,12)
            if detail:b(0,0,h+.41,.73,.73,.22,0,top=.38)
        if k==1:
            b(0,0,.36,3+a*.18,3+a*.18,.7,2,n=10)
            b(0,0,.74,2.8,2.8,.09,13,n=10);b(0,0,1.2,.54,.54,1,6,n=8)
        if k==2:
            b(0,0,.54,1.8,.54,.14,3);b(0,.25,.94,1.8,.11,.69,4)
            for s in [-1,1]:b(.72*s,0,.27,.14,.5,.54,0)
        if k==3:
            b(0,0,h/2,.13,.13,h,14);b(0,0,h-.29,1.38,.15,.49,col)
        if k==4:
            b(0,0,.54,.91,.85,1.08,col);b(0,0,1.14,1,.94,.14,0)
        if detail:b(.15,.26,.13,.31,.36,.25,col)
    elif cat=='farm':
        if k==0:
            b(0,0,1.35,6,7,2.7,3)
            if stage<2:b(0,0,3.5,7,8,2,5,top=.39,tilt=stage*.23)
            b(0,-3.55,1.22,2,.14,2.44,14)
            if detail:
                for s in [-1,1]:
                    for j in range(6):b(s*2.01,-3.55,.24+j*.41,1.93,.13,.35,3 if j%2 else 14)
                if stage:
                    for j in range(6):b(-2+j*.69,-3.8,.51,.18,2,.24,5,j*.82,tilt=.4)
        if k==1:
            b(0,0,.56,1.86,1.86,1.12,2,n=8);b(0,0,1.12,1.54,1.54,.08,11,n=8)
            for s in [-1,1]:b(.84*s,0,1.7,.11,.11,2.3,3)
            b(0,0,2.89,2.5,2,.53,14,top=.43)
        if k==2:b(0,0,.98,3,3,2,5,n=9,top=.36)
        if k==3:
            for j in range(4):b(j-1.5,0,.66,.16,.16,1.32,3)
            for j in range(2):b(0,0,.4+j*.59,3.98,.11,.16,5)
        if k==4:
            b(0,0,.78,1.62,2.41,.59,3)
            for s in [-1,1]:b(.91*s,0,.55,1.09,1.09,.17,14,pi/2,8,1,pi/2)
        if detail:b(.28,.09,.28,.64,.62,.55,col)
    elif cat=='room':
        w=.55+.08*a;h=.48+k*.32
        b(0,0,h/2,w,.52,h,col)
        if l<2:
            for j in range(k+1):b(0,-.28,(j+.5)*h/(k+1),w*.87,.08,h/(k+1)*.84,3)
        if detail:
            for j in range(k+1):b(.1,-.35,(j+.5)*h/(k+1),.13,.08,.075,9)
    elif cat=='tree':
        h=2+a*1.55
        b(0,0,h*.45,.23+a*.08,.23+a*.08,h*.9,14,n=6,top=.53)
        for j in range(3-l):
            s=(1.5+.4*a)*(1-j*.18)
            b(.23*j,0,h*(.63+j*.21),s,s,h*.55,[7,8,5,8,7][k],i*.24,6,.24 if k%2 else .57)
    elif cat=='ground':
        if k==0:
            for j in range(5-l*2):b(.19*j-.43,.18*(j%2),.09,.33,.19,.18,4,j+a)
        if k==1:
            b(0,0,.1,.38,.4,.21,8,n=8,top=.46);b(0,0,.035,.49,.52,.06,7,n=8)
        if k==2:
            b(0,0,.18,.49,.69,.37,7,top=.76)
            for s in [-1,1]:b(.15*s,0,.34,.044,.6,.053,3)
        if k==3:
            b(0,0,.05,1.73,.1,.09,14,a*.48);b(0,0,.08,.72,.074,.05,3,a*.48+.7)
        if k==4:
            b(0,0,.027,.45,.57,.03,6,a*.26)
            if detail:
                for j in range(4):b(0,j*.084-.15,.047,.32,.017,.008,1)
    elif cat=='rail':
        h=3+a*1.43
        if k==1:
            b(0,0,h,.98,.98,.28,6,0,12,1,pi/2);b(0,0,h/2,.14,.15,h,0)
            b(.1,-.17,h,.28,.08,.061,0);b(0,-.17,h+.13,.053,.08,.33,0)
        if k==2:
            b(0,0,h,2,2,2*h,4,n=9,top=.62);b(0,0,2*h,1.5,1.5,.56,0,n=9)
        if k==3:
            for s in [-1,1]:b(.73*s,0,.11,.15,6,.2,1)
            for j in range(5-l):b(0,j*1.2-2.4,.05,2.32,.24,.1,14)
        if k==4:b(0,0,h/2,.52,.52,h,0);b(0,0,h,3,.75,.55,2)
    elif cat=='port':
        b(0,0,.48,1.18,1.18,.94,col,n=8 if k%2 else 4)
        if k<2:b(0,0,1.11,1.41,1.41,.27,1,n=8)
        elif k==2:b(0,0,3,.47,.42,6,1);b(1,0,6,5,.5,.43,9)
        else:b(0,0,1.4,1.13,1.13,.89,3)
    elif cat=='person':
        for s in [-1,1]:
            b(.14*s,0,.41,.23,.29,.82,8)
            if l<2:b(.34*s,0,1.13,.16,.26,.61,col,tilt=.17*k*s)
        b(0,0,1.1,.52,.41,.75,[8,7,2,5,3][k])
        b(0,0,1.66,.36,.35,.4,5,n=6)
        if l<2:b(0,0,1.86,.43,.45,.19,col,n=8,top=.72)
        if detail:b(0,-.22,.97,.53,.06,.12,14)
for cat,count in counts.items():
    for i in range(count):
        for stage in range(4 if cat=='ruin' or cat=='farm' and i%5==0 else 1):
            for l in range(3):
                v=[];f=[];colors=[]
                make(cat,i,l,stage)
                name=f'{cat}_{i}_{stage}_{l}'
                mesh=bpy.data.meshes.new(name)
                variation=1+(i//5)*.023
                factor=1 if cat!='farm' or not stage else [1,.86,.53,.18][stage]
                mesh.from_pydata([(x*variation,y,z*factor) for x,y,z in v],[],f)
                attr=mesh.color_attributes.new(name='Color',type='FLOAT_COLOR',domain='POINT')
                for j,c in enumerate(colors):attr.data[j].color=c
                o=bpy.data.objects.new(name,mesh);scene.collection.objects.link(o);models.append(o)
bpy.ops.export_scene.gltf(filepath=str(out/'atmosphere.glb'),export_format='GLB',export_animations=False,export_texcoords=False,export_normals=False,export_materials='NONE',export_vertex_color='ACTIVE',export_all_vertex_colors=True)
for j,o in enumerate(models):o.location=(j%36*12,j//36*12,0)
bpy.ops.wm.save_as_mainfile(filepath=str(root/'art/atmosphere.blend'))
