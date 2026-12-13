import {targets,targetHit} from './worldGame.js';

import {seasons} from './seasons.js';
import {worldFX} from './worldFX.js';
import * as T from 'three';
import {archive,paper,save,bond,remember} from './chronicle.js';
import {district,ground,villages,weather} from './atlas.js';
import {landscape} from './landscape.js';
import {train} from './rail.js';

export function tour(env){
  const {hud,root,view,scene,camera,sun,controls,extras,mode,link,btn,note,place,block,close,next,renderer}=env;
  const world=mode==='world',p=camera.position;
  controls.enabled=false;
  camera.fov=68;camera.far=260;camera.updateProjectionMatrix();
  scene.fog=new T.Fog(0xa8b8ba,65,187);
  const keys={},spots=[],state={time:{value:0},wet:0,snow:0,river:-.48};
  const data=archive();
  let yaw=0,pitch=0,last=0,clock=0,action,rail,land,water,sky=0,kind=0,flash=0,seated=false,custom=false;
  let fx,season;
  let message='',until=0,station='',target,frames=0,elapsed=0;
  function say(s){message=s;until=clock+5;}
  function spot(x,z,label,fn,r=2.5){spots.push({x,z,label,fn,r});}
  function sound(hz,delay=0,duration=.8){
    const c=hud.audio.ctx;if(!c)return;
    const o=c.createOscillator(),a=c.createGain(),t=c.currentTime+delay;
    o.type='triangle';o.frequency.value=hz;a.gain.setValueAtTime(.095,t);a.gain.exponentialRampToValueAtTime(.0001,t+duration);
    o.connect(a).connect(hud.audio.master);o.start(t);o.stop(t+duration);
  }
  let driving=false,lastShot=-1;
  const makeRide=()=>place('motorbike',0,0,0);
  const hood=block(0,0,0,1.8,.38,1.6,0x495338);
  hood.visible=false;
  const tracers=Array.from({length:16},()=>{
    const beam=block(0,0,0,.035,.035,5,0xffca60);beam.visible=false;
    beam.material.emissive.setHex(0xff9221);return beam;
  });
  let nextBeam=0,points=0;
  const boards=targets.map(([x,y,z])=>{
    const o=block(x,y,z,1.55,1.55,.15,0xb24827);
    const bull=block(0,0,0,.61,.61,.2,0xffdb80);o.attach(bull);bull.position.set(0,0,.1);
    block(x,y/2,z-.14,.12,y,.14,0x694c39);return o;
  });
  function showShot({p:[x,y,z,a],pitch,ride,hit,points:score}){
    const i=hit??targetHit([x,y,z,a],pitch,ride);
    if(i>=0&&(link||boards[i].visible)){
      boards[i].visible=false;boards[i].userData.reset=clock+3;
      points=score??points+1;say('Vokzal • Jamoa hisobi '+points);
    }
    const beam=tracers[nextBeam++%tracers.length];beam.visible=true;
    beam.rotation.set(pitch,a,0,'YXZ');beam.position.set(x,y-.18,z);beam.translateZ(-4);
    beam.scale.setScalar(ride?1.6:1);beam.userData.end=clock+.42;
    if(p.distanceTo(beam.position)<40)sound(ride?72:155,0,.12);
  }
  if(link){link.makeRide=makeRide;link.onFlash=showShot;}
  const reticle=document.createElement('span');reticle.textContent='+';
  reticle.style.cssText='position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);pointer-events:none';root.append(reticle);
  view.onmousedown=e=>{
    if(e.button||document.pointerLockElement!==view||clock-lastShot<(driving?.72:.2))return;
    lastShot=clock;
    if(link)link.send({t:'flash',pitch});else showShot({p:[p.x,p.y,p.z,yaw],pitch,ride:driving});
  };
  function key(e){
    keys[e.code]=e.type==='keydown';
    if(!keys[e.code]||e.repeat||root.querySelector('dialog[open]'))return;
    if(e.code==='KeyX'&&!rail.riding){
      driving=!driving;if(link)link.ride=driving;
      say(driving?'Transport • WASD / chap tugma / X chiqish':'Piyoda');
    }
    if(e.code==='KeyE'&&!driving){
      if(station.startsWith('[E]'))rail.board(p);
      else if(action)action.fn();
    }
  }
  function look(e){
    if(document.pointerLockElement!==view&&!e.buttons)return;
    yaw-=e.movementX*.002;pitch=T.MathUtils.clamp(pitch-e.movementY*.002,-1.45,1.45);
  }
  view.onclick=()=>view.requestPointerLock?.()?.catch(()=>{});
  addEventListener('keydown',key);addEventListener('keyup',key);view.addEventListener('mousemove',look);
  p.set(0,1.64,7);
  const seed=link?link.map.seed:Number(localStorage.wal_seed)||Math.floor(Math.random()*1e8);
  state.civilians=link?link.map.civilians:!!localStorage.wal_civilians;
  const savePoint=()=>{if(world&&!link&&rail&&!rail.riding)localStorage.wal_position=JSON.stringify([p.x,p.z,yaw]);};

  if(world){
    if(!link){
      localStorage.wal_seed=seed;
      const start=JSON.parse(localStorage.wal_position||'[4,4,0]');
      p.set(start[0],1.64,start[1]);yaw=start[2];
      btn('Yangi shahar',()=>{if(confirm('Shahar va sayohat joyi yangilansinmi?')){
        localStorage.removeItem('wal_position');localStorage.removeItem('wal_seed');rail=null;env.reopen('world');
      }});
    }else p.set(4,1.64,4);
    land=landscape(scene,seed,extras,state);
    rail=train(env);
    const mat=new T.MeshStandardMaterial({color:0x477f92,roughness:.26,metalness:.33,flatShading:true});
    mat.onBeforeCompile=shader=>{
      shader.uniforms.waveTime=state.time;
      shader.vertexShader='uniform float waveTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n transformed.z+=.09*sin(position.x*.35+waveTime)*cos(position.y*.88-waveTime);');
    };
    water=new T.Mesh(new T.PlaneGeometry(3000,46,1200,18),mat);scene.add(water);extras.push(water.geometry,mat);
    fx=worldFX(env,water);season=seasons(env,state);
    water.rotation.x=-Math.PI/2;water.position.z=650;
    block(0,0,650,12,.22,54,0x754c37);
    if(link?link.map.bridge:localStorage.wal_bridge)block(800,0,650,12,.22,54,0x754c37);
    const locations=[['Vokzal',4,4],['O‘rmon',-1400,-1500],['Tog‘',1300,-1450],['Daryo',5,617],...villages.map(([x,z],i)=>['Qishloq '+(i+1),Math.floor(x/100)*100+50,Math.floor(z/100)*100+50])];
    const pick=document.createElement('select');pick.add(new Option('Tez safar',''));
    locations.forEach(([title],i)=>pick.add(new Option(title,i)));
    pick.onchange=()=>{if(pick.value!==''&&!rail.riding){const [,x,z]=locations[+pick.value];p.set(x,ground(x,z)+1.64,z);pick.value='';}};root.querySelector('nav').append(pick);
    target=locations[4+seed%6];
    const returned=new Set();
    function settle(name,x,z){
      if(!returned.has(name)){place('refugee',x+1,0,z-3);returned.add(name);}
    }
    if(link){
      link.onMap=w=>{
        if(link.isHost)localStorage.wal_shared_world=JSON.stringify(w);
        locations.slice(4).forEach((entry,i)=>{if(w.towns&(1<<i))settle(...entry);});
      };
      link.onMap(link.map);
    }
    for(const [name,x,z] of locations.slice(4)){
      place('farmer',x,0,z-2);
      spot(x,z-2,'Xatni yetkazish',()=>{
        if(target[0]!==name)return say('Manzil • '+target[0]);
        if(link)link.send({t:'letter',town:locations.indexOf(target)-4});
        else{data.towns[name]=true;save(data);settle(name,x,z);}
        target=locations[4+(locations.indexOf(target)-3)%6];say('Xat yetkazildi • Keyingi manzil '+target[0]);
      });
      if(!link&&data.towns[name])settle(name,x,z);
    }
    btn('Ob-havo',()=>{custom=true;kind=(kind+1)%3;});
  }
  function cleanup(){
    removeEventListener('keydown',key);removeEventListener('keyup',key);view.removeEventListener('mousemove',look);
    if(document.pointerLockElement===view)document.exitPointerLock();

    fx?.dispose();savePoint();land?.dispose();link?.leave();
  }
  const drops=new T.InstancedMesh(new T.BoxGeometry(.025,.23,.025),new T.MeshBasicMaterial({color:0xd1dfed}),300);
  scene.add(drops);extras.push(drops.geometry,drops.material,drops);drops.frustumCulled=false;
  const m=new T.Matrix4(),direction=new T.Vector3();
  function tick(t){
    const duration=last?Math.max(0,t-last):0,dt=Math.min(.08,duration);last=t;clock+=dt;
    const sync=link?Date.now()/1000:clock;
    state.time.value=t;
    if(!custom&&world)kind=Math.floor(sync/55)%3;
    weather(state,kind,dt);
    sky=.5+.5*Math.cos(sync/75);
    scene.background.setHex(kind?0x86939b:0x99c6d5).multiplyScalar(.45+.55*sky);
    scene.fog.color.copy(scene.background);
    if(kind===1&&Math.random()<dt*.1){flash=.16;sound(63,1.2,2);}
    flash-=dt;sun.intensity=flash>0?6:.6+sky*(kind?.5:1.8);
    reticle.style.textShadow=driving?'0 0 3px black':'none';
    view.style.boxShadow=driving&&kind===2?'inset 0 0 70px #c5ecff':'none';
    drops.visible=!!kind;
    if(kind){
      for(let i=0;i<300;i++)drops.setMatrixAt(i,m.makeScale(kind===2?2:1,kind===2?.24:1,1).setPosition(p.x+((i*3.7+t)%20)-10,p.y+9-(i*7.71+t*(kind===1?16:2))%11,p.z+i*13.77%20-10));
      drops.instanceMatrix.needsUpdate=true;
    }
    if(world){
      season(t,kind,rail.riding);
      water.position.y=state.river;
      land.tick(p);
      if(frames++>0)elapsed+=duration;
      if(frames>=90){
        const ratio=renderer.getPixelRatio(),nextRatio=T.MathUtils.clamp(ratio+(elapsed>2.3?-.12:elapsed<1.65?.08:0),.65,Math.min(devicePixelRatio,1.4));
        if(ratio!==nextRatio)renderer.setPixelRatio(nextRatio);
        frames=elapsed=0;
      }
    }
    for(const b of boards)if(clock>b.userData.reset)b.visible=true;
    for(const o of tracers)if(o.visible){o.translateZ(-dt*95);o.visible=clock<o.userData.end;}
    const down=k=>keys[k]?1:0;
    direction.set(down('KeyD')-down('KeyA'),0,down('KeyS')-down('KeyW')).normalize().applyAxisAngle(T.Object3D.DEFAULT_UP,yaw).multiplyScalar(dt*(driving?16:keys.ShiftLeft?9:4)*(1-state.wet*.21));
    station=rail?.tick((sync+144)%576,p,direction.x,direction.z)||'';
    const limit=world?1998:14;
    if(!rail?.riding&&!seated){
      const x=T.MathUtils.clamp(p.x+direction.x,-limit,limit),z=T.MathUtils.clamp(p.z+direction.z,-limit,limit);
      if(!land?.blocked(x,p.z))p.x=x;
      if(!land?.blocked(p.x,z))p.z=z;
      const y=world?ground(p.x,p.z):0;
      p.y=T.MathUtils.damp(p.y,Math.max(y,world&&Math.abs(p.z-650)<23?state.river-.8:-5)+(driving?2.55:1.64)+(direction.lengthSq()&&!driving?Math.sin(t*11)*.034:0),14,dt);
    }else if(seated)p.y=1.08;
    camera.rotation.set(pitch,yaw,0,'YXZ');
    hood.visible=driving;
    if(driving){hood.position.copy(p);hood.rotation.y=yaw;hood.translateZ(-1.5);hood.position.y-=1.06;}
    link?.move(p,yaw,scene);
    let best=Infinity;action=null;
    for(const s of spots){
      const d=Math.hypot(s.x-p.x,s.z-p.z);
      if(d<s.r&&d<best){best=d;action=s;}
    }
    note.textContent=clock<until?message:station||(action?'[E] '+action.label:world?district(p.x,p.z)+' • '+Math.round(p.x)+' / '+Math.round(p.z)+' • [X] Transport • Xat → '+target[0]+' • '+Math.round(Math.hypot(p.x-target[1],p.z-target[2]))+' m':'WASD • Sichqoncha • [E] ');
  }
  return {tick,dispose:cleanup,render:fx?.render};
}
