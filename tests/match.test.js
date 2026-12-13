import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Match} from '../match.js';
import {arenas} from '../src/arenaRules.js';

for(const [index,name] of arenas.entries()){
  test(name+' fills teams and replaces a bot without exceeding capacity',()=>{
    const match=new Match(index,true,0);
    const user={id:'player',team:1};
    assert.ok(match.join(user,0));
    const f=match.frame(0);
    assert.equal(f.units.length,index===4?120:20);
    assert.equal(user.unit.team,1);
    assert.equal(f.units.filter(u=>!u[5]).length,f.units.length-1);
    const x=user.unit.x;
    match.input(user,{yaw:0,move:0,side:1,role:3},1);
    match.step(100,.1);assert.ok(user.unit.x>x);
    match.step(600001,.1);assert.ok(match.result);
  });
}
test('front bots operate all three vehicle types and release seats',()=>{
  const match=new Match(4,false,0);
  for(let i=0;i<180;i++)match.step(i*100,.1);
  for(const role of [4,5,6])assert.ok(match.units.some(u=>u.role===role));
  const driver=match.units.find(u=>u.role===4),seat=driver.seat;
  match.release(driver);assert.equal(seat.driver,null);
  match.score[1]=60;match.step(19000,.1);assert.equal(match.result.winner,1);
});
