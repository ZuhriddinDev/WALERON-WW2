// src/weapons.js
// First-Person .GLB WWII Weapon System, Recoil/ADS/Scope Physics, Brass Casings,
// F-1/M24 Frag Grenades [G] and Vision-Blocking 3D Matte Smoke Screens [T]

import * as THREE from 'three';

export const WEAPON_CATALOG = {
  mp40: {
    id: 'mp40',
    name: 'MP-40',
    assetKey: 'wpn_mp40',
    slot: 1,
    weaponClass: 'smg',
    auto: true,
    rpm: 520,
    damage: 28,
    muzzleVel: 390,
    magSize: 32,
    reserveMax: 192,
    reloadTime: 1.85,
    recoilPitch: 0.019,
    recoilYaw: 0.01,
    recoilKick: 0.042,
    hipSpread: 0.026,
    adsSpread: 0.006,
    adsFov: 56,
    vmScale: 0.56,
    vmOffset: [0.22, -0.22, -0.44],
    adsOffset: [0.0, -0.155, -0.36],
  },
  ppsh41: {
    id: 'ppsh41',
    name: 'PPSh-41',
    assetKey: 'wpn_ppsh41_lp',
    slot: 1,
    weaponClass: 'smg',
    auto: true,
    rpm: 860,
    damage: 23,
    muzzleVel: 460,
    magSize: 71,
    reserveMax: 284,
    reloadTime: 2.3,
    recoilPitch: 0.017,
    recoilYaw: 0.013,
    recoilKick: 0.036,
    hipSpread: 0.034,
    adsSpread: 0.009,
    adsFov: 56,
    vmScale: 0.56,
    vmOffset: [0.22, -0.21, -0.46],
    adsOffset: [0.0, -0.15, -0.37],
  },
  ppsh41_hd: {
    id: 'ppsh41_hd',
    name: 'PPSh-41 GUARDS',
    assetKey: 'wpn_ppsh41_hd',
    slot: 1,
    weaponClass: 'smg',
    auto: true,
    rpm: 850,
    damage: 25,
    muzzleVel: 470,
    magSize: 71,
    reserveMax: 284,
    reloadTime: 2.25,
    recoilPitch: 0.016,
    recoilYaw: 0.012,
    recoilKick: 0.036,
    hipSpread: 0.032,
    adsSpread: 0.008,
    adsFov: 56,
    vmScale: 0.56,
    vmOffset: [0.22, -0.21, -0.46],
    adsOffset: [0.0, -0.15, -0.37],
  },
  m1_garand: {
    id: 'm1_garand',
    name: 'M1 GARAND',
    assetKey: 'wpn_m1_garand',
    slot: 1,
    weaponClass: 'rifle',
    auto: false,
    isGarand: true,
    rpm: 260,
    damage: 64,
    muzzleVel: 780,
    magSize: 8,
    reserveMax: 96,
    reloadTime: 1.9,
    recoilPitch: 0.042,
    recoilYaw: 0.012,
    recoilKick: 0.068,
    hipSpread: 0.022,
    adsSpread: 0.0025,
    adsFov: 50,
    vmScale: 0.56,
    vmOffset: [0.21, -0.21, -0.48],
    adsOffset: [0.0, -0.145, -0.38],
  },
  kar98k: {
    id: 'kar98k',
    name: 'KAR98K',
    assetKey: 'wpn_kar98k',
    slot: 1,
    weaponClass: 'rifle',
    auto: false,
    boltAction: true,
    rpm: 62,
    damage: 96,
    muzzleVel: 840,
    magSize: 5,
    reserveMax: 60,
    reloadTime: 2.25,
    recoilPitch: 0.062,
    recoilYaw: 0.014,
    recoilKick: 0.088,
    hipSpread: 0.028,
    adsSpread: 0.0012,
    adsFov: 48,
    vmScale: 0.56,
    vmOffset: [0.21, -0.21, -0.5],
    adsOffset: [0.0, -0.145, -0.39],
  },
  kar98k_zf4: {
    id: 'kar98k_zf4',
    name: 'KAR98K ZF4',
    assetKey: 'wpn_kar98k_zf4',
    slot: 1,
    weaponClass: 'sniper',
    auto: false,
    boltAction: true,
    scoped: true,
    rpm: 56,
    damage: 115,
    muzzleVel: 920,
    magSize: 5,
    reserveMax: 50,
    reloadTime: 2.4,
    recoilPitch: 0.068,
    recoilYaw: 0.012,
    recoilKick: 0.09,
    hipSpread: 0.04,
    adsSpread: 0.0004,
    adsFov: 22,
    vmScale: 0.56,
    vmOffset: [0.22, -0.21, -0.48],
    adsOffset: [0.0, -0.15, -0.35],
  },
  thompson_m1a1: {
    id: 'thompson_m1a1',
    name: 'THOMPSON M1A1',
    assetKey: 'wpn_thompson_m1a1',
    slot: 1,
    weaponClass: 'smg',
    auto: true,
    rpm: 680,
    damage: 31,
    muzzleVel: 380,
    magSize: 30,
    reserveMax: 180,
    reloadTime: 1.9,
    recoilPitch: 0.021,
    recoilYaw: 0.012,
    recoilKick: 0.044,
    hipSpread: 0.028,
    adsSpread: 0.0065,
    adsFov: 56,
    vmScale: 0.56,
    vmOffset: [0.22, -0.21, -0.45],
    adsOffset: [0.0, -0.15, -0.36],
  },
  thompson_1928: {
    id: 'thompson_1928',
    name: 'THOMPSON M1928',
    assetKey: 'wpn_thompson_1928',
    slot: 1,
    weaponClass: 'smg',
    auto: true,
    rpm: 740,
    damage: 30,
    muzzleVel: 385,
    magSize: 50,
    reserveMax: 200,
    reloadTime: 2.15,
    recoilPitch: 0.02,
    recoilYaw: 0.013,
    recoilKick: 0.044,
    hipSpread: 0.03,
    adsSpread: 0.007,
    adsFov: 56,
    vmScale: 0.56,
    vmOffset: [0.22, -0.21, -0.45],
    adsOffset: [0.0, -0.15, -0.36],
  },
  m1_carbine: {
    id: 'm1_carbine',
    name: 'M1 CARBINE',
    assetKey: 'wpn_m1_carbine',
    slot: 1,
    weaponClass: 'rifle',
    auto: false,
    rpm: 360,
    damage: 44,
    muzzleVel: 610,
    magSize: 15,
    reserveMax: 135,
    reloadTime: 1.65,
    recoilPitch: 0.026,
    recoilYaw: 0.009,
    recoilKick: 0.045,
    hipSpread: 0.02,
    adsSpread: 0.003,
    adsFov: 52,
    vmScale: 0.56,
    vmOffset: [0.21, -0.2, -0.45],
    adsOffset: [0.0, -0.145, -0.36],
  },
  springfield: {
    id: 'springfield',
    name: 'M1903 SPRINGFIELD',
    assetKey: 'wpn_springfield',
    slot: 1,
    weaponClass: 'rifle',
    auto: false,
    boltAction: true,
    rpm: 64,
    damage: 98,
    muzzleVel: 850,
    magSize: 5,
    reserveMax: 60,
    reloadTime: 2.2,
    recoilPitch: 0.06,
    recoilYaw: 0.013,
    recoilKick: 0.085,
    hipSpread: 0.026,
    adsSpread: 0.0012,
    adsFov: 48,
    vmScale: 0.56,
    vmOffset: [0.21, -0.21, -0.49],
    adsOffset: [0.0, -0.145, -0.38],
  },
  bren: {
    id: 'bren',
    name: 'BREN MK II LMG',
    assetKey: 'wpn_bren',
    slot: 1,
    weaponClass: 'lmg',
    auto: true,
    rpm: 500,
    damage: 42,
    muzzleVel: 740,
    magSize: 30,
    reserveMax: 210,
    reloadTime: 2.5,
    recoilPitch: 0.025,
    recoilYaw: 0.011,
    recoilKick: 0.052,
    hipSpread: 0.032,
    adsSpread: 0.0045,
    adsFov: 53,
    vmScale: 0.54,
    vmOffset: [0.23, -0.23, -0.48],
    adsOffset: [0.02, -0.17, -0.38],
  },
  owen: {
    id: 'owen',
    name: 'OWEN SMG',
    assetKey: 'wpn_owen',
    slot: 1,
    weaponClass: 'smg',
    auto: true,
    rpm: 700,
    damage: 27,
    muzzleVel: 410,
    magSize: 33,
    reserveMax: 198,
    reloadTime: 1.85,
    recoilPitch: 0.018,
    recoilYaw: 0.01,
    recoilKick: 0.038,
    hipSpread: 0.025,
    adsSpread: 0.006,
    adsFov: 56,
    vmScale: 0.56,
    vmOffset: [0.22, -0.22, -0.44],
    adsOffset: [0.02, -0.16, -0.35],
  },
  browning_m1917: {
    id: 'browning_m1917',
    name: 'BROWNING M1917',
    assetKey: 'wpn_browning_m1917',
    slot: 1,
    weaponClass: 'lmg',
    auto: true,
    rpm: 540,
    damage: 45,
    muzzleVel: 760,
    magSize: 100,
    reserveMax: 300,
    reloadTime: 3.1,
    recoilPitch: 0.026,
    recoilYaw: 0.014,
    recoilKick: 0.056,
    hipSpread: 0.038,
    adsSpread: 0.0065,
    adsFov: 54,
    vmScale: 0.44,
    vmOffset: [0.24, -0.25, -0.48],
    adsOffset: [0.0, -0.18, -0.38],
  },
  pzb39: {
    id: 'pzb39',
    name: 'PzB-39 ANTI-TANK',
    assetKey: 'wpn_pzb39',
    slot: 1,
    weaponClass: 'at_rifle',
    auto: false,
    boltAction: true,
    antiArmor: true,
    rpm: 38,
    damage: 240,
    muzzleVel: 1100,
    magSize: 5,
    reserveMax: 30,
    reloadTime: 2.8,
    recoilPitch: 0.11,
    recoilYaw: 0.02,
    recoilKick: 0.14,
    hipSpread: 0.045,
    adsSpread: 0.0018,
    adsFov: 44,
    vmScale: 0.46,
    vmOffset: [0.23, -0.23, -0.52],
    adsOffset: [0.0, -0.16, -0.4],
  },

  // ==================== SECONDARY PISTOLS (SLOT [2]) ====================
  m1911: {
    id: 'm1911',
    name: 'COLT M1911',
    assetKey: 'wpn_m1911',
    slot: 2,
    weaponClass: 'pistol',
    auto: false,
    rpm: 340,
    damage: 38,
    muzzleVel: 310,
    magSize: 7,
    reserveMax: 70,
    reloadTime: 1.35,
    recoilPitch: 0.032,
    recoilYaw: 0.01,
    recoilKick: 0.045,
    hipSpread: 0.02,
    adsSpread: 0.004,
    adsFov: 60,
    vmScale: 0.65,
    vmOffset: [0.18, -0.19, -0.36],
    adsOffset: [0.0, -0.14, -0.3],
  },
  colt_comp: {
    id: 'colt_comp',
    name: 'M1911 COMPENSATOR',
    assetKey: 'wpn_colt_comp',
    slot: 2,
    weaponClass: 'pistol',
    auto: false,
    rpm: 390,
    damage: 42,
    muzzleVel: 335,
    magSize: 9,
    reserveMax: 81,
    reloadTime: 1.4,
    recoilPitch: 0.022,
    recoilYaw: 0.008,
    recoilKick: 0.035,
    hipSpread: 0.017,
    adsSpread: 0.003,
    adsFov: 60,
    vmScale: 0.65,
    vmOffset: [0.18, -0.19, -0.36],
    adsOffset: [0.0, -0.14, -0.3],
  },
  mauser_c96: {
    id: 'mauser_c96',
    name: 'MAUSER C96',
    assetKey: 'wpn_mauser_c96',
    slot: 2,
    weaponClass: 'pistol',
    auto: false,
    rpm: 430,
    damage: 35,
    muzzleVel: 420,
    magSize: 10,
    reserveMax: 90,
    reloadTime: 1.55,
    recoilPitch: 0.026,
    recoilYaw: 0.009,
    recoilKick: 0.04,
    hipSpread: 0.019,
    adsSpread: 0.0035,
    adsFov: 58,
    vmScale: 0.62,
    vmOffset: [0.18, -0.19, -0.37],
    adsOffset: [0.0, -0.14, -0.3],
  },
};

export class WeaponSystem {
  constructor({ scene, camera, assetManager, wasm, audio, hud, onExplosion }) {
    this.scene = scene;
    this.camera = camera;
    this.assetManager = assetManager;
    this.wasm = wasm;
    this.audio = audio;
    this.hud = hud;
    this.onExplosion = onExplosion;

    this.activeSlot = 1; // 1 = Primary, 2 = Secondary Pistol
    this.unlockedPrimaries = ['mp40', 'm1_garand', 'kar98k'];
    this.primaryIndex = 0;

    this.primaryState = null;
    this.secondaryState = null;

    this.fragCount = 3;
    this.smokeCount = 2;

    this.isFiringHeld = false;
    this.semiLatch = false;
    this.isAds = false;
    this.adsFactor = 0;
    this.fireCooldown = 0;
    this.reloadTimer = 0;
    this.isReloading = false;

    this.recoilBack = 0;
    this.recoilTilt = 0;
    this.dynamicSpread = 0;
    this.bobPhase = 0;

    // Camera viewmodel holder
    this.vmRoot = new THREE.Group();
    this.camera.add(this.vmRoot);
    this.currentVmMesh = null;

    // Muzzle flash star + point light
    const flashMat = new THREE.MeshBasicMaterial({
      color: 0xffe08a,
      transparent: true,
      opacity: 0,
      depthTest: false,
    });
    this.muzzleFlashMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), flashMat);
    this.vmRoot.add(this.muzzleFlashMesh);

    this.muzzleLight = new THREE.PointLight(0xffb85c, 0, 9);
    this.vmRoot.add(this.muzzleLight);
    this.flashTimer = 0;

    // Active brass casings, tracer lines, thrown grenades, and billowing 3D smoke clouds
    this.casings = [];
    this.tracers = [];
    this.grenades = [];
    this.smokePuffs = [];

    this._casingGeo = new THREE.CylinderGeometry(0.007, 0.007, 0.032, 6);
    this._casingMat = new THREE.MeshStandardMaterial({
      color: 0xd9a848,
      roughness: 0.4,
      metalness: 0.6,
      flatShading: true,
    });
    this._smokeGeo = new THREE.IcosahedronGeometry(1.0, 1);
    this._smokeMat = new THREE.MeshStandardMaterial({
      color: 0xd8ddd6,
      roughness: 0.96,
      metalness: 0.0,
      flatShading: true,
      transparent: true,
      opacity: 0.86,
    });
  }

  _makeWeaponState(weaponId) {
    const def = WEAPON_CATALOG[weaponId] || WEAPON_CATALOG.mp40;
    return {
      ...def,
      mag: def.magSize,
      reserve: def.reserveMax,
    };
  }

  equipLoadout(primaryId = 'mp40', secondaryId = 'm1911', extraPrimaries = [], frags = 3, smokes = 2) {
    this.unlockedPrimaries = [...new Set([primaryId, ...extraPrimaries])];
    this.primaryIndex = 0;
    this.primaryState = this._makeWeaponState(primaryId);
    this.secondaryState = this._makeWeaponState(secondaryId);
    this.fragCount = frags;
    this.smokeCount = smokes;
    this.activeSlot = 1;
    this.isReloading = false;
    this.reloadTimer = 0;
    this._rebuildViewmodel();
  }

  pickupWeapon(weaponId) {
    const def = WEAPON_CATALOG[weaponId];
    if (!def) return;
    if (def.slot === 2) {
      this.secondaryState = this._makeWeaponState(weaponId);
      this.activeSlot = 2;
    } else {
      if (!this.unlockedPrimaries.includes(weaponId)) {
        this.unlockedPrimaries.push(weaponId);
      }
      this.primaryIndex = this.unlockedPrimaries.indexOf(weaponId);
      this.primaryState = this._makeWeaponState(weaponId);
      this.activeSlot = 1;
    }
    this.isReloading = false;
    this.audio.playBoltCycle();
    this._rebuildViewmodel();
  }

  cyclePrimary() {
    if (this.unlockedPrimaries.length <= 1) return;
    this.primaryIndex = (this.primaryIndex + 1) % this.unlockedPrimaries.length;
    const nextId = this.unlockedPrimaries[this.primaryIndex];
    this.primaryState = this._makeWeaponState(nextId);
    this.activeSlot = 1;
    this.isReloading = false;
    this.audio.playBoltCycle();
    this._rebuildViewmodel();
  }

  resupplyAll() {
    if (this.primaryState) {
      this.primaryState.mag = this.primaryState.magSize;
      this.primaryState.reserve = this.primaryState.reserveMax;
    }
    if (this.secondaryState) {
      this.secondaryState.mag = this.secondaryState.magSize;
      this.secondaryState.reserve = this.secondaryState.reserveMax;
    }
    this.fragCount = Math.max(this.fragCount, 4);
    this.smokeCount = Math.max(this.smokeCount, 3);
    this.audio.playReload(false);
  }

  switchSlot(slot) {
    if (slot !== 1 && slot !== 2) return;
    if (this.activeSlot === slot) return;
    this.activeSlot = slot;
    this.isReloading = false;
    this.reloadTimer = 0;
    this.isAds = false;
    this.hud.setScopeVisible(false);
    this.audio.playBoltCycle();
    this._rebuildViewmodel();
  }

  getActiveWeapon() {
    return this.activeSlot === 1 ? this.primaryState : this.secondaryState;
  }

  _rebuildViewmodel() {
    if (this.currentVmMesh) {
      this.vmRoot.remove(this.currentVmMesh);
      this.currentVmMesh = null;
    }
    const wpn = this.getActiveWeapon();
    if (!wpn) return;

    const cloned = this.assetManager.cloneAsset(wpn.assetKey);
    if (cloned) {
      this.currentVmMesh = cloned.object;
      this.currentVmMesh.scale.setScalar(wpn.vmScale || 0.55);
      this.currentVmMesh.traverse((c) => {
        if (c.isMesh) {
          c.castShadow = false;
          c.frustumCulled = false;
        }
      });
      this.vmRoot.add(this.currentVmMesh);
    }
  }

  startReload() {
    const wpn = this.getActiveWeapon();
    if (!wpn || this.isReloading) return;
    if (wpn.mag >= wpn.magSize || wpn.reserve <= 0) return;
    this.isReloading = true;
    this.reloadTimer = wpn.reloadTime;
    this.isAds = false;
    this.hud.setScopeVisible(false);
    this.audio.playReload(Boolean(wpn.isGarand));
  }

  throwGrenade(kind = 'frag') {
    if (kind === 'frag') {
      if (this.fragCount <= 0) return;
      this.fragCount--;
    } else {
      if (this.smokeCount <= 0) return;
      this.smokeCount--;
    }

    this.audio.playGrenadePin();
    const assetKey = kind === 'frag' ? 'wpn_m24_grenade' : 'map_m43_grenade_frag';
    const cloned = this.assetManager.cloneAsset(assetKey);
    let mesh;
    if (cloned) {
      mesh = cloned.object;
    } else {
      mesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.05, 0.22, 8),
        new THREE.MeshStandardMaterial({ color: kind === 'frag' ? 0x4b5838 : 0x7a8078, flatShading: true })
      );
    }

    const dir = new THREE.Vector3();
    this.camera.getWorldDirection(dir);
    const start = new THREE.Vector3();
    this.camera.getWorldPosition(start);
    start.addScaledVector(dir, 0.7);
    start.y -= 0.12;

    mesh.position.copy(start);
    this.scene.add(mesh);

    const vel = dir.multiplyScalar(19.5);
    vel.y += 4.6;

    this.grenades.push({
      kind,
      mesh,
      vel,
      fuse: kind === 'frag' ? 2.5 : 1.7,
      bounced: false,
    });
  }

  tryFire(onRecoilCamera) {
    const wpn = this.getActiveWeapon();
    if (!wpn || this.isReloading || this.fireCooldown > 0) return;
    if (!wpn.auto && this.semiLatch) return;

    if (wpn.mag <= 0) {
      this.semiLatch = true;
      this.audio.playDryFire();
      if (wpn.reserve > 0) this.startReload();
      return;
    }

    wpn.mag--;
    this.semiLatch = true;
    this.fireCooldown = 60 / wpn.rpm;

    this.audio.playGunshot(wpn.weaponClass, 0);
    if (wpn.boltAction) this.audio.playBoltCycle();
    if (wpn.isGarand && wpn.mag === 0) this.audio.playGarandPing();

    // Recoil kick & dynamic spread
    this.recoilBack = Math.min(0.16, this.recoilBack + wpn.recoilKick);
    this.recoilTilt = Math.min(0.24, this.recoilTilt + wpn.recoilPitch * 2.2);
    this.dynamicSpread = Math.min(0.055, this.dynamicSpread + wpn.hipSpread * 0.35);

    const adsMult = 1 - this.adsFactor * 0.42;
    if (onRecoilCamera) {
      onRecoilCamera(
        wpn.recoilPitch * adsMult,
        (Math.random() - 0.5) * 2 * wpn.recoilYaw * adsMult
      );
    }

    // Muzzle flash
    this.flashTimer = 0.048;
    const muzzleOffset = new THREE.Vector3(
      this.vmRoot.position.x,
      this.vmRoot.position.y + 0.04,
      this.vmRoot.position.z - 0.42
    );
    this.muzzleFlashMesh.position.copy(muzzleOffset);
    this.muzzleFlashMesh.rotation.z = Math.random() * Math.PI;
    this.muzzleFlashMesh.material.opacity = 0.95;
    this.muzzleLight.position.copy(muzzleOffset);
    this.muzzleLight.intensity = 3.6;

    // Spawn ballistic projectile in WASM engine
    const spread = THREE.MathUtils.lerp(wpn.hipSpread, wpn.adsSpread, this.adsFactor) + this.dynamicSpread * (1 - this.adsFactor * 0.8);
    const origin = new THREE.Vector3();
    const forward = new THREE.Vector3();
    this.camera.getWorldPosition(origin);
    this.camera.getWorldDirection(forward);

    forward.x += (Math.random() - 0.5) * spread;
    forward.y += (Math.random() - 0.5) * spread;
    forward.z += (Math.random() - 0.5) * spread;
    forward.normalize();

    this.wasm.spawnProjectile({
      x: origin.x + forward.x * 0.4,
      y: origin.y + forward.y * 0.4,
      z: origin.z + forward.z * 0.4,
      vx: forward.x * wpn.muzzleVel,
      vy: forward.y * wpn.muzzleVel,
      vz: forward.z * wpn.muzzleVel,
      life: 1.8,
      gravityScale: wpn.weaponClass === 'sniper' || wpn.weaponClass === 'at_rifle' ? 0.35 : 0.85,
      damage: wpn.damage,
      owner: 'player',
      weaponClass: wpn.weaponClass,
      antiArmor: Boolean(wpn.antiArmor),
    });

    this._spawnTracer(origin.clone().addScaledVector(forward, 0.8), forward, wpn.muzzleVel);
    this._ejectBrassCasing();

    if (wpn.mag === 0 && wpn.reserve > 0) {
      setTimeout(() => {
        if (this.getActiveWeapon() === wpn && wpn.mag === 0) this.startReload();
      }, 240);
    }
  }

  _spawnTracer(start, dir, speed, color = 0xffe49c) {
    const len = Math.min(5.5, speed * 0.01);
    const end = start.clone().addScaledVector(dir, len);
    const geo = new THREE.BufferGeometry().setFromPoints([start, end]);
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.85 });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    this.tracers.push({ line, dir: dir.clone(), speed: Math.min(240, speed * 0.55), life: 0.14 });
  }

  spawnExternalTracer(start, dir, color = 0xff7b4a) {
    this._spawnTracer(start, dir, 310, color);
  }

  _ejectBrassCasing() {
    const mesh = new THREE.Mesh(this._casingGeo, this._casingMat);
    const wp = new THREE.Vector3();
    this.camera.getWorldPosition(wp);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion);
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
    mesh.position.copy(wp).addScaledVector(right, 0.22).addScaledVector(fwd, 0.32);
    mesh.position.y -= 0.12;
    this.scene.add(mesh);

    const vel = right.multiplyScalar(1.8 + Math.random() * 1.1);
    vel.y += 1.6 + Math.random() * 0.8;
    this.casings.push({ mesh, vel, life: 0.75 });
  }

  _detonateSmokeScreen(pos) {
    this.audio.playSmokeHiss();
    this.wasm.addSmokeVolume(pos.x, pos.y + 1.6, pos.z, 7.5, 14.5);

    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2 + Math.random() * 0.4;
      const rad = Math.random() * 3.8;
      const puff = new THREE.Mesh(this._smokeGeo, this._smokeMat.clone());
      puff.position.set(
        pos.x + Math.cos(ang) * rad,
        pos.y + 0.8 + Math.random() * 1.6,
        pos.z + Math.sin(ang) * rad
      );
      puff.scale.setScalar(0.5);
      this.scene.add(puff);
      this.smokePuffs.push({
        mesh: puff,
        targetScale: 2.3 + Math.random() * 1.9,
        vy: 0.22 + Math.random() * 0.25,
        age: 0,
        maxAge: 14.0 + Math.random() * 1.5,
      });
    }
  }

  clearWorldFX() {
    for (const c of this.casings) this.scene.remove(c.mesh);
    for (const t of this.tracers) {
      this.scene.remove(t.line);
      t.line.geometry.dispose();
    }
    for (const g of this.grenades) this.scene.remove(g.mesh);
    for (const s of this.smokePuffs) this.scene.remove(s.mesh);
    this.casings.length = 0;
    this.tracers.length = 0;
    this.grenades.length = 0;
    this.smokePuffs.length = 0;
  }

  update(dt, moveSpeed, sprinting, getTerrainHeight, onRecoilCamera) {
    const wpn = this.getActiveWeapon();
    if (!wpn) return;

    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    this.dynamicSpread = Math.max(0, this.dynamicSpread - dt * 0.085);

    if (this.isReloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.isReloading = false;
        const needed = wpn.magSize - wpn.mag;
        const take = Math.min(needed, wpn.reserve);
        wpn.mag += take;
        wpn.reserve -= take;
      }
    } else if (this.isFiringHeld) {
      this.tryFire(onRecoilCamera);
    }

    // ADS interpolation & FOV zoom
    const wantAds = this.isAds && !this.isReloading && !sprinting;
    this.adsFactor = THREE.MathUtils.lerp(this.adsFactor, wantAds ? 1 : 0, Math.min(1, dt * 13));
    const targetFov = THREE.MathUtils.lerp(72, wpn.adsFov || 54, this.adsFactor);
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = targetFov;
      this.camera.updateProjectionMatrix();
    }

    const showSniperScope = Boolean(wpn.scoped) && this.adsFactor > 0.82;
    this.hud.setScopeVisible(showSniperScope);
    if (this.currentVmMesh) {
      this.currentVmMesh.visible = !showSniperScope;
    }

    // Viewmodel sway, walk bob, recoil recovery & reload dip
    this.recoilBack = THREE.MathUtils.lerp(this.recoilBack, 0, Math.min(1, dt * 14));
    this.recoilTilt = THREE.MathUtils.lerp(this.recoilTilt, 0, Math.min(1, dt * 12));

    if (moveSpeed > 0.4) {
      this.bobPhase += dt * (sprinting ? 13 : 8.5);
    }
    const bobAmp = (moveSpeed > 0.4 ? (sprinting ? 0.018 : 0.009) : 0.002) * (1 - this.adsFactor * 0.8);
    const bobX = Math.cos(this.bobPhase * 0.5) * bobAmp;
    const bobY = Math.abs(Math.sin(this.bobPhase)) * bobAmp;

    const tx = THREE.MathUtils.lerp(wpn.vmOffset[0], wpn.adsOffset[0], this.adsFactor) + bobX;
    const ty =
      THREE.MathUtils.lerp(wpn.vmOffset[1], wpn.adsOffset[1], this.adsFactor) -
      bobY -
      (this.isReloading ? 0.14 : 0);
    const tz = THREE.MathUtils.lerp(wpn.vmOffset[2], wpn.adsOffset[2], this.adsFactor) + this.recoilBack;

    this.vmRoot.position.set(tx, ty, tz);
    this.vmRoot.rotation.set(
      this.recoilTilt - (this.isReloading ? 0.45 : sprinting ? 0.14 : 0),
      sprinting && !this.isAds ? 0.28 : 0,
      bobX * 1.4
    );

    // Muzzle flash fade
    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
      if (this.flashTimer <= 0) {
        this.muzzleFlashMesh.material.opacity = 0;
        this.muzzleLight.intensity = 0;
      }
    }

    // Update brass casings
    for (let i = this.casings.length - 1; i >= 0; i--) {
      const c = this.casings[i];
      c.life -= dt;
      c.vel.y -= 9.8 * dt;
      c.mesh.position.addScaledVector(c.vel, dt);
      c.mesh.rotation.x += dt * 14;
      c.mesh.rotation.z += dt * 11;
      if (c.life <= 0) {
        this.scene.remove(c.mesh);
        this.casings.splice(i, 1);
      }
    }

    // Update tracers
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const tr = this.tracers[i];
      tr.life -= dt;
      tr.line.position.addScaledVector(tr.dir, tr.speed * dt);
      if (tr.life <= 0) {
        this.scene.remove(tr.line);
        tr.line.geometry.dispose();
        this.tracers.splice(i, 1);
      }
    }

    // Update thrown Frag [G] & Smoke [T] grenades
    for (let i = this.grenades.length - 1; i >= 0; i--) {
      const g = this.grenades[i];
      g.fuse -= dt;
      g.vel.y -= 13.5 * dt;
      g.mesh.position.addScaledVector(g.vel, dt);
      g.mesh.rotation.x += dt * 7;
      g.mesh.rotation.z += dt * 5;

      const groundY = getTerrainHeight(g.mesh.position.x, g.mesh.position.z) + 0.12;
      if (g.mesh.position.y < groundY) {
        g.mesh.position.y = groundY;
        g.vel.y *= -0.35;
        g.vel.x *= 0.62;
        g.vel.z *= 0.62;
        if (!g.bounced) {
          g.bounced = true;
          this.audio.playFootstep('concrete', false);
        }
      }

      if (g.fuse <= 0) {
        const pos = g.mesh.position.clone();
        this.scene.remove(g.mesh);
        this.grenades.splice(i, 1);
        if (g.kind === 'frag') {
          if (this.onExplosion) this.onExplosion(pos, 8.5, 165, 'player');
        } else {
          this._detonateSmokeScreen(pos);
        }
      }
    }

    // Update billowing 3D matte smoke puffs
    for (let i = this.smokePuffs.length - 1; i >= 0; i--) {
      const s = this.smokePuffs[i];
      s.age += dt;
      if (s.age >= s.maxAge) {
        this.scene.remove(s.mesh);
        this.smokePuffs.splice(i, 1);
        continue;
      }
      const grow = Math.min(1, s.age / 1.4);
      const sc = THREE.MathUtils.lerp(0.5, s.targetScale, grow);
      s.mesh.scale.setScalar(sc);
      s.mesh.position.y += s.vy * dt * (1 - grow * 0.6);
      s.mesh.rotation.y += dt * 0.25;
      if (s.age > s.maxAge - 2.4) {
        s.mesh.material.opacity = Math.max(0, ((s.maxAge - s.age) / 2.4) * 0.86);
      }
    }

    // Crosshair & HUD sync
    const spreadPx =
      (THREE.MathUtils.lerp(wpn.hipSpread, wpn.adsSpread, this.adsFactor) + this.dynamicSpread) * 420 +
      (moveSpeed > 0.5 ? 5 : 0);
    this.hud.updateCrosshairSpread(spreadPx, this.adsFactor);
    this.hud.updateWeaponsHUD(
      this.primaryState,
      this.secondaryState,
      this.activeSlot,
      this.fragCount,
      this.smokeCount,
      this.isReloading
    );
  }
}
