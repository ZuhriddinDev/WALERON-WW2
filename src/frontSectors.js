import {onRoad} from './openFront.js';
import * as THREE from 'three';

export const EXTRA_LENGTH = 420;
export function approachHeight(x,z,half) {
  const d=z-half;
  // Flatten landmark foundations and blend back into the surrounding hills.
  const pad=(cx,cz,r)=>1-THREE.MathUtils.smoothstep(Math.hypot(x-cx,d-cz),r,r+13);
  const left = x + 24 - 3*Math.sin(z*0.08);
  const trench = 1-THREE.MathUtils.smoothstep(Math.abs(left),2,5);
  const ridge = Math.exp(-((x-29)**2)/95);
  const outer = THREE.MathUtils.smoothstep(Math.abs(x),40,110);
  const hills = outer*(4 + 5*Math.sin(x*.046+z*.023) + 3*Math.cos(z*.069-x*.027));
  const plateau = 1-THREE.MathUtils.smoothstep(Math.abs(x-29),6,14);
  const crest = THREE.MathUtils.lerp(ridge,1,plateau);
  let h = hills - 2.3*trench + crest*(5.6+0.65*Math.sin(z*0.038)) +
    0.24*Math.sin(z*.08)*Math.min(1,Math.abs(x)/15);
  if(x>44){
    h=THREE.MathUtils.lerp(h,2,pad(79,330,21));
    h=THREE.MathUtils.lerp(h,10,pad(98,209,15));
    h=THREE.MathUtils.lerp(h,4,pad(73,91,16));
  }else if(x<-38){
    h=THREE.MathUtils.lerp(h,2,pad(-70,94,22));
    h=THREE.MathUtils.lerp(h,3-2.2*(1-THREE.MathUtils.smoothstep(Math.abs(d-210),2,5)),pad(-105,210,17));
  }
  if(d>300 && Math.abs(x+78)<30){
    const channel=pad(-78,336,16)*THREE.MathUtils.smoothstep(Math.abs(x+78),3,7);
    h=THREE.MathUtils.lerp(h,1-4*channel,pad(-78,336,17));
  }
  return h;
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
  for(let i=0;i<p.count;i++)p.setY(i,approachHeight(p.getX(i),p.getZ(i),half));
  const faces=geometry.toNonIndexed(), verts=faces.attributes.position;
  const colors=new Float32Array(verts.count*3), tint=new THREE.Color();
  for(let i=0;i<verts.count;i+=3){
    const x=verts.getX(i),y=verts.getY(i);
    tint.setHex(Math.abs(x)<6||onRoad(x,verts.getZ(i)-half)?0x70624c:y<-0.6?0x4d3b2b:ch.weather==='snow'?0xdce4eb:0x556633);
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
  // Terrain pads and placements use the same height samples as player collision.
  const place=(key,x,d,angle=0,lift=0)=>map.placeProp('kit_'+key,x,half+d,angle,{yOffset:.1+lift});
  place('iron_span',-78,336);
  for(const sign of [-1,1]){
    const edge=-78+3.15*sign;
    block(edge,1.48,half+336,.19,.55,24,0x434d4d);
    for(let i=-12;i<=12;i+=4){
      map.wasm.addCollider(edge-.15,1,half+336+i-.15,edge+.15,6.6,half+336+i+.15,
        {type:'prop',materialType:'metal'});
    }
  }
  place('freight_wagon',79,341,0,.08);
  place('water_tower',11,230,0,-.12);
  place('signal_post',-95,202);
  place('aid_tent',-104,222,Math.PI,-.06);
  place('village_mill',-70,109,Math.PI);
  place('mill_sails',-70,104.68,Math.PI,7);
  for(const [x,d,turn] of [[-5,386,0],[-68,325,.3],[69,339,-.3],[-93,216,.65],
    [5,228,0],[88,214,-.42],[-60,104,.4],[66,98,-.4],[5,34,0]]){
    place('direction_post',x,d,turn);
  }
  // Timber crossing, station platforms, hill lookout and communications yard.
  for(let i=-9;i<=9;i++)block(-78,.86,half+336+i*1.3,6,.2,1.28,0x886747);
  for(const side of [-1,1]){

    block(79+side*1.2,2,half+330,.16,.09,35,0x4e504b);
    map.placeProp('kit_ruined_house_eu',-70+side*11,half+94,side*Math.PI/2);
    map.placeProp('kit_trench_segment',-105+side*4,.0+half+210,0);
  }
  map.placeProp('kit_train_station_eu',79,half+318,Math.PI);
  map.placeProp('kit_watchtower_wood',105,half+204,0);
  map.placeProp('map_freya_radar',81,half+86,0);
  // Individual warehouse bays can collapse independently.
  for(const [x,z,y] of [[-10,half+215,0],[11,half+215,0],[-70,half+82,2],[67,half+332,2]]){
    for(const side of [-1,1]){
      block(x+side*4,y-.2,z,.4,5.2,10,0x826054,true);
      block(x+side*2.8,y,z-5,2.4,5,.4,0x725346,true);
    }
    block(x,y+5,z,9,.34,11,0x424b4e,true);
    block(x+3,y,z-4,1,10,1,0x7d5447,true);
  }
  const masonry=new THREE.InstancedMesh(box,new THREE.MeshStandardMaterial({roughness:0.94,flatShading:true}),batch.length);
  batch.forEach((b,i)=>{
    masonry.setMatrixAt(i,b.matrix); masonry.setColorAt(i,tint.setHex(b.color));
    if(b.breakable)map.cover.push({structure:b.pos.y-map.getTerrainHeight(b.pos.x,b.pos.z)>2,mesh:masonry,instance:i,collider:b.index,pos:b.pos});
  });
  map.approachWalls=masonry;
  masonry.castShadow=masonry.receiveShadow=true; map.mapGroup.add(masonry);
}

export { FrontSectors } from './openFront.js';
