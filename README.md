# WALERON: WW2

**Studio:** ZS GAMES  
**Genre:** 13-Chapter 3D Low-Poly World War II First-Person Shooter (WebGL2 / Three.js + WebAssembly)  
**Languages:** O‘zbek (`UZ` default) • Русский (`RU`) • English (`EN`)

## Features
- **100% Full 92 `.GLB` Asset Integration:** Actively loads, normalizes (`THREE.Box3`), and renders all 92 `.glb` models across `xarita uchun/`, `qurollar/`, `zirhli texnika/`, `personaj/`, `samalyot/`, and `kema/` in a cohesive **Low-Poly Flat-Shaded 3D** visual style.
- **WebAssembly (`waleron_physics.wasm`) Engine:** Native linear-memory WASM acceleration for ballistic projectile trajectories, 2,048 3D weather/shrapnel/smoke particles, and AABB collision/raycasting at 60 FPS.
- **13 Connected WWII Campaign Chapters (1941–1945: Hunt for General Shtayner):**
  - **Ch.01:** WWII Proving Ground (Poligon) — test all 17 `.glb` firearms, grenades, smoke screens, and inspect Allied armor.
  - **Ch.02–12:** Large (`360m–450m`) WWII frontlines — Muddy Trenches, Snowstorm Ruined City, Strategic River Bridge, Armored Tank Ambush, Moonlit Forest Outpost (`Freya` Radar), Railway Supply Depot, Artillery Hill 240, Forward Airfield Raid (`He-111`, `Spitfire`, `P-40`), Naval Dockyard (`KMS Bismarck` & `Dunkerque`), Frozen Village, and Outer Fortress Breach.
  - **Ch.13 (Finale):** Storm **General Shtayner’s Fortified Command Bunker**, plant timed demolition charges (`[E]`), escape to the extraction jeep, and detonate the entire bunker complex!
- **Tactical Military HUD & Procedural Web Audio WWII Soundscape.**

## Local Development
```bash
npm install
npm run dev
```

## Production Build
```bash
npm run build
```
