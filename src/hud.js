// src/hud.js
// Main Menu, 13-Chapter Select, Settings/WASM/GLB Telemetry, Radar, 3D Waypoints, and Tactical Bracketed HUD

import * as THREE from 'three';
import { TOTAL_GLB_COUNT } from './assetManifest.js';

const WEAPON_SILHOUETTES = {
  smg: '<path d="M6 15h34l6-4h44v4h36v3H94v4h-8v11h-7V22H52l-5 10h-8l4-10H24l-9 9H6l7-11H6z"/>',
  rifle: '<path d="M4 18l22-3h32l8-3h66v3H92v3H58l-8 4H26L8 28H3l3-10z"/>',
  sniper: '<path d="M4 19l22-3h30l8-3h68v3H90v3H56l-8 4H25L8 29H3l3-10z M48 9h34v3H48z M55 12h3v3h-3z M73 12h3v3h-3z"/>',
  lmg: '<path d="M5 17h26l6-4h48v-6h6v6h40v4H96l8 12h-5l-7-12H58l-5 10h-8l3-10H26L10 27H4z"/>',
  at_rifle: '<path d="M2 18h28l6-3h98v3H96l9 13h-4l-8-13H50l-5 9h-7l3-9H22L8 27H2z"/>',
  pistol: '<path d="M14 7h52v6H40l-4 4v9H24l4-12h-8l-6-4z"/>',
};

export class TacticalHUD {
  constructor({ i18n, audio, assetManager, wasm, chapters, callbacks }) {
    this.i18n = i18n;
    this.audio = audio;
    this.assetManager = assetManager;
    this.wasm = wasm;
    this.chapters = chapters;
    this.cb = callbacks;

    this.unlockedMax = Number(localStorage.getItem('waleron_unlocked') || 1);
    this.unlockAll = localStorage.getItem('waleron_unlock_all') === '1';
    this.quality = localStorage.getItem('waleron_quality') || 'HIGH';
    this.sensitivity = Number(localStorage.getItem('waleron_sens') || 1.0);
    this.activeRightTab = 'chapters';

    this.radioTimeout = null;
    this.hitmarkerTimeout = null;
    this._projVec = new THREE.Vector3();

    this._cacheElements();
    this._bindEvents();
    this.refreshTexts();
  }

  _cacheElements() {
    this.elLoading = document.getElementById('loading-screen');
    this.elLoadBar = document.getElementById('load-bar');
    this.elLoadPct = document.getElementById('load-pct');
    this.elLoadFile = document.getElementById('load-asset-file');
    this.elLoadChName = document.getElementById('load-chapter-name');
    this.elLoadBrief = document.getElementById('load-brief');

    this.elMainMenu = document.getElementById('main-menu');
    this.elRightPanel = document.getElementById('menu-right-panel');
    this.elPauseModal = document.getElementById('pause-modal');
    this.elModalTitle = document.getElementById('modal-title');
    this.elModalDesc = document.getElementById('modal-desc');
    this.btnModalPrimary = document.getElementById('btn-modal-primary');

    this.elHud = document.getElementById('hud-root');
    this.elRadar = document.getElementById('radar-canvas');
    this.radarCtx = this.elRadar.getContext('2d');
    this.elFps = document.getElementById('hud-fps');
    this.elWasm = document.getElementById('hud-wasm');
    this.elChLabel = document.getElementById('hud-chapter-label');
    this.elObjText = document.getElementById('hud-obj-text');
    this.elCountdown = document.getElementById('countdown-banner');

    this.elRadioBox = document.getElementById('radio-box');
    this.elRadioSender = document.getElementById('radio-sender');
    this.elRadioMsg = document.getElementById('radio-msg');

    this.elWaypoint = document.getElementById('waypoint-marker');
    this.elWpDist = document.getElementById('wp-dist');
    this.elInteract = document.getElementById('interact-prompt');
    this.elScope = document.getElementById('sniper-scope');
    this.elCrosshair = document.getElementById('crosshair');
    this.elHitmarker = document.getElementById('hitmarker');
    this.elVignette = document.getElementById('damage-vignette');
    this.elWhiteFlash = document.getElementById('white-flash');

    this.elHpNum = document.getElementById('hud-hp-num');
    this.elHpBar = document.getElementById('hud-hp-bar');
    this.elStamBar = document.getElementById('hud-stam-bar');
    this.elStance = document.getElementById('hud-stance');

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
        document.querySelectorAll('.lang-btn').forEach((b) => b.classList.toggle('active', b === btn));
        this.refreshTexts();
      });
    });

    document.getElementById('btn-continue').addEventListener('click', () => {
      this.audio.ensureInit();
      const ch = Math.min(13, Math.max(1, this.unlockedMax));
      this.cb.onStartChapter(ch);
    });

    document.getElementById('btn-new-game').addEventListener('click', () => {
      this.audio.ensureInit();
      this.cb.onStartChapter(1);
    });

    document.getElementById('btn-chapters').addEventListener('click', () => {
      this.activeRightTab = 'chapters';
      this.renderRightPanel();
    });

    document.getElementById('btn-settings').addEventListener('click', () => {
      this.activeRightTab = 'settings';
      this.renderRightPanel();
    });

    document.getElementById('btn-controls').addEventListener('click', () => {
      this.activeRightTab = 'controls';
      this.renderRightPanel();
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
    document.getElementById('ui-studio').textContent = t('studio');
    document.getElementById('ui-subtitle').textContent = t('subtitle');
    document.getElementById('btn-continue').textContent = `${t('continueBtn')} (CH.${String(this.unlockedMax).padStart(2, '0')})`;
    document.getElementById('btn-new-game').textContent = t('newGameBtn');
    document.getElementById('btn-chapters').textContent = t('chaptersBtn');
    document.getElementById('btn-settings').textContent = t('settingsBtn');
    document.getElementById('btn-controls').textContent = t('controlsBtn');
    document.getElementById('lbl-hp').textContent = t('hudHealth');
    document.getElementById('lbl-stam').textContent = t('hudStamina');
    document.getElementById('btn-modal-restart').textContent = t('restartBtn');
    document.getElementById('btn-modal-menu').textContent = t('mainMenuBtn');
    this.renderRightPanel();
  }

  renderRightPanel() {
    if (!this.elRightPanel) return;
    const t = (k) => this.i18n.t(k);

    if (this.activeRightTab === 'chapters') {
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

      this.elRightPanel.innerHTML = `
        <div class="panel-header">
          <span class="panel-title">${t('chaptersBtn')}</span>
          <label style="font-size:12px; display:flex; align-items:center; gap:7px; cursor:pointer; color:#d7e0c8;">
            <input type="checkbox" id="chk-unlock-all" ${this.unlockAll ? 'checked' : ''} />
            ${t('unlockAllLabel')}
          </label>
        </div>
        <div class="chapters-grid">${cardsHtml}</div>
      `;

      const chk = document.getElementById('chk-unlock-all');
      if (chk) {
        chk.addEventListener('change', (e) => {
          this.unlockAll = e.target.checked;
          localStorage.setItem('waleron_unlock_all', this.unlockAll ? '1' : '0');
          this.renderRightPanel();
        });
      }

      this.elRightPanel.querySelectorAll('.chapter-card').forEach((card) => {
        card.addEventListener('click', () => {
          const id = Number(card.dataset.chid);
          if (!this.unlockAll && id > this.unlockedMax) return;
          this.audio.ensureInit();
          this.cb.onStartChapter(id);
        });
      });
    } else if (this.activeRightTab === 'settings') {
      const loadedCnt = this.assetManager.getLoadedCount();
      this.elRightPanel.innerHTML = `
        <div class="panel-header">
          <span class="panel-title">${t('settingsBtn')}</span>
          <span class="telemetry-pill">${this.wasm.mode}</span>
        </div>
        <div class="setting-row">
          <span>${t('qualityLabel')}</span>
          <div class="qual-group">
            ${['ULTRA', 'HIGH', 'MEDIUM']
              .map((q) => `<button class="qual-btn ${this.quality === q ? 'active' : ''}" data-q="${q}">${q}</button>`)
              .join('')}
          </div>
        </div>
        <div class="setting-row">
          <span>${t('sensLabel')} (${this.sensitivity.toFixed(2)})</span>
          <input type="range" id="rng-sens" min="0.3" max="2.5" step="0.05" value="${this.sensitivity}" style="width:180px;" />
        </div>
        <div class="setting-row">
          <span>${t('volumeLabel')} (${Math.round(this.audio.volume * 100)}%)</span>
          <input type="range" id="rng-vol" min="0" max="1" step="0.05" value="${this.audio.volume}" style="width:180px;" />
        </div>
        <div class="setting-row">
          <span>${t('wasmStatusLabel')}</span>
          <span class="telemetry-pill">WebAssembly Linear Memory (512 KB) • ACTIVE</span>
        </div>
        <div class="setting-row">
          <span>${t('glbStatusLabel')}</span>
          <span class="telemetry-pill" id="lbl-glb-cnt">${loadedCnt} / ${TOTAL_GLB_COUNT} .GLB</span>
        </div>
        <div style="margin-top:14px;">
          <button class="mil-btn" id="btn-verify-all-glb" style="width:100%; text-align:center;">${t('verifyGlbBtn')}</button>
        </div>
      `;

      this.elRightPanel.querySelectorAll('.qual-btn').forEach((b) => {
        b.addEventListener('click', () => {
          this.quality = b.dataset.q;
          localStorage.setItem('waleron_quality', this.quality);
          this.cb.onQualityChange(this.quality);
          this.renderRightPanel();
        });
      });

      document.getElementById('rng-sens').addEventListener('input', (e) => {
        this.sensitivity = Number(e.target.value);
        localStorage.setItem('waleron_sens', String(this.sensitivity));
        this.cb.onSensitivityChange(this.sensitivity);
      });

      document.getElementById('rng-vol').addEventListener('input', (e) => {
        this.audio.setVolume(Number(e.target.value));
      });

      document.getElementById('btn-verify-all-glb').addEventListener('click', async (e) => {
        const btn = e.currentTarget;
        btn.disabled = true;
        const res = await this.assetManager.loadAll92Assets((pct, fn, done, tot) => {
          btn.textContent = `${pct}% (${done}/${tot}) — ${fn}`;
          const lbl = document.getElementById('lbl-glb-cnt');
          if (lbl) lbl.textContent = `${done} / ${TOTAL_GLB_COUNT} .GLB`;
        });
        btn.textContent = `100% TASDIQLANDI: ${res.loaded}/${res.total} .GLB (Xatolar: ${res.failed.length})`;
      });
    } else {
      const rows = this.i18n
        .t('controlsList')
        .map(
          ([k, desc]) => `
          <div class="setting-row">
            <span style="font-family:Consolas,monospace; color:var(--amber); font-weight:800;">${k}</span>
            <span>${desc}</span>
          </div>`
        )
        .join('');
      this.elRightPanel.innerHTML = `
        <div class="panel-header">
          <span class="panel-title">${t('controlsBtn')}</span>
        </div>
        ${rows}
      `;
    }
  }

  unlockChapter(chId) {
    if (chId > this.unlockedMax) {
      this.unlockedMax = Math.min(13, chId);
      localStorage.setItem('waleron_unlocked', String(this.unlockedMax));
      this.refreshTexts();
    }
  }

  showLoading(titleText, briefText) {
    this.elLoadChName.textContent = titleText || this.i18n.t('loadingTitle');
    this.elLoadBrief.textContent = briefText || this.i18n.t('loadingAssets');
    this.updateLoadingProgress(0, '...');
    this.elLoading.classList.remove('hidden');
  }

  updateLoadingProgress(pct, fileName = '') {
    this.elLoadBar.style.width = `${pct}%`;
    this.elLoadPct.textContent = `${pct}%`;
    if (fileName) this.elLoadFile.textContent = fileName;
  }

  hideLoading() {
    this.elLoading.classList.add('hidden');
  }

  showMainMenu() {
    this.elHud.classList.add('hidden');
    this.elPauseModal.classList.add('hidden');
    this.elScope.classList.add('hidden');
    this.elMainMenu.classList.remove('hidden');
    this.refreshTexts();
  }

  showInGameHUD() {
    this.elMainMenu.classList.add('hidden');
    this.elPauseModal.classList.add('hidden');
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
    this.radioTimeout = setTimeout(() => {
      this.elRadioBox.classList.add('hidden');
    }, duration * 1000);
  }

  triggerHitmarker(isHeadshot = false) {
    this.elHitmarker.classList.toggle('headshot', isHeadshot);
    this.elHitmarker.classList.add('show');
    if (this.hitmarkerTimeout) clearTimeout(this.hitmarkerTimeout);
    this.hitmarkerTimeout = setTimeout(() => {
      this.elHitmarker.classList.remove('show');
    }, isHeadshot ? 150 : 95);
  }

  flashDamage(intensity = 0.75) {
    this.elVignette.style.boxShadow = `inset 0 0 130px rgba(215, 22, 22, ${intensity})`;
    setTimeout(() => {
      this.elVignette.style.boxShadow = 'inset 0 0 110px rgba(210, 25, 25, 0)';
    }, 240);
  }

  triggerWhiteFlash(opacity = 0.92, durationMs = 900) {
    this.elWhiteFlash.style.opacity = String(opacity);
    setTimeout(() => {
      this.elWhiteFlash.style.opacity = '0';
    }, durationMs);
  }

  setScopeVisible(visible) {
    this.elScope.classList.toggle('hidden', !visible);
    this.elCrosshair.style.display = visible ? 'none' : 'block';
  }

  updateCrosshairSpread(spreadPx = 8, adsFactor = 0) {
    if (adsFactor > 0.85) {
      this.elCrosshair.style.opacity = '0.22';
    } else {
      this.elCrosshair.style.opacity = '0.92';
    }
    const g = Math.round(5 + spreadPx);
    document.getElementById('ch-t').style.top = `${-g - 9}px`;
    document.getElementById('ch-b').style.top = `${g}px`;
    document.getElementById('ch-l').style.left = `${-g - 9}px`;
    document.getElementById('ch-r').style.left = `${g}px`;
  }

  updateWeaponsHUD(primary, secondary, activeSlot, fragCount, smokeCount, isReloading) {
    this.elFragCnt.textContent = String(fragCount);
    this.elSmokeCnt.textContent = String(smokeCount);

    this.elSlot1.classList.toggle('active', activeSlot === 1);
    this.elSlot2.classList.toggle('active', activeSlot === 2);

    if (primary) {
      this.elW1Name.textContent = primary.name;
      this.elW1Svg.innerHTML = WEAPON_SILHOUETTES[primary.weaponClass] || WEAPON_SILHOUETTES.rifle;
      this.elW1Mag.textContent = String(primary.mag);
      this.elW1Res.textContent = `/ ${primary.reserve}`;
    }
    if (secondary) {
      this.elW2Name.textContent = secondary.name;
      this.elW2Svg.innerHTML = WEAPON_SILHOUETTES.pistol;
      this.elW2Mag.textContent = String(secondary.mag);
      this.elW2Res.textContent = `/ ${secondary.reserve}`;
    }

    const activeWpn = activeSlot === 1 ? primary : secondary;
    if (isReloading) {
      this.elAmmoWarn.textContent = this.i18n.t('hudReloading');
    } else if (activeWpn && activeWpn.mag <= Math.ceil(activeWpn.magSize * 0.25)) {
      this.elAmmoWarn.textContent = this.i18n.t('hudLowAmmo');
    } else {
      this.elAmmoWarn.textContent = '';
    }
  }

  updateVitals(hp, stamina, crouching) {
    const clampedHp = Math.max(0, Math.round(hp));
    this.elHpNum.textContent = String(clampedHp);
    this.elHpBar.style.width = `${clampedHp}%`;
    this.elHpBar.style.background =
      clampedHp < 35 ? '#e04242' : 'linear-gradient(90deg, #7bc96f, #b5e87c)';
    this.elStamBar.style.width = `${Math.max(0, Math.round(stamina))}%`;
    this.elStance.textContent = crouching ? 'OKOP [C]' : 'TIK';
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
    if (!text) {
      this.elInteract.classList.add('hidden');
    } else {
      this.elInteract.textContent = text;
      this.elInteract.classList.remove('hidden');
    }
  }

  updateWaypoint(camera, targetWorldPos, playerPos) {
    if (!targetWorldPos) {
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
    const w = 138;
    const r = w * 0.5;
    const range = 95;

    ctx.clearRect(0, 0, w, w);
    ctx.save();
    ctx.beginPath();
    ctx.arc(r, r, r - 2, 0, Math.PI * 2);
    ctx.clip();

    // Grid rings
    ctx.strokeStyle = 'rgba(185, 215, 170, 0.2)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(r, r, r * 0.5, 0, Math.PI * 2);
    ctx.stroke();

    // FOV cone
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
      // Rotate into player camera heading (-Z is up on radar)
      const rx = dx * cos - dz * sin;
      const rz = dx * sin + dz * cos;
      return {
        x: r + (rx / range) * (r - 8),
        y: r + (rz / range) * (r - 8),
      };
    };

    if (waypointPos) {
      const wp = toRadar(waypointPos.x, waypointPos.z);
      ctx.fillStyle = '#e2b857';
      ctx.fillRect(wp.x - 4, wp.y - 4, 8, 8);
    }

    for (let i = 0; i < allies.length; i++) {
      const a = allies[i];
      if (a.dead) continue;
      const p = toRadar(a.position.x, a.position.z);
      ctx.fillStyle = '#63d471';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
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

    // Player center arrow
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
