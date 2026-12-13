import * as T from 'three';

function batch(parent,geo,count,color,lit=false){
  const material=lit?new T.MeshStandardMaterial({color,flatShading:true}):new T.MeshBasicMaterial({color});
  const o=new T.InstancedMesh(geo,material,count);o.frustumCulled=false;parent.add(o);return o;
}
const dummy=new T.Object3D();
export function stamp(o,i,x,y,z,w,h,d,r=0,c){
  dummy.rotation.set(0,r,0);dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.updateMatrix();
  o.setMatrixAt(i,dummy.matrix);if(c)o.setColorAt(i,c);
}
export function refresh(o){o.instanceMatrix.needsUpdate=true;if(o.instanceColor)o.instanceColor.needsUpdate=true;}
export function sky(parent,sites){
  const n=sites.length;
  const smoke=batch(parent,new T.DodecahedronGeometry(),n*7,0x454144,true);
  const flames=batch(parent,new T.OctahedronGeometry(),n*5,0xffffff);
  const clouds=batch(parent,new T.DodecahedronGeometry(),64,0xddd1bf,true);
  const colors=[0xff5721,0xff9928,0xffcc65].map(c=>new T.Color(c));
  return {tick(t,p,height,wind=1){
    sites.forEach(([x,y,z,s],j)=>{
      for(let k=0;k<7;k++){
        const a=(k/7+t*.105+j*.18)%1,r=s*(.52+a*2.22)*Math.min(1,(1-a)*5);
        stamp(smoke,j*7+k,x+wind*a*a*7*s+Math.sin(t+j+k)*.26*s,y+s*(1.32+12*a),z+Math.cos(k)*s*.4,r,r*1.24,r,t*.21+k);
      }
      for(let k=0;k<5;k++){
        const r=(.51+.23*Math.sin(t*7+k*4+j))*s;
        stamp(flames,j*5+k,x+Math.sin(k*7)*s*.68,y+r,z+Math.cos(k*2)*s,r*.82,r*2.4,r,t+k,colors[k%3]);
      }
    });
    for(let i=0;i<64;i++){
      const j=i>>2;
      stamp(clouds,i,p.x+((j*53+t*1.6)%240)-120+5*(i%4),34+3*(i%3),p.z+((j*67)%240-120),13,2+i%3,9,i);
    }
    for(const o of [smoke,flames,clouds])refresh(o);
  },dispose(){for(const o of [smoke,flames,clouds]){o.dispose();o.geometry.dispose();o.material.dispose();}}};
}
