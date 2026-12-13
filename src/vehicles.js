import { runningGear } from './runningGear.js';
// src/vehicles.js
// Full AI + Player Drivable WWII Tanks & Armored Vehicles (Tactical Patrol + Main Cannon + Coaxial MG),
// Shared AI + Player Mountable MGs & Field Artillery, Offshore Warships,
// and Purposeful Chapter-Specific WWII Air Choreography (Flyovers, Dogfights, Scripted Bombing/Strafing Runs)

import * as THREE from 'three';
import {heatShot,heatTick,makeHeatGlow,groundShadow} from './combatDetails.js';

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

    // Pre-allocated Object Pools for Artillery Shells & Flak Puffs (zero GC lag!)
    this._shellPool = [];
    for (let i = 0; i < 16; i++) {
      const m = new THREE.Mesh(this._shellGeo, this._shellMat);
      m.visible = false;
      this.scene.add(m);
      this._shellPool.push({ mesh: m, active: false });
    }
    this._flakPool = [];
    for (let i = 0; i < 16; i++) {
      const m = new THREE.Mesh(this._flakGeo, this._flakMat);
      m.visible = false;
      this.scene.add(m);
      this._flakPool.push({ mesh: m, active: false });
    }
    this.prints=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshBasicMaterial({color:0x382b21}),192);
    this.prints.count=0;this.prints.frustumCulled=false;this.scene.add(this.prints);
    this.printMatrix=new THREE.Object3D();this.printIndex=0;
    this.airShade=new THREE.CircleGeometry(1,8).rotateX(-Math.PI/2);
    this.airMat=new THREE.MeshBasicMaterial({color:0x191712,transparent:true,opacity:.23,depthWrite:false});
    this._tmpDir = new THREE.Vector3();
    this._tmpMuzzle = new THREE.Vector3();
    this._tmpCross = new THREE.Vector3();
    this._turretAxis = new THREE.Vector3();
    this._turretParentWorld = new THREE.Quaternion();
    this._turretSlew = new THREE.Quaternion();
  }

  clear() {
    for (const v of this.vehicles) {v.gear?.batch.dispose();this.scene.remove(v.mesh);}
    for (const a of this.aircraft) this.scene.remove(a.mesh,a.shade);
    this.prints.count=this.printIndex=0;
    for (const s of this.ships) this.scene.remove(s.mesh);
    for (const f of this.flakPuffs) { f.mesh.visible = false; if (f.slot) f.slot.active = false; }
    for (const sh of this.shells) { sh.mesh.visible = false; if (sh.slot) sh.slot.active = false; }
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
    const isJeep = assetKey.includes('sdkfz222') || assetKey.includes('willys') || assetKey.includes('ba64');

    // Auto-generate a short tactical patrol route for active combat tanks/APCs if none provided
    const route = patrolRoute || (combatActive && cloned.spec.drivable ? [
      new THREE.Vector3(x, y, z),
      new THREE.Vector3(x + (faction === 'allied' ? 14 : -14), y, z + (faction === 'allied' ? -22 : 18)),
    ] : null);

    // Find any wheel/sprocket/turret sub-meshes (ONLY spin wheels whose local pivot is centered near their axle!)
    const wheels = [];
    let turret = null;
    const tmpWheelBox = new THREE.Box3();
    const tmpWheelCenter = new THREE.Vector3();
    mesh.traverse((child) => {
      if (!child.name) return;
      if (child.isMesh && /wheel|tire|sprocket|roller/i.test(child.name)) {
        if (child.geometry) {
          if (!child.geometry.boundingBox) child.geometry.computeBoundingBox();
          tmpWheelBox.copy(child.geometry.boundingBox).getCenter(tmpWheelCenter);
          if (tmpWheelCenter.length() < 0.35) wheels.push(child);
        }
      }
      if (!turret && /turret|tower|gun_mount/i.test(child.name) && !/ring|base|hatch/i.test(child.name)) turret = child;
    });

    if(cloned.spec.drivable && !isJeep)hp=Math.max(720,hp);
    const veh = {
      assetKey,
      mesh,
      wheels,
      turret,
      turretRest: turret?.quaternion.clone(),
      turretYaw: 0,
      faction,
      isJeep,
      drivable: Boolean(cloned.spec.drivable),
      mountable: cloned.spec.mountable || null,
      combatActive,
      playerOccupied: false,
      patrolRoute: route,
      pursue: !patrolRoute && faction==='axis' && combatActive && !isJeep && cloned.spec.drivable,
      patrolIdx: 0,
      blockedTime: 0,
      hp,
      maxHp: hp,
      destroyed: false,
      fireTimer: 2.5 + Math.random() * 3.5,
      coaxTimer: 1.0 + Math.random() * 2.0,
      playerFireCd: 0,
      speed: 0,
      turnVel: 0,
      suspPhase: Math.random() * Math.PI * 2,
      recoilPitch: 0,
      pitch: 0,
      roll: 0,
      dustAccum: 0,
      turretTurnSpeed: 0,
      baseY: y,
      suspensionY: y,
      suspensionVelocity: 0,
      trackSpeed: 0,
      engineLoad: 0,
      dimensions: cloned.dimensions,
      colliderIndex: -1,
    };

    veh.colliderIndex = this.wasm.addCollider(
      box.min.x, box.min.y, box.min.z,
      box.max.x, box.max.y, box.max.z,
      { type: 'vehicle', vehicle: veh, materialType: 'metal' },
      1.0
    );

    if(veh.drivable && (!isJeep || !wheels.length))veh.gear=runningGear(veh);
    groundShadow(mesh,cloned.dimensions.x*0.95,cloned.dimensions.z*0.83);
    if(veh.mountable&&!veh.drivable){
      this.registerEmplacement({assetKey,mesh,x,y,z,mountType:veh.mountable,colliderIndex:veh.colliderIndex});
      veh.post=this.emplacements.at(-1);
      veh.post.vehicle=veh;
    }
    this.vehicles.push(veh);
    return veh;
  }

  registerEmplacement({ assetKey, mesh, x, y, z, mountType = 'mg', colliderIndex=-1 }) {
    this.emplacements.push({
      assetKey,
      mesh,
      colliderIndex,
      basePos: new THREE.Vector3(x, y, z),
      pos: new THREE.Vector3(x, y, z),
      mountType,
      operator: null,
      playerMounted: false,
      fireCd: 0,
      recoilOffset: 0,
    });
  }

  findNearestInteractiveVehicleOrGun(playerPos) {
    let best = null;
    let bestD = 5.4;

    for (const v of this.vehicles) {
      if (v.destroyed || v.post || v.faction==='axis'&&v.driver) continue;
      const d = v.mesh.position.distanceTo(playerPos);
      if (d < bestD && (v.drivable || v.mountable)) {
        bestD = d;
        best = { kind: v.drivable ? 'vehicle' : 'emplacement_veh', ref: v, pos: v.mesh.position };
      }
    }

    for (const emp of this.emplacements) {
      if(emp.vehicle?.destroyed||emp.operator?.faction==='axis'&&!emp.operator.dead)continue;
      const d = emp.pos.distanceTo(playerPos);
      if (d < bestD) {
        bestD = d;
        best = { kind: 'emplacement', ref: emp, pos: emp.pos };
      }
    }
    return best;
  }

  _applyVehiclePhysicsPose(veh, dt, nx, nz, getTerrainHeight, oldYaw = veh.mesh.rotation.y) {
    const position = veh.mesh.position;
    let ny = getTerrainHeight ? getTerrainHeight(nx, nz) : veh.baseY;
    const halfWidth = Math.max(0.65, veh.dimensions.x * 0.45);
    const halfLength = Math.max(1.0, veh.dimensions.z * 0.42);
    const isTracked = !veh.isJeep;
    const targetYaw = veh.mesh.rotation.y;

    // 1. Check rotation independently so a vehicle touching a wall can ALWAYS pivot/turn away cleanly!
    if (this.wasm.isVehiclePathBlocked(position.x, position.y, position.z, targetYaw, halfWidth, halfLength,
      veh.dimensions.y, veh.colliderIndex, position.x, position.z, oldYaw, isTracked)) {
      veh.mesh.rotation.y = oldYaw;
      veh.turnVel *= 0.25;
    }

    const activeYaw = veh.mesh.rotation.y;
    // 2. Smooth wall-sliding translation: try full (nx, nz) -> slide X -> slide Z -> soft bounce-stop!
    if (this.wasm.isVehiclePathBlocked(nx, ny, nz, activeYaw, halfWidth, halfLength,
      veh.dimensions.y, veh.colliderIndex, position.x, position.z, oldYaw, isTracked)) {
      const nyX = getTerrainHeight ? getTerrainHeight(nx, position.z) : veh.baseY;
      const canSlideX = !this.wasm.isVehiclePathBlocked(nx, nyX, position.z, activeYaw, halfWidth, halfLength,
        veh.dimensions.y, veh.colliderIndex, position.x, position.z, oldYaw, isTracked);
      const nyZ = getTerrainHeight ? getTerrainHeight(position.x, nz) : veh.baseY;
      const canSlideZ = !this.wasm.isVehiclePathBlocked(position.x, nyZ, nz, activeYaw, halfWidth, halfLength,
        veh.dimensions.y, veh.colliderIndex, position.x, position.z, oldYaw, isTracked);

      if (canSlideX && Math.abs(nx - position.x) > 0.001) {
        nz = position.z;
        ny = nyX;
        veh.speed *= 0.65;
      } else if (canSlideZ && Math.abs(nz - position.z) > 0.001) {
        nx = position.x;
        ny = nyZ;
        veh.speed *= 0.65;
      } else {
        nx = position.x;
        nz = position.z;
        ny = getTerrainHeight ? getTerrainHeight(nx, nz) : veh.baseY;
        veh.speed *= -0.12; // Gentle metallic bump-back instead of permanent freeze!
        if (Math.abs(veh.speed) < 0.15) veh.speed = 0;
      }
    }

    const yaw = veh.mesh.rotation.y;
    const sinY = Math.sin(yaw);
    const cosY = Math.cos(yaw);

    // Sample terrain ahead/behind & left/right for true terrain-following pitch & roll (clamped to prevent wild jitter!)
    let targetPitch = 0;
    let targetRoll = 0;
    if (getTerrainHeight) {
      const hFront = getTerrainHeight(nx - sinY * halfLength, nz - cosY * halfLength);
      const hBack = getTerrainHeight(nx + sinY * halfLength, nz + cosY * halfLength);
      const hRight = getTerrainHeight(nx + cosY * halfWidth, nz - sinY * halfWidth);
      const hLeft = getTerrainHeight(nx - cosY * halfWidth, nz + sinY * halfWidth);
      targetPitch = THREE.MathUtils.clamp(Math.atan2(hFront - hBack, 2 * halfLength), -0.34, 0.34);
      targetRoll = THREE.MathUtils.clamp(Math.atan2(hRight - hLeft, 2 * halfWidth), -0.28, 0.28);
      ny = Math.max(ny - 0.10, (hFront + hBack + hRight + hLeft) * 0.25);
    }

    const absSpd = Math.abs(veh.speed);
    if (absSpd > 0.25) veh.suspPhase += dt * (4.8 + absSpd * 1.35);
    const suspBob = absSpd > 0.25 ? Math.sin(veh.suspPhase) * (veh.isJeep ? 0.036 : 0.026) * Math.min(1, absSpd / 5) : 0;

    veh.recoilPitch = THREE.MathUtils.lerp(veh.recoilPitch, 0, Math.min(1, dt * 6.5));
    // Subtle acceleration squat / brake nose-dive for tactile heavy-armor weight!
    const accelPitch = THREE.MathUtils.clamp((veh.accelDelta || 0) * (veh.isJeep ? 0.008 : 0.012), -0.045, 0.045);
    veh.pitch = THREE.MathUtils.lerp(veh.pitch, targetPitch + veh.recoilPitch + accelPitch, Math.min(1, dt * 8.5));
    veh.roll = THREE.MathUtils.lerp(veh.roll, targetRoll - veh.turnVel * (veh.isJeep ? 0.065 : 0.038), Math.min(1, dt * 8.5));

    const step = Math.min(dt, 0.035);
    veh.suspensionVelocity += ((ny - veh.suspensionY) * 85 - veh.suspensionVelocity * 16) * step;
    veh.suspensionY += veh.suspensionVelocity * step;
    veh.mesh.position.set(nx, Math.max(ny - 0.14, veh.suspensionY) + suspBob, nz);
    veh.mesh.rotation.order = 'YXZ';
    veh.mesh.rotation.x = veh.pitch;
    veh.mesh.rotation.z = veh.roll;

    // Spin wheel/sprocket sub-meshes synced to travel speed
    veh.trackSpeed = absSpd + (veh.isJeep ? 0 : Math.abs(veh.turnVel) * halfWidth);
    if (veh.trackSpeed > 0.05) {
      veh.gear?.update(dt);
      for (const wheel of veh.wheels) {
        const side = wheel.getWorldPosition(this._tmpCross).sub(position);
        const sideSign = Math.sign(side.x * cosY - side.z * sinY);
        const travel = veh.speed + (veh.isJeep ? 0 : sideSign * veh.turnVel * halfWidth);
        wheel.rotateX(-travel * dt * 2.4);
      }
    }

    if(veh.playerOccupied){
      veh.printTravel=(veh.printTravel||0)+dt*absSpd;
      if(veh.printTravel>.5){
        veh.printTravel=0;
        const mark=this.printMatrix;
        for(const sign of [-1,1]){
          const x=nx+sign*cosY*halfWidth*.81,z=nz-sign*sinY*halfWidth*.81;
          mark.position.set(x,(getTerrainHeight?.(x,z)??ny)+.015,z);
          mark.rotation.copy(veh.mesh.rotation);mark.scale.set(veh.isJeep?.19:.4,.032,.48);
          mark.updateMatrix();this.prints.setMatrixAt(this.printIndex++%192,mark.matrix);
        }
        this.prints.count=Math.min(192,this.printIndex);this.prints.instanceMatrix.needsUpdate=true;
      }
    }
    // Kick up track/wheel dirt & dust puffs behind moving armor
    if (absSpd > 1.4) {
      veh.dustAccum += dt * absSpd * 2.2;
      if (veh.dustAccum >= 1.0) {
        veh.dustAccum = 0;
        const side = Math.random() < 0.5 ? -1.1 : 1.1;
        const rx = nx + sinY * 2.1 + cosY * side;
        const rz = nz + cosY * 2.1 - sinY * side;
        this.wasm.spawnFxParticle(
          rx, ny + 0.28, rz,
          sinY * 1.2 + (Math.random() - 0.5) * 1.1,
          0.9 + Math.random() * 1.1,
          cosY * 1.2 + (Math.random() - 0.5) * 1.1,
          0.85, 0.45, 2.0
        );
      }
    }

    // O(1) fast AABB collider update using cached dimensions (NO slow per-frame Box3 mesh traversal!)
    const hx = Math.abs(cosY) * halfWidth + Math.abs(sinY) * halfLength;
    const hz = Math.abs(sinY) * halfWidth + Math.abs(cosY) * halfLength;
    this.wasm.updateColliderBox(veh.colliderIndex, nx - hx, position.y, nz - hz,
      nx + hx, position.y + veh.dimensions.y, nz + hz);
  }

  _slewVehicleTurret(veh, aimYaw, dt) {
    if (veh.isJeep || dt <= 0) return;
    const error = aimYaw - veh.mesh.rotation.y - veh.turretYaw;
    const shortest = Math.atan2(Math.sin(error), Math.cos(error));
    const delta = THREE.MathUtils.clamp(shortest, -dt * 1.2, dt * 1.2);
    veh.turretYaw += delta;
    veh.turretTurnSpeed = Math.abs(delta) / dt;
    if (!veh.turret) return;
    veh.turret.parent.getWorldQuaternion(this._turretParentWorld).invert();
    this._turretAxis.set(0, 1, 0).applyQuaternion(veh.mesh.quaternion).applyQuaternion(this._turretParentWorld);
    this._turretSlew.setFromAxisAngle(this._turretAxis, veh.turretYaw);
    veh.turret.quaternion.copy(veh.turretRest).premultiply(this._turretSlew);
  }

  drivePlayerVehicle(veh, dt, keys, aimYaw, aimPitch, firingHeld, getTerrainHeight, spawnTracerFn) {
    if (!veh || veh.destroyed) return;
    veh.playerOccupied = true;

    const accel = veh.isJeep ? 14.5 : 7.8;
    const brakeDecel = veh.isJeep ? 26.0 : 18.0;
    const maxSpd = (veh.isJeep ? 18.5 : 11.8)*this.mobility(veh);
    const maxRev = veh.isJeep ? 8.5 : 6.2;
    const maxTurn = veh.isJeep ? 2.05 : 1.38;

    let throttle = 0;
    if (keys['KeyW'] || keys['ArrowUp']) throttle += 1;
    if (keys['KeyS'] || keys['ArrowDown']) throttle -= 1;

    let steer = 0;
    if (keys['KeyA'] || keys['ArrowLeft']) steer += 1;
    if (keys['KeyD'] || keys['ArrowRight']) steer -= 1;

    const handbrake = Boolean(keys['Space']);
    const prevSpeed = veh.speed;

    // Smooth high-torque acceleration, crisp hill climbing & heavy track braking
    if (handbrake) {
      veh.speed *= Math.exp(-dt * 9.0);
      if (Math.abs(veh.speed) < 0.08) veh.speed = 0;
    } else if (throttle !== 0) {
      const opposing = throttle * veh.speed < -0.2;
      const grade = -Math.sin(veh.pitch) * throttle;
      const rate = opposing ? brakeDecel : accel * THREE.MathUtils.clamp(1 + grade * 0.65, 0.62, 1.3);
      veh.speed = THREE.MathUtils.clamp(veh.speed + throttle * rate * dt, -maxRev, maxSpd);
    } else {
      veh.speed *= Math.exp(-dt * (veh.isJeep ? 2.1 : 3.2));
      if (Math.abs(veh.speed) < 0.05) veh.speed = 0;
    }
    veh.accelDelta = (veh.speed - prevSpeed) / Math.max(0.001, dt);

    // Responsive WWII tank neutral-steer (pivots cleanly at speed 0!) & agile jeep steering
    const steerScale = veh.isJeep
      ? (Math.abs(veh.speed) > 0.2 ? THREE.MathUtils.clamp(0.45 + Math.abs(veh.speed) / 4.5, 0.45, 1.0) : 0.25)
      : (1.0 - 0.24 * Math.abs(veh.speed) / maxSpd);
    const reverseFlip = veh.isJeep && veh.speed < -0.2 ? -1 : 1;
    const targetTurn = steer * maxTurn * steerScale * reverseFlip;
    veh.turnVel = THREE.MathUtils.lerp(veh.turnVel, targetTurn, Math.min(1, dt * (veh.isJeep ? 9.0 : 6.2)));
    const oldYaw = veh.mesh.rotation.y;
    veh.mesh.rotation.y += veh.turnVel * dt;

    const fwdX = -Math.sin(veh.mesh.rotation.y);
    const fwdZ = -Math.cos(veh.mesh.rotation.y);
    const nx = veh.mesh.position.x + fwdX * veh.speed * dt;
    const nz = veh.mesh.position.z + fwdZ * veh.speed * dt;

    veh.engineLoad = Math.max(Math.abs(throttle), Math.abs(steer) * 0.58);
    this._applyVehiclePhysicsPose(veh, dt, nx, nz, getTerrainHeight, oldYaw);
    this._slewVehicleTurret(veh, aimYaw, dt);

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
        veh.recoilPitch = -0.075; // Heavy cannon hull recoil rock!
        this.audio.playTankCannon(0);
        this.spawnArtilleryShell(muzzle.addScaledVector(dir, 3.2), dir, 98, 12.5, 280, 'player_shell',veh.colliderIndex);
      }
    }
  }

  operateMountedGun(emp, dt, aimYaw, aimPitch, firingHeld, spawnTracerFn) {
    if (!emp) return;
    if (emp.fireCd > 0) emp.fireCd -= dt;
    emp.recoilOffset = THREE.MathUtils.lerp(emp.recoilOffset || 0, 0, Math.min(1, dt * 6.5));

    // Smooth yaw + pitch traversal AND real carriage/barrel recoil kickback!
    if (emp.mesh) {
      emp.mesh.rotation.order = 'YXZ';
      emp.mesh.rotation.y = aimYaw + Math.PI;
      emp.mesh.rotation.x = THREE.MathUtils.clamp(-aimPitch * 0.65, -0.42, 0.35);
      const bp = emp.basePos || emp.pos;
      const kick = emp.recoilOffset || 0;
      emp.mesh.position.set(
        bp.x + Math.sin(aimYaw) * kick,
        bp.y,
        bp.z + Math.cos(aimYaw) * kick
      );
    }

    if (firingHeld && emp.fireCd <= 0 && !(emp.cooldownHeat>0)) {
      const dir = this._tmpDir.set(
        -Math.sin(aimYaw) * Math.cos(aimPitch),
        Math.sin(aimPitch),
        -Math.cos(aimYaw) * Math.cos(aimPitch)
      ).normalize();
      const muzzle = this._tmpMuzzle.copy(emp.pos);
      muzzle.y += emp.mountType === 'artillery' ? 1.55 : 1.32;

      if (emp.mountType === 'mg') {
        heatShot(emp,0.068);
        if(!emp.heatGlow && emp.mesh){
          emp.heatGlow=makeHeatGlow(); emp.mesh.add(emp.heatGlow);
          emp.heatGlow.position.set(0,0.9,0.5);
        }
        emp.fireCd = 0.068; // 880 RPM continuous rapid MG fire!
        emp.recoilOffset = 0.055;
        this.audio.playGunshot('lmg', 0);
        if (spawnTracerFn) spawnTracerFn(muzzle.clone().addScaledVector(dir, 1.15), dir, 0xffe084);
        this.wasm.spawnProjectile({
          x: muzzle.x + dir.x * 1.15, y: muzzle.y + dir.y * 1.15, z: muzzle.z + dir.z * 1.15,
          vx: dir.x * 680, vy: dir.y * 680, vz: dir.z * 680,
          life: 1.6, gravityScale: 0.45, damage: 55, owner: 'player', weaponClass: 'lmg', antiArmor: false,
        });
      } else {
        emp.fireCd = 1.9;
        emp.recoilOffset = 0.58; // Dramatic heavy artillery barrel recoil kickback!
        if (this.audio.playArtilleryBlast) this.audio.playArtilleryBlast(0);
        else this.audio.playTankCannon(0);
        // Parabolic long-range arcing artillery shell!
        const arcDir = dir.clone();
        arcDir.y += 0.14;
        arcDir.normalize();
        this.spawnArtilleryShell(muzzle.clone().addScaledVector(dir, 3.0), arcDir, 94, 14.5, 340, 'player_shell',emp.colliderIndex);
      }
    }
  }

  spawnArtilleryShell(origin, dir, speed = 95, radius = 12, damage = 240, source = 'shell', ignore=-1) {
    let slot = null;
    for (let i = 0; i < this._shellPool.length; i++) {
      if (!this._shellPool[i].active) { slot = this._shellPool[i]; break; }
    }
    if (!slot) return;
    slot.active = true;
    slot.mesh.position.copy(origin);
    slot.mesh.visible = true;
    this.shells.push({ slot, mesh: slot.mesh, vel: dir.clone().multiplyScalar(speed), radius, damage, source, ignore, life: 5.5 });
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
      const shade=new THREE.Mesh(this.airShade,this.airMat);
      shade.scale.set(6,1,2);this.scene.add(shade);
      this.aircraft.push({shade,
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

  mobility(v){
    const ratio=v.hp/v.maxHp;
    return ratio < .25 ? .52 : ratio < .55 ? .78 : 1;
  }

  damageVehicle(veh, amount, cause='impact') {
    if(!veh||veh.destroyed||!(amount>0))return false;
    // Ordinary hits cannot remove more than one third of a tracked vehicle's hull.
    if(veh.drivable&&!veh.isJeep&&cause!=='charge')amount=Math.min(amount,veh.maxHp/3);
    veh.hp=Math.max(0,veh.hp-amount);
    if(veh.post&&veh.hp===0){
      if(veh.post.operator)veh.post.operator.mannedEmplacement=null;
      veh.post.operator=null;
    }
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
    for(const emp of this.emplacements){
      heatTick(emp,dt);
      if(emp.heatGlow){
        emp.heatGlow.visible=emp.heat>0.5;
        if(emp.heatGlow.visible && Math.random()<dt*9){
          const p=emp.heatGlow.getWorldPosition(this._tmpMuzzle);
          this.wasm.spawnFxParticle(p.x,p.y,p.z,0,0.65,0,0.6,0.12,2);
        }
      }
    }
    for(const v of this.vehicles){
      if(!v.charge)continue;
      v.charge.remaining-=dt;
      if(v.destroyed || v.charge.remaining<=0){
        v.mesh.remove(v.charge.mesh);v.charge=null;
        if(!v.destroyed)this.damageVehicle(v,v.hp,'charge');
      }
    }
    // 1. Update Pooled Arcing Tank & Artillery Explosive Shells
    for (let i = this.shells.length - 1; i >= 0; i--) {
      const sh = this.shells[i];
      sh.life -= dt;
      sh.vel.y -= 13.5 * dt;
      const step = sh.vel.length() * dt;
      const dir = this._tmpDir.copy(sh.vel).normalize();
      const hit = this.wasm.raycastWorld(
        sh.mesh.position.x, sh.mesh.position.y, sh.mesh.position.z,
        dir.x, dir.y, dir.z, step + 0.4, sh.life>5.3?sh.ignore:-1
      );
      sh.mesh.position.addScaledVector(sh.vel, dt);
      const groundY = getTerrainHeight ? getTerrainHeight(sh.mesh.position.x, sh.mesh.position.z) : 0;

      if (hit || sh.mesh.position.y <= groundY || sh.life <= 0) {
        const pos = hit ? new THREE.Vector3(hit.point.x, hit.point.y, hit.point.z) : sh.mesh.position.clone();
        sh.mesh.visible = false;
        if (sh.slot) sh.slot.active = false;
        this.shells.splice(i, 1);
        if (this.onExplosion) this.onExplosion(pos, sh.radius, sh.damage, sh.source);
      }
    }

    // 2. Update AI-Crewed Tanks & Armored Vehicles + Spatialized Diesel/Track Audio!
    let nearestTankDist = Infinity;
    let nearestTankSpeedRatio = 0;
    let nearestTurretTurn = 0;
    let nearestEngineLoad = 0;
    let nearestTracked = true;

    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      // Hide remote heavy GLBs beyond the battlefield haze without suspending simulation.
      if(v.gear)v.gear.batch.visible=v.playerOccupied||v.mesh.position.distanceToSquared(playerPos)<65**2;
      v.mesh.visible = v.playerOccupied || v.mesh.position.distanceToSquared(playerPos) < 330 ** 2;
      if (v.destroyed) {
        if (!v.mesh.visible) continue;
        if (Math.random() < dt * 4.5) {
          this.wasm.spawnFxParticle(
            v.mesh.position.x + (Math.random() - 0.5) * 1.4, v.mesh.position.y + 1.8, v.mesh.position.z + (Math.random() - 0.5) * 1.4,
            (Math.random() - 0.5) * 0.5, 2.4 + Math.random() * 1.2, (Math.random() - 0.5) * 0.5,
            2.4, 0.85, 2.0
          );
        }
        continue;
      }

      if (v.playerOccupied) {
        nearestTankDist = 0;
        nearestTankSpeedRatio = v.trackSpeed / (v.isJeep ? 16.5 : 9.0);
        nearestTurretTurn = v.turretTurnSpeed || 0;
        nearestEngineLoad = v.engineLoad;
        nearestTracked = !v.isJeep;
        continue;
      }

      if(v.hp<v.maxHp*.55&&v.mesh.visible&&Math.random()<dt*3){
        const p=v.mesh.position;
        this.wasm.spawnFxParticle(p.x,p.y+1.8,p.z,0,1.6,0,1.7,.45,2);
      }
      if (!v.combatActive||v.post) continue;
      if (v.escort && !v.driver) {
        v.speed=0;
        continue;
      }

      const dPlayer = v.mesh.position.distanceTo(playerPos);
      if (dPlayer < nearestTankDist) {
        nearestTankDist = dPlayer;
        nearestTankSpeedRatio = v.trackSpeed / (v.isJeep ? 8.0 : 4.0);
        nearestEngineLoad = v.trackSpeed > 0.1 ? 0.42 : 0;
        nearestTracked = !v.isJeep;
        nearestTurretTurn = v.turretTurnSpeed;
      }

      // AI Tank Tactical Movement along patrol route with smooth obstacle avoidance & terrain pitch/roll!
      if (v.patrolRoute && v.patrolRoute.length >= 2) {
        const tracking=v.pursue&&dPlayer>42&&v.blockedTime<.35;
        const dest = tracking?playerPos:v.patrolRoute[v.patrolIdx];
        const dx = dest.x - v.mesh.position.x;
        const dz = dest.z - v.mesh.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 3.0) {
          v.patrolIdx = (v.patrolIdx + 1) % v.patrolRoute.length;
          v.blockedTime = 0;
        } else {
          const desiredYaw = Math.atan2(-dx, -dz);
          let diff = desiredYaw - v.mesh.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;

          // If momentarily blocked, smoothly steer around obstacle instead of oscillating in place
          const avoidSteer = v.blockedTime > 0.35 ? 0.85 : 0;
          v.turnVel = THREE.MathUtils.clamp(diff * 1.85 + avoidSteer, -1.15, 1.15);
          const oldYaw = v.mesh.rotation.y;
          v.mesh.rotation.y += v.turnVel * dt;

          const cruiseSpd = (v.isJeep ? 5.6 : 3.4)*this.mobility(v);
          const targetSpd = v.blockedTime > 0.45 ? -1.4 : cruiseSpd * Math.max(0.15, Math.cos(diff));
          v.speed = THREE.MathUtils.lerp(v.speed, targetSpd, Math.min(1, dt * 3.2));
          const prevX = v.mesh.position.x;
          const prevZ = v.mesh.position.z;
          const nx = prevX - Math.sin(v.mesh.rotation.y) * v.speed * dt;
          const nz = prevZ - Math.cos(v.mesh.rotation.y) * v.speed * dt;
          this._applyVehiclePhysicsPose(v, dt, nx, nz, getTerrainHeight, oldYaw);
          const moved = Math.hypot(v.mesh.position.x - prevX, v.mesh.position.z - prevZ);
          v.blockedTime = (Math.abs(targetSpd) > 0.6 && moved < 0.015) ? v.blockedTime + dt : Math.max(0, v.blockedTime - dt * 2);
          if (v.blockedTime > 1.2) {
            v.patrolIdx = (v.patrolIdx + 1) % v.patrolRoute.length;
            v.blockedTime = 0;
          }
        }
      }

      // Find nearest opposing target for AI tank cannon & coaxial MG
      let targetPos = v.faction === 'axis' ? playerPos : null;
      let bestDist = v.faction === 'axis' ? dPlayer : Infinity;
      const oppSoldiers = v.faction === 'axis' ? allies : enemies;
      for (let sIdx = 0; sIdx < oppSoldiers.length; sIdx++) {
        const s = oppSoldiers[sIdx];
        if (s.dead || s.vehicle || s.surrendered || s.airborne) continue;
        const d = v.mesh.position.distanceTo(s.position);
        if (d < bestDist) { bestDist = d; targetPos = s.position; }
      }

      for(const other of this.vehicles){
        if(other.destroyed||other===v||!other.drivable||other.faction===v.faction||!other.combatActive)continue;
        const d=v.mesh.position.distanceTo(other.mesh.position);
        if(d<bestDist){bestDist=d;targetPos=other.mesh.position;}
      }
      if (targetPos && bestDist < 195) {
        const muzzle = v.mesh.position.clone().add(new THREE.Vector3(0, 2.0, 0));
        const toTarget = targetPos.clone().add(new THREE.Vector3(0, 1.0, 0)).sub(muzzle).normalize();
        this._slewVehicleTurret(v, Math.atan2(-toTarget.x, -toTarget.z), dt);

        // Main Cannon Shell + Hull Recoil Rock!
        v.fireTimer -= dt;
        if (!v.isJeep && v.fireTimer <= 0) {
          v.fireTimer = 5.0 + Math.random() * 3.5;
          v.recoilPitch = -0.065;
          this.audio.playTankCannon(dPlayer);
          const shotDir = toTarget.clone();
          shotDir.x += (Math.random() - 0.5) * 0.09;
          shotDir.y += Math.min(.2,bestDist*.001);
          shotDir.z += (Math.random() - 0.5) * 0.09;
          shotDir.normalize();
          this.spawnArtilleryShell(muzzle.clone().addScaledVector(shotDir, 3.2), shotDir, 82, 8.5, 95, v.faction === 'allied' ? 'player_shell' : 'enemy_shell',v.colliderIndex);
        }

        // Coaxial MG suppressive burst
        v.coaxTimer -= dt;
        if (v.coaxTimer <= 0 && bestDist < 95) {
          v.coaxTimer = 0.8 + Math.random() * 1.1;
          this.audio.playGunshot('lmg', dPlayer);
          if (spawnTracerFn) spawnTracerFn(muzzle, toTarget, v.faction === 'axis' ? 0xff9244 : 0xffe49c);
        }
      }
    }

    if (this.audio.updateSpatialVehicleAudio) {
      this.audio.updateSpatialVehicleAudio(dt, nearestTankDist, nearestTankSpeedRatio, nearestTurretTurn,
        nearestEngineLoad, nearestTracked);
    }

    // 3. Offshore Warships Ocean Swell
    for (const s of this.ships) {
      s.phase += dt * 0.85;
      s.mesh.position.y = s.baseY + Math.sin(s.phase) * 0.25;
      s.mesh.rotation.z = Math.sin(s.phase * 0.7) * 0.018;
    }

    // 4. Purposeful WWII Air Choreography + Spatialized Doppler Propeller Audio!
    let nearestPlaneDist = Infinity;
    let nearestPlaneDoppler = 1.0;

    for (let i = this.aircraft.length - 1; i >= 0; i--) {
      const a = this.aircraft[i];
      const prevPos = a.mesh.position.clone();
      a.t += dt * a.speed;
      if (a.loop) {
        a.t = a.t % 1;
      } else if (a.t >= 0.99) {
        this.scene.remove(a.mesh,a.shade);
        this.aircraft.splice(i, 1);
        continue;
      }

      const pos = a.curve.getPointAt(a.t);
      const tangent = a.curve.getTangentAt(a.t).normalize();
      const nextTangent = a.curve.getTangentAt(a.loop ? (a.t + 0.02) % 1 : Math.min(0.995, a.t + 0.02)).normalize();
      const turnCross = new THREE.Vector3().crossVectors(tangent, nextTangent);
      const bankAngle = THREE.MathUtils.clamp(-turnCross.y * 5.5, -0.62, 0.62);

      a.shade.position.set(pos.x,(getTerrainHeight?.(pos.x,pos.z)??0)+.09,pos.z);
      a.shade.rotation.y=Math.atan2(tangent.x,tangent.z);
      a.mesh.position.copy(pos);
      a.mesh.lookAt(pos.clone().add(tangent));
      a.mesh.rotateZ(bankAngle);
      if (a.prop) a.prop.rotation.z += dt * 40;

      // Compute Doppler pitch shift relative to player
      const dPl = pos.distanceTo(playerPos);
      if (dPl < nearestPlaneDist) {
        nearestPlaneDist = dPl;
        const prevD = prevPos.distanceTo(playerPos);
        const radialVel = (prevD - dPl) / Math.max(0.001, dt); // positive = approaching
        nearestPlaneDoppler = THREE.MathUtils.clamp(1.0 + radialVel * 0.0055, 0.74, 1.34);
      }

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
        if (a.eventType === 'dogfight' && Math.random() < 0.45) {
          let fSlot = null;
          for (let fi = 0; fi < this._flakPool.length; fi++) {
            if (!this._flakPool[fi].active) { fSlot = this._flakPool[fi]; break; }
          }
          if (fSlot) {
            fSlot.active = true;
            fSlot.mesh.scale.setScalar(1.0);
            fSlot.mesh.position.set(pos.x + (Math.random() - 0.5) * 24, pos.y + (Math.random() - 0.5) * 9, pos.z + (Math.random() - 0.5) * 24);
            fSlot.mesh.visible = true;
            this.flakPuffs.push({ slot: fSlot, mesh: fSlot.mesh, life: 2.6 });
          }
        }
      }
    }

    for (let i = this.flakPuffs.length - 1; i >= 0; i--) {
      const f = this.flakPuffs[i];
      f.life -= dt;
      f.mesh.scale.addScalar(dt * 0.5);
      if (f.life <= 0) {
        f.mesh.visible = false;
        if (f.slot) f.slot.active = false;
        this.flakPuffs.splice(i, 1);
      }
    }

    if (this.audio.updateSpatialAircraftAudio) {
      this.audio.updateSpatialAircraftAudio(dt, nearestPlaneDist, nearestPlaneDoppler, this.aircraft.length > 0);
    }
  }
}
