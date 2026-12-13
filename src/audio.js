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

    // Continuous Spatialized Vehicle Diesel Engine & Aircraft Doppler Propeller Loops (zero per-frame allocs!)
    this._tankNodes = null;
    this._trackClatterAccum = 0;
    this._planeNodes = null;
    this._flakSoundAccum = 0;
    this._objTickAccum = 0;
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
      this.recordings={};
      for(const key of ['diesel','boom']){
        fetch('/foley/'+key+'.ogg').then(r=>{
          if(!r.ok)throw Error(r.status);
          return r.arrayBuffer();
        }).then(data=>this.ctx.decodeAudioData(data))
          .then(buffer=>this.recordings[key]=buffer).catch(()=>{});
      }
      this.steps=new Map();
      this.stepIndex=0;
      for(const surface of ['dirt','hard','water','snow','wood','metal']){
        for(const n of [1,2]){
          const key=surface+'_footstep.'+n;
          fetch('/foley/default_'+key+'.ogg').then(r=>{
            if(!r.ok)throw Error(r.status);
            return r.arrayBuffer();
          }).then(data=>this.ctx.decodeAudioData(data))
            .then(buffer=>this.steps.set(key,buffer)).catch(()=>{}); // synthesized fallback
        }
      }
      this.roomReverb = this.ctx.createConvolver();
      const rate = this.ctx.sampleRate;
      const impulse = this.ctx.createBuffer(2, Math.floor(rate * 1.25), rate);
      for (let channel = 0; channel < 2; channel++) {
        const samples = impulse.getChannelData(channel);
        for (let i = Math.floor(rate*0.022); i < samples.length; i++) {
          samples[i] = (Math.random()*2-1) * Math.exp(-6*i/samples.length);
        }
      }
      this.roomReverb.buffer = impulse;
      const reflections = this.ctx.createGain();
      reflections.gain.value = 0.65;
      this.roomReverb.connect(reflections).connect(this.sfxGain);

      this.ambGain = this.ctx.createGain();
      this.ambGain.gain.value = this.ambVolume;
      this.ambGain.connect(this.master);

      this.channels={};
      for(const key of ['music','motor','voice']){
        const bus=this.channels[key]=this.ctx.createGain();
        bus.gain.value=Number(localStorage.getItem('wal_mix_'+key)??.8);
        bus.connect(this.master);
      }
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
    if (this.sendShotToRoom) gain.connect(this.roomReverb);
    gain.connect(this.channels[bus] || (bus === 'amb' ? this.ambGain : this.sfxGain));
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
    if (this.sendShotToRoom) gain.connect(this.roomReverb);
    gain.connect(this.channels[bus] || (bus === 'amb' ? this.ambGain : this.sfxGain));
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  // Punchy 4-Layer WWII Gunfire: Sub-Bass Chest Thump + Supersonic Crack + Mechanical Snap + Outdoor Echo Tail!
  playGunshot(weaponClass = 'rifle', distance = 0) {
    if (!this.ensureInit()) return;
    this.sendShotToRoom = this.indoors;
    const att = Math.max(0.06, 1 / (1 + distance * 0.032));

    if (weaponClass === 'at_rifle') {
      this._tone('sawtooth', 142, 24, 0.50, 0.88 * att);
      this._noiseBurst(0.65, 'lowpass', 820, 0.85, 0.94 * att, 0.001);
      this._noiseBurst(0.24, 'bandpass', 2800, 1.3, 0.56 * att, 0.001);
      this._noiseBurst(0.45, 'lowpass', 460, 0.7, 0.24 * att, 0.015, 0.11); // Outdoor echo tail
    } else if (weaponClass === 'rifle' || weaponClass === 'sniper') {
      this._tone('sine', 168, 35, 0.22, 0.74 * att);
      this._noiseBurst(0.32, 'lowpass', 1680, 0.75, 0.76 * att, 0.001);
      this._noiseBurst(0.10, 'highpass', 2900, 1.2, 0.48 * att, 0.001);
      this._noiseBurst(0.04, 'bandpass', 4300, 3.0, 0.22 * att, 0.014);
      if (distance < 35) this._noiseBurst(0.34, 'lowpass', 540, 0.7, 0.16 * att, 0.02, 0.095);
    } else if (weaponClass === 'lmg') {
      this._tone('sawtooth', 148, 42, 0.17, 0.58 * att);
      this._noiseBurst(0.24, 'lowpass', 1520, 0.9, 0.64 * att, 0.001);
      this._noiseBurst(0.075, 'highpass', 2600, 1.1, 0.34 * att, 0.001);
      if (distance < 30) this._noiseBurst(0.22, 'lowpass', 580, 0.7, 0.11 * att, 0.01, 0.08);
    } else if (weaponClass === 'smg') {
      this._tone('triangle', 198, 54, 0.11, 0.50 * att);
      this._noiseBurst(0.14, 'bandpass', 1750, 0.9, 0.55 * att, 0.001);
      this._noiseBurst(0.042, 'highpass', 3450, 1.8, 0.25 * att, 0.007);
      if (distance < 25) this._noiseBurst(0.18, 'lowpass', 620, 0.7, 0.09 * att, 0.01, 0.075);
    } else {
      this._tone('triangle', 242, 74, 0.12, 0.48 * att);
      this._noiseBurst(0.15, 'bandpass', 2150, 1.0, 0.48 * att, 0.001);
      if (distance < 25) this._noiseBurst(0.18, 'lowpass', 640, 0.7, 0.09 * att, 0.01, 0.08);
    }
    if(distance===0){
      const pitch=1+(Math.random()-.5)*.12;
      const compact=weaponClass==='smg'||weaponClass==='pistol';
      this._noiseBurst(.043,'bandpass',(compact?3200:2250)*pitch,2.6,.14,.002,.025);
      this._tone('sine',(compact?119:96)*pitch,42,.09,.19);
      if(!this.indoors)this._noiseBurst(.26,'lowpass',990*pitch,.7,.085,.018,.14);
    }
    if(this.forest&&!this.indoors)this._noiseBurst(.32,'lowpass',690,.6,.07*att,.008,.17);
    this.sendShotToRoom = false;
  }

  playFallImpact() {
    if(!this.ensureInit())return;
    this._tone('sine',92,27,.26,.43);
    this._noiseBurst(.31,'lowpass',420,.8,.38,.005);
    this._noiseBurst(.17,'bandpass',1100,1.1,.12,.01,.09);
    this.playHeartbeat();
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
    this.playReloadSequence(1.8, 'rifle', isGarand);
  }

  // Multi-Stage Timed Weapon Reload SFX: Mag Release -> Mag-Out Slide -> Fresh Mag-In Clack -> Bolt/Slide Rack Snap!
  playReloadSequence(reloadTime = 2.0, weaponClass = 'rifle', isGarand = false) {
    if (!this.ensureInit()) return;
    const t = Math.max(0.9, reloadTime);
    // 1. Magazine catch release click
    this._tone('square', 1180, 720, 0.032, 0.14, 0.04);
    this._noiseBurst(0.045, 'bandpass', 3100, 3.2, 0.18, 0.001, 0.04);
    // 2. Mag-out / bolt open slide
    this._noiseBurst(0.12, 'bandpass', 1850, 2.1, 0.22, 0.005, t * 0.26);
    this._tone('triangle', 520, 310, 0.06, 0.10, t * 0.28);
    // 3. Fresh magazine / stripper clip solid insertion clack
    this._tone('triangle', 330, 135, 0.075, 0.22, t * 0.60);
    this._noiseBurst(0.075, 'bandpass', 2450, 2.5, 0.28, 0.001, t * 0.60);
    // 4. Crisp bolt/slide rack back & forward lock
    const rackFreq = weaponClass === 'pistol' ? 3500 : 2850;
    this._noiseBurst(0.055, 'bandpass', rackFreq, 2.9, 0.26, 0.001, t * 0.82);
    this._noiseBurst(0.068, 'bandpass', rackFreq - 450, 2.5, 0.30, 0.001, t * 0.90);
    if (isGarand) {
      // Iconic M1 Garand en-bloc clip insertion ping
      this._tone('sine', 2790, 2760, 0.45, 0.22, t * 0.58);
    }
  }

  playObjectiveTick(dt) {
    this._objTickAccum += dt;
    if (this._objTickAccum >= 0.22) {
      this._objTickAccum = 0;
      this._tone('triangle', 1560, 1280, 0.035, 0.16);
      this._noiseBurst(0.03, 'bandpass', 3200, 3.0, 0.15, 0.001);
    }
  }

  // Spatialized Armored Vehicles & Tanks Audio: Diesel Engine Rumble + Metallic Track Clatter + Turret Whirr!
  updateSpatialVehicleAudio(dt, nearestDist = Infinity, speedRatio = 0, turretTurnSpeed = 0, load = 0, tracked = true) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const active = nearestDist < 85;
    if (active && !this._tankNodes) {
      const now = this.ctx.currentTime;
      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc2.type = 'triangle';
      osc1.frequency.setValueAtTime(42, now);
      osc2.frequency.setValueAtTime(63, now);
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(165, now);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      osc1.connect(filt);
      osc2.connect(filt);
      filt.connect(gain);
      gain.connect(this.channels.motor);
      const exhaust = this.ctx.createBufferSource();
      exhaust.buffer = this.noiseBuffer;
      exhaust.loop = true;
      const exhaustFilter = this.ctx.createBiquadFilter();
      exhaustFilter.type = 'bandpass';
      exhaustFilter.Q.value = 0.7;
      const exhaustGain = this.ctx.createGain();
      exhaustGain.gain.value = 0;
      exhaust.connect(exhaustFilter).connect(exhaustGain).connect(gain);
      exhaust.start(now);
      osc1.start(now);
      osc2.start(now);
      this._tankNodes = { osc1, osc2, filt, gain, exhaustFilter, exhaustGain };
    }

    if (this._tankNodes) {
      const now = this.ctx.currentTime;
      const att = active ? Math.max(0, 1 / (1 + nearestDist * 0.065)) : 0;
      const travel = Math.min(1, Math.abs(speedRatio));
      const rev = Math.min(1, travel * 0.66 + load * 0.44);
      const nodes=this._tankNodes;
      if(active && this.recordings.diesel && !nodes.motor){
        nodes.motor=this.ctx.createBufferSource();
        nodes.motor.buffer=this.recordings.diesel;
        nodes.motor.loop=true;
        nodes.level=this.ctx.createGain();
        nodes.level.gain.value=0;
        nodes.motor.connect(nodes.level).connect(this.channels.motor);
        nodes.motor.start();
      }
      if(nodes.motor){
        nodes.motor.playbackRate.setTargetAtTime((tracked?.83:1.08)+rev*.58,now,.13);
        nodes.level.gain.setTargetAtTime(att*(.45+.26*rev),now,.09);
      }
      const base = tracked ? (this.motorProfile?.includes('kv1')?30:this.motorProfile?.includes('panzer')?39:35) : 51;
      this._tankNodes.osc1.frequency.setTargetAtTime(base + rev * 46, now, 0.12);
      this._tankNodes.osc2.frequency.setTargetAtTime(base * 1.5 + rev * 67, now, 0.12);
      this._tankNodes.filt.frequency.setTargetAtTime(145 + rev * 230, now, 0.1);
      this._tankNodes.gain.gain.setTargetAtTime(att * (nodes.motor?.24:1) * (0.15 + rev * 0.14), now, 0.09);
      this._tankNodes.exhaustFilter.frequency.setTargetAtTime(95 + rev * 175, now, 0.12);
      this._tankNodes.exhaustGain.gain.setTargetAtTime(0.14 + rev * 0.48, now, 0.1);

      // Rhythmic heavy metallic track clatter while tank is rolling
      if (tracked && att > 0.12 && travel > 0.035) {
        this._trackClatterAccum += dt * (3.5 + travel * 14);
        if (this._trackClatterAccum >= 1.0) {
          this._trackClatterAccum = 0;
          this._noiseBurst(0.07, 'bandpass', 540, 1.3, att * (0.035 + travel * 0.13), 0.002);
          this._noiseBurst(0.035, 'bandpass', 1750, 2.2, att * (0.018 + travel * 0.07), 0.002);
        }
      }
      // Subtle hydraulic turret whirr when slewing turret
      if (att > 0.25 && turretTurnSpeed > 0.25 && Math.random() < dt * 9) {
        this._tone('sine', 290, 320, 0.07, 0.045 * att, 0, 'amb');
      }
    }
  }

  // Spatialized WWII Airplane Propeller Roar with Doppler Pitch Shift + Distant Flak Bursts!
  updateSpatialAircraftAudio(dt, nearestDist = Infinity, dopplerFactor = 1.0, hasAirEvent = false) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const active = hasAirEvent && nearestDist < 340;
    if (active && !this._planeNodes) {
      const now = this.ctx.currentTime;
      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc2.type = 'sawtooth';
      osc1.frequency.setValueAtTime(84, now);
      osc2.frequency.setValueAtTime(126, now);
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.setValueAtTime(255, now);
      filt.Q.value = 1.3;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      osc1.connect(filt);
      osc2.connect(filt);
      filt.connect(gain);
      gain.connect(this.channels.motor);
      osc1.start(now);
      osc2.start(now);
      this._planeNodes = { osc1, osc2, filt, gain };
    }

    if (this._planeNodes) {
      const now = this.ctx.currentTime;
      const att = active ? Math.max(0, 1 / (1 + nearestDist * 0.018)) : 0;
      const dop = Math.max(0.72, Math.min(1.38, dopplerFactor));
      this._planeNodes.osc1.frequency.setTargetAtTime(84 * dop, now, 0.1);
      this._planeNodes.osc2.frequency.setTargetAtTime(127 * dop, now, 0.1);
      this._planeNodes.filt.frequency.setTargetAtTime(240 * dop, now, 0.1);
      this._planeNodes.gain.gain.setTargetAtTime(att * 0.14, now, 0.12);

      // Occasional distant anti-aircraft flak thump during aerial dogfights/flyovers
      if (active) {
        this._flakSoundAccum += dt;
        if (this._flakSoundAccum > 2.6 + Math.random() * 2.8) {
          this._flakSoundAccum = 0;
          this._noiseBurst(0.55, 'lowpass', 420, 0.9, 0.16 * Math.max(0.35, att), 0.005, 0, 'amb');
        }
      }
    }
  }

  muteBattlefieldLoops() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this._tankNodes) this._tankNodes.gain.gain.setTargetAtTime(0.0001, now, 0.05);
    if (this._planeNodes) this._planeNodes.gain.gain.setTargetAtTime(0.0001, now, 0.05);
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

  // Short, procedurally voiced chord sequences follow the current scene.
  score(beat,hot){
    if(!this.ctx)return;
    const key=[146.83,110,130.81,98][Math.floor(beat/4)%4];
    const length=hot?.96:2.8;
    for(const ratio of [.5,1,1.498,2.005]){
      this._tone(ratio<1?'sine':'triangle',key*ratio,key*ratio*.997,length,.023,0,'music');
    }
    if(hot){
      this._tone('sine',96,39,.34,.1,0,'music');
      this._noiseBurst(.09,'bandpass',910,.8,.035,.002,.28,'music');
    }
  }
  finale(){
    [146.83,220,261.63,293.66,349.23,329.63,293.66].forEach((hz,i)=>{
      this._tone('triangle',hz,hz,2.4,.07,i*.46,'music');
      this._tone('sine',hz/2,hz/2,3,.05,i*.46,'music');
    });
  }
  talk(from,player,yaw,line){
    if(!this.ensureInit())return;
    const dist=from.distanceTo(player);
    const pan=this.ctx.createStereoPanner();
    pan.pan.value=Math.sin(Math.atan2(from.x-player.x,player.z-from.z)+yaw);
    pan.connect(this.channels.voice);
    for(let i=0;i<7;i++){
      const voice=this.ctx.createOscillator(),gain=this.ctx.createGain(),t=this.ctx.currentTime+i*.14;
      voice.type='triangle';voice.frequency.value=105+Math.sin(i*2)*22;
      gain.gain.setValueAtTime(.044/(1+dist*.06),t);gain.gain.exponentialRampToValueAtTime(.0001,t+.13);
      voice.connect(gain).connect(pan);voice.start(t);voice.stop(t+.14);
      if(i===6)voice.onended=()=>pan.disconnect();
    }
    if(window.speechSynthesis&&!speechSynthesis.speaking){
      const voice=speechSynthesis.getVoices().find(v=>v.localService&&v.lang.startsWith('uz'));
      if(voice){const msg=new SpeechSynthesisUtterance(line);msg.voice=voice;msg.volume=this.volume*this.channels.voice.gain.value/(1+dist*.06);speechSynthesis.speak(msg);}
    }
  }
  playExplosion(scale = 1.0, distance = 0) {
    if(!this.ensureInit())return;
    if(this.ctx.currentTime-(this.lastBoom??-1)<.065&&distance>15)return;
    this.lastBoom=this.ctx.currentTime;
    scale=Math.min(2.2,scale)*(.94+Math.random()*.12);
    if(distance<12&&scale>.75)this._tone('sine',3120,2620,2.3,.022,.1);
    if (!this.ensureInit()) return;
    const att = Math.max(0.14, Math.min(1.35, scale / (1 + distance * 0.02)));
    const delay=Math.max(0,distance/343);
    if(this.recordings.boom && (this.boomVoices||0)<6){
      const src=this.ctx.createBufferSource(),level=this.ctx.createGain();
      src.buffer=this.recordings.boom;
      src.playbackRate.value=.76+Math.random()*.26;
      level.gain.value=.64*att;
      src.connect(level).connect(this.sfxGain);
      this.boomVoices=(this.boomVoices||0)+1;
      src.onended=()=>this.boomVoices--;
      src.start(this.ctx.currentTime+delay);
    }
    this._tone('sine', 88, 20, 1.05 * scale, 0.92 * att,delay);
    this._tone('sawtooth', 124, 24, 0.72 * scale, 0.52 * att,delay);
    this._noiseBurst(1.35 * scale, 'lowpass', 580, 0.72, 0.95 * att, 0.003,delay);
    this._noiseBurst(0.45, 'bandpass', 1800, 1.1, 0.42 * att, 0.002,delay);
  }

  playSmokeHiss() {
    this._noiseBurst(2.2, 'bandpass', 2800, 1.4, 0.26, 0.08);
  }

  playGrenadePin() {
    this._tone('sine', 3400, 2200, 0.07, 0.18);
  }

  playFootstep(surface = 'dirt', sprinting = false) {
    const type=surface==='concrete'?'hard':surface==='mud'?'water':surface;
    const buffer=this.steps?.get(type+'_footstep.'+(1+(this.stepIndex++%2)));
    if(buffer){
      const source=this.ctx.createBufferSource(),gain=this.ctx.createGain();
      source.buffer=buffer;
      source.playbackRate.value=(sprinting?1.09:.97)+Math.random()*.06;
      gain.gain.value=sprinting?.42:.29;
      source.connect(gain).connect(this.sfxGain);
      source.start();
      return;
    }
    const freq=({snow:1900,concrete:1350,mud:480,wood:920}[surface]||760)*(.88+Math.random()*.24);
    if(surface==='mud')this._noiseBurst(.16,'lowpass',440,1,.09,.03);
    if(surface==='wood')this._tone('triangle',182,84,.12,.05);
    const gain = sprinting ? 0.14 : 0.085;
    this._noiseBurst(0.065, 'bandpass', freq, 1.4, gain, 0.004);
  }

  playTankCannon(distance = 25) {
    const att = Math.max(0.14, 1 / (1 + distance * 0.022));
    this._tone('sawtooth', 112, 24, 0.72, 0.78 * att);
    this._noiseBurst(0.95, 'lowpass', 680, 0.85, 0.82 * att, 0.002);
  }

  // Earth-shaking low-frequency heavy field artillery blast + shockwave + rolling valley thunder echo
  playArtilleryBlast(distance = 0) {
    if (!this.ensureInit()) return;
    const att = Math.max(0.18, 1 / (1 + distance * 0.015));
    this._tone('sine', 74, 16, 1.35, 1.0 * att);
    this._tone('sawtooth', 118, 22, 0.92, 0.72 * att);
    this._noiseBurst(1.45, 'lowpass', 520, 0.75, 1.0 * att, 0.002);
    this._noiseBurst(0.42, 'bandpass', 1650, 1.1, 0.48 * att, 0.001);
    this._noiseBurst(1.85, 'lowpass', 240, 0.65, 0.42 * att, 0.08, 0.22); // Rolling valley echo!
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
