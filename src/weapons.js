// src/weapons.js
// Faction-Accurate WWII Weapon Arsenal (Allied vs German/Axis Subfolders + Flamethrower),
// 3D Low-Poly First-Person Arms & Hands, Unrestricted 2-Slot Loadout, Full-Auto, ADS/Scope,
// Frag [G] & Vision-Blocking Smoke [T] Grenades (for Player + Allied AI + Enemy AI!)

import * as THREE from 'three';

export const WEAPON_CATALOG = {
  // ==================== ALLIED FACTION WEAPONS ====================
  m1_garand: {
    id: 'm1_garand', name: 'M1 GARAND', faction: 'allied', assetKey: 'wpn_m1_garand', weaponClass: 'rifle',
    auto: false, isGarand: true, rpm: 290, damage: 68, muzzleVel: 780, magSize: 8, reserveMax: 96, reloadTime: 1.85,
    recoilPitch: 0.032, recoilYaw: 0.009, recoilKick: 0.056, hipSpread: 0.019, adsSpread: 0.002, adsFov: 48,
    vmOffset: [0.20, -0.20, -0.46], adsOffset: [0.0, -0.125, -0.34],
  },
  mosin: {
    id: 'mosin', name: 'MOSIN-NAGANT M91/30', faction: 'allied', assetKey: 'wpn_mosin', weaponClass: 'rifle',
    auto: false, boltAction: true, rpm: 62, damage: 96, muzzleVel: 860, magSize: 5, reserveMax: 60, reloadTime: 2.2,
    recoilPitch: 0.048, recoilYaw: 0.01, recoilKick: 0.072, hipSpread: 0.022, adsSpread: 0.001, adsFov: 46,
    vmOffset: [0.20, -0.20, -0.48], adsOffset: [0.0, -0.125, -0.36],
  },
  mosin_sniper: {
    id: 'mosin_sniper', name: 'MOSIN PU SNIPER', faction: 'allied', assetKey: 'wpn_mosin_sniper', weaponClass: 'sniper',
    auto: false, boltAction: true, scoped: true, rpm: 56, damage: 118, muzzleVel: 920, magSize: 5, reserveMax: 50, reloadTime: 2.35,
    recoilPitch: 0.052, recoilYaw: 0.01, recoilKick: 0.076, hipSpread: 0.034, adsSpread: 0.0003, adsFov: 20,
    vmOffset: [0.21, -0.20, -0.47], adsOffset: [0.0, -0.13, -0.34],
  },
  springfield: {
    id: 'springfield', name: 'M1903 SPRINGFIELD', faction: 'allied', assetKey: 'wpn_springfield', weaponClass: 'rifle',
    auto: false, boltAction: true, rpm: 64, damage: 98, muzzleVel: 850, magSize: 5, reserveMax: 60, reloadTime: 2.15,
    recoilPitch: 0.048, recoilYaw: 0.01, recoilKick: 0.072, hipSpread: 0.022, adsSpread: 0.001, adsFov: 46,
    vmOffset: [0.20, -0.20, -0.48], adsOffset: [0.0, -0.125, -0.36],
  },
  m1_carbine: {
    id: 'm1_carbine', name: 'M1 CARBINE', faction: 'allied', assetKey: 'wpn_m1_carbine', weaponClass: 'rifle',
    auto: true, rpm: 600, damage: 44, muzzleVel: 610, magSize: 15, reserveMax: 150, reloadTime: 1.6,
    recoilPitch: 0.018, recoilYaw: 0.008, recoilKick: 0.036, hipSpread: 0.018, adsSpread: 0.0025, adsFov: 50,
    vmOffset: [0.20, -0.19, -0.45], adsOffset: [0.0, -0.125, -0.34],
  },
  ppsh41: {
    id: 'ppsh41', name: 'PPSh-41', faction: 'allied', assetKey: 'wpn_ppsh41_lp', weaponClass: 'smg',
    auto: true, rpm: 800, damage: 24, muzzleVel: 460, magSize: 71, reserveMax: 284, reloadTime: 2.25,
    recoilPitch: 0.012, recoilYaw: 0.009, recoilKick: 0.030, hipSpread: 0.03, adsSpread: 0.006, adsFov: 54,
    vmOffset: [0.21, -0.20, -0.44], adsOffset: [0.0, -0.128, -0.34],
  },
  ppsh41_hd: {
    id: 'ppsh41_hd', name: 'PPSh-41 GUARDS', faction: 'allied', assetKey: 'wpn_ppsh41_hd', weaponClass: 'smg',
    auto: true, rpm: 800, damage: 26, muzzleVel: 470, magSize: 71, reserveMax: 284, reloadTime: 2.2,
    recoilPitch: 0.012, recoilYaw: 0.009, recoilKick: 0.030, hipSpread: 0.028, adsSpread: 0.0055, adsFov: 54,
    vmOffset: [0.21, -0.20, -0.44], adsOffset: [0.0, -0.128, -0.34],
  },
  thompson_m1a1: {
    id: 'thompson_m1a1', name: 'THOMPSON M1A1', faction: 'allied', assetKey: 'wpn_thompson_m1a1', weaponClass: 'smg',
    auto: true, rpm: 720, damage: 32, muzzleVel: 390, magSize: 30, reserveMax: 180, reloadTime: 1.85,
    recoilPitch: 0.015, recoilYaw: 0.009, recoilKick: 0.036, hipSpread: 0.025, adsSpread: 0.005, adsFov: 54,
    vmOffset: [0.21, -0.20, -0.44], adsOffset: [0.0, -0.128, -0.33],
  },
  owen: {
    id: 'owen', name: 'OWEN SMG', faction: 'allied', assetKey: 'wpn_owen', weaponClass: 'smg',
    auto: true, rpm: 700, damage: 28, muzzleVel: 410, magSize: 33, reserveMax: 198, reloadTime: 1.8,
    recoilPitch: 0.014, recoilYaw: 0.008, recoilKick: 0.032, hipSpread: 0.023, adsSpread: 0.005, adsFov: 54,
    vmOffset: [0.21, -0.21, -0.43], adsOffset: [0.012, -0.140, -0.34],
  },
  bar_m1918: {
    id: 'bar_m1918', name: 'BAR M1918A2', faction: 'allied', assetKey: 'wpn_bar_m1918', weaponClass: 'lmg',
    auto: true, rpm: 850, damage: 44, muzzleVel: 760, magSize: 20, reserveMax: 180, reloadTime: 2.3,
    recoilPitch: 0.018, recoilYaw: 0.009, recoilKick: 0.042, hipSpread: 0.026, adsSpread: 0.004, adsFov: 52,
    vmOffset: [0.21, -0.21, -0.48], adsOffset: [0.0, -0.135, -0.36],
  },
  bren: {
    id: 'bren', name: 'BREN MK II LMG', faction: 'allied', assetKey: 'wpn_bren', weaponClass: 'lmg',
    auto: true, rpm: 850, damage: 42, muzzleVel: 740, magSize: 30, reserveMax: 210, reloadTime: 2.45,
    recoilPitch: 0.017, recoilYaw: 0.009, recoilKick: 0.040, hipSpread: 0.028, adsSpread: 0.004, adsFov: 52,
    vmOffset: [0.22, -0.22, -0.48], adsOffset: [0.014, -0.148, -0.37],
  },
  pzb39: {
    id: 'pzb39', name: 'PzB-39 ANTI-TANK', faction: 'allied', assetKey: 'wpn_pzb39', weaponClass: 'at_rifle',
    auto: false, boltAction: true, antiArmor: true, rpm: 42, damage: 245, muzzleVel: 1120, magSize: 5, reserveMax: 30, reloadTime: 2.75,
    recoilPitch: 0.085, recoilYaw: 0.015, recoilKick: 0.11, hipSpread: 0.04, adsSpread: 0.0015, adsFov: 42,
    vmOffset: [0.22, -0.22, -0.50], adsOffset: [0.0, -0.140, -0.38],
  },
  m1911: {
    id: 'm1911', name: 'COLT M1911', faction: 'allied', assetKey: 'wpn_m1911', weaponClass: 'pistol',
    auto: false, rpm: 360, damage: 40, muzzleVel: 320, magSize: 7, reserveMax: 70, reloadTime: 1.3,
    recoilPitch: 0.024, recoilYaw: 0.008, recoilKick: 0.036, hipSpread: 0.017, adsSpread: 0.003, adsFov: 56,
    vmOffset: [0.13, -0.165, -0.34], adsOffset: [0.0, -0.118, -0.27],
  },
  webley: {
    id: 'webley', name: 'WEBLEY MK. VI', faction: 'allied', assetKey: 'wpn_webley', weaponClass: 'pistol',
    auto: false, rpm: 240, damage: 54, muzzleVel: 340, magSize: 6, reserveMax: 60, reloadTime: 1.75,
    recoilPitch: 0.034, recoilYaw: 0.01, recoilKick: 0.048, hipSpread: 0.019, adsSpread: 0.0028, adsFov: 56,
    vmOffset: [0.13, -0.165, -0.34], adsOffset: [0.0, -0.118, -0.27],
  },

  // ==================== GERMAN / AXIS FACTION WEAPONS ====================
  stg44: {
    id: 'stg44', name: 'StG-44', faction: 'axis', assetKey: 'wpn_stg44', weaponClass: 'rifle',
    auto: true, rpm: 640, damage: 38, muzzleVel: 685, magSize: 30, reserveMax: 180, reloadTime: 1.95,
    recoilPitch: 0.016, recoilYaw: 0.009, recoilKick: 0.038, hipSpread: 0.022, adsSpread: 0.0035, adsFov: 52,
    vmOffset: [0.21, -0.20, -0.46], adsOffset: [0.0, -0.130, -0.35],
  },
  mg42: {
    id: 'mg42', name: 'MG-42 BUZZSAW', faction: 'axis', assetKey: 'wpn_mg42', weaponClass: 'lmg',
    auto: true, rpm: 1050, damage: 34, muzzleVel: 780, magSize: 100, reserveMax: 300, reloadTime: 3.1,
    recoilPitch: 0.014, recoilYaw: 0.011, recoilKick: 0.038, hipSpread: 0.034, adsSpread: 0.0055, adsFov: 52,
    vmOffset: [0.22, -0.22, -0.49], adsOffset: [0.0, -0.142, -0.38],
  },
  gewehr43: {
    id: 'gewehr43', name: 'GEWEHR 43', faction: 'axis', assetKey: 'wpn_gewehr43', weaponClass: 'rifle',
    auto: false, rpm: 280, damage: 64, muzzleVel: 775, magSize: 10, reserveMax: 100, reloadTime: 1.9,
    recoilPitch: 0.032, recoilYaw: 0.009, recoilKick: 0.054, hipSpread: 0.019, adsSpread: 0.002, adsFov: 48,
    vmOffset: [0.20, -0.20, -0.46], adsOffset: [0.0, -0.125, -0.35],
  },
  kar98k: {
    id: 'kar98k', name: 'KAR98K', faction: 'axis', assetKey: 'wpn_kar98k', weaponClass: 'rifle',
    auto: false, boltAction: true, rpm: 64, damage: 98, muzzleVel: 850, magSize: 5, reserveMax: 60, reloadTime: 2.2,
    recoilPitch: 0.048, recoilYaw: 0.01, recoilKick: 0.072, hipSpread: 0.024, adsSpread: 0.001, adsFov: 46,
    vmOffset: [0.20, -0.20, -0.48], adsOffset: [0.0, -0.125, -0.36],
  },
  kar98k_zf4: {
    id: 'kar98k_zf4', name: 'KAR98K SNIPER', faction: 'axis', assetKey: 'wpn_kar98k', weaponClass: 'sniper',
    auto: false, boltAction: true, scoped: true, rpm: 56, damage: 118, muzzleVel: 920, magSize: 5, reserveMax: 50, reloadTime: 2.35,
    recoilPitch: 0.052, recoilYaw: 0.01, recoilKick: 0.076, hipSpread: 0.034, adsSpread: 0.0003, adsFov: 20,
    vmOffset: [0.21, -0.20, -0.47], adsOffset: [0.0, -0.130, -0.34],
  },
  mp40: {
    id: 'mp40', name: 'MP-40', faction: 'axis', assetKey: 'wpn_mp40', weaponClass: 'smg',
    auto: true, rpm: 620, damage: 29, muzzleVel: 410, magSize: 32, reserveMax: 192, reloadTime: 1.8,
    recoilPitch: 0.014, recoilYaw: 0.008, recoilKick: 0.034, hipSpread: 0.022, adsSpread: 0.0045, adsFov: 54,
    vmOffset: [0.21, -0.21, -0.44], adsOffset: [0.0, -0.132, -0.34],
  },
  sten: {
    id: 'sten', name: 'STEN MK II', faction: 'axis', assetKey: 'wpn_sten', weaponClass: 'smg',
    auto: true, rpm: 620, damage: 28, muzzleVel: 390, magSize: 32, reserveMax: 192, reloadTime: 1.75,
    recoilPitch: 0.014, recoilYaw: 0.008, recoilKick: 0.034, hipSpread: 0.023, adsSpread: 0.0048, adsFov: 54,
    vmOffset: [0.21, -0.21, -0.44], adsOffset: [0.0, -0.132, -0.34],
  },
  thompson_1928: {
    id: 'thompson_1928', name: 'THOMPSON M1928', faction: 'axis', assetKey: 'wpn_thompson_1928', weaponClass: 'smg',
    auto: true, rpm: 780, damage: 31, muzzleVel: 395, magSize: 50, reserveMax: 200, reloadTime: 2.1,
    recoilPitch: 0.015, recoilYaw: 0.01, recoilKick: 0.036, hipSpread: 0.026, adsSpread: 0.0052, adsFov: 54,
    vmOffset: [0.21, -0.20, -0.44], adsOffset: [0.0, -0.128, -0.33],
  },
  browning_m1917: {
    id: 'browning_m1917', name: 'BROWNING M1917', faction: 'axis', assetKey: 'wpn_browning_m1917', weaponClass: 'lmg',
    auto: true, rpm: 860, damage: 42, muzzleVel: 760, magSize: 100, reserveMax: 300, reloadTime: 3.0,
    recoilPitch: 0.018, recoilYaw: 0.01, recoilKick: 0.044, hipSpread: 0.032, adsSpread: 0.0055, adsFov: 52,
    vmOffset: [0.23, -0.23, -0.48], adsOffset: [0.0, -0.150, -0.38],
  },
  luger_p08: {
    id: 'luger_p08', name: 'LUGER P08', faction: 'axis', assetKey: 'wpn_luger_p08', weaponClass: 'pistol',
    auto: false, rpm: 380, damage: 36, muzzleVel: 350, magSize: 8, reserveMax: 80, reloadTime: 1.35,
    recoilPitch: 0.022, recoilYaw: 0.007, recoilKick: 0.032, hipSpread: 0.016, adsSpread: 0.0028, adsFov: 56,
    vmOffset: [0.17, -0.18, -0.35], adsOffset: [0.0, -0.118, -0.27],
  },
  mauser_c96: {
    id: 'mauser_c96', name: 'MAUSER C96', faction: 'axis', assetKey: 'wpn_mauser_c96', weaponClass: 'pistol',
    auto: true, rpm: 640, damage: 34, muzzleVel: 420, magSize: 10, reserveMax: 100, reloadTime: 1.5,
    recoilPitch: 0.019, recoilYaw: 0.008, recoilKick: 0.032, hipSpread: 0.018, adsSpread: 0.0032, adsFov: 56,
    vmOffset: [0.17, -0.18, -0.35], adsOffset: [0.0, -0.118, -0.27],
  },
  tokarev: {
    id: 'tokarev', name: 'TOKAREV TT-30', faction: 'axis', assetKey: 'wpn_tokarev', weaponClass: 'pistol',
    auto: false, rpm: 370, damage: 39, muzzleVel: 420, magSize: 8, reserveMax: 80, reloadTime: 1.35,
    recoilPitch: 0.023, recoilYaw: 0.008, recoilKick: 0.034, hipSpread: 0.017, adsSpread: 0.003, adsFov: 56,
    vmOffset: [0.17, -0.18, -0.35], adsOffset: [0.0, -0.118, -0.27],
  },
  flamethrower: {
    id: 'flamethrower', name: 'FLAMMENWERFER 35', faction: 'axis', assetKey: 'wpn_flamethrower', weaponClass: 'flamer',
    auto: true, isFlamer: true, rpm: 760, damage: 16, muzzleVel: 26, magSize: 100, reserveMax: 200, reloadTime: 2.8,
    recoilPitch: 0.005, recoilYaw: 0.005, recoilKick: 0.015, hipSpread: 0.08, adsSpread: 0.05, adsFov: 62,
    vmOffset: [0.23, -0.24, -0.48], adsOffset: [0.10, -0.18, -0.40],
  },
};

export const FACTION_WEAPON_POOLS = {
  allied: {
    rifle: ['m1_garand', 'mosin', 'springfield', 'm1_carbine'],
    smg: ['ppsh41', 'ppsh41_hd', 'thompson_m1a1', 'owen'],
    sniper: ['mosin_sniper'],
    lmg: ['bar_m1918', 'bren'],
    pistol: ['m1911', 'webley'],
    at: ['pzb39'],
  },
  axis: {
    rifle: ['kar98k', 'gewehr43', 'stg44'],
    smg: ['mp40', 'stg44', 'sten'],
    sniper: ['kar98k_zf4'],
    lmg: ['mg42', 'browning_m1917'],
    pistol: ['luger_p08', 'mauser_c96', 'tokarev'],
    flamer: ['flamethrower'],
  },
};

export function pickRandomFactionWeapon(faction = 'allied', category = 'rifle') {
  const pool = FACTION_WEAPON_POOLS[faction]?.[category] || FACTION_WEAPON_POOLS[faction]?.rifle || ['m1_garand'];
  const id = pool[Math.floor(Math.random() * pool.length)];
  return WEAPON_CATALOG[id] || WEAPON_CATALOG.m1_garand;
}

export class WeaponSystem {
  constructor({ scene, camera, assetManager, wasm, audio, hud, onExplosion, onFlameDamage }) {
    this.scene = scene;
    this.camera = camera;
    this.assetManager = assetManager;
    this.wasm = wasm;
    this.audio = audio;
    this.hud = hud;
    this.onExplosion = onExplosion;
    this.onFlameDamage = onFlameDamage;

    this.activeSlot = 1;
    this.unlockedArsenal = ['m1_garand', 'ppsh41', 'thompson_m1a1'];
    this.arsenalCursor = 0;

    this.slot1State = null;
    this.slot2State = null;
    this.baseFov = Number(localStorage.getItem('waleron_fov') || 74);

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
    this.visible = true;

    this.vmRoot = new THREE.Group();
    this.camera.add(this.vmRoot);
    this.currentVmMesh = null;
    this.fpArmsGroup = this._buildFirstPersonArms();
    this.vmRoot.add(this.fpArmsGroup);

    // Compact sharp tapered radial starburst muzzle flash sprite (3x smaller, NEVER blocks crosshair!)
    const flashTex = this._createRadialMuzzleTexture();
    const flashMat = new THREE.MeshBasicMaterial({
      map: flashTex,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.muzzleFlashMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.082, 0.082), flashMat);
    this.vmRoot.add(this.muzzleFlashMesh);

    this.muzzleLight = new THREE.PointLight(0xffb452, 0, 8);
    this.viewmodelMuzzle = new THREE.Vector3();
    this.vmRoot.add(this.muzzleLight);
    this.flashTimer = 0;

    this.casings = [];
    this.tracers = [];
    this.grenades = [];
    this.smokePuffs = [];
    this.flamePuffs = [];

    this._casingGeo = new THREE.CylinderGeometry(0.006, 0.006, 0.030, 6);
    this._casingMat = new THREE.MeshStandardMaterial({ color: 0xd9a848, roughness: 0.4, metalness: 0.6, flatShading: true });
    this._smokeGeo = new THREE.IcosahedronGeometry(1.0, 1);
    this._smokeMat = new THREE.MeshStandardMaterial({
      color: 0xd5dbd3, roughness: 0.96, metalness: 0.0, flatShading: true, transparent: true, opacity: 0.88,
    });
    this._flameGeo = new THREE.DodecahedronGeometry(0.35, 0);
    this._tracerGeo = new THREE.BoxGeometry(0.032, 0.032, 1.0);

    // Pre-allocated Object Pools for zero-GC full-auto 900 RPM gunfire!
    this._tracerPool = [];
    for (let i = 0; i < 40; i++) {
      const m = new THREE.Mesh(
        this._tracerGeo,
        new THREE.MeshBasicMaterial({
          color: 0xffcf6b, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false,
        })
      );
      m.visible = false;
      m.frustumCulled = false;
      this.scene.add(m);
      this._tracerPool.push({ mesh: m, active: false });
    }
    this._casingPool = [];
    for (let i = 0; i < 24; i++) {
      const m = new THREE.Mesh(this._casingGeo, this._casingMat);
      m.visible = false;
      this.scene.add(m);
      this._casingPool.push({ mesh: m, active: false });
    }
    this._flamePool = [];
    for (let i = 0; i < 36; i++) {
      const m = new THREE.Mesh(
        this._flameGeo,
        new THREE.MeshBasicMaterial({ color: 0xffaa22, transparent: true, opacity: 0.9 })
      );
      m.visible = false;
      m.frustumCulled = false;
      this.scene.add(m);
      this._flamePool.push({ mesh: m, active: false });
    }
    this._tmpOrigin = new THREE.Vector3();
    this._tmpForward = new THREE.Vector3();
    this._tmpRight = new THREE.Vector3();
  }

  _createRadialMuzzleTexture() {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d');
    if (!ctx) return null;

    // Soft orange outer halo -> bright yellow-white inner core
    const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 30);
    g.addColorStop(0.0, 'rgba(255, 252, 230, 1.0)');
    g.addColorStop(0.22, 'rgba(255, 218, 120, 0.92)');
    g.addColorStop(0.50, 'rgba(255, 132, 32, 0.45)');
    g.addColorStop(1.0, 'rgba(255, 90, 10, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);

    // 6 razor-thin tapered starburst rays
    ctx.save();
    ctx.translate(32, 32);
    for (let i = 0; i < 6; i++) {
      ctx.rotate(Math.PI / 3);
      ctx.beginPath();
      ctx.moveTo(-2.2, 0);
      ctx.lineTo(0, -29);
      ctx.lineTo(2.2, 0);
      ctx.lineTo(0, 29);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255, 240, 185, 0.68)';
      ctx.fill();
    }
    ctx.restore();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _buildFirstPersonArms() {
    // Sculpted Tapered Low-Poly WWII Olive Military Sleeves with Angled Wrists & Leather Combat Gloves
    const arms = new THREE.Group();
    const sleeveMat = new THREE.MeshStandardMaterial({ color: 0x4f5b33, roughness: 0.90, metalness: 0.05, flatShading: true });
    const cuffMat = new THREE.MeshStandardMaterial({ color: 0x3b4426, roughness: 0.92, metalness: 0.05, flatShading: true });
    const gloveMat = new THREE.MeshStandardMaterial({ color: 0x2c221b, roughness: 0.84, metalness: 0.08, flatShading: true });
    const strapMat = new THREE.MeshStandardMaterial({ color: 0x5c462e, roughness: 0.86, metalness: 0.12, flatShading: true });

    // RIGHT ARM: Tapered olive wool sleeve -> stitched cuff -> angled leather glove wrapping trigger grip
    this.rightArm = new THREE.Group();
    const rForearm = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.048, 0.40, 8), sleeveMat);
    rForearm.rotation.set(Math.PI * 0.44, 0, -0.26);
    rForearm.position.set(0.086, -0.112, 0.225);
    const rCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.035, 0.046, 8), cuffMat);
    rCuff.rotation.set(Math.PI * 0.44, 0, -0.20);
    rCuff.position.set(0.034, -0.072, 0.088);
    const rWrist = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.030, 0.038, 7), strapMat);
    rWrist.rotation.set(Math.PI * 0.44, 0, -0.15);
    rWrist.position.set(0.022, -0.064, 0.058);
    const rPalm = new THREE.Mesh(new THREE.DodecahedronGeometry(0.036, 0), gloveMat);
    rPalm.scale.set(0.82, 0.95, 1.25);
    rPalm.rotation.set(-0.22, 0.14, -0.18);
    rPalm.position.set(0.010, -0.056, 0.022);
    const rFingers = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.022, 0.052, 6), gloveMat);
    rFingers.rotation.set(0.25, 0, Math.PI * 0.48);
    rFingers.position.set(-0.008, -0.064, -0.012);
    const rThumb = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.012, 0.048, 6), gloveMat);
    rThumb.rotation.set(Math.PI * 0.36, 0.28, 0.32);
    rThumb.position.set(-0.018, -0.030, 0.012);
    this.rightArm.add(rForearm, rCuff, rWrist, rPalm, rFingers, rThumb);

    // LEFT ARM: Tapered olive wool sleeve sweeping from bottom-left -> angled wrist -> gloved forend support hand
    this.leftArm = new THREE.Group();
    const lForearm = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.047, 0.46, 8), sleeveMat);
    lForearm.rotation.set(Math.PI * 0.42, 0, 0.60);
    lForearm.position.set(-0.185, -0.138, 0.045);
    const lCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.034, 0.046, 8), cuffMat);
    lCuff.rotation.set(Math.PI * 0.42, 0, 0.50);
    lCuff.position.set(-0.072, -0.082, -0.112);
    const lWrist = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.029, 0.038, 7), strapMat);
    lWrist.rotation.set(Math.PI * 0.42, 0, 0.42);
    lWrist.position.set(-0.046, -0.072, -0.145);
    const lPalm = new THREE.Mesh(new THREE.DodecahedronGeometry(0.035, 0), gloveMat);
    lPalm.scale.set(0.95, 0.78, 1.28);
    lPalm.rotation.set(0.12, -0.25, 0.28);
    lPalm.position.set(-0.016, -0.060, -0.185);
    const lFingers = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.021, 0.056, 6), gloveMat);
    lFingers.rotation.set(0.15, 0.2, -0.45);
    lFingers.position.set(0.015, -0.044, -0.192);
    const lThumb = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.012, 0.046, 6), gloveMat);
    lThumb.rotation.set(Math.PI * 0.34, -0.22, -0.35);
    lThumb.position.set(-0.030, -0.030, -0.178);
    this.leftArm.add(lForearm, lCuff, lWrist, lPalm, lFingers, lThumb);

    arms.add(this.rightArm, this.leftArm);
    arms.traverse((c) => {
      if (c.isMesh) { c.castShadow = false; c.frustumCulled = false; }
    });
    return arms;
  }

  setBaseFov(fov) {
    this.baseFov = THREE.MathUtils.clamp(fov, 60, 100);
    localStorage.setItem('waleron_fov', String(this.baseFov));
  }

  setVisible(vis) {
    this.visible = vis;
    this.vmRoot.visible = vis;
    if (!vis) {
      this.isAds = false;
      this.hud.setScopeVisible(false);
    }
  }

  _makeWeaponState(weaponId) {
    const def = WEAPON_CATALOG[weaponId] || WEAPON_CATALOG.m1_garand;
    return { ...def, mag: def.magSize, reserve: def.reserveMax };
  }

  equipLoadout(slot1Id = 'm1_garand', slot2Id = 'm1911', extraArsenal = [], frags = 3, smokes = 2) {
    this.unlockedArsenal = [...new Set([slot1Id, slot2Id, ...extraArsenal])];
    this.arsenalCursor = 0;
    this.slot1State = this._makeWeaponState(slot1Id);
    this.slot2State = this._makeWeaponState(slot2Id);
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
    if (!this.unlockedArsenal.includes(weaponId)) this.unlockedArsenal.push(weaponId);
    const newState = this._makeWeaponState(weaponId);
    if (this.activeSlot === 1) this.slot1State = newState;
    else this.slot2State = newState;
    this.isReloading = false;
    this.reloadTimer = 0;
    this.audio.playBoltCycle();
    this._rebuildViewmodel();
  }

  cycleActiveArsenal() {
    if (this.unlockedArsenal.length <= 1) return;
    this.arsenalCursor = (this.arsenalCursor + 1) % this.unlockedArsenal.length;
    this.pickupWeapon(this.unlockedArsenal[this.arsenalCursor]);
  }

  resupplyAll() {
    if (this.slot1State) { this.slot1State.mag = this.slot1State.magSize; this.slot1State.reserve = this.slot1State.reserveMax; }
    if (this.slot2State) { this.slot2State.mag = this.slot2State.magSize; this.slot2State.reserve = this.slot2State.reserveMax; }
    this.fragCount = Math.max(this.fragCount, 4);
    this.smokeCount = Math.max(this.smokeCount, 3);
    this.audio.playReload(false);
  }

  switchSlot(slot) {
    if ((slot !== 1 && slot !== 2) || this.activeSlot === slot) return;
    this.activeSlot = slot;
    this.isReloading = false;
    this.reloadTimer = 0;
    this.isAds = false;
    this.hud.setScopeVisible(false);
    this.audio.playBoltCycle();
    this._rebuildViewmodel();
  }

  getActiveWeapon() {
    return this.activeSlot === 1 ? this.slot1State : this.slot2State;
  }

  _rebuildViewmodel() {
    this.inspectTime = 0;
    if (this.currentVmMesh) {
      this.vmRoot.remove(this.currentVmMesh);
      this.currentVmMesh = null;
    }
    const wpn = this.getActiveWeapon();
    if (!wpn) return;

    const cloned = this.assetManager.cloneAsset(wpn.assetKey);
    const length = cloned?.dimensions.z ?? 0;
    this.viewmodelMuzzle.set(0, 0.035, -length * 0.5);
    if (cloned) {
      this.currentVmMesh = cloned.object;
      // All weapon GLBs are pre-normalized to real meters, upright +Y, barrel strictly forward -Z (zero manual ±PI/2 rotation!)
      this.currentVmMesh.position.set(0, 0, 0);
      this.currentVmMesh.rotation.set(0, 0, 0);
      this.currentVmMesh.scale.setScalar(1.0);
      this.viewmodelMuzzle.set(0, cloned.dimensions.y * 0.23, -length * 0.5);
      this.currentVmMesh.traverse((c) => {
        if (c.isMesh) { c.castShadow = false; c.frustumCulled = false; }
      });
      this.vmRoot.add(this.currentVmMesh);
    }

    if (wpn.weaponClass === 'pistol') {
      // Two-handed tactical Weaver pistol grip: left hand wraps firmly around right grip hand!
      this.leftArm.position.set(0.01, -0.01, 0.21);
      this.leftArm.rotation.set(0, -0.12, 0);
      this.rightArm.position.set(0, -0.01, 0.01);
    } else {
      // Two-handed rifle/SMG/LMG/Flamethrower grip: left hand extended forward cradling barrel handguard!
      this.leftArm.position.set(0, 0, 0.15 - length * 0.24);
      this.leftArm.rotation.set(0, 0, 0);
      this.rightArm.position.set(0, 0, length * 0.12);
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
    if (this.audio.playReloadSequence) {
      this.audio.playReloadSequence(wpn.reloadTime, wpn.weaponClass, Boolean(wpn.isGarand));
    } else {
      this.audio.playReload(Boolean(wpn.isGarand));
    }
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
    const assetKey = kind === 'frag' ? 'wpn_f1_grenade' : 'map_m43_grenade_frag';
    const cloned = this.assetManager.cloneAsset(assetKey);
    const mesh = cloned
      ? cloned.object
      : new THREE.Mesh(
          new THREE.CylinderGeometry(0.05, 0.05, 0.22, 8),
          new THREE.MeshStandardMaterial({ color: kind === 'frag' ? 0x4b5838 : 0x7a8078, flatShading: true })
        );

    const dir = new THREE.Vector3();
    const start = new THREE.Vector3();
    this.camera.getWorldDirection(dir);
    this.camera.getWorldPosition(start);
    start.addScaledVector(dir, 0.72);
    start.y -= 0.1;

    mesh.position.copy(start);
    this.scene.add(mesh);

    const vel = dir.multiplyScalar(20.5);
    vel.y += 4.8;

    this.grenades.push({ kind, owner: 'player', mesh, vel, fuse: kind === 'frag' ? 2.5 : 1.6, bounced: false });
  }

  spawnAiGrenade(origin, targetPos, kind = 'frag', owner = 'enemy') {
    const assetKey = owner === 'enemy' ? 'wpn_stielhandgranate' : 'wpn_f1_grenade';
    const cloned = this.assetManager.cloneAsset(assetKey);
    const mesh = cloned
      ? cloned.object
      : new THREE.Mesh(
          new THREE.CylinderGeometry(0.05, 0.05, 0.24, 6),
          new THREE.MeshStandardMaterial({ color: 0x3b4432, flatShading: true })
        );
    mesh.position.copy(origin);
    this.scene.add(mesh);

    const toTarget = new THREE.Vector3().subVectors(targetPos, origin);
    const horizDist = Math.hypot(toTarget.x, toTarget.z);
    const flightTime = THREE.MathUtils.clamp(horizDist / 16.5, 0.8, 2.0);
    const vel = new THREE.Vector3(
      toTarget.x / flightTime,
      (toTarget.y + 0.5 * 13.5 * flightTime * flightTime) / flightTime,
      toTarget.z / flightTime
    );

    this.grenades.push({ kind, owner, mesh, vel, fuse: flightTime + (kind === 'frag' ? 1.35 : 0.4), bounced: false });
  }

  getNearestIncomingGrenade(pos, excludeOwner = null) {
    let best = null;
    let bestD = 12.5;
    for (const g of this.grenades) {
      if (g.kind !== 'frag' || (excludeOwner && g.owner === excludeOwner)) continue;
      const d = g.mesh.position.distanceTo(pos);
      if (d < bestD) { bestD = d; best = { pos: g.mesh.position, dist: d, owner: g.owner }; }
    }
    return best;
  }

  spawnFlameStreamPuff(origin, dir, owner = 'enemy') {
    let slot = null;
    for (let i = 0; i < this._flamePool.length; i++) {
      if (!this._flamePool[i].active) { slot = this._flamePool[i]; break; }
    }
    if (!slot) return;
    slot.active = true;
    const mesh = slot.mesh;
    mesh.material.color.setHex(Math.random() < 0.45 ? 0xffaa22 : Math.random() < 0.7 ? 0xff5a14 : 0xffe46b);
    mesh.material.opacity = 0.9;
    mesh.position.copy(origin);
    mesh.scale.setScalar(0.35);
    mesh.visible = true;

    const vel = dir.clone().multiplyScalar(17 + Math.random() * 5);
    vel.x += (Math.random() - 0.5) * 2.2;
    vel.y += (Math.random() - 0.3) * 1.4;
    vel.z += (Math.random() - 0.5) * 2.2;

    this.flamePuffs.push({ slot, mesh, vel, age: 0, maxAge: 0.62, owner });
  }

  tryFire(onRecoilCamera) {
    if (!this.visible) return false;
    const wpn = this.getActiveWeapon();
    if (!wpn || this.isReloading || this.fireCooldown > 0) return false;
    if (!wpn.auto && this.semiLatch) return false;

    if (wpn.mag <= 0) {
      this.semiLatch = true;
      this.audio.playDryFire();
      if (wpn.reserve > 0) this.startReload();
      return false;
    }

    wpn.mag--;
    this.semiLatch = true;
    // Accumulator-safe cooldown addition (prevents framerate-capped slow auto fire!)
    const interval = 60 / wpn.rpm;
    this.fireCooldown = wpn.auto ? Math.max(0.01, this.fireCooldown + interval) : interval;

    const origin = this._tmpOrigin;
    const forward = this._tmpForward;
    this.camera.getWorldPosition(origin);
    this.camera.getWorldDirection(forward);

    // Player Flamethrower volumetric stream!
    if (wpn.isFlamer) {
      this.audio.playSmokeHiss();
      this.muzzleLight.intensity = 4.2;
      this.flashTimer = 0.08;
      this.spawnFlameStreamPuff(origin.clone().addScaledVector(forward, 0.8), forward, 'player');
      if (this.onFlameDamage) this.onFlameDamage(origin, forward, 13.5, 16, 'player');
      return true;
    }

    this.audio.playGunshot(wpn.weaponClass, 0);
    if (wpn.boltAction) this.audio.playBoltCycle();
    if (wpn.isGarand && wpn.mag === 0) this.audio.playGarandPing();

    this.recoilBack = Math.min(0.14, this.recoilBack + wpn.recoilKick);
    this.recoilTilt = Math.min(0.20, this.recoilTilt + wpn.recoilPitch * 2.0);
    this.dynamicSpread = Math.min(0.045, this.dynamicSpread + wpn.hipSpread * 0.28);

    const adsMult = 1 - this.adsFactor * 0.48;
    if (onRecoilCamera) {
      onRecoilCamera(wpn.recoilPitch * adsMult, (Math.random() - 0.5) * 2 * wpn.recoilYaw * adsMult);
    }

    // Compact 40ms radial starburst muzzle flash — NEVER blocks crosshair!
    this.flashTimer = 0.04;
    this.muzzleFlashMesh.position.copy(this.viewmodelMuzzle);
    this.muzzleFlashMesh.rotation.z = Math.random() * Math.PI * 2;
    this.muzzleFlashMesh.scale.setScalar(0.85 + Math.random() * 0.35);
    this.muzzleFlashMesh.material.opacity = 0.92;
    this.muzzleLight.position.copy(this.viewmodelMuzzle);
    this.muzzleLight.intensity = 3.2;

    const spread =
      THREE.MathUtils.lerp(wpn.hipSpread, wpn.adsSpread, this.adsFactor) +
      this.dynamicSpread * (1 - this.adsFactor * 0.85);

    forward.x += (Math.random() - 0.5) * spread;
    forward.y += (Math.random() - 0.5) * spread;
    forward.z += (Math.random() - 0.5) * spread;
    forward.normalize();

    this.wasm.spawnProjectile({
      x: origin.x + forward.x * 0.35,
      y: origin.y + forward.y * 0.35,
      z: origin.z + forward.z * 0.35,
      vx: forward.x * wpn.muzzleVel,
      vy: forward.y * wpn.muzzleVel,
      vz: forward.z * wpn.muzzleVel,
      life: 1.5,
      gravityScale: wpn.weaponClass === 'sniper' || wpn.weaponClass === 'at_rifle' ? 0.32 : 0.82,
      damage: wpn.damage,
      owner: 'player',
      weaponClass: wpn.weaponClass,
      antiArmor: Boolean(wpn.antiArmor),
    });

    this._spawnTracer(origin.clone().addScaledVector(forward, 0.85), forward, wpn.muzzleVel);
    this._ejectBrassCasing();

    if (wpn.mag === 0 && wpn.reserve > 0) {
      setTimeout(() => {
        if (this.getActiveWeapon() === wpn && wpn.mag === 0) this.startReload();
      }, 220);
    }
    return true;
  }

  _spawnTracer(start, dir, speed, color = 0xffcf6b) {
    // Object-pooled glowing amber/gold 3D tracer streak (zero per-shot allocations!)
    let slot = null;
    for (let i = 0; i < this._tracerPool.length; i++) {
      if (!this._tracerPool[i].active) { slot = this._tracerPool[i]; break; }
    }
    if (!slot) return;
    slot.active = true;
    const len = Math.min(6.0, Math.max(2.2, speed * 0.012));
    const streak = slot.mesh;
    streak.material.color.setHex(color);
    streak.scale.set(1, 1, len);
    streak.position.copy(start).addScaledVector(dir, len * 0.5);
    streak.lookAt(start.x + dir.x * (len + 1), start.y + dir.y * (len + 1), start.z + dir.z * (len + 1));
    streak.visible = true;
    this.tracers.push({ slot, line: streak, dir: dir.clone(), speed: Math.min(250, speed * 0.56), life: 0.13 });
  }

  spawnExternalTracer(start, dir, color = 0xff9238) {
    this._spawnTracer(start, dir, 300, color);
  }

  _ejectBrassCasing() {
    let slot = null;
    for (let i = 0; i < this._casingPool.length; i++) {
      if (!this._casingPool[i].active) { slot = this._casingPool[i]; break; }
    }
    if (!slot) return;
    slot.active = true;
    const mesh = slot.mesh;
    const wp = new THREE.Vector3();
    this.camera.getWorldPosition(wp);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion);
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
    mesh.position.copy(wp).addScaledVector(right, 0.22).addScaledVector(fwd, 0.32);
    mesh.position.y -= 0.12;
    mesh.visible = true;
    const vel = right.multiplyScalar(1.8 + Math.random() * 1.1);
    vel.y += 1.6 + Math.random() * 0.8;
    this.casings.push({ slot, mesh, vel, life: 0.65 });
  }

  _detonateSmokeScreen(pos) {
    this.audio.playSmokeHiss();
    this.wasm.addSmokeVolume(pos.x, pos.y + 1.8, pos.z, 8.8, 15.5);

    for (let i = 0; i < 18; i++) {
      const ang = (i / 18) * Math.PI * 2 + Math.random() * 0.4;
      const rad = Math.random() * 4.2;
      const puff = new THREE.Mesh(this._smokeGeo, this._smokeMat.clone());
      puff.position.set(pos.x + Math.cos(ang) * rad, pos.y + 0.8 + Math.random() * 1.8, pos.z + Math.sin(ang) * rad);
      puff.scale.setScalar(0.5);
      this.scene.add(puff);
      this.smokePuffs.push({
        mesh: puff,
        targetScale: 2.6 + Math.random() * 2.1,
        vy: 0.22 + Math.random() * 0.24,
        age: 0,
        maxAge: 15.0 + Math.random() * 1.5,
      });
    }
  }

  clearWorldFX() {
    for (const c of this.casings) {
      c.mesh.visible = false;
      if (c.slot) c.slot.active = false;
    }
    for (const t of this.tracers) {
      t.line.visible = false;
      if (t.slot) t.slot.active = false;
    }
    for (const g of this.grenades) this.scene.remove(g.mesh);
    for (const s of this.smokePuffs) this.scene.remove(s.mesh);
    for (const f of this.flamePuffs) {
      f.mesh.visible = false;
      if (f.slot) f.slot.active = false;
    }
    this.casings.length = 0;
    this.tracers.length = 0;
    this.grenades.length = 0;
    this.smokePuffs.length = 0;
    this.flamePuffs.length = 0;
  }

  update(dt, moveSpeed, sprinting, getTerrainHeight, onRecoilCamera) {
    const wpn = this.getActiveWeapon();
    if (!wpn) return;

    // True high-RPM accumulator for AUTO weapons (600-1050 RPM continuous fire even at 30 FPS!)
    if (this.fireCooldown > 0) {
      this.fireCooldown -= dt;
      if (this.fireCooldown < 0 && !this.isFiringHeld) this.fireCooldown = 0;
    }
    this.dynamicSpread = Math.max(0, this.dynamicSpread - dt * 0.09);

    if (this.visible) {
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
        let burstCap = 0;
        while (this.fireCooldown <= 0 && burstCap < 3) {
          if (!this.tryFire(onRecoilCamera)) break;
          burstCap++;
          if (!wpn.auto) break;
        }
      }

      const wantAds = this.isAds && !this.isReloading && !sprinting;
      this.adsFactor = THREE.MathUtils.lerp(this.adsFactor, wantAds ? 1 : 0, Math.min(1, dt * 14));
      const targetFov = THREE.MathUtils.lerp(this.baseFov, wpn.adsFov || 52, this.adsFactor);
      if (Math.abs(this.camera.fov - targetFov) > 0.05) {
        this.camera.fov = targetFov;
        this.camera.updateProjectionMatrix();
      }

      const showSniperScope = Boolean(wpn.scoped) && this.adsFactor > 0.82;
      this.hud.setScopeVisible(showSniperScope);
      this.vmRoot.visible = !showSniperScope;

      this.recoilBack = THREE.MathUtils.lerp(this.recoilBack, 0, Math.min(1, dt * 15));
      this.recoilTilt = THREE.MathUtils.lerp(this.recoilTilt, 0, Math.min(1, dt * 13));

      if (moveSpeed > 0.4) this.bobPhase += dt * (sprinting ? 13 : 8.5);
      const bobAmp = (moveSpeed > 0.4 ? (sprinting ? 0.017 : 0.008) : 0.0018) * (1 - this.adsFactor * 0.85);
      const bobX = Math.cos(this.bobPhase * 0.5) * bobAmp;
      const bobY = Math.abs(Math.sin(this.bobPhase)) * bobAmp;

      const tx = THREE.MathUtils.lerp(wpn.vmOffset[0], wpn.adsOffset[0], this.adsFactor) + bobX;
      const ty = THREE.MathUtils.lerp(wpn.vmOffset[1], wpn.adsOffset[1], this.adsFactor) - bobY - (this.isReloading ? 0.14 : 0);
      const tz = THREE.MathUtils.lerp(wpn.vmOffset[2], wpn.adsOffset[2], this.adsFactor) + this.recoilBack;

      this.vmRoot.position.set(tx, ty, tz);
      this.vmRoot.rotation.set(
        this.recoilTilt - (this.isReloading ? 0.46 : sprinting ? 0.12 : 0),
        sprinting && !this.isAds ? 0.25 : 0,
        bobX * 1.3
      );
      if (this.isAds || this.isReloading || this.isFiringHeld || sprinting) this.inspectTime = 0;
      if (this.inspectTime > 0) {
        this.inspectTime = Math.max(0, this.inspectTime - dt);
        const turn = Math.sin(Math.PI * this.inspectTime / 2) ** 2;
        this.vmRoot.rotation.y += turn * 1.12;
        this.vmRoot.rotation.z -= turn * 0.42;
        this.vmRoot.position.x -= turn * 0.13;
        this.vmRoot.position.y += turn * 0.08;
      }
    }

    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
      if (this.flashTimer <= 0) {
        this.muzzleFlashMesh.material.opacity = 0;
        this.muzzleLight.intensity = 0;
      }
    }

    // Update Pooled Flamethrower Volumetric Low-Poly Flame Stream Puffs (zero GC!)
    for (let i = this.flamePuffs.length - 1; i >= 0; i--) {
      const fp = this.flamePuffs[i];
      fp.age += dt;
      if (fp.age >= fp.maxAge) {
        fp.mesh.visible = false;
        if (fp.slot) fp.slot.active = false;
        this.flamePuffs.splice(i, 1);
        continue;
      }
      const p = fp.age / fp.maxAge;
      fp.vel.y += 2.2 * dt;
      fp.mesh.position.addScaledVector(fp.vel, dt);
      fp.mesh.scale.setScalar(0.35 + p * 2.2);
      fp.mesh.rotation.x += dt * 6;
      fp.mesh.rotation.y += dt * 5;
      fp.mesh.material.opacity = (1 - p) * 0.88;
      if (p > 0.6) fp.mesh.material.color.setHex(0x453a34); // Turns into dark heat smoke
    }

    for (let i = this.casings.length - 1; i >= 0; i--) {
      const c = this.casings[i];
      c.life -= dt;
      c.vel.y -= 9.8 * dt;
      c.mesh.position.addScaledVector(c.vel, dt);
      c.mesh.rotation.x += dt * 14;
      c.mesh.rotation.z += dt * 11;
      if (c.life <= 0) {
        c.mesh.visible = false;
        if (c.slot) c.slot.active = false;
        this.casings.splice(i, 1);
      }
    }

    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const tr = this.tracers[i];
      tr.life -= dt;
      tr.line.position.addScaledVector(tr.dir, tr.speed * dt);
      if (tr.life <= 0) {
        tr.line.visible = false;
        if (tr.slot) tr.slot.active = false;
        this.tracers.splice(i, 1);
      }
    }

    const stepDir = new THREE.Vector3();
    for (let i = this.grenades.length - 1; i >= 0; i--) {
      const g = this.grenades[i];
      g.fuse -= dt;
      g.vel.y -= 13.5 * dt;

      const stepLen = g.vel.length() * dt;
      if (stepLen > 0.001) {
        stepDir.copy(g.vel).normalize();
        const wallHit = this.wasm.raycastWorld(
          g.mesh.position.x, g.mesh.position.y, g.mesh.position.z,
          stepDir.x, stepDir.y, stepDir.z, stepLen + 0.14
        );
        if (wallHit) {
          const n = wallHit.normal;
          const dot = g.vel.x * n.x + g.vel.y * n.y + g.vel.z * n.z;
          g.vel.x = (g.vel.x - 2 * dot * n.x) * 0.48;
          g.vel.y = (g.vel.y - 2 * dot * n.y) * 0.48;
          g.vel.z = (g.vel.z - 2 * dot * n.z) * 0.48;
          this.audio.playFootstep('concrete', false);
        }
      }

      g.mesh.position.addScaledVector(g.vel, dt);
      g.mesh.rotation.x += dt * 7;
      g.mesh.rotation.z += dt * 5;

      const groundY = getTerrainHeight(g.mesh.position.x, g.mesh.position.z) + 0.12;
      if (g.mesh.position.y < groundY) {
        g.mesh.position.y = groundY;
        g.vel.y *= -0.36;
        g.vel.x *= 0.6;
        g.vel.z *= 0.6;
        if (!g.bounced) { g.bounced = true; this.audio.playFootstep('concrete', false); }
      }

      if (g.fuse <= 0) {
        const pos = g.mesh.position.clone();
        this.scene.remove(g.mesh);
        this.grenades.splice(i, 1);
        if (g.kind === 'frag') {
          if (this.onExplosion) this.onExplosion(pos, 9.0, 175, g.owner);
        } else {
          this._detonateSmokeScreen(pos);
        }
      }
    }

    for (let i = this.smokePuffs.length - 1; i >= 0; i--) {
      const s = this.smokePuffs[i];
      s.age += dt;
      if (s.age >= s.maxAge) { this.scene.remove(s.mesh); this.smokePuffs.splice(i, 1); continue; }
      const grow = Math.min(1, s.age / 1.35);
      s.mesh.scale.setScalar(THREE.MathUtils.lerp(0.5, s.targetScale, grow));
      s.mesh.position.y += s.vy * dt * (1 - grow * 0.6);
      s.mesh.rotation.y += dt * 0.25;
      if (s.age > s.maxAge - 2.4) s.mesh.material.opacity = Math.max(0, ((s.maxAge - s.age) / 2.4) * 0.88);
    }

    const spreadPx =
      (THREE.MathUtils.lerp(wpn.hipSpread, wpn.adsSpread, this.adsFactor) + this.dynamicSpread) * 420 +
      (moveSpeed > 0.5 ? 5 : 0);
    this.hud.updateCrosshairSpread(spreadPx, this.adsFactor);
    this.hud.updateWeaponsHUD(this.slot1State, this.slot2State, this.activeSlot, this.fragCount, this.smokeCount, this.isReloading);
  }
}
