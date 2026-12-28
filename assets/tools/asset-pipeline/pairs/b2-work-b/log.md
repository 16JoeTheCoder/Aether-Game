# Pair B (Work) Wave 1 - log (PASS/FAIL numbers)

Branch `pass2/b2-work-b`, base gate commit `191f17e`. All numbers measured by `validate_b.mjs`
(reads the written GLBs, `.tscn` and metadata JSON; 445 checks total, 0 failed).

## Build runs

| Step | Command | Result |
| :--- | :--- | :--- |
| workshop | `node .../build_workshop.mjs` | PASS (after 2 budget trims: UC 15120 -> 11240 by 1-course plinth + fewer battens/scaffold planks; intact 17291 -> 13535 by 1-course plinth, plain crate battens, fewer ridge caps/tool-wall bits) |
| market_stalls | `node .../build_market_stalls.mjs` | PASS first run; UC later raised 2772 -> 4094 tris with site dressing (bales, cloth stack, sawhorse cloth, sacks, lantern) |
| granary | `node .../build_granary.mjs` | PASS after fixing `addSheafBoard` -> `buildSheafBoard` typo; damaged 15159 -> 14823 by dropping eave brackets on the damaged state |
| validator | `node .../validate_b.mjs` | **PASS 445 / FAIL 0** (exit 0) |

## Final numbers (LOD0 / LOD1 tris, budget 15000 per state)

| Asset | State | Tris LOD0 | Tris LOD1 | Colliders | Height | Bounds XZ (m) |
| :--- | :--- | ---: | ---: | ---: | ---: | :--- |
| workshop | under_construction | 11240 | 2972 | 6 | 7.06 | x -4.00..4.40, z -2.76..3.59 |
| workshop | intact | 13535 | 3861 | 6 | 8.05 | x -4.42..4.16, z -2.76..4.30 |
| workshop | damaged | 13855 | 4075 | 6 | 7.62 | x -4.42..4.50, z -2.76..4.30 |
| workshop | destroyed | 6634 | 1337 | 4 | 6.59 | x -4.29..3.98, z -3.12..4.49 |
| market_stalls | under_construction | 4094 | 1172 | 4 | 2.96 | x -4.73..4.74, z -1.09..1.81 |
| market_stalls | intact | 10848 | 2414 | 6 | 2.96 | x -5.23..5.06, z -1.09..1.47 |
| market_stalls | damaged | 11860 | 2492 | 6 | 2.96 | x -5.23..5.06, z -1.11..1.70 |
| market_stalls | destroyed | 5304 | 1324 | 4 | 1.85 | x -5.15..5.02, z -1.35..1.90 |
| granary | under_construction | 9734 | 2736 | 6 | 8.80 | x -3.07..3.69, z -2.94..2.72 |
| granary | intact | 14599 | 3937 | 7 | 9.08 | x -2.92..3.28, z -2.79..4.31 |
| granary | damaged | 14823 | 3975 | 6 | 9.08 | x -2.77..3.32, z -2.79..4.32 |
| granary | destroyed | 7123 | 1378 | 4 | 7.05 | x -3.00..3.63, z -3.04..3.76 |

## Check groups (per asset, all PASS)

- GLB contract: 24 GLBs (12 states x LOD0/LOD1) pass `verify-glb --profile vcol` (validateGlb requireColor0 +
  validateVcolProfile), zero glTF extensions, layer-1 copies exist.
- Mesh/material: 1 mesh + 1 primitive per GLB, 1 material per state, white baseColorFactor, roughness 0.8, metallic 0.
- Budgets: max LOD0 14823 / 15000 (granary damaged), min LOD0 4094; LOD1 = 21-30% of LOD0, all < 45%.
- Pivot: all LOD0 min y in -0.02..0.06, LOD1 min y in -0.05..0.08; heights match metadata (< 0.011 m).
- Swap-in-place: all 4 states per asset overlap intact XZ footprint >= 60% and share centre within 0.5-0.6 m;
  intact bounds match declared footprint within 15%.
- Scenes: all 12 `.tscn` reference LOD0 + LOD1 GLBs, `visibility_range_begin = 45.0`, StaticBody3D with 4-7
  BoxShape3D colliders matching metadata, door/customer opening free of colliders (intact + damaged).
- Metadata: required fields (asset_id, kind, footprint, door_direction, region_tag, material, lod, states,
  top-level colliders + per-state colliders/heights/triangles/paths) present; counts match GLBs.
- First validator run: 437/445 -> fixes: metadata top-level `colliders` added, `material` check corrected,
  GLB-read back triangle counts used in metadata (granary 14631 mesh vs 14599 GLB), workshop door box narrowed
  to the gap between posts (x ±2.78), footprints re-declared from intact bounds, market UC raised to 4094 tris.

## Godot import / spot-check renders

- `godot --headless --path aether --import` run twice: generated `.import` for all 24 GLBs (8 workshop after
  first import, 16 market/granary after second); no errors reported.
- DeepSeek spot-check quad renders (one per asset, intact LOD0, `%TEMP%\opencode\b2_*_intact_quad.png`):
  - workshop: shed reads clearly (striped orange/cream/green awning, tile roof, chimney + pots, cog sign,
    grindstone, log pile, crates, open front with bench) - no fatal defect found.
  - market_stalls: 3 colour-separated stalls read strongly from distance (green / red-gold / blue), hanging
    cloths, counters with goods, sacks/barrels at the sides - no fatal defect found.
  - granary: raised storehouse on piers, stairs + rail, cupola roof vent, sheaf board, sack pallet, grain spill,
    barrels - no fatal defect found.
- Not rendered by DeepSeek: all `damaged` / `destroyed` / `under_construction` states and all LOD1s (Qwen pass).

## DeepSeek finish pass (Wave 1 completion) — 445/445 PASS, 24/24 renders inspected

| Step | Command | Result |
| :--- | :--- | :--- |
| workshop | `node .../build_workshop.mjs` | PASS: UC 10788/2764, intact 14919/4101, damaged 13835/3867, destroyed 8975/1715 |
| market_stalls | `node .../build_market_stalls.mjs` | PASS: UC 4594/1268, intact 11612/2414, damaged 12520/2492, destroyed 5866/1522 |
| granary | `node .../build_granary.mjs` | PASS: UC 10534/2976, intact 14743/4013, damaged 14483/3939, destroyed 10105/1962 |
| validator | `node .../validate_b.mjs` | **PASS 445 / FAIL 0** (exit 0) |
| contract | `verify-glb.mjs --profile vcol workshop market_stalls granary` | 24/24 GLBs PASS (`--profile vcol`, white factor, roughness 0.8, no extensions) |
| renders | `verify-png.mjs renders/*.png` | 24/24 PNGs VALID (12 LOD0 + 12 LOD1 quads, all opened and inspected) |

What changed: granary bell cupola + 2-course split ashlar piers (was 4-face pyramid/box piers) + wired
`roofFilter` so the damaged roof hole is actually cut + destroyed rebuilt with grounded brick stubs +
auto-grounded fallen roof panels (no floating sail) + hidden interior deck planks/under-floor barrels
removed for budget; market cloth folds (12×4 awning wave + valley shading, 3-column folded banners,
lifted crumpled destroyed rags clear of ash, second-layer flaps + hem ridges) + UC pad stones/diagonal
brace/half counter trestle; workshop 2-course ashlar plinth (duplicate plinth removed in damaged/UC),
applied half-timber gable trim, deeper awning folds, destroyed rebuilt with grounded brick stubs +
fallen roof panels + fallen sign lying flat (no mid-air roof/sign); shared roof palette/grade
(weathered red-brown), darker size-graded sooty rubble, fixed LOD1 roof slabs (previously missing on
intact) + granary LOD1 slab tilt sign + removed misplaced cream gable wedges.

### Render inspection — PASS/FAIL (all 24 opened)

| Asset | LOD0 quads (UC / intact / damaged / destroyed) | LOD1 quads (UC / intact / damaged / destroyed) |
| :--- | :--- | :--- |
| workshop | PASS / PASS / PASS / PASS | PASS / PASS / PASS / PASS |
| market_stalls | PASS / PASS / PASS / PASS | PASS / PASS / PASS / PASS |
| granary | PASS / PASS / PASS / PASS | PASS / PASS / PASS / PASS |

### Continuity + peak-bar verdicts (details + collapse stories in QWEN_NOTES.md)

- **workshop — peak-bar PASS.** UC→intact→damaged→destroyed continuity holds (plinth/posts/roof
  ridge/chimney/workbench/sign all on the same planes; roof hole on +X half carries into the two
  grounded fallen roof panels). Destroyed no longer has a mid-air roof sail or floating sign:
  grounded brick stubs + near-horizontal charred roof panels + rafters + graded rubble. Weakness:
  key-lit roof slope still warm terracotta, intact at 14919 tris.
- **market_stalls — peak-bar PASS.** Folded drape reads on awnings/banners; destroyed rags lifted
  clear of ash (no z-fight), layered folds/ridges, graded darker rubble; UC no longer sparse. Weakness:
  fold detail is geometric cells (no normal maps).
- **granary — peak-bar PASS.** Bell cupola (8-sided lathe) replaces pyramid; piers are 2-course
  split bevelled ashlar with mortar core; damaged roof hole + rafters now visible; destroyed rebuilt
  with grounded brick stubs + two near-horizontal charred roof panels + toppled cupola parts + graded
  rubble (no floating sail/wall panels). Weakness: caveat on peer says plinth; roof still warm on
  key-lit slope; damaged intact roofs share one tile grade.

Remaining risks: none blocking. LOD1 coarse boxes by design (recognizable silhouettes in all 12
LOD1 renders); granary pier detail small at 60 m; market destroyed cloth still stylised sheets.
QWEN_NOTES.md has full collapse-story coordinates for the runtime transition pass.

## Remaining risks

- Damaged/destroyed states were only checked numerically (bounds, tri count, collider overlap, overlaps of
  filtered kit parts inferred from bounds) - they need Qwen's first visual pass.
- `market_stalls` destroyed cloth rags sit on the ground (`addClothAwning` y 0.05-0.09) - check for z-fighting with
  ash mounds in render.
- Granary cupola pyramid is an `addSpike` 4-sided pyramid - stylised, could be tiled/hipped in polish.

## Wave 2 (DeepSeek V4.1 Flash) — `windmill`, `sawmill`, `mine_cart` — 788/788 PASS, 20/20 renders + strips inspected

Branch `pass2/b2-work-b`, new builders `build_windmill.mjs`, `build_sawmill.mjs`, `build_mine_cart.mjs`
(+ shared `addLog`, `addDisc`, `addGear`, `addGrounded` appended to `lib_work.mjs`; no existing helper
behaviour changed — the 3 Wave 1 builders were re-run and the 445 Wave 1 checks are unchanged).
`validate_b.mjs` extended: windmill + sawmill (4-state buildings, 15000 budget, door/opening clearance)
and mine_cart (prop branch: single `intact` state, 3000 budget, 1..2 colliders, `mine_cart.tscn` alias).
Total check count: 445 Wave 1 + 146 windmill + 149 sawmill + 48 mine_cart = **788 checks, 0 failed**.

| Step | Command | Result |
| :--- | :--- | :--- |
| lib_work helpers | appended `addLog`, `addDisc`, `addGear`, `addGrounded` | PASS (Wave 1 outputs byte-identical; validator 445 old checks PASS) |
| windmill | `node .../build_windmill.mjs` | PASS after budget trim (damaged 15234 -> 13506 by dropping rung/joist/knee-bracket/baluster bevels; 3 visual rounds: fieldstone palette + weathered canvas, destroyed cap chunks laid flat as shallow domes, spare sail lattice laid flat on trestles in UC) |
| sawmill | `node .../build_sawmill.mjs` | PASS first build (9.9-12.3k); 3 visual rounds: weathered pale-board/cut-wood palette + darker sawdust, ragged roof notch opened through the front eave, darker charred collapsed roof panels + rafter stubs, fallen blade moved to front-right rubble |
| mine_cart | `node .../build_mine_cart.mjs` | PASS after trim 4038 -> 2510 (bevel-0 sleepers/rocks/straps/stiles/blocks, dropped flange discs, 2 planks/end) and LOD1 trim 1140 -> 794 (no hub caps/flanges/blobs in LOD1) |
| validator | `node .../validate_b.mjs` | **PASS 788 / FAIL 0** (exit 0; 445 Wave 1 + 146 windmill + 149 sawmill + 48 mine_cart) |
| GLB contract | `verify-glb.mjs --profile vcol windmill sawmill mine_cart` | **18 / 18 GLBs PASS** (14 windmill/sawmill = 2 x 4 states x LOD0/1; 2 mine_cart; white factor, roughness 0.8, metallic 0, zero textures/extensions) |
| renders | `verify-png.mjs renders/{windmill,sawmill,mine_cart}_*_quad.png renders/*_continuity_strip.png` | **20 / 20 PNG VALID** (18 quads + 2 continuity strips) |
| Godot import | `godot --headless --path aether --import` | PASS, `.import` sidecars generated for all 18 new GLBs |

### Wave 2 final numbers (LOD0 / LOD1 tris, budgets 15000 / 15000 / 3000)

| Asset | State | LOD0 | LOD1 | LOD1 % | Colliders | Height | Bounds XZ (m) |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: | :--- |
| windmill | under_construction | 10654 | 3392 | 31.8% | 5 | 10.83 | x -3.12..3.54, z -2.94..3.87 |
| windmill | intact | 12284 | 4224 | 34.4% | 5 | 13.86 | x -3.81..3.81, z -3.10..3.30 |
| windmill | damaged | 13506 | 4080 | 30.2% | 5 | 13.86 | x -3.81..3.87, z -3.10..3.81 |
| windmill | destroyed | 11654 | 2752 | 23.6% | 5 | 3.87 | x -4.46..3.63, z -3.30..3.74 |
| sawmill | under_construction | 8290 | 2068 | 24.9% | 5 | 5.82 | x -5.39..5.98, z -3.15..3.15 |
| sawmill | intact | 12284 | 3152 | 25.7% | 6 | 5.81 | x -5.39..5.39, z -3.15..3.78 |
| sawmill | damaged | 10930 | 2682 | 24.5% | 6 | 5.82 | x -5.39..5.39, z -3.15..3.78 |
| sawmill | destroyed | 10936 | 2866 | 26.2% | 6 | 2.19 | x -4.97..5.17, z -2.98..4.40 |
| mine_cart | intact | 2510 | 794 | 31.6% | 2 | 1.68 | x -1.44..1.42, z -0.80..0.80 |

Windmill footprint declared 7.62 x 6.40 m (sails overhang the 5.3 m tower base in the static 45 deg X
pose: hub at (0, 10.05, +2.44), arm 4.35 m + 1.06 m lattice offset -> 7.62 m sweep, top 13.86 m).
Sawmill footprint 10.78 x 6.93 m (roof caps x ±5.39, cart handles to z +3.78). Mine cart 2.86 x 1.60 m.
Swap-in-place: both buildings overlap the intact XZ box 87-100% with centre shift <= 0.52 m.

### Render inspection — PASS/FAIL (all 18 quads + 2 continuity strips opened)

| Asset | LOD0 quads (UC / intact / damaged / destroyed) | LOD1 quads (UC / intact / damaged / destroyed) | Continuity strip |
| :--- | :--- | :--- | :--- |
| windmill | PASS / PASS / PASS / PASS | PASS / PASS / PASS / PASS | PASS (UC partial tower + 2 sail frames -> full 4-sail mill -> cap hole + tower breach + snapped sail -> stump + grounded cap shells + 2 fallen sails + gear) |
| sawmill | PASS / PASS / PASS / PASS | PASS / PASS / PASS / PASS | PASS (5-post half frame + patch + scaffold -> full sawshed -> eave-notch roof hole + snapped post + broken bench + derailed carriage -> 3 grounded roof planes + charred stubs + scattered logs/planks) |
| mine_cart | PASS (intact) | PASS (intact) | n/a (single-state prop) |

### Peak-bar verdicts

- **windmill — PASS.** Tapering 14-facet fieldstone tower with recessed mortar courses, 2-course 16-block
  ashlar plinth ring, 22 protruding ashlar accents, octagonal timber gallery (8 posts/rails/joists/braces),
  conical tiled cap with 4 tile-course ledges + weathervane, iron windshaft hub, 4 lattice/canvas sails
  (5 bays + patch + torn bays), arched door + 4 windows, millstones/sacks/barrels/ladder. UC = partial
  tower (ragged top + infill) + cap rib frame + 2 unclothed sails + flat spare lattice on trestles +
  side scaffold. Damaged = cap hole on +X flank + 6 charred ribs + tower breach front-right + soot,
  snapped 315 deg sail with dangling rungs + grounded outer half, torn cloth, open door, broken rail,
  fallen ladder, grain spill, rubble. Destroyed = ragged thick-walled stump (2.0-3.9 m) with infill +
  tumbled blocks, ruined charred door frame + fallen door leaf, 6 gallery post stubs + fallen deck
  planks, 3 shallow grounded cap shell chunks (no standing wing), eave segments, charred rafters,
  toothed brake gear + broken hub + windshaft, 2 grounded lattice sails + stub, burst sacks + ash +
  graded sooty rubble. Weakness: sail cloth still fairly pale in the studio key; cap shell chunk
  inner face reads salmon in back light; LOD1 sails are plain boards.
- **sawmill — PASS.** 6 heavy posts on ashlar footings, gabled planked roof (7 rafter pairs, 6 purlins,
  ridge, kingposts, knee braces, bargeboards, 6 rows/slope + 9 ridge caps + moss) in weathered red-brown
  planks; belt-driven saw rig (toothed blade, hood guard, arbor pulley, line shaft + big pulley + belt,
  riving knife, outfeed board); iron rails on 8 sleepers + flanged-wheel carriage clamping a 2.9 m log;
  6-log stack on skids; 4-layer plank stack; 3 sawdust mounds; tool rack (crosscut + frame saws, mallet,
  axe, pegs); hand cart with log + boards; barrel/crate/sacks; sawhorse + peavey. UC = 5 posts, half
  frame, 4 purlins, patch on back-left slope, half rails, bench frame, leaning blade, stacks, scaffold
  + ladder. Damaged = ragged notch through the front-right roof + charred rafters/purlins + scorch,
  snapped front-right post (stub + leaning upper piece), broken bench leg + drooping top planks +
  fallen guard, derailed carriage + dropped log, toppled log stack, slipped plank stack + 5 boards,
  half-collapsed tool rack, rubble/ash. Destroyed = 5 footings + 1 toppled, 5 charred post stubs +
  fallen column, 3 grounded collapsed planked roof planes with charred undersides/rafters + rafter
  stubs, fallen ridge/rafters/purlins, smashed bench + legs, saw blade lying flat, big pulley on ground,
  tossed carriage bunks/wheels, 2 logs left + 6 rolled, 9 strewn planks, collapsed tool rack, overturned
  cart, burst sacks/barrel, ash + graded sooty rubble. Weakness: pale cut boards still bright on the
  key-lit side; collapsed roof panels read a little flat in the back view; LOD1 shows the damaged roof
  without the notch (silhouette kept by frame/posts).
- **mine_cart — PASS (prop).** Single `intact` state: 5 sleepers, 2 iron rails, 6 graded ballast stones
  + dark gravel base, 4 solid iron-tyred wheels with hubs + hub spikes, 2 axles + blocks, 4 chassis
  beams, 1.5 x 0.9 m plank tub (3 flared side boards + 2 end boards), 4 iron corner stiles, 4 side straps
  + 4 end straps + 8 bolts, 2 draw hooks with coupling rings, dark ore bed + 6 ore rocks, 10 fanning
  aether crystals (cyan / violet / blue, hero crystal to 1.68 m) + 3 ground shards. 2510 / 794 tris
  (budget 3000), 2 box colliders, `mine_cart.tscn` alias emitted (Godot + layer-1). Weakness: vertex
  colours cannot self-illuminate — crystals read bright cyan/violet but rely on scene lighting; tub
  planks still light tan in direct key; LOD1 crystals are 4-sided.

Remaining risks: none blocking. LOD1 is coarse by design (plain boxes, no bevels). docs (collapse
stories + epicentres) are in `QWEN_NOTES.md` / `decision.md` addendum.
