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
