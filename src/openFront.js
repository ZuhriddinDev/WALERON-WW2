import * as THREE from 'three';
import {landmarks, EXTRA_LENGTH} from './frontSectors.js';

// A station delegates to the chapter's existing hold interaction.
const station=['station'];
const plans={
  1:[station,['exit',-42,68,'Mashg‘ulot tugadi! Evakuatsiya mashinasiga yetib boring','Reach the evacuation truck','Доберитесь до машины']],
  2:[['hold',-7,53,'Aloqani himoya qiling','Defend the line','Удерживайте линию',55],station],
  3:[['rescue',-39,27,'Aloqachiga yordam bering [H]','Aid the radio operator [H]','Помогите радисту [H]'],['evac',-42,24,'Oilalarni olib chiqing [H]','Evacuate families [H]','Эвакуация семей [H]'],['exit',64,-65,'Aloqachining xabarini sharqqa yetkazing','Deliver the report east','Доставьте донесение на восток']],
  4:[['cross',0,-29,'Ko‘prikdan narigi qirg‘oqqa o‘ting','Cross the bridge','Перейдите мост'],station],
  5:[['armor',0,0,'Zirhli kolonnani to‘xtating','Stop the armored column','Остановите колонну'],station],
  6:[['search',-34,56,'Adashgan guruhni toping [H]','Find the missing squad [H]','Найдите группу [H]'],['watch',0,-78,'Radarni uzoqdan kuzating [RMB]','Observe radar from afar [RMB]','Наблюдайте за радаром [ПКМ]',4],station],
  7:[['rail',0,48,'Poyezdga chiqing [X] yoki bekatda hujjatni oling [H]','Board [X] or collect papers at the station [H]','Поезд [X] или документы [H]'],station,['escape',76,-23,'Ombordan sharqiy yo‘lga chekining','Escape to the east track','Отходите к восточному пути']],
  8:[['signal',-45,8,'G‘arbiy yonbag‘irdan yordam chaqiring [H]','Call support on the west slope [H]','Вызовите поддержку на западе [H]'],station],
  9:[['signal',48,24,'Uchish yo‘lagidan signal bering [H]','Signal from the runway [H]','Подайте сигнал с полосы [H]'],station,['escape',-72,40,'G‘arbdagi evakuatsiya joyiga boring','Evacuate west','Эвакуация на западе']],
  10:[['evac',-37,-58,'Dengizchilarni qutqaring [H]','Rescue sailors [H]','Спасите моряков [H]'],station,['exit',-76,94,'Portdan chiqib, shimolga qayting','Withdraw from the docks','Покиньте порт']],
  11:[['rescue',46,32,'Qorda qolgan askarni qutqaring [H]','Rescue the soldier [H]','Спасите солдата [H]'],['hold',45,32,'Yordam kelguncha mudofaani saqlang','Defend until relief arrives','Дождитесь подкрепления',65]],
  12:[['fork',62,-22,'Sharq yoki g‘arb yo‘lini tanlang [M]','Choose east or west [M]','Выберите восток или запад [M]'],station],
  13:[['boss',0,-88,'Shtaynerni toping va yenging','Defeat Shtayner','Победите Штайнера'],station],
};

import {rescue} from './chronicle.js';
export class FrontSectors {
  constructor(g,objective){
    this.game=g;
    this.id=g.currentChapter.id;
    this.plan=plans[this.id];
    this.key=g.link?'wal_room_'+g.link.code+'_'+this.id:'waleron_story_v2_'+this.id;
    this.phaseKey=this.key+'_position';
    this.half=g.currentChapter.mapSize/2;
    this.height=(x,z)=>g.mapBuilder.getTerrainHeight(x,z);
    this.objective=objective.clone();
    const [,sx]=landmarks[this.id];
    let saved=Number(localStorage.getItem(this.key));
    if((this.id===6||this.id===7)&&!localStorage.getItem(this.key+'_v3')){
      if(saved===1){saved++;localStorage.setItem(this.key,String(saved));}
      localStorage.setItem(this.key+'_v3','1');
    }
    this.stage=Number.isInteger(saved)&&this.plan[saved]?saved:0;
    const [x,z]=(localStorage.getItem(this.phaseKey)||'').split(',').map(Number);
    const start=this.stage&&Math.abs(x)<this.half-8&&z>8-this.half&&z<this.half+EXTRA_LENGTH-8
      ? this.point(x,z):this.point(sx,this.half+41);
    g.player.pos.copy(start);
    this.trail=[start.clone()];
    g.soldiers.allies.forEach((a,i)=>{
      const p=this.point(start.x+(i%4-1.5)*5,start.z-3-Math.floor(i/4)*4);
      a.advanceZ=p.z;a.position.copy(p);
    });
    if(!this.stage&&[4,5,9,10].includes(this.id)){
      g.vehicles.spawnVehicle({assetKey:this.id===5?'veh_m4_sherman':'veh_willys_lp',
        x:start.x+6,z:start.z-5,faction:'allied',combatActive:true,getTerrainHeight:this.height});
    }
    this.reserves=[];
    for(const args of g.mapBuilder.finalWave){
      if(this.id===1 || (this.stage&&args.isBoss))continue;
      // Keep distant defenders out of the opening fight until their district is reached.
      if(!args.emplacement&&!args.isBoss&&args.z<5&&start.z-args.z>115){
        this.reserves.push(args);
        continue;
      }
      const u=g.soldiers.spawnEnemy(args);
      if(u&&args.emplacement&&!args.emplacement.operator){
        u.mannedEmplacement=args.emplacement;args.emplacement.operator=u;
      }
    }
    if(this.id!==1)g.soldiers.staffChapter(this.height);
    this.map=document.createElement('canvas');
    this.map.width=760;this.map.height=680;
    this.map.style.cssText='position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);width:min(90vw,88vh,760px);z-index:500;pointer-events:none;border:1px solid #dabc74';
    this.map.hidden=true;g.hud.elHud.append(this.map);
    this.enter();
  }

  point(x,z){
    const p=this.game.wasm.resolveEntityMovement(x,this.height(x,z)+.1,z,.46,1.75);
    return new THREE.Vector3(p.x,this.height(p.x,p.z),p.z);
  }

  enter(){
    const g=this.game,[kind,x,z,UZ,EN,RU,duration]=this.plan[this.stage];
    this.kind=kind;
    this.title=UZ?g.i18n.pick({UZ,EN,RU}):g.i18n.pick(g.currentChapter.objectiveText);
    if(kind==='watch')this.title+='  15-95 m';
    if(kind==='hold')this.title+='  <24 m';
    this.remaining=duration||0;
    this.waves=0;
    this.alt=kind==='fork'?this.point(-x,z):null;
    this.target=kind==='station'||kind==='watch'?this.objective.clone():this.point(x,z);
    if(kind==='rescue'){
      this.patient=g.soldiers.spawnSquadmate({x:this.target.x,z:this.target.z,squadIndex:6,getTerrainHeight:this.height});
      if(this.patient)this.patient.wounded=true;
    }
    if(kind==='escape')this.fuse=9;
    for(const item of g.mapBuilder.interactables){
      if(item.type==='mission_action'||item.type==='plant_bunker_bomb'){
        item.used=this.plan.slice(0,this.stage).includes(station);
        if(item.beaconMesh)item.beaconMesh.visible=!this.locked;
        this.stationPos=item.pos;
        if(kind==='station')this.target.copy(item.pos);
        if(kind==='station'&&this.id!==1&&!g.currentChapter.isFinaleBunker)this.title=g.i18n.pick(item.customLabels||g.currentChapter.objectiveText);
      }
    }
    g.mission.waypoint.copy(this.target);
    g.hud.revealObjectiveFor(6);
  }

  get locked(){return this.kind!=='station';}
  get label(){return this.title+(this.remaining>0?'   '+Math.ceil(this.remaining)+' s':'')+(this.fuse>0?'   '+Math.ceil(this.fuse)+' s':'');}

  advance(){
    const g=this.game;
    if(this.finished)return;
    if(this.stage+1===this.plan.length){
      this.finished=true;
      g._completeChapter();
      return;
    }
    if(this.id===1&&this.stage===0)g.director.event('flight');
    this.stage++;
    localStorage.setItem(this.phaseKey,[g.player.pos.x,g.player.pos.z].join(','));
    localStorage.setItem(this.key,String(this.stage));
    this.enter();
    g.audio.playRadioBeep();
    g._refreshObjectiveHeader();
    g.hud.showRadio('HQ',this.label,4);
  }

  reinforce(center,side){
    const g=this.game;
    for(let i=0;i<5;i++){
      const {x,z}=this.point(center.x+side*(18+3*i),center.z-31+i*2);
      const u=g.soldiers.spawnEnemy({x,z,classIndex:i,getTerrainHeight:this.height});
      if(u){u.guardPost=center.clone();u.alert=20;}
    }
  }
  respawnPoint(){
    const g=this.game, death=g.player.pos;
    let best=null, score=Infinity;
    const check=(x,z,penalty)=>{
      if(Math.abs(x)>this.half-9||z<9-this.half||z>this.half+EXTRA_LENGTH-9)return;
      const y=this.height(x,z);
      if(!Number.isFinite(y)||Math.abs(y-death.y)>4)return;
      const hit=g.wasm.resolveEntityMovement(x,y+.1,z,.5,1.8);
      if(Math.hypot(hit.x-x,hit.z-z)>.04 || hit.supportY>y+.35)return;
      const point=new THREE.Vector3(x,y,z);
      const distance=point.distanceTo(death);
      let cost=penalty+Math.abs(distance-10);
      for(const u of g.soldiers.enemies){
        if(!u.dead&&!u.surrendered)cost+=Math.max(0,12-point.distanceTo(u.position))*4;
      }
      for(const fire of g.mapBuilder.fireColumns)if(point.distanceToSquared(fire)<16)cost+=60;
      if(cost<score){best=point;score=cost;}
    };
    // Prefer ground actually traversed by the player, including turns inside buildings.
    for(const p of this.trail)if(p.distanceToSquared(death)<=24**2)check(p.x,p.z,0);
    if(score>4){
      for(const r of [8,13,18,4])for(let i=0;i<12;i++){
        const a=g.player.yaw+i*Math.PI/6;
        check(death.x+Math.sin(a)*r,death.z+Math.cos(a)*r,6+Math.min(i,12-i));
      }
    }
    const point=best||death.clone();
    this.trail=[point.clone()];
    return point;
  }

  update(dt){
    const g=this.game,p=g.player.pos;
    if(g.player.dead)return;
    if(g.controlMode==='FOOT' && g.player.grounded && p.distanceToSquared(this.trail.at(-1))>=16){
      this.trail.push(p.clone());
      if(this.trail.length>12)this.trail.shift();
    }
    if(!this.map.hidden)this.draw();
    if(g.director?.world.story.underground||g.director?.world.explore.below)return;
    if(this.finished||g.mission.bunkerStage==='ESCAPE')return;
    for(let i=this.reserves.length-1;i>=0;i--){
      const args=this.reserves[i];
      if(p.z-args.z>108)continue;
      this.reserves.splice(i,1);
      const u=g.soldiers.spawnEnemy(args);
      if(u)u.guardPost=u.position.clone();
      break;
    }
    const wp=g.mission.waypoint;
    const d=p.distanceTo(this.target);
    switch(this.kind){
      case 'search':{
        const story=g.director.world.story;
        if(!story.lost||d<9&&g.keys.KeyH){
          story.lost?.forEach(a=>a.waiting=false);
          story.lost=null;this.advance();
        }
        break;
      }
      case 'rail':
        if(g.director.world.explore.ride?.kind==='coach'||d<6&&g.keys.KeyH)this.advance();
        break;
      case 'hold':
        if(d<=24){
          if(this.waves===0||this.waves===1&&this.remaining<=34||this.waves===2&&this.remaining<=14){
            this.reinforce(this.target,this.waves++%2?1:-1);
          }
          this.remaining-=dt;
          if(this.remaining<=0){
            if(this.id===11)g.director.event('drop');
            this.advance();
          }
        }
        break;
      case 'cross':
        if(p.z<=-24){this.reinforce(this.target,1);this.advance();}
        break;
      case 'armor': {
        const vehicles=g.vehicles.getActiveEnemyVehicles();
        if(!vehicles.length)this.advance();
        else wp.copy(vehicles[0].mesh.position);
        break;
      }
      case 'watch': {
        const dir=this.target.clone().sub(g.camera.getWorldPosition(new THREE.Vector3()));
        dir.y+=5;
        if(d>=15&&d<=95&&g.weapons.isAds&&dir.normalize().dot(g.camera.getWorldDirection(new THREE.Vector3()))>.97){
          this.remaining-=dt;
          if(this.remaining<=0)this.advance();
        }
        break;
      }
      case 'rescue':
        if(this.patient&&!this.patient.dead)wp.copy(this.patient.position);
        else this.title=g.i18n.pick({UZ:'Askar hujjatlarini oling [H]',EN:'Recover papers [H]',RU:'Заберите документы [H]'});
        if(p.distanceTo(wp)<5&&g.keys.KeyH){
          if(this.patient&&!this.patient.dead){
            rescue(g,this.patient);
            this.patient.wounded=false;
            this.patient.advanceZ=p.z;
          }
          this.advance();
        }
        break;
      case 'evac':
        if(d<8&&g.keys.KeyH){
          localStorage.setItem(this.id===3?'wal_civilians':'wal_sailors','1');
          const story=g.director.world.story;
          story.evac(story.crowd);
          this.advance();
        }
        break;
      case 'signal':
        if(d<9&&g.keys.KeyH){
          g.director.event(this.id===8?'drop':'flight');
          this.advance();
        }
        break;
      case 'fork': {
        const west=p.distanceTo(this.alt)<d;
        wp.copy(west?this.alt:this.target);
        if(p.distanceTo(wp)<14){
          if(west)g.director.event('drop');
          else g.director.event('flight');
          this.advance();
        }
        break;
      }
      case 'boss': {
        const boss=g.soldiers.enemies.find(u=>u.isBoss&&!u.dead);
        if(boss)wp.copy(boss.position);
        else this.advance();
        break;
      }
      case 'escape':
        if(this.fuse>0){
          this.fuse=Math.max(0,this.fuse-dt);
          if(!this.fuse)g.triggerExplosion(this.stationPos.clone(),12,240,'depot');
        }else if(d<13)this.advance();
        break;
      case 'exit':
        if(d<13)this.advance();
        break;
    }
    if(this.status!==this.label){this.status=this.label;g._refreshObjectiveHeader();}
  }

  dispose(){this.map.remove();}

  draw(){
    const c=this.map.getContext('2d'),g=this.game;
    const scale=550/(this.half*2+EXTRA_LENGTH);
    const X=x=>380+x*scale,Z=z=>80+(z+this.half)*scale;
    c.fillStyle='#121e1b';c.fillRect(0,0,760,680);
    c.strokeStyle='#35483e';
    for(let i=-this.half;i<=this.half;i+=25){
      c.beginPath();c.moveTo(X(i),80);c.lineTo(X(i),630);
      c.moveTo(X(-this.half),Z(i));c.lineTo(X(this.half),Z(i));c.stroke();
    }
    c.textAlign='center';c.fillStyle='#efd799';c.font='bold 20px sans-serif';
    c.fillText(this.label,380,43,715);
    const dot=(p,color,r)=>{
      c.beginPath();c.arc(X(p.x),Z(p.z),r,0,7);c.fillStyle=color;c.fill();
    };
    for(const item of g.mapBuilder.interactables){
      if(item.used)continue;
      if(item.type==='ammo_supply')dot(item.pos,'#45d599',5);
      if(item.type==='weapon_pickup')dot(item.pos,'#92abff',4);
    }
    for(const emp of g.vehicles.emplacements){
      if(!emp.vehicle?.destroyed&&emp.operator?.faction!=='axis')dot(emp.pos,'#ff983d',5);
    }
    c.textAlign='left';c.font='bold 15px sans-serif';
    const legend=g.i18n.pick({UZ:['O\u2018q-dori','Qurol','Post'],EN:['Ammo','Gear','Post'],RU:['\u041f\u0430\u0442\u0440\u043e\u043d\u044b','\u041e\u0440\u0443\u0436\u0438\u0435','\u041f\u043e\u0441\u0442']});
    legend.forEach((name,i)=>{
      c.fillStyle=['#45d599','#92abff','#ff983d'][i];
      c.fillText(name,16,100+i*24,78);
    });
    c.textAlign='center';
    for(const a of g.soldiers.allies)if(!a.dead)dot(a.position,'#81ba77',4);
    if(this.alt){dot(this.alt,'#efbd61',9);dot(this.target,'#efbd61',9);}
    const story=g.director?.world.story;
    if(story?.commander?.wounded)dot(story.commander.position,'#f6ecdd',7);
    if(story?.lost)dot(story.lost[1].position,'#f6ecdd',7);
    if(story?.door&&story.intel)dot(story.door,'#f6ecdd',7);
    dot(g.mission.waypoint,'#efbd61',9);
    dot(g.player.pos,'#5de2ff',7);
    c.fillStyle='#ddd';c.fillText('M    /    '+Math.round(g.player.pos.distanceTo(g.mission.waypoint))+' m',380,660);
  }
}
