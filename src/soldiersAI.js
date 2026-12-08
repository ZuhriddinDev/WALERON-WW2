// src/soldiersAI.js
// Rigged (65-Joint Mixamo) + Tactical Infantry Soldiers with Bone-Socketed 2-Handed Weapon Grips,
// Faction-Accurate Randomized Loadouts, Dedicated Axis Flamethrower Trooper (with explosive back fuel tank!),
// Call of Duty Tactical AI (Cover, Flanking, Frag & Smoke Grenades, MG/Artillery Manning),
// and REALISTIC FINITE ALLIED MORTALITY (NO immortal allies!).

import * as THREE from 'three';
import { resolveRigBones } from './assetManager.js';
import { pickRandomFactionWeapon, WEAPON_CATALOG } from './weapons.js';

const AXIS_ROLE_BLUEPRINTS = [
  { role: 'rifleman', modelKey: 'soldier_axis_infantry', wpnCat: 'rifle', hp: 95, rpmDelay: 1.25, range: 95, dmg: 12 },
  { role: 'smg', modelKey: 'soldier_axis_classic', wpnCat: 'smg', hp: 100, rpmDelay: 0.42, range: 68, dmg: 8 },
  { role: 'sniper', modelKey: 'soldier_axis_sniper', wpnCat: 'sniper', hp: 85, rpmDelay: 2.1, range: 150, dmg: 24 },
  { role: 'heavy_mg', modelKey: 'soldier_axis_heavy_mg', wpnCat: 'lmg', hp: 135, rpmDelay: 0.26, range: 88, dmg: 9 },
  { role: 'grenadier', modelKey: 'soldier_axis_infantry', wpnCat: 'smg', hp: 105, rpmDelay: 0.65, range: 72, dmg: 9, throwsGrenades: true, throwsSmoke: true },
  { role: 'flamethrower', modelKey: 'soldier_axis_flamer', wpnCat: 'flamer', hp: 245, rpmDelay: 0.14, range: 16, dmg: 14, isFlamer: true },
];

const ALLIED_ROLE_BLUEPRINTS = [
  { role: 'officer', modelKey: 'soldier_allied_officer', wpnCat: 'smg', hp: 120, rpmDelay: 0.55, throwsSmoke: true },
  { role: 'rifleman', modelKey: 'soldier_allied_infantry', wpnCat: 'rifle', hp: 100, rpmDelay: 0.95, throwsGrenades: true },
  { role: 'heavy_mg', modelKey: 'soldier_allied_mg', wpnCat: 'lmg', hp: 115, rpmDelay: 0.32 },
  { role: 'smg', modelKey: 'soldier_allied_classic', wpnCat: 'smg', hp: 100, rpmDelay: 0.52, throwsSmoke: true },
];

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
    group.position.set(x, y, z);

    const body = cloned.object;
    if (isBoss) body.scale.multiplyScalar(1.1);
    group.add(body);

    const isRigged = Boolean(cloned.hasSkinnedMesh);
    const bones = isRigged ? resolveRigBones(body) : {};

    // Attach .GLB Weapon with clear, unmistakable 2-HANDED COMBAT GRIP on EVERY soldier!
    const wpnClone = this.assetManager.cloneAsset(weaponDef.assetKey);
    let weaponRig = new THREE.Group();
    let muzzleFlash = null;

    if (isRigged && bones.spine2) {
      // Pose Mixamo skeleton arms forward into natural 2-handed chest aiming stance
      const isPistol = weaponDef.weaponClass === 'pistol';
      if (bones.rightShoulder) bones.rightShoulder.rotation.set(0, 0, -0.12);
      if (bones.rightArm) bones.rightArm.rotation.set(1.15, 0.22, -0.25);
      if (bones.rightForeArm) bones.rightForeArm.rotation.set(0.2, -0.65, 0.12);
      if (bones.leftShoulder) bones.leftShoulder.rotation.set(0, 0, 0.12);
      if (bones.leftArm) bones.leftArm.rotation.set(1.18, isPistol ? -0.25 : -0.48, 0.25);
      if (bones.leftForeArm) bones.leftForeArm.rotation.set(0.2, isPistol ? 0.65 : 0.88, -0.1);

      // Attach weapon cleanly in chest-forward space so gun ALWAYS points straight forward between both hands!
      weaponRig.position.set(0.05, isBoss ? 1.38 : 1.28, 0.36);
      if (wpnClone) {
        const gun = wpnClone.object;
        gun.scale.setScalar(0.92);
        gun.rotation.set(0, Math.PI, 0);
        gun.position.set(0, 0, 0.12);
        weaponRig.add(gun);
      }
      group.add(weaponRig);
    } else {
      // Full Shoulder-to-Hand 2-Handed Combat Arm Rig for static soldier models
      weaponRig.position.set(0.05, isBoss ? 1.38 : 1.27, 0.34);
      const sleeveColor = faction === 'axis' ? (isBoss ? 0x2f3136 : 0x454f48) : 0x626348;
      const sleeveMat = new THREE.MeshStandardMaterial({ color: sleeveColor, roughness: 0.85, flatShading: true });
      const gloveMat = new THREE.MeshStandardMaterial({ color: 0x362a21, roughness: 0.8, flatShading: true });

      // Right upper arm + forearm + gloved grip hand
      const rUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.044, 0.26, 6), sleeveMat);
      rUpper.position.set(0.20, 0.06, -0.22);
      rUpper.rotation.set(0.65, 0, -0.22);
      const rFore = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.038, 0.28, 6), sleeveMat);
      rFore.position.set(0.13, -0.04, -0.06);
      rFore.rotation.set(Math.PI * 0.45, 0, -0.45);
      const rHand = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.075, 0.085), gloveMat);
      rHand.position.set(0.02, -0.045, 0.03);

      // Left upper arm + forearm + gloved barrel-support hand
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
    }

    // Muzzle flash sprite (and glowing orange flame light for Flamethrower Trooper!)
    muzzleFlash = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.11, 0),
      new THREE.MeshBasicMaterial({ color: classDef.isFlamer ? 0xff7b1c : 0xffe07a, transparent: true, opacity: 0 })
    );
    muzzleFlash.position.set(0.06, 1.28, 0.92);
    group.add(muzzleFlash);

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
      isRigged,
      bones,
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
    // Skeletal Mixamo animation OR clean procedural body locomotion + hit flinch + crouch!
    if (u.isRigged && u.bones.hips) {
      const b = u.bones;
      if (isMoving) {
        u.walkPhase += dt * 9.5;
        const swing = Math.sin(u.walkPhase) * 0.55;
        if (b.leftUpLeg) b.leftUpLeg.rotation.x = swing;
        if (b.rightUpLeg) b.rightUpLeg.rotation.x = -swing;
        if (b.leftLeg) b.leftLeg.rotation.x = Math.max(0, -swing * 0.8);
        if (b.rightLeg) b.rightLeg.rotation.x = Math.max(0, swing * 0.8);
        if (b.spine) b.spine.rotation.y = Math.sin(u.walkPhase) * 0.06;
      } else {
        if (b.leftUpLeg) b.leftUpLeg.rotation.x = THREE.MathUtils.lerp(b.leftUpLeg.rotation.x, u.crouching ? -0.65 : 0, dt * 8);
        if (b.rightUpLeg) b.rightUpLeg.rotation.x = THREE.MathUtils.lerp(b.rightUpLeg.rotation.x, u.crouching ? -0.65 : 0, dt * 8);
        if (b.leftLeg) b.leftLeg.rotation.x = THREE.MathUtils.lerp(b.leftLeg.rotation.x, u.crouching ? 1.15 : 0, dt * 8);
        if (b.rightLeg) b.rightLeg.rotation.x = THREE.MathUtils.lerp(b.rightLeg.rotation.x, u.crouching ? 1.15 : 0, dt * 8);
      }
      if (b.spine1) {
        const flinchPitch = u.flinchTimer > 0 ? -0.25 : u.crouching ? 0.24 : 0;
        b.spine1.rotation.x = THREE.MathUtils.lerp(b.spine1.rotation.x, flinchPitch - u.recoilKick * 0.8, dt * 14);
      }
      u.weaponRig.position.y = u.crouching ? 1.0 : u.isBoss ? 1.38 : 1.28;
      u.weaponRig.position.z = 0.36 - u.recoilKick;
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
            u.body.rotation.x = -u.deathFall;
            if (!u.isRigged) u.weaponRig.visible = false;
            u.body.position.y = 0.12;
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
