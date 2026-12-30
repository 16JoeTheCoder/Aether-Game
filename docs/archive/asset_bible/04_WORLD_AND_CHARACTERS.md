# 04 — World & Characters Asset Bible

> Reference for wiring world props/landmarks/lairs, village layouts, gate buildings/creatures and dwarf characters.
> Scope: worktrees `f1-world-a`, `f2-world-b`, `gate`, `e1-dwarves`.
> **Snapshot:** 2026-12-28 20:55 WIB (+0700). Paths below are relative to each worktree root
> `/home/main/Documents/Aether-Game-worktrees/<worktree>/` unless written absolute.
> **Two fix passes were still writing in `gate` and `e1-dwarves` at snapshot time** — recorded HEADs
> are what this document describes; see §5 for the dirty working-tree state and "re-check git log".

## 0. Snapshot — branches, HEADs, validator status

| Worktree | Branch | HEAD (snapshot 20:55) | Committed validator evidence | Dirty working tree at snapshot |
| :--- | :--- | :--- | :--- | :--- |
| `f1-world-a` | `pass2/f1-world-a` | `e9a11409e31193b3b05d355f6b6ee09ef63ac72d` | `validate_f1.mjs` **259/259 PASS**; `verify-glb --profile vcol` **26/26** | clean (only untracked `deepseek.md`, `qwen.md` reference files — never commit) |
| `f2-world-b` | `pass2/f2-world-b` | `51610f74ae00721c348f0e4178f485362f4a952b` | `validate_world.mjs` **707/707 PASS**; `verify-glb --profile vcol` **36/36** | clean (only untracked `deepseek.md`, `qwen.md`) |
| `gate` | `gate/house-wolf` | `6021b39b617acf787ab29a54111889a6925f9582` | `validate_gate.mjs` **190/190 PASS**; `validate_creatures.mjs` **748/748 PASS**; `verify-glb vcol` 12/12 (house+wolf) + 48/48 (creatures) | **fix pass in progress**: `build_house_01.mjs` + `house_01.json` (layer-1 and Godot mirror) modified; `triangles_lod1` temporarily `null` in metadata → re-run builder/validator before merge; untracked `deepseek.md`, `qwen.md` |
| `e1-dwarves` | `pass1/e1-dwarves` | `a7b93d70c0df176107653b8ad26ceb0546644d70` | `validate_dwarves.mjs` **522/522 PASS**; `verify-glb --profile vcol` **18/18** | **fix pass in progress**: round-2 quad/LOD2 PNGs for miner/smith/guard/elder + `probe_pose.mjs`/`probe_shards.mjs` modified uncommitted (20:53–20:54); round-2 code (`build_dwarves.mjs`) is in HEAD; untracked `deepseek.md`, `qwen.md` |

GLB inventory: f1 **26** GLBs (10 assets incl. 2 village proof GLBs); f2 **36** GLBs (18 assets × LOD0/LOD1); gate **60** GLBs (house 8, wolf 4, 12 creature stages × 4); e1 **18** GLBs (6 looks × 3 LODs).

---

## 1. F1 — World A (`f1-world-a`, branch `pass2/f1-world-a`)

### 1.1 Tooling & commands

| Item | Path |
| :--- | :--- |
| Builders | `assets/tools/asset-pipeline/pairs/f1-world-a/build_props.mjs` (shrine + 4 props), `build_outposts.mjs` (3 outposts × broken/rebuilt), `build_church.mjs` (ruined_church), `build_village.mjs` (village layout) |
| Shared lib | `lib_f1.mjs` (palette `P`, `kitColor`, `gradeKit`, `fpTris/fp/addFP`, `kitLodSwap`, `readVcolTriangles`, `xfPoint/xfBox`, `tscn`, `emitVariant`, `writeMeta`; re-exports gate `lib_gate.mjs`, `lib_megakit.mjs` read-only) |
| Validator | `validate_f1.mjs` → `validation_report.json` + per-asset `<id>_validation.json`; also spawns `verify-glb --profile vcol` |
| Godot deliverables | `aether/assets/models/pairs/f1-world-a/<id>/` (`*_lod0.glb`, `*_lod1.glb`, `.glb.import`, `.tscn`, `<id>.json`, `<id>_validation.json`) |
| Layer-1 mirrors | `assets/models/pairs/f1-world-a/<id>/` (+ `raw` LOD1 intermediates, `VILLAGE_LAYOUTS.md`) |
| Docs | `assets/tools/asset-pipeline/pairs/f1-world-a/` `QWEN_NOTES.md`, `decision.md`, `log.md`, `HANDOFF.md`; `VILLAGE_LAYOUTS.md` (pair folder, layer-1 and `aether/.../village_dwarf/`) |
| Renders | `assets/tools/asset-pipeline/pairs/f1-world-a/renders/` — 16 PNGs (12 Wave-1 + `ruined_church_quad.png`, `ruined_church_lod1_quad.png`, `village_dwarf_quad.png`, `village_dwarf_lod1_quad.png`), all `--vcol` |
| Rebuild | `node assets/tools/asset-pipeline/pairs/f1-world-a/build_props.mjs` · `build_outposts.mjs` · `build_church.mjs` · `build_village.mjs` → `godot --headless --path aether --import` → `node .../validate_f1.mjs` |

**Material contract (all f1 assets):** one vertex-colour GLB (`--profile vcol`): single shared white PBR material, `roughnessFactor 0.82`, `metallicFactor 0`, zero textures. Glow is **vertex colour only** (no emissive material): `P.lamp #c8741b`, `lampCore #e09a34`, `aether #5ec6de`, `rune #7dd4ea` (W4 toned down). Render **WITH `--vcol`**. LOD1 swap distance **45 m** for all kit/outposts/shrine/props/village proof; `ruined_church` **110 m**. Pivot = ground centre, min y = 0 on every GLB. All rotations in layout are multiples of 90°.

**Region tags:** `DWARF_VILLAGE` = site/POI tag inside the **SUNLIT_WILDS** ring (`game_config.json → world.biome_rings[0]`, 45–250 m); **not** a config biome id. `FRONTIER_OUTPOST` for outposts (place on biome borders).

### 1.2 Village kit — per-asset data

| Asset | Kind | State key(s) → suffix | Scene(s) | LOD0 / LOD1 tris | Budget LOD0 | Height | Bounds min → max (m) | Footprint / notes | Colliders | Region |
| :--- | :--- | :--- | :--- | ---: | ---: | ---: | :--- | :--- | ---: | :--- |
| `dwarf_shrine` | building (stone chapel, aether bell-cote) | `ruined_stone` → `dwarf_shrine_ruined_stone` (**key says "ruined" but geometry renders INTACT** — standing chapel, shutters closed, lit lanterns) | `.../dwarf_shrine/dwarf_shrine_ruined_stone.tscn` | 14 857 / 3 141 | 15 000 | 9.66 | `[-3.062,0,-3.794] → [3.434,9.661,4.539]`; size 6.496×9.661×8.333 | Wall rectangle 4×6 m; door **+Z**, clearance x 0.42..1.58 @ z=3, h 2.2 (centre x 1.0); rune stones, aether crystals, bronze bell-cote, 6 moss cushions | 7 | `DWARF_VILLAGE` |
| `prop_lantern_post` | prop | `default` → `prop_lantern_post` | `.../prop_lantern_post/prop_lantern_post.tscn` | 708 / 110 | 1 500 | 3.44 | `[-0.52,0,-0.31] → [0.854,3.44,0.31]`; 1.374×3.44×0.62 | Lantern arm faces **+X**, pennant on −X; lamp vertex-colour glow | 1 | `DWARF_VILLAGE` |
| `prop_banner_post` | prop | `default` → `prop_banner_post` | `.../prop_banner_post/prop_banner_post.tscn` | 284 / 106 | 1 200 | 4.85 | `[-0.78,0,-0.36] → [0.78,4.85,0.36]`; 1.56×4.85×0.72 | Banner faces **+Z/−Z** (double-sided, 4×2 ripple); red dye cloth + mustard trim, cyan aether emblem | 1 | `DWARF_VILLAGE` |
| `prop_well` | prop | `default` → `prop_well` | `.../prop_well/prop_well.tscn` | 2 300 / 524 | 3 500 | 3.63 | `[-1.341,0,-1.35] → [1.802,3.63,1.35]`; 3.143×3.63×2.7 | Stone ring r~1.1 m, winch, bucket, tiled gabled mini-roof, moss, barrel | 2 | `DWARF_VILLAGE` |
| `prop_barricade` | prop | `default` → `prop_barricade` | `.../prop_barricade/prop_barricade.tscn` | 570 / 96 | 2 000 | 1.47 | `[-1.551,0,-0.25] → [1.551,1.47,0.275]`; 3.102×1.47×0.525 | ~3.1 m stake run (2.6 m nominal) faces **+Z**; chain 6 around perimeter | 1 | `DWARF_VILLAGE` |

Collider detail (local boxes, centre / size): shrine — back wall `(0,1.92,-3) 4.5×3.85×0.5`; side walls `(±2,1.92,0) 0.5×3.85×6.5`; front-left `(-0.915,1.92,3) 2.67×3.85×0.5`; front-right `(1.915,1.92,3) 0.67×3.85×0.5`; two door-flank stones `(0,0.8,3.78)` & `(2.05,0.8,3.78) 0.68×1.6×0.42`. Lantern `(0,1.6,0) 0.5×3.2×0.5`; banner `(0,2.2,0) 0.56×4.4×0.42`; well ring `(0,0.5,0) 2.75×1×2.75` + roof/winch `(0,2.2,0) 2.3×2.6×0.5`; barricade `(0,0.68,-0.05) 3.1×1.36×0.8`.

Palette (authored sRGB, `lib_f1.mjs → P`): stone `#5f584d #524c43 #6a6357 #575148 #46413a` (dark `#3a352e`, mortar `#322d27`, step `#5b554b`), moss `#4d5642/#47523a` (light `#556040`), wood `#5e4128/#3f2c1b/#6a4c2e/#4e453a/#6a5236/#8a6a40`, roof tile `#5f2c22/#3f1d16`, metal iron `#33353b/#23252a/#63666d`, brass `#8a6a2c`, cloth red `#7a2c26`, blue `#2c4460`, mustard `#8a6a28`, wine `#4e2233`, pale `#a89878`, green `#47624a`, glow (W4) `#c8741b/#e09a34/#5ec6de/#7dd4ea`, straw `#7a6034`, rope `#9c8457`, plaster `#9a8c72`, char `#221b17`, soot `#16130f`.

### 1.3 Outposts — broken / rebuilt swap-in-place

All three outposts: lot pivot = ground centre, geometry inside ±3.3 m. `broken` and `rebuilt` are **exact same collider table, pivot and LOD1 distance (45 m)** (validator-enforced), same scene state names. Budget 12 000 LOD0 per state (metadata `budget_tris_lod0_per_state`; older narrative "rebuilt target 20–40k" is not the enforced cap). Region `FRONTIER_OUTPOST`.

| Asset | State → scene suffix | LOD0 / LOD1 tris | Height | Bounds min → max | Colliders |
| :--- | :--- | ---: | ---: | :--- | ---: |
| `outpost_watchpost` | `broken` → `outpost_watchpost_broken`; `rebuilt` → `outpost_watchpost_rebuilt` | broken 4 324 / 602 · rebuilt 8 948 / 1 022 | 4.80 / 9.90 | broken `[-2.784,0,-2.576]→[2.917,4.799,3.247]`; rebuilt `[-2.822,0,-2.804]→[2.996,9.9,3.208]` | 6 both |
| `outpost_supply_depot` | `broken` → `outpost_supply_depot_broken`; `rebuilt` → `..._rebuilt` | broken 4 314 / 840 · rebuilt 11 924 / 1 128 | 3.42 / 4.95 | broken `[-3.142,0,-2.7]→[2.92,3.423,2.99]`; rebuilt `[-3.092,0,-2.7]→[3.092,4.95,2.8]` | 7 both |
| `outpost_signal_post` | `broken` → `outpost_signal_post_broken`; `rebuilt` → `..._rebuilt` | broken 3 286 / 736 · rebuilt 3 124 / 984 | 2.57 / 5.26 | broken `[-2.871,0,-2.564]→[3.17,2.569,2.652]`; rebuilt `[-2.702,0,-2.09]→[2.948,5.256,2.593]` | 5 both |

> **Doc drift note:** older `log.md`/`decision.md` tables list watchpost broken 3 436/584, depot broken 3 830/780, signal broken 3 014/702 etc.; the **current GLB metadata values above are authoritative** (W4 polish changed geometry). Renders: `renders/outpost_{watchpost,supply_depot,signal_post}_{broken,rebuilt}_quad.png`.

Collider tables (identical in both states):
- **watchpost (6):** 4 posts `(±2,2.35,±2) 0.55×4.7×0.55`; deck `(0,4.95,0) 5×0.55×5`; upper railing/enclosure `(0,7.45,0) 4.8×2.2×4.8`.
- **depot (7):** back posts `(±2,1.45,-2) 0.5×2.9×0.5`; front posts `(±2,1.25,2) 0.5×2.5×0.5`; roof `(0,2.95,0.05) 5.4×0.8×5.5`; back wall `(0,1.55,-2.05) 4.2×2.5×0.42`; store plinth `(0,0.55,-0.55) 3.2×1.1×1.7`.
- **signal post (5):** base ring `(0,0.72,0) 3.9×1.45×3.9`; pillar `(0,2.9,0) 1.95×2.9×1.95`; front rune `(0,1.05,2.38) 0.72×2.1×0.44`; flank runes `(±2.05,1,-1) 0.46×2×0.74`.

#### Collapse / rebuild story coordinates (runtime VFX / transition hooks; from `QWEN_NOTES.md`)

| Outpost | Broken state (fire, collapse, debris) | Rebuilt state (repairs, same lines) |
| :--- | :--- | :--- |
| **watchpost** | Fire at front-right post base `(2,2)`; post burnt to 0.7 m, snapped lying `(2.05,0.3,2.1)→(2.82,0.2,0.55)`. Roof collapsed toward −X/+Z: leaning section centre `(-0.7,0.85,1.4)` at 52°, shards `(0.7,0.32,0.9)` and `(-1.25,0.26,-0.35)`; tile/splinter field centre `(-0.5,1.0)` r 2.2×1.7. Deck remnant sags back-left at y 3.72 (x −2.35..−0.55). Ladder snapped, lies +Z (z≈2.6). Back-right post charred stub at 2.2 m; front-left leans. | 4 posts re-erected on same ±2 m grid; charred sleeve kept at `(2,0.78,2)` with fresh splice above `(2,1.42,2)`; fresh mortar cap back-left foot `(-2,0.5,-2)`; every 4th deck plank + edge patch `(1.5,4.98,2.28)` new mismatched timber; roof re-erected same pyramid (eave 6.4, apex 8.5). |
| **supply depot** | Back-right post burnt `(2.06,0.6,-1.96)`, snapped 1.95 m; front-right snapped 1.15 m. Right roof half collapsed +X: sections `(1.42,0.95,0.55)` and `(1.1,0.4,-1.45)`, batten shards x≈1.5–1.75, z −1.3..1.7. Ridge beam snapped, hangs `(0,3.3,-2.3)→(-0.15,2.6,0.4)`. Back wall breached x 0.4..2.15 (stepped stubs at x 0.75/1.4/1.9). Left roof half sags (dy −0.38, sag 6°) with torn blue tarp front-left. Snapped pole leans on back-right stub `(2.6,0.1,0.6)→(2.1,1.9,-1.7)`. Stores smashed/spilled +Z. | Same skeleton (back 3.3 / front 2.42); new ridge beam + iron cap; charred scar sleeve back-right + fresh mortar foot `(2,0.42,-2)`; slat #2 both sides new lighter timber; back wall fully re-plastered; roof re-erected same gable line. |
| **signal post** | Brazier toppled +X/+Z, rests tilted 64° at `(1.55,0.72,1.1)`; flame dead (dim crystals); shards `(1.2,2.05)/(0.75,1.9)`, coals `(1.05,1.75),(2.2,0.7),(1.9,1.9),(0.85,0.9)`. Pillar stump 2.15 m with splintered crown. Ring courses breached +X/+Z (outer skip x>0.45,z>−0.2; inner x>0.1,z>−0.3). Front rune stone cracked, leans 13° at `(0.1,2.38)` still lit; left rune tilted 24° `(-2.05,-0.9)`; right rune flat on edge `(0.75,-2.3)` unlit. Banner pole snapped 1.55 m at `(2.35,2.2)`, cloth on ground `(1.3..2.5,1.25..2.25)`. | Full ring with one lighter replacement block at angle 0.9 rad ≈ `(1.36,1.09)`; pillar re-drummed + fresh mortar ring (y 1.05–1.12) + cyan ward band; brazier relit at `(0,3.32,0)`; runes re-erected; banner re-hung (wine cloth, aether emblem). |

Continuity: validator-enforced (same lot/pivot/collider table/LOD1 distance), inspected PASS ×3.

### 1.4 `ruined_church` — landmark

- **Kind / region / state:** `landmark`, `region_tag "DWARF_VILLAGE"` (place in SUNLIT_WILDS ring), single state key **`ruined`** → suffix `ruined_church_ruined`; scene `res://assets/models/pairs/f1-world-a/ruined_church/ruined_church_ruined.tscn`.
- **Geometry:** 6×14 m nave on 2 m pack grid, 4×4 m tower stump at +Z (4 bays high, z range 7..11), apse at −Z. Pivot = ground centre of 6×14 m nave. Door/apse axis **+Z** (tower portal on +Z, altar apse −Z). Door clearance x −0.75..0.75 @ z=11, h 2.3.
- **Tris / bounds:** LOD0 **29 933** (budget 30 000) / LOD1 **4 483**; height **14.42 m**; bounds `[-5.366,0,-7.877] → [5.334,14.419,12.05]`, size 10.7×14.42×19.93. LOD1 begin **110 m**. LOD1 ≤30% LOD0.
- **Colliders (8):** left wall `(-3,1.9,-3) 0.65×3.8×8` (full) and `(-3,0.95,4) 0.65×1.9×6` (stub); right wall `(3,1.9,-4) 0.65×3.8×6` and `(3,0.95,2.5) 0.65×1.9×7` (stub); apse end `(0,1.9,-7) 6.8×3.8×0.65`; front wall `(0,1.15,7) 6.8×2.3×0.65`; tower `(0,6.4,9) 4.5×12.8×4.5`; collapse heap `(1.4,0.85,2.6) 3.4×1.7×3.6`.
- **Ruin story (`ruin_story` in JSON):** survives = apse (−Z) + west/left nave wall with 4 bays + apse roof section with ragged broken edge + 3 lit aether rune stones/crystal cluster on apse dais. Collapse = fire started front-right tower corner, spread into right/east bays; tower top and right wall cut to jagged stubs; one roof bay (`z 1.95..4.45`) sags into nave onto broken right wall stub; 30 tiles + charred rafters across floor; bell still hangs in broken timber bell frame. 10 buttresses, scorch gradient (tower/front + nave collapse), lantern post + clutter; kit vines replaced with custom moss clumps (Kit `Prop_Vine*` rendered pale blue-white under vcol).
- **Render:** `renders/ruined_church_quad.png`, `renders/ruined_church_lod1_quad.png` (inspected, `verify-png` VALID).
- **Style:** 1 vcol material roughness 0.82; landmarks exempt from 15k cap and checked against 30k cap / 5–8 colliders / +Z door axis.

### 1.5 `village_dwarf` — live layout (`DWARF_VILLAGE`, SUNLIT_WILDS ring 0)

**Files:** Godot `aether/assets/models/pairs/f1-world-a/village_dwarf/` → `village_dwarf.tscn` (10 ext resources: gate house_01 intact/damaged/destroyed + f1 shrine/watchpost/depot/lantern/well/banner/barricade scenes, 22 instance nodes, 60 `CollisionShape3D` in one `StaticBody3D`), `village_dwarf.json`, `village_dwarf_lod0.glb` (baked proof), `village_dwarf_lod1.glb` (baked proof), `VILLAGE_LAYOUTS.md`. Layer-1 mirror in `assets/models/pairs/f1-world-a/village_dwarf/`. Baked proof GLBs are for viewer/validator only; instances reference **stable `res://` scenes** (nothing copied).

**Lot / pivot:** 48 × 44 m (`x −24..24`, `z −22..22`), pivot ground centre of central green/well at `(0,0)`. Units +Y up, +Z = main entrance road.

**Green / roads / perimeter:**
- Green: centre `(0,0)`, radius 7.5 m, well at origin, 4 lanterns at `(±5,±5)` (lit, shutters closed).
- Main road `+Z`: x half-width 2.8 (x −2.8..2.8), z 7.8..22; perimeter gap x −3.1..3.1 on +Z edge.
- West road `−X`: z half-width 2.4 (z −2.4..2.4), x −24..−8.2; perimeter gap z −3.3..3.3 on −X edge.
- Perimeter barricade chain 6 segments with those two gaps.

**Full instance table (22 instances; `village_dwarf.json → instances[]`):**

| Instance id (node) | Asset : state | Scene `res://assets/models/pairs/...` | pos `(x,0,z)` | rotY | Facing / door | Source bounds → world AABB (x,z) | Door clearance (world rect x / z) | LOD0 + LOD1 tris | Cols |
| :--- | :--- | :--- | :--- | ---: | :--- | :--- | :--- | ---: | ---: |
| `house_west` (HouseWest) | `house_01 : intact` | `gate/house_01/house_01_intact.tscn` | `(-15, 6.2)` | 90 | → +X | `[-3.035..3.303, -3.83..3.83]` → x −18.83..−11.17, z 2.897..9.235 | x −12..−10.6, z 4.62..5.78 | 13 351 + 6 340 | 5 |
| `house_south` (HouseSouth) | `house_01 : intact` | `gate/house_01/house_01_intact.tscn` | `(0, -15)` | 0 | → +Z | x −3.035..3.303, z −18.83..−11.17 | x 0.42..1.58, z −12..−10.6 | 13 351 + 6 340 | 5 |
| `house_east` (HouseEast) | `house_01 : intact` | `gate/house_01/house_01_intact.tscn` | `(15, 1)` | 270 | → −X | x 11.17..18.83, z −2.035..4.303 | x 10.6..12, z 1.42..2.58 | 13 351 + 6 340 | 5 |
| `house_sw_damaged` (HouseSouthWestDamaged) | `house_01 : damaged` | `gate/house_01/house_01_damaged.tscn` | `(-14.2, -6.6)` | 90 | → +X | x −18.225..−10.356, z −10.135..−3.54 | x −11.2..−9.8, z −8.18..−7.02 | 14 668 + 8 039 | 6 |
| `house_ne_destroyed` (HouseNorthEastDestroyed) | `house_01 : destroyed` | `gate/house_01/house_01_destroyed.tscn` | `(14.6, 11.4)` | 270 | rubble (door no clearance) | x 10.976..18.453, z 8.678..15.079 | — | 9 864 + 3 099* | 4 |
| `shrine` (DwarfShrine) | `dwarf_shrine : ruined_stone` | `f1-world-a/dwarf_shrine/dwarf_shrine_ruined_stone.tscn` | `(-7.2, 11.4)` | 180 | door → −Z | x −10.634..−4.138, z 6.861..15.194 | x −8.78..−7.62, z 7..8.4 | 14 857 + 3 141 | 7 |
| `watchpost` (Watchpost) | `outpost_watchpost : rebuilt` | `f1-world-a/outpost_watchpost/outpost_watchpost_rebuilt.tscn` | `(7.2, 16.4)` | 180 | ladder −Z (inward) | x 4.204..10.022, z 13.192..19.204 | — | 8 948 + 1 022 | 6 |
| `depot` (SupplyDepot) | `outpost_supply_depot : rebuilt` | `f1-world-a/outpost_supply_depot/outpost_supply_depot_rebuilt.tscn` | `(7.6, -11.2)` | 0 | open front +Z to green | x 4.508..10.692, z −13.9..−8.4 | — | 11 924 + 1 128 | 7 |
| `lantern_green_nw` (LanternGreenNW) | `prop_lantern_post` | `f1-world-a/prop_lantern_post/prop_lantern_post.tscn` | `(-5, 5)` | 0 | arm +X | x −5.52..−4.146, z 4.69..5.31 | — | 708 + 110 | 1 |
| `lantern_green_ne` (LanternGreenNE) | `prop_lantern_post` | same | `(5, 5)` | 180 | arm −Z (perp.) | x 4.146..5.52, z 4.69..5.31 | — | 708 + 110 | 1 |
| `lantern_green_se` (LanternGreenSE) | `prop_lantern_post` | same | `(5, -5)` | 180 | — | x 4.146..5.52, z −5.31..−4.69 | — | 708 + 110 | 1 |
| `lantern_green_sw` (LanternGreenSW) | `prop_lantern_post` | same | `(-5, -5)` | 0 | — | x −5.52..−4.146, z −5.31..−4.69 | — | 708 + 110 | 1 |
| `well` (Well) | `prop_well` | `f1-world-a/prop_well/prop_well.tscn` | `(0, 0)` | 0 | radial | x −1.341..1.802, z −1.35..1.35 | — | 2 300 + 524 | 2 |
| `banner_road` (BannerRoad) | `prop_banner_post` | `f1-world-a/prop_banner_post/prop_banner_post.tscn` | `(-3.6, 16)` | 0 | cloth ±Z | x −4.38..−2.82, z 15.64..16.36 | — | 284 + 106 | 1 |
| `banner_nw_corner` (BannerNWCorner) | `prop_banner_post` | same | `(-20.8, 20)` | 0 | cloth ±Z | x −21.58..−20.02, z 19.64..20.36 | — | 284 + 106 | 1 |
| `banner_se_corner` (BannerSECorner) | `prop_banner_post` | same | `(20.8, -20)` | 0 | cloth ±Z | x 20.02..21.58, z −20.36..−19.64 | — | 284 + 106 | 1 |
| `barricade_n_east` (BarricadeNEast) | `prop_barricade` | `f1-world-a/prop_barricade/prop_barricade.tscn` | `(4.4, 21)` | 0 | +Z | x 2.849..5.951, z 20.75..21.275 | — | 570 + 96 | 1 |
| `barricade_n_west` (BarricadeNWest) | `prop_barricade` | same | `(-4.4, 21)` | 0 | +Z | x −5.951..−2.849, z 20.75..21.275 | — | 570 + 96 | 1 |
| `barricade_w_north` (BarricadeWNorth) | `prop_barricade` | same | `(-22, 4.6)` | 90 | +X | x −22.25..−21.725, z 3.049..6.151 | — | 570 + 96 | 1 |
| `barricade_w_south` (BarricadeWSouth) | `prop_barricade` | same | `(-22, -4.6)` | 90 | +X | x −22.25..−21.725, z −6.151..−3.049 | — | 570 + 96 | 1 |
| `barricade_s_west` (BarricadeSWest) | `prop_barricade` | same | `(-8, -21)` | 0 | +Z | x −9.551..−6.449, z −21.25..−20.725 | — | 570 + 96 | 1 |
| `barricade_s_east` (BarricadeSEast) | `prop_barricade` | same | `(8, -21)` | 0 | +Z | x 6.449..9.551, z −21.25..−20.725 | — | 570 + 96 | 1 |

\*Destroyed house LOD1 from gate validation report = 2 999; `village_dwarf.json` tri accounting uses 3 099 for `house_01` LOD1 sum (`29 247` total = 3×6 340 + 8 039 + 3 099). Reconcile with gate `house_01_destroyed_lod1.glb` after the gate fix pass; total headroom is large either way.

**Tri accounting (`village_dwarf.json`):** 22 instances; LOD0 total **109 718**, LOD1 total **36 396**, total incl. LODs **146 114 / 150 000**, headroom **3 886**. By asset: house_01 ×5 = 64 585 / 29 247; dwarf_shrine ×1 = 14 857 / 3 141; watchpost ×1 = 8 948 / 1 022; depot ×1 = 11 924 / 1 128; lantern ×4 = 2 832 / 440; well ×1 = 2 300 / 524; banner ×3 = 852 / 318; barricade ×6 = 3 420 / 576. Baked proof = 109 711 / 36 396 (146 107): the baker drops 7 degenerate tris in `outpost_supply_depot_rebuilt` LOD0; instance totals are authoritative and validated against each source GLB.

**Collider plan:** `village_dwarf.json → merged_colliders[]` has **60** transformed AABB boxes (each records `instance`, `index`, world `center`/`size`; every source collider was rotated by rotY multiples of 90° via `xfBox`, so no rounding). The scene carries the same 60 boxes as `BoxShape3D` sub-resources under `StaticBody3D` (node names `Collider0..59`); validator checks scene count/transforms = JSON = transformed instance colliders. Heights: house walls 3.7 m, posts etc. as source.

**Swap-in plots (`swap_in_plots[]`, reserved, validated inside lot and clear of footprints/roads/green):**

| Plot id | Pair | Centre | Size | Bounds | Assets | Note |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `plot_a_elder_hall_tavern_storehouse` | A (a1-homes + a2-civic) | `(17.5, -12.5)` | 8 × 7 | x 13.5..21.5, z −16..−9 | elder_hall, tavern, storehouse | SE civic plot between depot and east house; replaces destroyed-home gap |
| `plot_b_forge_refinery` | B (b1-work-a + b2-work-b) | `(20.8, 18.4)` | 5.2 × 5.2 | x 18.2..23.4, z 15.8..21 | forge, refinery | NE corner behind watchpost (downwind of homes) |
| `plot_c_chapel_walls` | C (c1-faith-a + c2-defence) | `(-15, 18.8)` | 9 × 6 | x −19.5..−10.5, z 15.8..21.8 | chapel, wall_straight, wall_corner, gate_house | NW annex behind shrine; current shrine + ruined_church anchor parish corner |

All reserved with status "swap-in later (wave 1 pair A/B/C)"; D/E contribute spawn markers only, never footprints.

**8-layout plan (`VILLAGE_LAYOUTS.md`):** 4 biome-ring villages × 2 (village + border outpost); each has one live layout JSON in f1, unplaced rows are swap-in plots:

| # | Layout id | Ring / site | Placed now (Wave 1) | Swap-in later (pairs A–E) |
| :- | :--- | :--- | :--- | :--- |
| 0 | `village_dwarf` (**live**) | SUNLIT_WILDS ring 0, 45–250 m | gate house_01 ×5; f1 shrine, watchpost, depot, well, lantern ×4, banner ×3, barricade ×6 | Plot A elder_hall/tavern/storehouse; Plot B forge/refinery; Plot C chapel/wall_straight/wall_corner/gate_house; D 2–3 critter dens at perimeter; E 8–12 dwarf villagers around green |
| 1 | `village_wilds_hamlet` | SUNLIT_WILDS ring 0, 90–240 m | f1 `outpost_signal_post:rebuilt` + lantern ×3 + banner ×2 + barricade ×4 | a1-homes ×4 (intact/damaged mix); a2 healer_hut; b2 market_stalls ×2 + granary; D wilds critters; E 4–6 villagers |
| 2 | `village_canyon_camp` | BASALT_CANYONS ring 1, 250–440 m | f1 `outpost_supply_depot:rebuilt` + `outpost_signal_post:rebuilt` + barricade ×6 | b1 forge + aether_mine; b2 workshop; c2 wall_straight/corner chain + gate_house; a1-homes ×2 damaged; D canyon beasts; E 4–6 miners |
| 3 | `village_crystal_hold` | CRYSTAL_HIGHLANDS ring 2, 440–610 m | f1 `ruined_church` + `dwarf_shrine` + `outpost_watchpost:rebuilt` + well + lantern ×4 | c1 chapel + bell_tower; a2 elder_hall; a1-homes ×2; c2 wall segments; D highland creatures; E 4–6 highlanders |
| 4 | `village_ash_refuge` | ASH_RIFT ring 3, 610–750 m | f1 `ruined_church` + `outpost_watchpost:rebuilt` + `outpost_signal_post:rebuilt` + barricade ×6 | c2 full wall/gate ring + watchtower; a2 elder_hall/tavern; b2 refinery; a1-homes ×2 destroyed/damaged; D rift creatures; E 4–6 refugees |
| 5 | `outpost_wilds_border` | SUNLIT_WILDS / BASALT border | f1 3 outposts (broken/rebuilt per raid state) + props | c2 watchtower + wall_straight ×4; b2 granary small; a1-homes ×1; D border pack; E 2–4 guards |
| 6 | `outpost_canyon_crossing` | BASALT / CRYSTAL border | f1 3 outposts + `prop_well` + barricades ×4 | b2 market_stalls ×3 + workshop; c2 gate_house/gate_leaf + walls; a2 storehouse; D pack beasts; E 4 traders |
| 7 | `outpost_rift_picket` | CRYSTAL / ASH border | f1 `outpost_signal_post` + `outpost_watchpost` + barricades ×6 + banner ×2 | c2 wall_straight ×6 + watchtower; c1 chapel; b1 forge; a2 healer_hut; D rift scouts; E 2–4 pickets |

Placement rules: all instances rotate in 90° steps; every door faces plaza/road and keeps its door-clearance rectangle free (validator-enforced); village budget ≤150 000 tris incl. LOD0+LOD1; each swap-in plot reserved in JSON and checked inside lot/clear. Pair C church/defence references use `res://assets/models/pairs/pairs/<pair>/...tscn` once those pairs land; plot sizes fit c1/c2 footprints without moving f1 skeleton.

**Village integration steps:**
1. **Merge order: gate BEFORE f1.** The village scenes reference `res://assets/models/pairs/gate/house_01/house_01_<state>.tscn` (and their GLBs); f1 owns them via ext_resource only — copies are not carried in f1. Gate checkpoint GLBs (`assets/models/pairs/gate/house_01/*` at gate HEAD) were used read-only for village baking.
2. Run `godot --headless --path aether --import` after both merges (imports new GLB `.import` files; village `.tscn` instancing).
3. Register `village_dwarf` + its instances in `asset_catalog.json` / world placement; load `village_dwarf.tscn` at the SUNLIT_WILDS ring-0 site, or spawn instances from `village_dwarf.json`; colliders come with the scene (60 boxes).
4. `village_dwarf.json → instances[].pos/rotY` are the runtime placement contract for swap-in plots A/B/C (replace nothing in f1 skeleton; drop pair scenes at plot centres). `roads`, `green`, `perimeter`, `door_clearance` rectangles are validator-enforced free-space rules to keep when swapping.
5. `validate_f1.mjs` (259/259) validates instance refs/tris vs source GLBs, rotated AABBs inside lot, no overlaps / road / green / clearance collisions, transformed colliders, budget, baked proof, scene nodes/colliders, swap plots, and `VILLAGE_LAYOUTS.md`.

**QA / status:** DeepSeek W4 afternoon + polish PASS; validator 259/259, verify-glb 26/26; renders 16/16 inspected (`--vcol`), `verify-png` valid. Remaining weaknesses (accepted): bell-cote boxy edge-on; rebuilt LOD1 coarse at 45 m; depot_rebuilt LOD0 11 924 / 12 000 (76 headroom); glow clips bright under studio key; shrine moss pads small (enlarged W4); village layout proof built before gate post-20:41 fix pass.

**Renders (`renders/`):** `dwarf_shrine_ruined_stone_quad.png`, `dwarf_shrine_side_diag.png`, `prop_lantern_post_quad.png`, `prop_banner_post_quad.png`, `prop_well_quad.png`, `prop_barricade_quad.png`, `outpost_watchpost_{broken,rebuilt}_quad.png`, `outpost_supply_depot_{broken,rebuilt}_quad.png`, `outpost_signal_post_{broken,rebuilt}_quad.png`, `ruined_church_quad.png`, `ruined_church_lod1_quad.png`, `village_dwarf_quad.png`, `village_dwarf_lod1_quad.png`.

---

## 2. F2 — World B (`f2-world-b`, branch `pass2/f2-world-b`)

### 2.1 Tooling & commands

| Item | Path |
| :--- | :--- |
| Builders / libs | `assets/tools/asset-pipeline/pairs/f2-world-b/` — `lib_world.mjs`, `build_lairs.mjs` (all/easy/hard/deadly), `build_landmarks.mjs` (all/wilds/canyons/crystal/ash/waypoint), `build_structures.mjs` (all/stone/timber/well), `build_icons.mjs`; Wave 2: `lib_props.mjs` (additive), `build_rock_arch.mjs`, `build_giant_roots.mjs`, `build_crystal_field.mjs`, `build_campsite.mjs`, `build_beast_nest.mjs`, `build_bone_pile.mjs`, `build_dwarf_workbench.mjs` |
| Validator | `validate_world.mjs` → `validation_report.json` + per-asset `<id>_validation.json` |
| Godot deliverables | `aether/assets/models/pairs/f2-world-b/<id>/` (`*_lod0.glb`, `*_lod1.glb`, `.glb.import`, `<id>.tscn`, `<id>.json`, `<id>_validation.json`); 2D `icons/` (6 SVG + `.import` + `icons.json`), `boss_portraits/` (3 SVG + 3 PNG + `.import` + `boss_portraits.json`) |
| Layer-1 mirrors | `assets/models/pairs/f2-world-b/<id>/` (`*_lod0.glb`, `*_lod1_raw.glb`, `*_lod1.glb`, `.tscn`, `.json`) |
| Docs | `QWEN_NOTES.md`, `decision.md` (§7 Wave 2 addendum), `log.md`, `HANDOFF.md` |
| Renders | `renders/` — **35 PNGs**: 3 lair quads (`lair_easy/hard/deadly_quad.png`), 4 landmark quads (`lm_*_quad.png`), `waypoint_light_pillar_quad.png`, `bridge_stone_arch_quad.png`, `bridge_timber_rope_quad.png`, `well_quad.png`, 7 Wave-2 pairs `<id>_quad.png` + `<id>_lod1_quad.png`, 6 `icon_<id>.png` + `icons_sheet.png`, 3 `boss_portrait_<id>_card.png` |
| Rebuild | `node .../build_lairs.mjs all` · `build_landmarks.mjs all` · `build_structures.mjs all` · `build_icons.mjs` · `build_<wave2 id>.mjs` → `godot --headless --path aether --import` → `node .../validate_world.mjs` |
| Verify | `node assets/tools/asset-pipeline/verify-glb.mjs --profile vcol aether/assets/models/pairs/f2-world-b` → **36/36 PASS**; `verify-png` on 14 Wave-2 renders → 14/14 valid 1280×800 |

**Material strategy:** `world_vcol` = white base factor, metallic 0, roughness **0.8**, zero textures, colour in `COLOR_0`. Optional second primitive **`world_glow`** (`*_glow` node): white base, roughness **0.72**, metallic 0, `emissiveFactor` **per asset** (glTF `emissiveFactor` is NOT multiplied by `COLOR_0`; engine glow colour = the factor). Material count 1–2 (≤2 enforced). Lairs use `MAT_GLOW` default factor **`[1.0, 0.62, 0.28]`** (metadata omits `glow_emissive_factor` for lairs; see `lib_world.mjs` `MAT_GLOW`). **Render protocol:** lairs/landmarks/pillar + Wave-2 glow assets **without `--vcol`**; pure-vcol Wave-2 assets and bridges/well **with `--vcol`**. Authoring LOD1: builder runs twice with `LOD.simple`; packed `gltfpack -noq -kn -km -si 1.0`. Pivot at footprint centre on y=0; gate/approach is **+Z** for lairs, landmarks, bridges, pillar.

Validator (707/707 = 432 Wave-1/2D baseline + 275 Wave-2 checks) enforces: vcol contract, LOD0 ≤ budget, metadata tri counts = GLBs, LOD1 < 75% LOD0, 1–2 mats, roughness 0.68–0.85, metallic 0, white factor, zero textures, pivot ground (min y −0.01..0.5), footprint centred, lair region+difficulty+boss slot+height tiers (easy ≥5 m, hard ≥9 m, deadly ≥18 m), landmark height ≥30 m (≥36 ash) + region tag = real biome id, collider minimums + box validity, scene LOD0+LOD1+`visibility_range_begin`+collider count, res:// paths, layer-1 mirrors, bridge walkable=true + ≥8 deck colliders + max step ≤0.45 m, icons/portraits manifests, Wave-2 budget/richness floor/collider caps/height band/pure-vcol-vs-documented-glow match/states `['intact']`/rock_arch opening clearance rule.

### 2.2 Wave 1 — lairs, landmarks, waypoint, bridges, well (all single-state, no `states` key)

| Asset | Kind / role | Region tag | LOD0 tris / budget | LOD1 tris | LOD1 begin | Height (bounds Y) | Bounds X×Z (size X×Z) vs footprint | Colliders | Glow factor | Scene / files |
| :--- | :--- | :--- | ---: | ---: | ---: | ---: | :--- | ---: | :--- | :--- |
| `lair_easy` | `boss_lair`, difficulty `easy`, boss_slot `HIVE_LORD` (Mossy Den Ring) | `SUNLIT_WILDS` | 7 210 / 15 000 | 672 | 70 m | 7.14 (max 7.144) | size 28.96×29.31; footprint 29×29 (berm+menhir ring r~13.5) | 16 | world_glow default `[1.0,0.62,0.28]` (ember bonfire) | `aether/.../lair_easy/lair_easy.tscn` |
| `lair_hard` | `boss_lair`, `hard`, `ASHEN_COLOSSUS` (Spiked Basalt Arena) | `BASALT_CANYONS` | 29 254 / 30 000 | 3 840 | 90 m | 11.15 | size 30.62×31.39; footprint 36×36 (walled arena r~14.5 + twin gate towers) | 25 | world_glow default `[1.0,0.62,0.28]` (braziers/ember slits) | `.../lair_hard/lair_hard.tscn` |
| `lair_deadly` | `boss_lair`, `deadly`, `RIFT_ARCHON` (Ashen Crater Fortress) | `ASH_RIFT` | 20 597 / 60 000 | 2 860 | 120 m | 23.2 | size 44.61×44; footprint 48×48 (crater rim r~21, 22 m keep at rear) | 20 | world_glow default `[1.0,0.62,0.28]` (lava/crystal) | `.../lair_deadly/lair_deadly.tscn` |
| `lm_sunlit_wilds` | `region_landmark` (World-Tree Spire) | `SUNLIT_WILDS` | 15 148 / 30 000 | 1 322 | 260 m | 42.03 | size 22.93×23.06; footprint 20×20 (root mound r~8, canopy r~10) | 5 | `[1.0,0.72,0.26]` | `.../lm_sunlit_wilds/lm_sunlit_wilds.tscn` |
| `lm_basalt_canyons` | `region_landmark` (Canyon Sentinel Spire) | `BASALT_CANYONS` | 9 323 / 22 000 | 1 203 | 260 m | 48.2 | size 23.16×22.38; footprint 25×20.2 (plinth r~7.4, fallen drums r 10) | 6 | `[1.0,0.62,0.24]` | `.../lm_basalt_canyons/...tscn` |
| `lm_crystal_highlands` | `region_landmark` (Highland Crystal Spire) | `CRYSTAL_HIGHLANDS` | 5 664 / 16 000 | 699 | 260 m | 39.35 | size 18.53×16.14; footprint 16×15 (octagonal plinth r 6.3) | 5 | `[0.45,0.86,1.0]` | `.../lm_crystal_highlands/...tscn` |
| `lm_ash_rift` | `region_landmark` (Ashen Rift Monolith) | `ASH_RIFT` | 8 056 / 22 000 | 1 457 | 260 m | 51.9 | size 18.91×19.33; footprint ~18×18 (crater r 8.4, anchors r 9.4) | 8 | `[1.0,0.5,0.2]` | `.../lm_ash_rift/...tscn` |
| `waypoint_light_pillar` | `waypoint_marker` (`landmark_type`) | `any` | 5 790 / 9 000 | 1 108 | 220 m | 34.5 (bounds max Y 35.55) | size 6.64×6.58; footprint 6.5×6.5 (octagonal dais r 2.7) | 6 | `[0.38,0.86,1.0]` (beam) | `.../waypoint_light_pillar/...tscn` |
| `bridge_stone_arch` | `bridge`, walkable true | `any` | 19 896 / 20 000 | 1 976 | 110 m | 5.1 | size 8.65×30.33; footprint 6.6×26.6 (deck walkable 4.3 wide × 22 m span, rise 2.95, end deck h 0.86) | 21 | — (vcol only) | `.../bridge_stone_arch/...tscn` |
| `bridge_timber_rope` | `bridge`, walkable true | `any` | 13 424 / 14 000 | 632 | 100 m | 5.23 | size 6.93×24.83; footprint 5×23.2 (deck walkable 3.2 wide × 19 m, end deck h 0.62, sag 0.28) | 12 | — (vcol only) | `.../bridge_timber_rope/...tscn` |
| `well` | `prop` | `temperate_village` (note: not `DWARF_VILLAGE`; f1 has the separate `prop_well`) | 8 893 / 9 000 | 808 | 55 m | 5.02 | size 5.43×5.34; footprint 4.5×3.5 (stone ring r 1.5 + roof 4.5×3.3) | 4 | — (vcol only) | `.../well/well.tscn` |

> Doc drift: `decision.md` §2 / early `log.md` show pre-visual-pass tris (e.g. lair_hard 11 438, lair_deadly 9 819, landmarks 2–5k). **Current metadata above is authoritative** after Qwen + DeepSeek W4 passes.

**Lair roles & collider/gate notes (from metadata + decision):**
- `lair_easy` — low mossy ring of berm mounds + 11 menhirs/3 lintels, boulder den cave at −Z with hide awning, twin carved skull totems at +Z gate, central bonfire with ember glow, loose boulders/log bench/flowers, 2 MegaKit crates. Colliders: 11 ring `wall` boxes (7.027×2.2×3.2, thicker at ±Z), `den_back`, `totem_l/r` (0.9×4×0.9 at ±2.7,10.4), `bonfire` (2.6×1×2.6), `crates` (1.8×1.4×1.8 at 7.2,−1.5). +Z gate arc is open in the ring (gap ±2.5 m between +Z walls; ~4.5 m clear between totem colliders). 16 colliders.
- `lair_hard` — two-course crenellated basalt wall ring + 8 spiked pylons (4 with ember braziers), twin 11.15 m gate towers, arch lintel + iron portcullis fangs, sand arena with flagstone ring/duel circle/basalt cross, crimson banners, stakes, crates. Colliders: 12 ring `wall` boxes (6.492×3.4×3.6; +Z arc open), `gate_tower_l/r` (3.6×9.2×3.6 at ±4.35,13.7), 8 `pylon` (1.9×1.9, heights 6/7.2/8.4), `duel_circle` (5.2×1.6×5.2), `crates_l/r`. +Z gate arc open between the ring walls (±Z wall line open at x≈±8.2); gate towers at ±4.35 (half-width 1.8) leave ≈5.1 m between tower colliders. 25 colliders.
- `lair_deadly` — 18 jagged obsidian teeth on cliff rim, glow seams/lava fissures/pools, obsidian paving, gate of two 14 m horned pillars under sloped arch with hanging bone fangs, 21 m keeper spire on 3-step octagonal plinth at −Z with glowing rift crystal, 4 chain pillars with chains, 3 bone-rib arches, stalagmites, skull pile. Colliders: 12 ring `wall` (8.886×5.5×4.6; +Z arc open), `gate_pillar_l/r` (4.6×13×4.6 at ±5.9,18.7), `rift_keep` (10.4×11×10.4 at 0,−11.2), 4 `chain_pillar` (1.8×6×1.8 at ±7.729,±6.959), `centre` (4.4×1.2×4.4). +Z gate arc open; gate pillars at ±5.9 (half-width 2.3) leave ≈7.2 m between colliders. 20 colliders.
- Landmark colliders: `lm_sunlit_wilds` trunk 7.2×12×7.2 + 4 root mounds 3.6×1.6×3.6 at ±6.4; `lm_basalt_canyons` 5 column boxes (6.3×10×6.3 centre; 4.14/3.6/3.78/3.24 side; all 10 m tall) + plinth 11×4×11; `lm_crystal_highlands` plinth 12.2×2.4×12.2 + main cluster 6.4×18×6.4 + 3 shards ~3.2×12×3.2; `lm_ash_rift` crater 13×4×13 + blade lower 4.4×14×4.4 at z −1.2 + blade mid 3.6×12×3.6 at z −3.6 + crossguard 12.4×5×4.6 + 4 anchor obelisks 2×4.4×2 at ±6.647.
- `waypoint_light_pillar`: dais 3.8×1.2×3.8, emitter 1.4×2.4×1.4, 4 pylons 0.9×2.4×0.9 at (±1.308,±1.308); **beam collision-free** (metadata `beam`: radius 0.62 m, height 34.5, colour cyan #7fe6ff, factor `[0.38,0.86,1.0]`; outer sheath now vcol graded with thin emissive core; additive halo remains an engine-side tweak).
- `bridge_stone_arch`: span along Z, ends −Z→+Z. 15 deck `deck_0..14` boxes 4.6×0.42×1.455 at y 1.074…2.74 (cosine arch steps; max step 0.43 m < 0.45 player step-up — **CharacterBody3D walkable; rigid-body cart bumps**) + 2 `abutment` 5.4×1.6×3 at z ±11.9 + 4 `end_pier` 1.3×2.5×1.3 at (±2.24,±11.2). `crossing.clearance_under_arch_m 1.8`, deck 4.3×22 m. Decorative voussoirs, wing walls, cutwaters, puddles, moss.
- `bridge_timber_rope`: span along Z. 8 `deck_0..7` boxes 3.45×0.3×2.515 following sag (y 0.45/0.328/0.24/0.187) + 4 `tower_post` 0.5×3.7×0.5 at (±1.78,±9.65). Rope rails do **not** collide. Deck 3.2×19 m; 4 sagging ropes r 0.078/0.062.
- `well`: 8-facet stone ring r 1.5, winch axle X at y 2.15, bucket y 0.78..1.2 (both decorative, `interact` block), gabled shingle roof; colliders `well_ring` 2.9×1.1×2.9, `post_l/r` 0.45×3×0.45 at x ±1.62, `crate` 0.95×0.8×0.95 at (2.05,0.4,−1.35).

**QA / remaining weaknesses Wave 1 (accepted, from QWEN_NOTES):** lair_easy berm base still blobby at 250 m, moss caps flat top-down, flowers tiny; landmarks are lean for caps (lm_crystal_highlands 5.7k/16k etc.); waypoint beam opaque emissive without engine halo; bridge stone deck is stepped slab not smooth ramp; timber bridge ropes 6-sided, leanest structure; well bucket static; icons are flat SVG; boss portraits remain procedural emblem art (SVG labelled card + PNG 512 emblem-only, **`placeholder: true`** kept because validator requires field). All W4 wrap-up items committed PASS (432/432 baseline, verify 2/2 + final 36/36).

### 2.3 2D deliverables — manifests

**`icons/icons.json` (6 map icons, 128×128 SVG, self-contained, no external refs):**

| id | Name | File (res://…/f2-world-b/icons/) | Badge colours | Foreground | Accent | Usage |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `house` | House / home | `house.svg` | `#c8763a`, `#6f3a1a` | `#fff3e2` | `#ffd772` | billboard/UI marker, 24–48 px minimap, 64 px world map |
| `mine` | Mine / aether mine | `mine.svg` | `#5b6472`, `#252b35` | `#ffe2a8` | `#ffb43a` | same |
| `church` | Church | `church.svg` | `#5560a8`, `#242a5c` | `#fff4e0` | `#ffd772` | same |
| `lair` | Boss lair | `lair.svg` | `#8a2222`, `#260a0d` | `#ffe8d6` | `#ff8a2a` | same |
| `landmark` | Region landmark | `landmark.svg` | `#2f8a6e`, `#0f3a34` | `#eafff4` | `#ffd45a` | same |
| `outpost` | Outpost | `outpost.svg` | `#7c8a4a`, `#2f3919` | `#f6f0d8` | `#e0553a` | same |

Manifest fields: schema `f2-world-b/icons/1`, kind `map_icons`, generated_by `build_icons.mjs`, count 6; each entry `id, name, kind:'map_icon', file, format:'svg', size_px:[128,128], badge_colors, foreground, accent, map_usage`. Godot imports each SVG as `Texture2D`; `.import` files present.

**`boss_portraits/boss_portraits.json` (3 cards, 512×512 SVG card + 512×512 PNG emblem; font-free PNG, labels in SVG):**

| id | boss_id | display_name | ascended_name | Tagline | Accent colours | Suggested lair | SVG / PNG (res://…/f2-world-b/boss_portraits/) | placeholder |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `ashen_colossus` | `ASHEN_COLOSSUS` | Ashen Colossus | Ascended Colossus | Cinder titan of the basalt canyons | `#ff7a2a`, `#ffc45a`, `#ff5a1c` | `lair_hard` | `ashen_colossus.svg` / `.png` | true |
| `hive_lord` | `HIVE_LORD` | The Hive-Lord | Ascended Hive-Lord | Winged swarm-tyrant of the wilds | `#c45aff`, `#ff7ad9`, `#9b4dff` | `lair_easy` | `hive_lord.svg` / `.png` | true |
| `rift_archon` | `RIFT_ARCHON` | The Rift-Archon | Ascended Rift-Archon | Prism sovereign of the Ashen Rift | `#7a6bff`, `#4fd3ff`, `#8a5cff` | `lair_deadly` | `rift_archon.svg` / `.png` | true |

Manifest: schema `f2-world-b/boss_portraits/1`, status "composed procedural emblem art (512 PNG) + matched vector labelled SVG card", count 3. No separate ascended art (text only). Renders: `renders/boss_portrait_<id>_card.png`.

### 2.4 Wave 2 — single-state placeables (`states: ['intact']`, no swap/occupancy)

| Asset | Kind | Region tag | LOD0 tris / budget | LOD1 tris | LOD1 begin | Height | Bounds X×Z (size) / footprint | Colliders (label · centre · size) | Material / glow | Placement notes |
| :--- | :--- | :--- | ---: | ---: | ---: | ---: | :--- | :--- | :--- | :--- |
| `rock_arch` | `world_object` | `SUNLIT_WILDS` | 10 456 / 12 000 | 1 424 | 75 m | 9.50 | bounds 13.67×6.25; footprint 13.2×5.6 | 4: `leg_left` `(-4.3,2.72,0) 2.95×5.45×3.15`; `leg_right` `(4.3,2.72,0) 2.95×5.45×3.15`; `buttress_left` `(-5.65,0.85,0.8) 1.25×1.7×1.55`; `buttress_right` `(5.65,0.85,-0.8) 1.25×1.7×1.55` | vcol only, `--vcol` | Walk-through axis **Z** (+Z approach); opening **clear 5.6 m wide × 5.4 m high** (legs x ±4.3, soffit centre ≥6.2 m); nothing collides |x|<2.8; validator rule no collider |x|<2.4, y<3.2; clearance `{axis:'Z', clear_half_width_m:2.8, clear_height_m:5.4}`. Also fits BASALT_CANYONS darker tint. |
| `giant_roots` | `world_object` | `SUNLIT_WILDS` | 5 645 / 8 000 | 679 | 70 m | 4.47 | bounds 9.35×8.7; footprint 9×8.8 | 3: `trunk_base` `(0,2.05,0) 2.75×4.1×2.75`; `roots_east` `(2,0.55,0.75) 3.1×1.1×2.5`; `roots_west` `(-2.05,0.55,-0.45) 3.2×1.1×2.5` | vcol only, `--vcol` | Radial; trunk ~2.9 m wide, 5 buttress roots to r ~4.0 m, root arches ~2.3 m, hollow 2.75 m box interior; wilds clearings/forest edges. |
| `crystal_field` | `world_object` | `CRYSTAL_HIGHLANDS` | 4 644 / 5 000 | 752 | 80 m | 4.29 | bounds 5.8×5.29; footprint 5.8×5.6 (slate base r~2.4, satellites r~2.9, tallest shard ~4.3) | 2: `crystal_core` `(0,1.15,0) 3.3×2.3×3.0`; `satellite_cluster` `(1.85,0.5,-1.0) 1.5×1×1.5` | vcol + `world_glow` `[0.45,0.86,1.0]`, render **no `--vcol`** | Radial; 12 faceted cyan/violet/teal shards, glowing inner needles/base slivers/seams; highlands outcrops; rotate freely. |
| `campsite` | `world_object` | `any` | 5 873 / 6 000 | 1 028 | 55 m | 2.50 | bounds 6.24×6.74; footprint 6×6 | 4: `tent` `(-1.1,1.03,-1.14) 3.05×2.06×3.3`; `fire_ring` `(0.95,0.36,1.3) 1.55×0.72×1.55`; `crate` `(-2.25,0.36,1) 0.86×0.72×0.86`; `shield_stand` `(2.62,1.15,-1.35) 0.9×2.32×0.9` | vcol + `world_glow` `[1.0,0.62,0.28]`, render **no `--vcol`** | +Z = tent entrance/camp front; tent 3.0×3.3 m, fire ring r 0.7, crate, shield/pennant pole; log seats/firewood/bedroll decorative (no colliders); guy stakes to r~3.0. |
| `beast_nest` | `world_object` | `SUNLIT_WILDS` | 3 782 / 4 000 | 1 029 | 55 m | 0.76 | bounds 4.65×4.52; footprint 4.1×4.0 (woven bowl r~1.35, dirt apron r~1.95) | 1: `nest` `(0,0.48,0) 2.75×0.96×2.65` | vcol only, `--vcol` | Hide drape faces ~+Z/+X quadrant; eggs top ~0.72 m; wilds beast territories; claw gouges subtle at distance. |
| `bone_pile` | `world_object` | `BASALT_CANYONS` | 2 393 / 2 500 | 631 | 45 m | 1.27 | bounds 3.8×2.83; footprint 3.4×2.3 (ribcage 1.5×1.3 top ~1.1, horned skull +X ~1.25, earth mound 3.2×2.1) | 1: `bone_pile` `(0.15,0.62,0.05) 2.9×1.24×1.9` | vcol only, `--vcol` | Ribcage centred, horned skull at +X; basalt canyons/dry-biome dressing. |
| `dwarf_workbench` | `prop` | `BASALT_CANYONS` | 3 327 / 3 500 | 667 | 45 m | 1.91 | bounds 3.98×1.98; footprint 3.5×2.1 (bench top 2.34×0.86 at y 0.985..1.04, vice +0.38 z, stool (1.28,0.64), scrap bucket/planks (−1.32,0.6), lantern top ~1.85) | 2: `workbench` `(0,0.55,-0.04) 2.5×1.1×0.95`; `stool` `(1.28,0.28,0.64) 0.56×0.56×0.56` | vcol + `world_glow` `[0.45,0.86,1.0]`, render **no `--vcol`** | Aether lantern at `(-0.72,1.52,-0.24)`; basalt canyons / dwarf outposts; small tools read only at 8–15 m. |

Wave 2 glow factors are also in each `<id>.json` as `glow_emissive_factor` + `glow_material: "world_glow"`. Wave-2 QA: each built/imported/validated (707/707), 14 LOD0+LOD1 renders inspected (verify-png 14/14 VALID 1280×800). Remaining weaknesses: rock_arch legs read as stacked blocks from side; giant_roots shell smooth (bark via tubes), fern fronds simple, 2.3k headroom; crystal_field base rounded boulders not fractured outcrop, glow needles mostly inside shards; campsite canvas low-poly, guy ropes thin, 5.9k/6k no headroom; beast_nest hide blob-based, LOD1 eggs faceted, 3.8k/4k; bone_pile ribs bright; dwarf_workbench small tools vanish at 60 m, lantern wire cage no glass.

---

## 3. Gate (`gate`, branch `gate/house-wolf`)

### 3.1 Tooling

| Item | Path |
| :--- | :--- |
| Builders / libs | `assets/tools/asset-pipeline/gate/build_house_01.mjs`, `build_wolf_mutated.mjs`, `lib_gate.mjs`, `lib_megakit.mjs`, `render_gate.mjs`, `validate_gate.mjs`; creatures in `pairs/d-creatures/build_creature.mjs`, `render_creatures.mjs`, `validate_creatures.mjs` |
| Godot deliverables | `aether/assets/models/pairs/gate/house_01/` (4 states × LOD0/LOD1 GLB + `.import` + `.tscn` + `house_01.json` + `house_01_validation.json`), `aether/assets/models/pairs/gate/wolf_mutated/` (`*_lod0/_lod1/_limbs/_dismembered.glb` + `.import` + `.tscn` + `wolf_mutated.json` + validation); `pairs/d-creatures/<species>_mutated_s{1,2,3}/` (4 GLBs + `.import` + `.tscn` + `<id>.json` + validation) |
| Layer-1 mirrors | `assets/models/gate/house_01/`, `assets/models/gate/wolf_mutated/` (incl. `*_lod1_raw.glb`), `assets/models/pairs/d-creatures/<id>/` + `build_manifest.json` |
| Docs | `assets/tools/asset-pipeline/gate/` `decision.md`, `QWEN_NOTES.md`, `log.md`, `LEAD_REVIEW.md`; `pairs/d-creatures/QWEN_NOTES.md`, `log.md`; worktree root `PICKUP.md` |
| Renders | `assets/tools/asset-pipeline/gate/renders/` — 25 PNGs: 9 house (`{intact,damaged,destroyed,under_construction}_{quad,iso}.png` + `intact_lod1_iso.png`); wolf 16 (`idle_quad/iso/side`, `lod1_quad`, `dismembered_quad/iso`, `limbs_quad`, `wolf_clip_<clip>_strip.png` ×9). Creatures `pairs/d-creatures/renders/` — **144 PNGs** = 12 stages × {`_quad`, `_lod1_quad`, `_dismembered_quad`, 9 × `_clip_<clip>_strip`} |
| Commands | `node assets/tools/asset-pipeline/gate/build_house_01.mjs`; `.../build_wolf_mutated.mjs`; `node assets/tools/asset-pipeline/pairs/d-creatures/build_creature.mjs --species all`; `godot --headless --path aether --import`; `node .../validate_gate.mjs` (190/190); `node .../validate_creatures.mjs` (748/748); `node .../verify-glb.mjs --profile vcol aether/assets/models/pairs/gate` (12/12) and `.../pairs/d-creatures` (48/48) |
| Render contract | house **with `--vcol`**; wolf + all creatures **native materials / NO `--vcol`** (emissive accent is documented look) |

### 3.2 `house_01` — 4 swap-in-place states

Source: Medieval Village MegaKit (Quaternius CC0) + custom bevelled geometry; Megakit triangle colours baked into `COLOR_0` via `kitColor()`. Pivot ground centre of the 4×6 m wall rectangle (wall centre planes x ±2, z ±3); door **+Z** (bay x 0..2, centre x 1.0; clearance x 0.42..1.58 @ z=3, h 2.3); floor/plinth top y 0.35, wall top 3.47, roof ridge 7.19. Region tag `temperate_village`. **Material:** one shared white PBR vcol material per state, `roughnessFactor 0.8`, `metallicFactor 0`, 1 mesh / 1 primitive / zero textures. **LOD1** authored (not gltfpack-decimated; `LOD1 = LOD.simple`: plain boxes, halved segments, details dropped, kit stand-ins), packed `gltfpack -noq -kn -km -si 1.0`; scene shows LOD1 at **45.0 m** (`visibility_range_begin = 45.0`). Footprint metadata 5.52×7.58 (incl. roof overhang), wall_w 4.0, wall_d 6.0.

| State | Scene / GLBs (res://assets/models/pairs/gate/house_01/) | LOD0 / LOD1 tris | Height | Bounds min → max | Size | Colliders | Composition |
| :--- | :--- | ---: | ---: | :--- | :--- | ---: | :--- |
| `under_construction` | `house_01_under_construction.tscn` / `_lod0.glb` `_lod1.glb` | 9 753 / 3 313 | 7.25 | `[-3.208,0,-3.786]→[3.346,7.248,4.286]` | 6.55×7.25×8.07 | 6 | Full plinth, floor joists/boards, 4 posts, 3 wall panels + stud framing, roof skeleton (ridge, 9 rafter pairs, purlins, battens), back-left tiled patch, front scaffold + ladder, timber/brick/stone stacks, trestle; front door bay open framing |
| `intact` | `house_01_intact.tscn` / `_lod0.glb` `_lod1.glb` | 13 851 / 6 460 | 8.36 | `[-3.035,0,-3.83]→[3.303,8.36,3.83]` | 6.34×8.36×7.66 | 5 (door walkable) | Full kit + trim, framed thick-timber side windows, flower boxes, lantern, barrel, bench, wood pile, pots, weathered red-brown roof + clustered moss, finials, chimney, plinth |
| `damaged` | `house_01_damaged.tscn` / `_lod0.glb` `_lod1.glb` | 14 933 / 8 092 | 8.36 | `[-3.035,0,-4.079]→[3.535,8.36,3.844]` | 6.57×8.36×7.92 | 6 | Ragged roof hole (back-right) centre `(1.25,5.52,-2.05)` + charred rafters + attic shade; breached right/east rear wall bay (centre z −2.0) with splintered studs; door hanging open 42° on lower hinge; scorch ring 2.8 m at breach; fallen tiles, broken table, toppled crate |
| `destroyed` | `house_01_destroyed.tscn` / `_lod0.glb` `_lod1.glb` | 12 508 / 2 999 | 5.51 | `[-2.7,0,-3.891]→[3.224,5.506,3.624]` | 5.92×5.51×7.51 | 4 (blockers) | Charred wall stubs cut by noise height field, back-left tallest stub (+0.55 at z −3); rear-left roof remnant sagging/leaning on left stub + second fallen right-slope patch propped on 3 charred stubs; chimney snapped 2.4 m stump at (−1.15,−1.6); fallen ridge + rafters; door flat at `(0.72,0.34,3.55)`; rubble (72 stones/rocks + 33 tiles) + ash bed; chimney 7.77 m intact → 2.4 m stump |

> **Current working-tree caveat (fix pass in progress at 20:55):** `build_house_01.mjs` has uncommitted burnt-rubble grading/edge-colour work (new `charStoneA..D`, `sootUmber`, `burn` path in `addRubblePile`), and `house_01.json` (both mirrors) currently has `triangles_lod1: null` for all 4 states and a destroyed bounds max Y 5.506 (older log said 5.98). Committed HEAD metadata had LOD1 tris 3313/6460/8092/2999 (matching `validate_gate` stats). **Do not merge `null`**: re-run `build_house_01.mjs` to regenerate metadata/GLBs and `validate_gate.mjs` to 190/190 before committing. Also note `village_dwarf` (f1) references these scene paths; a destroyed-height change affects village footprint only cosmetically (AABB in village JSON was baked at 5.978 height bounds → world AABB unchanged x/z).

**Collapse story for runtime transitions / VFX (from QWEN_NOTES + log):**
- Breach face: right (+X) rear bay, centre z = −2.0. Damaged = ragged stub + splintered studs; destroyed = right wall gone except scorched strip near front corner (z > 1.2).
- Roof hole/fall zone: hole centre `(1.25, 5.52, -2.05)`; debris to `(1.3, -2.3)` tiles+splinters and `(2.45, -1.7)` stones+tiles; main collapse mound `(0.95, 0.55)`; left-secondary mound `(-1.15, 1.3)`.
- Surviving corner: back-LEFT; tallest brick stub (`stubH` +0.55 at z −3) + roof remnant leaning to left wall stub; chimney stump at `(-1.15, -1.6)`.
- Scorch centres (identical damaged → destroyed, intensifying): breach `(2.15, 1.70, -2.0)` r 2.0→2.2; roof hole `(1.25, 5.52, -2.05)` r 1.9→2.4 (destroyed projects to wallTop+0.6); destroyed chimney dedicated scorch `(-1.15, 1.5, -1.6)` r 1.35. Ember/soot emitters belong at breach + roof hole.
- Door story: closed → hanging open 42° on lower hinge → flat on ground `(0.72, 0.34, 3.55)`.
- Continuity: all states derive from same LAYOUT wall planes/panels; destroyed stubs = intact walls cut by `stubH`; bounds stay inside intact footprint envelope; destroyed pivot check passes.

**House palette (final hex):** timber `#5e4128/#3f2c1b/#7c5c38/#665c4e`; char `#221b17`, charMid `#3a2c22`, soot `#16130f`; stone `#8d8679 #7b756a #999184 #837c70 #6b665c`, dark `#59544c`, mortar `#46413b`; roofTile `#7d452e`, roofTileDark `#4f2a1e`, roofTileGrey `#6b5648`; moss `#4e5a35`, mossLight `#5f6d40`, mossDeep `#3d4a2b`; iron `#33353b/#63666d`; glass `#22344a`, glassGlow `#f0b24a`; clay `#a5673f`. (Uncommitted fix adds `charStoneA #3f3832`, `charStoneB #332a22`, `charStoneC #211e1b`, `charStoneD #4d4034`, `sootUmber #2c2119`.)

**QA / weaknesses:** `validate_gate` 190/190 PASS at HEAD (house budgets ≤15k, 1 material/roughness 0.8, grounded pivot, door clearance, scene wiring, LOD1 23–55% of LOD0); renders inspected PASS (destroyed reads causal burned collapse, no sail). Residual: studio key/tonemap lifts dark destroyed stubs (albedo sRGB ~76,59,50 reads lighter); dressing carries read. HEAD `log.md` tri note: uc 9753/3313, intact 13851/6460, damaged 14933/8092, destroyed 12508/2999.

### 3.3 `wolf_mutated` — stage-1 mutated wolf (precedent for all creatures)

Source: `assets/fresh untouched assets/ultimate animal pack/Wolf.gltf` (Quaternius CC0, texture-less 4 flat mats). Original **51-joint skeleton, skin weights, pack clips kept — no retarget/remesh/subdivision**; scale **×0.62** baked through translations, vertices, IBM, animation tracks. Units m, +Y up, forward **+Z**, pivot ground between paws. Footprint 0.76 wide (body 0.66 + shoulder crystals) × 1.66 ear height × 3.44 nose-to-tail; bounds `[-0.382,-0.006,-1.855]→[0.382,1.656,1.588]`; region `temperate_village`.

**Material/emissive:** 2 materials: `wolf_vcol` body/fur/bone/caps + `wolf_glow` crystals + eyes with `emissiveFactor [0.28, 0.24, 0.70]` (white base, roughness 0.60 for glow / 0.78 vcol, metallic 0, zero textures; both pass `--profile vcol`). Render native (no `--vcol`).

**Tris:** LOD0 **5 048** (body+attachments 4 834 in `wolf_vcol`, crystals+eyes 214 in `wolf_glow`; attachments+caps 3 086); LOD1 **2 148** (body + emissive crystal primitive; 51 joints + 9 clips kept; packed `gltfpack -noq -kn -km -si 0.72`); budget 15 000. LOD1 begin **38.0 m** in `wolf_mutated.tscn`. **Limbs GLB** 3 136 tris (6 nodes; validator report), **dismembered proof** 6 128 tris (7 meshes). **Colliders (7):** torso `(0,0.72,0) 0.62×0.72×1.5`, hindquarters `(0,0.78,-0.62) 0.58×0.62×0.75`, neck/head `(0,1.24,0.98) 0.42×0.46×0.62`, 4 legs (±0.2/±0.22, 0.3, ±0.62) 0.2×0.62×0.3/0.34. Scene has LOD0 + LOD1 + 51-joint AnimationPlayer from GLB.

**Clips (9 API names; all embedded):**

| Clip | Kind | Loop | Duration | Keys | Source / motion |
| :--- | :--- | :--- | ---: | ---: | :--- |
| `idle` | reused | yes | 3.333 s | 101 | pack `Idle` |
| `stalk` | derived | yes | 1.067 s | 33 | pack `Walk` + neck/head lowered ~10°/8°/5°, head +8° eyes forward, tail lowered (Tail1–8 −44…−16° in Qwen round 3, streams low), ears back 12°, body −3.5 cm crouch |
| `run` | reused | yes | 0.567 s | 18 | pack `Gallop` |
| `howl` | authored | no | 3.2 s | 97 | Idle base + brace, chest +3.5 cm, torso/neck/head skyward, head +27°, tail tuck −15°, ears back 24°, hold 0.95–2.3 s with 5.5 Hz tremor + sway, settle 3.05 s |
| `charge` | derived | yes | 0.567 s | 18 | pack `Gallop` + head/neck thrust low, tail streaming +16°, ears flat, body −5 cm/+3 cm forward |
| `pounce` | reused | no | 0.933 s | 29 | pack `Gallop_Jump` |
| `hit` | reused | no | 0.667 s | 21 | pack `Idle_HitReact1` |
| `knockdown` | authored from Death | no | 1.6 s | 49 | pack `Death` resampled ×1.45 (collapse 0.73 s), holds down, weak head/neck lift at 0.82–1.52 s (head +17°, neck +9°/+7°) |
| `death` | reused | no | 1.067 s | 33 | pack `Death` |

**Mutations (rigid weight-1 bone-welded pieces, pre-scale wolf coords then ×0.62):** 6 dorsal bone scutes + back-swept spurs (Torso3/Torso2/Torso2/Torso/Back/Back), 4 shoulder rib plates + spurs (Torso3/Torso2 both sides), 4 tail scutes (Tail2/4/6/7), 12 hackle mane tufts crown→shoulders (Head/Neck3/Neck2/Neck1/Torso3; Qwen thick recurved + neck row), 7 aether crystals in 2 clusters (left shoulder Torso3/Torso2 ×4, rump Back ×3; emissive primitive `#241c4e #5b49b8 #9d86f2 #d9ccff`), 4 sabre fangs (Head; 0.36 length), 10 claws (FF.L/R, FFB.L/R; 0.18/0.15), 4 foreleg bone spurs (FrontUpperLeg.L/R), 3 raised flank scar ridges (Torso2). Palette: fur `#211d1b/#544a41/#a89a86/#cfc4ad`, rust `#6b4f3a` (mix 0.62), paw `#262220`, tailTip `#231f1d`; bone `#57493c/#84745c/#c4b291/#e8dcc0`; ivory `#c9bea3/#efe7d2`; claw `#2b2725/#8a8072`; hackle `#221f1e/#6e5c4c`; gore `#7a1f24/#3c0d11/#a8423a`; eyeGlow `#8ff0ff`.

**Dismemberment contract (`wolf_mutated.json → dismemberment`):** shrink cut bones to **0.02** on Skeleton3D; limb collapses behind stump cap welded to parent; spawn matching static limb from `wolf_mutated_limbs.glb` (6 nodes `limb_<region>`, **pivot at cut socket (0,0,0)`) at `socket_local` + physics impulse. **Godot caveat:** clips contain scale tracks (=1) for every joint, so an active AnimationPlayer overwrites a one-time bone scale — set cut scales after animation / disable scale tracks, or use separate-limb mesh. IK-paw verts collapse to IK bone origin (paw speck 0.11–0.21 m radius at old paw position) unless IK bones moved to socket or limb regions hidden by separate mesh. Caps (6, `buildCap`, `CAPS`) sit inside intact body; visible on cut; Qwen enlarged back-leg caps to 0.115/0.27/0.25 + 10-spike fur ruff to mask 0.181 m LBS collapse blob.

| Limb region | Cut bones (→0.02) | Cap / parent bone | Socket local (m) | Limb tris | Chain max collapse | IK paw speck / dist |
| :--- | :--- | :--- | :--- | ---: | ---: | :--- |
| `head` | Neck3 | Neck2 | `(0, 1.245, 0.969)` | 822 | 0.074 m | — |
| `tail` | Tail1 | Back | `(0, 1.158, -0.501)` | 618 | 0.117 m | — |
| `leg_front_l` | FrontShoulder.L, IKFrontLeg.L | Torso2 | `(0.138, 0.896, 0.585)` | 430 | 0.151 m | 0.107 m blob at `(0.203,0.134,0.650)`, 0.77 m from socket |
| `leg_front_r` | FrontShoulder.R, IKFrontLeg.R | Torso2 | `(-0.138, 0.896, 0.585)` | 426 | 0.106 m | mirrored |
| `leg_back_l` | BackShoulder.L, IKBackLeg.L | Back | `(0.133, 1.084, -0.377)` | 420 | 0.181 m | 0.211 m blob at `(0.212,0.126,-0.635)`, 0.995 m from socket |
| `leg_back_r` | BackShoulder.R, IKBackLeg.R | Back | `(-0.133, 1.084, -0.377)` | 420 | 0.181 m | mirrored |

Key rig fact: paws skin to `IKFrontLeg.L/R`, `FF.L/R`, `IKBackLeg.L/R`, `FFB.L/R` (children of armature root, animated in every pack clip) — each leg cut set must include its IK bones.

**Renders (16):** house-style wolf stills + `wolf_clip_{idle,stalk,run,howl,charge,pounce,hit,knockdown,death}_strip.png`. QA: `validate_gate` checks skeleton identity/order vs Wolf.gltf, 9 clips + durations, LOD1 keeps joints/clips, limbs 6 nodes + tri sum, proof 7 meshes grounded, 190/190. Weak: base body pack low-poly 1 962-tri faceted; LBS stretch threads inherent (weights frozen).

### 3.4 `d-creatures` — bull / stag / fox / husky × stages s1–s3

Sources (Quaternius CC0 `ultimate animal pack/*.gltf`): original skeletons/weights/pack clips kept, no retarget/remesh. Forward +Z, pivot ground between paws/hooves, region `temperate_village`. **Species skeleton joints:** bull 42, stag 38, fox 51, husky 49. **Scale applied:** bull 0.4033 (check per-stage metadata `scale_applied`). **LOD1 begin 38 m**. **Colliders: 7 box colliders every stage** (torso, hindquarters, neck/head, 4 legs; bind-pose derived). **Material:** 2 (`*_vcol` body/growth/caps + `*_glow` crystals+eyes); emissive factor per species **bull `[0.4,0.06,0.02]`, stag `[0.08,0.44,0.36]`, fox `[0.12,0.08,0.45]`, husky `[0.04,0.18,0.42]`**; render **NO `--vcol`**. Budget 15 000 tris/animal. LOD1 keeps body + emissive crystals (+ stag rigid antlers), drops scutes/caps/spurs (wolf precedent).

**Stage continuity / tri table (identical skeleton, scale S, clips across stages; growth escalates):**

| Species | Stage | LOD0 tris (body / glow / growth+caps) | LOD1 tris | Size W×H×D (m) | Bounds min → max | Mutation scheme (`mutation_stage.scheme`) |
| :--- | :---: | ---: | ---: | :--- | :--- | :--- |
| **bull** (42 j) | s1 | 3 348 (3 238 / 110 / 930) | 2 478 | 1.01×1.95×3.25 | `[-0.507,-0.022,-1.202]→[0.507,1.932,2.052]` | `touched`: 3 scutes, 3-shard crystal, 1 tail scute, 1 scar |
| | s2 | 3 866 (3 646 / 220 / 1 448) | 2 588 | 1.12×2.03×3.27 | `[-0.562,-0.022,-1.213]→[0.562,2.013,2.052]` | `marked`: 5 scutes, shoulder+rump+head crystals, rib plates, spurs, 2 scars |
| | s3 | 4 400 (4 070 / 330 / 1 982) | 2 698 | 1.18×2.25×3.28 | `[-0.591,-0.022,-1.225]→[0.591,2.227,2.052]` | `ascendant`: 7 scutes, full crystal growths, 2 rib plates/side, hock spurs, 3 scars |
| **stag** (38 j) | s1 | 4 600 (4 490 / 110 / 2 546 incl. antlers) | 3 730 | 0.95×2.64×2.58 | `[-0.476,0.005,-0.96]→[0.47,2.646,1.618]` | same s1 scheme |
| | s2 | 5 118 (4 898 / 220 / 3 064) | 3 840 | 0.95×2.64×2.58 | `[-0.476,0.005,-0.965]→[0.47,2.646,1.618]` | same s2 scheme |
| | s3 | 5 600 (5 270 / 330 / 3 546) | 3 950 | 1.00×2.64×2.60 | `[-0.476,0.005,-0.981]→[0.528,2.646,1.618]` | same s3 scheme |
| **fox** (51 j) | s1 | 2 874 (2 800 / 74 / 1 026) | 1 906 | 0.42×1.05×2.31 | `[-0.208,-0.001,-1.248]→[0.208,1.049,1.06]` | same s1 scheme |
| | s2 | 3 416 (3 232 / 184 / 1 568) | 2 016 | 0.44×1.05×2.31 | `[-0.218,-0.001,-1.248]→[0.218,1.049,1.06]` | same s2 scheme |
| | s3 | 3 974 (3 680 / 294 / 2 126) | 2 126 | 0.50×1.13×2.31 | `[-0.235,-0.001,-1.248]→[0.262,1.125,1.06]` | same s3 scheme |
| **husky** (49 j) | s1 | 2 946 (2 856 / 90 / 1 026) | 1 978 | 0.45×1.45×1.77 | `[-0.225,0.001,-0.67]→[0.225,1.451,1.097]` | same s1 scheme |
| | s2 | 3 488 (3 288 / 200 / 1 568) | 2 088 | 0.55×1.46×1.77 | `[-0.273,0.001,-0.67]→[0.273,1.458,1.097]` | same s2 scheme |
| | s3 | 4 046 (3 736 / 310 / 2 126) | 2 198 | 0.64×1.49×1.77 | `[-0.295,0.001,-0.67]→[0.345,1.496,1.097]` | same s3 scheme |

Depth constant per species (body length unchanged), width/height grow only with growths, min-y identical across stages (same feet). All 12 stages PASS after 3 fix iterations; validator **748/748** (12 stages), verify-glb **48/48**. Limbs GLB tris per stage (validator report): bull 2655/2745/2873, stag 3879/3969/4045, fox 2225/2323/2459, husky 2193/2291/2427 (6 nodes each); dismembered proof tris: bull 3828/4346/4880, stag 5080/5598/6080, fox 3354/3896/4454, husky 3426/3968/4526 (7 meshes each).

**Clips (9 embedded per stage, API names identical to wolf):** `idle` (pack Idle, 3.333 s loop), `run` (Gallop, loop), `pounce` (Gallop_Jump one-shot), `hit` (Idle_HitReact1), `death` (Death), `stalk` (derived Walk + lowered head/crouch/low tail), `charge` (bull: reused `Attack_Headbutt` 1.033 s loop; stag: reused `Attack_Headbutt` 0.8 s loop "antler charge"; fox/husky: derived Gallop head low/forward 0.567 s loop), `howl` (authored 3.2 s), `knockdown` (authored from Death ×1.45, 1.6 s). Durations vary slightly by species (e.g. bull run 0.6, pounce 1.467, hit 0.667, death 1.0; stag run 0.533, pounce 1.4, hit 0.467, death 1.1; fox/husky run 0.567, pounce 0.933, hit 0.667, death 1.067). Metadata has per-clip `source/kind/loop/duration/keys`.

**Mutation themes & crystals (species aether identity):**
- **Bull** — ember-orange crystal ramp `#3a1408/#7a2c0c/#a84410/#c85a18`, emissive `[0.4,0.06,0.02]`; fur `#2b1d16/#4c3324/#7d5b40/#a98d70`, accent `#6b2c1c`; 3-tone coat, dorsal saddle/belly band; crystals on shoulder cluster + rump + head crown.
- **Stag** — teal crystal `#0c342e/#1b8672/#3fbfa4/#63dcc0`, emissive `[0.08,0.44,0.36]`; fur `#2f2219/#573e2c/#8f7152/#c4ad8b`, accent `#6e4a2a`; **pack `Stag_Horns` rigid node welded to Head at 70% scale** (full rack exceeded 3.2 m envelope), graded horn colour, travels with head limb, survives LOD1 (fix: builder now loads second mesh node — previously hornless).
- **Fox** — violet crystal `#221a4a/#3a2c86/#4636a0/#5b49b8`, emissive `[0.12,0.08,0.45]`; fur `#3a1f14/#9c461b/#db883c/#efdcc0`, accent `#c85a1e`; hackles/crown on canines, shoulder cluster on Torso3 crest.
- **Husky** — ice-blue crystal `#0f3348/#16608a/#1c78a2/#2a90c0`, emissive `[0.04,0.18,0.42]`; fur `#262b31/#565e67/#b4bcc3/#e4e5e4`, accent `#3a424c`; slate/white mask coat.
- Shared gore `#8a2228/#4a1114`, rim `#a8423a`; growth anchors body-surface derived (`topYIn`/`boxOf` per bone) so flush at rest and at clip extremes; crystal colour per species identity; stump caps graded wound (clotted centre → gore → torn rim), ≈4 cm discs nudged into body mass, v3 hidden in intact body, cover socket on dismembered.

**Dismemberment (per stage metadata `dismemberment`):** `shrink_scale 0.02`, same method/Godot caveat as wolf; per stage `<id>_limbs.glb` (6 static limbs) + `<id>_dismembered.glb` (proof). Limbs: `head` (Neck3, parent Neck2), `tail` (Tail1, parent Back), `leg_front_l/r` (FrontShoulder.L/R + IKFrontLeg.L/R, parent Torso2), `leg_back_l/r` (BackShoulder.L/R + IKBackLeg.L/R, parent Back). S3 socket examples (metres, stage-specific): bull head `(0,1.433,1.251)`, tail `(0,1.604,-0.925)`, front leg `(±0.167,1.022,0.777)`, back leg `(±0.097,1.275,-0.786)`, cap radii ~0.041–0.055 m legs, max chain collapse 0.367 m front legs / 0.496 m back legs (IK speck up to 0.339 m, 0.267 m); stag head `(0,1.78,1.037)` 2 490 tris incl. antlers, tail `(0,1.465,-0.702)`, front `(±0.115,1.126,0.601)`, back `(±0.103,1.402,-0.528)`; fox head `(0,0.788,0.613)`, tail `(0,0.764,-0.347)`, front `(±0.088,0.567,0.37)`, back `(±0.084,0.686,-0.238)`; husky head `(0,1.097,0.747)`, tail `(0,0.82,-0.368)`, front `(±0.088,0.637,0.446)`, back `(±0.112,0.761,-0.279)`. Runtime should spawn the static limb immediately on cut (LBS stretch threads at partially-blended verts up to 0.37–0.50 m bull inherent — weights frozen).

**Renders (144):** per stage `renders/<id>_quad.png` (LOD0), `_lod1_quad.png`, `_dismembered_quad.png`, and 9 `_clip_<clip>_strip.png` (5 side frames each) — all native materials NO `--vcol`. All 144 inspected PASS.

**QA / remaining weaknesses:** 3 fix iterations used (cap sizes/anchors, antler weld, crystal saturation/emissive trims, LOD1 glow kept, coat contrast, dorsal stripe). Residual (documented, not fixed): LBS stretch threads on dismember; canine `stalk` retains pack Walk raised-tail carriage (fox/husky; head/crouch deltas applied, tail pack-authored); bull coat compresses at distance under studio key; cap collapse speck in extreme poses; stag antlers scaled 70% to keep 3.2 m envelope. No audio/visual tags embedded (animation clips only; no event tags in metadata).

---

## 4. E1 — Dwarves (`e1-dwarves`, branch `pass1/e1-dwarves`)

### 4.1 Overview & tooling

Six NPC looks sharing one warped 65-joint Quaternius UAL rig and 12 embedded UAL clips; CC0 sources only (Universal Base Characters + Modular Character Outfits – Fantasy; UAL1/UAL2). Kevin Iglesias Dwarf FBX set audited and **NOT used** (FBX 7.7, proprietary ~16-bone rig, no UAL names, no converter; lacks mine/carry/cower/cheer/repair).

| Item | Path |
| :--- | :--- |
| Builder / lib / validator | `assets/tools/asset-pipeline/pairs/e1-dwarves/` — `build_dwarves.mjs` (all / `--only miner\|smith\|elder\|guard\|farmer\|matron`), `lib_dwarves.mjs` (warp `makeWarp`, warped rig `makeDwarfRig`, `writeDwarfCharacter`, loadWarped, clothPaint/hairPaint/skinPaint/eyePaint), `validate_dwarves.mjs`, `render_dwarves.mjs`, `probe.mjs`, `probe2.mjs`, `probe_pose.mjs` (ground-contact audit), `probe_shards.mjs` (stray-shard audit) |
| Godot deliverables | `aether/assets/models/pairs/e1-dwarves/<id>/` — `<id>_lod0/1/2.glb` + `.import`, `<id>.tscn`, `<id>.json`, `<id>_validation.json` |
| Layer-1 mirrors | `assets/models/pairs/e1-dwarves/<id>/` — `raw.glb`, `opt.glb`, `dwarf_rig.glb`, `*_lod0/1/2.glb`, `.json`, `.tscn` |
| Docs | `pairs/e1-dwarves/` `decision.md`, `HANDOFF.md`, `QWEN_NOTES.md`, `log.md`; root `PICKUP.md`, `deepseek.md`, `qwen.md` (never commit reference files) |
| Renders | `assets/tools/asset-pipeline/pairs/e1-dwarves/renders/` — **84 PNGs** = 6 looks × (`dwarf_<look>_quad.png`, `dwarf_<look>_lod2_quad.png`, 12 × `dwarf_<look>_clip_<clip>_strip.png`), all `--vcol` |
| Commands | `node .../build_dwarves.mjs [--only <look>]` → `godot --headless --path aether --import` → `node .../validate_dwarves.mjs` (522/522) → `node assets/tools/asset-pipeline/verify-glb.mjs --profile vcol aether/assets/models/pairs/e1-dwarves` (18/18) → `node .../render_dwarves.mjs all [--looks a,b] [--only clip]` |

**Rig/tech:** all **65** stock UAL joint names/hierarchy/rest rotations kept; spatial warp `W(p)` (monotone-cubic vertical map `legY/torsoY/headY`, width/depth stations `sx/sz`, belly bump, hunch, arm shortening/thickening beyond |x|=0.21); skin weights unchanged; mesh warped pointwise (positions+normals) to match warped rig; clips: rotations verbatim, translation channels re-based to warped rest via warp Jacobian (`J_W`) so stock humanoid clips play directly and through `CreatureAnims`; scale=1 channels dropped. T-pose rest, pivot ground between feet, facing +Z. **LODs:** raw 16.5–19.3k → one `gltfpack -noq -kn -km -si r` to ~11.3k (LOD0 ≤12 000 budget), then `lod.mjs --ratios 1.0,0.62,0.25`; every LOD keeps **12 clips, 65 joints, COLOR_0, 1 material, roughness 0.8, metallic 0**. LOD1 begin **22 m**, LOD2 begin **45 m** (scene `visibility_range_end` 45 on LOD1). **Material:** one `<Look>_VertexColor` white PBR vcol material (verify 18/18). **Gameplay collider:** capsule not embedded — radius 0.36 m, height 1.25–1.36 m per look (gameplay CharacterBody3D). **Region tag:** `dwarf_village`. Footprint metadata width ≈1.73–1.88 m (T-pose arms), depth 0.44–0.51 m.

### 4.2 Six looks — numbers, palettes, identities, attachments

Current metadata (post Qwen round-2 build in HEAD `a7b93d7`):

| Look (`asset_id`, display, role) | Height m | Shoulder w. m | Footprint W×D m | LOD0 / LOD1 / LOD2 tris | Raw tris → ratio | Bounds LOD0 min → max | Capsule r / h | Sources (body · outfit · hair) |
| :--- | ---: | ---: | :--- | ---: | ---: | :--- | :--- | :--- |
| `dwarf_miner` — Dwarf Miner, `miner` (M) | 1.424 | 0.680 | 1.878 × 0.462 | **11 300 / 7 004 / 4 015** | 19 086 → 0.5921 | `[-0.939,0,-0.234]→[0.939,1.424,0.228]` | 0.36 / 1.32 | Male body · Peasant Body/Legs/Feet · Hair_Beard + Hair_Buzzed |
| `dwarf_smith` — Dwarf Smith, `smith` (M) | 1.365 | 0.707 | 1.832 × 0.502 | **11 294 / 7 001 / 3 868** | 16 506 → 0.6846 | `[-0.916,0,-0.269]→[0.916,1.365,0.233]` | 0.36 / 1.26 | Male body (head only) · Ranger Body/Arms + Peasant Legs/Feet · Beard + Buzzed |
| `dwarf_elder` — Dwarf Elder, `elder` (M) | 1.351 | 0.664 | 1.830 × 0.512 | **11 295 / 7 002 / 4 033** | 20 378 → 0.5545 | `[-0.915,0,-0.258]→[0.915,1.351,0.254]` | 0.36 / 1.25 | Male body · Ranger Head_Hood/Body/Legs + Peasant Feet · Beard |
| `dwarf_guard` — Dwarf Guard, `guard` (M) | 1.465 | 0.691 | 1.816 × 0.493 | **11 297 / 7 004 / 4 374** | 18 317 → 0.6169 | `[-0.908,0,-0.262]→[0.908,1.465,0.231]` | 0.36 / 1.36 | Male body (head only) · Ranger Body/Arms/Legs + Peasant Feet · Beard + SimpleParted |
| `dwarf_farmer` — Dwarf Farmer, `farmer` (F) | 1.410 | 0.668 | 1.840 × 0.441 | **11 298 / 7 003 / 3 312** | 19 296 → 0.5856 | `[-0.921,0,-0.195]→[0.919,1.410,0.246]` | 0.36 / 1.31 | Female body · Female Peasant Body/Legs/Feet · Beard + BuzzedFemale |
| `dwarf_matron` — Dwarf Matron, `matron` (F) | 1.440 | 0.672 | 1.734 × 0.470 | **11 298 / 7 004 / 3 816** | 17 072 → 0.6619 | `[-0.867,0,-0.243]→[0.867,1.440,0.227]` | 0.36 / 1.34 | Female body (head only) · Female Ranger Body/Arms/Legs + Female Peasant Feet · Beard + BuzzedFemale |

**Palettes (`PALETTES` authored hex; skin RGB multiplier):**

| Look | Palette (key hexes) | Identity / silhouette |
| :--- | :--- | :--- |
| `miner` | skin `[1.0,0.95,0.88]`, tunic `#9a5a2a` (de-bleached round 2: clothPaint k 5.2→3.0, base 0.44→0.34), pants `#4a3a2c`, boot `#3a2a1c`, leather `#2e2218`, brass `#c8963c`, iron `#565b63`, glow `#ffb347`, hot `#ffe2a8`, beard `#b4642c` (copper), cap `#5c5a52`, eyes `#3a5a8a` | Ochre tunic, hard cap + headlamp, copper beard; warm browns + brass |
| `smith` | skin `[0.92,0.84,0.76]`, apron `#5a3d26`, leather `#3a2c20`, pants `#2e2c2c`, boot `#2c221a`, glove `#6a4a30`, iron `#4c5158`, steel `#7c838c`, brass `#c8963c`, ember `#ff7a2a`, hot `#ffd9a0`, beard `#3a2f2b`, eyes `#4a3a2a` | Very dark leather/burnished smith; leather apron, brass goggles, iron pauldron, ember accents (palette lifted in round 2 — watch mudiness) |
| `elder` | skin `[0.98,0.93,0.88]`, robe `#3b4660`, pants `#2e3444`, boot `#3a2e22`, shawl `#8a7454`, beard `#d2d0c8`, wood `#7a5a36`, brass `#b99048`, gem `#6ad0e8`, eyes `#5a7a9a` | Slate-blue robe + shawl mantle, silver beard + long beard cone (0.34 m) with 2 brass rings, gem clasp, head trim ring, left capelet (shawl reshaped to sloped-hem drape) |
| `guard` | skin `[1.0,0.94,0.86]`, tunic `#34506e`, pants `#3a3f48`, boot `#2e2a28`, glove `#5a4a3a`, steel `#8a93a0`, steelD `#5c6470`, brass `#c8963c`, beard `#6b4526`, plume `#a83a2c`, eyes `#3a5a8a` | Steel-blue tunic, skull helm + nasal + red crest, twin 3-layer pauldrons, breastplate + lower/back plate, tassets + knee cops |
| `farmer` | skin `[1.0,0.96,0.9]`, tunic `#6b8a3a`, pants `#8a7a4a`, boot `#4a3626`, apron `#c9b98a`, straw `#d9b85a`, strawD `#b08e3a`, ribbon `#b04a3a`, beard `#a8642e` (auburn), eyes `#4a7a4a` | Olive tunic, wide-brim straw hat + ribbon, apron front (waist+chest, halter straps + hem band), neck kerchief/ribbon, belt + seed pouch, straw back shawl |
| `matron` | skin `[0.99,0.94,0.88]`, robe `#6e2f44`, glove `#4a2636`, pants `#4a2636`, boot `#3a2a22`, shawl `#c9a14a`, apron `#d8cfc0`, gold `#d8b04c`, gem `#46c8d8`, beard `#d8d4ca`, eyes `#5a5a8a` | Plum robe, gold circlet + brow gem, two gold beard rings, shawl collar + cream front panel, gold brooch, apron panels, wide gold belt + gem buckle + satchel |

**Attachment pieces (`BOLTS.*` + decision table, current round-2 state):**
- `miner`: hard cap crown + brim + brow band; forehead brass/iron lamp with glow lens; belt + buckle; 2 hip pouches; leather+iron left shoulder guard; knee patches (bolt mirror scoped to knee patches only).
- `smith`: two-piece leather apron bib + shoulder straps; belt + buckle + pouch; forehead strap + 2 brass goggles (lowered to brow round 2); layered iron/steel left pauldron; lathe glove cuffs on both forearms.
- `elder`: lathe long beard cone with 2 brass rings (braid grooves added round 2); shawl mantle ring + front panel (reshaped to sloped-hem drape); gem clasp (brass + cyan gem); head trim ring; belt + buckle + pouch; left capelet.
- `guard`: steel skull helm + brass brow band + nasal bar + red crest (crest moved to crown ridge round 2); 3-layer pauldrons mirrored; front breastplate + brass crest + lower plate + back plate; belt + buckle; thigh tassets + knee cops mirrored; shoulder wraps re-skinned to **upperarm** (pauldron shards were floating at head height in idle — round-2 fix).
- `farmer`: wide-brim straw hat with ribbon; neck kerchief; apron front waist+chest panels with halter straps + hem band; belt + seed pouch; straw back shawl (draped hem).
- `matron`: gold circlet + brow gem; two gold beard rings; shawl collar + cream front panel (draped); gold brooch with gem; apron panels; wide gold belt + gem buckle + satchel.

### 4.3 Clips (12 per look, all reused UAL, embedded in every LOD)

| Clip | UAL library / clip | Loop | Duration | Fallback name (`creature_anims_fallback`) |
| :--- | :--- | :--- | ---: | :--- |
| `idle` | UAL1 `Idle_Loop` | yes | 2.5 s | Idle |
| `walk` | UAL1 `Walk_Loop` | yes | 1.333 s | Walk |
| `run` | UAL1 `Jog_Fwd_Loop` | yes | 0.933 s | — |
| `mine` | UAL2 `TreeChopping_Loop` | yes | 0.967 s | Mine |
| `carry` | UAL2 `Walk_Carry_Loop` | yes | 2.0 s | Carry |
| `cower` | UAL1 `Crouch_Idle_Loop` | yes | 2.933 s | Cower |
| `cheer` | UAL2 `Yes` | no | 2.5 s | Cheer |
| `repair` | UAL1 `Fixing_Kneeling` | no | 5.2 s | Repair |
| `talk` | UAL1 `Idle_Talking_Loop` | yes | 2.933 s | — |
| `attack` | UAL2 `Sword_Regular_A` | no | 0.433 s | — |
| `hit` | UAL1 `Hit_Chest` | no | 0.333 s | — |
| `death` | UAL1 `Death01` | no | 2.4 s | — |

Metadata also lists `creature_anims_fallback` map (Idle → Idle_Loop, Walk → Walk_Loop, Mine → TreeChopping_Loop, Carry → Walk_Carry_Loop, Cower → Crouch_Idle_Loop, Cheer → Yes, Repair → Fixing_Kneeling). Ground contact fixed via `CLIP_LIFT` pose-delta pelvis lifts (idle −5 cm, walk −15, run −21, carry −16, attack −19, cower −35, repair −32, death −32 before fix → after: idle −0.4 cm, cower −2, walk/run/carry/attack ≤ −8 worst stride, repair/death ≤ −7). Clips also check `translation proportionality` (non-death ≤0.55 m, death ≤1.20 m).

### 4.4 Validation, audit findings & fix status

- **Validator `validate_dwarves.mjs` → 522/522 PASS** (87 checks/look: files+`.import`+`.tscn`+JSON, vcol GLB contract, LOD0 ≤12 000, 1 material, roughness 0.68–0.85, metallic 0, 1 skin, exactly 65 stock UAL joint names, valid weights, warped rig facts pelvis y 0.52–0.76/Head y 1.05–1.32/upperarm_x >0.215/arm length <0.52, ground pivot |min y| ≤0.04, height 1.25–1.52 m, 12 clips with rotation tracks + durations, 7 required clips, translation proportionality, LOD order lod0 > lod1 ≥ lod2, scene refs + visibility ranges + root name, metadata consistency). `verify-glb --profile vcol` **18/18 PASS**; `render_dwarves` PNGs verify-png VALID.
- **Audit fixes already in HEAD (Qwen rounds 1–2):** mirror(0) whole-bolt duplication fixed (miner/guard ~1.5–2k hidden bolt tris removed, scoped mirrors); ground-contact pose lifts (`CLIP_LIFT`); **floating pauldrons** — clavicle-skinned shoulder wraps moved to upperarm; **miner identity** — tunic de-bleached (k 5.2→3.0, base 0.44→0.34), goggle/crest/beard/apron detailing; **guard** — crest moved to crown ridge, face room clearer, breastplate/plastron kept; **smith** — goggles lowered to brow, palette check; **matron** — shawls reshaped to sloped-hem drapes, apron/bodice panels; elder beard braid grooves; farmer apron halter straps + hem band; LOD ratios 1.0/0.62/0.25; guard LOD2 4 374 (previously 6 570 floor in old doc — current metadata 4 374).
- **Fix pass in progress at snapshot (uncommitted working tree):** `probe_pose.mjs` quaternion→matrix bugfix (`1 - 2(x² + z²)`), `probe_shards.mjs` slerp sampling + matrix fix, and regenerated `dwarf_{elder,guard,miner,smith}_{quad,lod2_quad}.png` (20:53–20:54); `build_dwarves.mjs` unchanged since HEAD (`a7b93d7` round-2 build; 522/522 generated 20:47). **Re-check git log / `git status` in `e1-dwarves` before merging; inspect the newly rendered quads and commit per look.** Round-2 worker died on quota before final inspection/log (`log.md` still only records the DeepSeek backbone pass; `QWEN_NOTES.md` ends at "Pending").
- **Known weaknesses to watch:** LOD2 guard/elder silhouettes at 60 m; LOD2 loses pack texture softness (flat vcol) — silhouettes rely on hats/pauldrons/circlet; smith palette can read muddy under studio key; elder shawl/beard read; matron collar/bodice; raw 17–21k → 11.3k simplification softens fingers/faces; idle viewer AABB dips slightly (feet grounded in T-pose/rest, pivot min y = 0). No sound/audio tags; no LOD0 >12k.

---

## 5. Cross-worktree notes (merge order, fixes, registration, runtime data)

### 5.1 Branch merge order & dependencies
1. **`gate/house-wolf` BEFORE `pass2/f1-world-a`.** `village_dwarf.tscn` and `village_dwarf.json` reference `res://assets/models/pairs/gate/house_01/house_01_{intact,damaged,destroyed}.tscn` and their GLBs; f1 carries no copies. Gate's current dirty metadata fix (null `triangles_lod1`) must be resolved by rebuilding + `validate_gate.mjs` 190/190 before the village's house_01 tri counts and footprints are re-verified.
2. **`pass2/f2-world-b` before any F3 branches** (sky/water worktrees `f3-sky`, `f3-water` sit on f2 lineage / depend on its world contracts and `world_vcol`/`world_glow` material + region-tag conventions). No f2 edits to gate/f1/world scripts; its 11 Wave-1 + 7 Wave-2 ids + `icons/` + `boss_portraits/` are self-contained under `aether/assets/models/pairs/f2-world-b/`.
3. **`pass1/e1-dwarves`** is independent of gate/f1/f2 asset bytes (uses UAL1/UAL2 + Quaternius character sources); its 6 looks + metadata are self-contained. Merge after its round-2 render inspection/commit.
4. Never commit untracked `deepseek.md`/`qwen.md` from any worktree root; stage by path.

### 5.2 Remaining fixes / watches
- **gate:** finish uncommitted `build_house_01.mjs` destroyed-state rubric → rebuild both mirrors → `godot --headless --path aether --import` → `validate_gate.mjs` 190/190 → re-render destroyed quad/iso → commit. (Uncommitted `house_01.json` currently has `triangles_lod1: null` → validator would fail metadata-vs-GLB check at line 87 of `validate_gate.mjs`.) Creatures are committed PASS (748/748, 48/48). Known accepted: LBS stretch threads; bull coat at distance; canine raised tail in `stalk`; stag 70% antler rack.
- **e1-dwarves:** inspect regenerated miner/smith/guard/elder quads + LOD2 quads; commit round-2 renders + probe fixes; update `log.md`/`QWEN_NOTES.md`/`PICKUP.md` per look; confirm 522/522 + 18/18 after any rebuild; ultimately commit remaining render changes and tree clean.
- **f1-world-a:** clean; optional polish noted (bell-cote boxy; rebuilt LOD1 coarse; glow clipping under studio key). Re-validate village after gate house_01 destroyed metadata settles. `VILLAGE_LAYOUTS.md` lives at three mirrored paths — keep them in sync if editing.
- **f2-world-b:** clean; accepted weaknesses per asset list; boss portraits still `placeholder: true` (procedural art; no painted/ascended variants); `well` on f2 has region `temperate_village` (do not confuse with f1 `prop_well` `DWARF_VILLAGE`); lair metadata omits `glow_emissive_factor` (world_glow default `[1,0.62,0.28]`).

### 5.3 Validator commands (run per worktree; Godot import first if GLBs changed)
```powershell
# f1-world-a
node assets/tools/asset-pipeline/pairs/f1-world-a/validate_f1.mjs                     # 259/259
node assets/tools/asset-pipeline/verify-glb.mjs --profile vcol aether/assets/models/pairs/f1-world-a   # 26/26
# f2-world-b
node assets/tools/asset-pipeline/pairs/f2-world-b/validate_world.mjs                  # 707/707
node assets/tools/asset-pipeline/verify-glb.mjs --profile vcol aether/assets/models/pairs/f2-world-b   # 36/36
# gate
node assets/tools/asset-pipeline/gate/validate_gate.mjs                               # 190/190
node assets/tools/asset-pipeline/pairs/d-creatures/validate_creatures.mjs             # 748/748
node assets/tools/asset-pipeline/verify-glb.mjs --profile vcol aether/assets/models/pairs/gate         # 12/12
node assets/tools/asset-pipeline/verify-glb.mjs --profile vcol aether/assets/models/pairs/d-creatures  # 48/48
# e1-dwarves
node assets/tools/asset-pipeline/pairs/e1-dwarves/validate_dwarves.mjs                # 522/522
node assets/tools/asset-pipeline/verify-glb.mjs --profile vcol aether/assets/models/pairs/e1-dwarves   # 18/18
```
Rebuild all: run each pair's builders from worktree root, `godot --headless --path aether --import` once, then validators; renders via `tools/viewer.tscn` (`--vcol` per asset contract above).

### 5.4 Catalog / warmup / gameplay registration needs (shared files deliberately untouched by these pairs)
- **`aether/data/asset_catalog.json` (or equivalent catalog):** register all f2 ids (`lair_easy`, `lair_hard`, `lair_deadly`, `lm_sunlit_wilds`, `lm_basalt_canyons`, `lm_crystal_highlands`, `lm_ash_rift`, `waypoint_light_pillar`, `bridge_stone_arch`, `bridge_timber_rope`, `well`, + Wave 2 `rock_arch`, `giant_roots`, `crystal_field`, `campsite`, `beast_nest`, `bone_pile`, `dwarf_workbench`) at `res://assets/models/pairs/f2-world-b/<id>/<id>.tscn`; all f1 ids at `res://assets/models/pairs/f1-world-a/<id>/<suffix>.tscn` + `village_dwarf/village_dwarf.tscn`; gate `house_01_<state>.tscn` + `wolf_mutated.tscn`; 12 d-creature `<id>.tscn` (species × stage); 6 `dwarf_<look>.tscn`.
- **`aether/scripts/core/warmup.gd`:** add every open-world placed scene (f1 shrine/props/outposts/church/village; f2 lairs/landmarks/waypoint/bridges/well/Wave-2 objects; gate house_01 states/wolf; d-creatures stages; e1 dwarf looks) so no scene load occurs during play (hitch rule ≤ ~80 ms). Library/skinned GLBs (wolf/creatures/dwarves) go through `AssetResolver` / `CreatureAnims` (65-joint dwarf rig keeps stock UAL bone names; wolf/creatures have 42/38/51/49-joint rigs with embedded clips and 38 m LOD1).
- **UI/2D:** copy/lookup `icons/icons.json` (6 map icons) and `boss_portraits/boss_portraits.json` (3 cards) into minimap/map/boss UI; PNG emblems 512×512 font-free, SVG cards labelled.
- **World placement data:** use per-asset `region_tag` (`SUNLIT_WILDS`/`BASALT_CANYONS`/`CRYSTAL_HIGHLANDS`/`ASH_RIFT`/`any`/`temperate_village`; `DWARF_VILLAGE`/`FRONTIER_OUTPOST` are site tags inside rings), `footprint`/`clearance` and `colliders` metadata; lairs map to `boss_slot` (`lair_easy → HIVE_LORD`, `lair_hard → ASHEN_COLOSSUS`, `lair_deadly → RIFT_ARCHON`); lair/landmark `gate_direction` +Z and regions match `game_config.json → world.biome_rings` ids.
- **Dwarf NPC spawning:** `e1-dwarves` looks are NPC/villager bodies with `region_tag dwarf_village`, roles miner/smith/elder/guard/farmer/matron, 12 embedded clip names (use metadata `clips` + `creature_anims_fallback`); spawn counts per the 8-layout plan (E: 8–12 villagers around green; 4–6 per outer layout). `CreatureAnims.attach` can use the 65-joint rig directly; LOD switches 22/45 m.
- **Runtime transition data map:**
  - **Outposts (f1):** swap `broken` ↔ `rebuilt` scenes in place; same pivot/colliders/LOD1 45 m; trigger at story/VFX coordinates in §1.3 (fire/roof-hole anchors).
  - **House_01 (gate):** states `under_construction → intact → damaged → destroyed`; same pivot/footprint envelope; collider sets differ (6/5/6/4) and are embedded per state scene; VFX anchors: breach `(2.15,1.70,-2.0)`, roof hole `(1.25,5.52,-2.05)`, chimney scorch `(-1.15,1.5,-1.6)`, door ground `(0.72,0.34,3.55)`.
  - **Creatures (gate):** stage escalation s1→s2→s3 uses same skeleton/scale/clips (swap `<id>_s1/s2/s3.tscn`); wolf + creatures cut table in metadata `dismemberment.limbs` (`cut_bones`, `cap_bone`, `socket_local`, `limbs_glb`, `proof_glb`), shrink 0.02, spawn static limb at socket; emissive factors per species; LOD1 38 m.
  - **Village (f1):** `village_dwarf.json` drives instance placement (pos/rotY, door_clearance), swap plots A/B/C, 60 collider boxes; `village_dwarf.tscn` is ready-to-instance; regions/roads/green/perimeter rules preserved. Baked proof GLBs not for gameplay.
  - **f2:** static placeables/landmarks/lairs/bridges/well/pillar + Wave-2 objects; colliders + walkable bridge deck steps in `.tscn`; glow via `world_glow` material (emissiveFactor per asset; engines may add halo to waypoint beam/boss cards).
- **2D/manifest registration:** icons/portraits not in `asset_catalog.json` (only GLB assets) but must be added to UI Guide/map lookup and imported as Godot textures (`.import` present in worktrees; re-import after merge).

### 5.5 Uncertainties / doc drift to re-verify live
- All `gate` and `e1-dwarves` HEADs/working trees may advance after 20:55 WIB (fix passes active). Re-check `git -C <wt> log -1` and `git status --short` before merging; gate `house_01.json` dirty state must be regenerated, not taken literally.
- f1 `log.md`/`decision.md`/earlier QWEN notes quote older tri counts for broken outposts (watchpost 3 436/584 etc.) and old rebuilt LOD1 numbers; metadata/GLB values in §1.3/§1.2 were read directly from the committed JSON and supersede them. Village `house_01 destroyed` LOD1 is 3 099 in f1 tri accounting vs 2 999 in gate's validation report (likely resolved by the gate fix pass; total budget remains compliant either way).
- f2 `decision.md` §2 and pre-W4 log rows quote pre-polish tris (lair_hard 11 438, lair_deadly 9 819, lm_sunlit 4 859, etc.); current metadata values in §2.2 are authoritative (verified 707/707). Lair glow factor `[1.0,0.62,0.28]` is inferred from `lib_world.mjs` `MAT_GLOW` default (not written to lair JSON metadata).
- `e1-dwarves` `QWEN_NOTES.md`/`log.md`/`HANDOFF.md` are stale relative to metadata (they show pre-round-2 LOD2 counts e.g. guard 6 570, miner 11 288); §4.2 uses current JSON values. Round-2 inspection verdicts for the regenerated uncommitted renders were not yet recorded at snapshot.
- `gate` `validation_report.json` house LOD1 tris (3313/6460/8092/2999) predate the uncommitted `house_01.json` null edit; treat committed HEAD numbers as last-green, but do not merge until the builder regenerates both metadata mirrors and validator passes 190/190.
- f1/f2/e1/gate `HANDOFF.md` files contain earlier baseline plans (e.g. f1 "FOR THE AFTERNOON PASS" now built; f2 "wave 1 only"; e1 Kevin Iglesias audit) — superseded by `QWEN_NOTES.md`/`decision.md`/log/validation where they conflict.

*End 04_WORLD_AND_CHARACTERS.md*
