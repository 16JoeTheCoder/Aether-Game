# Pair A - Homes, Wave 1 second half (`a2-civic`) - decisions and Qwen hand-off

Worktree `a2-civic`, branch `pass2/a2-civic` (base `191f17e`, gate batch). Scope: ELDER HALL, TAVERN,
HEALER'S HUT, STOREHOUSE - four swap-in-place states each (`under_construction`, `intact`, `damaged`,
`destroyed`), one vertex-coloured mesh + one shared material per state, far LOD, box colliders, metadata.

**Built and validated in the DeepSeek window (12:27-12:54): `elder_hall`, `tavern`, `healer_hut`.**
**`storehouse` was NOT started before the 13:00 hard stop - full spec + helpers in `HANDOFF.md` §2.**

## 1. File map

| What | Where |
| :--- | :--- |
| Libs | `pairs/a2-civic/lib_civic.mjs` (copy of gate `lib_gate.mjs`, paths -> `models/pairs/a2-civic`, material `civic_vcol`), `lib_civic_kit.mjs` (copy of gate `lib_megakit.mjs`, read-only MegaKit loader), `lib_civic_parts.mjs` (palette, kit grading, far-LOD kit stand-ins, shape builders, `emitAsset`) |
| Builders | `build_elder_hall.mjs`, `build_tavern.mjs`, `build_healer_hut.mjs` (each: LAYOUT, per-state `build*` functions, collider tables, metadata) |
| Validator | `validate_civic.mjs` -> `validation_report.json` + per-asset `<id>_validation.json` (426/426 checks pass on the 3 built assets, exit 0) |
| Layer-1 | `assets/models/pairs/a2-civic/<id>/` (lod0, lod1, lod1_raw, tscn, json, validation json) |
| Godot-ready | `aether/assets/models/pairs/a2-civic/<id>/` (GLBs + `.import` + `.tscn` + `<id>.json` + `<id>_validation.json`) |
| Notes | this file, `log.md`, `HANDOFF.md` |

## 2. Shared design (all buildings)

- **Material:** one shared white PBR vertex-colour material per state (`roughnessFactor 0.8`, `metallicFactor 0`),
  zero textures, `verify-glb.mjs --profile vcol` PASS on every GLB (single primitive, `COLOR_0` + `NORMAL`).
  Same reasoning as `gate/decision.md` §2: MegaKit base-colour PNGs are sampled per triangle in Node
  (`lib_civic_kit.mjs`), geometry is untouched; all colour comes from `COLOR_0`.
- **Kit colour grade:** `kitColor(L, scorch, opts)` in `lib_civic_parts.mjs` - same moss-stripe fix on
  `MI_RoundTiles`, deeper weathered tile grade, dirty plaster, darker trim, ground AO + eave shadow, noise.
  `MI_RockTrim`, `MI_MetalOrnaments`, `MI_Vine`, `MI_Brick/RedBrick` get explicit grades (gate only had some).
- **Kit conventions (audited):** walls 2.00 x 3.12 m, bay centred, exterior = local +Z, outer face at +0.09;
  `Roof_RoundTiles_4x4/4x6/4x8/6x8/6x10` = x-extent 2.76/2.76/2.76/4.12/4.12, z-extent 2.82/3.79/4.85/4.85/5.95,
  rise 3.73/3.72/3.71/4.89/4.89; `Roof_Front_Brick4/6/8` rises 2.94/4.38/5.31. Wall rectangle = 2 m bays:
  halfW/halfD are the wall centre planes, pivot on the ground at the rectangle centre, **door on +Z**.
- **Far LOD (authored, not decimated):** in `LOD1.on` + `LOD.simple` mode the same builder re-runs:
  bevelled boxes -> plain boxes, detail pieces dropped, kit windows/doors/shutters/chimney/crate/wagon
  swapped for cheap stand-ins (`addKitLod`), the 2.0k-4.3k tri kit roof replaced by `addLodRoof` (2 sloped slabs),
  rubble halved. Then `gltfpack -noq -kn -km -si 1.0`. LOD1 is 21-32% of LOD0 on the intact states.
  Scenes: `LOD1` node `visibility_range_begin = 45.0`.
- **Colliders:** 5-7 plain axes-aligned boxes per state, derived in each builder (`COL_WALLS` etc.); intact
  states leave the door opening walkable (validator check `door_clearance_walkable`).
- **Metadata (`<id>.json`):** asset_id, name, kind, source_pack, units, pivot, door_direction `+Z`,
  footprint (outer incl. overhang + wall_w/wall_d), region_tag `temperate_village`, material, door_clearance,
  triangle_budget, per-state scene/glb paths/triangles/bounds/height/colliders, `lod` block, `layout` block.
- **Validator (`validate_civic.mjs`, exits non-zero on failure):** metadata fields, four states, GLB vcol
  contract (1 primitive, 1 material, neutral white, roughness 0.68-0.85, no textures/URIs/forbidden ext),
  LOD0 <= budget (15000; 18000 only for `elder_hall`/`tavern`), LOD1 < 62% of LOD0, pivot at ground (min y +-0.02),
  bounds vs metadata, wall rectangle covered and centred in every state, LOD0/LOD1 bounds agree, 3-8 valid box
  colliders, door clearance not blocked in intact, `.tscn` refs + 45 m switch + collider node count.

## 3. Per-building design

### elder_hall (budget 18000 - justified: 6 x 10 m = 5-bay hall, 16 wall panels, 6x10 roof 4300 tris, signature ridge belfry)

- Layout: `halfW 3, halfD 5` (3 x 5 bays), floorY 0.35, wallTop 3.47, `Roof_RoundTiles_6x10` + `Roof_Front_Brick6`,
  ridge 8.36, roof overhang x +-4.12 / z +-5.95. Signature: **ridge bell-cote** (`addBelfry`, z=1.2, apex 11.41),
  steep 6x10 roof, carved **double door** (two iron-strapped leaves in pack frame, clearance x -0.56..0.56),
  stone steps 2.6 m wide, banner + 2 gold-bossed wall shields, gable glass rosette, side chimney with 2 pots,
  flower boxes, barrels, crate, woodpile, pot.
- States:
  - `intact` 17851 tris, LOD1 4687, height 11.41, 5 colliders.
  - `damaged` 17714 tris, LOD1 4598: ragged roof hole over right-rear (radial filter, x>0.3 z -4.1..0.1) + charred
    rafters/purlins + attic shade, breached right wall bays r1/r2 with splintered studs and leaning beam, left
    door leaf hanging 68 deg open, scorch at hole + breach, rubble spill outside the breach, 6 colliders.
  - `destroyed` 9507 tris, LOD1 2061, height 6.11: 8 pack wall panels cut by noise height fields, lower-left
    roof remnant sagging onto the stubs, charred uprights + fallen ridge + 4 rafters, chimney stump, fallen
    door leaf, joists + boards, 5 rubble piles (stones, rocks, tiles), 5 colliders.
  - `under_construction` 12619 tris, LOD1 3334: full plinth, floor frame + joists + 11 boards, 4 posts + bay
    posts, back wall 3 bays + left bay, stud framing (both open sides) + braces, roof skeleton (ridge, 11 rafter
    pairs, purlins, battens, 2 gable trusses, rear-left tiled patch), front-right scaffold + ladder, timber stack,
    2 block stacks, rubble, mortar tub, trestle, 6 colliders.

### tavern (budget 18000 - justified: two full 3.12 m storeys, 24 wall panels, 4x8 roof, balcony + awning + sign)

- Layout: `halfW 2, halfD 4` (2 x 4 bays), floorY 0.35, upper floor 3.47, wallTop 6.59, `Roof_RoundTiles_4x8` +
  `Roof_Front_Brick4`, ridge 10.30, overhang x +-2.76 / z +-4.85. Signature: **two-storey** with jetty belt
  (beams + joist ends), **front balcony** with rail/balusters/support posts, **striped awning** (`addAwning`,
  7 red/cream stripes + valance + poles) over the ground-floor door/window, **hanging mug sign** (`addHangingSign`
  emblem `mug`) on the right wall, gable shield, side chimney (top 10.8, pokes past the ridge), custom plank door
  in pack frame (clearance x 0.42..1.58), beer-garden trestle table + 3 mugs + 2 stools, 2 barrels.
- States:
  - `intact` 17604 tris, LOD1 5633, height 11.32, 5 colliders.
  - `damaged` 17745 tris, LOD1 5425: roof hole upper back-right, breaches at back-right ground bay + upper
    back-right + right upper bay (z=1) with splintered studs, door hanging 56 deg, torn sign bracket, scorch,
    balcony + awning survive, rubble spill back + right, 6 colliders.
  - `destroyed` 8511 tris, LOD1 1811, height 8.58: 7 wall stubs cut by height fields (incl. 1 upper), lower-left
    roof remnant sagging, charred uprights, fallen ridge + 4 rafters, sunken chimney broken at 5.58, hanging
    broken balcony beam, fallen door leaf, joists + boards, 5 rubble piles, 5 colliders.
  - `under_construction` 10602 tris, LOD1 2944: plinth, floor frame + joists + boards, 4 full-height posts, back
    wall 2 bays + left bay (ground) + left bay (upper), stud framing both storeys + braces, roof skeleton (ridge,
    9 rafter pairs, purlins, battens, 2 gable trusses, rear-left tiled patch), front scaffold 3 lifts + ladder,
    timber stack, 2 block stacks, mortar tub, 6 colliders.

### healer_hut (budget 15000)

- Layout: `halfW 2, halfD 2` (2 x 2 bays), floorY 0.30, wallTop 3.42, `Roof_RoundTiles_4x4` +
  `Roof_Front_Brick4`, ridge 7.15, overhang x +-2.76 / z +-2.82. Signature: small cozy cottage + **round stone
  kiln/oven** (`addRoundKiln`, drum + dome + flue + glowing arched mouth, at x=-2.92, z=-0.55, faces front-left),
  2 **raised herb beds** (`addHerbBed`, mixed + tall), **herb window boxes** (front + right), 5 hanging herb
  bundles under the front eave and right eave, **apothecary hanging sign** (`mortar` emblem, green on cream),
  stepped pot stand with 5 potted herbs, pound stump (mortar + pestle), sacks, barrel, herbs-green door (10 deg
  ajar, pack frame, clearance x 0.42..1.58), pack vine on the front-right corner, gable herb shield.
- States:
  - `intact` 14798 tris, LOD1 3644, height 8.19, 5 colliders (4 walls + door gap; kiln sits outside the wall
    box, no extra collider needed - note: kiln is at x -3.6..-2.2, z -1.25..0.15, walk-around prop).
  - `damaged` 11997 tris, LOD1 3115, height 8.19, 7 colliders: roof hole front-right, right-front bay breached
    with charred studs + leaning beam, door hanging 62 deg, scorch, rubble + tiles right-front, kiln + left herb
    bed + barrel survive, right bed wrecked.
  - `destroyed` 6897 tris, LOD1 1497, height 5.09, 5 colliders: 5 wall stubs, lower-left roof remnant, charred
    uprights + ridge + 3 rafters, chimney broken at 4.68, **kiln dome stands** as the ruin landmark, fallen door,
    joists, 4 rubble piles.
  - `under_construction` 9015 tris, LOD1 2392: plinth, floor frame + joists + 6 boards, 4 posts, back wall 2
    bays + right bay, stud framing + braces, small roof skeleton (ridge, 7 rafter pairs, purlins, 2 trusses,
    rear-left tiled patch), front scaffold + ladder, timber + block stacks, empty herb-bed frames, kiln stone ring
    foundation (0.3 m drum), 6 colliders.

### storehouse (NOT BUILT - afternoon pass, see HANDOFF.md §2)

## 4. Qwen - where to edit (shape + material steps only)

Re-run after edits: `node assets/tools/asset-pipeline/pairs/a2-civic/build_<id>.mjs` then
`node assets/tools/asset-pipeline/pairs/a2-civic/validate_civic.mjs` (from `assets/`). `--stats` prints
per-section triangle counts; `--no-lod` skips gltfpack for fast shape iteration.

- **Palette:** `P` at the top of `lib_civic_parts.mjs` (timber, stone[], roofTile, cloth, clothCream, herb,
  herbPale, herbFlower, glass, glassGlow, gold, copper, sack, ale, parchment, bell...). Extra accent sets can be
  passed per helper (`colors` on `addHangingSign`, `col` on `addBanner`/`addWallShield`/`addAwning`).
- **Kit grade:** `kitColor()` and `scorchAt()` in `lib_civic_parts.mjs`; per-state scorch callbacks at the top of
  each `buildDamaged()` / `buildDestroyed()` / `buildUnderConstruction()`.
- **Shape helpers (in `lib_civic_parts.mjs`):** `addPlankDoor`, `addHangingSign`, `addAwning`, `addBanner`,
  `addWallShield`, `addBelfry`, `addRoundKiln`, `addHerbBed`, `addHerbBundle`, `addHerbStand`/`addPoundStump`
  (in `build_healer_hut.mjs`), `addSack`, `addTable`, `addStool`, `addLadder`, `addScaffold`, `addTimberStack`,
  `addBlockStack`, `addQuoins`, `addStone`, `buildPlinth`, `buildCornerPosts`, `buildRoofTrim`, `buildChimneyTop`,
  `addGlassPane`, `buildFlowerBox`, `buildLantern`, `addBarrel`, `addBench`, `addWoodPile`, `addPot`,
  `addRubblePile`, `addAtticShade`, `addLodRoof`, `addKitLod`.
- **Per-building composition:** `layWalls`, `dressWindows`, `buildStoreyTrim`/`buildGreatDoor`/`doorSteps`
  (tavern / elder hall), the four `build*` state functions, `MOSS` lists, door open angles, rubble counts.
- **Do NOT touch:** `LAYOUT` / `L` numbers (halfW/halfD/floorY/storey/ridgeRise/roofOver*), the collider arrays
  returned by each state, `emitAsset()`, `tscn()`, metadata writer, `gltfpack` call, budget constants. Adding
  triangles is fine only up to the budget: elder_hall intact 17851 / damaged 17714 (of 18000 — ~150-290 headroom),
  tavern intact 17604 / damaged 17745 (~250-400 headroom), healer_hut intact 14798 (~200 headroom). Remove
  lower-value pieces if you add: e.g. elder_hall front shield(s), one rafter pair, woodpile; tavern joist ends,
  balusters, stool; healer_hut one hanging bundle or the barrel.

## 5. What is weak / placeholder-looking right now (Qwen: fix these first)

1. **No renders yet** - only numeric checks + `verify-glb` passed. Nothing was looked at visually. Run one quad
   render per asset first (`godot --path aether res://tools/viewer.tscn -- --model res://assets/models/pairs/a2-civic/<id>/<id>_intact_lod0.glb --camera quad --out <abs>.png`)
   and check: doors sit in their frames (custom plank leaves at z = halfD + 0.06..0.16, hinge x = centre-0.55
   for single doors, +-0.56 for the hall double door), balcony/awning/sign orientation on the tavern, kiln and
   herb beds not intersecting the walls or each other on the hut.
2. **Elder hall roof remnant (destroyed)** is a lower-left pack-roof slice dropped 0.45-2.6 m with no rafters
   under it yet - it may read as a floating shelf; add 2-3 charred purlins under it / tuck the torn edge into the
   stubs. The **belfry** is custom timber + 4 flat roof triangles (reads faceted); shingle rows or a trim would
   help. The **custom double door** uses two leaves of 0.55 m with 3 planks each - reads narrow; consider 4
   planks + heavier iron bands or the pack `Door_8_Round` (1142 tris) if budget allows by dropping the woodpile
   + notice-board leftovers.
3. **Tavern** is the busiest state (17.7k): the awning + balcony + jetty joist ends can read noisy; tune stripe
   colours (`colA`/`colB`), cloth roughness impression and the sign paint (parchment/ale/gold). The destroyed
   tavern roof remnant is the smallest of the four (389 tris) - enlarge slightly if it reads thin. The
   balcony has no flower box now (cut for budget).
4. **Healer hut "rounded/cozy"** relies on the kiln + herb beds + bundles; the shell itself is still a square
   4x4 MegaKit cottage. Push coziness via colour (warm limewash plaster, mossy stone, deep herb greens, terracotta),
   fuller herb foliage (more blobs/flowers on the beds), and a warmer kiln mouth glow. The hanging bundles are
   small simple blobs.
5. **Roof tiles** still read orange-red under studio light on all three (same issue as gate house) - deepen the
   `MI_RoundTiles` grade in `kitColor()`. Moss cushions are flat light-green blobs - darken/tuck or restyle.
6. **LOD1**: `addLodRoof` slabs are flat dark red boxes with the kit gable (0500 tris) showing below; acceptable
   at 45 m, but check the LOD1 silhouette once.
7. **`.import` files**: generated by one `godot --headless --path aether --import` at the end of the DeepSeek
   window (if missing in git, re-run import once). No non-headless renders were run.

---

## Addendum — visual pass completed (DeepSeek V4.1 W1)

All three built assets (`elder_hall`, `tavern`, `healer_hut`) received the full visual pass:
weather red-brown roof grade unified with a1-homes, restyled moss, belfry shingle roof, balcony
post fix + planter + calmer awning, kiln orientation/glow/terracotta restyle, fuller herb beds
and bundles, and a systemic destroyed rework (clipped ragged wall stubs, leaning collapsed tiled
roof planes with rafters, graded sooty rubble with ash patches, flat fallen doors) for all three.
Renders: 24 state/LOD1 quads + 3 continuity strips in `renders/`, all inspected PASS.
Validator 426/426 PASS; `verify-glb --profile vcol` 36/36 PASS. Full collapse-story doc and
remaining weaknesses: `QWEN_NOTES.md`; pass log: `log.md`. `storehouse` remains NOT built.

## Addendum 2 — storehouse built (deferred Wave 1 asset, DeepSeek V4.1 W1)

`build_storehouse.mjs` implements HANDOFF §2: fortified 6x8 m stone-brick storehouse, 3x4 bays,
weathered red-brown 6x8 roof + brick6 gables, double plank doors in stone jambs/lintel/threshold,
corner quoin buttresses, coarse plinth, hoist beam + rope hook + hanging sack + barred loft window
on the front gable, keys hanging sign, notice board, 5 sacks/crate/barrel/lantern. Four states +
LOD1 rendered/inspected PASS; `validate_civic.mjs` 568/568 PASS (storehouse 142/142), verify-glb
8/8 PASS. Collapse story + remaining weaknesses in `QWEN_NOTES.md`, pass log in `log.md`.
`storehouse` is now BUILT; `refinery` remains not built.
