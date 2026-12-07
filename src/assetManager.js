// src/assetManager.js
// Centralized GLB/GLTF Loader, DRACO Decoder, KHR_materials_pbrSpecularGlossiness Converter,
// Synty / BattleBit Low-Poly Flat-Shaded Material Normalizer, and THREE.Box3 Auto-Scaler

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { ASSET_MANIFEST, ALL_ASSET_KEYS } from './assetManifest.js';

function encodeAssetUrl(relPath) {
  return '/' + relPath.split('/').map((seg) => encodeURIComponent(seg)).join('/');
}

function downscaleTextureIfNeeded(tex, maxDim = 512) {
  if (!tex || !tex.image || tex.userData?.downscaled) return;
  const img = tex.image;
  const w = img.width || img.videoWidth || 0;
  const h = img.height || img.videoHeight || 0;
  if (w <= maxDim && h <= maxDim) return;

  try {
    const scale = maxDim / Math.max(w, h);
    const nw = Math.max(16, Math.round(w * scale));
    const nh = Math.max(16, Math.round(h * scale));
    const canvas = document.createElement('canvas');
    canvas.width = nw;
    canvas.height = nh;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, nw, nh);
    tex.image = canvas;
    tex.needsUpdate = true;
    tex.userData = { ...(tex.userData || {}), downscaled: true };
  } catch (_) {
    // Keep original texture if canvas draw fails
  }
}

function stylizeLowPolyMaterial(mat, maxTexDim = 512) {
  if (!mat) return mat;

  // Convert unlit basic materials (e.g. KHR_materials_unlit) into lit matte flat-shaded standard materials
  let stdMat = mat;
  if (mat.isMeshBasicMaterial) {
    stdMat = new THREE.MeshStandardMaterial({
      name: mat.name || 'converted_lowpoly',
      color: mat.color ? mat.color.clone() : new THREE.Color(0xffffff),
      map: mat.map || null,
      transparent: mat.transparent || false,
      opacity: mat.opacity !== undefined ? mat.opacity : 1.0,
      alphaTest: mat.alphaTest || 0,
      side: mat.side !== undefined ? mat.side : THREE.FrontSide,
    });
  }

  if (stdMat.map) {
    stdMat.map.colorSpace = THREE.SRGBColorSpace;
    downscaleTextureIfNeeded(stdMat.map, maxTexDim);
  }
  if (stdMat.normalMap) downscaleTextureIfNeeded(stdMat.normalMap, maxTexDim);
  if (stdMat.roughnessMap) downscaleTextureIfNeeded(stdMat.roughnessMap, maxTexDim);
  if (stdMat.metalnessMap) downscaleTextureIfNeeded(stdMat.metalnessMap, maxTexDim);
  if (stdMat.emissiveMap) downscaleTextureIfNeeded(stdMat.emissiveMap, maxTexDim);

  // Enforce Synty POLYGON War / BattleBit Low-Poly Flat-Shaded matte aesthetic
  if ('flatShading' in stdMat) stdMat.flatShading = true;
  if ('roughness' in stdMat) stdMat.roughness = Math.max(0.74, stdMat.roughness ?? 0.82);
  if ('metalness' in stdMat) stdMat.metalness = Math.min(0.24, stdMat.metalness ?? 0.1);
  if ('envMapIntensity' in stdMat) stdMat.envMapIntensity = 0.75;

  // Prevent overly dark albedo multipliers so no model looks pitch black
  if (stdMat.color) {
    const lum = stdMat.color.r * 0.299 + stdMat.color.g * 0.587 + stdMat.color.b * 0.114;
    if (!stdMat.map && lum < 0.04) {
      stdMat.color.offsetHSL(0, 0, 0.08);
    }
  }

  stdMat.needsUpdate = true;
  return stdMat;
}

function autoOrientWeapon(innerGroup) {
  innerGroup.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(innerGroup);
  const size = new THREE.Vector3();
  box.getSize(size);

  // Sort axes: longest -> Z (barrel), middle -> Y (grip-to-sight), shortest -> X (width)
  const dims = [
    { axis: 'x', val: size.x },
    { axis: 'y', val: size.y },
    { axis: 'z', val: size.z },
  ].sort((a, b) => b.val - a.val);

  const longest = dims[0].axis;
  const middle = dims[1].axis;

  // Build basis swap rotation if longest isn't already Z
  const rotHolder = new THREE.Group();
  rotHolder.add(innerGroup);

  if (longest === 'x') {
    // Barrel along X -> rotate Y by +90 deg so X becomes -Z/+Z
    innerGroup.rotation.y = Math.PI / 2;
    if (middle === 'z') {
      innerGroup.rotation.z = Math.PI / 2;
    }
  } else if (longest === 'y') {
    // Rigged guns with longest along Y -> pitch -90 deg around X so Y aligns with Z
    innerGroup.rotation.x = -Math.PI / 2;
    if (middle === 'x') {
      innerGroup.rotation.z = Math.PI / 2;
    }
  } else if (longest === 'z' && middle === 'x') {
    innerGroup.rotation.z = Math.PI / 2;
  }

  rotHolder.updateMatrixWorld(true);
  const b2 = new THREE.Box3().setFromObject(rotHolder);
  const minZ = b2.min.z;
  const maxZ = b2.max.z;
  const lenZ = Math.max(0.001, maxZ - minZ);

  // Sample vertex Y-spread near -Z end vs +Z end: muzzle end has much smaller vertical spread than stock/grip end
  let minYNegZ = Infinity, maxYNegZ = -Infinity, cntNeg = 0;
  let minYPosZ = Infinity, maxYPosZ = -Infinity, cntPos = 0;
  const v = new THREE.Vector3();

  rotHolder.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry?.attributes?.position) return;
    const pos = obj.geometry.attributes.position;
    const step = Math.max(1, Math.floor(pos.count / 400));
    for (let i = 0; i < pos.count; i += step) {
      v.fromBufferAttribute(pos, i).applyMatrix4(obj.matrixWorld);
      const t = (v.z - minZ) / lenZ;
      if (t < 0.22) {
        if (v.y < minYNegZ) minYNegZ = v.y;
        if (v.y > maxYNegZ) maxYNegZ = v.y;
        cntNeg++;
      } else if (t > 0.78) {
        if (v.y < minYPosZ) minYPosZ = v.y;
        if (v.y > maxYPosZ) maxYPosZ = v.y;
        cntPos++;
      }
    }
  });

  const spreadNeg = cntNeg > 2 ? maxYNegZ - minYNegZ : 1;
  const spreadPos = cntPos > 2 ? maxYPosZ - minYPosZ : 1;
  // In Three.js FPS camera space, forward is -Z, so the thinner muzzle end should be at -Z!
  if (spreadNeg > spreadPos * 1.12) {
    rotHolder.rotation.y = Math.PI;
  }

  return rotHolder;
}

export class AssetManager {
  constructor() {
    this.cache = new Map();       // key -> { root, dimensions, animations, hasSkinnedMesh, spec }
    this.inFlight = new Map();    // key -> Promise
    this.failedKeys = new Set();
    this.maxTextureDim = 512;

    this.dracoLoader = new DRACOLoader();
    this.dracoLoader.setDecoderPath('/draco/');

    this.gltfLoader = new GLTFLoader();
    this.gltfLoader.setDRACOLoader(this.dracoLoader);

    // Register KHR_materials_pbrSpecularGlossiness converter plugin so legacy Sketchfab GLBs load with 0 warnings
    this.gltfLoader.register(() => ({
      name: 'KHR_materials_pbrSpecularGlossiness',
      getMaterialType() {
        return THREE.MeshStandardMaterial;
      },
      extendParams(materialParams, materialDef, parser) {
        const ext = materialDef.extensions && materialDef.extensions.KHR_materials_pbrSpecularGlossiness;
        if (!ext) return Promise.resolve();
        materialParams.color = new THREE.Color(1, 1, 1);
        materialParams.opacity = 1.0;
        if (Array.isArray(ext.diffuseFactor)) {
          materialParams.color.fromArray(ext.diffuseFactor);
          materialParams.opacity = ext.diffuseFactor[3] !== undefined ? ext.diffuseFactor[3] : 1.0;
        }
        const gloss = ext.glossinessFactor !== undefined ? ext.glossinessFactor : 0.25;
        materialParams.roughness = Math.max(0.72, 1.0 - gloss * 0.45);
        materialParams.metalness = 0.12;
        const pending = [];
        if (ext.diffuseTexture !== undefined) {
          pending.push(parser.assignTexture(materialParams, 'map', ext.diffuseTexture, THREE.SRGBColorSpace));
        }
        return Promise.all(pending);
      },
    }));
  }

  setQuality(preset = 'HIGH') {
    if (preset === 'ULTRA') this.maxTextureDim = 1024;
    else if (preset === 'HIGH') this.maxTextureDim = 512;
    else this.maxTextureDim = 384;
  }

  isLoaded(key) {
    return this.cache.has(key);
  }

  getLoadedCount() {
    return this.cache.size;
  }

  async loadAsset(key) {
    if (this.cache.has(key)) return this.cache.get(key);
    if (this.inFlight.has(key)) return this.inFlight.get(key);

    const spec = ASSET_MANIFEST[key];
    if (!spec) throw new Error(`Unknown asset key: ${key}`);

    const url = encodeAssetUrl(spec.path);
    const promise = new Promise((resolve) => {
      this.gltfLoader.load(
        url,
        (gltf) => {
          const entry = this._normalizeLoadedGLTF(key, spec, gltf);
          this.cache.set(key, entry);
          this.inFlight.delete(key);
          resolve(entry);
        },
        undefined,
        (err) => {
          console.warn(`[AssetManager] Fallback geometry for ${key} (${spec.path}):`, err);
          this.failedKeys.add(key);
          const fallback = this._createProceduralFallback(key, spec);
          this.cache.set(key, fallback);
          this.inFlight.delete(key);
          resolve(fallback);
        }
      );
    });

    this.inFlight.set(key, promise);
    return promise;
  }

  _normalizeLoadedGLTF(key, spec, gltf) {
    const rawScene = gltf.scene || gltf.scenes[0];
    let meshCount = 0;
    let hasSkinnedMesh = false;

    rawScene.traverse((child) => {
      if (child.isMesh) {
        meshCount++;
        if (child.isSkinnedMesh) hasSkinnedMesh = true;
      }
    });

    const castShadows = meshCount <= 260;
    rawScene.traverse((child) => {
      if (!child.isMesh) return;
      if (Array.isArray(child.material)) {
        child.material = child.material.map((m) => stylizeLowPolyMaterial(m, this.maxTextureDim));
      } else {
        child.material = stylizeLowPolyMaterial(child.material, this.maxTextureDim);
      }
      child.castShadow = castShadows;
      child.receiveShadow = true;
      child.frustumCulled = true;
    });

    let aligned = rawScene;
    if (spec.category === 'weapon') {
      aligned = autoOrientWeapon(rawScene);
    } else if (spec.category === 'vehicle') {
      rawScene.updateMatrixWorld(true);
      const preBox = new THREE.Box3().setFromObject(rawScene);
      const preSize = new THREE.Vector3();
      preBox.getSize(preSize);
      const holder = new THREE.Group();
      holder.add(rawScene);
      if (preSize.x > preSize.z * 1.18) {
        rawScene.rotation.y = Math.PI / 2;
      }
      aligned = holder;
    }

    const pivotRoot = new THREE.Group();
    pivotRoot.name = `asset_${key}`;
    pivotRoot.add(aligned);
    pivotRoot.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(aligned);
    const size = new THREE.Vector3();
    box.getSize(size);

    let scale = 1.0;
    if (spec.targetHeight && size.y > 0.0001) {
      scale = spec.targetHeight / size.y;
    } else if (spec.targetSpan) {
      const maxDim = Math.max(size.x, size.y, size.z, 0.0001);
      scale = spec.targetSpan / maxDim;
    }

    aligned.scale.multiplyScalar(scale);
    pivotRoot.updateMatrixWorld(true);

    const normBox = new THREE.Box3().setFromObject(aligned);
    const normSize = new THREE.Vector3();
    const normCenter = new THREE.Vector3();
    normBox.getSize(normSize);
    normBox.getCenter(normCenter);

    if (spec.category === 'weapon') {
      // Center grip/receiver near origin for FPS viewmodel & weapon rack placement
      aligned.position.x -= normCenter.x;
      aligned.position.y -= normCenter.y;
      aligned.position.z -= normCenter.z;
    } else {
      // Exact ground contact: bottom rests cleanly at y = 0, centered on X and Z!
      aligned.position.x -= normCenter.x;
      aligned.position.z -= normCenter.z;
      aligned.position.y -= normBox.min.y;
    }

    pivotRoot.updateMatrixWorld(true);

    return {
      key,
      spec,
      root: pivotRoot,
      dimensions: {
        x: Math.max(0.15, normSize.x),
        y: Math.max(0.15, normSize.y),
        z: Math.max(0.15, normSize.z),
      },
      animations: gltf.animations || [],
      hasSkinnedMesh,
      meshCount,
    };
  }

  _createProceduralFallback(key, spec) {
    const group = new THREE.Group();
    const h = spec.targetHeight || (spec.targetSpan ? spec.targetSpan * 0.5 : 1.8);
    const w = spec.targetSpan || 1.0;
    const mat = new THREE.MeshStandardMaterial({
      color: 0x5c664e,
      roughness: 0.85,
      metalness: 0.1,
      flatShading: true,
    });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w * 0.6, h, w), mat);
    if (spec.category !== 'weapon') mesh.position.y = h * 0.5;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return {
      key,
      spec,
      root: group,
      dimensions: { x: w * 0.6, y: h, z: w },
      animations: [],
      hasSkinnedMesh: false,
      meshCount: 1,
    };
  }

  async loadBatch(keys, onProgress = null) {
    const unique = [...new Set(keys.filter((k) => ASSET_MANIFEST[k]))];
    const total = unique.length;
    if (total === 0) {
      if (onProgress) onProgress(100, 'Ready', 0, 0);
      return;
    }

    let completed = 0;
    const concurrency = 5;
    let cursor = 0;

    const worker = async () => {
      while (cursor < total) {
        const idx = cursor++;
        const key = unique[idx];
        const fileName = ASSET_MANIFEST[key].path.split('/').pop();
        if (onProgress) {
          const pct = Math.min(99, Math.round((completed / total) * 100));
          onProgress(pct, fileName, completed, total);
        }
        await this.loadAsset(key);
        completed++;
        if (onProgress) {
          const pct = Math.round((completed / total) * 100);
          onProgress(pct, fileName, completed, total);
        }
      }
    };

    const workers = [];
    for (let i = 0; i < Math.min(concurrency, total); i++) {
      workers.push(worker());
    }
    await Promise.all(workers);
  }

  startBackgroundPrefetch(onAssetLoaded = null) {
    if (this._prefetchRunning) return;
    this._prefetchRunning = true;

    const step = async () => {
      const nextKey = ALL_ASSET_KEYS.find((k) => !this.cache.has(k) && !this.inFlight.has(k));
      if (!nextKey) {
        this._prefetchRunning = false;
        return;
      }
      await this.loadAsset(nextKey);
      if (onAssetLoaded) onAssetLoaded(this.cache.size, ALL_ASSET_KEYS.length, nextKey);
      setTimeout(step, 80);
    };
    setTimeout(step, 500);
  }

  async loadAll92Assets(onProgress = null) {
    await this.loadBatch(ALL_ASSET_KEYS, onProgress);
    return {
      total: ALL_ASSET_KEYS.length,
      loaded: this.cache.size,
      failed: [...this.failedKeys],
    };
  }

  cloneAsset(key) {
    const entry = this.cache.get(key);
    if (!entry) return null;
    const clone = entry.hasSkinnedMesh
      ? SkeletonUtils.clone(entry.root)
      : entry.root.clone(true);
    return {
      object: clone,
      dimensions: { ...entry.dimensions },
      animations: entry.animations,
      spec: entry.spec,
    };
  }
}
