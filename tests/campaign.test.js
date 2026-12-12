import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Vector3 } from 'three';
import { WeaponSystem } from '../src/weapons.js';
import { VehicleAndAirManager } from '../src/vehicles.js';
import { SoldiersAIManager } from '../src/soldiersAI.js';

test('slot changes preserve the actual inventory until resupply', () => {
  const slots = Object.assign(Object.create(WeaponSystem.prototype), {
    audio: {playBoltCycle() {}, playReload() {}}, hud: {setScopeVisible() {}}, _rebuildViewmodel() {}
  });
  slots.equipLoadout();
  slots.pickupWeapon('bazooka');
  const first = slots.getActiveWeapon();
  first.mag = first.reserve = 0;
  slots.switchSlot(2);
  slots.pickupWeapon('panzerfaust');
  slots.switchSlot(1);
  assert.equal(slots.getActiveWeapon(), first);
  assert.equal(first.mag + first.reserve, 0);
  slots.resupplyAll();
  assert.equal(first.mag, first.magSize);
  assert.equal(first.reserve, first.reserveMax);
});

test('ordinary impacts progressively degrade both factions and wrecks detonate once', () => {
  for (const faction of ['axis','allied']) {
    let blasts = 0;
    const manager = Object.create(VehicleAndAirManager.prototype);
    manager.onExplosion = () => blasts++;
    const v = {faction,mesh:new Group(),hp:720,maxHp:720,drivable:true,combatActive:true};
    for (let i=0; i<2; i++) assert.equal(manager.damageVehicle(v,9999),false);
    assert.ok(manager.mobility(v)<1);
    assert.equal(manager.damageVehicle(v,9999),true);
    assert.equal(manager.damageVehicle(v,9999),false);
    assert.equal(blasts,1);
    assert.equal(v.combatActive,false);
  }
});

test('AI respects faction, occupied seats, and releases the driver on player takeover', () => {
  const ai = Object.create(SoldiersAIManager.prototype);
  const v = {mesh:new Group(),drivable:true,dimensions:new Vector3(3,3,4),faction:'axis'};
  ai.vehicles = {vehicles:[v]};
  ai.wasm = {resolveEntityMovement:(x,y,z)=>({x,z})};
  const actor = faction => ({faction,squadIndex:2,position:new Vector3(),group:new Group()});
  const tick = u => ai._updateCrew(u,()=>0);
  assert.equal(tick(actor('allied')),false);
  const driver = actor('axis');
  assert.equal(tick(driver),true);
  assert.equal(tick(actor('axis')),false);
  v.playerOccupied=true;
  assert.equal(tick(driver),false);
  assert.equal(driver.group.visible,true);
  assert.equal(v.driver,null);
});
