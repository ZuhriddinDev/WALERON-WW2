// src/soldierRig.js
// Ultra-Fast BattleBit Remastered–Style Procedural Low-Poly WW2 Articulated Soldier Rig (~280-380 tris/soldier)
// Hierarchical Pivot Tree: root -> hips -> torso -> neck/head + left/right Shoulder/Elbow/Hand + Hip/Knee/Boot
// Distinct WW2 Faction & Class Silhouettes (Allied M1 Helmet, German Stahlhelm, Sniper Cloak, Heavy MG Armor,
// Axis Gas-Mask Flamethrower with Dual Explosive Red/Steel Back Fuel Tanks, and General Shtayner Boss!)

import * as THREE from 'three';

const _matCache = new Map();
function getMat(colorHex, roughness = 0.90, metalness = 0.06, emissive = 0x000000) {
  const key = `${colorHex}_${roughness}_${metalness}_${emissive}`;
  if (_matCache.has(key)) return _matCache.get(key);
  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness,
    metalness,
    emissive,
    emissiveIntensity: emissive ? 0.5 : 0,
    flatShading: true,
  });
  _matCache.set(key, mat);
  return mat;
}

// Shared low-poly geometries (~12-24 tris each -> total ~280-380 tris per soldier!)
import faces from './faces.json' with {type:'json'};
const shapes=faces.map(([points,indices])=>{
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  geo.setIndex(indices);geo.computeVertexNormals();return geo;
});
let nextFace=0;
const GEO = {
  pelvis: new THREE.BoxGeometry(0.38, 0.16, 0.24),
  torso: new THREE.BoxGeometry(0.42, 0.46, 0.25),
  belt: new THREE.BoxGeometry(0.44, 0.075, 0.27),
  pouch: new THREE.BoxGeometry(0.09, 0.11, 0.06),
  backpack: new THREE.BoxGeometry(0.30, 0.34, 0.14),
  neck: new THREE.CylinderGeometry(0.065, 0.075, 0.10, 6),
  head: new THREE.CylinderGeometry(.135,.104,.254,8,1,false,Math.PI/8),
  nose:new THREE.BoxGeometry(.032,.047,.042),
  mouth:new THREE.BoxGeometry(.066,.009,.012),
  brow:new THREE.BoxGeometry(.051,.012,.018),
  eye: new THREE.BoxGeometry(.026,.019,.018),
  upperArm: new THREE.CylinderGeometry(.091,.069,.282,7),
  foreArm: new THREE.BoxGeometry(0.10, 0.26, 0.10),
  hand: new THREE.BoxGeometry(0.085, 0.095, 0.085),
  thigh: new THREE.CylinderGeometry(.103,.084,.44,7),
  shin: new THREE.BoxGeometry(0.125, 0.40, 0.13),
  boot: new THREE.BoxGeometry(0.135, 0.12, 0.23),
  // Helmets & Class Gear
  m1Dome: new THREE.DodecahedronGeometry(0.155, 0),
  m1Rim: new THREE.CylinderGeometry(0.165, 0.175, 0.035, 8),
  stahlDome: new THREE.CylinderGeometry(0.145, 0.17, 0.15, 8),
  stahlSkirt: new THREE.CylinderGeometry(0.165, 0.195, 0.07, 8),
  capCrown: new THREE.CylinderGeometry(0.155, 0.135, 0.095, 8),
  capVisor: new THREE.BoxGeometry(0.18, 0.025, 0.11),
  pauldron: new THREE.BoxGeometry(0.17, 0.12, 0.19),
  ammoBand: new THREE.BoxGeometry(0.08, 0.50, 0.28),
  cloak: new THREE.CylinderGeometry(0.20, 0.34, 0.42, 6, 1, true),
  goggleLens: new THREE.CylinderGeometry(0.042, 0.042, 0.03, 6),
  gasFilter: new THREE.CylinderGeometry(0.052, 0.052, 0.11, 6),
  fuelTank: new THREE.CylinderGeometry(0.085, 0.085, 0.48, 7),
  fuelBand: new THREE.CylinderGeometry(0.092, 0.092, 0.04, 7),
  chestPlate: new THREE.BoxGeometry(0.44, 0.34, 0.28),
  collarTab: new THREE.BoxGeometry(0.07, 0.04, 0.03),
};

const _tmpQ1 = new THREE.Quaternion();
const _rotY180 = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);

function tagMesh(mesh, tags) {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  Object.assign(mesh.userData, tags);
  return mesh;
}

export function createWW2Soldier(faction = 'allied', role = 'rifleman') {
  const isAxis = faction === 'axis';
  const isBoss = role === 'boss';
  const isFlamer = role === 'flamethrower';
  const isSniper = role === 'sniper';
  const isHeavy = role === 'heavy_mg';
  const isOfficer = role === 'officer';

  // Grounded 1940s WWII Matte Color Palette (instantly readable at distance!)
  const uniformColor = isBoss
    ? 0x22252a // General Shtayner dark charcoal greatcoat
    : isFlamer
    ? 0x2c3035 // Axis insulated dark flame coat
    : isAxis
    ? (isSniper ? 0x3b423c : 0x474d52) // German feldgrau charcoal
    : (isSniper ? 0x43502b : 0x4f5b33); // Allied olive drab

  const pantsColor = isAxis ? 0x3a3f44 : 0x474f30;
  const webbingColor = isAxis ? 0x242220 : 0x8d7f5a;
  const bootColor = 0x231d19;
  const skinColor = [0xc99c7c,0xb08060,0xd2a881,0xba8967][Math.floor(Math.random()*4)];
  const gloveColor = isFlamer || isBoss ? 0x1e1c1a : 0x362b22;
  const helmetColor = isAxis ? 0x34393e : 0x434f2c;

  const uniformMat = getMat(uniformColor, 0.90, 0.05);
  const pantsMat = getMat(pantsColor, 0.92, 0.04);
  const webMat = getMat(webbingColor, 0.88, 0.08);
  const bootMat = getMat(bootColor, 0.86, 0.10);
  const skinMat = getMat(skinColor, 0.84, 0.04);
  const gloveMat = getMat(gloveColor, 0.85, 0.08);
  const helmetMat = getMat(helmetColor, 0.72, 0.24);
  const steelMat = getMat(0x4c5258, 0.58, 0.35);
  const darkMat = getMat(0x1b1d20, 0.85, 0.12);

  const root = new THREE.Group();
  root.name = `ww2_soldier_${faction}_${role}`;
  const variant=nextFace++%15;
  root.scale.set(.95+(variant%5)*.026,.96+Math.floor(variant/5)*.04,1);
  if (isBoss) root.scale.setScalar(1.12);

  // ==================== HIPS & TORSO ====================
  const hips = new THREE.Bone();
  hips.position.set(0, 0.90, 0);
  root.add(hips);

  const pelvisMesh = tagMesh(new THREE.Mesh(GEO.pelvis, pantsMat), { isBody: true });
  hips.add(pelvisMesh);

  const torso = new THREE.Bone();
  torso.position.set(0, 0.08, 0);
  hips.add(torso);

  const chestMesh = tagMesh(new THREE.Mesh(GEO.torso, uniformMat), { isBody: true });
  chestMesh.position.y = 0.23;
  torso.add(chestMesh);

  // Tactical Belt & Front Ammo Pouches
  const beltMesh = tagMesh(new THREE.Mesh(GEO.belt, webMat), { isBody: true });
  beltMesh.position.y = 0.04;
  torso.add(beltMesh);

  for (const px of [-0.14, -0.04, 0.04, 0.14]) {
    const pouch = tagMesh(new THREE.Mesh(GEO.pouch, webMat), { isBody: true });
    pouch.position.set(px, 0.06, 0.14);
    torso.add(pouch);
  }

  // Class-specific Torso Silhouettes (Backpacks, Fuel Tanks, Armor Plates, Ammo Belts, Cloaks!)
  if (isFlamer) {
    // Dual Red & Steel Pressurized Fuel Tanks strapped to back (weak-point!)
    const tankRedMat = getMat(0xb52b1e, 0.65, 0.25);
    for (const tx of [-0.10, 0.10]) {
      const tank = tagMesh(new THREE.Mesh(GEO.fuelTank, tankRedMat), { isBody: true, isFuelTank: true });
      tank.position.set(tx, 0.24, -0.21);
      torso.add(tank);
      for (const by of [0.10, 0.38]) {
        const band = tagMesh(new THREE.Mesh(GEO.fuelBand, steelMat), { isBody: true, isFuelTank: true });
        band.position.set(tx, by, -0.21);
        torso.add(band);
      }
    }
  } else if (isBoss) {
    // General Shtayner Armored Chest Plate + Red/Gold Collar Accents
    const plate = tagMesh(new THREE.Mesh(GEO.chestPlate, getMat(0x2f343b, 0.55, 0.38)), { isBody: true });
    plate.position.set(0, 0.26, 0.01);
    torso.add(plate);
    const redMat = getMat(0xb82222, 0.78, 0.1);
    const goldMat = getMat(0xdca83c, 0.55, 0.4);
    for (const cx of [-0.11, 0.11]) {
      const tab = tagMesh(new THREE.Mesh(GEO.collarTab, redMat), { isBody: true });
      tab.position.set(cx, 0.44, 0.14);
      torso.add(tab);
    }
    const strap = tagMesh(new THREE.Mesh(GEO.ammoBand, goldMat), { isBody: true });
    strap.position.set(0, 0.24, 0.01);
    strap.rotation.z = 0.52;
    strap.scale.set(0.55, 1, 1.05);
    torso.add(strap);
  } else if (isHeavy) {
    // Heavy MG Gunner: Reinforced Shoulder Pauldrons + Brass Ammo Belt across chest
    const brassMat = getMat(0xc99c3c, 0.52, 0.42);
    const ammoBelt = tagMesh(new THREE.Mesh(GEO.ammoBand, brassMat), { isBody: true });
    ammoBelt.position.set(0, 0.24, 0.01);
    ammoBelt.rotation.z = 0.58;
    torso.add(ammoBelt);
    const pack = tagMesh(new THREE.Mesh(GEO.backpack, webMat), { isBody: true });
    pack.position.set(0, 0.24, -0.19);
    torso.add(pack);
  } else if (isSniper) {
    // Recon Sniper: Camo Shoulder Cloak
    const cloakMat = getMat(isAxis ? 0x353c33 : 0x3b4929, 0.94, 0.04);
    cloakMat.side = THREE.DoubleSide;
    const cloak = tagMesh(new THREE.Mesh(GEO.cloak, cloakMat), { isBody: true });
    cloak.position.set(0, 0.27, -0.02);
    torso.add(cloak);
  } else if (isOfficer) {
    // Allied Officer: Leather Map Satchel across torso
    const satchel = tagMesh(new THREE.Mesh(GEO.ammoBand, getMat(0x5c3e24, 0.82, 0.10)), { isBody: true });
    satchel.position.set(0, 0.24, 0.01);
    satchel.rotation.z = -0.54;
    satchel.scale.set(0.55, 1, 1.02);
    torso.add(satchel);
  } else {
    // Standard Infantry Field Backpack
    const pack = tagMesh(new THREE.Mesh(GEO.backpack, webMat), { isBody: true });
    pack.position.set(0, 0.24, -0.18);
    torso.add(pack);
  }

  // ==================== NECK, HEAD & FACTION HELMET (isHead: true) ====================
  const neck = new THREE.Bone();
  neck.position.set(0, 0.47, 0);
  torso.add(neck);

  const neckMesh = tagMesh(new THREE.Mesh(GEO.neck, skinMat), { isBody: true });
  neckMesh.position.y = 0.04;
  neck.add(neckMesh);

  const head = new THREE.Bone();
  head.position.set(0, 0.16, 0);
  neck.add(head);

  const headMesh = tagMesh(new THREE.Mesh(shapes[variant], isFlamer ? darkMat : skinMat), { isHead: true });
  head.add(headMesh);

  // Stylized Eyes or Gas Mask Goggles
  if (isFlamer) {
    // 1940s Round-Lens Gas Mask + Cylindrical Filter Canister
    const lensMat = getMat(0x78a8b8, 0.35, 0.45);
    for (const ex of [-0.055, 0.055]) {
      const goggle = tagMesh(new THREE.Mesh(GEO.goggleLens, lensMat), { isHead: true });
      goggle.rotation.x = Math.PI * 0.5;
      goggle.position.set(ex, 0.02, 0.12);
      head.add(goggle);
    }
    const canister = tagMesh(new THREE.Mesh(GEO.gasFilter, steelMat), { isHead: true });
    canister.rotation.x = Math.PI * 0.42;
    canister.position.set(0, -0.06, 0.155);
    head.add(canister);
  } else {
    for(const side of [-1,1]){
      const ear=tagMesh(new THREE.Mesh(GEO.nose,skinMat),{isHead:true});
      ear.position.set(side*.124,-.008,-.01);head.add(ear);
    }
    const nose=tagMesh(new THREE.Mesh(GEO.nose,skinMat),{isHead:true});
    nose.position.set(0,-.017,.116);head.add(nose);
    const mouth=tagMesh(new THREE.Mesh(GEO.mouth,getMat(0x6a412d)),{isHead:true});
    mouth.position.set(0,-.068,.102);head.add(mouth);
    for (const ex of [-0.05, 0.05]) {
      const brow=tagMesh(new THREE.Mesh(GEO.brow,webMat),{isHead:true});
      brow.position.set(ex,.047,.113);brow.rotation.z=ex*2;head.add(brow);
      const eye = tagMesh(new THREE.Mesh(GEO.eye, darkMat), { isHead: true });
      eye.position.set(ex, 0.02, 0.118);
      head.add(eye);
    }
  }

  const features=head.children.slice(1);
  // Distinct Faction Headgear Silhouette
  if (isBoss || isOfficer) {
    // Peaked Officer Cap + Visor + Gold Badge
    const capMat = getMat(isBoss ? 0x1e2126 : 0x45502d, 0.85, 0.08);
    const crown = tagMesh(new THREE.Mesh(GEO.capCrown, capMat), { isHead: true });
    crown.position.set(0, 0.135, 0.01);
    head.add(crown);
    const visor = tagMesh(new THREE.Mesh(GEO.capVisor, darkMat), { isHead: true });
    visor.position.set(0, 0.088, 0.125);
    visor.rotation.x = 0.14;
    head.add(visor);
    const crest = tagMesh(new THREE.Mesh(GEO.collarTab, getMat(isBoss ? 0xd93030 : 0xe3b84c, 0.5, 0.4)), { isHead: true });
    crest.position.set(0, 0.13, 0.138);
    head.add(crest);
  } else if (isAxis) {
    // Iconic German Flared Stahlhelm Silhouette
    const dome = tagMesh(new THREE.Mesh(GEO.stahlDome, helmetMat), { isHead: true });
    dome.position.set(0, 0.11, -0.01);
    head.add(dome);
    const skirt = tagMesh(new THREE.Mesh(GEO.stahlSkirt, helmetMat), { isHead: true });
    skirt.position.set(0, 0.035, -0.015);
    head.add(skirt);
  } else {
    // Iconic Allied Rounded M1 Steel Helmet
    const dome = tagMesh(new THREE.Mesh(GEO.m1Dome, helmetMat), { isHead: true });
    dome.scale.set(1.02, 0.88, 1.08);
    dome.position.set(0, 0.095, 0);
    head.add(dome);
    const rim = tagMesh(new THREE.Mesh(GEO.m1Rim, helmetMat), { isHead: true });
    rim.position.set(0, 0.045, 0.008);
    head.add(rim);
  }

  // ==================== ARTICULATED ARMS (SHOULDER -> ELBOW -> HAND -> WEAPON MOUNT) ====================
  const buildArm = (side) => {
    const sign = side === 'left' ? 1 : -1;
    const shoulderPivot = new THREE.Bone();
    shoulderPivot.rotation.order = 'YXZ';
    shoulderPivot.position.set(sign * 0.27, 0.41, 0);
    torso.add(shoulderPivot);

    if (isHeavy || isBoss) {
      const pauldron = tagMesh(new THREE.Mesh(GEO.pauldron, steelMat), { isBody: true });
      pauldron.position.set(sign * 0.02, 0.02, 0);
      shoulderPivot.add(pauldron);
    }

    const upperArm = tagMesh(new THREE.Mesh(GEO.upperArm, uniformMat), { isBody: true });
    upperArm.position.y = -0.14;
    shoulderPivot.add(upperArm);

    const elbowPivot = new THREE.Bone();
    elbowPivot.position.set(0, -0.27, 0);
    shoulderPivot.add(elbowPivot);

    const foreArm = tagMesh(new THREE.Mesh(GEO.foreArm, uniformMat), { isBody: true });
    foreArm.position.y = -0.13;
    elbowPivot.add(foreArm);

    const hand = new THREE.Group();
    hand.position.set(0, -0.26, 0);
    elbowPivot.add(hand);

    const handMesh = tagMesh(new THREE.Mesh(GEO.hand, gloveMat), { isBody: true });
    hand.add(handMesh);

    return { shoulderPivot, upperArm, elbowPivot, foreArm, hand };
  };

  const rightArm = buildArm('right');
  const leftArm = buildArm('left');

  // Dedicated weaponMount inside rightHand (will hold pre-normalized -Z-forward weapon at scale = 1.0!)
  const weaponMount = new THREE.Group();
  weaponMount.name = 'weaponMount';
  rightArm.hand.add(weaponMount);

  // ==================== ARTICULATED LEGS (HIP -> THIGH -> KNEE -> SHIN -> BOOT) ====================
  const buildLeg = (side) => {
    const sign = side === 'left' ? 1 : -1;
    const hipPivot = new THREE.Bone();
    hipPivot.position.set(sign * 0.115, -0.04, 0);
    hips.add(hipPivot);

    const thigh = tagMesh(new THREE.Mesh(GEO.thigh, pantsMat), { isBody: true });
    thigh.position.y = -0.22;
    hipPivot.add(thigh);

    const kneePivot = new THREE.Bone();
    kneePivot.position.set(0, -0.43, 0);
    hipPivot.add(kneePivot);

    const shin = tagMesh(new THREE.Mesh(GEO.shin, pantsMat), { isBody: true });
    shin.position.y = -0.20;
    kneePivot.add(shin);

    const boot = tagMesh(new THREE.Mesh(GEO.boot, bootMat), { isBody: true });
    boot.position.set(0, -0.39, 0.045);
    kneePivot.add(boot);

    return { hipPivot, thigh, kneePivot, shin, boot };
  };

  const leftLeg = buildLeg('left');
  const rightLeg = buildLeg('right');

  // Cache once, before external attachments. Keep the animated silhouette at range.
  const trim=new Set([GEO.belt,GEO.pouch,GEO.fuelBand,GEO.collarTab,GEO.ammoBand,
    GEO.neck,GEO.hand,GEO.capVisor,GEO.stahlSkirt,GEO.m1Rim]);
  const smallParts=[],casters=[];
  root.traverse(node=>{
    if(!node.isMesh)return;
    if(trim.has(node.geometry))smallParts.push(node);
    if(node.castShadow)casters.push(node);
  });
  const rig = {
    root,
    hips,
    torso,
    neck,
    head,
    rightShoulderPivot: rightArm.shoulderPivot,
    rightElbowPivot: rightArm.elbowPivot,
    rightHand: rightArm.hand,
    leftShoulderPivot: leftArm.shoulderPivot,
    leftElbowPivot: leftArm.elbowPivot,
    leftHand: leftArm.hand,
    variant,
    detail(level){
      if(this.level===level)return;
      this.level=level;
      for(const part of features)part.visible=level===0;
      for(const part of smallParts)part.visible=level<2;
      for(const part of casters)part.castShadow=level<2;
      headMesh.geometry=level===2?GEO.head:shapes[variant];
    },
    weatherPose(t,wet){
      const mat=wet?getMat(0x624632,.62,.03):bootMat;
      leftLeg.boot.material=rightLeg.boot.material=mat;
      chestMesh.scale.z=1+.026*Math.sin(t*4+root.id);
      chestMesh.rotation.z=.014*Math.sin(t*3+root.id);
    },
    leftHipPivot: leftLeg.hipPivot,
    leftKneePivot: leftLeg.kneePivot,
    rightHipPivot: rightLeg.hipPivot,
    rightKneePivot: rightLeg.kneePivot,
    weaponMount,
    basePose: {
      rShX: -1.12, rShY: 0.24, rShZ: -0.06,
      rElX: -0.45,
      lShX: -1.24, lShY: -0.62, lShZ: 0.10,
      lElX: -0.34,
    },
  };

  for(const [name,node] of Object.entries(rig))if(node?.isBone)node.name=name;
  return rig;
}

// Pose arms cleanly for 2-handed rifle/SMG/LMG/flamer or pistol stance and align weaponMount so -Z points forward (+Z in character space)!
export function mountWeaponOnSoldierRig(rig, weaponClone, isPistol = false) {
  const bp = rig.basePose;
  if (isPistol) {
    bp.rShX = -1.36; bp.rShY = 0.30; bp.rShZ = -0.04;
    bp.rElX = -0.20;
    bp.lShX = -1.34; bp.lShY = -0.58; bp.lShZ = 0.06;
    bp.lElX = -0.22;
  } else {
    bp.rShX = -1.14; bp.rShY = 0.26; bp.rShZ = -0.04;
    bp.rElX = -0.44;
    bp.lShX = -1.30; bp.lShY = -0.78; bp.lShZ = 0.08;
    bp.lElX = -0.24;
  }

  rig.rightShoulderPivot.rotation.set(bp.rShX, bp.rShY, bp.rShZ);
  rig.rightElbowPivot.rotation.set(bp.rElX, 0, 0);
  rig.leftShoulderPivot.rotation.set(bp.lShX, bp.lShY, bp.lShZ);
  rig.leftElbowPivot.rotation.set(bp.lElX, 0, 0);
  rig.root.updateMatrixWorld(true);

  // Align weaponMount inside rightHand so weaponMount's local -Z points straight along character +Z and +Y points up!
  rig.rightHand.getWorldQuaternion(_tmpQ1);
  rig.weaponMount.quaternion.copy(_tmpQ1).invert().multiply(_rotY180);
  // Position trigger/grip right inside rightHand palm; pre-normalized weapon sits at exact scale = 1.0!
  rig.weaponMount.position.set(0, 0, 0);

  if (weaponClone?.object) {
    const gun = weaponClone.object;
    gun.scale.setScalar(1.0);
    gun.rotation.set(0, 0, 0);
    // Shift slightly forward (-Z in weapon space) so grip rests in rightHand and foregrip extends cleanly into leftHand!
    const len = weaponClone.dimensions?.z || (isPistol ? 0.28 : 0.85);
    gun.position.set(0, 0.02, isPistol ? -0.06 : -Math.min(0.24, len * 0.22));
    rig.weaponMount.add(gun);
  }
}

// Fluid Procedural Combat Locomotion, Crouch, Aiming, Recoil, Flinch & 5-Style AAA Kinetic Death Collapse!
import {playStride} from './motion.js';

export function animateWW2Soldier(rig, u, dt, isMoving) {
  if (u.dead) {
    const raw = Math.min(1, u.deathFall / 1.45);
    // Ease-out bounce curve so body accelerates with gravity and thuds onto terrain
    const t = raw < 0.78 ? (raw / 0.78) * (raw / 0.78) : 1.0 - Math.sin(((raw - 0.78) / 0.22) * Math.PI) * 0.04;
    // Keep the torso above the ground as the root pivots from upright to prone.
    rig.root.position.y = .21 * t;
    const style = u.deathStyle || 0;
    const side = u.deathSide || 1;

    if (style === 1) {
      // Style 1: Dramatic Forward Stumble -> Knees -> Faceplant Collapse
      const kneeT = Math.min(1, raw * 1.8);
      rig.hips.position.y = THREE.MathUtils.lerp(0.90, 0.16, t);
      rig.root.rotation.set(t * 1.52, 0, side * 0.16 * t);
      rig.torso.rotation.set(0.32 * kneeT, side * 0.18 * t, side * 0.12 * t);
      rig.head.rotation.set(-0.35 * t, side * 0.42 * t, side * 0.25 * t);
      rig.rightShoulderPivot.rotation.set(-1.35 * t, 0.25 * t, -0.55 * t);
      rig.rightElbowPivot.rotation.set(-0.75 * t, 0, 0);
      rig.leftShoulderPivot.rotation.set(-1.10 * t, -0.30 * t, 0.65 * t);
      rig.leftElbowPivot.rotation.set(-0.90 * t, 0, 0);
      rig.leftHipPivot.rotation.set(-0.45 * kneeT + 0.35 * t, 0, 0.12 * t);
      rig.leftKneePivot.rotation.set(1.25 * kneeT - 0.55 * t, 0, 0);
      rig.rightHipPivot.rotation.set(-0.25 * kneeT, 0, -0.18 * t);
      rig.rightKneePivot.rotation.set(0.85 * t, 0, 0);
    } else if (style === 2) {
      // Style 2: Side-Spin Impact Collapse onto Shoulder
      rig.hips.position.y = THREE.MathUtils.lerp(0.90, 0.20, t);
      rig.root.rotation.set(-0.38 * t, side * 0.55 * t, side * 1.48 * t);
      rig.torso.rotation.set(0.22 * t, -side * 0.28 * t, side * 0.22 * t);
      rig.head.rotation.set(0.20 * t, side * 0.48 * t, -side * 0.32 * t);
      rig.rightShoulderPivot.rotation.set(-0.75 * t, 0.55 * t, -0.95 * t);
      rig.rightElbowPivot.rotation.set(-0.85 * t, 0, 0);
      rig.leftShoulderPivot.rotation.set(-0.45 * t, -0.45 * t, 1.05 * t);
      rig.leftElbowPivot.rotation.set(-0.65 * t, 0, 0);
      rig.leftHipPivot.rotation.set(-0.65 * t, 0, 0.22 * t);
      rig.leftKneePivot.rotation.set(1.15 * t, 0, 0);
      rig.rightHipPivot.rotation.set(-0.22 * t, 0, -0.14 * t);
      rig.rightKneePivot.rotation.set(0.55 * t, 0, 0);
    } else if (style === 3) {
      // Style 3: Instant Headshot Crumple -> Limp Backward Flop
      const drop = Math.min(1, raw * 2.1);
      rig.hips.position.y = THREE.MathUtils.lerp(0.90, 0.17, t);
      rig.root.rotation.set(-t * 1.50, 0, side * 0.24 * t);
      rig.torso.rotation.set(-0.25 * drop + 0.38 * t, side * 0.14 * t, side * 0.18 * t);
      rig.head.rotation.set(-0.55 * drop + 0.42 * t, -side * 0.35 * t, side * 0.30 * t);
      rig.rightShoulderPivot.rotation.set(-0.18 * t, 0.35 * t, -1.15 * t);
      rig.rightElbowPivot.rotation.set(-0.35 * t, 0, 0);
      rig.leftShoulderPivot.rotation.set(-0.12 * t, -0.35 * t, 1.18 * t);
      rig.leftElbowPivot.rotation.set(-0.42 * t, 0, 0);
      rig.leftHipPivot.rotation.set(-0.78 * drop + 0.55 * t, 0, 0.26 * t);
      rig.leftKneePivot.rotation.set(1.45 * drop - 0.65 * t, 0, 0);
      rig.rightHipPivot.rotation.set(-0.68 * drop + 0.45 * t, 0, -0.22 * t);
      rig.rightKneePivot.rotation.set(1.30 * drop - 0.55 * t, 0, 0);
    } else if (style === 5) {
      rig.hips.position.y=.9-.68*t;
      rig.root.rotation.set(.34*t,0,side*1.48*t);
      rig.torso.rotation.set(.5*t,-side*.18*t,0);
      rig.head.rotation.set(.18*t,side*.3*t,0);
      rig.leftHipPivot.rotation.x=-1.1*t;
      rig.rightHipPivot.rotation.x=-.6*t;
      rig.leftKneePivot.rotation.x=1.35*t;
      rig.rightKneePivot.rotation.x=.95*t;
      rig.leftShoulderPivot.rotation.x=-.55*t;
      rig.rightShoulderPivot.rotation.x=-.4*t;
    } else if (style === 4) {
      // Style 4: Explosion Blast Ragdoll Throw (flung arms & legs!)
      rig.hips.position.y = THREE.MathUtils.lerp(0.90, 0.18, t);
      rig.root.rotation.set(-t * 1.54, side * 0.65 * t, side * 0.28 * t);
      rig.torso.rotation.set(-0.18 * t, side * 0.22 * t, side * 0.20 * t);
      rig.head.rotation.set(0.38 * t, -side * 0.40 * t, side * 0.32 * t);
      rig.rightShoulderPivot.rotation.set(-1.65 * t, 0.45 * t, -1.25 * t);
      rig.rightElbowPivot.rotation.set(-0.45 * t, 0, 0);
      rig.leftShoulderPivot.rotation.set(-1.45 * t, -0.40 * t, 1.32 * t);
      rig.leftElbowPivot.rotation.set(-0.50 * t, 0, 0);
      rig.leftHipPivot.rotation.set(-0.45 * t, 0, 0.34 * t);
      rig.leftKneePivot.rotation.set(0.75 * t, 0, 0);
      rig.rightHipPivot.rotation.set(-0.20 * t, 0, -0.32 * t);
      rig.rightKneePivot.rotation.set(0.42 * t, 0, 0);
    } else {
      // Style 0: Classic Kinetic Chest-Shot Backward Arch & Heavy Collapse
      const arch = Math.sin(raw * Math.PI) * 0.35;
      rig.hips.position.y = THREE.MathUtils.lerp(0.90, 0.17, t);
      rig.root.rotation.set(-t * 1.50, 0, side * 0.18 * t);
      rig.torso.rotation.set(-arch + 0.20 * t, side * 0.15 * t, side * 0.16 * t);
      rig.head.rotation.set(0.32 * t - arch, -side * 0.28 * t, side * 0.22 * t);
      rig.rightShoulderPivot.rotation.set(-0.42 * t, 0.48 * t, -0.92 * t);
      rig.rightElbowPivot.rotation.set(-0.62 * t, 0, 0);
      rig.leftShoulderPivot.rotation.set(-0.28 * t, -0.40 * t, 0.96 * t);
      rig.leftElbowPivot.rotation.set(-0.72 * t, 0, 0);
      rig.leftHipPivot.rotation.set(-0.38 * t, 0, 0.22 * t);
      rig.leftKneePivot.rotation.set(0.78 * t, 0, 0);
      rig.rightHipPivot.rotation.set(-0.18 * t, 0, -0.18 * t);
      rig.rightKneePivot.rotation.set(0.48 * t, 0, 0);
    }
    return;
  }

  u.crouchLerp = THREE.MathUtils.lerp(u.crouchLerp || 0, u.crouching ? 1 : 0, Math.min(1, dt * 9));
  u.strideLerp = THREE.MathUtils.lerp(u.strideLerp || 0, isMoving ? 1 : 0, Math.min(1, dt * 11));
  const style=rig.variant||0;
  const running=isMoving && !u.crouching && !u.waiting && !u.patient && (u.fatigue||0)<.65 && !!u.cachedTargetPos;
  const pace=running?12:8;
  u.walkPhase += dt * (isMoving ? pace+(style%5)*.27 : 1.55+(style%8)*.11);

  const thigh=-.78*u.crouchLerp,knee=1.32*u.crouchLerp;
  rig.leftHipPivot.rotation.set(thigh,0,0);
  rig.rightHipPivot.rotation.set(thigh,0,0);
  rig.leftKneePivot.rotation.set(knee,0,0);
  rig.rightKneePivot.rotation.set(knee,0,0);
  rig.hips.position.y=.9-.28*u.crouchLerp;
  const breath=Math.sin(u.walkPhase)*.018*(1-u.strideLerp);

  // Torso lean on sprint/crouch + stride twist + hit flinch + firing recoil jolt
  const flinch = u.flinchTimer > 0 ? -0.26 : 0;
  const recoil = u.recoilKick || 0;
  const sprintLean = 0.22 * u.crouchLerp;
  const aimPitch = THREE.MathUtils.clamp(u.aimPitch || 0, -0.35, 0.35);
  rig.torso.rotation.set(
    sprintLean + flinch - recoil * 1.2 + breath,
    0,
    0
  );
  rig.head.rotation.set(-sprintLean * 0.45 + aimPitch * 0.5, 0, 0);

  const idle=(1-u.strideLerp)*(u.cachedTargetPos?0:1);
  rig.head.rotation.y=idle*Math.sin(.54*u.walkPhase+style)*(.12+.035*(style%8));
  rig.torso.rotation.z=idle*.035*Math.sin(.65*u.walkPhase);
  rig.head.rotation.x+=(u.fatigue||0)*(.1+.04*(style%4));
  if(u.patient){
    rig.torso.rotation.x+=.26*(1-u.strideLerp);
    rig.torso.rotation.z+=.1+.03*(style%3);
  }
  // 2-Handed Aiming Arms + Firing Recoil Kick + Subtle Walk Sway
  const bp = rig.basePose;
  const armSway = Math.sin(u.walkPhase * 2) * 0.035 * u.strideLerp + breath;
  const recoilLift = -recoil * 2.4 + aimPitch * 0.7;
  rig.rightShoulderPivot.rotation.set(bp.rShX + recoilLift + armSway, bp.rShY, bp.rShZ);
  rig.rightElbowPivot.rotation.set(bp.rElX - recoil * 1.1, 0, 0);
  rig.leftShoulderPivot.rotation.set(bp.lShX + recoilLift + armSway, bp.lShY, bp.lShZ);
  rig.leftElbowPivot.rotation.set(bp.lElX - recoil * 0.8, 0, 0);
  playStride(rig,u,running);
}
