# Pair C (Faith & defence) — Wave 1 first half: church, chapel, bell tower

DeepSeek V4.1 Flash (base: scripts, proportions, splits, colliders, LODs, budgets, metadata, validator) → Qwen 4 Max (looks pass: shapes, materials, colour, wear, glow, poses, renders; final say on looks).

Branch `pass1/c1-faith-a` (worktree `Aether-Game-worktrees\c1-faith-a`), based on gate commit `191f17e`.
Everything lives in Pair C's own folders: `assets/tools/asset-pipeline/pairs/c1-faith-a/`, `assets/models/pairs/c1-faith-a/<asset>/`, `aether/assets/models/pairs/c1-faith-a/<asset>/`. Nothing shared (`asset_catalog.json`, `warmup.gd`, gameplay scripts, `gate/`) was touched.

## 1. File map

| What | Where |
| :--- | :--- |
| Libraries | `lib_gate.mjs`, `lib_megakit.mjs` (copied from `gate/`, only the 3 path constants changed: `PAIR_ID='c1-faith-a'`, 4-up root), `lib_faith.mjs` (palette `P`, `STAINED`, `faithKitColor`, `addLancet`, `addSpire`, `addTowerTop`/`addBelfry`, `addMasonryTower`, `addBell`, `addCross`, `addBanner`, `addPew`, `addAltar`, `addScaffoldX/Z`, `addSiteStacks`, `addRectPlinth`, `addSlabRoof`, pipeline `runBuilding` + `tscnStr`) |
| Builders | `build_church.mjs`, `build_chapel.mjs`, `build_bell_tower.mjs` (each `node build_<asset>.mjs [--no-lod] [--stats]`) |
| Validator | `validate_faith.mjs` → `validation_report.json` + `<asset>_validation.json` (in tool folder, layer-1 and Godot folders); exits non-zero on failure |
| Layer-1 | `assets/models/pairs/c1-faith-a/<asset>/` — `<asset>_<state>_lod0.glb`, `_lod1.glb`, `_lod1_raw.glb`, `.tscn`, `<asset>.json`, `<asset>_validation.json` |
| Godot-ready | `aether/assets/models/pairs/c1-faith-a/<asset>/` — same GLBs + `.import`, `.tscn`, `<asset>.json`, `<asset>_validation.json` |
| Spot renders (DeepSeek, 3 PNGs only) | `renders/church_intact_lod0_quad.png`, `renders/chapel_intact_lod0_quad.png`, `renders/bell_tower_intact_lod0_quad.png` |
| Notes | `decision.md`, `log.md`, `HANDOFF.md` |

## 2. Material & format strategy (same contract as gate `house_01`)

- **Vertex-colour GLB (`verify-glb.mjs --profile vcol`), one mesh, one primitive, one node, one material per state** (`roughnessFactor 0.8`, `metallicFactor 0`, white `baseColorFactor`, zero textures). Every state swaps in place without texture dependencies.
- MegaKit parts are read-only: typed-baked walls, gables, doors, floors are loaded through `lib_megakit.mjs`, their base-colour PNGs sampled per triangle and graded by `faithKitColor()` into a **slate blue-grey roof** (the pack tiles are orange/green, mixed at 0.86 toward `P.slate`), warm limestone plaster, dark timber, iron-green glass.
- Custom geometry carries the identity: masonry towers (course-by-course blocks + bevelled quoins), buttresses, string courses, slate spires with shingle rows and corner ribs, open belfries with bronze bells, gothic lancet windows with stained glass, rose window (church), carved roundel (bell tower), gold crosses, banners, pews, altars, scaffolding, hoists, rubble.
- **Far LOD is authored in the builder** (`setLod1(true)` + `LOD.simple`), not decimated: masonry towers collapse to 4 slabs, kit roofs to `addSlabRoof`, walls to plain boxes, lancets to one glass quad, detail pieces dropped; then `gltfpack -noq -kn -km -si 1.0`. LOD1 begins at 60 m (church), 55 m (bell tower), 45 m (chapel).

## 3. Budgets & results (all states, LOD0 ≤ budget, LOD1 far cheaper)

| Asset | Budget | under_construction | intact | damaged | destroyed | LOD1 range | Height (intact) |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `church` | 30 000 | 18 949 | 28 604 | 29 090 | 12 065 | 1 844–2 660 | **22.56 m** |
| `chapel` | 15 000 | 8 434 | 13 675 | 14 163 | 5 623 | 1 061–1 521 | 9.26 m |
| `bell_tower` | 15 000 |11 398 | 14 596 | 14 190 | 8 598 | 876–1 396 | 21.91 m |

Budget justification: church uses the full 30k (roof 4 300 tris, 27-course tower ~4.5k on intact, 11 stained lancets + rose, 8 nav buttresses, pews/altar, 12–14 box colliders). Chapel and bell tower stay under 15k as briefed. Damaged states are the heaviest (extra debris + exposed rafters) — church damaged has ~900 tris headroom, chapel damaged ~840, bell tower intact ~400: **Qwen must free tris before adding to those states**. Hierarchy verified by the validator: church 22.56 m > bell tower 21.91 m > chapel 9.26 m; church footprint 9.26 × 13.57 m (intact bbox) vs tower 5.43 × 5.43 (gallery included) vs chapel 6.19 × 7.67.

## 4. Design

### `church` — largest landmark (`region_landmark`)
- Pivot = ground centre of the 6 × 10 m nave wall rectangle. Nave: MegaKit 3 × 5 bays (`Wall_Plaster_Straight` / `_Base` / `Wall_UnevenBrick_Straight`, floor `Floor_Brick`), `Roof_RoundTiles_6x10`, `Roof_Front_Brick6` gables, ridge caps, back bargeboards + gold finial, moss patches.
- Tower: 3.5 × 3.5 m (half 1.75), centre z = +4.95, front face z = +6.70, courses 0.44 m from y 0.42 to 12.2 (lower 22 courses plain quoins, top 5 bevelled quoins), string courses at 4.62 / 8.05 / 12.14, 4 corner buttresses to 7.4 m, pack `DoorFrame_Round_WoodDark` + `Door_4_Round`, 3 lancets at y 6.25, **rose window** at y 10.45 (16 stone ring blocks, 8 stained petals, gold spokes), lantern; open belfry 12.2–14.95 (4 piers, parapets, lintels, 3 louvres per side, headstock + bronze bell s=1.3 + rope); cornice, 8 merlons, 4 corner pinnacles, **slate spire** 15.19 → ~20.8 (9 shingle rows), gold orb + cross → top 22.56.
- Nave: 8 side lancets (z −4,−2,0,2 each side) + 2 back lancets, 8 side buttresses (z −3,−1,1,3), 2 facade banners (blue/gold), interior 4 pews + stone altar with candlesticks, pots, stone way-cross at (−4.75, 4.3), barrels.
- States: `under_construction` tower built to 7.9 m with front + left scaffolds, hoist beam/rope/stone block, ladder, floor joists + partial boards, 7 rear wall bays, timber frame on open bays, full roof skeleton + back-left tiled patch + gable truss, stacks/trestle/bricks. `intact` as above (12 colliders: nave walls, facade stubs either side of tower, tower walls, front jambs leave 1.12 m door clear, tower rear doorway 1.16 m leads into nave, altar). `damaged` ragged hole in roof right slope around (1.7, 5.8, −1.7) with charred rafters + attic shade, left wall bay z=0 breached to a ragged stub + charred studs, tower right-face breach at y≈9.4 with missing blocks + soot gradient, shattered lancets, door hanging 46°, toppled merlon, rubble. `destroyed` tower stump to y 5.72 with ragged top + splinters, broken spire lower segment on its side leaning on the stump toward +X (x 2.15→~4.5) + tip segment further east, fallen cross + orb, fallen bell at (−1.15, 7.65), sagging back-left roof remnant, kit wall stubs cut by noise height field, charred timbers, 5 rubble fields, gapped plinth.

### `chapel` — small and simple (`local_landmark`)
- Nave 4 × 6 m, floor y 0.30, wall top 3.42, ridge 7.14. MegaKit `Roof_RoundTiles_4x6`, `Roof_Front_Brick4` gables, 10 wall bays (door bay `Wall_Plaster_Door_Round` at x=−1, z=+3), `DoorFrame_Round_WoodDark` + `Door_4_Round` (door clear x −1.68..−0.32), 9 lancets (3 per side at z −2,0,2; 2 back; 1 front right), 4 buttresses (z ±1), stone plinth with door gap, steps, lantern, flower box, gold bargeboard finials, 2 interior pews + small altar, barrel/woodpile/pot/way-cross.
- **Ridge bell-cote** at z = 2.65: stone saddle block on the ridge, 2 posts (x ±0.46, y 6.47..7.47), lintel, two slate cap slabs, bronze bell (s=0.62), gold cross → top 9.26 m.
- States: `under_construction` plinth, joists + partial boards, 3 wall bays built + stud frame on the rest, roof skeleton + back-left tiled patch + gable trusses, front scaffold 2 lifts, ladder, door frame only, stacks. `damaged` roof hole right slope, right wall bay z=0 breached, charred rafters, hanging door 44°, leant bell-cote, broken lancets, rubble (2 fields), scorched banner scrap, 1 pew. `destroyed` kit stubs by noise field, rear-left sagging roof remnant, **fallen bell-cote**: bell on its side at (1.35, 3.75), two slate cap slabs, gold cross in the grass, charred timbers, gapped plinth, 3 rubble fields.

### `bell_tower` — tall and narrow (`defence_landmark`)
- Shaft 3.0 × 3.0 m (half 1.5), floor y 0.40, 21 courses (lower to 8.4 plain quoins, upper 5 bevelled), strings at 4.15 / 8.3 / 10.92, 4 stepped corner buttresses to 6.8 m, `DoorFrame_Round_WoodDark` + lighter `Door_1_Round` (door clear ±0.60), 4 staggered lancet slits (front y 5.75, sides y 6.05, back y 5.45), **carved stone roundel** on the front at y 3.35 (temple/clock-less gold cross relief; 12 ring blocks + 8 gold studs + cross), steps.
- **Timber fighting gallery** at y 10.58 (3 plank rings per side out to half+0.64, 8 diagonal brackets, railing posts + top/mid rails), blue/gold banner on the front rail.
- Open belfry 11.0–13.8 (half 1.5, quad 0.62, bell s=1.1, rope), cornice, 8 merlons, 4 pinnacles, slate spire 14.04 → ~20.2 with 11 shingle rows, gold orb + cross → top 21.91. Two barrels, rope coil, pot at the base.
- States: `under_construction` shaft to 6.9 m, front + right scaffolds, jib hoist with rope + stone block, ladder, door frame only, timber/brick/stone stacks + tub + trestle. `damaged` ragged breach on the right face at y≈6.0 (blocks skipped by noise) with soot gradient rising, snapped louvres, charred beam poking out, broken gallery planks + broken rail on the right side, one dropped plank + fallen block on the ground, shattered lancets, door hanging 42°, rubble. `destroyed` ragged stump to y ≤ 4.9 + jagged top stones, broken spire lower segment lying toward +X against the stump (x 2.0→4.4) and tip segment further east, fallen cross + orb, fallen bell at (−1.55, 2.3) + yoke beam, scattered gallery planks, charred beams, gapped plinth, 4 rubble fields.

## 5. Metadata (every placeable asset, `<asset>.json`)

`asset_id, name, kind, family, pair, source_pack, units, pivot, door_direction (+Z), footprint {width, depth, wall_w, wall_d, note}, region_tag ("temperate_village"), material, door_clearance {x_min, x_max, z, height, note}, triangle_budget_per_state, lod1_begin_distance_m, landmark, silhouette, kit_parts_used, states { under_construction | intact | damaged | destroyed: { scene, glb_lod0, glb_lod1, lod1_begin_distance_m, triangles_lod0, triangles_lod1, budget, bounds_min, bounds_max, size, height, colliders:[{type:'box', center, size}] } }`.
Every box collider reaches the ground (`center.y - size.y/2 <= 0.05`), door corridors of intact + damaged are collider-free (validated).

## 6. What Qwen should focus on (looks pass)

**Edit only:** `lib_faith.mjs` palette/helpers + the `build*` functions inside the three `build_*.mjs`. Re-run the builder then `validate_faith.mjs`; splits, LODs, colliders, metadata regenerate.

- **Palette & grading (highest impact):**
  - `P` in `lib_faith.mjs` (`slate`, `slateDark`, `slateLight`, `stone[]`, `stoneLight`, `gold*`, `bronze*`, `cloth*`, `plasterDirty`); `STAINED` (stained glass).
  - `faithKitColor()` — roof grade (pack tiles are orange/green; currently mixed 0.86 into slate → renders pale lavender-grey in the viewer studio, could be deeper/bluer with more per-face variation/moss), plaster warm tone, brick darkening.
  - `addSpire()` row colours, `addTowerTop()` cornice/merlon/pinnacle colours, `addMasonryCourse()` block colour picking/variation, `addLancet()` glass colours and glow mix, `addBelfry()`/`addBell()` tones, `addCross()`, `addGallery()` timber tones, `addAltar()`, `addPew()`, `addBanner()`.
- **Shape polish:**
  - `addSpire` (shingle row read — currently smooth frustum bands + 4 corner ribs; could add staggered overlay plates or thicker hips), `addTowerTop` (merlons/pinnacles), `addBelfry` (arch heads are plain lintels + corbels — pointed arch voussoirs would help), `addMasonryCourse` (stone texture read is colour-only per block; add a few split-face blocks / chipped corners on visible faces), `addLancet` (tracery, hood mould, stone tracery bars), church `addRoseWindow`, bell tower `addMedallion`, `addGallery` (plank ends, pegs), chapel `addBellCote`.
  - State storytelling: damaged/destroyed soot gradients (`scorchAt` calls at the top of `buildDamaged`/`buildDestroyed`), rubble shapes, the collapsed spire segments (currently plain truncated `addSpire` pieces on their side; torn shingle edges / dark interior would sell them), under-construction scaffolding/hoist readability.
- **What is still weak / placeholder-ish (fix these first):**
  1. **Roof colour** still pale lavender-grey under the studio key light (slate mix too light / too purple); deepen and de-purple the kit-roof grade, add stronger row/value variation and tuck moss patches tighter into the slopes (they read as floating green blobs in the viewer).
  2. **Tower masonry** reads as clean cream blocks with little stone texture; add stronger per-block value/ hue variation, darker mortar joints (or thin shadow gaps), and weather streaks under string courses and the belfry.
  3. **Belfry arches** are rectangular openings with three slats + corbels; add pointed arch voussoirs / darker interior so the bell silhouette pops; bell currently reads small from far away — consider scaling up slightly (room inside the 1.82 m / 1.76 m openings).
  4. **Destroyed states** were only spot-checked numerically, never rendered by DeepSeek: the lying spire segments are untested visually (check they rest on the ground, look snapped, and do not hover); rubble stones are uniform bevelled boxes/rocks.
  5. **Damaged roof holes** rely on kit-triangle filtering, so the ragged edge is triangle-granular; verify from the quad/iso cameras and add charred roof-batten stubs around the hole if it reads too clean. `addAtticShade` is a flat dark quad — consider a few charred cross-beams.
  6. **Stained glass** only changes per pane (flat quads) — add lead cames / colour gradient within the lancet if budget allows; church lancets are ~260 tris each (9 of them + rose ≈ 2.8k) so simplify elsewhere if needed.
  7. **Church damaged (29 090)** and **chapel damaged (14 163)** are close to budget; free triangles (e.g. drop a few facade stones/pew/pot, or the chapel's 3rd window row) before adding. Bell tower intact 14 596 also only ~400 headroom.
  8. Chapel front gable bargeboards cross in front of the bell-cote base — check framing; the pack roof eave line is very straight, could use a little sag/variation.
  9. `under_construction` states were not rendered; check scaffolding poles don't intersect kit walls badly and the hoist ropes read.
- **Do NOT touch:** `LAYOUT` / `halfW,halfD,floorY,storey,wallTop,ridgeTop`, `TW`/`COTE`/`shaftTop`/`belfryTop` constants; the **collider arrays** returned by each state; `kitWall` / `kitRoof` LOD1 branches (they feed the far LOD); `addMasonryTower`'s `LOD1` early-out; `tscnStr`; `runBuilding`; metadata blocks; `validate_faith.mjs` thresholds; `gltfpack` arguments. Only edit vertex colours, materials-in-palette, and LOD0 shapes — and when adding LOD0 pieces give them an `if (getLod1())` branch or drop them in LOD1.

## 7. Rebuild commands (from `assets/`)

```powershell
node tools/asset-pipeline/pairs/c1-faith-a/build_church.mjs
node tools/asset-pipeline/pairs/c1-faith-a/build_chapel.mjs
node tools/asset-pipeline/pairs/c1-faith-a/build_bell_tower.mjs
node tools/asset-pipeline/pairs/c1-faith-a/validate_faith.mjs      # exits non-zero on failure
node tools/asset-pipeline/verify-glb.mjs --profile vcol models/pairs/c1-faith-a/church   # and chapel / bell_tower
```
After touching geometry, `godot --headless --path aether --import` refreshes `.import` files (if new GLBs are added; existing names regenerate in place). Renders (Qwen): `godot --path aether res://tools/viewer.tscn -- --model res://assets/models/pairs/c1-faith-a/church/church_intact_lod0.glb --camera quad --vcol --out <abs>.png`.


---

## 9. DeepSeek finish pass notes (2026-12-28) — DONE

**Changed (shared `lib_faith.mjs`):** deeper blue-grey slate palette + rewritten `faithKitColor()` roof
branch (deep slate 3-tone per tile, weather streaks, occasional dark/moss tiles, raw tile hue ignored);
stone palette/variation widened; `addMasonryCourse` per-block hue/value spread, wider gaps, soot blocks;
`addMasonryTower` dark mortar backing core (LOD0 only, LOD1 early-out untouched); `addWeatherStreaks`
lime/soot streaks + optional `skip` side; `addSpire` outward winding fix + subtler row contrast;
`addSpireBreakFaces` inward shell, both-winding recessed caps, ragged mid ring, chunk shards; `addBelfry`
pale pointed voussoirs + inner order + keystone, single low louvre slat, higher headstock; new helpers
`addRuinWall` (ragged masonry ruin run) and `addSlateHeap` (collapsed overlapping slate sheet with
battens/spill). Bronze/gold brightened for bell readability.

**Changed (builders):** church — bells s=1.62, hoist rope, UC tower interior cap, destroyed rebuilt
(ruin walls, slate heaps, rolled grounded spire segments with break faces, charred debris); LOD1 damage
patches + ragged destroyed stump. chapel — raised bell-cote (yb = y1 + 0.78, px 0.58, bell 0.86, cap/cross
shorter, height 9.73), front bargeboard finial replaced by small gold stud, destroyed rebuilt (ruin walls,
slate heaps, fallen bell-cote parts, charred studs), LOD1 damaged roof-hole patch, floor soot params.
bell_tower — gallery rebuilt (planks/joists/brackets/corner posts/caps/balusters/rails/plank ends), weather
streaks (skip breached side), bells s=1.38, medallion ring count trimmed to stay under budget, UC rope +
interior cap, destroyed rebuilt (rolled grounded spire segments + break faces + slate heap + planks/bell),
LOD1 breach/soot patches + ragged stump blocks.

**Not touched:** LAYOUT/halfW/halfD/floorY/storey/wallTop/ridgeTop/TW/COTE/shaftTop/belfryTop; collider
arrays; `kitWall`/`kitRoof` LOD1 branches; `addMasonryTower` LOD1 early-out; `tscnStr`; `runBuilding`;
metadata form; validator thresholds; gltfpack flags.

**Remaining weaknesses:** flat-shaded tile bands at close range; destroyed spire chunks read sculptural;
roof could be a touch greyer; chapel destroyed deliberately low (2.11 m); simple LOD1 gables/windows.

---

## 10. Wave 2 addendum — crypt, graveyard (+ ruined_castle): tri table, weaknesses, collapse story

Builder helpers: `lib_wave2.mjs` (new; imports `lib_faith` unchanged) — `emitSingle`/`writeMeta` (f1/f2 single-state prop emitter), `addUrn`/`addUrnShards`, `addBollard`, `addIronLantern`/`addLanternPedestal`, `addGateLeaf`, `addSlateGableRoof` (staggered brick-bond slate courses, optional ragged hole + soot), `addGableBlocks`/`addGablePrism` (blocks clipped under the roof slope), `addLowStoneWall`, `addDeadTree`, `addGrassTuft`, `addGraveMound`, `sootAt`, `pickMasonry`.
Builders: `build_crypt.mjs` (`runBuilding`, 4 states), `build_graveyard.mjs` (`emitSingle`, single `ruined` state), `build_ruined_castle.mjs` (`emitSingle`, single `ruined` landmark ruin, scene `ruined_castle_ruined.tscn`).

### Tri table (LOD0 / LOD1)
| Asset | State | LOD0 | Budget | LOD1 | Height |
| :--- | :--- | ---: | ---: | ---: | ---: |
| crypt | under_construction / intact / damaged / destroyed | 8 928 / 13 046 / 14 010 / 12 132 | 15 000 | 1 176 / 1 170 / 1 382 / 336 | 5.17 / 5.97 / 5.97 / 3.20 m |
| graveyard | ruined | 5 992 | 6 000 | 546 | 5.17 m |
| ruined_castle | ruined | 29 722 | 30 000 | 396 | 12.30 m | × 19.78 × 12.30 × 21.31 m | 8 colliders |

### Collapse story (runtime transition pass) — crypt
Pivot = ground centre of the 5.2 × 5.6 m wall rectangle (+Z = door front, +Y up). Full coordinates, epicentres, stubs, heaps, rubble fields and swap cues are in `COLLAPSE_STORY.md` §5. Summary: damaged roof hole centred **(+1.15, ≈4.31, +0.55)**, masonry crack/breach at **(+2.6, 0.9–2.6, +1.35..2.25)**, emblem chipped, right urn toppled at (2.5, 0.33, 3.62), right gate leaf wrenched ajar from hinge (+0.74, 0.41, 2.68), right-front bollard toppled, soot epicentres (1.15, 4.31, 0.55) r 2.5 and (2.65, 1.35, 1.75) r 1.9. Destroyed collapses around those coordinates: roof spills right/front as two grounded `addSlateHeap` sheets (main at (0.3, 0.2), secondary at (1.78, 1.48)), back/left/front-left walls survive as ragged `addRuinWall` stubs (front-left carries the broken arch: left jamb + 4 voussoirs), front-right wall smashes to 0.34–0.86 m, fallen voussoirs/keystone/cross at z 2.9–4.1, broken gate leaves lying flat at z 3.4–3.6, urn shards and fallen lantern pedestal on the right. Swap cue: roof + gable vanish; surviving height 3.20 m (broken arch) above 1.2 m slate heaps; debris reaches x ≈ 4.2, z ≈ 4.9.

### Collapse story (runtime transition pass) — ruined_castle
Single `ruined` state (no transition). Pivot = ground centre of the ~20 m curtain-wall courtyard; walls at x/z ±9.4 m (0.9 m thick); +Z = gatehouse. Gatehouse arch passage clear x −1.5..+1.5 through z 8.3..10.3, spring y 2.8, arch apex ≈4.3, outer apex 4.65; left pier top ~5.7–6.5 m, right pier ~4.7–5.5 m; left spandrel rows stand to ~5.65 m, right third collapsed. Tower stump at (−7.2, −7.2), 4.4 m square, ragged crown 8.1–11.4 m (back/left high, front/right low), arrow slits at (−6.95, 5.3/7.4, front face z=−5.0) and (right face x=−5.0, 6.1, z=−7.0), charred beams to y 12.3. Breaches: back wall x≈4.4 (h≈0.7), left wall z≈2.8 (h≈0.5), front-left x≈−6.5, right wall low (0.5–2.6) with tall fragment z≈−1.5 (~3.8 m) and collapsed stretch z≈4.7. Rubble fields (stone×tile): gatehouse inner (3.7, 6.0) 15×6; courtyard centre-left (−2.8, 1.2) 17×7; tower foot (−5.0, −3.8) 12×4; right breach (7.6, −2.2) 14×5; front-right (6.4, 8.0) 13×5; back-left inner (−4.4, −1.8) 7×2. Slate heaps: (−2.45, 6.35) 2.65×2.35 m, yaw 16°, rise 0.86; (2.75, −2.6) 2.15×2.5 m, yaw −28°, rise 0.74. Colliders (8): back wall (0.2, 1.6, −9.4) 14.8×3.2×1.05; left wall (−9.4, 1.65, 2.2) 1.05×3.3×14.6; right wall (9.4, 1.35, 0) 1.05×2.7×19.0; front-left (−6.55, 1.55, 9.4) 5.75×3.1×1.0; front-right (6.55, 1.05, 9.4) 5.75×2.1×1.0; tower (−7.2, 5.5, −7.2) 4.4×11×4.4; left pier (−2.775, 3.15, 9.3) 1.85×6.3×2.0; right pier (2.775, 2.65, 9.3) 1.85×5.3×2.0.

### Collapse story — graveyard
No state transitions (single `ruined` prop set). Pivot = ground centre of the walled yard (9.98 × 7.65 m bounding box). Gate posts at (±1.5, 3.16), gate path corridor x −1.2..1.2 clear, 3 colliders only on boundary walls (back z=−3.7, left/right x=±4.7). 14 markers, 4 mounds, ledger tomb (−2.3, 1.72), urn pedestal (−4.0, 2.42), lantern on right gate post (1.5, 1.66, 3.56), dead tree (4.08, −3.0).

### Remaining weaknesses
- Crypt masonry still uses the pair's light cream-grey stone palette (varied per block + soot in damaged/destroyed) under the strong studio key light; close-up stone texture is flat per-face (vertex colour only, no texture).
- Crypt damaged blocked differently: the right-side crack is a narrow block-loss slit, not a large breach; roof hole reads best from side/iso cameras.
- Crypt destroyed broken arch is a cantilevered stack of 4 voussoirs off the left jamb; readable at 60 m, slightly sculptural up close; slate heaps are overlapping square tiles, not individual shards.
- Graveyard markers are low-poly bevelled boxes/prisms (by budget: 5 992/6 000 uses all six thousand; no headroom for extra props without removing something). Stone still reads pale warm-grey in direct sun; greenery is only small tufts.
- LOD1 crypt walls are slabs with mortar bands and quoin strips; LOD1 graveyard markers are plain boxes; LOD1 ruined_castle is deliberately coarse (wall slabs, tower box, gatehouse blocks, 2 slate slabs, rubble boxes) — 396 tris.
- Ruined castle is at 29 722 / 30 000 tris (no headroom): free tris before adding. Courtyard centre is relatively bare (earth slab + flags + 2 slate heaps + beams). Walls are pale cream-grey like the rest of the pair; ragged tops read well at 60 m, blocky per-face colour up close. Broken spandrel above the gate arch is deliberately asymmetric (left stands, right collapsed).
