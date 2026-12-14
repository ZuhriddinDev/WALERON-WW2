import {WasmPhysicsEngine} from './wasmEngine.js';
import * as T from 'three';
import village from './village.json' with {type:'json'};
import {coastX,beaches} from './operation.js';
import lod from './coastLod.json' with {type:'json'};
import {bounds,height} from './beach.js';

// Shared meshes from Blender. Recycle instance buffers as the camera crosses cells.
export function landscape(scene,batch,put,flush){
  const physics=new WasmPhysicsEngine();
  physics.init().catch(()=>{}); // Preserve the JS collision path without WASM.
  const meshes=new Map(),cells=new Map(),pool=[];
  for(const parts of lod)for(const [kind,,,,,,,,vertices] of parts){
    const key=kind==='pine'?vertices.length:kind==='roof'?'roof':'box';
    if(meshes.has(key))continue;
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geo.computeVertexNormals();meshes.set(key,geo);
  }
  for(const [key,data] of Object.entries(village)){
    const xyz=[],rgb=[],tint=new T.Color();
    for(let i=0;i<data.length;i+=4){
      xyz.push(data[i],data[i+1],data[i+2]);
      tint.setHex(data[i+3]);rgb.push(tint.r,tint.g,tint.b);
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    geo.computeVertexNormals();meshes.set(key,geo);
  }
  let previous='',prevGame;
  function populate(cell,x,z,level,g){
    const set=cell.set;
    cell.walls=[];
    for(const m of set.values()){m.count=0;m.visible=false;}
    function piece(key,...args){
      if(!set.has(key)){
        const m=batch(key==='box'?640:128,meshes.get(key));
        if(village[key])m.material.vertexColors=true;
        if(typeof key==='number'){
          m.wind={value:0};
          m.material.onBeforeCompile=shader=>{
            shader.uniforms.uWind=m.wind;
            shader.vertexShader='uniform float uWind;\n'+shader.vertexShader.replace('#include <begin_vertex>',
              '#include <begin_vertex>\n transformed.x += .045*(position.y+1.)*sin(uWind+instanceMatrix[3].x*.16);');
          };
        }
        set.set(key,m);
      }
      const m=set.get(key);m.visible=true;put(m,...args);
    }
    let seed=((x*977+z*197+g.map*8191+g.seed)>>>0)+1;
    function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
    function object(a,b,tree){
      const y=height(b),broken=(!tree&&Math.abs(Math.sin(a*37+b+g.seed))>.955)||g.scars.some(s=>(s.x-a)**2+(s.z-b)**2<(tree?8:14)**2);
      if(!tree&&broken){
        const initial=Math.abs(Math.sin(a*37+b+g.seed))>.955;
        (initial?g.initialRuins:g.ruins).add(a+":"+b);
      }
      if(!tree&&!broken)cell.walls.push({a,b});
      for(const [kind,dx,dy,dz,w,h,d,c,v] of lod[level]){
        if((kind==='pine')!==tree)continue;
        if(broken&&kind==='glass')continue;
        const key=tree?v.length:kind==='roof'?'roof':'box';
        const fallen=broken&&tree;
        const ruined=broken&&!tree;
        piece(key,c,a+dx+(fallen?3:0),y+(fallen?1:ruined?dy*.29:dy),b+dz,w,ruined?h*.33:h,d,fallen?1.45:ruined?.16:0);
      }
    }
    const center=x*100+50;
    const downtown=g.goals.slice(4).some(v=>Math.abs(center-v.x)<110&&Math.abs(z*100+50-v.z)<115);
    const rail=Math.abs(center-g.goals[5].x)<64&&Math.abs(z*100+50-g.goals[5].z)<435;
    let map=g.map;
    for(let i=0;i<beaches.length;i++){
      const coast=coastX(i,g.map);
      if(Math.abs(center-coast)<280)map=i;
      if(z===-1&&coast>=x*100&&coast<(x+1)*100&&i!==g.map){
        for(let j=-3;j<=3;j++){
          piece('box',0x625e53,coast+j*13,19,-80,10,2,7);
          piece('box',0x433f35,coast+j*13,21,-80,10,1,7);
        }
      }
    }
    if(z<-1&&!downtown&&!rail){
      const b=z*100+50;
      if((x-z)%5===0)piece('mill',0xffffff,center-27,18,b-16,1,1,1);
      if((x+z)%2===0)for(let j=-2;j<=2;j++){
        piece('orchard',0xffffff,center+6*j,18,b+17,1,1,1);
        piece('vine',0xffffff,center+24,18,b+j*3,1,1,1);
      }
      for(const a of g.goals.slice(3)){
        const before=g.goals[g.goals.indexOf(a)-1];
        if(b>before.z||b<a.z)continue;
        const slope=(a.x-before.x)/(a.z-before.z);
        for(let k=-5;k<5;k++){
          const bz=b+k*10,ax=before.x+(bz-before.z)*slope;
          if(Math.abs(center-ax)<50)piece('box',0x988574,ax,18.02,bz,14,.06,11);
        }
      }
    }
    for(let j=0;j<(map===4?78:33);j++){
      const a=x*100+rand()*100,b=z*100+rand()*100;
      if(rail&&Math.abs(a-g.goals[5].x)<9)continue;
      if(b>15||Math.abs(a)<15&&b>-100||g.goals.some(goal=>(goal.x-a)**2+(goal.z-b)**2<22**2))continue;
      if(b<-96 && j< (map===3?10:3))object(a,b,false);
      else if(map===1&&j%3===0)piece('box',0x52756a,a,height(b),b,5,.07,3);
      else object(a,b,true);
    }
    if(z===-1&&map===0&&Math.abs(center-coastX(0,g.map))>70)for(let j=0;j<9;j++){
      const a=x*100+j*12;
      if(Math.abs(a)>85)piece('box',0x826e52,a,10,-42,8,12+rand()*6,10,.16);
    }
    if(z===0&&map===2)piece('box',0x786048,x*100+34,1,74,4,1,24);
    if(z<=-2&&!downtown&&!rail){
      const a=x*100+50,b=z*100+50;
      piece('box',0xb9984e,a,height(b),b,30,.08,19);
      for(let k=0;k<10;k++){
        const px=a-30+k*6;
        const broken=g.scars.some(s=>(s.x-px)**2+(s.z-b-21)**2<64);
        piece('box',0x624834,px,18+(broken?.2:1),b+21,3,.12,.12,broken?.06:0);
        piece('box',0x4d3826,px,18+(broken?.3:1),b+21,.1,1.2,.1,broken?1.5:0);
      }
      const down=g.scars.some(s=>(s.x-a)**2+(s.z-b)**2<100);
      piece('box',0x432e22,a,down?18.4:22,b,.17,4,.17,down?1.54:0);
    }
    if(x===(g.road<0?-1:0)&&z===-2){
      for(let j=-2;j<=2;j++)piece('box',0x614b39,g.road*32+j*3,19,-153,2,1,2,.32*j);
      cell.walls.push({a:g.road*32,b:-153},{a:g.road*32+4,b:-153},{a:g.road*32-4,b:-153});
    }
    if(x===-8&&z===-7){object(-760,-630,false);piece('mill',0xffffff,-735,18,-624,1,1,1);}
    if(x===-1&&z===-10){
      piece('box',0x365b6d,-100,18.05,-995,165,.16,18);
      piece('box',0x705538,-100,18.22,-995,12,.3,25);
    }
    if(x===7&&z===-14){
      piece('box',0x82432d,760,23,-1350,48,10,36);
      for(let k=0;k<3;k++)piece('box',0x623f30,748+k*10,31,-1350,4,26,4);
    }
    if(rail&&x===Math.floor(g.goals[5].x/100)){
      for(const s of [-1,1])piece('box',0x393737,g.goals[5].x+s,18.2,z*100+50,.13,.15,50);
      for(let k=0;k<40;k++)piece('box',0x51412f,g.goals[5].x,18.11,z*100+2.5*k,2,.11,.26);
    }
    for(const goal of g.goals.slice(4)){
      if(Math.floor(goal.x/100)!==x||Math.floor(goal.z/100)!==z)continue;
      for(let j=0;j<10;j++)object(goal.x+(j%2?28:-28),goal.z+Math.floor(j/2)*21-40,false);
      piece('car',0xffffff,goal.x-15,18,goal.z,1,1,1);
      piece('bike',0xffffff,goal.x+11,18,goal.z+6,1,1,1);
      for(let j=0;j<16;j++)piece('box',0x8f8776,goal.x,18.01,goal.z+j*5-40,20,.06,2.47);
      if(goal===g.goals[6]){
        for(let j=-2;j<=2;j++)if(j!==0)object(goal.x+j*13,goal.z-38,false);
        piece('box',0xc2ae8c,goal.x,28,goal.z-36,5,10,5);
        piece('roof',0x4a4740,goal.x,42,goal.z-36,8,6,8);
      }else if(goal===g.goals[5]){
        piece('box',0x9b5538,goal.x-14,21,goal.z,11,6,37);
        piece('roof',0x43494b,goal.x-14,25,goal.z,10,2,28);

        if(map===0)for(let j=0;j<3;j++)piece('box',0x763829,goal.x+40+j*6,31,goal.z,2,13,2);
        if(map===4||map===2){
          piece('box',0x45747e,goal.x,18.1,goal.z,96,.12,14);
          piece('box',0x80664a,goal.x,18.29,goal.z,6,.2,17);
        }
      }
    }
    for(const m of set.values())if(m.visible){
      m.frustumCulled=true;
      m.boundingSphere=new T.Sphere(new T.Vector3(x*100+50,18,z*100+50),190);
      flush(m);
    }
  }
  return (g,p)=>{
    for(const cell of cells.values())for(const m of cell.set.values())if(m.wind)m.wind.value=g.time*1.7;
    const x=Math.floor(p.x/100),z=Math.floor(p.z/100);
    const key=[x,z,g.road,g.scars.length,g.perf].join('/');
    if(g===prevGame&&previous===key)return;
    const radius=g.perf?2:3;
    for(const [k,c] of cells)if(Math.abs(c.x-x)>radius||Math.abs(c.z-z)>radius||prevGame!==g){
      for(const m of c.set.values())m.visible=false;
      cells.delete(k);pool.push(c);
    }
    for(let i=x-radius;i<=x+radius;i++)for(let j=z-radius;j<=Math.min(0,z+radius);j++){
      if(i<bounds.west/100||i>=bounds.east/100||j<bounds.north/100)continue;
      const k=i+':'+j,level=Math.min(2,Math.max(Math.abs(x-i),Math.abs(z-j)));
      let c=cells.get(k);
      if(c&&c.level===level){
        let dirty=c.road!==g.road&&j===-2&&(i===0||i===-1);
        for(let n=c.revision;n<g.scars.length&&!dirty;n++){
          const scar=g.scars[n];
          dirty=Math.abs(scar.x-(i+.5)*100)<155&&Math.abs(scar.z-(j+.5)*100)<155;
        }
        c.revision=g.scars.length;c.road=g.road;
        if(!dirty)continue;
      }
      if(!c){c=pool.pop()||{set:new Map()};cells.set(k,c);}
      Object.assign(c,{x:i,z:j,level,road:g.road,revision:g.scars.length});
      populate(c,i,j,level,g);
    }
    const walls=[...cells.values()].flatMap(cell=>cell.walls);
    if(physics.ready){
      physics.clearWorld();
      for(const {a,b} of walls)physics.addCollider(a-5,-2,b-4,a+5,35,b+4);
      g.physics=physics;
    }
    g.blocked=(x,z)=>walls.some(({a,b})=>Math.abs(x-a)<5.4&&Math.abs(z-b)<4.4);
    previous=key;prevGame=g;
  };
}
