import * as THREE from 'three';

const block=new THREE.BoxGeometry();
const steel=new THREE.MeshStandardMaterial({color:0x46443e,roughness:.84});
const pose=new THREE.Object3D();

// Single batch of hub spokes and tread shoes for assets with baked-in axles.
export function runningGear(v){
  const {x:w,z:l,y:h}=v.dimensions;
  const r=Math.min(h*.19,l*.084,w*.19);
  const half=l*(v.isJeep?.31:.29);
  const count=v.isJeep?2:6;
  const loop=4*half+2*Math.PI*r;
  const links=v.isJeep?0:Math.ceil(loop/.24);
  const batch=new THREE.InstancedMesh(block,steel,2*(count*2+links));
  batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  batch.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,r,0),Math.hypot(w,l));
  v.mesh.add(batch);
  let index=0;
  const travel=[0,0];
  function part(x,y,z,angle,dx,dy,dz){
    pose.position.set(x,y,z);
    pose.rotation.x=angle;
    pose.scale.set(dx,dy,dz);
    pose.updateMatrix();
    batch.setMatrixAt(index++,pose.matrix);
  }
  function update(dt){
    index=0;
    for(let j=0;j<2;j++){
      const side=j*2-1;
      travel[j]+=dt*(v.speed+(v.isJeep?0:side*v.turnVel*w*.43));
      if(!batch.visible)continue;
      for(let k=0;k<count;k++){
        const z=half*(2*k/(count-1)-1);
        for(let a=0;a<2;a++)part(side*w*.49,r+.04,z,-travel[j]/r+a*Math.PI/2,.042,r*.94,.056);
      }
      for(let k=0;k<links;k++){
        const s=((travel[j]+loop*k/links)%loop+loop)%loop;
        const sign=s<loop/2?1:-1;
        const t=s%(loop/2);
        const angle=Math.max(0,t-2*half)/r;
        const z=t<2*half?t-half:half+r*Math.sin(angle);
        part(side*w*.444,r+.042-sign*r*Math.cos(angle),sign*z,-angle,w*.122,.07,loop/links*.84);
      }
    }
    if(index)batch.instanceMatrix.needsUpdate=true;
  }
  update(0);
  return {batch,update};
}
