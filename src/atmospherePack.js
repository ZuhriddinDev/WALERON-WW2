import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

const assets=new Map();
export const catalog1940=[];
export const paint=new T.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.96});
let loaded;
export function loadAtmosphere(){
  return loaded??=new GLTFLoader().loadAsync('/models/life/atmosphere.glb').then(({scene})=>{
    scene.traverse(o=>{
      if(!o.isMesh)return;
      const geo=o.geometry;
      if(!geo.attributes.normal)geo.computeVertexNormals();
      geo.computeBoundingBox();assets.set(o.name,geo);
      if(o.name.endsWith('_0_0'))catalog1940.push(o.name.slice(0,-4));
    });
  }).catch(e=>{loaded=null;throw e;});
}
export function geometry(key,stage=0,lod=0){
  const geo=assets.get(key+'_'+stage+'_'+lod);
  if(!geo)throw Error('Atmosphere • '+key+' '+stage+' '+lod);
  return geo;
}
export function prop(key,parent,x,y,z,rotation=0,stage=0,lod=0){
  const o=new T.Mesh(geometry(key,stage,lod),paint);o.position.set(x,y,z);
  o.rotation.y=rotation;o.receiveShadow=true;parent.add(o);return o;
}
export function ridge(group,half,extra,snow,night,port){
  const points=[],indices=[],center=extra/2;
  for(let i=0;i<=144;i++){
    const a=i*Math.PI/72,x=Math.sin(a),z=Math.cos(a);
    const r=Math.min((half+52)/Math.abs(x),(half+center+52)/Math.abs(z));
    const h=port&&z<-.35?-12:24+8*Math.sin(a*6)+5*Math.sin(a*13)+2*Math.cos(a*27);
    for(const [dr,y] of [[0,-11],[38,h*.55],[76,h],[120,h*.67],[168,-16]]){
      points.push(x*(r+dr),y,center+z*(r+dr));
    }
    if(i)for(let j=0;j<4;j++){
      const k=i*5+j;
      indices.push(k-5,k,k+1,k-5,k+1,k-4);
    }
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setIndex(indices);g.computeVertexNormals();
  const obj=new T.Mesh(g,new T.MeshStandardMaterial({color:snow?0x99aaba:night?0x3c5063:0x627260,flatShading:true,side:T.DoubleSide}));
  obj.name='horizonRidges';group.add(obj);
}
