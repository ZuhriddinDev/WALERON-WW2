// src/vehicles.js
// WWII Tanks, Armored Cars, Artillery/AA Guns, Offshore Warships, and Overhead Dogfighting Aircraft
// Uses ALL .glb models from zirhli texnika/, samalyot/, and kema/

import * as THREE from 'three';

export class VehicleAndAirManager {
  constructor({ scene, assetManager, wasm, audio, onExplosion }) {
    this.scene = scene;
    this.assetManager = assetManager;
    this.wasm = wasm;
    this.audio = audio;
    this.onExplosion = onExplosion;

    this.vehicles = [];
    this.aircraft = [];
    this.ships = [];
    this.flakPuffs = [];

    this._flakGeo = new THREE.DodecahedronGeometry(1.4, 0);
    this._flakMat = new THREE.MeshStandardMaterial({
      color: 0x353835,
      roughness: 0.95,
      flatShading: true,
      transparent: true,
      opacity: 0.82,
    });
  }

  clear() {
    for (const v of this.vehicles) this.scene.remove(v.mesh);
    for (const a of this.aircraft) this.scene.remove(a.mesh);
    for (const s of this.ships) this.scene.remove(s.mesh);
    for (const f of this.flakPuffs) this.scene.remove(f.mesh);
    this.vehicles.length = 0;
    this.aircraft.length = 0;
    this.ships.length = 0;
    this.flakPuffs.length = 0;
  }

  spawnVehicle({ assetKey, x, z, rotY = 0, faction = 'allied', combatActive = false, hp = 380, getTerrainHeight }) {
    const cloned = this.assetManager.cloneAsset(assetKey);
    if (!cloned) return null;

    const y = getTerrainHeight ? getTerrainHeight(x, z) : 0;
    const mesh = cloned.object;
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotY;
    this.scene.add(mesh);

    // Compute rotated world AABB for accurate collision so player never walks through tanks/APCs
    mesh.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(mesh);

    const veh = {
      assetKey,
      mesh,
      faction,
      combatActive,
      hp,
      maxHp: hp,
      destroyed: false,
      fireTimer: 2.5 + Math.random() * 3.5,
      baseY: y,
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

  spawnShip({ assetKey, x, y = -0.4, z, rotY = 0 }) {
    const cloned = this.assetManager.cloneAsset(assetKey);
    if (!cloned) return null;
    const mesh = cloned.object;
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotY;
    this.scene.add(mesh);

    const ship = {
      assetKey,
      mesh,
      baseY: y,
      phase: Math.random() * Math.PI * 2,
    };
    this.ships.push(ship);
    return ship;
  }

  spawnAircraftSquadron(aircraftKeys = ['air_spitfire', 'air_p40_warhawk', 'air_he111'], mapSize = 360) {
    const radius = mapSize * 0.36;
    aircraftKeys.forEach((key, idx) => {
      const cloned = this.assetManager.cloneAsset(key);
      if (!cloned) return;
      const mesh = cloned.object;
      const altitude = 46 + idx * 11 + Math.random() * 8;
      const phase = (idx / aircraftKeys.length) * Math.PI * 2;
      this.scene.add(mesh);

      this.aircraft.push({
        assetKey: key,
        mesh,
        altitude,
        orbitRadius: radius * (0.78 + (idx % 3) * 0.16),
        speed: key === 'air_he111' ? 0.18 : 0.32 + (idx % 2) * 0.06,
        phase,
        dir: idx % 2 === 0 ? 1 : -1,
        tracerTimer: 1.2 + Math.random() * 2.0,
      });
    });
  }

  damageVehicle(veh, amount) {
    if (!veh || veh.destroyed || veh.faction === 'allied') return false;
    veh.hp -= amount;
    if (veh.hp <= 0) {
      veh.destroyed = true;
      veh.combatActive = false;
      // Darken scorched tank hull
      veh.mesh.traverse((c) => {
        if (c.isMesh && c.material && c.material.color) {
          c.material = c.material.clone();
          c.material.color.setHex(0x282623);
        }
      });
      if (this.onExplosion) {
        this.onExplosion(veh.mesh.position.clone().add(new THREE.Vector3(0, 1.5, 0)), 9.0, 120, 'vehicle_blast');
      }
      return true;
    }
    return false;
  }

  getActiveEnemyVehicles() {
    return this.vehicles.filter((v) => v.faction === 'axis' && v.combatActive && !v.destroyed);
  }

  update(dt, playerPos, spawnTracerFn) {
    // Update combat tanks & AA guns
    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      if (v.destroyed) {
        // Rising burning tank smoke particles in WASM
        if (Math.random() < dt * 9) {
          this.wasm.spawnFxParticle(
            v.mesh.position.x + (Math.random() - 0.5) * 1.4,
            v.mesh.position.y + 1.8,
            v.mesh.position.z + (Math.random() - 0.5) * 1.4,
            (Math.random() - 0.5) * 0.6,
            2.4 + Math.random() * 1.4,
            (Math.random() - 0.5) * 0.6,
            2.6,
            0.9,
            2.0
          );
        }
        continue;
      }

      if (!v.combatActive) continue;
      v.fireTimer -= dt;
      if (v.fireTimer <= 0) {
        v.fireTimer = 4.2 + Math.random() * 3.5;
        const dist = v.mesh.position.distanceTo(playerPos);
        if (dist < 185) {
          this.audio.playTankCannon(dist);
          const muzzle = v.mesh.position.clone().add(new THREE.Vector3(0, 1.9, 0));
          if (v.faction === 'axis') {
            const toPlayer = playerPos.clone().sub(muzzle).normalize();
            toPlayer.x += (Math.random() - 0.5) * 0.14;
            toPlayer.y += 0.03 + (Math.random() - 0.5) * 0.08;
            toPlayer.z += (Math.random() - 0.5) * 0.14;
            toPlayer.normalize();
            if (spawnTracerFn) spawnTracerFn(muzzle, toPlayer, 0xffaa44);
          } else {
            // Allied tank / AA firing toward enemy sky/front
            const skyDir = new THREE.Vector3((Math.random() - 0.5) * 0.6, 0.55, -0.8).normalize();
            if (spawnTracerFn) spawnTracerFn(muzzle, skyDir, 0xffe49c);
          }
        }
      }
    }

    // Update offshore warships gentle ocean swell
    for (let i = 0; i < this.ships.length; i++) {
      const s = this.ships[i];
      s.phase += dt * 0.85;
      s.mesh.position.y = s.baseY + Math.sin(s.phase) * 0.25;
      s.mesh.rotation.z = Math.sin(s.phase * 0.7) * 0.018;
    }

    // Update overhead dogfighting WWII aircraft & anti-aircraft flak bursts
    for (let i = 0; i < this.aircraft.length; i++) {
      const a = this.aircraft[i];
      a.phase += dt * a.speed * a.dir;
      const nx = Math.cos(a.phase) * a.orbitRadius;
      const nz = Math.sin(a.phase * 1.25) * a.orbitRadius * 0.82;
      const ny = a.altitude + Math.sin(a.phase * 2.0) * 4.5;

      const prevPos = a.mesh.position.clone();
      a.mesh.position.set(nx, ny, nz);

      const velDir = a.mesh.position.clone().sub(prevPos);
      if (velDir.lengthSq() > 0.0001) {
        velDir.normalize();
        a.mesh.lookAt(a.mesh.position.clone().add(velDir));
        a.mesh.rotateZ(0.28 * a.dir);
      }

      a.tracerTimer -= dt;
      if (a.tracerTimer <= 0) {
        a.tracerTimer = 0.9 + Math.random() * 1.6;
        if (velDir.lengthSq() > 0.0001 && spawnTracerFn) {
          spawnTracerFn(a.mesh.position.clone(), velDir, 0xffcc66);
        }
        // Spawn anti-aircraft flak cloud puff near aircraft path
        if (Math.random() < 0.45 && this.flakPuffs.length < 18) {
          const puff = new THREE.Mesh(this._flakGeo, this._flakMat);
          puff.position.set(
            nx + (Math.random() - 0.5) * 26,
            ny + (Math.random() - 0.5) * 10,
            nz + (Math.random() - 0.5) * 26
          );
          this.scene.add(puff);
          this.flakPuffs.push({ mesh: puff, life: 2.8 });
        }
      }
    }

    for (let i = this.flakPuffs.length - 1; i >= 0; i--) {
      const f = this.flakPuffs[i];
      f.life -= dt;
      f.mesh.scale.addScalar(dt * 0.55);
      if (f.life <= 0) {
        this.scene.remove(f.mesh);
        this.flakPuffs.splice(i, 1);
      }
    }
  }
}
