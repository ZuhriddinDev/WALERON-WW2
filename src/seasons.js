import * as T from 'three';
export function seasons({scene,extras,hud,camera},state){
  const clouds=new T.InstancedMesh(new T.DodecahedronGeometry(1),new T.MeshBasicMaterial({color:0xffedd8}),90);
  const leaves=new T.InstancedMesh(new T.PlaneGeometry(.13,.07),new T.MeshStandardMaterial({color:0xbc7b31,side:T.DoubleSide}),90);
  for(const mesh of [clouds,leaves]){
    mesh.frustumCulled=false;scene.add(mesh);extras.push(mesh.geometry,mesh.material,mesh);
  }
  const rainbow=new T.Group();scene.add(rainbow);
  for(const [i,color] of [0xab79de,0x6289f9,0x84cd78,0xf9dd72,0xf5a047,0xe97766].entries()){
    const ring=new T.Mesh(new T.RingGeometry(49+i*.85,49.88+i*.85,48,1,0,Math.PI),new T.MeshBasicMaterial({color,transparent:true,opacity:.33,depthWrite:false,side:T.DoubleSide}));
    extras.push(ring.geometry,ring.material);rainbow.add(ring);
  }
  const dummy=new T.Object3D();
  let last=-1;
  return function update(t,kind,onTrain){
    const p=camera.position;
    rainbow.visible=!kind&&state.wet>.5;
    rainbow.position.set(p.x,p.y-9,p.z-92);
    clouds.material.color.setHex(kind?0x899295:0xffedd8);
    for(let i=0;i<90;i++){
      const group=Math.floor(i/5);
      dummy.position.set(p.x+(group*73+t*1.3)%200-100+i%5*4,p.y+34+group%5*4+Math.sin(i)*2,p.z+group*61%194-97);
      dummy.scale.set(7+i%3,3+i%4,5+i%5);dummy.rotation.set(.1,i,.2);
      dummy.updateMatrix();clouds.setMatrixAt(i,dummy.matrix);
    }
    clouds.instanceMatrix.needsUpdate=true;
    leaves.visible=p.x<-1000&&p.z<-1000&&kind!==2;
    if(leaves.visible){
      for(let i=0;i<90;i++){
        dummy.position.set(p.x+(i*9.3+t*1.7)%26-13,p.y+8-(i*43+t*1.3)%10,p.z+i*7.9%26-13);
        dummy.scale.setScalar(1);dummy.rotation.set(i+t,t*3,i);dummy.updateMatrix();leaves.setMatrixAt(i,dummy.matrix);
      }
      leaves.instanceMatrix.needsUpdate=true;
    }
    if(kind===1&&t>=last){
      const wood=Math.abs(p.z-650)<27&&(Math.abs(p.x)<6||Math.abs(p.x-800)<6);
      hud.audio._noiseBurst(.13,'bandpass',onTrain?3900:wood?850:1400,onTrain?9:wood?4:.75,.027);
      last=t+.06+Math.random()*.12;
    }
  };
}
