import * as T from 'three';
import {geometry,prop,paint} from './atmospherePack.js';
import {sky,stamp,refresh} from './frontSky.js';
import {landmarks} from './frontSectors.js';
import {noise} from './atlas.js';
import {lens} from './lens.js';
import {createWW2Soldier} from './soldierRig.js';

const dark=new T.Color(0x42372c),ash=new T.Color(0x282723),brick=new T.Color(0x984a32),wood=new T.Color(0x946644);
const groundPalette=[dark,ash,new T.Color(0x73614a),new T.Color(0x726656)];
export class FieldAtmosphere{
  constructor(w){
    this.w=w;this.g=w.g;this.id=w.id;this.h=w.height;
    const g=w.g,id=w.id,half=g.front.half;
    this.root=new T.Group();w.root.add(this.root);
    this.lens=lens(w);this.blocks=[];this.chunks=[];this.next=0;this.beat=0;
    this.urban=[3,7,9,10,12,13].includes(id);
    const sites=[];
    for(let i=0;i<12;i++){
      const x=(i%2?-1:1)*(half-21-i%3*5),z=(i%6)*half*.32-half*.79+(i>=6?25:0);
      if(id===4&&Math.abs(z)<28)continue;
      sites.push([x,this.h(x,z),z,1.4+i%3*.38]);
      if(this.urban)this.build('ruin_'+((id+i)%25),x,z-6,2);
    }
    this.sky=sky(this.root,sites);
    const sign=id%2?1:-1;
    for(let i=0;i<12;i++){
      const x=sign*(i%2?-1:1)*(69+(i*23)%58),z=half-36-i*24;
      if(id===4&&Math.abs(z)<34||id===10&&z<0)continue;
      this.build(this.urban?'ruin_'+((id*7+i)%25):'farm_'+(5*(i%6)),x,z,i%3);
    }
    if(this.urban){
      for(const side of [-1,1])for(let j=0;j<6;j++)this.build('street_'+((j*5+id)%35),side*8,91-j*32);
      if(id===3||id===7){
        for(let i=0;i<20;i++)this.build('rail_3',-11,120-i*6);
        this.build('rail_0',-11,88);this.build('rail_1',-15,90);
      }
      if(id===10)for(let i=0;i<15;i++)this.build('port_'+i,-94+i*13,38);
      if([3,7,9,13].includes(id))for(let i=0;i<4;i++)this.build('rail_'+(2+i*5),91+i*6,86);
    }
    for(let i=0;i<18;i++){
      const x=(i%2?1:-1)*(15+noise(i,3,id)*26),z=half-18-i*17;
      if(id===4&&Math.abs(z)<30)continue;
      this.build(i%4===0?'wreck_'+(i+id)%15:i%3===0?'works_'+(i+id)%20:'farm_'+(i%6*5+1+i%4),x,z);
    }
    this.camp(landmarks[id][1],half+41);
    this.marks=w.batch(new T.BoxGeometry(),0xffffff,450);
    this.paper=w.batch(new T.PlaneGeometry(.45,.32),0xd7c39c,9);this.paper.material.side=T.DoubleSide;
    this.pool=w.batch(new T.BoxGeometry(),0xffffff,160);
    this.bits=Array.from({length:160},()=>({life:0}));this.index=0;this.pool.count=0;
    this.ripples=w.batch(new T.RingGeometry(.93,1,12).rotateX(-Math.PI/2),0xaabfbd,8);
    this.ripples.count=0;this.rings=[];
    this.streamAt=0;this.cache=new Map();
    this.imp=w.batch(new T.PlaneGeometry(),0xffffff,80);
    this.imp.material.side=T.DoubleSide;this.imp.count=0;
    this.imp.material.flatShading=true;
    this.fieldRows=w.batch(new T.BoxGeometry(),0x927a3e,400);
    let count=0;
    if(!this.urban){
      for(let i=0;i<400;i++){
        const x=-55+(i%20)*.56,z=63+Math.floor(i/20)*.62;
        const h=i%20<6?.09:.52+noise(x,z)*.25;
        stamp(this.fieldRows,count++,x,this.h(x,z)+h*.5,z,.21,h,.44,i*.24);
      }
    }else{
      for(let i=0;i<400;i++){
        const x=4.24+i%5*.47,z=44+Math.floor(i/5)*.36;
        stamp(this.fieldRows,count++,x,this.h(x,z)+.014,z,.455,.056,.34,0);
      }
      this.fieldRows.material.color.setHex(0x777269);
    }
    this.fieldRows.count=count;refresh(this.fieldRows);this.fieldRows.frustumCulled=true;
  }
  build(key,x,z,stage=0){
    const g=this.g,y=this.h(x,z),h=geometry(key,stage,1).boundingBox;
    const a=h.max.x,b=h.max.z;
    if(Math.abs(x)>g.front.half-10||Math.abs(this.h(x+a,z)-y)>1.1||Math.abs(this.h(x,z+b)-y)>1.1)return;
    const solid=!key.startsWith('rail_3')&&!key.startsWith('person')&&!key.startsWith('room');
    if(solid){
      for(const [tx,tz] of [[x,z],[x-a,z-b],[x+a,z+b]]){
        const c=g.wasm.resolveEntityMovement(tx,y+.1,tz,.85,1.8);
        if(Math.hypot(c.x-tx,c.z-tz)>.06||c.supportY>y+.35)return;
      }
      for(const point of [g.front.target,g.player.pos,...g.mapBuilder.interactables.map(o=>o.pos)])if(point&&Math.abs(x-point.x)<a+3&&Math.abs(z-point.z)<b+3)return;
    }
    const o=prop(key,this.root,x,y,z,0,stage,1);
    const id=solid&&key!=='rail_3'?this.w.solid(x,y,z,a*2,h.max.y,b*2):null;
    this.blocks.push({o,key,id,stage,lod:1,damage:key.startsWith('ruin')||/^farm_(0|5|10|15|20|25)$/.test(key)});
    return o;
  }
  camp(x,z){
    const w=this.w;
    this.campGroup=new T.Group();this.root.add(this.campGroup);
    for(const side of [-1,1])for(let i=0;i<4;i++){
      this.build('camp_'+(i*5+(side>0&&i===1?1:0)),x+side*(13+i*6),z-4);
    }
    const put=(key,a,b,r=0)=>prop(key,this.campGroup,x+a,this.h(x+a,z+b),z+b,r);
    put('camp_2',-7,-4);put('camp_4',5,-6);
    this.officers=[put('person_6',4,-5),put('person_11',6,-7,3.14)];
    put('room_12',-6,-8);put('person_3',-6,-7);put('person_8',-8,-4,1);
    put('camp_3',11,-5);put('person_18',12,-5);
    const line=w.batch(new T.BoxGeometry(),0x5b4f38,8);
    for(let i=0;i<2;i++)stamp(line,i,x-12+i*5,this.h(x-12+i*5,z+3)+1.2,z+3,.12,2.4,.12);
    for(let i=0;i<6;i++)stamp(line,i+2,x-11.6+i*.83,this.h(x-11,z+3)+1.87,z+3,.78,.94,.09,i*.1);
    refresh(line);
    this.medics=new T.Group();this.root.add(this.medics);
    for(const u of [-1,1])prop('person_15',this.medics,u,0,0,-Math.PI/2);
    prop('camp_3',this.medics,0,.37,0);
    const patient=prop('person_2',this.medics,.8,1.23,0);patient.rotation.z=Math.PI/2;
    this.home={x,z};
    this.sitting=[];
    for(const side of [-1,1]){
      const rig=createWW2Soldier('allied','rifleman');
      this.sitting.push(rig);this.campGroup.add(rig.root);
      const px=x+side*1.35,pz=z+3;
      rig.root.position.set(px,this.h(px,pz),pz);rig.root.rotation.y=-side*Math.PI/2;
      rig.hips.position.y=.51;
      rig.leftHipPivot.rotation.x=rig.rightHipPivot.rotation.x=-1.38;
      rig.leftKneePivot.rotation.x=rig.rightKneePivot.rotation.x=1.4;
      rig.leftElbowPivot.rotation.x=rig.rightElbowPivot.rotation.x=-1.02;
      put('room_0',side*1.35,3);
    }
    this.fire=w.batch(new T.OctahedronGeometry(),0xff8939,12);
    this.campGroup.add(this.fire,line,this.medics);
    this.writer=prop('ground_4',this.sitting[0].rightHand,0,0,0);this.writer.scale.setScalar(.54);
    put('person_2',-10,2.55,3.14);
    this.ambulance=w.add('ambulance',x-26,z-12,Math.PI/2);
    this.steam=w.batch(new T.DodecahedronGeometry(.12),0xbeb7a6,8);
    this.campGroup.add(this.steam,this.ambulance);
  }
  terrain(p){
    const cx=Math.round(p.x/6)*6,cz=Math.round(p.z/6)*6;
    if(cx===this.cx&&cz===this.cz)return;
    this.cx=cx;this.cz=cz;
    const batches=new Map();let n=0;
    const range=this.low?5:9;
    for(let i=-range;i<=range;i++)for(let j=-range;j<=range;j++){
      const x=cx+i*6+noise(cx+i*6,cz+j*6)*5,z=cz+j*6+noise(cz+j*6,cx+i*6)*5;
      if(this.id===4&&Math.abs(z)<25||Math.abs(x)>this.g.front.half||z>this.g.front.half+58)continue;
      const r=noise(x,z,this.id),y=this.h(x,z);
      if(Math.abs(x)>5&&r<.58){
        const key='ground_'+(r<.3?0:r<.43?3:r<.51?4:r<.55?2:1);
        if(!batches.has(key))batches.set(key,[]);
        batches.get(key).push([x,y+.033,z,r*8]);
      }
      if(r>.38&&n<290)stamp(this.marks,n++,x,y+.016,z,.32+r,.044,.2+r*.68,r*18,groundPalette[Math.floor(r*4)]);
    }
    for(const [key,o] of this.cache)o.count=0;
    for(const [key,list] of batches){
      if(!this.cache.has(key)){
        const o=new T.InstancedMesh(geometry(key),paint,361);o.frustumCulled=false;this.w.keep(o);this.root.add(o);this.cache.set(key,o);
      }
      const o=this.cache.get(key);o.count=list.length;
      list.forEach(([x,y,z,r],i)=>stamp(o,i,x,y,z,1,1,1,r));refresh(o);
    }
    if(Math.abs(cx)<49)for(let z=cz-44;z<cz+44;z+=1.2){
      if(this.id===4&&Math.abs(z)<28)continue;
      for(const side of [-1,1]){
        const x=side*1.33+Math.sin(z*.082)*.43;
        stamp(this.marks,n++,x,this.h(x,z)+.019,z,.53,.053,1.13,.04*Math.cos(z*.082),dark);
      }
    }
    this.marks.count=n;refresh(this.marks);
  }
  burst(p,r){
    let broken=false;
    for(const b of this.blocks){
      if(!b.damage||b.stage>=3||b.o.position.distanceToSquared(p)>(r+3)**2)continue;
      b.stage++;b.o.geometry=geometry(b.key,b.stage,b.lod);broken=true;
      if(b.id!=null){
        this.g.wasm.setColliderActive(b.id,false);b.id=null;
        const box=b.o.geometry.boundingBox.max;
        if(b.stage<3)b.id=this.w.solid(b.o.position.x,b.o.position.y,b.o.position.z,box.x*2,box.y,box.z*2);
      }
    }
    for(let i=0;i<(broken?38:17);i++){
      const a=i*2.4,s=1+Math.random()*6;
      Object.assign(this.bits[this.index++%160],{x:p.x,y:p.y+.3,z:p.z,vx:Math.cos(a)*s,vz:Math.sin(a)*s,vy:3+Math.random()*7,life:1.14,size:.07+Math.random()*.19,c:broken?i%2?brick:wood:dark});
    }
    if(this.g.player.pos.distanceTo(p)<14)this.lens.dust();
    if((this.id===4&&Math.abs(p.z)<24&&Math.abs(p.x)>7)||(this.id===10&&p.z< -60&&p.y<.4))
      this.rings.push({x:p.x,z:p.z,y:-1.36,t:0});
  }
  update(t,p,dt){
    const w=this.w,g=this.g;
    this.low=w.level===0||(g.currentFps>0&&g.currentFps<38);
    this.terrain(p);
    if(!this.low||t>=(this.skyAt||0)){
      this.sky.tick(t,p,w.height,Math.cos(t*.075));this.skyAt=t+.075;
    }
    this.lens.tick(t,dt);
    if(t>this.streamAt){
      this.streamAt=t+.27;
      let silhouettes=0;
      for(const b of this.blocks){
        const q=b.o.position,d=p.distanceToSquared(q);
        b.o.visible=d<(this.low?70:90+w.level*28)**2;
        if(!b.o.visible&&b.damage&&d<212**2&&b.stage<3){
          const size=b.o.geometry.boundingBox.max;
          stamp(this.imp,silhouettes++,q.x,q.y+size.y*.5,q.z,size.x*2,size.y,1,Math.atan2(p.x-q.x,p.z-q.z),dark);
        }
        const lod=d<(this.low?17:32)**2?0:d<(this.low?42:74)**2?1:2;
        if(lod!==b.lod){b.lod=lod;b.o.geometry=geometry(b.key,b.stage,lod);}
      }
      this.imp.count=silhouettes;refresh(this.imp);
    }
    const {x,z}=this.home;
    this.campGroup.visible=Math.hypot(p.x-x,p.z-z)<(this.low?56:94);
    if(this.campGroup.visible){
    for(let i=0;i<12;i++){
      const s=.14+.08*Math.sin(i+t*7);
      stamp(this.fire,i,x+.24*Math.cos(i),this.h(x,z+3)+s,z+3+.21*Math.sin(i),s,2*s,s,i);
    }
    refresh(this.fire);
    this.sitting[0].rightShoulderPivot.rotation.x=-.56+.06*Math.sin(t*9);
    this.sitting[1].head.rotation.y=Math.sin(t*.6)*.42;
    const a=x+Math.sin(t*.15)*10;
    this.medics.position.set(a,this.h(a,z-9)+Math.abs(Math.sin(t*6))*.043,z-9);
    this.medics.rotation.y=Math.cos(t*.15)>0?0:Math.PI;
    this.ambulance.position.x=x+t*2.6%68-34;this.ambulance.position.y=this.h(this.ambulance.position.x,z-12);
    this.officers.forEach((o,i)=>o.rotation.y=i*3+.32*Math.sin(t+i));
    for(let i=0;i<8;i++){
      const r=(i/8+t*.55)%1;
      stamp(this.steam,i,x-7+r*.58,this.h(x-7,z-4)+1+1.55*r,z-4,1-r*r,1.4-r,1-r);
    }
    refresh(this.steam);
    }
    for(let i=0;i<9;i++){
      const px=p.x+(i*8.7+t*2)%36-18,pz=p.z+i*9.4%30-19;
      stamp(this.paper,i,px,this.h(px,pz)+.27+.25*Math.sin(t*3+i),pz,1,1,1,t+i);
    }
    refresh(this.paper);
    let count=0;
    if(g.activeVehicle&&Math.abs(g.activeVehicle.speed||0)>1&&w.d.weather==='rain'){
      Object.assign(this.bits[this.index++%160],{x:p.x+Math.sin(t*91),y:p.y+.2,z:p.z,vx:Math.cos(t)*2,vz:Math.sin(t),vy:2.4,life:.34,size:.08,c:dark});
    }
    for(const b of this.bits){
      if(b.life<=0)continue;
      b.life-=dt;b.x+=b.vx*dt;b.z+=b.vz*dt;b.y+=b.vy*dt;b.vy-=13*dt;
      const s=b.size*Math.min(1,Math.max(0,b.life*4));
      stamp(this.pool,count++,b.x,b.y,b.z,s*(b.c===wood?4:1.5),s*.7,s,b.life*8,b.c);
    }
    this.pool.count=count;if(count)refresh(this.pool);
    for(let i=this.rings.length-1;i>=0;i--)if((this.rings[i].t+=dt)>1.3)this.rings.splice(i,1);
    if(this.rings.length>8)this.rings.splice(0,this.rings.length-8);
    this.ripples.count=this.rings.length;
    this.rings.forEach((r,i)=>stamp(this.ripples,i,r.x,r.y+.06,r.z,r.t*4,1,r.t*4));
    if(this.rings.length)refresh(this.ripples);
    if(t>this.next){this.next=t+1.75+Math.random()*2;this.sound(p,t);}
  }
  sound(p,t){
    const a=this.g.audio,near=p.distanceTo(this.medics.position)<38;
    const k=near?1:this.id;
    const tone=(f,e,d=.45,v=.04,delay=0)=>a._tone('sine',f,e,d,v,delay,'amb');
    const hiss=(f,d=.5,v=.05)=>a._noiseBurst(d,'bandpass',f,1.3,v,.015,0,'amb');
    const n=this.beat++;
    if(k===1){hiss(1200,.3);tone(81,63,1.25,.042);if(n%4===0)a.playRadioBeep();}
    else if(k===6||k===5){tone(1730,2350,.18,.017);tone(2150,1850,.21,.012,.22);hiss(430,2);}
    else if(k===7){hiss(2400,1.3);if(n%3===0)tone(480,391,1.8);else for(let i=0;i<4;i++)tone(156,103,.09,.03,i*.19);}
    else if(k===10||k===4){hiss(590,2.2);if(n%3===0)tone(122,114,2);else tone(1530,810,.66,.019);}
    else if(k===11){hiss(770,2);hiss(3100,.22,.027);}
    else if(k===12||k===13){tone(69,64,2.8);hiss(275,1.7);if(n%5===0)a.playRadioBeep();}
    else if(k===2){hiss(240,.56);tone(740,1020,.1,.023);}
    else if(k===9){tone(309,232,.81);hiss(2300,.72);}
    else {hiss(670,.5);for(let i=0;i<4;i++)tone(2780-i*287,1390,.12,.012,.1*i);}
  }
  dispose(){this.lens.dispose();this.sky.dispose();}
}
