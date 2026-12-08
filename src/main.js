// src/main.js
// Principal Three.js / WebGL2 + WebAssembly Game Loop for WALERON: WW2 (ZS GAMES)
// Features: CoD Regenerating Health + Blood Vignette + Heartbeat (NO HP Bar),
// Battlefield Drivable Tanks & Mountable MGs/Artillery, Enemy Loot Drops, Incoming Grenade Warnings,
// Silent 92-Asset Preload, and Locked 60 FPS Optimization!

import * as THREE from 'three';
import { WasmPhysicsEngine } from './wasmEngine.js';
import { AssetManager } from './assetManager.js';
import { I18nManager } from './i18n.js';
import { WW2AudioEngine } from './audio.js';
import { CAMPAIGN_CHAPTERS } from './campaign13.js';
import { TacticalHUD } from './hud.js';
import { WeaponSystem } from './weapons.js';
import { VehicleAndAirManager } from './vehicles.js';
import { SoldiersAIManager } from './soldiersAI.js';
import { WW2MapBuilder } from './mapBuilder.js';

class WaleronWW2Game {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.i18n = new I18nManager();
    this.audio = new WW2AudioEngine();
    this.wasm = new WasmPhysicsEngine();
    this.assetManager = new AssetManager();

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.22;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envRenderTarget = null;

    this.camera = new THREE.PerspectiveCamera(74, window.innerWidth / window.innerHeight, 0.08, 900);
    this.yawObject = new THREE.Object3D();
    this.pitchObject = new THREE.Object3D();
    this.pitchObject.add(this.camera);
    this.yawObject.add(this.pitchObject);
    this.scene.add(this.yawObject);

    this.hemiLight = new THREE.HemisphereLight(0xdceaff, 0x5c5b46, 1.28);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff0d4, 2.2);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 1;
    this.sunLight.shadow.camera.far = 220;
    const sc = 64;
    this.sunLight.shadow.camera.left = -sc;
    this.sunLight.shadow.camera.right = sc;
    this.sunLight.shadow.camera.top = sc;
    this.sunLight.shadow.camera.bottom = -sc;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.flashlight = new THREE.SpotLight(0xfff1d0, 0, 42, Math.PI / 5.2, 0.45, 1.2);
    this.flashlight.position.set(0, 0, 0);
    this.flashlight.target.position.set(0, 0, -10);
    this.camera.add(this.flashlight);
    this.camera.add(this.flashlight.target);
    this.flashlightOn = false;

    this.skyDome = null;
    this.particleMesh = null;
    this._dummyMatrix = new THREE.Matrix4();
    this._dummyPos = new THREE.Vector3();
    this._dummyQuat = new THREE.Quaternion();
    this._dummyScale = new THREE.Vector3();
    this._dummyColor = new THREE.Color();

    this.explosions = [];
    this.cinematicDebris = [];

    this.state = 'BOOT';
    this.currentChapter = CAMPAIGN_CHAPTERS[0];

    // Battlefield Interactive Vehicle / Emplacement Control Mode
    this.controlMode = 'FOOT'; // 'FOOT' | 'VEHICLE' | 'EMPLACEMENT'
    this.activeVehicle = null;
    this.activeEmplacement = null;

    this.player = {
      pos: new THREE.Vector3(0, 0, 95),
      velY: 0,
      yaw: 0,
      pitch: 0,
      hp: 100,
      maxHp: 100,
      timeSinceHit: 99,
      heartbeatAccum: 0,
      stamina: 100,
      grounded: true,
      crouching: false,
      dead: false,
      stepAccum: 0,
      shake: 0,
    };
    this.keys = {};
    this.sensitivity = Number(localStorage.getItem('waleron_sens') || 1.0);

    this.mission = {
      waypoint: new THREE.Vector3(0, 0, -100),
      poligonTargetsHit: 0,
      objectiveActionDone: false,
      bunkerStage: 'BREACH',
      bunkerTimer: null,
      c4BeepAccum: 0,
      cinematicTimer: 0,
      cinematicStage: 0,
    };

    this.fpsFrames = 0;
    this.fpsAccum = 0;
    this.currentFps = 60;
    this.lastFrameTime = performance.now();

    this.hud = new TacticalHUD({
      i18n: this.i18n,
      audio: this.audio,
      wasm: this.wasm,
      chapters: CAMPAIGN_CHAPTERS,
      callbacks: {
        onStartChapter: (chId) => this.loadAndStartChapter(chId),
        onRestartChapter: () => this.loadAndStartChapter(this.currentChapter.id),
        onReturnMainMenu: () => this.returnToMainMenu(),
        onQualityChange: (q, sh) => this.applyGraphicsQuality(q, sh),
        onFovChange: (fov) => this.weapons.setBaseFov(fov),
        onSensitivityChange: (s) => (this.sensitivity = s),
      },
    });

    this.vehicles = new VehicleAndAirManager({
      scene: this.scene,
      assetManager: this.assetManager,
      wasm: this.wasm,
      audio: this.audio,
      onExplosion: (pos, rad, dmg, src) => this.triggerExplosion(pos, rad, dmg, src),
    });

    this.soldiers = new SoldiersAIManager({
      scene: this.scene,
      assetManager: this.assetManager,
      wasm: this.wasm,
      audio: this.audio,
      vehicles: this.vehicles,
      onDropLoot: (weaponId, pos, withGrenade) => this.mapBuilder.spawnDroppedLoot(weaponId, pos, withGrenade),
      onAiGrenade: (origin, targetPos, kind, owner) => this.weapons.spawnAiGrenade(origin, targetPos, kind, owner),
      onFlamePuff: (origin, dir, owner) => this.weapons.spawnFlameStreamPuff(origin, dir, owner),
      onExplosion: (pos, rad, dmg, src) => this.triggerExplosion(pos, rad, dmg, src),
      onAllyFallen: () => {
        if (Math.random() < 0.35 && this.state === 'PLAYING') {
          const msg =
            this.i18n.lang === 'RU'
              ? 'Боец ранен! Прикройте фланг!'
              : this.i18n.lang === 'EN'
              ? 'Man down! Squadmate hit — cover the flank!'
              : 'Safdoshimiz halok bo‘ldi! Qanotni yoping!';
          this.hud.showRadio('SQUAD', msg, 3.8);
        }
      },
    });

    this.weapons = new WeaponSystem({
      scene: this.scene,
      camera: this.camera,
      assetManager: this.assetManager,
      wasm: this.wasm,
      audio: this.audio,
      hud: this.hud,
      onExplosion: (pos, rad, dmg, src) => this.triggerExplosion(pos, rad, dmg, src),
      onFlameDamage: (origin, dir, dist, dmg, owner) => this.soldiers.applyFlameConeDamage(origin, dir, dist, dmg, owner),
    });

    this.mapBuilder = new WW2MapBuilder({
      scene: this.scene,
      assetManager: this.assetManager,
      wasm: this.wasm,
      vehicles: this.vehicles,
      soldiers: this.soldiers,
    });

    this._initParticleInstancedMesh();
    this._bindInputEvents();
    this.applyGraphicsQuality(this.hud.quality, this.hud.shadows);
  }

  async boot() {
    this.hud.showLoading(this.i18n.t('loadingTitle'), '');
    this.hud.updateLoadingProgress(5);
    await this.wasm.init();

    // Silently load core battlefield backdrop & bootcamp assets with sleek progress bar
    const bootChapter = CAMPAIGN_CHAPTERS[0];
    await this.assetManager.loadBatch(bootChapter.assets, (pct) => {
      this.hud.updateLoadingProgress(Math.max(10, pct));
    });

    this._applyChapterAtmosphere(bootChapter);
    this.mapBuilder.buildChapter(bootChapter);
    this.yawObject.position.set(16, 6.2, 62);
    this.yawObject.rotation.y = 0.28;
    this.pitchObject.rotation.x = -0.07;

    this.hud.hideLoading();
    this.state = 'MENU';
    this.hud.showMainMenu();

    // Silently preload remaining .glb assets in the background (zero UI clutter!)
    this.assetManager.startSilentBackgroundPreload();

    this.lastFrameTime = performance.now();
    requestAnimationFrame((t) => this._loop(t));
  }

  _initParticleInstancedMesh() {
    const geo = new THREE.DodecahedronGeometry(0.42, 0);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(geo, mat, 1200);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;
    this.scene.add(this.particleMesh);
  }

  applyGraphicsQuality(preset = 'HIGH', shadowsOn = true) {
    this.assetManager.setQuality(preset);
    if (preset === 'ULTRA') {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
      this.sunLight.shadow.mapSize.set(2048, 2048);
    } else if (preset === 'HIGH') {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
      this.sunLight.shadow.mapSize.set(1024, 1024);
    } else {
      this.renderer.setPixelRatio(1.0);
      this.sunLight.shadow.mapSize.set(512, 512);
    }
    this.renderer.shadowMap.enabled = shadowsOn && preset !== 'MEDIUM';
    this.sunLight.castShadow = this.renderer.shadowMap.enabled;
  }

  _applyChapterAtmosphere(ch) {
    this.renderer.toneMappingExposure = ch.exposure || 1.22;
    this.scene.fog = new THREE.FogExp2(ch.fogColor, ch.fogDensity || 0.0034);

    this.hemiLight.color.setHex(ch.hemiSky);
    this.hemiLight.groundColor.setHex(ch.hemiGround);
    this.hemiLight.intensity = ch.hemiIntensity || 1.28;

    this.sunLight.color.setHex(ch.sunColor);
    this.sunLight.intensity = ch.sunIntensity || 2.15;

    if (this.skyDome) {
      this.scene.remove(this.skyDome);
      this.skyDome.geometry.dispose();
      this.skyDome.material.dispose();
    }

    const skyGeo = new THREE.IcosahedronGeometry(520, 2);
    const pos = skyGeo.attributes.position;
    const cols = new Float32Array(pos.count * 3);
    const topCol = new THREE.Color(ch.skyTop);
    const horCol = new THREE.Color(ch.skyHorizon);
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const ny = THREE.MathUtils.clamp((pos.getY(i) + 40) / 420, 0, 1);
      tmp.copy(horCol).lerp(topCol, Math.pow(ny, 0.65));
      cols[i * 3 + 0] = tmp.r;
      cols[i * 3 + 1] = tmp.g;
      cols[i * 3 + 2] = tmp.b;
    }
    skyGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    const skyMat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    });
    this.skyDome = new THREE.Mesh(skyGeo, skyMat);
    this.scene.add(this.skyDome);

    const envScene = new THREE.Scene();
    envScene.add(new THREE.Mesh(skyGeo, skyMat));
    if (this.envRenderTarget) this.envRenderTarget.dispose();
    this.envRenderTarget = this.pmremGenerator.fromScene(envScene, 0.04);
    this.scene.environment = this.envRenderTarget.texture;

    const pCount = this.hud.quality === 'MEDIUM' ? 240 : 480;
    const fall = ch.weather === 'rain' ? -15.5 : ch.weather === 'snow' ? -3.4 : -1.8;
    this.wasm.initWeatherParticles(pCount, 44, fall);
  }

  async loadAndStartChapter(chapterId) {
    const ch = CAMPAIGN_CHAPTERS.find((c) => c.id === chapterId) || CAMPAIGN_CHAPTERS[0];
    this.currentChapter = ch;
    this.state = 'BOOT';
    this.controlMode = 'FOOT';
    this.activeVehicle = null;
    this.activeEmplacement = null;
    this.hud.setVehicleModeBanner(null);
    this._exitPointerLock();

    const chTitle = `CH.${String(ch.id).padStart(2, '0')} • ${this.i18n.pick(ch.title)}`;
    this.hud.showLoading(chTitle, this.i18n.pick(ch.briefing));

    await this.assetManager.loadBatch(ch.assets, (pct) => {
      this.hud.updateLoadingProgress(pct);
    });

    this.weapons.clearWorldFX();
    this._clearExplosionsAndDebris();
    this._applyChapterAtmosphere(ch);

    const spawnInfo = this.mapBuilder.buildChapter(ch);

    this.player.pos.copy(spawnInfo.playerSpawn);
    this.player.velY = 0;
    this.player.yaw = 0;
    this.player.pitch = 0;
    this.player.hp = 100;
    this.player.timeSinceHit = 99;
    this.player.heartbeatAccum = 0;
    this.player.stamina = 100;
    this.player.crouching = false;
    this.player.dead = false;
    this.player.shake = 0;
    this.hud.updateBloodVignette(1.0, 0);

    this.flashlightOn = ch.id === 6 || ch.id === 13;
    this.flashlight.intensity = this.flashlightOn ? 4.5 : 0;

    this.weapons.setVisible(true);
    this.weapons.equipLoadout(
      ch.primaryWeapon,
      ch.secondaryWeapon,
      ch.extraPrimaries || [],
      ch.id === 1 ? 5 : 3,
      ch.id === 1 ? 4 : 2
    );

    this.mission.waypoint.copy(spawnInfo.objectivePos);
    this.mission.poligonTargetsHit = 0;
    this.mission.objectiveActionDone = false;
    this.mission.bunkerStage = 'BREACH';
    this.mission.bunkerTimer = null;
    this.mission.c4BeepAccum = 0;

    this.hud.updateCountdown(null);
    this.hud.setGrenadeWarning(false);
    this.hud.hideLoading();
    this.hud.showInGameHUD();
    this._refreshObjectiveHeader();
    this.hud.revealObjectiveFor(5.0);

    this.state = 'PLAYING';
    this._requestPointerLock();

    setTimeout(() => {
      if (this.state === 'PLAYING' && this.currentChapter.id === ch.id) {
        this.hud.showRadio(`HQ • ${ch.year}`, this.i18n.pick(ch.radioIntro), 8.0);
      }
    }, 350);
  }

  returnToMainMenu() {
    this.state = 'MENU';
    this.controlMode = 'FOOT';
    this.activeVehicle = null;
    this.activeEmplacement = null;
    this.hud.setVehicleModeBanner(null);
    this._exitPointerLock();
    this.hud.showMainMenu();
  }

  _refreshObjectiveHeader() {
    const ch = this.currentChapter;
    const header = `CH.${String(ch.id).padStart(2, '0')} • ${this.i18n.pick(ch.title)}`;
    let obj = this.i18n.pick(ch.objectiveText);

    if (ch.id === 1) {
      obj = `${this.i18n.pick(ch.objectiveText)} (${Math.min(5, this.mission.poligonTargetsHit)}/5)`;
    } else if (ch.isFinaleBunker && this.mission.bunkerStage === 'ESCAPE') {
      obj = this.i18n.t('promptExtract');
    } else if (!ch.interactObjective && !ch.isFinaleBunker && ch.id > 1) {
      const rem = this.soldiers.getAliveEnemyCount() + (ch.requireEnemyVehiclesDestroyed ? this.vehicles.getActiveEnemyVehicles().length : 0);
      if (rem > 0) obj = `${this.i18n.pick(ch.objectiveText)} [${rem}]`;
    }
    this.hud.updateMissionHeader(header, obj);
  }

  _bindInputEvents() {
    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });

    this.canvas.addEventListener('click', () => {
      if (this.state === 'PLAYING' && document.pointerLockElement !== this.canvas) {
        this._requestPointerLock();
      }
    });

    document.addEventListener('pointerlockchange', () => {
      if (this.state === 'PLAYING' && document.pointerLockElement !== this.canvas) {
        this.pauseGame();
      }
    });

    document.addEventListener('mousemove', (e) => {
      if (this.state !== 'PLAYING' || document.pointerLockElement !== this.canvas) return;
      const wpn = this.weapons.getActiveWeapon();
      const adsScale = this.weapons.adsFactor > 0.5 ? (wpn?.scoped ? 0.32 : 0.58) : 1.0;
      const sens = 0.0021 * this.sensitivity * adsScale;
      this.player.yaw -= e.movementX * sens;
      this.player.pitch = THREE.MathUtils.clamp(
        this.player.pitch - e.movementY * sens,
        this.controlMode === 'FOOT' ? -Math.PI * 0.47 : -0.25,
        this.controlMode === 'FOOT' ? Math.PI * 0.47 : 0.45
      );
    });

    document.addEventListener('mousedown', (e) => {
      if (this.state !== 'PLAYING') return;
      this.audio.ensureInit();
      if (document.pointerLockElement !== this.canvas) {
        this._requestPointerLock();
        return;
      }
      if (e.button === 0) {
        this.weapons.isFiringHeld = true;
        this.weapons.semiLatch = false;
      } else if (e.button === 2 && this.controlMode === 'FOOT') {
        this.weapons.isAds = true;
      }
    });

    document.addEventListener('mouseup', (e) => {
      if (e.button === 0) {
        this.weapons.isFiringHeld = false;
        this.weapons.semiLatch = false;
      } else if (e.button === 2) {
        this.weapons.isAds = false;
      }
    });

    window.addEventListener('contextmenu', (e) => e.preventDefault());

    window.addEventListener('keydown', (e) => {
      const code = e.code;
      this.keys[code] = true;

      if (code === 'Tab') {
        e.preventDefault();
        if (this.state === 'PLAYING') {
          this.hud.revealObjectiveFor(5.0);
          this.audio.playRadioBeep();
        }
        return;
      }

      if (code === 'KeyP') {
        if (this.state === 'PLAYING') this.pauseGame();
        else if (this.state === 'PAUSED') this.resumeGame();
        return;
      }

      if (this.state !== 'PLAYING') return;

      if (code === 'KeyE') {
        this._tryInteract();
        return;
      }

      if (this.controlMode !== 'FOOT') return;

      if (code === 'Digit1') this.weapons.switchSlot(1);
      else if (code === 'Digit2') this.weapons.switchSlot(2);
      else if (code === 'KeyQ') this.weapons.cycleActiveArsenal();
      else if (code === 'KeyR') this.weapons.startReload();
      else if (code === 'KeyG') this.weapons.throwGrenade('frag');
      else if (code === 'KeyT') this.weapons.throwGrenade('smoke');
      else if (code === 'KeyC') this.player.crouching = !this.player.crouching;
      else if (code === 'KeyF') {
        this.flashlightOn = !this.flashlightOn;
        this.flashlight.intensity = this.flashlightOn ? 4.5 : 0;
        this.audio.playDryFire();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
    });
  }

  _requestPointerLock() {
    if (this.canvas.requestPointerLock) this.canvas.requestPointerLock().catch?.(() => {});
  }

  _exitPointerLock() {
    if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock();
  }

  pauseGame() {
    if (this.state !== 'PLAYING') return;
    this.state = 'PAUSED';
    this.weapons.isFiringHeld = false;
    this.weapons.isAds = false;
    this._exitPointerLock();
    this.hud.showModal({
      title: this.i18n.t('pausedTitle'),
      desc: `CH.${String(this.currentChapter.id).padStart(2, '0')} — ${this.i18n.pick(this.currentChapter.title)}`,
      primaryLabel: this.i18n.t('resumeBtn'),
      onPrimary: () => this.resumeGame(),
    });
  }

  resumeGame() {
    this.hud.hideModal();
    this.state = 'PLAYING';
    this._requestPointerLock();
  }

  _findNearestInteractable() {
    let best = null;
    let bestD = Infinity;
    for (const item of this.mapBuilder.interactables) {
      if (item.used) continue;
      const d = this.player.pos.distanceTo(item.pos);
      if (d <= item.radius && d < bestD) {
        best = item;
        bestD = d;
      }
    }
    return best;
  }

  _tryInteract() {
    // 1. If currently inside a Tank/Jeep or mounted on an MG/Artillery -> EXIT!
    if (this.controlMode === 'VEHICLE' && this.activeVehicle) {
      this.activeVehicle.playerOccupied = false;
      this.player.pos.copy(this.activeVehicle.mesh.position).add(new THREE.Vector3(3.8, 0.2, 0));
      this.player.pos.y = this.mapBuilder.getTerrainHeight(this.player.pos.x, this.player.pos.z);
      this.activeVehicle = null;
      this.controlMode = 'FOOT';
      this.weapons.setVisible(true);
      this.hud.setVehicleModeBanner(null);
      this.audio.playBoltCycle();
      return;
    }

    if (this.controlMode === 'EMPLACEMENT' && this.activeEmplacement) {
      this.activeEmplacement.playerMounted = false;
      this.player.pos.copy(this.activeEmplacement.pos).add(new THREE.Vector3(0, 0, 2.5));
      this.player.pos.y = this.mapBuilder.getTerrainHeight(this.player.pos.x, this.player.pos.z);
      this.activeEmplacement = null;
      this.controlMode = 'FOOT';
      this.weapons.setVisible(true);
      this.hud.setVehicleModeBanner(null);
      this.audio.playBoltCycle();
      return;
    }

    // 2. Check map interactables (Weapons, Dropped Enemy Loot, Ammo, Bombs, Sabotage)
    const item = this._findNearestInteractable();
    if (item) {
      if (item.type === 'weapon_pickup') {
        this.weapons.pickupWeapon(item.weaponId);
        return;
      }
      if (item.type === 'dropped_loot') {
        item.used = true;
        if (item.mesh) this.mapBuilder.mapGroup.remove(item.mesh);
        this.weapons.pickupWeapon(item.weaponId);
        if (item.withGrenade) this.weapons.fragCount = Math.min(6, this.weapons.fragCount + 1);
        return;
      }
      if (item.type === 'ammo_supply') {
        this.weapons.resupplyAll();
        return;
      }
      if (item.type === 'mission_action') {
        item.used = true;
        this.mission.objectiveActionDone = true;
        this.triggerExplosion(item.pos.clone(), 10.0, 200, 'sabotage');
        this._completeChapter();
        return;
      }
      if (item.type === 'plant_bunker_bomb') {
        item.used = true;
        if (item.beaconMesh) item.beaconMesh.material.color.setHex(0xff0000);
        this.audio.playBunkerAlarm();
        this.mission.bunkerStage = 'ESCAPE';
        this.mission.bunkerTimer = 35.0;
        this.mission.waypoint.set(0, 0.5, 90);
        this._refreshObjectiveHeader();
        this.hud.revealObjectiveFor(8.0);
        this.hud.showRadio(
          'MAXSUS TOPSHIRIQ',
          this.i18n.lang === 'RU'
            ? 'Взрывчатка заложена! Генерал Штайнер заперт в бункере! Бегите наружу к джипу эвакуации!'
            : this.i18n.lang === 'EN'
            ? 'Charges planted! General Shtayner is trapped inside! Sprint outside to the extraction jeep!'
            : 'Dinamit o‘rnatildi! General Shtayner bunker ichida qamaldi! Tashqaridagi evakuatsiya jipiga yuguring!',
          7.5
        );
        return;
      }
    }

    // 3. Battlefield-Style Enter Drivable Tank/Jeep or Mount Stationary MG/Artillery!
    const nearVeh = this.vehicles.findNearestInteractiveVehicleOrGun(this.player.pos);
    if (nearVeh) {
      if (nearVeh.kind === 'vehicle') {
        this.controlMode = 'VEHICLE';
        this.activeVehicle = nearVeh.ref;
        this.weapons.setVisible(false);
        this.hud.setVehicleModeBanner('vehicle');
        this.audio.playBoltCycle();
      } else {
        this.controlMode = 'EMPLACEMENT';
        this.activeEmplacement =
          nearVeh.kind === 'emplacement'
            ? nearVeh.ref
            : { pos: nearVeh.ref.mesh.position, mesh: nearVeh.ref.mesh, mountType: nearVeh.ref.mountable || 'artillery', fireCd: 0 };
        this.activeEmplacement.playerMounted = true;
        this.weapons.setVisible(false);
        this.hud.setVehicleModeBanner('gun');
        this.audio.playBoltCycle();
      }
    }
  }

  triggerExplosion(center, radius = 8.5, maxDamage = 160, source = 'frag') {
    const distToPlayer = center.distanceTo(this.player.pos);
    this.audio.playExplosion(radius / 7.5, distToPlayer);

    const shakeAmt = Math.max(0, 1 - distToPlayer / 48) * 0.45;
    this.player.shake = Math.max(this.player.shake, shakeAmt);

    const fireball = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.0, 1),
      new THREE.MeshBasicMaterial({ color: 0xff9a2e, transparent: true, opacity: 0.94 })
    );
    fireball.position.copy(center);
    this.scene.add(fireball);

    const flashLight = new THREE.PointLight(0xff8c2b, 8.0, radius * 3.5);
    flashLight.position.copy(center).add(new THREE.Vector3(0, 1.2, 0));
    this.scene.add(flashLight);

    this.explosions.push({ mesh: fireball, light: flashLight, maxScale: radius * 0.72, age: 0, duration: 0.58 });

    for (let i = 0; i < 18; i++) {
      this.wasm.spawnFxParticle(
        center.x, center.y + 0.4, center.z,
        (Math.random() - 0.5) * 18, 4 + Math.random() * 11, (Math.random() - 0.5) * 18,
        0.95, 0.22, 1.0
      );
    }
    for (let i = 0; i < 10; i++) {
      this.wasm.spawnFxParticle(
        center.x + (Math.random() - 0.5) * 2.5, center.y + 0.8, center.z + (Math.random() - 0.5) * 2.5,
        (Math.random() - 0.5) * 2.5, 2.6 + Math.random() * 2.4, (Math.random() - 0.5) * 2.5,
        2.6, 1.05, 2.0
      );
    }

    this.soldiers.applyExplosionDamage(center, radius, maxDamage, source);
    for (const v of this.vehicles.getActiveEnemyVehicles()) {
      const vd = v.mesh.position.distanceTo(center);
      if (vd <= radius * 1.15) {
        this.vehicles.damageVehicle(v, maxDamage * 1.15 * (1 - vd / (radius * 1.25)));
      }
    }
    for (const st of this.mapBuilder.shootingTargets) {
      if (!st.down && st.pivot.position.distanceTo(center) <= radius) {
        if (this.mapBuilder.hitShootingTarget(st)) this.mission.poligonTargetsHit++;
      }
    }
    if (source !== 'sabotage' && source !== 'cinematic' && source !== 'player_shell' && distToPlayer < radius * 0.78) {
      const armorReduction = this.controlMode === 'VEHICLE' ? 0.25 : 1.0;
      this._damagePlayer((1 - distToPlayer / (radius * 0.78)) * 48 * armorReduction);
    }
    this._refreshObjectiveHeader();
  }

  _damagePlayer(amount) {
    if (this.player.dead || this.state !== 'PLAYING') return;
    const mult = this.controlMode === 'VEHICLE' ? 0.22 : 1.0;
    this.player.hp = Math.max(0, this.player.hp - amount * mult);
    this.player.timeSinceHit = 0;
    this.player.shake = Math.max(this.player.shake, 0.14);

    if (this.player.hp <= 0) {
      this.player.dead = true;
      this.state = 'ENDED';
      this.weapons.isFiringHeld = false;
      this._exitPointerLock();
      this.hud.showModal({
        title: this.i18n.t('missionFailed'),
        desc: `CH.${String(this.currentChapter.id).padStart(2, '0')} — ${this.i18n.pick(this.currentChapter.title)}`,
        primaryLabel: this.i18n.t('restartBtn'),
        onPrimary: () => {
          this.hud.hideModal();
          this.loadAndStartChapter(this.currentChapter.id);
        },
      });
    }
  }

  _completeChapter() {
    if (this.state !== 'PLAYING') return;
    const nextId = Math.min(13, this.currentChapter.id + 1);
    this.hud.unlockChapter(nextId);

    this.state = 'ENDED';
    this.weapons.isFiringHeld = false;
    this.weapons.isAds = false;
    this._exitPointerLock();

    this.hud.showModal({
      title: this.i18n.t('missionComplete'),
      desc: `CH.${String(this.currentChapter.id).padStart(2, '0')} — ${this.i18n.pick(this.currentChapter.title)}`,
      primaryLabel: this.i18n.t('nextChapterBtn'),
      onPrimary: () => {
        this.hud.hideModal();
        this.loadAndStartChapter(nextId);
      },
    });
  }

  _startBunkerDetonationCinematic() {
    this.state = 'CINEMATIC';
    this.mission.bunkerStage = 'DETONATING';
    this.mission.cinematicTimer = 0;
    this.mission.cinematicStage = 0;
    this.weapons.isFiringHeld = false;
    this.weapons.isAds = false;
    this.hud.setScopeVisible(false);
    this.hud.updateCountdown(0);
    this.hud.setVehicleModeBanner(null);

    this.yawObject.position.set(6, 4.2, 58);
    this.yawObject.rotation.y = 0;
    this.pitchObject.rotation.x = 0.04;
  }

  _updateBunkerCinematic(dt) {
    this.mission.cinematicTimer += dt;
    const t = this.mission.cinematicTimer;

    if (this.mission.cinematicStage === 0 && t >= 0.15) {
      this.mission.cinematicStage = 1;
      this.triggerExplosion(new THREE.Vector3(-12, 2.5, -30), 14, 0, 'cinematic');
      this.triggerExplosion(new THREE.Vector3(12, 2.5, -30), 14, 0, 'cinematic');
    }
    if (this.mission.cinematicStage === 1 && t >= 0.75) {
      this.mission.cinematicStage = 2;
      this.triggerExplosion(new THREE.Vector3(0, 5.0, -52), 20, 0, 'cinematic');
      this.triggerExplosion(new THREE.Vector3(-15, 4.0, -68), 18, 0, 'cinematic');
    }
    if (this.mission.cinematicStage === 2 && t >= 1.35) {
      this.mission.cinematicStage = 3;
      this.hud.triggerWhiteFlash(0.95, 1100);
      this.triggerExplosion(new THREE.Vector3(0, 6.0, -66), 34, 9999, 'cinematic');
      this.triggerExplosion(new THREE.Vector3(-14, 7.0, -78), 26, 9999, 'cinematic');
      this.triggerExplosion(new THREE.Vector3(14, 7.0, -78), 26, 9999, 'cinematic');

      if (this.mapBuilder.bunkerComplexGroup) this.mapBuilder.bunkerComplexGroup.visible = false;

      const rubbleMat = new THREE.MeshStandardMaterial({ color: 0x555753, roughness: 0.92, flatShading: true });
      for (let i = 0; i < 42; i++) {
        const chunk = new THREE.Mesh(new THREE.DodecahedronGeometry(1.1 + Math.random() * 2.2, 0), rubbleMat);
        chunk.position.set((Math.random() - 0.5) * 38, 1.5 + Math.random() * 6, -32 - Math.random() * 62);
        this.scene.add(chunk);
        this.cinematicDebris.push({
          mesh: chunk,
          vel: new THREE.Vector3((Math.random() - 0.5) * 28, 14 + Math.random() * 24, (Math.random() - 0.5) * 28),
          rotVel: new THREE.Vector3(Math.random() * 5, Math.random() * 5, Math.random() * 5),
        });
      }
      this.mapBuilder.addBattlefieldFire(0, -48);
      this.mapBuilder.addBattlefieldFire(-12, -66);
      this.mapBuilder.addBattlefieldFire(12, -68);
    }

    for (const d of this.cinematicDebris) {
      d.vel.y -= 18 * dt;
      d.mesh.position.addScaledVector(d.vel, dt);
      d.mesh.rotation.x += d.rotVel.x * dt;
      d.mesh.rotation.y += d.rotVel.y * dt;
      if (d.mesh.position.y < 0.6) {
        d.mesh.position.y = 0.6;
        d.vel.y *= -0.25;
        d.vel.x *= 0.7;
        d.vel.z *= 0.7;
      }
    }

    this.yawObject.position.x = 6 + (Math.random() - 0.5) * Math.max(0, (3.5 - t) * 0.35);
    this.yawObject.position.y = 4.2 + (Math.random() - 0.5) * Math.max(0, (3.5 - t) * 0.35);

    if (t >= 4.6 && this.mission.cinematicStage < 4) {
      this.mission.cinematicStage = 4;
      this.state = 'ENDED';
      this.hud.updateCountdown(null);
      this._exitPointerLock();
      this.hud.showModal({
        title: this.i18n.t('victoryFinaleTitle'),
        desc: this.i18n.t('victoryFinaleDesc'),
        primaryLabel: this.i18n.t('mainMenuBtn'),
        onPrimary: () => {
          this.hud.hideModal();
          this.returnToMainMenu();
        },
      });
    }
  }

  _clearExplosionsAndDebris() {
    for (const ex of this.explosions) {
      this.scene.remove(ex.mesh);
      this.scene.remove(ex.light);
    }
    for (const d of this.cinematicDebris) this.scene.remove(d.mesh);
    this.explosions.length = 0;
    this.cinematicDebris.length = 0;
  }

  _spawnMaterialImpactFX(pt, normal, materialType = 'dirt') {
    // Low-Poly material-accurate impact burst (sparks on metal, splinters on wood, chips on stone, dirt puffs on ground)
    const count = materialType === 'metal' ? 7 : 5;
    const isSmokeDust = materialType === 'dirt' || materialType === 'stone';
    for (let s = 0; s < count; s++) {
      this.wasm.spawnFxParticle(
        pt.x, pt.y + 0.05, pt.z,
        normal.x * (materialType === 'metal' ? 5.5 : 2.8) + (Math.random() - 0.5) * 4.2,
        1.5 + Math.random() * (materialType === 'metal' ? 4.5 : 2.6),
        normal.z * (materialType === 'metal' ? 5.5 : 2.8) + (Math.random() - 0.5) * 4.2,
        materialType === 'metal' ? 0.35 : 0.55,
        materialType === 'metal' ? 0.12 : 0.24,
        isSmokeDust && s % 2 === 0 ? 2.0 : 1.0
      );
    }
    if (materialType === 'metal') this.audio.playHitmarker(false);
  }

  _processWasmProjectiles() {
    const buf = this.wasm.getProjectileBuffer();
    const { f32, offset, stride, max, meta } = buf;
    const p0 = new THREE.Vector3();
    const p1 = new THREE.Vector3();
    const dir = new THREE.Vector3();

    for (let i = 0; i < max; i++) {
      const base = offset + i * stride;
      if (f32[base + 11] < 0.5) continue;
      const info = meta[i];
      if (!info) {
        this.wasm.deactivateProjectile(i);
        continue;
      }

      p1.set(f32[base + 0], f32[base + 1], f32[base + 2]);
      p0.set(f32[base + 6], f32[base + 7], f32[base + 8]);

      dir.subVectors(p1, p0);
      const segLen = dir.length();
      if (segLen <= 0.0001) continue;
      dir.divideScalar(segLen);

      // 1. STRICT SOLID-COVER CHECK FIRST: Bullets MUST stop at bunkers, walls, sandbags, tanks, rocks, trees!
      const worldHit = this.wasm.raycastWorld(p0.x, p0.y, p0.z, dir.x, dir.y, dir.z, segLen);
      const worldDist = worldHit ? worldHit.distance : segLen + 1;

      // 2. Check Enemy Soldier Hitboxes ONLY closer than solid cover!
      if (info.owner === 'player') {
        const clampedEnd = worldHit ? new THREE.Vector3(worldHit.point.x, worldHit.point.y, worldHit.point.z) : p1;
        const soldierHit = this.soldiers.testSegmentHitEnemies(p0, clampedEnd, info.damage);
        if (soldierHit && soldierHit.distance <= worldDist) {
          this.audio.playHitmarker(soldierHit.isHeadshot);
          this.hud.triggerHitmarker(soldierHit.isHeadshot);
          this.wasm.deactivateProjectile(i);
          if (soldierHit.killed) this._refreshObjectiveHeader();
          continue;
        }
      }

      // 3. Apply Solid Cover / Target / Vehicle Impact & Material FX!
      if (worldHit) {
        const hitMeta = worldHit.meta;
        if (hitMeta?.type === 'shooting_target') {
          if (this.mapBuilder.hitShootingTarget(hitMeta.targetObj)) {
            this.mission.poligonTargetsHit++;
            this.audio.playHitmarker(true);
            this.hud.triggerHitmarker(true);
            this._refreshObjectiveHeader();
          }
        } else if (hitMeta?.type === 'vehicle' && hitMeta.vehicle?.faction === 'axis') {
          const armorMult = info.antiArmor ? 1.0 : 0.14;
          this.vehicles.damageVehicle(hitMeta.vehicle, info.damage * armorMult);
          this.audio.playHitmarker(info.antiArmor);
          this.hud.triggerHitmarker(info.antiArmor);
          this._refreshObjectiveHeader();
        }
        this._spawnMaterialImpactFX(worldHit.point, worldHit.normal, hitMeta?.materialType || 'stone');
        this.wasm.deactivateProjectile(i);
        continue;
      }

      // 4. Terrain Ground Impact (Dirt Puffs!)
      const terrY = this.mapBuilder.getTerrainHeight(p1.x, p1.z);
      if (p1.y <= terrY) {
        this._spawnMaterialImpactFX({ x: p1.x, y: terrY, z: p1.z }, { x: 0, y: 1, z: 0 }, 'dirt');
        this.wasm.deactivateProjectile(i);
      }
    }
  }

  _syncWasmParticlesToInstancedMesh() {
    const { f32, offset, stride, max } = this.wasm.getParticleBuffer();
    const weatherType = this.currentChapter?.weather || 'ash';

    let drawIdx = 0;
    const cap = Math.min(max, 1200);
    for (let i = 0; i < cap; i++) {
      const base = offset + i * stride;
      const kind = f32[base + 9];
      if (kind < 0.5) continue;

      this._dummyPos.set(f32[base + 0], f32[base + 1], f32[base + 2]);
      const sz = f32[base + 8];

      if (kind > 2.5) {
        if (weatherType === 'rain') {
          this._dummyScale.set(0.04, 0.72, 0.04);
          this._dummyColor.setHex(0xc8d9e8);
        } else if (weatherType === 'snow') {
          this._dummyScale.setScalar(sz * 0.85);
          this._dummyColor.setHex(0xf4f8fc);
        } else {
          this._dummyScale.setScalar(sz * 0.5);
          this._dummyColor.setHex(0xd4cbb8);
        }
      } else if (kind > 1.5) {
        this._dummyScale.setScalar(sz);
        this._dummyColor.setHex(0x464845);
      } else {
        this._dummyScale.setScalar(sz);
        this._dummyColor.setHex(0xffb84d);
      }

      this._dummyMatrix.compose(this._dummyPos, this._dummyQuat, this._dummyScale);
      this.particleMesh.setMatrixAt(drawIdx, this._dummyMatrix);
      this.particleMesh.setColorAt(drawIdx, this._dummyColor);
      drawIdx++;
    }

    this.particleMesh.count = drawIdx;
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
  }

  _updatePlayerAndVehicle(dt) {
    // Call of Duty Regenerating Health (4.0s delay without damage -> smooth regeneration + blood vignette + heartbeat!)
    this.player.timeSinceHit += dt;
    if (this.player.timeSinceHit >= 4.0 && this.player.hp < 100 && !this.player.dead) {
      this.player.hp = Math.min(100, this.player.hp + dt * 26);
    }

    let pulse = 0;
    if (this.player.hp < 55 && !this.player.dead) {
      this.player.heartbeatAccum += dt;
      pulse = Math.abs(Math.sin(this.player.heartbeatAccum * 6.5));
      if (this.player.heartbeatAccum >= 0.92) {
        this.player.heartbeatAccum = 0;
        this.audio.playHeartbeat();
      }
    }
    this.hud.updateBloodVignette(this.player.hp / 100, pulse);

    this.player.shake = Math.max(0, this.player.shake - dt * 1.4);
    const shakeX = (Math.random() - 0.5) * this.player.shake;
    const shakeY = (Math.random() - 0.5) * this.player.shake;

    // MODE A: DRIVING WWII TANK OR JEEP
    if (this.controlMode === 'VEHICLE' && this.activeVehicle) {
      this.vehicles.drivePlayerVehicle(
        this.activeVehicle,
        dt,
        this.keys,
        this.player.yaw,
        this.player.pitch,
        this.weapons.isFiringHeld,
        (x, z) => this.mapBuilder.getTerrainHeight(x, z),
        (s, d, c) => this.weapons.spawnExternalTracer(s, d, c)
      );
      this.player.pos.copy(this.activeVehicle.mesh.position);
      const camH = this.activeVehicle.isJeep ? 2.15 : 3.25;
      this.yawObject.position.set(this.player.pos.x + shakeX, this.player.pos.y + camH + shakeY, this.player.pos.z);
      this.yawObject.rotation.y = this.player.yaw;
      this.pitchObject.rotation.x = this.player.pitch;
      return { horizSpeed: 0, sprinting: false };
    }

    // MODE B: OPERATING MOUNTED HEAVY MG OR FIELD ARTILLERY
    if (this.controlMode === 'EMPLACEMENT' && this.activeEmplacement) {
      this.vehicles.operateMountedGun(
        this.activeEmplacement,
        dt,
        this.player.yaw,
        this.player.pitch,
        this.weapons.isFiringHeld,
        (s, d, c) => this.weapons.spawnExternalTracer(s, d, c)
      );
      this.player.pos.copy(this.activeEmplacement.pos);
      this.yawObject.position.set(this.player.pos.x + shakeX, this.player.pos.y + 1.85 + shakeY, this.player.pos.z);
      this.yawObject.rotation.y = this.player.yaw;
      this.pitchObject.rotation.x = this.player.pitch;
      return { horizSpeed: 0, sprinting: false };
    }

    // MODE C: ON FOOT FPS MOVEMENT
    let moveF = 0, moveR = 0;
    if (this.keys['KeyW'] || this.keys['ArrowUp']) moveF += 1;
    if (this.keys['KeyS'] || this.keys['ArrowDown']) moveF -= 1;
    if (this.keys['KeyD'] || this.keys['ArrowRight']) moveR += 1;
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) moveR -= 1;

    const moving = moveF !== 0 || moveR !== 0;
    const wantSprint = Boolean(this.keys['ShiftLeft'] || this.keys['ShiftRight']) && moveF > 0 && !this.player.crouching && !this.weapons.isAds;
    const sprinting = wantSprint && this.player.stamina > 5;

    if (sprinting && moving) this.player.stamina = Math.max(0, this.player.stamina - dt * 20);
    else this.player.stamina = Math.min(100, this.player.stamina + dt * 18);

    const baseSpeed = this.player.crouching ? 3.4 : sprinting ? 8.5 : 5.6;
    let vx = 0, vz = 0;
    if (moving) {
      const len = Math.hypot(moveF, moveR);
      const nf = moveF / len, nr = moveR / len;
      const sin = Math.sin(this.player.yaw), cos = Math.cos(this.player.yaw);
      vx = (-sin * nf + cos * nr) * baseSpeed;
      vz = (-cos * nf - sin * nr) * baseSpeed;
    }

    if (this.keys['Space'] && this.player.grounded) {
      if (this.player.crouching) this.player.crouching = false;
      else {
        this.player.velY = 6.2;
        this.player.grounded = false;
      }
    }

    this.player.velY -= 16.5 * dt;
    const nextX = this.player.pos.x + vx * dt;
    const nextZ = this.player.pos.z + vz * dt;
    let nextY = this.player.pos.y + this.player.velY * dt;

    const col = this.wasm.resolveEntityMovement(
      nextX,
      Math.max(nextY, this.mapBuilder.getTerrainHeight(nextX, nextZ)) + 0.05,
      nextZ,
      0.44,
      this.player.crouching ? 1.15 : 1.75
    );
    this.player.pos.x = col.x;
    this.player.pos.z = col.z;

    const groundY = Math.max(this.mapBuilder.getTerrainHeight(this.player.pos.x, this.player.pos.z), col.supportY);
    if (nextY <= groundY) {
      nextY = groundY;
      this.player.velY = 0;
      this.player.grounded = true;
    } else {
      this.player.grounded = false;
    }
    this.player.pos.y = nextY;

    const horizSpeed = Math.hypot(vx, vz);
    if (this.player.grounded && horizSpeed > 0.6) {
      this.player.stepAccum += dt * (sprinting ? 2.6 : 1.75);
      if (this.player.stepAccum >= 1.0) {
        this.player.stepAccum = 0;
        const surf = this.currentChapter.weather === 'snow' ? 'snow' : this.currentChapter.id === 13 && this.player.pos.z < -26 ? 'concrete' : 'dirt';
        this.audio.playFootstep(surf, sprinting);
      }
    }

    const eyeTarget = this.player.crouching ? 1.08 : 1.68;
    this._currentEye = THREE.MathUtils.lerp(this._currentEye ?? 1.68, eyeTarget, Math.min(1, dt * 12));

    this.yawObject.position.set(this.player.pos.x + shakeX, this.player.pos.y + this._currentEye + shakeY, this.player.pos.z);
    this.yawObject.rotation.y = this.player.yaw;
    this.pitchObject.rotation.x = this.player.pitch;

    return { horizSpeed, sprinting };
  }

  _checkMissionObjectives(dt) {
    const ch = this.currentChapter;
    const distToWp = this.player.pos.distanceTo(this.mission.waypoint);

    if (ch.id === 1) {
      if (distToWp < 8.5) this._completeChapter();
      return;
    }

    if (ch.isFinaleBunker) {
      if (this.mission.bunkerStage === 'ESCAPE' && this.mission.bunkerTimer !== null) {
        this.mission.bunkerTimer -= dt;
        this.hud.updateCountdown(this.mission.bunkerTimer);

        this.mission.c4BeepAccum += dt;
        const beepInterval = this.mission.bunkerTimer < 10 ? 0.35 : 0.85;
        if (this.mission.c4BeepAccum >= beepInterval) {
          this.mission.c4BeepAccum = 0;
          this.audio.playC4Beep(this.mission.bunkerTimer < 10);
        }

        if (distToWp < 18 || this.player.pos.z >= 68) {
          this._startBunkerDetonationCinematic();
          return;
        }
        if (this.mission.bunkerTimer <= 0) {
          if (this.player.pos.z > -18) this._startBunkerDetonationCinematic();
          else this._damagePlayer(999);
        }
      }
      return;
    }

    if (ch.interactObjective) return;

    const aliveEnemies = this.soldiers.getAliveEnemyCount();
    const aliveTanks = ch.requireEnemyVehiclesDestroyed ? this.vehicles.getActiveEnemyVehicles().length : 0;
    if ((aliveEnemies === 0 && aliveTanks === 0) || (distToWp < 12 && aliveEnemies <= 2 && aliveTanks === 0)) {
      this._completeChapter();
    }
  }

  _loop(now) {
    requestAnimationFrame((t) => this._loop(t));
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
    this.lastFrameTime = now;

    this.fpsFrames++;
    this.fpsAccum += dt;
    if (this.fpsAccum >= 0.5) {
      this.currentFps = Math.round(this.fpsFrames / this.fpsAccum);
      this.fpsFrames = 0;
      this.fpsAccum = 0;
      this.hud.updateTelemetry(this.currentFps);
    }

    this.skyDome?.position.copy(this.yawObject.position);
    this.sunLight.position.set(this.yawObject.position.x + 55, this.yawObject.position.y + 85, this.yawObject.position.z + 45);
    this.sunLight.target.position.copy(this.yawObject.position);

    if (this.state === 'MENU') {
      const t = now * 0.00022;
      this.yawObject.position.x = Math.sin(t) * 18;
      this.yawObject.position.z = 58 + Math.cos(t) * 12;
      this.yawObject.rotation.y = Math.sin(t * 0.7) * 0.25;
      this.wasm.step(dt, 0.8, 0.3, this.yawObject.position.x, this.yawObject.position.z, 44);
      this.vehicles.update(dt, this.yawObject.position, null, (x, z) => this.mapBuilder.getTerrainHeight(x, z));
      this._syncWasmParticlesToInstancedMesh();
      this.renderer.render(this.scene, this.camera);
      return;
    }

    if (this.state === 'PLAYING') {
      const { horizSpeed, sprinting } = this._updatePlayerAndVehicle(dt);

      this.weapons.update(
        dt,
        horizSpeed,
        sprinting,
        (x, z) => this.mapBuilder.getTerrainHeight(x, z),
        (pitchKick, yawKick) => {
          this.player.pitch = THREE.MathUtils.clamp(this.player.pitch + pitchKick, -Math.PI * 0.47, Math.PI * 0.47);
          this.player.yaw += yawKick;
        }
      );

      const windX = this.currentChapter.weather === 'snow' ? 3.2 : 0.9;
      this.wasm.step(dt, windX, 0.6, this.player.pos.x, this.player.pos.z, 44);
      this._processWasmProjectiles();

      this.mapBuilder.updateDynamicProps(dt);
      this.vehicles.update(
        dt,
        this.player.pos,
        (s, d, c) => this.weapons.spawnExternalTracer(s, d, c),
        (x, z) => this.mapBuilder.getTerrainHeight(x, z),
        this.soldiers.allies,
        this.soldiers.enemies
      );
      this.soldiers.update(
        dt,
        this.player.pos,
        this.player.dead,
        (x, z) => this.mapBuilder.getTerrainHeight(x, z),
        (dmg) => this._damagePlayer(dmg),
        (s, d, c) => this.weapons.spawnExternalTracer(s, d, c),
        (pos) => this.weapons.getNearestIncomingGrenade(pos, null)
      );

      this.audio.updateBattlefieldAmbience(dt, this.currentChapter.id === 1 ? 0.2 : 1.0);
      this.hud.tickObjectiveVisibility(dt);

      // Incoming enemy grenade HUD warning
      const nearGrenade = this.weapons.getNearestIncomingGrenade(this.player.pos, 'player');
      this.hud.setGrenadeWarning(Boolean(nearGrenade), nearGrenade ? nearGrenade.dist : 0);

      // Context-sensitive [E] interaction prompt (Loot / Weapons / Vehicles / Emplacements / Bombs)
      if (this.controlMode !== 'FOOT') {
        this.hud.updateInteractPrompt(null);
      } else {
        const near = this._findNearestInteractable();
        if (near) {
          if (near.type === 'weapon_pickup' || near.type === 'dropped_loot') {
            this.hud.updateInteractPrompt(`${this.i18n.t('promptPickupWeapon')} ${near.extraLabel}`);
          } else if (near.type === 'ammo_supply') {
            this.hud.updateInteractPrompt(this.i18n.t('promptAmmoSupply'));
          } else if (near.type === 'plant_bunker_bomb') {
            this.hud.updateInteractPrompt(this.i18n.t('promptPlantBomb'));
          } else {
            this.hud.updateInteractPrompt(this.i18n.t('promptObjectiveAction'));
          }
        } else {
          const nearVeh = this.vehicles.findNearestInteractiveVehicleOrGun(this.player.pos);
          if (nearVeh) {
            this.hud.updateInteractPrompt(
              nearVeh.kind === 'vehicle' ? this.i18n.t('promptEnterVehicle') : this.i18n.t('promptMountGun')
            );
          } else {
            this.hud.updateInteractPrompt(null);
          }
        }
      }

      this.hud.updateWaypoint(this.camera, this.mission.waypoint, this.player.pos);
      this.hud.drawRadar(this.player.pos, this.player.yaw, this.soldiers.allies, this.soldiers.enemies, this.mission.waypoint);
      this._checkMissionObjectives(dt);
    } else if (this.state === 'CINEMATIC') {
      this.wasm.step(dt, 1.2, 0.5, this.yawObject.position.x, this.yawObject.position.z, 44);
      this.mapBuilder.updateDynamicProps(dt);
      this._updateBunkerCinematic(dt);
    }

    for (let i = this.explosions.length - 1; i >= 0; i--) {
      const ex = this.explosions[i];
      ex.age += dt;
      const p = ex.age / ex.duration;
      if (p >= 1) {
        this.scene.remove(ex.mesh);
        this.scene.remove(ex.light);
        this.explosions.splice(i, 1);
      } else {
        ex.mesh.scale.setScalar(THREE.MathUtils.lerp(0.6, ex.maxScale, Math.pow(p, 0.45)));
        ex.mesh.material.opacity = (1 - p) * 0.92;
        ex.light.intensity = (1 - p) * 8.0;
      }
    }

    this._syncWasmParticlesToInstancedMesh();
    this.renderer.render(this.scene, this.camera);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  const game = new WaleronWW2Game();
  window.__WALERON_GAME__ = game;
  game.boot();
});
