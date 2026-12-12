import {gallery,household} from './exhibits.js';
import {seasons} from './seasons.js';
import {worldFX} from './worldFX.js';
import * as T from 'three';
import {archive,paper,save,bond,remember} from './chronicle.js';
import {district,ground,villages,weather} from './atlas.js';
import {landscape} from './landscape.js';
import {train} from './rail.js';
import {memories} from './memories.js';

export function tour(env){
  const {hud,root,view,scene,camera,sun,controls,extras,mode,link,btn,note,place,block,close,next,renderer}=env;
  const world=mode==='world',museum=mode==='museum',camp=mode==='camp',p=camera.position;
  controls.enabled=false;
  camera.fov=68;camera.far=260;camera.updateProjectionMatrix();
  scene.fog=new T.Fog(0xa8b8ba,65,187);
  const keys={},spots=[],state={time:{value:0},wet:0,snow:0,river:-.48};
  const data=archive();
  let yaw=0,pitch=0,last=0,clock=0,action,rail,land,water,sky=0,kind=0,flash=0,seated=false,custom=false;
  let fx,season;
  let message='',until=0,station='',target,recording,frames=0,elapsed=0;
  function say(s){message=s;until=clock+5;}
  function spot(x,z,label,fn,r=2.5){spots.push({x,z,label,fn,r});}
  function sound(hz,delay=0,duration=.8){
    const c=hud.audio.ctx;if(!c)return;
    const o=c.createOscillator(),a=c.createGain(),t=c.currentTime+delay;
    o.type='triangle';o.frequency.value=hz;a.gain.setValueAtTime(.095,t);a.gain.exponentialRampToValueAtTime(.0001,t+duration);
    o.connect(a).connect(hud.audio.master);o.start(t);o.stop(t+duration);
  }
  function key(e){
    keys[e.code]=e.type==='keydown';
    if(!keys[e.code]||e.repeat||root.querySelector('dialog[open]'))return;
    if(e.code==='KeyE'){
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
  const objects=[];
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
    const mat=new T.ShaderMaterial({uniforms:{time:state.time},vertexShader:'uniform float time;varying float wave;void main(){vec3 p=position;wave=sin(p.x*.35+time)*cos(p.y*.88-time);p.z+=wave*.09;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',fragmentShader:'varying float wave;void main(){gl_FragColor=vec4(mix(vec3(.15,.36,.41),vec3(.56,.78,.78),pow(.5+.5*wave,3.)),1.);}'});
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
    btn('Film Studio',()=>{
      if(recording?.state==='recording'){recording.stop();say('Video saqlandi');return;}
      if(!window.MediaRecorder||!view.captureStream)return say('Brauzer video yozishni qo‘llamaydi');
      const stream=view.captureStream(30),all=[];
      recording=new MediaRecorder(stream);
      recording.ondataavailable=e=>all.push(e.data);
      recording.onstop=()=>{
        stream.getTracks().forEach(t=>t.stop());
        const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(all,{type:recording.mimeType}));a.download='Waleron.webm';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
      };
      recording.start();say('Yozilmoqda • Film Studio tugmasi bilan tugating');
    });
  }else{
    block(0,-.14,0,45,.28,45,museum?0x624c39:0x67724a);
    for(let i=-9;i<=9;i++)place('pine',i*2,0,-15);
    if(mode==='album')return albumMode();
    if(camp){
      const proceed=()=>{close();window.__WALERON_GAME__.loadAndStartChapter(next);};
      btn('Komandir • '+next+'-bob',proceed);
      if(data.issues[next-1])paper(root,next-1);
      place('doctor',-5,0,-2);place('bed',-6,0,-3);place('flag',1,0,-6);
      place('farmer',0,0,-5);spot(0,-5,'Komandir • keyingi bob',proceed);
      spot(-5,-2,'Shifokor',()=>say('Yordam olganlar • '+Object.values(data.issues).reduce((n,a)=>n+a.helped,0)));
      place('bed',5,0,-2);spot(5,-2,'Dam olish',()=>{for(const a of Object.values(data.crew))a.tired=0;save(data);say('Guruh dam oldi');});
      const fire=block(0,.38,0,.7,.76,.7,0xff8c28);fire.material.emissive.setHex(0xd94408);objects.push(t=>fire.scale.y=1+.3*Math.sin(t*12));
      for(let i=0;i<4;i++){
        const b=bond(data,i),x=i%2?2:-2,z=i<2?1:-1;
        place(i%2?'refugee':'farmer',x,0,z);
        spot(x,z,b.name,()=>{remember(b,'Gulxan',next-1,5);save(data);say(b.name+' • Ishonch '+b.trust+' • Do‘stlik '+b.friend+' • Kayfiyat '+b.mood+' • Charchoq '+b.tired);});
      }
      place('table',-4,0,5);place('paper',-4,1,5);
      spot(-4,5,'Uyga xat',()=>{document.exitPointerLock?.();const line=prompt('Uyga xat');if(line){data.letters.push(line.slice(0,600));save(data);say('Xat albomga qo‘shildi');}});
      place('radio',4,0,5);spot(4,5,'Musiqa',()=>[294,370,440,494,440,370,330,294].forEach((n,i)=>sound(n,i*.37)));
      btn('Fotograf',()=>{renderer.render(scene,camera);try{localStorage.wal_camp=view.toDataURL('image/jpeg',.55);say('Surat muzeyda');}catch{say('Xotira yetarli emas');}});
    }else{
      gallery(env,data);
      block(0,3,-10,31,6,.3,0x42504a);
      place('ambulance',-9,0,3);place('bike',8,0,3);
      place('map',0,1,0);place('table',0,0,0);
      spot(0,0,'Xizmat daftari',()=>say(Object.keys(data.issues).length+' bob • '+Object.keys(data.towns).length+' qishloq • '+data.letters.length+' xat'));
      for(let i=1;i<=13;i++){
        const x=i%2?-4:4,z=9-Math.floor((i-1)/2)*3;
        place('table',x,0,z);
        const mini=place(['hospital','school','hotel','wagon'][i%4],x,1,z);mini.scale.setScalar(.09);
        if(localStorage.getItem('waleron_intel_'+i))place('case',x,0,z+.88);
        spot(x,z,i+'-bob',()=>data.issues[i]?paper(root,i):say('Bu bob arxivi bo‘sh'),2.8);
      }
      btn('Xatlar',()=>say(data.letters.at(-1)||'Hali xat yozilmagan'));
      btn('Suratlar',()=>env.reopen('album'));
    }
    household(env,spot,say,objects,sound);
    const lamp=place('lamp',6,0,6),light=new T.PointLight(0xffb248,16,9);light.position.set(6,1.6,6);scene.add(light);
    spot(6,6,'Chiroq',()=>{light.visible=!light.visible;lamp.rotation.y+=.2;});
    const cart=place('cart',-7,0,7);spot(-7,7,'Arava',()=>{cart.position.z-=.6;action.z-=.6;});
    place('furniture0',2,0,8);spot(2,8,'Stul',()=>{seated=!seated;});
    const cabinet=place('cabinet',8,0,-5),drawer=block(8,1,-4.6,.7,.21,.35,0x624735);
    spot(8,-5,'Shkaf',()=>{drawer.position.z=drawer.position.z===-4.6?-4.1:-4.6;});
    place('books',-2,0,8);spot(-2,8,'Kitob',()=>say(data.letters.at(-1)||'Bugun ham uyga bir kun yaqinlashdik.'));
    block(0,.7,11,2,1.4,.7,0x402d24);
    for(let i=0;i<12;i++)block(-.88+i*.16,.91,10.5,.14,.08,.5,0xe1ddbf);
    let n=0;spot(0,11,'Pianino',()=>sound([262,294,330,349,392,440,494,523][n++%8]));
  }
  function cleanup(){
    removeEventListener('keydown',key);removeEventListener('keyup',key);view.removeEventListener('mousemove',look);
    if(document.pointerLockElement===view)document.exitPointerLock();
    if(recording?.state==='recording')recording.stop();
    fx?.dispose();savePoint();land?.dispose();link?.leave();
  }
  function albumMode(){return memories(env,data,sound,cleanup);}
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
    for(const fn of objects)fn(t);
    const down=k=>keys[k]?1:0;
    direction.set(down('KeyD')-down('KeyA'),0,down('KeyS')-down('KeyW')).normalize().applyAxisAngle(T.Object3D.DEFAULT_UP,yaw).multiplyScalar(dt*(keys.ShiftLeft?9:4)*(1-state.wet*.21));
    station=rail?.tick((sync+144)%576,p,direction.x,direction.z)||'';
    const limit=world?1998:14;
    if(!rail?.riding&&!seated){
      const x=T.MathUtils.clamp(p.x+direction.x,-limit,limit),z=T.MathUtils.clamp(p.z+direction.z,-limit,limit);
      if(!land?.blocked(x,p.z))p.x=x;
      if(!land?.blocked(p.x,z))p.z=z;
      const y=world?ground(p.x,p.z):0;
      p.y=T.MathUtils.damp(p.y,Math.max(y,world&&Math.abs(p.z-650)<23?state.river-.8:-5)+1.64+(direction.lengthSq()?Math.sin(t*11)*.034:0),14,dt);
    }else if(seated)p.y=1.08;
    camera.rotation.set(pitch,yaw,0,'YXZ');
    link?.move(p,yaw,scene);
    let best=Infinity;action=null;
    for(const s of spots){
      const d=Math.hypot(s.x-p.x,s.z-p.z);
      if(d<s.r&&d<best){best=d;action=s;}
    }
    note.textContent=clock<until?message:station||(action?'[E] '+action.label:world?district(p.x,p.z)+' • '+Math.round(p.x)+' / '+Math.round(p.z)+' • Xat → '+target[0]+' • '+Math.round(Math.hypot(p.x-target[1],p.z-target[2]))+' m':'WASD • Sichqoncha • [E] '+(camp?'Lager':'Muzey'));
  }
  return {tick,dispose:cleanup,render:fx?.render};
}
