// src/mapBuilder.js
// Large (320m–450m) Low-Poly Flat-Shaded WWII Map Constructor
// Uses ALL 39 .glb models from `xarita uchun/` + weapon racks, trenches, river bridge,
// railway yard, harbor sea, shooting range targets, and Ch.13 General Shtayner's Command Bunker!

import * as THREE from 'three';
import { WEAPON_CATALOG } from './weapons.js';

function pseudoRand(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export class WW2MapBuilder {
  constructor({ scene, assetManager, wasm, vehicles, soldiers }) {
    this.scene = scene;
    this.assetManager = assetManager;
    this.wasm = wasm;
    this.vehicles = vehicles;
    this.soldiers = soldiers;

    this.mapGroup = new THREE.Group();
    this.scene.add(this.mapGroup);

    this.currentChapter = null;
    this.interactables = []; // { type, pos, radius, labelKey, extraLabel, weaponId, used, mesh }
    this.shootingTargets = [];
    this.fireColumns = [];
    this.bunkerComplexGroup = null;
    this.bunkerCenter = new THREE.Vector3(0, 2, -80);
  }

  clear() {
    while (this.mapGroup.children.length > 0) {
      const ch = this.mapGroup.children.pop();
      this.mapGroup.remove(ch);
    }
    this.interactables.length = 0;
    this.shootingTargets.length = 0;
    this.fireColumns.length = 0;
    this.bunkerComplexGroup = null;
  }

  getTerrainHeight(x, z) {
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
      return hill + rimLift * 0.5;
    }

    if (theme === 'trenches') {
      // Carved zig-zag trench lines at z = 65, z = 10, z = -45 and connecting communication trench x = -8..8
      let h = Math.sin(x * 0.04) * Math.cos(z * 0.04) * 0.8 + rimLift;
      const inCrossTrench =
        Math.abs(z - 65 - Math.sin(x * 0.18) * 3) < 2.4 ||
        Math.abs(z - 10 - Math.sin(x * 0.18) * 3) < 2.4 ||
        Math.abs(z + 45 - Math.sin(x * 0.18) * 3) < 2.4;
      const inCommTrench = Math.abs(x - Math.sin(z * 0.12) * 5) < 2.2 && z > -55 && z < 75;
      if ((inCrossTrench && Math.abs(x) < 75) || inCommTrench) {
        h = -1.15;
      }
      return h;
    }

    // Default frontline hills & subtle shell craters (city_snow, tank_ambush, moonlit_forest, frozen_village, fortress_breach)
    const centerFlatten = Math.min(1, Math.hypot(x, z) / 28);
    const wave =
      (Math.sin(x * 0.028) * Math.cos(z * 0.031) * 1.8 +
        Math.sin(x * 0.07 + z * 0.06) * 0.55) *
      centerFlatten;
    return wave + rimLift;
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

    // 1. Build Low-Poly Flat-Shaded Terrain Mesh with crisp matte vertex colors
    this._buildLowPolyTerrain(chapter, rand);

    // 2. Map Perimeter Invisible Bounds so player stays inside the 320m–450m sector
    const wallB = half - 8;
    this.wasm.addCollider(-half, -10, -half, -wallB, 40, half, { type: 'border' });
    this.wasm.addCollider(wallB, -10, -half, half, 40, half, { type: 'border' });
    this.wasm.addCollider(-half, -10, -half, half, 40, -wallB, { type: 'border' });
    this.wasm.addCollider(-half, -10, wallB, half, 40, half, { type: 'border' });

    // 3. Build Chapter-Specific Architecture, GLB Landmarks, Bunkers, Vehicles & Objectives
    const result = this._populateChapterWorld(chapter, rand);

    return result;
  }

  _buildLowPolyTerrain(chapter, rand) {
    const size = chapter.mapSize;
    const segs = Math.round(size / 5.5);
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);

    // Theme matte palettes (Synty POLYGON War / BattleBit crisp matte colors)
    const palettes = {
      snow: { base: new THREE.Color(0xdce4ea), road: new THREE.Color(0x7c8287), high: new THREE.Color(0xf0f5fa) },
      mud: { base: new THREE.Color(0x635943), road: new THREE.Color(0x473e2f), high: new THREE.Color(0x767a52) },
      steppe: { base: new THREE.Color(0x7e7b52), road: new THREE.Color(0x635843), high: new THREE.Color(0x968e63) },
      forest: { base: new THREE.Color(0x465942), road: new THREE.Color(0x574f40), high: new THREE.Color(0x5b6e52) },
      concrete: { base: new THREE.Color(0x6f7863), road: new THREE.Color(0x7b7e7c), high: new THREE.Color(0x838a73) },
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

      const onRoad = Math.abs(vx) < 6.5 || (chapter.theme === 'airfield' && Math.abs(vx) < 16 && Math.abs(vz) < 145);
      if (vy < -0.7) {
        c.copy(pal.road).multiplyScalar(0.85);
      } else if (onRoad) {
        c.copy(pal.road);
      } else if (vy > 4.0) {
        c.copy(pal.high);
      } else {
        c.copy(pal.base);
      }
      // Subtle low-poly facet tint variation
      const jitter = (rand() - 0.5) * 0.05;
      colors[i * 3 + 0] = THREE.MathUtils.clamp(c.r + jitter, 0, 1);
      colors[i * 3 + 1] = THREE.MathUtils.clamp(c.g + jitter, 0, 1);
      colors[i * 3 + 2] = THREE.MathUtils.clamp(c.b + jitter, 0, 1);
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      flatShading: true,
      roughness: 0.9,
      metalness: 0.04,
    });
    const terrain = new THREE.Mesh(geo, mat);
    terrain.receiveShadow = true;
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
      waterGeo.computeVertexNormals();
      const waterMat = new THREE.MeshStandardMaterial({
        color: 0x356584,
        roughness: 0.42,
        metalness: 0.18,
        flatShading: true,
      });
      const water = new THREE.Mesh(waterGeo, waterMat);
      water.position.set(0, -1.45, chapter.theme === 'river_bridge' ? 0 : -155);
      this.mapGroup.add(water);
    }
  }

  placeProp(assetKey, x, z, rotY = 0, { yOffset = 0, scaleMult = 1.0, solidOverride = null, meta = null } = {}) {
    const cloned = this.assetManager.cloneAsset(assetKey);
    if (!cloned) return null;

    const y = this.getTerrainHeight(x, z) + yOffset;
    const obj = cloned.object;
    if (scaleMult !== 1.0) obj.scale.multiplyScalar(scaleMult);
    obj.position.set(x, y, z);
    obj.rotation.y = rotY;
    this.mapGroup.add(obj);

    const isSolid = solidOverride !== null ? solidOverride : Boolean(cloned.spec.solid);
    if (isSolid) {
      obj.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(obj);
      const shrink = cloned.spec.colliderScaleXZ || 0.92;
      const cx = (box.min.x + box.max.x) * 0.5;
      const cz = (box.min.z + box.max.z) * 0.5;
      const hx = (box.max.x - box.min.x) * 0.5 * shrink;
      const hz = (box.max.z - box.min.z) * 0.5 * shrink;

      this.wasm.addCollider(
        cx - hx,
        box.min.y,
        cz - hz,
        cx + hx,
        box.max.y,
        cz + hz,
        meta || { type: 'prop', assetKey, materialType: cloned.spec.materialType || 'stone' },
        1.0
      );
    }
    // Automatically register mountable Heavy MGs & Field Artillery cannons for Battlefield-style [E] Mounting!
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
    return obj;
  }

  spawnDroppedLoot(weaponId, pos, withGrenade = false) {
    const def = WEAPON_CATALOG[weaponId];
    if (!def) return;
    const y = this.getTerrainHeight(pos.x, pos.z);
    const group = new THREE.Group();
    group.position.set(pos.x, y + 0.16, pos.z);

    const cloned = this.assetManager.cloneAsset(def.assetKey);
    if (cloned) {
      const gun = cloned.object;
      gun.rotation.z = Math.PI * 0.5;
      gun.rotation.y = Math.random() * Math.PI * 2;
      group.add(gun);
    }

    // Subtle glowing tactical loot ring so players spot dropped enemy weapons/grenades easily
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.58, 12),
      new THREE.MeshBasicMaterial({ color: 0xe2b453, side: THREE.DoubleSide, transparent: true, opacity: 0.72 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = -0.1;
    group.add(ring);

    this.mapGroup.add(group);
    this.interactables.push({
      type: 'dropped_loot',
      weaponId,
      withGrenade,
      extraLabel: withGrenade ? `${def.name} + F-1` : def.name,
      pos: new THREE.Vector3(pos.x, y + 0.5, pos.z),
      radius: 2.8,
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

    const light = new THREE.PointLight(color, intensity, distance, 1.4);
    light.position.set(x, y - 0.1, z);
    this.mapGroup.add(light);
  }

  addBattlefieldFire(x, z) {
    const y = this.getTerrainHeight(x, z);
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.65, 1.5, 5),
      new THREE.MeshBasicMaterial({ color: 0xff7b29 })
    );
    flame.position.set(x, y + 0.75, z);
    this.mapGroup.add(flame);
    this.addWarmLantern(x, y + 1.6, z, 0xff8533, 2.8, 18);
    this.fireColumns.push(new THREE.Vector3(x, y + 1.0, z));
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

  updateDynamicProps(dt) {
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

    // Spawn rising smoke puffs from battlefield fire columns into WASM particle engine
    for (let i = 0; i < this.fireColumns.length; i++) {
      if (Math.random() < dt * 7) {
        const fc = this.fireColumns[i];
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

  _scatterPerimeterForestAndRocks(chapter, rand, treeCount = 46, rockCount = 24) {
    const half = chapter.mapSize * 0.44;
    if (this.assetManager.isLoaded('map_tree')) {
      for (let i = 0; i < treeCount; i++) {
        const ang = (i / treeCount) * Math.PI * 2 + rand() * 0.2;
        const dist = 55 + rand() * (half - 55);
        const tx = Math.cos(ang) * dist;
        const tz = Math.sin(ang) * dist;
        if (Math.abs(tx) < 16) continue; // Keep central road/sightline clear
        this.placeProp('map_tree', tx, tz, rand() * Math.PI * 2, { scaleMult: 0.85 + rand() * 0.45 });
      }
    }
    if (this.assetManager.isLoaded('map_rocks')) {
      for (let i = 0; i < rockCount; i++) {
        const rx = (rand() * 2 - 1) * (half - 18);
        const rz = (rand() * 2 - 1) * (half - 18);
        if (Math.hypot(rx, rz - 110) < 18) continue;
        this.placeProp('map_rocks', rx, rz, rand() * Math.PI * 2, { scaleMult: 0.8 + rand() * 0.6 });
      }
    }
  }

  _populateChapterWorld(ch, rand) {
    const playerSpawn = new THREE.Vector3(0, 0, 118);
    let objectivePos = new THREE.Vector3(0, 0, -108);

    // ==================== CHAPTER 01: WWII POLIGON (PROVING GROUND) ====================
    if (ch.id === 1) {
      playerSpawn.set(0, 0, 95);
      objectivePos.set(0, 0, -108);

      // Armory Weapon Showcase Racks — ALL 17 .GLB Firearms available to test!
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
      this._scatterPerimeterForestAndRocks(ch, rand, 44, 18);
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
      this._scatterPerimeterForestAndRocks(ch, rand, 38, 24);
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
      this._scatterPerimeterForestAndRocks(ch, rand, 40, 22);
    }

    // ==================== CHAPTER 05: ARMORED TANK AMBUSH ====================
    else if (ch.id === 5) {
      playerSpawn.set(0, 0, 145);
      objectivePos.set(0, 0, -95);

      this.addAmmoResupplyCrate(-5, 134);
      this.addWeaponPickupStation('pzb39', 0, 134);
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
      this._scatterPerimeterForestAndRocks(ch, rand, 32, 34);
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
      this.addWeaponPickupStation('browning_m1917', 5, 128);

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
      this._scatterPerimeterForestAndRocks(ch, rand, 36, 36);
    }

    // ==================== CHAPTER 09: FORWARD AIRFIELD RAID ====================
    else if (ch.id === 9) {
      playerSpawn.set(0, 0, 150);
      objectivePos.set(0, 0, -102);

      this.addAmmoResupplyCrate(-5, 138);
      this.addWeaponPickupStation('thompson_m1a1', 5, 138);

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
      this.addWeaponPickupStation('m1_garand', 5, 120);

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
      this.vehicles.spawnVehicle({ assetKey: 'veh_m41_bulldog', x: 14, z: 88, rotY: Math.PI, faction: 'allied', combatActive: true, getTerrainHeight: (x, z) => this.getTerrainHeight(x, z) });
      this.vehicles.spawnVehicle({ assetKey: 'veh_panzer4', x: -10, z: -72, rotY: 0.1, faction: 'axis', combatActive: true, hp: 340, getTerrainHeight: (x, z) => this.getTerrainHeight(x, z) });
      this.vehicles.spawnVehicle({ assetKey: 'veh_panzer2', x: 14, z: -38, rotY: -0.15, faction: 'axis', combatActive: true, hp: 240, getTerrainHeight: (x, z) => this.getTerrainHeight(x, z) });

      this.addBattlefieldFire(0, -18);
      this.vehicles.spawnAirChoreography(ch.airEvent || 'none', ['air_p40_warhawk'], ch.mapSize);
      this._scatterPerimeterForestAndRocks(ch, rand, 46, 24);
    }

    // ==================== CHAPTER 12: OUTER FORTRESS BREACH ====================
    else if (ch.id === 12) {
      playerSpawn.set(0, 0, 142);
      objectivePos.set(0, 0, -112);

      this.addAmmoResupplyCrate(-5, 130);
      this.addWeaponPickupStation('pzb39', 5, 130);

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
      this._scatterPerimeterForestAndRocks(ch, rand, 24, 34);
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
      this._scatterPerimeterForestAndRocks(ch, rand, 28, 28);
    }

    this._addFrontlineFortifications(ch, rand);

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

    const eCount = ch.enemyCount || 0;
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

      this.soldiers.spawnEnemy({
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
      bossUnit = this.soldiers.spawnEnemy({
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

    // Thick Reinforced Concrete Bunker Roof + Sloped Overburden Cap
    addWall(0, 7.1, -66, 50, 1.4, 78, concreteMat, false);
    addWall(0, 8.4, -68, 38, 1.4, 62, darkTrimMat, false);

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
}
