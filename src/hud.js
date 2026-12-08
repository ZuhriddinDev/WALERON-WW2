// src/hud.js
// AAA Main Menu, Dedicated Campaign War-Room, Categorized Settings, Silent Loading Screen,
// Call of Duty Regenerating Blood Vignette (NO HP Bar!), Grenade Warning & Tactical Bracketed HUD

import * as THREE from 'three';

const WEAPON_SILHOUETTES = {
  smg: '<path d="M6 15h34l6-4h44v4h36v3H94v4h-8v11h-7V22H52l-5 10h-8l4-10H24l-9 9H6l7-11H6z"/>',
  rifle: '<path d="M4 18l22-3h32l8-3h66v3H92v3H58l-8 4H26L8 28H3l3-10z"/>',
  sniper: '<path d="M4 19l22-3h30l8-3h68v3H90v3H56l-8 4H25L8 29H3l3-10z M48 9h34v3H48z M55 12h3v3h-3z M73 12h3v3h-3z"/>',
  lmg: '<path d="M5 17h26l6-4h48v-6h6v6h40v4H96l8 12h-5l-7-12H58l-5 10h-8l3-10H26L10 27H4z"/>',
  at_rifle: '<path d="M2 18h28l6-3h98v3H96l9 13h-4l-8-13H50l-5 9h-7l3-9H22L8 27H2z"/>',
  pistol: '<path d="M26 9h56v7H54l-4 5v10H38l4-13h-8l-8-5z"/>',
};

export class TacticalHUD {
  constructor({ i18n, audio, wasm, chapters, callbacks }) {
    this.i18n = i18n;
    this.audio = audio;
    this.wasm = wasm;
    this.chapters = chapters;
    this.cb = callbacks;

    this.unlockedMax = Number(localStorage.getItem('waleron_unlocked') || 1);
    this.unlockAll = localStorage.getItem('waleron_unlock_all') === '1';
    this.quality = localStorage.getItem('waleron_quality') || 'HIGH';
    this.shadows = (localStorage.getItem('waleron_shadows') ?? '1') === '1';
    this.fov = Number(localStorage.getItem('waleron_fov') || 74);
    this.sensitivity = Number(localStorage.getItem('waleron_sens') || 1.0);

    this.radioTimeout = null;
    this.hitmarkerTimeout = null;
    this.objectiveRevealTimer = 5.0; // Call of Duty TAB 5-second objective + waypoint reveal!
    this._projVec = new THREE.Vector3();

    this._cacheElements();
    this._bindEvents();
    this.refreshTexts();
  }

  _cacheElements() {
    this.elLoading = document.getElementById('loading-screen');
    this.elLoadBar = document.getElementById('load-bar');
    this.elLoadPct = document.getElementById('load-pct');
    this.elLoadStatus = document.getElementById('load-status-lbl');
    this.elLoadChName = document.getElementById('load-chapter-name');
    this.elLoadBrief = document.getElementById('load-brief');

    this.elMainMenu = document.getElementById('main-menu');
    this.elSubOverlay = document.getElementById('subscreen-overlay');
    this.elSubContent = document.getElementById('subscreen-content');
    this.elPauseModal = document.getElementById('pause-modal');
    this.elModalTitle = document.getElementById('modal-title');
    this.elModalDesc = document.getElementById('modal-desc');
    this.btnModalPrimary = document.getElementById('btn-modal-primary');

    this.elHud = document.getElementById('hud-root');
    this.elBlood = document.getElementById('blood-overlay');
    this.elWhiteFlash = document.getElementById('white-flash');
    this.elRadar = document.getElementById('radar-canvas');
    this.radarCtx = this.elRadar.getContext('2d');
    this.elFps = document.getElementById('hud-fps');
    this.elWasm = document.getElementById('hud-wasm');
    this.elChLabel = document.getElementById('hud-chapter-label');
    this.elObjText = document.getElementById('hud-obj-text');
    this.elTopCenter = document.querySelector('.hud-top-center');
    this.elCountdown = document.getElementById('countdown-banner');
    this.elGrenadeWarn = document.getElementById('grenade-warning');
    this.elVehBar = document.getElementById('vehicle-hud-bar');

    this.elRadioBox = document.getElementById('radio-box');
    this.elRadioSender = document.getElementById('radio-sender');
    this.elRadioMsg = document.getElementById('radio-msg');

    this.elWaypoint = document.getElementById('waypoint-marker');
    this.elWpDist = document.getElementById('wp-dist');
    this.elInteract = document.getElementById('interact-prompt');
    this.elScope = document.getElementById('sniper-scope');
    this.elCrosshair = document.getElementById('crosshair');
    this.elHitmarker = document.getElementById('hitmarker');

    this.elFragCnt = document.getElementById('hud-frag-count');
    this.elSmokeCnt = document.getElementById('hud-smoke-count');
    this.elSlot1 = document.getElementById('hud-slot-1');
    this.elSlot2 = document.getElementById('hud-slot-2');
    this.elW1Name = document.getElementById('hud-w1-name');
    this.elW1Svg = document.getElementById('hud-w1-svg');
    this.elW1Mag = document.getElementById('hud-w1-mag');
    this.elW1Res = document.getElementById('hud-w1-res');
    this.elW2Name = document.getElementById('hud-w2-name');
    this.elW2Svg = document.getElementById('hud-w2-svg');
    this.elW2Mag = document.getElementById('hud-w2-mag');
    this.elW2Res = document.getElementById('hud-w2-res');
    this.elAmmoWarn = document.getElementById('hud-ammo-warn');
  }

  _bindEvents() {
    document.querySelectorAll('.lang-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.ensureInit();
        this.i18n.setLang(btn.dataset.lang);
        this.refreshTexts();
      });
    });

    document.getElementById('btn-campaign').addEventListener('click', () => {
      this.audio.ensureInit();
      this.openWarRoom();
    });

    document.getElementById('btn-settings').addEventListener('click', () => {
      this.audio.ensureInit();
      this.openSettings();
    });

    document.getElementById('btn-controls').addEventListener('click', () => {
      this.audio.ensureInit();
      this.openControls();
    });

    this.btnModalPrimary.addEventListener('click', () => {
      if (this._modalPrimaryAction) this._modalPrimaryAction();
    });

    document.getElementById('btn-modal-restart').addEventListener('click', () => {
      this.hideModal();
      this.cb.onRestartChapter();
    });

    document.getElementById('btn-modal-menu').addEventListener('click', () => {
      this.hideModal();
      this.cb.onReturnMainMenu();
    });
  }

  refreshTexts() {
    const t = (k) => this.i18n.t(k);
    document.querySelectorAll('.lang-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.lang === this.i18n.lang);
    });
    document.getElementById('load-studio').textContent = t('studio');
    document.getElementById('load-status-lbl').textContent = t('loadingTitle');
    document.getElementById('ui-studio').textContent = t('studio');
    document.getElementById('ui-subtitle').textContent = t('subtitle');
    document.getElementById('btn-campaign').textContent = t('campaignBtn');
    document.getElementById('btn-settings').textContent = t('settingsBtn');
    document.getElementById('btn-controls').textContent = t('controlsBtn');
    document.getElementById('btn-modal-restart').textContent = t('restartBtn');
    document.getElementById('btn-modal-menu').textContent = t('mainMenuBtn');
    this.elGrenadeWarn.textContent = t('grenadeWarn');
  }

  closeSubscreen() {
    this.elSubOverlay.classList.add('hidden');
  }

  openWarRoom() {
    const t = (k) => this.i18n.t(k);
    const cardsHtml = this.chapters
      .map((ch) => {
        const unlocked = this.unlockAll || ch.id <= this.unlockedMax;
        return `
          <div class="chapter-card ${unlocked ? '' : 'locked'}" data-chid="${ch.id}">
            <div class="ch-num">CH.${String(ch.id).padStart(2, '0')} • ${ch.year}</div>
            <div class="ch-name">${this.i18n.pick(ch.title)}</div>
            <div class="ch-meta">${ch.mapSize}m × ${ch.mapSize}m • ${this.i18n.pick(ch.location)}</div>
          </div>
        `;
      })
      .join('');

    this.elSubContent.innerHTML = `
      <div class="panel-header">
        <div>
          <div class="panel-title">${t('warRoomTitle')}</div>
        </div>
        <div style="display:flex; align-items:center; gap:14px;">
          <label style="font-size:12px; display:flex; align-items:center; gap:7px; cursor:pointer; color:#d7e0c8;">
            <input type="checkbox" id="chk-unlock-all" ${this.unlockAll ? 'checked' : ''} />
            ${t('unlockAllLabel')}
          </label>
          <button class="mil-btn primary" id="btn-warroom-continue" style="padding:8px 16px; font-size:12px;">
            ${t('continueBtn')} (CH.${String(this.unlockedMax).padStart(2, '0')})
          </button>
          <button class="close-btn" id="btn-sub-close">${t('closeBtn')}</button>
        </div>
      </div>
      <div class="chapters-grid">${cardsHtml}</div>
    `;
    this.elSubOverlay.classList.remove('hidden');

    document.getElementById('btn-sub-close').addEventListener('click', () => this.closeSubscreen());
    document.getElementById('btn-warroom-continue').addEventListener('click', () => {
      this.closeSubscreen();
      this.cb.onStartChapter(Math.min(13, Math.max(1, this.unlockedMax)));
    });
    document.getElementById('chk-unlock-all').addEventListener('change', (e) => {
      this.unlockAll = e.target.checked;
      localStorage.setItem('waleron_unlock_all', this.unlockAll ? '1' : '0');
      this.openWarRoom();
    });
    this.elSubContent.querySelectorAll('.chapter-card').forEach((card) => {
      card.addEventListener('click', () => {
        const id = Number(card.dataset.chid);
        if (!this.unlockAll && id > this.unlockedMax) return;
        this.closeSubscreen();
        this.cb.onStartChapter(id);
      });
    });
  }

  openSettings() {
    const t = (k) => this.i18n.t(k);
    this.elSubContent.innerHTML = `
      <div class="panel-header">
        <span class="panel-title">${t('settingsBtn')}</span>
        <button class="close-btn" id="btn-sub-close">${t('closeBtn')}</button>
      </div>
      <div class="settings-sections">
        <div class="settings-card">
          <h3>${t('catGraphics')}</h3>
          <div class="setting-row">
            <span>${t('qualityLabel')}</span>
            <div class="qual-group">
              ${['ULTRA', 'HIGH', 'MEDIUM']
                .map((q) => `<button class="qual-btn ${this.quality === q ? 'active' : ''}" data-q="${q}">${q}</button>`)
                .join('')}
            </div>
          </div>
          <div class="setting-row">
            <span>${t('shadowsLabel')}</span>
            <button class="qual-btn ${this.shadows ? 'active' : ''}" id="btn-shadows-toggle">${this.shadows ? t('onLabel') : t('offLabel')}</button>
          </div>
          <div class="setting-row">
            <span>${t('fovLabel')} (<span id="val-fov">${this.fov}°</span>)</span>
            <input type="range" id="rng-fov" min="60" max="100" step="1" value="${this.fov}" style="width:155px;" />
          </div>
        </div>

        <div class="settings-card">
          <h3>${t('catAudio')}</h3>
          <div class="setting-row">
            <span>${t('masterVolLabel')} (<span id="val-mvol">${Math.round(this.audio.volume * 100)}%</span>)</span>
            <input type="range" id="rng-mvol" min="0" max="1" step="0.05" value="${this.audio.volume}" style="width:150px;" />
          </div>
          <div class="setting-row">
            <span>${t('sfxVolLabel')} (<span id="val-sfx">${Math.round(this.audio.sfxVolume * 100)}%</span>)</span>
            <input type="range" id="rng-sfx" min="0" max="1" step="0.05" value="${this.audio.sfxVolume}" style="width:150px;" />
          </div>
          <div class="setting-row">
            <span>${t('ambVolLabel')} (<span id="val-amb">${Math.round(this.audio.ambVolume * 100)}%</span>)</span>
            <input type="range" id="rng-amb" min="0" max="1" step="0.05" value="${this.audio.ambVolume}" style="width:150px;" />
          </div>
        </div>

        <div class="settings-card">
          <h3>${t('catControls')}</h3>
          <div class="setting-row">
            <span>${t('sensLabel')} (<span id="val-sens">${this.sensitivity.toFixed(2)}</span>)</span>
            <input type="range" id="rng-sens" min="0.3" max="2.5" step="0.05" value="${this.sensitivity}" style="width:155px;" />
          </div>
        </div>

        <div class="settings-card">
          <h3>${t('catSystem')}</h3>
          <div class="setting-row">
            <span>${t('wasmStatusLabel')}</span>
            <span class="telemetry-pill">${this.wasm.mode}</span>
          </div>
          <div class="setting-row">
            <span>${t('langLabel')}</span>
            <div class="qual-group">
              ${['UZ', 'RU', 'EN']
                .map((l) => `<button class="qual-btn ${this.i18n.lang === l ? 'active' : ''}" data-setlang="${l}">${l}</button>`)
                .join('')}
            </div>
          </div>
        </div>
      </div>
    `;
    this.elSubOverlay.classList.remove('hidden');

    document.getElementById('btn-sub-close').addEventListener('click', () => this.closeSubscreen());

    this.elSubContent.querySelectorAll('[data-q]').forEach((b) => {
      b.addEventListener('click', () => {
        this.quality = b.dataset.q;
        localStorage.setItem('waleron_quality', this.quality);
        this.cb.onQualityChange(this.quality, this.shadows);
        this.openSettings();
      });
    });

    document.getElementById('btn-shadows-toggle').addEventListener('click', () => {
      this.shadows = !this.shadows;
      localStorage.setItem('waleron_shadows', this.shadows ? '1' : '0');
      this.cb.onQualityChange(this.quality, this.shadows);
      this.openSettings();
    });

    document.getElementById('rng-fov').addEventListener('input', (e) => {
      this.fov = Number(e.target.value);
      document.getElementById('val-fov').textContent = `${this.fov}°`;
      this.cb.onFovChange(this.fov);
    });

    document.getElementById('rng-sens').addEventListener('input', (e) => {
      this.sensitivity = Number(e.target.value);
      localStorage.setItem('waleron_sens', String(this.sensitivity));
      document.getElementById('val-sens').textContent = this.sensitivity.toFixed(2);
      this.cb.onSensitivityChange(this.sensitivity);
    });

    document.getElementById('rng-mvol').addEventListener('input', (e) => {
      const v = Number(e.target.value);
      this.audio.setVolume(v);
      document.getElementById('val-mvol').textContent = `${Math.round(v * 100)}%`;
    });

    document.getElementById('rng-sfx').addEventListener('input', (e) => {
      const v = Number(e.target.value);
      this.audio.setSfxVolume(v);
      document.getElementById('val-sfx').textContent = `${Math.round(v * 100)}%`;
    });

    document.getElementById('rng-amb').addEventListener('input', (e) => {
      const v = Number(e.target.value);
      this.audio.setAmbVolume(v);
      document.getElementById('val-amb').textContent = `${Math.round(v * 100)}%`;
    });

    this.elSubContent.querySelectorAll('[data-setlang]').forEach((b) => {
      b.addEventListener('click', () => {
        this.i18n.setLang(b.dataset.setlang);
        this.refreshTexts();
        this.openSettings();
      });
    });
  }

  openControls() {
    const t = (k) => this.i18n.t(k);
    const rows = t('controlsList')
      .map(
        ([k, desc]) => `
        <div class="setting-row" style="border-bottom:1px solid rgba(255,255,255,0.08);">
          <span style="font-family:Consolas,monospace; color:var(--amber); font-weight:800;">${k}</span>
          <span>${desc}</span>
        </div>`
      )
      .join('');

    this.elSubContent.innerHTML = `
      <div class="panel-header">
        <span class="panel-title">${t('controlsBtn')}</span>
        <button class="close-btn" id="btn-sub-close">${t('closeBtn')}</button>
      </div>
      ${rows}
    `;
    this.elSubOverlay.classList.remove('hidden');
    document.getElementById('btn-sub-close').addEventListener('click', () => this.closeSubscreen());
  }

  unlockChapter(chId) {
    if (chId > this.unlockedMax) {
      this.unlockedMax = Math.min(13, chId);
      localStorage.setItem('waleron_unlocked', String(this.unlockedMax));
    }
  }

  // SILENT Atmospheric Loading Screen (NEVER exposes raw .glb filenames!)
  showLoading(titleText, briefText = '') {
    this.elLoadChName.textContent = titleText || this.i18n.t('loadingTitle');
    this.elLoadBrief.textContent = briefText;
    this.elLoadStatus.textContent = this.i18n.t('loadingTitle');
    this.updateLoadingProgress(0);
    this.elLoading.classList.remove('hidden');
  }

  updateLoadingProgress(pct) {
    this.elLoadBar.style.width = `${pct}%`;
    this.elLoadPct.textContent = `${pct}%`;
  }

  hideLoading() {
    this.elLoading.classList.add('hidden');
  }

  showMainMenu() {
    this.elHud.classList.add('hidden');
    this.elPauseModal.classList.add('hidden');
    this.elSubOverlay.classList.add('hidden');
    this.elScope.classList.add('hidden');
    this.elBlood.style.opacity = '0';
    this.elMainMenu.classList.remove('hidden');
    this.refreshTexts();
  }

  showInGameHUD() {
    this.elMainMenu.classList.add('hidden');
    this.elPauseModal.classList.add('hidden');
    this.elSubOverlay.classList.add('hidden');
    this.elHud.classList.remove('hidden');
  }

  showModal({ title, desc, primaryLabel, onPrimary }) {
    this.elModalTitle.textContent = title;
    this.elModalDesc.textContent = desc || '';
    this.btnModalPrimary.textContent = primaryLabel;
    this._modalPrimaryAction = onPrimary;
    this.elPauseModal.classList.remove('hidden');
  }

  hideModal() {
    this.elPauseModal.classList.add('hidden');
  }

  showRadio(sender, msg, duration = 6.5) {
    this.audio.playRadioBeep();
    this.elRadioSender.textContent = sender;
    this.elRadioMsg.textContent = msg;
    this.elRadioBox.classList.remove('hidden');
    if (this.radioTimeout) clearTimeout(this.radioTimeout);
    this.radioTimeout = setTimeout(() => this.elRadioBox.classList.add('hidden'), duration * 1000);
  }

  triggerHitmarker(isHeadshot = false) {
    this.elHitmarker.classList.toggle('headshot', isHeadshot);
    this.elHitmarker.classList.add('show');
    if (this.hitmarkerTimeout) clearTimeout(this.hitmarkerTimeout);
    this.hitmarkerTimeout = setTimeout(() => this.elHitmarker.classList.remove('show'), isHeadshot ? 150 : 95);
  }

  // Call of Duty Style Creeping Blood Vignette (driven continuously by player HP!)
  updateBloodVignette(hpRatio, pulse = 0) {
    const damageFactor = Math.max(0, 1 - hpRatio);
    const opacity = damageFactor > 0.02 ? Math.min(0.95, damageFactor * 1.15 + pulse * 0.14) : 0;
    this.elBlood.style.opacity = opacity.toFixed(3);
  }

  triggerWhiteFlash(opacity = 0.92, durationMs = 900) {
    this.elWhiteFlash.style.opacity = String(opacity);
    setTimeout(() => (this.elWhiteFlash.style.opacity = '0'), durationMs);
  }

  setScopeVisible(visible) {
    this.elScope.classList.toggle('hidden', !visible);
    this.elCrosshair.style.display = visible ? 'none' : 'block';
  }

  setGrenadeWarning(visible, dist = 0) {
    if (!visible) {
      this.elGrenadeWarn.classList.add('hidden');
    } else {
      this.elGrenadeWarn.textContent = `${this.i18n.t('grenadeWarn')} ${Math.round(dist)}m`;
      this.elGrenadeWarn.classList.remove('hidden');
    }
  }

  setVehicleModeBanner(mode = null) {
    if (!mode) {
      this.elVehBar.classList.add('hidden');
    } else {
      this.elVehBar.textContent = mode === 'vehicle' ? this.i18n.t('vehicleBarText') : this.i18n.t('gunBarText');
      this.elVehBar.classList.remove('hidden');
    }
  }

  updateCrosshairSpread(spreadPx = 8, adsFactor = 0) {
    this.elCrosshair.style.opacity = adsFactor > 0.85 ? '0.2' : '0.92';
    const g = Math.round(5 + spreadPx);
    document.getElementById('ch-t').style.top = `${-g - 9}px`;
    document.getElementById('ch-b').style.top = `${g}px`;
    document.getElementById('ch-l').style.left = `${-g - 9}px`;
    document.getElementById('ch-r').style.left = `${g}px`;
  }

  updateWeaponsHUD(slot1, slot2, activeSlot, fragCount, smokeCount, isReloading) {
    this.elFragCnt.textContent = String(fragCount);
    this.elSmokeCnt.textContent = String(smokeCount);

    this.elSlot1.classList.toggle('active', activeSlot === 1);
    this.elSlot2.classList.toggle('active', activeSlot === 2);

    if (slot1) {
      this.elW1Name.textContent = slot1.name;
      this.elW1Svg.innerHTML = WEAPON_SILHOUETTES[slot1.weaponClass] || WEAPON_SILHOUETTES.rifle;
      this.elW1Mag.textContent = String(slot1.mag);
      this.elW1Res.textContent = `/ ${slot1.reserve}`;
    }
    if (slot2) {
      this.elW2Name.textContent = slot2.name;
      this.elW2Svg.innerHTML = WEAPON_SILHOUETTES[slot2.weaponClass] || WEAPON_SILHOUETTES.pistol;
      this.elW2Mag.textContent = String(slot2.mag);
      this.elW2Res.textContent = `/ ${slot2.reserve}`;
    }

    const activeWpn = activeSlot === 1 ? slot1 : slot2;
    if (isReloading) {
      this.elAmmoWarn.textContent = this.i18n.t('hudReloading');
    } else if (activeWpn && activeWpn.mag <= Math.ceil(activeWpn.magSize * 0.25)) {
      this.elAmmoWarn.textContent = this.i18n.t('hudLowAmmo');
    } else {
      this.elAmmoWarn.textContent = '';
    }
  }

  updateMissionHeader(chapterTitle, objectiveText) {
    this.elChLabel.textContent = chapterTitle;
    this.elObjText.textContent = objectiveText;
  }

  updateCountdown(secondsLeft) {
    if (secondsLeft === null || secondsLeft === undefined) {
      this.elCountdown.classList.add('hidden');
      return;
    }
    this.elCountdown.classList.remove('hidden');
    this.elCountdown.textContent = `${this.i18n.t('countdownPrefix')} ${Math.max(0, secondsLeft).toFixed(1)}s`;
  }

  updateInteractPrompt(text) {
    if (!text) this.elInteract.classList.add('hidden');
    else {
      this.elInteract.textContent = text;
      this.elInteract.classList.remove('hidden');
    }
  }

  revealObjectiveFor(seconds = 5.0) {
    this.objectiveRevealTimer = Math.max(this.objectiveRevealTimer, seconds);
    if (this.elTopCenter) this.elTopCenter.classList.remove('faded');
  }

  tickObjectiveVisibility(dt) {
    if (this.objectiveRevealTimer > 0) {
      this.objectiveRevealTimer = Math.max(0, this.objectiveRevealTimer - dt);
      if (this.elTopCenter) this.elTopCenter.classList.remove('faded');
    } else {
      if (this.elTopCenter) this.elTopCenter.classList.add('faded');
    }
  }

  updateWaypoint(camera, targetWorldPos, playerPos) {
    if (!targetWorldPos || this.objectiveRevealTimer <= 0) {
      this.elWaypoint.classList.add('hidden');
      return;
    }
    const dist = Math.round(playerPos.distanceTo(targetWorldPos));
    this._projVec.copy(targetWorldPos);
    this._projVec.y += 2.2;
    this._projVec.project(camera);

    const hw = window.innerWidth * 0.5;
    const hh = window.innerHeight * 0.5;
    let sx = this._projVec.x * hw + hw;
    let sy = -this._projVec.y * hh + hh;

    if (this._projVec.z > 1) {
      sx = window.innerWidth - sx;
      sy = window.innerHeight - 44;
    }
    sx = Math.max(36, Math.min(window.innerWidth - 36, sx));
    sy = Math.max(46, Math.min(window.innerHeight - 46, sy));

    this.elWaypoint.style.left = `${sx}px`;
    this.elWaypoint.style.top = `${sy}px`;
    this.elWpDist.textContent = `${dist}m`;
    this.elWaypoint.classList.remove('hidden');
  }

  updateTelemetry(fps) {
    this.elFps.textContent = `${fps} FPS`;
    this.elWasm.textContent = this.wasm.mode;
  }

  drawRadar(playerPos, playerYaw, allies, enemies, waypointPos) {
    const ctx = this.radarCtx;
    const w = 136;
    const r = w * 0.5;
    const range = 95;

    ctx.clearRect(0, 0, w, w);
    ctx.save();
    ctx.beginPath();
    ctx.arc(r, r, r - 2, 0, Math.PI * 2);
    ctx.clip();

    ctx.strokeStyle = 'rgba(185, 215, 170, 0.2)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(r, r, r * 0.5, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(195, 230, 165, 0.11)';
    ctx.beginPath();
    ctx.moveTo(r, r);
    ctx.arc(r, r, r, -Math.PI * 0.72, -Math.PI * 0.28);
    ctx.closePath();
    ctx.fill();

    const cos = Math.cos(playerYaw);
    const sin = Math.sin(playerYaw);
    const toRadar = (wx, wz) => {
      const dx = wx - playerPos.x;
      const dz = wz - playerPos.z;
      const rx = dx * cos - dz * sin;
      const rz = dx * sin + dz * cos;
      return { x: r + (rx / range) * (r - 8), y: r + (rz / range) * (r - 8) };
    };

    if (waypointPos) {
      const wp = toRadar(waypointPos.x, waypointPos.z);
      ctx.fillStyle = '#e2b453';
      ctx.fillRect(wp.x - 4, wp.y - 4, 8, 8);
    }

    for (let i = 0; i < allies.length; i++) {
      const a = allies[i];
      if (a.dead) continue;
      const p = toRadar(a.position.x, a.position.z);
      ctx.fillStyle = '#63d471';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.dead) continue;
      const p = toRadar(e.position.x, e.position.z);
      ctx.fillStyle = e.isBoss ? '#ffaa00' : '#ff4747';
      ctx.beginPath();
      ctx.arc(p.x, p.y, e.isBoss ? 5 : 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(r, r - 5);
    ctx.lineTo(r - 4, r + 4);
    ctx.lineTo(r + 4, r + 4);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }
}
