import {demo} from './demo.js';
import {BattleDirector} from './battleDirector.js';
// src/main.js
// Principal Three.js / WebGL2 + WebAssembly Game Loop for WALERON: WW2 (ZS GAMES)
// Features: CoD Regenerating Health + Blood Vignette + Heartbeat (NO HP Bar),
// Battlefield Drivable Tanks & Mountable MGs/Artillery, Enemy Loot Drops, Incoming Grenade Warnings,
// Silent 92-Asset Preload, and Locked 60 FPS Optimization!

import {loadParts} from './explore.js';
import {openDesk} from './desk.js';
import {report,paper} from './chronicle.js';
import {lobby} from './online.js';
import {Cinema} from './cinema.js';
import {loadLife} from './lifeModels.js';
import {ending} from './story.js';
import * as THREE from 'three';
import {rearTarget,attachCharge} from './combatDetails.js';
import {FrontSectors} from './openFront.js';
import { FieldEffects } from './fieldEffects.js';
import { WasmPhysicsEngine } from './wasmEngine.js';
import { AssetManager } from './assetManager.js';
import { WW2_KIT_KEYS, CHAPTER_MODELS } from './assetManifest.js';
import { I18nManager } from './i18n.js';
import { WW2AudioEngine } from './audio.js';
import { CAMPAIGN_CHAPTERS } from './campaign13.js';
import { TacticalHUD } from './hud.js';
import { WeaponSystem, WEAPON_CATALOG } from './weapons.js';
import { VehicleAndAirManager } from './vehicles.js';
import { SoldiersAIManager } from './soldiersAI.js';
import { WW2MapBuilder } from './mapBuilder.js';
import {film} from './film.js';
import { MainMenuFX } from './menuFX.js';
import {loadAtmosphere} from './atmospherePack.js';
import { WW2VfxPool, createStormySkyDome } from './vfx.js';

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
    this.renderer.toneMappingExposure = 1.18;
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

    // 3-Point Wartime Lighting Rig: Bright crisp foreground readability + fiery dusk horizon contrast!
    this.hemiLight = new THREE.HemisphereLight(0x6b8cb5, 0x3f3326, 1.35);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffbe78, 2.25);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 1;
    this.sunLight.shadow.camera.far = 175;
    const sc = 46;
    this.sunLight.shadow.camera.left = -sc;
    this.sunLight.shadow.camera.right = sc;
    this.sunLight.shadow.camera.top = sc;
    this.sunLight.shadow.camera.bottom = -sc;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0xff9c4a, 2.2);
    this.rimLight.position.set(-60, 28, -95);
    this.scene.add(this.rimLight);

    this._projP0 = new THREE.Vector3();
    this._projP1 = new THREE.Vector3();
    this._projDir = new THREE.Vector3();
    this._projClamp = new THREE.Vector3();
    this._camFwd = new THREE.Vector3();
    this._toItem = new THREE.Vector3();
    this._interactHoldProgress = 0;
    this._interactHoldTarget = null;

    this.menuFX = new MainMenuFX(this.audio);
    this.vfx = new WW2VfxPool(this.scene);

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
      respawnTimer: 0,
      invulnTimer: 0,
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
      onAllyFallen: (unit) => {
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
      onReinforcementsDeployed: ({ count, withTank }) => {
        if (this.state !== 'PLAYING') return;
        const msg =
          this.i18n.lang === 'RU'
            ? withTank
              ? `ПОДКРЕПЛЕНИЕ ПРИБЫЛО! +${count} бойца и танк поддержки входят с тыла (зелёный дым)!`
              : `ПОДКРЕПЛЕНИЕ ПРИБЫЛО! Штурмовая группа (+${count}, офицер-медик и пулемётчик) на зелёном дыме!`
            : this.i18n.lang === 'EN'
            ? withTank
              ? `REINFORCEMENTS INBOUND! +${count} assault troopers & armored tank support pushing from rear (green flare)!`
              : `REINFORCEMENTS INBOUND! +${count}-man assault fireteam (Officer-Medic & LMG) arriving on green flare!`
            : withTank
            ? `ZAXIRA VA ZIRHLI YORDAM YETIB KELDI! +${count} jangchi va tank orqa qanotdan (yashil tutun) hujumga kirdi!`
            : `ZAXIRA OTRYADI YETIB KELDI! +${count} jangchi (ofitser-medik va pulemyotchi) yashil signal tutunida qo‘shildi!`;
        this.hud.showRadio('HQ • ZAXIRA', msg, 5.5);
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
    this.weapons.onLaunch=(pos,dir)=>this.vehicles.spawnArtilleryShell(pos,dir,90,8,220,'player_shell');


    this.mapBuilder = new WW2MapBuilder({
      scene: this.scene,
      assetManager: this.assetManager,
      wasm: this.wasm,
      vehicles: this.vehicles,
      soldiers: this.soldiers,
      vfx: this.vfx,
    });

    this._initParticleInstancedMesh();
    this.field = new FieldEffects(this);
    this.cinema=new Cinema(this);this.studio=film(this.canvas,document.body,this.audio);
    document.getElementById('btn-online').onclick=()=>demo(this.i18n,"Multiplayer",()=>lobby(this));
    this._bindInputEvents();
    this.applyGraphicsQuality(this.hud.quality, this.hud.shadows);
  }

  async boot() {
    // INSTANT SUB-SECOND MAIN MENU BOOT!
    // Only initialize tiny 1.8 KB WASM physics binary (~5ms), show AAA Banner Menu IMMEDIATELY,
    // and silently preload Chapter 1 & core assets in the background while player is in the menu!
    await this.wasm.init();

    this.hud.hideLoading();
    this.state = 'MENU';
    this.hud.showMainMenu();
    this.menuFX.setActive(true);

    if(location.hash==='#campaign'){
      history.replaceState(null,'',location.pathname);
      openDesk(this.hud);
    }
    // Priority silent background preload (smallest core weapons & Ch.01 Poligon first!)
    const priorityAssets = [
      ...CAMPAIGN_CHAPTERS[0].assets,
      ...CAMPAIGN_CHAPTERS[1].assets,
    ];
    this.assetManager.startSilentBackgroundPreload(priorityAssets, () => this.state === 'MENU'&&!this.link&&!document.querySelector('dialog.network,#operations'));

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
    this.vfx.setQuality(preset);
    // Strict pixelRatio cap <= 1.25 + optimized 1024x1024 default shadow map for smooth 50-60 FPS!
    if (preset === 'ULTRA') {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
      this.sunLight.shadow.mapSize.set(2048, 2048);
    } else if (preset === 'HIGH') {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.15));
      this.sunLight.shadow.mapSize.set(1024, 1024);
    } else {
      this.renderer.setPixelRatio(preset==='LOW'?.82:1);
      this.sunLight.shadow.mapSize.set(1024, 1024);
    }
    if (this.sunLight.shadow.map) {
      this.sunLight.shadow.map.dispose();
      this.sunLight.shadow.map = null;
    }
    this.maxRenderRatio=this.renderer.getPixelRatio();
    this.slowFrames=this.fastFrames=0;
    this.renderer.shadowMap.enabled = shadowsOn && preset!=='LOW';
    this.sunLight.castShadow = this.renderer.shadowMap.enabled;
  }

  _applyChapterAtmosphere(ch) {
    const isNight = ch.id === 6 || ch.id === 13;
    const isSnow = ch.weather === 'snow';
    const isRain = ch.weather === 'rain';

    this.renderer.toneMappingExposure = isNight ? 1.15 : isSnow ? 1.06 : 1.15;
    const fogHex = isNight ? 0x30394a : isSnow ? 0x9ca9b3 : isRain ? 0x596765 : 0x77716a;
    const fogDens = isNight ? 0.0062 : isSnow ? 0.0066 : isRain ? 0.0059 : 0.0045;
    this.scene.fog = new THREE.FogExp2(fogHex, fogDens);

    // Bright readable foreground + rich warm dusk rim contrast (ZERO pitch-black silhouettes!)
    this.hemiLight.color.setHex(isNight ? 0x6882a8 : isSnow ? 0x9ab2cc : 0x6b8cb5);
    this.hemiLight.groundColor.setHex(isSnow ? 0x56595e : 0x3f3326);
    this.hemiLight.intensity = isNight ? 1.12 : 1.05;

    this.sunLight.color.setHex(isNight ? 0xaec8ed : isRain ? 0xd9e0cc : isSnow ? 0xffead5 : 0xffbe73);
    this.sunLight.intensity = isNight ? 1.52 : isRain ? 1.6 : 2.45;

    this.rimLight.color.setHex(isNight ? 0xe07b34 : isRain ? 0x8da5ad : 0xff9642);
    this.rimLight.intensity = isNight ? 0.77 : isRain ? 0.62 : 1.15;

    if (this.skyDome) {
      this.scene.remove(this.skyDome);
      this.skyDome.geometry.dispose();
      this.skyDome.material.dispose();
    }

    this.skyDome = createStormySkyDome(ch);
    this.scene.add(this.skyDome);

    // Build crisp PMREM environment reflection from a lightweight gradient sky
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(isNight ? 0x1e2838 : 0x444e5c);
    envScene.add(new THREE.HemisphereLight(0x7d98ba, 0x5e442c, 1.2));
    if (this.envRenderTarget) this.envRenderTarget.dispose();
    this.envRenderTarget = this.pmremGenerator.fromScene(envScene, 0.04);
    this.scene.environment = this.envRenderTarget.texture;

    const pCount = this.hud.quality === 'LOW' ? 110 : this.hud.quality === 'MEDIUM' ? 220 : 440;
    const fall = ch.weather === 'rain' ? -15.5 : ch.weather === 'snow' ? -3.4 : -1.8;
    this.wasm.initWeatherParticles(pCount, 44, fall);
  }

  async loadAndStartChapter(chapterId) {
    const party=this.link;
    this.studio.stop();this.cinema.clear();
    this.director?.dispose();
    this.director=null;
    this.front?.dispose();this.front=null;
    this.menuFX.setActive(false); // 0% CPU overhead during gameplay!
    const ch = CAMPAIGN_CHAPTERS.find((c) => c.id === chapterId) || CAMPAIGN_CHAPTERS[0];
    this.currentChapter = ch;
    this.field.reset(); this.weapons.breath=3;this.weapons.steady=false;
    this.audio.indoors = false;
    this.weapons.inspectTime = 0;
    this.state = 'BOOT';
    this.controlMode = 'FOOT';
    this.activeVehicle = null;
    this.activeEmplacement = null;
    this.hud.setVehicleModeBanner(null);
    this._exitPointerLock();

    const chTitle = `CH.${String(ch.id).padStart(2, '0')} • ${this.i18n.pick(ch.title)}`;
    this.hud.showLoading(chTitle, this.i18n.pick(ch.briefing));

    try {
      const assets = [...new Set([
        ...ch.assets, 'air_spitfire','map_opel_blitz','veh_panzer2','map_freya_radar','map_handheld_radio', 'map_weapon_crate', 'veh_willys_lp',
        'wpn_f1_grenade','wpn_m24_grenade','wpn_mk2_grenade','wpn_stielhandgranate','map_cartridge_box',
        'map_oerlikon_20mm','map_120mm_gun_m1','map_6pounder_at','map_flak37','veh_37mm_m3',
        ...Object.values(WEAPON_CATALOG).map(w=>w.assetKey),
        ...WW2_KIT_KEYS, ...CHAPTER_MODELS[ch.id],
        'wpn_mine01','map_jerrycan', 'map_old_ammo_case', 'veh_m4_sherman', 'map_m1919_browning',
      ])];
      let packs=0,models=0;
      const progress=()=>{
        if(!party?.closed)this.hud.updateLoadingProgress(1+packs*5+Math.floor(models*.59));
      };
      progress();
      const stage=label=>{document.getElementById('load-status-lbl').textContent=label;};
      const yieldFrame=()=>new Promise(done=>requestAnimationFrame(()=>setTimeout(done,0)));
      stage('01 / 3D modellar');
      await yieldFrame();
      await Promise.all([
        ...[loadLife(),loadParts(),loadAtmosphere()].map(task=>task.then(()=>{packs++;progress();})),
        this.assetManager.loadBatch(assets,pct=>{models=pct;progress();},party?45000:0)
      ]);

      if(party&&party.closed){this.hud.hideLoading();return;}
      this.weapons.clearWorldFX();
      this._clearExplosionsAndDebris();
      this._applyChapterAtmosphere(ch);

      this.mapBuilder.emitTracer=(start,dir)=>this.weapons.spawnExternalTracer(start,dir);
      stage('02 / Yer va binolar');await yieldFrame();
      if(party?.closed){this.hud.hideLoading();return;}
      const spawnInfo = this.mapBuilder.buildChapter(ch);
      this.hud.updateLoadingProgress(86);stage('03 / Personajlar va ovoz');await yieldFrame();
      if(party?.closed){this.hud.hideLoading();return;}

      this.player.pos.copy(spawnInfo.playerSpawn);
      if(party?.mode==='coop'){
        const slot=party.members.findIndex(([id])=>id===party.id);
        if(slot>0){
          const p=this.player.pos,x=p.x+[0,2,-2,4][slot],y=this.mapBuilder.getTerrainHeight(x,p.z);
          const test=this.wasm.resolveEntityMovement(x,y+.1,p.z,.5,1.8);
          if(Math.abs(y-p.y)<1.5&&Math.abs(test.x-x)<.1&&test.supportY<=y+.3)p.set(x,y,p.z);
        }
      }
      this.player.velY = 0;
      this._resetView();
      this.player.yaw = 0;
      this.player.pitch = 0;
      this.player.hp = 100;
      this.player.timeSinceHit = 99;
      this.player.heartbeatAccum = 0;
      this.player.stamina = 100;
      this.player.crouching = false;
      this.player.dead = false;
      this.player.respawnTimer = 0;
      this.player.invulnTimer = 0;
      this.player.shake = 0;
      this.hud.updateBloodVignette(1.0, 0);

      this.flashlightOn = ch.id === 6 || ch.id === 13;
      this.flashlight.intensity = this.flashlightOn ? 4.5 : 0;

      this.weapons.setVisible(true);
      this.weapons.equipLoadout(
        ch.primaryWeapon,
        ch.secondaryWeapon,
        ch.id === 1 ? 5 : 3,
        ch.id === 1 ? 4 : 2
      );

      this.mission.waypoint.copy(spawnInfo.objectivePos);
      this.soldiers.cover = this.mapBuilder.cover;
      this.mission.poligonTargetsHit = 0;
      this.mission.objectiveActionDone = false;
      this.mission.bunkerStage = 'BREACH';
      this.mission.bunkerTimer = null;
      this.mission.c4BeepAccum = 0;
      this.front = new FrontSectors(this, spawnInfo.objectivePos);

      this.hud.updateCountdown(null);
      this.hud.setGrenadeWarning(false);
      this.hud.updateLoadingProgress(94);stage('04 / Grafik effektlar');
      await yieldFrame();
      if(party?.closed){this.hud.hideLoading();return;}
      if(this.renderer.compileAsync){
        await Promise.race([this.renderer.compileAsync(this.scene,this.camera),new Promise(done=>setTimeout(done,2500))]);
      }
      if(party?.closed){this.hud.hideLoading();return;}
      this.hud.updateLoadingProgress(100);
      this.hud.hideLoading();
      this.hud.showInGameHUD();
      this._refreshObjectiveHeader();
      this.hud.revealObjectiveFor(5.0);

      this.state = 'PLAYING';
      this._requestPointerLock();

      this.director=new BattleDirector(this);
    } catch (err) {
      console.error('[WALERON] Chapter launch error:', err);
      if(party&&!party.closed)party.launchFailed=true;
      this.hud.hideLoading();
      this.returnToMainMenu();
    }
  }

  returnToMainMenu() {
    this.studio.stop();this.link?.leave();this.cinema.clear();
    this.director?.dispose();
    this.director=null;
    this.front?.dispose();this.front=null;
    this.canvas.style.filter='';
    this.state = 'MENU';
    this.controlMode = 'FOOT';
    this.activeVehicle = null;
    this.activeEmplacement = null;
    this.audio.muteBattlefieldLoops?.();
    this.hud.setVehicleModeBanner(null);
    this._exitPointerLock();
    this.hud.showMainMenu();
    this.menuFX.setActive(true);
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
    this.hud.updateMissionHeader(header, this.front && (ch.id!==1||this.front.locked) && this.mission.bunkerStage!=='ESCAPE' ? this.front.label : obj);
  }

  _bindInputEvents() {
    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });

    this.canvas.addEventListener('click', () => {
      if (this.state === 'PLAYING' && !this.cinema.active && document.pointerLockElement !== this.canvas) {
        this._requestPointerLock();
      }
    });

    document.addEventListener('pointerlockchange', () => {
      if (this.state === 'PLAYING' && document.pointerLockElement !== this.canvas) {
        if(!this.link)this.pauseGame();
      }
    });

    document.addEventListener('mousemove', (e) => {
      if (this.state !== 'PLAYING' || this.director?.shot || this.front?.map?.hidden===false || this.player.dead || document.pointerLockElement !== this.canvas) return;
      const wpn = this.weapons.getActiveWeapon();
      const adsScale = this.weapons.adsFactor > 0.5 ? (wpn?.scoped ? 0.32 : 0.56) : this.weapons.isAds ? 0.58 : 1.0;
      const sens = 0.0021 * this.sensitivity * adsScale;
      this.player.yaw -= e.movementX * sens;
      this.player.pitch = THREE.MathUtils.clamp(
        this.player.pitch - e.movementY * sens,
        this.controlMode === 'FOOT' ? -Math.PI * 0.47 : -0.45,
        this.controlMode === 'FOOT' ? Math.PI * 0.47 : 0.62
      );
    });

    document.addEventListener('mousedown', (e) => {
      if (this.cinema.active || this.state !== 'PLAYING' || this.director?.shot || this.front?.map?.hidden===false || this.player.dead) return;
      this.audio.ensureInit();
      if (document.pointerLockElement !== this.canvas) {
        this._requestPointerLock();
        return;
      }
      if (e.button === 0) {
        this.weapons.isFiringHeld = true;
        if(this.controlMode==='FOOT')this.weapons.pressTime=.13;
        this.weapons.semiLatch = false;
      } else if (e.button === 2 && (this.controlMode === 'FOOT' || this.controlMode === 'EMPLACEMENT' || this.controlMode === 'VEHICLE')) {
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

    window.addEventListener('blur', () => {
      this.weapons.isFiringHeld = false;
      this.weapons.isAds = false;
    });

    window.addEventListener('contextmenu', (e) => e.preventDefault());

    window.addEventListener('blur',()=>{this.keys={};this.weapons.isFiringHeld=false;});
    window.addEventListener('keydown', (e) => {
      const code = e.code;
      if(this.cinema.active)return;
      if(code==='F8'&&!e.repeat&&['PLAYING','CINEMATIC'].includes(this.state)){
        e.preventDefault();this.studio.toggle();return;
      }
      if(this.state==='PLAYING'&&!e.repeat&&['F6','F7'].includes(code)&&!this.link){
        e.preventDefault();this.cinema.open(code==='F7');return;
      }
      if(code==='KeyN'&&!e.repeat&&this.controlMode==='VEHICLE')this.cabView=!this.cabView;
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
      if(this.director?.shot){
        if(code==='Space'&&!e.repeat)this.director.endShot();
        return;
      }
      if(code==='KeyM'&&!e.repeat){
        this.weapons.isFiringHeld=false;
        this.front.map.hidden=!this.front.map.hidden;
        this.front.draw();
        return;
      }
      if (code === 'KeyI' && !e.repeat && !this.player.dead && this.controlMode === 'FOOT') {
        this.weapons.inspectTime = 2;
      }

      if (code === 'KeyB' && !e.repeat && !this.player.dead && this.currentChapter.id > 1) {
        const armorChapters = [4, 5, 8, 9, 11, 12, 13];
        const res = this.soldiers.callManualReinforcements({
          playerPos: this.player.pos,
          getTerrainHeight: (x, z) => this.mapBuilder.getTerrainHeight(x, z),
          allowArmorBackup: armorChapters.includes(this.currentChapter.id),
        });
        if (!res.deployed) {
          this.audio.playRadioBeep();
          const msg =
            res.reason === 'full'
              ? this.i18n.pick({
                  UZ: 'Otryad to‘liq tarkibda! Hozircha zaxira shart emas.',
                  RU: 'Отряд в полном составе! Подкрепление пока не требуется.',
                  EN: 'Platoon at full strength! No reinforcements needed right now.',
                })
              : this.i18n.pick({
                  UZ: `Radio aloqa tayyorlanmoqda — zaxira ${res.remaining} soniyadan keyin tayyor!`,
                  RU: `Радиосвязь перезаряжается — подкрепление через ${res.remaining}с!`,
                  EN: `Radio recharging — reinforcements ready in ${res.remaining}s!`,
                });
          this.hud.showRadio('HQ • RADIO', msg, 3.2);
        }
        return;
      }

      const explore=this.director.world.explore;
      if(!e.repeat&&explore.input(code)){this.keys[code]=false;return;}
      if(explore.ride||explore.below)return;
      if (code === 'KeyE') {
        if (!e.repeat) this._tryInteract(false);
        return;
      }

      if (this.controlMode !== 'FOOT') return;

      if (code === 'Digit1') this.weapons.switchSlot(1);
      else if (code === 'Digit2') this.weapons.switchSlot(2);
      else if (code === 'KeyQ' && !e.repeat) this.weapons.switchSlot(3-this.weapons.activeSlot);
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
    this.camera.getWorldDirection(this._camFwd);
    const camX = this.player.pos.x;
    const camY = this.player.pos.y + (this.player.crouching ? 1.15 : 1.65);
    const camZ = this.player.pos.z;

    for (const item of this.mapBuilder.interactables) {
      if (item.used || (this.front?.locked && ['mission_action','plant_bunker_bomb'].includes(item.type))) continue;
      const d = this.player.pos.distanceTo(item.pos);
      if (d <= item.radius && d < bestD) {
        if (item.requireLook) {
          this._toItem.set(item.pos.x - camX, item.pos.y - camY, item.pos.z - camZ).normalize();
          if (this._camFwd.dot(this._toItem) < 0.56) continue;
        }
        best = item;
        bestD = d;
      }
    }
    return best;
  }

  _executeMissionInteractable(item) {
    if (this.front?.locked) {
      this.hud.showRadio('HQ',this.front.label,3);
      return;
    }
    if (item.type === 'mission_action') {
      if (this.currentChapter.id === 1 && this.mission.poligonTargetsHit < 5) {
        this.hud.showRadio(
          'HQ',
          this.i18n.lang === 'RU'
            ? `Сначала поразите 5 мишеней на стрельбище! (${this.mission.poligonTargetsHit}/5)`
            : this.i18n.lang === 'EN'
            ? `Hit 5 shooting targets on the range first! (${this.mission.poligonTargetsHit}/5)`
            : `Avval poligondagi 5 ta nishonni urib tushiring! (${this.mission.poligonTargetsHit}/5)`,
          4.0
        );
        return;
      }
      if (this.currentChapter.requireEnemyVehiclesDestroyed && this.vehicles.getActiveEnemyVehicles().length > 0) {
        this.hud.showRadio(
          'HQ',
          this.i18n.lang === 'RU'
            ? 'Сначала уничтожьте вражеские танки Panzer в секторе!'
            : this.i18n.lang === 'EN'
            ? 'Destroy the remaining Axis armor in the sector first!'
            : 'Avval sektordagi dushman Panzer tanklarini yakson qiling!',
          4.0
        );
        return;
      }
      item.used = true;
      this.mission.objectiveActionDone = true;
      if (item.actionKind === 'sabotage' && ![7,9].includes(this.currentChapter.id)) {
        this.triggerExplosion(item.pos.clone(), 12.0, 240, 'sabotage');
      } else {
        this.audio.playRadioBeep();
      }
      this.front.advance();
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
    }
  }

  _tryInteract(fromHoldComplete = false) {
    // 1. If currently inside a Tank/Jeep or mounted on an MG/Artillery -> EXIT!
    if (this.controlMode === 'VEHICLE' && this.activeVehicle) {
      this.exitCam=this.yawObject.position.clone();this.exitTime=.36;
      const heading=this.activeVehicle.mesh.rotation.y;
      this.activeVehicle.playerOccupied = false;
      this.player.pos.copy(this.activeVehicle.mesh.position).add(new THREE.Vector3(3.8*Math.cos(heading), .2, -3.8*Math.sin(heading)));
      this.player.pos.y = this.mapBuilder.getTerrainHeight(this.player.pos.x, this.player.pos.z);
      this.activeVehicle = null;
      this.controlMode = 'FOOT';
      this.camera.position.set(0, 0, 0);
      this.camera.fov = this.weapons.baseFov;
      this.camera.updateProjectionMatrix();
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

    const chargeTarget=rearTarget(this);
    if(chargeTarget && !this.player.dead){ attachCharge(chargeTarget); this.audio.playRadioBeep(); return; }
    // 2. Check map interactables (Weapons, Dropped Enemy Loot, Ammo, Hold-to-Plant Bombs/Sabotage)
    const item = this._findNearestInteractable();
    if (item) {
      if (item.type === 'intel') {
        localStorage.setItem('waleron_intel_' + this.currentChapter.id, '1');
        item.used = true;
        item.mesh.visible = false;
        this.audio.playRadioBeep();
        return;
      }
      if (item.type === 'weapon_pickup') {
        if(this.weapons.getActiveWeapon()?.id===item.weaponId)return;
        this.weapons.pickupWeapon(item.weaponId);
        item.used=true;
        if(item.mesh)item.mesh.visible=false;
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
      if (item.type === 'mission_action' || item.type === 'plant_bunker_bomb') {
        if (fromHoldComplete || !item.requireHold) {
          this._executeMissionInteractable(item);
        }
        return;
      }
    }

    // 3. Battlefield-Style Enter Drivable Tank/Jeep or Mount Stationary MG/Artillery!
    const nearVeh = this.vehicles.findNearestInteractiveVehicleOrGun(this.player.pos);
    if (nearVeh) {
      if (nearVeh.kind === 'vehicle') {
        this.controlMode = 'VEHICLE';
        this.activeVehicle = nearVeh.ref;
        this.activeVehicle.lastHud=null;
        this.cabView=false;this.keys.Space=false;this.exitTime=0;
        this.audio.motorProfile=nearVeh.ref.assetKey;
        this.activeVehicle.playerOccupied = true;
        this.activeVehicle.faction='allied';
        this.player.yaw = nearVeh.ref.mesh.rotation.y;
        this.player.pitch = -0.06;
        this.weapons.setVisible(false);
        this.hud.setVehicleModeBanner('vehicle');
        this.audio.playBoltCycle();
      } else {
        this.controlMode = 'EMPLACEMENT';
        this.activeEmplacement =
          nearVeh.kind === 'emplacement'
            ? nearVeh.ref
            : { pos: nearVeh.ref.mesh.position, mesh: nearVeh.ref.mesh, mountType: nearVeh.ref.mountable || 'artillery', fireCd: 0 };
        const post=this.activeEmplacement;
        if(post.operator)post.operator.mannedEmplacement=null;
        post.operator=null;
        post.playerMounted=true;
        this.weapons.setVisible(false);
        this.hud.setVehicleModeBanner('gun');
        this.audio.playBoltCycle();
      }
    }
  }

  triggerExplosion(center, radius = 8.5, maxDamage = 160, source = 'frag') {
    for(const u of this.soldiers.enemies){
      if(u.dead)continue;
      const d=u.position.distanceTo(center);
      if(d<62)u.alert=12;
      if(d<15&&!u.isBoss)u.fear=3+Math.random()*2;
    }
    if (maxDamage > 0) {
      this.director?.world.explore.blast(center,radius);
      this.director?.world.atmosphere.burst(center,radius);
      for (const cover of this.mapBuilder.cover) {
        if (cover.broken || cover.pos.distanceTo(center)>radius) continue;
        cover.broken=true;
        cover.onBreak?.();
        if(cover.structure)this.director?.collapse(cover.pos);
        this.wasm.setColliderActive(cover.collider,false);
        if (cover.instance === undefined) cover.mesh.visible=false;
        else {
          const hidden=new THREE.Matrix4().makeScale(0,0,0);
          for(let k=0;k<(cover.count||1);k++)cover.mesh.setMatrixAt(cover.instance+k,hidden);
          cover.mesh.instanceMatrix.needsUpdate=true;
        }
        this.vfx.spawnExplosion(cover.pos,2.5);
      }
      for (const prop of this.mapBuilder.explosives) {
        if (prop.mesh.visible && prop.mesh.position.distanceTo(center) < radius) this._igniteProp(prop);
      }
    }
    const distToPlayer = center.distanceTo(this.player.pos);
    this.audio.playExplosion(radius / 7.5, distToPlayer);

    if(this.currentChapter?.id===2 && distToPlayer<22)this.field.splashUntil=this.field.clock+2;
    const shakeAmt = Math.max(0, 1 - distToPlayer / 48) * 0.45;
    this.player.shake = Math.max(this.player.shake, shakeAmt);

    // Pooled Iconic Faceted Low-Poly 3D Explosion (Core + Fireball + Smoke + Debris + Embers + PointLight!)
    this.vfx.spawnExplosion(center, radius);

    this.soldiers.applyExplosionDamage(center, radius, maxDamage, source);
    for (const v of this.vehicles.vehicles) {
      if(v.destroyed)continue;
      if(source==='player_shell'&&v.faction==='allied')continue;
      if(source==='enemy_shell'&&v.faction==='axis')continue;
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
      this._damagePlayer((1 - distToPlayer / (radius * 0.78)) * 48 * armorReduction, center);
    }
    this._refreshObjectiveHeader();
  }

  _igniteProp(prop) {
    if (!prop.mesh.visible) return;
    prop.mesh.visible = false;
    if(prop.batch){
      prop.batch.setMatrixAt(prop.instance,new THREE.Matrix4().makeScale(0,0,0));
      prop.batch.instanceMatrix.needsUpdate=true;
    }
    this.wasm.setColliderActive(prop.collider, false);
    this.triggerExplosion(prop.mesh.position.clone(), 8, 230, 'fuel');
  }

  _damagePlayer(amount, origin) {
    if (this.player.dead || this.player.invulnTimer > 0 || this.state !== 'PLAYING') return;
    if(this.controlMode==='VEHICLE'&&this.activeVehicle&&!this.activeVehicle.destroyed){
      this.vehicles.damageVehicle(this.activeVehicle,amount*.32);
      this.player.shake=Math.max(this.player.shake,.06);
      return;
    }
    if(this.director?.world.story.underground||this.director?.world.explore.below)return;
    const mult = this.controlMode === 'VEHICLE' ? 0.22 : 1.0;
    if (origin) this.field.hit = {pos:origin.clone(), time:this.field.clock};
    this.player.hp = Math.max(0, this.player.hp - amount * mult);
    this.player.timeSinceHit = 0;
    this.player.shake = Math.max(this.player.shake, 0.14);

    if (this.player.hp <= 0) {
      // AAA CALL OF DUTY STYLE DEATH COLLAPSE + 2.8s IN-PLACE RESPAWN!
      this.player.dead = true;
      this.director?.world.explore.exit();
      this.player.respawnTimer = 2.8;
      this.player.deathRollTarget = (Math.random() < 0.5 ? -1 : 1) * 0.68;
      this.player.deathCollapse = 0;
      this.player.fallPitch=this.pitchObject.rotation.x;
      this.player.fallFov=this.camera.fov;
      this.front.map.hidden=true;
      this.weapons.isFiringHeld = false;
      this.weapons.isAds = false;
      this.weapons.setVisible(false);
      this.hud.setScopeVisible(false);
      this.hud.updateBloodVignette(0, 1.0);
      this.audio.playHeartbeat();
    }
  }

  _resetView(){
    this.camera.rotation.set(0,0,0);
    this.camera.position.set(0,0,0);
    this.camera.fov=this.weapons.baseFov;
    this.camera.updateProjectionMatrix();
    this.yawObject.rotation.set(0,this.player.yaw,0);
    this.pitchObject.rotation.set(0,0,0);
    this.canvas.style.filter='';
    this.weapons.adsFactor=0;
    this.player.deathCollapse=0;
    this.player.deathRollTarget=0;
    this.player.shake=0;
  }

  _respawnPlayerInPlace() {
    // Exit vehicle/emplacement cleanly if killed while mounted
    if (this.activeVehicle) { this.activeVehicle.playerOccupied = false; this.activeVehicle = null; }
    if (this.activeEmplacement) { this.activeEmplacement.playerMounted = false; this.activeEmplacement = null; }
    this.controlMode = 'FOOT';
    this.hud.setVehicleModeBanner(null);

    this.player.pos.copy(this.front.respawnPoint());
    this.player.grounded=true;
    this.front.map.hidden=true;
    if(this.mission.bunkerStage==='ESCAPE'){
      this.mission.bunkerTimer=Math.max(20,this.mission.bunkerTimer);
    }
    this.player.velY = 0;
    this.player.pitch = 0;
    this.player.hp = 100;
    this.player.timeSinceHit = 99;
    this.player.stamina = 100;
    this.player.crouching = false;
    this.player.dead = false;
    this.player.respawnTimer = 0;
    this.player.deathCollapse = 0;
    this._resetView();
    this.player.invulnTimer = 4; // Brief spawn protection

    this.weapons.setVisible(true);
    this.weapons.resupplyAll();
    this.hud.updateBloodVignette(1.0, 0);
    if (this.mission.bunkerTimer === null) this.hud.updateCountdown(null);
  }

  _completeChapter() {
    this.front.map.hidden=true;
    if(this.link?.isHost)this.link.send({t:'world',units:[],done:true});
    this.director.startShot('departure');
  }

  _finishChapter() {
    if (this.state !== 'PLAYING') return;
    if (this.front?.key) { localStorage.removeItem(this.front.key); localStorage.removeItem(this.front.phaseKey); }
    const nextId = Math.min(13, this.currentChapter.id + 1);
    this.link?.leave();
    this.hud.unlockChapter(nextId);
    this.studio.stop();report(this);
    this.audio.finale();

    this.state = 'ENDED';
    this.weapons.isFiringHeld = false;
    this.weapons.isAds = false;
    this._exitPointerLock();

    this.hud.showModal({
      title: this.i18n.t('missionComplete'),
      desc: `CH.${String(this.currentChapter.id).padStart(2, '0')} — ${this.i18n.pick(this.currentChapter.title)}`,
      primaryLabel: 'Keyingi bob • '+nextId,
      onPrimary: () => {
        this.hud.hideModal();
        this.returnToMainMenu();
        this.loadAndStartChapter(nextId);
      },
    });
  }

  _startBunkerDetonationCinematic() {
    if(this.link?.isHost)this.link.send({t:'world',units:[],done:true});
    this.state = 'CINEMATIC';
    this.mission.bunkerStage = 'DETONATING';
    this.audio.finale();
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
      localStorage.removeItem(this.front.key);
      localStorage.removeItem(this.front.phaseKey);
      this.state = 'ENDED';
      this.hud.updateCountdown(null);
      localStorage.setItem('wal_complete','1');
      this.studio.stop();report(this);
      localStorage.setItem('wal_survivors',String(this.soldiers.allies.filter(a=>!a.dead).length));
      this._exitPointerLock();
      this.hud.showModal({
        title: this.i18n.t('victoryFinaleTitle'),
        desc: ending(),
        primaryLabel: 'Bosh menyu',
        onPrimary: () => {
          this.hud.hideModal();
          this.returnToMainMenu();
        },
      });
    }
  }

  _clearExplosionsAndDebris() {
    this.vfx.clear();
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
    const p0 = this._projP0;
    const p1 = this._projP1;
    const dir = this._projDir;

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
        const clampedEnd = worldHit ? this._projClamp.set(worldHit.point.x, worldHit.point.y, worldHit.point.z) : p1;
        const soldierHit = this.soldiers.testSegmentHitEnemies(p0, clampedEnd, info.damage);
        if (soldierHit && soldierHit.distance <= worldDist) {
          if(this.link&&!this.link.isHost)this.link.send({t:'hit',index:this.soldiers.enemies.indexOf(soldierHit.enemy)});
          this.audio.playHitmarker(soldierHit.isHeadshot);
          if (soldierHit.isHeadshot) this.field.helmet(soldierHit);
          this.hud.triggerHitmarker(soldierHit.isHeadshot);
          this.wasm.deactivateProjectile(i);
          if (soldierHit.killed) this._refreshObjectiveHeader();
          continue;
        }
      }

      // 3. Apply Solid Cover / Target / Vehicle Impact & Material FX!
      if (worldHit) {
        const hitMeta = worldHit.meta;
        if(hitMeta?.type==='scenery')this.director.world.explore.break(hitMeta.piece,info.damage);
        if (hitMeta?.type === 'explosive') {
          this._igniteProp(hitMeta);
        } else if (hitMeta?.type === 'shooting_target') {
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
    const weatherType = this.director?.weather || this.currentChapter?.weather || 'ash';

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
    const fx=this.cameraFX??1;
    const shakeX = (Math.random() - 0.5) * this.player.shake*fx;
    const shakeY = (Math.random() - 0.5) * this.player.shake*fx;

    if (this.player.invulnTimer > 0) this.player.invulnTimer = Math.max(0, this.player.invulnTimer - dt);

    // AAA Call of Duty Sideways Camera Collapse & Pulsing Blood Vision during 2.8s Respawn!
    if (this.player.dead) {
      this.player.respawnTimer -= dt;
      const age=2.8-this.player.respawnTimer;
      const t=THREE.MathUtils.smoothstep(age,.08,.89);
      const impact=Math.max(0,age-.89);
      const bounce=Math.sin(impact*16)*Math.exp(-impact*7);
      this.player.deathCollapse=t;
      const cdEl = this.hud.elCountdown;
      if (cdEl) {
        const lbl =
          this.i18n.lang === 'RU'
            ? `ВЫ ПОГИБЛИ — ВОЗРОЖДЕНИЕ: ${Math.max(0, this.player.respawnTimer).toFixed(1)}s`
            : this.i18n.lang === 'EN'
            ? `KILLED IN ACTION — RESPAWNING: ${Math.max(0, this.player.respawnTimer).toFixed(1)}s`
            : `HALOK BO‘LDINGIZ — QAYTA TIRILISH: ${Math.max(0, this.player.respawnTimer).toFixed(1)}s`;
        cdEl.textContent = lbl;
        cdEl.classList.remove('hidden');
      }
      const eyeY=THREE.MathUtils.lerp(this.player.crouching?1.1:1.62,.29,t)+.13*bounce;
      const side=this.player.deathRollTarget;
      const dx=Math.cos(this.player.yaw)*side*t,dz=-Math.sin(this.player.yaw)*side*t;
      const x=this.player.pos.x+dx,z=this.player.pos.z+dz;
      const ground=Math.max(this.player.pos.y,this.mapBuilder.getTerrainHeight(x,z));
      this.yawObject.position.set(x,ground+eyeY,z);
      this.pitchObject.rotation.x=THREE.MathUtils.lerp(this.player.fallPitch||0,.11,t)-.21*Math.sin(t*Math.PI)+bounce*.06;
      this.camera.rotation.z=side*(t+.12*bounce);
      this.camera.fov=(this.player.fallFov||74)+t*8;
      this.camera.updateProjectionMatrix();
      const fade=THREE.MathUtils.smoothstep(age,1.6,2.78);
      this.canvas.style.filter='brightness('+(1-.35*t-.6*fade)+')';
      this.hud.updateBloodVignette(0,.5+.28*Math.sin(age*7)**2);
      if(age>=.89&&age-dt<.89)this.audio.playFallImpact();
      if (this.player.respawnTimer <= 0) {
        this._respawnPlayerInPlace();
      }
      return { horizSpeed: 0, sprinting: false };
    }

    // MODE A: DRIVING WWII TANK OR JEEP (Battlefield Commander Chase Camera + RMB Gunner Optics Zoom!)
    if(this.activeEmplacement?.vehicle?.destroyed)this._tryInteract();
    if (this.controlMode === 'VEHICLE' && this.activeVehicle?.destroyed) this._tryInteract();
    if (this.controlMode === 'VEHICLE' && this.activeVehicle) {
      const hull=this.activeVehicle;
      const pct=Math.ceil(hull.hp/hull.maxHp*100);
      if(hull.lastHud!==pct){
        this.hud.elVehBar.textContent=this.i18n.t('vehicleBarText')+'   |   '+this.i18n.pick({UZ:'ZIRH',EN:'HULL',RU:'HP'})+' '+pct+'%';
        hull.lastHud=pct;
      }
      const hullYaw = this.activeVehicle.mesh.rotation.y;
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
      // Chase the actual turn (including collision corrections). Preserve free aim in optics.
      if (!this.weapons.isAds) this.player.yaw += this.activeVehicle.mesh.rotation.y - hullYaw;
      this.player.pos.copy(this.activeVehicle.mesh.position);
      const isJeep = this.activeVehicle.isJeep;
      const gunnerZoom = Boolean(this.weapons.isAds||this.cabView);
      const targetFov = gunnerZoom ? (isJeep ? 48 : 38) : this.weapons.baseFov;
      if (Math.abs(this.camera.fov - targetFov) > 0.08) {
        this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, Math.min(1, dt * 11));
        this.camera.updateProjectionMatrix();
      }
      // Smooth third-person chase camera behind & above tank (or forward turret optics on RMB!)
      const steering = this.keys.KeyA || this.keys.KeyD || this.keys.ArrowLeft || this.keys.ArrowRight;
      if (!this.weapons.isAds && (steering||this.keys.KeyW||this.keys.KeyS||this.keys.ArrowUp||this.keys.ArrowDown)) {
        const delta = this.activeVehicle.mesh.rotation.y - this.player.yaw;
        this.player.yaw += Math.atan2(Math.sin(delta), Math.cos(delta)) * (1-Math.exp(-dt*4));
      }
      const chaseBack = gunnerZoom ? 0.0 : (isJeep ? 4.8 : 7.4);
      const chaseUp = gunnerZoom
        ? this.activeVehicle.dimensions.y + (isJeep ? 0.35 : 0.45)
        : this.activeVehicle.dimensions.y + (isJeep ? 1.55 : 2.15);
      const desiredCamX = this.player.pos.x + Math.sin(this.player.yaw) * chaseBack;
      const desiredCamZ = this.player.pos.z + Math.cos(this.player.yaw) * chaseBack;
      const camGround = this.mapBuilder.getTerrainHeight(desiredCamX, desiredCamZ);
      const desiredCamY = Math.max(camGround + 1.1, this.player.pos.y + chaseUp + fx*Math.sin(hull.suspPhase)*Math.min(.045,hull.trackSpeed*.005));
      const camLerp = Math.min(1, dt * 12);
      this.yawObject.position.x = THREE.MathUtils.lerp(this.yawObject.position.x, desiredCamX, camLerp) + shakeX;
      this.yawObject.position.y = THREE.MathUtils.lerp(this.yawObject.position.y, desiredCamY, camLerp) + shakeY;
      this.yawObject.position.z = THREE.MathUtils.lerp(this.yawObject.position.z, desiredCamZ, camLerp);
      this.yawObject.rotation.y = this.player.yaw;
      this.pitchObject.rotation.x = THREE.MathUtils.clamp(this.player.pitch, -0.32, 0.42);
      return { horizSpeed: Math.abs(this.activeVehicle.speed), sprinting: false };
    }

    // MODE B: OPERATING MOUNTED HEAVY MG OR FIELD ARTILLERY (Positioned BEHIND gun shield + RMB Zoom!)
    if (this.controlMode === 'EMPLACEMENT' && this.activeEmplacement) {
      this.vehicles.operateMountedGun(
        this.activeEmplacement,
        dt,
        this.player.yaw,
        this.player.pitch,
        this.weapons.isFiringHeld,
        (s, d, c) => this.weapons.spawnExternalTracer(s, d, c)
      );
      // Smooth RMB Zoom while operating MG or Artillery!
      const targetFov = this.weapons.isAds ? 44 : this.weapons.baseFov;
      if (Math.abs(this.camera.fov - targetFov) > 0.08) {
        this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, Math.min(1, dt * 12));
        this.camera.updateProjectionMatrix();
      }
      const isArt = this.activeEmplacement.mountType === 'artillery';
      const backDist = isArt ? 2.05 : 0.95;
      const camH = isArt ? 1.72 : 1.58;
      const ep = this.activeEmplacement.basePos || this.activeEmplacement.pos;
      const cx = ep.x + Math.sin(this.player.yaw) * backDist;
      const cz = ep.z + Math.cos(this.player.yaw) * backDist;
      this.player.pos.set(cx, ep.y, cz);
      this.yawObject.position.set(cx + shakeX, ep.y + camH + shakeY, cz);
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

    const baseSpeed = this.director.world.explore.prone?1.65:this.player.crouching ? 3.4 : sprinting ? 8.5 : 5.6;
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

    const cellar=this.director?.world.story.underground||this.director.world.explore.below;
    const depth=this.director.world.explore.below?-15:-20;
    const col = this.wasm.resolveEntityMovement(
      nextX,
      Math.max(nextY, cellar?depth:this.mapBuilder.getTerrainHeight(nextX, nextZ)) + 0.05,
      nextZ,
      0.44,
      this.director.world.explore.prone?.58:this.player.crouching ? 1.15 : 1.75
    );
    this.player.pos.x = col.x;
    this.player.pos.z = col.z;

    const groundY = cellar?depth:Math.max(this.mapBuilder.getTerrainHeight(this.player.pos.x, this.player.pos.z), col.supportY);
    if (nextY <= groundY) {
      if(!this.player.grounded&&this.player.velY< -4)this.landing=Math.min(.22,-this.player.velY*.014);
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
        const surf = this.director.world.d.weather==='rain'?'mud':this.currentChapter.weather === 'snow' ? 'snow' : this.currentChapter.id === 13 && this.player.pos.z < -26 ? 'concrete' : 'dirt';
        const deck=this.currentChapter.id===7?'metal':this.currentChapter.id===4 && Math.abs(this.player.pos.z)<8?'wood':surf;
        this.audio.playFootstep(deck, sprinting);
      }
    }

    const scoped=this.weapons.getActiveWeapon()?.scoped && this.weapons.isAds;
    const holding=scoped && (this.keys.ShiftLeft || this.keys.ShiftRight);
    this.weapons.steady=Boolean(holding && this.weapons.breath>0);
    this.weapons.breath=holding?Math.max(0,this.weapons.breath-dt):Math.min(3,this.weapons.breath+dt*0.8);
    const sway=scoped && !this.weapons.steady ? 0.0028*Math.sin(this.field.clock*2.2) : 0;
    const eyeTarget = this.director.world.explore.prone?.48:this.player.crouching ? 1.08 : 1.68;
    this._currentEye = THREE.MathUtils.lerp(this._currentEye ?? 1.68, eyeTarget, Math.min(1, dt * 12));

    this.yawObject.position.set(this.player.pos.x + shakeX, this.player.pos.y + this._currentEye + shakeY + (this.player.grounded&&!this.weapons.isAds?.016*fx*Math.sin(this.director.world.explore.phase):0), this.player.pos.z);
    this.yawObject.rotation.y = this.player.yaw;
    this.landing=(this.landing||0)*Math.exp(-dt*10);
    this.yawObject.position.y-=this.landing*fx;
    if(this.exitTime>0){
      this.exitTime-=dt;
      this.yawObject.position.lerp(this.exitCam,fx*THREE.MathUtils.smoothstep(this.exitTime,0,.36));
    }
    this.yawObject.rotation.z=0;
    this.pitchObject.rotation.x = this.player.pitch+sway;

    return { horizSpeed, sprinting };
  }

  _checkMissionObjectives(dt) {
    const ch = this.currentChapter;
    if(this.player.dead)return;
    this.front?.update(dt);
    const distToWp = this.player.pos.distanceTo(this.mission.waypoint);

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

    // All 13 chapters culminate in a player-driven interactive action (Hold [E]/[F] at objectivePos!)
    if (distToWp < 28) {
      this.hud.revealObjectiveFor(1.5);
    }
  }

  _loop(now) {
    requestAnimationFrame((t) => this._loop(t));
    const frameTime=Math.max(.001,(now-this.lastFrameTime)/1000);
    const dt = Math.min(.05,frameTime);
    this.lastFrameTime = now;
    if(this.cinema.active){this.cinema.draw(dt);return;}

    this.fpsFrames++;
    this.fpsAccum += frameTime;
    if (this.fpsAccum >= 0.5) {
      this.currentFps = Math.round(this.fpsFrames / this.fpsAccum);
      this.fpsFrames = 0;
      this.fpsAccum = 0;
      this.hud.updateTelemetry(this.currentFps);
      if(this.state==='PLAYING' && !document.hidden && !this.director?.shot){
        this.slowFrames=this.currentFps<54?this.slowFrames+1:0;
        this.fastFrames=this.currentFps>=59?this.fastFrames+1:0;
        const ratio=this.renderer.getPixelRatio();
        if(this.slowFrames>=3 && ratio>.6){
          this.renderer.setPixelRatio(Math.max(.6,ratio-(this.currentFps<39?.15:.065)));
          this.slowFrames=0;
        }else if(this.fastFrames>=18 && ratio<this.maxRenderRatio){
          this.renderer.setPixelRatio(Math.min(this.maxRenderRatio,ratio+.07));
          this.fastFrames=0;
        }
      }
    }

    if (this.skyDome) {
      this.skyDome.rotation.y += dt * 0.002;
      this.skyDome.position.copy(this.yawObject.position);
      if (this.skyDome.material?.uniforms?.uTime) {
        this.skyDome.material.uniforms.uTime.value += dt;
      }
    }
    // Quantize shadow-camera anchor to 2m grid steps to eliminate sub-pixel shadow shimmer & matrix rebuild overhead
    const sx = Math.round(this.yawObject.position.x * 0.5) * 2;
    const sz = Math.round(this.yawObject.position.z * 0.5) * 2;
    this.sunLight.position.set(sx + 58, this.yawObject.position.y + 52, sz - 52);
    this.sunLight.target.position.set(sx, this.yawObject.position.y, sz);

    if (this.state === 'MENU') {
      // Main Menu uses crisp full-screen waleron-banner.jpg — skip heavy 3D menu rendering so background GLB prefetch is 100% smooth & fast!
      return;
    }

    if(this.state==='PLAYING' && this.director?.shot){
      this.director.film(dt);
    }else if (this.state === 'PLAYING') {
      this.director?.update(dt);
      const { horizSpeed, sprinting } = this.director.world.explore.drive(dt)||this._updatePlayerAndVehicle(dt);
      this.link?.move(this.player.pos,this.player.yaw,this.scene);
      const p = this.player.pos;
      this.audio.forest=this.currentChapter.id===6;
      this.audio.indoors = this.director.world.story.underground || this.currentChapter.id === 13 && Math.abs(p.x) < 22 && p.z < -29 && p.z > -102 && p.y < 7;
      this.field.update(dt);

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

      const windX = this.director.world.wind.x;
      this.wasm.step(dt, windX, this.director.world.wind.y, this.player.pos.x, this.player.pos.z, 44);
      this._processWasmProjectiles();

      this.mapBuilder.updateDynamicProps(dt,this.player.pos);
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
        (dmg, origin) => this._damagePlayer(dmg, origin),
        (s, d, c, hostile) => {
          this.weapons.spawnExternalTracer(s, d, c);
          if (hostile) this.field.shot(s);
        },
        (pos) => this.weapons.getNearestIncomingGrenade(pos, null),
        this.mission.waypoint
      );

      this.audio.updateBattlefieldAmbience(dt, this.currentChapter.id === 1 ? 0.2 : 1.0);
      this.hud.tickObjectiveVisibility(dt);

      // Incoming enemy grenade HUD warning
      const nearGrenade = this.weapons.getNearestIncomingGrenade(this.player.pos, 'player');
      this.hud.setGrenadeWarning(Boolean(nearGrenade), nearGrenade ? nearGrenade.dist : 0);

      // Context-sensitive [E] / [F] interaction prompt + Tactical Hold Progress Bar for Mission Objectives!
      if (this.controlMode !== 'FOOT') {
        this._interactHoldProgress = 0;
        this.hud.updateInteractPrompt(null);
      } else {
        const sticky=rearTarget(this);
        const near = sticky ? {type:'sticky'} : this._findNearestInteractable();
        if (near) {
          if(near.type==='sticky')this.hud.updateInteractPrompt('[E] Dinamit ? 5 s');
          else if (near.type === 'intel') {
            this.hud.updateInteractPrompt(this.i18n.pick({UZ:'[E] Shtayner papkasini olish', EN:'[E] Collect Steiner dossier', RU:'[E] Взять досье Штайнера'}));
          } else if (near.type === 'weapon_pickup' || near.type === 'dropped_loot') {
            this._interactHoldProgress = 0;
            this.hud.updateInteractPrompt(`${this.i18n.t('promptPickupWeapon')} ${near.extraLabel}`);
          } else if (near.type === 'ammo_supply') {
            this._interactHoldProgress = 0;
            this.hud.updateInteractPrompt(this.i18n.t('promptAmmoSupply'));
          } else if (near.type === 'plant_bunker_bomb' || near.type === 'mission_action') {
            const label = near.customLabels
              ? this.i18n.pick(near.customLabels)
              : near.type === 'plant_bunker_bomb'
              ? this.i18n.t('promptPlantBomb')
              : this.i18n.t('promptObjectiveAction');

            const holdingKey = Boolean(this.keys['KeyE']);
            if (holdingKey) {
              if (this._interactHoldTarget !== near) {
                this._interactHoldTarget = near;
                this._interactHoldProgress = 0;
              }
              this._interactHoldProgress += dt / 1.15;
              this.audio.playObjectiveTick?.(dt);
              if (this._interactHoldProgress >= 1.0) {
                this._interactHoldProgress = 0;
                this._tryInteract(true);
              }
            } else {
              this._interactHoldProgress = Math.max(0, this._interactHoldProgress - dt * 2.5);
            }
            this.hud.updateInteractPrompt(label, this._interactHoldProgress);
          }
        } else {
          this._interactHoldProgress = 0;
          this._interactHoldTarget = null;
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
      this.mapBuilder.updateDynamicProps(dt,this.player.pos);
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

    this.vfx.update(dt);
    this._syncWasmParticlesToInstancedMesh();
    if(this.state==='PLAYING')this.cinema.record(dt);
    // Reuse the sun depth map between frames under sustained load.
    const shadow=this.sunLight.shadow;
    const skip=this.state==='PLAYING' && this.currentFps>0 && this.currentFps<54 && !this.director?.shot;
    shadow.autoUpdate=!skip;
    if(skip){
      this.shadowTick=(this.shadowTick||0)+1;
      shadow.needsUpdate=!shadow.map || this.shadowTick%(this.currentFps<35?3:2)===0;
    }
    this.renderer.render(this.scene, this.camera);
    const director=this.director;
    if(this.state==='PLAYING'&&director&&!director.photo&&director.clock>5&&!this.player.dead){
      director.photo=true;
      const shot=document.createElement('canvas');
      shot.width=384;shot.height=246;
      shot.getContext('2d').drawImage(this.renderer.domElement,0,0,384,246);
      director.picture=shot.toDataURL('image/jpeg',.76);
      try{localStorage.setItem('wal_photo_'+((this.currentChapter.id-1)%3),director.picture);}catch{}
    }
  }
}

window.addEventListener('DOMContentLoaded', () => {
  const game = new WaleronWW2Game();
  window.__WALERON_GAME__ = game;
  game.boot();
});
