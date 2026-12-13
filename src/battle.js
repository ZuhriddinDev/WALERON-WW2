import * as T from 'three';
import {arenas,roles,layout} from './arenaRules.js';
import {loadLife} from './lifeModels.js';
import {geometry,paint,prop,loadAtmosphere} from './atmospherePack.js';
import {film} from './film.js';
import {stamp,refresh,sky} from './frontSky.js';
import {noise} from './atlas.js';

export function battle({hud,root,btn,note,view,scene,camera,controls,extras,link,block,place}){
  const map=layout(link.index),large=link.index===4,n=large?120:20;
  const cast=film(view,root,hud.audio);
  note.style.bottom='9%';
  scene.add(camera);
  const hand=[];
  const assets=link.g.assetManager;
  [link.team?'wpn_kar98k':'wpn_springfield',link.team?'wpn_mp40':'wpn_ppsh41_lp','wpn_bren','wpn_mosin_sniper'].forEach(async(key,i)=>{
    await assets.loadAsset(key);
    if(!root.isConnected)return;
    const model=assets.cloneAsset(key)?.object;
    if(!model)return;
    camera.add(model);hand[i]=model;model.visible=false;
    model.rotation.set(0,0,0);model.scale.setScalar(1);
  });
  btn('Film Studio • F8',cast.toggle);
  controls.enabled=false;camera.fov=71;camera.far=760;camera.updateProjectionMatrix();
  scene.fog=new T.FogExp2(0xb6bdaf,large?.0037:.009);
  scene.background.setHex([0xefbc85,0x9caabb,0x748586,0x8eb5c8,0xd2ba9b][link.index]);
  const sites=[];
  for(let j=0;j<8;j++){
    const angle=j*Math.PI/4,x=Math.cos(angle)*map.size*.91,z=Math.sin(angle)*map.size*.91;
    sites.push([x,0,z,large?2:1]);

  }
  const wind=sky(scene,sites);
  extras.push(wind);
  const grain=new T.PlaneGeometry(map.size*2,map.size*2,100,100).rotateX(-Math.PI/2).toNonIndexed();
  const coords=grain.attributes.position,rgb=new Float32Array(coords.count*3);
  const soil=new T.Color([0x75644e,0x837a66,0x555d36,0x5f5950,0x71774c][link.index]);
  const tint=new T.Color();
  for(let i=0;i<coords.count;i+=3){
    const x=coords.getX(i),z=coords.getZ(i);
    tint.copy(soil);
    if(Math.abs(x)<(large?9:4)||Math.abs(z)<3||Math.abs(z)>map.size-13)tint.setHex(0x69513b);
    tint.multiplyScalar(.74+noise(x,z)*.42);
    for(let j=i;j<i+3;j++)tint.toArray(rgb,j*3);
  }
  grain.setAttribute('color',new T.BufferAttribute(rgb,3));
  const land=new T.Mesh(grain,new T.MeshStandardMaterial({vertexColors:true,flatShading:true}));
  scene.add(land);extras.push(grain,land.material);
  // Input and simulation start immediately. Decorative meshes stream in later.
  const shells=map.obstacles.map(([x,z,w,d])=>block(x,1.3,z,w*2,2.6,d*2,0x746956));
  for(const sign of [-1,1]){
    block(sign*map.size,1,0,1,2,map.size*2,0x594c3b);
    block(0,1,sign*map.size,map.size*2,2,1,0x594c3b);
  }
  loadLife().then(()=>{
    if(root.isConnected)for(const sign of [-1,1])place('flag',0,0,sign*(map.size-3));
  }).catch(()=>{});
  loadAtmosphere().then(()=>{
    if(!root.isConnected)return;
    sites.forEach(([x,,z],j)=>prop('ruin_'+(j*3),scene,x*1.7,0,z*1.7,j*Math.PI/4,j%3,1));
  const debris=new T.InstancedMesh(geometry('ground_3'),paint,450);
  for(let i=0;i<450;i++){
    const s=.32+noise(i,11);
    stamp(debris,i,(noise(i,13)-.5)*map.size*2,.01,(noise(i,7)-.5)*map.size*2,s,.54,s,i);
  }
  scene.add(debris);refresh(debris);extras.push(debris);
  for(let i=0;i<map.obstacles.length;i++){
    const [x,z,w,d]=map.obstacles[i];
    const key=[['rail_0','wreck_3','ruin_6','rail_10'][i%4],'ruin_'+i%25,
      i%3?'tree_'+(15+i%10):'camp_0',['port_2','wreck_6','port_10','room_9'][i%4],
      i%3?'ruin_'+i%25:'farm_'+(i%6*5)][link.index];
    const o=prop(key,scene,x,0,z,0,0,1),size=o.geometry.boundingBox.getSize(new T.Vector3());
    o.scale.set(w*2/size.x,large?1.38:Math.max(1,2.25/size.y),d*2/size.z);
    shells[i].visible=false;
    const shadow=block(x,.009,z,w*2+.93,.017,d*2+.85,0x37362d);
    shadow.material.transparent=true;shadow.material.opacity=.46;
  }
  if(link.index===0)for(const x of [-7,7])for(let z=-51;z<=51;z+=6)prop('rail_3',scene,x,0,z);
  if(link.index===3)block(0,-.33,0,460,.12,460,0x457885);
  const trees=new T.InstancedMesh(geometry('tree_20',0,1),paint,144);
  for(let i=0;i<144;i++){
    const x=(i%36/18-1)*map.size,s=.44+noise(i,22)*.83,z=map.size+3+Math.sin(i)*2;
    stamp(trees,i,i<72?x:i<108?z:-z,0,i<72?(i<36?z:-z):x,s,s,s,i);
  }
  scene.add(trees);extras.push(trees);refresh(trees);
  }).catch(err=>console.warn('Arena details unavailable',err));
  function batch(geo,count,color){
    const o=new T.InstancedMesh(geo,new T.MeshStandardMaterial({color,flatShading:true}),count);
    o.frustumCulled=false;scene.add(o);extras.push(o,o.geometry,o.material);return o;
  }
  const bodies=batch(new T.BoxGeometry(),n*16,0xffffff);
  const hats=batch(new T.CylinderGeometry(.19,.235,.17,8),n,0xffffff);
  const traces=batch(new T.BoxGeometry(),120,0xffcd71);
  const palette=[0x576336,0x404954,0xab7954,0x262828,0x775538,0x619bd4,0xcc5040].map(c=>new T.Color(c));
  const machines=map.machines.map(m=>{
    const o=new T.Group();scene.add(o);
    const part=(x,y,z,w,h,d,color)=>{const b=block(x,y,z,w,h,d,color);o.add(b);return b;};
    const body=part(0,1,0,2.3,1.4,4,0x545942);
    let rotor;
    if(m.role===6){
      part(0,1,3,.38,.39,4,0x484e43);part(0,1.25,-1.72,2,.88,.74,0x294457);
      rotor=part(0,2.13,0,9,.09,.26,0x343436);
    }else{
      for(const s of [-1,1])part(s*1.19,.51,0,.5,1,4.46,0x27282a);
      part(0,1.95,.21,1.86,.73,2,0x676b57);
      part(0,2,-2,.24,.25,3.3,0x343732);
      if(m.role===5)body.scale.z=.57;
    }
    return {o,rotor};
  });
  const cross=document.createElement('div');
  cross.style.cssText='position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);color:white;text-shadow:0 1px 2px black;font:22px monospace;pointer-events:none';
  cross.textContent='＋';root.append(cross);
  const keys={},positions=Array.from({length:n},()=>new T.Vector3()),temp=new T.Vector3();
  let yaw=link.team?Math.PI:0,pitch=0,enter=false,role=0,fire=false,last=0,packet,first=true,flash=0,kick=0,aiming=false;
  function key(e){
    keys[e.code]=e.type==='keydown';
    if(!keys[e.code]||e.repeat)return;
    if(e.code==='KeyE')enter=true;
    if(e.code==='F8'){e.preventDefault();cast.toggle();}
    if(/^Digit[1-4]$/.test(e.code))role=Number(e.code.at(-1))-1;
  }
  function up(e){if(e.button===0)fire=false;if(e.button===2)aiming=false;}
  function blur(){fire=aiming=enter=false;for(const k of Object.keys(keys))keys[k]=false;}
  addEventListener('blur',blur);
  function look(e){
    if(document.pointerLockElement!==view&&!e.buttons)return;
    yaw=(yaw-e.movementX*.0027)%(Math.PI*2);pitch=T.MathUtils.clamp(pitch-e.movementY*.002,-.85,.85);
  }
  view.oncontextmenu=e=>e.preventDefault();
  view.onpointerdown=e=>{view.requestPointerLock?.()?.catch(()=>{});if(e.button===0)fire=true;else if(e.button===2)aiming=true;};
  addEventListener('pointerup',up);addEventListener('mousemove',look);
  addEventListener('keydown',key);addEventListener('keyup',key);
  const timer=setInterval(()=>{
    const k=c=>keys[c]?1:0;
    link.send({t:'input',move:k('KeyW')-k('KeyS'),side:k('KeyD')-k('KeyA'),yaw,pitch,fire,role,enter});enter=false;
  },65);
  const aim=new T.Object3D(),mid=new T.Vector3();
  function tick(t){
    const f=link.frame;if(!f)return;
    const dt=Math.min(.1,t-last);last=t;
    const me=f.units[link.unit],side=link.team;
    let b=0,h=0,human=0;
    for(let i=0;i<f.units.length;i++){
      const [x,z,r,hp,k,owner]=f.units[i];human+=owner;
      const p=positions[i],a=r/100,s=i%2;
      temp.set(x/10,k===6?12:0,z/10);
      const moving=p.distanceToSquared(temp)>.014;
      if(first||p.distanceToSquared(temp)>225)p.copy(temp);else p.lerp(temp,1-Math.exp(-dt*17));
      if(i===link.unit||!hp||k>=4)continue;
      const c=Math.cos(a),sn=Math.sin(a),step=moving?Math.sin(t*11+i)*.18:0;
      const box=(dx,y,dz,w,ht,d,color)=>stamp(bodies,b++,p.x+dx*c+dz*sn,y,p.z+dz*c-dx*sn,w,ht,d,a,palette[color]);
      box(0,1.13,0,.5,.7,.34,s);box(0,1.62,0,.315,.35,.32,2);
      box(0,1.22,.22,.41,.44,.23,4);
      box(0,.96,0,.55,.084,.39,3);
      box(0,1.64,-.164,.228,.032,.02,3);
      for(const v of [-1,1]){
        box(.14*v,.085,v*step-.046,.21,.17,.29,3);
        box(.115*v,1.24,.345,.054,.43,.034,3);
      }
      for(const v of [-1,1]){box(.15*v,.43,v*step,.21,.84,.22,s);box(.31*v,1.26,-.12,.14,.44,.39,s);}
      box(.21,1.3,-.47,.12,.13,[.91,.52,1.1,1.24][k],3);
      box(0,2.17,0,.27,.07,.09,5+s);
      stamp(hats,h++,p.x,1.83,p.z,1,1,1,a,palette[s]);
    }
    bodies.count=b;hats.count=h;refresh(bodies);refresh(hats);
    f.machines.forEach(([x,z,k,id],i)=>{
      const {o,rotor}=machines[i];o.visible=id!==link.unit;
      if(id>=0){o.position.copy(positions[id]);o.rotation.y=f.units[id][2]/100;}
      else o.position.set(x/10,0,z/10);
      if(rotor)rotor.rotation.y=t*20;
    });
    if(packet!==f){
      packet=f;flash=t+.095;let j=0;
      for(const [a,b] of f.shots){
        if(a===link.unit){kick=.065;hud.audio.playGunshot('lmg',0);}
        else if(positions[a].distanceToSquared(positions[link.unit])<900&&Math.random()<.27)hud.audio.playGunshot('rifle',22);
        if(b<0)continue;
        const start=positions[a],end=positions[b];
        mid.copy(start).lerp(end,.5);mid.y+=1.27;
        aim.position.copy(mid);aim.lookAt(temp.copy(end).addScalar(0).setY(end.y+1.27));
        aim.scale.set(.045,.045,start.distanceTo(end));aim.updateMatrix();traces.setMatrixAt(j++,aim.matrix);
      }
      traces.count=j;refresh(traces);
    }
    traces.visible=t<flash;
    const pos=positions[link.unit];camera.position.copy(pos);camera.position.y+=me[4]>=4?2.55:1.58;
    wind.tick(t,pos);
    camera.rotation.set(pitch,yaw,0,'YXZ');
    kick=Math.max(0,kick-dt*.41);
    camera.fov=T.MathUtils.damp(camera.fov,aiming?(me[4]===3?27:51):71,16,dt);camera.updateProjectionMatrix();
    hand.forEach((o,i)=>{
      o.visible=me[3]>0&&me[4]===i;
      o.position.set(aiming?.038:.21,aiming?-.115:-.2,-.51+kick);
    });
    const time=f.seconds<0?'60 ochko':Math.floor(f.seconds/60)+'m '+f.seconds%60+'s';
    const label=['Ittifoqchilar','Nemislar'];
    note.textContent=f.result?(f.result.winner<0?'Durang':label[f.result.winner]+' g‘olib')+' • '+f.score.join(' : '):
      arenas[link.index]+' • '+label[side]+' • '+f.score.join(' : ')+' • '+time+' • '+human+' online / '+(n-human)+' AI • '+(me[3]?roles[me[4]]+' HP '+me[3]+' • 1–4'+(large?' / E transport':''):'Qaytish…');
    first=false;
  }
  return {tick,dispose(){
    clearInterval(timer);cast.stop();link.leave();removeEventListener('keydown',key);removeEventListener('keyup',key);
    removeEventListener('blur',blur);removeEventListener('pointerup',up);removeEventListener('mousemove',look);
    if(document.pointerLockElement===view)document.exitPointerLock();
  }};
}
