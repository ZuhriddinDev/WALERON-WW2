// src/assetManifest.js
// Complete 100% Real-Path Registry for WALERON: WW2
// - qurollar/ (Allied Faction Weapons)
// - qurollar/ (German/Axis Faction Weapons)
// - qurollar/olov qurol.glb (Dedicated Axis Flamethrower)
// - personaj/ (Rigged Mixamo 65-joint + Tactical Infantry Soldiers)
// - xarita uchun/, zirhli texnika/, samalyot/, kema/

export const ASSET_MANIFEST = {
  // ===================== 1. KEMA (2 Naval Warships) =====================
  ship_dunkerque: { path: 'kema/dunkerque_fast_battleship.glb', category: 'ship', targetSpan: 78.0, solid: false },
  ship_bismarck: { path: 'kema/lowpoly_kms_bismarck.glb', category: 'ship', targetSpan: 86.0, solid: false },

  // ===================== 2. PERSONAJ (Rigged Mixamo + Faction Soldiers) =====================
  // Allied Army Characters
  soldier_allied_officer: { path: 'personaj/yaxshi kamandir.glb', category: 'soldier', faction: 'allied', rigged: true, targetHeight: 1.84 },
  soldier_allied_infantry: { path: 'personaj/yaxshi askar.glb', category: 'soldier', faction: 'allied', targetHeight: 1.82 },
  soldier_allied_mg: { path: 'personaj/pilimotchi askar.glb', category: 'soldier', faction: 'allied', targetHeight: 1.84 },
  soldier_allied_classic: { path: 'personaj/ww2_allied_soldier_low_poly_character_army.glb', category: 'soldier', faction: 'allied', targetHeight: 1.82 },

  // German / Axis Characters
  soldier_axis_flamer: { path: 'personaj/dushman olovli askari.glb', category: 'soldier', faction: 'axis', rigged: true, targetHeight: 1.88 },
  soldier_axis_sniper: { path: 'personaj/dushman sniper.glb', category: 'soldier', faction: 'axis', rigged: true, targetHeight: 1.83 },
  soldier_axis_officer: { path: 'personaj/military officer 3d model.glb', category: 'soldier', faction: 'axis', rigged: true, targetHeight: 1.86 },
  soldier_axis_heavy_mg: { path: 'personaj/dushman zirhli gas niqobli  pilimotchi.glb', category: 'soldier', faction: 'axis', targetHeight: 1.88 },
  soldier_axis_infantry: { path: 'personaj/dushman askar.glb', category: 'soldier', faction: 'axis', targetHeight: 1.82 },
  soldier_axis_classic: { path: 'personaj/cartoon_army_soldier_low_poly.glb', category: 'soldier', faction: 'axis', targetHeight: 1.82 },

  // ===================== 3A. DEDICATED FLAMETHROWER =====================
  wpn_flamethrower: { path: 'qurollar/olov qurol.glb', category: 'weapon', faction: 'axis', targetSpan: 1.10 },

  // ===================== 3B. ALLIED FACTION WEAPONS (qurollar/) =====================
  wpn_sten_mk2: { path: 'models/front/sten_gun_mk2_british_sub_machine_gun.glb', category: 'weapon' },
  wpn_thompson: { path: 'models/front/thompson_m1.glb', category: 'weapon' },
  wpn_bazooka: { path: 'models/front/ww2_us_bazooka.glb', category: 'weapon' },
  wpn_panzerfaust: { path: 'models/front/ww2_german_panzerfaust.glb', category: 'weapon' },
  wpn_bren: { path: 'qurollar/low-poly_bren_gun.glb', category: 'weapon', faction: 'allied', targetSpan: 1.10 },
  wpn_f1_grenade: { path: 'qurollar/low-poly_f1_hand_grenade.glb', category: 'prop', faction: 'allied', targetSpan: 0.14, solid: false },
  wpn_allied_kar98k: { path: 'qurollar/low-poly_kar98k.glb', category: 'weapon', faction: 'allied', targetSpan: 0.95 },
  wpn_springfield: { path: 'qurollar/low-poly_m1903a1_springfield.glb', category: 'weapon', faction: 'allied', targetSpan: 0.95 },
  wpn_mosin: { path: 'qurollar/low-poly_mosin_nagant.glb', category: 'weapon', faction: 'allied', targetSpan: 0.95 },
  wpn_mosin_sniper: { path: 'qurollar/low_poly_mosin_sniper.glb', category: 'weapon', faction: 'allied', targetSpan: 0.95 },
  wpn_ppsh41_lp: { path: 'qurollar/low-poly_ppsh_41.glb', category: 'weapon', faction: 'allied', targetSpan: 0.68 },
  wpn_ppsh41_hd: { path: 'qurollar/ppsh-41_game_ready.glb', category: 'weapon', faction: 'allied', targetSpan: 0.68 },
  wpn_m24_grenade: { path: 'qurollar/m24_granade_-_low_poly.glb', category: 'prop', faction: 'allied', targetSpan: 0.34, solid: false },
  wpn_mine01: { path: 'qurollar/mine-01.glb', category: 'prop', faction: 'allied', targetSpan: 0.42, solid: false },

  // ===================== 3C. GERMAN / AXIS FACTION WEAPONS (qurollar/) =====================
  wpn_gewehr43: { path: 'qurollar/low-poly_gewehr_43.glb', category: 'weapon', faction: 'axis', targetSpan: 0.95 },
  wpn_kar98k: { path: 'qurollar/low-poly_kar98k.glb', category: 'weapon', faction: 'axis', targetSpan: 0.95 },
  wpn_mp40: { path: 'qurollar/mp_40_low_poly.glb', category: 'weapon', faction: 'axis', targetSpan: 0.68 },
  wpn_mp40_mobile: { path: 'qurollar/low_poly_mp40-gun_for_mobile__indie_games.glb', category: 'weapon', faction: 'axis', targetSpan: 0.68 },
  wpn_mauser_c96: { path: 'qurollar/low-poly_masuer_c96.glb', category: 'weapon', faction: 'axis', targetSpan: 0.28 },
  wpn_sten: { path: 'qurollar/low-poly_sten_gun.glb', category: 'weapon', faction: 'axis', targetSpan: 0.68 },
  wpn_mk2_grenade: { path: 'qurollar/low-poly_mk2_grenade.glb', category: 'prop', faction: 'axis', targetSpan: 0.14, solid: false },
  wpn_stielhandgranate: { path: 'qurollar/stielhandgranate_impact_low-poly.glb', category: 'prop', faction: 'axis', targetSpan: 0.34, solid: false },

  // ===================== 4. SAMALYOT (4 WWII Aircraft) =====================
  air_curtiss_p40: { path: 'samalyot/curtiss_p40_airplane.glb', category: 'aircraft', faction: 'allied', targetSpan: 11.4 },
  air_he111: { path: 'samalyot/he111_low_poly.glb', category: 'aircraft', faction: 'axis', targetSpan: 22.6 },
  air_p40_warhawk: { path: 'samalyot/low_poly_p-40_warhawk.glb', category: 'aircraft', faction: 'allied', targetSpan: 11.4 },
  air_spitfire: { path: 'samalyot/low_poly_spitfire.glb', category: 'aircraft', faction: 'allied', targetSpan: 11.2 },

  // ===================== 5. XARITA UCHUN (39 WWII Map Buildings, Bunkers, Props, Guns) =====================
  map_naval_gun_type89: { path: 'xarita uchun/120mm_gun_m1_-_low_poly.glb', category: 'map', targetSpan: 6.4, solid: true, mountable: 'artillery', materialType: 'metal' },
  map_120mm_gun_m1: { path: 'xarita uchun/120mm_gun_m1_-_low_poly.glb', category: 'map', targetSpan: 7.4, solid: true, mountable: 'artillery', materialType: 'metal' },
  map_240mm_howitzer: { path: 'xarita uchun/120mm_gun_m1_-_low_poly.glb', category: 'map', targetSpan: 8.2, solid: true, mountable: 'artillery', materialType: 'metal' },
  map_flak37: { path: 'xarita uchun/oerlikon_20_mm_cannon.glb', category: 'map', targetSpan: 4.2, solid: true, mountable: 'artillery', materialType: 'metal' },
  map_carentan_buildings: { path: 'xarita uchun/3_buildings_-_ww2_carentan_inspired.glb', category: 'map', targetSpan: 26.0, solid: true, materialType: 'stone' },
  map_bombed_farm: { path: 'xarita uchun/bombed_farm_buildings_from_fps_creator_classic.glb', category: 'map', targetSpan: 13.5, solid: true, materialType: 'stone' },
  map_cartridge_box: { path: 'xarita uchun/box_of_cartridges_4k.glb', category: 'map', targetSpan: 0.95, solid: false, materialType: 'wood' },
  map_destroyed_car: { path: 'xarita uchun/destroyed_car_from_fps_creator_classic.glb', category: 'map', targetSpan: 4.6, solid: true, materialType: 'metal' },
  map_double_room_bldg: { path: 'xarita uchun/double_room-building.glb', category: 'map', targetSpan: 11.5, solid: true, materialType: 'stone' },
  map_equip_b: { path: 'xarita uchun/equipment_b_from_fps_creator_classic.glb', category: 'map', targetSpan: 3.6, solid: true, materialType: 'dirt' },
  map_equip_c: { path: 'xarita uchun/equipment_c_from_fps_creator_classic.glb', category: 'map', targetSpan: 1.5, solid: true, materialType: 'wood' },
  map_equip_d: { path: 'xarita uchun/equipment_d_from_fps_creator_classic.glb', category: 'map', targetSpan: 2.5, solid: true, materialType: 'dirt' },
  map_opel_blitz: { path: 'xarita uchun/free_low_poly_opel_blitz.glb', category: 'map', targetSpan: 6.1, solid: true, materialType: 'metal' },
  map_old_ammo_case: { path: 'xarita uchun/free_old_war_ammo_case_ww1-ww2.glb', category: 'map', targetSpan: 1.5, solid: true, materialType: 'wood' },
  map_freya_radar: { path: 'xarita uchun/freya.glb', category: 'map', targetHeight: 11.5, solid: true, materialType: 'metal' },
  map_furniture_b: { path: 'xarita uchun/weapon_crate_low-poly_pbr.glb', category: 'map', targetSpan: 1.9, solid: true, materialType: 'wood' },
  map_german_grenade_6mat: { path: 'xarita uchun/german_ww2_hand_grenade__6_material_low_poly.glb', category: 'map', targetSpan: 0.9, solid: false, materialType: 'metal' },
  map_jerrycan: { path: 'models/ww2_kit/fuel_barrel.glb', category: 'map', targetHeight: 0.48, solid: false, materialType: 'metal' },
  map_m43_grenade_frag: { path: 'qurollar/m24_granade_-_low_poly.glb', category: 'map', targetSpan: 0.35, solid: false, materialType: 'metal' },
  map_flak88: { path: 'xarita uchun/ordnance_quick-firing_6-pounder_7_cwt.glb', category: 'map', targetSpan: 4.5, solid: true, mountable: 'artillery', materialType: 'metal' },
  map_willys_scene: { path: 'zirhli texnika/low_poly_wiilys_mb.glb', category: 'map', targetSpan: 3.6, solid: true, materialType: 'metal' },
  map_rocks: { path: 'xarita uchun/low_poly_rocks.glb', category: 'map', targetSpan: 3.4, solid: true, materialType: 'stone' },
  map_treasure_chest: { path: 'xarita uchun/low_poly_treasure_chest (1).glb', category: 'map', targetSpan: 1.35, solid: true, materialType: 'wood' },
  map_m1919_browning: { path: 'qurollar/low-poly_bren_gun.glb', category: 'map', targetSpan: 1.20, solid: true, mountable: 'mg', materialType: 'metal' },
  map_oerlikon_20mm: { path: 'xarita uchun/oerlikon_20_mm_cannon.glb', category: 'map', targetSpan: 2.15, solid: true, mountable: 'mg', materialType: 'metal' },
  map_6pounder_at: { path: 'xarita uchun/ordnance_quick-firing_6-pounder_7_cwt.glb', category: 'map', targetSpan: 4.8, solid: true, mountable: 'artillery', materialType: 'metal' },
  map_small_bombed_farm: { path: 'xarita uchun/small_bombed_farm_building.glb', category: 'map', targetSpan: 9.2, solid: true, materialType: 'stone' },
  map_stielhandgranate24: { path: 'qurollar/m24_granade_-_low_poly.glb', category: 'map', targetSpan: 0.35, solid: false, materialType: 'metal' },
  map_tree: { path: 'xarita uchun/tree_low_poly_lowpoly.glb', category: 'map', targetHeight: 8.5, solid: true, colliderScaleXZ: 0.18, materialType: 'wood' },
  map_type3_120mm_aa: { path: 'xarita uchun/oerlikon_20_mm_cannon.glb', category: 'map', targetSpan: 8.2, solid: true, mountable: 'artillery', materialType: 'metal' },
  map_weapon_crate: { path: 'xarita uchun/weapon_crate_low-poly_pbr.glb', category: 'map', targetSpan: 1.75, solid: true, materialType: 'wood' },
  map_city_scene: { path: 'xarita uchun/3_buildings_-_ww2_carentan_inspired.glb', category: 'map', targetSpan: 26.0, solid: true, materialType: 'stone' },
  map_ww2_house1: { path: 'xarita uchun/small_bombed_farm_building.glb', category: 'map', targetSpan: 10.5, solid: true, materialType: 'stone' },
  map_field_bunker: { path: 'xarita uchun/ww2_field_bunker.glb', category: 'map', targetSpan: 9.8, solid: true, materialType: 'stone' },
  map_gas_canister: { path: 'models/ww2_kit/fuel_barrel.glb', category: 'map', targetHeight: 0.52, solid: false, materialType: 'metal' },
  map_schilderhaus: { path: 'xarita uchun/ww2_german_schilderhaus.glb', category: 'map', targetHeight: 2.85, solid: true, materialType: 'wood' },
  map_handheld_radio: { path: 'xarita uchun/ww2_handheld_radio.glb', category: 'map', targetHeight: 0.55, solid: false, materialType: 'metal' },
  map_weapons_pack: { path: 'xarita uchun/weapon_crate_low-poly_pbr.glb', category: 'map', targetSpan: 3.2, solid: true, materialType: 'wood' },
  map_medical_tent: { path: 'xarita uchun/wwii_medical_tent.glb', category: 'map', targetSpan: 6.4, solid: true, materialType: 'wood' },

  // ===================== 6. ZIRHLI TEXNIKA (17 WWII Tanks, APCs, Jeeps & AA Guns) =====================
  veh_37mm_m3: { path: 'zirhli texnika/37mm_m3.glb', category: 'vehicle', faction: 'allied', targetSpan: 4.4, solid: true, mountable: 'artillery', materialType: 'metal' },
  veh_flak37: { path: 'models/front/ww2_flak_truck_based_on_opel_free.glb', category: 'vehicle', faction: 'axis', targetSpan: 4.2, solid: true, mountable: 'artillery', materialType: 'metal' },
  veh_challenger_a30: { path: 'zirhli texnika/low_poly_challenger_a30_cruiser.glb', category: 'vehicle', faction: 'allied', targetSpan: 7.5, solid: true, drivable: true, materialType: 'metal' },
  veh_kv1e: { path: 'models/front/kv1-e_ww2_tank.glb', category: 'vehicle', faction: 'allied', targetSpan: 6.8, solid: true, drivable: true, materialType: 'metal' },
  veh_m41_bulldog: { path: 'zirhli texnika/low_poly_challenger_a30_cruiser.glb', category: 'vehicle', faction: 'allied', targetSpan: 5.8, solid: true, drivable: true, materialType: 'metal' },
  veh_panzer2: { path: 'models/front/vickers_medium_tank_mk_1.glb', category: 'vehicle', faction: 'axis', targetSpan: 4.9, solid: true, drivable: true, materialType: 'metal' },
  veh_willys_lp: { path: 'zirhli texnika/low_poly_wiilys_mb.glb', category: 'vehicle', faction: 'allied', targetSpan: 3.45, solid: true, drivable: true, materialType: 'metal' },
  veh_m1939_61k: { path: 'models/front/ww2_flak_truck_based_on_opel_free.glb', category: 'vehicle', faction: 'allied', targetSpan: 5.2, solid: true, mountable: 'artillery', materialType: 'metal' },
  veh_m4_sherman: { path: 'zirhli texnika/low_poly_challenger_a30_cruiser.glb', category: 'vehicle', faction: 'allied', targetSpan: 6.0, solid: true, drivable: true, materialType: 'metal' },
  veh_panzer4: { path: 'models/front/kv1-e_ww2_tank.glb', category: 'vehicle', faction: 'axis', targetSpan: 6.1, solid: true, drivable: true, materialType: 'metal' },
  veh_t34_85: { path: 'models/front/kv1-e_ww2_tank.glb', category: 'vehicle', faction: 'allied', targetSpan: 7.4, solid: true, drivable: true, materialType: 'metal' },
  veh_kv1_f34: { path: 'models/front/kv1-e_ww2_tank.glb', category: 'vehicle', faction: 'allied', targetSpan: 6.9, solid: true, drivable: true, materialType: 'metal' },
  veh_kv1_zis5: { path: 'models/front/kv1-e_ww2_tank.glb', category: 'vehicle', faction: 'allied', targetSpan: 7.0, solid: true, drivable: true, materialType: 'metal' },
  veh_type97_chiha: { path: 'models/front/vickers_medium_tank_mk_1.glb', category: 'vehicle', faction: 'axis', targetSpan: 5.6, solid: true, drivable: true, materialType: 'metal' },
  veh_willys_hd: { path: 'zirhli texnika/low_poly_wiilys_mb.glb', category: 'vehicle', faction: 'allied', targetSpan: 3.55, solid: true, drivable: true, materialType: 'metal' },

  // ===================== 7. BLENDER 4.2 LOW-POLY WW2 ASSET KIT (public/models/ww2_kit/ — 390KB total!) =====================
  kit_bunker_main:      { path: 'models/ww2_kit/bunker_main.glb', category: 'map', rawMeters: true, solid: true, materialType: 'stone' },
  kit_pillbox_mg:       { path: 'models/ww2_kit/pillbox_mg.glb', category: 'map', rawMeters: true, solid: true, materialType: 'stone' },
  kit_watchtower_wood:  { path: 'models/ww2_kit/watchtower_wood.glb', category: 'map', rawMeters: true, solid: true, materialType: 'wood' },
  kit_ruined_house_eu:  { path: 'models/ww2_kit/ruined_house_eu.glb', category: 'map', rawMeters: true, solid: true, materialType: 'stone' },
  kit_train_station_eu: { path: 'models/ww2_kit/train_station_eu.glb', category: 'map', rawMeters: true, solid: true, materialType: 'stone' },
  kit_trench_segment:   { path: 'models/ww2_kit/trench_segment.glb', category: 'map', rawMeters: true, solid: true, materialType: 'wood' },
  kit_sandbag_wall:     { path: 'models/ww2_kit/sandbag_wall.glb', category: 'map', rawMeters: true, solid: true, materialType: 'dirt' },
  kit_czech_hedgehog:   { path: 'models/ww2_kit/czech_hedgehog.glb', category: 'map', rawMeters: true, solid: true, materialType: 'metal' },
  kit_barbed_wire:      { path: 'models/ww2_kit/barbed_wire.glb', category: 'map', rawMeters: true, solid: true, materialType: 'metal' },
  kit_ammo_crate:       { path: 'models/ww2_kit/ammo_crate.glb', category: 'map', rawMeters: true, solid: true, materialType: 'wood' },
  kit_fuel_barrel:      { path: 'models/ww2_kit/fuel_barrel.glb', category: 'map', rawMeters: true, solid: true, materialType: 'metal' },
  kit_pine_tree_ww2:    { path: 'models/ww2_kit/pine_tree_ww2.glb', category: 'map', rawMeters: true, solid: true, colliderScaleXZ: 0.16, materialType: 'wood' },
  kit_dead_tree_war:    { path: 'models/ww2_kit/dead_tree_war.glb', category: 'map', rawMeters: true, solid: true, colliderScaleXZ: 0.22, materialType: 'wood' },
  kit_rock_cluster:     { path: 'models/ww2_kit/rock_cluster.glb', category: 'map', rawMeters: true, solid: true, colliderScaleXZ: 0.72, materialType: 'stone' },
  kit_ruined_truck_40s: { path: 'models/ww2_kit/ruined_truck_40s.glb', category: 'map', rawMeters: true, solid: true, materialType: 'metal' },
};

import kit from '../public/models/ww2_kit/manifest.json?raw';
import landmarks from '../public/models/landmarks/manifest.json?raw';

for(const {file,solid} of JSON.parse(landmarks)){
  const name=file.slice(0,-4);
  ASSET_MANIFEST['kit_'+name]={
    path:'models/landmarks/'+file,category:'map',rawMeters:true,solid,
    materialType:/span|wagon|signal/.test(name)?'metal':name==='village_mill'?'stone':'wood',
  };
}
export const WW2_KIT_KEYS = [...new Set([
  ...JSON.parse(kit).assets.map(({file})=>'kit_'+file.slice(0,-4)),
  ...Object.keys(ASSET_MANIFEST).filter(key=>key.startsWith('kit_')),
])];
import chapterModels from '../public/models/chapters/manifest.json?raw';
export const CHAPTER_MODELS = {};
for(const {file,solid,chapter} of JSON.parse(chapterModels)){
  const key='kit_'+file.slice(0,-4);
  ASSET_MANIFEST[key]={path:'models/chapters/'+file,category:'map',rawMeters:true,solid,chapter,
    materialType:/mill|lodge|shelter|gate|wheel/.test(file)?'wood':
      /tower|arch|clock|plant|chapel/.test(file)?'stone':'metal'};
  (CHAPTER_MODELS[chapter]??=[]).push(key);
}
const fleet = [
  ['air_spit_new',11.2], ['map_flak_new',5.2],
  ['veh_cromwell',6.8,'allied',true], ['veh_wirbel',5.8,'axis'],
  ['veh_jagd',7,'axis',true], ['veh_m10',6.8,'allied',true],
  ['veh_sd',6,'axis'], ['veh_t34_41',6.6,'allied',true],
  ['veh_t34_85',7.4,'allied',true]
];
fleet.forEach(([key,targetSpan,faction,reverseAxis=false],i)=>{
  const base=ASSET_MANIFEST[['air_spitfire','map_flak37'][i] || 'veh_t34_85'];
  ASSET_MANIFEST[key]={...base,path:'models/fleet/'+i+'.glb',targetSpan,faction:faction??base.faction,reverseAxis};
});

export const ALL_ASSET_KEYS = Object.keys(ASSET_MANIFEST);
export const TOTAL_GLB_COUNT = ALL_ASSET_KEYS.length;
