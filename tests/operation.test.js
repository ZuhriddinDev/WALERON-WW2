import test from 'node:test';
import assert from 'node:assert/strict';
import {Operation,coastX,beaches} from '../src/operation.js';
import {bounds} from '../src/beach.js';

test('seven milestones, local saves, both sides and all five beaches',()=>{
  for(let site=0;site<5;site++)for(const team of [0,1]){
    let g=new Operation(team,Infinity,50,site);
    assert.equal(g.units.length,100);
    const shores=beaches.map((_,i)=>coastX(i,site));
    assert.equal(new Set(shores).size,5);
    assert.ok(shores.every(x=>x>=bounds.west&&x<=bounds.east));
    g.marker={x:476,z:-70};
    for(let stage=0;stage<7;stage++){
      assert.equal(g.stage,stage);
      const snap=g.snapshot();
      g=Operation.restore(snap);
      assert.equal(g.seconds,Infinity);
      assert.equal(g.goal,g.goals[stage]);
      assert.equal(g.marker.x,476);
      g.time+=24;
      for(let n=0;n<280&&g.stage===stage&&g.winner===undefined;n++){
        const p=g.taskPoint;
        g.player.p.set(p.x,0,p.z);g.interact=true;
        g.progress(.05,0);
      }
    }
    assert.equal(g.winner,team);
  }
});

test('respawn retains the same player, squad and checkpoint',()=>{
  const g=new Operation(0,1800,20,0);
  g.next();g.next();g.next();
  const id=g.player.id;
  g.hit(g.player,200);
  assert.equal(g.left[0],19);
  const r=Operation.restore(g.snapshot());
  for(let i=0;i<65;i++)r.step(.05);
  assert.equal(r.player.id,id);
  assert.ok(r.player.hp>0);
  assert.equal(r.stage,3);
  assert.equal(r.left[0],20);
});

test('cannot advance without people or without a train',()=>{
  const g=new Operation(0);
  g.next();g.next();g.interact=true;
  g.progress(10,0);
  assert.equal(g.rescued,0);
  g.next();g.next();g.next();
  g.player.p.set(g.goal.x,0,g.goal.z);
  g.progress(10,0);
  assert.equal(g.stage,5);
});
