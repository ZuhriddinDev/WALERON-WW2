import {LivingWorld} from './livingWorld.js';
import {reunion,rescue} from './chronicle.js';
import * as THREE from 'three';

export class BattleDirector {
  constructor(g){
    this.g=g;
    this.tasks=[];
    this.clock=0;
    this.next=12;
    this.bag=[];
    this.assets=new THREE.Group();
    g.mapBuilder.mapGroup.add(this.assets);
    this.chute=new THREE.SphereGeometry(2.4,10,4,0,Math.PI*2,0,Math.PI/2);
    this.cloth=new THREE.MeshStandardMaterial({color:0xb7ac83,flatShading:true,side:THREE.DoubleSide});
    const cords=[];
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      cords.push(Math.sin(a)*2.4,0,Math.cos(a)*2.4,0,-1.15,0);
    }
    this.lines=new THREE.BufferGeometry();
    this.lines.setAttribute('position',new THREE.Float32BufferAttribute(cords,3));
    this.thread=new THREE.LineBasicMaterial({color:0x43372b});
    this.brick=new THREE.BoxGeometry(.72,.44,.58);
    this.dust=new THREE.MeshStandardMaterial({color:0x875444,flatShading:true});
    this.weather=g.currentChapter.weather;
    this.fog=g.scene.fog.density;
    this.world=new LivingWorld(this);
    if(!g.link)this.startShot('arrival');
    g.soldiers.radio=(msg)=>{
      if(this.clock<this.quietUntil)return;
      this.radio('FUNK 01',msg);
      this.replyAt=this.clock+4.2;
    };
  }

  radio(name,msg){
    if(this.clock<this.quietUntil)return;
    this.quietUntil=this.clock+4;
    this.g.audio.playRadioBeep();
    this.g.hud.showRadio(name,msg,4);
  }

  model(key){
    const obj=this.g.assetManager.cloneAsset(key).object;
    this.assets.add(obj);
    return obj;
  }

  cutaway(title,target,seconds=3.1){
    const g=this.g;
    if(this.shot||g.player.dead||g.controlMode!=='FOOT'||!g.front.map.hidden)return;
    this.startShot('scene');
    this.bars.textContent=title+'   ·   SPACE';
    this.shotTarget=target;
    this.duration=seconds;
  }

  startShot(kind){
    const g=this.g;
    this.shot=kind;
    this.time=0;
    this.focus=g.player.pos.clone();
    this.truck=kind==='scene'?null:this.model('map_opel_blitz');
    if(this.truck)this.truck.rotation.y=Math.PI;
    g.weapons.isFiringHeld=g.weapons.isAds=false;
    g.weapons.setVisible(false);
    g.hud.setScopeVisible(false);
    this.bars=document.createElement('div');
    this.bars.style.cssText='position:fixed;inset:0;pointer-events:none;border-block:7vh solid #090b0b;z-index:90;color:#f5dfae;text-align:center;letter-spacing:3px;font:bold 14px sans-serif;padding:10px';
    this.bars.textContent='CH. '+String(g.currentChapter.id).padStart(2,'0')+'    /    '+g.i18n.pick(g.currentChapter.title)+'    ·    SPACE';
    g.hud.elHud.append(this.bars);
    if(kind==='arrival'){
      g.hud.showRadio('KOMANDIR',g.front.stage ? g.front.label : g.i18n.pick(g.currentChapter.radioIntro),7);
      this.event('flight');
    }
  }

  endShot(){
    const g=this.g, ending=this.shot==='departure';
    this.bars?.remove();
    this.truck?.removeFromParent();
    this.shot=null;this.shotTarget=null;
    g.weapons.isFiringHeld=false;
    g.camera.fov=g.weapons.baseFov;
    g.camera.updateProjectionMatrix();
    g.keys.Space=false;
    if(ending)g._finishChapter();
    else{
      g.weapons.setVisible(true);
      g.hud.revealObjectiveFor(6);
    }
  }

  film(dt){
    const g=this.g,p=this.focus,incoming=this.shot==='arrival';
    if(this.shot==='scene'){
      this.time+=dt;
      const r=Math.min(1,this.time/this.duration);
      const at=this.shotTarget();
      const eye=g.yawObject.position;
      eye.set(at.x+10-5*r,at.y+5+2*r,at.z+15-3*r);
      eye.y=Math.max(eye.y,g.mapBuilder.getTerrainHeight(eye.x,eye.z)+2);
      const dx=at.x-eye.x,dz=at.z-eye.z;
      g.yawObject.rotation.y=Math.atan2(-dx,-dz);
      g.pitchObject.rotation.x=Math.atan2(at.y-eye.y,Math.hypot(dx,dz));
      g.camera.fov=62-6*r;g.camera.updateProjectionMatrix();
      this.animate(dt);
      if(r>=1)this.endShot();
      return;
    }
    const prev=this.time;
    this.time+=dt;
    const t=Math.min(1,this.time/(incoming?6:4));
    const ease=t*t*(3-2*t);
    const z=p.z+(incoming?8-14*ease:-6-14*ease);
    this.truck.position.set(p.x,g.mapBuilder.getTerrainHeight(p.x,z),z);
    const eye=g.yawObject.position;
    eye.set(p.x+(incoming?8-6*ease:3+9*ease),p.y+(incoming?4-2*ease:3+9*ease),p.z+8);
    const dx=p.x-eye.x,dz=z-6-eye.z;
    g.yawObject.rotation.y=Math.atan2(-dx,-dz);
    g.pitchObject.rotation.x=Math.atan2(p.y+1.4-eye.y,Math.hypot(dx,dz));
    g.camera.fov=58+8*ease;g.camera.updateProjectionMatrix();
    if(incoming){
      for(const at of [1.1,2.7,4.3])if(prev<at&&this.time>=at){
        const x=p.x+Math.sin(at*3)*16,bz=p.z-52-at*7;
        g.vfx.spawnExplosion(new THREE.Vector3(x,g.mapBuilder.getTerrainHeight(x,bz),bz),9);
        g.audio.playExplosion(.65,65);
      }
    }
    this.animate(dt);
    g.mapBuilder.updateDynamicProps(dt,p);
    if(t>=1)this.endShot();
  }

  event(type){
    const g=this.g,p=g.player.pos.clone(),h=(x,z)=>g.mapBuilder.getTerrainHeight(x,z);
    const sign=Math.random()<.5?-1:1;
    const z=Math.max(-g.currentChapter.mapSize/2+35,p.z-35);
    const x=THREE.MathUtils.clamp(p.x+sign*13,-125,125);
    if(type==='flight'){
      for(let i=0;i<3;i++){
        const obj=this.model('air_spitfire');
        obj.rotation.y=-sign*Math.PI/2;
        this.tasks.push({obj,duration:8,step:t=>obj.position.set(p.x+sign*(t*300-150-i*9),31+i*5,z-i*12)});
      }
    }else if(type==='drop'){
      this.radio('HQ','Desant yetib kelyapti!');
      for(let i=0;i<3;i++){
        const u=g.soldiers.spawnSquadmate({x:x+i*4,z,squadIndex:i+3,getTerrainHeight:h});
        if(!u)continue;
        u.airborne=true;
        const obj=new THREE.Mesh(this.chute,this.cloth);
        obj.add(new THREE.LineSegments(this.lines,this.thread));
        this.assets.add(obj);
        const base=u.position.clone();
        this.tasks.push({obj,duration:9+i,step:t=>{
          u.position.set(base.x+5*Math.sin(t*Math.PI),base.y+35*(1-t),base.z);
          obj.position.copy(u.position);obj.position.y+=2.3;
          if(t===1)u.airborne=false;
        }});
      }
    }else if(type==='convoy'){
      this.radio('HQ','Transport kolonnasi yaqinlashmoqda.');
      for(let i=0;i<3;i++){
        const obj=this.model('map_opel_blitz');
        obj.rotation.y=Math.PI;
        this.tasks.push({obj,duration:21,step:t=>{
          const a=p.z+40+i*10-137*t;
          obj.position.set(1.5,h(1.5,a),a);
        }});
      }
    }else if(type==='rescue'){
      const u=g.soldiers.spawnSquadmate({x,z,squadIndex:6,getTerrainHeight:h});
      if(!u)return;
      u.wounded=true;u.hp=12;
      this.rescue=u;
      this.radio('HQ','Yarador askarga yordam kerak!  [H]');
      this.note=document.createElement('div');
      this.note.style.cssText='position:absolute;left:50%;bottom:17%;transform:translateX(-50%);background:#151d18dd;color:#ffe5ab;padding:8px 15px;font:bold 14px sans-serif';
      g.hud.elHud.append(this.note);
    }else if(type==='collapse'){
      const walls=g.mapBuilder.cover.filter(c=>!c.broken&&c.structure&&!c.landmark);
      walls.sort((a,b)=>a.pos.distanceToSquared(p)-b.pos.distanceToSquared(p));
      const wall=walls.find(c=>c.pos.distanceTo(p)>18);
      if(wall){
        g.triggerExplosion(wall.pos.clone(),8,1,'event');
        g.mapBuilder.addBattlefieldFire(wall.pos.x,wall.pos.z);
      }
    }
  }

  collapse(pos){
    if(this.tasks.length>36)return;
    for(let i=0;i<5;i++){
      const obj=new THREE.Mesh(this.brick,this.dust);
      this.assets.add(obj);
      const x=Math.random()*7-3.5,z=Math.random()*7-3.5;
      const base=this.g.mapBuilder.getTerrainHeight(pos.x+x,pos.z+z);
      this.tasks.push({obj,duration:1.7,step:t=>{
        obj.position.set(pos.x+t*x,Math.max(base+.17,pos.y+6*t-18*t*t),pos.z+t*z);
        obj.rotation.set(5*t,i*3*t,9*t);
        obj.scale.setScalar(Math.min(1,(1-t)*4));
      }});
    }
  }

  animate(dt){
    for(let i=this.tasks.length-1;i>=0;i--){
      const task=this.tasks[i];
      task.age=(task.age||0)+dt;
      task.step(Math.min(1,task.age/task.duration));
      if(task.age>=task.duration){task.obj.removeFromParent();this.tasks.splice(i,1);}
    }
  }

  update(dt){
    const g=this.g;
    this.clock+=dt;
    this.world.update(dt);
    if(!this.reunited)reunion(this);
    if(this.reunited)for(const u of g.soldiers.allies)u.serviceId??=this.nextServiceId++;
    if(this.clock>10&&this.greeting){this.radio(...this.greeting);this.greeting=null;}
    if(this.clock>=this.replyAt){
      this.radio('FUNK 02','Qabul qildim. Aloqada qoling.');
      this.replyAt=undefined;
    }
    this.animate(dt);
    if(this.clock>=this.next && g.mission.bunkerStage!=='ESCAPE'){
      if(!this.bag.length)this.bag=['flight','convoy','drop','flight','collapse','rescue'];
      const type=this.bag.splice(Math.floor(Math.random()*this.bag.length),1)[0];
      if(type==='rescue'&&this.rescue || type==='drop'&&g.soldiers.allies.filter(a=>!a.dead).length>18)this.event('flight');
      else this.event(type);
      this.next=this.clock+20+Math.random()*16;
    }
    const u=this.rescue;
    if(u){
      const p=g.player.pos,d=p.distanceTo(u.position);
      const a=Math.atan2(u.position.x-p.x,p.z-u.position.z)+g.player.yaw;
      this.note.textContent='✚  [H]  '+Math.ceil(d)+' m   '+['↑','↗','→','↘','↓','↙','←','↖'][(Math.round(a*4/Math.PI)%8+8)%8];
      if(u.dead||d<4&&g.keys.KeyH){
        if(!u.dead){
          rescue(g,u);
          u.wounded=false;u.hp=u.maxHp;u.advanceZ=u.position.z;
          g.player.hp=Math.min(100,g.player.hp+25);
          this.radio('HQ','Askar safga qaytdi.');
        }
        this.note.remove();this.rescue=null;
      }
    }
  }

  dispose(){
    this.world.dispose();
    this.bars?.remove();this.note?.remove();
    this.assets.removeFromParent();
    this.chute.dispose();this.cloth.dispose();
    this.lines.dispose();this.thread.dispose();this.brick.dispose();this.dust.dispose();
  }
}
