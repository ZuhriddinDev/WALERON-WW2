import * as T from 'three';
import {runningGear} from './runningGear.js';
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
      const clone=assets.cloneAsset(key),obj=clone?.object;
      if(!obj)continue;
      scene.add(obj);
      models[i]=obj;
      if(i>=5&&i<11){
        const drive={mesh:obj,dimensions:clone.dimensions,speed:0,turnVel:0};
        obj.drive=drive;obj.gear=runningGear(drive);
      }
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
  for(let i=0;i<15;i++){
    const gate=new T.Mesh(rampGeo,steel);
    gate.position.set((i-7)*12,.39,-1.4);
    boats.add(gate);ramps.push(gate);
  }
  const geo=new T.BufferGeometry(),drops=new Float32Array(2400);
  for(let i=0;i<drops.length;i+=3){
    drops[i]=Math.random()*64-32;drops[i+1]=Math.random()*28;drops[i+2]=Math.random()*64-32;
  }
  geo.setAttribute('position',new T.BufferAttribute(drops,3));
  const rain=new T.Points(geo,new T.PointsMaterial({color:0xcde5fa,size:.095,transparent:true}));
  scene.add(rain);
  const shadows=Array.from({length:3},()=>{
    const mesh=new T.Mesh(new T.CircleGeometry(1,8),new T.MeshBasicMaterial({color:0x1b2120,transparent:true,opacity:.27,depthWrite:false}));
    mesh.rotation.x=-Math.PI/2;mesh.scale.set(7,2,1);scene.add(mesh);return mesh;
  });
  const surfGeo=new T.PlaneGeometry(340,190,68,38).rotateX(-Math.PI/2);
  const surf=new T.Mesh(surfGeo,new T.MeshStandardMaterial({color:0x476d73,roughness:.53,flatShading:true}));
  surf.position.set(0,-.21,166);scene.add(surf);
  const vertices=surfGeo.attributes.position;
  const clear=new T.Color(0xe5cfae),storm=new T.Color(0x697886);
  surf.material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float grazing=pow(1.0-abs(dot(normal,normalize(vViewPosition))),3.0);
      outgoingLight=mix(outgoingLight,fogColor,0.63*grazing);
      #include <opaque_fragment>
    `);
  };
  return (game,camera,t,battle)=>{
    for(let i=0;i<vertices.count;i++){
      const x=vertices.getX(i),z=vertices.getZ(i);
      vertices.setY(i,.11*Math.sin(z*.72+t*2+x*.14)+.065*Math.cos(x*.46-t*1.2));
    }
    vertices.needsUpdate=true;
    surf.position.x=Math.round(camera.position.x/30)*30;
    surf.position.z=Math.max(166,Math.round(camera.position.z/30)*30);
    boats.rotation.z=.002*Math.sin(t*1.4)*clamp((13-battle)/3,0,1);
    boats.rotation.x=.035*Math.cos(t*1.8)*clamp((13-battle)/3,0,1);
    boats.position.y=Math.sin(t*2)*.07*clamp((13-battle)/3,0,1);
    const wet=game.weather===2?1:game.weather?0:clamp((Math.sin(t*.052+game.weatherPhase)+.12)*1.7,0,1);
    scene.background.lerpColors(clear,storm,wet);
    scene.fog.color.copy(scene.background);
    scene.fog.density=.006+wet*.004;
    sun.intensity=2.25-wet*1.44;
    if(game.weather===3)scene.fog.density=.019;
    if(game.weather===4){scene.background.set(0xe78954);sun.intensity=.72;}
    ramps.forEach((r,i)=>r.visible=i<game.size/10);
    rain.visible=wet>.08;
    if(rain.visible){
      rain.material.opacity=wet*.76;
      rain.position.copy(camera.position);
      for(let i=1;i<drops.length;i+=3)drops[i]=((i*7.31+t*16)%28)-18;
      geo.attributes.position.needsUpdate=true;
    }
    for(const ramp of ramps)ramp.rotation.x=-1.86*clamp((battle-11)/1.9,0,1);
    game.engineDistance=Infinity;
    game.flyers??=[];
    game.aircraft=models[2];
    game.ship=models[0];
    models.forEach((m,i)=>{
      if(i<2){m.position.x=(i?65:-65)+Math.sin(t*.065)*31;m.position.y=-2+Math.sin(t+i)*.3;return;}
      if(i<5){
        const sign=i===3?-1:1;
        m.position.set(sign*((t*27+i*91)%380-190),(i===4&&!game.stage?10:32)+4*Math.sin(t*.5+i),(i===4&&!game.stage?129:55-i*19)+Math.sin(t*.14)*38);
        m.position.z+=game.stage>3?game.goal.z:0;
        m.position.x+=game.goal.x;
        m.rotation.set(0,-sign*Math.PI/2,.14*Math.sin(t*.54+i));
        if(i===3&&battle>=40){
          const f=clamp((battle-40)/9,0,1);
          m.position.set(131-98*f,height(-38)+.2+33*(1-f)**2,-38);
          m.rotation.z=.24*f;
          game.plane=m.position;
        }
        const id=i-2;
        const flyer=game.flyers[id]??={team:i===3?1:0,hp:3,pos:m.position};
        const loss=game.airLosses[id];
        if(i===3&&battle>=49&&!loss)flyer.grounded=true;
        m.visible=true;
        if(loss){
          const age=battle-loss.start;
          m.position.set(loss.x+sign*age*12,loss.y-4.9*age*age,loss.z);
          m.rotation.z=age*3;
          if(m.position.y<height(loss.z)){
            if(!loss.landed){
              loss.landed=true;game.blast={x:m.position.x,z:loss.z,start:battle};
            }
            m.visible=false;
          }
        }
        const shadow=shadows[i-2];shadow.visible=m.visible;
        shadow.position.set(m.position.x+6,Math.max(-.1,height(m.position.z))+.19,m.position.z);
        game.engineDistance=Math.min(game.engineDistance,camera.position.distanceTo(m.position));
        return;
      }
      const a=game.support[i-5],p=a.p;
      if(m.gear){
        const dx=p.x-m.position.x,dz=p.z-m.position.z;
        const dt=battle-(m.lastTime??battle);
        const distance=Math.hypot(dx,dz);
        a.speed=dt>0&&!a.destroyed?Math.min(9,distance/dt):0;
        m.drive.speed=a.speed;
        m.gear.batch.visible=camera.position.distanceToSquared(m.position)<75**2;
        if(dt>0&&a.speed>.01){
          m.gear.update(dt);m.rotation.y=Math.atan2(-dx,-dz);
        }
        m.lastTime=battle;
      }
      m.rotation.z=a.destroyed?.46:0;
      m.position.set(p.x,height(p.z),p.z);
      if(!m.gear)m.rotation.y=a.team?Math.PI:0;
      m.rotation.x=a.post?0:Math.atan2(height(p.z-1)-height(p.z+1),2)*Math.cos(m.rotation.y);
    });
  };
}
