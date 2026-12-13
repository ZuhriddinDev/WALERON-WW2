import test from 'node:test';
import assert from 'node:assert/strict';
import {Beach} from '../src/beach.js';

test('both rosters include the human and replacement consumes one life',()=>{
  for(const team of [0,1]){
    const b=new Beach(team),first=b.player;
    assert.equal(b.units.filter(u=>u.team===team).length,100);
    b.hit(first,100);b.hit(first,100);
    assert.notEqual(b.player,first);
    assert.equal(b.player.team,team);
    assert.equal(b.left[team],99);
    for(const u of b.units)if(u.team===team)b.hit(u,100);
    assert.equal(b.winner,1-team);
  }
});
test('landing, Yuka movement, capture and timed defence',()=>{
  const b=new Beach(0);
  for(let i=0;i<350;i++)b.step(.05);
  assert.ok(b.units[0].p.z<64);
  assert.ok(b.units.every(u=>Number.isFinite(u.p.x+u.p.z)));
  b.player.p.set(0,0,-74);
  b.capture=11.99;
  for(const u of b.units)if(u.team)u.p.x=50;
  b.step(.05);
  assert.equal(b.stage,1);
  assert.equal(b.winner,undefined);
  const d=new Beach(1,1);
  for(let i=0;i<25;i++)d.step(.05);
  assert.equal(d.winner,1);
});

test('squad totals, AI support and fleet stay local to one match',()=>{
  const b=new Beach(1),other=new Beach(0);
  const first=b.units[0];
  b.hit(first,100);
  assert.equal(b.squads[0].live,9);
  assert.equal(other.squads[0].live,10);
  let fired=false;
  for(let i=0;i<410;i++)b.step(.05,a=>{if(b.support.includes(a))fired=true;});
  assert.ok(fired);
  assert.ok(b.support[0].p.z<58);
  assert.equal(other.support[0].p.z,58);
  assert.equal(b.left[0]+b.left[1],b.squads.reduce((n,s)=>n+s.live,0));
});

test('all maps and roster sizes advance from beach to inland victory',()=>{
  for(const size of [30,60,100])for(let map=0;map<5;map++){
    const b=new Beach(0,Infinity,size,map,2,4);
    assert.equal(b.units.length,2*size);
    assert.equal(b.squads.length,size/5);
    assert.ok(b.player.id<size);
    b.time=20;
    for(let stage=0;stage<3;stage++){
      for(const v of b.units)if(v.team)v.p.x=900;
      assert.equal(b.stage,stage);
      b.player.p.set(b.goal.x,0,b.goal.z);
      b.capture=11.99;
      b.step(.05);
    }
    assert.equal(b.winner,0);
  }
});
test('air events keep the original roster and announce a pilot',()=>{
  const b=new Beach(1,Infinity,60,4);
  b.time=23;
  b.step(.05);
  assert.equal(b.paras.length,3);
  assert.equal(b.units.length,120);
  b.time=50;
  b.step(.05);
  assert.ok(b.pilot);
  assert.ok(b.units.every(v=>Number.isFinite(v.p.x+v.p.z)));
});

test('oversized games never exceed 200 soldiers',()=>{
  for(const team of [0,1]){
    const g=new Beach(team,600,150);
    assert.equal(g.units.length,200);
    assert.equal(g.player.team,team);
    assert.deepEqual(g.left,[100,100]);
  }
});
