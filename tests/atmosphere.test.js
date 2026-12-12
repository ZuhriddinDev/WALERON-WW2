import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Group} from 'three';
import {ridge} from '../src/atmospherePack.js';

test('Blender atmosphere pack has 300 families, three LODs and staged structures',()=>{
  const b=readFileSync('public/models/life/atmosphere.glb');
  const glb=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)));
  const names=new Map(glb.nodes.map(n=>[n.name,n.mesh]));
  const counts={ruin:25,works:20,camp:25,wreck:15,street:35,farm:30,room:40,tree:25,ground:30,rail:20,port:15,person:20};
  assert.equal(Object.values(counts).reduce((a,b)=>a+b),300);
  for(const [type,count] of Object.entries(counts))for(let i=0;i<count;i++){
    const steps=type==='ruin'||type==='farm'&&i%5===0?4:1;
    for(let stage=0;stage<steps;stage++)for(let level=0;level<3;level++){
      const key=[type,i,stage,level].join('_');
      const mesh=glb.meshes[names.get(key)];
      assert.ok(mesh,key);
      const a=mesh.primitives[0].attributes;
      assert.ok(glb.accessors[a.POSITION].count>=8);
      assert.equal(glb.accessors[a.POSITION].count,glb.accessors[a.COLOR_0].count);
    }
  }
});

test('horizon stays outside all four playable edges and avoids isolated spikes',()=>{
  for(const half of [160,225]){
    const group=new Group();
    ridge(group,half,60,false,false,false);
    const g=group.children[0].geometry,p=g.attributes.position;
    for(let i=0;i<p.count;i++){
      assert.ok(Math.abs(p.getX(i))>=half+25||Math.abs(p.getZ(i)-30)>=half+55);
      assert.ok(p.getY(i)<40);
    }
    g.dispose();group.children[0].material.dispose();
  }
});
