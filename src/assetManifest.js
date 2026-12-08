// src/assetManifest.js
// Complete 100% Real-Path Registry for WALERON: WW2
// - qurollar/Ittifoqchilar qurollari/ (Allied Faction Weapons)
// - qurollar/Nemislar qurollari/ (German/Axis Faction Weapons)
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

  // ===================== 3B. ALLIED FACTION WEAPONS (qurollar/Ittifoqchilar qurollari/) =====================
  // Strict normalized lengths: Pistols 0.28m, SMGs 0.68m, Rifles 0.95m, LMGs 1.10m
  wpn_bar_m1918: { path: 'qurollar/Ittifoqchilar qurollari/low-poly_bar_m1918a2.glb', category: 'weapon', faction: 'allied', targetSpan: 1.10 },
  wpn_bren: { path: 'qurollar/Ittifoqchilar qurollari/low-poly_bren_gun.glb', category: 'weapon', faction: 'allied', targetSpan: 1.10 },
  wpn_f1_grenade: { path: 'qurollar/Ittifoqchilar qurollari/low-poly_f1_hand_grenade.glb', category: 'prop', faction: 'allied', targetSpan: 0.14, solid: false },
  wpn_allied_kar98k: { path: 'qurollar/Ittifoqchilar qurollari/low-poly_kar98k.glb', category: 'weapon', faction: 'allied', targetSpan: 0.95 },
  wpn_springfield: { path: 'qurollar/Ittifoqchilar qurollari/low-poly_m1903a1_springfield.glb', category: 'weapon', faction: 'allied', targetSpan: 0.95 },
  wpn_m1911: { path: 'qurollar/Ittifoqchilar qurollari/low-poly_m1911.glb', category: 'weapon', faction: 'allied', targetSpan: 0.28 },
  wpn_m1_carbine: { path: 'qurollar/Ittifoqchilar qurollari/low-poly_m1_carbine.glb', category: 'weapon', faction: 'allied', targetSpan: 0.95 },
  wpn_m1_garand: { path: 'qurollar/Ittifoqchilar qurollari/low-poly_m1_garand.glb', category: 'weapon', faction: 'allied', targetSpan: 0.95 },
  wpn_mosin: { path: 'qurollar/Ittifoqchilar qurollari/low-poly_mosin_nagant.glb', category: 'weapon', faction: 'allied', targetSpan: 0.95 },
  wpn_mosin_sniper: { path: 'qurollar/Ittifoqchilar qurollari/low_poly_mosin_sniper.glb', category: 'weapon', faction: 'allied', targetSpan: 0.95 },
  wpn_owen: { path: 'qurollar/Ittifoqchilar qurollari/low-poly_owen_gun.glb', category: 'weapon', faction: 'allied', targetSpan: 0.68 },
  wpn_ppsh41_lp: { path: 'qurollar/Ittifoqchilar qurollari/low-poly_ppsh_41.glb', category: 'weapon', faction: 'allied', targetSpan: 0.68 },
  wpn_ppsh41_hd: { path: 'qurollar/Ittifoqchilar qurollari/ppsh-41_game_ready.glb', category: 'weapon', faction: 'allied', targetSpan: 0.68 },
  wpn_ppsh41_alt: { path: 'qurollar/Ittifoqchilar qurollari/ppsh-41_low_poly.glb', category: 'weapon', faction: 'allied', targetSpan: 0.68 },
  wpn_thompson_m1a1: { path: 'qurollar/Ittifoqchilar qurollari/low-poly_thompson_m1a1.glb', category: 'weapon', faction: 'allied', targetSpan: 0.68 },
  wpn_webley: { path: 'qurollar/Ittifoqchilar qurollari/low-poly_webley_mk._vi.glb', category: 'weapon', faction: 'allied', targetSpan: 0.28 },
  wpn_pzb39: { path: 'qurollar/Ittifoqchilar qurollari/lowpoly_pzb39.glb', category: 'weapon', faction: 'allied', targetSpan: 1.10 },
  wpn_m24_grenade: { path: 'qurollar/Ittifoqchilar qurollari/m24_granade_-_low_poly.glb', category: 'prop', faction: 'allied', targetSpan: 0.34, solid: false },
  wpn_mine01: { path: 'qurollar/Ittifoqchilar qurollari/mine-01.glb', category: 'prop', faction: 'allied', targetSpan: 0.42, solid: false },

  // ===================== 3C. GERMAN / AXIS FACTION WEAPONS (qurollar/Nemislar qurollari/) =====================
  wpn_stg44: { path: 'qurollar/Nemislar qurollari/low-poly_stg_44.glb', category: 'weapon', faction: 'axis', targetSpan: 0.95 },
  wpn_mg42: { path: 'qurollar/Nemislar qurollari/low-poly_mg_42.glb', category: 'weapon', faction: 'axis', targetSpan: 1.10 },
  wpn_gewehr43: { path: 'qurollar/Nemislar qurollari/low-poly_gewehr_43.glb', category: 'weapon', faction: 'axis', targetSpan: 0.95 },
  wpn_kar98k: { path: 'qurollar/Nemislar qurollari/low-poly_kar98k.glb', category: 'weapon', faction: 'axis', targetSpan: 0.95 },
  wpn_mp40: { path: 'qurollar/Nemislar qurollari/low-poly_mp40.glb', category: 'weapon', faction: 'axis', targetSpan: 0.68 },
  wpn_mp40_alt: { path: 'qurollar/Nemislar qurollari/mp_40_low_poly.glb', category: 'weapon', faction: 'axis', targetSpan: 0.68 },
  wpn_mp40_mobile: { path: 'qurollar/Nemislar qurollari/low_poly_mp40-gun_for_mobile__indie_games.glb', category: 'weapon', faction: 'axis', targetSpan: 0.68 },
  wpn_luger_p08: { path: 'qurollar/Nemislar qurollari/low-poly_p08_luger.glb', category: 'weapon', faction: 'axis', targetSpan: 0.28 },
  wpn_mauser_c96: { path: 'qurollar/Nemislar qurollari/low-poly_masuer_c96.glb', category: 'weapon', faction: 'axis', targetSpan: 0.28 },
  wpn_tokarev: { path: 'qurollar/Nemislar qurollari/low-poly_tokarev_tt-30.glb', category: 'weapon', faction: 'axis', targetSpan: 0.28 },
  wpn_sten: { path: 'qurollar/Nemislar qurollari/low-poly_sten_gun.glb', category: 'weapon', faction: 'axis', targetSpan: 0.68 },
  wpn_thompson_1928: { path: 'qurollar/Nemislar qurollari/low-poly_thompson_m1928.glb', category: 'weapon', faction: 'axis', targetSpan: 0.68 },
  wpn_browning_m1917: { path: 'qurollar/Nemislar qurollari/browning_m1917.glb', category: 'weapon', faction: 'axis', targetSpan: 1.10 },
  wpn_mk2_grenade: { path: 'qurollar/Nemislar qurollari/low-poly_mk2_grenade.glb', category: 'prop', faction: 'axis', targetSpan: 0.14, solid: false },
  wpn_stielhandgranate: { path: 'qurollar/Nemislar qurollari/stielhandgranate_impact_low-poly.glb', category: 'prop', faction: 'axis', targetSpan: 0.34, solid: false },

  // ===================== 4. SAMALYOT (4 WWII Aircraft) =====================
  air_curtiss_p40: { path: 'samalyot/curtiss_p40_airplane.glb', category: 'aircraft', faction: 'allied', targetSpan: 11.4 },
  air_he111: { path: 'samalyot/he111_low_poly.glb', category: 'aircraft', faction: 'axis', targetSpan: 22.6 },
  air_p40_warhawk: { path: 'samalyot/low_poly_p-40_warhawk.glb', category: 'aircraft', faction: 'allied', targetSpan: 11.4 },
  air_spitfire: { path: 'samalyot/low_poly_spitfire.glb', category: 'aircraft', faction: 'allied', targetSpan: 11.2 },

  // ===================== 5. XARITA UCHUN (39 WWII Map Buildings, Bunkers, Props, Guns) =====================
  map_naval_gun_type89: { path: 'xarita uchun/12.7_cm40_5_type_89.glb', category: 'map', targetSpan: 6.4, solid: true, mountable: 'artillery', materialType: 'metal' },
  map_120mm_gun_m1: { path: 'xarita uchun/120mm_gun_m1_-_low_poly.glb', category: 'map', targetSpan: 7.4, solid: true, mountable: 'artillery', materialType: 'metal' },
  map_240mm_howitzer: { path: 'xarita uchun/240_mm_howitzer_m1_black_dragon_r.o.c_army.glb', category: 'map', targetSpan: 9.8, solid: true, mountable: 'artillery', materialType: 'metal' },
  map_flak37: { path: 'xarita uchun/3_7cm_flak_37.glb', category: 'map', targetSpan: 4.2, solid: true, mountable: 'artillery', materialType: 'metal' },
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
  map_furniture_b: { path: 'xarita uchun/furniture_b_models_from_fps_creator_classic.glb', category: 'map', targetSpan: 5.5, solid: true, materialType: 'wood' },
  map_german_grenade_6mat: { path: 'xarita uchun/german_ww2_hand_grenade__6_material_low_poly.glb', category: 'map', targetSpan: 0.9, solid: false, materialType: 'metal' },
  map_jerrycan: { path: 'xarita uchun/german_ww2_jerrycan.glb', category: 'map', targetHeight: 0.48, solid: false, materialType: 'metal' },
  map_m43_grenade_frag: { path: 'xarita uchun/low-poly_m43_stielhandgranate_with_fragmentation.glb', category: 'map', targetSpan: 0.45, solid: false, materialType: 'metal' },
  map_flak88: { path: 'xarita uchun/low-poly_ww2_flak_8.8.glb', category: 'map', targetSpan: 7.6, solid: true, mountable: 'artillery', materialType: 'metal' },
  map_willys_scene: { path: 'xarita uchun/low_poly_military_jeep_-_willys_mb_-_ww2_scene.glb', category: 'map', targetSpan: 5.8, solid: true, materialType: 'metal' },
  map_rocks: { path: 'xarita uchun/low_poly_rocks.glb', category: 'map', targetSpan: 3.4, solid: true, materialType: 'stone' },
  map_treasure_chest: { path: 'xarita uchun/low_poly_treasure_chest (1).glb', category: 'map', targetSpan: 1.35, solid: true, materialType: 'wood' },
  map_m1919_browning: { path: 'xarita uchun/m1919_browning_low_poly.glb', category: 'map', targetSpan: 1.20, solid: true, mountable: 'mg', materialType: 'metal' },
  map_oerlikon_20mm: { path: 'xarita uchun/oerlikon_20_mm_cannon.glb', category: 'map', targetSpan: 2.15, solid: true, mountable: 'mg', materialType: 'metal' },
  map_6pounder_at: { path: 'xarita uchun/ordnance_quick-firing_6-pounder_7_cwt.glb', category: 'map', targetSpan: 4.8, solid: true, mountable: 'artillery', materialType: 'metal' },
  map_small_bombed_farm: { path: 'xarita uchun/small_bombed_farm_building.glb', category: 'map', targetSpan: 9.2, solid: true, materialType: 'stone' },
  map_stielhandgranate24: { path: 'xarita uchun/stielhandgranate_24_grenade_ww1_ww2_free_model.glb', category: 'map', targetSpan: 0.38, solid: false, materialType: 'metal' },
  map_tree: { path: 'xarita uchun/tree_low_poly_lowpoly.glb', category: 'map', targetHeight: 8.5, solid: true, colliderScaleXZ: 0.18, materialType: 'wood' },
  map_type3_120mm_aa: { path: 'xarita uchun/type_3_120mm_heavy_aa_gun_-_low_poly.glb', category: 'map', targetSpan: 8.2, solid: true, mountable: 'artillery', materialType: 'metal' },
  map_weapon_crate: { path: 'xarita uchun/weapon_crate_low-poly_pbr.glb', category: 'map', targetSpan: 1.75, solid: true, materialType: 'wood' },
  map_city_scene: { path: 'xarita uchun/world_war_2_low_poly_city_scene__louis_noppe.glb', category: 'map', targetSpan: 88.0, solid: false, materialType: 'stone' },
  map_ww2_house1: { path: 'xarita uchun/world_war_ii_house_1_-_low_poly.glb', category: 'map', targetSpan: 10.5, solid: true, materialType: 'stone' },
  map_field_bunker: { path: 'xarita uchun/ww2_field_bunker.glb', category: 'map', targetSpan: 9.8, solid: true, materialType: 'stone' },
  map_gas_canister: { path: 'xarita uchun/ww2_german_gas_canister.glb', category: 'map', targetHeight: 0.65, solid: false, materialType: 'metal' },
  map_schilderhaus: { path: 'xarita uchun/ww2_german_schilderhaus.glb', category: 'map', targetHeight: 2.85, solid: true, materialType: 'wood' },
  map_handheld_radio: { path: 'xarita uchun/ww2_handheld_radio.glb', category: 'map', targetHeight: 0.55, solid: false, materialType: 'metal' },
  map_weapons_pack: { path: 'xarita uchun/ww2_weapons_pack.glb', category: 'map', targetSpan: 3.2, solid: true, materialType: 'wood' },
  map_medical_tent: { path: 'xarita uchun/wwii_medical_tent.glb', category: 'map', targetSpan: 6.4, solid: true, materialType: 'wood' },

  // ===================== 6. ZIRHLI TEXNIKA (17 WWII Tanks, APCs, Jeeps & AA Guns) =====================
  veh_37mm_m3: { path: 'zirhli texnika/37mm_m3.glb', category: 'vehicle', faction: 'allied', targetSpan: 4.4, solid: true, mountable: 'artillery', materialType: 'metal' },
  veh_flak37: { path: 'zirhli texnika/3_7cm_flak_37.glb', category: 'vehicle', faction: 'axis', targetSpan: 4.2, solid: true, mountable: 'artillery', materialType: 'metal' },
  veh_ba64: { path: 'zirhli texnika/ba-64_armored_car.glb', category: 'vehicle', faction: 'allied', targetSpan: 3.8, solid: true, drivable: true, materialType: 'metal' },
  veh_sdkfz222: { path: 'zirhli texnika/free_sd.kfz.222.glb', category: 'vehicle', faction: 'axis', targetSpan: 4.8, solid: true, drivable: true, materialType: 'metal' },
  veh_challenger_a30: { path: 'zirhli texnika/low_poly_challenger_a30_cruiser.glb', category: 'vehicle', faction: 'allied', targetSpan: 7.5, solid: true, drivable: true, materialType: 'metal' },
  veh_kv1e: { path: 'zirhli texnika/low_poly_kv-1e.glb', category: 'vehicle', faction: 'allied', targetSpan: 6.8, solid: true, drivable: true, materialType: 'metal' },
  veh_m41_bulldog: { path: 'zirhli texnika/low_poly_m41walker_bulldog.glb', category: 'vehicle', faction: 'allied', targetSpan: 5.8, solid: true, drivable: true, materialType: 'metal' },
  veh_panzer2: { path: 'zirhli texnika/low_poly_panzer_ii.glb', category: 'vehicle', faction: 'axis', targetSpan: 4.9, solid: true, drivable: true, materialType: 'metal' },
  veh_willys_lp: { path: 'zirhli texnika/low_poly_wiilys_mb.glb', category: 'vehicle', faction: 'allied', targetSpan: 3.45, solid: true, drivable: true, materialType: 'metal' },
  veh_m1939_61k: { path: 'zirhli texnika/m1939_61k_vrs_anti-aircraft_gun.glb', category: 'vehicle', faction: 'allied', targetSpan: 5.2, solid: true, mountable: 'artillery', materialType: 'metal' },
  veh_m4_sherman: { path: 'zirhli texnika/m4_sherman_-_low_poly.glb', category: 'vehicle', faction: 'allied', targetSpan: 6.0, solid: true, drivable: true, materialType: 'metal' },
  veh_panzer4: { path: 'zirhli texnika/panzerkampfwagen_iv_ausf.e__low_poly_version.glb', category: 'vehicle', faction: 'axis', targetSpan: 6.1, solid: true, drivable: true, materialType: 'metal' },
  veh_t34_85: { path: 'zirhli texnika/t-3485_-_low_poly.glb', category: 'vehicle', faction: 'allied', targetSpan: 7.4, solid: true, drivable: true, materialType: 'metal' },
  veh_kv1_f34: { path: 'zirhli texnika/tank_kv-1_f-34__1941.glb', category: 'vehicle', faction: 'allied', targetSpan: 6.9, solid: true, drivable: true, materialType: 'metal' },
  veh_kv1_zis5: { path: 'zirhli texnika/tank_kv-1_zis-5__1941.glb', category: 'vehicle', faction: 'allied', targetSpan: 7.0, solid: true, drivable: true, materialType: 'metal' },
  veh_type97_chiha: { path: 'zirhli texnika/type_97_chi-ha_long_gun.glb', category: 'vehicle', faction: 'axis', targetSpan: 5.6, solid: true, drivable: true, materialType: 'metal' },
  veh_willys_hd: { path: 'zirhli texnika/willys_mb.glb', category: 'vehicle', faction: 'allied', targetSpan: 3.55, solid: true, drivable: true, materialType: 'metal' },
};

export const ALL_ASSET_KEYS = Object.keys(ASSET_MANIFEST);
export const TOTAL_GLB_COUNT = ALL_ASSET_KEYS.length;
