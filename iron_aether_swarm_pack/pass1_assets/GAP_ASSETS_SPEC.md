# GAP_ASSETS_SPEC — custom models for things the downloads do NOT contain (Pass 1A · Sonnet 5.6 Medium brief)

The downloads are fully catalogued and allocated (`../reference/asset_catalog/`): 6 mob/character GLBs, UAL anims, `Superhero_Male_FullBody`, 43 nature + 48 prop + 54 village glTFs, 55 WAVs — **no sci-fi modules, crystals, turrets, pads, pods, cores, beacons, relics or meteors exist**. Those are the "assets we haven't made". Build them here as small **vertex-color, texture-free GLBs** with the same tooling as the custom heroes.

**Owner:** Sonnet 5.6 Medium helper (Main Opus 5.6 Medium only integrates). **Do not touch** `models/iron_man/`, `models/jarvis_companion/`, `rig-ref/`, `aether/scripts/**`, `aether/scenes/**`, `SRC`.

## Conventions (same pipeline as `tall/A_ASSETS_AND_RIGS.md` A10/A11)

- Source outputs: `ASSETS\models\custom\<name>\<name>_raw.glb` (+ optional `_lod1/_lod2.glb` when > 1,200 tris) and `models\custom\<name>\preview_iso_<name>.png`. One builder script: `ASSETS\tools\asset-pipeline\build_custom_props.mjs` (+ `lib/props.mjs` helpers; Node ESM, zero npm deps, reuse `lib/glb.mjs` `writeGlb`). CLI: `--only <name>` or `--all`.
- Synced copies: `GAME\assets\models\custom\<name>_lod0.glb` (+ `_lod1/_lod2`). Sync with `node tools/asset-pipeline/sync-to-godot.mjs --file models/custom/<name>/<name>_lod0.glb --out-dir ../aether/assets/models/custom` (run from `ASSETS`; repoint the script's default out-dir to `../aether/assets/models` first per A3).
- GLB contract (`verify-glb.mjs --profile vcol` MUST PASS; static meshes: **skins are optional** — implement the vcol profile so a skinless static mesh passes when COLOR_0/no-textures/float accessors/no meshopt rules hold):
  - single embedded GLB buffer; float `POSITION`, `NORMAL`, `TANGENT`; triangles; **`COLOR_0` on every primitive** (linear values: convert your sRGB hex palette → linear before writing); white `baseColorFactor [1,1,1,1]`; zero images/textures/samplers; no `EXT_meshopt_compression` / `KHR_mesh_quantization`; node names preserved (the game rotates child nodes named `Head`, `Core`, `Lens`, `Beacon`).
  - Triangle budgets: ≤ 1,200 tris per prop unless stated (LODs via `lod.mjs` — gltfpack `-noq -kn -km -si 1.0|0.5|0.25` — only when > 1,200).
  - Y-up, front = −Z in Godot convention: place the "front/working side" toward **−Z**; origin at base centre (y = 0 at the bottom of the footprint) unless noted.
  - Emissive surfaces: author them **bright, saturated** vertex colors (they read as glow under Forward+ Bloom; the game may also apply `biome_rim.gdshader`).
- Palette (sRGB hex → convert to linear): gunmetal `#3a3f4a`, dark graphite `#20242b`, steel `#9aa4b4`, brass/gold `#d9a840`, crimson `#c2262e`, cyan-energy `#35e0ff`, violet-energy `#8a5cff`, amber-energy `#ffb02e`, magma-orange `#ff6a1a`, arcane-magenta `#ff3d9a`, toxic-green optional `#8dff4a`.
- Catalog: Main adds a `"custom"` object to `GAME\data\asset_catalog.json` (keys below → `res://assets/models/custom/<name>_lod0.glb`). `AssetResolver` supports any dotted key (`custom.crystal_cluster`).

## MUST list (Tier 1 — gameplay readability depends on these)

| # | name / catalog key | Size (m) | Look (vertex-color paint) | Special nodes | Tris |
| :--- | :--- | :--- | :--- | :--- | ---: |
| 1 | `crystal_cluster` → `custom.crystal_cluster` | 1.8 H × 1.6 W × 1.4 D | 5–7 jagged hexagonal/tapered shards fanning up-right from a low dark-slate rock base; main shards cyan-energy with violet-energy tips, 2 small shards magenta; base gunmetal. (Crystal Highlands scatter, volatile crystal targets, POI dressing.) | — | ≤ 900 |
| 2 | `kinetic_jump_pad` → `custom.kinetic_jump_pad` | 2.0 × 0.22 × 2.0 (y 0…0.22) | Octagonal gunmetal pad plate, beveled rim (steel), inset circular coil ring glowing amber-energy, 3 upward chevrons on top in brighter amber. | — | ≤ 500 |
| 3 | `arc_turret` → `custom.arc_turret` | 1.7 H, base r 0.55 | Ground: 3-leg gunmetal tripod + cylinder torso (steel bands); node `Head` at y≈1.05: armored head box + twin coil barrels pointing −Z with cyan-energy coils and a small amber lens. Game yaws `Head`. | `Head` | ≤ 1,300 |
| 4 | `aether_capacitor` → `custom.aether_capacitor` | 2.2 H, r 0.45 | Dark graphite base plinth, 4 steel prongs curving inward, node `Core` at y≈1.5: floating cyan-energy octahedron with violet underside. Game spins `Core`. | `Core` | ≤ 900 |
| 5 | `repulsor_bumper` → `custom.repulsor_bumper` | 2.0 × 2.0 × 0.28 (origin at base centre, face −Z) | Square gunmetal frame (steel corner brackets), inner circular repulsor lens: cyan-energy ring, amber-energy inner ring, dark glass centre with a bright cyan dot. Reads on both sides. | — | ≤ 800 |
| 6 | `targeting_pylon_top` → `custom.targeting_pylon_top` | 0.9 H, r 0.4 (origin at base) | Beacon head to sit on a village pillar: steel collar, 3 swept fins (gunmetal), node `Lens` at y≈0.45: blue-violet glowing orb with cyan ring. | `Lens` | ≤ 500 |
| 7 | `sky_drop_pod` → `custom.sky_drop_pod` | 1.8 diameter × 2.8 H (origin base centre) | Boarding-pod silhouette: dark graphite capsule with steel ribs, 3 folded landing fins (crimson tips), cyan-energy seam slits, node `Beacon` at top (amber-energy dome). | `Beacon` | ≤ 1,400 |
| 8 | `power_core` → `custom.power_core` | 0.55 diameter (origin centre, floats 1.1 m above ground in game) | Inner sphere amber-energy (bright gold), 3 segmented curved ring shells in cyan-energy steel orbiting at 90°/45°, small steel caps. | `Core` (inner sphere) | ≤ 700 |
| 9 | `super_charge_core` → `custom.super_charge_core` | 0.75 diameter (origin centre) | Jagged boss plate shard: dark graphite irregular slab chunks around a blazing magma-orange core with amber highlights. | `Core` | ≤ 700 |
| 10 | `unstable_relic` → `custom.unstable_relic` | 0.7 diameter (origin centre) | Hot-potato relic: magenta-energy faceted orb, brass/gold equatorial band, 2 thin steel gimbal rings (one magenta, one cyan) crossing at angles. | `Core` | ≤ 800 |
| 11 | `aether_meteor` → `custom.aether_meteor` | 2.2 diameter (origin centre) | Irregular dark-rock sphere (graphite/slate facets) veined with magma-orange/amber-energy cracks and 4–5 glowing ember knobs. | — | ≤ 900 |

## NICE list (Tier 2 — do after every MUST item is verified green)

| # | name / catalog key | Size (m) | Look | Special nodes | Tris |
| :--- | :--- | :--- | :--- | :--- | ---: |
| 12 | `siphon_spire` → `custom.siphon_spire` | 3.4 H, r 0.9 | Aether Siphon Spire objective: octagonal stone-like plinth (steel + graphite bands), tall central cyan-energy needle crystal, 2 brass halo rings + 4 small violet shards. | `Core` | ≤ 1,600 |
| 13 | `skyline_beacon_monolith` → `custom.skyline_beacon_monolith` | 14 H × 2.4 base | Tapering 6-sided basalt column (graphite + slate facets) with 3 glowing rune bands (cyan-energy) and a bright cap crystal (violet). Biome-4-scale landmark visible at 200 m. LOD1/2 via lod.mjs. | `Core` (cap) | ≤ 1,500 |
| 14 | `colossus_armor_plate` → `custom.colossus_armor_plate` | 2.4 × 1.8 × 0.35 (origin centre) | Heavy slab plate: graphite iron face with steel bevel borders and ember-orange trim, central amber-energy slit core, 4 rivet studs. | — | ≤ 700 |
| 15 | `harpy_wing` → `custom.harpy_wing` | 3.2 span × 1.4 H (origin at root; attach to Elf_Female back) | Pair of stylized swept wings: gunmetal bones, 3 feathers per wing in slate + crimson tips, small magenta vein strip. | `WingL`, `WingR` (optional) | ≤ 900 |
| 16 | `mirror_shield_disc` → `custom.mirror_shield_disc` | 1.1 diameter × 0.08 (origin centre, faces −Z) | Round arcane shield: steel-blue face with mirrored facets (alternating steel/graphite triangles), brass rim, cyan-energy centre gem, magenta rune arcs. | — | ≤ 600 |

## Verification per asset (Sonnet runs these before reporting)

```powershell
# from ASSETS (C:\Users\Josef\Documents\Aether-Game\assets)
node tools/asset-pipeline/build_custom_props.mjs --all
node tools/asset-pipeline/verify-glb.mjs --profile vcol models/custom/<name>/<name>_raw.glb      # PASS
node tools/asset-pipeline/sync-to-godot.mjs --file models/custom/<name>/<name>_lod0.glb --out-dir ../aether/assets/models/custom
# from ROOT (C:\Users\Josef\Documents\Aether-Game)
godot --headless --path aether --import                       # no errors for your files
godot --path aether res://tools/viewer.tscn -- --model res://assets/models/custom/<name>_lod0.glb --camera iso --vcol --out <ASSETS>/models/custom/<name>/preview_iso_<name>.png
node assets/tools/asset-pipeline/verify-png.mjs assets/models/custom/<name>/preview_iso_<name>.png
```
Open every preview PNG and confirm: silhouette readable, colors vivid (emissive parts bright), no missing faces, origin at base/centre as specified. Report a table: name | tris | verify PASS/FAIL | sync size | preview PNG PASS/FAIL + one-line visual note.

## Optional after Tier 1+2 are green (only if time): Binbun VFX drop-in
Follow `../reference/VFX_ALLOCATION.md` §4.1–4.5 exactly (12 Binbun packs merged → `GAME\assets\BinbunVFX_Vol2\<Pack>\…` + `GAME\assets\BinbunVFX\<pack>\…`, ~6.4 MB; skip the broken demos; merge `shared`; use the clean `VFXControllerBB.gd` from HitFXFree). Then `--import` + `res://tools/parse_check.tscn` must stay `failed=0` (the 39 `class_name` VFX scripts join the cache). If anything fails import/parse, delete the copied folders. Report which folders were copied so Main can add the `vfx` block (50 tags from VFX_ALLOCATION §4) to `GAME\data\asset_catalog.json`.
