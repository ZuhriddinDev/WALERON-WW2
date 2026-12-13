import test from 'node:test';
import assert from 'node:assert/strict';
import {createWW2Soldier,animateWW2Soldier} from '../src/soldierRig.js';
import clips from '../src/motion.json' with {type:'json'};

test('Blender clips bind to both factions and loop without a pose jump',()=>{
  for(const side of ['allied','axis']){
    const rig=createWW2Soldier(side);
    for(const [name,tracks] of Object.entries(clips)){
      if(name==='drive')continue;
      for(const [key,field,axis,curve] of tracks){
        assert.ok(rig[key].isBone);
        assert.equal(typeof rig[key][field][axis],'number');
        assert.equal(curve.length,65);
        assert.ok(Math.abs(curve[0]-curve[64])<.0001);
      }
    }
    for(const state of [{},{patient:true},{fatigue:1},{crouching:true},{cachedTargetPos:true}]){
      const u={walkPhase:0,...state};
      for(let i=0;i<150;i++){
        rig.detail(i%3);
        animateWW2Soldier(rig,u,1/60,i>20);
        rig.root.updateMatrixWorld(true);
        assert.ok(rig.leftKneePivot.matrixWorld.elements.every(Number.isFinite));
      }
    }
  }
});
