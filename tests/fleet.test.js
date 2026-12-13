import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Group, Vector3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {readdirSync} from 'node:fs';
import {runningGear} from '../src/runningGear.js';

test('fleet exports parse with baked vertex colours',async()=>{
  const fleet=readdirSync('public/models/fleet').map(name=>({path:'models/fleet/'+name}));
  assert.equal(fleet.length,9);
  for(const {path} of fleet){
    const data=readFileSync('public/'+path);
    const {scene}=await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.length),'');
    let vertices=0;
    scene.traverse(o=>{
      if(!o.isMesh)return;
      assert.ok(o.geometry.attributes.color,path);
      vertices+=o.geometry.attributes.position.count;
    });
    assert.ok(vertices>0);
  }
});

test('tread and wheel animation reverses with distance and turns in place',()=>{
  for(const isJeep of [true,false]){
    const v={mesh:new Group(),dimensions:new Vector3(3,2,6),speed:0,turnVel:0,isJeep};
    const {batch,update}=runningGear(v);
    const a=batch.instanceMatrix.array,initial=a.slice();
    v.speed=3;update(.1);
    assert.ok(a.every(Number.isFinite));
    assert.notDeepEqual(a,initial);
    v.speed=-3;update(.1);
    assert.ok(a.every((n,i)=>Math.abs(n-initial[i])<.00001));
    v.speed=0;v.turnVel=1;update(.1);
    assert.equal(a.every((n,i)=>Math.abs(n-initial[i])<.00001),isJeep);
  }
});
