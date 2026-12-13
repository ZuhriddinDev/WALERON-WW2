// src/wasmEngine.js
// Real WebAssembly (WASM) Linear-Memory Physics, Ballistics, Particle & AABB Broadphase Engine

const EMBEDDED_WASM_B64 =
  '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';

// Memory Layout (in Float32 indices):
// AABBs:       byte 0      -> float 0      (8 floats per AABB, max 4096)
// Projectiles: byte 131072 -> float 32768  (12 floats per projectile, max 512)
// Particles:   byte 163840 -> float 40960  (10 floats per particle, max 2048)
// Output:      byte 262144 -> float 65536  (16 floats)
const AABB_F32 = 0;
const AABB_STRIDE = 8;
const MAX_AABBS = 4096;

const PROJ_F32 = 131072 / 4;
const PROJ_STRIDE = 12;
const MAX_PROJECTILES = 512;

const PART_F32 = 163840 / 4;
const PART_STRIDE = 10;
const MAX_PARTICLES = 2048;

const OUT_F32 = 262144 / 4;

function decodeBase64ToBytes(b64) {
  const bin = atob(b64);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return arr;
}

export class WasmPhysicsEngine {
  constructor() {
    this.ready = false;
    this.mode = 'INIT';
    this.memory = null;
    this.f32 = null;
    this.exports = null;

    this.colliderCount = 0;
    this.colliderMeta = [];
    this.projectileMeta = new Array(MAX_PROJECTILES).fill(null);
    this.projCursor = 0;
    this.weatherCount = 0;
    this.fxCursor = 0;

    // Active 3D Smoke Screens blocking enemy vision: { x, y, z, radius, age, duration }
    this.smokeVolumes = [];

    this.telemetry = {
      active: false,
      lastStepMs: 0,
      colliders: 0,
      projectiles: 0,
      particles: 0,
    };
  }

  async init() {
    this.memory = new WebAssembly.Memory({ initial: 8 });
    this.f32 = new Float32Array(this.memory.buffer);
    const imports = { env: { memory: this.memory } };

    let bytes = null;
    try {
      const resp = await fetch('/waleron_physics.wasm',{signal:AbortSignal.timeout(4500)});
      if (resp.ok) {
        const buf = await resp.arrayBuffer();
        const hdr = new Uint8Array(buf, 0, 4);
        if (hdr[0] === 0x00 && hdr[1] === 0x61 && hdr[2] === 0x73 && hdr[3] === 0x6d) {
          bytes = buf;
        }
      }
    } catch (_) {
      // Fallback to embedded binary below
    }

    if (!bytes) {
      bytes = decodeBase64ToBytes(EMBEDDED_WASM_B64);
    }

    const { instance } = await WebAssembly.instantiate(bytes, imports);
    this.exports = instance.exports;
    this.ready = true;
    this.mode = 'WASM: ACTIVE';
    this.telemetry.active = true;
    return this;
  }

  clearWorld() {
    this.colliderCount = 0;
    this.colliderMeta.length = 0;
    this.smokeVolumes.length = 0;
    if (this.f32) {
      this.f32.fill(0, AABB_F32, AABB_F32 + MAX_AABBS * AABB_STRIDE);
      this.f32.fill(0, PROJ_F32, PROJ_F32 + MAX_PROJECTILES * PROJ_STRIDE);
    }
    this.projectileMeta.fill(null);
    this.telemetry.colliders = 0;
    this.telemetry.projectiles = 0;
  }

  addCollider(minX, minY, minZ, maxX, maxY, maxZ, meta = null, flag = 1.0) {
    if (this.colliderCount >= MAX_AABBS) return -1;
    const idx = this.colliderCount++;
    const base = AABB_F32 + idx * AABB_STRIDE;
    this.f32[base + 0] = minX;
    this.f32[base + 1] = minY;
    this.f32[base + 2] = minZ;
    this.f32[base + 3] = maxX;
    this.f32[base + 4] = maxY;
    this.f32[base + 5] = maxZ;
    this.f32[base + 6] = flag;
    this.f32[base + 7] = idx;
    this.colliderMeta[idx] = meta;
    this.telemetry.colliders = this.colliderCount;
    return idx;
  }

  setColliderActive(idx, active) {
    if (idx < 0 || idx >= this.colliderCount) return;
    this.f32[AABB_F32 + idx * AABB_STRIDE + 6] = active ? 1.0 : 0.0;
  }

  updateColliderBox(idx, minX, minY, minZ, maxX, maxY, maxZ) {
    if (idx < 0 || idx >= this.colliderCount) return;
    const base = AABB_F32 + idx * AABB_STRIDE;
    this.f32[base + 0] = minX;
    this.f32[base + 1] = minY;
    this.f32[base + 2] = minZ;
    this.f32[base + 3] = maxX;
    this.f32[base + 4] = maxY;
    this.f32[base + 5] = maxZ;
  }

  resolveEntityMovement(x, y, z, radius = 0.42, height = 1.78) {
    if (!this.ready || this.colliderCount === 0) {
      return { x, z, supportY: -1000, hits: 0 };
    }
    const hits = this.exports.resolvePlayerAABB(x, y, z, radius, height, this.colliderCount);
    return {
      x: this.f32[OUT_F32 + 0],
      supportY: this.f32[OUT_F32 + 1],
      z: this.f32[OUT_F32 + 2],
      hits,
    };
  }

  isVehiclePathBlocked(x, y, z, yaw, halfWidth, halfLength, height, ignore, oldX, oldZ, oldYaw, isTrackedTank = false) {
    const sin = Math.sin(yaw), cos = Math.cos(yaw);
    const oldSin = Math.sin(oldYaw), oldCos = Math.cos(oldYaw);
    // Slightly inset vehicle footprint (0.86x) so armor glides cleanly through roads & doorways
    const hw = halfWidth * 0.86;
    const hl = halfLength * 0.86;
    // Tracked WWII tanks crush/roll over low battlefield clutter (< 0.85m high like sandbags/crates)
    const stepClearance = isTrackedTank ? 0.85 : 0.42;
    const overlaps = (dx, dz, bx, bz, s, c) => {
      const ac = Math.abs(c), as = Math.abs(s);
      return Math.abs(dx) < bx + ac * hw + as * hl &&
        Math.abs(dz) < bz + as * hw + ac * hl &&
        Math.abs(dx * c - dz * s) < hw + ac * bx + as * bz &&
        Math.abs(dx * s + dz * c) < hl + as * bx + ac * bz;
    };
    for (let i = 0; i < this.colliderCount; i++) {
      if (i === ignore) continue;
      const b = AABB_F32 + i * AABB_STRIDE;
      const f = this.f32;
      if (!f[b + 6] || f[b + 4] <= y + stepClearance || f[b + 1] >= y + height) continue;
      const bx = (f[b + 3] - f[b]) * 0.5, bz = (f[b + 5] - f[b + 2]) * 0.5;
      // Tanks can push past small thin posts/props (< 0.55m wide)
      if (isTrackedTank && bx < 0.45 && bz < 0.45 && this.colliderMeta[i]?.type !== 'border') continue;
      const cx = f[b] + bx, cz = f[b + 2] + bz;
      if (overlaps(x - cx, z - cz, bx, bz, sin, cos) &&
          !overlaps(oldX - cx, oldZ - cz, bx, bz, oldSin, oldCos)) return true;
    }
    return false;
  }

  raycastWorld(ox, oy, oz, dx, dy, dz, maxDist = 350, ignore = -1) {
    if (!this.ready || this.colliderCount === 0) return null;
    // A mounted actor can start inside its own mesh. Keep all other colliders active.
    if(ignore>=0&&ignore<this.colliderCount){
      const offset=AABB_F32+ignore*AABB_STRIDE+6;
      const saved=this.f32[offset];
      this.f32[offset]=0;
      try{return this.raycastWorld(ox,oy,oz,dx,dy,dz,maxDist);}
      finally{this.f32[offset]=saved;}
    }
    const idx = this.exports.raycastAABBs(ox, oy, oz, dx, dy, dz, maxDist, this.colliderCount);
    if (idx < 0) return null;
    const dist = this.f32[OUT_F32 + 4];
    return {
      colliderIndex: idx,
      distance: dist,
      point: {
        x: ox + dx * dist,
        y: oy + dy * dist,
        z: oz + dz * dist,
      },
      normal: {
        x: this.f32[OUT_F32 + 5],
        y: this.f32[OUT_F32 + 6],
        z: this.f32[OUT_F32 + 7],
      },
      meta: this.colliderMeta[idx] || null,
    };
  }

  spawnProjectile({ x, y, z, vx, vy, vz, life = 1.8, gravityScale = 1.0, damage = 35, owner = 'player', weaponClass = 'rifle', antiArmor = false }) {
    const idx = this.projCursor;
    this.projCursor = (this.projCursor + 1) % MAX_PROJECTILES;
    const base = PROJ_F32 + idx * PROJ_STRIDE;
    this.f32[base + 0] = x;
    this.f32[base + 1] = y;
    this.f32[base + 2] = z;
    this.f32[base + 3] = vx;
    this.f32[base + 4] = vy;
    this.f32[base + 5] = vz;
    this.f32[base + 6] = x;
    this.f32[base + 7] = y;
    this.f32[base + 8] = z;
    this.f32[base + 9] = life;
    this.f32[base + 10] = gravityScale;
    this.f32[base + 11] = 1.0;
    this.projectileMeta[idx] = { damage, owner, weaponClass, antiArmor };
    return idx;
  }

  deactivateProjectile(idx) {
    if (idx < 0 || idx >= MAX_PROJECTILES) return;
    this.f32[PROJ_F32 + idx * PROJ_STRIDE + 11] = 0.0;
    this.projectileMeta[idx] = null;
  }

  initWeatherParticles(count = 750, span = 48, fallSpeed = -4.2) {
    this.weatherCount = Math.min(count, 1100);
    this.fxCursor = this.weatherCount;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const base = PART_F32 + i * PART_STRIDE;
      if (i < this.weatherCount) {
        this.f32[base + 0] = (Math.random() * 2 - 1) * span;
        this.f32[base + 1] = Math.random() * 38;
        this.f32[base + 2] = (Math.random() * 2 - 1) * span;
        this.f32[base + 3] = (Math.random() - 0.5) * 1.1;
        this.f32[base + 4] = fallSpeed * (0.75 + Math.random() * 0.55);
        this.f32[base + 5] = (Math.random() - 0.5) * 1.1;
        this.f32[base + 6] = 0;
        this.f32[base + 7] = 999;
        this.f32[base + 8] = 0.14 + Math.random() * 0.14;
        this.f32[base + 9] = 3.0; // continuous weather wrap
      } else {
        this.f32[base + 9] = 0.0;
      }
    }
  }

  spawnFxParticle(x, y, z, vx, vy, vz, maxAge = 0.8, size = 0.2, kind = 1.0) {
    if (this.fxCursor < this.weatherCount || this.fxCursor >= MAX_PARTICLES) {
      this.fxCursor = this.weatherCount;
    }
    const idx = this.fxCursor++;
    const base = PART_F32 + idx * PART_STRIDE;
    this.f32[base + 0] = x;
    this.f32[base + 1] = y;
    this.f32[base + 2] = z;
    this.f32[base + 3] = vx;
    this.f32[base + 4] = vy;
    this.f32[base + 5] = vz;
    this.f32[base + 6] = 0;
    this.f32[base + 7] = maxAge;
    this.f32[base + 8] = size;
    this.f32[base + 9] = kind;
  }

  addSmokeVolume(x, y, z, radius = 6.8, duration = 14.0) {
    this.smokeVolumes.push({ x, y, z, radius, age: 0, duration });
  }

  isLineBlockedBySmoke(ax, ay, az, bx, by, bz) {
    if (this.smokeVolumes.length === 0) return false;
    const abx = bx - ax;
    const aby = by - ay;
    const abz = bz - az;
    const lenSq = abx * abx + aby * aby + abz * abz;
    if (lenSq < 0.001) return false;

    for (let i = 0; i < this.smokeVolumes.length; i++) {
      const s = this.smokeVolumes[i];
      const grow = Math.min(1, s.age / 1.4);
      const fade = s.age > s.duration - 2.0 ? Math.max(0, (s.duration - s.age) / 2.0) : 1.0;
      const effR = s.radius * grow * fade;
      if (effR < 1.2) continue;

      const t = Math.max(0, Math.min(1, ((s.x - ax) * abx + (s.y - ay) * aby + (s.z - az) * abz) / lenSq));
      const cx = ax + abx * t - s.x;
      const cy = ay + aby * t - s.y;
      const cz = az + abz * t - s.z;
      if (cx * cx + cy * cy + cz * cz <= effR * effR) {
        return true;
      }
    }
    return false;
  }

  step(dt, windX, windZ, camX, camZ, weatherSpan = 48) {
    if (!this.ready) return;
    const t0 = performance.now();

    const activeProj = this.exports.stepBallistics(MAX_PROJECTILES, dt, 9.81, 0.015);
    const activeParts = this.exports.stepParticles(MAX_PARTICLES, dt, windX, windZ, camX, camZ, weatherSpan);

    for (let i = this.smokeVolumes.length - 1; i >= 0; i--) {
      this.smokeVolumes[i].age += dt;
      if (this.smokeVolumes[i].age >= this.smokeVolumes[i].duration) {
        this.smokeVolumes.splice(i, 1);
      }
    }

    this.telemetry.lastStepMs = +(performance.now() - t0).toFixed(2);
    this.telemetry.projectiles = activeProj;
    this.telemetry.particles = activeParts;
  }

  getProjectileBuffer() {
    return { f32: this.f32, offset: PROJ_F32, stride: PROJ_STRIDE, max: MAX_PROJECTILES, meta: this.projectileMeta };
  }

  getParticleBuffer() {
    return { f32: this.f32, offset: PART_F32, stride: PART_STRIDE, max: MAX_PARTICLES, weatherCount: this.weatherCount };
  }
}
