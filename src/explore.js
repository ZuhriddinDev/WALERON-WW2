import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {model} from './lifeModels.js';
import {createWW2Soldier} from './soldierRig.js';

let ready;
export function loadParts(){
  return ready??=new GLTFLoader().loadAsync('/models/life/interact.glb').then(g=>{
    for(const node of g.scene.children){
      if(node.name==='glass')node.traverse(o=>{if(o.isMesh){
        o.material=o.material.clone();o.material.transparent=true;o.material.opacity=.45;
      }});
      parts.set(node.name,node);
    }
  }).catch(e=>{ready=null;throw e;});
}
const parts=new Map();
const themes=['Yashirin kasalxona','Tashlab ketilgan lager','Samolyot qoldiqlari','Qo‘ng‘iroq minorasi','Eski shaxta','O‘rmon kulbasi','Yerosti bekati','Radio xonasi','Uchuvchilar arxivi','Port ombori','Qorli boshpana','Maxfiy idora','Shtayner seyfi'];
const clamp=T.MathUtils.clamp;
export class Explore{
  constructor(w){
    this.w=w;this.g=w.g;this.id=w.id;this.root=w.root;this.height=w.height;
    this.pieces=[];this.rides=[];this.engines=[];this.clock=0;this.phase=0;
    this.anchor=this.g.front.half;
    this.buildCabin();this.buildRides();this.body();
    this.prompt=document.createElement('div');this.g.hud.elHud.append(this.prompt);
    this.prompt.style.cssText='position:absolute;top:17%;left:50%;transform:translateX(-50%);color:#fff1cb;padding:7px 14px;background:#13180ecc;font:600 14px system-ui;text-align:center;pointer-events:none';
    this.prompt.hidden=true;
  }
  part(key,x,y,z,rot=0,parent=this.root){
    const o=parts.has(key)?parts.get(key).clone():model(key);
    o.position.set(x,y,z);o.rotation.y=rot;parent.add(o);return o;
  }
  box(x,y,z,a,b,c,color,parent=this.root){
    const w=this.w,o=new T.Mesh(w.keep(new T.BoxGeometry(a,b,c)),w.keep(new T.MeshStandardMaterial({color})));
    parent.add(o);o.position.set(x,y,z);o.castShadow=true;return o;
  }
  piece(key,x,y,z,rot=0){
    const o=this.part(key,x,y,z,rot),g=this.g;
    const center=o.position.clone();
    let bounds=new T.Box3().setFromObject(o);
    if(key==='pine')bounds=new T.Box3(new T.Vector3(x-.3,y,z-.3),new T.Vector3(x+.3,y+6,z+.3));
    const {min,max}=bounds;
    const a={key,o,center,collider:-1,hp:key==='glass'?1:key==='hinge'?55:175};
    if(key==='glass'||key==='sill')center.y+=key==='glass'?2.1:.75;
    if(key==='hinge'){center.x+=1;center.y+=1.4;}
    if(key==='sill')max.y=y+1.5;
    if(key!=='gable')a.collider=g.wasm.addCollider(min.x,min.y,min.z,max.x,max.y,max.z,{type:'scenery',piece:a,materialType:key==='glass'?'glass':'wood'});
    this.pieces.push(a);return a;
  }
  buildCabin(){
    const w=this.w,g=this.g;
    const x=g.player.pos.x<0?17:-17,z=this.anchor+14,y=this.height(x,z);
    this.base=new T.Vector3(x,y,z);this.saved='wal_site_'+this.id;
    for(let i=-2;i<=2;i++){
      this.piece('timber',x+2*i,y,z-3);
      if(!i)this.door=this.piece('hinge',x-1,y,z+3);
      else if(Math.abs(i)===1){
        this.piece('sill',x+i*2,y,z+3);
        this.piece('glass',x+i*2,y,z+3);
      }else this.piece('timber',x+i*2,y,z+3);
    }
    for(const s of [-1,1]){
      for(let j=-1;j<=1;j++)this.piece('timber',x+s*5,y,z+2*j,Math.PI/2);
      this.piece('utility',x+s*7,y,z+4);
      this.piece('pine',x+s*9,y,z+1);
    }
    this.roof=this.piece('gable',x,y+3,z);
    this.box(x,y-.12,z,10,.24,6,0x5b4637);
    const props=['bed','cart','case','lamp','case','books','rail','radio','map','cart','bed','cabinet','radio'];
    this.part(props[this.id-1],x-3,y,z,this.id===7?Math.PI/2:0);
    this.part('table',x+1.8,y,z-1);
    this.part('paper',x+1,y+1.05,z-.7);
    this.safe=this.part('case',x+2.8,y+1,z-1.3);
    this.code=String(130+this.id*17);
    this.found=localStorage.getItem(this.saved)==='1';
    this.safe.visible=!this.found;
    if(this.id===3){
      const wreck=g.assetManager.cloneAsset('air_spitfire').object;
      wreck.position.set(x+9,y,z-4);wreck.rotation.z=.72;this.root.add(wreck);
    }
    if(this.id===4){
      for(let i=0;i<15;i++){
        const h=.23*(i+1),sx=x+8,sz=z+3-i*.6;
        this.box(sx,y+h/2,sz,2,h,.62,0x745938);w.solid(sx,y,sz,2,h,.62);
      }
      this.box(x+8,y+3.37,z-7,3,.16,3,0x624331);w.solid(x+8,y,z-7,3,3.45,3);
    }
    this.under=[1,5,7].includes(this.id);
    if(this.under){
      this.box(x,-15.2,z,12,.4,18,0x51463b);
      this.box(x,-10,z,12,.32,18,0x453e34);
      for(const sign of [-1,1]){
        for(const [a,b,c,d] of [[x+sign*6,z,.4,18],[x,z+sign*9,12,.4]]){
          this.box(a,-12.5,b,c,5,d,0x4f4b42);w.solid(a,-15,b,c,5,d);
        }
        for(let i=-1;i<=1;i++)this.part(this.id===1?'bed':this.id===5?'cart':'rail',x+sign*3,-15,z+5*i);
      }
      if(this.id===1)this.part('doctor',x,-15,z-4);
      this.part('lamp',x+2,-15,z-2);
      const lamp=new T.PointLight(0xffbf76,24,12);lamp.position.set(x,-12,z);this.root.add(lamp);
    }
    let destroyed=[];
    try{destroyed=JSON.parse(localStorage.getItem(this.saved+'_parts')||'[]');}catch{}
    this.restoring=true;
    for(const [i,a] of this.pieces.entries())if(Array.isArray(destroyed)&&destroyed.includes(i))this.break(a,999);
    this.restoring=false;
  }
  break(a,damage){
    if(!a||a.gone)return;
    a.hp-=damage;if(a.hp>0)return;
    a.gone=true;this.g.wasm.setColliderActive(a.collider,false);
    if(['utility','pine','gable'].includes(a.key))a.fall=.001;
    else a.o.visible=false;
    if(!this.restoring){
      this.w.d.collapse(a.center);
      if(a.key==='glass')this.g.audio._noiseBurst(.26,'highpass',2880,1.2,.2);
      if(a.key==='timber'&&this.pieces.filter(v=>v.gone&&v.key==='timber').length>=3)this.break(this.roof,999);
      localStorage.setItem(this.saved+'_parts',JSON.stringify(this.pieces.flatMap((v,i)=>v.gone?[i]:[])));
    }
  }
  blast(center,radius){
    for(const a of this.pieces)if(a.center.distanceTo(center)<radius)this.break(a,999);
    if(center.y>this.height(center.x,center.z)+4||radius<4)return;
    const map=this.g.mapBuilder;
    for(const tree of map.forest){
      if(tree.down||tree.base.distanceToSquared(center)>radius*radius)continue;
      tree.down=true;
      for(const id of tree.colliders)this.g.wasm.setColliderActive(id,false);
      const origin=new T.Matrix4();
      tree.mesh.getMatrixAt(tree.i,origin);
      const axis=new T.Vector3(tree.base.z-center.z,0,center.x-tree.base.x);
      if(!axis.lengthSq())axis.x=1;
      (this.falling??=[]).push({tree,origin,axis:axis.normalize(),matrix:new T.Matrix4(),time:0});
    }
    if(this.blasts>=24||center.z>this.anchor||Math.abs(center.z)>this.anchor-6)return;
    if((this.id===4&&Math.abs(center.z)<30)||(this.id===13&&center.z<0)||center.distanceTo(this.base)<7)return;
    const r=clamp(radius*.46,3,7),x=center.x,z=center.z;
    this.blasts=(this.blasts||0)+1;
    map.dynamicHoles.push({x,z,r});
    const geo=map.terrainMesh.geometry,p=geo.attributes.position,colors=geo.attributes.color;
    for(let i=0;i<p.count;i++){
      const d=((x-p.getX(i))**2+(z-p.getZ(i))**2)/(r*r);
      if(d>=1)continue;
      p.setY(i,map.getTerrainHeight(p.getX(i),p.getZ(i)));
      colors.setXYZ(i,.115,.073,.042);
    }
    p.needsUpdate=colors.needsUpdate=true;
  }
  buildRides(){
    const g=this.g,w=this.w,p=g.player.pos;
    for(const o of this.root.children.filter(o=>['ambulance','bike','motorbike'].includes(o.name))){
      this.rides.push({kind:o.name,o});
    }
    const truck=g.assetManager.cloneAsset('map_opel_blitz').object;
    truck.position.set(p.x+13,this.height(p.x+13,p.z-8),p.z-8);this.root.add(truck);
    this.rides.push({kind:'truck',o:truck});
    for(const v of this.rides){
      v.wheels=[];v.passengers=[];
      const large=['truck','ambulance'].includes(v.kind);
      for(const s of [-1,1]){
        const wheel=new T.Group();wheel.position.set(large?1.22:.08,large ? .52:.4,large?(s<0?-2.85:1.3):s*.72);v.o.add(wheel);
        for(let i=0;i<3;i++){
          const spoke=this.box(0,0,0,.026,.65,.035,0xb0a287,wheel);spoke.rotation.x=i*Math.PI/3;
        }
        v.wheels.push(wheel);
      }
      if(large){
        v.door=this.box(-1.15,1.48,-2.2,.085,1.1,1.18,0x646746,v.o);
        v.window=this.box(-1.18,2,-2.2,.04,.42,1,0x84a9ad,v.o);
      }
      v.lamp=new T.SpotLight(0xffe9a8,0,24,.58,.5);
      v.lamp.position.set(0,1,large?-4:-1);
      v.lamp.target.position.set(0,.15,-10);v.o.add(v.lamp,v.lamp.target);
    }
    if(this.id===4||this.id===10){
      const z=this.id===4?18:-70;
      const boat=this.part('boat',-14,-1.44,z);this.rides.push({kind:'boat',o:boat,wheels:[],passengers:[]});
    }
    if(w.story.train){
      const train=w.story.train;
      for(const o of [...train.children])if(o.name==='wagon')o.removeFromParent();
      for(let i=1;i<=4;i++){
        const o=this.part('coach',0,0,i*8.4,0,train);this.rides.push({kind:'coach',o});
      }
    }
    if(this.id===10){
      const ship=g.vehicles.ships[1];
      if(ship){
        const deck=new T.Group();this.root.add(deck);deck.position.set(58,7,-152);
        this.box(0,-.2,0,48,.4,11,0x524c42,deck);
        for(const s of [-1,1]){
          this.box(0,1.5,s*3,19,3,.18,0x465456,deck);
          this.box(0,3,0,19,.18,6,0x5d655f,deck);
          this.part('bed',s*4,0,1.6,0,deck);
        }
        this.rides.push({kind:'ship',o:deck});
      }
    }
  }
  body(){
    this.rig=createWW2Soldier('allied');
    this.root.add(this.rig.root);
    const shadow=this.w.keep(new T.MeshBasicMaterial({colorWrite:false,depthWrite:false}));
    this.rig.torso.traverse(o=>{if(o.isMesh){o.material=shadow;o.castShadow=true;}});
    this.specks=[];
    for(const arm of [this.g.weapons.leftArm,this.g.weapons.rightArm]){
      const sleeve=arm.children[0];
      for(let i=0;i<9;i++){
        const dot=this.box(.035*Math.cos(i*1.8),-.17+i*.04,.035*Math.sin(i*1.8),.013,.015,.015,this.id===11?0xe4edf1:0x553826,sleeve);
        this.specks.push(dot);
      }
    }
  }
  input(code){
    const g=this.g,p=g.player.pos;
    if(g.player.dead||g.controlMode!=='FOOT')return false;
    if(code==='KeyZ'&&!this.ride){this.prone=!this.prone;g.player.crouching=this.prone;return true;}
    if(code==='KeyC')this.prone=false;
    if(code==='Space'&&!this.ride&&g.player.grounded){
      if(this.prone){this.prone=false;return false;}
      const dx=-Math.sin(g.player.yaw),dz=-Math.cos(g.player.yaw);
      const low=g.wasm.raycastWorld(p.x,p.y+.62,p.z,dx,0,dz,1.75);
      if(low&&!g.wasm.raycastWorld(p.x,p.y+1.54,p.z,dx,0,dz,2.5)){
        const x=p.x+dx*2.6,z=p.z+dz*2.6,y=this.height(x,z);
        const land=g.wasm.resolveEntityMovement(x,y+.05,z,.46,1.75);
        if(Math.hypot(x-land.x,z-land.z)<.08&&Math.abs(y-p.y)<1){
          this.vault={a:p.clone(),b:new T.Vector3(x,y,z),t:0};this.reach=1;
          return true;
        }
      }
    }
    if(code!=='KeyX')return false;
    if(this.ride){this.exit();return true;}
    if(this.below){
      p.copy(this.base);this.below=false;g.player.velY=0;return true;
    }
    if(this.near){
      const v=this.ride=this.near;
      this.entering=.48;this.start=p.clone();this.cabin=new T.Vector3();
      this.prone=false;this.speed=0;g.weapons.setVisible(false);
      if(v.lamp)v.lamp.intensity=44;
      if(v.kind==='coach')v.o.getWorldPosition(p);
      if(v.kind==='ship'){this.cabin.x=-17;this.cabin.z=4;}
      if(['truck','ambulance'].includes(v.kind)){
        for(const a of g.soldiers.allies){
          if(a.dead||a.vehicle||a.mannedEmplacement||a.airborne||a.position.distanceTo(p)>20||v.passengers.length>=4)continue;
          if(a.wounded||a.waiting||a.patient||a.carrier||v.kind==='ambulance'&&a.hp>=a.maxHp)continue;
          a.transit=true;a.group.visible=false;v.passengers.push(a);
        }
        g.hud.showRadio('HQ','Yo‘lovchilar • '+v.passengers.length,3);
      }
      return true;
    }
    if(!this.door.gone&&p.distanceTo(this.door.center)<3.2){
      this.open=!this.open;this.reach=1;g.wasm.setColliderActive(this.door.collider,!this.open);g.audio.playBoltCycle();return true;
    }
    if(p.distanceTo(this.base)<3.4){
      if(!this.found){
        if(!this.clue){this.clue=true;g.hud.showRadio('ARXIV','Seyf • 130 ga har bir bob uchun 17 qo‘shing. [X]',5);}
        else{
          const answer=window.prompt('Seyf • 130 + 17 × '+this.id+' = ?');
          if(answer===this.code){
            localStorage.setItem(this.saved,'1');this.safe.visible=false;this.found=true;
            localStorage.setItem('waleron_intel_'+this.id,'1');g.hud.showRadio('HQ','Maxfiy papka topildi',4);
          }
          g.keys={};g._requestPointerLock();
        }
      }else if(this.under){p.copy(this.base);p.y=-15;this.below=true;g.player.velY=0;}
      return true;
    }
    return false;
  }
  exit(){
    const v=this.ride,g=this.g,p=g.player.pos;
    if(!v)return;
    if(v.lamp)v.lamp.intensity=0;
    if(v.kind==='ship')p.set(52,0,-61);
    else if(v.kind==='boat')p.z=this.id===4?(p.z<0?-28:28):-64;
    else if(v.kind==='coach')p.z+=3;
    else p.x+=2.6;
    p.y=this.height(p.x,p.z);g.player.velY=0;
    for(const [i,a] of v.passengers?.entries()||[]){
      a.transit=false;a.group.visible=true;a.position.copy(p);a.position.z+=i*1.4;
      if(v.kind==='ambulance')a.hp=a.maxHp;
    }
    if(v.passengers)v.passengers.length=0;
    this.ride=null;this.reach=1;g.weapons.setVisible(true);
  }
  drive(dt){
    const g=this.g,p=g.player.pos,v=this.ride;
    if(!v||g.player.dead)return null;
    const move=Number(!!g.keys.KeyW)-Number(!!g.keys.KeyS),side=Number(!!g.keys.KeyD)-Number(!!g.keys.KeyA);
    const pos=v.o.position;
    if(v.kind==='coach'||v.kind==='ship'){
      if(v.kind==='coach'&&Math.abs(pos.z+this.w.story.train.position.x)>141){this.exit();return null;}
      const local=this.cabin,ship=v.kind==='ship';
      const dir=new T.Vector3(side,0,-move).applyAxisAngle(new T.Vector3(0,1,0),g.player.yaw-(ship?0:Math.PI/2));
      local.addScaledVector(dir,dt*3.6);
      local.x=clamp(local.x,ship?-22:-1.05,ship?22:1.05);
      const last=local.z-dir.z*dt*3.6;
      local.z=clamp(local.z,ship?-5:-3.65,ship?5:3.65);
      if(ship&&Math.abs(local.x)<9.6&&(Math.abs(last)-3)*(Math.abs(local.z)-3)<0)local.z=last;
      p.copy(local);p.y=ship?0:.61;v.o.localToWorld(p);
    }else{
      v.o.rotation.y-=side*dt*1.62;
      this.speed=T.MathUtils.damp(this.speed,move*(v.kind==='bike'?7:12),3,dt);
      const dx=-Math.sin(v.o.rotation.y),dz=-Math.cos(v.o.rotation.y),d=dt*this.speed;
      const x=pos.x+dx*d,z=pos.z+dz*d,half=g.front.half-10;
      if(v.kind==='boat'){
        pos.x=clamp(x,-half,half);
        pos.z=clamp(z,this.id===4?-23:-half,this.id===4?23:-68);
        pos.y=-1.34+.1*Math.sin(this.clock*2);
      }else{
        const y=this.height(x,z),col=g.wasm.resolveEntityMovement(x,y+.1,z,.63,1.55);
        if(y>-1.4&&Math.abs(y-pos.y)<.78)pos.set(col.x,y,col.z);
      }
      for(const wheel of v.wheels)wheel.rotation.x-=d*2;
      p.copy(pos);
      for(const a of v.passengers)a.position.copy(p);
      if(this.entering>0)p.lerp(this.start,this.entering/.48);
    }
    this.entering=Math.max(0,this.entering-dt);
    const third=v.kind!=='ship'&&v.kind!=='coach';
    g.yawObject.position.copy(p);
    if(third)g.yawObject.position.add(new T.Vector3(6*Math.sin(g.player.yaw),3.2,6*Math.cos(g.player.yaw)));
    else g.yawObject.position.y+=1.55;
    g.yawObject.rotation.y=g.player.yaw;g.pitchObject.rotation.x=g.player.pitch-(third ? .32:0);
    return {horizSpeed:0,sprinting:false};
  }
  update(dt){
    for(let i=(this.falling?.length||0)-1;i>=0;i--){
      const a=this.falling[i],{mesh,base,i:index}=a.tree;
      a.time=Math.min(1,a.time+dt*.8);
      a.matrix.makeRotationAxis(a.axis,1.53*a.time*a.time).multiply(a.origin).setPosition(base);
      mesh.setMatrixAt(index,a.matrix);
      mesh.instanceMatrix.needsUpdate=true;
      if(a.time===1)this.falling.splice(i,1);
    }
    const g=this.g,p=g.player.pos;
    this.clock+=dt;this.near=null;
    let best=4;
    for(const v of this.rides){
      if(v.door){
        const t=v===this.ride&&this.entering>0?Math.sin(this.entering/.48*Math.PI):0;
        v.door.rotation.y=t;v.door.position.x=-1.15-.5*t;
        v.window.position.y=2-(v===this.ride ? .36:0);v.window.position.x=v.door.position.x-.03;
      }
      const q=v.o.getWorldPosition(new T.Vector3());
      if(v.kind==='ship')q.set(52,0,-61);
      const dist=q.distanceTo(p);
      if(dist<best){this.near=v;best=dist;}
    }
    const msg=this.ride||this.below?'[X] Chiqish':this.near?'[X] '+this.near.kind:
      !this.door.gone&&p.distanceTo(this.door.center)<3.2?'[X] Eshik':
      p.distanceTo(this.base)<3.4?themes[this.id-1]+(this.found?(this.under?'  [X] Pastga':' ✓'):'  [X] Seyf'):'';
    this.prompt.hidden=!msg||g.controlMode!=='FOOT'||g.player.dead;
    if(this.prompt.textContent!==msg)this.prompt.textContent=msg;
    this.door.o.rotation.y=T.MathUtils.damp(this.door.o.rotation.y,this.open?1.56:0,8,dt);
    for(const a of this.pieces)if(a.fall){
      a.fall=Math.min(1,a.fall+dt);
      if(a===this.roof){a.o.position.y=this.base.y+3-4*a.fall**2;a.o.rotation.z=a.fall*.68;}
      else a.o.rotation.z=1.56*a.fall**2;
      if(a.fall===1)a.fall=0;
    }
    const r=this.rig;
    r.root.visible=!g.player.dead&&!this.ride&&g.controlMode==='FOOT'&&!this.w.d.shot;
    if(!r.root.visible)return;
    const speed=this.prev?Math.min(9,p.distanceTo(this.prev)/Math.max(.001,dt)):0;
    (this.prev??=new T.Vector3()).copy(p);
    this.phase+=speed*dt*2.28;
    r.root.position.copy(p);r.root.rotation.y=g.player.yaw+Math.PI;
    r.hips.position.y=this.prone ? .23:g.player.crouching ? .57:.9;
    r.hips.rotation.x=this.prone?1.45:0;
    for(const s of [-1,1]){
      const hip=s<0?r.leftHipPivot:r.rightHipPivot,knee=s<0?r.leftKneePivot:r.rightKneePivot;
      hip.rotation.x=(g.player.crouching?-.69:0)+Math.sin(this.phase)*s*.63*Math.min(1,speed/5)-(this.vault?.t||0);
      knee.rotation.x=(g.player.crouching?1.26:0)+Math.max(0,Math.cos(this.phase)*s)*Math.min(1,speed/6);
    }
    this.reach=Math.max(0,(this.reach||0)-dt*2.4);
    this.idle=speed<.15?(this.idle||0)+dt:0;
    const clock=this.w.d.clock,wet=this.w.d.weather==='rain',cold=this.w.d.weather==='snow';
    const wipe=wet?Math.sin(Math.min(1,clock%16)*Math.PI):0;
    const rub=cold&&this.idle>3?.21+.08*Math.sin(clock*17):0;
    const adjust=this.idle>9?.26*Math.sin(Math.min(1,this.idle%10)*Math.PI):0;
    g.weapons.leftArm.rotation.x=Math.sin(this.reach*Math.PI)*.72+(g.weapons.isAds?0:wipe*.93+rub+adjust);
    this.exertion=T.MathUtils.clamp((this.exertion||0)+dt*(speed>6?.24:-.11),0,1);
    if(this.exertion>.55&&clock>(this.breathAt||0)){
      g.audio._noiseBurst(.43,'bandpass',630,.6,.046*this.exertion);
      this.breathAt=clock+1.22;
    }
    for(const a of this.specks)a.visible=this.w.d.weather!=='ash'||this.prone;
    if(this.vault){
      const v=this.vault;v.t=Math.min(1,v.t+dt*1.85);
      p.lerpVectors(v.a,v.b,v.t);p.y+=Math.sin(v.t*Math.PI)*1.56;
      g.player.velY=0;if(v.t===1)this.vault=null;
    }
  }
  dispose(){this.prompt.remove();for(const a of this.specks)a.removeFromParent();}
}
