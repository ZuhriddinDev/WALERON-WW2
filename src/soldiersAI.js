const Tired=(value,dt,moving)=>Math.max(0,Math.min(1,value+dt*(moving?.046:-.16)));
import {fieldBehaviour} from './fieldBehaviour.js';
// src/soldiersAI.js
// Rigged (65-Joint Mixamo) + Tactical Infantry Soldiers with Bone-Socketed 2-Handed Weapon Grips,
// Faction-Accurate Randomized Loadouts, Dedicated Axis Flamethrower Trooper (with explosive back fuel tank!),
// Call of Duty Tactical AI (Cover, Flanking, Frag & Smoke Grenades, MG/Artillery Manning),
// and REALISTIC FINITE ALLIED MORTALITY (NO immortal allies!).

import * as THREE from 'three';
import { createWW2Soldier, mountWeaponOnSoldierRig, animateWW2Soldier } from './soldierRig.js';
import { pickRandomFactionWeapon, WEAPON_CATALOG } from './weapons.js';

const AXIS_ROLE_BLUEPRINTS = [
  { role: 'rifleman', wpnCat: 'rifle', hp: 95, rpmDelay: 1.25, range: 95, dmg: 12 },
  { role: 'smg', wpnCat: 'smg', hp: 100, rpmDelay: 0.42, range: 68, dmg: 8 },
  { role: 'sniper', wpnCat: 'sniper', hp: 85, rpmDelay: 2.1, range: 150, dmg: 24 },
  { role: 'heavy_mg', wpnCat: 'lmg', hp: 135, rpmDelay: 0.26, range: 88, dmg: 9 },
  { role: 'grenadier', wpnCat: 'smg', hp: 105, rpmDelay: 0.65, range: 72, dmg: 9, throwsGrenades: true, throwsSmoke: true },
  { role: 'flamethrower', wpnCat: 'flamer', hp: 245, rpmDelay: 0.14, range: 16, dmg: 14, isFlamer: true },
];

const ALLIED_ROLE_BLUEPRINTS = [
  { role: 'officer', wpnCat: 'smg', hp: 260, rpmDelay: 0.50, throwsSmoke: true },
  { role: 'rifleman', wpnCat: 'rifle', hp: 220, rpmDelay: 0.85, throwsGrenades: true },
  { role: 'heavy_mg', wpnCat: 'lmg', hp: 245, rpmDelay: 0.28 },
  { role: 'smg', wpnCat: 'smg', hp: 215, rpmDelay: 0.48, throwsSmoke: true },
];

export class SoldiersAIManager {
  constructor({ scene, assetManager, wasm, audio, vehicles, onDropLoot, onAiGrenade, onFlamePuff, onExplosion, onAllyFallen, onReinforcementsDeployed }) {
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
    this.onReinforcementsDeployed = onReinforcementsDeployed;

    this.allies = [];
    this.enemies = [];
    this.bloodParticles = [];
    this.bloodDecals = [];

    this._bloodGeo = new THREE.DodecahedronGeometry(0.058, 0);
    this._bloodMat = new THREE.MeshBasicMaterial({ color: 0x990c0c });
    this._bloodMistMat = new THREE.MeshBasicMaterial({
      color: 0x7a0808, transparent: true, opacity: 0.65, depthWrite: false,
    });
    this._bloodPool = [];
    for (let i = 0; i < 120; i++) {
      const m = new THREE.Mesh(this._bloodGeo, i % 5 === 0 ? this._bloodMistMat : this._bloodMat);
      m.visible = false;
      m.frustumCulled = false;
      this.scene.add(m);
      this._bloodPool.push({ mesh: m, active: false, isMist: i % 5 === 0 });
    }
    this._reinforceTimer = 14.0;
    this._reinforceManualCd = 0;
    this._reinforceWaveCount = 0;
    this._signalFlares = [];
    this._flareGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.28, 6);
    this._flareMat = new THREE.MeshBasicMaterial({ color: 0x3dff7a });
    this._flareSmokeGeo = new THREE.IcosahedronGeometry(0.65, 0);
    this._flareSmokeMat = new THREE.MeshBasicMaterial({
      color: 0x52d67a, transparent: true, opacity: 0.58, depthWrite: false,
    });

    // Organic 18-lobe dark crimson wet blood pool puddle geometry (expanding smoothly on death!)
    const lobes = 18;
    const puddleShape = new THREE.Shape();
    for (let i = 0; i <= lobes; i++) {
      const a = (i / lobes) * Math.PI * 2;
      const r = 0.62 + Math.sin(a * 3.0) * 0.15 + Math.cos(a * 5.0) * 0.09;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) puddleShape.moveTo(px, py);
      else puddleShape.lineTo(px, py);
    }
    this._decalGeo = new THREE.ShapeGeometry(puddleShape);
    this._decalGeo.rotateX(-Math.PI / 2);
    this._decalMat = new THREE.MeshStandardMaterial({
      color: 0x520606,
      roughness: 0.38,
      metalness: 0.12,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this._aiTick = 0;
    this._tmpDir = new THREE.Vector3();
    this._tmpShot = new THREE.Vector3();
    this.contactGeo = new THREE.CircleGeometry(0.42,8);
    this.contactGeo.rotateX(-Math.PI/2);
    this.contactMat = new THREE.MeshBasicMaterial({color:0x101116,transparent:true,opacity:0.40,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
    this._tmpNozzle = new THREE.Vector3();
    this._tmpMid = new THREE.Vector3();
    this._tmpAway = new THREE.Vector3();
  }

  clear() {
    for (const a of this.allies) this.scene.remove(a.group);
    for (const e of this.enemies) this.scene.remove(e.group);
    for (const b of this.bloodParticles) {
      b.mesh.visible = false;
      if (b.slot) b.slot.active = false;
    }
    for (const d of this.bloodDecals) this.scene.remove(d.mesh || d);
    for (const f of this._signalFlares) {
      this.scene.remove(f.mesh);
      this.scene.remove(f.light);
      for (const p of f.puffs) this.scene.remove(p.mesh);
    }
    this.allies.length = 0;
    this.enemies.length = 0;
    this.bloodParticles.length = 0;
    this.bloodDecals.length = 0;
    this._signalFlares.length = 0;
    this._reinforceTimer = 14.0;
    this._reinforceManualCd = 0;
    this._reinforceWaveCount = 0;
  }

  getAliveAllyCount() {
    let cnt = 0;
    for (let i = 0; i < this.allies.length; i++) if (!this.allies[i].dead) cnt++;
    return cnt;
  }

  _spawnGreenSignalFlare(x, y, z) {
    const mesh = new THREE.Mesh(this._flareGeo, this._flareMat);
    mesh.position.set(x, y + 0.14, z);
    mesh.rotation.z = 0.45;
    this.scene.add(mesh);
    const light = new THREE.PointLight(0x3dff7a, 4.5, 22);
    light.position.set(x, y + 0.6, z);
    this.scene.add(light);
    this._signalFlares.push({ mesh, light, x, y, z, life: 9.5, puffAccum: 0, puffs: [] });
  }

  deployReinforcementWave({ playerPos, getTerrainHeight, isManual = false, allowArmorBackup = false }) {
    const aliveAllies = this.getAliveAllyCount();
    if (aliveAllies >= 18) return { deployed: false, reason: 'full' };

    this._reinforceWaveCount++;
    const baseZ = playerPos.z + 24;
    const baseX = playerPos.x + (Math.random() - 0.5) * 6;
    const flareY = getTerrainHeight(baseX, baseZ);
    this._spawnGreenSignalFlare(baseX, flareY, baseZ);

    // Balanced 4-Man WWII Assault Fireteam: 1 Officer/Medic + 1 Heavy MG + 1 Rifleman + 1 SMG Flanker!
    const fireteamRoles = [0, 2, 1, 3];
    const offsets = [
      [0, 0],
      [-5.2, 2.2],
      [5.2, 2.2],
      [0, 4.4],
    ];
    let spawned = 0;
    for (let r = 0; r < fireteamRoles.length; r++) {
      if (aliveAllies + spawned >= 18) break;
      const rx = baseX + offsets[r][0];
      const rz = baseZ + offsets[r][1];
      const u = this.spawnSquadmate({ x: rx, z: rz, squadIndex: fireteamRoles[r], getTerrainHeight });
      if (u) {
        u.spawnGrace = 6.5; // Extra protection while sprinting through signal smoke!
        spawned++;
      }
    }

    // Optional Emergency Allied Tank Support on armored/fortress chapters if no friendly tank is currently active!
    let withTank = false;
    if (allowArmorBackup && this.vehicles) {
      const hasAlliedTank = this.vehicles.vehicles.some(
        (v) => v.faction === 'allied' && v.drivable && !v.isJeep && !v.destroyed
      );
      if (!hasAlliedTank) {
        const tankKey = this.assetManager.isLoaded('veh_m4_sherman')
          ? 'veh_m4_sherman'
          : this.assetManager.isLoaded('veh_t34_85')
          ? 'veh_t34_85'
          : null;
        if (tankKey) {
          const tx = baseX + (Math.random() < 0.5 ? -8.5 : 8.5);
          const tz = baseZ + 8;
          this.vehicles.spawnVehicle({
            assetKey: tankKey,
            x: tx,
            z: tz,
            rotY: 0,
            faction: 'allied',
            combatActive: true,
            patrolRoute: [
              new THREE.Vector3(tx, 0, tz),
              new THREE.Vector3(playerPos.x + (tx < playerPos.x ? -6 : 6), 0, playerPos.z - 16),
            ],
            hp: 460,
            getTerrainHeight,
          });
          withTank = true;
        }
      }
    }

    this._reinforceTimer = 15.0;
    this._reinforceManualCd = 28.0;
    if (this.onReinforcementsDeployed) {
      this.onReinforcementsDeployed({ waveNum: this._reinforceWaveCount, count: spawned, withTank, isManual });
    }
    return { deployed: true, count: spawned, withTank };
  }

  callManualReinforcements({ playerPos, getTerrainHeight, allowArmorBackup = false }) {
    if (this._reinforceManualCd > 0) {
      return { deployed: false, reason: 'cooldown', remaining: Math.ceil(this._reinforceManualCd) };
    }
    return this.deployReinforcementWave({ playerPos, getTerrainHeight, isManual: true, allowArmorBackup });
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
      wDef = WEAPON_CATALOG.mp40;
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

  _buildUnit({ weaponDef, role, faction, x, z, hp, isBoss, squadIndex = 0, classDef = {}, getTerrainHeight }) {
    const group = new THREE.Group();
    const y = getTerrainHeight ? getTerrainHeight(x, z) : 0;

    // Build ultra-fast BattleBit-style articulated procedural Low-Poly WW2 soldier rig (~280-380 tris!)
    const rig = createWW2Soldier(faction, isBoss ? 'boss' : role);
    const body = rig.root;
    group.add(body);

    const shadow = new THREE.Mesh(this.contactGeo, this.contactMat);
    shadow.position.y = 0.03;
    group.add(shadow);

    // Attach pre-normalized .GLB weapon (scale = 1.0, centered, -Z forward!) directly into rightHand's weaponMount!
    const wpnClone = this.assetManager.cloneAsset(weaponDef.assetKey);
    const isPistol = weaponDef.weaponClass === 'pistol';
    mountWeaponOnSoldierRig(rig, wpnClone, isPistol);
    const weaponRig = rig.weaponMount;

    // Compact muzzle flash at real weapon barrel tip (-Z inside weaponMount!)
    const muzzleFlash = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.085, 0),
      new THREE.MeshBasicMaterial({
        color: classDef.isFlamer ? 0xff7b1c : 0xffe484,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const wpnLen = wpnClone?.dimensions?.z || (isPistol ? 0.28 : 0.85);
    const wpnOffZ = isPistol ? -0.06 : -Math.min(0.24, wpnLen * 0.22);
    muzzleFlash.position.set(0, 0.02 + (wpnClone?.dimensions?.y || 0.16) * 0.22, wpnOffZ - wpnLen * 0.5);
    weaponRig.add(muzzleFlash);

    // Place soldier group at battlefield spawn coordinates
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
      badge.name = 'unitBadge';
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
      isRigged: true,
      rig,
      crouchLerp: 0,
      strideLerp: 0,
      aimPitch: 0,
      squadIndex,
      classDef,
      group,
      body, shadow,
      weaponRig,
      muzzleFlash,
      flameLight,
      flashTimer: 0,
      recoilKick: 0,
      flinchTimer: 0,
      position: group.position,
      hp,
      maxHp: hp,
      spawnGrace: faction === 'allied' ? 5.5 : 0,
      timeSinceDamaged: 99,
      dead: false,
      deathFall: 0,
      deathStyle: 0,
      deathSide: 1,
      deathVelX: 0,
      deathVelY: 0,
      deathVelZ: 0,
      crouching: false,
      crouchTimer: 2 + Math.random() * 4,
      shootCooldown: 0.7 + Math.random() * 1.4,
      grenadeCooldown: 7.0 + Math.random() * 7.0,
      smokeCooldown: 10.0 + Math.random() * 8.0,
      strafeDir: Math.random() < 0.5 ? -1 : 1,
      strafeTimer: 1.4 + Math.random() * 2.2,
      walkPhase: Math.random() * Math.PI * 2,
      mannedEmplacement: null,
      advanceZ: z,
      boundMoving: true,
      boundTimer: 1.5 + Math.random() * 2.5,
      mgBurstLeft: 18,
      mgCoolTimer: 0,
      cachedTargetPos: null,
      cachedTargetUnit: null,
      cachedDist: Infinity,
      cachedSmokeBlocked: false,
      animSkip: 0,
    };
  }

  getAliveEnemyCount() {
    let cnt = 0;
    for (let i = 0; i < this.enemies.length; i++) if (!this.enemies[i].dead && !this.enemies[i].surrendered) cnt++;
    return cnt;
  }

  _spawnBloodSplatter(point, count = 12, dir = null) {
    let spawned = 0;
    for (let s = 0; s < this._bloodPool.length && spawned < count; s++) {
      const slot = this._bloodPool[s];
      if (slot.active) continue;
      slot.active = true;
      slot.mesh.visible = true;
      slot.mesh.position.copy(point);
      const isMist = slot.isMist;
      slot.mesh.scale.setScalar(isMist ? 2.4 : 0.75 + Math.random() * 0.95);
      const bx = dir ? dir.x * (isMist ? 1.8 : 4.2) : 0;
      const by = dir ? dir.y * 1.4 : 0;
      const bz = dir ? dir.z * (isMist ? 1.8 : 4.2) : 0;
      this.bloodParticles.push({
        slot,
        mesh: slot.mesh,
        isMist,
        vel: new THREE.Vector3(
          bx + (Math.random() - 0.5) * (isMist ? 2.2 : 5.4),
          by + (isMist ? 0.8 + Math.random() * 1.4 : 1.4 + Math.random() * 3.8),
          bz + (Math.random() - 0.5) * (isMist ? 2.2 : 5.4)
        ),
        life: isMist ? 0.38 + Math.random() * 0.22 : 0.55 + Math.random() * 0.35,
      });
      spawned++;
    }
  }

  _spawnGroundBloodDecal(x, y, z, scaleMult = 1.0) {
    while (this.bloodDecals.length >= 69) {
      const old = this.bloodDecals.shift();
      this.scene.remove(old.mesh || old);
    }
    const decal = new THREE.Mesh(this._decalGeo, this._decalMat);
    decal.position.set(x, y + 0.032, z);
    decal.rotation.y = Math.random() * Math.PI * 2;
    const targetScale = (0.95 + Math.random() * 0.52) * scaleMult;
    decal.scale.setScalar(0.22 * scaleMult);
    this.scene.add(decal);
    this.bloodDecals.push({ mesh: decal, curScale: 0.22 * scaleMult, targetScale });

    // Add 2-3 smaller scattered splatter drops around the main pool for visceral AAA realism
    if (scaleMult >= 0.85) {
      for (let k = 0; k < 3; k++) {
        const a = Math.random() * Math.PI * 2;
        const r = 0.45 + Math.random() * 0.85;
        const drop = new THREE.Mesh(this._decalGeo, this._decalMat);
        drop.position.set(x + Math.cos(a) * r, y + 0.034, z + Math.sin(a) * r);
        drop.rotation.y = Math.random() * Math.PI * 2;
        const ds = 0.20 + Math.random() * 0.24;
        drop.scale.setScalar(ds);
        this.scene.add(drop);
        this.bloodDecals.push({ mesh: drop, curScale: ds, targetScale: ds });
      }
    }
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
      if (e.dead || e.vehicle || e.surrendered) continue;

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
      this._spawnBloodSplatter(bestHit.point, bestHit.isHeadshot ? 24 : 14, bulletDir);
      const killed = this.damageUnit(bestHit.enemy, baseDamage * mult, bestHit.isFuelTankHit, bulletDir, bestHit.isHeadshot);
      return { ...bestHit, killed };
    }
    return null;
  }

  damageUnit(unit, dmg, fuelTankExplode = false, hitDir = null, isHeadshot = false, isBlast = false) {
    if (!unit || unit.dead || unit.transit || unit.vehicle || unit.surrendered || unit.airborne) return false;
    let effDmg = dmg;
    if (unit.faction === 'allied') {
      // Tactical survivability: spawn cover grace + crouching behind cover reduces incoming fire significantly!
      effDmg *= isBlast ? .59 : .73;
      if (unit.spawnGrace > 0) effDmg *= 0.32;
      if (unit.crouching) effDmg *= 0.50;
    }
    unit.hp -= effDmg;
    unit.timeSinceDamaged = 0;
    unit.flinchTimer = 0.24;

    // Smart allied survival instinct: duck behind cover immediately when wounded below 50% HP!
    if (unit.faction === 'allied' && unit.hp > 0 && unit.hp < unit.maxHp * 0.52) {
      unit.crouching = true;
      unit.crouchTimer = Math.max(unit.crouchTimer, 3.8);
    }

    if (unit.hp <= 0) {
      unit.dead = true;
      unit.group.getObjectByName('unitBadge')?.removeFromParent();
      if(unit.flameLight) unit.flameLight.intensity = 0;
      unit.hp = 0;
      unit.deathSide = Math.random() < 0.5 ? -1 : 1;
      const yaw=unit.group.rotation.y;
      const lateral=hitDir ? hitDir.x*Math.cos(yaw)-hitDir.z*Math.sin(yaw) : 0;
      const forward=hitDir ? hitDir.x*Math.sin(yaw)+hitDir.z*Math.cos(yaw) : 0;
      if(Math.abs(lateral)>.2)unit.deathSide=-Math.sign(lateral);
      unit.deathStyle=isBlast?4:isHeadshot?3:Math.abs(lateral)>.66?2:forward>.1?1:unit.rig?.variant%2?5:0;
      unit.fallRate=(isBlast?1.88:2.13)+Math.random()*.42;
      unit.impactTime=0;
      if (hitDir) {
        const impulse = isBlast ? 7.2 : isHeadshot ? 3.8 : 2.9;
        unit.deathVelX = hitDir.x * impulse;
        unit.deathVelY = isBlast ? 4.4 : 0.9;
        unit.deathVelZ = hitDir.z * impulse;
      } else {
        unit.deathVelX = -Math.sin(unit.group.rotation.y) * 2.4;
        unit.deathVelY = 0.6;
        unit.deathVelZ = -Math.cos(unit.group.rotation.y) * 2.4;
      }
      if (unit.flameLight) unit.flameLight.intensity = 0;

      // Visceral final arterial blood burst on death!
      this._spawnBloodSplatter(
        unit.position.clone().add(new THREE.Vector3(0, isHeadshot ? 1.55 : 1.15, 0)),
        isHeadshot || isBlast ? 22 : 15,
        hitDir
      );

      // Detach/hide hand-mounted rifle immediately so NO gun ever sticks straight up into the sky on a corpse!
      if (unit.weaponRig) unit.weaponRig.visible = false;

      // Release any manned MG/Artillery emplacement so another soldier or player can take over!
      if (unit.mannedEmplacement) {
        unit.mannedEmplacement.operator = null;
        unit.mannedEmplacement = null;
      }

      unit.poolSize = isBlast ? 1.6 : isHeadshot ? 1.4 : 1.2;
      unit.trailDistance = 0;

      // Dramatic Low-Poly Fuel Tank Explosion when Axis Flamethrower Trooper's fuel tank blows!
      if ((unit.isFlamer && (fuelTankExplode || Math.random() < 0.45)) && this.onExplosion) {
        this.onExplosion(unit.position.clone().add(new THREE.Vector3(0, 1.2, 0)), 10.5, 190, 'fuel_tank');
      }

      // Drop soldier's weapon flat on the ground beside their body (both Axis and Allied!)
      if (this.onDropLoot) {
        const dropOffset = new THREE.Vector3(
          unit.position.x + Math.cos(unit.group.rotation.y) * 0.55,
          unit.position.y,
          unit.position.z - Math.sin(unit.group.rotation.y) * 0.55
        );
        this.onDropLoot(unit.weaponId, dropOffset, unit.faction === 'axis' && Math.random() < 0.55);
      }
      if (unit.faction === 'allied' && this.onAllyFallen) {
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
        if (u.dead || u.vehicle) continue;
        const d = u.position.distanceTo(center);
        if (d <= radius) {
          const falloff = 1 - d / (radius * 1.15);
          const blastDir = u.position.clone().sub(center).setY(0).normalize();
          this._spawnBloodSplatter(u.position.clone().add(new THREE.Vector3(0, 1.1, 0)), 14, blastDir);
          if (this.damageUnit(u, maxDamage * falloff, false, blastDir, false, true)) {
            kills++;
            const push = 2 + 6 * falloff;
            u.deathVelX = blastDir.x * push;
            u.deathVelZ = blastDir.z * push;
            u.deathVelY = 2.1 + falloff * 4.3;
          }
        }
      }
    };
    if(source!=='enemy_shell')hitList(this.enemies);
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
    if (u.rig) {
      u.fatigue=Tired(u.fatigue||0,dt,isMoving);
      animateWW2Soldier(u.rig,u,dt*(.92+(u.rig.variant%5)*.04)*(u.temper==='cautious'?.91:1.07)*(1-u.fatigue*.2),isMoving);
      u.rig.torso.rotation.x+=u.fatigue*.17;
    }
  }

  staffChapter(getTerrainHeight){
    // Crew are distinct from the infantry assigned to story objectives.
    const recruit=(side,x,z)=>side==='axis'
      ? this.spawnEnemy({x,z,classIndex:0,getTerrainHeight})
      : this.spawnSquadmate({x,z,squadIndex:2,getTerrainHeight});
    for(const v of this.vehicles.vehicles){
      if(!v.drivable||!v.combatActive||v.driver||v.destroyed)continue;
      const p=v.mesh.position;
      const u=recruit(v.faction,p.x+3,p.z);
      if(u)this._board(u,v);
    }
    for(const emp of this.vehicles.emplacements){
      if(emp.operator||emp.playerMounted)continue;
      const {x,z}=emp.pos;
      const side=emp.vehicle?.faction||(z>35?'allied':'axis');
      if(!emp.vehicle&&!emp.fieldPost&&emp.mountType!=='artillery')continue;
      const u=recruit(side,x,z+(side==='axis'?-1:1));
      if(u)this._takePost(u,emp,getTerrainHeight);
    }
  }

  _board(u,ride){
    if(u.coverSpot?.owner===u)u.coverSpot.owner=null;
    u.coverSpot=null;
    ride.driver=u;
    ride.combatActive=ride.escort=true;
    if(!ride.patrolRoute){
      const p=ride.mesh.position;
      ride.patrolRoute=[p.clone(),p.clone().add(new THREE.Vector3(0,0,ride.faction==='axis'?26:-26))];
    }
    u.vehicle=ride;
    u.group.visible=false;
    u.position.copy(ride.mesh.position);
  }

  _takePost(u,emp,height){
    emp.operator=u;
    u.mannedEmplacement=emp;
    const dz=(emp.mountType==='artillery'?2.1:1.15)*(u.faction==='axis'?-1:1);
    const {x,z}=emp.pos;
    u.position.set(x,height(x,z+dz),z+dz);
    u.advanceZ=z+dz;
  }

  _updateCrew(u,height,dt) {
    const v=u.vehicle;
    if(v){
      if(!v.destroyed && !v.playerOccupied && !u.dead){
        u.position.copy(v.mesh.position);
        return true;
      }
      const p=v.mesh.position;
      const x=p.x+Math.cos(v.mesh.rotation.y)*(v.dimensions.x*.5+1);
      const z=p.z-Math.sin(v.mesh.rotation.y)*(v.dimensions.x*.5+1);
      const exit=this.wasm.resolveEntityMovement(x,height(x,z)+.1,z,.42,1.75);
      u.position.set(exit.x,height(exit.x,exit.z),exit.z);
      u.advanceZ=exit.z;
      u.vehicle=null;
      v.driver=null;
      u.group.visible=true;
      return false;
    }
    if(u.dead||u.isBoss||u.surrendered||u.wounded||u.mannedEmplacement||!this.vehicles||
      (u.faction==='allied'&&u.squadIndex===0))return false;
    for(const ride of this.vehicles.vehicles){
      if(!ride.drivable || ride.faction!==u.faction || ride.playerOccupied || ride.driver || ride.destroyed)continue;
      if(u.position.distanceToSquared(ride.mesh.position)>9**2)continue;
      if(u.rig && dt>0){
        const pos=ride.mesh.position;
        const dx=pos.x-u.position.x,dz=pos.z-u.position.z;
        const yaw=Math.atan2(dx,dz);
        u.group.rotation.y=yaw;
        if(Math.hypot(dx,dz)>ride.dimensions.x*.5+1.2){
          u.boardTime=0;
          const step=dt*3.5;
          const next=this.wasm.resolveEntityMovement(u.position.x+step*Math.sin(yaw),u.position.y+.1,u.position.z+step*Math.cos(yaw),.42,1.75);
          if(Math.hypot(next.x-u.position.x,next.z-u.position.z)<step*.1)return false;
          u.position.set(next.x,height(next.x,next.z),next.z);
          this._animateSoldierRig(u,dt,true);
          return true;
        }
        u.boardTime=(u.boardTime||0)+dt;
        const t=u.boardTime/.65;
        if(t<1){
          this._animateSoldierRig(u,dt,false);
          const style=u.rig.variant%4;
          const lift=Math.sin(t*Math.PI);
          u.rig.hips.position.y+=lift*.38;
          u.rig.leftHipPivot.rotation.x=-lift*(1.15+.1*style);
          u.rig.leftKneePivot.rotation.x=lift*1.4;
          u.rig.rightShoulderPivot.rotation.x=-2.45*lift;
          return true;
        }
      }
      u.boardTime=0;
      this._board(u,ride);
      return true;
    }
    return false;
  }

  _chooseCover(u,target) {
    if(u.coverSpot?.owner===u) u.coverSpot.owner=null;
    u.coverSpot=null;
    if(!target || !this.cover || u.mannedEmplacement || u.isFlamer)return;
    let score=15*15;
    for(const c of this.cover){
      if(c.broken || (c.owner && !c.owner.dead))continue;
      const d=u.position.distanceToSquared(c.pos);
      if(d>=score || Math.abs(c.pos.y-u.position.y)>2)continue;
      if(c.pos.distanceToSquared(target)<36)continue;
      u.coverSpot=c;
      score=d;
    }
    if(u.coverSpot){
      u.coverSpot.owner=u;
      const p=u.coverSpot.pos;
      const angle=Math.atan2(p.x-target.x,p.z-target.z);
      u.shelterX=p.x+Math.sin(angle)*1.35;
      u.shelterZ=p.z+Math.cos(angle)*1.35;
    }
  }

  _tryManNearbyEmplacement(u, getTerrainHeight) {
    if (!this.vehicles || u.isFlamer || u.isBoss || u.mannedEmplacement) return;
    for (const emp of this.vehicles.emplacements) {
      if (emp.operator && !emp.operator.dead) continue;
      if (emp.playerMounted||emp.vehicle?.destroyed) continue;
      if (emp.pos.distanceTo(u.position) < 9.5) {
        this._takePost(u,emp,getTerrainHeight);
        return;
      }
    }
  }

  update(dt, playerPos, playerDead, getTerrainHeight, onPlayerHit, spawnTracerFn, nearestGrenadeFn, objectivePos = null) {
    this._aiTick = (this._aiTick + 1) & 1023;

    // Pooled Blood Droplets & Arterial Mist Physics (zero GC lag!)
    for (let i = this.bloodParticles.length - 1; i >= 0; i--) {
      const b = this.bloodParticles[i];
      b.life -= dt;
      if (b.isMist) {
        b.vel.multiplyScalar(Math.exp(-dt * 4.5));
        b.mesh.scale.addScalar(dt * 3.5);
      } else {
        b.vel.y -= 14.5 * dt;
      }
      b.mesh.position.addScaledVector(b.vel, dt);
      if (b.life <= 0) {
        b.mesh.visible = false;
        if (b.slot) b.slot.active = false;
        this.bloodParticles.splice(i, 1);
      }
    }

    // Smoothly expand fresh wet blood pools under fallen bodies
    for (let i = 0; i < this.bloodDecals.length; i++) {
      const d = this.bloodDecals[i];
      if (d.curScale < d.targetScale) {
        d.curScale = Math.min(d.targetScale, d.curScale + dt * 0.95);
        d.mesh.scale.setScalar(d.curScale);
      }
    }

    const updateFaction = (units, opponents, isEnemySide,frameDt) => {
      for (let i = 0; i < units.length; i++) {
        let dt=frameDt;
        const u = units[i];
        if(u.airborne||u.transit)continue;
        const rangeSq=u.position.distanceToSquared(playerPos);
        u.rig?.detail?.(rangeSq>4600?2:rangeSq>576?1:0);
        u.temper??=['steady','cautious','helper'][i%3];
        if(!u.dead&&!u.vehicle&&!u.mannedEmplacement&&!u.patient&&!u.carrier&&!u.wounded&&
            rangeSq>145**2){
          u.remoteDt=(u.remoteDt||0)+dt;
          if(u.remoteDt<.16)continue;
        }
        if(u.remoteDt){dt=Math.min(.2,u.remoteDt);u.remoteDt=0;}
        if (!u.wounded&&!u.waiting&&!u.patient&&!u.carrier && this._updateCrew(u,getTerrainHeight,dt))continue;
        if (u.spawnGrace > 0) u.spawnGrace = Math.max(0, u.spawnGrace - dt);
        u.timeSinceDamaged = (u.timeSinceDamaged ?? 99) + dt;
        // Allied field-bandage recovery + Officer/Medic Aura (+14 HP/s when within 14m of an alive Allied Officer!)
        if (!isEnemySide && !u.dead && u.hp < u.maxHp) {
          let nearMedic = false;
          for (let m = 0; m < units.length; m++) {
            const o = units[m];
            if (!o.dead && o.role === 'officer' && o !== u && o.position.distanceToSquared(u.position) < 196) {
              nearMedic = true;
              break;
            }
          }
          if (nearMedic) {
            u.hp = Math.min(u.maxHp, u.hp + dt * 14.0);
          } else if (u.crouching && u.timeSinceDamaged > 3.2) {
            u.hp = Math.min(u.maxHp, u.hp + dt * 9.0);
          }
        }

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
          if (u.settled) continue;
          const blast = u.deathStyle === 4;
          u.deathFall = Math.min(1.52, u.deathFall + dt * (u.fallRate||2.3));
          const p = u.position;
          const x = p.x + u.deathVelX * dt, z = p.z + u.deathVelZ * dt;
          const resolved = this.wasm.resolveEntityMovement(x,p.y+.06,z,.27,.43);
          if(Math.abs(resolved.x-x)>.001) u.deathVelX *= -.15;
          if(Math.abs(resolved.z-z)>.001) u.deathVelZ *= -.15;
          const floor = Math.max(getTerrainHeight(resolved.x,resolved.z),resolved.supportY);
          const gravity = 11.5;
          const nextY = p.y + dt * (u.deathVelY - gravity * dt * .5);
          u.deathVelY -= gravity * dt;
          const landed = nextY <= floor && u.deathVelY <= 0;
          if(landed){
            u.deathVelY = blast && u.deathVelY < -3 ? -u.deathVelY * .15 : 0;
            const drag = Math.exp(-dt*8);
            u.deathVelX *= drag;
            u.deathVelZ *= drag;
          }
          if(unitTrail(u,landed,p,resolved)){
            this._spawnGroundBloodDecal(resolved.x,floor,resolved.z,.15+Math.random()*.16);
          }
          p.set(resolved.x,Math.max(nextY,floor),resolved.z);
          if(u.shadow) u.shadow.visible = landed;
          u.weaponRig.visible = false;
          if (u.rig) {
            animateWW2Soldier(u.rig,u,dt,false);
            if(landed && u.deathFall>1.08)u.impactTime=(u.impactTime||0)+dt;
            const bounce=Math.sin(u.impactTime*19)*Math.exp(-u.impactTime*7);
            u.rig.root.position.y+=.085*bounce;
            u.rig.torso.rotation.x+=bounce*.18;
            u.rig.head.rotation.z+=u.deathSide*bounce*.24;
          }
          u.settled = landed && u.impactTime>.65 && u.deathFall >= 1.52 && u.deathVelY === 0 &&
            Math.hypot(u.deathVelX,u.deathVelZ) < .06;
          if(u.settled) this._spawnGroundBloodDecal(p.x,p.y,p.z,u.poolSize);
          continue;
        }

        if(!u.mannedEmplacement&&fieldBehaviour(this,u,units,i,dt,playerPos,getTerrainHeight))continue;
        u.weaponRig.visible=true;
        // Check if a live Frag Grenade is nearby -> AI dives/scatters away!
        const dangerGren = nearestGrenadeFn ? nearestGrenadeFn(u.position) : null;
        if (dangerGren && dangerGren.dist < 8.5 && !u.mannedEmplacement) {
          this._tmpAway.copy(u.position).sub(dangerGren.pos);
          this._tmpAway.y = 0;
          if (this._tmpAway.lengthSq() > 0.01) {
            this._tmpAway.normalize();
            const res = this.wasm.resolveEntityMovement(
              u.position.x + this._tmpAway.x * 5.2 * dt,
              u.position.y + 0.1,
              u.position.z + this._tmpAway.z * 5.2 * dt,
              0.42, 1.75
            );
            u.position.x = res.x;
            u.position.z = res.z;
            u.position.y = getTerrainHeight(u.position.x, u.position.z);
            u.group.rotation.y = Math.atan2(this._tmpAway.x, this._tmpAway.z);
            this._animateSoldierRig(u, dt, true);
            continue;
          }
        }

        // Stagger expensive target scan + smoke LOS check across 4 frames (eliminates 30x per-frame CPU spikes!)
        const isSenseTick = ((i + this._aiTick) & 3) === 0 || !u.cachedTargetPos || (u.cachedTargetUnit && (u.cachedTargetUnit.dead || u.cachedTargetUnit.surrendered || u.cachedTargetUnit.vehicle));
        if (isSenseTick) {
          if(u.mannedEmplacement && !u.mannedEmplacement.playerMounted &&
              (u.mannedEmplacement.operator!==u || (u.mannedEmplacement.mountType!=='artillery' && u.cachedDist>175 && !isEnemySide && !u.mannedEmplacement.fieldPost && !u.mannedEmplacement.vehicle))){
            if(u.mannedEmplacement.operator===u)u.mannedEmplacement.operator=null;
            u.mannedEmplacement=null;
          }
          if(isEnemySide || u.cachedDist<110)this._tryManNearbyEmplacement(u, getTerrainHeight);

          let targetPos = null;
          let targetUnit = null;
          let bestDistSq = Infinity;

          if (isEnemySide && !playerDead) {
            const dxp = u.position.x - playerPos.x;
            const dzp = u.position.z - playerPos.z;
            bestDistSq = dxp * dxp + dzp * dzp;
            targetPos = playerPos;
          }
          const bias = isEnemySide ? 0.82 : 1.0;
          for (let j = 0; j < opponents.length; j++) {
            const opp = opponents[j];
            if (opp.dead || opp.vehicle || opp.surrendered || opp.airborne) continue;
            const dx = u.position.x - opp.position.x;
            const dz = u.position.z - opp.position.z;
            const d2 = dx * dx + dz * dz;
            if (d2 < bestDistSq * bias) {
              bestDistSq = d2;
              targetPos = opp.position;
              targetUnit = opp;
            }
          }
          u.cachedTargetPos = targetPos;
          u.cachedTargetUnit = targetUnit;
          u.cachedDist = bestDistSq < Infinity ? Math.sqrt(bestDistSq) : Infinity;

          if (targetPos && u.cachedDist < 120) {
            u.cachedSmokeBlocked = this.wasm.isLineBlockedBySmoke(
              u.position.x, u.position.y + 1.45, u.position.z,
              targetPos.x, targetPos.y + 1.35, targetPos.z
            );
          } else {
            u.cachedSmokeBlocked = false;
          }
        }

        const targetPos = u.cachedTargetPos;
        const targetUnit = u.cachedTargetUnit;
        const bestDist = u.cachedDist;
        u.planTime=(u.planTime||0)-dt;
        if(u.planTime<=0 || u.coverSpot?.broken){
          u.planTime=2.4+Math.random()*2;
          const wounded=u.hp<u.maxHp*.48;
          const wantsCover=bestDist<70 && (wounded || u.role==='sniper' || i%3===0);
          this._chooseCover(u,wantsCover ? targetPos : null);
        }
        const sheltered=u.coverSpot && !u.coverSpot.broken && !u.mannedEmplacement;
        let isMoving = false;

        // ==================== INDEPENDENT CALL OF DUTY: WWII ALLIED SQUAD INITIATIVE ====================
        // Allies proactively bound cover-to-cover toward active enemies & frontline objective EVEN IF PLAYER STANDS STILL!
        if (!isEnemySide && !u.mannedEmplacement) {
          u.boundTimer -= dt;
          if (u.boundTimer <= 0) {
            u.boundMoving = !u.boundMoving;
            u.boundTimer = u.boundMoving ? (2.4 + Math.random() * 2.2) : (1.6 + Math.random() * 1.8);
            // Low-HP allies crouch behind cover longer to recover/suppress
            if (u.hp < u.maxHp * 0.38 && !u.boundMoving) u.boundTimer += 1.5;
          }

          // Unique formation slots rotate with the route, including lateral and return trips.
          const goal=objectivePos||playerPos;
          const heading=Math.atan2(goal.x-playerPos.x,goal.z-playerPos.z);
          const sx=Math.sin(heading),sz=Math.cos(heading);
          const lane=[-1,1,-2,2,0][i%5];
          const row=Math.floor(i/5);
          const wounded=u.hp<u.maxHp*.45;
          const lead=Math.min(23,playerPos.distanceTo(goal))-(wounded?16:0)-row*8;
          const spread=lane*(6.5+row*.7)+Math.sin(i*2.7)*2;
          let dx=(sheltered ? u.shelterX : playerPos.x+sx*lead+sz*spread)-u.position.x;
          let dz=(sheltered ? u.shelterZ : playerPos.z+sz*lead-sx*spread)-u.position.z;
          // Separate nearby units even when navigating around the same obstacle.
          const weight=Math.max(1,Math.hypot(dx,dz)*.55);
          let crowd=false;
          for(const other of units){
            if(other===u||other.dead||other.vehicle||other.airborne)continue;
            const ox=u.position.x-other.position.x,oz=u.position.z-other.position.z;
            const r2=ox*ox+oz*oz;
            if(r2>=25)continue;
            if(r2<.001){dx+=weight*(i%2?1:-1);dz+=weight*Math.sin(i+1);crowd=true;continue;}
            const distance=Math.sqrt(r2);
            const push=weight*(5-distance)/Math.max(.1,distance);
            dx+=ox*push;dz+=oz*push;
            if(distance<2.5)crowd=true;
          }
          if(u.stuckTime>0){
            u.stuckTime-=dt;
            const side=i%2?1:-1,oldX=dx;
            dx=dz*side;dz=-oldX*side;
          }
          const dForm = Math.hypot(dx, dz);
          if(!crowd&&!targetPos&&!sheltered&&u.fatigue>.86&&dForm<11){
            u.boundMoving=false;u.boundTimer=1.8+(i%4)*.3;
          }

          u.crouching = !u.boundMoving && Boolean(targetPos && bestDist < 68);

          if (dForm > (sheltered ? .65 : 1.8) && (crowd || sheltered || u.boundMoving || dForm > 12.0)) {
            u.crouching = false;
            const spd = Math.min(5.7, 2.5 + dForm * 0.22);
            const res = this.wasm.resolveEntityMovement(
              u.position.x + (dx / dForm) * spd * dt,
              u.position.y + 0.1,
              u.position.z + (dz / dForm) * spd * dt,
              0.42, 1.75
            );
            const moved=Math.hypot(res.x-u.position.x,res.z-u.position.z);
            u.blockedFor=moved<spd*dt*.2?(u.blockedFor||0)+dt:0;
            if(u.blockedFor>.32){u.stuckTime=.78;u.blockedFor=0;}
            u.position.x = res.x;
            u.position.z = res.z;
            u.position.y = getTerrainHeight(u.position.x, u.position.z);
            if (!targetPos || bestDist > 45) u.group.rotation.y = Math.atan2(dx, dz);
            isMoving = true;
          }
        }

        const battery=u.mannedEmplacement?.mountType==='artillery';
        const detectRange = battery?220:u.mannedEmplacement?140:u.isFlamer ? 75 : (u.classDef.range || 85) + 30;
        if (targetPos && bestDist < detectRange && !u.cachedSmokeBlocked) {
          const eyeAx = u.position.x, eyeAy = u.position.y + (u.crouching ? 1.15 : 1.52), eyeAz = u.position.z;
          const eyeBx = targetPos.x, eyeBy = targetPos.y + 1.32, eyeBz = targetPos.z;

          const yaw = Math.atan2(targetPos.x - u.position.x, targetPos.z - u.position.z);
          u.group.rotation.y = yaw;
          if (u.mannedEmplacement?.mesh) u.mannedEmplacement.mesh.rotation.y = yaw;

          // Tactical cover crouch, flanking & low-HP fallback (Axis Enemies)
          if (isEnemySide && !u.mannedEmplacement) {
            u.crouchTimer -= dt;
            if (u.crouchTimer <= 0) {
              u.crouchTimer = 2.2 + Math.random() * 3.0;
              u.crouching = !u.isFlamer && bestDist < 58 && (u.hp < u.maxHp * 0.4 || Math.random() < 0.40);
            }
            u.strafeTimer -= dt;
            if (u.strafeTimer <= 0) { u.strafeTimer = 1.4 + Math.random() * 2.0; u.strafeDir *= -1; }

            if(sheltered){
              const dx=u.shelterX-u.position.x, dz=u.shelterZ-u.position.z;
              const d=Math.hypot(dx,dz);
              u.crouching=d<.75 && u.planTime>1;
              if(d>.65){
                const step=Math.min(1,dt*3.1/d);
                const res=this.wasm.resolveEntityMovement(u.position.x+dx*step,u.position.y+.1,u.position.z+dz*step,.42,1.75);
                u.position.set(res.x,getTerrainHeight(res.x,res.z),res.z);
                isMoving=true;
              }
            }else if (!u.crouching) {
              const spd = u.isFlamer ? 3.6 : u.role === 'smg' ? 3.2 : 2.5;
              const idealDist = u.isFlamer ? 7.5 : u.role === 'sniper' ? 52 : u.hp < u.maxHp * 0.35 ? 34 : 21;
              let mx = 0, mz = 0;
              if (bestDist > idealDist) { mx += Math.sin(yaw) * spd * dt; mz += Math.cos(yaw) * spd * dt; }
              else if (bestDist < idealDist * 0.55) { mx -= Math.sin(yaw) * spd * 0.72 * dt; mz -= Math.cos(yaw) * spd * 0.72 * dt; }
              const lateral = i%3 && bestDist>22 ? (i%3===1 ? .8 : -.8) : u.strafeDir*.45;
              mx += Math.cos(yaw)*lateral*spd*dt;
              mz -= Math.sin(yaw)*lateral*spd*dt;
              if(u.guardPost && u.position.distanceToSquared(u.guardPost)>45**2){
                const angle=Math.atan2(u.guardPost.x-u.position.x,u.guardPost.z-u.position.z);
                mx=Math.sin(angle)*spd*dt;
                mz=Math.cos(angle)*spd*dt;
              }

              const res = this.wasm.resolveEntityMovement(u.position.x + mx, u.position.y + 0.1, u.position.z + mz, 0.42, 1.75);
              u.position.x = res.x;
              u.position.z = res.z;
              u.position.y = getTerrainHeight(u.position.x, u.position.z);
              isMoving = true;
            }
          }

          // Tactical Frag & Smoke Grenade Throws (Both Allied & Enemy AI!)
          if (u.classDef.throwsGrenades && bestDist > 12 && bestDist < 42) {
            u.grenadeCooldown -= dt;
            if (u.grenadeCooldown <= 0) {
              u.grenadeCooldown = 10.5 + Math.random() * 6.5;
              if (this.onAiGrenade) this.onAiGrenade(new THREE.Vector3(eyeAx, eyeAy, eyeAz), targetPos.clone(), 'frag', isEnemySide ? 'enemy' : 'allied');
            }
          }
          if (u.classDef.throwsSmoke && bestDist > 18 && bestDist < 58) {
            u.smokeCooldown -= dt;
            if (u.smokeCooldown <= 0) {
              u.smokeCooldown = 15.0 + Math.random() * 9.0;
              this._tmpMid.set(eyeAx, eyeAy, eyeAz).lerp(targetPos, 0.48);
              if (this.onAiGrenade) this.onAiGrenade(new THREE.Vector3(eyeAx, eyeAy, eyeAz), this._tmpMid.clone(), 'smoke', isEnemySide ? 'enemy' : 'allied');
            }
          }

          // Continuous-Fire MG Nest Burst & Cooldown Window (allows player to flank/snipe during reload!)
          if (u.mannedEmplacement && u.mannedEmplacement.mountType === 'mg' && u.mgCoolTimer > 0) {
            u.mgCoolTimer -= dt;
          } else {
            u.shootCooldown -= dt;
            const effRange = battery?220:u.mannedEmplacement ? 140 : (u.classDef.range || 85);
            if (u.shootCooldown <= 0 && bestDist < effRange) {
              this._tmpDir.set(eyeBx - eyeAx, eyeBy - eyeAy, eyeBz - eyeAz);
              const dist = this._tmpDir.length();
              this._tmpDir.divideScalar(Math.max(0.001, dist));
              const wallHit = this.wasm.raycastWorld(eyeAx, eyeAy, eyeAz, this._tmpDir.x, this._tmpDir.y, this._tmpDir.z, dist - 0.65,u.mannedEmplacement?.colliderIndex);

              if (!wallHit||battery) {
                if (u.isFlamer&&!battery) {
                  u.shootCooldown = 0.14;
                  u.flashTimer = 0.16;
                  u.muzzleFlash.material.opacity = 0.95;
                  if (u.flameLight) u.flameLight.intensity = 4.5;
                  this._tmpNozzle.set(eyeAx, eyeAy - 0.18, eyeAz).addScaledVector(this._tmpDir, 0.7);
                  if (this.onFlamePuff) this.onFlamePuff(this._tmpNozzle.clone(), this._tmpDir.clone(), 'enemy');
                  this.applyFlameConeDamage(this._tmpNozzle, this._tmpDir, 15.0, 9, 'enemy', onPlayerHit, playerPos);
                } else if (u.mannedEmplacement && u.mannedEmplacement.mountType === 'artillery') {
                  u.shootCooldown = 4.2 + Math.random() * 2.5;
                  if (this.audio.playArtilleryBlast) this.audio.playArtilleryBlast(u.position.distanceTo(playerPos));
                  else this.audio.playTankCannon(u.position.distanceTo(playerPos));
                  u.mannedEmplacement.recoilOffset = 0.52;
                  u.mannedEmplacement.shots=(u.mannedEmplacement.shots||0)+1;
                  if (this.vehicles) {
                    const arcDir = this._tmpDir.clone();
                    arcDir.y += Math.min(.28,bestDist*.0012);
                    arcDir.normalize();
                    this.vehicles.spawnArtilleryShell(new THREE.Vector3(eyeAx, eyeAy + 0.5, eyeAz).addScaledVector(this._tmpDir, 2.8), arcDir, 76, 11.5, 130,isEnemySide?'enemy_shell':'player_shell',u.mannedEmplacement.colliderIndex);
                  }
                } else {
                  const isMGNest = Boolean(u.mannedEmplacement && u.mannedEmplacement.mountType === 'mg');
                  if (isMGNest) {
                    u.shootCooldown = 0.105; // Rapid sustained MG suppressive burst!
                    u.mgBurstLeft--;
                    if (u.mgBurstLeft <= 0) {
                      u.mgBurstLeft = 18 + Math.floor(Math.random() * 10);
                      u.mgCoolTimer = 1.9 + Math.random() * 0.8; // Reload / barrel cool-down window!
                    }
                  } else {
                    const baseDelay = u.classDef.rpmDelay || 0.75;
                    u.shootCooldown = baseDelay * (0.75 + Math.random() * 0.55);
                  }

                  u.recoilKick = 0.085;
                  u.flashTimer = 0.045;
                  u.muzzleFlash.material.opacity = 0.90;

                  this.audio.playGunshot(isMGNest ? 'lmg' : u.weaponDef.weaponClass, u.position.distanceTo(playerPos));
                  this._tmpShot.copy(this._tmpDir);
                  const spread = u.role === 'sniper' ? 0.025 : isMGNest ? 0.065 : 0.085;
                  this._tmpShot.x += (Math.random() - 0.5) * spread;
                  this._tmpShot.y += (Math.random() - 0.5) * 0.045;
                  this._tmpShot.z += (Math.random() - 0.5) * spread;
                  this._tmpShot.normalize();

                  if (spawnTracerFn) {
                    this._tmpNozzle.set(eyeAx, eyeAy - 0.16, eyeAz);
                    spawnTracerFn(this._tmpNozzle, this._tmpShot, isEnemySide ? 0xff7b32 : 0xffe28a, isEnemySide);
                  }

                  const hitChance = Math.max(0.10, (u.role === 'sniper' ? 0.58 : isMGNest ? 0.34 : 0.42) - dist * 0.004);
                  if (Math.random() < hitChance) {
                    const dmg = isMGNest ? 8 : (u.classDef.dmg || 11);
                    if (targetUnit) {
                      this._spawnBloodSplatter(targetUnit.position.clone().add(new THREE.Vector3(0, 1.2, 0)), 7, this._tmpShot);
                      this.damageUnit(targetUnit, dmg*.65, false, this._tmpShot);
                    } else if (isEnemySide && onPlayerHit) {
                      onPlayerHit(dmg*.78, u.position);
                    }
                  }
                }
              }
            }
          }
        }

        // Throttle full skeletal bone updates for soldiers > 68m away to every 2nd frame for extra FPS!
        const distPlayerSq = (u.position.x - playerPos.x) ** 2 + (u.position.z - playerPos.z) ** 2;
        // Remote AI already uses accumulated time; never multiply that delta again.
        if(rangeSq>145**2){
          this._animateSoldierRig(u,dt,isMoving);
          continue;
        }
        if(distPlayerSq>11000){
          u.animSkip=((u.animSkip||0)+1)%5;
          if(!u.animSkip)this._animateSoldierRig(u,dt*5,isMoving);
        }else if (distPlayerSq > 4600) {
          u.animSkip = (u.animSkip + 1) & 1;
          if (u.animSkip === 0) this._animateSoldierRig(u, dt * 2, isMoving);
        } else {
          this._animateSoldierRig(u, dt, isMoving);
        }
      }
    };

    updateFaction(this.enemies, this.allies, true,dt);
    updateFaction(this.allies, this.enemies, false,dt);

    // Update active Green Allied Signal Flares & billowing smoke puffs!
    for (let i = this._signalFlares.length - 1; i >= 0; i--) {
      const f = this._signalFlares[i];
      f.life -= dt;
      f.light.intensity = f.life > 0 ? 3.5 + Math.sin(f.life * 22) * 1.4 : 0;
      f.puffAccum += dt;
      if (f.life > 1.2 && f.puffAccum >= 0.24) {
        f.puffAccum = 0;
        const pm = new THREE.Mesh(this._flareSmokeGeo, this._flareSmokeMat);
        pm.position.set(f.x + (Math.random() - 0.5) * 0.5, f.y + 0.3, f.z + (Math.random() - 0.5) * 0.5);
        pm.scale.setScalar(0.5);
        this.scene.add(pm);
        f.puffs.push({ mesh: pm, age: 0, vx: (Math.random() - 0.5) * 1.1, vz: (Math.random() - 0.5) * 1.1 });
      }
      for (let p = f.puffs.length - 1; p >= 0; p--) {
        const pf = f.puffs[p];
        pf.age += dt;
        pf.mesh.position.x += pf.vx * dt;
        pf.mesh.position.y += 2.6 * dt;
        pf.mesh.position.z += pf.vz * dt;
        pf.mesh.scale.setScalar(0.5 + pf.age * 1.35);
        if (pf.age > 2.4) {
          this.scene.remove(pf.mesh);
          f.puffs.splice(p, 1);
        }
      }
      if (f.life <= 0 && f.puffs.length === 0) {
        this.scene.remove(f.mesh);
        this.scene.remove(f.light);
        this._signalFlares.splice(i, 1);
      }
    }

    if (this._reinforceManualCd > 0) this._reinforceManualCd = Math.max(0, this._reinforceManualCd - dt);

    // Smart Allied Tactical Reinforcements: auto-deploys 4-man Assault Fireteam + Green Signal Flare if alive allies < 6!
    if (this.enemies.length > 0 && this.allies.length > 0 && !playerDead) {
      const aliveAllies = this.getAliveAllyCount();
      if (aliveAllies < 6) {
        this._reinforceTimer -= dt;
        if (this._reinforceTimer <= 0) {
          this.deployReinforcementWave({
            playerPos,
            getTerrainHeight,
            isManual: false,
            allowArmorBackup: this._reinforceWaveCount % 2 === 1,
          });
        }
      } else {
        this._reinforceTimer = Math.min(14.0, this._reinforceTimer + dt * 0.5);
      }
    }
  }
}

function unitTrail(u,landed,p,next){
  if(!landed)return false;
  u.trailDistance+=Math.hypot(next.x-p.x,next.z-p.z);
  if(u.trailDistance<.32)return false;
  u.trailDistance=0;
  return true;
}
