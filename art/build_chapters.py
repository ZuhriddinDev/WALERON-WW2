"""Blender 4.2 --background --factory-startup --python art/build_chapters.py"""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from kit_tools import *
output('chapters')

def site(name,chapter,x,y,solid=True):
    export(name,(x,y,0),solid)
    manifest[-1]['chapter']=chapter

def roof(x,y,z,w,d,colour=10,angle=.55):
    for s in (-1,1):
        box(x+s*w/4,y,z+w/4*math.tan(angle),w/2/cos(angle)+.2,d,.23,colour,(0,s*angle,0))
    box(x,y,z+w/2*math.tan(angle),.3,d,.3,colour)

def window(x,y,z,w=1,h=1.4,c=11):
    box(x,y,z,w+.22,.18,h+.18,14)
    box(x,y-.13,z,w,.11,h,c)
    box(x,y-.2,z,.07,.06,h,5)
    box(x,y-.2,z,w,.06,.07,5)
    box(x,y-.15,z-h/2-.13,w+.4,.38,.15,2)

def wheel(x,y,z,r):
    cyl(x,y,z,r,.25,11,12,rot=(0,pi/2,0))
    cyl(x+.14*(1 if x>0 else -1),y,z,r*.67,.13,10,12,rot=(0,pi/2,0))

def dial(y,z):
    for offset,r,c in [(0,1.47,0),(-.13,1.33,6)]:
        cyl(0,y+offset,z,r,.19,c,16,rot=(pi/2,0,0))
    for k in range(12):
        a=k*pi/6
        box(sin(a)*1.09,y-.25,z+cos(a)*1.09,.09,.1,.23,0,(0,a,0))
    beam((0,y-.32,z),(-.58,y-.32,z+.42),.12)
    beam((0,y-.32,z),(.36,y-.32,z+.95),.09)

# 01. Drill square: passage, sentry hut, chevrons and brass medallion.
for s in (-1,1):
    box(s*4,0,2.7,.62,.72,5.4,3)
    box(s*4,0,.52,1,1,1.04,2)
    beam((s*4,0,3.3),(s*2,0,5.1),.29,14)
box(0,0,5,10,.64,1.4,7)
for z in (4.36,5.66):box(0,-.35,z,10,.15,.12,5)
cyl(0,-.45,5,.88,.2,9,10,rot=(pi/2,0,0))
for s in (-1,1):
    for i in range(3):
        x=s*(1.8+i*.88)
        for k in (-1,1):beam((x,-.4,4.72),(x+k*.34,-.4,5.2),.13,6)
box(-5.6,0,1.4,2,2.4,2.8,7)
roof(-5.6,0,2.75,2.55,2.94,0)
window(-5.6,-1.2,1.7,1.38,.94)
site('parade_gate',1,-22,-14)

# 02. Timber revetment with open shelter, tarp, planked floor and bench.
for i in range(11):
    box(i*.6-3,0,.05,.57,5,.11,3+i%2)
for s in (-1,1):
    for i in range(8):box(s*3,0,.2+i*.31,.24,5,.29,3 if i%3 else 14)
    for y in (-2.5,0,2.5):box(s*2.78,y,1.35,.29,.29,2.7,5)
    box(s*2.2,0,.49,.86,4.7,.23,14)
    for y in (-2,2):box(s*2.2,y,.29,.6,.2,.58,3)
roof(0,0,2.68,7.3,6,7,.25)
for y in (-2.8,0,2.8):box(0,y,2.7,7,.19,.2,3)
site('timber_shelter',2,-10,-14)

# 03. Municipal clock tower.
box(0,0,6,5,5,12,3)
for z in (.6,4.2,8.5,12):box(0,0,z,5.5,5.5,.42,13)
for x in (-1.25,1.25):
    for z in (2,6.2):window(x,-2.53,z,1.1,2)
dial(-2.6,10.2)
cyl(0,0,14.2,4.35,4.2,0,4,.85,(0,0,pi/4))
cyl(0,0,16.5,.2,2.2,9,6)
site('old_clock',3,-7,15)

# 04. Riverside mill with recessed race and a separately animated wheel.
box(0,0,2.4,7,5,4.8,6)
roof(0,0,4.8,8,6,3)
for x in (-3,0,3):box(x,-2.5,2.4,.21,.22,4.8,14)
window(-1.52,-2.54,3.5,1.23,1.2)
box(1.53,-2.62,2.2,2.2,.2,4.4,3)
site('river_mill',4,0,-11)
for i in range(12):
    a=i*pi/6
    b=a+pi/6
    for s in (-.36,.36):
        beam((2.2*cos(a),s,2.2*sin(a)),(2.2*cos(b),s,2.2*sin(b)),.18,14)
        if i%2==0:beam((0,s,0),(2.2*cos(a),s,2.2*sin(a)),.13,3)
    box(2.18*cos(a),0,2.18*sin(a),.55,1.08,.14,5,(0,-a,0))
cyl(0,0,0,.39,1.84,0,10,rot=(pi/2,0,0))
site('waterwheel',4,1.54,-14.53,False)
models[-1].location.z=2.47

# 05. Workshop gantry, hoist and trolley.
for s in (-1,1):
    for dy in (-2,2):
        beam((s*4,dy,0),(s*4,0,5.5),.39,9)
        box(s*4,dy,.28,.92,.88,.56,0)
    box(s*4,0,.57,.35,4,.32,0)
for z in (5.4,6.2):box(0,0,z,10,.64,.24,9)
for i in range(10):
    beam((-5+i,0,5.4+.8*(i%2)),(-4+i,0,6.2-.8*(i%2)),.12,0)
box(2,0,5.47,1.4,1,.86,1)
for x in (1.8,2.2):box(x,0,4,.05,.05,2.5,11)
box(2,0,2.81,.75,.48,.48,9)
site('service_gantry',5,13,-13)

# 06. Forestry lodge.
for i in range(12):
    z=.18+i*.34
    for s in (-1,1):
        cyl(0,s*2.4,z,.208,7.28,3+i%2,8,rot=(0,pi/2,0))
        cyl(s*3.2,0,z,.2,5.48,3,8,rot=(pi/2,0,0))
roof(0,0,4,8.1,6.5,0)
box(0,0,4.54,5,4.8,1.16,14)
for x in (-1.98,1.98):window(x,-2.65,2.32,1.48,1.4,12)
box(0,-2.62,1.42,1.42,.32,2.84,14)
box(2,1.4,5.44,.78,.74,3.2,10)
site('forest_lodge',6,-17,-2)

# 07. Steam locomotive with side rods, boiler and red buffer plates.
box(0,0,1.55,3,11,.61,0)
cyl(0,-1,2.78,1.25,8.1,11,14,rot=(pi/2,0,0))
for y in (-5,-3.5,-1.1,1.3):
    cyl(0,y,2.78,1.32,.18,1,14,rot=(pi/2,0,0))
for s in (-1,1):
    for y in (-4,-2,0,2,4):wheel(s*1.24,y,.88,.88)
    box(s*1.57,0,.79,.13,8.4,.21,2)
    box(s*1.37,3.7,3.16,.21,3,3.45,0)
    box(s*1.5,3.7,3.7,.12,1.6,1.48,5)
    box(0,s*5.54,1.44,3.4,.33,.6,10)
box(0,3.76,4.84,3.56,3.86,.36,1)
box(0,5.12,3.1,3,.26,3.1,11)
cyl(0,-3.62,4.38,.48,1.46,0,10,.66)
cyl(0,-3.62,5.14,.75,.25,11)
cyl(0,-5.25,2.8,.79,.29,0,12,rot=(pi/2,0,0))
cyl(0,-5.28,3.91,.36,.31,12,10,rot=(pi/2,0,0))
site('steam_engine',7,23,-9)

# 08. Mountain survey beacon.
for i in range(4):
    a=i*pi/2
    b=a+pi/2
    def pole(theta,z):
        r=2.65-z*.119
        return (r*cos(theta),r*sin(theta),z)
    beam(pole(a,0),pole(a,16),.21,1)
    for k in range(4):
        beam(pole(a,k*4),pole(b,k*4+4),.13,10 if k%2 else 6)
        beam(pole(a,k*4),pole(b,k*4),.12,0)
for z in (8,16):box(0,0,z,3.6,3.6,.24,1)
cyl(0,0,17,.38,2,9,8)
site('ridge_beacon',8,-21,15)

# 09. Airfield control room.
box(0,0,3.5,5,5,7,2)
for x in (-1.35,1.35):
    for z in (1.8,4.8):window(x,-2.52,z,1.25,1.45)
box(0,0,7,8,8,.46,0)
box(0,0,8.63,6,6,3,11)
for s in (-1,1):
    for k in range(-3,4):
        for x,y in [(3*s,k),(k,3*s)]:box(x,y,8.6,.12,.12,3,5)
    for i in range(8):box(i-3.5,s*3.95,7,.98,.12,.48,6 if i%2 else 11)
box(0,0,10.28,7.3,7.3,.38,1)
cyl(0,0,12.1,.1,3.5,0)
for i in range(5):cyl(i*.62,0,13.6-i*.16,.49-i*.06,.66,6 if i%2 else 4,8,rot=(0,1.82,0))
site('control_tower',9,6,15)

# 10. Harbour crane with open lattice boom.
for x in (-2.1,2.1):
    for y in (-2.1,2.1):
        beam((x,y,0),(x*.56,y*.56,6),.54,9)
        box(x,y,.4,1.4,1.3,.8,11)
box(0,0,6,6,6,.68,1)
box(-1,0,7.7,3,4,3,9)
window(-1,-2.07,8.04,2,1.33)
box(-3,0,7,3,3,1.56,0)
for y in (-.78,.78):
    for z in (7,8.6):beam((0,y,z),(10,y,z+6),.23,9)
    for k in range(10):
        beam((k,y,7+.6*k+1.6*(k%2)),(k+1,y,7.6+.6*k+1.6*((k+1)%2)),.13,3)
    beam((10,y,14),(10,y,6),.056,0)
box(10,0,6,.7,2.2,.74,9)
site('dock_crane',10,19,12)

# 11. Snowbound chapel.
box(0,0,2.6,6.5,8,5.2,6)
roof(0,0,5.16,7.45,9.3,13,.74)
box(0,-3.82,4.5,3,3,9,2)
cyl(0,-3.82,11,2.7,4.6,1,4,.12,(0,0,pi/4))
box(0,-3.82,13.68,.18,.19,1.64,14)
box(0,-3.82,13.92,.98,.19,.18,14)
box(0,-5.4,1.62,1.91,.21,3.24,3)
window(0,-5.39,7.3,1.34,2,12)
for s in (-1,1):
    for y in (-2,0,2):box(s*3.28,y,2.82,.16,1,2.56,0)
site('snow_chapel',11,-6,1)

# 12. Broken brick tram arch.
for s in (-1,1):
    box(s*4,0,2.9,2.5,4,5.8,10)
    box(s*4,0,1,2.86,4.4,2,2)
    box(s*4,0,5.74,2.94,4.6,.54,5)
    for i in range(5):
        box(s*4,-2.01,2.35+i*.62,2.48,.12,.13,3)
for i in range(13):
    a=pi*(i+.5)/13
    box(3.8*cos(a),0,5.9+3.8*sin(a),2.1,4,.9,3 if i%2 else 10,(0,-a,0))
site('brick_arch',12,6,1)

# 13. Concrete ventilation plant with louvres and rain caps.
box(0,0,2,9,6,4,1)
box(0,0,4.06,10,7,.6,2)
for x in (-2.5,0,2.5):
    box(x,-3.06,2.06,2,.21,2.56,11)
    for j in range(7):box(x,-3.21,1.02+j*.34,1.8,.3,.1,2,(.4,0,0))
    cyl(x,0,5.3,.87,2.2,0,10)
    cyl(x,0,6.42,1.2,.49,7,10,.42)
site('vent_plant',13,16,1)
save_scene('chapters',74,(19,-78,44),(0,1,4),(1250,880))
