// src/soldiersAI.js
// Rigged (65-Joint Mixamo) + Tactical Infantry Soldiers with Bone-Socketed 2-Handed Weapon Grips,
// Faction-Accurate Randomized Loadouts, Dedicated Axis Flamethrower Trooper (with explosive back fuel tank!),
// Call of Duty Tactical AI (Cover, Flanking, Frag & Smoke Grenades, MG/Artillery Manning),
// and REALISTIC FINITE ALLIED MORTALITY (NO immortal allies!).

import * as THREE from 'three';
import { resolveRigBones } from './assetManager.js';
import { pickRandomFactionWeapon, WEAPON_CATALOG } from './weapons.js';

const AXIS_ROLE_BLUEPRINTS = [
  { role: 'rifleman', modelKey: 'soldier_axis_sniper', wpnCat: 'rifle', hp: 95, rpmDelay: 1.25, range: 95, dmg: 12 },
  { role: 'smg', modelKey: 'soldier_axis_officer', wpnCat: 'smg', hp: 100, rpmDelay: 0.42, range: 68, dmg: 8 },
  { role: 'sniper', modelKey: 'soldier_axis_sniper', wpnCat: 'sniper', hp: 85, rpmDelay: 2.1, range: 150, dmg: 24 },
  { role: 'heavy_mg', modelKey: 'soldier_axis_officer', wpnCat: 'lmg', hp: 135, rpmDelay: 0.26, range: 88, dmg: 9 },
  { role: 'grenadier', modelKey: 'soldier_axis_sniper', wpnCat: 'smg', hp: 105, rpmDelay: 0.65, range: 72, dmg: 9, throwsGrenades: true, throwsSmoke: true },
  { role: 'flamethrower', modelKey: 'soldier_axis_flamer', wpnCat: 'flamer', hp: 245, rpmDelay: 0.14, range: 16, dmg: 14, isFlamer: true },
];

const ALLIED_ROLE_BLUEPRINTS = [
  { role: 'officer', modelKey: 'soldier_allied_officer', wpnCat: 'smg', hp: 120, rpmDelay: 0.55, throwsSmoke: true },
  { role: 'rifleman', modelKey: 'soldier_allied_officer', wpnCat: 'rifle', hp: 100, rpmDelay: 0.95, throwsGrenades: true },
  { role: 'heavy_mg', modelKey: 'soldier_allied_officer', wpnCat: 'lmg', hp: 115, rpmDelay: 0.32 },
  { role: 'smg', modelKey: 'soldier_allied_officer', wpnCat: 'smg', hp: 100, rpmDelay: 0.52, throwsSmoke: true },
];

const _tmpV1 = new THREE.Vector3();
const _tmpV2 = new THREE.Vector3();
const _tmpQ1 = new THREE.Quaternion();
const _tmpQ2 = new THREE.Quaternion();
const _tmpQ3 = new THREE.Quaternion();
const _tmpS1 = new THREE.Vector3();

// Aims a bone's local +Y axis (bone->child direction) to match desiredDirWorld in character-root space
function aimBoneWorldDir(bone, desiredDirWorld) {
  if (!bone || !bone.parent) return;
  bone.parent.updateMatrixWorld(true);
  bone.updateMatrixWorld(true);
  bone.getWorldQuaternion(_tmpQ1);
  _tmpV1.set(0, 1, 0).applyQuaternion(_tmpQ1).normalize();
  _tmpV2.copy(desiredDirWorld).normalize();
  if (_tmpV1.dot(_tmpV2) < -0.999) {
    _tmpQ2.setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI);
  } else {
    _tmpQ2.setFromUnitVectors(_tmpV1, _tmpV2);
  }
  _tmpQ2.multiply(_tmpQ1); // desired world quaternion
  bone.parent.getWorldQuaternion(_tmpQ3).invert();
  bone.quaternion.copy(_tmpQ3.multiply(_tmpQ2));
  bone.updateMatrixWorld(true);
}

// Records a bone's posed quaternion and its parent-local equivalent of character +X/+Y/+Z axes
function captureBonePoseBasis(bone) {
  if (!bone || !bone.parent) return;
  bone.parent.updateMatrixWorld(true);
  bone.parent.getWorldQuaternion(_tmpQ1).invert();
  bone.userData.poseQuat = bone.quaternion.clone();
  bone.userData.posePos = bone.position.clone();
  bone.userData.charX = new THREE.Vector3(1, 0, 0).applyQuaternion(_tmpQ1).normalize();
  bone.userData.charY = new THREE.Vector3(0, 1, 0).applyQuaternion(_tmpQ1).normalize();
  bone.userData.charZ = new THREE.Vector3(0, 0, 1).applyQuaternion(_tmpQ1).normalize();
}

// Applies a clean character-space axis rotation ON TOP of the bone's saved poseQuat (never corrupts rest bind!)
function applyBoneCharRot(bone, rx = 0, ry = 0, rz = 0) {
  if (!bone || !bone.userData?.poseQuat) return;
  _tmpQ1.identity();
  if (rx !== 0) {
    _tmpQ2.setFromAxisAngle(bone.userData.charX, rx);
    _tmpQ1.premultiply(_tmpQ2);
  }
  if (ry !== 0) {
    _tmpQ2.setFromAxisAngle(bone.userData.charY, ry);
    _tmpQ1.premultiply(_tmpQ2);
  }
  if (rz !== 0) {
    _tmpQ2.setFromAxisAngle(bone.userData.charZ, rz);
    _tmpQ1.premultiply(_tmpQ2);
  }
  bone.quaternion.copy(_tmpQ1).multiply(bone.userData.poseQuat);
}

export class SoldiersAIManager {
  constructor({ scene, assetManager, wasm, audio, vehicles, onDropLoot, onAiGrenade, onFlamePuff, onExplosion, onAllyFallen }) {
    this.scene = scene;
    this.assetManager = assetManager;
    this.wasm = wasm;
    this.audio = audio;
    this.vehicles = vehicles;
    this.onDropLoot = onDropLoot;
    this.onAiGrenade = onAiGrenade;
    this.onFlamePuff = onFlamePuff;
    this.onExplosion = onExplosion;
    this.onAllyFallen = onAllyFallen;

    this.allies = [];
    this.enemies = [];
    this.bloodParticles = [];
    this.bloodDecals = [];

    this._bloodGeo = new THREE.DodecahedronGeometry(0.06, 0);
    this._bloodMat = new THREE.MeshBasicMaterial({ color: 0xb81111 });
    this._decalGeo = new THREE.CircleGeometry(0.68, 7);
    this._decalGeo.rotateX(-Math.PI / 2);
    this._decalMat = new THREE.MeshBasicMaterial({
      color: 0x5c0a0a, transparent: true, opacity: 0.82, depthWrite: false,
    });
  }

  clear() {
    for (const a of this.allies) this.scene.remove(a.group);
    for (const e of this.enemies) this.scene.remove(e.group);
    for (const b of this.bloodParticles) this.scene.remove(b.mesh);
    for (const d of this.bloodDecals) this.scene.remove(d);
    this.allies.length = 0;
    this.enemies.length = 0;
    this.bloodParticles.length = 0;
    this.bloodDecals.length = 0;
  }

  spawnSquadmate({ x, z, squadIndex = 0, getTerrainHeight }) {
    const bp = squadIndex === 0
      ? ALLIED_ROLE_BLUEPRINTS[0]
      : ALLIED_ROLE_BLUEPRINTS[1 + (squadIndex % (ALLIED_ROLE_BLUEPRINTS.length - 1))];
    const wDef = pickRandomFactionWeapon('allied', bp.wpnCat);

    const unit = this._buildUnit({
      assetKey: bp.modelKey,
      weaponDef: wDef,
      role: bp.role,
      faction: 'allied',
      x,
      z,
      hp: bp.hp, // REALISTIC FINITE HP (100-120 HP) — NO IMMORTAL ALLIES!
      isBoss: false,
      squadIndex,
      classDef: bp,
      getTerrainHeight,
    });
    if (unit) this.allies.push(unit);
    return unit;
  }

  spawnEnemy({ x, z, classIndex = null, hpOverride = null, isBoss = false, forceFlamer = false, getTerrainHeight }) {
    let bp;
    let wDef;

    if (isBoss) {
      bp = { role: 'boss', modelKey: 'soldier_axis_officer', wpnCat: 'smg', hp: 460, rpmDelay: 0.28, range: 115, dmg: 12, throwsGrenades: true };
      wDef = WEAPON_CATALOG.stg44;
    } else if (forceFlamer) {
      bp = AXIS_ROLE_BLUEPRINTS[5];
      wDef = WEAPON_CATALOG.flamethrower;
    } else {
      const idx = classIndex !== null ? classIndex : this.enemies.length;
      // Spawn dedicated Flamethrower Trooper every ~6th enemy on combat maps!
      bp = AXIS_ROLE_BLUEPRINTS[idx % AXIS_ROLE_BLUEPRINTS.length];
      wDef = bp.isFlamer ? WEAPON_CATALOG.flamethrower : pickRandomFactionWeapon('axis', bp.wpnCat);
    }

    const unit = this._buildUnit({
      assetKey: bp.modelKey,
      weaponDef: wDef,
      role: bp.role,
      faction: 'axis',
      x,
      z,
      hp: hpOverride || bp.hp,
      isBoss,
      classDef: bp,
      getTerrainHeight,
    });
    if (unit) this.enemies.push(unit);
    return unit;
  }

  _buildUnit({ assetKey, weaponDef, role, faction, x, z, hp, isBoss, squadIndex = 0, classDef = {}, getTerrainHeight }) {
    // Fallback safely if a specific model wasn't in chapter batch
    const cloned =
      this.assetManager.cloneAsset(assetKey) ||
      this.assetManager.cloneAsset(faction === 'allied' ? 'soldier_allied_classic' : 'soldier_axis_classic');
    if (!cloned) return null;

    const group = new THREE.Group();
    const y = getTerrainHeight ? getTerrainHeight(x, z) : 0;

    const body = cloned.object;
    if (isBoss) body.scale.multiplyScalar(1.1);
    group.add(body);
    // Keep group at world origin (identity) while computing exact bone poses & hand-bone weapon mount!
    group.updateMatrixWorld(true);

    const isRigged = Boolean(cloned.hasSkinnedMesh);
    const bones = isRigged ? resolveRigBones(body) : {};
    const hasArmBones = Boolean(isRigged && bones.rightArm && bones.rightForeArm && bones.rightHand && bones.leftArm && bones.leftForeArm);

    // Attach .GLB Weapon directly to real RightHand bone with procedural 2-handed aiming stance!
    const wpnClone = this.assetManager.cloneAsset(weaponDef.assetKey);
    const isPistol = weaponDef.weaponClass === 'pistol';
    let weaponRig = new THREE.Group();
    let muzzleFlash = null;

    if (hasArmBones) {
      // 1. Pose Right Arm & Right Forearm into shoulder-braced trigger grip (RightHand near z ~ 0.30, y ~ 1.32)
      aimBoneWorldDir(bones.rightArm, new THREE.Vector3(-0.28, -0.62, 0.73));
      aimBoneWorldDir(bones.rightForeArm, new THREE.Vector3(0.42, 0.44, 0.80));
      group.updateMatrixWorld(true);

      // 2. Measure exact RightHand world position, then extend Left Arm + Left Forearm onto the rifle forend (~20cm ahead!)
      const rhPos = new THREE.Vector3();
      bones.rightHand.getWorldPosition(rhPos);
      aimBoneWorldDir(bones.leftArm, new THREE.Vector3(-0.34, -0.14, 0.93));
      group.updateMatrixWorld(true);

      const lElbowPos = new THREE.Vector3();
      bones.leftForeArm.getWorldPosition(lElbowPos);
      const forendTarget = rhPos.clone().add(new THREE.Vector3(0.0, 0.015, isPistol ? 0.04 : 0.24));
      const leftForeDir = forendTarget.sub(lElbowPos);
      if (leftForeDir.lengthSq() > 0.0001) {
        aimBoneWorldDir(bones.leftForeArm, leftForeDir);
      }
      group.updateMatrixWorld(true);

      // 3. Attach weaponRig directly to bones.rightHand with exact world-scale & world-orientation compensation!
      bones.rightHand.getWorldQuaternion(_tmpQ1);
      bones.rightHand.getWorldScale(_tmpS1);
      const invScale = 1 / Math.max(0.001, _tmpS1.x);
      weaponRig.scale.setScalar(invScale);
      // Cancel RightHand's bone roll so weaponRig's +Z points straight forward (+Z) and +Y points straight up (+Y)
      weaponRig.quaternion.copy(_tmpQ1).invert();
      weaponRig.position.set(0, 0, 0);

      if (wpnClone) {
        const gun = wpnClone.object;
        gun.scale.setScalar(0.94);
        // Normalized weapons point muzzle toward -Z; rotate Y by PI so muzzle points +Z (forward)
        gun.rotation.set(0, Math.PI, 0);
        // Place grip/receiver right in RightHand palm so forend extends straight through LeftHand!
        gun.position.set(0, 0.025, isPistol ? 0.07 : 0.17);
        weaponRig.add(gun);
      }
      bones.rightHand.add(weaponRig);

      // 4. Save clean combat pose basis for all animated bones (legs, spine, arms, hips)
      for (const bk of ['hips', 'spine', 'spine1', 'spine2', 'rightArm', 'rightForeArm', 'leftArm', 'leftForeArm', 'leftUpLeg', 'leftLeg', 'rightUpLeg', 'rightLeg']) {
        if (bones[bk]) captureBonePoseBasis(bones[bk]);
      }

      // Muzzle flash mounted directly on weaponRig at real barrel tip!
      muzzleFlash = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.11, 0),
        new THREE.MeshBasicMaterial({ color: classDef.isFlamer ? 0xff7b1c : 0xffe07a, transparent: true, opacity: 0 })
      );
      muzzleFlash.position.set(0, 0.05, isPistol ? 0.28 : 0.66);
      weaponRig.add(muzzleFlash);
    } else {
      // Full Shoulder-to-Hand 2-Handed Combat Arm Rig for static (0-bone) soldier models
      weaponRig.position.set(0.05, isBoss ? 1.38 : 1.27, 0.34);
      const sleeveColor = faction === 'axis' ? (isBoss ? 0x2f3136 : 0x454f48) : 0x626348;
      const sleeveMat = new THREE.MeshStandardMaterial({ color: sleeveColor, roughness: 0.85, flatShading: true });
      const gloveMat = new THREE.MeshStandardMaterial({ color: 0x362a21, roughness: 0.8, flatShading: true });

      const rUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.044, 0.26, 6), sleeveMat);
      rUpper.position.set(0.20, 0.06, -0.22);
      rUpper.rotation.set(0.65, 0, -0.22);
      const rFore = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.038, 0.28, 6), sleeveMat);
      rFore.position.set(0.13, -0.04, -0.06);
      rFore.rotation.set(Math.PI * 0.45, 0, -0.45);
      const rHand = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.075, 0.085), gloveMat);
      rHand.position.set(0.02, -0.045, 0.03);

      const lUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.044, 0.26, 6), sleeveMat);
      lUpper.position.set(-0.24, 0.05, -0.20);
      lUpper.rotation.set(0.75, 0, 0.26);
      const lFore = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.036, 0.34, 6), sleeveMat);
      lFore.position.set(-0.13, -0.05, 0.05);
      lFore.rotation.set(Math.PI * 0.46, 0, 0.62);
      const lHand = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.072, 0.088), gloveMat);
      lHand.position.set(-0.015, -0.048, 0.21);

      weaponRig.add(rUpper, rFore, rHand, lUpper, lFore, lHand);
      if (wpnClone) {
        const gun = wpnClone.object;
        gun.scale.setScalar(0.90);
        gun.position.set(0, 0, 0.14);
        gun.rotation.y = Math.PI;
        weaponRig.add(gun);
      }
      group.add(weaponRig);

      muzzleFlash = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.11, 0),
        new THREE.MeshBasicMaterial({ color: classDef.isFlamer ? 0xff7b1c : 0xffe07a, transparent: true, opacity: 0 })
      );
      muzzleFlash.position.set(0.06, 1.28, 0.92);
      group.add(muzzleFlash);
    }

    // Move soldier group to final battlefield spawn coordinates AFTER bone posing & weapon mount
    group.position.set(x, y, z);

    let flameLight = null;
    if (classDef.isFlamer) {
      flameLight = new THREE.PointLight(0xff7722, 0, 14);
      flameLight.position.set(0, 1.35, 1.2);
      group.add(flameLight);
    }

    if (faction === 'allied' || isBoss || classDef.isFlamer) {
      const badgeColor = isBoss ? 0xff2b2b : classDef.isFlamer ? 0xff8c1a : 0x5be36b;
      const badge = new THREE.Mesh(
        new THREE.OctahedronGeometry(isBoss ? 0.16 : 0.085, 0),
        new THREE.MeshBasicMaterial({ color: badgeColor })
      );
      badge.position.set(0, isBoss ? 2.28 : 2.06, 0);
      group.add(badge);
    }

    this.scene.add(group);

    return {
      faction,
      role,
      weaponId: weaponDef.id,
      weaponDef,
      isBoss,
      isFlamer: Boolean(classDef.isFlamer),
      isRigged: hasArmBones,
      bones,
      crouchLerp: 0,
      strideLerp: 0,
      squadIndex,
      classDef,
      group,
      body,
      weaponRig,
      muzzleFlash,
      flameLight,
      flashTimer: 0,
      recoilKick: 0,
      flinchTimer: 0,
      position: group.position,
      hp,
      maxHp: hp,
      dead: false,
      deathFall: 0,
      crouching: false,
      crouchTimer: 2 + Math.random() * 4,
      shootCooldown: 0.7 + Math.random() * 1.4,
      grenadeCooldown: 7.0 + Math.random() * 7.0,
      smokeCooldown: 10.0 + Math.random() * 8.0,
      strafeDir: Math.random() < 0.5 ? -1 : 1,
      strafeTimer: 1.4 + Math.random() * 2.2,
      walkPhase: Math.random() * Math.PI * 2,
      mannedEmplacement: null,
    };
  }

  getAliveEnemyCount() {
    let cnt = 0;
    for (let i = 0; i < this.enemies.length; i++) if (!this.enemies[i].dead) cnt++;
    return cnt;
  }

  _spawnBloodSplatter(point, count = 8) {
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(this._bloodGeo, this._bloodMat);
      mesh.position.copy(point);
      this.scene.add(mesh);
      this.bloodParticles.push({
        mesh,
        vel: new THREE.Vector3((Math.random() - 0.5) * 4.8, 1.2 + Math.random() * 3.0, (Math.random() - 0.5) * 4.8),
        life: 0.45 + Math.random() * 0.25,
      });
    }
  }

  _spawnGroundBloodDecal(x, y, z) {
    if (this.bloodDecals.length > 48) {
      const old = this.bloodDecals.shift();
      this.scene.remove(old);
    }
    const decal = new THREE.Mesh(this._decalGeo, this._decalMat);
    decal.position.set(x, y + 0.04, z);
    decal.rotation.z = Math.random() * Math.PI * 2;
    decal.scale.setScalar(0.75 + Math.random() * 0.65);
    this.scene.add(decal);
    this.bloodDecals.push(decal);
  }

  // Swept segment test returning exact closest hit distance T so solid cover ALWAYS blocks bullets first!
  testSegmentHitEnemies(p0, p1, baseDamage) {
    const seg = new THREE.Vector3().subVectors(p1, p0);
    const segLen = seg.length();
    if (segLen < 0.00001) return null;
    const bulletDir = seg.clone().divideScalar(segLen);

    let bestHit = null;
    let bestT = 2.0;

    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.dead) continue;

      const ex = e.position.x, ey = e.position.y, ez = e.position.z;
      const effH = e.crouching ? 1.35 : e.isBoss ? 2.05 : 1.9;

      const t = Math.max(
        0,
        Math.min(1, ((ex - p0.x) * seg.x + (ez - p0.z) * seg.z) / (seg.x * seg.x + seg.z * seg.z + 0.0001))
      );
      if (t >= bestT) continue;

      const hx = p0.x + seg.x * t;
      const hy = p0.y + seg.y * t;
      const hz = p0.z + seg.z * t;

      const rad = e.isBoss || e.isFlamer ? 0.54 : 0.45;
      const dx = hx - ex, dz = hz - ez;
      if (dx * dx + dz * dz <= rad * rad && hy >= ey && hy <= ey + effH) {
        const isHeadshot = hy >= ey + effH * 0.74;
        // Flamethrower Back Fuel Tank Weak-Point Check!
        const soldierFwd = new THREE.Vector3(Math.sin(e.group.rotation.y), 0, Math.cos(e.group.rotation.y));
        const isFuelTankHit = e.isFlamer && !isHeadshot && hy >= ey + 0.85 && bulletDir.dot(soldierFwd) > 0.35;

        bestT = t;
        bestHit = {
          enemy: e,
          isHeadshot: isHeadshot || isFuelTankHit,
          isFuelTankHit,
          distance: t * segLen,
          point: new THREE.Vector3(hx, hy, hz),
        };
      }
    }

    if (bestHit) {
      const mult = bestHit.isFuelTankHit ? 3.2 : bestHit.isHeadshot ? 2.5 : 1.0;
      this._spawnBloodSplatter(bestHit.point, bestHit.isHeadshot ? 12 : 7);
      const killed = this.damageUnit(bestHit.enemy, baseDamage * mult, bestHit.isFuelTankHit);
      return { ...bestHit, killed };
    }
    return null;
  }

  damageUnit(unit, dmg, fuelTankExplode = false) {
    if (!unit || unit.dead) return false;
    unit.hp -= dmg;
    unit.flinchTimer = 0.22;

    if (unit.hp <= 0) {
      unit.dead = true;
      unit.hp = 0;
      if (unit.flameLight) unit.flameLight.intensity = 0;

      // Release any manned MG/Artillery emplacement so another soldier or player can take over!
      if (unit.mannedEmplacement) {
        unit.mannedEmplacement.operator = null;
        unit.mannedEmplacement = null;
      }

      this._spawnGroundBloodDecal(unit.position.x, unit.position.y, unit.position.z);

      // Dramatic Low-Poly Fuel Tank Explosion when Axis Flamethrower Trooper's fuel tank blows!
      if ((unit.isFlamer && (fuelTankExplode || Math.random() < 0.45)) && this.onExplosion) {
        this.onExplosion(unit.position.clone().add(new THREE.Vector3(0, 1.2, 0)), 10.5, 190, 'fuel_tank');
      }

      if (unit.faction === 'axis' && this.onDropLoot) {
        this.onDropLoot(unit.weaponId, unit.position.clone(), Math.random() < 0.55);
      } else if (unit.faction === 'allied' && this.onAllyFallen) {
        this.onAllyFallen(unit);
      }
      return true;
    }
    return false;
  }

  applyExplosionDamage(center, radius, maxDamage, source = 'frag') {
    let kills = 0;
    const hitList = (arr) => {
      for (let i = 0; i < arr.length; i++) {
        const u = arr[i];
        if (u.dead) continue;
        const d = u.position.distanceTo(center);
        if (d <= radius) {
          const falloff = 1 - d / (radius * 1.15);
          this._spawnBloodSplatter(u.position.clone().add(new THREE.Vector3(0, 1.1, 0)), 7);
          if (this.damageUnit(u, maxDamage * falloff)) kills++;
        }
      }
    };
    hitList(this.enemies);
    // Friendly/enemy explosives also realistically kill Allied soldiers caught in blast!
    if (source !== 'player_shell') hitList(this.allies);
    return kills;
  }

  applyFlameConeDamage(origin, dir, maxDist, dmg, owner = 'player', onPlayerBurn = null, playerPos = null) {
    const targets = owner === 'player' ? this.enemies : this.allies;
    for (const u of targets) {
      if (u.dead) continue;
      const toU = u.position.clone().add(new THREE.Vector3(0, 1.1, 0)).sub(origin);
      const d = toU.length();
      if (d < maxDist && d > 0.2) {
        toU.divideScalar(d);
        if (toU.dot(dir) > 0.82) this.damageUnit(u, dmg);
      }
    }
    if (owner === 'enemy' && playerPos && onPlayerBurn) {
      const toP = playerPos.clone().add(new THREE.Vector3(0, 1.0, 0)).sub(origin);
      const d = toP.length();
      if (d < maxDist && d > 0.2 && toP.divideScalar(d).dot(dir) > 0.82) {
        onPlayerBurn(dmg);
      }
    }
  }

  _animateSoldierRig(u, dt, isMoving) {
    // Real skeletal bone animation (pose-relative character-space rotations — NEVER corrupts bind pose!)
    if (u.isRigged && u.bones.hips && u.bones.rightArm) {
      const b = u.bones;
      u.crouchLerp = THREE.MathUtils.lerp(u.crouchLerp, u.crouching ? 1 : 0, Math.min(1, dt * 9));
      u.strideLerp = THREE.MathUtils.lerp(u.strideLerp, isMoving ? 1 : 0, Math.min(1, dt * 10));
      u.walkPhase += dt * (isMoving ? 9.6 : 1.8);

      const swing = Math.sin(u.walkPhase) * 0.62 * u.strideLerp;
      const crouchThigh = -0.68 * u.crouchLerp;
      const crouchKnee = 1.18 * u.crouchLerp;

      // Leg stride: negative charX swings thigh forward (+Z), positive charX bends knee backward (-Z)
      applyBoneCharRot(b.leftUpLeg, crouchThigh - swing, 0, 0);
      applyBoneCharRot(b.rightUpLeg, crouchThigh + swing, 0, 0);
      applyBoneCharRot(b.leftLeg, crouchKnee + Math.max(0, swing * 0.95), 0, 0);
      applyBoneCharRot(b.rightLeg, crouchKnee + Math.max(0, -swing * 0.95), 0, 0);

      // Subtle hip bounce on walk + drop height on crouch
      if (b.hips.userData?.posePos) {
        const dropY = -0.18 * u.crouchLerp + Math.abs(Math.sin(u.walkPhase)) * 0.025 * u.strideLerp;
        b.hips.position.copy(b.hips.userData.posePos).addScaledVector(b.hips.userData.charY, dropY);
      }

      // Spine twist on stride + crouch lean + hit flinch + firing recoil
      const breath = Math.sin(u.walkPhase) * 0.025 * (1 - u.strideLerp);
      const flinchPitch = u.flinchTimer > 0 ? -0.26 : 0;
      const recoilPitch = -u.recoilKick * 2.2;
      applyBoneCharRot(b.spine, 0.16 * u.crouchLerp, Math.sin(u.walkPhase) * 0.09 * u.strideLerp, 0);
      applyBoneCharRot(b.spine1, flinchPitch + recoilPitch * 0.5, 0, 0);
      applyBoneCharRot(b.spine2, breath + recoilPitch * 0.5, 0, 0);

      // Subtle combat arm sway + real firing recoil on both aiming arms (weapon is child of RightHand!)
      const armBob = Math.sin(u.walkPhase * 2) * 0.035 * u.strideLerp + breath;
      applyBoneCharRot(b.rightArm, recoilPitch * 1.4 + armBob, 0, 0);
      applyBoneCharRot(b.leftArm, recoilPitch * 1.4 + armBob, 0, 0);
    } else {
      const targetScaleY = u.crouching ? 0.78 : 1.0;
      u.body.scale.y = THREE.MathUtils.lerp(u.body.scale.y, targetScaleY * (u.isBoss ? 1.1 : 1), Math.min(1, dt * 8));
      u.weaponRig.position.y = u.crouching ? 0.96 : u.isBoss ? 1.38 : 1.24;
      u.weaponRig.position.z = 0.28 - u.recoilKick;
      if (isMoving) {
        u.walkPhase += dt * 9.2;
        u.body.position.y = Math.abs(Math.sin(u.walkPhase)) * 0.055;
        u.body.rotation.z = Math.sin(u.walkPhase * 0.5) * 0.045;
      }
      u.body.rotation.x = u.flinchTimer > 0 ? -0.18 : 0;
    }
  }

  _tryManNearbyEmplacement(u, getTerrainHeight) {
    if (!this.vehicles || u.isFlamer || u.isBoss || u.mannedEmplacement) return;
    for (const emp of this.vehicles.emplacements) {
      if (emp.operator && !emp.operator.dead) continue;
      if (emp.playerMounted) continue;
      if (emp.pos.distanceTo(u.position) < 9.5) {
        emp.operator = u;
        u.mannedEmplacement = emp;
        u.position.set(emp.pos.x, getTerrainHeight(emp.pos.x, emp.pos.z), emp.pos.z + (u.faction === 'axis' ? -1.4 : 1.4));
        return;
      }
    }
  }

  update(dt, playerPos, playerDead, getTerrainHeight, onPlayerHit, spawnTracerFn, nearestGrenadeFn) {
    for (let i = this.bloodParticles.length - 1; i >= 0; i--) {
      const b = this.bloodParticles[i];
      b.life -= dt;
      b.vel.y -= 13.5 * dt;
      b.mesh.position.addScaledVector(b.vel, dt);
      if (b.life <= 0) { this.scene.remove(b.mesh); this.bloodParticles.splice(i, 1); }
    }

    const updateFaction = (units, opponents, isEnemySide) => {
      for (let i = 0; i < units.length; i++) {
        const u = units[i];
        if (u.flashTimer > 0) {
          u.flashTimer -= dt;
          if (u.flashTimer <= 0) {
            u.muzzleFlash.material.opacity = 0;
            if (u.flameLight) u.flameLight.intensity = 0;
          }
        }
        if (u.flinchTimer > 0) u.flinchTimer -= dt;
        u.recoilKick = THREE.MathUtils.lerp(u.recoilKick, 0, Math.min(1, dt * 12));

        if (u.dead) {
          if (u.deathFall < 1.52) {
            u.deathFall = Math.min(1.52, u.deathFall + dt * 5.8);
            const t = u.deathFall / 1.52;
            u.body.rotation.x = -u.deathFall;
            u.body.position.y = 0.12;
            if (u.isRigged && u.bones.rightArm) {
              // Collapse limbs naturally on death
              applyBoneCharRot(u.bones.rightArm, 0.75 * t, 0, -0.55 * t);
              applyBoneCharRot(u.bones.leftArm, 0.70 * t, 0, 0.65 * t);
              applyBoneCharRot(u.bones.leftUpLeg, -0.25 * t, 0, 0.15 * t);
              applyBoneCharRot(u.bones.rightUpLeg, -0.18 * t, 0, -0.15 * t);
              applyBoneCharRot(u.bones.leftLeg, 0.45 * t, 0, 0);
              applyBoneCharRot(u.bones.rightLeg, 0.35 * t, 0, 0);
            } else {
              u.weaponRig.visible = false;
            }
          }
          continue;
        }

        // Check if a live Frag Grenade is nearby -> AI dives/scatters away!
        const dangerGren = nearestGrenadeFn ? nearestGrenadeFn(u.position) : null;
        if (dangerGren && dangerGren.dist < 8.5 && !u.mannedEmplacement) {
          const away = u.position.clone().sub(dangerGren.pos);
          away.y = 0;
          if (away.lengthSq() > 0.01) {
            away.normalize();
            const res = this.wasm.resolveEntityMovement(u.position.x + away.x * 5.2 * dt, u.position.y + 0.1, u.position.z + away.z * 5.2 * dt, 0.42, 1.75);
            u.position.x = res.x;
            u.position.z = res.z;
            u.position.y = getTerrainHeight(u.position.x, u.position.z);
            u.group.rotation.y = Math.atan2(away.x, away.z);
            this._animateSoldierRig(u, dt, true);
            continue;
          }
        }

        // Try manning nearby vacant MG nest / Field Artillery piece!
        this._tryManNearbyEmplacement(u, getTerrainHeight);

        // Pick closest opponent (Enemies also consider Player)
        let targetPos = null;
        let targetUnit = null;
        let bestDist = Infinity;

        if (isEnemySide && !playerDead) {
          bestDist = u.position.distanceTo(playerPos);
          targetPos = playerPos;
        }
        for (let j = 0; j < opponents.length; j++) {
          const opp = opponents[j];
          if (opp.dead) continue;
          const d = u.position.distanceTo(opp.position);
          if (d < bestDist * (isEnemySide ? 0.9 : 1.0)) {
            bestDist = d;
            targetPos = opp.position;
            targetUnit = opp;
          }
        }

        let isMoving = false;

        // Allied Squads advance tactically alongside player when not manning an MG/Artillery
        if (!isEnemySide && !u.mannedEmplacement) {
          const squadLane = (u.squadIndex % 3) - 1;
          const squadRank = Math.floor(u.squadIndex / 3);
          const desiredX = playerPos.x + squadLane * 11.5 + ((u.squadIndex % 2) * 3.5 - 1.75);
          const desiredZ = playerPos.z - 6.0 - squadRank * 5.0;
          const dx = desiredX - u.position.x, dz = desiredZ - u.position.z;
          const dForm = Math.hypot(dx, dz);
          if (dForm > 4.8) {
            const spd = Math.min(5.0, 2.2 + dForm * 0.35);
            const res = this.wasm.resolveEntityMovement(u.position.x + (dx / dForm) * spd * dt, u.position.y + 0.1, u.position.z + (dz / dForm) * spd * dt, 0.42, 1.75);
            u.position.x = res.x;
            u.position.z = res.z;
            u.position.y = getTerrainHeight(u.position.x, u.position.z);
            u.group.rotation.y = Math.atan2(dx, dz);
            isMoving = true;
          }
        }

        const detectRange = u.isFlamer ? 75 : (u.classDef.range || 85) + 25;
        if (targetPos && bestDist < detectRange) {
          const eyeAx = u.position.x, eyeAy = u.position.y + (u.crouching ? 1.15 : 1.52), eyeAz = u.position.z;
          const eyeBx = targetPos.x, eyeBy = targetPos.y + 1.35, eyeBz = targetPos.z;
          const smokeBlocked = this.wasm.isLineBlockedBySmoke(eyeAx, eyeAy, eyeAz, eyeBx, eyeBy, eyeBz);

          if (!smokeBlocked) {
            const yaw = Math.atan2(targetPos.x - u.position.x, targetPos.z - u.position.z);
            u.group.rotation.y = yaw;
            if (u.mannedEmplacement?.mesh) u.mannedEmplacement.mesh.rotation.y = yaw;

            // Tactical cover crouch & flanking (Enemies)
            if (isEnemySide && !u.mannedEmplacement) {
              u.crouchTimer -= dt;
              if (u.crouchTimer <= 0) {
                u.crouchTimer = 2.5 + Math.random() * 3.5;
                u.crouching = !u.isFlamer && bestDist < 52 && Math.random() < 0.35;
              }
              u.strafeTimer -= dt;
              if (u.strafeTimer <= 0) { u.strafeTimer = 1.4 + Math.random() * 2.0; u.strafeDir *= -1; }

              if (!u.crouching) {
                const spd = u.isFlamer ? 3.5 : u.role === 'smg' ? 3.1 : 2.4;
                const idealDist = u.isFlamer ? 7.5 : u.role === 'sniper' ? 52 : 22;
                let mx = 0, mz = 0;
                if (bestDist > idealDist) { mx += Math.sin(yaw) * spd * dt; mz += Math.cos(yaw) * spd * dt; }
                else if (bestDist < idealDist * 0.45) { mx -= Math.sin(yaw) * spd * 0.65 * dt; mz -= Math.cos(yaw) * spd * 0.65 * dt; }
                mx += Math.cos(yaw) * u.strafeDir * spd * 0.55 * dt;
                mz -= Math.sin(yaw) * u.strafeDir * spd * 0.55 * dt;

                const res = this.wasm.resolveEntityMovement(u.position.x + mx, u.position.y + 0.1, u.position.z + mz, 0.42, 1.75);
                u.position.x = res.x;
                u.position.z = res.z;
                u.position.y = getTerrainHeight(u.position.x, u.position.z);
                isMoving = true;
              }
            }

            // Tactical Frag & Smoke Grenade Throws (Both Allied & Enemy AI!)
            if (u.classDef.throwsGrenades && bestDist > 12 && bestDist < 40) {
              u.grenadeCooldown -= dt;
              if (u.grenadeCooldown <= 0) {
                u.grenadeCooldown = 11.0 + Math.random() * 7.0;
                if (this.onAiGrenade) this.onAiGrenade(new THREE.Vector3(eyeAx, eyeAy, eyeAz), targetPos.clone(), 'frag', isEnemySide ? 'enemy' : 'allied');
              }
            }
            if (u.classDef.throwsSmoke && bestDist > 18 && bestDist < 55) {
              u.smokeCooldown -= dt;
              if (u.smokeCooldown <= 0) {
                u.smokeCooldown = 16.0 + Math.random() * 10.0;
                const mid = new THREE.Vector3(eyeAx, eyeAy, eyeAz).lerp(targetPos, 0.48);
                if (this.onAiGrenade) this.onAiGrenade(new THREE.Vector3(eyeAx, eyeAy, eyeAz), mid, 'smoke', isEnemySide ? 'enemy' : 'allied');
              }
            }

            // Combat Firing (Strict Cover Raycast — NEVER shoots through bunkers/walls/sandbags!)
            u.shootCooldown -= dt;
            const effRange = u.mannedEmplacement ? 135 : (u.classDef.range || 85);
            if (u.shootCooldown <= 0 && bestDist < effRange) {
              const dir = new THREE.Vector3(eyeBx - eyeAx, eyeBy - eyeAy, eyeBz - eyeAz);
              const dist = dir.length();
              dir.normalize();
              const wallHit = this.wasm.raycastWorld(eyeAx, eyeAy, eyeAz, dir.x, dir.y, dir.z, dist - 0.65);

              if (!wallHit) {
                // Dedicated Axis Flamethrower Trooper volumetric stream!
                if (u.isFlamer) {
                  u.shootCooldown = 0.14;
                  u.flashTimer = 0.16;
                  u.muzzleFlash.material.opacity = 0.95;
                  if (u.flameLight) u.flameLight.intensity = 4.5;
                  const nozzle = new THREE.Vector3(eyeAx, eyeAy - 0.18, eyeAz).addScaledVector(dir, 0.7);
                  if (this.onFlamePuff) this.onFlamePuff(nozzle, dir, 'enemy');
                  this.applyFlameConeDamage(nozzle, dir, 15.0, 9, 'enemy', onPlayerHit, playerPos);
                } else if (u.mannedEmplacement && u.mannedEmplacement.mountType === 'artillery') {
                  // AI Firing Field Artillery Shell!
                  u.shootCooldown = 4.2 + Math.random() * 2.5;
                  this.audio.playTankCannon(u.position.distanceTo(playerPos));
                  if (this.vehicles) {
                    const arcDir = dir.clone();
                    arcDir.y += 0.22;
                    arcDir.normalize();
                    this.vehicles.spawnArtilleryShell(new THREE.Vector3(eyeAx, eyeAy + 0.5, eyeAz).addScaledVector(dir, 2.2), arcDir, 68, 10, 120);
                  }
                } else {
                  const baseDelay = u.mannedEmplacement ? 0.16 : (u.classDef.rpmDelay || 0.75);
                  u.shootCooldown = baseDelay * (0.75 + Math.random() * 0.55);
                  u.recoilKick = 0.085;
                  u.flashTimer = 0.055;
                  u.muzzleFlash.material.opacity = 0.92;

                  this.audio.playGunshot(u.weaponDef.weaponClass, u.position.distanceTo(playerPos));
                  const shotDir = dir.clone();
                  const spread = u.role === 'sniper' ? 0.025 : 0.085;
                  shotDir.x += (Math.random() - 0.5) * spread;
                  shotDir.y += (Math.random() - 0.5) * 0.05;
                  shotDir.z += (Math.random() - 0.5) * spread;
                  shotDir.normalize();

                  if (spawnTracerFn) {
                    spawnTracerFn(new THREE.Vector3(eyeAx, eyeAy - 0.2, eyeAz), shotDir, isEnemySide ? 0xff6238 : 0x9effa8);
                  }

                  const hitChance = Math.max(0.12, (u.role === 'sniper' ? 0.62 : 0.45) - dist * 0.004);
                  if (Math.random() < hitChance) {
                    const dmg = u.classDef.dmg || 11;
                    if (targetUnit) this.damageUnit(targetUnit, dmg);
                    else if (isEnemySide && onPlayerHit) onPlayerHit(dmg);
                  }
                }
              }
            }
          }
        }

        this._animateSoldierRig(u, dt, isMoving);
      }
    };

    updateFaction(this.enemies, this.allies, true);
    updateFaction(this.allies, this.enemies, false);
  }
}
