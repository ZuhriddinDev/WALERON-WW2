// src/soldiersAI.js
// Allied Squadmates, German Wehrmacht/Gebirgsjäger Troops, and General Volfgang Shtayner Boss AI
// Uses ALL 9 .glb character models in personaj/ + smoke-screen LOS occlusion + Head/Body hitboxes

import * as THREE from 'three';

const ALLIED_MODELS = [
  'soldier_allied_main',
  'soldier_allied_squad2',
  'soldier_cartoon_allied',
  'soldier_tommy',
];

const AXIS_MODELS = [
  'soldier_axis_3',
  'soldier_axis_4',
  'soldier_axis_18',
  'soldier_gebirgsjager',
  'soldier_rigged',
];

export class SoldiersAIManager {
  constructor({ scene, assetManager, wasm, audio }) {
    this.scene = scene;
    this.assetManager = assetManager;
    this.wasm = wasm;
    this.audio = audio;

    this.allies = [];
    this.enemies = [];
  }

  clear() {
    for (const a of this.allies) this.scene.remove(a.group);
    for (const e of this.enemies) this.scene.remove(e.group);
    this.allies.length = 0;
    this.enemies.length = 0;
  }

  spawnSquadmate({ x, z, modelKey = null, weaponKey = 'wpn_m1_garand', getTerrainHeight }) {
    const key = modelKey || ALLIED_MODELS[this.allies.length % ALLIED_MODELS.length];
    const unit = this._buildUnit({
      key,
      weaponKey,
      faction: 'allied',
      x,
      z,
      hp: 160,
      isBoss: false,
      getTerrainHeight,
    });
    if (unit) this.allies.push(unit);
    return unit;
  }

  spawnEnemy({ x, z, modelKey = null, weaponKey = 'wpn_mp40', hp = 100, isBoss = false, patrolRadius = 10, getTerrainHeight }) {
    const key = modelKey || AXIS_MODELS[this.enemies.length % AXIS_MODELS.length];
    const unit = this._buildUnit({
      key,
      weaponKey,
      faction: 'axis',
      x,
      z,
      hp,
      isBoss,
      patrolRadius,
      getTerrainHeight,
    });
    if (unit) this.enemies.push(unit);
    return unit;
  }

  _buildUnit({ key, weaponKey, faction, x, z, hp, isBoss, patrolRadius = 8, getTerrainHeight }) {
    const cloned = this.assetManager.cloneAsset(key);
    if (!cloned) return null;

    const group = new THREE.Group();
    const y = getTerrainHeight ? getTerrainHeight(x, z) : 0;
    group.position.set(x, y, z);

    const body = cloned.object;
    if (isBoss) {
      body.scale.multiplyScalar(1.12);
    }
    group.add(body);

    // Attach .glb rifle/SMG in soldier's hands
    const wpnClone = this.assetManager.cloneAsset(weaponKey);
    if (wpnClone) {
      const gun = wpnClone.object;
      gun.scale.setScalar(0.72);
      gun.position.set(0.22, 1.08, 0.24);
      gun.rotation.y = Math.PI; // Muzzle points +Z (soldier forward)
      group.add(gun);
    }

    // Subtle tactical faction marker above allied squadmates & General Shtayner boss
    if (faction === 'allied' || isBoss) {
      const badgeMat = new THREE.MeshBasicMaterial({
        color: isBoss ? 0xff4422 : 0x5be36b,
      });
      const badge = new THREE.Mesh(
        new THREE.OctahedronGeometry(isBoss ? 0.16 : 0.09, 0),
        badgeMat
      );
      badge.position.set(0, isBoss ? 2.25 : 2.05, 0);
      group.add(badge);
    }

    this.scene.add(group);

    return {
      faction,
      isBoss,
      group,
      body,
      position: group.position,
      anchor: new THREE.Vector3(x, y, z),
      patrolRadius,
      hp,
      maxHp: hp,
      dead: false,
      deathFall: 0,
      hitFlashTimer: 0,
      shootCooldown: 0.8 + Math.random() * 1.4,
      strafeDir: Math.random() < 0.5 ? -1 : 1,
      strafeTimer: 1.5 + Math.random() * 2.0,
      walkPhase: Math.random() * Math.PI * 2,
    };
  }

  getAliveEnemyCount() {
    let cnt = 0;
    for (let i = 0; i < this.enemies.length; i++) {
      if (!this.enemies[i].dead) cnt++;
    }
    return cnt;
  }

  testSegmentHitEnemies(p0, p1, baseDamage, antiArmor = false) {
    const seg = new THREE.Vector3().subVectors(p1, p0);
    const segLenSq = seg.lengthSq();
    if (segLenSq < 0.000001) return null;

    let bestHit = null;
    let bestT = 2.0;

    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.dead) continue;

      const ex = e.position.x;
      const ey = e.position.y;
      const ez = e.position.z;

      // Closest point on segment to enemy vertical axis
      const t = Math.max(
        0,
        Math.min(1, ((ex - p0.x) * seg.x + (ez - p0.z) * seg.z) / (seg.x * seg.x + seg.z * seg.z + 0.0001))
      );
      if (t >= bestT) continue;

      const hx = p0.x + seg.x * t;
      const hy = p0.y + seg.y * t;
      const hz = p0.z + seg.z * t;

      const rad = e.isBoss ? 0.52 : 0.44;
      const dx = hx - ex;
      const dz = hz - ez;
      if (dx * dx + dz * dz <= rad * rad && hy >= ey && hy <= ey + (e.isBoss ? 2.05 : 1.9)) {
        const isHeadshot = hy >= ey + (e.isBoss ? 1.55 : 1.42);
        bestT = t;
        bestHit = {
          enemy: e,
          isHeadshot,
          point: new THREE.Vector3(hx, hy, hz),
        };
      }
    }

    if (bestHit) {
      const mult = bestHit.isHeadshot ? 2.5 : 1.0;
      const killed = this.damageUnit(bestHit.enemy, baseDamage * mult);
      return { ...bestHit, killed };
    }
    return null;
  }

  damageUnit(unit, dmg) {
    if (!unit || unit.dead) return false;
    unit.hp -= dmg;
    unit.hitFlashTimer = 0.1;

    if (unit.hp <= 0) {
      unit.dead = true;
      unit.hp = 0;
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
        if (this.damageUnit(e, maxDamage * falloff)) kills++;
      }
    }
    return kills;
  }

  update(dt, playerPos, playerDead, getTerrainHeight, onPlayerHit, spawnTracerFn) {
    // 1. Update Enemy German Soldiers & General Shtayner
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.dead) {
        if (e.deathFall < 1.52) {
          e.deathFall = Math.min(1.52, e.deathFall + dt * 5.8);
          e.body.rotation.x = -e.deathFall;
          e.body.position.y = 0.12;
        }
        continue;
      }

      // Choose closest target (player or nearby allied squadmate)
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

      const detectRange = e.isBoss ? 125 : 95;
      if (bestDist < detectRange) {
        // Check if Smoke Screen [T] blocks line of sight!
        const eyeAx = e.position.x;
        const eyeAy = e.position.y + 1.55;
        const eyeAz = e.position.z;
        const eyeBx = targetPos.x;
        const eyeBy = targetPos.y + 1.35;
        const eyeBz = targetPos.z;

        const smokeBlocked = this.wasm.isLineBlockedBySmoke(eyeAx, eyeAy, eyeAz, eyeBx, eyeBy, eyeBz);

        if (!smokeBlocked) {
          // Face target smoothly
          const yaw = Math.atan2(targetPos.x - e.position.x, targetPos.z - e.position.z);
          e.group.rotation.y = yaw;

          // Tactical strafe / advance movement
          e.strafeTimer -= dt;
          if (e.strafeTimer <= 0) {
            e.strafeTimer = 1.4 + Math.random() * 2.0;
            e.strafeDir *= -1;
          }

          const moveSpeed = e.isBoss ? 2.6 : 2.3;
          let mx = 0;
          let mz = 0;
          if (bestDist > 22) {
            mx += Math.sin(yaw) * moveSpeed * dt;
            mz += Math.cos(yaw) * moveSpeed * dt;
          } else if (bestDist < 10) {
            mx -= Math.sin(yaw) * moveSpeed * 0.7 * dt;
            mz -= Math.cos(yaw) * moveSpeed * 0.7 * dt;
          }
          // Lateral strafe
          mx += Math.cos(yaw) * e.strafeDir * moveSpeed * 0.65 * dt;
          mz -= Math.sin(yaw) * e.strafeDir * moveSpeed * 0.65 * dt;

          const resolved = this.wasm.resolveEntityMovement(
            e.position.x + mx,
            e.position.y + 0.1,
            e.position.z + mz,
            0.42,
            1.75
          );
          e.position.x = resolved.x;
          e.position.z = resolved.z;
          e.position.y = getTerrainHeight(e.position.x, e.position.z);

          e.walkPhase += dt * 8.5;
          e.body.position.y = Math.abs(Math.sin(e.walkPhase)) * 0.055;
          e.body.rotation.z = Math.sin(e.walkPhase * 0.5) * 0.04;

          // Check world wall raycast before shooting
          e.shootCooldown -= dt;
          if (e.shootCooldown <= 0 && bestDist < 85) {
            e.shootCooldown = e.isBoss ? 0.35 + Math.random() * 0.35 : 0.75 + Math.random() * 0.95;
            const dir = new THREE.Vector3(eyeBx - eyeAx, eyeBy - eyeAy, eyeBz - eyeAz);
            const dist = dir.length();
            dir.normalize();

            const wallHit = this.wasm.raycastWorld(eyeAx, eyeAy, eyeAz, dir.x, dir.y, dir.z, dist - 0.6);
            if (!wallHit) {
              this.audio.playGunshot('smg', dist);
              const shotDir = dir.clone();
              shotDir.x += (Math.random() - 0.5) * 0.08;
              shotDir.y += (Math.random() - 0.5) * 0.06;
              shotDir.z += (Math.random() - 0.5) * 0.08;
              shotDir.normalize();

              if (spawnTracerFn) {
                spawnTracerFn(new THREE.Vector3(eyeAx, eyeAy - 0.25, eyeAz), shotDir, 0xff6b3d);
              }

              // Accuracy scales cleanly with distance
              const hitChance = Math.max(0.14, 0.58 - dist * 0.0048) * (e.isBoss ? 1.25 : 1.0);
              if (Math.random() < hitChance) {
                if (targetUnit) {
                  this.damageUnit(targetUnit, 9);
                } else if (onPlayerHit) {
                  onPlayerHit(e.isBoss ? 11 : 7);
                }
              }
            }
          }
        }
      }
    }

    // 2. Update Allied Squadmates (advance alongside player & engage nearby German forces)
    for (let i = 0; i < this.allies.length; i++) {
      const a = this.allies[i];
      if (a.dead) {
        if (a.deathFall < 1.5) {
          a.deathFall = Math.min(1.5, a.deathFall + dt * 5.2);
          a.body.rotation.x = -a.deathFall;
        }
        continue;
      }

      // Follow formation offset near player
      const offsetAngle = (i - (this.allies.length - 1) * 0.5) * 0.85;
      const desiredX = playerPos.x + Math.sin(offsetAngle) * 6.5;
      const desiredZ = playerPos.z + Math.cos(offsetAngle) * 5.0;
      const dx = desiredX - a.position.x;
      const dz = desiredZ - a.position.z;
      const distToForm = Math.hypot(dx, dz);

      if (distToForm > 4.2) {
        const spd = Math.min(4.8, distToForm * 0.85);
        const stepX = (dx / distToForm) * spd * dt;
        const stepZ = (dz / distToForm) * spd * dt;
        const res = this.wasm.resolveEntityMovement(a.position.x + stepX, a.position.y + 0.1, a.position.z + stepZ, 0.4, 1.75);
        a.position.x = res.x;
        a.position.z = res.z;
        a.position.y = getTerrainHeight(a.position.x, a.position.z);
        a.walkPhase += dt * 9;
        a.body.position.y = Math.abs(Math.sin(a.walkPhase)) * 0.05;
        a.group.rotation.y = Math.atan2(dx, dz);
      }

      // Shoot closest visible enemy
      a.shootCooldown -= dt;
      if (a.shootCooldown <= 0) {
        a.shootCooldown = 0.85 + Math.random() * 0.9;
        let closestEnemy = null;
        let closestD = 75;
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
          const ax = a.position.x, ay = a.position.y + 1.5, az = a.position.z;
          const bx = closestEnemy.position.x, by = closestEnemy.position.y + 1.3, bz = closestEnemy.position.z;
          if (!this.wasm.isLineBlockedBySmoke(ax, ay, az, bx, by, bz)) {
            a.group.rotation.y = Math.atan2(bx - ax, bz - az);
            const dir = new THREE.Vector3(bx - ax, by - ay, bz - az).normalize();
            const wall = this.wasm.raycastWorld(ax, ay, az, dir.x, dir.y, dir.z, closestD - 0.6);
            if (!wall) {
              this.audio.playGunshot('rifle', a.position.distanceTo(playerPos));
              if (spawnTracerFn) spawnTracerFn(new THREE.Vector3(ax, ay - 0.2, az), dir, 0x9effa8);
              if (Math.random() < 0.32 && !closestEnemy.isBoss) {
                this.damageUnit(closestEnemy, 18);
              }
            }
          }
        }
      }
    }
  }
}
