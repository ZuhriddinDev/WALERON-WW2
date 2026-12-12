// src/menuFX.js
// Ultra-lightweight 60 FPS Main Menu Cinematic WWII Atmospheric FX Controller
// - Wind-driven glowing fire embers & drifting ash on 2D <canvas id="menu-embers-canvas">
// - Tactical metallic hover tick on menu buttons
// - Auto-starts/stops subtle WWII wartime wind & distant artillery ambience (0% CPU in gameplay!)

import {menuScene} from './frontSky.js';
export class MainMenuFX {
  constructor(audio) {
    this.audio = audio;
    this.canvas = document.getElementById('menu-embers-canvas');
    this.ctx = this.canvas ? this.canvas.getContext('2d') : null;
    this.soundBtn = document.getElementById('btn-menu-sound');

    this.active = false;
    this.rafId = null;
    this.lastTime = 0;
    this.width = window.innerWidth;
    this.height = window.innerHeight;

    this.embers = [];
    this.ash = [];

    if (this.canvas && this.ctx) {
      this._resize();
      this._initParticles();
      window.addEventListener('resize', () => this._resize());
    }

    this._bindMenuInteractions();
    menuScene(audio).then(render=>this.drawWorld=render).catch(e=>console.warn('Cover',e));
  }

  _resize() {
    if (!this.canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.round(this.width * dpr);
    this.canvas.height = Math.round(this.height * dpr);
    if (this.ctx) this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  _spawnEmber(randomY = false) {
    // Spawn biased toward bottom-right & bottom edges (matching hillside & foreground fire!)
    const fromRight = Math.random() < 0.42;
    const x = fromRight
      ? this.width * (0.68 + Math.random() * 0.36)
      : this.width * (0.15 + Math.random() * 0.92);
    const y = randomY
      ? Math.random() * this.height
      : this.height + 8 + Math.random() * 60;

    const palette = [
      [255, 224, 118], // bright gold
      [255, 166, 48],  // warm amber
      [255, 108, 28],  // fiery orange
    ];
    const col = palette[Math.floor(Math.random() * palette.length)];

    return {
      x,
      y,
      r: 1.2 + Math.random() * 2.4,
      vx: -(18 + Math.random() * 44),
      vy: -(32 + Math.random() * 62),
      phase: Math.random() * Math.PI * 2,
      freq: 1.2 + Math.random() * 2.2,
      amp: 12 + Math.random() * 26,
      alpha: 0.45 + Math.random() * 0.52,
      col,
    };
  }

  _spawnAsh(randomY = false) {
    return {
      x: this.width * (0.1 + Math.random() * 1.0),
      y: randomY ? Math.random() * this.height : this.height + 10 + Math.random() * 45,
      w: 2.2 + Math.random() * 3.8,
      h: 1.2 + Math.random() * 2.2,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 2.4,
      vx: -(14 + Math.random() * 28),
      vy: -(16 + Math.random() * 32),
      phase: Math.random() * Math.PI * 2,
      alpha: 0.25 + Math.random() * 0.35,
    };
  }

  _initParticles() {
    this.embers.length = 0;
    this.ash.length = 0;
    for (let i = 0; i < 54; i++) this.embers.push(this._spawnEmber(true));
    for (let i = 0; i < 22; i++) this.ash.push(this._spawnAsh(true));
  }

  _bindMenuInteractions() {
    // Tactile metallic hover tick on main menu buttons
    document.querySelectorAll('#main-menu .mil-btn').forEach((btn) => {
      btn.addEventListener('mouseenter', () => {
        if (this.active) this.audio?.playMenuHoverTick();
      });
    });

    // Sound On/Off toggle button near top-right language switcher
    if (this.soundBtn) {
      this._syncSoundIcon();
      this.soundBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!this.audio) return;
        const enabled = this.audio.toggleMenuAmbience();
        this._syncSoundIcon(enabled);
      });
    }

    // Start menu ambience cleanly on first user interaction (respecting browser autoplay policy)
    const unlockAmbience = () => {
      if (this.active && this.audio) {
        this.audio.startMenuAmbience();
        this._syncSoundIcon();
      }
    };
    window.addEventListener('pointerdown', unlockAmbience, { passive: true });
    window.addEventListener('keydown', unlockAmbience, { passive: true });
  }

  _syncSoundIcon(forcedState = null) {
    if (!this.soundBtn || !this.audio) return;
    const on = forcedState !== null ? forcedState : this.audio.menuAmbienceEnabled;
    this.soundBtn.classList.toggle('muted', !on);
    this.soundBtn.setAttribute('aria-pressed', String(on));
    this.soundBtn.title = on ? 'Sound: ON' : 'Sound: OFF';
    const pathOn = this.soundBtn.querySelector('.icon-snd-on');
    const pathOff = this.soundBtn.querySelector('.icon-snd-off');
    if (pathOn) pathOn.style.display = on ? '' : 'none';
    if (pathOff) pathOff.style.display = on ? 'none' : '';
  }

  setActive(isActive) {
    if (this.active === isActive) return;
    this.active = isActive;

    if (isActive) {
      this._resize();
      this.lastTime = performance.now();
      if (!this.rafId && this.ctx) {
        this.rafId = requestAnimationFrame((t) => this._tick(t));
      }
      if (this.audio?.ctx && this.audio.ctx.state === 'running') {
        this.audio.startMenuAmbience();
      }
    } else {
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      if (this.ctx) this.ctx.clearRect(0, 0, this.width, this.height);
      this.audio?.stopMenuAmbience();
    }
  }

  _tick(now) {
    if (!this.active || !this.ctx) {
      this.rafId = null;
      return;
    }
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.drawWorld?.(now/1000);

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    // 1. Dark drifting ash flakes
    for (let i = 0; i < this.ash.length; i++) {
      const a = this.ash[i];
      a.phase += dt * 1.4;
      a.x += (a.vx + Math.sin(a.phase) * 16) * dt;
      a.y += a.vy * dt;
      a.rot += a.vrot * dt;

      if (a.y < -20 || a.x < -30) {
        this.ash[i] = this._spawnAsh(false);
        continue;
      }

      ctx.save();
      ctx.translate(a.x, a.y);
      ctx.rotate(a.rot);
      ctx.fillStyle = `rgba(26, 22, 20, ${a.alpha.toFixed(2)})`;
      ctx.fillRect(-a.w * 0.5, -a.h * 0.5, a.w, a.h);
      ctx.restore();
    }

    // 2. Glowing orange/gold/amber fire embers with soft radial glow
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < this.embers.length; i++) {
      const e = this.embers[i];
      e.phase += dt * e.freq;
      e.x += (e.vx + Math.sin(e.phase) * e.amp) * dt;
      e.y += e.vy * dt;

      if (e.y < -24 || e.x < -30) {
        this.embers[i] = this._spawnEmber(false);
        continue;
      }

      const flicker = 0.72 + Math.sin(e.phase * 3.1) * 0.28;
      const a = e.alpha * flicker;
      const [r, g, b] = e.col;
      const glowR = e.r * 3.6;

      const grad = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, glowR);
      grad.addColorStop(0, `rgba(255, 248, 210, ${(a * 0.95).toFixed(2)})`);
      grad.addColorStop(0.35, `rgba(${r}, ${g}, ${b}, ${(a * 0.72).toFixed(2)})`);
      grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(e.x, e.y, glowR, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';

    this.rafId = requestAnimationFrame((t) => this._tick(t));
  }
}
