import * as THREE from 'three';

const EXTRA_LENGTH = 420;
const flags = [
  {UZ:'Tashqi chiziq',EN:'Outer line',RU:'Передовой рубеж'},
  {UZ:'Qarshi hujum',EN:'Counterattack',RU:'Контратака'},
  {UZ:'Hal qiluvchi sektor',EN:'Final stronghold',RU:'Последний рубеж'}
];

export function approachHeight(x,z) {
  const left = x + 24 - 3*Math.sin(z*0.08);
  const trench = 1-THREE.MathUtils.smoothstep(Math.abs(left),2,5);
  const ridge = Math.exp(-((x-29)**2)/95);
  const outer = THREE.MathUtils.smoothstep(Math.abs(x),40,110);
  const hills = outer*(4 + 5*Math.sin(x*.046+z*.023) + 3*Math.cos(z*.069-x*.027));
  const plateau = 1-THREE.MathUtils.smoothstep(Math.abs(x-29),6,14);
  const crest = THREE.MathUtils.lerp(ridge,1,plateau);
  return hills - 2.3*trench + crest*(5.6+0.65*Math.sin(z*0.038)) +
    0.24*Math.sin(z*.08)*Math.min(1,Math.abs(x)/15);
}

export function buildApproach(map,ch) {
  const half=ch.mapSize/2;
  const geometry=new THREE.PlaneGeometry(ch.mapSize,EXTRA_LENGTH,Math.ceil(ch.mapSize/2),210);
  geometry.rotateX(-Math.PI/2);
  geometry.translate(0,0,half+EXTRA_LENGTH/2);
  const p=geometry.attributes.position;
  // Concentrate samples on the timber-lined channel without subdividing the whole valley.
  for(let i=0;i<p.count;i++){
    const dx=p.getX(i)+24;
    const edge=half+24*Math.sign(dx);
    p.setX(i,-24+Math.sign(dx)*(Math.abs(dx)<24 ? Math.abs(dx)*.5 : 12+(Math.abs(dx)-24)*(edge-12)/(edge-24)));
  }
  for(let i=0;i<p.count;i++)p.setY(i,approachHeight(p.getX(i),p.getZ(i)));
  const faces=geometry.toNonIndexed(), verts=faces.attributes.position;
  const colors=new Float32Array(verts.count*3), tint=new THREE.Color();
  for(let i=0;i<verts.count;i+=3){
    const x=verts.getX(i),y=verts.getY(i);
    tint.setHex(Math.abs(x)<6?0x70624c:y<-0.6?0x4d3b2b:ch.weather==='snow'?0xdce4eb:0x556633);
    tint.multiplyScalar(1+Math.sin(i*14.17)*0.035);
    for(let k=0;k<3;k++)tint.toArray(colors,(i+k)*3);
  }
  faces.setAttribute('color',new THREE.BufferAttribute(colors,3));
  faces.computeVertexNormals();
  const ground=new THREE.Mesh(faces,map.terrainMesh.material);
  map.approachGround=ground;
  ground.receiveShadow=true;
  map.mapGroup.add(ground);
  const box=new THREE.BoxGeometry(1,1,1), batch=[], transform=new THREE.Object3D();
  function block(x,y,z,w,h,d,color,breakable=false){
    transform.position.set(x,y+h/2,z); transform.scale.set(w,h,d);transform.updateMatrix();
    const index=map.wasm.addCollider(x-w/2,y,z-d/2,x+w/2,y+h,z+d/2,{type:'front_cover',materialType:breakable?'wood':'stone'});
    batch.push({matrix:transform.matrix.clone(),color,index,breakable,pos:transform.position.clone()});
  }
  for(const z of [half+245,half+80,120]){
    // A roofed dugout crosses the recessed left lane; both ends are open.
    const cx=-24+3*Math.sin(z*0.08);
    block(cx-2.25,-2.4,z,0.5,3,11,0x696c64);
    block(cx+2.25,-2.4,z,0.5,3,11,0x696c64);
    block(cx,0.6,z,5,0.45,11,0x656a61);
    // A two-room ruin with open doors and a sightline through each window.
    const x=12,y=map.getTerrainHeight(x,z);
    for(const side of [-1,1]){
      block(x+side*4.5,y,z,0.5,1,9,0x847c69);
      block(x+side*4.5,y+2.4,z,0.5,0.65,9,0x787363);
      for(const dz of [-4,0,4])block(x+side*4.5,y+1,z+dz,0.5,1.4,1.25,0x887d6b);
      for(const dz of [-4.5,0,4.5])block(x+side*2.9,y,z+dz,3.3,2.7,0.5,0x7b7667);
    }
    const towerX=30,base=map.getTerrainHeight(towerX,z);
    for(let i=0;i<16;i++)block(towerX,base-1,z+8-i*0.48,2,1+(i+1)*0.2,0.5,0x78664c);
    block(towerX,base+2.95,z-1.5,5,0.25,4,0x7b694e);
    for(const side of [-1,1])block(towerX+side*2,base-0.6,z-2,0.36,3.6,0.36,0x65553d);
    if(z>half)map.placeProp('map_m1919_browning',6,z-1,Math.PI,{solidOverride:false});
    for(const dx of [-8,-5,6])block(dx,map.getTerrainHeight(dx,z),z,2.5,1.15,0.48,0x72583e,true);
  }
  const masonry=new THREE.InstancedMesh(box,new THREE.MeshStandardMaterial({roughness:0.94,flatShading:true}),batch.length);
  batch.forEach((b,i)=>{
    masonry.setMatrixAt(i,b.matrix); masonry.setColorAt(i,tint.setHex(b.color));
    if(b.breakable)map.cover.push({mesh:masonry,instance:i,collider:b.index,pos:b.pos});
  });
  map.approachWalls=masonry;
  masonry.castShadow=masonry.receiveShadow=true; map.mapGroup.add(masonry);
}

export class FrontSectors {
  constructor(game,spawn,objective) {
    this.game=game;
    this.objective=objective.clone();
    const half=game.currentChapter.mapSize/2;
    this.lines=[half+245,half+80,objective.z];
    this.entries=[half+EXTRA_LENGTH-18,half+233,spawn.z];
    this.key='waleron_sector_'+game.currentChapter.id;
    this.stage=THREE.MathUtils.clamp(parseInt(localStorage.getItem(this.key),10)||0,0,2);
    this.activate(true);
  }

  activate(entering) {
    const g=this.game, s=this.stage, z=this.entries[s];
    if(entering){
      g.player.pos.set(0,g.mapBuilder.getTerrainHeight(0,z),z);
      g.soldiers.allies.forEach((a,i)=>{const x=(i%4-1.5)*3,az=z+3+Math.floor(i/4)*2;a.position.set(x,g.mapBuilder.getTerrainHeight(x,az),az);});
    }
    for(const enemy of g.soldiers.enemies) if(enemy.dead)g.scene.remove(enemy.group);
    g.soldiers.enemies=g.soldiers.enemies.filter(e=>!e.dead);
    if(s===2){
      for(const args of g.mapBuilder.finalWave){
        const unit=g.soldiers.spawnEnemy(args);
        if(unit && args.emplacement && !args.emplacement.operator){
          unit.mannedEmplacement=args.emplacement;args.emplacement.operator=unit;
        }
      }
      g.mission.waypoint.copy(this.objective);
    }else{
      this.counterattack=s===1?5:0;
      for(let i=0;i<15-this.counterattack;i++){
        const x=[-22,0,26][i%3]+Math.sin(i*3.7)*4;
        const unit=g.soldiers.spawnEnemy({x,z:this.lines[s]-Math.floor(i/3)*4,classIndex:i,getTerrainHeight:(a,b)=>g.mapBuilder.getTerrainHeight(a,b)});
        if(i===1 && unit){
          const emp=g.vehicles.emplacements.find(e=>Math.abs(e.pos.z-this.lines[s]+1)<0.5);
          if(emp){emp.operator=unit;unit.mannedEmplacement=emp;unit.position.copy(emp.pos);unit.position.z-=1;}
        }
      }
      g.mission.waypoint.set(0,g.mapBuilder.getTerrainHeight(0,this.lines[s]),this.lines[s]);
    }
    const tank=g.vehicles.vehicles.find(v=>v.faction==='allied' && v.drivable && !v.isJeep && !v.destroyed) ||
      g.vehicles.spawnVehicle({assetKey:'veh_m4_sherman',x:-4,z:z-5,faction:'allied',combatActive:true,
        getTerrainHeight:(x,z)=>g.mapBuilder.getTerrainHeight(x,z)});
    if(tank && !tank.playerOccupied){
      if(entering){tank.mesh.position.set(-4,g.mapBuilder.getTerrainHeight(-4,z-5),z-5);tank.suspensionY=tank.mesh.position.y;}
      tank.combatActive=true;tank.patrolIdx=0;
      tank.patrolRoute=[new THREE.Vector3(0,0,this.lines[s]+14),new THREE.Vector3(0,0,this.lines[s]+3)];
    }
  }

  update(){
    const g=this.game;
    if(this.stage===1 && this.counterattack && g.soldiers.getAliveEnemyCount()<=6){
      for(let i=0;i<this.counterattack;i++)g.soldiers.spawnEnemy({x:12+i*2,z:this.lines[1]-16-i*2,
        classIndex:i,getTerrainHeight:(x,z)=>g.mapBuilder.getTerrainHeight(x,z)});
      this.counterattack=0;
      g.hud.showRadio('HQ',g.i18n.pick(flags[1]),3);
    }
    if(this.stage===2 || g.player.dead || g.player.pos.distanceTo(g.mission.waypoint)>18 || g.soldiers.getAliveEnemyCount())return;
    this.stage++;
    localStorage.setItem(this.key,String(this.stage));
    this.activate(false);
    g._refreshObjectiveHeader();
    g.audio.playRadioBeep();g.hud.showRadio('HQ','Checkpoint • '+g.i18n.pick(flags[this.stage]),4);
  }
  get label(){return (this.stage+1)+'/3 · '+this.game.i18n.pick(flags[this.stage]);}
}
