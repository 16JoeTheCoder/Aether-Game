# Pair B — Work, Wave 1 first half (DeepSeek pass) — decisions, budgets, Qwen hand-off

Scope assigned: FORGE, AETHER MINE, REFINERY (3 buildings, 4 swap-in-place states each).
**Delivered in this pass: `forge` and `aether_mine`** (both complete, validated, 185/185 checks).
`refinery` was NOT built before the discount window closed — see `HANDOFF.md` for its spec and the ready
helpers in `lib_pair.mjs` (`addVat`, `addPipe`, `addCrystalCluster`, `addPlinth`, `addPostsAndBeams`, ...).
`validate_pair.mjs` already knows its id/footprint (6 × 6) and will check it as soon as its metadata exists.

## 3b. aether_mine — design (6 × 4 m rock-face + tunnel module; pivot at ground footprint centre; mouth + track on +Z)
- Mouth on +Z at z 1.15, walkable tunnel x ±1.28, 2.9 m high, back z −2.3 (dark double-sided interior planes
  with violet/blue bounce, 2 timber sets at z −0.35 / −1.35, 5 crystal clusters in `P.aether` / `P.aetherViolet`).
- Portal at z 1.5: posts x ±1.62 (0.40 m sq, 3.5 m) on stone pads, iron straps, lintel 4.16 m at y 3.82,
  knee braces, king post + cap beam + rafters, 17° tilted 5-plank awning on 2 purlins, crystal sign board,
  hanging iron lantern (aether glow box). MegaKit `Wall_UnevenBrick_Straight` wings at x ±2.65, z 1.25 with
  stone plinth/cap and iron ring plates. 20 jittered rock blobs (`addRock`, 8×5, jitter 0.74–1.22, aether bounce
  in colour) form the mound to 7.0 m; back-fill blobs around (never inside) the tunnel void.
- Track `addRailTrack`: gauge 0.62, sleepers z 0.9→5.6, rails 0.9→5.6, buffer stop at 5.52. `addMineCart`
  loaded with crystal clusters at (0, 0.15, 3.15) (wheels sit on rail head y 0.16).
- States: intact (all above + crates, barrels, ore heap with crystals, timber stack, flank crystals).
  under_construction (portal frame + king-post truss, no awning/sign, left wing built + right wing stud
  framing on plinth, sparse crown/flank boulders + full back fill, sleepers to z 3.5 + rails 3.5→5.6, loose
  rail stack, 2-bay scaffold right, ladder left, trestle, crates, barrel, timber pile, no cart).
  damaged (left post leaning 7.5°, lintel tilted −2.2° dropped 0.12, 3 awning planks, left wing cut to
  ragged stub + scorch, cart shifted 0.18 / rotY 8° / tipped 7°, fallen planks, rubble piles, rock debris,
  extra violet crystal burst, knocked crate + tilted box, charred barrel). destroyed (mound slumped to low
  flanks, wings cut to 0.85 m stubs, left post snapped at 1.1 m leaning, right post toppled on the ground,
  fallen lintel diagonally across the mouth at z ≈ 1.6–1.95, cave-in rock blobs inside the mouth + big rubble
  mound, track only from z 2.3 broken + lifted/kinked, twisted rail, thrown sleepers, cart smashed on its side
  (tipped 76°, rotY 34°, ore load) at (1.25, 0.34, 3.85), 5 spilled crystal clusters in front, door-open
  tunnel back plane, rubble fields).
- Colliders: intact 6 (left wing, right wing, rock left mass, rock right mass, rock back wall, cart),
  under_construction 6 (wings, rock masses, back wall, right scaffold), damaged 7 (+ leaning post, low left
  wing), destroyed 5 (cave-in block across the mouth [0,0.9,1.15] 3.5×1.8×2.1, left/right flank rock, back
  rock, cart wreck). Mouth clearance x −1.18..1.18 at z 1.3 is walkable on intact / damaged (validator).
  Validator centre tolerance for this asset is 1.35 m because the bounds span z −3.5..+5.9 (track exit).
- Qwen edit points in `build_aether_mine.mjs`: `P` palette (`rock`, `rockWarm`, `aether*`, `timberPost`),
  `addRock` (jitter + bounce mix), `buildTunnel` (interior tones + crystals), `buildPortal` (awning planks,
  sign, lantern), `buildWings`, `addFlankCrystals`, the four `build*` builders. Do not touch LAYOUT, colliders,
  emitAsset metadata. Weak points: see `HANDOFF.md` aether_mine list (spiky/blue rock, dark back-plane poke
  through at the rear, pale wings, very dark tunnel, three unrendered states).

## 3c. refinery — NOT BUILT (see HANDOFF.md § refinery for the full spec)

## 1. File map

| What | Where |
| :--- | :--- |
| Pair folder | `assets/tools/asset-pipeline/pairs/b1-work-a/` |
| Libs | `lib_gate.mjs` (copy of gate lib, paths adapted to 4 levels up + neutral material name `pairB_vcol`), `lib_megakit.mjs` (copy, KIT_ROOT path fixed), `lib_pair.mjs` (shared part kit + Fantasy Props sampler + emitter) |
| Build script | `build_forge.mjs` |
| Validator | `validate_pair.mjs` → `validation_report.json`, `validation/<asset>_validation.json`, and a copy in each Godot asset folder |
| Layer-1 intermediates | `assets/models/pairs/b1-work-a/forge/` (lod0, lod1, lod1_raw, tscn, json) |
| Godot deliverables | `aether/assets/models/pairs/b1-work-a/forge/` (lod0/lod1 GLBs + `.import`, 4 `.tscn`, `forge.json`, `forge_validation.json`) |
| Spot render (one only) | `renders/forge_intact_spot_quad.png` |
| Gate files | untouched (`gate/` only read/copied from) |

## 2. Material strategy (same as gate house_01)
- Custom vertex-colour GLB (`verify-glb.mjs --profile vcol` 8/8 pass), one shared white PBR material
  `pairB_vcol` (roughness 0.80, metallic 0), no textures, one mesh / one primitive per state.
- MegaKit parts: read-only load + base-colour PNG sampled per triangle at UV centroid → flat per-face
  vertex colours → graded in `kitTint()`; Fantasy Props parts read the same way via `propTris()`/`addProp()`.
- Far LOD: authored by re-running the same builder with `L.lod1 = true` / `LOD.simple = true` (bevel-free
  boxes, halved lathe/blob segments, detail pieces dropped, kit windows → glass quads, door → slab, kit
  walls kept because they are already 56–136 tris), then `gltfpack -noq -kn -km -si 1.0`. Scene shows LOD1
  from 45 m (`visibility_range_begin = 45.0`). LOD1 = 2941–6212 tris vs LOD0 8887–14978.

## 3. forge — design (metres, pivot ground centre of the 6 × 4 m wall rectangle, door faces +Z)
- LAYOUT: halfW 3.0, halfD 2.0, floorY 0.30, storey 3.12, wallTop 3.42; MegaKit `Roof_RoundTiles_6x4`
  (placed at z = −2.355 because the kit roof spans local z −0.14..4.85), rise 4.89 → ridge 8.31, eave 2.64;
  gables `Roof_Front_Brick6` at z = ±2; roof ridge runs along Z, gables on ±Z.
- Walls (10 MegaKit brick panels): front x=−2/0/+2 (`Window_Wide`, `Door`, `Window_Wide`), back −2/0/+2
  (`Straight`, `Window_Thin`, `Straight`, rotY 180), right x=+3 z=−1/+1 (`Straight`, `Window_Wide`, rotY 90),
  left x=−3 z=−1/+1 (`Straight`, rotY −90). Door bay centre x = 0, opening x −0.56..0.56, z = 2.0, 2.3 m high.
- Identity in the math:
  - **Forge chimney stack** at (−3.84, −0.10), 1.6 m base tapering to 1.12 m, top 10.15 m (+ crown 10.4 m,
    clay smoke pots → total 11.05 m): bevelled masonry courses (0.84 m) with alternating corner quoins,
    dark mortar core, iron bands at 3.0 / 6.2 m, corbelled crown + 2 pots. Destroyed: broken at 5.35 m
    (charred, jagged blocks) — the tallest thing left.
  - **Furnace mouth** protruding at the stack front (z 1.3): stone hearth block 1.62 × 0.40 × 0.86, two brick
    piers, lintel slab, 5 arch voussoirs, glowing recess (2-tri gradient `#ffb347 → #ff7a2a → #c43e12`)
    with a hot core blob (`#ffe08a`) and 6 coal lumps, 3 iron grate bars, ash lip slab. Damaged: embers
    extinguished (dark recess). Destroyed: hearth collapsed to rubble pile at the stack foot.
  - **Window glow**: every MegaKit `MI_WindowGlass` is tinted `#f2a23c` (furnace light inside; `kitTint({glass})`).
  - **Wrought-iron bars** (3 vertical + 1 horizontal) on both front windows (not on damaged front-right —
    that window is broken).
  - **Anvil on log** (custom bevelled anvil + lathe stump) at (3.95, 2.75) rot 24°; **quench trough** with
    water surface at (4.30, 0.85); custom **smith's bench** + hammer/tongs at (4.05, −0.95) rot 90° (chevron
    replaced the 1368-tri Fantasy `Workbench` prop to stay under budget); `Bucket_Metal` prop at (4.15, 2.05);
    coal heap at (−4.9, 1.45); crate (2.3, 2.85), barrels (−1.45, 2.85) / (−1.95, 3.05), firewood stack
    (−4.35, −1.35); **hanging anvil sign** above the door.
- Colliders (box, centre/size in JSON): intact 6 (back, left, right, front-left, front-right, stack+hearth),
  door clearance x −0.58..0.58 at z 2.0 is free on under_construction / intact / damaged (validator tests
  it). damaged 7 (right wall split front bay + low rear stub). destroyed 5 (stump, collapsed mound,
  back-left stub, left stub, right rubble) — entrance intentionally blocked by the roof collapse.

| State | LOD0 tris | LOD1 tris | Height | Bounds (min → max) | Colliders |
| :--- | ---: | ---: | ---: | :--- | ---: |
| `under_construction` | 9552 | 3628 | 8.37 | [−4.83, 0, −2.52] → [4.58, 8.37, 3.64] | 6 |
| `intact` | 14978 | 6212 | 11.05 | [−4.83, 0, −2.79] → [5.02, 11.05, 3.51] | 6 |
| `damaged` | 14795 | 5340 | 9.59 | [−5.03, 0, −3.00] → [5.07, 9.59, 3.56] | 7 |
| `destroyed` | 8887 | 2941 | 6.70 | [−4.67, 0, −2.24] → [4.90, 6.70, 3.72] | 5 |

- Budget: 15 000/state, **all four pass** (intact has only 22 tris headroom — remove something of equal size
  if you add; damaged 205 headroom). No budget exception needed.
- under_construction: full plinth; chimney foundation bed + loose stones; sill plates + 7 joists + back-half
  boards; 4 corner posts on pads; 3 built wall bays (back-left, back-mid, right-front); stud framing + top
  plates + braces on open bays; full roof skeleton (ridge along Z, 8 rafter pairs, 2 purlins + 4 battens
  per slope, back gable truss); tiled back-left roof quarter; 3-bay 2-lift front scaffold + ladder; timber,
  stone, brick, mortar stacks + trestle; anvil already on its log.
- damaged: ragged roof hole centred (1.75, roofY(1.75)=5.9, −0.85) radii 1.25/1.05/1.45 + noise; front-right
  gable top broken; right wall rear bay (x=+3, z −1) cut to a ragged 0.5 m stub; door hanging open 38°;
  stack shortened to 9.3 m + scorched; furnace embers out; scorch gradients around hole and breach; attic
  shade board; 8 charred rafters/purlins with splinter tips; 3 broken studs in breach; 3 rubble piles
  (10 stones + 6/8 tiles + 6/7 tiles); broken trestle inside; clutter knocked askew.
- destroyed: broken chimney stump 5.35 m charred; rubble at its foot; 7 ragged wall stubs; sagging rear-left
  roof remnant (sag 9°, drop −1.55 m); 3 charred joists + 6 boards; broken plinth with gaps; 3 uprights with
  splinters, collapsed ridge pole, 3 leaning rafters; toppled anvil + charred log, smashed trough boards,
  door flat on the ground at z ≈ 3.05; 4 rubble fields (64 stones/rocks + 29 tiles + ash patches).

## 4. Qwen — where to edit (shape + material steps only)
Edit `build_forge.mjs`:
- **Palette**: `P` block near the top (`roofTile`, `roofTileDark`, `brick*`, `windowGlow`, `forgeGlow/Core`,
  `coal*`, plus shared `PAL` colours from `lib_pair.mjs` — edit `PAL` there only if all three buildings should change).
- **Kit grade**: `kitTint(P, { glass: P.windowGlow })` calls in `buildIntact` / `buildDamaged` and the scorch
  callback inside `addShell`; `charTint(P, 0.85)` in `buildDestroyed`.
- **Shape builders**: `buildForgeStack` (chimney courses/quoins/crown/pots, `brokenAt`, `scorch`),
  `buildFurnaceMouth` (ember gradient + core blob + coal lumps + arch), `buildRoofTrim` (bargeboards,
  finials, ridge caps), `addAnvilSign`, `addQuenchTrough`, `addSmithBench`, `addWindowBars`, `addSteps`,
  `addShell` (wall/door/gable/roof composition, hole radius, breach filters), `buildIntact`,
  `buildDamaged`, `buildDestroyed`, `buildUnderConstruction`.
- **Do NOT touch**: `LAYOUT` numbers, collider arrays, `emitAsset(...)` call and its `meta`, `lib_pair.mjs`
  emitter/tscn/plinth math (signatures can gain options, defaults must stay).
- **What is weak / where to spend the visual pass** (from the single spot render `renders/forge_intact_spot_quad.png`):
  1. **Roof tiles still read orange** under the key light (same MegaKit texture issue as gate house_01) and
     the 3 vertical tile columns show pale blue-green streaks on the right slope — push to a deeper weathered
     red-brown, reduce green/blue faces (kitTint `MI_RoundTiles`).
  2. **Chimney stack reads slightly candy-striped**: light pink/grey brick courses alternate with saturated
     salmon + pale quoins. Grade brick courses toward soot-stained dark red-brown, make quoins closer in
     value, vary course heights a little. Crown is plain grey — add soot gradient at the top.
  3. **Gables**: the MegaKit `Roof_Front_Brick6` gable is mostly cream plaster with timber cross — large flat
     cream triangle reads a bit plain against the brick lower walls. Consider darkening/aging plaster or
     adding a hung forge sign/shield + more exposed timber on the gable.
  4. **Furnace mouth glow is small from the front** and partly hidden behind the stack base — enlarge the
     ember opening / brighten gradient, maybe add a warm spill highlight on the hearth slab edges.
  5. **Coal heap / anvil / trough cluster** are small at 60 m; the anvil reads mainly as a dark lump —
     push contrast on the anvil top face (lighter steel) and the log cut face.
  6. Under-construction and destroyed states were never rendered — check them (esp. scaffold proportions
     and whether the destroyed roof remnant reads as a sagging roof rather than a sail).

## 5. Rebuild / validate commands (from the worktree root)
```powershell
node assets\tools\asset-pipeline\pairs\b1-work-a\build_forge.mjs          # GLBs + LODs + tscn + json (~5 s)
godot --headless --path aether --import                                   # refresh .import sidecars
node assets\tools\asset-pipeline\pairs\b1-work-a\validate_pair.mjs        # exit 0 = all checks pass
node assets\tools\asset-pipeline\verify-glb.mjs --profile vcol aether\assets\models\pairs\b1-work-a\forge
# one spot render (non-headless, ~10 s)
godot --path aether res://tools/viewer.tscn -- --model res://assets/models/pairs/b1-work-a/forge/forge_intact_lod0.glb --camera quad --vcol --out <abs>.png
```

## 6. Addendum (DeepSeek deferred Wave 1 finish) — refinery NOW BUILT

`refinery` was built later in `pairs/b1-work-a/build_refinery.mjs`: 6 × 6 m wall rect, `Roof_RoundTiles_6x6`
+ `Roof_Front_Brick6` gables at z ±3, wallTop 3.42, ridge 8.31; two fired masonry-pedestal stills
(copper left, iron right) at x ±3.6, z −1.2 rising to ~8.66 m; flanged copper/iron pipe bridges to a
roof-ridge aether crystal converter at ~9.85 m; front crystal hopper at (1.95, 3.62), ore crates,
ingot stack, barrels; four swap-in-place states (UC: foundation + half-height copper still + roof
skeleton + tile patch + partial pipe + converter frame + scaffold; intact; damaged: front-right roof
hole + right wall front-bay breach + cracked leaning iron still + snapped pipe + crystal spill +
smoke scorch; destroyed: 6 grounded brick stubs + two auto-grounded collapsed roof planes + still
pedestal/vat stumps with shards + pipes draped over the roof + toppled converter + collapsed hopper
+ 10 scattered crystal clusters + 4 graded rubble fields). Same `emitAsset` contract, colliders and
door clearance (x −0.58..0.58 at z +3.0). Validator PASS 278/278; `verify-glb --profile vcol` 24/24;
renders 26/26; details, tri table and collapse story in `QWEN_NOTES.md` / `log.md`.
