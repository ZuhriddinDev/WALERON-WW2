// src/vehicles.js
// Battlefield-Style Enterable/Drivable WWII Tanks & Jeeps, Mountable Stationary MGs & Artillery,
// Offshore Warships, and Smooth CatmullRomCurve3 Dogfighting WWII Aircraft with Spinning Propellers!

import * as THREE from 'three';

export class VehicleAndAirManager {
  constructor({ scene, assetManager, wasm, audio, onExplosion }) {
    this.scene = scene;
    this.assetManager = assetManager;
    this.wasm = wasm;
    this.audio = audio;
    this.onExplosion = onExplosion;

    this.vehicles = [];
    this.emplacements = []; // Mountable stationary MGs & Artillery cannons!
    this.aircraft = [];
    this.ships = [];
    this.flakPuffs = [];
    this.shells = []; // Fired tank / artillery explosive shells

    this._flakGeo = new THREE.DodecahedronGeometry(1.4, 0);
    this._flakMat = new THREE.MeshStandardMaterial({
      color: 0x353835,
      roughness: 0.95,
      flatShading: true,
      transparent: true,
      opacity: 0.82,
    });
    this._shellGeo = new THREE.SphereGeometry(0.16, 6, 6);
    this._shellMat = new THREE.MeshBasicMaterial({ color: 0xffd066 });
    this._propGeo = new THREE.CircleGeometry(0.95, 8);
    this._propMat = new THREE.MeshBasicMaterial({
      color: 0x222528,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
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

  spawnVehicle({ assetKey, x, z, rotY = 0, faction = 'allied', combatActive = false, hp = 380, getTerrainHeight }) {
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

    const veh = {
      assetKey,
      mesh,
      faction,
      isJeep,
      drivable: Boolean(cloned.spec.drivable),
      mountable: cloned.spec.mountable || null,
      combatActive,
      hp,
      maxHp: hp,
      destroyed: false,
      fireTimer: 2.5 + Math.random() * 3.5,
      playerFireCd: 0,
      speed: 0,
      baseY: y,
      dimensions: cloned.dimensions,
      colliderIndex: -1,
    };

    veh.colliderIndex = this.wasm.addCollider(
      box.min.x,
      box.min.y,
      box.min.z,
      box.max.x,
      box.max.y,
      box.max.z,
      { type: 'vehicle', vehicle: veh },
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
      mountType, // 'mg' or 'artillery'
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

    const accel = veh.isJeep ? 18 : 11;
    const maxSpd = veh.isJeep ? 16.5 : 9.2;
    const turnSpd = veh.isJeep ? 1.95 : 1.15;

    let throttle = 0;
    if (keys['KeyW'] || keys['ArrowUp']) throttle += 1;
    if (keys['KeyS'] || keys['ArrowDown']) throttle -= 1;

    let steer = 0;
    if (keys['KeyA'] || keys['ArrowLeft']) steer += 1;
    if (keys['KeyD'] || keys['ArrowRight']) steer -= 1;

    if (throttle !== 0) {
      veh.speed = THREE.MathUtils.clamp(veh.speed + throttle * accel * dt, -maxSpd * 0.5, maxSpd);
    } else {
      veh.speed = THREE.MathUtils.lerp(veh.speed, 0, Math.min(1, dt * 4.5));
    }

    if (Math.abs(steer) > 0.01) {
      const dirSign = veh.speed >= -0.1 ? 1 : -1;
      veh.mesh.rotation.y += steer * turnSpd * dt * dirSign;
    }

    // Move along vehicle forward (+Z or -Z aligned with rotation.y)
    const fwdX = -Math.sin(veh.mesh.rotation.y);
    const fwdZ = -Math.cos(veh.mesh.rotation.y);
    const nx = veh.mesh.position.x + fwdX * veh.speed * dt;
    const nz = veh.mesh.position.z + fwdZ * veh.speed * dt;
    const ny = getTerrainHeight(nx, nz);

    // Keep inside map & update WASM collider
    veh.mesh.position.set(nx, ny, nz);
    veh.mesh.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(veh.mesh);
    this.wasm.updateColliderBox(veh.colliderIndex, box.min.x, box.min.y, box.min.z, box.max.x, box.max.y, box.max.z);

    // Fire main tank cannon (or jeep MG) on Left Click!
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
          x: muzzle.x + dir.x * 1.5,
          y: muzzle.y + dir.y * 1.5,
          z: muzzle.z + dir.z * 1.5,
          vx: dir.x * 520,
          vy: dir.y * 520,
          vz: dir.z * 520,
          life: 1.5,
          gravityScale: 0.5,
          damage: 48,
          owner: 'player',
          weaponClass: 'lmg',
          antiArmor: false,
        });
      } else {
        veh.playerFireCd = 1.85;
        this.audio.playTankCannon(0);
        this._spawnExplosiveShell(muzzle.addScaledVector(dir, 3.2), dir, 98, 12.5, 280);
      }
    }
  }

  operateMountedGun(emp, dt, aimYaw, aimPitch, firingHeld, spawnTracerFn) {
    if (!emp) return;
    if (emp.fireCd > 0) emp.fireCd -= dt;
    if (emp.mesh) {
      emp.mesh.rotation.y = aimYaw + Math.PI;
    }

    if (firingHeld && emp.fireCd <= 0) {
      const muzzle = emp.pos.clone().add(new THREE.Vector3(0, 1.65, 0));
      const dir = new THREE.Vector3(
        -Math.sin(aimYaw) * Math.cos(aimPitch),
        Math.sin(aimPitch),
        -Math.cos(aimYaw) * Math.cos(aimPitch)
      ).normalize();

      if (emp.mountType === 'mg') {
        emp.fireCd = 0.085; // Blistering MG-42 / Browning heavy MG fire!
        this.audio.playGunshot('lmg', 0);
        if (spawnTracerFn) spawnTracerFn(muzzle.clone().addScaledVector(dir, 1.2), dir, 0xffe084);
        this.wasm.spawnProjectile({
          x: muzzle.x + dir.x * 1.2,
          y: muzzle.y + dir.y * 1.2,
          z: muzzle.z + dir.z * 1.2,
          vx: dir.x * 680,
          vy: dir.y * 680,
          vz: dir.z * 680,
          life: 1.6,
          gravityScale: 0.45,
          damage: 55,
          owner: 'player',
          weaponClass: 'lmg',
          antiArmor: false,
        });
      } else {
        emp.fireCd = 1.6; // Heavy Field Artillery / Flak 88 explosive shell!
        this.audio.playTankCannon(0);
        this._spawnExplosiveShell(muzzle.addScaledVector(dir, 2.5), dir, 110, 13.5, 320);
      }
    }
  }

  _spawnExplosiveShell(origin, dir, speed = 100, radius = 12, damage = 260) {
    const mesh = new THREE.Mesh(this._shellGeo, this._shellMat);
    mesh.position.copy(origin);
    this.scene.add(mesh);
    this.shells.push({
      mesh,
      vel: dir.clone().multiplyScalar(speed),
      radius,
      damage,
      life: 4.5,
    });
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

  // SMOOTH CatmullRomCurve3 AERIAL DOGFIGHT PATHS WITH SPINNING PROPELLERS & BANKING!
  spawnAircraftSquadron(aircraftKeys = ['air_spitfire', 'air_p40_warhawk', 'air_he111'], mapSize = 360) {
    const r = mapSize * 0.42;
    aircraftKeys.forEach((key, idx) => {
      const cloned = this.assetManager.cloneAsset(key);
      if (!cloned) return;
      const mesh = cloned.object;
      const alt = 48 + idx * 12;

      // Add spinning low-poly propeller disc at aircraft nose
      const prop = new THREE.Mesh(this._propGeo, this._propMat);
      prop.position.set(0, 0.2, 4.8);
      mesh.add(prop);

      // Build smooth closed 8-point 3D dogfight figure-8 / wide sweeping CatmullRomCurve3 spline
      const dir = idx % 2 === 0 ? 1 : -1;
      const pts = [];
      for (let p = 0; p < 8; p++) {
        const ang = (p / 8) * Math.PI * 2 * dir + idx * 0.7;
        const radMod = p % 2 === 0 ? 1.0 : 0.72;
        pts.push(
          new THREE.Vector3(
            Math.cos(ang) * r * radMod,
            alt + Math.sin(ang * 2 + idx) * 7.5,
            Math.sin(ang) * r * radMod
          )
        );
      }
      const curve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.5);
      this.scene.add(mesh);

      this.aircraft.push({
        assetKey: key,
        mesh,
        prop,
        curve,
        t: (idx / aircraftKeys.length) % 1,
        speed: key === 'air_he111' ? 0.022 : 0.036 + (idx % 2) * 0.008,
        tracerTimer: 1.2 + Math.random() * 1.8,
        prevTangent: new THREE.Vector3(0, 0, 1),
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
        this.onExplosion(veh.mesh.position.clone().add(new THREE.Vector3(0, 1.5, 0)), 9.5, 130, 'vehicle_blast');
      }
      return true;
    }
    return false;
  }

  getActiveEnemyVehicles() {
    return this.vehicles.filter((v) => v.faction === 'axis' && v.combatActive && !v.destroyed);
  }

  update(dt, playerPos, spawnTracerFn, getTerrainHeight = null) {
    // 1. Update Fired Tank & Artillery Explosive Shells
    for (let i = this.shells.length - 1; i >= 0; i--) {
      const sh = this.shells[i];
      sh.life -= dt;
      sh.vel.y -= 11.5 * dt;
      const step = sh.vel.length() * dt;
      const dir = sh.vel.clone().normalize();
      const hit = this.wasm.raycastWorld(
        sh.mesh.position.x,
        sh.mesh.position.y,
        sh.mesh.position.z,
        dir.x,
        dir.y,
        dir.z,
        step + 0.4
      );
      sh.mesh.position.addScaledVector(sh.vel, dt);
      const groundY = getTerrainHeight ? getTerrainHeight(sh.mesh.position.x, sh.mesh.position.z) : 0;

      if (hit || sh.mesh.position.y <= groundY || sh.life <= 0) {
        const pos = hit ? new THREE.Vector3(hit.point.x, hit.point.y, hit.point.z) : sh.mesh.position.clone();
        this.scene.remove(sh.mesh);
        this.shells.splice(i, 1);
        if (this.onExplosion) this.onExplosion(pos, sh.radius, sh.damage, 'player_shell');
      }
    }

    // 2. Update AI Combat Tanks & Burning Hulks
    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      if (v.destroyed) {
        if (Math.random() < dt * 7) {
          this.wasm.spawnFxParticle(
            v.mesh.position.x + (Math.random() - 0.5) * 1.4,
            v.mesh.position.y + 1.8,
            v.mesh.position.z + (Math.random() - 0.5) * 1.4,
            (Math.random() - 0.5) * 0.5,
            2.4 + Math.random() * 1.2,
            (Math.random() - 0.5) * 0.5,
            2.4,
            0.85,
            2.0
          );
        }
        continue;
      }

      if (!v.combatActive) continue;
      v.fireTimer -= dt;
      if (v.fireTimer <= 0) {
        v.fireTimer = 4.5 + Math.random() * 3.5;
        const dist = v.mesh.position.distanceTo(playerPos);
        if (dist < 185) {
          this.audio.playTankCannon(dist);
          const muzzle = v.mesh.position.clone().add(new THREE.Vector3(0, 1.9, 0));
          if (v.faction === 'axis') {
            const toPlayer = playerPos.clone().sub(muzzle).normalize();
            toPlayer.x += (Math.random() - 0.5) * 0.14;
            toPlayer.y += 0.03;
            toPlayer.z += (Math.random() - 0.5) * 0.14;
            toPlayer.normalize();
            if (spawnTracerFn) spawnTracerFn(muzzle, toPlayer, 0xffaa44);
          } else {
            const skyDir = new THREE.Vector3((Math.random() - 0.5) * 0.6, 0.5, -0.8).normalize();
            if (spawnTracerFn) spawnTracerFn(muzzle, skyDir, 0xffe49c);
          }
        }
      }
    }

    // 3. Offshore Warships Ocean Swell
    for (let i = 0; i < this.ships.length; i++) {
      const s = this.ships[i];
      s.phase += dt * 0.85;
      s.mesh.position.y = s.baseY + Math.sin(s.phase) * 0.25;
      s.mesh.rotation.z = Math.sin(s.phase * 0.7) * 0.018;
    }

    // 4. Smooth CatmullRomCurve3 Aircraft Flight + Banking + Spinning Propellers + Flak
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < this.aircraft.length; i++) {
      const a = this.aircraft[i];
      a.t = (a.t + dt * a.speed) % 1;
      const pos = a.curve.getPointAt(a.t);
      const tangent = a.curve.getTangentAt(a.t).normalize();
      const nextTangent = a.curve.getTangentAt((a.t + 0.02) % 1).normalize();

      // Compute smooth turn curvature for realistic aerodynamic roll bank angle
      const turnCross = new THREE.Vector3().crossVectors(tangent, nextTangent);
      const bankAngle = THREE.MathUtils.clamp(-turnCross.y * 5.5, -0.62, 0.62);

      a.mesh.position.copy(pos);
      a.mesh.lookAt(pos.clone().add(tangent));
      a.mesh.rotateZ(bankAngle);
      if (a.prop) a.prop.rotation.z += dt * 38;

      a.tracerTimer -= dt;
      if (a.tracerTimer <= 0) {
        a.tracerTimer = 0.85 + Math.random() * 1.5;
        if (spawnTracerFn) spawnTracerFn(pos.clone(), tangent, 0xffcc66);
        if (Math.random() < 0.45 && this.flakPuffs.length < 16) {
          const puff = new THREE.Mesh(this._flakGeo, this._flakMat);
          puff.position.set(
            pos.x + (Math.random() - 0.5) * 24,
            pos.y + (Math.random() - 0.5) * 9,
            pos.z + (Math.random() - 0.5) * 24
          );
          this.scene.add(puff);
          this.flakPuffs.push({ mesh: puff, life: 2.6 });
        }
      }
    }

    for (let i = this.flakPuffs.length - 1; i >= 0; i--) {
      const f = this.flakPuffs[i];
      f.life -= dt;
      f.mesh.scale.addScalar(dt * 0.5);
      if (f.life <= 0) {
        this.scene.remove(f.mesh);
        this.flakPuffs.splice(i, 1);
      }
    }
  }
}
