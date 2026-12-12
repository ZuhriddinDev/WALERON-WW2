import * as THREE from 'three';
const flags = [
  {UZ:'Tashqi chiziq',EN:'Outer line',RU:'Передовой рубеж'},
  {UZ:'Qarshi hujum',EN:'Counterattack',RU:'Контратака'},
  {UZ:'Hal qiluvchi sektor',EN:'Final stronghold',RU:'Последний рубеж'}
];


export const sites = [
  [-78,336,"Ko'prik","Bridge","Мост"], [79,330,"Vokzal","Station","Вокзал"],
  [-105,210,"Xandaq","Trench","Окоп"], [0,215,"Zavod","Factory","Завод"],
  [98,209,"Tepalik","Hill","Высота"], [-70,94,"Qishloq","Village","Деревня"],
  [73,91,"Radar","Radar","Радар"]
];

export const routes=[[7,0],[7,1],[0,1],[0,2],[0,3],[1,3],[1,4],[2,3],[3,4],[2,5],[3,5],[3,6],[4,6],[5,6],[5,8],[6,8]];
const points=[...sites,[0,402],[0,0]];
const roads=routes.map(([a,b])=>{
  const [x,z]=points[a], dx=points[b][0]-x,dz=points[b][1]-z;
  return {x,z,dx,dz,length2:dx*dx+dz*dz};
});

export function onRoad(x,z,width=4){
  for(const road of roads){
    const a=x-road.x,b=z-road.z;
    const t=THREE.MathUtils.clamp((a*road.dx+b*road.dz)/road.length2,0,1);
    if((a-t*road.dx)**2+(b-t*road.dz)**2<width*width)return true;
  }
  return false;
}

export class FrontSectors {
  constructor(g,spawn,objective){
    this.game=g;
    this.objective=objective.clone();
    this.key='waleron_open_v1_'+g.currentChapter.id;
    this.phaseKey=this.key+'_last';
    this.half=g.currentChapter.mapSize/2;
    this.height=(x,z)=>g.mapBuilder.getTerrainHeight(x,z);
    this.nodes=sites.map(([x,d,UZ,EN,RU],i)=>{
      const z=d+this.half, y=this.height(x,z);
      return {id:i,name:g.i18n.pick({UZ,EN,RU}),pos:new THREE.Vector3(x,y,z),hold:0,units:[]};
    });
    const saved=Number(localStorage.getItem(this.key))||0;
    this.nodes.forEach(n=>n.done=!!(saved & 1<<n.id));
    this.captured=this.nodes.filter(n=>n.done).length;
    this.stage=this.captured>=5?2:0;
    const last=this.nodes[Number(localStorage.getItem(this.phaseKey)??-1)];
    const checkpoint=last?.done?last:this.nodes.find(n=>n.done);
    const start=this.stage===2?spawn.z:checkpoint?.pos.z??this.half+402;
    const startX=this.stage===2?spawn.x:checkpoint?.pos.x??0;
    g.player.pos.set(startX,this.height(startX,start),start);
    this.trail=[g.player.pos.clone()];
    g.soldiers.allies.forEach((a,i)=>{
      const x=startX+(i%4-1.5)*5.2,z=start+2-Math.floor(i/4)*4;
      a.advanceZ=z;a.position.set(x,this.height(x,z),z);
    });
    for(const n of this.nodes){
      const pole=new THREE.Mesh(new THREE.CylinderGeometry(.05,.07,5,5),new THREE.MeshBasicMaterial({color:0x44362a}));
      pole.position.copy(n.pos);pole.position.y+=2.5;
      n.flag=new THREE.Mesh(new THREE.BoxGeometry(2,1,.06),new THREE.MeshBasicMaterial({color:n.done?0x47b789:0xc94236}));
      n.flag.position.set(1,1.85,0);
      pole.add(n.flag);g.mapBuilder.mapGroup.add(pole);
    }
    this.map=document.createElement('canvas');
    this.map.width=760;this.map.height=680;
    this.map.style.cssText='position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);width:min(90vw,88vh,760px);z-index:500;pointer-events:none;border:1px solid #dabc74';
    this.map.hidden=true;g.hud.elHud.append(this.map);
    this.scout=g.vehicles.spawnVehicle({assetKey:g.currentChapter.id%2?'veh_willys_lp':'veh_ba64',x:startX+4,z:start-5,faction:'allied',combatActive:true,getTerrainHeight:this.height});
    this.tank=g.vehicles.vehicles.find(v=>v.faction==='allied'&&v.drivable&&!v.isJeep&&!v.destroyed)||
      g.vehicles.spawnVehicle({assetKey:'veh_m4_sherman',x:startX-4,z:start-5,faction:'allied',combatActive:true,getTerrainHeight:this.height});
    if(this.tank){
      this.tank.mesh.position.set(startX-4,this.height(startX-4,start-5),start-5);
      this.tank.suspensionY=this.tank.mesh.position.y;
    }
    if(this.stage===2)this.finale();
    else this.select(this.nearest().id);
  }

  nearest(){
    const p=this.game.player.pos;
    return this.nodes.filter(n=>!n.done).sort((a,b)=>p.distanceToSquared(a.pos)-p.distanceToSquared(b.pos))[0];
  }

  route(point){
    for(const v of [this.tank,this.scout]){
      if(!v||v.destroyed||v.playerOccupied)continue;
      const x=point.x+(v.isJeep?5:-5);
      v.combatActive=v.escort=true;
      v.patrolIdx=0;
      v.patrolRoute=[new THREE.Vector3(x,0,point.z+21),new THREE.Vector3(x,0,point.z+8)];
    }
  }

  select(id,manual=false){
    const n=this.nodes[id];
    if(!n||n.done||this.stage===2)return;
    this.active=n;
    this.override=manual;
    this.game.mission.waypoint.copy(n.pos);
    this.route(n.pos);
    this.game.hud.revealObjectiveFor(4);
  }

  wave(n,count,backup){
    const g=this.game;
    for(let i=0;i<count;i++){
      const angle=i*2.4+n.id, r=backup?31:10+i%4;
      const x=n.pos.x+Math.sin(angle)*r,z=n.pos.z+Math.cos(angle)*r;
      const safe=g.wasm.resolveEntityMovement(x,this.height(x,z)+.1,z,.45,1.75);
      const u=g.soldiers.spawnEnemy({x:safe.x,z:safe.z,classIndex:i+n.id,getTerrainHeight:this.height});
      if(u&&backup&&i===0&&n.id%2===1){
        const v=g.vehicles.spawnVehicle({assetKey:'veh_sdkfz222',x:safe.x,z:safe.z,faction:'axis',
          combatActive:true,getTerrainHeight:this.height,patrolRoute:[n.pos.clone(),n.pos.clone().addScalar(4)]});
        if(v){
          v.escort=true;v.driver=u;u.vehicle=v;u.rideTime=6;u.group.visible=false;n.transport=v;
        }
      }
      if(u){u.guardPost=n.pos;u.alert=backup?14:0;n.units.push(u);}
    }
  }

  retire(n){
    const g=this.game;
    for(const u of n.units){
      if(u.mannedEmplacement)u.mannedEmplacement.operator=null;
      if(u.vehicle)u.vehicle.driver=null;
      if(u.coverSpot?.owner===u)u.coverSpot.owner=null;
      g.scene.remove(u.group);
    }
    if(n.transport&&!n.transport.playerOccupied){
      g.wasm.setColliderActive(n.transport.colliderIndex,false);
      n.transport.mesh.removeFromParent();
      const list=g.vehicles.vehicles, i=list.indexOf(n.transport);
      if(i>=0)list.splice(i,1);
      n.transport=null;
    }
    g.soldiers.enemies=g.soldiers.enemies.filter(u=>!n.units.includes(u));
    n.units=[];n.loaded=false;n.backup=false;
  }

  finale(){
    const g=this.game;
    for(const n of this.nodes)this.retire(n);
    this.stage=2;
    for(const args of g.mapBuilder.finalWave){
      const u=g.soldiers.spawnEnemy(args);
      if(u&&args.emplacement&&!args.emplacement.operator){
        u.mannedEmplacement=args.emplacement;args.emplacement.operator=u;
      }
    }
    g.mission.waypoint.copy(this.objective);
    this.route(this.objective);
  }

  get locked(){
    const a=this.game.soldiers;
    return this.stage!==2||a.getAliveEnemyCount()>2||a.enemies.some(u=>u.isBoss&&!u.dead);
  }

  get label(){
    const g=this.game;
    if(this.stage===2)return g.i18n.pick(flags[2]);
    if(this.active.hold>=16)return g.i18n.pick({UZ:'Hududni tozalang',EN:'Clear area',RU:'\u0417\u0430\u0447\u0438\u0441\u0442\u0438\u0442\u0435'})+' / '+this.active.name;
    return '[M]  '+this.captured+'/5   '+this.active.name+'   '+Math.floor(this.active.hold*100/16)+'%';
  }

  respawnPoint(){
    const g=this.game, death=g.player.pos;
    let best=null, score=Infinity;
    const check=(x,z,penalty)=>{
      if(Math.abs(x)>this.half-9||z<9-this.half||z>this.half+411)return;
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
    if(this.stage!==2){
      const close=this.nearest();
      if(this.override && p.distanceTo(close.pos)>22)this.override=false;
      if(!this.override && p.distanceTo(close.pos)<22&&close!==this.active)this.select(close.id);
      for(const n of this.nodes){
        if(n.done)continue;
        const d=p.distanceTo(n.pos);
        if(d>123&&n.loaded)this.retire(n);
        if(d<79&&!n.loaded){
          n.loaded=true;
          this.wave(n,8+this.captured,false);
        }
      }
      const n=this.active, d=p.distanceTo(n.pos);
      if(d<17){
        g.hud.revealObjectiveFor(1.2);
        if(!n.backup){
          n.backup=true;this.wave(n,5+this.captured,true);
          g.hud.showRadio('HQ',g.i18n.pick(flags[1]),3);
        }
        if(!n.units.some(u=>!u.dead&&!u.surrendered&&u.position.distanceTo(n.pos)<9))n.hold=Math.min(16,n.hold+dt);
        if(n.hold>=16&&!n.units.some(u=>!u.dead&&!u.surrendered&&u.position.distanceTo(n.pos)<32)){
          n.done=true;n.flag.material.color.setHex(0x47b789);this.captured++;
          localStorage.setItem(this.key,String(this.nodes.reduce((mask,a)=>mask|(a.done?1<<a.id:0),0)));
          localStorage.setItem(this.phaseKey,String(n.id));
          this.retire(n);
          g.audio.playRadioBeep();
          g.hud.showRadio('HQ',n.name+'  ✓   '+this.captured+'/5',3);
          if(this.captured>=5)this.finale();
          else this.select(this.nearest().id);
        }
      }
    }
    const status=this.label+g.soldiers.getAliveEnemyCount();
    if(status!==this.status){this.status=status;g._refreshObjectiveHeader();}
  }

  dispose(){
    this.map.remove();
    for(const n of this.nodes){
      n.flag.parent.geometry.dispose();n.flag.parent.material.dispose();
      n.flag.geometry.dispose();n.flag.material.dispose();
    }
  }

  draw(){
    const c=this.map.getContext('2d'),p=this.game.player.pos;
    const X=x=>380+x*2.34,Z=z=>82+(z-this.half)*1.28;
    c.fillStyle='#121e1bf5';c.fillRect(0,0,760,680);
    c.strokeStyle='#35483e';c.lineWidth=1;
    for(let i=0;i<760;i+=38){c.beginPath();c.moveTo(i,0);c.lineTo(i,680);c.moveTo(0,i);c.lineTo(760,i);c.stroke();}
    c.textAlign='center';c.fillStyle='#efd799';c.font='bold 22px sans-serif';
    c.fillText('WALERON   /   '+this.captured+' OF 5     ·     1 — 7     ·     M',380,38);
    const point=i=>i===7?{x:0,z:this.half+402}:i===8?{x:0,z:this.half}:this.nodes[i].pos;
    c.strokeStyle='#9d946a';c.lineWidth=3;
    for(const [a,b] of routes){
      c.beginPath();c.moveTo(X(point(a).x),Z(point(a).z));c.lineTo(X(point(b).x),Z(point(b).z));c.stroke();
    }
    for(const n of this.nodes){
      c.fillStyle=n.done?'#497d65':n===this.active?'#dbb85d':'#91483a';
      c.fillRect(X(n.pos.x)-91,Z(n.pos.z)-21,182,42);
      c.fillStyle=n===this.active&&!n.done?'#181907':'#fff';
      c.fillText((n.id+1)+'  '+n.name,X(n.pos.x),Z(n.pos.z)+7);
    }
    c.fillStyle='#fff';c.fillText('◆  FINAL',380,83);c.fillText('START',380,635);
    c.beginPath();c.arc(THREE.MathUtils.clamp(X(p.x),12,748),THREE.MathUtils.clamp(Z(p.z),60,664),10,0,7);
    c.fillStyle='#5de2ff';c.fill();
  }
}
