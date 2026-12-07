// src/audio.js
// Procedural Web Audio API WWII Soundscape Synthesizer (Zero external audio dependencies)

export class WW2AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.volume = Number(localStorage.getItem('waleron_vol') ?? 0.75);
    this.ambientTimer = 0;
    this.nextArtilleryIn = 4.5;
    this.noiseBuffer = null;
  }

  ensureInit() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.volume;
      this.master.connect(this.ctx.destination);
      this._buildNoiseBuffer();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return true;
  }

  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, v));
    localStorage.setItem('waleron_vol', String(this.volume));
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.02);
    }
  }

  _buildNoiseBuffer() {
    const sr = this.ctx.sampleRate;
    const len = sr * 2;
    const buf = this.ctx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
  }

  _noiseBurst(duration, filterType, freq, q, peakGain, attack = 0.002, delay = 0) {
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
    gain.connect(this.master);
    src.start(now);
    src.stop(now + duration + 0.03);
  }

  _tone(type, fStart, fEnd, duration, peakGain, delay = 0) {
    if (!this.ensureInit()) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(fStart, now);
    if (fEnd !== fStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(18, fEnd), now + duration);
    }
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(peakGain, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playGunshot(weaponClass = 'rifle', distance = 0) {
    if (!this.ensureInit()) return;
    const att = Math.max(0.08, 1 / (1 + distance * 0.032));

    if (weaponClass === 'at_rifle') {
      // Thunderous PzB-39 7.92x94mm anti-tank boom
      this._tone('sawtooth', 165, 32, 0.42, 0.72 * att);
      this._noiseBurst(0.55, 'lowpass', 950, 0.9, 0.85 * att, 0.001);
      this._noiseBurst(0.22, 'bandpass', 2600, 1.4, 0.45 * att, 0.001);
    } else if (weaponClass === 'rifle' || weaponClass === 'sniper') {
      // Crisp Kar98k / Springfield / M1 Garand supersonic crack + chest thump
      this._tone('triangle', 195, 45, 0.19, 0.55 * att);
      this._noiseBurst(0.28, 'lowpass', 1800, 0.8, 0.62 * att, 0.001);
      this._noiseBurst(0.11, 'highpass', 2400, 1.1, 0.36 * att, 0.001);
    } else if (weaponClass === 'lmg') {
      // Heavy Bren / Browning M1917 punch
      this._tone('sawtooth', 150, 48, 0.16, 0.48 * att);
      this._noiseBurst(0.22, 'lowpass', 1550, 0.9, 0.52 * att, 0.001);
    } else if (weaponClass === 'smg') {
      // Snappy MP-40 / PPSh-41 / Thompson / Owen bark
      this._tone('square', 230, 68, 0.1, 0.32 * att);
      this._noiseBurst(0.13, 'bandpass', 1750, 0.95, 0.44 * att, 0.001);
    } else {
      // Colt M1911 / Mauser C96 pistol pop
      this._tone('triangle', 260, 82, 0.11, 0.36 * att);
      this._noiseBurst(0.14, 'bandpass', 2100, 1.1, 0.4 * att, 0.001);
    }
  }

  playGarandPing() {
    // Iconic M1 Garand en-bloc clip metallic ring!
    this._tone('sine', 2790, 2765, 0.55, 0.24, 0.03);
    this._tone('sine', 5580, 5510, 0.38, 0.12, 0.03);
  }

  playBoltCycle() {
    this._noiseBurst(0.05, 'bandpass', 3200, 3.0, 0.18, 0.002, 0.18);
    this._noiseBurst(0.06, 'bandpass', 2500, 2.8, 0.2, 0.002, 0.34);
  }

  playReload(isGarand = false) {
    this._noiseBurst(0.07, 'bandpass', 2200, 2.5, 0.22, 0.002, 0.05);
    this._tone('triangle', 420, 280, 0.06, 0.12, 0.35);
    this._noiseBurst(0.08, 'bandpass', 2900, 2.6, 0.25, 0.002, 0.72);
    if (isGarand) this.playGarandPing();
  }

  playDryFire() {
    this._tone('square', 920, 440, 0.03, 0.14);
  }

  playHitmarker(isHeadshot = false) {
    if (isHeadshot) {
      // Crisp steel helmet ding!
      this._tone('sine', 1920, 1780, 0.16, 0.28);
      this._tone('triangle', 3240, 2980, 0.11, 0.18);
    } else {
      this._noiseBurst(0.035, 'highpass', 3200, 1.5, 0.22, 0.001);
    }
  }

  playExplosion(scale = 1.0, distance = 0) {
    if (!this.ensureInit()) return;
    const att = Math.max(0.12, Math.min(1.3, scale / (1 + distance * 0.022)));
    this._tone('sine', 95, 22, 0.95 * scale, 0.85 * att);
    this._tone('sawtooth', 130, 26, 0.65 * scale, 0.45 * att);
    this._noiseBurst(1.25 * scale, 'lowpass', 620, 0.75, 0.9 * att, 0.004);
    this._noiseBurst(0.45, 'bandpass', 1800, 1.1, 0.35 * att, 0.002);
  }

  playSmokeHiss() {
    this._noiseBurst(2.2, 'bandpass', 2800, 1.4, 0.25, 0.08);
  }

  playGrenadePin() {
    this._tone('sine', 3400, 2200, 0.07, 0.16);
  }

  playFootstep(surface = 'dirt', sprinting = false) {
    const freq = surface === 'snow' ? 1900 : surface === 'concrete' ? 1350 : 780;
    const gain = sprinting ? 0.13 : 0.08;
    this._noiseBurst(0.065, 'bandpass', freq, 1.4, gain, 0.004);
  }

  playTankCannon(distance = 25) {
    const att = Math.max(0.12, 1 / (1 + distance * 0.025));
    this._tone('sawtooth', 120, 28, 0.65, 0.65 * att);
    this._noiseBurst(0.85, 'lowpass', 740, 0.85, 0.72 * att, 0.002);
  }

  playStukaSiren() {
    if (!this.ensureInit()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.linearRampToValueAtTime(980, now + 1.1);
    osc.frequency.linearRampToValueAtTime(610, now + 2.4);

    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.value = 1100;
    filt.Q.value = 2.4;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.5);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.5);

    osc.connect(filt);
    filt.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 2.55);
  }

  playRadioBeep() {
    this._noiseBurst(0.12, 'bandpass', 1800, 2.0, 0.11, 0.005);
    this._tone('sine', 1180, 1180, 0.07, 0.09, 0.02);
  }

  playBunkerAlarm() {
    this._tone('sawtooth', 440, 680, 0.42, 0.22);
    this._tone('sawtooth', 680, 410, 0.42, 0.18, 0.44);
  }

  playC4Beep(urgent = false) {
    this._tone('square', urgent ? 1860 : 1380, urgent ? 1860 : 1380, 0.065, 0.2);
  }

  updateBattlefieldAmbience(dt, intensity = 1.0) {
    if (!this.ctx || this.ctx.state !== 'running' || intensity <= 0) return;
    this.ambientTimer += dt;
    if (this.ambientTimer >= this.nextArtilleryIn) {
      this.ambientTimer = 0;
      this.nextArtilleryIn = (3.5 + Math.random() * 5.5) / Math.max(0.4, intensity);
      // Distant rolling artillery thunder
      this._noiseBurst(1.4, 'lowpass', 220 + Math.random() * 140, 0.7, 0.16 * intensity, 0.08);
      if (Math.random() < 0.22) {
        this.playStukaSiren();
      }
    }
  }
}
