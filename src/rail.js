import * as T from 'three';
import {railway,stops} from './atlas.js';

export function train({scene,block,place,extras}){
  const cars=new T.Group(),wheels=[],gates=[],puffs=[];
  scene.add(cars);
  function part(x,y,z,w,h,d,c){
    const obj=block(x,y,z,w,h,d,c);cars.add(obj);return obj;
  }
  for(let i=0;i<4;i++){
    const z=i*8;
    part(0,.72,z,3,.2,8,0x614534);
    part(0,3.7,z,3.3,.16,8,0x273131);
    for(const s of [-1,1]){
      part(1.47*s,1.25,z, .12,1,5.8,0x365347);
      for(let k=-3;k<=3;k+=1.5)part(1.47*s,2.38,z+k,.12,2.55,.13,0x51392c);
      for(const k of [-2,2]){
        const o=new T.Mesh(new T.CylinderGeometry(.35,.35,.24,12),new T.MeshStandardMaterial({color:0x222525}));
        extras.push(o.material,o.geometry);o.rotation.z=Math.PI/2;o.position.set(s*.92,.44,z+k);
        cars.add(o);wheels.push(o);
        const spoke=part(0,.15,0,.62,.06,.08,0x999688);o.add(spoke);
      }
    }
    const person=place(i%2?'farmer':'refugee',.85,.82,z,-1.57);cars.add(person);
    part(.97,1.01,z-1,.67,.45,.93,0x6a4633);
  }
  part(0,1.4,-7,2.8,2.2,6,0x24282b);
  part(0,2.86,-5,2.95,1.6,2,0x394b3d);
  part(0,3.2,-9,.6,1.5,.6,0x222122);
  for(let i=0;i<14;i++){
    const puff=new T.Mesh(new T.DodecahedronGeometry(1),new T.MeshBasicMaterial({color:i%2?0x413e3a:0x343333}));
    scene.add(puff);puffs.push(puff);extras.push(puff.geometry,puff.material);
  }
  for(const z of stops){
    block(5,.18,z+9,6,.5,38,0x8a8170);
    place('sign',6,.43,z+3);
    place('hotel',17,0,z+10);
    const pivot=new T.Group();pivot.position.set(3,1,z-6);scene.add(pivot);
    const arm=block(0,0,-3,.16,.15,6,0xc1b796);pivot.add(arm);
    for(let i=1;i<6;i+=2)pivot.add(block(0,0,-i,.17,.16,1,0x913c31));
    block(3,1.2,z-6,.2,2.4,.24,0x393634);
    gates.push({z,pivot,light:block(3,2.5,z-6,.4,.42,.42,0x4cd76a)});
  }
  let ride=false,offset=0,last;
  return {
    get riding(){return ride;},
    board(p){
      if(!last?.wait)return;
      ride=!ride;offset=T.MathUtils.clamp(p.z-last.z,-3.5,27.5);
      p.x=ride?0:4;p.z=last.z+offset;
    },
    tick(t,p,dx,dz){
      last=railway(t);cars.position.z=last.z;
      for(const w of wheels)w.rotation.y=last.z/.35;
      for(const g of gates){
        const closed=Math.abs(g.z-last.z)<64;
        g.pivot.rotation.x=T.MathUtils.lerp(g.pivot.rotation.x,closed?0:1.48,.09);
        g.light.material.emissive.setHex(closed?0xff2410:0x2abb54);
      }
      puffs.forEach((o,i)=>{
        const a=(t*.52+i/14)%1;
        o.position.set(a*5,4+a*8,railway(Math.max(0,t-a*1.9)).z-9);
        o.scale.setScalar(.45+a*(1-a)*5);
      });
      if(ride){
        offset=T.MathUtils.clamp(offset+dz,-3.65,27.65);
        p.set(T.MathUtils.clamp(p.x+dx,-1.16,1.16),2.46,last.z+offset);
      }
      if(!ride&&(Math.abs(p.x)>8||p.z<last.z-5||p.z>last.z+29))return '';
      return last.wait?'[E] '+(ride?'Tushish':'Poyezdga chiqish')+' • '+Math.ceil(last.wait)+' s':'Bekat '+(last.next+1)+' tomon';
    }
  };
}
