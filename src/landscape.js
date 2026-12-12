import * as T from 'three';
import {district,ground,noise} from './atlas.js';
import {model} from './lifeModels.js';

export function landscape(scene,seed,extras,state){
  const tiles=new Map(),cube=new T.BoxGeometry(),dummy=new T.Object3D();
  const paint=new T.MeshStandardMaterial({flatShading:true});
  const snowCap=new T.MeshStandardMaterial({flatShading:true,vertexColors:true});
  const soil=new T.MeshStandardMaterial({flatShading:true});
  const grass=new T.MeshStandardMaterial({color:0xb8a04d});
  grass.onBeforeCompile=s=>{
    s.uniforms.time=state.time;
    s.vertexShader='uniform float time;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n transformed.x+=sin(time*2.+instanceMatrix[3].x)*.22*(position.y+.5);');
  };
  extras.push(cube,paint,soil,grass,snowCap);
  const colors=new Map();
  function tile(i,j){
    const start=i*100,end=j*100;
    const group=new T.Group(),walls=[],batches=new Map(),waste=[];
    const floor=new T.PlaneGeometry(100,100,10,10).rotateX(-Math.PI/2).translate(start+50,0,end+50);
    const attr=floor.attributes.position;
    for(let k=0;k<attr.count;k++)attr.setY(k,ground(attr.getX(k),attr.getZ(k)));
    floor.computeVertexNormals();group.add(new T.Mesh(floor,soil));waste.push(floor);
    function add(key,x,y,z,w=1,h=1,d=1,rot=0){
      dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(0,rot,0);dummy.updateMatrix();
      if(!batches.has(key))batches.set(key,[]);
      batches.get(key).push(dummy.matrix.clone());
    }
    const rand=k=>noise(i*147+k,j*193-k,seed);
    const area=district(start+50,end+50);
    const city=area==='Shahar',town=area.startsWith('Qishloq');
    if(city||town){
      add(0x57544b,start+50,.016,end+50,100,.04,9);
      add(0x57544b,start+50,.016,end+50,9,.04,100);
      for(const s of [-1,1]){
        add(0xaaa390,start+50,.06,end+50+s*6,100,.14,2.8);
        add(0xaaa390,start+50+s*6,.06,end+50,2.8,.14,100);
        add(0x4d3827,start+10,.05+3,end+50+s*7, .21,6,.21);
        add(0x262624,start+60,6,end+50+s*7,100,.055,.055);
      }
      for(let n=0;n<(city?12:5);n++){
        const x=start+12+n%6*15,z=end+(n<6?34:66);
        if(Math.abs(x)<15||Math.abs(z)<14)continue;
        const variant=k=>Math.floor(rand(n*43+k)*k);
        const levels=city?1+variant(3):1;
        const rot=n<6?0:Math.PI,side=n<6?1:-1;
        walls.push([x,z,5.35,4.35]);
        for(let l=0;l<levels;l++){
          add('front'+variant(20),x,l*4,z);
          for(const s of [-3,3])add('pane'+variant(30),x,l*4+2,z+side*4.07,1,1,1,rot);
        }
        add('door'+variant(20),x,0,z+side*4.12,1,1,1,rot);
        if(rand(n+101)>.12)add('roof'+variant(15),x,levels*4,z);
        else add(0x57493a,x+3,.42,z+side*6,3,.85,2,.4);
        add('furniture'+variant(108),x+4,0,z+side*6);
        add(0x735643,x,.5,z-side*10,12,1,.15);
        add('bush',x+4,0,z-side*7);
      }
      if(town&&state.civilians)add('refugee',start+44,0,end+40);
    }
    const forest=area==='O‘rmon';
    for(let k=0;k<(forest?140:city||town?7:23);k++){
      const x=start+rand(k+400)*100,z=end+rand(k+600)*100;
      if(Math.abs(x)<13||Math.abs(z-650)<26||Math.abs(z)<14||Math.abs(x-800)<7)continue;
      const scale=1+rand(k+90);
      add('pine',x,ground(x,z),z,scale,scale,scale);
    }
    if(!forest&&!town&&!city&&rand(100)>.55&&Math.abs(end-600)>50)
      for(let k=0;k<320;k++)add('grain',start+20+rand(k)*60,.42,end+15+rand(k+900)*65,.085,.84,.085);
    if(i===0||i===-1){
      add(0x56412f,i===0?.83:-.83,.07,end+50,.13,.14,100);
      if(i===0)for(let k=0;k<80;k++)add(0x423729,0,.02,end+k*1.25,2.6,.09,.26);
    }
    const blocks=[],tint=[],modules=[];
    for(const [key,transforms] of batches){
      if(typeof key==='number'){for(const m of transforms){blocks.push(m);tint.push(key);}continue;}
      const o=key==='grain'?new T.InstancedMesh(cube,grass,transforms.length):model(key,key==='pine'?2:0,transforms.length);
      if(/^(front|door|furniture|pane|roof)/.test(key)){
        modules.push({geometry:o.geometry,material:key.startsWith('roof')?snowCap:o.material,transforms});o.dispose();continue;
      }
      transforms.forEach((m,k)=>o.setMatrixAt(k,m));group.add(o);waste.push(o);
    }
    for(const material of new Set(modules.map(a=>a.material))){
      const parts=modules.filter(a=>a.material===material);
      const batch=new T.BatchedMesh(parts.reduce((n,a)=>n+a.transforms.length,0),parts.reduce((n,a)=>n+a.geometry.attributes.position.count,0),0,material);
      for(const a of parts){
        const id=batch.addGeometry(a.geometry);
        for(const matrix of a.transforms)batch.setMatrixAt(batch.addInstance(id),matrix);
      }
      group.add(batch);waste.push(batch);
    }
    const boxes=new T.InstancedMesh(cube,paint,blocks.length);
    blocks.forEach((m,k)=>{boxes.setMatrixAt(k,m);if(!colors.has(tint[k]))colors.set(tint[k],new T.Color(tint[k]));boxes.setColorAt(k,colors.get(tint[k]));});
    group.add(boxes);waste.push(boxes);
    scene.add(group);
    return {walls,dispose(){group.removeFromParent();for(const o of waste)o.dispose();}};
  }
  const green=new T.Color(0x77834e),mud=new T.Color(0x594633),snow=new T.Color(0xe9eeeb);
  return {
    tick(p){
      soil.color.copy(green).lerp(mud,state.wet).lerp(snow,state.snow);
      snowCap.emissive.copy(snow).multiplyScalar(state.snow*.76);
      const x=Math.floor(p.x/100),z=Math.floor(p.z/100),wanted=new Set();
      for(let r=0;r<=2;r++)for(let i=x-r;i<=x+r;i++)for(let j=z-r;j<=z+r;j++)
        if(Math.max(Math.abs(i-x),Math.abs(j-z))===r&&i>=-20&&i<20&&j>=-20&&j<20)wanted.add(i+','+j);
      for(const [k,v] of tiles)if(!wanted.has(k)){v.dispose();tiles.delete(k);}
      for(const k of wanted)if(!tiles.has(k)){tiles.set(k,tile(...k.split(',').map(Number)));break;}
    },
    blocked(x,z){
      const chunk=tiles.get(Math.floor(x/100)+','+Math.floor(z/100));
      return !chunk||chunk.walls.some(([a,b,w,h])=>Math.abs(x-a)<w&&Math.abs(z-b)<h);
    },
    dispose(){for(const chunk of tiles.values())chunk.dispose();}
  };
}
