// src/assetManager.js
// Centralized GLB/GLTF Loader, DRACO Decoder, KHR_materials_pbrSpecularGlossiness Fix,
// Anti-White-Weapon Gunmetal/Walnut PBR Calibrator, Flat-Shaded BattleBit Stylizer & THREE.Box3 Auto-Scaler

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
    // Keep original texture
  }
}

const WOOD_HINTS = /wood|stock|grip|handle|handguard|furniture|walnut|oak|brown|butt|forend/i;
const STEEL_HINTS = /steel|metal|iron|barrel|bolt|mag|drum|receiver|sight|trigger|muzzle|slide|gun|black|dark|chrome|brass/i;

function stylizeLowPolyMaterial(mat, maxTexDim = 512, isWeapon = false, meshName = '', meshIdx = 0) {
  if (!mat) return mat;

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

  // Ensure crisp sRGB color space on all diffuse textures
  if (stdMat.map) {
    stdMat.map.colorSpace = THREE.SRGBColorSpace;
    downscaleTextureIfNeeded(stdMat.map, maxTexDim);
  }
  if (stdMat.normalMap) downscaleTextureIfNeeded(stdMat.normalMap, maxTexDim);
  if (stdMat.roughnessMap) downscaleTextureIfNeeded(stdMat.roughnessMap, maxTexDim);
  if (stdMat.metalnessMap) downscaleTextureIfNeeded(stdMat.metalnessMap, maxTexDim);

  // Eliminate blown-out emissive glow that causes washed-out white surfaces
  if (stdMat.emissive && !stdMat.emissiveMap) {
    stdMat.emissive.setHex(0x000000);
    stdMat.emissiveIntensity = 0;
  }

  // Enforce Synty POLYGON War / BattleBit Low-Poly Flat-Shaded aesthetic
  if ('flatShading' in stdMat) stdMat.flatShading = true;

  if (isWeapon) {
    const label = `${stdMat.name || ''} ${meshName || ''}`;
    const hasMap = Boolean(stdMat.map);
    const col = stdMat.color || new THREE.Color(0xffffff);
    const lum = col.r * 0.299 + col.g * 0.587 + col.b * 0.114;

    if (!hasMap && (lum > 0.62 || (col.r > 0.72 && col.g > 0.72 && col.b > 0.72))) {
      // FIX WHITE / WASHED-OUT .GLB WEAPON BUG:
      // Calibrate untextured bright white materials to oiled dark gunmetal steel or rich dark walnut wood!
      const isWood = WOOD_HINTS.test(label) || (!STEEL_HINTS.test(label) && meshIdx % 4 === 1);
      if (isWood) {
        stdMat.color.setHex(0x4c301c); // Rich dark walnut wood
        stdMat.metalness = 0.08;
        stdMat.roughness = 0.72;
      } else {
        stdMat.color.setHex(0x2d3239); // Dark oiled gunmetal steel
        stdMat.metalness = 0.48;
        stdMat.roughness = 0.50;
      }
    } else if (!hasMap) {
      // Preserve intentional dark wood / metal diffuseFactor colors while calibrating PBR ranges
      const isWarmWood = col.r > col.b * 1.25 && col.r > 0.18;
      stdMat.metalness = isWarmWood ? 0.08 : 0.44;
      stdMat.roughness = isWarmWood ? 0.70 : 0.52;
    } else {
      // Textured weapon: calibrate metalness/roughness & prevent blown-out brightness
      stdMat.metalness = 0.36;
      stdMat.roughness = 0.58;
      if (lum > 0.92) stdMat.color.setHex(0xd8d8d6);
    }
    stdMat.envMapIntensity = 0.55;
  } else {
    // Matte Low-Poly Flat-Shaded military surface standard (roughness 0.82-0.95, low metalness 0.05-0.20)
    if ('roughness' in stdMat) stdMat.roughness = THREE.MathUtils.clamp(Math.max(0.84, stdMat.roughness ?? 0.88), 0.82, 0.95);
    if ('metalness' in stdMat) stdMat.metalness = THREE.MathUtils.clamp(stdMat.metalness ?? 0.08, 0.05, 0.20);
    if ('envMapIntensity' in stdMat) stdMat.envMapIntensity = 0.58;
  }

  stdMat.needsUpdate = true;
  return stdMat;
}

function autoOrientWeapon(innerGroup) {
  innerGroup.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(innerGroup);
  const size = new THREE.Vector3();
  box.getSize(size);

  const dims = [
    { axis: 'x', val: size.x },
    { axis: 'y', val: size.y },
    { axis: 'z', val: size.z },
  ].sort((a, b) => b.val - a.val);

  const longest = dims[0].axis;
  const middle = dims[1].axis;

  const rotHolder = new THREE.Group();
  rotHolder.add(innerGroup);

  if (longest === 'x') {
    innerGroup.rotation.y = Math.PI / 2;
    if (middle === 'z') innerGroup.rotation.z = Math.PI / 2;
  } else if (longest === 'y') {
    innerGroup.rotation.x = -Math.PI / 2;
    if (middle === 'x') innerGroup.rotation.z = Math.PI / 2;
  } else if (longest === 'z' && middle === 'x') {
    innerGroup.rotation.z = Math.PI / 2;
  }

  rotHolder.updateMatrixWorld(true);
  const b2 = new THREE.Box3().setFromObject(rotHolder);
  const minZ = b2.min.z;
  const maxZ = b2.max.z;
  const lenZ = Math.max(0.001, maxZ - minZ);
  const midY = (b2.min.y + b2.max.y) * 0.5;

  // Compare outermost 14% tip cross-section (muzzle barrel is always slender, stock/grip end is taller!)
  let minYNeg = Infinity, maxYNeg = -Infinity, cntNeg = 0;
  let minYPos = Infinity, maxYPos = -Infinity, cntPos = 0;
  let topCount = 0, botCount = 0;
  const v = new THREE.Vector3();

  rotHolder.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry?.attributes?.position) return;
    const pos = obj.geometry.attributes.position;
    const step = Math.max(1, Math.floor(pos.count / 500));
    for (let i = 0; i < pos.count; i += step) {
      v.fromBufferAttribute(pos, i).applyMatrix4(obj.matrixWorld);
      const t = (v.z - minZ) / lenZ;
      if (t < 0.16) {
        if (v.y < minYNeg) minYNeg = v.y;
        if (v.y > maxYNeg) maxYNeg = v.y;
        cntNeg++;
      } else if (t > 0.84) {
        if (v.y < minYPos) minYPos = v.y;
        if (v.y > maxYPos) maxYPos = v.y;
        cntPos++;
      }
      if (v.y > midY) topCount++;
      else botCount++;
    }
  });

  const spreadNeg = cntNeg > 1 ? maxYNeg - minYNeg : 1;
  const spreadPos = cntPos > 1 ? maxYPos - minYPos : 1;

  // Slender muzzle MUST point forward (-Z in Three.js FPS camera space!)
  if (spreadNeg > spreadPos * 1.06) {
    rotHolder.rotation.y = Math.PI;
  }

  return rotHolder;
}

export class AssetManager {
  constructor() {
    this.cache = new Map();
    this.inFlight = new Map();
    this.failedKeys = new Set();
    this.maxTextureDim = 512;

    this.dracoLoader = new DRACOLoader();
    this.dracoLoader.setDecoderPath('/draco/');

    this.gltfLoader = new GLTFLoader();
    this.gltfLoader.setDRACOLoader(this.dracoLoader);

    // Fixed KHR_materials_pbrSpecularGlossiness plugin that preserves diffuseFactor colors!
    this.gltfLoader.register((parser) => ({
      name: 'KHR_materials_pbrSpecularGlossiness',
      getMaterialType() {
        return THREE.MeshStandardMaterial;
      },
      extendMaterialParams(materialIndex, materialParams) {
        const materialDef = parser.json.materials[materialIndex];
        const ext = materialDef?.extensions?.KHR_materials_pbrSpecularGlossiness;
        if (!ext) return Promise.resolve();

        materialParams.color = new THREE.Color(1, 1, 1);
        materialParams.opacity = 1.0;
        if (Array.isArray(ext.diffuseFactor)) {
          materialParams.color.setRGB(
            ext.diffuseFactor[0],
            ext.diffuseFactor[1],
            ext.diffuseFactor[2]
          );
          if (ext.diffuseFactor[3] !== undefined) materialParams.opacity = ext.diffuseFactor[3];
        }
        const gloss = ext.glossinessFactor !== undefined ? ext.glossinessFactor : 0.3;
        materialParams.roughness = Math.max(0.55, 1.0 - gloss * 0.45);
        materialParams.metalness = 0.25;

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
        () => {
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

    const isWeapon = spec.category === 'weapon';
    const castShadows = !isWeapon && meshCount <= 140;
    let mIdx = 0;

    rawScene.traverse((child) => {
      if (!child.isMesh) return;
      const idx = mIdx++;
      if (Array.isArray(child.material)) {
        child.material = child.material.map((m) =>
          stylizeLowPolyMaterial(m, this.maxTextureDim, isWeapon, child.name, idx)
        );
      } else {
        child.material = stylizeLowPolyMaterial(child.material, this.maxTextureDim, isWeapon, child.name, idx);
      }
      child.castShadow = castShadows;
      child.receiveShadow = !isWeapon;
      // Never frustum-cull SkinnedMesh because procedural bone poses move vertices outside bind-pose bounds
      child.frustumCulled = !child.isSkinnedMesh;
    });

    let aligned = rawScene;
    if (isWeapon) {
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

    if (isWeapon) {
      aligned.position.x -= normCenter.x;
      aligned.position.y -= normCenter.y;
      aligned.position.z -= normCenter.z;
    } else {
      aligned.position.x -= normCenter.x;
      aligned.position.z -= normCenter.z;
      aligned.position.y -= normBox.min.y;
    }

    pivotRoot.updateMatrixWorld(true);

    // Collect real skeleton metadata for rigged characters
    let boneNames = [];
    if (hasSkinnedMesh) {
      const seenBones = new Set();
      pivotRoot.traverse((obj) => {
        if (obj.isSkinnedMesh && obj.skeleton?.bones) {
          for (const b of obj.skeleton.bones) {
            if (!seenBones.has(b.name)) {
              seenBones.add(b.name);
              boneNames.push(b.name);
            }
          }
        }
      });
    }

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
      boneNames,
      meshCount,
    };
  }

  _createProceduralFallback(key, spec) {
    const group = new THREE.Group();
    const h = spec.targetHeight || (spec.targetSpan ? spec.targetSpan * 0.5 : 1.8);
    const w = spec.targetSpan || 1.0;
    const mat = new THREE.MeshStandardMaterial({
      color: 0x4b5442,
      roughness: 0.85,
      metalness: 0.1,
      flatShading: true,
    });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w * 0.6, h, w), mat);
    if (spec.category !== 'weapon') mesh.position.y = h * 0.5;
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
      if (onProgress) onProgress(100);
      return;
    }

    let completed = 0;
    const concurrency = 8;
    let cursor = 0;

    const worker = async () => {
      while (cursor < total) {
        const idx = cursor++;
        const key = unique[idx];
        await this.loadAsset(key);
        completed++;
        if (onProgress) onProgress(Math.round((completed / total) * 100));
      }
    };

    const workers = [];
    for (let i = 0; i < Math.min(concurrency, total); i++) workers.push(worker());
    await Promise.all(workers);
  }

  startSilentBackgroundPreload(priorityKeys = []) {
    if (this._prefetchRunning) return;
    this._prefetchRunning = true;

    const ordered = [...new Set([...priorityKeys, ...ALL_ASSET_KEYS])].filter((k) => ASSET_MANIFEST[k]);
    let idx = 0;

    const step = async () => {
      while (idx < ordered.length && (this.cache.has(ordered[idx]) || this.inFlight.has(ordered[idx]))) {
        idx++;
      }
      if (idx >= ordered.length) {
        this._prefetchRunning = false;
        return;
      }
      const nextKey = ordered[idx++];
      await this.loadAsset(nextKey);
      setTimeout(step, 55);
    };
    setTimeout(step, 250);
  }

  cloneAsset(key) {
    const entry = this.cache.get(key);
    if (!entry) return null;
    // CRITICAL: Always use SkeletonUtils.clone() for rigged/skinned characters so each instance has an independent skeleton!
    const clone = entry.hasSkinnedMesh ? SkeletonUtils.clone(entry.root) : entry.root.clone(true);
    if (entry.hasSkinnedMesh) {
      clone.traverse((c) => {
        if (c.isSkinnedMesh) c.frustumCulled = false;
      });
    }
    return {
      object: clone,
      dimensions: { ...entry.dimensions },
      animations: entry.animations,
      hasSkinnedMesh: entry.hasSkinnedMesh,
      boneNames: entry.boneNames || [],
      spec: entry.spec,
    };
  }
}

export function resolveRigBones(root) {
  const bones = {};
  const matchers = [
    ['hips', /^(hips|pelvis|root)$/i],
    ['spine', /^(spine|spine_01)$/i],
    ['spine1', /^(spine1|spine_02)$/i],
    ['spine2', /^(spine2|spine_03|chest|upperchest)$/i],
    ['neck', /^neck$/i],
    ['head', /^head$/i],
    ['leftShoulder', /^(leftshoulder|shoulder_l|clavicle_l|l_shoulder|shoulder\.l)$/i],
    ['leftArm', /^(leftarm|leftupperarm|upperarm_l|upper_arm\.l|arm_l|l_upperarm)$/i],
    ['leftForeArm', /^(leftforearm|leftlowerarm|lowerarm_l|forearm\.l|forearm_l|l_forearm)$/i],
    ['leftHand', /^(lefthand|hand_l|hand\.l|l_hand)$/i],
    ['rightShoulder', /^(rightshoulder|shoulder_r|clavicle_r|r_shoulder|shoulder\.r)$/i],
    ['rightArm', /^(rightarm|rightupperarm|upperarm_r|upper_arm\.r|arm_r|r_upperarm)$/i],
    ['rightForeArm', /^(rightforearm|rightlowerarm|lowerarm_r|forearm\.r|forearm_r|r_forearm)$/i],
    ['rightHand', /^(righthand|hand_r|hand\.r|r_hand)$/i],
    ['leftUpLeg', /^(leftupleg|leftthigh|thigh_l|thigh\.l|l_thigh)$/i],
    ['leftLeg', /^(leftleg|leftshin|leftcalf|calf_l|shin\.l|shin_l|l_calf)$/i],
    ['leftFoot', /^(leftfoot|foot_l|foot\.l|l_foot)$/i],
    ['rightUpLeg', /^(rightupleg|rightthigh|thigh_r|thigh\.r|r_thigh)$/i],
    ['rightLeg', /^(rightleg|rightshin|rightcalf|calf_r|shin\.r|shin_r|r_calf)$/i],
    ['rightFoot', /^(rightfoot|foot_r|foot\.r|r_foot)$/i],
  ];

  // Prefer actual SkinnedMesh.skeleton.bones so we ALWAYS rotate the live bound bones
  const bonePool = [];
  const seen = new Set();
  root.traverse((obj) => {
    if (obj.isSkinnedMesh && obj.skeleton?.bones) {
      for (const b of obj.skeleton.bones) {
        if (!seen.has(b)) {
          seen.add(b);
          bonePool.push(b);
        }
      }
    }
  });
  if (bonePool.length === 0) {
    root.traverse((obj) => {
      if (obj.isBone && !seen.has(obj)) {
        seen.add(obj);
        bonePool.push(obj);
      }
    });
  }

  for (const obj of bonePool) {
    const cleanName = obj.name.replace(/^(mixamorig|armature|bip01|valvebiped)[:._ -]*/i, '');
    for (const [key, rx] of matchers) {
      if (!bones[key] && rx.test(cleanName)) {
        bones[key] = obj;
      }
    }
  }
  return bones;
}
