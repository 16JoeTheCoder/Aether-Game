# Pair B (Work) Wave 1 - decisions, build notes and Qwen hand-off

Assets: **`workshop`** (open-fronted craftsman shed), **`market_stalls`** (combined market row of 3 stalls),
**`granary`** (raised storehouse with vented roof). Each has four swap-in-place states
(`under_construction`, `intact`, `damaged`, `destroyed`), one mesh + one shared material per state,
authored far LOD, box colliders, `.tscn`, JSON metadata and a passing validator.

## 1. File map

| What | Where |
| :--- | :--- |
| Build scripts + libs | `assets/tools/asset-pipeline/pairs/b2-work-b/`: `build_workshop.mjs`, `build_market_stalls.mjs`, `build_granary.mjs`, `lib_work.mjs` (pair palette + shape builders + kit grading + LOD stand-ins + common pipeline writer), `lib_b.mjs` (gate `lib_gate.mjs` with pair paths), `lib_megakit.mjs` (gate MegaKit loader), `probe.mjs` (kit part size/tri probe), `validate_b.mjs` |
| Layer-1 intermediates | `assets/models/pairs/b2-work-b/<asset_id>/` (lod0, lod1, lod1_raw, tscn copies, json, validation json) |
| Godot deliverables | `aether/assets/models/pairs/b2-work-b/<asset_id>/` (GLBs + `.import`, `.tscn`, `<asset_id>.json`, `<asset_id>_validation.json`) |
| Reports | `validate_b.mjs` -> `validation_report.json` (445/445 checks pass) |

## 2. Decisions

- **Custom vertex-colour GLB (`vcol`), one mesh, one shared material per state, roughness 0.8, metallic 0.**
  Same contract as the gate batch `house_01`: MegaKit kit parts are loaded read-only, base-colour PNGs sampled
  per triangle -> flat vertex colours, graded in `makeKitColor()` (tile moss fix + deep red-brown grade,
  plaster/wood/brick grade, ground AO, eave shadow, noise, optional `scorchAt()` callback), geometry untouched.
  Real bevelled custom geometry sits on top (plinth stones, posts/beams, cloth, props).
- **Far LOD is authored, not decimated**: `LOD.simple = true` rebuilds the same composition with bevel-free boxes
  (12 tris instead of 44), detail dropped, heavy kit parts swapped (roof -> 2 slabs + gable wedges in
  `addRoofSlabLod`, doors -> dark slab, windows -> glass pane), then packed with `gltfpack -noq -kn -km -si 1.0`.
  Scenes swap at 45 m via `visibility_range_begin = 45.0` on the LOD1 instance.
- **`market_stalls` = ONE combined "market row" set asset** (3 stalls at x = -3.15, 0, +3.15), not separate
  variants: reads as a village market from 60 m, one mesh/material/collider set, one swap-in-place target.
  Documented in `<asset_id>.json` (`kind: "market_set"`, `states_note`).
- **Plinths use ONE course of large bevelled stones** (`courses: 1, stoneH: 0.30/0.17`) instead of the gate's
  two courses: each bevelled stone is 44 tris; one chunky course reads the same at 60 m and saves ~1.5k tris per building.
- **Colliders**: 4-7 axis-aligned box colliders per state derived from the builder return; door / customer
  openings are kept free (checked by validator): workshop open front between posts (x -2.78..+2.78, z 1.8..2.2),
  market customer strip z 1.15..2.6, granary door bay x 0.46..1.54, z 1.85..2.2 above the walkable stair/landing boxes.
- **Pivot**: ground centre of the footprint; every state's min y is clamped to 0 and validated within -0.02..0.06 m;
  all four states of an asset share the same centre within 0.5-0.6 m and overlap the intact XZ bounds >= 60%.

## 3. Assets

### workshop (`kind: building`, pivot ground centre, open front + awning face +Z)
- LAYOUT: wall centre planes 6.0 x 4.0 m (x ±3.0, z ±2.0), plinth top / floor y = 0.30, wall top 3.42,
  ridge 7.14, awning z 2.08..3.65 (y 3.20 -> 2.56), hanging sign to z 4.30, chimney top 8.05.
- Kit parts: `Roof_RoundTiles_4x6` (rotY 90), 2 x `Roof_Front_Brick4` gables, back wall
  `Wall_UnevenBrick_Window_Wide_Flat` + 2 `Wall_UnevenBrick_Straight`, sides `Wall_UnevenBrick_Straight` /
  `Wall_UnevenBrick_Window_Thin_Round` + `Window_Thin_Round1`, `Prop_Chimney2`. Custom: corner/intermediate posts,
  header + braces, low plank front side walls, one-course stone plinth, plank floor, striped canvas awning
  (`buildAwning`, 9 stripes orange/cream/green, sag, front valance 11 flaps), painted cog sign (`buildSign`),
  long workbench (`buildWorkbench`: 3.84 m top, legs, shelf, tool wall with 2 saws, mallet, hammer, chisels,
  pegs, vice, half-made barrel, plane, lantern, shavings, under-bench crate + toolbox), `buildClutter`
  (grindstone, 10-log pile + chopping block + axe, barrel, bucket, 2 crates, sack, hay bale, broom), 2 clay pots on chimney.
- States: `intact` 13535/3861 tris (LOD0/LOD1), 6 colliders; `under_construction` 11240/2972, 6 (plinth, joists,
  back-half boards, 2 wall kits + stud framing, full roof skeleton + half-laid tiles, left gable truss, front-right
  scaffold + ladder, timber/brick/stone stacks, cloth rolls, half-built bench); `damaged` 13855/4075, 6 (front-left
  roof hole + charred rafters, right low wall smashed, right third of awning torn + broken strut + missing valance
  flaps, sign askew, broken bench end, barrel/crates tipped, scorch tint); `destroyed` 6634/1337, 4 (charred post
  stubs, filtered wall remnants, sagging back-left roof remnant, fallen ridge + rafters, torn cloth + valance on ground,
  toppled grindstone, bent sign, rubble + tiles + ash). Footprint declared 8.6 x 7.1 (intact bounds 8.58 x 7.06).

### market_stalls (`kind: market_set`, 3 stalls in a row at x = -3.15 / 0 / +3.15, customers on +Z)
- Per stall 2.84 m wide, depth 1.84 m (posts at ±1.42, ±0.92), back post top 2.86, front 2.34, awning front 2.38 + valance.
- Palette/identity: greengrocer = green/cream + gold, tilted open veg crates, basket, veg heap, lower-shelf sacks,
  side crate stack + sack; clothier = crimson/gold/cream + 5 hanging coloured cloths (`clothierHang`: teal, plum,
  rose, gold, green) at the back beam, folded cloth stacks + cloth-roll basket + 3 standing rolls on the counter, side crate + gold sack;
  baker = blue/cream + rose, 2 bread baskets, board with bread + fish, barrel + basket on the shelf, side barrel + sack.
  Each stall: cloth skirt with accent stripe, small hanging sign with emblem (leaf/diamond/loaf), lantern bracket on the centre stall.
- States: `intact` 10848/2414, 6 colliders; `under_construction` 4094/1172, 4 (stall 0 frame + half awning + bare
  counter, stall 1 posts + back beam + leaning beam + pad stones, stall 2 pad stones + timber stack + trestle,
  striped cloth-roll bundle + rolls, crate with folded cloth, sawhorse with cloth, bales, crate, sacks, lantern on stake);
  `damaged` 11860/2492, 6 (torn/fallen awnings per stall, leaning posts, broken counters, hanging cloths ragged + dropped
  banners, tipped baskets/crates, goods on the ground, small rubble + ash); `destroyed` 5304/1324, 4 (charred post stubs,
  collapsed counter slabs + fallen beams, torn striped awning rags + banners on the ground, scattered produce/bread,
  cloth rolls, burst sacks, ash + rubble, fallen sign). Footprint declared 10.3 x 2.6 (intact bounds 10.29 x 2.56).

### granary (`kind: building`, raised storehouse, door + stairs +Z at x = +1.0)
- LAYOUT: wall centre planes 4.0 x 4.0 (x ±2.0, z ±2.0), floor y = 0.82 on 8 capped stone piers (h 0.62 + cap 0.11),
  wall top 3.94, ridge 7.67, cupola cap top 9.08, roof `Roof_RoundTiles_4x4` + 2 x `Roof_Front_Brick4` gables.
- Kit walls: front `Wall_UnevenBrick_Window_Wide_Round` + `Window_Wide_Round1` + closed shutters, door bay
  `Wall_Plaster_Door_Round` + `DoorFrame_Round_WoodDark` + `Door_4_Round`; back 2 x `UnevenBrick`; sides
  `UnevenBrick` back / `Plaster_Straight` front. Custom: piers, sill beams, 5 joists, 8 under-floor X-braces, 9-plank
  deck, corner posts + sill/belt beams + braces + 8 eave brackets + 4 bargeboards, ridge cupola vent (`buildCupola`:
  saddle, 4 posts, 3 louvre rows x 4 sides tilted 28°, top plate, 4-sided tile pyramid + iron finial), timber stairs
  (`buildStairs`: landing + 5 closed-riser treads, 2 stringers, 2 newel posts + caps, 2 sloped handrails, landing rails,
  gate rails), wheat-sheaf board over the door (`buildSheafBoard`), stock (`buildStock`: pallet + 4 stacked sacks,
  burst sack + 2 grain mounds + basket, 4 barrels, crates, pots, lantern bracket).
- States: `intact` 14599/3937, 7 colliders (door bay free, walkable landing + stair boxes); `under_construction`
  9734/2736, 6 (all 8 piers + joists + half deck, 3 wall kits + stud framing, roof skeleton + half tile patch, back gable
  truss, cupola frame, right-side scaffold + back ladder, stone/timber stacks, sacks, crate, barrel); `damaged`
  14823/3975, 6 (front-right roof hole + charred rafters, right-front bay breached with splintered studs, filtered
  window/back-right walls, door swung open 62° on its hinge, charred frame trim, 4-step broken stairs + bent rail,
  torn sacks + grain spill, broken barrel, scorch tint, rubble/tiles); `destroyed` 7123/1378, 4 (5 piers standing +
  2 toppled, broken joists + fallen boards, wall remnants cut by a noise height field, sagging back-left roof chunk,
  fallen ridge + rafters + cupola pyramid on the ground, smashed stairs, burst sacks + 3 grain heaps, ash + rubble).
  Footprint declared 6.2 x 7.1 (intact bounds 6.20 x 7.10).

## 4. What Qwen should focus on (looks)

Edit only shape/material steps, then re-run the 3 builders + validator (commands in `HANDOFF.md`). Nothing else
(splits, colliders, LOD logic, metadata, budgets) goes stale.

- **Palette**: `P` in `lib_work.mjs` (all colours start as sRGB hex -> linear). Retune cloth stripe
  saturation/value (`clothOrange/Cream/Green/Red/Gold/Blue/Rose/Teal/Plum`), timber/plaster/stone tones, grain/gold.
- **Kit grading**: `makeKitColor({...})` in `lib_work.mjs` (tile grade strength `tile`, plaster `plaster`, wood `wood`,
  brick `brick`, `groundAO`, `eave`, `scorch`). Per-state tint objects are created in each builder.
- **Shape functions to polish**:
  - `lib_work.mjs`: `addClothAwning` (sag, hem slivers, scallop), `addValance` (flap silhouettes), `addSack`
    (blob proportions/neck), `addBarrel` (bulge/hoop thickness), `addCrate` (battens/braces), `addBasket`,
    `addGrindstone`, `addRubblePile`, `addGrainMound`, `addRoofSlabLod` (LOD1 silhouette).
  - `build_workshop.mjs`: `STRIPES`, `AWN` (awning span/slope/sag), `buildAwning`, `buildSign` (painted cog),
    `buildWorkbench` (tool wall + items), `buildClutter`, `buildRoofAndGables` (moss, ridge caps), chimney pots.
  - `build_market_stalls.mjs`: `STALLS` specs (stripes/accent/emblem/goods), `stallAwning`, `stallCounter` + goods
    layouts, `clothierHang` colours, `stallSign`, destroyed `rag()` cloth patches. Real strengthener: more readable
    goods stacks and stronger stripe contrast; UC is the thinnest state (4.1k tris) - can take more site dressing.
  - `build_granary.mjs`: `buildCupola` (louvre/cap shape), `buildStairs` (rail caps/proportions), `buildStock`
    (sack/grain staging), `buildSheafBoard` (emblem), `buildFrameTrim` (brackets/braces).
- **Known weaknesses (honest)**: (1) all cloth is faceted flat-shaded double-sided cells - no normal-mapped folds;
  Qwen can add more sag/wave and edge strips. (2) Stone plinths are one bevelled course (budget choice). (3) Workshop
  chimney pots and side window are simple; the tool wall reads only within ~15 m. (4) Market row: gaps between stalls
  are 0.3 m (not walk-through); awnings are visually strong but under_construction is sparse. (5) Granary: the cupola
  pyramid uses `addSpike` (4 flat faces) - a tiled mini-roof with corner hips would look better; under_construction
  has no stairs (intended). (6) No renders were produced by DeepSeek except three numeric spot-checks
  (workshop/market/granary intact quad PNGs in `%TEMP%\opencode\b2_*_quad.png`) - damage/destroyed states are
  unrendered and should be checked visually first by Qwen.
- **What NOT to touch**: `LAYOUT` / `STAIR` / `PIERS` constants, collider arrays and `door_clearance`,
  triangle counts above 15000 (`writeAsset` throws), `writeAsset` / `tscnFor` / `validate_b.mjs` expectations,
  mesh-per-state count, material count (must stay 1), roughness range 0.68-0.85, `addKitLod` LOD1 swaps.

## 5. For the afternoon pass (completed — see QWEN_NOTES.md / log.md)

Nothing in Wave 1 second half was left unbuilt. Completed in the DeepSeek finish pass: granary
bell cupola + 2-course ashlar piers + damaged roof hole wiring + destroyed grounded brick stubs /
fallen roof panels; market cloth folds (awnings/banners/rags lifted clear of ash); workshop 2-course
plinth + gable half-timber + destroyed fallen roof/sign; shared weathered roof grade + graded sooty
rubble + LOD1 roof slab fixes. Optional follow-ups remain: extra stall variants (fishmonger/potter),
Wave 2 (windmill, watermill, sawmill, lumber yard, fishing dock, crane, mine carts and rails) - reuse
`lib_work.mjs` helpers (`addClothAwning`, `addValance`, `addSack`, `addBarrel`, `addCrate`,
`addRubblePile`, `addScaffold`, `addLadder`, `addFallenRoofPanel`, `addMasonryStub`, `addKitLod`,
`writeAsset`).

## 6. Wave 2 addendum (DeepSeek V4.1 Flash) — `windmill`, `sawmill`, `mine_cart`

Added 3 assets with the same pipeline contract (one vcol mesh/material per state, white baseColorFactor,
roughness 0.8, metallic 0, zero textures, `gltfpack -noq -kn -km -si 1.0`, `.tscn` with `visibility_range_begin
= 45.0` + box colliders, metadata JSON, layer-1 + Godot copies, `.import` sidecars). New shared helpers in
`lib_work.mjs` (`addLog`, `addDisc`, `addGear`, `addGrounded`) are additive only — Wave 1 builders re-run to
identical geometry and the Wave 1 445 checks are unchanged. `validate_b.mjs` now also has a `prop` branch
(single `intact` state, 3000 budget, 1..2 colliders, `<id>.tscn` alias). Validator: **788/788 PASS**.

| Asset | Kind | under_construction | intact | damaged | destroyed | LOD1 % |
| :--- | :--- | ---: | ---: | ---: | ---: | :--- |
| windmill | building (4 states) | 10654 / 3392 | 12284 / 4224 | 13506 / 4080 | 11654 / 2752 | 23.6-34.4% |
| sawmill | building (4 states) | 8290 / 2068 | 12284 / 3152 | 10930 / 2682 | 10936 / 2866 | 24.5-26.2% |
| mine_cart | prop (1 state) | - | 2510 / 794 | - | - | 31.6% |

- **windmill:** 14-facet tapering fieldstone tower (r 2.30 -> 1.58, y 0.36..8.90) on a 2-course 16-block
  ashlar plinth ring (r 2.52, door gap at front), octagonal timber gallery at y 4.56 (r 2.86), conical
  tiled cap (y 8.98..11.10) with 4 tile-course ledges + finial + weathervane, iron hub at (0, 10.05, 2.44)
  driving 4 lattice/canvas sails at 45/135/225/315 deg (arm 4.35 m + 1.06 m lattice offset; static X pose
  sweeps 7.62 m wide x 13.86 m tall, **overhangs the tower base** — declared footprint 7.62 x 6.40 m).
  Arch door +Z with stone jambs/arch + 2 steps; 4 windows at (ang deg from +Z toward +X, y): (46, 3.15),
  (-58, 6.45), (150, 6.60), (92, 7.25). Props: millstone pallet (-1.95, 2.2) + leaning millstone
  (-1.32, 2.02), 4 sacks, 2 barrels, crate, grain mounds, ladder (2.62, 2.95) -> (1.98, 4.64, 2.08).
  Colliders 5 (tower base 3.3^2, upper 2.7^2, millstone pallet, sack/barrel cluster, ladder); door bay
  x ±0.46, z 2.0..2.75 kept clear. Destroyed bounds x -4.46..3.63, z -3.30..3.74, h 3.87.
- **sawmill:** open-sided timber sawshed, posts x -4.6/0/+4.6, z ±2.4 on ashlar footings (top y 0.46);
  plates y 3.46, ties y 3.40, ridge y 5.50, 7 rafter pairs (x -4.95..4.95), 6 purlins, 6-row planked roof
  at SIGMA slope 3.52 -> 5.62 over z ±3.04 (weathered red-brown planks, 9 ridge caps, moss, bargeboards
  x ±5.06). Saw bench top 0.98 (x -0.95..2.05, z -0.08..1.08, slot z 0.44..0.60), toothed blade centre
  (0.95, 1.40, 0.52) R 0.54, hood guard, arbor pulley (0.95, 1.40, -0.05), line shaft y 3.02 z -0.62,
  big drive pulley (0.95, 3.02, -0.62) R 0.42 + 2 belt runs. Rails z -1.38/-0.72, x -3.55..3.65, 8
  sleepers; carriage x 1.55, wheels y 0.334, log centre (1.55, 0.745, -1.05) 2.9 x 0.54 m. 6-log stack
  on skids (x -4.35/-2.45, z -0.95), 4-layer plank stack (x 3.5, z 0.86..2.0), 3 sawdust mounds, tool rack
  on z -2.35 (x -3.95..-2.05, y 1.55..2.65), hand cart at (-3.72, z 2.02) handles to z 3.78, sawhorse
  (-2.35, 0.35), barrel (4.35,-2.05), crate (-0.75,2.05), sacks (4.25,-1.35)/(4.38,-0.72), loose log
  (-1.9, 2.62). Open front-right bay x 0.35..3.65, z 2.25..2.9 kept free of colliders (intact + damaged);
  colliders 6 intact / 6 damaged / 5 UC / 6 destroyed. Destroyed bounds x -4.97..5.17, z -2.98..4.40, h 2.19.
- **mine_cart:** static prop, single `intact` state (no swap states). Track along X: 5 sleepers (x -1.14..
  1.14), rails z ±0.42 x ±1.31 (top y 0.175), 6 ballast stones + gravel bed; cart centred x 0.05: wheels
  (x -0.31/0.41, y 0.365, z ±0.42, R 0.19), chassis, 1.5 x 0.9 m tub (3 flared side boards + 2 end boards,
  top rim ~y 1.06-1.10), iron stiles/straps/bolts, draw hooks at x ±0.93 y 0.5; ore bed + 6 rocks + 10
  aether crystals (Cyan `#0c6f8c/#22c9e6/#8ff4ff/#e8ffff`, Violet `#3d2470/#7350d8/#b79bff/#f0e8ff`,
  Blue `#1c3f8f/#3d7bff/#9fc2ff/#e9f2ff`), hero crystal (0.0, 0.82) -> 1.68 m; 3 crystal shards spilled on
  ballast at (-1.02, 0.10, 0.60), (-0.72, 0.10, 0.68), (0.95, 0.11, -0.66). One mesh/material, 2 box
  colliders (cart body [0.05, 0.62, 0] 1.76 x 1.24 x 1.08; track bed [0, 0.10, 0] 2.64 x 0.20 x 1.30),
  `mine_cart_intact.tscn` + top-level `mine_cart.tscn` alias (Godot + layer-1), `mine_cart_intact_lod0/1.glb`.
  LOD1 = 794 tris (31.6%). Bounds 2.86 x 1.60 m, height 1.68 m.

Remaining weaknesses: windmill/sawmill sail cloth / pale cut boards still bright under the studio key
(vertex colours, no textures); mine_cart crystals cannot self-illuminate in a vcol-only contract (bright
cyan/violet albedo only); LOD1s are plain boxes/boards by design. Full collapse-story coordinates for the
runtime transition pass are in `QWEN_NOTES.md` (Wave 2 section).
