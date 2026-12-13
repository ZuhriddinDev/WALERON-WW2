import * as T from 'three';
import {AssetManager} from './assetManager.js';
import {height,clamp} from './beach.js';

export function coastline(scene,boats,sun){
  const assets=new AssetManager(),models=[],ramps=[];
  const ids=['ship_dunkerque','ship_bismarck','air_spit_new','air_he111','air_p40_warhawk',
    'veh_cromwell','veh_jagd','veh_m10','veh_wirbel','veh_t34_85','veh_sd','map_flak_new','veh_flak37'];
  const queue=ids.slice();
  async function load(){
    while(queue.length){
      const key=queue.shift(),i=ids.indexOf(key);
      await assets.loadAsset(key);
      const obj=assets.cloneAsset(key)?.object;
      if(!obj)continue;
      scene.add(obj);
      models[i]=obj;
      if(i<2){
        obj.rotation.y=Math.PI/2;
        obj.position.set(i?65:-65,-2,161+i*27);
      }
    }
  }
  Promise.all([load(),load(),load()]).then(()=>{
    document.body.dataset.models=String(models.filter(Boolean).length);
    document.body.dataset.failed=[...assets.failedKeys].join(',');
  });
  const rampGeo=new T.BoxGeometry(4.7,1.8,.16).translate(0,.9,0);
  const steel=new T.MeshStandardMaterial({color:0x4b5452});
  for(let i=0;i<10;i++){
    const gate=new T.Mesh(rampGeo,steel);
    gate.position.set((i-4.5)*12,.39,-1.4);
    boats.add(gate);ramps.push(gate);
  }
  const geo=new T.BufferGeometry(),drops=new Float32Array(2400);
  for(let i=0;i<drops.length;i+=3){
    drops[i]=Math.random()*64-32;drops[i+1]=Math.random()*28;drops[i+2]=Math.random()*64-32;
  }
  geo.setAttribute('position',new T.BufferAttribute(drops,3));
  const rain=new T.Points(geo,new T.PointsMaterial({color:0xcde5fa,size:.095,transparent:true}));
  scene.add(rain);
  const surfGeo=new T.PlaneGeometry(340,190,68,38).rotateX(-Math.PI/2);
  const surf=new T.Mesh(surfGeo,new T.MeshStandardMaterial({color:0x476d73,roughness:.53,flatShading:true}));
  surf.position.set(0,-.21,166);scene.add(surf);
  const vertices=surfGeo.attributes.position;
  const clear=new T.Color(0xe5cfae),storm=new T.Color(0x697886);
  return (game,camera,t,battle)=>{
    for(let i=0;i<vertices.count;i++){
      const x=vertices.getX(i),z=vertices.getZ(i);
      vertices.setY(i,.11*Math.sin(z*.72+t*2+x*.14)+.065*Math.cos(x*.46-t*1.2));
    }
    vertices.needsUpdate=true;
    boats.position.y=Math.sin(t*2)*.07*clamp((13-battle)/3,0,1);
    const wet=clamp((Math.sin(t*.052-1.8)+.12)*1.7,0,1);
    scene.background.lerpColors(clear,storm,wet);
    scene.fog.color.copy(scene.background);
    scene.fog.density=.006+wet*.004;
    sun.intensity=2.25-wet*1.44;
    rain.visible=wet>.08;
    if(rain.visible){
      rain.material.opacity=wet*.76;
      rain.position.copy(camera.position);
      for(let i=1;i<drops.length;i+=3)drops[i]=((i*7.31+t*16)%28)-18;
      geo.attributes.position.needsUpdate=true;
    }
    for(const ramp of ramps)ramp.rotation.x=-1.86*clamp((battle-11)/1.9,0,1);
    models.forEach((m,i)=>{
      if(i<2){m.position.y=-2+Math.sin(t+i)*.3;return;}
      if(i<5){
        const sign=i===3?-1:1;
        m.position.set(sign*((t*27+i*91)%380-190),32+4*Math.sin(t*.5+i),55-i*19+Math.sin(t*.14)*38);
        m.rotation.set(0,-sign*Math.PI/2,.14*Math.sin(t*.54+i));return;
      }
      const a=game.support[i-5],p=a.p;
      m.position.set(p.x,height(p.z),p.z);
      m.rotation.y=a.team?Math.PI:0;
      m.rotation.x=a.post?0:(a.team?.15:-.15);
    });
  };
}
