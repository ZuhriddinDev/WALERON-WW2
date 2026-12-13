// src/assetManager.js
// Centralized GLB/GLTF Loader, DRACO Decoder, KHR_materials_pbrSpecularGlossiness Fix,
// Anti-White-Weapon Gunmetal/Walnut PBR Calibrator, Flat-Shaded BattleBit Stylizer & THREE.Box3 Auto-Scaler

import * as THREE from 'three';
import {fieldMG} from './combatDetails.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { ASSET_MANIFEST, ALL_ASSET_KEYS } from './assetManifest.js';

function encodeAssetUrl(relPath) {
  return '/' + relPath.split('/').map((seg) => encodeURIComponent(seg)).join('/');
}

const fieldPalette = [0x202329,0x414749,0x757d79,0xb0b7b0,0xe1e6dc,0x453328,
  0x72553b,0xa98359,0x505d39,0x80865a,0xbba08b,0x985247];
const paletteLut = new Uint32Array(4096);
for (let key=0; key<4096; key++) {
  const r=(key>>8)*17,g=((key>>4)&15)*17,b=(key&15)*17;
  const luma=r*0.3+g*0.59+b*0.11;
  let cost=Infinity;
  for (const color of fieldPalette) {
    const distance=(luma+(r-luma)*1.12-(color>>16))**2+
      (luma+(g-luma)*1.12-((color>>8)&255))**2+
      (luma+(b-luma)*1.12-(color&255))**2;
    if(distance<cost){cost=distance;paletteLut[key]=color;}
  }
}

function downscaleTextureIfNeeded(tex, maxDim = 512, posterize = false) {
  if (!tex || !tex.image || tex.userData?.downscaled) return;
  const img = tex.image;
  const w = img.width || img.videoWidth || 0;
  const h = img.height || img.videoHeight || 0;
  if (!w || !h || (!posterize && w <= maxDim && h <= maxDim)) return;

  try {
    const scale = Math.min(1, maxDim / Math.max(w, h));
    const nw = Math.max(16, Math.round(w * scale));
    const nh = Math.max(16, Math.round(h * scale));
    const canvas = document.createElement('canvas');
    canvas.width = nw;
    canvas.height = nh;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, nw, nh);
    if(posterize){
      const pixels=ctx.getImageData(0,0,nw,nh), data=pixels.data;
      for(let i=0;i<data.length;i+=4){
        const color=paletteLut[((data[i]>>4)<<8)|((data[i+1]>>4)<<4)|(data[i+2]>>4)];
        data[i]=color>>16;data[i+1]=(color>>8)&255;data[i+2]=color&255;
      }
      ctx.putImageData(pixels,0,0);
    }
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
    downscaleTextureIfNeeded(stdMat.map, Math.min(256,maxTexDim), true);
  }
  stdMat.normalMap = null;
  stdMat.bumpMap = null;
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
        stdMat.color.setHex(0x6b3e20); // Rich dark walnut wood
        stdMat.metalness = 0.08;
        stdMat.roughness = 0.72;
      } else {
        stdMat.color.setHex(0x2e3540); // Dark oiled gunmetal steel
        stdMat.metalness = 0.48;
        stdMat.roughness = 0.46;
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
    if ('roughness' in stdMat) stdMat.roughness = THREE.MathUtils.clamp(Math.max(0.84, stdMat.roughness ?? 0.88), 0.86, 0.95);
    if ('metalness' in stdMat) stdMat.metalness = THREE.MathUtils.clamp(stdMat.metalness ?? 0.08, 0.05, 0.15);
    if ('envMapIntensity' in stdMat) stdMat.envMapIntensity = 0.58;
  }

  stdMat.needsUpdate = true;
  return stdMat;
}

export class AssetManager {
  constructor() {
    this.cache = new Map();
    this.vehicleSources = new Map();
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
    if (this.cache.has(key)&&!this.cache.get(key).pending) return this.cache.get(key);
    if (this.inFlight.has(key)) return this.inFlight.get(key);

    const spec = ASSET_MANIFEST[key];
    if (!spec) throw new Error(`Unknown asset key: ${key}`);

    const url = encodeAssetUrl(spec.path);
    const promise = new Promise((resolve) => {
      let settled = false;
      const finish = (entry) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        this.cache.set(key, entry);
        this.inFlight.delete(key);
        resolve(entry);
      };
      const failFallback = () => {
        this.failedKeys.add(key);
        finish(this._createProceduralFallback(key, spec));
      };
      const timer = setTimeout(failFallback, 60000);

      // Several campaign roles now share one vehicle. Decode once and share buffers.
      if (spec.category === 'vehicle') {
        if (!this.vehicleSources.has(url)) {
          this.vehicleSources.set(url, this.gltfLoader.loadAsync(url));
        }
        this.vehicleSources.get(url).then(source => {
          if (!settled) finish(this._normalizeLoadedGLTF(key, spec, {
            scene: source.scene.clone(true), animations: source.animations
          }));
        }).catch(err => {
          this.vehicleSources.delete(url);
          console.warn('Vehicle load failed', key, err);
          failFallback();
        });
        return;
      }

      try {
        this.gltfLoader.load(
          url,
          (gltf) => {
            try {
              finish(this._normalizeLoadedGLTF(key, spec, gltf));
            } catch (err) {
              console.warn(`[AssetManager] Normalize fallback for ${key}:`, err);
              failFallback();
            }
          },
          undefined,
          () => failFallback()
        );
      } catch (err) {
        console.warn(`[AssetManager] Load fallback for ${key}:`, err);
        failFallback();
      }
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
    const castShadows = !isWeapon && meshCount <= 64;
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
      if(spec.path.startsWith('models/fleet/') && child.geometry.attributes.color){
        child.material.vertexColors=true;
        child.material.color.set(0xffffff);
        child.material.flatShading=true;
      }
      child.castShadow = castShadows;
      child.receiveShadow = !isWeapon;
      // Never frustum-cull SkinnedMesh because procedural bone poses move vertices outside bind-pose bounds
      child.frustumCulled = !child.isSkinnedMesh;
    });

    let aligned = rawScene;
    if (spec.category === 'vehicle') {
      rawScene.updateMatrixWorld(true);
      const preBox = new THREE.Box3().setFromObject(rawScene);
      const preSize = new THREE.Vector3();
      preBox.getSize(preSize);
      const holder = new THREE.Group();
      holder.add(rawScene);
      if (preSize.x > preSize.z * 1.18) {
        rawScene.rotation.y = Math.PI / 2;
      }
      // Imported campaign vehicles face +Z after aligning their long axis.
      if(spec.drivable && !spec.reverseAxis)holder.rotation.y=Math.PI;
      aligned = holder;
    }

    const pivotRoot = new THREE.Group();
    pivotRoot.name = `asset_${key}`;
    pivotRoot.add(aligned);
    pivotRoot.updateMatrixWorld(true);

    // Weapon & Blender ww2_kit GLBs already use exact real-world meters and a centered, -Z-forward coordinate system.
    const authoredMeters = isWeapon || spec.path.startsWith('qurollar/') || Boolean(spec.rawMeters);
    const bounds = new THREE.Box3().setFromObject(aligned, authoredMeters);
    const normSize = bounds.getSize(new THREE.Vector3());
    if (!authoredMeters) {
      let scale = 1;
      if (spec.targetHeight && normSize.y > 0.0001) {
        scale = spec.targetHeight / normSize.y;
      } else if (spec.targetSpan) {
        scale = spec.targetSpan / Math.max(normSize.x, normSize.y, normSize.z, 0.0001);
      }
      aligned.scale.multiplyScalar(scale);
      pivotRoot.updateMatrixWorld(true);
      bounds.setFromObject(aligned);
      bounds.getSize(normSize);
      const center = bounds.getCenter(new THREE.Vector3());
      aligned.position.x -= center.x;
      aligned.position.z -= center.z;
      aligned.position.y -= bounds.min.y;
      pivotRoot.updateMatrixWorld(true);
    }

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
        x: authoredMeters ? normSize.x : Math.max(0.15, normSize.x),
        y: authoredMeters ? normSize.y : Math.max(0.15, normSize.y),
        z: authoredMeters ? normSize.z : Math.max(0.15, normSize.z),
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

  async loadBatch(keys, onProgress = null, budgetMs = 0) {
    // Skip heavy legacy Tripo soldier .glb files — all soldiers now use our ultra-fast BattleBit procedural rig!
    const unique = [...new Set(keys.filter((k) => ASSET_MANIFEST[k] && ASSET_MANIFEST[k].category !== 'soldier'))];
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
    const all=Promise.all(workers);
    if(!budgetMs)return all;
    let timer;
    try{
      await Promise.race([all,new Promise(resolve=>{timer=setTimeout(resolve,budgetMs);})]);
      if(completed<total){
        onProgress?.(100);onProgress=null;
        for(const key of unique)if(!this.cache.has(key))this.cache.set(key,{...this._createProceduralFallback(key,ASSET_MANIFEST[key]),pending:true});
      }
    }finally{clearTimeout(timer);}
  }

  startSilentBackgroundPreload(priorityKeys = [], canPreload = () => true) {
    if (this._prefetchRunning) return;
    this._prefetchRunning = true;

    const ordered = [...new Set([...priorityKeys, ...ALL_ASSET_KEYS])].filter(
      (k) => ASSET_MANIFEST[k] && !ASSET_MANIFEST[k].chapter && ASSET_MANIFEST[k].category !== 'soldier'
    );
    let idx = 0;

    const step = async () => {
      if (!canPreload()) return setTimeout(step, 1000);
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
    if(key==='field_mg42')return fieldMG();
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
