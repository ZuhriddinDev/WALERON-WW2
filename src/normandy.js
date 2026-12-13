import {coastline} from './coast.js';
import * as T from 'three';
import {Beach,height,landing,clamp} from './beach.js';

const $=s=>document.querySelector(s);
const panel=$('dialog'),hud=$('#hud'),view=$('canvas');
const renderer=new T.WebGLRenderer({canvas:view,antialias:false});
const camera=new T.PerspectiveCamera(70,1,.06,440);
camera.rotation.order='YXZ';
function resize(){
  renderer.setPixelRatio(Math.min(devicePixelRatio,1,1500/innerWidth));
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
const ground=new T.PlaneGeometry(360,360,100,120).rotateX(-Math.PI/2);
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
const coast=batch(1100),boats=batch(50),men=batch(1800),smoke=batch(150,new T.IcosahedronGeometry(1,0));
put(coast,0x416877,0,-.55,176,650,.3,210);
for(let i=0;i<10;i++){
  const x=(i-4.5)*12,y=height(-78);
  for(const dy of [1,3.4])put(coast,0x69685e,x,y+dy,-81,9,dy===1?2:1,6);
  put(coast,0x302e29,x,y+2.4,-82,8,.9,3);
  for(const side of [-1,1])put(coast,0x817b70,x+side*4,y+2.5,-81,1,1,6);
  put(coast,0x292b26,x,y+2.35,-78,.29,.29,3.2);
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
put(coast,0x302718,0,24,-80,.18,12,.18);
put(coast,0xfac64f,2,29,-80,4,2,.2);
const environment=coastline(scene,boats,sun);
const stains=batch(1400,new T.IcosahedronGeometry(1,0));
const blood=$('#blood');
const flash=new T.PointLight(0xff9632,0,24);
scene.add(flash);
let intro=0,slow=0;
const lines=batch(96);
lines.material=new T.MeshBasicMaterial();
const v=new T.Vector3(),dir=new T.Vector3(),axis=new T.Vector3(0,0,1);
let game,yaw,pitch,fire=false,next=0,paused=true,previous=0,acc=0,burst=0;
let lastBlast,keys={},sound,impact,engine,noise;
const marks=[];
function audio(){
  if(sound)return;
  sound=new AudioContext();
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
    if(!u.hp||u.team===game.side)continue;
    v.set(u.p.x,height(u.p.z)+1,u.p.z).sub(camera.position);
    const depth=v.dot(dir);
    if(depth>0&&depth<best&&v.lengthSq()-depth*depth<(.92+depth*.006)**2){best=depth;target=u;}
  }
  play(noise,.32);
  if(target){game.hit(target,52);$('#aim').style.color='#ff6847';}
  else $('#aim').style.color='white';
}
function pause(end=false){
  paused=true;fire=false;keys={};sound?.suspend();
  if(document.pointerLockElement)document.exitPointerLock();
  $('#resume').hidden=end;
  $('#title').textContent=end?(game.winner===game.side?'G‘ALABA':'MAG‘LUBIYAT'):'TANAFFUS';
  $('#reason').textContent=end?(game.capture>=12?'Bunker egallandi':game.time>=game.seconds?'Vaqt tugadi':'Bir jamoa safdan chiqdi'):'';
  if(!panel.open)panel.showModal();
}
function resume(){
  audio();sound.resume();panel.close();paused=false;previous=performance.now();
  view.requestPointerLock?.()?.catch(()=>{});
}
for(const b of document.querySelectorAll('[data-team]'))b.onclick=()=>{
  game=new Beach(Number(b.dataset.team),Number($('select').value));
  yaw=game.side?Math.PI:0;pitch=game.side?-.13:.08;
  acc=next=burst=marks.length=0;
  intro=6;document.body.classList.add('intro');
  $('#aim').style.color='white';
  resume();
};
$('#resume').onclick=resume;
panel.oncancel=e=>e.preventDefault();
onkeydown=e=>{if(e.code==="Space"&&!paused)intro=0;keys[e.code]=true;if(e.code==='Escape'&&!paused)pause();};
onkeyup=e=>keys[e.code]=false;
onblur=()=>{if(!paused)pause();};
document.onpointerlockchange=()=>{if(!document.pointerLockElement&&!paused)pause();};
view.onmousedown=e=>{if(!paused&&e.button===0)fire=true;};
onmouseup=()=>fire=false;
onmousemove=e=>{if(!paused&&!intro){yaw-=e.movementX*.0025;pitch=clamp(pitch-e.movementY*.0025,-1.3,1.3);}};
function draw(t){
  const p=game.player.p,sea=landing(t);
  boats.position.z=sea;
  const afloat=!game.side&&t<13;
  camera.position.set(p.x,(afloat?.48:height(p.z))+1.65,p.z);
  camera.rotation.set(pitch,yaw,0);
  if(intro>0){
    const f=1-intro/6;
    camera.position.set(-36+f*49,24+Math.sin(f*Math.PI)*9,221-105*f);
    camera.lookAt(0,4,111-141*f);
  }
  environment(game,camera,t+6-intro,t);
  stains.count=men.count=0;
  for(const u of game.units){
    if(u===game.player)continue;
    const {x,z}=u.p,y=!u.team&&t<13?.45:height(z);
    const cloth=u.team?0x454f55:0x72663d;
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
    const stride=u.bot.velocity.length()>.2?Math.sin(t*10+u.id)*.22:0;
    put(men,cloth,x,y+1.04,z,.61,.78,.38);
    put(men,0xbe926e,x,y+1.55,z,.35,.34,.35);
    put(men,u.team?0x262e34:0x444a29,x,y+1.76,z,.48,.22,.46);
    for(const s of [-1,1]){
      put(men,cloth,x+s*.16,y+.37,z+stride*s,.23,.74,.24);
      put(men,cloth,x+s*.36,y+1.18,z,.19,.24,.67);
    }
    if(u.team===game.side)put(men,0x61ded9,x,y+2.12,z,.23,.13,.15);
  }
  flush(men);flush(stains);
  smoke.count=0;
  for(let i=0;i<72;i++){
    const f=(t*.16+i/9)%1,r=1+f*3;
    put(smoke,0x47413c,(i%8-3.5)*19+f*10,18+f*21,-89,r,r,r,f);
  }
  if(game.blast){
    const {x,z,start}=game.blast,age=t-start;
    if(game.blast!==lastBlast){play(impact,.55);lastBlast=game.blast;}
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
  const left=Math.ceil(game.seconds-t);
  hud.textContent='ITTIFOQ '+game.left[0]+'    •    '+Math.floor(left/60)+':'+String(left%60).padStart(2,'0')+'    •    NEMIS '+game.left[1]+'    |    HP '+game.player.hp;
  $('#task').textContent=(afloat?'Qirg‘oqqa '+Math.ceil(13-t)+' s':game.side?'Sariq bayroqni himoya qiling':'Sariq bayroq yonida 12 s ustunlik qiling')+'   •   '+Math.round(game.capture/12*100)+'%';
  renderer.render(scene,camera);
}
function frame(now){
  requestAnimationFrame(frame);
  if(paused)return;
  const elapsed=Math.max(0,(now-previous)/1000);previous=now;
  const dt=Math.min(.5,elapsed);
  if(elapsed>.047&&renderer.getPixelRatio()>.62){
    slow+=elapsed;
    if(slow>2){renderer.setPixelRatio(Math.max(.62,renderer.getPixelRatio()-.12));slow=0;}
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
  if(game.side||game.time>=13){
    const x=+!!keys.KeyD-!!keys.KeyA,z=+!!keys.KeyS-!!keys.KeyW;
    const speed=dt*(keys.ShiftLeft?8:5)/Math.max(1,Math.hypot(x,z));
    p.x=clamp(p.x+speed*(x*Math.cos(yaw)+z*Math.sin(yaw)),-70,70);
    p.z=clamp(p.z+speed*(z*Math.cos(yaw)-x*Math.sin(yaw)),-76,69);
    if(fire&&game.time>=next){shot();next=game.time+.19;}
  }
  acc+=dt;
  while(acc>=.05){game.step(.05,trace);acc-=.05;}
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
