// src/soldiersAI.js
// STRICT 2-Character Roster:
//   - Allied Army (12-18+ soldiers): `soldier_allied` (ww2_allied_soldier_low_poly_character_army.glb)
//   - German Enemy Army: `soldier_german` (cartoon_army_soldier_low_poly.glb, feldgrau tinted)
// Features: 2-Handed Weapon Grip Rig, 6 Enemy AI Classes (Rifleman, SMG, Sniper, Heavy MG, AT/Panzerfaust, Grenadier),
// Cover Crouching, Smoke LOS Occlusion, Crimson Blood Particles + Ground Decals, and Physical Loot Drops!

import * as THREE from 'three';

const ENEMY_CLASSES = [
  { role: 'rifleman', weaponId: 'kar98k', assetKey: 'wpn_kar98k', hp: 95, rpmDelay: 1.35, range: 95, dmg: 12 },
  { role: 'smg', weaponId: 'mp40', assetKey: 'wpn_mp40', hp: 100, rpmDelay: 0.45, range: 68, dmg: 7 },
  { role: 'sniper', weaponId: 'kar98k_zf4', assetKey: 'wpn_kar98k_zf4', hp: 85, rpmDelay: 2.1, range: 145, dmg: 22 },
  { role: 'heavy_mg', weaponId: 'browning_m1917', assetKey: 'wpn_browning_m1917', hp: 125, rpmDelay: 0.28, range: 85, dmg: 8 },
  { role: 'at_rpg', weaponId: 'pzb39', assetKey: 'wpn_pzb39', hp: 115, rpmDelay: 3.4, range: 110, dmg: 26, firesRocket: true },
  { role: 'grenadier', weaponId: 'mp40', assetKey: 'wpn_mp40', hp: 105, rpmDelay: 0.65, range: 70, dmg: 8, throwsGrenades: true },
];

const ALLIED_WEAPONS = [
  { weaponId: 'm1_garand', assetKey: 'wpn_m1_garand' },
  { weaponId: 'thompson_m1a1', assetKey: 'wpn_thompson_m1a1' },
  { weaponId: 'ppsh41', assetKey: 'wpn_ppsh41_lp' },
  { weaponId: 'bren', assetKey: 'wpn_bren' },
];

export class SoldiersAIManager {
  constructor({ scene, assetManager, wasm, audio, onDropLoot, onEnemyThrowGrenade, onRocketExplosion }) {
    this.scene = scene;
    this.assetManager = assetManager;
    this.wasm = wasm;
    this.audio = audio;
    this.onDropLoot = onDropLoot;
    this.onEnemyThrowGrenade = onEnemyThrowGrenade;
    this.onRocketExplosion = onRocketExplosion;

    this.allies = [];
    this.enemies = [];
    this.bloodParticles = [];
    this.bloodDecals = [];
    this.rockets = [];

    this._bloodGeo = new THREE.DodecahedronGeometry(0.06, 0);
    this._bloodMat = new THREE.MeshBasicMaterial({ color: 0xb81111 });
    this._decalGeo = new THREE.CircleGeometry(0.68, 7);
    this._decalGeo.rotateX(-Math.PI / 2);
    this._decalMat = new THREE.MeshBasicMaterial({
      color: 0x5c0a0a,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
    });
    this._rocketGeo = new THREE.CylinderGeometry(0.06, 0.04, 0.55, 6);
    this._rocketGeo.rotateX(Math.PI / 2);
    this._rocketMat = new THREE.MeshBasicMaterial({ color: 0xff9233 });
  }

  clear() {
    for (const a of this.allies) this.scene.remove(a.group);
    for (const e of this.enemies) this.scene.remove(e.group);
    for (const b of this.bloodParticles) this.scene.remove(b.mesh);
    for (const d of this.bloodDecals) this.scene.remove(d);
    for (const r of this.rockets) this.scene.remove(r.mesh);
    this.allies.length = 0;
    this.enemies.length = 0;
    this.bloodParticles.length = 0;
    this.bloodDecals.length = 0;
    this.rockets.length = 0;
  }

  spawnSquadmate({ x, z, squadIndex = 0, getTerrainHeight }) {
    const wDef = ALLIED_WEAPONS[squadIndex % ALLIED_WEAPONS.length];
    const unit = this._buildUnit({
      assetKey: 'soldier_allied',
      weaponAssetKey: wDef.assetKey,
      weaponId: wDef.weaponId,
      role: 'allied_infantry',
      faction: 'allied',
      x,
      z,
      hp: 170,
      isBoss: false,
      squadIndex,
      getTerrainHeight,
    });
    if (unit) this.allies.push(unit);
    return unit;
  }

  spawnEnemy({ x, z, classIndex = null, hpOverride = null, isBoss = false, getTerrainHeight }) {
    const cls = isBoss
      ? { role: 'boss', weaponId: 'mp40', assetKey: 'wpn_mp40', hp: 460, rpmDelay: 0.28, range: 115, dmg: 11, throwsGrenades: true }
      : ENEMY_CLASSES[(classIndex !== null ? classIndex : this.enemies.length) % ENEMY_CLASSES.length];

    const unit = this._buildUnit({
      assetKey: 'soldier_german',
      weaponAssetKey: cls.assetKey,
      weaponId: cls.weaponId,
      role: cls.role,
      faction: 'axis',
      x,
      z,
      hp: hpOverride || cls.hp,
      isBoss,
      classDef: cls,
      getTerrainHeight,
    });
    if (unit) this.enemies.push(unit);
    return unit;
  }

  _buildUnit({ assetKey, weaponAssetKey, weaponId, role, faction, x, z, hp, isBoss, squadIndex = 0, classDef = null, getTerrainHeight }) {
    const cloned = this.assetManager.cloneAsset(assetKey);
    if (!cloned) return null;

    const group = new THREE.Group();
    const y = getTerrainHeight ? getTerrainHeight(x, z) : 0;
    group.position.set(x, y, z);

    const body = cloned.object;
    if (isBoss) body.scale.multiplyScalar(1.14);

    // Apply crisp dark FELDGRAU uniform tint to German Enemy soldiers (cartoon_army_soldier_low_poly)
    // so Allied olive-khaki vs German feldgrau are 100% instantly distinguishable!
    if (faction === 'axis') {
      body.traverse((c) => {
        if (c.isMesh && c.material) {
          const tintOne = (m) => {
            const nm = m.clone();
            nm.color = new THREE.Color(isBoss ? 0x3b3d42 : 0x5c6860);
            nm.flatShading = true;
            nm.roughness = 0.82;
            return nm;
          };
          c.material = Array.isArray(c.material) ? c.material.map(tintOne) : tintOne(c.material);
        }
      });
    }
    group.add(body);

    // PROPER 2-HANDED WEAPON GRIP RIG at shoulder/chest firing height!
    const weaponRig = new THREE.Group();
    weaponRig.position.set(0.06, isBoss ? 1.38 : 1.24, 0.28);

    // Matching-uniform aiming forearms + gloved hands gripping stock & barrel forend
    const sleeveColor = faction === 'axis' ? (isBoss ? 0x2f3136 : 0x454f48) : 0x566041;
    const sleeveMat = new THREE.MeshStandardMaterial({ color: sleeveColor, roughness: 0.85, flatShading: true });
    const gloveMat = new THREE.MeshStandardMaterial({ color: 0x362a21, roughness: 0.8, flatShading: true });

    const rightForearm = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.28), sleeveMat);
    rightForearm.position.set(0.14, -0.06, -0.1);
    rightForearm.rotation.y = -0.35;
    const rightHand = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.09), gloveMat);
    rightHand.position.set(0.04, -0.05, 0.01);

    const leftForearm = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.085, 0.34), sleeveMat);
    leftForearm.position.set(-0.14, -0.07, 0.04);
    leftForearm.rotation.y = 0.58;
    const leftHand = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.09), gloveMat);
    leftHand.position.set(-0.02, -0.05, 0.2);

    weaponRig.add(rightForearm, rightHand, leftForearm, leftHand);

    // Mount actual 3D .GLB weapon pointing straight forward (+Z in soldier local space)
    const wpnClone = this.assetManager.cloneAsset(weaponAssetKey);
    if (wpnClone) {
      const gun = wpnClone.object;
      gun.scale.setScalar(0.84);
      gun.position.set(0.0, 0.0, 0.14);
      gun.rotation.y = Math.PI; // Our normalized weapons point -Z; flip to +Z for soldier forward!
      weaponRig.add(gun);
    }

    // Muzzle flash sprite for soldier shots
    const flash = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.11, 0),
      new THREE.MeshBasicMaterial({ color: 0xffe07a, transparent: true, opacity: 0 })
    );
    flash.position.set(0, 0.02, 0.62);
    weaponRig.add(flash);
    group.add(weaponRig);

    // Subtle tactical diamond marker above Allied soldiers & General Shtayner
    if (faction === 'allied' || isBoss) {
      const badge = new THREE.Mesh(
        new THREE.OctahedronGeometry(isBoss ? 0.16 : 0.085, 0),
        new THREE.MeshBasicMaterial({ color: isBoss ? 0xff3b2f : 0x5be36b })
      );
      badge.position.set(0, isBoss ? 2.28 : 2.04, 0);
      group.add(badge);
    }

    this.scene.add(group);

    return {
      faction,
      role,
      weaponId,
      isBoss,
      squadIndex,
      classDef: classDef || { rpmDelay: 0.8, range: 80, dmg: 8 },
      group,
      body,
      weaponRig,
      muzzleFlash: flash,
      flashTimer: 0,
      recoilKick: 0,
      position: group.position,
      hp,
      maxHp: hp,
      dead: false,
      deathFall: 0,
      crouching: false,
      crouchTimer: 2 + Math.random() * 4,
      shootCooldown: 0.7 + Math.random() * 1.4,
      grenadeCooldown: 6.0 + Math.random() * 6.0,
      strafeDir: Math.random() < 0.5 ? -1 : 1,
      strafeTimer: 1.4 + Math.random() * 2.2,
      walkPhase: Math.random() * Math.PI * 2,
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
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 4.8,
          1.2 + Math.random() * 3.0,
          (Math.random() - 0.5) * 4.8
        ),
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

  testSegmentHitEnemies(p0, p1, baseDamage) {
    const seg = new THREE.Vector3().subVectors(p1, p0);
    if (seg.lengthSq() < 0.000001) return null;

    let bestHit = null;
    let bestT = 2.0;

    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.dead) continue;

      const ex = e.position.x;
      const ey = e.position.y;
      const ez = e.position.z;
      const effH = e.crouching ? 1.35 : e.isBoss ? 2.05 : 1.9;

      const t = Math.max(
        0,
        Math.min(1, ((ex - p0.x) * seg.x + (ez - p0.z) * seg.z) / (seg.x * seg.x + seg.z * seg.z + 0.0001))
      );
      if (t >= bestT) continue;

      const hx = p0.x + seg.x * t;
      const hy = p0.y + seg.y * t;
      const hz = p0.z + seg.z * t;

      const rad = e.isBoss ? 0.54 : 0.45;
      const dx = hx - ex;
      const dz = hz - ez;
      if (dx * dx + dz * dz <= rad * rad && hy >= ey && hy <= ey + effH) {
        const isHeadshot = hy >= ey + effH * 0.74;
        bestT = t;
        bestHit = { enemy: e, isHeadshot, point: new THREE.Vector3(hx, hy, hz) };
      }
    }

    if (bestHit) {
      const mult = bestHit.isHeadshot ? 2.5 : 1.0;
      this._spawnBloodSplatter(bestHit.point, bestHit.isHeadshot ? 12 : 7);
      const killed = this.damageUnit(bestHit.enemy, baseDamage * mult);
      return { ...bestHit, killed };
    }
    return null;
  }

  damageUnit(unit, dmg) {
    if (!unit || unit.dead) return false;
    unit.hp -= dmg;
    if (unit.hp <= 0) {
      unit.dead = true;
      unit.hp = 0;
      this._spawnGroundBloodDecal(unit.position.x, unit.position.y, unit.position.z);

      // Enemy drops physical .GLB weapon and/or grenade loot on death!
      if (unit.faction === 'axis' && this.onDropLoot) {
        this.onDropLoot(unit.weaponId, unit.position.clone(), Math.random() < 0.55);
      }
      return true;
    }
    return false;
  }

  applyExplosionDamage(center, radius, maxDamage) {
    let kills = 0;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.dead) continue;
      const d = e.position.distanceTo(center);
      if (d <= radius) {
        const falloff = 1 - d / (radius * 1.15);
        this._spawnBloodSplatter(e.position.clone().add(new THREE.Vector3(0, 1.1, 0)), 8);
        if (this.damageUnit(e, maxDamage * falloff)) kills++;
      }
    }
    return kills;
  }

  _spawnEnemyRocket(origin, dir) {
    const mesh = new THREE.Mesh(this._rocketGeo, this._rocketMat);
    mesh.position.copy(origin);
    mesh.lookAt(origin.clone().add(dir));
    this.scene.add(mesh);
    this.rockets.push({ mesh, dir: dir.clone(), speed: 34, life: 4.0 });
  }

  update(dt, playerPos, playerDead, getTerrainHeight, onPlayerHit, spawnTracerFn) {
    // Update crimson blood splatter particles
    for (let i = this.bloodParticles.length - 1; i >= 0; i--) {
      const b = this.bloodParticles[i];
      b.life -= dt;
      b.vel.y -= 13.5 * dt;
      b.mesh.position.addScaledVector(b.vel, dt);
      if (b.life <= 0) {
        this.scene.remove(b.mesh);
        this.bloodParticles.splice(i, 1);
      }
    }

    // Update enemy Panzerfaust/AT rockets
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      r.life -= dt;
      const step = r.speed * dt;
      const hit = this.wasm.raycastWorld(
        r.mesh.position.x,
        r.mesh.position.y,
        r.mesh.position.z,
        r.dir.x,
        r.dir.y,
        r.dir.z,
        step + 0.3
      );
      r.mesh.position.addScaledVector(r.dir, step);

      // Smoke trail in WASM
      this.wasm.spawnFxParticle(r.mesh.position.x, r.mesh.position.y, r.mesh.position.z, 0, 0.4, 0, 0.55, 0.22, 2.0);

      const dPlayer = r.mesh.position.distanceTo(playerPos);
      const terrY = getTerrainHeight(r.mesh.position.x, r.mesh.position.z);
      if (hit || dPlayer < 1.8 || r.mesh.position.y <= terrY || r.life <= 0) {
        const pos = r.mesh.position.clone();
        this.scene.remove(r.mesh);
        this.rockets.splice(i, 1);
        if (this.onRocketExplosion) this.onRocketExplosion(pos, 7.5, 95, 'enemy_rocket');
      }
    }

    // 1. Update Enemy German Forces (6 Tactical Classes + Boss)
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.flashTimer > 0) {
        e.flashTimer -= dt;
        if (e.flashTimer <= 0) e.muzzleFlash.material.opacity = 0;
      }
      e.recoilKick = THREE.MathUtils.lerp(e.recoilKick, 0, Math.min(1, dt * 12));

      if (e.dead) {
        if (e.deathFall < 1.52) {
          e.deathFall = Math.min(1.52, e.deathFall + dt * 5.8);
          e.body.rotation.x = -e.deathFall;
          e.weaponRig.visible = false;
          e.body.position.y = 0.1;
        }
        continue;
      }

      // Target closest visible threat (Player or Allied Platoon Soldier)
      let targetPos = playerPos;
      let targetUnit = null;
      let bestDist = playerDead ? Infinity : e.position.distanceTo(playerPos);

      for (let j = 0; j < this.allies.length; j++) {
        const a = this.allies[j];
        if (a.dead) continue;
        const d = e.position.distanceTo(a.position);
        if (d < bestDist * 0.85) {
          bestDist = d;
          targetPos = a.position;
          targetUnit = a;
        }
      }

      const detectRange = e.classDef.range + 22;
      if (bestDist < detectRange) {
        const eyeAx = e.position.x, eyeAy = e.position.y + (e.crouching ? 1.15 : 1.55), eyeAz = e.position.z;
        const eyeBx = targetPos.x, eyeBy = targetPos.y + 1.35, eyeBz = targetPos.z;
        const smokeBlocked = this.wasm.isLineBlockedBySmoke(eyeAx, eyeAy, eyeAz, eyeBx, eyeBy, eyeBz);

        if (!smokeBlocked) {
          const yaw = Math.atan2(targetPos.x - e.position.x, targetPos.z - e.position.z);
          e.group.rotation.y = yaw;

          // Tactical cover crouch toggle
          e.crouchTimer -= dt;
          if (e.crouchTimer <= 0) {
            e.crouchTimer = 2.5 + Math.random() * 3.5;
            e.crouching = bestDist < 55 && Math.random() < 0.35;
          }
          const targetScaleY = e.crouching ? 0.78 : 1.0;
          e.body.scale.y = THREE.MathUtils.lerp(e.body.scale.y, targetScaleY * (e.isBoss ? 1.14 : 1), Math.min(1, dt * 8));
          e.weaponRig.position.y = (e.crouching ? 0.96 : e.isBoss ? 1.38 : 1.24);
          e.weaponRig.position.z = 0.28 - e.recoilKick;

          // Flank & strafe movement
          e.strafeTimer -= dt;
          if (e.strafeTimer <= 0) {
            e.strafeTimer = 1.4 + Math.random() * 2.1;
            e.strafeDir *= -1;
          }

          if (!e.crouching) {
            const moveSpd = e.role === 'smg' ? 3.2 : e.role === 'sniper' ? 1.6 : 2.5;
            let mx = 0, mz = 0;
            if (bestDist > (e.role === 'sniper' ? 48 : 22)) {
              mx += Math.sin(yaw) * moveSpd * dt;
              mz += Math.cos(yaw) * moveSpd * dt;
            } else if (bestDist < 10) {
              mx -= Math.sin(yaw) * moveSpd * 0.7 * dt;
              mz -= Math.cos(yaw) * moveSpd * 0.7 * dt;
            }
            mx += Math.cos(yaw) * e.strafeDir * moveSpd * 0.65 * dt;
            mz -= Math.sin(yaw) * e.strafeDir * moveSpd * 0.65 * dt;

            const res = this.wasm.resolveEntityMovement(e.position.x + mx, e.position.y + 0.1, e.position.z + mz, 0.42, 1.75);
            e.position.x = res.x;
            e.position.z = res.z;
            e.position.y = getTerrainHeight(e.position.x, e.position.z);

            e.walkPhase += dt * 9.0;
            e.body.position.y = Math.abs(Math.sin(e.walkPhase)) * 0.055;
            e.body.rotation.z = Math.sin(e.walkPhase * 0.5) * 0.045;
          }

          // Grenadiers actively throw German M24 Frag Grenades at the player!
          if (e.classDef.throwsGrenades && !targetUnit && !playerDead && bestDist > 12 && bestDist < 42) {
            e.grenadeCooldown -= dt;
            if (e.grenadeCooldown <= 0) {
              e.grenadeCooldown = 9.0 + Math.random() * 6.0;
              if (this.onEnemyThrowGrenade) {
                this.onEnemyThrowGrenade(new THREE.Vector3(eyeAx, eyeAy, eyeAz), playerPos.clone());
              }
            }
          }

          // Aim & Fire
          e.shootCooldown -= dt;
          if (e.shootCooldown <= 0 && bestDist < e.classDef.range) {
            e.shootCooldown = e.classDef.rpmDelay * (0.75 + Math.random() * 0.6);
            const dir = new THREE.Vector3(eyeBx - eyeAx, eyeBy - eyeAy, eyeBz - eyeAz);
            const dist = dir.length();
            dir.normalize();

            const wallHit = this.wasm.raycastWorld(eyeAx, eyeAy, eyeAz, dir.x, dir.y, dir.z, dist - 0.6);
            if (!wallHit) {
              e.recoilKick = 0.09;
              e.flashTimer = 0.06;
              e.muzzleFlash.material.opacity = 0.95;

              if (e.classDef.firesRocket) {
                this.audio.playGunshot('at_rifle', dist);
                this._spawnEnemyRocket(new THREE.Vector3(eyeAx, eyeAy - 0.1, eyeAz), dir);
              } else {
                const soundClass = e.role === 'sniper' || e.role === 'rifleman' ? 'rifle' : e.role === 'heavy_mg' ? 'lmg' : 'smg';
                this.audio.playGunshot(soundClass, dist);
                const shotDir = dir.clone();
                shotDir.x += (Math.random() - 0.5) * (e.role === 'sniper' ? 0.03 : 0.09);
                shotDir.y += (Math.random() - 0.5) * 0.06;
                shotDir.z += (Math.random() - 0.5) * (e.role === 'sniper' ? 0.03 : 0.09);
                shotDir.normalize();

                if (spawnTracerFn) {
                  spawnTracerFn(new THREE.Vector3(eyeAx, eyeAy - 0.22, eyeAz), shotDir, 0xff6238);
                }

                const hitChance = Math.max(0.12, (e.role === 'sniper' ? 0.65 : 0.48) - dist * 0.004);
                if (Math.random() < hitChance) {
                  if (targetUnit) {
                    this.damageUnit(targetUnit, e.classDef.dmg);
                  } else if (onPlayerHit) {
                    onPlayerHit(e.classDef.dmg);
                  }
                }
              }
            }
          }
        }
      }
    }

    // 2. Update FULL ALLIED ARMY PLATOON (12-16+ Allied Soldiers advancing in tactical squads!)
    for (let i = 0; i < this.allies.length; i++) {
      const a = this.allies[i];
      if (a.flashTimer > 0) {
        a.flashTimer -= dt;
        if (a.flashTimer <= 0) a.muzzleFlash.material.opacity = 0;
      }
      a.recoilKick = THREE.MathUtils.lerp(a.recoilKick, 0, Math.min(1, dt * 12));
      a.weaponRig.position.z = 0.28 - a.recoilKick;

      if (a.dead) {
        if (a.deathFall < 1.5) {
          a.deathFall = Math.min(1.5, a.deathFall + dt * 5.2);
          a.body.rotation.x = -a.deathFall;
          a.weaponRig.visible = false;
        }
        continue;
      }

      // Spread platoon in 3 tactical squads (Left Flank, Center Advance, Right Flank) around player!
      const squadLane = (a.squadIndex % 3) - 1; // -1, 0, +1
      const squadRank = Math.floor(a.squadIndex / 3);
      const desiredX = playerPos.x + squadLane * 11.5 + ((a.squadIndex % 2) * 3.5 - 1.75);
      const desiredZ = playerPos.z - 6.0 - squadRank * 5.2;

      const dx = desiredX - a.position.x;
      const dz = desiredZ - a.position.z;
      const distToForm = Math.hypot(dx, dz);

      if (distToForm > 4.5) {
        const spd = Math.min(5.2, 2.2 + distToForm * 0.35);
        const stepX = (dx / distToForm) * spd * dt;
        const stepZ = (dz / distToForm) * spd * dt;
        const res = this.wasm.resolveEntityMovement(a.position.x + stepX, a.position.y + 0.1, a.position.z + stepZ, 0.4, 1.75);
        a.position.x = res.x;
        a.position.z = res.z;
        a.position.y = getTerrainHeight(a.position.x, a.position.z);
        a.walkPhase += dt * 9.5;
        a.body.position.y = Math.abs(Math.sin(a.walkPhase)) * 0.05;
        a.group.rotation.y = Math.atan2(dx, dz);
      }

      // Engage closest German enemy
      a.shootCooldown -= dt;
      if (a.shootCooldown <= 0) {
        a.shootCooldown = 0.65 + Math.random() * 0.85;
        let closestEnemy = null;
        let closestD = 82;
        for (let k = 0; k < this.enemies.length; k++) {
          const e = this.enemies[k];
          if (e.dead) continue;
          const d = a.position.distanceTo(e.position);
          if (d < closestD) {
            closestD = d;
            closestEnemy = e;
          }
        }

        if (closestEnemy) {
          const ax = a.position.x, ay = a.position.y + 1.48, az = a.position.z;
          const bx = closestEnemy.position.x, by = closestEnemy.position.y + 1.3, bz = closestEnemy.position.z;
          if (!this.wasm.isLineBlockedBySmoke(ax, ay, az, bx, by, bz)) {
            a.group.rotation.y = Math.atan2(bx - ax, bz - az);
            const dir = new THREE.Vector3(bx - ax, by - ay, bz - az).normalize();
            const wall = this.wasm.raycastWorld(ax, ay, az, dir.x, dir.y, dir.z, closestD - 0.6);
            if (!wall) {
              a.recoilKick = 0.08;
              a.flashTimer = 0.05;
              a.muzzleFlash.material.opacity = 0.9;
              this.audio.playGunshot('rifle', a.position.distanceTo(playerPos));
              if (spawnTracerFn) spawnTracerFn(new THREE.Vector3(ax, ay - 0.2, az), dir, 0x9effa8);
              if (Math.random() < 0.28 && !closestEnemy.isBoss) {
                this.damageUnit(closestEnemy, 16);
              }
            }
          }
        }
      }
    }
  }
}
