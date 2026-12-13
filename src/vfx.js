// src/vfx.js
// Procedural Stormy Dusk Sky Dome, Pooled Iconic Faceted Low-Poly 3D Explosions / Fire / Smoke / Debris,
// Persistent Battlefield Fire Plumes, and Volumetric Sweeping Bunker Searchlights (60 FPS Object-Pooled!)

import * as THREE from 'three';

// ==================== 1. PROCEDURAL GRADIENT STORMY DUSK SKY DOME ====================
export function createStormySkyDome(chapter = {}) {
  const isNight = chapter.id === 6 || chapter.id === 13;
  const isSnow = chapter.weather === 'snow';
  const isRain = chapter.weather === 'rain';

  const zenithColor = new THREE.Color(isNight ? 0x101e31 : isSnow ? 0x667d92 : isRain ? 0x35465a : 0x435773);
  const midColor = new THREE.Color(isNight ? 0x293951 : isSnow ? 0xa0adb6 : isRain ? 0x727c77 : 0x858681);
  const horizonColor = new THREE.Color(isNight ? 0x755845 : isSnow ? 0xb7b2a6 : isRain ? 0x8a938b : 0xbc9373);

  const geo = new THREE.SphereGeometry(560, 28, 18);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uZenith: { value: zenithColor },
      uMid: { value: midColor },
      uHorizon: { value: horizonColor },
      uTime: { value: 0 },
      uGlow: { value: isRain ? 0.08 : isSnow ? 0.22 : isNight ? 0.34 : 0.65 },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uZenith;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform float uTime;
      uniform float uGlow;
      varying vec3 vWorldDir;

      // Ultra-lightweight procedural layered storm cloud hash
      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }
      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      void main() {
        vec3 d = normalize(vWorldDir);
        float h = clamp(d.y, 0.0, 1.0);

        // Warm fiery amber horizon -> smoky steel-gray mid-sky -> dark stormy slate-blue zenith
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.24, h));
        col = mix(col, uZenith, smoothstep(0.22, 0.78, h));

        // Subtle battlefield horizon fire glow band
        float sunGlow = pow(max(0.0, dot(normalize(vec3(d.x, 0.0, d.z)), normalize(vec3(0.45, 0.0, -0.89)))), 4.0);
        col += vec3(0.42, 0.19, 0.06) * uGlow * sunGlow * (1.0 - smoothstep(0.0, 0.34, h));

        // Drifting layered low-poly-inspired storm clouds
        if (d.y > 0.02) {
          vec2 uv = d.xz / (d.y + 0.22) * 1.45;
          float n1 = vnoise(uv + vec2(uTime * 0.012, uTime * 0.006));
          float n2 = vnoise(uv * 2.3 - vec2(uTime * 0.018, -uTime * 0.009));
          float cloud = smoothstep(0.46, 0.80, n1 * 0.65 + n2 * 0.35);
          float cloudMask = smoothstep(0.03, 0.22, h) * (1.0 - smoothstep(0.72, 0.98, h));
          vec3 cloudDark = mix(uMid * 0.72, uHorizon * 0.85, 1.0 - smoothstep(0.03, 0.3, h));
          col = mix(col, cloudDark, cloud * cloudMask * 0.52);
        }

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);

  // Organic multi-puff Low-Poly cloud clusters (4 overlapping stretched icosahedrons per cloud, single InstancedMesh draw call!)
  const cloudCount = 18;
  const puffsPerCloud = 4;
  const totalPuffs = cloudCount * puffsPerCloud;
  const cloudColor = isNight ? 0x5c6678 : isSnow ? 0xdde3e8 : isRain ? 0xaab1b4 : 0xcfc3b8;
  const cloudMat = new THREE.MeshBasicMaterial({
    color: cloudColor,
    transparent: true,
    opacity: isNight ? 0.34 : isRain ? 0.52 : 0.62,
    depthWrite: false,
    fog: false,
  });
  const clouds = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), cloudMat, totalPuffs);
  const puff = new THREE.Object3D();
  const puffCol = new THREE.Color();
  const puffOffsets = [
    [0, 0, 0, 1.0, 0.44, 0.72],
    [-0.95, -0.14, 0.22, 0.72, 0.34, 0.58],
    [0.92, -0.10, -0.18, 0.76, 0.36, 0.60],
    [0.12, 0.34, -0.08, 0.64, 0.38, 0.52],
  ];
  let idx = 0;
  for (let i = 0; i < cloudCount; i++) {
    const angle = i * 2.39996 + 0.35;
    const dist = 290 + (i % 4) * 32;
    const baseY = 108 + (i % 5) * 13;
    const cx = Math.sin(angle) * dist;
    const cz = Math.cos(angle) * dist;
    const clusterScale = 15 + (i % 4) * 4.5;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);

    for (let p = 0; p < puffsPerCloud; p++) {
      const [ox, oy, oz, sx, sy, sz] = puffOffsets[p];
      const lx = ox * clusterScale;
      const lz = oz * clusterScale;
      puff.position.set(
        cx + lx * cosA - lz * sinA,
        baseY + oy * clusterScale,
        cz + lx * sinA + lz * cosA
      );
      puff.scale.set(
        clusterScale * sx * (0.92 + ((i + p) % 3) * 0.08),
        clusterScale * sy * (0.90 + ((i * 2 + p) % 3) * 0.10),
        clusterScale * sz * (0.92 + ((i + p * 2) % 3) * 0.08)
      );
      puff.rotation.set(p * 0.4, angle + p * 0.7, (p % 2 === 0 ? 1 : -1) * 0.12);
      puff.updateMatrix();
      clouds.setMatrixAt(idx, puff.matrix);
      // Slight warm-peach upper puff highlight vs softer lower-puff shade
      puffCol.setHex(cloudColor).multiplyScalar(p === 3 ? 1.07 : p === 0 ? 1.02 : 0.94);
      clouds.setColorAt(idx, puffCol);
      idx++;
    }
  }
  clouds.instanceMatrix.needsUpdate = true;
  if (clouds.instanceColor) clouds.instanceColor.needsUpdate = true;
  clouds.frustumCulled = false;
  mesh.add(clouds);
  mesh.frustumCulled = false;
  return mesh;
}

// ==================== 2. VOLUMETRIC BUNKER SEARCHLIGHT BEAMS ====================
const _searchlightMatCache = new Map();
function getSearchlightBeamMaterial(colorHex = 0xdbe9ff) {
  if (_searchlightMatCache.has(colorHex)) return _searchlightMatCache.get(colorHex);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: 0.075 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        // vUv.y = 1.0 at cone tip (projector) -> 0.0 at far sky end
        float lenFade = pow(clamp(vUv.y, 0.0, 1.0), 1.45) * smoothstep(0.0, 0.14, 1.0 - vUv.y);
        float edgeSoft = pow(abs(dot(normalize(vNormal), normalize(vViewDir))), 1.25);
        float alpha = lenFade * edgeSoft * uOpacity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
  _searchlightMatCache.set(colorHex, mat);
  return mat;
}

export function createBunkerSearchlightRig(x, y, z, colorHex = 0xdceaff) {
  const rig = new THREE.Group();
  rig.position.set(x, y, z);

  const housingMat = new THREE.MeshStandardMaterial({
    color: 0x3b403c, roughness: 0.85, metalness: 0.22, flatShading: true,
  });
  const lensMat = new THREE.MeshBasicMaterial({ color: 0xf4f8ff });
  const beamMat = getSearchlightBeamMaterial(colorHex);
  const beamLen = 49;
  const beamGeo = new THREE.ConeGeometry(4.7, beamLen, 10, 1, true);
  // Shift cone so tip sits at pivot origin (0,0,0) and widens upward along +Y
  beamGeo.translate(0, -beamLen * 0.5, 0);
  beamGeo.rotateX(Math.PI);

  const pivots = [];
  for (const offsetX of [-1.15, 1.15]) {
    const pivot = new THREE.Group();
    pivot.position.set(offsetX, 0.25, 0);

    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.55, 6), housingMat);
    lamp.position.y = 0.25;
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.30, 6), lensMat);
    lens.rotation.x = -Math.PI * 0.5;
    lens.position.y = 0.54;
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.y = 0.5;
    beam.frustumCulled = false;

    pivot.add(lamp, lens, beam);
    rig.add(pivot);
    pivots.push(pivot);
  }

  return {
    rig,
    pivots,
    phase: Math.random() * Math.PI * 2,
    speed: 0.32 + Math.random() * 0.16,
  };
}

// ==================== 3. OBJECT-POOLED FACETED LOW-POLY 3D EXPLOSIONS & FIRE ====================
export class WW2VfxPool {
  constructor(scene) {
    this.scene = scene;
    this.qualityScale = 1.0;

    // Shared faceted Low-Poly geometries
    this._icoGeo = new THREE.IcosahedronGeometry(1, 0);
    this._dodGeo = new THREE.DodecahedronGeometry(1, 0);
    this._debrisGeo = new THREE.DodecahedronGeometry(0.24, 0);
    this._emberGeo = new THREE.OctahedronGeometry(0.11, 0);

    // Pre-allocated pools (ZERO garbage collection stutters during intense firefights!)
    this.corePool = [];
    this.firePool = [];
    this.smokePool = [];
    this.debrisPool = [];
    this.emberPool = [];
    this.lightPool = [];

    this._initPools();
    this.activePuffs = [];
    this.activeLights = [];
  }

  setQuality(preset = 'HIGH') {
    this.qualityScale = preset === 'ULTRA' ? 1.15 : preset === 'HIGH' ? 1.0 : 0.65;
  }

  _initPools() {
    // 1. Inner Blinding Core Pool (12)
    for (let i = 0; i < 12; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: 0xfff099,
        emissive: 0xffe484,
        emissiveIntensity: 2.8,
        roughness: 0.4,
        flatShading: true,
        transparent: false,
        opacity: 1,
      });
      const m = new THREE.Mesh(this._icoGeo, mat);
      m.visible = false;
      m.frustumCulled = false;
      this.scene.add(m);
      this.corePool.push({ mesh: m, active: false });
    }

    // 2. Fireball Faceted Polyhedrons Pool (72)
    const firePalette = [0xff8c1a, 0xff6a00, 0xe8481c, 0xd9381e, 0xffaa2b];
    for (let i = 0; i < 72; i++) {
      const col = firePalette[i % firePalette.length];
      const mat = new THREE.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 1.45,
        roughness: 0.72,
        flatShading: true,
        transparent: false,
        opacity: 0.96,
      });
      const m = new THREE.Mesh(i % 2 === 0 ? this._icoGeo : this._dodGeo, mat);
      m.visible = false;
      m.frustumCulled = false;
      this.scene.add(m);
      this.firePool.push({ mesh: m, active: false });
    }

    // 3. Dark Charcoal Faceted Smoke Plume Pool (96)
    for (let i = 0; i < 96; i++) {
      const shade = i % 3 === 0 ? 0x23262b : i % 3 === 1 ? 0x2e3238 : 0x1c1f24;
      const mat = new THREE.MeshStandardMaterial({
        color: shade,
        roughness: 0.96,
        metalness: 0.02,
        flatShading: true,
        transparent: false,
        opacity: 0.85,
      });
      const m = new THREE.Mesh(this._dodGeo, mat);
      m.visible = false;
      m.frustumCulled = false;
      this.scene.add(m);
      this.smokePool.push({ mesh: m, active: false });
    }

    // 4. Flying Dirt/Rock/Wood Debris Chunks Pool (96)
    const debColors = [0x4c3d2d, 0x5c4f3d, 0x3b3d3a, 0x5c3a27];
    for (let i = 0; i < 96; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: debColors[i % debColors.length],
        roughness: 0.92,
        flatShading: true,
      });
      const m = new THREE.Mesh(this._debrisGeo, mat);
      m.visible = false;
      m.frustumCulled = false;
      this.scene.add(m);
      this.debrisPool.push({ mesh: m, active: false });
    }

    // 5. Golden Ember Streaks Pool (80)
    for (let i = 0; i < 80; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xffd264 : 0xff8e2b,
        transparent: false,
        opacity: 1,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const m = new THREE.Mesh(this._emberGeo, mat);
      m.visible = false;
      m.frustumCulled = false;
      this.scene.add(m);
      this.emberPool.push({ mesh: m, active: false });
    }

    // Keep the light count fixed to avoid recompiling scene shaders on flashes.
    for (let i = 0; i < 2; i++) {
      const light = new THREE.PointLight(0xff8c2b, 0, 32, 1.5);
      light.visible = true;
      this.scene.add(light);
      this.lightPool.push({ light, active: false });
    }
  }

  _acquire(pool) {
    for (let i = 0; i < pool.length; i++) {
      if (!pool[i].active) {
        pool[i].active = true;
        return pool[i];
      }
    }
    return null;
  }

  clear() {
    for (const p of this.activePuffs) {
      p.slot.active = false;
      p.slot.mesh.visible = false;
    }
    this.activePuffs.length = 0;
    for (const l of this.activeLights) {
      l.slot.active = false;
      l.slot.light.intensity = 0;
      l.slot.light.visible = true;
    }
    this.activeLights.length = 0;
  }

  // Spawn signature multi-layered Low-Poly Faceted Explosion!
  spawnExplosion(center, radius = 9.0) {
    const scale = Math.max(0.65, radius / 8.5);
    const q = this.qualityScale * (this.activePuffs.length>65?.32:this.activePuffs.length>30?.65:1);

    // A. Blinding Yellow-White Inner Core Flash
    const core = this._acquire(this.corePool);
    if (core) {
      core.mesh.position.copy(center).add(new THREE.Vector3(0, 0.35 * scale, 0));
      core.mesh.scale.setScalar(0.55 * scale);
      core.mesh.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      core.mesh.material.opacity = 1.0;
      core.mesh.visible = true;
      this.activePuffs.push({
        slot: core,
        kind: 'core',
        vel: new THREE.Vector3(0, 1.4 * scale, 0),
        rotVel: new THREE.Vector3(3.2, 4.1, 2.5),
        age: 0,
        maxAge: 0.24,
        startScale: 0.55 * scale,
        endScale: 2.35 * scale,
        gravity: 0,
      });
    }

    // B. 6–10 Overlapping Faceted Orange-Red Fireball Polyhedrons
    const fireCount = Math.max(4, Math.round((7 + Math.random() * 3) * q));
    for (let i = 0; i < fireCount; i++) {
      const slot = this._acquire(this.firePool);
      if (!slot) break;
      const ang = (i / fireCount) * Math.PI * 2 + Math.random() * 0.5;
      const rOff = (0.25 + Math.random() * 0.85) * scale;
      slot.mesh.position.set(
        center.x + Math.cos(ang) * rOff,
        center.y + (0.25 + Math.random() * 0.95) * scale,
        center.z + Math.sin(ang) * rOff
      );
      slot.mesh.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      const s0 = (0.45 + Math.random() * 0.45) * scale;
      slot.mesh.scale.setScalar(s0);
      slot.mesh.material.opacity = 0.96;
      slot.mesh.visible = true;

      this.activePuffs.push({
        slot,
        kind: 'fire',
        vel: new THREE.Vector3(
          Math.cos(ang) * (1.8 + Math.random() * 3.2) * scale,
          (2.6 + Math.random() * 3.8) * scale,
          Math.sin(ang) * (1.8 + Math.random() * 3.2) * scale
        ),
        rotVel: new THREE.Vector3((Math.random() - 0.5) * 5, (Math.random() - 0.5) * 5, (Math.random() - 0.5) * 5),
        age: 0,
        maxAge: 0.55 + Math.random() * 0.32,
        startScale: s0,
        endScale: (1.55 + Math.random() * 1.1) * scale,
        gravity: -0.6,
      });
    }

    // C. 8–12 Dark Charcoal Faceted Smoke Plume Polyhedrons rising slowly
    const smokeCount = Math.max(5, Math.round((9 + Math.random() * 3) * q));
    for (let i = 0; i < smokeCount; i++) {
      const slot = this._acquire(this.smokePool);
      if (!slot) break;
      const ang = (i / smokeCount) * Math.PI * 2 + Math.random() * 0.6;
      const rOff = (0.4 + Math.random() * 1.35) * scale;
      slot.mesh.position.set(
        center.x + Math.cos(ang) * rOff,
        center.y + (0.5 + Math.random() * 1.2) * scale,
        center.z + Math.sin(ang) * rOff
      );
      slot.mesh.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      const s0 = (0.55 + Math.random() * 0.45) * scale;
      slot.mesh.scale.setScalar(s0);
      slot.mesh.material.opacity = 0.85;
      slot.mesh.visible = true;

      this.activePuffs.push({
        slot,
        kind: 'smoke',
        vel: new THREE.Vector3(
          Math.cos(ang) * (1.1 + Math.random() * 2.0) * scale,
          (2.4 + Math.random() * 2.8) * scale,
          Math.sin(ang) * (1.1 + Math.random() * 2.0) * scale
        ),
        rotVel: new THREE.Vector3((Math.random() - 0.5) * 2.0, (Math.random() - 0.5) * 2.0, (Math.random() - 0.5) * 2.0),
        age: 0,
        maxAge: 1.55 + Math.random() * 0.95,
        startScale: s0,
        endScale: (2.35 + Math.random() * 1.45) * scale,
        gravity: -0.35,
      });
    }

    // D. 12–18 Flying Faceted Debris Chunks + Golden Embers
    const debCount = Math.max(6, Math.round(14 * q));
    for (let i = 0; i < debCount; i++) {
      const slot = this._acquire(this.debrisPool);
      if (!slot) break;
      slot.mesh.position.copy(center).add(new THREE.Vector3(0, 0.3, 0));
      slot.mesh.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      const s = (0.55 + Math.random() * 1.1) * Math.min(1.5, scale);
      slot.mesh.scale.set(s, s * 0.72, s * 0.85);
      slot.mesh.visible = true;

      this.activePuffs.push({
        slot,
        kind: 'debris',
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 16 * scale,
          (6.5 + Math.random() * 11.5) * scale,
          (Math.random() - 0.5) * 16 * scale
        ),
        rotVel: new THREE.Vector3((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10),
        age: 0,
        maxAge: 1.15 + Math.random() * 0.65,
        startScale: s,
        endScale: s * 0.4,
        gravity: 17.5,
      });
    }

    const emberCount = Math.max(6, Math.round(12 * q));
    for (let i = 0; i < emberCount; i++) {
      const slot = this._acquire(this.emberPool);
      if (!slot) break;
      slot.mesh.position.copy(center).add(new THREE.Vector3(0, 0.4, 0));
      slot.mesh.scale.set(0.65, 2.2, 0.65);
      slot.mesh.material.opacity = 1.0;
      slot.mesh.visible = true;

      this.activePuffs.push({
        slot,
        kind: 'ember',
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 18 * scale,
          (5.0 + Math.random() * 10.0) * scale,
          (Math.random() - 0.5) * 18 * scale
        ),
        rotVel: new THREE.Vector3(6, 6, 6),
        age: 0,
        maxAge: 0.65 + Math.random() * 0.45,
        startScale: 1.0,
        endScale: 0.25,
        gravity: 9.5,
      });
    }

    // E. Brief High-Intensity Orange PointLight Flash
    const lSlot = this._acquire(this.lightPool);
    if (lSlot) {
      lSlot.light.position.copy(center).add(new THREE.Vector3(0, 1.5, 0));
      lSlot.light.intensity = 14.0 * Math.min(2.0, scale);
      lSlot.light.distance = 24 + radius * 1.6;
      lSlot.light.visible = true;
      this.activeLights.push({ slot: lSlot, age: 0, maxAge: 0.38, peak: lSlot.light.intensity });
    }
  }

  // Spawn a persistent burning fire-pit / wreckage smoke puff + ember (uses same zero-GC pool!)
  spawnFirePitPuff(pos) {
    // Rising faceted charcoal smoke puff
    const smoke = this._acquire(this.smokePool);
    if (smoke) {
      smoke.mesh.position.set(
        pos.x + (Math.random() - 0.5) * 0.85,
        pos.y + 0.6,
        pos.z + (Math.random() - 0.5) * 0.85
      );
      smoke.mesh.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      smoke.mesh.scale.setScalar(0.45);
      smoke.mesh.material.opacity = 0.68;
      smoke.mesh.visible = true;
      this.activePuffs.push({
        slot: smoke,
        kind: 'smoke',
        vel: new THREE.Vector3((Math.random() - 0.5) * 0.9, 2.2 + Math.random() * 1.3, (Math.random() - 0.5) * 0.9),
        rotVel: new THREE.Vector3(0.8, 1.1, 0.7),
        age: 0,
        maxAge: 2.2 + Math.random() * 0.8,
        startScale: 0.45,
        endScale: 2.1,
        gravity: -0.2,
      });
    }

    // Flickering faceted fire lick + rising golden ember
    if (Math.random() < 0.65) {
      const fire = this._acquire(this.firePool);
      if (fire) {
        fire.mesh.position.set(
          pos.x + (Math.random() - 0.5) * 0.55,
          pos.y + 0.25,
          pos.z + (Math.random() - 0.5) * 0.55
        );
        fire.mesh.scale.setScalar(0.32);
        fire.mesh.material.opacity = 0.92;
        fire.mesh.visible = true;
        this.activePuffs.push({
          slot: fire,
          kind: 'fire',
          vel: new THREE.Vector3((Math.random() - 0.5) * 0.45, 1.6 + Math.random() * 0.9, (Math.random() - 0.5) * 0.45),
          rotVel: new THREE.Vector3(2.4, 2.8, 2.1),
          age: 0,
          maxAge: 0.42 + Math.random() * 0.22,
          startScale: 0.34,
          endScale: 0.08,
          gravity: 0,
        });
      }
    }

    if (Math.random() < 0.55) {
      const emb = this._acquire(this.emberPool);
      if (emb) {
        emb.mesh.position.set(pos.x + (Math.random() - 0.5) * 0.7, pos.y + 0.4, pos.z + (Math.random() - 0.5) * 0.7);
        emb.mesh.scale.set(0.6, 1.5, 0.6);
        emb.mesh.material.opacity = 0.95;
        emb.mesh.visible = true;
        this.activePuffs.push({
          slot: emb,
          kind: 'ember',
          vel: new THREE.Vector3((Math.random() - 0.5) * 1.8, 3.2 + Math.random() * 2.2, (Math.random() - 0.5) * 1.8),
          rotVel: new THREE.Vector3(3, 4, 3),
          age: 0,
          maxAge: 1.0 + Math.random() * 0.5,
          startScale: 0.9,
          endScale: 0.15,
          gravity: -0.4,
        });
      }
    }
  }

  update(dt) {
    for (let i = this.activePuffs.length - 1; i >= 0; i--) {
      const p = this.activePuffs[i];
      p.age += dt;
      if (p.age >= p.maxAge) {
        p.slot.active = false;
        p.slot.mesh.visible = false;
        this.activePuffs.splice(i, 1);
        continue;
      }

      const t = p.age / p.maxAge;
      const m = p.slot.mesh;
      p.vel.y -= p.gravity * dt;
      if (p.kind === 'fire' || p.kind === 'smoke') {
        p.vel.x *= Math.max(0, 1 - dt * 1.4);
        p.vel.z *= Math.max(0, 1 - dt * 1.4);
      }
      if(p.kind==='smoke'&&this.wind){
        p.vel.x+=this.wind.x*dt*1.4;p.vel.z+=this.wind.y*dt*1.4;
      }
      m.position.addScaledVector(p.vel, dt);
      m.rotation.x += p.rotVel.x * dt;
      m.rotation.y += p.rotVel.y * dt;
      m.rotation.z += p.rotVel.z * dt;

      if (p.kind === 'debris') {
        if (m.position.y < 0.12) {
          m.position.y = 0.12;
          p.vel.y *= -0.25;
          p.vel.x *= 0.65;
          p.vel.z *= 0.65;
        }
      } else {
        const s = THREE.MathUtils.lerp(p.startScale, p.endScale, Math.pow(t, 0.7)) * (1-THREE.MathUtils.smoothstep(t,0.58,1));
        if (p.kind === 'ember') {
          m.scale.set(s * 0.55, s * 1.8, s * 0.55);
        } else {
          m.scale.setScalar(s);
        }
        if (m.material.transparent) {
          const baseAlpha = p.kind === 'smoke' ? 0.78 : 0.96;
          m.material.opacity = baseAlpha * (1 - t * t);
        }
      }
    }

    for (let i = this.activeLights.length - 1; i >= 0; i--) {
      const l = this.activeLights[i];
      l.age += dt;
      if (l.age >= l.maxAge) {
        l.slot.active = false;
        l.slot.light.intensity = 0;
        l.slot.light.visible = true;
        this.activeLights.splice(i, 1);
      } else {
        const t = l.age / l.maxAge;
        l.slot.light.intensity = l.peak * (1 - t) * (1 - t);
      }
    }
  }
}
