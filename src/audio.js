// src/audio.js
// Punchy Layered Procedural Web Audio API WWII Soundscape (Master / SFX / Ambient Buses + Heartbeat)

export class WW2AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.sfxGain = null;
    this.ambGain = null;

    this.volume = Number(localStorage.getItem('waleron_vol') ?? 0.8);
    this.sfxVolume = Number(localStorage.getItem('waleron_sfx') ?? 0.9);
    this.ambVolume = Number(localStorage.getItem('waleron_amb') ?? 0.65);

    this.ambientTimer = 0;
    this.nextArtilleryIn = 4.5;
    this.noiseBuffer = null;

    // Main Menu atmospheric wind & distant artillery loop state
    this.menuAmbienceEnabled = localStorage.getItem('waleron_menu_snd') !== '0';
    this._menuWindNodes = null;
    this._menuRumbleTimer = null;
  }

  ensureInit() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      this.ctx = new AudioCtx();

      this.master = this.ctx.createGain();
      this.master.gain.value = this.volume;
      this.master.connect(this.ctx.destination);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxVolume;
      this.sfxGain.connect(this.master);

      this.ambGain = this.ctx.createGain();
      this.ambGain.gain.value = this.ambVolume;
      this.ambGain.connect(this.master);

      this._buildNoiseBuffer();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return true;
  }

  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, v));
    localStorage.setItem('waleron_vol', String(this.volume));
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.02);
  }

  setSfxVolume(v) {
    this.sfxVolume = Math.max(0, Math.min(1, v));
    localStorage.setItem('waleron_sfx', String(this.sfxVolume));
    if (this.sfxGain && this.ctx) this.sfxGain.gain.setTargetAtTime(this.sfxVolume, this.ctx.currentTime, 0.02);
  }

  setAmbVolume(v) {
    this.ambVolume = Math.max(0, Math.min(1, v));
    localStorage.setItem('waleron_amb', String(this.ambVolume));
    if (this.ambGain && this.ctx) this.ambGain.gain.setTargetAtTime(this.ambVolume, this.ctx.currentTime, 0.02);
  }

  _buildNoiseBuffer() {
    const sr = this.ctx.sampleRate;
    const len = sr * 2;
    const buf = this.ctx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buf;
  }

  _noiseBurst(duration, filterType, freq, q, peakGain, attack = 0.002, delay = 0, bus = 'sfx') {
    if (!this.ensureInit() || !this.noiseBuffer) return;
    const now = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filt = this.ctx.createBiquadFilter();
    filt.type = filterType;
    filt.frequency.setValueAtTime(freq, now);
    filt.Q.value = q;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peakGain, now + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filt);
    filt.connect(gain);
    gain.connect(bus === 'amb' ? this.ambGain : this.sfxGain);
    src.start(now);
    src.stop(now + duration + 0.03);
  }

  _tone(type, fStart, fEnd, duration, peakGain, delay = 0, bus = 'sfx') {
    if (!this.ensureInit()) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(fStart, now);
    if (fEnd !== fStart) osc.frequency.exponentialRampToValueAtTime(Math.max(18, fEnd), now + duration);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(peakGain, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(bus === 'amb' ? this.ambGain : this.sfxGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  // Punchy 3-Layer WWII Gunfire: Sub-Bass Chest Thump + Supersonic Crack + Metallic Action
  playGunshot(weaponClass = 'rifle', distance = 0) {
    if (!this.ensureInit()) return;
    const att = Math.max(0.08, 1 / (1 + distance * 0.03));

    if (weaponClass === 'at_rifle') {
      this._tone('sawtooth', 140, 26, 0.48, 0.85 * att);
      this._noiseBurst(0.62, 'lowpass', 820, 0.85, 0.92 * att, 0.001);
      this._noiseBurst(0.24, 'bandpass', 2800, 1.3, 0.55 * att, 0.001);
    } else if (weaponClass === 'rifle' || weaponClass === 'sniper') {
      this._tone('sine', 165, 36, 0.22, 0.72 * att);
      this._noiseBurst(0.32, 'lowpass', 1650, 0.75, 0.74 * att, 0.001);
      this._noiseBurst(0.11, 'highpass', 2800, 1.2, 0.48 * att, 0.001);
      this._noiseBurst(0.04, 'bandpass', 4200, 3.0, 0.22 * att, 0.015);
    } else if (weaponClass === 'lmg') {
      this._tone('sawtooth', 145, 42, 0.18, 0.58 * att);
      this._noiseBurst(0.24, 'lowpass', 1480, 0.9, 0.62 * att, 0.001);
      this._noiseBurst(0.08, 'highpass', 2500, 1.1, 0.34 * att, 0.001);
    } else if (weaponClass === 'smg') {
      this._tone('triangle', 195, 54, 0.11, 0.48 * att);
      this._noiseBurst(0.14, 'bandpass', 1700, 0.9, 0.54 * att, 0.001);
      this._noiseBurst(0.045, 'highpass', 3400, 1.8, 0.25 * att, 0.008);
    } else {
      this._tone('triangle', 240, 74, 0.12, 0.46 * att);
      this._noiseBurst(0.15, 'bandpass', 2100, 1.0, 0.48 * att, 0.001);
    }
  }

  playHeartbeat() {
    if (!this.ensureInit()) return;
    this._tone('sine', 64, 34, 0.16, 0.38);
    this._tone('sine', 56, 30, 0.18, 0.28, 0.22);
  }

  playGarandPing() {
    this._tone('sine', 2790, 2765, 0.55, 0.28, 0.03);
    this._tone('sine', 5580, 5510, 0.38, 0.14, 0.03);
  }

  playBoltCycle() {
    this._noiseBurst(0.05, 'bandpass', 3200, 3.0, 0.2, 0.002, 0.16);
    this._noiseBurst(0.06, 'bandpass', 2500, 2.8, 0.22, 0.002, 0.32);
  }

  playReload(isGarand = false) {
    this._noiseBurst(0.07, 'bandpass', 2200, 2.5, 0.24, 0.002, 0.05);
    this._tone('triangle', 420, 280, 0.06, 0.14, 0.34);
    this._noiseBurst(0.08, 'bandpass', 2900, 2.6, 0.26, 0.002, 0.7);
    if (isGarand) this.playGarandPing();
  }

  playDryFire() {
    this._tone('square', 920, 440, 0.03, 0.15);
  }

  playHitmarker(isHeadshot = false) {
    if (isHeadshot) {
      this._tone('sine', 1940, 1780, 0.16, 0.32);
      this._tone('triangle', 3280, 2980, 0.11, 0.22);
    } else {
      this._noiseBurst(0.035, 'highpass', 3200, 1.5, 0.25, 0.001);
    }
  }

  playExplosion(scale = 1.0, distance = 0) {
    if (!this.ensureInit()) return;
    const att = Math.max(0.14, Math.min(1.35, scale / (1 + distance * 0.02)));
    this._tone('sine', 88, 20, 1.05 * scale, 0.92 * att);
    this._tone('sawtooth', 124, 24, 0.72 * scale, 0.52 * att);
    this._noiseBurst(1.35 * scale, 'lowpass', 580, 0.72, 0.95 * att, 0.003);
    this._noiseBurst(0.45, 'bandpass', 1800, 1.1, 0.42 * att, 0.002);
  }

  playSmokeHiss() {
    this._noiseBurst(2.2, 'bandpass', 2800, 1.4, 0.26, 0.08);
  }

  playGrenadePin() {
    this._tone('sine', 3400, 2200, 0.07, 0.18);
  }

  playFootstep(surface = 'dirt', sprinting = false) {
    const freq = surface === 'snow' ? 1900 : surface === 'concrete' ? 1350 : 760;
    const gain = sprinting ? 0.14 : 0.085;
    this._noiseBurst(0.065, 'bandpass', freq, 1.4, gain, 0.004);
  }

  playTankCannon(distance = 25) {
    const att = Math.max(0.14, 1 / (1 + distance * 0.022));
    this._tone('sawtooth', 112, 24, 0.72, 0.78 * att);
    this._noiseBurst(0.95, 'lowpass', 680, 0.85, 0.82 * att, 0.002);
  }

  playStukaSiren() {
    if (!this.ensureInit()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(510, now);
    osc.frequency.linearRampToValueAtTime(980, now + 1.1);
    osc.frequency.linearRampToValueAtTime(600, now + 2.4);

    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.value = 1100;
    filt.Q.value = 2.4;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.5);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.5);

    osc.connect(filt);
    filt.connect(gain);
    gain.connect(this.ambGain);
    osc.start(now);
    osc.stop(now + 2.55);
  }

  playRadioBeep() {
    this._noiseBurst(0.11, 'bandpass', 1800, 2.0, 0.12, 0.005);
    this._tone('sine', 1180, 1180, 0.07, 0.09, 0.02);
  }

  playBunkerAlarm() {
    this._tone('sawtooth', 440, 680, 0.42, 0.24);
    this._tone('sawtooth', 680, 410, 0.42, 0.2, 0.44);
  }

  playC4Beep(urgent = false) {
    this._tone('square', urgent ? 1860 : 1380, urgent ? 1860 : 1380, 0.065, 0.22);
  }

  playMenuHoverTick() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    this._noiseBurst(0.024, 'bandpass', 3600, 3.5, 0.065, 0.001, 0, 'sfx');
    this._tone('triangle', 1420, 920, 0.028, 0.035, 0, 'sfx');
  }

  toggleMenuAmbience() {
    this.menuAmbienceEnabled = !this.menuAmbienceEnabled;
    localStorage.setItem('waleron_menu_snd', this.menuAmbienceEnabled ? '1' : '0');
    if (this.menuAmbienceEnabled) {
      this.startMenuAmbience();
    } else {
      this.stopMenuAmbience();
    }
    return this.menuAmbienceEnabled;
  }

  startMenuAmbience() {
    if (!this.menuAmbienceEnabled) return;
    if (!this.ensureInit() || !this.noiseBuffer) return;
    if (this._menuWindNodes) return;

    const now = this.ctx.currentTime;
    const windSrc = this.ctx.createBufferSource();
    windSrc.buffer = this.noiseBuffer;
    windSrc.loop = true;

    const windFilt = this.ctx.createBiquadFilter();
    windFilt.type = 'bandpass';
    windFilt.frequency.setValueAtTime(280, now);
    windFilt.Q.value = 1.6;

    // Subtle LFO modulating wartime wind pitch
    const lfo = this.ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.14;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 95;
    lfo.connect(lfoGain);
    lfoGain.connect(windFilt.frequency);

    const windGain = this.ctx.createGain();
    windGain.gain.setValueAtTime(0.0001, now);
    windGain.gain.linearRampToValueAtTime(0.055, now + 1.2);

    windSrc.connect(windFilt);
    windFilt.connect(windGain);
    windGain.connect(this.ambGain);

    windSrc.start(now);
    lfo.start(now);
    this._menuWindNodes = { windSrc, lfo, windGain };

    const scheduleRumble = () => {
      if (!this._menuWindNodes) return;
      const delayMs = (4.2 + Math.random() * 4.8) * 1000;
      this._menuRumbleTimer = setTimeout(() => {
        if (!this._menuWindNodes || !this.ctx || this.ctx.state !== 'running') return;
        this._noiseBurst(1.9, 'lowpass', 145 + Math.random() * 75, 0.85, 0.14, 0.12, 0, 'amb');
        this._tone('sine', 54, 24, 1.15, 0.085, 0.04, 'amb');
        scheduleRumble();
      }, delayMs);
    };
    scheduleRumble();
  }

  stopMenuAmbience() {
    if (this._menuRumbleTimer) {
      clearTimeout(this._menuRumbleTimer);
      this._menuRumbleTimer = null;
    }
    if (!this._menuWindNodes || !this.ctx) return;
    const { windSrc, lfo, windGain } = this._menuWindNodes;
    this._menuWindNodes = null;
    try {
      const now = this.ctx.currentTime;
      windGain.gain.cancelScheduledValues(now);
      windGain.gain.setValueAtTime(Math.max(0.0001, windGain.gain.value), now);
      windGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
      windSrc.stop(now + 0.48);
      lfo.stop(now + 0.48);
    } catch (_) {
      // Ignore if already stopped
    }
  }

  updateBattlefieldAmbience(dt, intensity = 1.0) {
    if (!this.ctx || this.ctx.state !== 'running' || intensity <= 0) return;
    this.ambientTimer += dt;
    if (this.ambientTimer >= this.nextArtilleryIn) {
      this.ambientTimer = 0;
      this.nextArtilleryIn = (3.4 + Math.random() * 5.2) / Math.max(0.4, intensity);
      this._noiseBurst(1.5, 'lowpass', 210 + Math.random() * 140, 0.7, 0.22 * intensity, 0.08, 0, 'amb');
      if (Math.random() < 0.24) this.playStukaSiren();
    }
  }
}
