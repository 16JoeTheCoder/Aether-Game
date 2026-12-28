# 03 — Faith & Defence (Pair C: `c1-faith-a` + `c2-defence`)

Complete asset reference for the Faith & Defence pair — every placeable asset built in worktrees `c1-faith-a` and `c2-defence`. All numbers below were extracted from the real worktree files (metadata JSON, `validation_report.json`, `COLLAPSE_STORY.md`, `QWEN_NOTES.md`, `decision.md`, `log.md`, builders, validator sources) on **2026-12-28 13:53 UTC**.

## Snapshot

| Worktree | Branch | HEAD | Tracked state | Pair folder | Assets in scope |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `/home/main/Documents/Aether-Game-worktrees/c1-faith-a` | `pass1/c1-faith-a` | `4932151` — *c1-faith-a: ruined_castle (Wave 2 landmark ruin, 29722/396 tris, 8 colliders, ragged tower + gatehouse arch, 3 renders) + validator 676/676 + docs* | clean (only untracked reference `deepseek.md`, `qwen.md`) | `assets/tools/asset-pipeline/pairs/c1-faith-a/` | Wave 1: `church`, `chapel`, `bell_tower`; Wave 2: `crypt`, `graveyard`, `ruined_castle` |
| `/home/main/Documents/Aether-Game-worktrees/c2-defence` | `pass2/c2-defence` | `16c0b95` — *c2-defence: barricades (stakes/cheval/cart) built full 4-state LOD0/LOD1 pass, validator specs 769/769 PASS, 24 renders, collapse notes + PICKUP* | clean (only untracked reference `deepseek.md`, `qwen.md`) | `assets/tools/asset-pipeline/pairs/c2-defence/` | Wave 1: `watchtower`, `wall_straight`, `wall_corner`, `gate_house`, `gate_leaf`; Wave 1 deferred: `barricade_stakes`, `barricade_cheval`, `barricade_cart` |

**Conventions (all assets):** metres, `+Y` up, `+Z` = front/door/gate side (all c2 wall/gate assets and all c1 buildings). One shared white PBR **vertex-colour** material per state (`roughnessFactor 0.8`, `metallicFactor 0`, white `baseColorFactor`, zero textures, one mesh / one primitive / one node). Every state is a **swap-in-place** GLB sharing the same pivot and ground plane (`min y = 0`). Authored far LOD (`LOD1`) packed with `gltfpack -noq -kn -km -si 1.0`. `region_tag` is `"temperate_village"` on every c1 and c2 asset. Clips: none (all static buildings / props).

---

# PART A — `c1-faith-a` (Faith: churches, crypt, graveyard, ruin)

## A.0 Shared pipeline, files, commands, pass counts

### Tooling files (`<wt>/assets/tools/asset-pipeline/pairs/c1-faith-a/`)

| File | Lines | Role |
| :--- | ---: | :--- |
| `lib_gate.mjs` | 474 | Copy of gate lib (GLB/gltfpack/mesh helpers, roots changed for pair `c1-faith-a`) |
| `lib_megakit.mjs` | 134 | Copy of gate MegaKit loader (`addKit`, `kitTris`, `placement`; read-only pack) |
| `lib_faith.mjs` | 1030 | Wave 1 shared library: palette `P`, `STAINED`, `faithKitColor()`, `scorchAt`, `addStone`, `addRubblePile`, `addAtticShade`, `addWeatherStreaks`, `addSpire`, `addSpireBreakFaces`, `addBelfry`, `addBell`, `addCross`, `addMasonryCourse`, `addMasonryTower`, `addStringCourse`, `addButtress`, `addLancet`, `addCandle`, `addPew`, `addAltar`, `addBanner`, `addLadder`, `addScaffoldX/Z`, `addSiteStacks`, `addRectPlinth`, `addRuinWall`, `addSlateHeap`, `addSlabRoof`, `addTowerTop`, `tscnStr`, pipeline `runBuilding` |
| `lib_wave2.mjs` | 528 | Wave 2 helpers (imports `lib_faith` unchanged): `emitSingle`, `writeMeta`, `sootAt`, `pickMasonry`, `mBlock`, `addGablePrism`, `addGableBlocks`, `addUrn`, `addUrnShards`, `addBollard`, `addIronLantern`, `addLanternPedestal`, `addGateLeaf`, `addSlateGableRoof`, `addLowStoneWall`, `addDeadTree`, `addGrassTuft`, `addGraveMound`, `lodBox` |
| `build_church.mjs` | 711 | Church builder (`--no-lod`, `--stats`) |
| `build_chapel.mjs` | 478 | Chapel builder |
| `build_bell_tower.mjs` | 379 | Bell-tower builder |
| `build_crypt.mjs` | 704 | Crypt builder (4 states) |
| `build_graveyard.mjs` | 301 | Graveyard builder (`emitSingle`) |
| `build_ruined_castle.mjs` | 446 | Ruined-castle builder (`emitSingle`) |
| `validate_faith.mjs` | 390 | Validator; writes `validation_report.json` + `<asset>_validation.json` (tool folder, layer-1, Godot folders) |
| Docs | — | `COLLAPSE_STORY.md` (159 lines, §§1–7), `QWEN_NOTES.md`, `decision.md` (§§1–10), `log.md` (§§1–8), `PICKUP.md`, `HANDOFF.md` |
| `renders/` | 38 PNGs | See A.0 renders |

### Palette / style (lib_faith.mjs `P`)

- **Slate (blue-grey):** `slate #1f2c3c`, `slateDark #101923`, `slateLight #324459`, `slateMoss #2d4034`; kit `MI_RoundTiles` roof hue is **ignored** and regraded per tile (3-tone, streaks, occasional dark/moss tiles).
- **Masonry:** 5-tone stone `#7e786a / #69645a / #8c8576 / #716b60 / #56524a`, `stoneLight #9d9687`, `stoneMoss #586347`, `stoneDark #423e38`, **dark mortar `#26231e`** with a dark mortar backing core in `addMasonryTower`; per-block hue/value spread, split-face chance, lime/soot weather streaks (`addWeatherStreaks`).
- **Timber:** `#5a3d24 / #372515 / #75552f / #5f564a`; char `#221b17`, `charMid #3a2c22`, soot `#16130f`.
- **Warm accents:** red-brown roofline fallback `roofTile #7a3a2a / roofTileDark #52251b` (crypt custom roof uses slate); gold `#cfa64a`/`#f2d98c`; bronze `#8c6931`; cloth red `#a8453a`, blue `#3f5e86`, gold `#b8913f`; stained glass `STAINED` = blue/ruby/amber/teal/violet/green.
- **Style:** stylised low-poly gothic; deep blue-grey slate roofs, varied grey-cream masonry with dark joints and soot, painted timber, gold crosses/bells, flat per-face colours (no textures).

### Commands (run from `<wt>/assets/`)

```bash
# Build (Wave 1)
node tools/asset-pipeline/pairs/c1-faith-a/build_church.mjs
node tools/asset-pipeline/pairs/c1-faith-a/build_chapel.mjs
node tools/asset-pipeline/pairs/c1-faith-a/build_bell_tower.mjs
# Build (Wave 2)
node tools/asset-pipeline/pairs/c1-faith-a/build_crypt.mjs
node tools/asset-pipeline/pairs/c1-faith-a/build_graveyard.mjs
node tools/asset-pipeline/pairs/c1-faith-a/build_ruined_castle.mjs
# Validate
node tools/asset-pipeline/pairs/c1-faith-a/validate_faith.mjs          # exit 0 on pass
node tools/asset-pipeline/verify-glb.mjs --profile vcol models/pairs/c1-faith-a/<asset>
node tools/asset-pipeline/verify-png.mjs tools/asset-pipeline/pairs/c1-faith-a/renders/*.png
# Godot sidecar refresh (after new GLB names)
godot --headless --path aether --import
```

### Recorded validator / verification results

| Asset | Validator checks (all PASS) | GLBs checked (`verify-glb --profile vcol`) | Godot `.import` files | Renders |
| :--- | ---: | ---: | ---: | ---: |
| `church` | 145 | 8/8 | 8 | 8 |
| `chapel` | 145 | 8/8 | 8 | 8 |
| `bell_tower` | 145 | 8/8 | 8 | 8 |
| `crypt` | 147 | 8/8 | 8 | 9 (8 quads + 1 strip) |
| `graveyard` | 45 | 2/2 | 2 | 2 |
| `ruined_castle` | 44 | 2/2 | 2 | 3 (2 quads + 1 strip) |
| **Total** | **676/676 PASS, exit 0** (`validation_report.json`) | **36/36 GLBs** | **36** | **38 PNGs** (all `verify-png` VALID) |

History recorded: Wave 1 was 440/440 + 24/24 renders; Wave 2 validator runs were 632/632 (crypt + graveyard) then 676/676 (+147 crypt, +45 graveyard, +44 ruined_castle). `validate_faith.mjs` checks per state: metadata schema, vcol profile, budget, one mesh/primitive/node, one shared material roughness 0.68–0.85 & metallic 0, texture-free, LOD1 lighter and ≤ 35 % / 3500 tris, ground pivot, geometry covers declared wall rectangle, metadata tri/height/bounds match GLB, colliders grounded, `.tscn` wiring (LOD0 + LOD1 visibility range + StaticBody3D + BoxShape3D count), walkable door corridor on intact/damaged, layer-1 copies byte-identical; cross-asset height hierarchy (church 22.56 > bell_tower 21.91 > chapel 9.73) and footprint rules.

### Deliverable layout (all 6 assets)

- **Layer-1:** `<wt>/assets/models/pairs/c1-faith-a/<id>/` — `<stem>_lod0.glb`, `<stem>_lod1.glb`, `<stem>_lod1_raw.glb` (pre-gltfpack), `<stem>.tscn`, `<id>.json`, `<id>_validation.json`. (`stem` = `<id>_<state>` for 4-state assets; `graveyard` for graveyard; `ruined_castle_ruined` for ruined_castle.)
- **Godot deliverable:** `<wt>/aether/assets/models/pairs/c1-faith-a/<id>/` — same minus `_lod1_raw.glb`, plus one `<glb>.import` per LOD0/LOD1 GLB. Scenes are `res://assets/models/pairs/c1-faith-a/<id>/<stem>.tscn`; each scene instances LOD0 + LOD1 (`visibility_range_begin = 60.0 / 55.0 / 45.0`), has one `StaticBody3D` with one `CollisionShape3D`/`BoxShape3D` per metadata collider.
- **Metadata JSON keys:** `asset_id, name, kind, family, pair, source_pack, units, pivot, door_direction, footprint, region_tag, material, door_clearance, triangle_budget_per_state, lod1_begin_distance_m, landmark, silhouette, kit_parts_used, states.<state>{scene, glb_lod0, glb_lod1, lod1_begin_distance_m, triangles_lod0, triangles_lod1, budget, bounds_min, bounds_max, size, height, colliders[]}`. Single-state props instead use `kind` (`prop` / `landmark`), `budget_tris_lod0`, `states.ruined.suffix`, and `lodDistance` passed to `emitSingle`.

### Render pattern (38 PNGs in `pairs/c1-faith-a/renders/`)

- Wave 1 (24): `<asset>_<state>_quad.png` (LOD0) and `<asset>_<state>_lod1_quad.png` (LOD1), 1280×800, camera `quad`, `--vcol`.
- Crypt (8): `<asset>_<state>_lod0_quad.png` + `<asset>_<state>_lod1_quad.png`, 1280×800.
- Graveyard (2): `graveyard_ruined_quad.png`, `graveyard_ruined_lod1_quad.png`.
- Ruined castle (2): `ruined_castle_ruined_quad.png`, `ruined_castle_ruined_lod1_quad.png`.
- Continuity strips (2): `crypt_continuity_strip.png` (1280×800, iso panels UC → intact → damaged → destroyed, `log.md` §8.2), `ruined_castle_continuity_strip.png` (1920×400, front | iso | side, `log.md` §8.3).
- Viewer command: `godot --path aether res://tools/viewer.tscn -- --model res://assets/models/pairs/c1-faith-a/<id>/<stem>_lod0.glb --camera quad --vcol --out <abs>.png`.

---

## A.1 `church` — faith region landmark

| Field | Value |
| :--- | :--- |
| id / kind | `church` / `building` (family `faith_defence_wave1`) |
| Description | Largest faith landmark: 6 × 10 m MegaKit-bay nave with a 3.5 × 3.5 m front tower on +Z, open belfry with bronze bell, tall slate spire and gold cross. 12.0 m tower shaft + 15.0 m belfry + spire apex 21.34 m, cross top **22.56 m**. |
| Pivot / axes | Ground centre of the 6.0 × 10.0 m nave wall rectangle. Tower 3.5 × 3.5 m centred on the +Z facade at `z = +4.95` (front face `z = +6.70`). `+Z` = entrance. |
| Footprint | `width 9.6, depth 14.6, wall_w 6, wall_d 10, tower 3.5`; spire overhang ~4.7 m; destroyed debris spills to x ≈ 7.63, z ≈ 8.40. |
| Key heights (`COLLAPSE_STORY.md` §1) | floor 0.42, wall top 3.54, ridge 8.43, tower shaft top 12.20, belfry 12.20–14.95, spire apex 21.34, cross top 22.56. |
| Budget / LOD1 begin | **30 000** tris per state / **60 m** (`lod1_begin_distance_m` 60) |
| Region tag | `temperate_village` |
| Door clearance | `x −0.56..0.56, z 6.70, height 2.45` (tower front door into vestibule); tower rear doorway `x −0.56..0.56, z 3.20` into nave; colliders leave 1.12 m front door clear and 1.16 m rear opening clear. |
| Kit parts | `Roof_RoundTiles_6x10`, `Roof_Front_Brick6`, `Wall_Plaster_Straight`, `Wall_Plaster_Straight_Base`, `Wall_UnevenBrick_Straight`, `DoorFrame_Round_WoodDark`, `Door_4_Round`, `Floor_Brick` |
| Landmark / silhouette | `region_landmark` — "steeple + tall slate spire + gold cross, tallest asset of the faith set" (metadata text says ~22.9 m; measured height 22.56 m) |
| Palette / style | Deep blue-grey slate roof graded per tile (`slate #1f2c3c`), varied cream-grey masonry with dark mortar backing and weather streaks, pointed belfry voussoirs, gold cross + orb, bronze bell scale 1.62, blue/gold facade banners, stained lancets (11) + rose window at y 10.45, 8 side buttresses, pews + altar. |

### States

| State | LOD0 / LOD1 tris | Bounds min → max | Size W×H×D (m) | Height (m) | Colliders | GLB KB L0/L1 |
| :--- | ---: | :--- | :--- | ---: | ---: | ---: |
| `under_construction` | 19 077 / 2 672 | [−4.411, 0, −5.898] → [4.671, 8.738, 7.885] | 9.08 × 8.74 × 13.78 | 8.74 | 8 | 2556.6 / 169.5 |
| `intact` | 28 776 / 2 445 | [−5.14, 0, −6.03] → [4.125, 22.562, 7.54] | 9.26 × 22.56 × 13.57 | 22.56 | 12 | 4044.3 / 148.8 |
| `damaged` | 29 332 / 2 585 | [−4.35, 0, −6.03] → [4.611, 22.562, 7.595] | 8.96 × 22.56 × 13.62 | 22.56 | 14 | 4130.7 / 158.2 |
| `destroyed` | 16 478 / 1 576 | [−4.498, 0, −5.307] → [7.63, 6.041, 8.397] | 12.13 × 6.04 × 13.70 | 6.04 | 6 | 2208.6 / 100.5 |

LOD1 cues: dark roof-hole + soot patch on damaged; ragged stump-top blocks + fallen spire cue on destroyed; gable/roof slabs and colour-patch windows.

### Colliders (box: centre [x,y,z], size [sx,sy,sz])

| State | # | Colliders |
| :--- | ---: | :--- |
| `under_construction` | 8 | (0,3.4,4.95) 3.7×6.8×3.7 tower · (0,3,−5.05) 6.5×6×0.55 back · (−3.05,3,−3) 0.55×6×4.4 left · (3.05,3,−3) 0.55×6×4.4 right · (0,2.6,7.42) 4.5×5.2×1.0 front barrier/scaffold · (−2.47,2.6,4.95) 1.0×5.2×3.9 front-left · (−4.4,0.55,−1.3) 1.1×1.1×2.4 stack · (4.1,0.55,2.9) 1.1×1.1×1.9 stack |
| `intact` | 12 | (3.05,3,0) 0.55×6×10.4 right · (−3.05,3,0) 0.55×6×10.4 left · (0,3,−5.05) 6.5×6×0.55 back · (−2.42,3,5.05) 1.35×6×0.55 front-left · (2.42,3,5.05) 1.35×6×0.55 front-right · (−1.53,4,4.95) 0.44×8×3.5 tower-left · (1.53,4,4.95) 0.44×8×3.5 tower-right · (−1.19,4,6.48) 1.12×8×0.44 front-left jamb · (1.19,4,6.48) 1.12×8×0.44 front-right jamb · (−1.17,4,3.42) 1.16×8×0.44 rear-left jamb · (1.17,4,3.42) 1.16×8×0.44 rear-right jamb · (0,1.5,−4.25) 1.4×3×0.8 altar |
| `damaged` | 14 | Right wall unchanged; left wall split: (−3.05,3,−3.25) 0.55×6×3.9 + (−3.05,3,3.25) 0.55×6×3.9; adds low breach stub (−3.1,0.9,0) 0.75×1.8×2.0; back, front-left/right, tower-left/right, 4 jambs, altar same as intact. |
| `destroyed` | 6 | (0,2.8,4.95) 3.8×5.6×3.8 tower stump · (3.25,1.35,5.95) 2.9×2.7×3.1 fallen spire · (0.1,0.75,−1.1) 5.2×1.5×6.6 interior rubble · (0,0.8,−5) 6.4×1.6×0.7 back wall · (−3,0.75,−2.4) 0.8×1.5×5.0 left wall · (−0.75,0.55,7.55) 1.9×1.1×1.4 fallen bell + rubble |

### Collapse story summary (`COLLAPSE_STORY.md` §1)

- **Continuity:** every state shares the nave pivot/rectangle; `damaged` and `destroyed` share the same epicentres. `destroyed` contains **no** filtered kit roof/wall triangles — ruin walls, slate heaps and timber are authored geometry.
- **UC → intact:** tower shaft rises 0.42 → 7.90 m (17 courses), scaffold lifts 1.75/3.35/4.95/6.35, hoist jib 8.35–8.62, slung block y 6.60; intact completes shaft to 12.20, belfry 12.20–14.95, spire + cross. Nave: UC has back 3 bays + 2 rear bays each side + timber stud frames on open bays, ridge pole/10 rafters/purlins + back-left tiled patch (`z < −2.55, x < +0.25`); intact has all 15 kit bays, full roof, plinth/lancets/buttresses. Site clutter transitions from scaffolds/timber/stone stacks/trestle to potted plants (−1.7,7.15)/(1.72,7.2), way-cross (−4.75,4.3), barrels (3.72,−4.1).
- **Damaged epicentres (m from pivot):**
  - Roof fire hole **(1.70, 5.84, −1.70)** — noisy ellipsoid ≈ 1.35 (x) × 1.15 (y) × 1.75 (z) removes right-slope tiles over bay z ≈ −2.6…−0.8; 7 charred rafter stubs + ridge splinters; attic shade + charred cross-beams; gable back-right missing.
  - Left wall breach **(−3.05, 1.72, 0.00)** — left bay z ∈ [−1,+1] clipped to ragged stub ≤ ~1.0 m; 3 charred studs; leaning beam (−2.6,0.6,0.35) → (−0.9,1.8,−0.4).
  - Tower strike **(+1.95, 9.40, +4.55)** — ragged hole on right (+X) face y 8.35–10.55, z 3.9–5.3; right string course y 8.05 omitted; scorch rising 7.0→10.5 m.
  - Secondary: doors ajar −46°; shattered lancets (left bay i=2 62 %, i=3 30 %, right i=1 25 %; tower right 75 %, left 50 %, front 30 %); left banner torn, right gone; pew toppled; fallen merlons (2.75,0.2,7.2)/(3.05,0.14,6.5); rubble spills at (−3.75,0,0) 12 stones, (2.45,0,4.55) 10, (3.75,0,−1.9) 11 stones + 14 slate tiles.
- **Destroyed geometry (m from pivot):**
  - Tower snaps at the strike and topples: stump ragged top y 3.5–5.6 (higher back/left, lowest right/front), 7 soot splinter blocks, hollow dark-mortar core, skip holes y > 2.6.
  - Spire falls **east (+X)**: lower burst section (base 3.44 m square, 2.25 m long, roll −116°, 9 shingle rows) base at x 2.15, z 4.13–7.57, y 0.02–3.5, spans x ≈ 2.15–4.2; upper tip section (2.4 m long, roll −106°) x 5.15 → ≈ 7.6, z ≈ 5.4–6.9, y 0.02–1.7; both ends grounded; rubble beds at (3.6,5.3) and (5.9,6.1).
  - Nave roof collapses inward/back-left into two overlapping slate heaps: main **(−0.45, −2.15)** 2.9 × 3.5 m, rise 1.20 m, yaw −20°; secondary **(1.60, 0.45)** 1.8 × 2.1 m, rise 0.72 m, yaw +36°; 4 fallen/leaning beams + 2 snapped rafters.
  - Surviving stubs: back wall z = −5.0, x −3.0…+3.0, h 0.85–2.15; left wall x = −3.0, z −4.85…−0.35, h 0.55–1.65; right wall x = +3.0, z +0.55…+3.1, h 0.40–1.05; front-right bay z = +4.95, x +1.05…+3.0, h 0.35–0.85; left bay z ≈ 0 fully down; 4 charred studs at breaks.
  - Bell at **(−1.15, 0.62, 7.65)** tilted 78° (s = 1.35 in builder); gold cross + orb at (2.65,0.2,2.35)/(2.6,0.24,2.5); floor survives only back-left 2×2 tiles, sooted.
  - Rubble fields: interior (0.3,−0.9) 38 stones + 16 tiles; spire beds (3.6,5.3) & (5.9,6.1); bell patch (−1.2,7.6) 10; left wall line (−3.6,−2.6) 14; front spill (0.6,3.9) 8; soot-graded with 2 anchor chunks per pile.
- **Swap cue:** tower top (y 12.2–22.6) collapses to < 6 m; debris reaches +X to x ≈ 7.6 and +Z to z ≈ 8.4.

### Files

- Builder `build_church.mjs`; libs `lib_faith.mjs`, `lib_gate.mjs`, `lib_megakit.mjs`; validator `validate_faith.mjs`.
- Godot dir `aether/assets/models/pairs/c1-faith-a/church/`: `church.json`, `church_validation.json`, `church_{under_construction,intact,damaged,destroyed}.tscn`, and for each state `church_<state>_lod0.glb(+.import)`, `church_<state>_lod1.glb(+.import)` (8 GLBs, 8 `.import`, 4 scenes, 2 JSON).
- Layer-1 `assets/models/pairs/c1-faith-a/church/`: same 8 GLBs + 4 `_lod1_raw.glb` + 4 `.tscn` + 2 JSON.
- Renders: `church_<state>_quad.png` + `church_<state>_lod1_quad.png` × 4 states.

---

## A.2 `chapel` — village chapel

| Field | Value |
| :--- | :--- |
| id / kind | `chapel` / `building` |
| Description | Small gabled 4 × 6 m nave with ridge bell-cote (bronze bell, slate cap, gold cross). |
| Pivot / axes | Ground centre of the 4 × 6 m nave wall rectangle; `+Z` entrance; door bay is front-left at `x = −1, z = +3`. |
| Footprint | `width 5.7, depth 7.9, wall_w 4, wall_d 6`; roof overhang 5.52 × 7.58. |
| Key heights (`COLLAPSE_STORY.md` §2) | floor 0.30, wall top 3.42, ridge 7.14; bell-cote saddle z = 2.65 (0.35 m behind front gable); posts y 6.47→8.25, px ±0.58; bell crown 8.22 / mouth 7.47; slate cap 8.67–9.09; cross top **9.73 m**. |
| Budget / LOD1 begin | **15 000** / **45 m** |
| Door clearance | `x −1.68..−0.32, z 3.0, height 2.3`; kit frame + colliders leave 1.40 m clear (colliders at x ≤ −1.70 and x ≥ −0.30). |
| Kit parts | `Roof_RoundTiles_4x6`, `Roof_Front_Brick4`, `Wall_Plaster_Straight`, `Wall_Plaster_Straight_Base`, `Wall_Plaster_Door_Round`, `Wall_UnevenBrick_Straight`, `DoorFrame_Round_WoodDark`, `Door_4_Round`, `Floor_Brick` |
| Landmark / silhouette | `local_landmark` — small gabled nave + ridge bell-cote, bell, gold cross |
| Palette / style | Same slate/stone/timber palette; 10 wall bays, 9 stained lancets, 4 buttresses, gold bargeboard stud (finial removed), 2 pews + small altar, barrel/woodpile/pot/way-cross. |

### States

| State | LOD0 / LOD1 tris | Bounds min → max | Size W×H×D (m) | Height (m) | Colliders | GLB KB L0/L1 |
| :--- | ---: | :--- | :--- | ---: | ---: | ---: |
| `under_construction` | 8 434 / 1 308 | [−2.915, 0, −3.786] → [3.449, 7.178, 4.389] | 6.36 × 7.18 × 8.18 | 7.18 | 5 | 1154.3 / 80.3 |
| `intact` | 13 937 / 1 073 | [−3.41, 0, −3.794] → [2.785, 9.73, 3.88] | 6.19 × 9.73 × 7.67 | 9.73 | 6 | 2052.5 / 66.3 |
| `damaged` | 14 433 / 1 189 | [−2.757, 0, −3.794] → [3.408, 9.729, 3.87] | 6.16 × 9.73 × 7.66 | 9.73 | 8 | 2119.1 / 74.2 |
| `destroyed` | 8 620 / 876 | [−2.305, 0, −3.301] → [3.105, 2.109, 4.54] | 5.41 × 2.11 × 7.84 | 2.11 | 4 | 1156.0 / 55.8 |

LOD1 cues: damaged roof-hole patch; destroyed low ruin slabs.

### Colliders

| State | # | Colliders |
| :--- | ---: | :--- |
| `under_construction` | 5 | (0,2.5,−3.05) 4.4×5×0.5 back · (−2.05,2.5,−2) 0.5×5×2.2 left-rear · (0,1.9,3.72) 4.4×3.8×0.95 front · (−3,0.45,−1.3) 1×0.9×2.2 stack · (2.85,0.45,−1.6) 1×0.9×2 stack |
| `intact` | 6 | (2.05,2.6,0) 0.5×5.2×6.4 right · (−2.05,2.6,0) 0.5×5.2×6.4 left · (0,2.6,−3.05) 4.4×5.2×0.5 back · (−2.1,2.6,3.05) 0.8×5.2×0.5 front-left · (1.1,2.6,3.05) 2.8×5.2×0.5 front-right · (0.1,1.1,−2.25) 1.1×2.2×0.7 altar |
| `damaged` | 8 | Right wall split: (2.05,2.6,−1.65) 0.5×5.2×3.1 + (2.05,2.6,1.65) 0.5×5.2×3.1; breach stub (2.1,0.85,0) 0.72×1.7×1.9; left, back, front-left/right, altar same as intact. |
| `destroyed` | 4 | (0.15,0.65,−0.55) 3.4×1.3×4.2 main heap · (0,0.6,−3) 4.3×1.2×0.6 back wall · (−2,0.6,−2) 0.65×1.2×2.2 left wall · (−0.35,0.4,3.55) 2.7×0.8×1.1 fallen bell-cote |

### Collapse story summary (`COLLAPSE_STORY.md` §2)

- **UC → intact:** same plinth/joists/back wall + left rear bay, timber wall framing, roof rafters/purlins/battens, tiled patch (`z < −1.35, x < 0.20`), front scaffold + ladder, stacks. Bell-cote in intact/damaged is the same raised superstructure so the bell clears the gable apex; damaged leans 3° (posts + bell), no blocks removed.
- **Damaged epicentres:** roof fire hole **(1.05, 4.45 → roof y 5.53, −1.15)** ≈ 1.0 (x) × 0.85 (y) × 1.3 (z) on right slope over bay z ≈ −1.9…−0.4; back gable corner clipped; 5 charred rafter stubs; ridge caps omitted near z = −1.15. Right wall breach **(+2.05, 1.55, 0.00)** — right bay z ∈ [−1,+1] clipped to stub ≤ ~1.1 m; 3 charred studs; leaning beam (0.9,0.45,0.5)→(2.0,1.5,−0.5). Secondary: door ajar −44°; 50 % lancets shattered (left i=2 60 %, i=1 25 %, right i=0 45 %); front grid 50 %; bell-cote lean 3°; front banner torn. Rubble: right breach (2.72,0,0) 10 stones; under hole (1.65,0,−2.4) 8 stones + 9 tiles.
- **Destroyed:** roof collapses toward centre/left → main slate heap **(−0.25, −0.5)** 2.5 × 2.85 m, rise 1.08 m, yaw −20°; secondary **(1.15, 1.35)** 1.35 × 1.65 m, rise 0.55 m, yaw +34°; 4 fallen beams + 1 leaning charred stud. Wall stubs: back z = −3.0, x −2.0…+2.0, h 0.60–1.95; left x = −2.0, z −2.9…−0.5, h 0.45–1.50; right x = +2.0, z −0.2…+1.8, h 0.35–0.95; front-right z = +3.0, x +0.15…+2.0, h 0.30–0.70; right bay open; 3 charred studs. Bell-cote falls forward (+Z): bell at **(1.35, 0.50, 3.75)** s 0.78 tilt 80°; slate cap slabs (0.25,0.12,4.05)/(2.25,0.10,3.20); saddle/post blocks (0.45,0.20,3.72)/(−0.50,0.16,4.00); gold cross (−1.75,0.20,3.55). Rubble: mound (0.15,−0.5) 26 stones + 12 tiles; right breach (2.35,0.35) 11+8; bell patch (−0.35,3.55) 10+5; heap foot (1.25,1.45) 9+5.
- **Swap cue:** total destroyed height **2.11 m**; roof/bell-cote vanish and debris spreads to z ≈ 4.5, x ≈ 3.1.

### Files

- Builder `build_chapel.mjs`; libs `lib_faith.mjs`, `lib_gate.mjs`, `lib_megakit.mjs`.
- Godot dir `aether/assets/models/pairs/c1-faith-a/chapel/`: `chapel.json`, `chapel_validation.json`, 4 `.tscn`, 8 GLBs + 8 `.import`; layer-1 adds 4 `_lod1_raw.glb`.
- Renders: `chapel_<state>_quad.png` + `chapel_<state>_lod1_quad.png` × 4 states.

---

## A.3 `bell_tower` — freestanding bell tower

| Field | Value |
| :--- | :--- |
| id / kind | `bell_tower` / `building` |
| Description | Tall narrow 3 × 3 m masonry shaft with 4 corner buttresses, timber fighting gallery, open belfry with bronze bell, steep slate spire, gold cross (**21.91 m**). |
| Pivot / axes | Ground centre of the 3.0 × 3.0 m shaft; single door on `+Z` face at `z = +1.5`. |
| Footprint | `width 4.1, depth 4.1, wall_w 3, wall_d 3` (gallery + buttresses to ~4.1 m; spire overhang 3.8 m; destroyed debris reaches x ≈ 6.5). |
| Key heights (`COLLAPSE_STORY.md` §3) | floor 0.40, shaft top 11.00, gallery deck y 10.58 (ring 0.64 m out), belfry 11.00–13.80, spire apex ≈ 19.65, cross top **21.91 m**. Buttresses to y 6.8; medallion on +Z at y 3.35; lancet slits y 5.75 (+Z), 6.05 (±X), 5.45 (−Z). |
| Budget / LOD1 begin | **15 000** / **55 m** |
| Door clearance | `x −0.60..0.60, z 1.5, height 2.4`; clear opening 1.20 m wide between colliders (x ≤ −0.62 / x ≥ 0.62); vestibule walkable. |
| Kit parts | `DoorFrame_Round_WoodDark`, `Door_1_Round` (everything else custom) |
| Landmark / silhouette | `defence_landmark` — tall narrow 3 m shaft, timber gallery ring, open belfry, steep slate spire + gold cross |
| Palette / style | Blue-grey slate spire, varied masonry with dark mortar core, lime/soot streaks, 4 buttresses, carved stone roundel (12 ring blocks + 8 gold studs + cross), timber gallery with 3-row planks/joists/brackets/capped posts/balusters, pointed belfry arches, bell scale 1.38, blue/gold banner. |

### States

| State | LOD0 / LOD1 tris | Bounds min → max | Size W×H×D (m) | Height (m) | Colliders | GLB KB L0/L1 |
| :--- | ---: | :--- | :--- | ---: | ---: | ---: |
| `under_construction` | 11 494 / 1 260 | [−3.21, 0, −3.622] → [3.309, 8.062, 2.98] | 6.52 × 8.06 × 6.60 | 8.06 | 5 | 1506.4 / 77.4 |
| `intact` | 14 538 / 1 288 | [−2.715, 0, −2.715] → [2.715, 21.912, 2.715] | 5.43 × 21.91 × 5.43 | 21.91 | 5 | 1888.0 / 79.1 |
| `damaged` | 14 038 / 1 328 | [−2.715, 0, −2.715] → [3.133, 21.912, 2.774] | 5.85 × 21.91 × 5.49 | 21.91 | 7 | 1838.3 / 82.0 |
| `destroyed` | 8 920 / 972 | [−2.811, 0, −2.649] → [6.135, 5.242, 3.411] | 8.95 × 5.24 × 6.06 | 5.24 | 4 | 1194.4 / 62.3 |

LOD1 cues: dark breach patch + soot panel on +X face of damaged; ragged stump blocks on destroyed.

### Colliders

| State | # | Colliders |
| :--- | ---: | :--- |
| `under_construction` | 5 | (0,3.4,0) 3.2×6.8×3.2 shaft · (0,2.6,2.22) 4.3×5.2×0.95 front scaffold · (2.22,2.6,−0.1) 0.95×5.2×3.7 right scaffold · (−2.85,0.5,−0.9) 1.1×1×2.4 stack · (2.6,0.5,−1.5) 1.2×1×2.4 stack |
| `intact` | 5 | (−1.29,4,0) 0.42×8×3.1 left · (1.29,4,0) 0.42×8×3.1 right · (0,4,−1.29) 2.3×8×0.42 back · (−1.08,4,1.29) 0.92×8×0.42 front-left jamb · (1.08,4,1.29) 0.92×8×0.42 front-right jamb |
| `damaged` | 7 | Right wall split: (1.29,4,−0.85) 0.42×8×1.4 + (1.29,4,0.95) 0.42×8×1.2; adds low breach stub (1.55,0.95,0.05) 0.55×1.9×1.5; left, back, 2 front jambs same as intact. |
| `destroyed` | 4 | (0,2.3,0) 3.1×4.6×3.1 stump · (3,1.15,0.4) 3.3×2.3×2.6 fallen spire · (−1.35,0.55,2.35) 1.9×1.1×1.5 fallen bell · (−1.5,0.35,−1.6) 1.7×0.7×1.6 rear rubble |

### Collapse story summary (`COLLAPSE_STORY.md` §3)

- **UC → intact:** UC shaft courses 0.40→6.90, scaffold lifts 1.65/3.20/4.75/6.10 (front & right), hoist jib (−1.2,7.35,−0.5)→(1.35,7.95,1.05), rope from pulley (1.28,7.88,1.02) to block y 6.05, dark interior cap; intact shaft 11.0, string courses 4.15/8.30/10.92, weather streaks, 3-row gallery, pointed belfry, slate spire 11 rows, cross.
- **Damaged epicentres:** right wall breach **(+1.80, 6.00, +0.10)** — ellipse y 4.6–7.4, z −0.7…+0.9 on +X face; skipped blocks; right string course y 4.15 skipped; soot gradient 3.6→8.0. Gallery: right deck sagged −16°, top rail broken to 55 % length, no posts/balusters on right; broken plank on ground (2.5,0.11,1.75); fallen block (2.1,0.9,−0.9). Secondary: door ajar −42°; lancets right 100 %, left 25 %, front 30 %, back 40 %; charred beam poking through breach (0.3,5.4,0.2)→(2.0,6.5,0.5); rubble at (2.35,0,0.35) 13 stones. LOD1 cue: dark breach patch + soot panel on +X face.
- **Destroyed:** shaft fractures at y ≈ 4.9 → stump y 0.40–4.90, ragged top 2.6–4.35 m, 6 soot splinters, hollow dark-mortar core, gapped plinth right/front. Spire falls **+X**: lower burst section base 3.0 m square, 2.0 m long, roll −112°, base (2.0,0.35) down-slope to x ≈ 3.85, z −1.15…+1.85, y 0.02–3.0; tip section 2.0 m, roll −107°, x 4.05 → ≈ 6.0, z ≈ 0.3–1.7; both ends grounded; slate sheet heap **(3.35, 0.45)** 1.5 × 1.9 m, rise 0.52 m. Gallery falls: 4 scattered deck planks at (−2.2,1.5), (1.0,2.75), (−1.9,−1.7), (2.4,−1.2); charred yoke/beam (−2.3,2.85)→(−0.3,2.15); 3 fallen diagonal timbers. Bell at **(−1.55, 0.55, 2.30)** s 1.18 tilt 78° with tipped yoke beam; gold cross (1.95,0.18,1.75) + orb (1.9,0.22,1.9). Rubble: stump base (0.2,0.2) 20 stones + 8 tiles; spire footprint (3.2,0.5) 18+18; bell patch (−1.4,2.3) 10+5; rear (−1.4,−1.5) 8+4.
- **Swap cue:** total destroyed height **5.24 m** (was 21.91 m); 17 m of spire gone, debris reaches x ≈ 6.1.

### Files

- Builder `build_bell_tower.mjs`; libs `lib_faith.mjs`, `lib_gate.mjs`, `lib_megakit.mjs`.
- Godot dir `aether/assets/models/pairs/c1-faith-a/bell_tower/`: `bell_tower.json`, `bell_tower_validation.json`, 4 `.tscn`, 8 GLBs + 8 `.import`; layer-1 adds 4 `_lod1_raw.glb`.
- Renders: `bell_tower_<state>_quad.png` + `bell_tower_<state>_lod1_quad.png` × 4 states.

---

## A.4 `crypt` — stone mausoleum (Wave 2)

| Field | Value |
| :--- | :--- |
| id / kind | `crypt` / `building` (family `faith_defence_wave1`) |
| Description | Gabled 100 % custom stone mausoleum with heavy arched doorway, open iron double gate, gold-rune roundel plaque in the gable, deep blue-grey staggered slate roof, stone cross finial (**5.97 m**). |
| Pivot / axes | Ground centre of the 5.2 × 5.6 m wall rectangle; `+Z` arched door. |
| Footprint | `width 6.15, depth 7.55, wall_w 5.2, wall_d 5.6` (buttresses/plinth/steps/urns/lantern/bollards; ridge 5.05 m). |
| Key heights (`COLLAPSE_STORY.md` §5) | floor 0.36, wallTop 3.30, ridge 5.05, eaves y 3.02 at |x| = 2.88; roof Z −3.12…+3.18; stone cross finial top 5.97. Door clear x −0.75..+0.75; jambs ±0.75..±0.99; spring y 2.18; inner arch apex 2.93; outer apex 3.17. Gate hinges (±0.74, 0.41, 2.68); intact leaves w 0.74 swung inward (left yaw 84°, right 96° → 1.5 m threshold walkable). |
| Budget / LOD1 begin | **15 000** / **45 m** |
| Door clearance | `x −0.75..0.75, z 2.8, height 2.2` (metadata; clear height 2.60 m at arch apex, 2.18 m at spring); threshold walkable. |
| Kit parts | none (`kit_parts_used: []`) |
| Landmark / silhouette | `local_landmark` — gabled stone mausoleum, arched doorway, open iron gate, gold-rune roundel, slate roof, stone cross (~5.9 m) |
| Palette / style | Deep blue-grey staggered slate courses (9 cols × 6 rows, block-bond), varied cream-grey stone masonry with dark mortar joints, soot in damaged/destroyed, iron gate, gold studs; 2 urns on pedestals (±1.86, 3.24), lantern pedestal (2.62, 3.28), 4 bollards (±1.55, 3.74 / 4.12), steps, 2 interior sarcophagi (±1.65, −0.7). |

### States

| State | LOD0 / LOD1 tris | Bounds min → max | Size W×H×D (m) | Height (m) | Colliders | GLB KB L0/L1 |
| :--- | ---: | :--- | :--- | ---: | ---: | ---: |
| `under_construction` | 8 928 / 1 176 | [−3.054, 0, −3.275] → [3.765, 5.174, 4.171] | 6.82 × 5.17 × 7.45 | 5.17 | 5 | 1164.9 / 72.3 |
| `intact` | 13 046 / 1 170 | [−3.07, 0, −3.27] → [3.07, 5.97, 4.28] | 6.14 × 5.97 × 7.55 | 5.97 | 6 | 1677.0 / 72.4 |
| `damaged` | 14 010 / 1 382 | [−3.07, 0, −3.27] → [3.202, 5.97, 4.802] | 6.27 × 5.97 × 8.07 | 5.97 | 6 | 1815.9 / 86.0 |
| `destroyed` | 12 132 / 336 | [−2.951, 0, −3.149] → [4.241, 3.196, 4.944] | 7.19 × 3.20 × 8.09 | 3.20 | 5 | 1603.3 / 21.5 |

LOD1: masonry bands + quoins + simplified arch/emblem/roof; damaged dark roof-hole + wall-breach patches; destroyed ruin slabs + broken arch + slumped heaps (336 tris); UC partial walls + scaffold + frame + slate patch.

### Colliders

| State | # | Colliders |
| :--- | ---: | :--- |
| `under_construction` | 5 | (0,1.23,−2.58) 5.32×2.46×0.56 back · (−2.44,0.81,0) 0.66×1.62×5.7 left · (2.44,0.6,0) 0.66×1.2×5.7 right · (0,1.7,3.52) 4.9×3.4×0.95 front scaffold · (3.32,1.7,0) 0.95×3.4×4.5 right scaffold |
| `intact` | 6 | (0,1.8,−2.58) 5.32×3.6×0.56 back · (−2.44,1.8,0) 0.66×3.6×5.7 left · (2.44,1.8,0) 0.66×3.6×5.7 right · (−1.765,1.8,2.6) 1.97×3.6×0.54 front-left · (1.765,1.8,2.6) 1.97×3.6×0.54 front-right · (1.65,0.75,−0.7) 0.92×1.5×2.2 right sarcophagus |
| `damaged` | 6 | Same as intact except right-front replaced by low rubble collider (2.55,0.36,1.85) 1.3×0.72×1.5 (keeps door corridor x −0.75..0.75 clear). |
| `destroyed` | 5 | (0,0.85,−2.64) 5.05×1.7×0.6 back run · (−2.44,0.62,−1.05) 0.66×1.24×3.35 left · (−1.62,0.92,2.7) 2.1×1.84×0.6 front-left (broken arch) · (0.95,0.6,0.85) 3.5×1.2×3.8 heap · (0.25,0.28,3.4) 2.2×0.56×1.35 front floor debris |

### Collapse story summary (`COLLAPSE_STORY.md` §5)

- **UC → intact:** UC builds back 5 courses (to 2.46 m), left 3 (1.62), right 2 (1.20), corner quoin columns, door jamb starters, timber arch centering (2 posts + 7 curved segments + tie), roof skeleton + back-left slate patch (rows 0–2, cols 0–3), front scaffold z = 3.52, right scaffold x = 3.32, hoist post (2.95, 2.5). Intact adds 7 courses to 3.30, full arched front + 9 sandstone voussoirs + keystone, iron double gate + threshold strip, 6-row slate courses, cross, site dressing.
- **Damaged epicentres:**
  - Roof fire hole **(+1.15, ≈4.31 roof surface, +0.55)** — skips slate tiles in ragged ellipse rx 1.28 (x) × rz 1.45 (z) on right slope; ridge caps omitted for |z − 0.55| < 0.75; 4 charred exposed rafters (z −0.55…1.4) + 2 snapped stubs + batten; attic shade y 3.14; soot radius 2.5 (soot points `[1.15, ridge − (1.15/RUN)·DROP, 0.55] r 2.5` and `[2.65, 1.35, 1.75] r 1.9`).
  - Right wall crack **(+2.6, 0.9–2.6, +1.35..+2.25)** — 2–3 missing blocks in front-most right bay (k=3 across y 0.9–2.6, k=2 above y 1.55) revealing dark backing; LOD1 dark patch at (2.6,1.55,1.85).
  - Secondary: emblem lower-right 2 ring blocks missing + 2 dark cracks; left gate leaf open, right leaf wrenched ajar (yaw 224°, tilt −8°, bent bars); right urn toppled (lying 2.5,0.33,3.62); front-right bollard toppled at (1.75,4.28); fallen wall blocks (2.42,0.18,1.72)/(2.86,0.14,1.35); right gable lower blocks clipped; rubble right-front (2.5,1.75) 9 stones + 3 tiles, interior under hole (1.25,0.55) 8 stones + 7 tiles.
- **Destroyed:** roof falls at hole and slides right/front → grounded `addSlateHeap` main **(0.3, 0.2)** 3.1 × 3.65 m, yaw −18°, rise 1.20, yLow 0.12; secondary **(1.78, 1.48)** 2.2 × 2.5 m, yaw 30°, rise 0.84, yLow 0.10; snapped ridge pole + loose tiles reach x ≈ 4.2, z ≈ 2.9. Wall stubs: back z = −2.8, x −2.5..2.5, h 0.78–2.2; left x = −2.6, z −2.62..0.55, h 0.58–1.82; front-left z = +2.8, x −2.55..−1.02, h 0.72–2.05; front-right z = +2.8, x 1.02..2.52, h 0.34–0.86; right x = +2.6, z −0.15..1.15, h 0.34–0.96. Broken arch: left jamb full height to spring 2.18; 4 surviving voussoirs at θ 168°, 147°, 125°, 101° (top ≈ 3.2 m); right jamb bottom stub (0.88,0.5). Fallen arch pieces at (0.42,0.2,3.36), (−0.5,0.17,3.72), (1.22,0.18,3.1), (0.02,0.15,4.06); jamb block (1.68,0.21,2.92); stone cross finial (−1.72,0.16,3.72). Gate leaves lying hinge (1.35,0.09,3.42) yaw 26° tilt −88°, half-leaf (−1.45,0.14,3.62), loose bars (0.5..1.35, 3.75..4.05) & (−0.25..0.05, 3.2..3.86). Urn shards, right pedestal fallen (1.9,3.42), lantern pedestal fallen (2.62,3.28) + lantern on ground (3.24,0.2,3.63); left bollards stand, right pair toppled (1.7,3.72)/(1.95,4.38); 5 beams draped; 4 charred stubs at (−2.52,0.62), (−1.0,−2.78), (1.15,2.76), (2.55,−0.22). Rubble fields: interior/roof (0.35,0.35) rx 2.15 rz 2.35 → 24 stones + 14 tiles; front spill (0.5,3.2) 13+8; right-front (2.4,1.35) 10+6; back-left (−1.9,−1.9) 7+3; all darken 0.58–0.62.
- **Swap cue:** roof, gable and door arch vanish; surviving height **3.20 m** (broken arch column) over ≤ 1.4 m slate heaps; debris x −2.95..4.24, z −3.15..4.94. (Validator requires destroyed height < 65 % of intact: 3.20 < 3.88.)

### Files

- Builder `build_crypt.mjs`; libs `lib_faith.mjs`, `lib_wave2.mjs`, `lib_gate.mjs`, `lib_megakit.mjs`.
- Godot dir `aether/assets/models/pairs/c1-faith-a/crypt/`: `crypt.json`, `crypt_validation.json`, 4 `.tscn`, 8 GLBs + 8 `.import`; layer-1 adds 4 `_lod1_raw.glb`.
- Renders: `crypt_<state>_lod0_quad.png` + `crypt_<state>_lod1_quad.png` × 4 states, plus `crypt_continuity_strip.png` (1280×800).

---

## A.5 `graveyard` — walled churchyard prop set (Wave 2, single state)

| Field | Value |
| :--- | :--- |
| id / kind | `graveyard` / `prop` (family `faith_defence_wave2`) |
| Description | Static walled churchyard (~10 × 8 m): low stone boundary wall on four sides, 2 gate posts on +Z with iron gate leaf ajar + lantern, varied headstones/crosses, bare dead tree, 4 grave mounds, ledger tomb slab, urn on pedestal, grass tufts. |
| Pivot / axes | Ground centre of the walled yard; `+Z` = gate side / path. Gate posts at (±1.5, 3.16); iron gate leaf hinge (−1.26, 0.2, 3.16), yaw 122°; lantern on right post (1.5, 1.66, 3.56); path corridor **x −1.2..1.2 clear**. |
| Footprint / bounds | Bounds [−4.99, 0, −3.99] → [4.99, 5.171, 3.664]; size **9.98 × 5.17 × 7.65 m**; height **5.17 m** (dead tree, at 4.08, −3.0). |
| Pivot note | Gate posts on +Z, path x −1.2..1.2 clear; yard walls x ±4.7, back z −3.7. |
| Budget / LOD1 begin | **6 000** tris (single state `ruined`) / **45 m** |
| State | `ruined` (no transitions) |
| Kit parts | none — 100 % custom vertex-colour geometry |
| Palette / style | Cool grey weathered stone (`gPick` biased cooler than the shared warm cream), dark mortar, slate/stone crosses incl. celtic ring, iron cross, dead tree, green tufts. |

### State tris / bounds / colliders

| State | LOD0 / LOD1 tris | Bounds | Size W×H×D | Height | Colliders | GLB KB L0/L1 |
| :--- | ---: | :--- | :--- | ---: | ---: | ---: |
| `ruined` | 5 992 / 546 | [−4.99, 0, −3.99] → [4.99, 5.171, 3.664] | 9.98 × 5.17 × 7.65 | 5.17 | 3 | 790.4 / 36.7 |

| # | Collider (box) | Notes |
| ---: | :--- | :--- |
| 1 | (0, 0.42, −3.7) 9.9 × 0.84 × 0.52 | back boundary wall |
| 2 | (−4.7, 0.42, −0.3) 0.52 × 0.84 × 7.0 | left boundary wall |
| 3 | (4.7, 0.42, −0.3) 0.52 × 0.84 × 7.0 | right boundary wall |

Validator adds `clearCorridor: [-1.2, 1.2, 2.6, 4.0]` (gate path clear).

### Content counts (note discrepancies between sources)

- Builder `build_graveyard.mjs`: **13 varied markers** (round/pointed headstones, stone crosses incl. celtic ring, iron cross, obelisk, broken stub with fallen chunk at −2.4, −1.15), 2 gate posts + iron leaf ajar + lantern, 4 grave mounds (centres −2.25/−2.18, 1.55/−2.12, −2.4/−0.28, 2.75/−0.3), ledger tomb slab (−2.3, 1.72), urn pedestal (−4.0, 2.42), dead tree (4.08, −3.0, h 4.4), **9 grass tufts** in builder (`tufts` array) + loose stones/debris.
- `graveyard.json` `notes` string: "13 varied markers … 12 grass tufts". `COLLAPSE_STORY.md` §6 says "14 markers (9 slab headstones, 3 stone crosses, 1 iron cross, 1 obelisk, 1 broken stub)" and "9 grass tufts". **Authoritative geometry = builder: 13 markers / 9 tufts**; metadata note text says 12 tufts (stale string). No state transitions; world wiring should use the single `ruined` scene.

### Files

- Builder `build_graveyard.mjs`; libs `lib_wave2.mjs` + `lib_faith.mjs`.
- Godot dir `aether/assets/models/pairs/c1-faith-a/graveyard/`: `graveyard.json`, `graveyard_validation.json`, `graveyard.tscn`, `graveyard_lod0.glb(+.import)`, `graveyard_lod1.glb(+.import)`.
- Layer-1: same + `graveyard_lod1_raw.glb`.
- Renders: `graveyard_ruined_quad.png`, `graveyard_ruined_lod1_quad.png`.

---

## A.6 `ruined_castle` — landmark ruin (Wave 2, single state)

| Field | Value |
| :--- | :--- |
| id / kind | `ruined_castle` / `landmark` (family `faith_defence_wave2`) |
| Description | ~20 × 20 m broken walled bailey: ragged curtain walls on all four sides, gatehouse arch on +Z with broken spandrel, tall ~11 m tower stump at back-left, courtyard earth + worn paving, grounded slate heaps, sooty rubble, charred timbers. |
| Pivot / axes | Ground centre of the ~20 × 20 m curtain-wall courtyard; `+Z` = gatehouse/entrance. Walls at x/z = ±9.4 m (0.9 m thick); tower stump (−7.2, −7.2) 4.4 m square; gatehouse z 8.3..10.3. |
| Footprint / bounds | Bounds [−9.895, 0, −9.896] → [9.886, 12.298, 11.412]; size **19.78 × 12.30 × 21.31 m**; height **12.30 m** (charred beams on tower top). |
| Budget / LOD1 begin | **30 000** tris (single state `ruined`) / **60 m** |
| State | `ruined` (no transitions) |
| Gate passage | Clear **x −1.5..+1.5** through z 8.3..10.3 (piers at |x| ≥ 1.85 colliders; inner arch r 1.5, outer r 1.85, spring y 2.8); left pier top 5.7–6.45 m, right pier 4.7–5.45 m; 11-block double-face voussoir arch, apex ≈ 4.3 / 4.65; broken spandrel rows y 4.98 (x −1.22, 0, +1.22) and 5.44 (x −0.62, +0.62), right third missing; dark tunnel ceiling y 4.12. |
| Kit parts | none — 100 % custom vertex-colour geometry |
| Palette / style | Pale cream-grey stone (same pair palette) with soot gradients, dark mortar cores, charred timber, slate heap sheets; ragged stepped wall tops, arrow slits in tower (+Z x −6.95 at y 5.3 & 7.4; +X at y 6.1, z −7.0), gapped plinth, 8 grass tufts, 3 moss cushions. |

### State tris / bounds / colliders

| State | LOD0 / LOD1 tris | Bounds | Size W×H×D | Height | Colliders | GLB KB L0/L1 |
| :--- | ---: | :--- | :--- | ---: | ---: | ---: |
| `ruined` | 29 722 / 396 | [−9.895, 0, −9.896] → [9.886, 12.298, 11.412] | 19.78 × 12.30 × 21.31 | 12.30 | 8 | 3847.9 / 26.4 |

| # | Collider (box) | Notes |
| ---: | :--- | :--- |
| 1 | (0.2, 1.6, −9.4) 14.8 × 3.2 × 1.05 | back curtain wall |
| 2 | (−9.4, 1.65, 2.2) 1.05 × 3.3 × 14.6 | left curtain wall |
| 3 | (9.4, 1.35, 0) 1.05 × 2.7 × 19.0 | right curtain wall |
| 4 | (−6.55, 1.55, 9.4) 5.75 × 3.1 × 1.0 | front-left wall |
| 5 | (6.55, 1.05, 9.4) 5.75 × 2.1 × 1.0 | front-right wall |
| 6 | (−7.2, 5.5, −7.2) 4.4 × 11.0 × 4.4 | tower stump |
| 7 | (−2.775, 3.15, 9.3) 1.85 × 6.3 × 2.0 | left gate pier |
| 8 | (2.775, 2.65, 9.3) 1.85 × 5.3 × 2.0 | right gate pier |

### Ruin layout summary (`COLLAPSE_STORY.md` §7, `QWEN_NOTES.md`)

- **Gatehouse (+Z, z 8.3..10.3):** two ragged piers at x = ±2.775 (half 0.925 × 1.0), left top 5.7–6.45 m, right top 4.7–5.45 m; 11-block double-face stone voussoir arch (inner r 1.5, outer 1.85, spring y 2.8, apex ≈ 4.3/4.65, keystone top); jamb pillars x ±1.675; dark tunnel ceiling y 4.12 + passage floor strip; fallen blocks at (1.35,10.75), (2.35,10.95), (0.65,11.15), (−1.9,10.8); charred portcullis beams inside/at foot; passage clear x −1.5..+1.5.
- **Tower stump (back-left, −7.2, −7.2, 4.4 m square):** ragged crown 8.1–11.4 m (back/left high, front/right low), dark interior plug y 7.55, arrow slits on +Z (x −6.95, y 5.3 & 7.4) and +X (y 6.1, z −7.0), gapped plinth front/right, charred beams to 12.3 m, leaning rafter (−5.4..−4.5, 0.3..4.6, −4.4..−5.05).
- **Curtain walls (ragged stepped tops, breaches):** back x −5..9.4 at z −9.4 (breach x ≈ 3.4..5.4 → h ≈ 0.7); left z −5..9.4 at x −9.4 (breach z ≈ 1.8..3.8 → h ≈ 0.6, taller near tower/corner); right z −9.4..9.4 at x 9.4 (low 0.5–2.6 with tall fragment z ≈ −1.5 to ~3.8 m and collapsed stretch z ≈ 3.2..6.2); front-left x −9.4..−3.7 at z 9.4 (breach x ≈ −7.4..−5.6); front-right x 3.7..9.4 at z 9.4 (mostly 0.4–2.2, low near x ≈ 7.2).
- **Courtyard:** earth slab 17.2 × 17.2 (top y 0.04); 9 worn paving slabs along gate path (z 7.6..0.2) + 8 flag patches; rubble fields (stone×tile): gatehouse inner (3.7,6.0) 15×6; centre-left (−2.8,1.2) 17×7; tower foot (−5.0,−3.8) 12×4; right breach (7.6,−2.2) 14×5; front-right (6.4,8.0) 13×5; back-left inner (−4.4,−1.8) 7×2; two grounded slate heaps: **(−2.45, 6.35)** 2.65 × 2.35 m yaw 16° rise 0.86; **(2.75, −2.6)** 2.15 × 2.5 m yaw −28° rise 0.74; 6 charred beams; 8 grass tufts, 3 moss cushions.
- **Soot centres (builder `SOOT`):** [0, 3.5, 9.3] r 4.5 s 0.85 (gate); [−7.2, 8.0, −7.2] r 5.0 s 0.7 (tower); [3.5, 1.2, 4.5] r 4.5 s 0.55 (courtyard).
- **LOD1 cues:** tower block + stepped crown, gatehouse piers + dark arch + spandrel, 7 wall slabs, 2 slate heap slabs, 6 rubble boxes, 2 beams (396 tris).

### Files

- Builder `build_ruined_castle.mjs`; libs `lib_wave2.mjs` + `lib_faith.mjs`.
- Godot dir `aether/assets/models/pairs/c1-faith-a/ruined_castle/`: `ruined_castle.json`, `ruined_castle_validation.json`, `ruined_castle_ruined.tscn`, `ruined_castle_ruined_lod0.glb(+.import)`, `ruined_castle_ruined_lod1.glb(+.import)`.
- Layer-1: same + `ruined_castle_ruined_lod1_raw.glb`.
- Renders: `ruined_castle_ruined_quad.png`, `ruined_castle_ruined_lod1_quad.png`, `ruined_castle_continuity_strip.png`.

---

## A.7 QA status — `c1-faith-a`

### Lead visual audit verdicts (binding; per lead audit brief)

| Asset / state | Lead verdict | Note |
| :--- | :--- | :--- |
| `church` under_construction, intact | **PASS** | — |
| `church` damaged | **MINOR** | Too close to intact at distance |
| `church` destroyed | **NEEDS REWORK (visual)** | Collapsed roof/spire reads as pleated card fans; LOD1/destroyed tower flat beige/blue, lost masonry vcol → **NEEDS DETAIL** |
| `chapel` intact, damaged, destroyed | **PASS** | — |
| `bell_tower` intact | **PASS** | — |
| `bell_tower` damaged | **MINOR** | Too close to intact at distance |
| `bell_tower` destroyed | **NEEDS REWORK (visual)** | Collapsed spire reads as pleated card fan; destroyed/LOD1 tower flat beige/blue (lost masonry vcol) → **NEEDS DETAIL** |
| All destroyed/LOD1 towers | **NEEDS DETAIL** | Flat beige/blue; per-block masonry variation lost in destroyed states + LOD1 |
| `crypt`, `graveyard`, `ruined_castle` | **Builder-reported PASS; not yet lead-audited** | Renders inspected by builder (`log.md` §8.2–8.3); lead audit pending |

> Note: the worktree docs (`log.md` §7–8, `decision.md` §9–10, `PICKUP.md`) record the builder's own PASS verdicts on all 24 Wave 1 + 14 Wave 2 renders. The lead audit above is stricter and supersedes for shipping decisions.

### Remaining weaknesses recorded in worktree docs

- **Slate tile rows** read as large flat bands at close range (flat-shaded pack roof, no textures); destroyed spire chunks read as stepped/corrugated wedges up close, torn ends jagged but square-section.
- **Roof regrade** is medium-deep steel blue (could be slightly greyer); weather streaks are thin quads that vanish in LOD1.
- **Chapel destroyed** is deliberately a low rubble field (max 2.11 m) — low silhouette at far LOD swap.
- **LOD1 gables/roofs** are simple slabs; windows are colour patches.
- **Crypt:** stone reads pale warm-grey under key light (shared palette); damaged right-wall crack is narrow (roof hole reads best from side/iso); destroyed broken arch = jamb + 4 cantilevered voussoirs; slate heaps are overlapping square tiles.
- **Graveyard:** at **5 992 / 6 000** tris (no headroom); markers are simple bevelled boxes/prisms; stone still pale warm-grey in direct sun; greenery only small tufts; LOD1 markers are plain boxes.
- **Ruined castle:** at **29 722 / 30 000** tris (no headroom); courtyard centre fairly bare; walls pale cream-grey; ragged tops read well from 60 m; broken spandrel asymmetric by design; LOD1 coarse slabs (396 tris).

### Known fixes pending (c1)

1. Church/bell_tower `damaged`: increase distance readability vs intact (stronger damage silhouette, larger/simplified LOD1 damage patches, more soot/char contrast).
2. Church/bell_tower `destroyed`: rebuild collapsed slate/spire pieces as irregular broken masses (not pleated stepped fans); restore per-block masonry vcol (vary stone colours, dark mortar, soot) in destroyed states and in LOD1 towers (currently flat beige/blue).
3. Lead audit of `crypt`, `graveyard`, `ruined_castle` pending; crypt masonry tone/crack readability; graveyard/castle need triangle headroom freed before adding detail.
4. Carry masonry vcol variation into all destroyed-* LOD1s.

---

# PART B — `c2-defence` (Defence: watchtower, walls, gate, barricades)

## B.0 Shared pipeline, files, commands, pass counts

### Tooling files (`<wt>/assets/tools/asset-pipeline/pairs/c2-defence/`)

| File | Lines | Role |
| :--- | ---: | :--- |
| `lib_c2.mjs` | 473 | Copy of `gate/lib_gate.mjs` with fixed roots (`ASSETS` up 4 levels, `GATE_MODELS = assets/models/pairs/c2-defence`, `GODOT_MODELS = aether/assets/models/pairs/c2-defence`), configurable `materialName` (default `aether_vcol`), adds `mulBasis` |
| `lib_kit.mjs` | 134 | Copy of `gate/lib_megakit.mjs` (MegaKit loader; `KIT_ROOT` up 5 levels); read-only kit |
| `lib_def.mjs` | 593 | Shared palette `P`, `LOD1`/`setLod1`, `STATS`/`mark`, `addLathe`, `addDiamond`, `addStone` (3-tone face grading + bevel), `addStoneRing` (per-side offsets, mortar core, `coreH`/`gap`/`mossy`), `kitColor`/`scorchAt`, `addLadder`, `addBanner`, `addLantern`, `addShield`, `addBarrel`, `addCrate`, `addSack`, `addRubblePile` (anchor chunks + chips), `addFallenBeam`, `addRuinWall`, `addTileHeap`, `tscnText`, `finalizeAsset` |
| `build_watchtower.mjs` | 567 | Watchtower builder (4 states) |
| `build_walls.mjs` | 528 | Wall builder (`--only straight\|corner`); `TILE = {len 4.0, thick 0.84, courses 5, courseH 0.50, wallTop 2.5, walkTop 2.62, merlonTop 3.36}`; corner `LEG_A0 1.02, LEG_A1 4.0` |
| `build_gate.mjs` | 512 | Gate builder (`--only house\|leaf`); `G = {halfW 3.0, halfD 1.5, pierIn 1.2, pierH 4.2, courses 7, courseH 0.6, lintelY 3.15, clearance 2.95, merlonTop 4.86, leafW 2.4, leafH 3.0, leafT 0.14}`; `LEAF = {w 2.4, h 3.0, t 0.14}` |
| `build_barricades.mjs` | 785 | Barricade builder (`--only stakes\|cheval\|cart`); `ST` budget 3000 lod1 40; `CH` budget 2500 lod1 40; `CA` budget 5000 lod1 45 |
| `validate_c2.mjs` | 190 | Validator with per-asset `SPECS` (budget, footprint, spill, clearance bands, closed checks, destroyed clear bands); writes `validation_report.json` + per-asset `<id>_validation.json` (Godot + layer-1) |
| Docs | — | `QWEN_NOTES.md` (163 lines; collapse story in §2.1–§2.6 and §5.1–§5.4), `decision.md` (§§1–6), `log.md` (§§1–9), `HANDOFF.md`; no `COLLAPSE_STORY.md` in c2 — collapse narrative lives in `QWEN_NOTES.md`; root `PICKUP.md` |

### Palette / style (lib_def.mjs `P`)

- **Stone:** 5-tone grey `#888175 / #706b60 / #989083 / #797367 / #59554c`, `stoneMoss #546047`, `stoneDark #423e37`, `stoneLight #9b9486`, **dark mortar `#26221d`**, `step #847d71`; per-block 3-tone (lighter top 1.12, shadowed underside 0.68), bevel highlight, moss/soot/recess, bird-moss and weathering.
- **Roofs (red-brown/grey weathered):** `roofTile #6c3e2d`, `roofTileDark #3e241c`, `roofTileGrey #5b544d`, `moss #4c5934`; `MI_RoundTiles` regraded from pack orange to weathered red-brown/grey per tile 3-tone + rows/streaks/moss/dark tiles; `MI_RockTrim` upper spire cap → grey-brown shingle stone; `MI_MetalOrnaments` → dark weathered lead/iron.
- **Timber/iron/cloth:** timber `#5b3f27 / #3a2918 / #7a5a37 / #615a4e / #94764c`; char `#201a16`, soot `#14110e`, ash `#383532`; iron `#292b31`, ironLight `#575b63`, **ironRust `#7a4a2e`**; cloth red `#8f3a32`, blue `#3f5e86`, gold `#c9a24a`, cream `#d8ccb0`; plaster `#c9bb9e`, straw `#c2a05a`, rope `#a08a62`.

### Commands (run from `<wt>/` — note path is `assets/tools/...`, not from `assets/` as in c1)

```bash
node assets/tools/asset-pipeline/pairs/c2-defence/build_watchtower.mjs
node assets/tools/asset-pipeline/pairs/c2-defence/build_walls.mjs
node assets/tools/asset-pipeline/pairs/c2-defence/build_gate.mjs
node assets/tools/asset-pipeline/pairs/c2-defence/build_barricades.mjs
node assets/tools/asset-pipeline/pairs/c2-defence/validate_c2.mjs       # exit 0 on pass
node assets/tools/asset-pipeline/verify-glb.mjs --profile vcol <wt>/aether/assets/models/pairs/c2-defence/<id>   # per-asset profile pass
godot --headless --path aether --import                                  # writes .import beside GLBs
```

### Recorded validator / verification results

| Asset | Validator checks (per-asset JSON) | `verify-glb --profile vcol` | Godot `.import` | Renders |
| :--- | ---: | ---: | ---: | ---: |
| `watchtower` | 97 | 12/12 GLBs | 8 | 8 |
| `wall_straight` | 96 | 12/12 | 8 | 8 |
| `wall_corner` | 95 | 12/12 | 8 | 8 |
| `gate_house` | 98 | 12/12 | 8 | 8 |
| `gate_leaf` | 98 | 12/12 | 8 | 8 |
| `barricade_stakes` | 95 | 8/8 | 8 | 8 |
| `barricade_cheval` | 95 | 8/8 | 8 | 8 |
| `barricade_cart` | 95 | 8/8 | 8 | 8 |
| **Total** | **769/769 PASS, exit 0** (`validation_report.json`) | **64/64 GLBs** (12/12 per Wave 1 asset, 8/8 per barricade) | **64** | **64 PNGs** (all `verify-png` VALID) |

History recorded: Wave 1 (5 assets) 484/484 (40 renders: 20 LOD0 + 20 LOD1); barricades added 285 checks → **769/769** (+24 renders). `validate_c2.mjs` checks per state: metadata id/kind/region/pivot/facing/footprint/lod, GLB vcol profile (COLOR_0, texture-free, white baseColor, no meshopt/quantization, one mesh/primitive/shared material, roughness 0.68–0.85, metallic 0), budget, LOD1 lighter, ground pivot (`min y ≥ −0.01`), pivot placement (centre tolerance or outer-corner `pivotAt [0,0]` within 0.65 m), metadata tri counts (±1 % for degenerate tris), height/bounds match, GLB spill allowance, `.tscn` wiring (LOD0+LOD1, `visibility_range_begin`, collider count), layer-1 copies, **clearance bands free of colliders**, solid-wall coverage (wall_straight intact), closed-leaf collider spans opening (gate_leaf), footprint-centre spread ≤ 2.0 m across states.

### Deliverable layout (all 8 assets)

- **Layer-1:** `<wt>/assets/models/pairs/c2-defence/<id>/` — `<id>_<state>_lod0.glb`, `_lod1.glb`, `_lod1_raw.glb`, `<id>_<state>.tscn`, `<id>.json`, `<id>_validation.json`.
- **Godot:** `<wt>/aether/assets/models/pairs/c2-defence/<id>/` — same minus `_lod1_raw.glb`, plus one `<glb>.import` per GLB (8 per asset). Scenes `res://assets/models/pairs/c2-defence/<id>/<id>_<state>.tscn` (LOD0 + LOD1 with `visibility_range_begin = 55.0 / 45.0 / 40.0`; one `StaticBody3D` + `BoxShape3D` per collider).
- **Metadata JSON keys:** `asset_id, name, kind, units, pair, source_pack, pivot, facing, door_direction, footprint, region_tag, material, [tile/tile_module_m/tile_notes/mount_points/ladder/door_clearance/opening/gate_leaf_placement/hinge_offset_m/open_angle_deg/placement], lod, states.<state>{scene, glb_lod0, glb_lod1, lod1_begin_distance_m, triangles_lod0, triangles_lod1, triangle_budget, bounds_min, bounds_max, size, height, colliders[], lod1_bounds_max_y, [door_clearance / breach_clearance / roof_breach_center / closed / walkable / note]}`.

### Render pattern (64 PNGs in `pairs/c2-defence/renders/`, all 1280×800)

- `<asset>_<state>_quad.png` (LOD0) and `<asset>_<state>_lod1_quad.png` (LOD1) for all 8 assets × 4 states (`under_construction`, `intact`, `damaged`, `destroyed`). Camera `quad`, `--vcol`, sequential non-headless viewer.
- No continuity strips in c2 (c1 has 2).

---

## B.1 `watchtower` — defence tower

| Field | Value |
| :--- | :--- |
| id / kind | `watchtower` / `defence_tower` |
| Description | 4 × 4 m stone ground storey (5 × 0.5 m courses) + timber/plaster kit upper storey (8 panels, windows/shutters), corbelled gallery ring at 2.5 m with ladder gap, round pack roof with iron weather vane (13.40 m), red/gold swallowtail banner. |
| Pivot / axes | Ground centre of 4.0 × 4.0 m wall square (wall centre planes x = ±2, z = ±2); `+Z` = door, ladder, banner. |
| Footprint / tile | `width 4.0, depth 4.0, wall_w 4, wall_d 4`; `tile_module_m 4`; gallery overhang 0.40 m → 4.8 m; roof overhang 5.65 m diameter. `tile_notes`: gallery outer edge at ±2.40; roof eave radius 2.83; keep 2.4 m clear around footprint for ladder/props on +Z. |
| Key heights | stone storey 0–2.50 m; upper storey 2.50–5.62 m (`wallTop = stoneH 2.5 + storey 3.12`); roof eave 5.62–12.41 m (`roofRise 6.79`); vane top 13.40 m. |
| Budget / LOD1 begin | **18 000** / **55 m** |
| Door / ladder / mounts | Door clearance `x −0.56..0.56, z 2.0, height 2.05` (geometry door gap x −0.74..0.74, `doorH 2.0`). Ladder `x 1.35, foot_z 3.22, gallery_y 2.50` (leaning ladder right of door). Mount points: `banner_top [−0.55, 4.78, 2.50]`, `vane_top [0, 13.45, 0]`, `door_center [0, 0, 2.0]`. |
| Region tag | `temperate_village` (`region_tags_note`: single vcol material works in all biomes; primary tag matches `house_01`) |
| Kit parts | MegaKit wall panels (wide window + shutters front-left, straight front-right, uneven brick back-left, thin window back-right, wood-grid/straight sides), door frame/leaf, `Roof_Tower_RoundTiles` |
| Palette / style | Weathered grey stone base, plaster/timber upper storey, red-brown/grey kit roof, red/gold banner, shields, lantern, barrel/crate/sack props, weathered vane. |

### States

| State | LOD0 / LOD1 tris | Bounds min → max | Size W×H×D (m) | Height (m) | Colliders | GLB KB L0/L1 |
| :--- | ---: | :--- | :--- | ---: | ---: | ---: |
| `under_construction` | 10 888 / 2 450 | [−2.774, 0, −2.6] → [2.782, 11.91, 3.214] | 5.56 × 11.91 × 5.81 | 11.91 | 5 | 1470.3 / 162.1 |
| `intact` | 16 938 / 2 752 | [−2.825, 0, −2.988] → [2.837, 13.4, 3.232] | 5.66 × 13.40 × 6.22 | 13.40 | 5 | 2511.4 / 201.4 |
| `damaged` | 17 956 / 2 784 | [−2.825, 0, −2.988] → [3.81, 13.4, 3.36] | 6.63 × 13.40 × 6.35 | 13.40 | 5 | 2634.9 / 197.9 |
| `destroyed` | 11 332 / 1 560 | [−3.65, 0, −2.665] → [4.617, 3.763, 3.548] | 8.27 × 3.76 × 6.21 | 3.76 | 2 | 1539.3 / 101.3 |

`lod1_bounds_max_y`: UC 11.91, intact 12.67, damaged 12.67, destroyed 3.56. Damaged metadata `roof_breach_center = [1.1, 7.72, 0.7]`.

### Colliders

| State | # | Colliders |
| :--- | ---: | :--- |
| `under_construction` | 5 | (0,1.25,−2) 4.5×2.5×0.5 back · (−2,1.25,0) 0.5×2.5×4.5 left · (2,1.25,0) 0.5×2.5×4.5 right · (−1.485,1.25,2) 1.53×2.5×0.5 front-left · (1.485,1.25,2) 1.53×2.5×0.5 front-right (door gap x −0.72..0.72 between front pieces; SPEC clear band x −0.55..0.55, z 1.75..2.25, h 2.0) |
| `intact` | 5 | Same footprint, height 5.62: (0,2.81,−2) 4.5×5.62×0.5 · (−2,2.81,0) 0.5×5.62×4.5 · (2,2.81,0) 0.5×5.62×4.5 · (−1.485,2.81,2) 1.53×5.62×0.5 · (1.485,2.81,2) 1.53×5.62×0.5 |
| `damaged` | 5 | Right wall split: (2,2.81,−0.55) 0.5×5.62×3.4; back, left, front-left, front-right same as intact |
| `destroyed` | 2 | (0,0.75,0) 4.5×1.5×4.5 stump · (2.9,0.5,−1.5) 2.6×1.0×2.8 collapsed roof heap |

Clear band applied by validator: doorway `x −0.55..0.55, z 1.75..2.25, h 2.0` for UC/intact/damaged.

### Collapse story summary (`QWEN_NOTES.md` §2.1)

- **UC → intact:** stone courses rise to 5 full (2.5 m; front door gap x −0.74..0.74); 3 panels + stud frame complete to 8 panels with frames/shutters + corner posts/braces; gallery completes deck/railing (ladder gap front x 0.92..1.78); roof skeleton (king pole + 8 rafters + octagonal ring purlins at 2 lifts + battens) gets `Roof_Tower_RoundTiles` + eave trim + vane; scaffold/stacks/ladder removed; props + banner stay.
- **Intact → damaged:** roof breach centred **(1.10, wallTop+2.10 = 7.72, +0.70)** (radius ~1.15–1.95 noisy) removes tiles over front-right sector; dark attic interior + 4 charred rafters + 8 torn tile stubs + scorched vane (char 0.4). Upper-storey right-front bay panel (`r2` at x +2, z +1) blown out: 3 broken charred studs at (half, 2.5+0.3..0.45, 0.55/1.45/2.6) + exposed framing. Stone base right face skip blocks (half > x 0.35..1.7, course ≥ 1; rectangular breach above plinth up to ~2.4 m). Gallery: right rail removed, front-right post/rail segment missing, timbers charred; ladder broken; banner tattered 0.55. Rubble: at breach (half+0.75, 1.0) 15 stones + 9 tiles + 4 chips; under hole (1.1, 0.7) 6 stones + 4 tiles; 2 fallen beams.
- **Damaged → destroyed:** roof fully lost → two collapsed tiled sheet heaps on ground: main at **(2.45, −1.35)** 2.0 × 2.45 m rising 0.86 m (collider 2 covers x 1.6..4.2, z −2.9..−0.1); small spill (−1.75, +1.8); fallen rafters/king pole/iron vane; upper-storey wall panel lying flat at **(−2.1, 0.34, 1.05)** rot ~[−86°, 10°, 6°]. Stone stump: 3 ragged courses (0–1.5 m) + back-left corner fragment to 2.3 m + loose rim stones; interior ash pit + 4 charred floor boards + rubble mound (40 stones, 22 tiles, 8 chips) + inner pile; 8 charred studs standing 0.45–1.25 m; 4 fallen beams; broken ladder; torn banner; 3 crate planks; 2 loose stones. Total height **3.76 m** (was 13.40 m).

### Files

- Builder `build_watchtower.mjs`; libs `lib_def.mjs`, `lib_c2.mjs`, `lib_kit.mjs`.
- Godot `aether/assets/models/pairs/c2-defence/watchtower/`: `watchtower.json`, `watchtower_validation.json`, 4 `.tscn`, 8 GLBs + 8 `.import`; layer-1 adds 4 `_lod1_raw.glb`.
- Renders: `watchtower_<state>_quad.png` + `watchtower_<state>_lod1_quad.png`.

---

## B.2 `wall_straight` — curtain wall straight tile

| Field | Value |
| :--- | :--- |
| id / kind | `wall_straight` / `defence_wall` |
| Description | 4.0 m straight curtain-wall module: 5 stone courses + projecting plinth, wall-walk slab + planks, 8 merlons with cap stones, arrow slits with sills, banner + shield + lantern on +Z, moss, end through-stone quoins. |
| Pivot / axes | Ground centre of the 4.0 m run: `x −2..2, z −0.42..0.42`. Symmetric in Z (outer face = +Z by convention; banner/slits on +Z). |
| Footprint / tile | `width 4.0, depth 0.84`; `TILE = {len 4.0, thick 0.84, courses 5, courseH 0.50, wallTop 2.5, walkTop 2.62, merlonTop 3.36}`. `tile`: `module_m 4`, `axis X`, `snap`: "centre-to-centre **4.0 m along X**, same z; chain any count. Rotation 90° turns the run onto Z." `occupancy`: x −2.0..2.0, z −0.42..0.42 (height 3.36 m). |
| Budget / LOD1 begin | **15 000** / **45 m** |
| Door / breach | n/a solid wall; damaged has walkable breach (`breach_clearance x −0.58..0.58, z 0, height 2.5`). |
| Kit parts | none — custom bevelled stone + kit-free geometry |
| Palette / style | Varied grey stone with dark joints, moss bands, weathered staining, per-merlon tone/tilt/moss, end quoins, red/gold banner, shield, lantern. |

### States

| State | LOD0 / LOD1 tris | Bounds min → max | Size W×H×D (m) | Height (m) | Colliders | GLB KB L0/L1 |
| :--- | ---: | :--- | :--- | ---: | ---: | ---: |
| `under_construction` | 2 700 / 780 | [−2.662, 0, −0.676] → [3.123, 2.0, 1.163] | 5.79 × 2.00 × 1.84 | 2.00 | 2 | 353.2 / 47.7 |
| `intact` | 5 206 / 844 | [−2.016, 0, −0.592] → [2.074, 3.445, 0.86] | 4.09 × 3.45 × 1.45 | 3.45 | 1 | 686.8 / 51.6 |
| `damaged` | 4 690 / 740 | [−2.228, 0, −1.259] → [2.212, 3.445, 1.27] | 4.44 × 3.45 × 2.53 | 3.45 | 2 | 638.2 / 47.7 |
| `destroyed` | 3 990 / 476 | [−2.445, 0, −1.306] → [2.535, 1.956, 1.048] | 4.98 × 1.96 × 2.35 | 1.96 | 1 | 559.6 / 32.2 |

`lod1_bounds_max_y`: UC 2.0, intact 3.29, damaged 3.28, destroyed 1.96. (Design merlon top 3.36 m; GLB bounds height 3.45 m includes banner/cap.)

### Colliders

| State | # | Colliders |
| :--- | ---: | :--- |
| `under_construction` | 2 | (0,0.95,0) 4×1.9×0.84 wall · (−2.3,0.4,0.8) 1.6×0.8×1.0 shoring/pile |
| `intact` | 1 | (0,1.68,0) 4×3.36×0.84; validator confirms solid coverage × ±1.9, z ±0.38 |
| `damaged` | 2 | (−1.29,1.68,0) 1.42×3.36×0.84 + (1.29,1.68,0) 1.42×3.36×0.84 → collider-free breach x −0.58..0.58 (validator clear band x −0.58..0.58, z −0.4..0.4, h 2.4) |
| `destroyed` | 1 | (0,0.55,0) 4×1.1×1.0 |

### Collapse story summary (`QWEN_NOTES.md` §2.2)

- **UC → intact:** plinth + 5 courses rise (UC: back 3rd course ragged, front 4 of 5; thin mortar-core band shows above ragged back course); timber shoring removed; walkway slab + planks completed; 4+4 merlons with plinths/caps/moss; arrow slits (x −1.45/+1.45 front, +0.35 back), banner x 0.25, 2 shields, lantern, moss feet; end through-stone quoins at x ±1.83.
- **Intact → damaged:** walkable breach centred **x 0, z 0, y 1.55**: plinth gap |x| < 0.72; body skip |along| < 0.86 front / 0.55 back (+0.1 upper courses); walkway gap −0.72..+0.72; only merlons at x ±1.5 survive (inner two ±0.5 gone); 3 charred stubs; fallen beam; fallen merlon at **(0.25, 0.18, 1.0)**; rubble flanks (±1.35) + near-breach stones; banner moved to x 1.2, tattered 0.4. Colliders split at x ±0.58 leaving breach free.
- **Damaged → destroyed:** lower plinth fragments + 2-course hump left (x < −0.75..−2.0 front) + short right stub (x > 1.15 front); charred stubs at −1.5/−1.2/+1.45; 2 fallen beams; 2 fallen merlon blocks + 2 broken cap slabs + 4 jagged stub-top chunks; rubble spread x ±1.9 (34 stones/cap chunks + chips) + side piles (−1.75, 0.65)/(1.7, −0.6). Height **1.96 m**.

### Files

- Builder `build_walls.mjs` (`--only straight`); libs `lib_def.mjs`, `lib_c2.mjs`, `lib_kit.mjs`.
- Godot `aether/assets/models/pairs/c2-defence/wall_straight/`: `wall_straight.json`, `wall_straight_validation.json`, 4 `.tscn`, 8 GLBs + 8 `.import`; layer-1 adds 4 `_lod1_raw.glb`.
- Renders: `wall_straight_<state>_quad.png` + `wall_straight_<state>_lod1_quad.png`.

---

## B.3 `wall_corner` — L corner with bastion

| Field | Value |
| :--- | :--- |
| id / kind | `wall_corner` / `defence_wall` |
| Description | L-shaped curtain-wall corner with round 12-sided stone bastion drum (centre 0.66, 0.66; r 0.80) and tiled conical shingle cap + iron finial (6.48 m); two legs with walkway, merlons, inner parapet lip, banners, shield, arrow loops/slits, moss. |
| Pivot / axes | Ground level at the **OUTER corner** of the L `(0,0,0)`; all geometry extends into **+X and +Z**. Outer faces toward −X and −Z. |
| Footprint / tile | `width 4, depth 4, arm_thickness 0.84, arm_length 4`; L occupies x 0..4 × z 0..0.84 and x 0..0.84 × z 0..4; arm legs `LEG_A0 1.02, LEG_A1 4.0`. `tile`: `module_m 4`, `snap`: "Place corner with its outer corner at the wall-line intersection. Straight segment A (rot 0) centre = **(6.0, 0, 0.42)**. Straight segment B (rotY 90, run along Z) centre = **(0.42, 0, 6.0)**." `occupancy`: x 0..4.0, z 0..4.0 (arm strips 0.84 wide); `height_bastion_finial 6.48`. |
| Budget / LOD1 begin | **15 000** / **45 m** |
| Door / breach | n/a solid; damaged has walkable breach on **X leg near bastion** (`breach_clearance x 1.56..2.28, z 0.42, height 2.5`; validator SPEC clear band x 1.70..2.24, z 0.04..0.80, h 2.4; collider gap x 1.56..2.28). |
| Kit parts | none |
| Palette / style | Varied grey stone blocks with dark joints, moss, bastion arris per-face variation, 7-row grey-brown shingle cap, dark iron finial, red/gold banners, blue shield. |

### States

| State | LOD0 / LOD1 tris | Bounds min → max | Size W×H×D (m) | Height (m) | Colliders | GLB KB L0/L1 |
| :--- | ---: | :--- | :--- | ---: | ---: | ---: |
| `under_construction` | 3 450 / 1 078 | [−0.122, 0, −0.122] → [4.014, 2.704, 4.015] | 4.14 × 2.70 × 4.14 | 2.70 | 3 | 446.8 / 65.0 |
| `intact` | 8 038 / 1 564 | [−0.288, 0, −0.288] → [4.016, 6.48, 4.015] | 4.30 × 6.48 × 4.30 | 6.48 | 3 | 1051.6 / 94.7 |
| `damaged` | 7 752 / 1 476 | [−0.474, 0, −0.288] → [4.015, 5.158, 4.048] | 4.49 × 5.16 × 4.34 | 5.16 | 4 | 1042.9 / 91.7 |
| `destroyed` | 5 856 / 766 | [−0.212, 0, −0.203] → [4.0, 2.7, 4.0] | 4.21 × 2.70 × 4.20 | 2.70 | 3 | 808.5 / 50.0 |

`lod1_bounds_max_y`: UC 2.71, intact 6.48, damaged 4.87, destroyed 2.7.

### Colliders

| State | # | Colliders |
| :--- | ---: | :--- |
| `under_construction` | 3 | (0.84,1.3,0.84) 1.68×2.6×1.68 bastion · (2.43,0.95,0.42) 3.14×1.9×0.84 X leg · (0.42,0.95,2.43) 0.84×1.9×3.14 Z leg |
| `intact` | 3 | (0.84,2.6,0.84) 1.68×5.2×1.68 · (2.43,1.68,0.42) 3.14×3.36×0.84 · (0.42,1.68,2.43) 0.84×3.36×3.14 |
| `damaged` | 4 | bastion (0.84,2.6,0.84) 1.68×5.2×1.68; X leg split: (1.21,1.68,0.42) 0.7×3.36×0.84 + (3.14,1.68,0.42) 1.72×3.36×0.84 (gap x 1.56..2.28); Z leg whole (0.42,1.68,3.14) 0.84×3.36×1.72 |
| `destroyed` | 3 | (0.9,1,0.9) 2.2×2×2.2 bastion stump · (2.55,0.5,0.42) 2.9×1×0.9 X leg · (0.42,0.5,2.55) 0.9×1×2.9 Z leg |

### Collapse story summary (`QWEN_NOTES.md` §2.3)

- **UC → intact:** bastion drum rises 2.6 → 4.3 m + 7-row shingle cap + cornice + finial (6.48); X leg 2–3 courses → 5 full + walkway/merlons/inner parapet lip; Z leg 3 → 5; shoring/piles removed; arrow loops on bastion (180°/225°/270°) + leg slits; banners/shield/moss; end quoins at x/z 3.83; inner corbels under walkway.
- **Intact → damaged:** bastion cap broken: capDrop 0.55, scorch/charred tiles 0.55, darken 0.2, snapped finial stub; leg breaches **X leg centred x 1.85** (gap ~±0.6 full height, sparser on Z leg top) and **Z leg centred z 3.25** (gap full height except some upper retention); world skip along = 2.51 + local; walkway gaps around each breach; merlons removed; charred stubs at (1.3,0.3,0.42)/(2.35,0.3,0.48)/(0.5,1.4,3.77); rubble at (1.85,0.55), (1.85,0.15), (0.6,3.25), (1.75,1.75); fallen beam + merlon block near X breach; fallen merlon at (0.35,2.35) + 6 fallen cap tiles ringing bastion; banner on Z leg tattered 0.35. **Only the X-leg breach is collider-free (x 1.70..2.24); Z-leg collider stays whole.**
- **Damaged → destroyed:** bastion stump 1.6 m + 8 jagged rim stones (0.28–0.44 tall); leg fragments: plinth course with random holes + single upper course on x < ~1.8 (noisy) or z 2.75..3.6 front; 5 charred studs; 2 fallen beams; 3 fallen merlons/blocks + 2 loose stones + 9 scattered cap tiles around bastion; rubble piles (1.05,1.05) 30, (2.6,0.55) 18, (0.55,2.6) 18 with chips. Height **2.70 m**.

### Files

- Builder `build_walls.mjs` (`--only corner`); libs `lib_def.mjs`, `lib_c2.mjs`, `lib_kit.mjs`.
- Godot `aether/assets/models/pairs/c2-defence/wall_corner/`: `wall_corner.json`, `wall_corner_validation.json`, 4 `.tscn`, 8 GLBs + 8 `.import`; layer-1 adds 4 `_lod1_raw.glb`.
- Renders: `wall_corner_<state>_quad.png` + `wall_corner_<state>_lod1_quad.png`.

---

## B.4 `gate_house` — gatehouse

| Field | Value |
| :--- | :--- |
| id / kind | `gate_house` / `defence_gate` |
| Description | Two bevelled stone piers (x ±1.2..±3.0, 7 courses to 4.2 m), stone lintel with relieving arch of 7 pale wedge voussoirs + raised keystone + carved boss on both faces, dark passage ceiling + flagstones + joists, iron portcullis teeth, 12 merlons, banner/lanterns/shields. |
| Pivot / axes | Ground centre of the 6.0 × 3.0 m gatehouse (`x −3..3, z −1.5..1.5`); `+Z` front face; passage runs along Z. |
| Footprint / tile | `width 6.0, depth 3.0`, piers x −3..−1.2 and 1.2..3.0; merlons/parapet at z ±1.23. `tile`: `module_m 4.0`, `snap`: "Piers centre at x = ±2.13 and z = 0, placed by its own 6.0 m footprint centred on the gate opening. Clear 2.5 m of wall-line either side. Straight wall A centre = **(5.0, 0, 1.5 + 0.42)** etc. Height 4.86 m." `occupancy`: x −3.0..3.0, z −1.5..1.5, height 4.86 m. |
| Opening / gate leaf | `opening`: x −1.2..1.2, z −1.5..1.5, **clear_height 2.95**, lintel underside y **3.15**, portcullis tooth bottom y **2.63**. Colliders leave x −1.26..1.26 clear under lintel. `gate_leaf_placement`: `closed_center [0, 0, 0.55]`, hinge axis local Z through leaf −X edge (x = −1.2 from leaf centre). Pair with `gate_leaf` 2.4 × 3.0 m. |
| Budget / LOD1 begin | **15 000** / **55 m** |
| Region tag | `temperate_village` |
| Kit parts | none (custom bevelled geometry) |
| Palette / style | Grey stone with dark joints, pale voussoirs, rusted iron portcullis (`ironRust`), flagstone threshold, red/gold banner, 2 lanterns, 2 shields, moss, barrel. |

### States

| State | LOD0 / LOD1 tris | Bounds min → max | Size W×H×D (m) | Height (m) | Colliders | GLB KB L0/L1 |
| :--- | ---: | :--- | :--- | ---: | ---: | ---: |
| `under_construction` | 3 708 / 1 020 | [−3.066, 0, −2.431] → [3.205, 3.4, 2.8] | 6.27 × 3.40 × 5.23 | 3.40 | 6 | 483.7 / 62.9 |
| `intact` | 9 660 / 1 980 | [−3.054, 0, −1.605] → [3.078, 4.97, 2.12] | 6.13 × 4.97 × 3.73 | 4.97 | 3 | 1269.7 / 122.2 |
| `damaged` | 11 028 / 2 020 | [−3.05, 0, −2.423] → [3.056, 4.97, 2.653] | 6.11 × 4.97 × 5.08 | 4.97 | 3 | 1474.6 / 125.2 |
| `destroyed` | 6 506 / 1 032 | [−3.446, 0, −2.63] → [3.602, 3.09, 2.618] | 7.05 × 3.09 × 5.25 | 3.09 | 3 | 903.0 / 65.2 |

`lod1_bounds_max_y`: UC 3.4, intact 4.88, damaged 4.88, destroyed 3.01.

### Colliders & door clearance

| State | # | Colliders | Door clearance |
| :--- | ---: | :--- | :--- |
| `under_construction` | 6 | piers (−2.13,1.2,0) 1.74×2.4×3.0 and (2.13,1.6,0) 1.74×3.2×3.0; 4 shoring posts (±1.02,1.5,±1.05) 0.24×3×0.24 | x −0.9..0.9, z −1.5..1.5, h 2.8 walkable (validator band x −0.84..0.84, z ±1.5, h 2.6) |
| `intact` | 3 | (−2.13,2.1,0) 1.74×4.2×3.0 left pier · (2.13,2.1,0) 1.74×4.2×3.0 right pier · (0,3.68,0) 2.52×1.05×3.0 lintel | x −1.2..1.2, z −1.5..1.5, h 2.95 walkable (colliders clear x −1.26..1.26 under 3.15 m lintel; validator band h 2.9) |
| `damaged` | 3 | left pier capped: (−2.13,1.85,0) 1.74×3.7×3.0; right pier (2.13,2.1,0) 1.74×4.2×3.0; lintel (0,3.68,0) 2.52×1.05×3.0 | same as intact (passage stays clear) |
| `destroyed` | 3 | left stub (−2.13,0.85,0) 1.74×1.7×3.0 · right stub (2.13,0.95,0) 1.74×1.9×3.0 · fallen lintel (0.1,0.28,−1.15) 4.6×0.56×0.8 | x −1.2..1.2, z −0.7..1.5, h 2.2 walkable (rear half blocked by fallen lintel; validator band same) |

### Collapse story summary (`QWEN_NOTES.md` §2.4)

- **UC → intact:** right pier 4 courses / left 3 → 7 courses to 4.2 m + stone plugs/top; shoring + scaffold removed; lintel faces + relieving arches on both faces; passage ceiling + flagstone slabs + 4 ceiling joists; portcullis complete; hinges; parapet kerbs + 12 merlons; banner/lanterns/shields/moss.
- **Intact → damaged:** impact centre **(−1.35, 3.5, +1.2)** (left front upper): left pier top course partial loss (hash 0.55 of blocks on course 6); left half of lintel faces removed (front a < −0.25 c ≥ 1 or a < −0.6; back a < −0.25 c ≥ 1); arch voussoirs broken on left on both faces; timber lintel snapped left stub charred; left corbel hanging; 3 charred stubs; portcullis bent (left teeth deflected, extra lower rail); left merlons removed (px −2.2..−0.2); houseTop gaps left/edges; fallen merlon at (−2.0, 0.2, half+0.75 = 2.25); rubble front-left (−2.2, half+0.62 = 2.12) 16 + back-left (−2.1, −half−0.55) 12; banner tattered 0.5; passage clear.
- **Damaged → destroyed:** piers stumped at 4 courses (~2.4 m) / 3 courses (~1.8 m depending skip) with plugs + 4 capstones each; arches gone; passage flagstones only rear-most (skip −1.3..0.9 removes front flagstones); fallen lintel beam split at x ≈ −0.1 into two charred pieces across rear z ≈ −1.1..−1.2 (front half z −0.7..1.5 walkable); 3 snapped splinters + 3 fallen voussoirs/keystone outside front (z ≈ 2.05–2.2); charred wall-plate stubs at x ±1.25..1.3, z ±1.3; rubble piles (−2.3,1.9) 18, (2.3,−1.9) 18, (0,−0.2) 12, (−1.6,−1.6) 14 with chips; broken banner on ground at (−1.4, 0.12, 2.2). Height **3.09 m**.

### Files

- Builder `build_gate.mjs` (`--only house`); libs `lib_def.mjs`, `lib_c2.mjs`, `lib_kit.mjs`.
- Godot `aether/assets/models/pairs/c2-defence/gate_house/`: `gate_house.json`, `gate_house_validation.json`, 4 `.tscn`, 8 GLBs + 8 `.import`; layer-1 adds 4 `_lod1_raw.glb`.
- Renders: `gate_house_<state>_quad.png` + `gate_house_<state>_lod1_quad.png`.

---

## B.5 `gate_leaf` — gate leaf

| Field | Value |
| :--- | :--- |
| id / kind | `gate_leaf` / `defence_gate_leaf` |
| Description | 2.4 × 3.0 × 0.14 m timber gate leaf: 6 vertical planks, back battens + diagonal brace, 3 riveted iron straps (3 rust-varied segments + 6 rivets each + curled hooks) + 2 edge straps, 3 hinge knuckles/pins on −X edge, knocker plate + boss + 12-segment ring. |
| Pivot / axes | Ground centre of the 2.4 × 3.0 m leaf (`x −1.2..1.2, z −0.07..0.07`); front face +Z (iron straps); swings about hinge edge at **x = −1.2**. |
| Footprint | `width 2.4, depth 0.22, height 3.0` (leaf thickness 0.14; GLB bounds include straps/knocker). `hinge_offset_m [−1.2, 0, 0]`. `open_angle_deg {closed: 0, inward_open: −96}`. |
| Placement | Closed: centre **(0, 0, 0.55)** inside `gate_house`; rotate about local hinge line `x = −1.2` to open inward (towards −Z). |
| Budget / LOD1 begin | **6 000** / **45 m** |
| Kit parts | none (custom bevelled geometry in MegaKit palette) |
| Palette / style | Timber plank tones + grain streaks, dark rust-varied iron straps, ironLight rivets/knocker, charred splinter chips on damaged, dark wood shards on destroyed. |

### States

| State | LOD0 / LOD1 tris | Bounds min → max | Size W×H×D (m) | Height (m) | Colliders | GLB KB L0/L1 |
| :--- | ---: | :--- | :--- | ---: | ---: | ---: |
| `under_construction` | 924 / 168 | [−1.195, 0, −0.075] → [1.517, 3.0, 0.54] | 2.71 × 3.00 × 0.62 | 3.00 | 1 | 122.4 / 11.3 |
| `intact` | 2 348 / 264 | [−1.307, 0, −0.135] → [1.195, 3.0, 0.175] | 2.50 × 3.00 × 0.31 | 3.00 | 1 | 314.2 / 17.1 |
| `damaged` | 1 440 / 228 | [−1.19, 0, −0.11] → [1.162, 3.356, 0.711] | 2.35 × 3.36 × 0.82 | 3.36 | 1 | 192.7 / 14.9 |
| `destroyed` | 604 / 108 | [−1.242, 0, −0.775] → [1.055, 0.468, 0.718] | 2.30 × 0.47 × 1.49 | 0.47 | 1 | 80.5 / 7.7 |

### Colliders / clear bands

| State | # | Collider (box) | Flags |
| :--- | ---: | :--- | :--- |
| `under_construction` | 1 | (0, 1.25, 0) 2.4 × 2.5 × 0.34 | `closed: false, walkable: false` — unfinished leaf blocks opening |
| `intact` | 1 | (0, 1.5, 0) 2.4 × 3.0 × 0.22 | `closed: true, walkable: false`; validator checks collider spans 2.4 × 3.0 opening |
| `damaged` | 1 | (−0.1, 1.5, 0) 2.2 × 3.0 × 0.24 | `closed: false`; collider kept for gameplay unless swapped to destroyed (note: full leaf footprint kept) |
| `destroyed` | 1 | (0, 0.14, 0) 2.2 × 0.28 × 1.2 | low step (top of debris 0.24 m; game may drop it); **clear band air above leaf x −1.0..1.0, z −0.5..0.5, y 0.4..2.2 free of colliders** (validator) |

### Collapse story summary (`QWEN_NOTES.md` §2.5)

- **UC → intact:** bottom/left planks + 2 stiles + rails completed to 6 full planks; leaning spare planks/trestle/mallet/strap/rivets/shavings removed; 3 iron straps, 2 edge straps, 3 hinge knuckles at x −1.24, knocker plate + boss + 12-segment ring; back battens + diagonal brace.
- **Intact → damaged:** lower-right corner broken away: plank 5 (x 0.8..1.2) gone entirely; plank 4 snapped to 74 % height with 3 jagged splinter teeth (tip up to y 3.36); lower strap y 0.42 missing on the right part; right band ends shortened (x1 = 1.2 − 0.28); torn strap hangs in 2 bent segments from (0.5, 0.42) to ground; dangling rivet; right edge strap bent; splinter boards + 6 dark chips at foot; back battens shortened.
- **Damaged → destroyed:** leaf knocked flat: 5 plank pieces on ground (lengths 0.46–1.02 m, thickness ~0.10, centre y 0.06–0.07, yaw 8°/24°/−32°/62°/−62°); hinge stub at **(−1.14, 0.24, 0)** with bent strap to ground; 2 torn band sections on ground; 5 scattered rivets; 14 wood shards; height **0.47 m**.

### Files

- Builder `build_gate.mjs` (`--only leaf`); libs `lib_def.mjs`, `lib_c2.mjs`, `lib_kit.mjs`.
- Godot `aether/assets/models/pairs/c2-defence/gate_leaf/`: `gate_leaf.json`, `gate_leaf_validation.json`, 4 `.tscn`, 8 GLBs + 8 `.import`; layer-1 adds 4 `_lod1_raw.glb`.
- Renders: `gate_leaf_<state>_quad.png` + `gate_leaf_<state>_lod1_quad.png`.

---

## B.6 `barricade_stakes` — stake palisade (Wave 1 deferred, built in follow-up)

| Field | Value |
| :--- | :--- |
| id / kind | `barricade_stakes` / `defence_barricade` |
| Description | 15-stake sharpened palisade along X with twin ledger rails behind, diagonal brace, 2 front riveted iron bands, rope lashings, foot stones, red streamer on +Z. |
| Pivot / axes | Ground centre of the 3.0 × 0.6 m footprint; palisade along X; `+Z` = approach (iron bands + streamer). |
| Footprint | `width 3.0, depth 0.6` (foot stones/debris spill to ~3.2 × 1.2 m). Height intact **1.64 m** (stake tips). Source pack string (metadata): "Medieval Village MegaKit (Prop_Wagon) + custom bevelled geometry" — geometry is custom; kit wagon not used. |
| Budget / LOD1 begin | **3 000** / **40 m** |
| Region tag | `temperate_village` |
| Palette / style | Varied timber tones, charred tips, rusted iron bands, red streamer, grey soot-graded stones, ash patches. |

### States, colliders, clear bands

| State | LOD0 / LOD1 tris | Bounds | Size W×H×D (m) | Height | Collider (1 box) | GLB KB L0/L1 |
| :--- | ---: | :--- | :--- | ---: | :--- | ---: |
| `under_construction` | 1 380 / 451 | [−1.533, 0, −0.638] → [1.524, 1.564, 0.653] | 3.06×1.56×1.29 | 1.56 | (−0.5, 0.66, 0) 2.42×1.32×0.50 | 184.8 / 29.8 |
| `intact` | 1 668 / 448 | [−1.519, 0, −0.508] → [1.469, 1.642, 0.486] | 2.99×1.64×0.99 | 1.64 | (0, 0.78, 0) 3.0×1.56×0.62 | 229.5 / 30.3 |
| `damaged` | 1 344 / 472 | [−1.461, 0, −0.523] → [1.49, 1.55, 0.545] | 2.95×1.55×1.07 | 1.55 | (0, 0.72, 0) 2.92×1.44×0.62 | 181.7 / 31.8 |
| `destroyed` | 1 360 / 524 | [−1.674, 0, −0.545] → [1.554, 0.56, 0.582] | 3.23×0.56×1.13 | 0.56 | (0, 0.17, 0) 2.95×0.34×0.86 | 185.8 / 35.4 |

`lod1_bounds_max_y`: UC 1.56, intact 1.64, damaged 1.55, destroyed 0.56. **Destroyed clear band:** `x −1.5..1.5, z −0.65..0.65, y 0.6..2.0` free of colliders (walkable over debris).

### Collapse story summary (`QWEN_NOTES.md` §5.1)

- **UC:** 7 stakes set on twin sill beams (x −1.38…0.0), ledger propped on trestle posts, loose stakes/planks/coil/mallet/stones to the right.
- **Intact:** 15 stakes (r ~0.09–0.11, heights 1.17–1.33 + 0.27–0.34 tips), 2 rear ledger rails (z −0.16, y 0.46/1.04) + diagonal brace, 2 front iron bands (y 0.40/0.96), 6 rope lashings, 5 foot stones, red streamer (x 0.88).
- **Damaged:** left 5 stakes hold, centre snapped at 0.58 m (stump at x −0.2), right stakes (x 0.44/0.88) lean outward ±0.3 m with snapped stump at x 1.33; ledger left section sagging, right section dropped to ground; band left half + hanging torn strip; fallen stakes at (0.25, 0.4)/(1.08, −0.36); rubble + chips.
- **Destroyed:** 5 charred stumps (x −1.25…1.38, h 0.2–0.42), 4 fallen split stakes across field, 3 broken ledger pieces, torn band + 5 rivets, rope scrap, rag, 2 ash patches, 6 sooty stones + 2 charcoal chunks + 2 anchors + 12 chips; max debris height 0.56 m.

### Files

- Builder `build_barricades.mjs` (`--only stakes`); libs `lib_def.mjs`, `lib_c2.mjs` (uses `mulBasis`).
- Godot `aether/assets/models/pairs/c2-defence/barricade_stakes/`: `barricade_stakes.json`, `_validation.json`, 4 `.tscn`, 8 GLBs + 8 `.import`; layer-1 adds 4 `_lod1_raw.glb`.
- Renders: `barricade_stakes_<state>_quad.png` + `_lod1_quad.png`.

---

## B.7 `barricade_cheval` — cheval-de-frise

| Field | Value |
| :--- | :--- |
| id / kind | `barricade_cheval` / `defence_barricade` |
| Description | Cheval-de-frise: 6 crossed sharpened stake pairs (X in the Y-Z plane) on a central spine at y 0.72, 2 ground runners at z ±0.41, rope lashings, iron staples/band, chock stones, red strips on right pair. |
| Pivot / axes | Ground centre of 3.0 × 1.0 m footprint; spine along X; symmetric in Z. |
| Footprint | `width 3.0, depth 1.0` (rubble spill to ~3.2 × 1.9 m). Intact height **1.51 m** (tip tops). |
| Budget / LOD1 begin | **2 500** / **40 m** |
| Region tag | `temperate_village` |
| Palette / style | Varied timber, charred tips/stumps, rusted straps, red cloth strips, graded stones, ash patches. |

### States, colliders, clear bands

| State | LOD0 / LOD1 tris | Bounds | Size W×H×D (m) | Height | Collider (1 box) | GLB KB L0/L1 |
| :--- | ---: | :--- | :--- | ---: | :--- | ---: |
| `under_construction` | 1 208 / 443 | [−1.504, 0, −0.634] → [1.569, 1.491, 0.71] | 3.07×1.49×1.34 | 1.49 | (−0.28, 0.64, 0) 2.42×1.28×0.86 | 161.2 / 29.4 |
| `intact` | 1 292 / 400 | [−1.494, 0, −0.672] → [1.49, 1.51, 0.66] | 2.98×1.51×1.33 | 1.51 | (0, 0.72, 0) 3.0×1.44×0.92 | 175.2 / 27.1 |
| `damaged` | 1 204 / 460 | [−1.516, 0, −0.829] → [1.569, 1.491, 0.767] | 3.08×1.49×1.60 | 1.49 | (0, 0.62, 0) 2.95×1.24×0.90 | 162.3 / 30.7 |
| `destroyed` | 1 392 / 532 | [−1.618, 0, −0.829] → [1.531, 0.554, 1.099] | 3.15×0.55×1.93 | 0.55 | (0, 0.18, 0) 2.95×0.36×0.98 | 189.5 / 35.7 |

`lod1_bounds_max_y`: 1.49 / 1.51 / 1.49 / 0.55. **Destroyed clear band:** `x −1.5..1.5, z −0.8..0.8, y 0.6..2.0` free of colliders.

### Collapse story summary (`QWEN_NOTES.md` §5.2)

- **UC:** one runner laid (z +0.41), second runner on ground at z −0.55; spine resting on two stone trestles (x −0.95 / 0.05, y 0.56); 3 crossed pairs at x −1.28/−0.76/−0.26 (2 lashed); loose leaning stakes at x 0.36/0.6 + 2 lying; coil/mallet/chips.
- **Intact:** 2 ground runners (z ±0.41), central spine y 0.72–0.74, 6 crossed pairs at x −1.28/−0.77/−0.26/0.25/0.76/1.27 (each two beams from z ±0.41 ground to tips near z ∓0.30, heights 1.22–1.34 + tips), 6 rope lashings, 2 iron staples, spine band, 4 chock stones, red strips on right pair.
- **Damaged:** spine snapped at x ≈ 0.05; left 3 pairs hold (x −1.28/−0.76/−0.26, two lashed); right pair at x 0.72 snapped to 0.6 m stump, companion beam leaning outward; 2 fallen stakes (0.98, −0.42)/(1.28, 0.18); torn band + 4 rivets; chock stones displaced.
- **Destroyed:** 4 charred stumps (h 0.22–0.34), 5 fallen shafts across field, 4 broken spine/runner pieces, torn band + rivets, rope scrap, rag, 2 ash patches, 6 sooty stones + 2 charcoal + 2 anchors + 12 chips; max height 0.55 m.

### Files

- Builder `build_barricades.mjs` (`--only cheval`); libs `lib_def.mjs`, `lib_c2.mjs`.
- Godot `aether/assets/models/pairs/c2-defence/barricade_cheval/`: `barricade_cheval.json`, `_validation.json`, 4 `.tscn`, 8 GLBs + 8 `.import`; layer-1 adds 4 `_lod1_raw.glb`.
- Renders: `barricade_cheval_<state>_quad.png` + `_lod1_quad.png`.

---

## B.8 `barricade_cart` — overturned cart barricade

| Field | Value |
| :--- | :--- |
| id / kind | `barricade_cart` / `defence_barricade` |
| Description | Overturned wagon barricade: MegaKit `Prop_Wagon` (1672 tris) scaled 0.75, rolled 90° onto its side across X; driven stakes + brace, 3 stacked crates + 3 sacks on +Z shoulder, front iron band + lashings, stones/coil/streamer. |
| Pivot / axes | Ground centre of the 3.2 × 1.8 m footprint; wagon long axis along X; `+Z` = crates/sacks shoulder. |
| Footprint | `width 3.2, depth 1.8` (debris spill to ~3.4 × 2.4 m). Intact height **1.63 m**. |
| Budget / LOD1 begin | **5 000** / **45 m** |
| Region tag | `temperate_village` |
| Source / style | MegaKit `Prop_Wagon` (LOD0 only) + custom bevelled crates/sacks/stakes; timber/rope/straw tones (darkened ropes/sacks/grain after round 2), rusted bands, sooty stones + charcoal + ash patches on destroyed. |

### States, colliders, clear bands

| State | LOD0 / LOD1 tris | Bounds | Size W×H×D (m) | Height | Colliders | GLB KB L0/L1 |
| :--- | ---: | :--- | :--- | ---: | :--- | ---: |
| `under_construction` | 2 448 / 180 | [−1.792, 0, −0.872] → [1.645, 1.04, 1.088] | 3.44×1.04×1.96 | 1.04 | 1: (−0.15, 0.68, 0.12) 2.95×1.36×1.70 | 399.4 / 12.1 |
| `intact` | 2 842 / 180 | [−1.713, 0, −0.608] → [1.736, 1.63, 1.155] | 3.45×1.63×1.76 | 1.63 | 2: (0, 0.8, 0) 3.05×1.6×1.35 + (0.9, 0.42, 0.68) 1.0×0.84×0.72 | 454.8 / 12.0 |
| `damaged` | 2 688 / 192 | [−1.668, 0, −0.561] → [1.67, 1.446, 1.506] | 3.34×1.45×2.07 | 1.45 | 2: (0, 0.74, 0) 2.95×1.48×1.30 + (0.86, 0.4, 0.68) 1.0×0.8×0.76 | 402.8 / 12.8 |
| `destroyed` | 3 862 / 180 | [−1.724, 0, −0.872] → [1.631, 0.809, 1.566] | 3.35×0.81×2.44 | 0.81 | 1: (0, 0.37, 0) 3.05×0.74×1.55 | 590.8 / 12.0 |

`lod1_bounds_max_y`: UC 1.04, intact 1.24, damaged 1.14, destroyed 0.59. **Destroyed clear band:** `x −1.55..1.55, z −0.9..0.9, y 0.9..2.0` free of colliders (climbable rubble low step). LOD1 wagon is a shaped stand-in (ribs, wheel discs, axle, cargo), 180 tris.

### Collapse story summary (`QWEN_NOTES.md` §5.3)

- **UC:** kit `Prop_Wagon` upright on wheels (scale 0.68, yaw 78°, centred x −0.35), 3 planks leaned on the front, half-made crate at (1.05, 0.48), 2 sacks + rope coil + mallet + 5 blocking stones.
- **Intact:** `Prop_Wagon` scaled 0.75, rolled 90° onto its side, long axis along X (height 1.46, depth 1.15, length 3.02); 2 driven stakes + vertical brace left/right; crates at (0.76/1.24/0.84, z 0.52–0.78); 3 sacks at (−0.74…−1.14, z 0.66–0.72); front iron band (y 0.64) + 2 lashings; stones/coil/streamer.
- **Damaged:** wagon askew (yaw 84°, roll 86°) with the **upper/right wheel triangles filtered out of the kit part**; detached broken lying wheel (r 0.44, 10-seg rim, 4 spokes, hub, iron tyre strips) at **(1.15, 0.75, 0.98)**; one crate smashed (+2 loose boards), second crate survives; 1 sack burst with grain mound/spill at (−0.35, 0.78) + kernels; torn band pieces + lashing; charred treatment 0.38; rubble/chips.
- **Destroyed:** same kit wagon squashed vertically (squashY 0.56 → height ~0.80, char 0.62) with 2 charred beams across the bed; detached broken wheel at (1.1, 0.84); broken wheel/board pieces; 3 crate slabs + smashed crate box; 2 burst sacks + grain spill; 3 fallen stakes; torn bands + 5 rivets; rope; rag; 2 ash patches; 7 sooty stones + 2 charcoal + 2 anchors + 14 chips; max height **0.81 m**.

### Files

- Builder `build_barricades.mjs` (`--only cart`); libs `lib_def.mjs`, `lib_c2.mjs`, `lib_kit.mjs` (`Prop_Wagon`).
- Godot `aether/assets/models/pairs/c2-defence/barricade_cart/`: `barricade_cart.json`, `_validation.json`, 4 `.tscn`, 8 GLBs + 8 `.import`; layer-1 adds 4 `_lod1_raw.glb`.
- Renders: `barricade_cart_<state>_quad.png` + `_lod1_quad.png`.

---

## B.9 QA status — `c2-defence`

### Lead visual audit verdicts (binding; per lead audit brief)

| Asset / state | Lead verdict | Note |
| :--- | :--- | :--- |
| `watchtower` under_construction, intact, damaged | **PASS** | — |
| `watchtower` destroyed (+ LOD1) | **FATAL** | Open dark tray/box + hovering posts; no ash cone / roof ring |
| `wall_straight` all 4 states | **PASS** | — |
| `wall_corner` intact | **PASS** | — |
| `wall_corner` damaged | **MINOR** | Clean rectangular holes |
| `wall_corner` destroyed | **NEEDS DETAIL** | Dark-tray + posts motif |
| `gate_house` intact, damaged | **NEEDS DETAIL** | Missing readable portcullis grille / arch ring; banner overlap; bright threshold slab |
| `gate_house` destroyed | **FATAL** | Hollow box stubs + floating beams |
| `gate_leaf` all 4 states | **PASS** | — |
| `barricade_stakes`, `barricade_cheval` all states | **PASS** | Builder-reported PASS; lead audit PASS |
| `barricade_cart` intact, destroyed | **PASS** | — |
| `barricade_cart` damaged | **MINOR (too subtle)** | Damage delta is too faint |
| `barricade_cart` destroyed LOD1 | **NEEDS DETAIL** | Featureless boxes |

> Builder-side docs (`QWEN_NOTES.md` §2.6/§5.4, `log.md` §8–9, `PICKUP.md`) record **all 64 renders PASS** (including 40 Wave 1 + 24 barricade renders, every PNG opened and inspected, `verify-png` VALID). The lead audit above is stricter and supersedes for shipping; fixes are pending.

### Remaining weaknesses recorded in worktree docs

- **Watchtower:** roof cone still has vertical plank-like banding from pack tile UVs (flat-shaded); upper `MI_RockTrim` spire is grey-brown but smooth (no shingle geometry); destroyed central ash pit slightly boxy from straight above; roof heaps read as sheets. LOD1 is a stand-in (cone + kit panels).
- **Walls:** `wall_corner` bastion stump is a smooth 12-sided cylinder up close (only colour variation + rim stones on drum); `wall_straight` UC still shows a thin mortar-core band above the ragged 3rd back course; merlon caps simple slabs.
- **Gate house:** pier tops (destroyed/UC) are stone-plugged with capstones but still follow block-grid silhouette; passage interior plain dark stone; lintel reads as block course + arch dressing.
- **Gate leaf:** straps/rivets are flat boxes/diamonds (no round rivet heads); knocker ring is faceted 12-beam; LOD1 drops plank grain.
- **Barricades:** small budgets (2.5k/3k) keep stylised mid-poly; no fine plank grain on stakes/cheval beams; cart uses 1672-tri kit wagon in LOD0 only and a box stand-in in LOD1; squashed wagon in destroyed reads slightly as a plank bed from straight above; destroyed stones render lighter than charcoal under key light; rope lashings are 2-wrap collars; wheel is a faceted 10-segment ring.
- All LOD1s use bevel-free boxes/colour patches (expected).

### Known fixes pending (c2)

1. **`watchtower_destroyed` (+ LOD1) — FATAL:** replace open dark tray/box stub + hovering posts with a grounded ragged stone stump, ash cone/roof ring (collapsed roof ring + fallen tile heaps), non-hovering charred stubs; verify the flat fallen upper wall panel and roof tile sheet heaps read as debris, not trays.
2. **`wall_corner_destroyed` — NEEDS DETAIL:** remove dark-tray + posts motif; add ragged bastion stump stones and more masonry vcol/rim detail. **`wall_corner_damaged` — MINOR:** ragged (non-rectangular) breach edges/crumbling blocks around the clean holes.
3. **`gate_house_destroyed` — FATAL:** replace hollow box stubs + floating beams with ragged pier stumps carrying cores/capstones, grounded split lintel beam pieces and splinters, fallen voussoirs; no floating geometry.
4. **`gate_house` intact/damaged — NEEDS DETAIL:** make the portcullis grille and arch ring read clearly from the front; resolve banner overlap with the lintel/parapet; darken/weather the bright threshold slab.
5. **`barricade_cart` damaged:** strengthen damage read (more than one wheel/crate/sack cue); **destroyed LOD1:** give the wagon stand-in shaped detail (currently featureless boxes; docs say ribbed but lead audit flags it).
6. Carry masonry vcol variation (not flat beige/blue) through all destroyed states and LOD1s (consistent with c1 finding).

---

# PART C — Cross-pair notes

## C.1 Palette & visual language

| Aspect | `c1-faith-a` | `c2-defence` |
| :--- | :--- | :--- |
| Roofs | Blue-grey slate: `slate #1f2c3c`, `slateDark #101923`, `slateLight #324459`, `slateMoss #2d4034`; kit tiles regraded per tile ignoring pack hue; crypt custom staggered slate | Weathered red-brown/grey tiles: `roofTile #6c3e2d`, `roofTileDark #3e241c`, `roofTileGrey #5b544d`; `MI_RoundTiles` regraded to red-brown/grey; bastion cap shingled grey-brown |
| Stone | 5-tone cream-grey (`#7e786a`…`#56524a`), `stoneLight #9d9687`, `stoneDark #423e38`, dark mortar `#26231e` | 5-tone grey (`#888175`…`#59554c`), `stoneLight #9b9486`, `stoneDark #423e37`, dark mortar `#26221d` |
| Timber / iron | `#5a3d24/#372515/#75552f/#5f564a`, `iron #2e3036`, `ironLight #6a6d74` | `#5b3f27/#3a2918/#7a5a37/#615a4e/#94764c`, `iron #292b31`, `ironLight #575b63`, `ironRust #7a4a2e` |
| Accents | Gold `#cfa64a`, bronze `#8c6931`, blue/red/gold banners, stained glass blue/ruby/amber/teal/violet/green | Red `#8f3a32`, blue `#3f5e86`, gold `#c9a24a`, cream `#d8ccb0`, straw `#c2a05a` |
| Style contract | One white PBR vcol material, roughness 0.8, metallic 0, zero textures, one mesh/primitive/node per state, authored LOD1, `gltfpack -noq -kn -km -si 1.0`; all `region_tag: temperate_village` | Identical contract. `c2` palette is explicitly "matches `house_01` so the defence kit shares one family" |
| Fire / damage language | Soot gradients via `scorchAt`; charred timbers `char/charMid/soot`; slate heaps `addSlateHeap`; ruin walls `addRuinWall`; rubble with anchor chunks + slate tiles | Same via `lib_def.mjs`: `scorchAt`, `addRuinWall`, `addTileHeap`, `addRubblePile` with anchor chunks + chips; ash patches |

## C.2 c2 tiling constants for `village_dwarf` / 8-layout walls & gates

All rotations in the f1 layouts are multiples of 90° so transformed AABBs stay exact (`VILLAGE_LAYOUTS.md` placement rules).

| Asset | Module / pivot | Snap / tiling rule | Collider / clearance contract |
| :--- | :--- | :--- | :--- |
| `wall_straight` | 4.0 m run, pivot ground centre; occupies x −2.0..2.0, z −0.42..0.42 | Centre-to-centre **4.0 m along X**, same z; chain any count; rotY 90° turns run onto Z. Height 3.36 m merlon top (bounds 3.45). | Intact: 1 collider 4×3.36×0.84. Damaged: 2 colliders split at x ±0.58 → walkable breach x −0.58..0.58 (z ±0.4, h 2.4). Destroyed: 1 low collider 4×1.1×1.0. |
| `wall_corner` | Pivot at **outer corner (0,0,0)**; arms **+X and +Z** to 4.0 m, thickness 0.84 (legs 1.02..4.0); bastion centre (0.66,0.66) r 0.80; bastion finial 6.48 m | Place outer corner at wall-line intersection. **Straight A** (rot 0) centre = **(6.0, 0, 0.42)**. **Straight B** (rotY 90) centre = **(0.42, 0, 6.0)**. Occupies x 0..4.0, z 0..4.0 (arm strips 0.84 wide). | Intact: 3 colliders (1.68×5.2×1.68 bastion, legs 3.14×3.36×0.84). Damaged: 4 colliders, X-leg gap x 1.56..2.28 (walkable; validator band 1.70..2.24, z 0.04..0.80, h 2.4), Z-leg collider whole. Destroyed: 3 low colliders (heights 2.0 / 1.0 / 1.0). |
| `gate_house` | 6.0 × 3.0 m, pivot ground centre (x −3..3, z −1.5..1.5); piers x ±1.2..±3.0, pier centres ±2.13; module 4 m | "Placed by its own 6.0 m footprint centred on the gate opening. **Clear 2.5 m of wall-line either side.** Straight wall A centre = **(5.0, 0, 1.5 + 0.42 = 1.92)** etc. Height 4.86 m" (bounds 4.97). | Passage x −1.2..1.2 along Z, clear height 2.95 m, lintel underside 3.15 m; colliders 2 piers (1.74×4.2×3.0) + lintel (2.52×1.05×3.0), leaving x −1.26..1.26 clear. UC: 6 colliders incl. 4 shoring posts, passage x −0.84..0.84 clear (validator band, h 2.6); metadata clearance x −0.9..0.9, h 2.8. Damaged: 3 colliders, passage clear, left pier capped 3.7 m. Destroyed: 3 colliders (stubs 1.7/1.9 m + fallen lintel 4.6×0.56×0.8 at z −1.15); front half passage z −0.7..1.5 walkable (h 2.2). Validator clear bands: UC x ±0.84 z ±1.5 h 2.6; intact/damaged x ±1.2 z ±1.5 h 2.9; destroyed x ±1.2 z −0.7..1.5 h 2.2. |
| `gate_leaf` | 2.4 × 3.0 × 0.14 m leaf; pivot ground centre; **hinge edge x = −1.2**; front +Z | **Closed centre (0, 0, 0.55)** inside `gate_house` (near the +Z front of the passage); rotate about local hinge line `x = −1.2`; inward open `−96°` (towards −Z). | Intact/UC/damaged closed: 1 collider spanning 2.4×3.0 opening (intact 2.4×3.0×0.22; UC 2.4×2.5×0.34; damaged 2.2×3.0×0.24 kept, 2.35×3.36×0.82 bounds). Destroyed: low step collider (0,0.14,0) 2.2×0.28×1.2; clear air band x −1.0..1.0, z −0.5..0.5, y 0.4..2.2. |
| `watchtower` | 4.0 × 4.0 m wall square, pivot ground centre; `tile_module_m 4`; door/ladder/banner +Z | `tile_notes`: gallery outer edge ±2.40, roof eave radius 2.83; keep **2.4 m clear** around footprint for ladder + props on +Z. | Door clearance `x −0.56..0.56, z 2.0, h 2.05`; validator doorway band x −0.55..0.55, z 1.75..2.25, h 2.0 (UC/intact/damaged). Ladder x 1.35, foot z 3.22, gallery y 2.5. Colliders 5 (UC/intact/damaged), 2 destroyed. |
| `barricade_stakes` | 3.0 × 0.6 m, pivot ground centre, palisade along X, bands/streamer +Z | Blocks along X, walk around ends. | 1 collider/state: 2.42×1.32×0.5 (UC, center x −0.5), 3.0×1.56×0.62 (intact), 2.92×1.44×0.62 (damaged), 2.95×0.34×0.86 (destroyed, clear band x ±1.5, z ±0.65, y 0.6..2.0). |
| `barricade_cheval` | 3.0 × 1.0 m, pivot ground centre, spine along X, symmetric Z | Blocks along X. | 1 collider/state: 2.42×1.28×0.86 (UC, x −0.28), 3.0×1.44×0.92 (intact), 2.95×1.24×0.9 (damaged), 2.95×0.36×0.98 (destroyed, clear band x ±1.5, z ±0.8, y 0.6..2.0). |
| `barricade_cart` | 3.2 × 1.8 m, pivot ground centre, wagon along X, crates/sacks +Z | Blocks along X. | 1–2 colliders/state: 2.95×1.36×1.7 (UC, center z 0.12); 3.05×1.6×1.35 + cargo 1.0×0.84×0.72 (intact); 2.95×1.48×1.3 + cargo 1.0×0.8×0.76 (damaged); 3.05×0.74×1.55 (destroyed, clear band x ±1.55, z ±0.9, y 0.9..2.0). |

## C.3 How c2 assets (and c1) connect to the village layouts

Source: `f1-world-a/aether/assets/models/pairs/f1-world-a/VILLAGE_LAYOUTS.md` (the 8-layout plan; `village_dwarf` is the only live layout JSON/scene, 22 instances, 45 merged box colliders per `VILLAGE_LAYOUTS.md` — `decision.md` says 60, stale — 146 114 / 150 000 tris incl. LODs).

- **Pair C group:** `C = c1-faith-a (church, chapel, bell_tower) + c2-defence (watchtower, wall_straight, wall_corner, gate_house, gate_leaf)`. In `village_dwarf` **Plot C** is reserved at **NW center (−15.0, 18.8), size 9.0 × 6.0 m, bounds x −19.5..−10.5, z 15.8..21.8**, labelled `plot_c_chapel_walls`, assets `['chapel', 'wall_straight', 'wall_corner', 'gate_house']` — status "reserved — swap-in later (wave 1 pair C)". No c1/c2 scene is placed in `village_dwarf.tscn` yet; the f1 `ruined_church` landmark + `dwarf_shrine` currently anchor that corner.
- **8-layout placement map for c2 / c1** (all layouts reserve spots, not yet built except `village_dwarf`):
  - `village_dwarf` (#0, SUNLIT_WILDS ring 0 45–250 m): Plot C NW = chapel + wall_straight + wall_corner + gate_house.
  - `village_wilds_hamlet` (#1): none from Pair C listed.
  - `village_canyon_camp` (#2, BASALT_CANYONS ring 1 250–440 m): c2 wall_straight/corner chain + gate_house (canyon gate) + gate_leaf implied; a1-homes ×2 damaged.
  - `village_crystal_hold` (#3, CRYSTAL_HIGHLANDS ring 2 440–610 m): c1 chapel + bell_tower; c2 wall segments.
  - `village_ash_refuge` (#4, ASH_RIFT ring 3 610–750 m): c2 full wall/gate ring + watchtower; c1? (only ruined_church from f1 placed now).
  - `outpost_wilds_border` (#5, SUNLIT_WILDS/BASALT border): c2 watchtower + wall_straight ×4.
  - `outpost_canyon_crossing` (#6, BASALT/CRYSTAL border): c2 gate_house/gate_leaf + walls.
  - `outpost_rift_picket` (#7, CRYSTAL/ASH border): c2 wall_straight ×6 + watchtower; c1 chapel (field shrine).
- **Rules that matter when wiring c2 walls/gates into a layout:**
  1. Snap `wall_straight` centres every **4.0 m along X** at the same z (rotY 90° along Z); `wall_corner` pivot is its **outer corner**, with straight A centre at `(corner + 6.0, 0, corner + 0.42)` and straight B at `(corner + 0.42, 0, corner + 6.0)`; `gate_house` replaces one 4 m wall bay centre and is placed by its own 6.0 m footprint centred on the gate opening, keeping **2.5 m of wall line clear either side**; pair `gate_leaf` closed at `(0, 0, 0.55)` relative to gate centre, hinge x = −1.2, open inward −96°.
  2. All instances must rotate in **90° steps** so transformed box colliders stay exact AABBs; doors/gate passages face a plaza/road with the door-clearance rectangle kept free of other footprints, roads and the green (validator-enforced in f1).
  3. `gate_house` passage is **x ±1.2, clear height 2.95 m**; keep the path/road aligned to the passage axis. `watchtower` needs **2.4 m clear** around its footprint for the +Z ladder and props; `gate_leaf` destroyed and barricades are low-step/climbable (colliders 0.28 / 0.34–0.74 m high) with clear air bands.
  4. Village budget is ≤ **150 000** tris including LODs; c2 walls are lightweight (LOD0 3.99–8.04k, LOD1 0.48–1.56k per module) and LOD1 distances are 40 m (barricade stakes/cheval), 45 m (walls, gate_leaf, barricade_cart), 55 m (watchtower, gate_house). `village_dwarf` currently uses f1 `prop_barricade` (570/96 tris) ×6; c2 `barricade_stakes`/`cheval`/`cart` are drop-in upgrades/substitutes for those perimeter slots (not yet referenced in `VILLAGE_LAYOUTS.md`).
  5. f1 docs use the path template `res://assets/models/pairs/pairs/<pair>/...tscn` (double `pairs/`) — the actual implemented paths are `res://assets/models/pairs/c1-faith-a/<id>/<stem>.tscn` and `res://assets/models/pairs/c2-defence/<id>/<id>_<state>.tscn`. (`village_dwarf` `Plot C` size 9.0 × 6.0 m is smaller than the chapel footprint 5.7 × 7.9 m in its default orientation — verify rotation/plot bounds before swapping.)
- **Region tags:** c1 and c2 assets are all `temperate_village` in their metadata (matching `house_01`); the f1 `village_dwarf` layout uses site tag `DWARF_VILLAGE` inside the SUNLIT_WILDS ring. Wiring code should not assume the c1/c2 `region_tag` equals `DWARF_VILLAGE` (materials are single vertex-colour and work in all biomes).

## C.4 Validator commands & recorded pass counts (both pairs)

| Pair | Command | Recorded result | Side effects |
| :--- | :--- | :--- | :--- |
| `c1-faith-a` | `node tools/asset-pipeline/pairs/c1-faith-a/validate_faith.mjs` (from `<wt>/assets/`) | **676/676 checks PASS, exit 0** (church 145, chapel 145, bell_tower 145, crypt 147, graveyard 45, ruined_castle 44) | Writes `validation_report.json` + copies `<id>_validation.json` to Godot + layer-1 |
| `c1-faith-a` | `node tools/asset-pipeline/verify-glb.mjs --profile vcol models/pairs/c1-faith-a/<asset>` | 36/36 GLBs pass (8/8 Wave 1×3, 8/8 crypt, 2/2 graveyard, 2/2 ruined_castle) | read-only |
| `c1-faith-a` | `node tools/asset-pipeline/verify-png.mjs tools/asset-pipeline/pairs/c1-faith-a/renders/*.png` | 38 PNGs VALID (24 Wave 1 + 14 new Wave 2) | read-only |
| `c2-defence` | `node assets/tools/asset-pipeline/pairs/c2-defence/validate_c2.mjs` (from `<wt>/`) | **769/769 checks PASS, exit 0** (watchtower 97, wall_straight 96, wall_corner 95, gate_house 98, gate_leaf 98, barricades 95×3) | Writes `validation_report.json` + per-asset `_validation.json` (Godot + layer-1) |
| `c2-defence` | `node assets/tools/asset-pipeline/verify-glb.mjs --profile vcol <godot asset dir>` | 64/64 GLBs pass (12/12 per Wave 1 asset, 8/8 per barricade) | read-only |
| `c2-defence` | `node assets/tools/asset-pipeline/verify-png.mjs assets/tools/asset-pipeline/pairs/c2-defence/renders/*.png` | 64 PNGs VALID | read-only |
| Both | `godot --headless --path aether --import` | c1: 36 `.import` sidecars; c2: 64 `.import` sidecars; no import errors recorded | refreshes `.godot` import cache |

## C.5 Known fixes pending — consolidated

| Pair / asset | Priority | Issue | Fix direction |
| :--- | :--- | :--- | :--- |
| c1 `church`, `bell_tower` damaged | MINOR | Too close to intact at distance | Amplify damaged silhouette + larger/simpler LOD1 damage cues/soot |
| c1 `church`, `bell_tower` destroyed | HIGH | Collapsed roof/spire reads as pleated card fans; tower flat beige/blue (lost masonry vcol) | Rebuild heaps/spire chunks as irregular broken masses with jagged edges + dark broken faces; restore varied masonry vcol + dark mortar + soot |
| c1 destroyed/LOD1 towers | HIGH | Flat beige/blue, no per-block detail | Carry masonry vcol variation + block cues into destroyed states and LOD1 |
| c1 `crypt`, `graveyard`, `ruined_castle` | audit | Builder-reported PASS; not lead-audited | Lead visual audit; crypt stone tone/crack; graveyard/castle at 5 992/6 000 and 29 722/30 000 need tri headroom |
| c2 `watchtower_destroyed` (+LOD1) | FATAL | Open dark tray/box + hovering posts; no ash cone/roof ring | Grounded ragged stump, ash cone + collapsed roof ring/tile heaps, non-hovering charred stubs |
| c2 `gate_house_destroyed` | FATAL | Hollow box stubs + floating beams | Ragged capped pier stumps with cores; grounded split lintel/charred beams; fallen voussoirs |
| c2 `wall_corner_destroyed` | HIGH | Dark-tray + posts motif | Ragged bastion stump, rim stones/tiles, masonry vcol |
| c2 `wall_corner_damaged` | MINOR | Clean rectangular holes | Ragged breach edges/crumbled blocks |
| c2 `gate_house` intact/damaged | HIGH | Portcullis grille/arch ring unreadable; banner overlap; bright threshold slab | Readable grille/arch ring; move/clear banner; darken threshold |
| c2 `barricade_cart` damaged / destroyed LOD1 | MINOR/HIGH | Damage too subtle; destroyed LOD1 featureless boxes | Stronger damage cues; shaped wagon LOD1 with ribs/wheels/cargo detail |
| c2 all destroyed / LOD1 | cross-cut | Lost masonry vcol (same theme as c1) | Carry varied stone vcol into destroyed + LOD1 |

---

## Uncertainties / source conflicts

1. **`graveyard` prop counts:** builder creates **13 markers** and **9 grass tufts**; `graveyard.json` notes say "13 markers … 12 grass tufts"; `COLLAPSE_STORY.md` §6 says "14 markers … 9 grass tufts". Geometry (builder) is authoritative; text counts differ.
2. **Church silhouette text** in metadata says "~22.9 m"; measured height and validator value is **22.56 m** (cross top). `runBuilding`/metadata height used throughout this doc is the measured GLB height.
3. **`bell_tower` door width:** metadata note says 1.20 m clear between colliders (x ≤ −0.62 / x ≥ 0.62), which is geometrically **1.24 m**; metadata `door_clearance` declares x −0.60..0.60. Validator only checks the declared corridor is collider-free.
4. **`wall_corner` damaged breach:** metadata `breach_clearance` x 1.56..2.28; validator SPEC band x 1.70..2.24; collider gap is x 1.56..2.28. Z-leg breach is visual only (collider covers z 2.28..4.0 full height).
5. **`wall_straight` height:** design merlon top 3.36 m; GLB metadata bounds height 3.45 m (intact/damaged, includes banner/cap/pole). Collider height is 3.36 m.
6. **`wall_corner` height:** design bastion finial 6.48 m / cap 5.9 m; intact GLB height 6.48 m; damaged 5.16 m (LOD1 4.87 m).
7. **`barricade_stakes`/`cheval` source_pack string** mentions `Prop_Wagon` though only `barricade_cart` uses the kit wagon (metadata string copy-paste; builder `build_barricades.mjs` confirms).
8. **Lead visual audit verdicts** are taken from the assignment brief; no `LEAD_REVIEW.md` exists in either worktree, and the builder docs record PASS on all renders. Where they conflict, this doc lists both and treats the lead verdict as binding.
9. **`c2-defence` docs path convention:** commands in `README`/`log` use paths relative to worktree root (`node assets/tools/asset-pipeline/...`), while c1 commands are relative to `assets/`; both are recorded as they exist.
10. **f1 `VILLAGE_LAYOUTS.md`** lists Pair C c2 as 5 assets (watchtower, wall_straight, wall_corner, gate_house, gate_leaf) without barricades; barricade mapping to `village_dwarf`'s perimeter barricade chain is inferred, not documented in f1. The doc's `res://assets/models/pairs/pairs/<pair>/...` path has a duplicate `pairs/` segment; actual paths are single `pairs/`. Plot C (9.0 × 6.0 m) is tighter than the chapel footprint (5.7 × 7.9 m default orientation).
11. **`c1-faith-a` PICKUP.md** at worktree root shows Wave 1 final pass state; the pair-folder `PICKUP.md` is Wave 2 accurate. Both were read.
