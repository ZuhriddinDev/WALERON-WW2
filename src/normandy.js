import clips from './motion.json' with {type:'json'};
import {body} from './beachBody.js';
import {fleet} from './beachFleet.js';
import {landscape} from './land.js';
import {studio} from './beachFilm.js';
import {spacing} from './beachWorker.js';
import {coastline} from './coast.js';
import * as T from 'three';
import {Operation,saveKey,beaches,coastX} from './operation.js';
import {maps} from './paperMap.js';
import {WW2AudioEngine} from './audio.js';
import {createWW2Soldier,animateWW2Soldier,mountWeaponOnSoldierRig} from './soldierRig.js';
import {bounds,height,landing,clamp} from './beach.js';

const $=s=>document.querySelector(s);
const panel=$('#lobby'),hud=$('#hud'),view=$('canvas');
const mapView=maps(),chart=$('#chart'),campaignAudio=new WW2AudioEngine();
const renderer=new T.WebGLRenderer({canvas:view,antialias:false});
const camera=new T.PerspectiveCamera(70,1,.06,520);
camera.rotation.order='YXZ';
function resize(){
  const q=$('#quality').selectedIndex;
  renderer.setPixelRatio(Math.min(devicePixelRatio,[.55,.72,.95,1,1.15,1.35][q],[850,1100,1440,1680,1920,2400][q]/innerWidth));
  renderer.setSize(innerWidth,innerHeight);
  camera.aspect=innerWidth/innerHeight;
  camera.updateProjectionMatrix();
}
resize();onresize=resize;
const scene=new T.Scene();
scene.background=new T.Color(0xe5cfae);
scene.fog=new T.FogExp2(0xd9c4a6,.007);
scene.add(new T.HemisphereLight(0xfff3dd,0x8c8178,1.85));
const sun=new T.DirectionalLight(0xffcd90,2.25);
sun.position.set(-50,45,-38);scene.add(sun);
const signposts=[];
function sign(text,x,z){
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=100;
  const c=canvas.getContext('2d');
  c.fillStyle='#eddfb9';c.fillRect(0,0,512,100);
  c.strokeStyle='#602e22';c.lineWidth=8;c.strokeRect(7,7,498,86);
  c.fillStyle='#352d20';c.textAlign='center';c.font='bold 42px Georgia';c.fillText(text,256,64,478);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  const m=new T.Mesh(new T.BoxGeometry(5,1,.08),new T.MeshBasicMaterial({map}));
  m.position.set(x,height(z)+2.18,z);scene.add(m);signposts.push(m);
  const post=new T.Mesh(new T.BoxGeometry(.14,2.2,.14),new T.MeshLambertMaterial({color:0x503825}));
  post.position.set(x,height(z)+1,z-.1);scene.add(post);signposts.push(post);
}
function villages(g){
  for(const m of signposts){scene.remove(m);m.geometry.dispose();m.material.map?.dispose();m.material.dispose();}
  signposts.length=0;
  beaches.forEach((name,i)=>sign(name.toUpperCase()+' · PLAGE',coastX(i,g.map)+8,32));
  sign('SAINT-AUBIN',-254,-605);sign('GARE · SNCF',151,-1416);sign('CENTRE VILLE',424,-2601);
  sign('FERME',-744,-617);sign('PONT',-92,-975);sign('USINE',750,-1326);
}
const people=[];
const film=studio(view),space=spacing();
// Only the coastal slope needs fine vertical sampling. The inland plateau is flat.
const width=bounds.east-bounds.west;
const ground=new T.PlaneGeometry(width,200,250,40).rotateX(-Math.PI/2);
const pos=ground.attributes.position;
const colors=[];
for(let i=0;i<pos.count;i++){
  const z=pos.getZ(i);
  pos.setY(i,height(z));
  const color=new T.Color(z>16?0xc29e70:0x777349).multiplyScalar(.75+Math.random()*.35);
  colors.push(...color.toArray());
}
ground.setAttribute('color',new T.Float32BufferAttribute(colors,3));
ground.computeVertexNormals();
const inland=new T.Mesh(new T.PlaneGeometry(width,-100-bounds.north).rotateX(-Math.PI/2),
  new T.MeshLambertMaterial({color:0x736e47}));
inland.position.set(0,height(-100),(bounds.north-100)/2);
scene.add(inland);
scene.add(new T.Mesh(ground,new T.MeshStandardMaterial({flatShading:true,vertexColors:true})));
const cube=new T.BoxGeometry(),dummy=new T.Object3D();
function batch(n,geo=cube){
  const m=new T.InstancedMesh(geo,new T.MeshLambertMaterial({flatShading:true}),n);
  scene.add(m);m.frustumCulled=false;m.count=0;return m;
}
const tint=new T.Color();
function put(m,c,x,y,z,w,h,d,angle=0){
  dummy.position.set(x,y,z);dummy.rotation.set(0,0,angle);
  dummy.scale.set(w,h,d);dummy.updateMatrix();
  m.setMatrixAt(m.count,dummy.matrix);m.setColorAt(m.count++,tint.set(c));
}
function flush(m){
  m.instanceMatrix.needsUpdate=true;
  if(m.instanceColor)m.instanceColor.needsUpdate=true;
}
const coast=batch(1100),boats=batch(80),men=batch(2600),smoke=batch(150,new T.IcosahedronGeometry(1,0));
put(coast,0x416877,0,-.55,536,width,.3,928);
for(let i=0;i<10;i++){
  const x=(i-4.5)*12,y=height(-78);
  for(const dy of [1,3.4])put(coast,0x69685e,x,y+dy,-81,9,dy===1?2:1,6);
  put(coast,0x302e29,x,y+2.4,-82,8,.9,3);
  for(const side of [-1,1])put(coast,0x817b70,x+side*4,y+2.5,-81,1,1,6);
  put(coast,0x292b26,x,y+2.35,-78,.29,.29,3.2);
}
for(let i=0;i<15;i++){
  const x=(i-7)*12;
  put(boats,0x3b4442,x,.1,3,5,.7,9);
  for(const side of [-1,1])put(boats,0x4c534e,x+side*2.4,.77,3,.25,1.2,9);
  put(boats,0x353e3c,x,1,7,5,1.7,1);
}
for(let i=0;i<180;i++){
  const x=Math.random()*180-90,z=Math.random()*89-27;
  for(const angle of [-.8,.8])put(coast,0x393632,x,height(z)+.53,z,.16,2,.17,angle);
}
for(let i=0;i<150;i++){
  const x=(Math.random()>.5?-1:1)*(75+Math.random()*38),z=Math.random()*132-95;
  put(coast,0x484735,x,height(z)+1,z,3,2+Math.random()*5,3,.25);
}
const trail=batch(160);
for(let i=0;i<2;i++)for(let j=0;j<60;j++){
  if(j%9<2)continue;
  const x=(j-30)*3,z=-23-20*i;
  put(trail,0x513a25,x,height(z)+.57,z,2.95,1.16,.32);
}
const actor=body(scene,camera),navy=fleet(batch,put,flush);
const terrain=landscape(scene,batch,put,flush);
// Sample the baked hip joint channel in the vertex shader for moving legs.
const legs=batch(400,cube.clone()),phase=new T.InstancedBufferAttribute(new Float32Array(400),1);
legs.geometry.setAttribute('cycle',phase);
const curve=clips.walk.find(track=>track[0]==='leftHipPivot'&&track[2]==='x')[3];
const baked=new T.DataTexture(Float32Array.from(curve),curve.length,1,T.RedFormat,T.FloatType);
baked.needsUpdate=true;
const timer={value:0};
legs.material.onBeforeCompile=shader=>{
  shader.uniforms.steps={value:baked};
  shader.uniforms.elapsed=timer;
  shader.vertexShader='uniform sampler2D steps;uniform float elapsed;attribute float cycle;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    float angle=cycle<0.?0.:texture2D(steps,vec2(fract(elapsed*1.55+cycle),.5)).r;
    float dy=position.y-.5;
    transformed.z+=dy*sin(angle)*2.7;
    transformed.y=.5+dy*cos(angle);`);
};
const effects=batch(780),canopy=batch(4,new T.IcosahedronGeometry(1,0));
const flag=batch(2);
put(flag,0x302718,0,6,0,.18,12,.18);
put(flag,0xfac64f,2,11,0,4,2,.2);
const environment=coastline(scene,boats,sun);
const stains=batch(2100,new T.IcosahedronGeometry(1,0));
const blood=$('#blood');
// One static buffer for the burst. Age and origin are the only per-event inputs.
const sparks=new T.BufferGeometry(),speed=new Float32Array(384);
for(let i=0;i<speed.length;i+=3){
  speed[i]=Math.random()*13-6.5;speed[i+1]=3+Math.random()*13;speed[i+2]=Math.random()*13-6.5;
}
sparks.setAttribute('position',new T.BufferAttribute(speed,3));
const sparkAge={value:0};
const plume=new T.Points(sparks,new T.ShaderMaterial({
  uniforms:{age:sparkAge},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`uniform float age;
  void main(){
    vec3 p=position*age;
    p.y-=9.0*age*age;
    vec4 v=modelViewMatrix*vec4(p,1.);
    gl_PointSize=clamp(140./max(1.,-v.z),1.,9.);
    gl_Position=projectionMatrix*v;
  }`,
  fragmentShader:`uniform float age;
  void main(){gl_FragColor=vec4(1.,.49,.11,max(0.,1.-age*.83));}`
}));
plume.frustumCulled=false;scene.add(plume);
const flash=new T.PointLight(0xff9632,0,24);
scene.add(flash);
let intro=0,slow=0,delta=0;
const lines=batch(96);
lines.material=new T.MeshBasicMaterial();
const v=new T.Vector3(),dir=new T.Vector3(),axis=new T.Vector3(0,0,1);
let game,yaw,pitch,fire=false,next=0,paused=true,previous=0,acc=0,burst=0;
let lastBlast,keys={},sound,impact,engine,noise;
const marks=[];
function audio(){
  if(sound)return;
  campaignAudio.ensureInit();sound=campaignAudio.ctx;
  for(const [name,encoded] of Object.entries(window.samples)){
    const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
    sound.decodeAudioData(bytes.buffer).then(b=>{if(name==='boom')impact=b;else engine=b;});
  }
  noise=sound.createBuffer(1,Math.floor(sound.sampleRate*.12),sound.sampleRate);
  const a=noise.getChannelData(0);
  for(let i=0;i<a.length;i++)a[i]=(Math.random()*2-1)*(1-i/a.length)**4;
}
function play(buffer,gain){
  if(!buffer||paused)return;
  const src=sound.createBufferSource(),g=sound.createGain();
  src.buffer=buffer;g.gain.value=gain;src.connect(g).connect(sound.destination);src.start();
}
function trace(u,target){
  if(marks.length>=96)return;
  const a=u.p,b=target.p;
  marks.push({x:a.x,y:height(a.z)+1.4,z:a.z,bx:b.x,by:height(b.z)+1,bz:b.z,life:.12});
  if(u.post&&Math.random()<.12)play(noise,.045);
}
function shot(){
  camera.getWorldDirection(dir);
  let best=Infinity,target;
  for(const u of game.units){
    if(!u.hp||u.riding||u.team===game.side)continue;
    v.set(u.p.x,height(u.p.z)+1,u.p.z).sub(camera.position);
    const depth=v.dot(dir);
    if(depth>0&&depth<best&&v.lengthSq()-depth*depth<(.92+depth*.006)**2){best=depth;target=u;}
  }
  campaignAudio.playGunshot('rifle',0);
  if(!target&&game.flyers){
    for(const [i,plane] of game.flyers.entries()){
      if(!plane||plane.grounded||game.airLosses[i]||plane.team===game.side)continue;
      v.copy(plane.pos).sub(camera.position);
      const depth=v.dot(dir);
      if(depth>0&&v.lengthSq()-depth*depth<25){
        plane.hp--;
        if(plane.hp<=0)game.airLosses[i]={start:game.time,x:plane.pos.x,y:plane.pos.y,z:plane.pos.z};
        break;
      }
    }
  }
  if(target){game.hit(target,52);$('#aim').style.color='#ff6847';}
  else $('#aim').style.color='white';
}
function pause(end=false){
  if(end){
    if(game.winner===game.side){
      try{localStorage.removeItem(saveKey);restore.hidden=true;}catch{}
    }
    const image=view.toDataURL('image/jpeg',.88);
    $('#paper').hidden=false;
    $('#photo').src=$('#savePhoto').href=image;
    $('#headline').textContent=game.winner===game.side?'NORMANDIYADA G‘ALABA':'NORMANDIYADA MAG‘LUBIYAT';
    $('#stats').textContent=[Math.floor(game.time/60)+' min '+Math.floor(game.time%60)+' s',
      'Omon qolganlar '+game.left[game.side],'Qutqarilganlar '+(game.savedIds.size+Number(!!game.saved)),
      'Vayron bo‘lgan binolar '+game.ruins.size,'Masofa '+(game.walked/1000).toFixed(2)+' km'].join(' • ');
    $('#start').textContent='QAYTA O‘YNASH';
  }
  actor.aim=false;
  film.pause(end);paused=true;fire=false;keys={};sound?.suspend();
  if(document.pointerLockElement)document.exitPointerLock();
  $('#resume').hidden=end;
  $('#title').textContent=end?(game.winner===game.side?'G‘ALABA':'MAG‘LUBIYAT'):'TANAFFUS';
  $('#reason').textContent=end?(game.capture>=12?'Shahar markazi saqlandi':game.time>=game.seconds?'Vaqt tugadi':'Bir jamoa safdan chiqdi'):'';
  if(!panel.open)panel.showModal();
}
function resume(){
  audio();campaignAudio.ensureInit();film.resume();sound.resume();panel.close();paused=false;previous=performance.now();
  view.requestPointerLock?.()?.catch(()=>{});
}
$('#size').onchange=()=>$('#reason').textContent='5 × 5 km · 7 bosqich · Siz va '+(Number($('#size').value)*2-1)+' bot';
const sensitivity=.0025*(Number(localStorage.getItem('waleron_sens'))||1);
const preferred=localStorage.getItem('waleron_quality');
if(preferred)$('#quality').selectedIndex=({LOW:1,MEDIUM:2,HIGH:3,ULTRA:4})[preferred]??2;
const restore=$('#continue');
function readSave(){
  try{return Operation.restore(localStorage.getItem(saveKey));}catch{return null;}
}
function updateSave(){
  const saved=readSave();
  restore.hidden=!saved;
  if(saved)restore.textContent='Davom etish · '+(saved.stage+1)+'/7 · '+saved.goal.name;
}
updateSave();
restore.onclick=()=>{const saved=readSave();if(saved)start(saved);};
$('#start').onclick=()=>start(null);
function start(saved){
  game=saved||new Operation($('#side').selectedIndex,Number($('#duration').value),Number($('#size').value),
    $('#map').selectedIndex,$('#difficulty').selectedIndex,$('#weather').selectedIndex);
  villages(game);audio();actor.reset();$('#paper').hidden=true;
  if(saved){
    $('#quality').selectedIndex=game.quality;
    $('#side').selectedIndex=game.side;$('#size').value=game.size;
    $('#map').selectedIndex=game.map;$('#duration').value=String(game.seconds);
    $('#weather').selectedIndex=game.weather;$('#difficulty').selectedIndex=game.difficulty;
  }
  game.quality=$('#quality').selectedIndex;
  game.perf=game.quality<=1;
  document.body.classList.add('active');
  game.checkpoint=()=>{
    try{localStorage.setItem(saveKey,game.snapshot());updateSave();}
    catch{game.radio='Brauzer saqlashga ruxsat bermadi';game.until=game.time+5;}
  };
  if(!saved)game.checkpoint();
  resize();
  flash.intensity=0;
  if(game.perf)renderer.setPixelRatio(Math.min(.75,renderer.getPixelRatio()));
  boats.count=game.size/10*4;boats.position.x=(15-game.size/10)*6;
  boats.position.x+=game.offset;
  film.begin(Number($('#length').value),$('#format').selectedIndex===1,sound);
  yaw=game.side?Math.PI:0;pitch=game.side?-.13:.08;
  acc=next=burst=marks.length=0;
  intro=game.stage===0?6:0;document.body.classList.toggle('intro',!!intro);
  $('#aim').style.color='white';
  resume();
};
$('#resume').onclick=resume;
panel.oncancel=e=>e.preventDefault();
function closeChart(){
  chart.close();resume();
}
$('#return').onclick=closeChart;
chart.oncancel=e=>{e.preventDefault();closeChart();};
onkeydown=e=>{
  if(e.code==='KeyM'&&!e.repeat){
    if(chart.open)closeChart();
    else if(!paused){
      paused=true;keys={};fire=false;actor.aim=false;film.pause(false);sound.suspend();
      document.exitPointerLock?.();mapView(game,true);chart.showModal();
    }
    return;
  }
  if(paused)return;
  if(!paused&&!e.repeat){film.key(e.code,camera);if(!intro)actor.key(e.code);}if(e.code==="Space"&&!paused)intro=0;keys[e.code]=true;if(e.code==='Escape'&&!paused)pause();};
onkeyup=e=>keys[e.code]=false;
onblur=()=>{if(!paused)pause();};
document.onpointerlockchange=()=>{if(!document.pointerLockElement&&!paused)pause();};
view.oncontextmenu=e=>e.preventDefault();
view.onmousedown=e=>{if(!paused&&e.button===0)fire=true;if(!paused&&e.button===2)actor.aim=true;};
onmouseup=e=>{if(e.button===0)fire=false;if(e.button===2)actor.aim=false;};
onmousemove=e=>{if(!paused&&!intro){yaw-=e.movementX*sensitivity;pitch=clamp(pitch-e.movementY*sensitivity,-1.3,1.3);}};
function draw(t){
  const p=game.player.p,sea=landing(t);
  boats.position.z=sea;
  const afloat=!game.side&&t<13;
  navy(game,t,keys,!intro&&!film.external);
  camera.position.set(p.x,(game.aboard?game.deck:afloat?.48:height(p.z)+Math.max(0,(game.player.chute||0)-t)*5)+1.65,p.z);
  camera.rotation.set(pitch,yaw,0);
  if(intro>0){
    const f=1-intro/6;
    camera.position.set(-36+f*49,24+Math.sin(f*Math.PI)*9,221-105*f);
    camera.lookAt(0,4,111-141*f);
  }
  actor.draw(game,film.frozen?0:delta,keys,yaw,intro>0||film.external||!game.player.hp,game.aboard,()=>play(noise,.045));
  if(!game.player.hp){
    camera.position.y+=Math.min(7,(game.time-game.player.fell)*3);
    camera.rotation.x=-.95;
  }
  if(!intro)film.move(camera,keys,delta,game);
  mapView(game);
  terrain(game,camera.position);
  flag.position.set(game.taskPoint.x,height(game.taskPoint.z),game.taskPoint.z);
  environment(game,camera,t+6-intro,t);
  const underwater=!game.aboard&&p.z>85&&keys.KeyC&&!film.external;
  if(!game.aboard&&t>=13&&Math.hypot(p.x-89,p.z-84)<180&&!game.radio)game.say("Transport kemasi · sharqiy qirg‘oq · E");
  if(underwater){camera.position.y=-.55;scene.fog.density=.18;scene.fog.color.set(0x326268);}
  $('#radio').textContent=game.until>t?'◉  '+game.radio:'';
  effects.count=canopy.count=0;
  const fx=(...a)=>put(effects,...a);
  const goal=game.goal;
  if(game.stage===2||game.stage===4){
    const wounded=game.stage===2;
    for(let i=game.rescued;i<(wounded?2:3);i++){
      const x=goal.x+i*3-2,z=goal.z+2,h=height(z);
      fx(wounded?0x565636:0x884f37,x,h+(wounded?.28:.85),z,.55,wounded?.44:1.58,wounded?1.42:.4);
      fx(0xc49370,x,h+(wounded?.4:1.76),z+(wounded?.85:0),.38,.39,.37);
      fx(0xeeeecc,x,h+2.35,z,.75,.58,.1);fx(0xc93222,x,h+2.35,z+.08,.43,.12,.12);
      fx(0xc93222,x,h+2.35,z+.08,.12,.43,.12);
    }
  }
  if(game.evacTime&&t-game.evacTime<40){
    const elapsed=t-game.evacTime;
    for(let k=0;k<3;k++){
      const x=game.goals[4].x+k*2+elapsed*.65,z=game.goals[4].z-elapsed*1.5;
      fx(0x946a49,x,18.8,z,.46,1.43,.4);
      fx(0xbd926d,x,19.68,z,.31,.38,.35);
    }
  }
  if(game.stage>=5){
    const station=game.goals[5];
    for(let i=0;i<5;i++){
      const z=game.trainZ+i*13;
      fx(i?0x76372a:0x232724,station.x,20.1,z,3.6,3.55,12);
      fx(0x282821,station.x,22,z,3.86,.34,12.2);
      for(let j=-2;j<=2;j++)fx(0xa7bac0,station.x,20.9,z+j*2,3.7,.9,1.3);
    }
  }
  game.tracks??=[];
  if(!afloat&&p.z>13&&p.z<68&&(!game.tracks.length||Math.hypot(p.x-game.tracks.at(-1).x,p.z-game.tracks.at(-1).z)>.8)){
    game.tracks.push({x:p.x,z:p.z});if(game.tracks.length>64)game.tracks.shift();
  }
  for(const a of game.tracks)fx(0x8f7352,a.x,height(a.z)+.035,a.z,.16,.035,.34);
  for(let j=0;j<90;j++){
    const x=p.x+(j-45)*2,z=73+Math.sin(t*2+x*.31)*1.35;
    fx(0xd4d9c4,x,-.27,z,1.6,.07,.33);
    if(j%4===0)fx(0x765835,x,-.1+Math.sin(t+x)*.1,84+j%17,.22,.15,1.4,.1);
  }
  for(let j=0;j<game.size/10&&afloat;j++){
    for(let i=0;i<6;i++)fx(0xd0e3dd,game.offset+(j-game.size/20+.5)*12+Math.sin(i+t)*2,-.08,sea+8+(i+t*4)%6,.8,.07,.8);
  }
  for(const a of game.scars.slice(-120))fx(0x392b22,a.x,height(a.z)+.035,a.z,2,.08,2);
  for(const a of game.support)if(a.destroyed){
    for(let i=0;i<7;i++)fx(i<3?0xff8124:0x39322c,a.p.x,height(a.p.z)+i*1.3,a.p.z,.98,1.2,.92,t+i);
  }
  if(game.drop&&!game.supplied){
    const y=height(18)+.53+Math.max(0,32-t)*5;
    fx(0x847145,-19,y,18,1.5,1.1,1.5);
    if(t<32)put(canopy,0xc2b688,-19,y+3,18,2,1.1,2);
    if(t>=32&&Math.hypot(p.x+19,p.z-18)<4){
      game.say('F · Ta’minotni olish');
      if(keys.KeyF){game.player.hp=100;game.supplied=true;}
    }
  }
  if(game.pilot&&!game.saved){
    fx(0xe5ae59,28,height(-36)+.8,-36,.6,1.6,.5);
    if(Math.hypot(p.x-28,p.z+36)<4){
      game.say('F · Uchuvchini qutqarish');
      if(keys.KeyF){game.saved=true;game.until=0;game.say('Uchuvchi qutqarildi!');}
    }
  }
  for(const [id,loss] of game.airLosses.entries()){
    if(!loss||loss.landed)continue;
    const loc=game.flyers?.[id]?.pos;
    if(loc)for(let i=0;i<7;i++)fx(0x3c3731,loc.x+i*.6,loc.y+i,loc.z,1,1,1,i+t);
  }
  if(game.plane&&!game.airLosses[1])for(let i=0;i<9;i++)fx(0x302e29,game.plane.x+i,game.plane.y+i+1,-38,1,1,1,i+t);
  if(game.time>15&&!paused){
    let closest=Infinity,speed=0;
    for(const a of game.support)if(!a.destroyed&&!a.post){
      const d=Math.hypot(a.p.x-p.x,a.p.z-p.z);
      if(d<closest){closest=d;speed=a.speed||0;}
    }
    campaignAudio.updateSpatialVehicleAudio(delta,closest,speed/7,0,speed*.1);
  }
  if(!paused&&engine&&t>(game.hum||0)&&game.engineDistance<155){
    play(engine,.18*(1-game.engineDistance/155));game.hum=t+7;
  }
  for(const r of people)if(r)r.root.visible=false;
  let detailCount=0;
  timer.value=t;legs.count=stains.count=men.count=0;
  for(const u of game.units){
    if((u===game.player&&u.hp&&!film.external)||u.riding||Math.hypot(u.p.z-camera.position.z,u.p.x-camera.position.x)>500)continue;
    const {x,z}=u.p,y=!u.team&&t<13?.45:height(z)+Math.max(0,(u.chute||0)-t)*5;
    if(u.chute>t&&u.hp)put(canopy,0xe0d4b0,x,y+4,z,2.6,1.35,2.6);
    if(z>63)u.wet=t+16;
    const cloth=u.wet>t?0x313c32:u.team?0x454f55:0x72663d;
    const age=t-u.wound;
    if(blood.checked&&age<.42){
      for(let k=0;k<5;k++){
        const s=.088*(1-age/.45);
        put(stains,0x8f1512,x+Math.cos(k*5)*age*3,y+1+age*(k-1)-7*age*age,z+Math.sin(k*5)*age*3,s,s*1.7,s,k);
      }
    }
    if(!u.hp){
      const fall=clamp((t-u.fell)*1.7,0,1),lift=u.thrown?Math.sin(fall*Math.PI)*1.8:0;
      const a=(u.id%2?1:-1)*fall*1.55;
      const h=y+1.04-.83*fall+lift;
      put(men,cloth,x,h,z,.54,1.2,.38,a);
      put(men,0x443d30,x-.78*Math.sin(a),h+.7*Math.cos(a),z,.34,.34,.35,a);
      for(const side of [-1,1]){
        const spread=u.thrown&&blood.checked?fall*1.12:0;
        put(men,cloth,x+Math.sin(a)*.85,h-.68*Math.cos(a),z+side*(.16+spread),.22,.74,.23,a+side*spread);
      }
      if(blood.checked)put(stains,0x641a16,x,y+.055,z,.85*fall,.045,.53*fall);
      continue;
    }
    const range=Math.hypot(x-camera.position.x,z-camera.position.z);
    if(range<40&&detailCount<[1,3,6,9,12,16][game.quality]){
      const k=detailCount++*2+u.team;
      if(!people[k]){
        const rig=createWW2Soldier(u.team?'axis':'allied');scene.add(rig.root);people[k]=rig;
      }
      const r=people[k];
      if(!r.equipped){
        const held=actor.heldModel(u.team);
        if(held){r.root.rotation.y=0;mountWeaponOnSoldierRig(r,held);r.equipped=true;}
      }
      r.root.visible=true;r.root.position.set(x,y,z);
      r.root.rotation.y=Math.atan2(u.goal.x-x,u.goal.z-z);
      r.detail(range>22?1:0);u.walkPhase??=u.id;
      animateWW2Soldier(r,u,delta,u.bot.velocity.squaredLength()>.04);
      if(u.team===game.side)put(men,0x61ded9,x,y+2.12,z,.23,.13,.15);
      continue;
    }
    if(range>250){put(men,cloth,x,y+.84,z,.63,1.68,.63);continue;}
    if(range>100){
      put(men,cloth,x,y+.86,z,.64,1.68,.42);
      put(men,0x303527,x,y+1.72,z,.45,.27,.43);continue;
    }
    const moving=u.bot.velocity.squaredLength()>.04;
    put(men,cloth,x,y+1.04,z,.61,.78,.38);
    put(men,0xbe926e,x,y+1.55,z,.35,.34,.35);
    put(men,u.team?0x262e34:0x444a29,x,y+1.76,z,.48,.22,.46);
    for(const s of [-1,1]){
      phase.setX(legs.count,moving?u.id*.17+(s===1?.5:0):-1);
      put(legs,cloth,x+s*.16,y+.37,z,.23,.74,.24);
      put(men,cloth,x+s*.36,y+1.18,z,.19,.24,.67);
    }
    put(men,0x3e352a,x+.18,y+1.19,z+(u.team?.38:-.38),.09,.1,.85);
    if(u.team===game.side)put(men,0x61ded9,x,y+2.12,z,.23,.13,.15);
  }
  if(underwater)for(let i=0;i<24;i++)put(stains,0xb6e7ec,p.x+Math.sin(i)*2,-1+(i*.279+t)%1.4,p.z+Math.cos(i)*2,.04,.06,.04);
  phase.needsUpdate=true;flush(legs);flush(men);flush(stains);flush(effects);flush(canopy);
  smoke.count=0;
  for(let i=0;i<72;i++){
    const f=(t*.16+i/9)%1,r=1+f*3;
    put(smoke,0x47413c,(i%8-3.5)*19+f*10,18+f*21,-89,r,r,r,f);
  }
  plume.visible=false;
  if(game.blast){
    const {x,z,start}=game.blast,age=t-start;
    if(game.blast!==lastBlast){campaignAudio.playExplosion(1,Math.hypot(x-p.x,z-p.z));lastBlast=game.blast;}
    plume.visible=age<1.2;
    plume.position.set(x,height(z)+.4,z);sparkAge.value=age;
    flash.position.set(x,height(z)+2,z);
    flash.intensity=450*Math.max(0,1-age*4);
    if(age<1.4)for(let i=0;i<35;i++){
      const radius=.1+(i%5)*.04,offset=age*(2+i%8);
      const h=height(z)+.14+age*(5+i%11)-9*age*age;
      if(h>height(z))put(smoke,i%4?0x473426:0xff9022,x+Math.sin(i)*offset,h,z+Math.cos(i)*offset,radius,radius*2,radius,i+age*7);
    }
    if(age<2)for(let i=0;i<8;i++){
      const radius=(1-age*.5)*(1+i*.18);
      put(smoke,age<.32?0xff9e32:0x544d43,x+Math.sin(i)*age*2,height(z)+age*(2+i*.5),z+Math.cos(i)*age*2,radius,radius,radius,i+age);
    }
  }
  flush(smoke);
  lines.count=0;
  for(const m of marks){
    v.set(m.bx-m.x,m.by-m.y,m.bz-m.z);
    dummy.position.set(m.x,m.y,m.z).addScaledVector(v,1-m.life/.12);
    dummy.scale.set(.055,.055,Math.min(7,v.length()));
    dummy.quaternion.setFromUnitVectors(axis,v.normalize());dummy.updateMatrix();
    lines.setMatrixAt(lines.count,dummy.matrix);lines.setColorAt(lines.count++,tint.set(0xffcf65));
  }
  flush(lines);
  const left=Math.max(0,Math.ceil(game.seconds-t));
  hud.textContent='ITTIFOQ '+game.left[0]+'    •    '+(isFinite(left)?Math.floor(left/60)+':'+String(left%60).padStart(2,'0'):'∞')+'    •    NEMIS '+game.left[1]+'    |    HP '+Math.ceil(game.player.hp);
  hud.textContent+='  |  '+(film.external?'KAMERA · B / F8':actor.label(game));
  $('#aim').hidden=film.external;
  const dx=game.taskPoint.x-p.x,dz=game.taskPoint.z-p.z;
  const angle=Math.atan2(-dx,-dz)-yaw;
  const arrow=Math.cos(angle)>.94?'↑':Math.sin(angle)>0?'←':'→';
  $('#task').textContent=afloat?'Qirg‘oqqa '+Math.ceil(13-t)+' s':
    (game.stage+1)+'/7 · '+game.goal.name+' '+arrow+' '+Math.round(Math.hypot(dx,dz))+' m · '+game.objective+' '+Math.round(game.capture/12*100)+'%';
  if(game.marker)$('#task').textContent+=' · ◆ '+Math.round(Math.hypot(game.marker.x-p.x,game.marker.z-p.z))+' m';
  if(game.grace>t)$('#task').textContent+=' · Himoya '+Math.ceil(game.grace-t)+' s';
  if(game.stage===2||game.stage===4)$('#task').textContent+=' · '+game.rescued+'/'+(game.stage===2?2:3);
  if(!game.player.hp)$('#task').textContent='Safga qaytish · '+Math.ceil(game.player.rejoin-t)+' s';
  renderer.render(scene,camera);film.write(game,intro,delta);

}
function frame(now){
  requestAnimationFrame(frame);
  if(paused)return;
  const elapsed=Math.max(0,(now-previous)/1000);previous=now;
  delta=Math.min(.5,elapsed);const dt=delta*(film.slow?.4:1);
  if(elapsed>.024&&renderer.getPixelRatio()>.62){
    slow+=elapsed;
    if(slow>1.4){renderer.setPixelRatio(Math.max(.62,renderer.getPixelRatio()-.12));slow=0;}
  }else slow=0;
  if(intro>0){
    if(intro===6)play(engine,.34);
    if(intro>3&&intro-elapsed<=3)play(impact,.28);
    intro=Math.max(0,intro-elapsed);draw(0);return;
  }
  if(document.body.classList.contains('intro')){
    document.body.classList.remove('intro');
    camera.rotation.set(pitch,yaw,0);
    flash.intensity=0;
  }
  const p=game.player.p;
  if(film.frozen){draw(game.time);return;}
  if(game.player.hp&&!film.external&&(game.side||game.time>=13)){
    const x=+!!keys.KeyD-!!keys.KeyA,z=+!!keys.KeyS-!!keys.KeyW;
    const speed=dt*(actor.low?1.65:keys.ShiftLeft?8:5)/Math.max(1,Math.hypot(x,z));
    const oldX=p.x,oldZ=p.z;
    p.x=clamp(p.x+speed*(x*Math.cos(yaw)+z*Math.sin(yaw)),bounds.west+1,bounds.east-1);
    p.z=clamp(p.z+speed*(z*Math.cos(yaw)-x*Math.sin(yaw)),bounds.north+1,bounds.south-1);
    if(!game.aboard&&p.x>83&&p.x<95&&p.z>100&&p.z<132){p.x=oldX;p.z=oldZ;}
    if(game.physics){
      const adjusted=game.physics.resolveEntityMovement(p.x,height(p.z),p.z);
      p.x=adjusted.x;p.z=adjusted.z;
    }else if(game.blocked?.(p.x,p.z)){p.x=oldX;p.z=oldZ;}
    if(!actor.vault&&Math.abs(p.x)<90)for(const z0 of [-23,-43]){
      if((oldZ-z0)*(p.z-z0)<0&&(Math.round(p.x/3)+30)%9>=2)p.z=oldZ;
    }
    game.walked+=Math.hypot(p.x-oldX,p.z-oldZ);
    if(fire&&game.time>=next&&actor.use()){shot();next=game.time+(actor.index?.135:.35);}
  }
  game.interact=keys.KeyF&&!film.external;
  acc+=dt;
  while(acc>=.05){game.step(.05,trace);acc-=.05;}
  if(game.tick%2===0)space(game);
  for(let i=marks.length-1;i>=0;i--)if((marks[i].life-=dt)<=0)marks.splice(i,1);
  if(game.time>=burst){
    if(burst===0&&!game.side)play(engine,.36);
    play(impact,.32);burst=game.time+3+Math.random()*3;
  }
  draw(game.time);
  if(game.winner!==undefined)pause(true);
}
panel.showModal();
requestAnimationFrame(frame);
