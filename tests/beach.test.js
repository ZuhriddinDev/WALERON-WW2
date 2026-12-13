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
  assert.equal(b.winner,0);
  const d=new Beach(1,1);
  for(let i=0;i<25;i++)d.step(.05);
  assert.equal(d.winner,1);
});
