import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ending} from '../src/story.js';

test('the shipped Blender pack has 30 complete families and 3 usable meshes per family',()=>{
  const bytes=readFileSync(new URL('../public/models/life/frontlife.glb',import.meta.url));
  assert.equal(bytes.toString('ascii',0,4),'glTF');
  assert.equal(bytes.readUInt32LE(8),bytes.length);
  const gltf=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
  const families=new Map();
  for(const node of gltf.nodes){
    const [,key,lod]=node.name.match(/^([a-z]+)_([012])$/);
    const triangles=gltf.meshes[node.mesh].primitives.reduce((n,p)=>n+gltf.accessors[p.indices].count/3,0);
    if(!families.has(key))families.set(key,[]);
    families.get(key)[Number(lod)]=triangles;
  }
  assert.equal(families.size,30);
  for(const [key,[near,mid,far]] of families){
    assert.ok(near>=mid && mid>=far && far>0,key);
  }
});

test('the radio decision and rescues lead to three distinct outcomes',t=>{
  const flags=new Set();
  const prev=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:key=>flags.has(key)?'1':null
  }});
  t.after(()=>{
    if(prev)Object.defineProperty(globalThis,'localStorage',prev);
    else delete globalThis.localStorage;
  });
  const refused=ending();
  flags.add('wal_broadcast');
  const partial=ending();
  for(const name of ['civilians','sailors','commander'])flags.add('wal_'+name);
  assert.equal(new Set([refused,partial,ending()]).size,3);
  flags.delete('wal_commander');
  assert.equal(ending(),partial);
});

import {validateMap} from '../src/mapValidation.js';
test('sandbox maps preserve old bounds and validate resized team spawns',()=>{
  const catalog=['Nemis','Ittifoqchi'];
  const map={version:2,time:'Kun',weather:'Ochiq',goal:'Sayohat',items:[],heights:Array(6561).fill(0),paint:Array(6561).fill(0)};
  assert.equal(validateMap(map,catalog),map);
  map.items=[['Nemis',1600,0,0],['Ittifoqchi',-1600,0,0]];
  assert.throws(()=>validateMap(map,catalog));
  map.size=3200;assert.equal(validateMap(map,catalog).size,3200);
  for(const n of [63,4001,Infinity,NaN,80.5])assert.throws(()=>validateMap({...map,size:n},catalog));
});
