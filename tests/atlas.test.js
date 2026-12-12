import test from 'node:test';
import assert from 'node:assert/strict';
import {district,villages,railway,stops,weather,ground} from '../src/atlas.js';
import {bond,remember} from '../src/chronicle.js';
import {readFileSync} from 'node:fs';

test('all six villages and district edges',()=>{
  villages.forEach(([x,z],i)=>assert.equal(district(x,z),'Qishloq '+(i+1)));
  assert.equal(district(-1450,-1500),'O‘rmon');
  assert.ok(ground(1300,-1300)>40);
  assert.equal(ground(435,650),-2);
});
test('seven station stops with dwell and round trip',()=>{
  stops.forEach((z,i)=>{assert.equal(railway(i*48+10).z,z);assert.equal(railway(i*48+10).wait,2);});
  assert.deepEqual(railway(576),railway(0));
});
test('snow, river and mud recover after precipitation',()=>{
  const s={wet:0,snow:0,river:-.48};
  weather(s,1,100);assert.equal(s.wet,1);assert.ok(s.river>0);
  weather(s,2,100);assert.equal(s.snow,1);
  weather(s,0,100);assert.deepEqual(s,{wet:0,snow:0,river:-.48});
});
test('chapter retries cannot farm relationship points',()=>{
  const a={crew:{}},b=bond(a,1);
  remember(b,'Yordam',1,24);remember(b,'Yordam',1,24);
  assert.equal(b.trust,69);assert.equal(b.events.length,1);
  assert.equal(bond(JSON.parse(JSON.stringify(a)),1).friend,b.friend);
});
test('Blender city contains all 193 usable modules',()=>{
  const file=readFileSync('public/models/life/city.glb');
  const glb=JSON.parse(file.subarray(20,20+file.readUInt32LE(12)));
  const nodes=new Map(glb.nodes.map(n=>[n.name,n.mesh]));
  for(const [k,count] of Object.entries({front:20,roof:15,pane:30,door:20,furniture:108}))
    for(let i=0;i<count;i++)assert.ok(glb.meshes[nodes.get(k+i)]?.primitives.length);
});
