// src/vehicles.js
// Full AI + Player Drivable WWII Tanks & Armored Vehicles (Tactical Patrol + Main Cannon + Coaxial MG),
// Shared AI + Player Mountable MGs & Field Artillery, Offshore Warships,
// and Purposeful Chapter-Specific WWII Air Choreography (Flyovers, Dogfights, Scripted Bombing/Strafing Runs)

import * as THREE from 'three';

export class VehicleAndAirManager {
  constructor({ scene, assetManager, wasm, audio, onExplosion }) {
    this.scene = scene;
    this.assetManager = assetManager;
    this.wasm = wasm;
    this.audio = audio;
    this.onExplosion = onExplosion;

    this.vehicles = [];
    this.emplacements = [];
    this.aircraft = [];
    this.ships = [];
    this.flakPuffs = [];
    this.shells = [];

    this._flakGeo = new THREE.DodecahedronGeometry(1.4, 0);
    this._flakMat = new THREE.MeshStandardMaterial({
      color: 0x353835, roughness: 0.95, flatShading: true, transparent: true, opacity: 0.82,
    });
    this._shellGeo = new THREE.SphereGeometry(0.16, 6, 6);
    this._shellMat = new THREE.MeshBasicMaterial({ color: 0xffd066 });
    this._propGeo = new THREE.CircleGeometry(0.95, 8);
    this._propMat = new THREE.MeshBasicMaterial({
      color: 0x222528, transparent: true, opacity: 0.42, side: THREE.DoubleSide,
    });
  }

  clear() {
    for (const v of this.vehicles) this.scene.remove(v.mesh);
    for (const a of this.aircraft) this.scene.remove(a.mesh);
    for (const s of this.ships) this.scene.remove(s.mesh);
    for (const f of this.flakPuffs) this.scene.remove(f.mesh);
    for (const sh of this.shells) this.scene.remove(sh.mesh);
    this.vehicles.length = 0;
    this.emplacements.length = 0;
    this.aircraft.length = 0;
    this.ships.length = 0;
    this.flakPuffs.length = 0;
    this.shells.length = 0;
  }

  spawnVehicle({ assetKey, x, z, rotY = 0, faction = 'allied', combatActive = false, patrolRoute = null, hp = 380, getTerrainHeight }) {
    const cloned = this.assetManager.cloneAsset(assetKey);
    if (!cloned) return null;

    const y = getTerrainHeight ? getTerrainHeight(x, z) : 0;
    const mesh = cloned.object;
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotY;
    this.scene.add(mesh);

    mesh.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(mesh);
    const isJeep = assetKey.includes('willys') || assetKey.includes('ba64');

    // Auto-generate a short tactical patrol route for active combat tanks/APCs if none provided
    const route = patrolRoute || (combatActive && cloned.spec.drivable ? [
      new THREE.Vector3(x, y, z),
      new THREE.Vector3(x + (faction === 'allied' ? 14 : -14), y, z + (faction === 'allied' ? -22 : 18)),
    ] : null);

    const veh = {
      assetKey,
      mesh,
      faction,
      isJeep,
      drivable: Boolean(cloned.spec.drivable),
      mountable: cloned.spec.mountable || null,
      combatActive,
      playerOccupied: false,
      patrolRoute: route,
      patrolIdx: 0,
      hp,
      maxHp: hp,
      destroyed: false,
      fireTimer: 2.5 + Math.random() * 3.5,
      coaxTimer: 1.0 + Math.random() * 2.0,
      playerFireCd: 0,
      speed: 0,
      baseY: y,
      dimensions: cloned.dimensions,
      colliderIndex: -1,
    };

    veh.colliderIndex = this.wasm.addCollider(
      box.min.x, box.min.y, box.min.z,
      box.max.x, box.max.y, box.max.z,
      { type: 'vehicle', vehicle: veh, materialType: 'metal' },
      1.0
    );

    this.vehicles.push(veh);
    return veh;
  }

  registerEmplacement({ assetKey, mesh, x, y, z, mountType = 'mg' }) {
    this.emplacements.push({
      assetKey,
      mesh,
      pos: new THREE.Vector3(x, y, z),
      mountType,
      operator: null,
      playerMounted: false,
      fireCd: 0,
    });
  }

  findNearestInteractiveVehicleOrGun(playerPos) {
    let best = null;
    let bestD = 5.4;

    for (const v of this.vehicles) {
      if (v.destroyed) continue;
      const d = v.mesh.position.distanceTo(playerPos);
      if (d < bestD && (v.drivable || v.mountable)) {
        bestD = d;
        best = { kind: v.drivable ? 'vehicle' : 'emplacement_veh', ref: v, pos: v.mesh.position };
      }
    }

    for (const emp of this.emplacements) {
      const d = emp.pos.distanceTo(playerPos);
      if (d < bestD) {
        bestD = d;
        best = { kind: 'emplacement', ref: emp, pos: emp.pos };
      }
    }
    return best;
  }

  drivePlayerVehicle(veh, dt, keys, aimYaw, aimPitch, firingHeld, getTerrainHeight, spawnTracerFn) {
    if (!veh || veh.destroyed) return;
    veh.playerOccupied = true;

    const accel = veh.isJeep ? 18 : 11;
    const maxSpd = veh.isJeep ? 16.5 : 9.2;
    const turnSpd = veh.isJeep ? 1.95 : 1.15;

    let throttle = 0;
    if (keys['KeyW'] || keys['ArrowUp']) throttle += 1;
    if (keys['KeyS'] || keys['ArrowDown']) throttle -= 1;

    let steer = 0;
    if (keys['KeyA'] || keys['ArrowLeft']) steer += 1;
    if (keys['KeyD'] || keys['ArrowRight']) steer -= 1;

    if (throttle !== 0) veh.speed = THREE.MathUtils.clamp(veh.speed + throttle * accel * dt, -maxSpd * 0.5, maxSpd);
    else veh.speed = THREE.MathUtils.lerp(veh.speed, 0, Math.min(1, dt * 4.5));

    if (Math.abs(steer) > 0.01) {
      veh.mesh.rotation.y += steer * turnSpd * dt * (veh.speed >= -0.1 ? 1 : -1);
    }

    const fwdX = -Math.sin(veh.mesh.rotation.y);
    const fwdZ = -Math.cos(veh.mesh.rotation.y);
    const nx = veh.mesh.position.x + fwdX * veh.speed * dt;
    const nz = veh.mesh.position.z + fwdZ * veh.speed * dt;
    const ny = getTerrainHeight(nx, nz);

    veh.mesh.position.set(nx, ny, nz);
    veh.mesh.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(veh.mesh);
    this.wasm.updateColliderBox(veh.colliderIndex, box.min.x, box.min.y, box.min.z, box.max.x, box.max.y, box.max.z);

    if (veh.playerFireCd > 0) veh.playerFireCd -= dt;
    if (firingHeld && veh.playerFireCd <= 0) {
      const muzzle = veh.mesh.position.clone().add(new THREE.Vector3(0, veh.isJeep ? 1.7 : 2.4, 0));
      const dir = new THREE.Vector3(
        -Math.sin(aimYaw) * Math.cos(aimPitch),
        Math.sin(aimPitch),
        -Math.cos(aimYaw) * Math.cos(aimPitch)
      ).normalize();

      if (veh.isJeep) {
        veh.playerFireCd = 0.11;
        this.audio.playGunshot('lmg', 0);
        if (spawnTracerFn) spawnTracerFn(muzzle, dir, 0xffe49c);
        this.wasm.spawnProjectile({
          x: muzzle.x + dir.x * 1.5, y: muzzle.y + dir.y * 1.5, z: muzzle.z + dir.z * 1.5,
          vx: dir.x * 520, vy: dir.y * 520, vz: dir.z * 520,
          life: 1.5, gravityScale: 0.5, damage: 48, owner: 'player', weaponClass: 'lmg', antiArmor: false,
        });
      } else {
        veh.playerFireCd = 1.85;
        this.audio.playTankCannon(0);
        this.spawnArtilleryShell(muzzle.addScaledVector(dir, 3.2), dir, 98, 12.5, 280, 'player_shell');
      }
    }
  }

  operateMountedGun(emp, dt, aimYaw, aimPitch, firingHeld, spawnTracerFn) {
    if (!emp) return;
    if (emp.fireCd > 0) emp.fireCd -= dt;
    if (emp.mesh) emp.mesh.rotation.y = aimYaw + Math.PI;

    if (firingHeld && emp.fireCd <= 0) {
      const muzzle = emp.pos.clone().add(new THREE.Vector3(0, 1.65, 0));
      const dir = new THREE.Vector3(
        -Math.sin(aimYaw) * Math.cos(aimPitch),
        Math.sin(aimPitch),
        -Math.cos(aimYaw) * Math.cos(aimPitch)
      ).normalize();

      if (emp.mountType === 'mg') {
        emp.fireCd = 0.085;
        this.audio.playGunshot('lmg', 0);
        if (spawnTracerFn) spawnTracerFn(muzzle.clone().addScaledVector(dir, 1.2), dir, 0xffe084);
        this.wasm.spawnProjectile({
          x: muzzle.x + dir.x * 1.2, y: muzzle.y + dir.y * 1.2, z: muzzle.z + dir.z * 1.2,
          vx: dir.x * 680, vy: dir.y * 680, vz: dir.z * 680,
          life: 1.6, gravityScale: 0.45, damage: 55, owner: 'player', weaponClass: 'lmg', antiArmor: false,
        });
      } else {
        emp.fireCd = 1.6;
        this.audio.playTankCannon(0);
        this.spawnArtilleryShell(muzzle.addScaledVector(dir, 2.5), dir, 110, 13.5, 320, 'player_shell');
      }
    }
  }

  spawnArtilleryShell(origin, dir, speed = 95, radius = 12, damage = 240, source = 'shell') {
    const mesh = new THREE.Mesh(this._shellGeo, this._shellMat);
    mesh.position.copy(origin);
    this.scene.add(mesh);
    this.shells.push({ mesh, vel: dir.clone().multiplyScalar(speed), radius, damage, source, life: 4.8 });
  }

  spawnShip({ assetKey, x, y = -0.4, z, rotY = 0 }) {
    const cloned = this.assetManager.cloneAsset(assetKey);
    if (!cloned) return null;
    const mesh = cloned.object;
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotY;
    this.scene.add(mesh);
    const ship = { assetKey, mesh, baseY: y, phase: Math.random() * Math.PI * 2 };
    this.ships.push(ship);
    return ship;
  }

  // PURPOSEFUL CHAPTER-SPECIFIC AIR CHOREOGRAPHY (NO random aimless planes!)
  // eventType: 'none' | 'flyover' | 'dogfight' | 'strafing_run'
  spawnAirChoreography(eventType = 'none', aircraftKeys = [], mapSize = 380) {
    if (eventType === 'none' || !aircraftKeys || aircraftKeys.length === 0) return;

    const r = mapSize * 0.44;
    aircraftKeys.forEach((key, idx) => {
      const cloned = this.assetManager.cloneAsset(key);
      if (!cloned) return;
      const mesh = cloned.object;

      const prop = new THREE.Mesh(this._propGeo, this._propMat);
      prop.position.set(0, 0.2, 4.8);
      mesh.add(prop);

      let curve;
      let loop = false;
      let speed = 0.04;

      if (eventType === 'flyover') {
        // Timed low-altitude V-formation atmospheric flyover across the battlefield!
        const xOff = (idx - (aircraftKeys.length - 1) * 0.5) * 16;
        const zOff = Math.abs(idx - 1) * 12;
        const alt = 34 + idx * 3;
        curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(xOff - 30, alt + 10, mapSize * 0.65 + zOff),
          new THREE.Vector3(xOff, alt, 40 + zOff),
          new THREE.Vector3(xOff + 10, alt - 2, -60 + zOff),
          new THREE.Vector3(xOff + 40, alt + 16, -mapSize * 0.7 + zOff),
        ]);
        speed = 0.095;
        loop = false;
      } else if (eventType === 'strafing_run') {
        // Scripted diving strafing / bombing run along enemy frontline!
        const xOff = (idx - 0.5) * 18;
        curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(xOff - 40, 72, mapSize * 0.62),
          new THREE.Vector3(xOff, 28, 25),
          new THREE.Vector3(xOff + 8, 20, -65),
          new THREE.Vector3(xOff + 50, 76, -mapSize * 0.68),
        ]);
        speed = 0.11;
        loop = false;
        this.audio.playStukaSiren();
      } else {
        // Distant high-altitude aerial dogfight (only on Airfield / Kursk / Bridge / Dockyard chapters!)
        const alt = 58 + idx * 12;
        const dir = idx % 2 === 0 ? 1 : -1;
        const pts = [];
        for (let p = 0; p < 8; p++) {
          const ang = (p / 8) * Math.PI * 2 * dir + idx * 0.7;
          const radMod = p % 2 === 0 ? 1.0 : 0.74;
          pts.push(new THREE.Vector3(Math.cos(ang) * r * radMod, alt + Math.sin(ang * 2 + idx) * 7, Math.sin(ang) * r * radMod));
        }
        curve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.5);
        speed = key === 'air_he111' ? 0.022 : 0.036;
        loop = true;
      }

      this.scene.add(mesh);
      this.aircraft.push({
        assetKey: key,
        eventType,
        mesh,
        prop,
        curve,
        loop,
        t: loop ? (idx / aircraftKeys.length) % 1 : 0.001,
        speed,
        bombDropped: false,
        tracerTimer: 0.6 + Math.random() * 1.2,
      });
    });
  }

  damageVehicle(veh, amount) {
    if (!veh || veh.destroyed || veh.faction === 'allied') return false;
    veh.hp -= amount;
    if (veh.hp <= 0) {
      veh.destroyed = true;
      veh.combatActive = false;
      veh.mesh.traverse((c) => {
        if (c.isMesh && c.material && c.material.color) {
          c.material = c.material.clone();
          c.material.color.setHex(0x282623);
        }
      });
      if (this.onExplosion) {
        this.onExplosion(veh.mesh.position.clone().add(new THREE.Vector3(0, 1.5, 0)), 10.0, 140, 'vehicle_blast');
      }
      return true;
    }
    return false;
  }

  getActiveEnemyVehicles() {
    return this.vehicles.filter((v) => v.faction === 'axis' && v.combatActive && !v.destroyed);
  }

  update(dt, playerPos, spawnTracerFn, getTerrainHeight = null, allies = [], enemies = []) {
    // 1. Update Arcing Tank & Artillery Explosive Shells
    for (let i = this.shells.length - 1; i >= 0; i--) {
      const sh = this.shells[i];
      sh.life -= dt;
      sh.vel.y -= 11.5 * dt;
      const step = sh.vel.length() * dt;
      const dir = sh.vel.clone().normalize();
      const hit = this.wasm.raycastWorld(
        sh.mesh.position.x, sh.mesh.position.y, sh.mesh.position.z,
        dir.x, dir.y, dir.z, step + 0.4
      );
      sh.mesh.position.addScaledVector(sh.vel, dt);
      const groundY = getTerrainHeight ? getTerrainHeight(sh.mesh.position.x, sh.mesh.position.z) : 0;

      if (hit || sh.mesh.position.y <= groundY || sh.life <= 0) {
        const pos = hit ? new THREE.Vector3(hit.point.x, hit.point.y, hit.point.z) : sh.mesh.position.clone();
        this.scene.remove(sh.mesh);
        this.shells.splice(i, 1);
        if (this.onExplosion) this.onExplosion(pos, sh.radius, sh.damage, sh.source);
      }
    }

    // 2. Update AI-Crewed Tanks & Armored Vehicles (Tactical Patrol + Target Tracking + Main Cannon + Coaxial MG!)
    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      if (v.destroyed) {
        if (Math.random() < dt * 6) {
          this.wasm.spawnFxParticle(
            v.mesh.position.x + (Math.random() - 0.5) * 1.4, v.mesh.position.y + 1.8, v.mesh.position.z + (Math.random() - 0.5) * 1.4,
            (Math.random() - 0.5) * 0.5, 2.4 + Math.random() * 1.2, (Math.random() - 0.5) * 0.5,
            2.4, 0.85, 2.0
          );
        }
        continue;
      }

      if (!v.combatActive || v.playerOccupied) continue;

      // AI Tank Tactical Movement along patrol route
      if (v.patrolRoute && v.patrolRoute.length >= 2) {
        const dest = v.patrolRoute[v.patrolIdx];
        const dx = dest.x - v.mesh.position.x;
        const dz = dest.z - v.mesh.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 2.2) {
          v.patrolIdx = (v.patrolIdx + 1) % v.patrolRoute.length;
        } else {
          const desiredYaw = Math.atan2(-dx, -dz);
          v.mesh.rotation.y = THREE.MathUtils.lerp(v.mesh.rotation.y, desiredYaw, Math.min(1, dt * 1.4));
          const spd = v.isJeep ? 4.2 : 2.3;
          const nx = v.mesh.position.x + (dx / dist) * spd * dt;
          const nz = v.mesh.position.z + (dz / dist) * spd * dt;
          const ny = getTerrainHeight ? getTerrainHeight(nx, nz) : v.baseY;
          v.mesh.position.set(nx, ny, nz);
          v.mesh.updateMatrixWorld(true);
          const box = new THREE.Box3().setFromObject(v.mesh);
          this.wasm.updateColliderBox(v.colliderIndex, box.min.x, box.min.y, box.min.z, box.max.x, box.max.y, box.max.z);
        }
      }

      // Find nearest opposing target for AI tank cannon & coaxial MG
      let targetPos = v.faction === 'axis' ? playerPos : null;
      let bestDist = v.faction === 'axis' ? v.mesh.position.distanceTo(playerPos) : Infinity;
      const oppSoldiers = v.faction === 'axis' ? allies : enemies;
      for (const s of oppSoldiers) {
        if (s.dead) continue;
        const d = v.mesh.position.distanceTo(s.position);
        if (d < bestDist) { bestDist = d; targetPos = s.position; }
      }

      if (targetPos && bestDist < 160) {
        const muzzle = v.mesh.position.clone().add(new THREE.Vector3(0, 2.0, 0));
        const toTarget = targetPos.clone().add(new THREE.Vector3(0, 1.0, 0)).sub(muzzle).normalize();

        // Main Cannon Shell
        v.fireTimer -= dt;
        if (v.fireTimer <= 0) {
          v.fireTimer = 5.0 + Math.random() * 3.5;
          this.audio.playTankCannon(v.mesh.position.distanceTo(playerPos));
          const shotDir = toTarget.clone();
          shotDir.x += (Math.random() - 0.5) * 0.09;
          shotDir.y += 0.06;
          shotDir.z += (Math.random() - 0.5) * 0.09;
          shotDir.normalize();
          this.spawnArtilleryShell(muzzle.clone().addScaledVector(shotDir, 3.2), shotDir, 82, 8.5, 95, v.faction === 'allied' ? 'player_shell' : 'enemy_shell');
        }

        // Coaxial MG suppressive burst
        v.coaxTimer -= dt;
        if (v.coaxTimer <= 0 && bestDist < 95) {
          v.coaxTimer = 0.8 + Math.random() * 1.1;
          this.audio.playGunshot('lmg', v.mesh.position.distanceTo(playerPos));
          if (spawnTracerFn) spawnTracerFn(muzzle, toTarget, v.faction === 'axis' ? 0xff9244 : 0xffe49c);
        }
      }
    }

    // 3. Offshore Warships Ocean Swell
    for (const s of this.ships) {
      s.phase += dt * 0.85;
      s.mesh.position.y = s.baseY + Math.sin(s.phase) * 0.25;
      s.mesh.rotation.z = Math.sin(s.phase * 0.7) * 0.018;
    }

    // 4. Purposeful WWII Air Choreography (Flyovers, Strafing/Bombing Runs, Dogfights)
    for (let i = this.aircraft.length - 1; i >= 0; i--) {
      const a = this.aircraft[i];
      a.t += dt * a.speed;
      if (a.loop) {
        a.t = a.t % 1;
      } else if (a.t >= 0.99) {
        this.scene.remove(a.mesh);
        this.aircraft.splice(i, 1);
        continue;
      }

      const pos = a.curve.getPointAt(a.t);
      const tangent = a.curve.getTangentAt(a.t).normalize();
      const nextTangent = a.curve.getTangentAt(a.loop ? (a.t + 0.02) % 1 : Math.min(0.995, a.t + 0.02)).normalize();
      const turnCross = new THREE.Vector3().crossVectors(tangent, nextTangent);
      const bankAngle = THREE.MathUtils.clamp(-turnCross.y * 5.5, -0.62, 0.62);

      a.mesh.position.copy(pos);
      a.mesh.lookAt(pos.clone().add(tangent));
      a.mesh.rotateZ(bankAngle);
      if (a.prop) a.prop.rotation.z += dt * 40;

      // Strafing/Bombing Run drops ordnance at midpoint of dive!
      if (a.eventType === 'strafing_run' && !a.bombDropped && a.t > 0.44) {
        a.bombDropped = true;
        this.spawnArtilleryShell(pos.clone().add(new THREE.Vector3(0, -2, 0)), tangent.clone().add(new THREE.Vector3(0, -0.6, 0)).normalize(), 48, 13.5, 220, 'air_strike');
      }

      a.tracerTimer -= dt;
      if (a.tracerTimer <= 0) {
        a.tracerTimer = a.eventType === 'strafing_run' ? 0.18 : 0.95 + Math.random() * 1.4;
        if (spawnTracerFn && (a.eventType === 'dogfight' || a.eventType === 'strafing_run')) {
          spawnTracerFn(pos.clone(), tangent, 0xffcc66);
        }
        if (a.eventType === 'dogfight' && Math.random() < 0.45 && this.flakPuffs.length < 16) {
          const puff = new THREE.Mesh(this._flakGeo, this._flakMat);
          puff.position.set(pos.x + (Math.random() - 0.5) * 24, pos.y + (Math.random() - 0.5) * 9, pos.z + (Math.random() - 0.5) * 24);
          this.scene.add(puff);
          this.flakPuffs.push({ mesh: puff, life: 2.6 });
        }
      }
    }

    for (let i = this.flakPuffs.length - 1; i >= 0; i--) {
      const f = this.flakPuffs[i];
      f.life -= dt;
      f.mesh.scale.addScalar(dt * 0.5);
      if (f.life <= 0) { this.scene.remove(f.mesh); this.flakPuffs.splice(i, 1); }
    }
  }
}
