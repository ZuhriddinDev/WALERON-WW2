import * as THREE from 'three';

export const EXTRA_LENGTH = 60;
// Local coordinates relative to the northern edge of the chapter terrain.
// Model, X, Z, foundation elevation, flat radius, yaw, vertical offset.
export const landmarks = {
  1:['parade_gate',0,27,0,7],
  2:['timber_shelter',-13,27,0,5],
  3:['old_clock',13,27,0,5],
  4:['river_mill',-94,27,1,6],
  5:['service_gantry',0,27,0,6],
  6:['forest_lodge',-54,27,2,6],
  7:['steam_engine',79,27,2,7,0,.1],
  8:['ridge_beacon',29,27,6,4],
  9:['control_tower',14,27,0,6],
  10:['dock_crane',-58,27,1,7],
  11:['snow_chapel',-70,27,2,7],
  12:['brick_arch',0,27,0,6],
  13:['vent_plant',-13,27,0,6],
};

export function approachHeight(x,z,half,id) {
  const d=z-half;
  // Flatten landmark foundations and blend back into the surrounding hills.
  const outer=THREE.MathUtils.smoothstep(Math.abs(x),42,120);
  let h=outer*(3+3*Math.sin(x*.047+id)+2*Math.cos(d*.09+id));
  if(id===2)h-=2*(1-THREE.MathUtils.smoothstep(Math.abs(x+24),2,6));
  const site=landmarks[id];
  if(site){
    const [,cx,cz,y,r]=site;
    const weight=1-THREE.MathUtils.smoothstep(Math.hypot(x-cx,d-cz),r,r+5);
    h=THREE.MathUtils.lerp(h,y,weight);
  }
  return h;
}

export function buildApproach(map,ch) {
  const half=ch.mapSize/2;
  const geometry=new THREE.PlaneGeometry(ch.mapSize,EXTRA_LENGTH,Math.ceil(ch.mapSize/2),30);
  geometry.rotateX(-Math.PI/2);
  geometry.translate(0,0,half+EXTRA_LENGTH/2);
  const p=geometry.attributes.position;
  // Concentrate samples on the timber-lined channel without subdividing the whole valley.
  for(let i=0;i<p.count;i++){
    const dx=p.getX(i)+24;
    const edge=half+24*Math.sign(dx);
    p.setX(i,-24+Math.sign(dx)*(Math.abs(dx)<24 ? Math.abs(dx)*.5 : 12+(Math.abs(dx)-24)*(edge-12)/(edge-24)));
  }
  for(let i=0;i<p.count;i++)p.setY(i,approachHeight(p.getX(i),p.getZ(i),half,ch.id));
  const faces=geometry.toNonIndexed(), verts=faces.attributes.position;
  const colors=new Float32Array(verts.count*3), tint=new THREE.Color();
  for(let i=0;i<verts.count;i+=3){
    const x=verts.getX(i),y=verts.getY(i);
    tint.setHex(Math.abs(x)<6||Math.abs(x-landmarks[ch.id][1])<4?0x70624c:y<-0.6?0x4d3b2b:ch.weather==='snow'?0xdce4eb:0x556633);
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
  // Terrain pads and placements use the same height samples as player collision.
  const place=(key,x,d,angle=0,lift=0)=>map.placeProp('kit_'+key,x,half+d,angle,{yOffset:.1+lift});
  const [model,lx,lz,ly,,yaw=0,lift=0]=landmarks[ch.id];
  place(model,lx,lz,yaw,lift);
  if(ch.id===4){
    place('waterwheel',lx+1.54,lz+3.53,0,2.47);
    map.wasm.addCollider(lx-1,ly,half+lz+3,lx+4,ly+4.9,half+lz+4.1,
      {type:'prop',materialType:'wood'});
  }
  if(ch.id===7){
    for(const side of [-1,1])block(79+side*1.2,2,half+27,.16,.09,12,0x4e504b);
    for(let d=21;d<=33;d+=1.2)block(79,1.96,half+d,3.4,.08,.27,0x5b4332);
  }
  if(!batch.length){box.dispose();return;}
  const masonry=new THREE.InstancedMesh(box,new THREE.MeshStandardMaterial({roughness:0.94,flatShading:true}),batch.length);
  batch.forEach((b,i)=>{
    masonry.setMatrixAt(i,b.matrix); masonry.setColorAt(i,tint.setHex(b.color));
    if(b.breakable)map.cover.push({structure:b.pos.y-map.getTerrainHeight(b.pos.x,b.pos.z)>2,mesh:masonry,instance:i,collider:b.index,pos:b.pos});
  });
  map.approachWalls=masonry;
  masonry.castShadow=masonry.receiveShadow=true; map.mapGroup.add(masonry);
}
