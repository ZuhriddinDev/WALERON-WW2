import {onRoad} from './openFront.js';
// src/mapBuilder.js
// Large (320m–450m) Low-Poly Flat-Shaded WWII Map Constructor
// Uses ALL 39 .glb models from `xarita uchun/` + weapon racks, trenches, river bridge,
// railway yard, harbor sea, shooting range targets, and Ch.13 General Shtayner's Command Bunker!

import * as THREE from 'three';
import { groundShadow } from './combatDetails.js';
import { approachHeight, buildApproach, EXTRA_LENGTH } from './frontSectors.js';
import { WEAPON_CATALOG } from './weapons.js';
import { createBunkerSearchlightRig } from './vfx.js';

// Reconnect split flat-shaded faces by position. Each isolated architectural
// part gets its own bounds, so doors, windows and tower legs stay open.
function architecturalParts(vertices) {
  const parent=[], indices=new Map(), points=[];
  const root=i=>parent[i]===i ? i : (parent[i]=root(parent[i]));
  let anchor;
  for(let i=0;i<vertices.length;i+=3){
    const p=new THREE.Vector3().fromArray(vertices,i);
    const key=p.toArray().join(',');
    if(!indices.has(key)){
      indices.set(key,points.length);
      parent.push(points.length);
      points.push(p);
    }
    const id=indices.get(key);
    if(i%9===0)anchor=id;
    else parent[root(id)]=root(anchor);
  }
  const parts=new Map();
  points.forEach((p,i)=>{
    const id=root(i);
    if(!parts.has(id))parts.set(id,new THREE.Box3());
    parts.get(id).expandByPoint(p);
  });
  return [...parts.values()];
}

function pseudoRand(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export class WW2MapBuilder {
  constructor({ scene, assetManager, wasm, vehicles, soldiers, vfx = null }) {
    this.scene = scene;
    this.assetManager = assetManager;
    this.wasm = wasm;
    this.vehicles = vehicles;
    this.soldiers = soldiers;
    this.vfx = vfx;

    this.mapGroup = new THREE.Group();
    this.scene.add(this.mapGroup);

    this.currentChapter = null;
    this.interactables = []; // { type, pos, radius, labelKey, extraLabel, weaponId, used, mesh }
    this.shootingTargets = [];
    this.fireColumns = [];
    this.searchlights = [];
    this.finalWave = [];
    this.cover = [];
    this.craters = [];
    this.explosives = [];
    this.terrainMesh = null;
    this.groundDetail = null;
    this.pointLightCount = 0;
    this.bunkerComplexGroup = null;
    this.bunkerCenter = new THREE.Vector3(0, 2, -80);
  }

  clear() {
    if (this.terrainMesh) {
      this.terrainMesh.geometry.dispose();
      this.terrainMesh.material.dispose();
      this.terrainMesh = null;
    }
    this.mapGroup.traverse(o => { if(o.isInstancedMesh) o.dispose(); });
    this.approachGround?.geometry.dispose();
    this.approachWalls?.geometry.dispose();
    this.approachWalls?.material.dispose();
    this.millSails=null;
    this.mapGroup.clear();
    this.interactables.length = 0;
    this.shootingTargets.length = 0;
    this.fireColumns.length = 0;
    this.searchlights.length = 0;
    this.finalWave.length = 0;
    this.cover.length = 0;
    this.craters.length = 0;
    this.explosives.length = 0;
    this.pointLightCount = 0;
    this.bunkerComplexGroup = null;
  }

  getTerrainHeight(x, z) {
    if (z <= 136 || !this.currentChapter) return this._chapterHeight(x,z);
    if (z >= 152) return approachHeight(x,z,this.currentChapter.mapSize/2);
    return THREE.MathUtils.lerp(this._chapterHeight(x,136),approachHeight(x,z,this.currentChapter.mapSize/2),THREE.MathUtils.smoothstep(z,136,152));
  }

  _chapterHeight(x, z) {
    const ch = this.currentChapter;
    if (!ch) return 0;
    const theme = ch.theme;
    const half = ch.mapSize * 0.5;

    // Gentle perimeter ridge framing the large map
    const edgeDist = Math.max(Math.abs(x), Math.abs(z)) / half;
    const rimLift = edgeDist > 0.78 ? Math.pow((edgeDist - 0.78) / 0.22, 2) * 14.0 : 0;

    if (theme === 'poligon' || theme === 'airfield' || theme === 'railway_depot') {
      // Flat central compound/runway/railyard, rolling outer hills
      const centerFlat = Math.max(Math.abs(x) / 95, Math.abs(z) / 135);
      if (centerFlat < 1.0) return 0;
      const blend = Math.min(1, (centerFlat - 1.0) * 1.5);
      const hills = (Math.sin(x * 0.035) * Math.cos(z * 0.035) + 1) * 2.4;
      return hills * blend + rimLift;
    }

    if (theme === 'shtayner_bunker') {
      // Flat fortress approach & subterranean bunker floor slab
      if (Math.abs(x) < 75 && z > -130 && z < 130) return 0;
      return (Math.sin(x * 0.04) * Math.cos(z * 0.04) + 1) * 2.2 + rimLift;
    }

    if (theme === 'river_bridge') {
      // Bridge deck road corridor is level across river when on bridge
      if (Math.abs(z) < 26) {
        if (Math.abs(x) <= 6.8) return 0.15; // Bridge deck height!
        const bankT = Math.min(1, (26 - Math.abs(z)) / 10);
        return -3.6 * bankT;
      }
      return Math.sin(x * 0.03) * Math.cos(z * 0.03) * 1.4 + rimLift;
    }

    if (theme === 'dockyard') {
      // Concrete harbor quay on z > -68, dropping into North Sea harbor on z < -68
      if (z < -68) return -3.5;
      if (Math.abs(x) < 130 && z < 130) return 0;
      return rimLift * 0.6;
    }

    if (theme === 'artillery_hill') {
      // Gradual combat slope climbing toward Ridge 240 at z = -110
      const climb = THREE.MathUtils.clamp((95 - z) / 205, 0, 1);
      const hill = climb * 15.5 + Math.sin(x * 0.04) * 1.2 * (1 - Math.exp(-Math.abs(x) * 0.04));
      return hill + rimLift * 0.5 + this._craterHeight(x, z);
    }

    if (theme === 'trenches') {
      if (this.terrainMesh) {
        const { widthSegments: segments } = this.terrainGrid.parameters;
        const vertices = this.terrainGrid.attributes.position;
        const gx = THREE.MathUtils.clamp((x + half) * segments / ch.mapSize, 0, segments);
        const gz = THREE.MathUtils.clamp((z + half) * segments / ch.mapSize, 0, segments);
        const ix = Math.min(segments - 1, Math.floor(gx));
        const iz = Math.min(segments - 1, Math.floor(gz));
        const u = gx - ix, v = gz - iz;
        const i = iz * (segments + 1) + ix;
        const a = vertices.getY(i), b = vertices.getY(i + 1);
        const c = vertices.getY(i + segments + 1), d = vertices.getY(i + segments + 2);
        return u + v <= 1 ? a + (b - a) * u + (c - a) * v
          : d + (c - d) * (1 - u) + (b - d) * (1 - v);
      }
      const distance = this._trenchDistance(x, z);
      const cut = THREE.MathUtils.smoothstep(distance, 1.08, 2.55);
      const shoulder = THREE.MathUtils.smoothstep(distance, 2.25, 2.95) *
        (1 - THREE.MathUtils.smoothstep(distance, 2.95, 4.15));
      const ground = Math.sin(x * 0.04) * Math.cos(z * 0.04) * 0.8 + rimLift;
      return THREE.MathUtils.lerp(-1.52, ground + this._craterHeight(x, z), cut) + shoulder * 0.42;
    }

    // Default frontline hills & subtle shell craters (city_snow, tank_ambush, moonlit_forest, frozen_village, fortress_breach)
    const centerFlatten = Math.min(1, Math.hypot(x, z) / 28);
    const wave =
      (Math.sin(x * 0.028) * Math.cos(z * 0.031) * 1.8 +
        Math.sin(x * 0.07 + z * 0.06) * 0.55) *
      centerFlatten;

    return wave + rimLift + this._craterHeight(x, z);
  }

  _trenchDistance(x, z) {
    const zigzag = Math.sin(x * 0.18) * 3;
    const across = Math.min(Math.abs(z - zigzag - 65), Math.abs(z - zigzag - 10), Math.abs(z - zigzag + 45));
    const cross = Math.hypot(across, Math.max(0, Math.abs(x) - 74));
    const connector = Math.hypot(Math.abs(x - Math.sin(z * 0.12) * 5), Math.max(0, -55 - z, z - 75));
    return Math.min(cross, connector);
  }

  _craterHeight(x, z) {
    let craterDelta = 0;
    for (let i = 0; i < this.craters.length; i++) {
      const cr = this.craters[i];
      const dx = x - cr.x;
      const dz = z - cr.z;
      const d2 = dx * dx + dz * dz;
      const outerR = cr.r * 1.38;
      if (d2 < outerR * outerR) {
        const d = Math.sqrt(d2) / cr.r;
        if (d < 1.0) {
          craterDelta -= (1 - d * d) * cr.depth;
        } else {
          const rimT = (d - 1.0) / 0.38;
          craterDelta += Math.sin(rimT * Math.PI) * cr.depth * 0.28;
        }
      }
    }
    return craterDelta;
  }

  buildChapter(chapter) {
    this.clear();
    this.wasm.clearWorld();
    this.vehicles.clear();
    this.soldiers.clear();
    this.currentChapter = chapter;

    const rand = pseudoRand(chapter.id * 7919);
    const size = chapter.mapSize;
    const half = size * 0.5;

    // Generate deterministic shell craters for combat chapters (Ch.02-Ch.13)
    if (chapter.id > 1 && chapter.theme !== 'river_bridge' && chapter.theme !== 'dockyard') {
      const craterCount = chapter.theme === 'trenches' || chapter.theme === 'artillery_hill' ? 18 : 11;
      for (let i = 0; i < craterCount; i++) {
        const cx = (rand() - 0.5) * 115;
        const cz = (rand() - 0.5) * 145;
        if (Math.abs(cx) < 11) continue; // Keep central tank-track road passable
        this.craters.push({ x: cx, z: cz, r: 3.4 + rand() * 3.8, depth: 0.75 + rand() * 0.75 });
      }
    }

    // 1. Build Low-Poly Flat-Shaded Terrain Mesh with crisp matte vertex colors
    this._buildLowPolyTerrain(chapter, pseudoRand(chapter.id * 5717));
    // Keep the chapter's existing prop and encounter placements when terrain resolution changes.
    const previousSegments = Math.round(size / 5.5);
    for (let i = 0; i < (previousSegments + 1) ** 2; i++) rand();

    // 2. Map Perimeter Invisible Bounds so player stays inside the 320m–450m sector
    const wallB = half - 8;
    const north = half + EXTRA_LENGTH;
    this.wasm.addCollider(-half, -10, -half, -wallB, 40, north, { type: 'border' });
    this.wasm.addCollider(wallB, -10, -half, half, 40, north, { type: 'border' });
    this.wasm.addCollider(-half, -10, -half, half, 40, -wallB, { type: 'border' });
    this.wasm.addCollider(-half, -10, north - 8, half, 40, north, { type: 'border' });

    // 3. Build Chapter-Specific Architecture, GLB Landmarks, Bunkers, Vehicles & Objectives
    this.kitBatches = new Map();
    const result = this._populateChapterWorld(chapter, rand);
    buildApproach(this, chapter);
    // 4. Dense BattleBit / Synty POLYGON War Blender ww2_kit Integration (100% InstancedMesh + Hero Landmarks!)
    this._populateWW2KitBattlefield(chapter, pseudoRand(chapter.id * 9137));
    for (const [key,batch] of this.kitBatches) this.placeInstancedKit(key,batch);
    this.kitBatches.clear();
    if (chapter.id > 1 && this.finalWave.length) {
      const post = this.finalWave[0];
      this.placeProp('map_jerrycan', post.x + 2.4, post.z + 0.8, 0.28);
      this.placeProp('map_old_ammo_case', post.x + 3.5, post.z + 1.1, -0.2);
    }
    if (!localStorage.getItem('waleron_intel_' + chapter.id)) {
      const folder = new THREE.Group();
      const cover = new THREE.Mesh(new THREE.BoxGeometry(0.46,0.07,0.34),
        new THREE.MeshStandardMaterial({color:0xaf8752,roughness:0.95}));
      const label = new THREE.Mesh(new THREE.BoxGeometry(0.24,0.01,0.095),
        new THREE.MeshStandardMaterial({color:0xe2d5b4}));
      label.position.set(-0.04,0.04,-0.07);
      folder.add(cover,label);
      const x = (chapter.id % 2 ? -1 : 1) * (9 + chapter.id % 5);
      const z = result.playerSpawn.z - 16 - chapter.id % 4 * 4;
      const safe = this.wasm.resolveEntityMovement(x,this.getTerrainHeight(x,z),z,0.8,1.8);
      folder.position.set(safe.x,this.getTerrainHeight(safe.x,safe.z)+0.09,safe.z);
      folder.rotation.y = chapter.id * 0.71;
      this.mapGroup.add(folder);
      this.interactables.push({type:'intel',mesh:folder,pos:folder.position,radius:2.8,used:false});
    }

    return result;
  }

  _buildLowPolyTerrain(chapter, rand) {
    const size = chapter.mapSize;
    const segs = Math.round(size / (chapter.theme === 'trenches' ? 0.95 : 2.6));
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);

    // Grounded 1940s WWII Matte Palettes (olive drab #4f5b33, muddy soil #4c3d2d, concrete #6a6f6b, pine #2c3e26)
    const palettes = {
      snow: { base: new THREE.Color(0xdce4eb), road: new THREE.Color(0x5b5d5e), mud: new THREE.Color(0x70624c), high: new THREE.Color(0xe6edf2) },
      mud: { base: new THREE.Color(0x556633), road: new THREE.Color(0x70624c), mud: new THREE.Color(0x4d3b2b), high: new THREE.Color(0x636b43) },
      steppe: { base: new THREE.Color(0x5a613b), road: new THREE.Color(0x70624c), mud: new THREE.Color(0x3f3224), high: new THREE.Color(0x74764c) },
      forest: { base: new THREE.Color(0x2c3e26), road: new THREE.Color(0x70624c), mud: new THREE.Color(0x352a1e), high: new THREE.Color(0x3f5234) },
      concrete: { base: new THREE.Color(0x556633), road: new THREE.Color(0x737874), mud: new THREE.Color(0x70624c), high: new THREE.Color(0x626b49) },
    };

    let pal = palettes.steppe;
    if (chapter.weather === 'snow') pal = palettes.snow;
    else if (chapter.theme === 'trenches' || chapter.theme === 'artillery_hill') pal = palettes.mud;
    else if (chapter.theme === 'moonlit_forest') pal = palettes.forest;
    else if (['poligon', 'airfield', 'dockyard', 'railway_depot', 'shtayner_bunker'].includes(chapter.theme)) {
      pal = palettes.concrete;
    }

    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      const vy = this.getTerrainHeight(vx, vz);
      pos.setY(i, vy);

      // Tank-track dirt corridor & grass-to-mud vertex blending
      const trackDist = Math.min(Math.abs(vx - 3.0), Math.abs(vx + 3.0));
      const onTankTrack = trackDist < 1.85 && Math.abs(vz) < 135;
      const onRoad = Math.abs(vx) < 6.8 || (chapter.theme === 'airfield' && Math.abs(vx) < 16 && Math.abs(vz) < 145);

      // Check if inside a shell crater for charred/muddy bowl tint
      let inCrater = false;
      for (let k = 0; k < this.craters.length; k++) {
        const cr = this.craters[k];
        const dx = vx - cr.x, dz = vz - cr.z;
        if (dx * dx + dz * dz < cr.r * cr.r * 1.15) { inCrater = true; break; }
      }

      const trenchDistance = chapter.theme === 'trenches' ? this._trenchDistance(vx, vz) : Infinity;
      if (trenchDistance < 2.7) {
        c.copy(pal.mud).lerp(pal.road, THREE.MathUtils.smoothstep(trenchDistance, 1.1, 2.7) * 0.65);
      } else if (inCrater || vy < -0.55) {
        c.copy(pal.mud).multiplyScalar(inCrater ? 0.78 : 0.88);
      } else if (onTankTrack) {
        c.copy(pal.mud).lerp(pal.road, 0.35);
      } else if (onRoad) {
        c.copy(pal.road);
      } else if (vy > 3.6) {
        c.copy(pal.base).lerp(pal.high, THREE.MathUtils.clamp((vy - 3.6) / 6.0, 0, 1));
      } else {
        const mudPatch = (Math.sin(vx * 0.085) * Math.cos(vz * 0.075) + 1) * 0.5;
        c.copy(pal.base).lerp(pal.mud, mudPatch * 0.38);
      }
      // Subtle low-poly facet tint variation
      const mottling = Math.sin(vx * 0.79 + vz * 0.43) * Math.cos(vz * 1.14 - vx * 0.34);
      c.multiplyScalar(1 + mottling * (onRoad ? 0.07 : 0.15));
      const jitter = (rand() - 0.5) * 0.033;
      colors[i * 3 + 0] = THREE.MathUtils.clamp(c.r + jitter, 0, 1);
      colors[i * 3 + 1] = THREE.MathUtils.clamp(c.g + jitter, 0, 1);
      colors[i * 3 + 2] = THREE.MathUtils.clamp(c.b + jitter, 0, 1);
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.terrainGrid = geo;
    const facets = geo.toNonIndexed();
    const tint = facets.attributes.color;
    for (let i = 0; i < tint.count; i += 3) {
      const shade = 1 + (rand()-0.5)*0.07;
      const r = (tint.getX(i)+tint.getX(i+1)+tint.getX(i+2))*shade/3;
      const g = (tint.getY(i)+tint.getY(i+1)+tint.getY(i+2))*shade/3;
      const b = (tint.getZ(i)+tint.getZ(i+1)+tint.getZ(i+2))*shade/3;
      for (let k=0;k<3;k++) tint.setXYZ(i+k,r,g,b);
    }
    facets.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,

      flatShading: true,
      roughness: chapter.weather === 'rain' ? 0.76 : 0.95,
      metalness: 0,
    });
    const terrain = new THREE.Mesh(facets, mat);
    terrain.receiveShadow = true;
    this.terrainMesh = terrain;
    this.mapGroup.add(terrain);

    // Water plane for River Bridge (Ch.04) and Naval Dockyard (Ch.10)
    if (chapter.theme === 'river_bridge' || chapter.theme === 'dockyard') {
      const waterW = size;
      const waterD = chapter.theme === 'river_bridge' ? 50 : 190;
      const waterGeo = new THREE.PlaneGeometry(waterW, waterD, 36, 16);
      waterGeo.rotateX(-Math.PI / 2);
      const wPos = waterGeo.attributes.position;
      for (let i = 0; i < wPos.count; i++) {
        wPos.setY(i, (rand() - 0.5) * 0.22);
      }
      const waves = waterGeo.toNonIndexed();
      waves.computeVertexNormals();
      const waterMat = new THREE.MeshStandardMaterial({
        color: 0x356584,
        roughness: 0.42,
        metalness: 0.18,
        flatShading: true,
      });
      const water = new THREE.Mesh(waves, waterMat);
      water.position.set(0, -1.45, chapter.theme === 'river_bridge' ? 0 : -155);
      this.mapGroup.add(water);
    }

    this._buildHorizonAndSurfaceDetail(chapter, rand);
  }

  _buildHorizonAndSurfaceDetail(chapter, rand) {
    const half = chapter.mapSize * 0.5;
    const isSnow = chapter.weather === 'snow';
    const isNight = chapter.id === 6 || chapter.id === 13;
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();

    // 1. Distant Low-Poly Mountain / Ridge Silhouette Ring (1 draw call — eliminates flat empty horizon!)
    const peakCount = 34;
    const peakGeo = new THREE.ConeGeometry(1, 1, 5);
    const peakMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.96,
      metalness: 0.0,
      flatShading: true,
    });
    const peaks = new THREE.InstancedMesh(peakGeo, peakMat, peakCount);
    for (let i = 0; i < peakCount; i++) {
      const a = (i / peakCount) * Math.PI * 2 + (rand() - 0.5) * 0.08;
      // Leave harbor sea open on north edge of Dockyard chapter
      if (chapter.theme === 'dockyard' && Math.cos(a) < -0.35) {
        dummy.position.set(0, -100, 0);
        dummy.scale.setScalar(0.01);
      } else {
        // Project onto the full rectangular perimeter, including the approach.
        const dx = Math.sin(a), dz = Math.cos(a);
        const centerZ = EXTRA_LENGTH / 2;
        const dist = Math.min((half + 128) / Math.abs(dx),
          (half + centerZ + 128) / Math.abs(dz)) + rand() * 36;
        const h = 34 + rand() * 48;
        const w = 44 + rand() * 46;
        dummy.position.set(dx * dist, h * 0.36 - 4, centerZ + dz * dist);
        dummy.rotation.set(0, rand() * Math.PI * 2, (rand() - 0.5) * 0.08);
        dummy.scale.set(w, h, w * (0.75 + rand() * 0.45));
      }
      dummy.updateMatrix();
      peaks.setMatrixAt(i, dummy.matrix);
      col.setHex(isSnow ? 0xaab7c4 : isNight ? 0x273242 : 0x4c5649).multiplyScalar(0.86 + rand() * 0.28);
      peaks.setColorAt(i, col);
    }
    peaks.instanceMatrix.needsUpdate = true;
    if (peaks.instanceColor) peaks.instanceColor.needsUpdate = true;
    peaks.name = 'horizonPeaks';
    this.mapGroup.add(peaks);

    // 2. Instanced Low-Poly Grass Tufts & Scrub Bushes (1 draw call — crisp ground texture!)
    const grassCount = 240;
    const grassGeo = new THREE.ConeGeometry(0.32, 0.72, 4);
    grassGeo.translate(0, 0.32, 0);
    const grassMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.94,
      metalness: 0.0,
      flatShading: true,
    });
    const grass = new THREE.InstancedMesh(grassGeo, grassMat, grassCount);
    const grassHexA = isSnow ? 0x8d9a8c : chapter.theme === 'moonlit_forest' ? 0x2a3d24 : 0x4b5c2c;
    const grassHexB = isSnow ? 0xb7c2be : 0x676b3b;
    for (let i = 0; i < grassCount; i++) {
      let gx = (rand() - 0.5) * (chapter.mapSize - 24);
      let gz = (rand() - 0.5) * (chapter.mapSize - 24);
      if (Math.abs(gx) < 8.5) gx += gx >= 0 ? 9.5 : -9.5; // Keep main road clear
      const gy = this.getTerrainHeight(gx, gz);
      if (gy < -1.1) {
        dummy.position.set(0, -100, 0);
        dummy.scale.setScalar(0.01);
      } else {
        dummy.position.set(gx, gy - 0.04, gz);
        dummy.rotation.set((rand() - 0.5) * 0.22, rand() * Math.PI * 2, (rand() - 0.5) * 0.22);
        const s = 0.75 + rand() * 1.15;
        dummy.scale.set(s * (0.9 + rand() * 0.5), s * (0.7 + rand() * 0.7), s * (0.9 + rand() * 0.5));
      }
      dummy.updateMatrix();
      grass.setMatrixAt(i, dummy.matrix);
      col.setHex(i % 3 === 0 ? grassHexB : grassHexA).multiplyScalar(0.85 + rand() * 0.3);
      grass.setColorAt(i, col);
    }
    grass.instanceMatrix.needsUpdate = true;
    if (grass.instanceColor) grass.instanceColor.needsUpdate = true;
    grass.receiveShadow = true;
    this.mapGroup.add(grass);

    // 3. Instanced Low-Poly Battlefield Rubble, Stones & Debris Chunks (1 draw call!)
    const rubbleCount = 110;
    const rubbleGeo = new THREE.DodecahedronGeometry(0.42, 0);
    const rubbleMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.95,
      metalness: 0.04,
      flatShading: true,
    });
    const rubble = new THREE.InstancedMesh(rubbleGeo, rubbleMat, rubbleCount);
    for (let i = 0; i < rubbleCount; i++) {
      const rx = (rand() - 0.5) * (chapter.mapSize - 28);
      const rz = (rand() - 0.5) * (chapter.mapSize - 28);
      const ry = this.getTerrainHeight(rx, rz);
      if (ry < -1.0 || Math.abs(rx) < 5.5) {
        dummy.position.set(0, -100, 0);
        dummy.scale.setScalar(0.01);
      } else {
        const sx = 0.55 + rand() * 1.1;
        const sy = 0.32 + rand() * 0.55;
        const sz = 0.55 + rand() * 1.1;
        dummy.position.set(rx, ry + sy * 0.12, rz);
        dummy.rotation.set(rand() * 2, rand() * 6, rand() * 2);
        dummy.scale.set(sx, sy, sz);
      }
      dummy.updateMatrix();
      rubble.setMatrixAt(i, dummy.matrix);
      col.setHex(isSnow ? 0x7c838a : i % 3 === 0 ? 0x5d5347 : 0x676a66).multiplyScalar(0.82 + rand() * 0.32);
      rubble.setColorAt(i, col);
    }
    rubble.instanceMatrix.needsUpdate = true;
    if (rubble.instanceColor) rubble.instanceColor.needsUpdate = true;
    rubble.receiveShadow = true;
    this.mapGroup.add(rubble);
  }

  placeProp(assetKey, x, z, rotY = 0, { yOffset = 0, scaleMult = 1.0, solidOverride = null, meta = null } = {}) {
    if (assetKey === 'map_tree') assetKey = 'kit_pine_tree_ww2';
    if (assetKey === 'map_rocks') assetKey = 'kit_rock_cluster';
    if (assetKey.startsWith('kit_')) {
      if (!this.kitBatches.has(assetKey)) this.kitBatches.set(assetKey,[]);
      const placement={x,z,y:this.getTerrainHeight(x,z)+yOffset-.1,rotY,scale:scaleMult};
      this.kitBatches.get(assetKey).push(placement);
      return placement;
    }
    const cloned = this.assetManager.cloneAsset(assetKey);
    if (!cloned) return null;

    // Keep all buildings, bunkers, houses, towers & tents strictly upright and embedded into sloped hillsides!
    const isBuilding = /bunker|house|bldg|buildings|farm|radar|schilderhaus|tent|city_scene/i.test(assetKey);
    let baseY = this.getTerrainHeight(x, z);
    if (isBuilding && yOffset === 0) {
      const r = assetKey.includes('carentan') || assetKey.includes('city') ? 6.0 : 3.2;
      baseY = Math.min(
        baseY,
        this.getTerrainHeight(x - r, z - r),
        this.getTerrainHeight(x + r, z - r),
        this.getTerrainHeight(x - r, z + r),
        this.getTerrainHeight(x + r, z + r)
      ) - 0.18;
    }

    const y = baseY + yOffset;
    const obj = cloned.object;
    if (scaleMult !== 1.0) obj.scale.multiplyScalar(scaleMult);
    obj.position.set(x, y, z);
    // STRICTLY UPRIGHT: rotation.x = 0 and rotation.z = 0 ALWAYS!
    obj.rotation.set(0, rotY, 0);
    this.mapGroup.add(obj);

    const isSolid = solidOverride !== null ? solidOverride : Boolean(cloned.spec.solid);
    const explosive = ['map_jerrycan','map_gas_canister','map_old_ammo_case'].includes(assetKey);
    if (explosive && assetKey !== 'map_old_ammo_case') {
      obj.traverse(part => {
        if (!part.isMesh) return;
        const tint = mat => {
          const painted = mat.clone();
          painted.color?.setHex(0xc05440);
          return painted;
        };
        part.material = Array.isArray(part.material) ? part.material.map(tint) : tint(part.material);
      });
    }
    if (isSolid || explosive) {
      obj.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(obj);
      const shrink = cloned.spec.colliderScaleXZ || 0.92;
      const cx = (box.min.x + box.max.x) * 0.5;
      const cz = (box.min.z + box.max.z) * 0.5;
      const hx = (box.max.x - box.min.x) * 0.5 * shrink;
      const hz = (box.max.z - box.min.z) * 0.5 * shrink;

      const hit = explosive ? {type:'explosive',mesh:obj,materialType:'metal'} : meta;
      const collider = this.wasm.addCollider(
        cx - hx,
        box.min.y,
        cz - hz,
        cx + hx,
        box.max.y,
        cz + hz,
        hit || { type: 'prop', assetKey, materialType: cloned.spec.materialType || 'stone' },
        1.0
      );
      if (!explosive && /crate|wooden_box|plank_wall/.test(assetKey)) this.cover.push({mesh:obj,pos:obj.position,collider});
      if (explosive) { hit.collider = collider; this.explosives.push(hit); }
    }
    // Automatically register mountable Heavy MGs & Field Artillery cannons for Battlefield-style [E] Mounting!
    if(/crate|ammo_case/.test(assetKey))groundShadow(obj,cloned.dimensions.x,cloned.dimensions.z);
    if (cloned.spec.mountable) {
      this.vehicles.registerEmplacement({
        assetKey,
        mesh: obj,
        x,
        y,
        z,
        mountType: cloned.spec.mountable,
      });
    }
    // Automatically mount sweeping volumetric searchlights on field bunkers (max 3 per map for crisp 60 FPS!)
    if (assetKey === 'map_field_bunker' && this.searchlights.length < 3) {
      const sl = createBunkerSearchlightRig(x, y + 3.25, z);
      this.mapGroup.add(sl.rig);
      this.searchlights.push(sl);
    }
    return obj;
  }

  spawnDroppedLoot(weaponId, pos, withGrenade = false) {
    const def = WEAPON_CATALOG[weaponId];
    if (!def) return;
    const y = this.getTerrainHeight(pos.x, pos.z);
    const group = new THREE.Group();
    // Sit naturally flat on the ground (ZERO arcade glow rings or floating beams!)
    group.position.set(pos.x, y + 0.055, pos.z);

    const cloned = this.assetManager.cloneAsset(def.assetKey);
    if (cloned) {
      const gun = cloned.object;
      gun.rotation.set(0, Math.random() * Math.PI * 2, Math.PI * 0.5);
      group.add(gun);
    }

    this.mapGroup.add(group);
    this.interactables.push({
      type: 'dropped_loot',
      weaponId,
      withGrenade,
      requireLook: true,
      extraLabel: withGrenade ? `${def.name} + F-1` : def.name,
      pos: new THREE.Vector3(pos.x, y + 0.15, pos.z),
      radius: 2.7,
      mesh: group,
    });
  }

  addWarmLantern(x, y, z, color = 0xffb662, intensity = 3.2, distance = 22) {
    const bulb = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.16, 0),
      new THREE.MeshBasicMaterial({ color })
    );
    bulb.position.set(x, y, z);
    this.mapGroup.add(bulb);

    // Soft additive warm glow halo (zero PBR fragment shader cost!)
    const halo = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.42, 0),
      new THREE.MeshBasicMaterial({
        color, transparent: true, opacity: 0.24, blending: THREE.AdditiveBlending, depthWrite: false,
      })
    );
    halo.position.set(x, y, z);
    this.mapGroup.add(halo);

    // Cap real PBR PointLights to 2 per map so GPU fragment shaders stay locked at 55-60 FPS!
    if (this.pointLightCount < 2) {
      this.pointLightCount++;
      const light = new THREE.PointLight(color, intensity, distance, 1.4);
      light.position.set(x, y - 0.1, z);
      this.mapGroup.add(light);
    }
  }

  // Fortified Sandbag Machine-Gun Nest with Continuous-Fire Gunner & Solid Sandbag Cover!
  addFortifiedMGNest(x, z, rotY = 0, spawnAxisGunner = true) {
    const y = this.getTerrainHeight(x, z);
    const nest = new THREE.Group();
    nest.position.set(x, y, z);
    nest.rotation.set(0, rotY, 0);

    const bagMat = new THREE.MeshStandardMaterial({ color: 0x968464, roughness: 0.92, metalness: 0.05, flatShading: true });
    const timberMat = new THREE.MeshStandardMaterial({ color: 0x4c3a28, roughness: 0.92, flatShading: true });

    // Curved 2-tier crescent sandbag wall protecting the MG mount
    for (let seg = -2; seg <= 2; seg++) {
      const ang = seg * 0.42;
      const bx = Math.sin(ang) * 1.65;
      const bz = Math.cos(ang) * 1.45;
      for (let tier = 0; tier < 3; tier++) {
        // Leave firing embrasure notch at center top tier
        if (seg === 0 && tier === 2) continue;
        const bag = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.34, 0.48), bagMat);
        bag.position.set(bx, 0.17 + tier * 0.33, bz);
        bag.rotation.y = ang;
        bag.castShadow = true;
        bag.receiveShadow = true;
        nest.add(bag);
      }
    }
    // Firing platform duckboard
    const deck = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.10, 2.2), timberMat);
    deck.position.set(0, 0.05, -0.2);
    nest.add(deck);
    this.mapGroup.add(nest);

    // Solid sandbag parapet collider (blocks bullets below chest height!)
    const parapet = this.wasm.addCollider(x - 1.75, y, z - 1.55, x + 1.75, y + 0.92, z + 1.55, {
      type: 'mg_sandbags',
      materialType: 'dirt',
    });

    this.cover.push({mesh:nest,pos:nest.position,collider:parapet});

    // Mount Heavy Browning/MG emplacement inside nest
    this.placeProp('map_m1919_browning', x, z + Math.cos(rotY) * 0.35, rotY, { yOffset: 0.85, solidOverride: false });
    this.placeProp('map_old_ammo_case', x - 0.85, z - 0.35, rotY + 0.3, { solidOverride: false });

    if (spawnAxisGunner && this.soldiers) {
      const gx = x - Math.sin(rotY) * 1.15;
      const gz = z - Math.cos(rotY) * 1.15;
      this.finalWave.push({x:gx,z:gz,classIndex:3,hpOverride:115,
        emplacement:this.vehicles.emplacements[this.vehicles.emplacements.length-1],
        getTerrainHeight:(px,pz)=>this.getTerrainHeight(px,pz)});

    }
  }

  // Player-Driven Tactical Mission Objective Station (Hold [E]/[F] to Plant Charges / Capture HQ / Sabotage!)
  addMissionObjectiveStation(x, z, actionKind = 'sabotage', customLabels = null) {
    // Skip duplicate if chapter already placed a custom mission_action / plant_bunker_bomb
    for (const it of this.interactables) {
      if (it.type === 'mission_action' || it.type === 'plant_bunker_bomb') {
        it.requireHold = true;
        if (customLabels) it.customLabels = customLabels;
        it.actionKind = actionKind;
        return;
      }
    }

    const y = this.getTerrainHeight(x, z);
    const station = new THREE.Group();
    station.position.set(x, y, z);

    const crateMat = new THREE.MeshStandardMaterial({ color: 0x556633, roughness: 0.88, flatShading: true });
    const packMat = new THREE.MeshStandardMaterial({ color: 0x8c3b2b, roughness: 0.82, flatShading: true });
    const brassMat = new THREE.MeshBasicMaterial({ color: 0xf0c568 });

    const crate = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.82, 0.9), crateMat);
    crate.position.y = 0.41;
    crate.castShadow = true;
    station.add(crate);

    const satchel = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.34), packMat);
    satchel.position.set(0, 0.94, 0);
    station.add(satchel);

    const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), brassMat);
    beacon.position.set(0, 1.38, 0);
    station.add(beacon);

    this.mapGroup.add(station);
    this.wasm.addCollider(x - 0.72, y, z - 0.48, x + 0.72, y + 0.85, z + 0.48, { type: 'objective_crate', materialType: 'wood' });

    this.interactables.push({
      type: 'mission_action',
      actionKind,
      requireHold: true,
      customLabels,
      beaconMesh: beacon,
      pos: new THREE.Vector3(x, y + 1.0, z),
      radius: 4.6,
    });
  }

  addBattlefieldFire(x, z) {
    const y = this.getTerrainHeight(x, z);
    // Charred rubble ring + glowing low-poly coal bed + warm flickering PointLight
    const rubbleMat = new THREE.MeshStandardMaterial({ color: 0x2a241f, roughness: 0.95, flatShading: true });
    const emberCoreMat = new THREE.MeshStandardMaterial({
      color: 0xff7b1c, emissive: 0xff5a00, emissiveIntensity: 2.2, roughness: 0.7, flatShading: true,
    });
    const pit = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 0), rubbleMat);
    pit.scale.set(1.3, 0.35, 1.3);
    pit.position.set(x, y + 0.14, z);
    this.mapGroup.add(pit);

    const flame = new THREE.Mesh(new THREE.IcosahedronGeometry(0.48, 0), emberCoreMat);
    flame.position.set(x, y + 0.38, z);
    this.mapGroup.add(flame);

    this.addWarmLantern(x, y + 1.45, z, 0xff8229, 3.2, 22);
    this.fireColumns.push(new THREE.Vector3(x, y + 0.45, z));
  }

  addWeaponPickupStation(weaponId, x, z) {
    const def = WEAPON_CATALOG[weaponId];
    if (!def) return;
    const y = this.getTerrainHeight(x, z);

    // Olive wooden tactical crate table
    const stand = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.88, 0.85),
      new THREE.MeshStandardMaterial({ color: 0x4f593f, roughness: 0.88, flatShading: true })
    );
    stand.position.set(x, y + 0.44, z);
    stand.castShadow = true;
    stand.receiveShadow = true;
    this.mapGroup.add(stand);

    this.wasm.addCollider(x - 0.75, y, z - 0.42, x + 0.75, y + 0.88, z + 0.42, { type: 'table' });

    const cloned = this.assetManager.cloneAsset(def.assetKey);
    if (cloned) {
      const gun = cloned.object;
      gun.position.set(x, y + 1.06, z);
      gun.rotation.y = Math.PI * 0.5;
      this.mapGroup.add(gun);
    }

    this.interactables.push({
      type: 'weapon_pickup',
      weaponId,
      extraLabel: def.name,
      pos: new THREE.Vector3(x, y + 1.0, z),
      radius: 2.6,
    });
  }

  addAmmoResupplyCrate(x, z) {
    this.placeProp('map_weapon_crate', x, z, 0.2);
    const y = this.getTerrainHeight(x, z);
    this.interactables.push({
      type: 'ammo_supply',
      pos: new THREE.Vector3(x, y + 0.8, z),
      radius: 3.0,
    });
  }

  _addShootingTarget(x, z) {
    const y = this.getTerrainHeight(x, z);
    const post = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 1.1, 0.14),
      new THREE.MeshStandardMaterial({ color: 0x5c4630, roughness: 0.9, flatShading: true })
    );
    post.position.set(x, y + 0.55, z);
    this.mapGroup.add(post);

    const pivot = new THREE.Group();
    pivot.position.set(x, y + 0.9, z);
    this.mapGroup.add(pivot);

    const board = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 1.05, 0.1),
      new THREE.MeshStandardMaterial({ color: 0xd9483b, roughness: 0.75, flatShading: true })
    );
    board.position.y = 0.52;
    board.castShadow = true;
    pivot.add(board);

    const bullseye = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.28, 0.12),
      new THREE.MeshStandardMaterial({ color: 0xf4f6f0, roughness: 0.7, flatShading: true })
    );
    bullseye.position.y = 0.62;
    pivot.add(bullseye);

    const targetObj = {
      pivot,
      down: false,
      resetTimer: 0,
      colliderIndex: -1,
    };

    targetObj.colliderIndex = this.wasm.addCollider(
      x - 0.42,
      y + 0.85,
      z - 0.2,
      x + 0.42,
      y + 2.02,
      z + 0.2,
      { type: 'shooting_target', targetObj },
      1.0
    );
    this.shootingTargets.push(targetObj);
  }

  hitShootingTarget(targetObj) {
    if (!targetObj || targetObj.down) return false;
    targetObj.down = true;
    targetObj.resetTimer = 3.5;
    targetObj.pivot.rotation.x = -Math.PI * 0.48;
    this.wasm.setColliderActive(targetObj.colliderIndex, false);
    return true;
  }

  updateDynamicProps(dt, player) {
    if(this.millSails){
      const {mesh,transform}=this.millSails;
      transform.rotation.z+=dt*.31;
      transform.updateMatrix();
      mesh.setMatrixAt(0,transform.matrix);
      mesh.instanceMatrix.needsUpdate=true;
    }
    for (let i = 0; i < this.shootingTargets.length; i++) {
      const t = this.shootingTargets[i];
      if (t.down) {
        t.resetTimer -= dt;
        if (t.resetTimer <= 0) {
          t.down = false;
          t.pivot.rotation.x = 0;
          this.wasm.setColliderActive(t.colliderIndex, true);
        }
      }
    }

    // Occasional crossfire behind the active front, using the existing tracer pool.
    if(player && this.emitTracer && Math.random()<dt*1.65){
      const side=Math.random()<.5?-1:1;
      const z=player.z-65-Math.random()*45;
      if(z>-this.currentChapter.mapSize/2+12){
        this.tracerOrigin ??= new THREE.Vector3();
        this.tracerDirection ??= new THREE.Vector3();
        this.emitTracer(this.tracerOrigin.set(side*16,4+Math.random()*5,z),
          this.tracerDirection.set(-side,-.04,.1).normalize());
      }
    }
    // Animate volumetric sweeping bunker searchlights across the stormy sky
    for (let i = 0; i < this.searchlights.length; i++) {
      const sl = this.searchlights[i];
      sl.phase += dt * sl.speed;
      if (sl.pivots[0]) {
        sl.pivots[0].rotation.z = 0.22 + Math.sin(sl.phase) * 0.42;
        sl.pivots[0].rotation.x = 0.28 + Math.cos(sl.phase * 0.7) * 0.24;
      }
      if (sl.pivots[1]) {
        sl.pivots[1].rotation.z = -0.22 + Math.cos(sl.phase * 0.85) * 0.42;
        sl.pivots[1].rotation.x = 0.24 + Math.sin(sl.phase * 0.65) * 0.24;
      }
    }

    // Spawn rising faceted fire/smoke/ember plumes from persistent battlefield fire pits!
    for (let i = 0; i < this.fireColumns.length; i++) {
      if (Math.random() < dt * 4.5) {
        const fc = this.fireColumns[i];
        if (player && fc.distanceToSquared(player)>165**2) continue;
        if (this.vfx) {
          this.vfx.spawnFirePitPuff(fc);
        } else {
          this.wasm.spawnFxParticle(
            fc.x + (Math.random() - 0.5) * 0.7,
            fc.y + 0.5,
            fc.z + (Math.random() - 0.5) * 0.7,
            (Math.random() - 0.5) * 0.5,
            2.2 + Math.random() * 1.2,
            (Math.random() - 0.5) * 0.5,
            2.6,
            0.75,
            2.0
          );
        }
      }
    }
  }


  _addFrontlineFortifications(ch, rand) {
    if (ch.id === 1 || ch.id === 6) return;
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x3b3f42, roughness: 0.65, metalness: 0.45, flatShading: true });
    const postMat = new THREE.MeshStandardMaterial({ color: 0x4c3c2a, roughness: 0.9, flatShading: true });
    const wireMat = new THREE.MeshStandardMaterial({ color: 0x5c6062, roughness: 0.7, metalness: 0.35, flatShading: true });

    // Place 10 Czech Hedgehogs (anti-tank steel crosses) with exact metal colliders (bullets spark!)
    for (let i = 0; i < 10; i++) {
      const hx = -44 + i * 9.8 + (rand() - 0.5) * 3;
      const hz = 32 - (i % 3) * 38 + (rand() - 0.5) * 8;
      if (Math.abs(hx) < 6 && ch.id === 4) continue;
      const hy = this.getTerrainHeight(hx, hz);
      const grp = new THREE.Group();
      grp.position.set(hx, hy + 0.72, hz);
      grp.rotation.y = rand() * Math.PI;
      for (const rot of [[0.78, 0, 0.78], [-0.78, 0, 0.78], [0, 0.78, -0.78]]) {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.9, 0.16), steelMat);
        beam.rotation.set(rot[0], rot[1], rot[2]);
        beam.castShadow = true;
        grp.add(beam);
      }
      this.mapGroup.add(grp);
      this.wasm.addCollider(hx - 0.85, hy, hz - 0.85, hx + 0.85, hy + 1.45, hz + 0.85, { type: 'hedgehog', materialType: 'metal' });
    }

    // Place 8 Low-Poly Barbed Wire Entanglements along trench/approach flanks
    for (let i = 0; i < 8; i++) {
      const wx = (i % 2 === 0 ? -1 : 1) * (14 + (i % 4) * 10);
      const wz = 60 - i * 18;
      const wy = this.getTerrainHeight(wx, wz);
      const wireGrp = new THREE.Group();
      wireGrp.position.set(wx, wy, wz);
      for (const px of [-2.0, 0, 2.0]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.15, 0.12), postMat);
        post.position.set(px, 0.55, 0);
        wireGrp.add(post);
      }
      for (const cy of [0.35, 0.75]) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.08, 0.18), wireMat);
        bar.position.set(0, cy, 0);
        wireGrp.add(bar);
      }
      this.mapGroup.add(wireGrp);
      this.wasm.addCollider(wx - 2.1, wy, wz - 0.35, wx + 2.1, wy + 1.1, wz + 0.35, { type: 'barbed_wire', materialType: 'metal' });
    }
  }

  // High-performance THREE.InstancedMesh battlefield details:
  // Low-Poly pine trees (#2c3e26), charred dead trees, weathered sandbags (#968464), wooden trench planks & debris!
  _addInstancedBattlefieldDetails(ch, rand) {
    const half = ch.mapSize * 0.44;
    const isSnow = ch.weather === 'snow';
    const dummy = new THREE.Object3D();

    // 1. Instanced Low-Poly Pine Trees (Trunk + 2 Faceted Foliage Cones = 3 draw calls for 68 trees!)
    const pineCount = 68;
    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.28, 2.2, 5);
    const coneLowGeo = new THREE.ConeGeometry(1.75, 4.2, 6);
    const coneTopGeo = new THREE.ConeGeometry(1.22, 3.4, 6);

    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3625, roughness: 0.94, metalness: 0.05, flatShading: true });
    const pineMat = new THREE.MeshStandardMaterial({ color: isSnow ? 0x3b4f3d : 0x2c3e26, roughness: 0.92, metalness: 0.05, flatShading: true });
    const pineTopMat = new THREE.MeshStandardMaterial({ color: isSnow ? 0xcad6df : 0x364d2e, roughness: 0.90, metalness: 0.05, flatShading: true });

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, pineCount);
    const conesLow = new THREE.InstancedMesh(coneLowGeo, pineMat, pineCount);
    const conesTop = new THREE.InstancedMesh(coneTopGeo, pineTopMat, pineCount);
    trunks.castShadow = true;
    conesLow.castShadow = true;
    conesLow.receiveShadow = true;
    conesTop.castShadow = true;

    let pIdx = 0;
    for (let i = 0; i < pineCount; i++) {
      const ang = (i / pineCount) * Math.PI * 2 + (rand() - 0.5) * 0.24;
      const dist = 42 + rand() * (half - 46);
      const x = Math.cos(ang) * dist;
      const z = Math.sin(ang) * dist;
      if (Math.abs(x) < 18 && Math.abs(z) < 130) continue;
      if (ch.theme === 'dockyard' && z < -62) continue;
      if (ch.theme === 'river_bridge' && Math.abs(z) < 28) continue;

      const y = this.getTerrainHeight(x, z);
      const s = 0.85 + rand() * 0.75;
      const ry = rand() * Math.PI * 2;

      dummy.position.set(x, y + 1.0 * s, z);
      dummy.rotation.set(0, ry, 0);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      trunks.setMatrixAt(pIdx, dummy.matrix);

      dummy.position.set(x, y + 3.4 * s, z);
      dummy.updateMatrix();
      conesLow.setMatrixAt(pIdx, dummy.matrix);

      dummy.position.set(x, y + 5.7 * s, z);
      dummy.updateMatrix();
      conesTop.setMatrixAt(pIdx, dummy.matrix);
      pIdx++;
    }
    trunks.count = conesLow.count = conesTop.count = pIdx;
    this.mapGroup.add(trunks, conesLow, conesTop);

    // 2. Instanced Charred Dead Trees (Battle-Scarred Timber!)
    if (ch.id > 1) {
      const deadCount = 24;
      const deadGeo = new THREE.CylinderGeometry(0.10, 0.26, 4.6, 5);
      const deadMat = new THREE.MeshStandardMaterial({ color: 0x2e2620, roughness: 0.95, metalness: 0.05, flatShading: true });
      const deadTrees = new THREE.InstancedMesh(deadGeo, deadMat, deadCount);
      deadTrees.castShadow = true;
      let dIdx = 0;
      for (let i = 0; i < deadCount; i++) {
        const x = (rand() - 0.5) * 130;
        const z = (rand() - 0.5) * 150;
        if (Math.abs(x) < 13) continue;
        if (ch.theme === 'dockyard' && z < -62) continue;
        const y = this.getTerrainHeight(x, z);
        const s = 0.7 + rand() * 0.7;
        dummy.position.set(x, y + 2.1 * s, z);
        dummy.rotation.set((rand() - 0.5) * 0.28, rand() * Math.PI * 2, (rand() - 0.5) * 0.28);
        dummy.scale.setScalar(s);
        dummy.updateMatrix();
        deadTrees.setMatrixAt(dIdx++, dummy.matrix);
      }
      deadTrees.count = dIdx;
      this.mapGroup.add(deadTrees);
    }

    // 3. Instanced Weathered Sandbags (#968464) & Wooden Trench Planks
    const bagCount = ch.id === 1 ? 30 : 72;
    const bagGeo = new THREE.BoxGeometry(0.86, 0.34, 0.44);
    const bagMat = new THREE.MeshStandardMaterial({ color: 0x968464, roughness: 0.93, metalness: 0.05, flatShading: true });
    const bags = new THREE.InstancedMesh(bagGeo, bagMat, bagCount);
    bags.castShadow = true;
    bags.receiveShadow = true;

    let bIdx = 0;
    const clusterCount = Math.floor(bagCount / 6);
    for (let c = 0; c < clusterCount; c++) {
      const cx = (c % 2 === 0 ? -1 : 1) * (10 + (c % 4) * 9);
      const cz = 54 - c * 14;
      if (ch.theme === 'dockyard' && cz < -62) continue;
      if (ch.theme === 'river_bridge' && Math.abs(cz) < 28) continue;
      const cy = this.getTerrainHeight(cx, cz);
      const yaw = (rand() - 0.5) * 0.6;
      const firstBag = bIdx;
      for (let k = 0; k < 6 && bIdx < bagCount; k++) {
        const row = Math.floor(k / 3);
        const col = (k % 3) - 1;
        dummy.position.set(cx + Math.cos(yaw) * col * 0.92, cy + 0.17 + row * 0.33, cz - Math.sin(yaw) * col * 0.92);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        bags.setMatrixAt(bIdx++, dummy.matrix);
      }
      const collider=this.wasm.addCollider(cx-1.4,cy,cz-0.45,cx+1.4,cy+0.67,cz+0.45,{type:'sandbags',materialType:'dirt'});
      this.cover.push({mesh:bags,instance:firstBag,count:bIdx-firstBag,collider,pos:new THREE.Vector3(cx,cy,cz)});
    }
    bags.count = bIdx;
    this.mapGroup.add(bags);

    if (ch.theme === 'trenches') {
      const routes = [
        { from: -54, to: 74, point: t => new THREE.Vector2(Math.sin(t * 0.12) * 5, t) },
        ...[-45, 10, 65].map(z => ({
          from: -73, to: 73, point: t => new THREE.Vector2(t, z + Math.sin(t * 0.18) * 3),
        })),
      ];
      const wood = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.96, flatShading: true });
      const boards = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), wood, 1140);
      const walls = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), wood, 760);
      const timberTint = new THREE.Color();
      let boardCount = 0, wallCount = 0;
      for (const route of routes) {
        for (let t = route.from; t < route.to; t += 0.53) {
          const point = route.point(t);
          const tangent = route.point(t + 0.1).sub(point).normalize();
          const yaw = Math.atan2(tangent.x, tangent.y);
          const ground = this.getTerrainHeight(point.x, point.y);
          timberTint.setHex(0x6b4f37).multiplyScalar(0.79 + 0.19 * Math.sin(t * 17.1));
          dummy.rotation.set(0, yaw, 0);
          const edgeY = Math.max(
            this.getTerrainHeight(point.x + tangent.y * 0.62, point.y - tangent.x * 0.62),
            this.getTerrainHeight(point.x - tangent.y * 0.62, point.y + tangent.x * 0.62),
          );
          dummy.position.set(point.x, Math.min(ground + 0.18, edgeY) + 0.035, point.y);
          dummy.scale.set(1.72, 0.075, 0.42);
          dummy.updateMatrix();
          boards.setMatrixAt(boardCount, dummy.matrix);
          boards.setColorAt(boardCount++, timberTint);
          if (Math.round((t - route.from) / 0.53) % 3 !== 0) continue;
          for (const side of [-1, 1]) {
            const wx = point.x + tangent.y * side * 1.8;
            const wz = point.y - tangent.x * side * 1.8;
            const bank = this.getTerrainHeight(wx, wz);
            if (bank < ground + 0.46) continue;
            dummy.position.set(wx, bank - 0.16, wz);
            dummy.scale.set(0.2, 0.62, 1.67);
            dummy.updateMatrix();
            walls.setMatrixAt(wallCount, dummy.matrix);
            walls.setColorAt(wallCount++, timberTint);
          }
        }
      }
      boards.count = boardCount;
      walls.count = wallCount;
      boards.receiveShadow = walls.receiveShadow = walls.castShadow = true;
      this.mapGroup.add(boards, walls);
    }

    // 4. Instanced Faceted Battlefield Rocks & Rubble Debris (85 chunks in 1 draw call!)
    const rockCount = 85;
    const rockGeo = new THREE.DodecahedronGeometry(0.55, 0);
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x737874, roughness: 0.93, metalness: 0.08, flatShading: true });
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
    rocks.castShadow = true;
    rocks.receiveShadow = true;

    let rIdx = 0;
    for (let i = 0; i < rockCount; i++) {
      const rx = (rand() - 0.5) * (ch.mapSize * 0.74);
      const rz = (rand() - 0.5) * (ch.mapSize * 0.74);
      if (Math.abs(rx) < 8 && Math.abs(rz) < 120) continue;
      if (ch.theme === 'dockyard' && rz < -65) continue;
      const ry = this.getTerrainHeight(rx, rz);
      const s = 0.45 + rand() * 1.45;
      dummy.position.set(rx, ry + s * 0.25, rz);
      dummy.rotation.set(rand() * 3, rand() * 3, rand() * 3);
      dummy.scale.set(s * (0.8 + rand() * 0.5), s * (0.55 + rand() * 0.45), s * (0.8 + rand() * 0.5));
      dummy.updateMatrix();
      rocks.setMatrixAt(rIdx++, dummy.matrix);
    }
    rocks.count = rIdx;
    this.mapGroup.add(rocks);
  }

  _populateChapterWorld(ch, rand) {
    const playerSpawn = new THREE.Vector3(0, 0, 118);
    let objectivePos = new THREE.Vector3(0, 0, -108);

    // ==================== CHAPTER 01: WWII POLIGON (PROVING GROUND) ====================
    if (ch.id === 1) {
      playerSpawn.set(0, 0, 95);
      objectivePos.set(0, 0, -108);

      // Display-only models on the two equipment cases.
      for(const [side,key] of [[-1,'wpn_bazooka'],[1,'wpn_panzerfaust']]){
        const x=side*17;
        const h=this.assetManager.cache.get('map_weapons_pack')?.dimensions.y || .8;
        this.placeProp(key,x,67,Math.PI/2-side*.4,{yOffset:h+.13,solidOverride:false});
      }
      // Armory weapon showcase racks
      const allWeaponIds = Object.keys(WEAPON_CATALOG);
      allWeaponIds.forEach((wid, idx) => {
        const row = Math.floor(idx / 6);
        const col = idx % 6;
        const wx = -12.5 + col * 5.0;
        const wz = 76 - row * 5.5;
        this.addWeaponPickupStation(wid, wx, wz);
      });

      // Grenade & Explosives Showcase Table (.glb grenade packs)
      this.addAmmoResupplyCrate(-16, 72);
      this.addAmmoResupplyCrate(16, 72);
      this.placeProp('map_weapons_pack', -17, 67, 0.4);
      this.placeProp('map_weapons_pack', 17, 67, -0.4);
      this.placeProp('wpn_f1_grenade', -15.5, 72, 0, { yOffset: 0.55 });
      this.placeProp('map_german_grenade_6mat', 15.5, 72, 0, { yOffset: 0.55 });
      this.placeProp('map_stielhandgranate24', 14.5, 72, 0.5, { yOffset: 0.55 });
      this.placeProp('map_old_ammo_case', -19, 72, 0.2);

      // Firing Line Sandbags & 12 Reactive Pop-Up Shooting Targets at 20m, 38m, 58m
      for (let sx = -15; sx <= 15; sx += 5) {
        this.placeProp('map_equip_b', sx, 56, 0);
      }
      const targetCoords = [
        [-12, 36], [-6, 36], [0, 36], [6, 36], [12, 36],
        [-10, 16], [-3, 16], [3, 16], [10, 16],
        [-8, -8], [0, -8], [8, -8],
      ];
      for (const [tx, tz] of targetCoords) {
        this._addShootingTarget(tx, tz);
      }

      // Camp Tents, Guardhouses & Obstacle Course
      this.placeProp('map_medical_tent', -28, 75, Math.PI * 0.5);
      this.placeProp('map_medical_tent', -28, 62, Math.PI * 0.5);
      this.placeProp('map_schilderhaus', -9, -104, 0);
      this.placeProp('map_schilderhaus', 9, -104, 0);
      this.placeProp('map_willys_scene', 18, -96, -0.5);
      this.placeProp('map_equip_c', -6, -40, 0);
      this.placeProp('map_equip_d', 6, -40, 0);

      // Allied Armor & Aircraft Inspection Park
      this.vehicles.spawnVehicle({ assetKey: 'veh_m4_sherman', x: 30, z: 45, rotY: -Math.PI * 0.5, faction: 'allied', getTerrainHeight: (x, z) => this.getTerrainHeight(x, z) });
      this.vehicles.spawnVehicle({ assetKey: 'veh_t34_85', x: 30, z: 30, rotY: -Math.PI * 0.5, faction: 'allied', getTerrainHeight: (x, z) => this.getTerrainHeight(x, z) });
      this.vehicles.spawnVehicle({ assetKey: 'veh_ba64', x: 30, z: 16, rotY: -Math.PI * 0.5, faction: 'allied', getTerrainHeight: (x, z) => this.getTerrainHeight(x, z) });
      this.vehicles.spawnVehicle({ assetKey: 'veh_willys_hd', x: 30, z: 4, rotY: -Math.PI * 0.5, faction: 'allied', getTerrainHeight: (x, z) => this.getTerrainHeight(x, z) });
      this.vehicles.spawnVehicle({ assetKey: 'veh_willys_lp', x: -28, z: 44, rotY: Math.PI * 0.5, faction: 'allied', getTerrainHeight: (x, z) => this.getTerrainHeight(x, z) });
      this.vehicles.spawnVehicle({ assetKey: 'veh_37mm_m3', x: -28, z: 30, rotY: Math.PI * 0.5, faction: 'allied', getTerrainHeight: (x, z) => this.getTerrainHeight(x, z) });
      // Parked Spitfire fighter on airfield pad + overhead flyby
      this.placeProp('air_spitfire', 42, -32, -0.6, { solidOverride: true });
      this.vehicles.spawnAirChoreography(ch.airEvent || 'none', ['air_spitfire'], ch.mapSize);

      // Deployment Gate Archway & Warm Beacon Lanterns
      this.addWarmLantern(-5, 3.2, -106);
      this.addWarmLantern(5, 3.2, -106);
    }

    // ==================== CHAPTER 02: MUDDY TRENCHES ====================
    else if (ch.id === 2) {
      playerSpawn.set(0, 0, 122);
      objectivePos.set(0, 0, -105);

      this.addAmmoResupplyCrate(-4, 114);
      this.addWeaponPickupStation('kar98k', 4, 114);

      this.placeProp('map_field_bunker', 0, -112, 0);
      this.placeProp('map_field_bunker', -34, -48, 0.25);
      this.placeProp('map_field_bunker', 36, 12, -0.25);
      this.placeProp('map_bombed_farm', -45, 50, 0.4);
      this.placeProp('map_bombed_farm', 46, -25, -0.6);
      this.placeProp('map_6pounder_at', -16, -42, 0.1);
      this.placeProp('map_6pounder_at', 18, -92, -0.15);
      this.placeProp('map_m1919_browning', -8, 13, Math.PI);
      this.placeProp('map_m1919_browning', 9, -42, 0);
      this.placeProp('map_destroyed_car', 22, 42, 0.8);

      for (let i = -50; i <= 50; i += 12) {
        this.placeProp('map_equip_b', i, 68, 0);
        this.placeProp('map_equip_d', i * 0.9, 13, 0);
        this.placeProp('map_equip_c', i * 0.8, -42, 0);
      }
      this.addBattlefieldFire(-18, 28);
      this.addBattlefieldFire(24, -64);
      this.vehicles.spawnAirChoreography(ch.airEvent || 'none', ['air_p40_warhawk', 'air_he111'], ch.mapSize);
    }

    // ==================== CHAPTER 03: SNOWSTORM RUINED CITY ====================
    else if (ch.id === 3) {
      playerSpawn.set(0, 0, 130);
      objectivePos.set(0, 0, -110);

      this.addAmmoResupplyCrate(-5, 120);
      this.addWeaponPickupStation('kar98k_zf4', 5, 120);

      // Centerpiece ruined city block + surrounding Carentan & house street corridors
      this.placeProp('map_city_scene', -54, -10, 0);
      this.placeProp('map_carentan_buildings', 34, 48, -Math.PI * 0.5);
      this.placeProp('map_carentan_buildings', -34, 58, Math.PI * 0.5);
      this.placeProp('map_carentan_buildings', 34, -55, -Math.PI * 0.5);
      this.placeProp('map_ww2_house1', -24, -85, 0.3);
      this.placeProp('map_ww2_house1', 24, -92, -0.3);
      this.placeProp('map_double_room_bldg', 26, 4, -Math.PI * 0.5);
      this.placeProp('map_double_room_bldg', -24, -35, Math.PI * 0.5);

      for (let z = 85; z >= -85; z -= 28) {
        this.placeProp('map_destroyed_car', (rand() - 0.5) * 18, z, rand() * 3);
        this.placeProp('map_equip_b', (rand() - 0.5) * 14, z - 10, rand() * 0.5);
      }
      this.placeProp('map_opel_blitz', 12, -62, 0.5);
      this.vehicles.spawnVehicle({ assetKey: 'veh_t34_85', x: -10, z: 105, rotY: Math.PI, faction: 'allied', combatActive: true, getTerrainHeight: (x, z) => this.getTerrainHeight(x, z) });
      this.vehicles.spawnVehicle({ assetKey: 'veh_panzer2', x: 6, z: -78, rotY: 0, faction: 'axis', combatActive: true, hp: 280, getTerrainHeight: (x, z) => this.getTerrainHeight(x, z) });

      this.addBattlefieldFire(8, 22);
      this.addBattlefieldFire(-12, -58);
      this.vehicles.spawnAirChoreography(ch.airEvent || 'none', ['air_spitfire', 'air_he111'], ch.mapSize);
    }

    // ==================== CHAPTER 04: STRATEGIC RIVER BRIDGE ====================
    else if (ch.id === 4) {
      playerSpawn.set(0, 0, 138);
      objectivePos.set(0, 0, -115);

      this.addAmmoResupplyCrate(-5, 126);
      this.addWeaponPickupStation('bren', 5, 126);

      // Construct Low-Poly Fortified Steel & Concrete River Bridge across z = -28..+28
      const deckMat = new THREE.MeshStandardMaterial({ color: 0x5f6366, roughness: 0.85, flatShading: true });
      const girderMat = new THREE.MeshStandardMaterial({ color: 0x3e4542, roughness: 0.78, flatShading: true });
      const deck = new THREE.Mesh(new THREE.BoxGeometry(13.6, 0.7, 58), deckMat);
      deck.position.set(0, -0.2, 0);
      deck.receiveShadow = true;
      this.mapGroup.add(deck);

      for (const side of [-6.5, 6.5]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.35, 58), girderMat);
        rail.position.set(side, 0.8, 0);
        rail.castShadow = true;
        this.mapGroup.add(rail);
        this.wasm.addCollider(side - 0.35, 0, -29, side + 0.35, 2.2, 29, { type: 'bridge_rail' });

        for (let pz = -20; pz <= 20; pz += 10) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.7, 5.2, 0.7), girderMat);
          post.position.set(side, 2.6, pz);
          this.mapGroup.add(post);
        }
      }
      // Overhead steel truss beams
      for (let pz = -20; pz <= 20; pz += 10) {
        const cross = new THREE.Mesh(new THREE.BoxGeometry(13.6, 0.55, 0.6), girderMat);
        cross.position.set(0, 5.1, pz);
        this.mapGroup.add(cross);
      }

      // South & North Bridgeheads
      this.placeProp('map_schilderhaus', -9, 34, 0);
      this.placeProp('map_schilderhaus', 9, -34, Math.PI);
      this.placeProp('map_flak37', -14, -44, 0);
      this.placeProp('map_6pounder_at', 14, -46, 0);
      this.placeProp('map_field_bunker', 0, -122, 0);
      this.placeProp('map_small_bombed_farm', -28, 72, 0.4);
      this.placeProp('map_small_bombed_farm', 28, -78, -0.4);
      this.placeProp('map_opel_blitz', 3.2, -6, 0.15);

      for (let z of [24, 8, -12, -36, -75]) {
        this.placeProp('map_equip_b', (rand() - 0.5) * 7, z, 0);
      }

      this.vehicles.spawnVehicle({ assetKey: 'veh_m4_sherman', x: -12, z: 98, rotY: Math.PI, faction: 'allied', combatActive: true, getTerrainHeight: (x, z) => this.getTerrainHeight(x, z) });
      this.vehicles.spawnVehicle({ assetKey: 'veh_sdkfz222', x: 0, z: -64, rotY: 0.2, faction: 'axis', combatActive: true, hp: 260, getTerrainHeight: (x, z) => this.getTerrainHeight(x, z) });
      this.vehicles.spawnVehicle({ assetKey: 'veh_flak37', x: 18, z: -88, rotY: 0, faction: 'axis', combatActive: true, hp: 220, getTerrainHeight: (x, z) => this.getTerrainHeight(x, z) });

      this.vehicles.spawnAirChoreography(ch.airEvent || 'none', ['air_curtiss_p40', 'air_p40_warhawk'], ch.mapSize);
    }

    // ==================== CHAPTER 05: ARMORED TANK AMBUSH ====================
    else if (ch.id === 5) {
      playerSpawn.set(0, 0, 145);
      objectivePos.set(0, 0, -95);

      this.addAmmoResupplyCrate(-5, 134);
      this.addWeaponPickupStation('mosin_sniper', 0, 134);
      this.addWeaponPickupStation('ppsh41', 5, 134);

      // Allied Tank Line (T-34/85, KV-1 F-34, KV-1 ZiS-5, KV-1E, 37mm M3)
      this.vehicles.spawnVehicle({ assetKey: 'veh_t34_85', x: -24, z: 105, rotY: Math.PI, faction: 'allied', combatActive: true, getTerrainHeight: (x, z) => this.getTerrainHeight(x, z) });
      this.vehicles.spawnVehicle({ assetKey: 'veh_kv1_f34', x: 24, z: 102, rotY: Math.PI, faction: 'allied', combatActive: true, getTerrainHeight: (x, z) => this.getTerrainHeight(x, z) });
      this.vehicles.spawnVehicle({ assetKey: 'veh_kv1_zis5', x: -44, z: 85, rotY: Math.PI * 0.9, faction: 'allied', combatActive: true, getTerrainHeight: (x, z) => this.getTerrainHeight(x, z) });
      this.vehicles.spawnVehicle({ assetKey: 'veh_kv1e', x: 44, z: 82, rotY: -Math.PI * 0.9, faction: 'allied', combatActive: true, getTerrainHeight: (x, z) => this.getTerrainHeight(x, z) });
      this.vehicles.spawnVehicle({ assetKey: 'veh_37mm_m3', x: -10, z: 120, rotY: Math.PI, faction: 'allied', getTerrainHeight: (x, z) => this.getTerrainHeight(x, z) });

      // Enemy Shtayner Armor Spearhead (Must be destroyed!)
      this.vehicles.spawnVehicle({ assetKey: 'veh_panzer4', x: -18, z: -25, rotY: 0.15, faction: 'axis', combatActive: true, hp: 360, getTerrainHeight: (x, z) => this.getTerrainHeight(x, z) });
      this.vehicles.spawnVehicle({ assetKey: 'veh_panzer4', x: 20, z: -68, rotY: -0.2, faction: 'axis', combatActive: true, hp: 360, getTerrainHeight: (x, z) => this.getTerrainHeight(x, z) });
      this.vehicles.spawnVehicle({ assetKey: 'veh_panzer2', x: 14, z: 18, rotY: -0.1, faction: 'axis', combatActive: true, hp: 240, getTerrainHeight: (x, z) => this.getTerrainHeight(x, z) });
      this.vehicles.spawnVehicle({ assetKey: 'veh_sdkfz222', x: -14, z: -85, rotY: 0.25, faction: 'axis', combatActive: true, hp: 220, getTerrainHeight: (x, z) => this.getTerrainHeight(x, z) });

      this.placeProp('map_field_bunker', 0, -108, 0);
      for (let z = 95; z >= -75; z -= 26) {
        this.placeProp('map_rocks', -16 + rand() * 32, z, rand() * 3);
        this.placeProp('map_equip_b', -12 + rand() * 24, z + 10, 0);
        this.addAmmoResupplyCrate((rand() - 0.5) * 24, z);
      }
      this.addBattlefieldFire(-6, 40);
      this.addBattlefieldFire(22, -35);
      this.vehicles.spawnAirChoreography(ch.airEvent || 'none', ['air_p40_warhawk', 'air_he111'], ch.mapSize);
    }

    // ==================== CHAPTER 06: MOONLIT FOREST OUTPOST (FREYA RADAR) ====================
    else if (ch.id === 6) {
      playerSpawn.set(0, 0, 128);
      objectivePos.set(0, 0, -78);

      this.addAmmoResupplyCrate(-4, 118);

      // Dense Moonlit Pine Forest with glowing warm guard lanterns (100% crisp visibility!)
      for (let i = 0; i < 85; i++) {
        const tx = (rand() * 2 - 1) * 145;
        const tz = (rand() * 2 - 1) * 145;
        if (Math.hypot(tx, tz + 78) < 22 || Math.hypot(tx, tz - 128) < 16 || Math.abs(tx) < 7) continue;
        this.placeProp('map_tree', tx, tz, rand() * Math.PI * 2, { scaleMult: 0.9 + rand() * 0.5 });
      }

      // Central Radar Outpost Compound
      this.placeProp('map_freya_radar', 0, -82, 0);
      this.placeProp('map_medical_tent', -14, -76, 0.5);
      this.placeProp('map_medical_tent', 14, -76, -0.5);
      this.placeProp('map_schilderhaus', -10, -56, 0);
      this.placeProp('map_schilderhaus', 10, -56, 0);
      this.placeProp('map_willys_scene', 18, -92, -0.8);
      this.placeProp('map_handheld_radio', 0, -74, 0, { yOffset: 0.9 });
      this.placeProp('map_weapon_crate', 0, -74, 0);

      for (const [lx, lz] of [[-10, -54], [10, -54], [0, -75], [-12, 15], [12, -20], [0, 65]]) {
        this.addWarmLantern(lx, this.getTerrainHeight(lx, lz) + 2.8, lz, 0xffc470, 3.6, 28);
        this.placeProp('map_equip_b', lx, lz + 3, 0);
      }

      this.interactables.push({
        type: 'mission_action',
        pos: new THREE.Vector3(0, this.getTerrainHeight(0, -76) + 1.0, -76),
        radius: 4.5,
      });
    }

    // ==================== CHAPTER 07: RAILWAY SUPPLY DEPOT ====================
    else if (ch.id === 7) {
      playerSpawn.set(0, 0, 138);
      objectivePos.set(0, 0, -90);

      this.addAmmoResupplyCrate(-5, 128);
      this.addWeaponPickupStation('bren', 5, 128);

      // Dual Steel Railway Tracks running North-South
      const tieMat = new THREE.MeshStandardMaterial({ color: 0x4a3b2c, roughness: 0.9, flatShading: true });
      const railMat = new THREE.MeshStandardMaterial({ color: 0x7c8288, roughness: 0.5, metalness: 0.35, flatShading: true });
      for (const trackX of [-12, 12]) {
        for (const rOff of [-0.75, 0.75]) {
          const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 280), railMat);
          rail.position.set(trackX + rOff, 0.12, 0);
          this.mapGroup.add(rail);
        }
        for (let tz = -135; tz <= 135; tz += 2.6) {
          const tie = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.08, 0.32), tieMat);
          tie.position.set(trackX, 0.04, tz);
          this.mapGroup.add(tie);
        }
      }

      // Warehouses, Opel Blitz Supply Convoys & Fuel/Munitions Dump
      for (let wz of [75, 20, -40, -100]) {
        this.placeProp('map_double_room_bldg', -30, wz, Math.PI * 0.5);
        this.placeProp('map_ww2_house1', 30, wz, -Math.PI * 0.5);
      }
      for (let tz of [55, 10, -35, -72]) {
        this.placeProp('map_opel_blitz', -4, tz, 0);
        this.placeProp('map_opel_blitz', 5, tz - 14, Math.PI);
      }

      // Hero High-Detail Fuel & Cartridge Dump at Objective (0, -90)
      this.placeProp('map_jerrycan', -1.2, -89, 0.3);
      this.placeProp('map_jerrycan', 1.2, -89, -0.4);
      this.placeProp('map_gas_canister', -0.6, -90.5, 0);
      this.placeProp('map_gas_canister', 0.6, -90.5, 0.6);
      this.placeProp('map_cartridge_box', 0, -88.5, 0);
      this.placeProp('map_old_ammo_case', -2.0, -90, 0.2);
      this.placeProp('map_old_ammo_case', 2.0, -90, -0.2);
      this.placeProp('map_schilderhaus', -16, -86, 0);

      this.vehicles.spawnVehicle({ assetKey: 'veh_ba64', x: -16, z: 112, rotY: Math.PI, faction: 'allied', combatActive: true, getTerrainHeight: (x, z) => this.getTerrainHeight(x, z) });
      this.vehicles.spawnVehicle({ assetKey: 'veh_sdkfz222', x: 0, z: -55, rotY: 0, faction: 'axis', combatActive: true, hp: 250, getTerrainHeight: (x, z) => this.getTerrainHeight(x, z) });

      this.interactables.push({
        type: 'mission_action',
        pos: new THREE.Vector3(0, 1.0, -89),
        radius: 4.5,
      });
      this.vehicles.spawnAirChoreography(ch.airEvent || 'none', ['air_curtiss_p40'], ch.mapSize);
    }

    // ==================== CHAPTER 08: ARTILLERY HILL (RIDGE 240) ====================
    else if (ch.id === 8) {
      playerSpawn.set(0, 0, 140);
      objectivePos.set(0, this.getTerrainHeight(0, -108), -108);

      this.addAmmoResupplyCrate(-5, 130);
      this.addWeaponPickupStation('springfield', 5, 130);

      // Summit Heavy Howitzer & Flak 88 Battery atop Ridge 240
      this.placeProp('map_240mm_howitzer', -14, -110, 0);
      this.placeProp('map_240mm_howitzer', 14, -110, 0);
      this.placeProp('map_120mm_gun_m1', -28, -98, 0.2);
      this.placeProp('map_type3_120mm_aa', 28, -98, -0.2);
      this.placeProp('map_flak88', 0, -86, 0);
      this.placeProp('map_field_bunker', 0, -124, 0);
      this.placeProp('map_field_bunker', -26, -42, 0.2);
      this.placeProp('map_field_bunker', 26, 15, -0.2);

      for (let z = 95; z >= -80; z -= 22) {
        this.placeProp('map_rocks', -22 + rand() * 44, z, rand() * 3);
        this.placeProp('map_equip_b', -14 + rand() * 28, z + 8, 0);
      }
      this.addBattlefieldFire(-10, -20);
      this.addBattlefieldFire(14, -72);
      this.vehicles.spawnAirChoreography(ch.airEvent || 'none', ['air_spitfire', 'air_p40_warhawk'], ch.mapSize);
    }

    // ==================== CHAPTER 09: FORWARD AIRFIELD RAID ====================
    else if (ch.id === 9) {
      playerSpawn.set(0, 0, 150);
      objectivePos.set(0, 0, -102);

      this.addAmmoResupplyCrate(-5, 138);
      this.addWeaponPickupStation('ppsh41_hd', 5, 138);

      // Concrete Runway Centerline Markings
      const stripeMat = new THREE.MeshBasicMaterial({ color: 0xe6e8e0 });
      for (let sz = -130; sz <= 130; sz += 18) {
        const stripe = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 9), stripeMat);
        stripe.rotation.x = -Math.PI / 2;
        stripe.position.set(0, 0.03, sz);
        this.mapGroup.add(stripe);
      }

      // Parked Flagship German He-111 Bombers on Runway & Apron!
      this.placeProp('air_he111', 0, -104, 0.15, { solidOverride: true });
      this.placeProp('air_he111', -26, -38, 0.65, { solidOverride: true });
      this.placeProp('map_jerrycan', 2.2, -98, 0);

      // Hangars, Control Buildings & AA Gun Ring
      for (let hz of [75, 15, -55]) {
        this.placeProp('map_double_room_bldg', 34, hz, -Math.PI * 0.5);
        this.placeProp('map_oerlikon_20mm', -22, hz, 0.3);
      }
      this.placeProp('map_opel_blitz', 20, -18, 0.2);
      this.placeProp('map_opel_blitz', -20, 42, -0.3);
      this.placeProp('map_schilderhaus', -18, 102, 0);

      this.vehicles.spawnVehicle({ assetKey: 'veh_willys_hd', x: -12, z: 132, rotY: Math.PI, faction: 'allied', getTerrainHeight: (x, z) => this.getTerrainHeight(x, z) });
      this.vehicles.spawnVehicle({ assetKey: 'veh_m1939_61k', x: 14, z: 122, rotY: Math.PI, faction: 'allied', combatActive: true, getTerrainHeight: (x, z) => this.getTerrainHeight(x, z) });
      this.vehicles.spawnVehicle({ assetKey: 'veh_flak37', x: 20, z: -85, rotY: 0, faction: 'axis', combatActive: true, hp: 220, getTerrainHeight: (x, z) => this.getTerrainHeight(x, z) });
      this.vehicles.spawnVehicle({ assetKey: 'veh_sdkfz222', x: -16, z: -72, rotY: 0.2, faction: 'axis', combatActive: true, hp: 240, getTerrainHeight: (x, z) => this.getTerrainHeight(x, z) });

      this.interactables.push({
        type: 'mission_action',
        pos: new THREE.Vector3(0, 1.2, -98),
        radius: 5.0,
      });

      this.vehicles.spawnAirChoreography(ch.airEvent || 'none', ['air_spitfire', 'air_p40_warhawk', 'air_curtiss_p40', 'air_he111'], ch.mapSize);
    }

    // ==================== CHAPTER 10: INDUSTRIAL NAVAL DOCKYARD ====================
    else if (ch.id === 10) {
      playerSpawn.set(0, 0, 145);
      objectivePos.set(0, 0, -56);

      this.addAmmoResupplyCrate(-5, 134);
      this.addWeaponPickupStation('kar98k_zf4', 5, 134);

      // Concrete Harbor Seawall at z = -66
      const seawall = new THREE.Mesh(
        new THREE.BoxGeometry(280, 3.6, 3.0),
        new THREE.MeshStandardMaterial({ color: 0x5c6266, roughness: 0.88, flatShading: true })
      );
      seawall.position.set(0, -1.2, -66.5);
      this.mapGroup.add(seawall);
      this.wasm.addCollider(-140, -2, -68.5, 140, 1.15, -65.5, { type: 'seawall' });

      // Offshore Battleships Duel: KMS Bismarck & Allied Dunkerque!
      this.vehicles.spawnShip({ assetKey: 'ship_bismarck', x: -45, y: -1.6, z: -135, rotY: Math.PI * 0.48 });
      this.vehicles.spawnShip({ assetKey: 'ship_dunkerque', x: 58, y: -1.6, z: -152, rotY: -Math.PI * 0.52 });

      // Coastal 12.7cm Naval Gun Pier & Port Warehouses
      this.placeProp('map_naval_gun_type89', -16, -58, Math.PI);
      this.placeProp('map_naval_gun_type89', 16, -58, Math.PI);
      this.placeProp('map_carentan_buildings', -38, 45, Math.PI * 0.5);
      this.placeProp('map_carentan_buildings', 38, 45, -Math.PI * 0.5);
      this.placeProp('map_double_room_bldg', -32, -18, Math.PI * 0.5);
      this.placeProp('map_double_room_bldg', 32, -18, -Math.PI * 0.5);
      this.placeProp('map_opel_blitz', -10, 22, 0.2);
      this.placeProp('map_opel_blitz', 12, -24, -0.3);
      this.placeProp('map_schilderhaus', 0, -48, 0);

      for (let z = 95; z >= -45; z -= 24) {
        this.placeProp('map_weapon_crate', -8 + rand() * 16, z, rand());
        this.placeProp('map_old_ammo_case', -12 + rand() * 24, z - 8, rand());
        this.placeProp('map_gas_canister', -6 + rand() * 12, z - 4, 0);
      }

      this.vehicles.spawnVehicle({ assetKey: 'veh_m4_sherman', x: -14, z: 116, rotY: Math.PI, faction: 'allied', combatActive: true, getTerrainHeight: (x, z) => this.getTerrainHeight(x, z) });
      this.vehicles.spawnVehicle({ assetKey: 'veh_panzer4', x: 0, z: -32, rotY: 0, faction: 'axis', combatActive: true, hp: 340, getTerrainHeight: (x, z) => this.getTerrainHeight(x, z) });
      this.vehicles.spawnAirChoreography(ch.airEvent || 'none', ['air_spitfire'], ch.mapSize);
    }

    // ==================== CHAPTER 11: FROZEN VILLAGE COUNTERATTACK ====================
    else if (ch.id === 11) {
      playerSpawn.set(0, 0, 132);
      objectivePos.set(0, 0, -95);

      this.addAmmoResupplyCrate(-5, 120);
      this.addWeaponPickupStation('gewehr43', 5, 120);

      const buildings = [
        ['map_bombed_farm', -26, 65, 0.4],
        ['map_ww2_house1', 26, 58, -0.5],
        ['map_small_bombed_farm', -24, 10, 0.3],
        ['map_bombed_farm', 26, 5, -0.3],
        ['map_ww2_house1', -24, -48, 0.2],
        ['map_small_bombed_farm', 24, -52, -0.4],
        ['map_medical_tent', -14, 108, 0.4],
      ];
      for (const [key, bx, bz, br] of buildings) {
        this.placeProp(key, bx, bz, br);
      }
      for (let z = 85; z >= -85; z -= 22) {
        this.placeProp('map_equip_b', (rand() - 0.5) * 18, z, 0);
      }

      this.vehicles.spawnVehicle({ assetKey: 'veh_challenger_a30', x: -14, z: 92, rotY: Math.PI, faction: 'allied', combatActive: true, getTerrainHeight: (x, z) => this.getTerrainHeight(x, z) });
      this.vehicles.spawnVehicle({ assetKey: 'veh_m4_sherman', x: 14, z: 88, rotY: Math.PI, faction: 'allied', combatActive: true, getTerrainHeight: (x, z) => this.getTerrainHeight(x, z) });
      this.vehicles.spawnVehicle({ assetKey: 'veh_panzer4', x: -10, z: -72, rotY: 0.1, faction: 'axis', combatActive: true, hp: 340, getTerrainHeight: (x, z) => this.getTerrainHeight(x, z) });
      this.vehicles.spawnVehicle({ assetKey: 'veh_panzer2', x: 14, z: -38, rotY: -0.15, faction: 'axis', combatActive: true, hp: 240, getTerrainHeight: (x, z) => this.getTerrainHeight(x, z) });

      this.addBattlefieldFire(0, -18);
      this.vehicles.spawnAirChoreography(ch.airEvent || 'none', ['air_p40_warhawk'], ch.mapSize);
    }

    // ==================== CHAPTER 12: OUTER FORTRESS BREACH ====================
    else if (ch.id === 12) {
      playerSpawn.set(0, 0, 142);
      objectivePos.set(0, 0, -112);

      this.addAmmoResupplyCrate(-5, 130);
      this.addWeaponPickupStation('bren', 5, 130);

      // Interlocking Concrete Pillboxes, Flak 88s, Dragon's Teeth & Minefields (mine-01.glb)
      for (const bx of [-36, 0, 36]) {
        this.placeProp('map_field_bunker', bx, -40, 0);
        this.placeProp('map_field_bunker', bx * 0.8, -118, 0);
      }
      this.placeProp('map_flak88', -22, -78, 0.2);
      this.placeProp('map_6pounder_at', 22, -78, -0.2);
      this.placeProp('map_m1919_browning', -8, -32, 0);
      this.placeProp('map_m1919_browning', 8, -32, 0);

      // Low-poly concrete Dragon's Teeth tank traps + visible mine-01.glb mines
      const toothMat = new THREE.MeshStandardMaterial({ color: 0x707370, roughness: 0.9, flatShading: true });
      for (let tx = -60; tx <= 60; tx += 6) {
        if (Math.abs(tx) < 8) continue; // breached road gap
        const tooth = new THREE.Mesh(new THREE.ConeGeometry(1.1, 1.5, 4), toothMat);
        const ty = this.getTerrainHeight(tx, 16);
        tooth.position.set(tx, ty + 0.75, 16);
        tooth.castShadow = true;
        this.mapGroup.add(tooth);
        this.wasm.addCollider(tx - 0.9, ty, 15.1, tx + 0.9, ty + 1.5, 16.9, { type: 'dragon_tooth' });
        this.placeProp('wpn_mine01', tx, 24, 0);
      }

      this.vehicles.spawnVehicle({ assetKey: 'veh_t34_85', x: -16, z: 110, rotY: Math.PI, faction: 'allied', combatActive: true, getTerrainHeight: (x, z) => this.getTerrainHeight(x, z) });
      this.vehicles.spawnVehicle({ assetKey: 'veh_kv1_zis5', x: 16, z: 110, rotY: Math.PI, faction: 'allied', combatActive: true, getTerrainHeight: (x, z) => this.getTerrainHeight(x, z) });
      this.vehicles.spawnVehicle({ assetKey: 'veh_type97_chiha', x: -14, z: -64, rotY: 0.15, faction: 'axis', combatActive: true, hp: 300, getTerrainHeight: (x, z) => this.getTerrainHeight(x, z) });
      this.vehicles.spawnVehicle({ assetKey: 'veh_panzer4', x: 16, z: -86, rotY: -0.15, faction: 'axis', combatActive: true, hp: 350, getTerrainHeight: (x, z) => this.getTerrainHeight(x, z) });

      this.addBattlefieldFire(-18, -10);
      this.addBattlefieldFire(20, -55);
      this.vehicles.spawnAirChoreography(ch.airEvent || 'none', ['air_spitfire', 'air_curtiss_p40'], ch.mapSize);
    }

    // ==================== CHAPTER 13: FINALE — GENERAL SHTAYNER'S BUNKER COMPLEX ====================
    else if (ch.id === 13) {
      playerSpawn.set(0, 0, 122);
      objectivePos.set(0, 1.2, -84); // Central Command Vault Demolition Core!

      this.addAmmoResupplyCrate(-5, 112);
      this.addWeaponPickupStation('ppsh41_hd', 5, 112);
      this.addWeaponPickupStation('bren', 10, 112);

      // Allied Extraction Jeep waiting at z = +94 (Extraction Zone after planting charges!)
      this.vehicles.spawnVehicle({ assetKey: 'veh_willys_hd', x: 0, z: 94, rotY: 0, faction: 'allied', getTerrainHeight: (x, z) => this.getTerrainHeight(x, z) });
      this.vehicles.spawnVehicle({ assetKey: 'veh_m4_sherman', x: -18, z: 102, rotY: Math.PI, faction: 'allied', combatActive: true, getTerrainHeight: (x, z) => this.getTerrainHeight(x, z) });
      this.vehicles.spawnVehicle({ assetKey: 'veh_t34_85', x: 18, z: 102, rotY: Math.PI, faction: 'allied', combatActive: true, getTerrainHeight: (x, z) => this.getTerrainHeight(x, z) });

      // Outer Citadel Courtyard Defenses (z = +70 down to z = -22)
      this.placeProp('map_field_bunker', -26, 20, 0.25);
      this.placeProp('map_field_bunker', 26, 20, -0.25);
      this.placeProp('map_flak37', -18, -10, 0);
      this.placeProp('map_flak37', 18, -10, 0);
      this.placeProp('map_schilderhaus', -8, -22, 0);
      this.placeProp('map_schilderhaus', 8, -22, 0);
      for (let z of [62, 34, 4]) {
        this.placeProp('map_equip_b', -8, z, 0);
        this.placeProp('map_equip_b', 8, z, 0);
      }

      // BUILD WALKABLE REINFORCED CONCRETE BUNKER COMPLEX (z = -28 to z = -102, x = -22 to +22)
      this._buildShtaynerBunkerComplex();
      this.vehicles.spawnAirChoreography(ch.airEvent || 'none', ['air_spitfire', 'air_p40_warhawk'], ch.mapSize);
    }

    this._addFrontlineFortifications(ch, rand);
    this._addInstancedBattlefieldDetails(ch, rand);

    // Add Fortified Continuous-Fire Sandbag MG Nests across combat chapters for authentic WWII frontline firefights!
    if (ch.id >= 2 && ch.id <= 12 && ch.id !== 4) {
      this.addFortifiedMGNest(-14, -18, 0.18, true);
      this.addFortifiedMGNest(15, -56, -0.18, true);
    } else if (ch.id === 4) {
      this.addFortifiedMGNest(-4.2, -33, 0.08, true);
      this.addFortifiedMGNest(4.2, -33, -0.08, true);
    } else if (ch.id === 13) {
      this.addFortifiedMGNest(-11, -18, 0.12, true);
      this.addFortifiedMGNest(11, -18, -0.12, true);
    }

    // Guarantee EVERY SINGLE CHAPTER (Ch.01 - Ch.13) has a Player-Driven Interactive Objective Station at objectivePos!
    const CHAPTER_ACTION_LABELS = {
      1: { UZ: '[E/F] Frontga jo‘nashni tasdiqlash', RU: '[E/F] Подтвердить отправку на фронт', EN: '[E/F] Hold to Deploy to Frontline', kind: 'deploy' },
      2: { UZ: '[E/F] Oldingi bunker shtabini egallash', RU: '[E/F] Захватить командный блиндаж', EN: '[E/F] Hold to Capture Forward Bunker', kind: 'capture' },
      3: { UZ: '[E/F] Dushman o‘q-dori omboriga dinamit o‘rnatish', RU: '[E/F] Заложить заряд на складе боеприпасов', EN: '[E/F] Hold to Plant Demolition Charge', kind: 'sabotage' },
      4: { UZ: '[E/F] Ko‘prik postini egallash va minalarni zararsizlantirish', RU: '[E/F] Обезвредить заряды и занять плацдарм', EN: '[E/F] Hold to Secure Far Bridgehead', kind: 'capture' },
      5: { UZ: '[E/F] Zirhli kolonna qo‘mondonlik punktini portlatish', RU: '[E/F] Подорвать штаб танковой колонны', EN: '[E/F] Hold to Sabotage Armor Command Post', kind: 'sabotage' },
      6: { UZ: '[E/F] Freya radar konsolini portlatish', RU: '[E/F] Взорвать консоль радара Freya', EN: '[E/F] Hold to Sabotage Freya Radar', kind: 'sabotage' },
      7: { UZ: '[E/F] Temiryo‘l yoqilg‘i omboriga dinamit o‘rnatish', RU: '[E/F] Заминировать топливный склад депо', EN: '[E/F] Hold to Plant Fuel Depot Charges', kind: 'sabotage' },
      8: { UZ: '[E/F] 240-tepalik artilleriya batareyasini portlatish', RU: '[E/F] Подорвать артиллерийскую батарею', EN: '[E/F] Hold to Destroy Artillery Battery', kind: 'sabotage' },
      9: { UZ: '[E/F] Flagman He-111 samolyotiga dinamit o‘rnatish', RU: '[E/F] Заминировать бомбардировщик He-111', EN: '[E/F] Hold to Plant Charges on He-111', kind: 'sabotage' },
      10: { UZ: '[E/F] Dengiz porti qirg‘oq batareyasini portlatish', RU: '[E/F] Подорвать береговую батарею порта', EN: '[E/F] Hold to Sabotage Dockyard Battery', kind: 'sabotage' },
      11: { UZ: '[E/F] Qishloq shtabini egallash va signal raketasini otish', RU: '[E/F] Занять штаб и пустить сигнальную ракету', EN: '[E/F] Hold to Capture Village HQ', kind: 'capture' },
      12: { UZ: '[E/F] Tashqi qal’a zirhli darvozasini portlatib ochish', RU: '[E/F] Взорвать броневорота внешней цитадели', EN: '[E/F] Hold to Breach Citadel Gate', kind: 'sabotage' },
      13: { UZ: '[E/F] Bunker yadrosiga soatli bomba o‘rnatish', RU: '[E/F] Заложить бомбу с таймером в ядро бункера', EN: '[E/F] Hold to Plant Timed Bunker Core Bomb', kind: 'bunker_bomb' },
    };
    const actCfg = CHAPTER_ACTION_LABELS[ch.id] || CHAPTER_ACTION_LABELS[3];
    this.addMissionObjectiveStation(objectivePos.x, objectivePos.z, actCfg.kind, actCfg);

    // Ensure every combat chapter has living persistent burning fire pits / wreckage smoke plumes
    if (ch.id > 1 && this.fireColumns.length < 4) {
      const needed = 4 - this.fireColumns.length;
      for (let f = 0; f < needed; f++) {
        const fx = (f % 2 === 0 ? -1 : 1) * (16 + rand() * 34);
        const fz = 35 - f * 32 + (rand() - 0.5) * 14;
        this.addBattlefieldFire(fx, fz);
      }
    }

    // ==================== SPAWN FULL ALLIED ARMY PLATOON (12-16+ SOLDIERS) & GERMAN CLASSES ====================
    const allyCount = ch.squadCount || 12;
    for (let s = 0; s < allyCount; s++) {
      const lane = (s % 4) - 1.5;
      const rank = Math.floor(s / 4);
      this.soldiers.spawnSquadmate({
        x: playerSpawn.x + lane * 8.5,
        z: playerSpawn.z - 6 - rank * 5.0,
        squadIndex: s,
        getTerrainHeight: (x, z) => this.getTerrainHeight(x, z),
      });
    }

    const eCount = Math.max(10,ch.enemyCount || 0);
    for (let e = 0; e < eCount; e++) {
      const t = (e + 1) / (eCount + 1);
      let ex = (rand() - 0.5) * 52;
      let ez = THREE.MathUtils.lerp(playerSpawn.z - 42, objectivePos.z + 6, t);

      if (ch.id === 4 && Math.abs(ez) < 28) {
        ex = (rand() - 0.5) * 9;
      }
      if (ch.id === 13 && ez < -26) {
        ex = (rand() - 0.5) * 24;
      }

      this.finalWave.push({
        x: ex,
        z: ez,
        classIndex: e,
        hpOverride: ch.id >= 11 ? 115 : null,
        getTerrainHeight: (x, z) => this.getTerrainHeight(x, z),
      });
    }

    // Spawn GENERAL VOLFGANG SHTAYNER inside the Command Vault in Chapter 13!
    let bossUnit = null;
    if (ch.isFinaleBunker) {
      this.finalWave.push({
        x: 0,
        z: -88,
        hpOverride: 460,
        isBoss: true,
        getTerrainHeight: (x, z) => this.getTerrainHeight(x, z),
      });
    }

    playerSpawn.y = this.getTerrainHeight(playerSpawn.x, playerSpawn.z);
    return {
      playerSpawn,
      objectivePos,
      bossUnit,
    };
  }

  _buildShtaynerBunkerComplex() {
    const bunker = new THREE.Group();
    this.mapGroup.add(bunker);
    this.bunkerComplexGroup = bunker;
    this.bunkerCenter.set(0, 3.0, -72);

    const concreteMat = new THREE.MeshStandardMaterial({
      color: 0x6c706b,
      roughness: 0.88,
      metalness: 0.08,
      flatShading: true,
    });
    const darkTrimMat = new THREE.MeshStandardMaterial({
      color: 0x454944,
      roughness: 0.85,
      flatShading: true,
    });
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x565955,
      roughness: 0.9,
      flatShading: true,
    });

    const addWall = (cx, cy, cz, sx, sy, sz, mat = concreteMat, solid = true) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
      m.position.set(cx, cy, cz);
      m.castShadow = true;
      m.receiveShadow = true;
      bunker.add(m);
      if (solid) {
        this.wasm.addCollider(
          cx - sx * 0.5,
          cy - sy * 0.5,
          cz - sz * 0.5,
          cx + sx * 0.5,
          cy + sy * 0.5,
          cz + sz * 0.5,
          { type: 'bunker_wall' }
        );
      }
      return m;
    };

    // Concrete Floor Slab (z = -28 to -104, x = -24 to +24)
    addWall(0, 0.04, -66, 48, 0.08, 76, floorMat, false);

    // Front Blast Facade at z = -28 with wide 8m Entrance Portal (x = -4..+4)
    addWall(-14, 3.4, -28, 20, 6.8, 3.0);
    addWall(14, 3.4, -28, 20, 6.8, 3.0);
    addWall(0, 5.6, -28, 8, 2.4, 3.0, darkTrimMat); // Lintel above portal

    // Outer Left, Right & Rear Fortress Walls
    addWall(-23, 3.4, -66, 2.5, 6.8, 76);
    addWall(23, 3.4, -66, 2.5, 6.8, 76);
    addWall(0, 3.4, -103, 48, 6.8, 3.0);

    // Inner Partition Wall at z = -56 separating Entry Hall & Shtayner's Command Vault (doorway x = -4.5..+4.5)
    addWall(-13.5, 3.2, -56, 18, 6.4, 2.2, darkTrimMat);
    addWall(13.5, 3.2, -56, 18, 6.4, 2.2, darkTrimMat);

    // Structural Pillars inside Vault
    for (const [px, pz] of [[-10, -72], [10, -72], [-10, -90], [10, -90]]) {
      addWall(px, 3.2, pz, 2.0, 6.4, 2.0, darkTrimMat);
    }

    // Thick Reinforced Concrete Bunker Roof + Sloped Overburden Cap + Dual Volumetric Searchlights!
    addWall(0, 7.1, -66, 50, 1.4, 78, concreteMat, false);
    addWall(0, 8.4, -68, 38, 1.4, 62, darkTrimMat, false);
    const roofSL = createBunkerSearchlightRig(0, 9.1, -34, 0xe2eeff);
    bunker.add(roofSL.rig);
    this.searchlights.push(roofSL);

    // Warm Bright Tungsten Bunker Ceiling Lights (ZERO dark corners!)
    const lightCoords = [
      [0, 5.2, -35], [-10, 5.2, -44], [10, 5.2, -44],
      [0, 5.4, -64], [-12, 5.4, -78], [12, 5.4, -78],
      [0, 5.4, -84], [0, 5.4, -96],
    ];
    for (const [lx, ly, lz] of lightCoords) {
      this.addWarmLantern(lx, ly, lz, 0xffc878, 4.2, 26);
    }

    // Furnish Command Vault with .GLB Props (Furniture, Radios, Secret Chest, Munitions Core)
    this.placeProp('map_furniture_b', -15, -78, 0.3);
    this.placeProp('map_furniture_b', 15, -78, -0.3);
    this.placeProp('map_treasure_chest', 0, -96, 0);
    this.placeProp('map_handheld_radio', -2.5, -96, 0.4);
    this.placeProp('map_weapons_pack', -16, -42, Math.PI * 0.5);
    this.placeProp('map_weapons_pack', 16, -42, -Math.PI * 0.5);

    // Central Demolition Munitions Core at (0, 0, -83) where player plants [E] Timed Charges!
    this.placeProp('map_weapon_crate', 0, -83, 0);
    this.placeProp('map_old_ammo_case', -1.8, -83, 0.2);
    this.placeProp('map_old_ammo_case', 1.8, -83, -0.2);
    this.placeProp('map_jerrycan', -0.9, -82, 0);
    this.placeProp('map_gas_canister', 0.9, -82, 0);
    this.placeProp('map_cartridge_box', 0, -83, 0, { yOffset: 0.45 });

    // Glowing Red/Amber Target Beacon above Demolition Core
    const coreBeacon = new THREE.Mesh(
      new THREE.BoxGeometry(0.6, 0.35, 0.6),
      new THREE.MeshBasicMaterial({ color: 0xff4422 })
    );
    coreBeacon.position.set(0, 1.05, -83);
    bunker.add(coreBeacon);

    this.interactables.push({
      type: 'plant_bunker_bomb',
      pos: new THREE.Vector3(0, 1.1, -83),
      radius: 4.2,
      beaconMesh: coreBeacon,
    });
  }

  // ==================== BLENDER 4.2 WW2_KIT INSTANCEDMESH & BATTLEFIELD INTEGRATOR ====================
  // Renders hundreds of Low-Poly pine trees, sandbags, hedgehogs, barbed wire, trenches, rocks & crates
  // in minimal draw calls (1 InstancedMesh per material primitive) with accurate WASM AABB collisions!
  placeInstancedKit(assetKey, placements, { solidOverride = null, colliderScaleXZ = null, castShadow = true } = {}) {
    if (!placements || placements.length === 0) return;
    const entry = this.assetManager.cache?.get(assetKey);
    if (!entry || !entry.root) return;

    const count = placements.length;
    // All kit primitives are flat solid colours. Bake their transforms and colours once.
    if (!entry.batchGeometry) {
      entry.root.updateMatrixWorld(true);
      const vertices=[], colors=[];
      entry.root.traverse(part=>{
        if(!part.isMesh) return;
        const geo=part.geometry, pos=geo.attributes.position;
        const vertex=new THREE.Vector3(), tint=part.material.color;
        for(let i=0;i<(geo.index?.count ?? pos.count);i++){
          vertex.fromBufferAttribute(pos,geo.index ? geo.index.getX(i) : i).applyMatrix4(part.matrixWorld);
          vertices.push(vertex.x,vertex.y,vertex.z);
          colors.push(tint.r,tint.g,tint.b);
        }
      });
      const geo=new THREE.BufferGeometry();
      geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
      geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
      geo.computeVertexNormals();
      entry.batchGeometry=geo;
      if(/bunker_main|pillbox_mg|watchtower_wood|ruined_house_eu|train_station_eu|aid_tent|signal_post|water_tower/.test(assetKey)){
        entry.parts=architecturalParts(vertices);
      }
    }
    this.kitMaterial ??= new THREE.MeshStandardMaterial({vertexColors:true,roughness:.93,flatShading:true});
    const im=new THREE.InstancedMesh(entry.batchGeometry,this.kitMaterial,count);
    im.name=assetKey;
    im.castShadow=castShadow && count<100;
    im.receiveShadow=true;
    const dummy=new THREE.Object3D();
    placements.forEach((p,i)=>{
      dummy.position.set(p.x,p.y,p.z);
      dummy.rotation.y=p.rotY || 0;
      dummy.scale.setScalar(p.scale || 1);
      dummy.updateMatrix();
      im.setMatrixAt(i,dummy.matrix);
    });
    this.mapGroup.add(im);
    if(assetKey==='kit_mill_sails'){
      this.millSails={mesh:im,transform:dummy};
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      im.frustumCulled=false;
    }

    const isSolid = solidOverride !== null ? solidOverride : Boolean(entry.spec?.solid);
    if (isSolid) {
      const dim = entry.dimensions || { x: 1.5, y: 1.5, z: 1.5 };
      const cScale = colliderScaleXZ ?? entry.spec?.colliderScaleXZ ?? 0.97;
      const matType = entry.spec?.materialType || 'stone';
      for (let i = 0; i < count; i++) {
        const p = placements[i];
        const s = p.scale || 1.0;
        const cos = Math.abs(Math.cos(p.rotY || 0));
        const sin = Math.abs(Math.sin(p.rotY || 0));
        const hx = Math.max(0.28, (dim.x * cos + dim.z * sin) * 0.5 * s * cScale);
        const hz = Math.max(0.28, (dim.x * sin + dim.z * cos) * 0.5 * s * cScale);
        const hy = Math.max(0.45, dim.y * s);
        if(assetKey==='kit_direction_post'){
          this.wasm.addCollider(p.x-.1,p.y,p.z-.1,p.x+.1,p.y+2.8,p.z+.1,{type:'prop',materialType:'wood'});
          continue;
        }
        if(assetKey==='kit_village_mill'){
          for(let tier=0;tier<4;tier++){
            const r=3.15-tier*.55;
            this.wasm.addCollider(p.x-r,p.y+tier*2.9,p.z-r,p.x+r,p.y+(tier+1)*2.9,p.z+r,
              {type:'prop',materialType:'stone'});
          }
          continue;
        }
        if(entry.parts){
          im.getMatrixAt(i,dummy.matrix);
          for(const part of entry.parts){
            const {min,max}=part.clone().applyMatrix4(dummy.matrix);
            this.wasm.addCollider(min.x,min.y,min.z,max.x,max.y,max.z,
              {type:'kit_prop',key:assetKey,materialType:matType});
          }
          continue;
        }
        if (assetKey === 'kit_trench_segment') {
          // Short wall sections follow bends without closing the channel.
          const slices=p.rotY ? 4 : 1;
          for(let j=0;j<slices;j++) for(const sign of [-1,1]){
            const offset=(j+.5)*8/slices-4;
            const x=p.x+Math.sin(p.rotY)*sign*1.51+Math.cos(p.rotY)*offset;
            const z=p.z+Math.cos(p.rotY)*sign*1.51-Math.sin(p.rotY)*offset;
            const w=4*cos/slices+.59*sin, d=4*sin/slices+.59*cos;
            this.wasm.addCollider(x-w,p.y-.1,z-d,x+w,p.y+(sign<0?1.76:1.42),z+d,
              {type:'kit_prop',key:assetKey,materialType:'wood'});
          }
          continue;
        }
        const pos=new THREE.Vector3(p.x,p.y+hy*.5,p.z);
        const meta={type:'kit_prop',key:assetKey,materialType:matType};
        const collider=this.wasm.addCollider(p.x-hx,p.y,p.z-hz,p.x+hx,p.y+hy,p.z+hz,meta);
        if(assetKey==='kit_ammo_crate' || assetKey==='kit_sandbag_wall'){
          this.cover.push({mesh:im,instance:i,collider,pos});
        }
        if(assetKey==='kit_fuel_barrel'){
          Object.assign(meta,{type:'explosive',mesh:{position:pos,visible:true},batch:im,instance:i,collider});
          this.explosives.push(meta);
        }
      }
    }
  }

  _populateWW2KitBattlefield(ch, rand) {
    const half = ch.mapSize * 0.5;
    const isPoligon = ch.id === 1;
    const isCity = ch.theme === 'snow_city' || ch.theme === 'frozen_village';
    const isDock = ch.theme === 'dockyard';
    const isBridge = ch.theme === 'river_bridge';
    const isBunker = ch.theme === 'shtayner_bunker';
    const isAirfield = ch.theme === 'airfield';
    const isForest = ch.theme === 'moonlit_forest' || ch.theme === 'trenches' || ch.theme === 'artillery_hill';

    const isClearZone = (x, z, roadHalfW = 9.0) => {
      if (Math.abs(x) < roadHalfW && z > -135 && z < 150) return false;
      if (isDock && z < -62) return false;
      if (isBridge && Math.abs(z) < 30) return false;
      if (isAirfield && Math.abs(x) < 22 && Math.abs(z) < 145) return false;
      if (isBunker && Math.abs(x) < 32 && z < -20 && z > -115) return false;
      if (isPoligon && Math.abs(x) < 34 && z > -95 && z < 115) return false;
      return true;
    };

    // 1. DENSE LOW-POLY PINE FORESTS & CHARRED WAR TREES (150–230 trees via InstancedMesh = 3 draw calls!)
    const pineCount = (isForest ? 250 : isCity || isDock ? 186 : 226)
      - (this.kitBatches.get('kit_pine_tree_ww2')?.length || 0);
    const pineList = [];
    const snags=[],trucks=[],posts=[],houses=[],forts=[],towers=[],stations=[];
    const reserved=(x,z)=>onRoad(x,z-half,6) ||
      [[-78,336,10,20],[-104,222,10,12],[79,330,15,20],[-70,96,20,20],
       [98,209,13,14],[73,91,14,13],[-102,206,16,10]].some(([cx,d,w,h])=>
         Math.abs(x-cx)<w && Math.abs(z-half-d)<h);
    const at=(list,x,z,rotY=0,scale=1,sink=.06)=>{
      list.push({x,z,y:this.getTerrainHeight(x,z)-sink,rotY,scale});
    };
    // Frame both checkpoint approaches, leaving the road and the left channel clear.
    for(let i=0;i<106;i++){
      const side=i%2?1:-1, z=half+8+rand()*403;
      let x=side*(46+rand()*(half-60));
      if(reserved(x,z))x=side*(half-12-rand()*16);
      at(pineList,x,z,rand()*6.28,1+rand()*.86,.19);
      if(i%3===0)at(snags,side*(36+rand()*11),z,rand()*6.28,1.15);
    }
    for(const line of [half+245,half+80]){
      at(forts,29,line+30,Math.PI);
      const sl=createBunkerSearchlightRig(26.8,this.getTerrainHeight(29,line+30)+5.2,line+31.6);
      this.mapGroup.add(sl.rig);
      this.searchlights.push(sl);
      at(posts,-37,line+11,Math.PI);
      at(towers,-16,line+37,Math.PI);
      if([7,10].includes(ch.id))at(stations,-45,line+65,Math.PI);
      else if([3,4,9,11,12,13].includes(ch.id))at(houses,-39,line+63,Math.PI);
      for(const side of [-1,1]){
        const z=line+(side<0?96:123), x=side*10;
        at(trucks,x,z,side*.32);
        this.fireColumns.push(new THREE.Vector3(x,this.getTerrainHeight(x,z)+1.2,z));
      }
    }
    for(const [key,list] of Object.entries({bunker_main:forts,pillbox_mg:posts,watchtower_wood:towers,
      ruined_house_eu:houses,train_station_eu:stations,ruined_truck_40s:trucks,dead_tree_war:snags})){
      this.placeInstancedKit('kit_'+key,list);
    }
    for (let i = 0; i < pineCount * 2 && pineList.length < pineCount; i++) {
      const onRim = i < pineCount * 0.65;
      let tx, tz;
      if (onRim) {
        const ang = rand() * Math.PI * 2;
        const rad = half * (0.64 + rand() * 0.30);
        tx = Math.sin(ang) * rad;
        tz = Math.cos(ang) * rad;
      } else {
        tx = (rand() - 0.5) * (ch.mapSize - 26);
        tz = (rand() - 0.5) * (ch.mapSize - 26);
      }
      if (!isClearZone(tx, tz, 14.0)) continue;
      const ty = this.getTerrainHeight(tx, tz);
      if (ty < -0.9) continue;
      pineList.push({ x: tx, y: ty - 0.12, z: tz, rotY: rand() * Math.PI * 2, scale: 0.85 + rand() * 0.65 });
    }
    this.placeInstancedKit('kit_pine_tree_ww2', pineList, { castShadow: false });

    const deadCount = isPoligon ? 12 : 42;
    const deadList = [];
    for (let i = 0; i < deadCount * 2 && deadList.length < deadCount; i++) {
      const tx = (rand() - 0.5) * (ch.mapSize - 34);
      const tz = (rand() - 0.5) * (ch.mapSize - 34);
      if (!isClearZone(tx, tz, 11.0)) continue;
      const ty = this.getTerrainHeight(tx, tz);
      if (ty < -0.8) continue;
      deadList.push({ x: tx, y: ty - 0.10, z: tz, rotY: rand() * Math.PI * 2, scale: 0.85 + rand() * 0.55 });
    }
    this.placeInstancedKit('kit_dead_tree_war', deadList, { castShadow: false });

    // 2. FACETED ROCK CLUSTERS ACROSS FLANKS & RIDGES (InstancedMesh)
    const rockCount = isPoligon ? 24 : 58;
    const rockList = [];
    for (let i = 0; i < rockCount * 2 && rockList.length < rockCount; i++) {
      const rx = (rand() - 0.5) * (ch.mapSize - 28);
      const rz = (rand() - 0.5) * (ch.mapSize - 28);
      if (!isClearZone(rx, rz, 10.5)) continue;
      const ry = this.getTerrainHeight(rx, rz);
      if (ry < -0.9) continue;
      rockList.push({ x: rx, y: ry - 0.14, z: rz, rotY: rand() * Math.PI * 2, scale: 0.75 + rand() * 0.85 });
    }
    for(let z=half+15;z<half+410;z+=21){
      for(const side of [-1,1]){
        for(let x=44+rand()*12;x<half-12;x+=23){
          const rz=z+rand()*5,angle=rand()*6,scale=1+rand()*.48;
          if(!reserved(side*x,rz))at(rockList,side*x,rz,angle,scale,.27);
        }
      }
    }
    for(let z=-half+18;z<half;z+=23){
      for(const side of [-1,1]) for(let dx=54;dx<half-12;dx+=23){
        const x=side*(dx+rand()*6);
        if(isClearZone(x,z) && this.getTerrainHeight(x,z)>-.8)at(rockList,x,z,rand()*6,1+rand()*.5,.19);
      }
    }
    this.placeInstancedKit('kit_rock_cluster', rockList, { castShadow: false });

    // 3. MODULAR TRENCH SEGMENTS, SANDBAG WALLS, CZECH HEDGEHOGS, BARBED WIRE, CRATES & BARRELS (Every 15–25m!)
    const trenchList = [];
    const sandbagList = [];
    const hedgeList = [];
    const wireList = [];
    const crateList = [];
    const barrelList = [];

    if (!isPoligon) {
      // Modular trench defensive lines across midfield & flank corridors
      const trenchBands = [-86, -44, -6, 38, 82];
      for (const bz of trenchBands) {
        if (isDock && bz < -64) continue;
        if (isBridge && Math.abs(bz) < 30) continue;
        if (isBunker && bz < -24) continue;
        for (const side of [-1, 1]) {
          for (let k = 0; k < 2; k++) {
            const tx = side * (16 + k * 9.5 + (rand() - 0.5) * 2.5);
            const tz = bz + (rand() - 0.5) * 4.0;
            const ty = this.getTerrainHeight(tx, tz);
            if (ty < -0.6) continue;
            trenchList.push({ x: tx, y: ty - 0.12, z: tz, rotY: 0, scale: 1.0 });
          }
        }
      }
    }

    // Tactical cover every 18–24m along combat lanes & approach
    const zStart = 112;
    const zEnd = isDock ? -58 : -118;
    for (let z = zStart; z >= zEnd; z -= 20) {
      if (isBridge && Math.abs(z) < 28) continue;
      if (isBunker && z < -26) continue;
      for (const side of [-1, 1]) {
        const sx = side * (10.5 + (Math.abs(z) % 18) * 0.55 + rand() * 5.0);
        const sy = this.getTerrainHeight(sx, z);
        if (sy < -0.8) continue;
        const rot = (rand() - 0.5) * 0.55;
        sandbagList.push({ x: sx, y: sy - 0.04, z, rotY: rot, scale: 1.0 });
        if (rand() < 0.65) {
          crateList.push({ x: sx + side * 1.8, y: this.getTerrainHeight(sx + side * 1.8, z + 1.2), z: z + 1.2, rotY: rand() * 3.14, scale: 1.0 });
        }
        if (rand() < 0.50) {
          barrelList.push({ x: sx - side * 1.9, y: this.getTerrainHeight(sx - side * 1.9, z + 0.8), z: z + 0.8, rotY: rand() * 3.14, scale: 1.0 });
        }
        // Czech hedgehogs & barbed wire along tank road shoulders and flanks
        const hx = side * (8.2 + rand() * 8.0);
        const hz = z - 8 + (rand() - 0.5) * 4;
        const hy = this.getTerrainHeight(hx, hz);
        if (hy > -0.7 && (!isPoligon || Math.abs(hx) > 22)) {
          hedgeList.push({ x: hx, y: hy - 0.03, z: hz, rotY: rand() * Math.PI, scale: 1.0 });
          wireList.push({ x: hx + side * 3.4, y: this.getTerrainHeight(hx + side * 3.4, hz), z: hz, rotY: (rand() - 0.5) * 0.35, scale: 1.0 });
        }
      }
    }

    for(let z=half+8;z<half+410;z+=8){
      if([half+245,half+80].some(line=>Math.abs(z-line)<11))continue;
      const x=-24+3*Math.sin(z*.08);
      at(trenchList,x,z,Math.PI/2+Math.atan(.24*Math.cos(z*.08)),1,.09);
    }
    for(let z=half+398;z>115;z-=20){
      if([half+245,half+80,120].some(line=>Math.abs(z-line)<7))continue;
      for(const side of [-1,1]){
        const x=side*(8+rand()*5);
        at(sandbagList,x,z,side*.12);
        at(crateList,x+side*1.2,z+1);
        if(rand()<.58)at(barrelList,x-side*1.5,z+1);
        at(hedgeList,side*7,z-8,rand()*3);
        at(wireList,side*11,z-8);
        if(side===1 && ![half+275,half+110].some(a=>Math.abs(a-z)<9))at(sandbagList,29,z);
      }
    }
    // Radio outposts share the same anchors as the sector objective markers.
    for(const [stage,offset] of [324,163,23].entries()){
      const side=(stage+ch.id)%2 ? -1 : 1;
      const x=13*side,z=half+offset;
      at(sandbagList,x,z-3);
      at(sandbagList,x+side*3,z,Math.PI/2);
      at(crateList,x+side*2,z+2);
      this.placeProp('map_handheld_radio',x+side*2,z+2,0,{yOffset:.47,solidOverride:false});
      this.addAmmoResupplyCrate(x-side*3,z+3);
    }
    // Small abandoned supply areas break up the long open flanks.
    for(let z=-half+26;z<half+400;z+=35){
      for(const side of [-1,1]){
        const x=side*(51+rand()*(half-80));
        if(!isClearZone(x,z) || this.getTerrainHeight(x,z)<-.8 || reserved(x,z))continue;
        at(sandbagList,x,z,0);
        at(crateList,x+1,z+1);
        at(crateList,x-.5,z+1,.16);
        at(hedgeList,x+5,z-3,rand()*3);
        if(rand()<.55)at(wireList,x-4,z-2);
        if(rand()<.35)at(barrelList,x-2,z+2);
      }
    }
    this.placeInstancedKit('kit_trench_segment', trenchList, { castShadow: false });
    this.placeInstancedKit('kit_sandbag_wall', sandbagList);
    this.placeInstancedKit('kit_czech_hedgehog', hedgeList);
    this.placeInstancedKit('kit_barbed_wire', wireList);
    this.placeInstancedKit('kit_ammo_crate', crateList);
    this.placeInstancedKit('kit_fuel_barrel', barrelList);

    // 4. HERO WW2_KIT LANDMARKS PER CHAPTER THEME (Hilltop Bunker + Searchlight, Pillboxes, Towers, Ruins, Station, Wrecked Trucks!)
    const placeBunkerWithSearchlight = (bx, bz, rotY = 0) => {
      const bObj = this.placeProp('kit_bunker_main', bx, bz, rotY);
      if (bObj) {
        const by = this.getTerrainHeight(bx, bz);
        const sl = createBunkerSearchlightRig(bx + 2.2 * Math.cos(rotY), by + 5.45, bz - 1.4 * Math.sin(rotY), 0xe6f0ff);
        this.mapGroup.add(sl.rig);
        this.searchlights.push(sl);
      }
    };

    if ([2, 4, 5, 8, 12, 13].includes(ch.id)) {
      // Hero hillside concrete bunker with sweeping volumetric searchlight (matches the Main Menu Banner!)
      placeBunkerWithSearchlight(26, -78, -0.35);
      if (ch.id === 8 || ch.id === 12 || ch.id === 13) {
        placeBunkerWithSearchlight(-28, -68, 0.38);
      }
    }

    if ([2, 4, 5, 8, 10, 12, 13].includes(ch.id)) {
      this.placeProp('kit_pillbox_mg', -22, -48, 0.25);
      this.placeProp('kit_pillbox_mg', 24, -36, -0.28);
      if (!isDock) this.placeProp('kit_pillbox_mg', -18, 22, 0.18);
    }

    if ([1, 6, 7, 9, 10, 12].includes(ch.id)) {
      this.placeProp('kit_watchtower_wood', -38, 44, 0.45);
      this.placeProp('kit_watchtower_wood', 38, -24, -0.45);
    }

    if ([3, 4, 11, 12].includes(ch.id)) {
      this.placeProp('kit_ruined_house_eu', -26, -18, 0.15);
      this.placeProp('kit_ruined_house_eu', 28, 14, -0.22);
      this.placeProp('kit_ruined_house_eu', -24, 52, 0.32);
      this.placeProp('kit_ruined_house_eu', 26, -62, -0.18);
    }

    if (ch.id === 7 || ch.id === 10) {
      this.placeProp('kit_train_station_eu', -26, -22, Math.PI * 0.5);
    }

    if ([3, 4, 5, 7, 9, 10, 11, 12].includes(ch.id)) {
      // Bombed 1940s military trucks with rising Low-Poly fire & dark smoke plumes for instant cover & atmosphere!
      const truckSpots = [[-11.5, 28, 0.52], [12.5, -24, -0.68]];
      for (const [tx, tz, trot] of truckSpots) {
        if (isBridge && Math.abs(tz) < 28) continue;
        this.placeProp('kit_ruined_truck_40s', tx, tz, trot);
        this.addBattlefieldFire(tx, tz);
      }
    }
  }
}
