# QWEN_NOTES — F1 (World) visual takeover, Wave 1 (Qwen 4 Max, Q5)

Visual pass over the DeepSeek backbone. Shape/material steps only; layout, colliders, LOD logic,
metadata/scene writers, budgets and gltfpack flags untouched. Validator 197/197, verify-glb 22/22 vcol.

## Palette (final hexes in `lib_f1.mjs` → `P`)

Unified language: stone warm grey, wood weathered brown, metal dark + worn edges, moss desaturated.
NOTE ON EXPOSURE: the studio viewer key (2.2) + rim (0.7) + ambient (0.55) with filmic tonemap lifts
lit faces ~2.5-3x; lit top faces read one step lighter than side faces. Hexes below are the authored
sRGB values; `addStone`/`slab` grade top faces x0.78-0.8 and chamfer highlights x1.02-1.08 so lit
surfaces stay matte, not washed. Glow colours (lamp/aether/rune) intentionally stay bright.

| Family | Hexes |
| :--- | :--- |
| stone | #5f584d #524c43 #6a6357 #575148 #46413a (stoneDark #3a352e, mortar #322d27, step #5b554b) |
| stoneMoss / moss | #4d5642 / #47523a (mossLight #556040) |
| wood | timber #5e4128, dark #3f2c1b, light #6a4c2e, grey #4e453a, plankPale #6a5236, cutWood #8a6a40 |
| roof tile | roofTile #5f2c22, roofTileDark #3f1d16 (weathered red-brown, 3-tone ramp + per-tile hash) |
| metal | iron #33353b, ironDark #23252a, ironLight #63666d, gold/brass #8a6a2c |
| cloth | red #7a2c26, blue #2c4460, mustard #8a6a28, dye/wine #4e2233, pale #a89878, green #47624a |
| glow | lamp #e08720, lampCore #f4b040, aether #7fe0ee, rune #9fe9ff (vcol only, no emissive material) |
| misc | straw/burlap #7a6034, rope #9c8457, plasterDirty #9a8c72, char #221b17, soot #16130f |

Kit grading (`kitColor` + new `gradeKit`): MI_RoundTiles → crevice/face/worn ramp + per-tile tone +
desaturated mottled moss; MI_Plaster/MI_UnevenBrick → per-vertex procedural repaint (kills per-tri
texture-sampling facets), grime at base, mottle, worn tops, mortar courses + staggered joints on brick;
wood trim keeps its sampled colour. `xfMerge` added for tilted sub-meshes (keeps per-vertex colours).

## Fixes (fatal first)

1. **Inverted roofs (fatal):** `wpRoof` and `sdRoofSide` slope signs were flipped (eaves high, ridge low
   = funnel/warped sheet). Flipped rotation signs; watchpost now a true pyramid (flag at apex), depot a
   true gable with new ridge beam + iron cap. `kitLodSwap` roof slabs had the same sign error → fixed.
2. **Single-sided banners (fatal):** `addBannerPost` back face used the same winding as the front →
   cloth invisible from +Z. Reversed back-face winding (cloth, trim, tail, emblem); added wind ripple
   (4x2 strips), layered emblem (dye ring / aether field / rune core). Same fix pattern in
   `addLanternPost` pennant (3 strips) and `addRuneStone` rune quads (both faces now outward).
3. **Floating debris (fatal):** signal broken had a gold spike at y 3.55 and a rune-stone cap left at
   standing height (cap rotated about its own centre). Removed spike; `addRuneStone` cap now follows
   the lean about the stone centre; lying rune stone rests on its edge (y -0.5); leaning stones 13/24 deg.
4. **Paper-slab collapse heaps:** watchpost broken 3 giant slabs → one leaning roof section with attached
   battens + 2 smaller shards + 26 tile shards + 6 splinter planks; depot broken right half → 2 broken
   sections + 4 batten shards; depot breach 2 plain boxes → 3 stepped jagged stubs + snapped plank ends.
5. **Depot roof tabs:** battens crossed the ridge and overhung the eave → shortened/recentred (0.15..3.05).
6. **Depot broken stray pole:** free-floating lean → now rests on the burnt back-right post stub.
7. **Material wash:** palette deepened to weathered values; chamfer edge highlights reduced on thin
   planks/battens/rails; top-face grading on stone/planks; well ring darkened + moss cushions; well roof
   got shingle rows sitting on the slopes + eave fascia; shrine back gable got king post + belt + braces
   and proud brick patches on side walls; lantern glass amber, iron bands on posts.

## State continuity (swap-in-place) — PASS per outpost

Same lot (±3.3 m), pivot, collider table and LOD1 distance in both states (validator-enforced).
Rebuilt re-erects the broken structure on the same lines and keeps scars / repair patches:

### outpost_watchpost
- **Broke:** fire at front-right post base (+X/+Z corner, (2, 2)); post burnt to ~0.7 m, snapped and fell
  outward +X/-Z (lies (2.05,0.3,2.1)→(2.82,0.2,0.55)). Roof collapsed toward -X/+Z: leaning section centred
  (-0.7,0.85,1.4) at 52°, shards (0.7,0.32,0.9) and (-1.25,0.26,-0.35); tile/splinter field centre (-0.5,1.0)
  r 2.2×1.7. Deck remnant sags on back-left corner at y 3.72 (x -2.35..-0.55). Ladder snapped, lies +Z (z≈2.6).
  Back-right post charred stub at 2.2 m; front-left leans.
- **Rebuilt repairs:** 4 posts re-erected on the same ±2 m grid; charred sleeve kept at (2,0.78,2) with a
  fresh timber splice above (2,1.42,2); fresh mortar cap on back-left foot (-2,0.5,-2); every 4th deck plank
  + edge patch (1.5,4.98,2.28) are new mismatched timber; roof re-erected as the same pyramid (eave 6.4, apex 8.5).
- **Continuity: PASS** (quad pairs inspected side by side).

### outpost_supply_depot
- **Broke:** back-right post burnt at base (2.06,0.6,-1.96), snapped 1.95 m; front-right snapped 1.15 m.
  Right roof half collapsed +X: sections (1.42,0.95,0.55) and (1.1,0.4,-1.45), batten shards x≈1.5-1.75,
  z -1.3..1.7. Ridge beam snapped, hangs (0,3.3,-2.3)→(-0.15,2.6,0.4). Back wall breached x 0.4..2.15
  (stepped stubs at x 0.75/1.4/1.9). Left roof half sags (dy -0.38, sag 6°) with torn blue tarp front-left.
  Snapped pole leans on the back-right stub (2.6,0.1,0.6)→(2.1,1.9,-1.7). Stores smashed/spilled +Z.
- **Rebuilt repairs:** same skeleton (back 3.3 / front 2.42); new ridge beam + iron cap; charred scar sleeve
  back-right + fresh mortar foot (2,0.42,-2); slat #2 on both sides is new lighter timber; back wall fully
  re-plastered (graded), roof re-erected on the same gable line.
- **Continuity: PASS.**

### outpost_signal_post
- **Broke:** brazier toppled toward +X/+Z, rests tilted 64° at (1.55,0.72,1.1); flame dead (dim crystals),
  shards spilled (1.2,2.05)/(0.75,1.9), coals (1.05,1.75),(2.2,0.7),(1.9,1.9),(0.85,0.9). Pillar stump 2.15 m
  with splintered stone crown. Ring courses breached +X/+Z (outer skip x>0.45,z>-0.2; inner x>0.1,z>-0.3).
  Front rune stone cracked, leans 13° at (0.1,2.38) still lit; left rune tilted 24° (-2.05,-0.9); right rune
  flat on its edge (0.75,-2.3), unlit. Banner pole snapped 1.55 m at (2.35,2.2), cloth on ground (1.3..2.5,1.25..2.25).
- **Rebuilt repairs:** full ring with one lighter replacement block at angle 0.9 rad (≈(1.36,1.09)); pillar
  re-drummed with a fresh stone course segment + fresh mortar ring (y 1.05-1.12) + cyan ward band; brazier
  re-lit at (0,3.32,0); runes re-erected; banner re-hung (wine cloth, aether emblem).
- **Continuity: PASS.**

## Renders (all inspected)

`renders/`: dwarf_shrine_ruined_stone_quad.png, dwarf_shrine_side_diag.png, prop_lantern_post_quad.png,
prop_banner_post_quad.png, prop_well_quad.png, prop_barricade_quad.png,
outpost_watchpost_{broken,rebuilt}_quad.png, outpost_supply_depot_{broken,rebuilt}_quad.png,
outpost_signal_post_{broken,rebuilt}_quad.png — 12 PNGs, all `--vcol` (f1 has no emissive exception).

## Still weak (accepted, budget/contract limits)

- Bell-cote roof slabs read boxy edge-on; bell small from far (kit-free custom, cheap).
- Rebuilt LOD1 878-1056 tris: silhouette correct (pyramid/gable/pyramid-stump) but detail drops hard at 45 m.
- depot_rebuilt LOD0 11 968 / 12 000 budget — only 32 tris headroom; do not add without removing.
- (W4 polish) Glow palette toned down (lamp #c8741b, lampCore #e09a34, aether #5ec6de, rune #7dd4ea) — reads lit without clipping to white; still 1 vcol material.
- (W4 polish) Shrine moss pads enlarged to 6 irregular cushions + satellite lobes; bell-cote rebuilt non-boxy (frame/braces/tile courses/bargeboards/ridge cap/twin finials).
- (W4 polish) Rebuilt LOD1 upgraded: watchpost 1022 (braces + roof tile bands), depot 1128 (3 battens/slope), signal 984 (buttresses + ward band); depot LOD0 11924/12000 (76 headroom).


## DeepSeek W4 afternoon addendum — deferred F pieces delivered
- `ruined_church` (landmark, DWARF_VILLAGE site tag, state `ruined`, +Z tower portal / -Z apse): 6×14 m nave on the 2 m grid, 4×4×4-bay tower stump with jagged Y-filtered walls, broken bell jib + bronze bell, ragged apse roof from filtered `Roof_RoundTiles_6x14`, one sagging roof bay leaning on the collapsed +X wall stubs, broken front-gable wedge, 10 buttresses, apse dais with rune stones + aether crystals readable through the low +X breach, rubble (30 tiles) + scorch gradient + lantern post/clutter. LOD0 29 933 / LOD1 4 483 tris; 8 colliders; rendered quad + LOD1 quad inspected. Value note: kit vines (`Prop_Vine*`) render as pale blue-white splotches under the vcol palette → replaced with custom moss clumps.
- `village_dwarf`: 22-instance layout around the well/lantern green with 5 gate house_01 states, shrine, watchpost (+Z entrance), depot (inner ring), 3 banners, 6 barricade chain segments with +Z and -X road gaps, 3 swap-in plots (A/B/C) and a 8-layout plan doc (`VILLAGE_LAYOUTS.md`). 60 merged colliders, 146 114 / 150 000 tris incl. LODs, baked proof GLB LOD0/LOD1, scene + JSON + docs committed.
- Continuity: gate house_01 references are stable res:// scene paths; source GLBs read from the worktree gate checkpoint only for baking; no gate/f1 asset bytes edited.
