// src/assetManifest.js
// Complete 100% Registry of ALL 92 .glb models across all 6 workspace folders:
// kema (2), personaj (9), qurollar (21), samalyot (4), xarita uchun (39), zirhli texnika (17)

export const ASSET_MANIFEST = {
  // ===================== 1. KEMA (2 Naval Warships) =====================
  ship_dunkerque: {
    path: 'kema/dunkerque_fast_battleship.glb',
    category: 'ship',
    targetSpan: 78.0,
    solid: false,
  },
  ship_bismarck: {
    path: 'kema/lowpoly_kms_bismarck.glb',
    category: 'ship',
    targetSpan: 86.0,
    solid: false,
  },

  // ===================== 2. PERSONAJ (9 WWII Soldiers) =====================
  soldier_cartoon_allied: {
    path: 'personaj/cartoon_army_soldier_low_poly.glb',
    category: 'soldier',
    faction: 'allied',
    targetHeight: 1.82,
  },
  soldier_gebirgsjager: {
    path: 'personaj/gebirgsjager_low_poly.glb',
    category: 'soldier',
    faction: 'axis',
    targetHeight: 1.84,
  },
  soldier_rigged: {
    path: 'personaj/soldier.glb',
    category: 'soldier',
    faction: 'axis',
    targetHeight: 1.82,
  },
  soldier_axis_18: {
    path: 'personaj/soldier18_from_fps_creator_classic.glb',
    category: 'soldier',
    faction: 'axis',
    targetHeight: 1.83,
  },
  soldier_axis_3: {
    path: 'personaj/soldier3_from_fps_creator_classic.glb',
    category: 'soldier',
    faction: 'axis',
    targetHeight: 1.82,
  },
  soldier_axis_4: {
    path: 'personaj/soldier4_from_fps_creator_classic.glb',
    category: 'soldier',
    faction: 'axis',
    targetHeight: 1.82,
  },
  soldier_tommy: {
    path: 'personaj/tommy4_from_fps_creator_classic.glb',
    category: 'soldier',
    faction: 'allied',
    targetHeight: 1.82,
  },
  soldier_allied_main: {
    path: 'personaj/ww2_allied_soldier_low_poly_character_army.glb',
    category: 'soldier',
    faction: 'allied',
    targetHeight: 1.82,
  },
  soldier_allied_squad2: {
    path: 'personaj/ww2_allied_soldier_low_poly_character_army (1).glb',
    category: 'soldier',
    faction: 'allied',
    targetHeight: 1.82,
  },

  // ===================== 3. QUROLLAR (21 WWII Weapons & Explosives) =====================
  wpn_browning_m1917: {
    path: 'qurollar/browning_m1917.glb',
    category: 'weapon',
    targetSpan: 1.05,
  },
  wpn_colt_comp: {
    path: 'qurollar/colt_m1911_-_recoil_compensator.glb',
    category: 'weapon',
    targetSpan: 0.25,
  },
  wpn_kar98k_zf4: {
    path: 'qurollar/kar98k_with_zf4.glb',
    category: 'weapon',
    targetSpan: 1.11,
  },
  wpn_bren: {
    path: 'qurollar/low-poly_bren_gun.glb',
    category: 'weapon',
    targetSpan: 1.15,
  },
  wpn_kar98k: {
    path: 'qurollar/low-poly_kar98k.glb',
    category: 'weapon',
    targetSpan: 1.10,
  },
  wpn_springfield: {
    path: 'qurollar/low-poly_m1903a1_springfield.glb',
    category: 'weapon',
    targetSpan: 1.10,
  },
  wpn_m1911: {
    path: 'qurollar/low-poly_m1911.glb',
    category: 'weapon',
    targetSpan: 0.23,
  },
  wpn_m1_carbine: {
    path: 'qurollar/low-poly_m1_carbine.glb',
    category: 'weapon',
    targetSpan: 0.90,
  },
  wpn_m1_garand: {
    path: 'qurollar/low-poly_m1_garand.glb',
    category: 'weapon',
    targetSpan: 1.10,
  },
  wpn_mauser_c96: {
    path: 'qurollar/low-poly_masuer_c96.glb',
    category: 'weapon',
    targetSpan: 0.31,
  },
  wpn_owen: {
    path: 'qurollar/low-poly_owen_gun.glb',
    category: 'weapon',
    targetSpan: 0.81,
  },
  wpn_ppsh41_lp: {
    path: 'qurollar/low-poly_ppsh_41.glb',
    category: 'weapon',
    targetSpan: 0.84,
  },
  wpn_thompson_1928: {
    path: 'qurollar/low-poly_thompson_m1928 (1).glb',
    category: 'weapon',
    targetSpan: 0.85,
  },
  wpn_thompson_m1a1: {
    path: 'qurollar/low-poly_thompson_m1a1.glb',
    category: 'weapon',
    targetSpan: 0.81,
  },
  wpn_pzb39: {
    path: 'qurollar/lowpoly_pzb39.glb',
    category: 'weapon',
    targetSpan: 1.58,
  },
  wpn_m24_grenade: {
    path: 'qurollar/m24_granade_-_low_poly.glb',
    category: 'prop',
    targetSpan: 0.36,
    solid: false,
  },
  wpn_mine01: {
    path: 'qurollar/mine-01.glb',
    category: 'prop',
    targetSpan: 0.42,
    solid: false,
  },
  wpn_mp40: {
    path: 'qurollar/mp_40_low_poly.glb',
    category: 'weapon',
    targetSpan: 0.66,
  },
  wpn_ppsh41_hd: {
    path: 'qurollar/ppsh-41_low_poly.glb',
    category: 'weapon',
    targetSpan: 0.84,
  },
  wpn_grenades_pack: {
    path: 'qurollar/world_war_ii_grenades_low_poly.glb',
    category: 'prop',
    targetSpan: 0.65,
    solid: false,
  },
  wpn_rack_pack: {
    path: 'qurollar/ww2_low_poly_weapons_pack.glb',
    category: 'prop',
    targetSpan: 2.6,
    solid: true,
  },

  // ===================== 4. SAMALYOT (4 WWII Aircraft) =====================
  air_curtiss_p40: {
    path: 'samalyot/curtiss_p40_airplane.glb',
    category: 'aircraft',
    faction: 'allied',
    targetSpan: 11.4,
  },
  air_he111: {
    path: 'samalyot/he111_low_poly.glb',
    category: 'aircraft',
    faction: 'axis',
    targetSpan: 22.6,
  },
  air_p40_warhawk: {
    path: 'samalyot/low_poly_p-40_warhawk.glb',
    category: 'aircraft',
    faction: 'allied',
    targetSpan: 11.4,
  },
  air_spitfire: {
    path: 'samalyot/low_poly_spitfire.glb',
    category: 'aircraft',
    faction: 'allied',
    targetSpan: 11.2,
  },

  // ===================== 5. XARITA UCHUN (39 WWII Map Buildings, Bunkers, Props, Guns) =====================
  map_naval_gun_type89: {
    path: 'xarita uchun/12.7_cm40_5_type_89.glb',
    category: 'map',
    targetSpan: 6.4,
    solid: true,
  },
  map_120mm_gun_m1: {
    path: 'xarita uchun/120mm_gun_m1_-_low_poly.glb',
    category: 'map',
    targetSpan: 7.4,
    solid: true,
  },
  map_240mm_howitzer: {
    path: 'xarita uchun/240_mm_howitzer_m1_black_dragon_r.o.c_army.glb',
    category: 'map',
    targetSpan: 9.8,
    solid: true,
  },
  map_flak37: {
    path: 'xarita uchun/3_7cm_flak_37.glb',
    category: 'map',
    targetSpan: 4.2,
    solid: true,
  },
  map_carentan_buildings: {
    path: 'xarita uchun/3_buildings_-_ww2_carentan_inspired.glb',
    category: 'map',
    targetSpan: 26.0,
    solid: true,
  },
  map_bombed_farm: {
    path: 'xarita uchun/bombed_farm_buildings_from_fps_creator_classic.glb',
    category: 'map',
    targetSpan: 13.5,
    solid: true,
  },
  map_cartridge_box: {
    path: 'xarita uchun/box_of_cartridges_4k.glb',
    category: 'map',
    targetSpan: 0.95,
    solid: false,
  },
  map_destroyed_car: {
    path: 'xarita uchun/destroyed_car_from_fps_creator_classic.glb',
    category: 'map',
    targetSpan: 4.6,
    solid: true,
  },
  map_double_room_bldg: {
    path: 'xarita uchun/double_room-building.glb',
    category: 'map',
    targetSpan: 11.5,
    solid: true,
  },
  map_equip_b: {
    path: 'xarita uchun/equipment_b_from_fps_creator_classic.glb',
    category: 'map',
    targetSpan: 3.6,
    solid: true,
  },
  map_equip_c: {
    path: 'xarita uchun/equipment_c_from_fps_creator_classic.glb',
    category: 'map',
    targetSpan: 1.5,
    solid: true,
  },
  map_equip_d: {
    path: 'xarita uchun/equipment_d_from_fps_creator_classic.glb',
    category: 'map',
    targetSpan: 2.5,
    solid: true,
  },
  map_opel_blitz: {
    path: 'xarita uchun/free_low_poly_opel_blitz.glb',
    category: 'map',
    targetSpan: 6.1,
    solid: true,
  },
  map_old_ammo_case: {
    path: 'xarita uchun/free_old_war_ammo_case_ww1-ww2.glb',
    category: 'map',
    targetSpan: 1.5,
    solid: true,
  },
  map_freya_radar: {
    path: 'xarita uchun/freya.glb',
    category: 'map',
    targetHeight: 11.5,
    solid: true,
  },
  map_furniture_b: {
    path: 'xarita uchun/furniture_b_models_from_fps_creator_classic.glb',
    category: 'map',
    targetSpan: 5.5,
    solid: true,
  },
  map_german_grenade_6mat: {
    path: 'xarita uchun/german_ww2_hand_grenade__6_material_low_poly.glb',
    category: 'map',
    targetSpan: 0.9,
    solid: false,
  },
  map_jerrycan: {
    path: 'xarita uchun/german_ww2_jerrycan.glb',
    category: 'map',
    targetHeight: 0.48,
    solid: false,
  },
  map_m43_grenade_frag: {
    path: 'xarita uchun/low-poly_m43_stielhandgranate_with_fragmentation.glb',
    category: 'map',
    targetSpan: 0.45,
    solid: false,
  },
  map_flak88: {
    path: 'xarita uchun/low-poly_ww2_flak_8.8.glb',
    category: 'map',
    targetSpan: 7.6,
    solid: true,
  },
  map_willys_scene: {
    path: 'xarita uchun/low_poly_military_jeep_-_willys_mb_-_ww2_scene.glb',
    category: 'map',
    targetSpan: 5.8,
    solid: true,
  },
  map_rocks: {
    path: 'xarita uchun/low_poly_rocks.glb',
    category: 'map',
    targetSpan: 3.4,
    solid: true,
  },
  map_treasure_chest: {
    path: 'xarita uchun/low_poly_treasure_chest (1).glb',
    category: 'map',
    targetSpan: 1.35,
    solid: true,
  },
  map_m1919_browning: {
    path: 'xarita uchun/m1919_browning_low_poly.glb',
    category: 'map',
    targetSpan: 1.45,
    solid: true,
  },
  map_oerlikon_20mm: {
    path: 'xarita uchun/oerlikon_20_mm_cannon.glb',
    category: 'map',
    targetSpan: 3.6,
    solid: true,
  },
  map_6pounder_at: {
    path: 'xarita uchun/ordnance_quick-firing_6-pounder_7_cwt.glb',
    category: 'map',
    targetSpan: 4.8,
    solid: true,
  },
  map_small_bombed_farm: {
    path: 'xarita uchun/small_bombed_farm_building.glb',
    category: 'map',
    targetSpan: 9.2,
    solid: true,
  },
  map_stielhandgranate24: {
    path: 'xarita uchun/stielhandgranate_24_grenade_ww1_ww2_free_model.glb',
    category: 'map',
    targetSpan: 0.38,
    solid: false,
  },
  map_tree: {
    path: 'xarita uchun/tree_low_poly_lowpoly.glb',
    category: 'map',
    targetHeight: 8.5,
    solid: true,
    colliderScaleXZ: 0.18, // Trunk collision only, don't block on leaf canopy!
  },
  map_type3_120mm_aa: {
    path: 'xarita uchun/type_3_120mm_heavy_aa_gun_-_low_poly.glb',
    category: 'map',
    targetSpan: 8.2,
    solid: true,
  },
  map_weapon_crate: {
    path: 'xarita uchun/weapon_crate_low-poly_pbr.glb',
    category: 'map',
    targetSpan: 1.75,
    solid: true,
  },
  map_city_scene: {
    path: 'xarita uchun/world_war_2_low_poly_city_scene__louis_noppe.glb',
    category: 'map',
    targetSpan: 88.0,
    solid: false, // Walkable street layout; individual building colliders placed around blocks
  },
  map_ww2_house1: {
    path: 'xarita uchun/world_war_ii_house_1_-_low_poly.glb',
    category: 'map',
    targetSpan: 10.5,
    solid: true,
  },
  map_field_bunker: {
    path: 'xarita uchun/ww2_field_bunker.glb',
    category: 'map',
    targetSpan: 9.8,
    solid: true,
  },
  map_gas_canister: {
    path: 'xarita uchun/ww2_german_gas_canister.glb',
    category: 'map',
    targetHeight: 0.65,
    solid: false,
  },
  map_schilderhaus: {
    path: 'xarita uchun/ww2_german_schilderhaus.glb',
    category: 'map',
    targetHeight: 2.85,
    solid: true,
  },
  map_handheld_radio: {
    path: 'xarita uchun/ww2_handheld_radio.glb',
    category: 'map',
    targetHeight: 0.55,
    solid: false,
  },
  map_weapons_pack: {
    path: 'xarita uchun/ww2_weapons_pack.glb',
    category: 'map',
    targetSpan: 3.2,
    solid: true,
  },
  map_medical_tent: {
    path: 'xarita uchun/wwii_medical_tent.glb',
    category: 'map',
    targetSpan: 6.4,
    solid: true,
  },

  // ===================== 6. ZIRHLI TEXNIKA (17 WWII Tanks, APCs, Jeeps & AA Guns) =====================
  veh_37mm_m3: {
    path: 'zirhli texnika/37mm_m3.glb',
    category: 'vehicle',
    faction: 'allied',
    targetSpan: 4.4,
    solid: true,
  },
  veh_flak37: {
    path: 'zirhli texnika/3_7cm_flak_37.glb',
    category: 'vehicle',
    faction: 'axis',
    targetSpan: 4.2,
    solid: true,
  },
  veh_ba64: {
    path: 'zirhli texnika/ba-64_armored_car.glb',
    category: 'vehicle',
    faction: 'allied',
    targetSpan: 3.8,
    solid: true,
  },
  veh_sdkfz222: {
    path: 'zirhli texnika/free_sd.kfz.222.glb',
    category: 'vehicle',
    faction: 'axis',
    targetSpan: 4.8,
    solid: true,
  },
  veh_challenger_a30: {
    path: 'zirhli texnika/low_poly_challenger_a30_cruiser.glb',
    category: 'vehicle',
    faction: 'allied',
    targetSpan: 7.5,
    solid: true,
  },
  veh_kv1e: {
    path: 'zirhli texnika/low_poly_kv-1e.glb',
    category: 'vehicle',
    faction: 'allied',
    targetSpan: 6.8,
    solid: true,
  },
  veh_m41_bulldog: {
    path: 'zirhli texnika/low_poly_m41walker_bulldog.glb',
    category: 'vehicle',
    faction: 'allied',
    targetSpan: 5.8,
    solid: true,
  },
  veh_panzer2: {
    path: 'zirhli texnika/low_poly_panzer_ii.glb',
    category: 'vehicle',
    faction: 'axis',
    targetSpan: 4.9,
    solid: true,
  },
  veh_willys_lp: {
    path: 'zirhli texnika/low_poly_wiilys_mb.glb',
    category: 'vehicle',
    faction: 'allied',
    targetSpan: 3.45,
    solid: true,
  },
  veh_m1939_61k: {
    path: 'zirhli texnika/m1939_61k_vrs_anti-aircraft_gun.glb',
    category: 'vehicle',
    faction: 'allied',
    targetSpan: 5.2,
    solid: true,
  },
  veh_m4_sherman: {
    path: 'zirhli texnika/m4_sherman_-_low_poly.glb',
    category: 'vehicle',
    faction: 'allied',
    targetSpan: 6.0,
    solid: true,
  },
  veh_panzer4: {
    path: 'zirhli texnika/panzerkampfwagen_iv_ausf.e__low_poly_version.glb',
    category: 'vehicle',
    faction: 'axis',
    targetSpan: 6.1,
    solid: true,
  },
  veh_t34_85: {
    path: 'zirhli texnika/t-3485_-_low_poly.glb',
    category: 'vehicle',
    faction: 'allied',
    targetSpan: 7.4,
    solid: true,
  },
  veh_kv1_f34: {
    path: 'zirhli texnika/tank_kv-1_f-34__1941.glb',
    category: 'vehicle',
    faction: 'allied',
    targetSpan: 6.9,
    solid: true,
  },
  veh_kv1_zis5: {
    path: 'zirhli texnika/tank_kv-1_zis-5__1941.glb',
    category: 'vehicle',
    faction: 'allied',
    targetSpan: 7.0,
    solid: true,
  },
  veh_type97_chiha: {
    path: 'zirhli texnika/type_97_chi-ha_long_gun.glb',
    category: 'vehicle',
    faction: 'axis',
    targetSpan: 5.6,
    solid: true,
  },
  veh_willys_hd: {
    path: 'zirhli texnika/willys_mb.glb',
    category: 'vehicle',
    faction: 'allied',
    targetSpan: 3.55,
    solid: true,
  },
};

export const ALL_ASSET_KEYS = Object.keys(ASSET_MANIFEST);
export const TOTAL_GLB_COUNT = ALL_ASSET_KEYS.length; // 92
