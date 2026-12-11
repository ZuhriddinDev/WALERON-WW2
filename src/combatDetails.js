import * as THREE from 'three';

// Each weapon keeps its own heat, so changing seats or slots cannot clear a jam.
export function heatTick(gun,dt) {
  gun.cooldownHeat=Math.max(0,(gun.cooldownHeat||0)-dt);
  gun.heat=Math.max(0,(gun.heat||0)-dt*(gun.cooldownHeat>0?0.5:0.12));
}
export function heatShot(gun,interval) {
  gun.heat=Math.min(1,(gun.heat||0)+interval*0.76);
  if(gun.heat>=1)gun.cooldownHeat=2;
}

const wrap=new THREE.BoxGeometry(1,1,1);
const cloth=new THREE.MeshStandardMaterial({color:0xe3dfcd,roughness:1});
const notch=new THREE.MeshStandardMaterial({color:0xb39267,roughness:1});
const steel=new THREE.MeshStandardMaterial({color:0x333b44,metalness:0.48,roughness:0.46,flatShading:true});
const mgModel=new THREE.Group();
for(const [x,y,z,w,h,d,material] of [
  [0,-0.015,0.36,0.06,0.10,0.28,notch],[0,0.025,0.11,0.095,0.085,0.27,steel],
  [0,-0.055,0.14,0.055,0.12,0.055,notch],[0,0.042,-0.21,0.056,0.061,0.43,steel],
  [0,0.044,-0.47,0.041,0.041,0.1,steel],[-0.067,-0.022,0.07,0.09,0.12,0.13,steel]
]){
  const part=new THREE.Mesh(wrap,material);part.position.set(x,y,z);part.scale.set(w,h,d);mgModel.add(part);
}
export function fieldMG(){return {object:mgModel.clone(),dimensions:{x:0.16,y:0.20,z:1.04}};}

const disc=new THREE.CircleGeometry(0.5,8);
disc.rotateX(-Math.PI/2);
const shade=new THREE.MeshBasicMaterial({color:0x101116,transparent:true,opacity:0.4,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
export function groundShadow(object,width,length){
  const mesh=new THREE.Mesh(disc,shade);mesh.position.y=0.035;
  mesh.scale.set(width,1,length);object.add(mesh);
}
const starShape=new THREE.Shape();
for(let i=0;i<10;i++){
  const a=i*Math.PI/5+Math.PI/2,r=i%2?0.009:0.021;
  if(i===0)starShape.moveTo(r*Math.cos(a),r*Math.sin(a));
  else starShape.lineTo(r*Math.cos(a),r*Math.sin(a));
}
starShape.closePath();
const starGeo=new THREE.ShapeGeometry(starShape);
const red=new THREE.MeshStandardMaterial({color:0xc94032,side:THREE.DoubleSide});
export function decorateWeapon(mesh,id,dimensions,chapter){
  const {x,y,z}=dimensions;
  if(id.startsWith('kar98k') && chapter>=5){
    for(let i=0;i<5;i++){
      const band=new THREE.Mesh(wrap,cloth);
      band.position.set(0,y*0.16,-z*(0.10+i*0.028));
      band.scale.set(Math.min(x*1.03,0.065),Math.min(y*0.37,0.064),0.025);
      band.rotation.x=0.13;mesh.add(band);
    }
  } else if(id.startsWith('ppsh') && chapter>=7){
    const badge=new THREE.Mesh(starGeo,red);badge.rotation.y=Math.PI/2;
    badge.position.set(x*0.5,0,z*0.05);mesh.add(badge);
  } else if(['mosin','m1_garand'].includes(id) && chapter>=10){
    for(let i=0;i<4;i++){
      const mark=new THREE.Mesh(wrap,notch);mark.scale.set(0.002,0.018,0.003);
      mark.position.set(x*0.46,-y*0.1,z*(0.22+i*0.012));mark.rotation.x=-0.25;mesh.add(mark);
    }
  }
}

const chargeGeo=new THREE.BoxGeometry(0.32,0.21,0.15);
const chargeMat=new THREE.MeshStandardMaterial({color:0x97472f,roughness:0.95});
const barrelGeo=new THREE.CylinderGeometry(0.015,0.019,0.18,7);
barrelGeo.rotateX(Math.PI/2);
export function makeHeatGlow(){
  return new THREE.Mesh(barrelGeo,new THREE.MeshBasicMaterial({color:0xb6300d}));
}
export function rearTarget(g) {
  for(const v of g.vehicles.vehicles){
    if(v.destroyed||!v.drivable||v.faction!=='axis'||v.isJeep||v.charge)continue;
    const dx=g.player.pos.x-v.mesh.position.x,dz=g.player.pos.z-v.mesh.position.z;
    const yaw=v.mesh.rotation.y, rear=dx*Math.sin(yaw)+dz*Math.cos(yaw);
    const lateral=Math.abs(dx*Math.cos(yaw)-dz*Math.sin(yaw));
    if(rear>v.dimensions.z*0.25 && rear<v.dimensions.z*0.5+2.3 && lateral<v.dimensions.x*0.5+0.65 &&
      Math.abs(v.mesh.position.y-g.player.pos.y)<2.8)return v;
  }
  return null;
}
export function attachCharge(v) {
  const mesh=new THREE.Mesh(chargeGeo,chargeMat);
  mesh.position.set(0,v.dimensions.y*0.42,v.dimensions.z*0.46);
  v.mesh.add(mesh);v.charge={mesh,remaining:5};
}

export const threats={
  6:{UZ:'O‘rmonda sizdan boshqa tinglovchi ham bor. Radiostansiyani olsangiz ham, mening ovozim qoladi.',EN:'Someone else is listening in these woods. Take the station. My voice will still be there.',RU:'В лесу вас слушают. Возьмите станцию. Мой голос останется.'},
  9:{UZ:'Uchish yo‘lagidagi chiroqlarni ko‘ryapsizmi? Oxirgisini siz uchun yoqib qo‘ydim.',EN:'See the runway lights? I left the last one burning for you.',RU:'Видите огни полосы? Последний я оставил для вас.'},
  12:{UZ:'Yo‘lingiz oxirida bunker bor. Bu safar sizni radio orqali kutib olmayman.',EN:'There is a bunker at the end of your road. Next time, we meet without a radio.',RU:'В конце дороги бункер. В следующий раз встретимся без радио.'}
};
