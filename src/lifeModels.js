import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

export const types=[];
const meshes=new Map();
const paint=new T.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.94});
let ready;
export function loadLife(){
  return ready??=loadPack('frontlife',true).catch(e=>{ready=null;throw e;});
}
let city;
export function loadCity(){
  return city??=loadPack('city',false).catch(e=>{city=null;throw e;});
}
function loadPack(file,base){
  return new GLTFLoader().loadAsync('/models/life/'+file+'.glb').then(({scene})=>{
    scene.updateMatrixWorld();
    for(const node of scene.children){
      const positions=[],colors=[],v=new T.Vector3();
      node.traverse(o=>{
        if(!o.isMesh)return;
        const geom=o.geometry,ix=geom.index,attr=geom.attributes.position,c=o.material.color;
        for(let i=0;i<(ix?.count??attr.count);i++){
          v.fromBufferAttribute(attr,ix?ix.getX(i):i).applyMatrix4(o.matrixWorld);
          positions.push(v.x,v.y,v.z);colors.push(c.r,c.g,c.b);
        }
      });
      const geometry=new T.BufferGeometry();
      geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
      geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      geometry.computeVertexNormals();geometry.computeBoundingBox();
      meshes.set(node.name,geometry);
      if(base&&node.name.endsWith('_0'))types.push(node.name.slice(0,-2));
    }
    if(!base)return;
    types.sort();
    for(const key of types)for(let level=0;level<3;level++)if(!meshes.has(key+'_'+level))throw Error(key);
    if(types.length!==30)throw Error('Incomplete Blender model set');
  });
}
export function model(key,level=0,count=0){
  const geometry=meshes.get(key+'_'+level)||meshes.get(key);
  if(!geometry)throw Error('Missing model '+key);
  const o=count?new T.InstancedMesh(geometry,paint,count):new T.Mesh(geometry,paint);
  o.name=key;o.receiveShadow=true;
  return o;
}
