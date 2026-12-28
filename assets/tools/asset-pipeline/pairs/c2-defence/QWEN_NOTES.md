# QWEN_NOTES — c2-defence (DeepSeek W3 finish pass, 2026-12-28)

Status: **DONE** — full visual pass for `watchtower`, `wall_straight`, `wall_corner`, `gate_house`, `gate_leaf` × 4 states + LOD1. Barricades not built (out of scope). Validator **484/484 PASS**, verify-glb vcol **12/12 per asset**, 40 renders inspected (20 LOD0 + 20 LOD1).

All coordinates below are **metres from each asset's pivot** (`+Y` up; door/front faces as documented per asset).

---

## 1. Changes made (shape/material steps only)

**`lib_def.mjs`**
- Palette: stone greyer/wider 5-tone range + `stoneLight`; darker mottled mortar; weathered roof `roofTile` (`#6c3e2d`) / `roofTileDark` / new `roofTileGrey`; darker iron + ironRust; deeper moss; soot/char tweaks.
- `addStone`: wider per-block value spread + 3-tone vertical face grading (lighter top, darker underside) + bevel highlight.
- `addStoneRing`: wider joints, per-block palette pick (moss / dark / pale / mid / occasional soot), recessed blocks, occasional chipped short blocks, darker core inset, `coreH`/`gap`/`mossy` options.
- `kitColor`: `MI_RoundTiles` regraded from pack orange/pale → weathered red-brown/grey tiles with per-tile 3-tone, rows, streaks, moss, dark tiles; `MI_RockTrim` (upper stone spire cap) → weathered grey-brown shingle stone (kills pale/white cone tip); `MI_MetalOrnaments` → dark weathered lead/iron; plaster/wood/brick got grime streaks + noise.
- `addRubblePile`: added size gradation (2 anchor chunks), grey/dark tile mix, optional charred wood `chips`.
- New helpers: `addRuinWall` (ragged soot-graded ruin wall) and `addTileHeap` (collapsed tiled roof sheet with overlapping tiles + charred battens + spill).

**`build_watchtower.mjs`**
- Gallery rebuilt: 3 staggered plank rows per side with alternating tones, joists, brackets, corner posts with caps, balusters, mid/top rails, exposed plank ends, ladder gap preserved. Banner raised/moved outboard of the rail (y 5.02, z half+0.58, h 1.5). Props gained woodpile + back crate/sack.
- Roof: eave cornice ring + 8 rafter tails; vane kept on damaged roof; damage hole gets dark octagonal attic interior, ragged filter, charred rafters poking through + torn tile lip stubs; stronger scorch.
- Under-construction: octagonal ring purlins at 2 lifts + battens (roof frame reads as framing not teepee); existing scaffold/stacks kept.
- Destroyed re-authored: ragged 3-course stone stump + broken back-left corner fragment + loose rim stones; dark ash pit + charred floor boards + interior rubble; collapsed conical roof as two tiled sheet heaps (right-rear matches collider 2, small spill left-front) with fallen rafters/king-pole/iron vane; fallen upper-storey wall panel laid flat outside (transformed kit panel, not an upright slab); fallen ladder/banner, smashed crate planks, graded rubble + wood chips.

**`build_walls.mjs`**
- `wallRun`: forwards `coreH`/`gap`/`mossy`; added `endQuoins` through-stone end caps; `merlons` gained plinth course, per-merlon tone, slight tilt, cap course, occasional moss cushion; `bastion` gained 12-sided drum with per-face stone variation + string courses, eave cornice ring + 7-row shingled grey-brown cap (concave broken cap on damaged, snapped finial), `bastionSlit` arrow loops; inner face corbels + end quoins on legs.
- `wall_straight`: end quoins on intact/UC/damaged; UC core/back courses balanced (3rd back course ragged, front 4th sparser) so the rising wall reads solid; destroyed got jagged stub-top stones, extra fallen cap slabs, rubble chips.
- `wall_corner`: fixed local→world coordinate bug in damaged/destroyed skip masks (was comparing local `a` ±1.5 with world 1.85/3.25, so breaches were invisible); visible breaches + rubble + fallen merlon + fallen cap tiles on damaged; destroyed got bastion rim stones, world-correct leg fragments, fallen merlons/blocks, scattered cap tiles, chips; fixed baseline arrow-slit placement (was floating/inside wall) to sit on faces.
- Palette + `addStoneRing` upgrades give all walls stone variation, dark joints, moss bands and weather staining.

**`build_gate.mjs`**
- `gate_house`: new `archFace()` relieving arch of 7 pale wedge voussoirs + raised keystone + carved boss on both faces (intact), broken partial arches on damaged, absent on destroyed; `passageDressing()` flagstone slabs + ceiling joists; stronger portcullis (2 rails, 8 rusted teeth, bent on damaged); `pierPlug()` stone fill caps + loose capstones on UC/destroyed pier tops (no hollow dark core); destroyed fallen lintel split into two charred pieces with splinters + fallen voussoirs/keystone outside; rubble chips.
- `gate_leaf`: `leafPlank` tones + grain lath/streak strips; `leafBands` 3-segment rust-varied straps with curled end hooks + ironLight/rust rivets; hinge knuckles + pins on -X edge; larger 12-segment knocker ring on mounting plate/boss; UC added mallet, loose strap, rivets, shavings; damaged plank 4 snapped with jagged splinter teeth, bent hanging 2-segment strap, dark wood splinter chips (not bright diamonds); destroyed re-authored: 5 flat broken plank pieces, hinge stub + bent strap, 2 torn band pieces, scattered rivets + 14 wood shards.

---

## 2. Continuity audit + collapse story (for runtime transition swaps)

### 2.1 Watchtower (pivot = ground centre of 4.0 × 4.0 m wall square; door/ladder/banner +Z; stone storey 0–2.5 m; upper storey 2.5–5.62 m; roof 5.62–12.41 m; vane 13.40 m)

| Transition | Causal geometry |
| :--- | :--- |
| UC → intact | Stone courses rise to 5 full (2.5 m; front door gap x −0.74..0.74); 3 built panels + stud frame complete to 8 panels with window frames/shutters + corner posts/braces; gallery frame completes full deck/railing (ladder gap front x 0.92..1.78); roof skeleton (king pole + 8 rafters + ring purlins + battens) gets `Roof_Tower_RoundTiles` + eave trim + vane; scaffold/stacks/ladder removed; props + banner stay. |
| intact → damaged | Roof breach centred **(1.10, wallTop+2.10, +0.70)** (radius ~1.15–1.95 noisy) removes tiles over the front-right sector; dark attic interior + 4 charred rafters + 8 torn roof-tile stubs + scorched vane (char 0.4). Upper-storey right-front bay panel (`r2` at x +2, z +1) blown out: 3 broken charred studs at (half, 2.5+0.3..0.45, 0.55/1.45/2.6) + exposed framing. Stone base right face skip blocks **half>x 0.35..1.7, course ≥ 1** (rect breach above plinth up to ~2.4 m). Gallery: right rail removed (`rail_right`/`railmid_right`), front-right post/rail segment missing, timbers charred 0.3. Ladder broken (upper +side removed). Banner tattered 0.55. Rubble: at breach (half+0.75, 1.0) 15 stones + 9 tiles + 4 chips; under hole (1.1, 0.7) 6 stones + 4 tiles; 2 fallen beams. |
| damaged → destroyed | Roof fully lost → two collapsed tiled sheet heaps lying on ground: main at **(2.45, −1.35)** 2.0 × 2.45 m rising 0.86 m (collider 2 covers x 1.6..4.2, z −2.9..−0.1), small spill (−1.75, +1.8); fallen rafters/king pole/iron vane on ground; upper-storey wall panel lying flat at (−2.1, 0.34, 1.05), rot ~[-86°,10°,6°]. Stone stump: 3 ragged courses (0–1.5 m) + back-left corner fragment to 2.3 m + loose rim stones; interior ash pit + 4 charred floor boards + rubble mound (40 stones, 22 tiles, 8 chips) + inner pile. 8 charred studs standing 0.45–1.25 m; 4 fallen beams; broken ladder; torn banner on ground; 3 crate planks; 2 loose stones. Total height 3.76 m (was 13.40). |

### 2.2 Wall straight (pivot = ground centre of 4.0 m run; x −2..2, z −0.42..0.42; wall top 2.5, merlon top 3.36)

| Transition | Causal geometry |
| :--- | :--- |
| UC → intact | Plinth course + 5 courses rise (UC: back 3rd ragged + front 4 of 5 courses); timber shoring removed; walkway slab+planks completed; 4+4 merlons with plinths/caps/moss; arrow slits (x −1.45/+1.45 front, +0.35 back), banner (x 0.25), 2 shields, lantern, moss feet; end through-stone quoins at x ±1.83. |
| intact → damaged | Walkable breach centred **x 0, z 0, y 1.55**: plinth gap |x|<0.72; body skip |along| < 0.86 front / 0.55 back (+0.1 upper courses); walkway gap [−0.72, +0.72]; only merlons at x ±1.5 survive (inner two at ±0.5 gone); 3 charred stubs; fallen beam; fallen merlon at (0.25, 0.18, 1.0); rubble flanks (±1.35) + near-breach stones; banner moved to x 1.2 tattered 0.4. Colliders split at x ±0.58 leaving breach free. |
| damaged → destroyed | Lower plinth fragments + 2-course hump left (x < −0.75..−2.0 front) + short right stub (x > 1.15 front); charred stubs at −1.5/−1.2/+1.45; 2 fallen beams; 2 fallen merlon blocks + 2 broken cap slabs + 4 jagged stub-top chunks; rubble spread x ±1.9 (34 stones/cap chunks + chips) + side piles (−1.75, 0.65)/(1.7, −0.6). Height 1.96 m. |

### 2.3 Wall corner (pivot = outer corner 0,0; arms +X (x 1.02..4.0, z 0..0.84) and +Z (z 1.02..4.0, x 0..0.84); bastion centre (0.66, 0.66) r 0.8; bastion top 4.3, shingle cap to 5.86, finial 6.48)
Snap note: straight A centre (6.0, 0, 0.42), straight B centre (0.42, 0, 6.0) rotY 90 (unchanged).

| Transition | Causal geometry |
| :--- | :--- |
| UC → intact | Bastion drum rises 2.6 → 4.3 m + 7-row shingle cap + cornice + finial; X leg 2–3 courses → 5 full + walkway/merlons/inner parapet lip; Z leg 3 → 5; shoring/piles removed; arrow loops on bastion (180°/225°/270°) + leg slits; banners/shield/moss; end quoins at x/z 3.83; inner corbels under walkway. |
| intact → damaged | Bastion cap broken: capDrop 0.55, scorch/charred tiles (0.55), darken 0.2, snapped finial stub; leg breaches **X leg centred x 1.85** (gap ~±0.6 full height, sparser on Z leg top) and **Z leg centred z 3.25** (gap full height except some upper retention); plinth/body skip uses world along = 2.51+local; walkway gaps around each breach; merlons at breach removed; charred stubs at (1.3, 0.3, 0.42)/(2.35, 0.3, 0.48)/(0.5, 1.4, 3.77); rubble at (1.85, 0.55), (1.85, 0.15), (0.6, 3.25), (1.75, 1.75); fallen beam + merlon block near X breach; fallen merlon at (0.35, 2.35) + 6 fallen cap tiles ringing bastion; banner on Z leg tattered 0.35. Collider gap x 1.70..2.24. |
| damaged → destroyed | Bastion stump 1.6 m + 8 jagged rim stones (0.28–0.44 tall); leg fragments: plinth course with random holes + single upper course on x < ~1.8 (noisy) or z 2.75..3.6 front; 5 charred studs; 2 fallen beams; 3 fallen merlons/blocks + 2 loose stones + 9 scattered cap tiles around bastion; rubble piles (1.05, 1.05) 30, (2.6, 0.55) 18, (0.55, 2.6) 18 with chips. Height 2.70 m. |

### 2.4 Gatehouse (pivot = ground centre 6.0 × 3.0 m; piers x ±1.2..±3.0, z ±1.5; passage x −1.2..1.2 along Z; lintel underside 3.15; merlon top 4.86)

| Transition | Causal geometry |
| :--- | :--- |
| UC → intact | Right pier 4 courses / left 3 → 7 courses to 4.2 m + stone plugs/top; shoring + scaffold removed; lintel faces + relieving arches (voussoirs + keystone) on both faces; passage ceiling + flagstone slabs + 4 ceiling joists; portcullis complete; hinges; parapet kerbs + 12 merlons; banner/lanterns/shields/moss. |
| intact → damaged | Impact centre **(−1.35, 3.5, +1.2)** (left front upper): left pier top course partial loss (hash 0.55 of blocks on course 6); left half of lintel faces removed (front a < −0.25 c ≥ 1 or a < −0.6; back a < −0.25 c ≥ 1); arch voussoirs broken on left on both faces; timber lintel snapped left stub charred; left corbel hanging; 3 charred stubs; portcullis bent (left teeth deflected, extra lower rail); left merlons removed (px −2.2..−0.2); houseTop gaps on left/edges; fallen merlon at (−2.0, 0.2, half+0.75); rubble front-left (−2.2, half+0.62) 16 + back-left (−2.1, −half−0.55) 12; banner tattered 0.5; passage clear. |
| damaged → destroyed | Piers stumped at 4 courses (~2.4 m) / 3 courses (~1.8 m depending skip) with plugs + 4 capstones each; arches gone; passage flagstones only rear-most? (skip −1.3..0.9 → front flagstones gone); fallen lintel beam split at x ≈ −0.1 into two charred pieces across rear z ≈ −1.1..−1.2 (front half z −0.7..1.5 walkable); 3 snapped splinters + 3 fallen voussoirs/keystone outside front (z ≈ 2.05–2.2); charred wall-plate stubs at x ±1.25..1.3, z ±1.3; rubble piles (−2.3, 1.9) 18, (2.3, −1.9) 18, (0, −0.2) 12, (−1.6, −1.6) 14 with chips; broken banner on ground at (−1.4, 0.12, 2.2). Height 3.09 m. |

### 2.5 Gate leaf (pivot = ground centre 2.4 × 3.0 m; hinge edge x = −1.2; front +Z; leaf thickness 0.14)

| Transition | Causal geometry |
| :--- | :--- |
| UC → intact | Bottom/left planks + 2 stiles + rails completed to 6 full planks; leaning spare planks/trestle/mallet/strap/shavings removed; 3 iron straps (3 rust-varied segments + 6 rivets each + end hooks), 2 vertical edge straps, 3 hinge knuckles at x −1.24, knocker plate + boss + 12-segment ring; back battens + diagonal brace. |
| intact → damaged | Lower-right corner broken away: plank 5 (x 0.8..1.2) gone entirely; plank 4 snapped to 74 % height with 3 jagged splinter teeth (tip up to y 3.36); lower strap y 0.42 missing on the right part; right band ends shortened (x1 = 1.2−0.28); torn strap hangs in 2 bent segments from (0.5, 0.42) to ground; dangling rivet; right edge strap bent; splinter boards + 6 dark chips at foot; back battens shortened. |
| damaged → destroyed | Leaf knocked flat: 5 plank pieces lying on ground (lengths 0.46–1.02 m, thickness ~0.10, centre y 0.06–0.07, yaw 8°/24°/−32°/62°/−62°); hinge stub still at (−1.14, 0.24, 0) with bent strap to ground; 2 torn band sections on ground; 5 scattered rivets; 14 wood shards; height 0.47 m. Collider low step 0.28 m. |

### 2.6 Audit results
- **All 40 renders inspected** (20 LOD0 `<asset>_<state>_quad.png` + 20 LOD1 `<asset>_<state>_lod1_quad.png`), all `verify-png.mjs` VALID.
- **Continuity PASS**: all damage epicentres reused/consistent across damaged + destroyed (watchtower roof hole / right-front bay; wall_straight centre breach; wall_corner X/Z breaches; gatehouse impact left-front; gate leaf lower-right corner). No upright sheets/sails in any destroyed state (watchtower upright kit panel + floating cone wedge removed; gate leaf diamonds replaced with shards).
- **LOD1 state cues**: watchtower damaged/destroyed cone + kit panels + gallery ring; wall_corner damaged shows breaches + dropped cap; gate_house damaged shows broken arch/merlons; gate_leaf damaged row gap; all LOD1 broken points align with LOD0.

---

## 3. Remaining weaknesses (honest)
- Watchtower roof cone still has vertical plank-like banding from the pack tile UVs (flat-shaded); the `MI_RockTrim` upper spire is now grey-brown but smooth (no individual shingle geometry).
- Watchtower destroyed central ash pit still reads slightly boxy from straight above; roof heaps read as sheets.
- Wall_corner bastion stump is a smooth 12-sided cylinder up close (no individual stones on the drum face beyond colour variation + rim stones).
- Wall_straight under-construction still shows a thin mortar-core band above the ragged 3rd back course (reads as rising core).
- Gatehouse pier tops in destroyed/UC are stone-plugged with capstones but still follow block-grid silhouette.
- Gate leaf straps/rivets are flat boxes/diamonds (no round rivet heads); knocker ring is faceted 12-beam ring.
- LOD1s use bevel-free boxes/colour patches (expected), gate_leaf LOD1 plank grain is dropped.

## 4. Commands / next
Rebuild: `node assets/tools/asset-pipeline/pairs/c2-defence/build_watchtower.mjs`, `build_walls.mjs`, `build_gate.mjs`, `validate_c2.mjs`.
Not built (out of scope): `barricade_stakes`, `barricade_cheval`, `barricade_cart` (spec in `HANDOFF.md`).


---

## 5. Barricades (W3 follow-up, 2026-12-28)

Three new assets via `build_barricades.mjs` + 3 SPECS added to `validate_c2.mjs` (full validator 769/769 PASS,
verify-glb vcol 8/8 per barricade, 24 renders inspected). Colliders/pivot/collapse notes for the runtime
transition pass:

### 5.1 barricade_stakes (pivot = ground centre of 3.0 × 0.6 m; palisade along X; iron bands + streamer face +Z)
- **Footprint:** 3.0 × 0.6 m (foot stones / debris spill to ~3.2 × 1.2 m); intact height 1.64 m (stake tips).
- **Colliders:** UC `[-0.5, 0.66, 0] size [2.42, 1.32, 0.5]`; intact `[0, 0.78, 0] [3.0, 1.56, 0.62]`;
  damaged `[0, 0.72, 0] [2.92, 1.44, 0.62]`; destroyed `[0, 0.17, 0] [2.95, 0.34, 0.86]`.
- **Collapse story:** UC has 7 stakes set on twin sill beams (x −1.38…0.0), ledger propped on trestle posts,
  loose stakes/planks/coil/mallet/stones to the right. Intact: 15 stakes (r ~0.09–0.11, heights 1.17–1.33 +
  0.27–0.34 tips), 2 rear ledger rails (z −0.16, y 0.46/1.04) + diagonal brace, 2 front iron bands (y 0.40/0.96),
  6 rope lashings, 5 foot stones, red streamer (x 0.88). Damaged: left 5 stakes hold, centre snapped at 0.58 m
  (stump at x −0.2), right stakes (x 0.44 / 0.88) lean outward ±0.3 m with snapped stump at x 1.33; ledger left
  section sagging, right section dropped to ground; band left half + hanging torn strip; fallen stakes at
  (0.25, 0.4) / (1.08, −0.36); rubble + chips. Destroyed: 5 charred stumps (x −1.25…1.38, h 0.2–0.42), 4 fallen
  split stakes across the field, 3 broken ledger pieces, torn band + 5 rivets, rope scrap, rag, 2 ash patches,
  6 sooty stones + 2 charcoal chunks + 2 anchors + 12 chips; max debris height 0.56 m.
- **Clear band:** destroyed `x −1.5…1.5, z −0.65…0.65, y 0.6…2.0` free of colliders (walkable over debris).

### 5.2 barricade_cheval (pivot = ground centre of 3.0 × 1.0 m; spine along X, crossed pairs in Y-Z plane, symmetric in Z)
- **Footprint:** 3.0 × 1.0 m (rubble spill to ~3.2 × 1.9 m); intact height 1.51 m (tip tops).
- **Colliders:** UC `[-0.28, 0.64, 0] [2.42, 1.28, 0.86]`; intact `[0, 0.72, 0] [3.0, 1.44, 0.92]`;
  damaged `[0, 0.62, 0] [2.95, 1.24, 0.9]`; destroyed `[0, 0.18, 0] [2.95, 0.36, 0.98]`.
- **Collapse story:** UC: one runner laid (z +0.41), second runner on ground at z −0.55; spine resting on two
  stone trestles (x −0.95 / 0.05, y 0.56); 3 crossed pairs at x −1.28/−0.76/−0.26 (2 lashed); loose leaning
  stakes at x 0.36/0.6 + 2 lying; coil/mallet/chips. Intact: 2 ground runners (z ±0.41), central spine at
  y 0.72–0.74, 6 crossed pairs at x −1.28/−0.77/−0.26/0.25/0.76/1.27 (each two beams from z ±0.41 ground to
  tips near z ∓0.30, heights 1.22–1.34 + tips), 6 rope lashings, 2 iron staples, spine band, 4 chock stones,
  red strips on right pair. Damaged: spine snapped at x ≈ 0.05; left 3 pairs hold (x −1.28/−0.76/−0.26, two
  lashed); right pair at x 0.72 snapped to 0.6 m stump, companion beam leaning outward; 2 fallen stakes
  (0.98, −0.42) / (1.28, 0.18); torn band + 4 rivets; chock stones displaced. Destroyed: 4 charred stumps
  (h 0.22–0.34), 5 fallen shafts across field, 4 broken spine/runner pieces, torn band + rivets, rope scrap,
  rag, 2 ash patches, 6 sooty stones + 2 charcoal + 2 anchors + 12 chips; max height 0.55 m.
- **Clear band:** destroyed `x −1.5…1.5, z −0.8…0.8, y 0.6…2.0` free of colliders.

### 5.3 barricade_cart (pivot = ground centre of 3.2 × 1.8 m; wagon long axis along X, crates/sacks on +Z shoulder)
- **Footprint:** 3.2 × 1.8 m (debris spill to ~3.4 × 2.4 m); intact height 1.63 m.
- **Colliders:** UC `[-0.15, 0.68, 0.12] [2.95, 1.36, 1.7]`; intact `[0, 0.8, 0] [3.05, 1.6, 1.35]` +
  `[0.9, 0.42, 0.68] [1.0, 0.84, 0.72]`; damaged `[0, 0.74, 0] [2.95, 1.48, 1.3]` +
  `[0.86, 0.4, 0.68] [1.0, 0.8, 0.76]`; destroyed `[0, 0.37, 0] [3.05, 0.74, 1.55]`.
- **Collapse story:** UC: kit `Prop_Wagon` upright on wheels (scale 0.68, yaw 78°, centred x −0.35), 3 planks
  leaned on the front, half-made crate at (1.05, 0.48), 2 sacks + rope coil + mallet + 5 blocking stones.
  Intact: `Prop_Wagon` (1672 tris) scaled 0.75, rolled 90° onto its side, long axis along X (height 1.46,
  depth 1.15, length 3.02); 2 driven stakes + vertical brace on the left/right; crates at (0.76/1.24/0.84,
  z 0.52–0.78); 3 sacks at (−0.74…−1.14, z 0.66–0.72); front iron band (y 0.64) + 2 lashings; stones/coil/
  streamer. Damaged: wagon askew (yaw 84°, roll 86°) with the **upper/right wheel triangles filtered out of
  the kit part**; detached broken lying wheel (r 0.44, 10-seg rim, 4 spokes, hub, iron tyre strips) at
  (1.15, 0.75, 0.98); one crate smashed (+2 loose boards), second crate survives; 1 sack burst with grain
  mound/spill at (−0.35, 0.78) + kernels; torn band pieces + lashing; charred treatment 0.38; rubble/chips.
  Destroyed: same kit wagon squashed vertically (squashY 0.56 → height ~0.80, char 0.62) with 2 charred
  beams across the bed; detached broken wheel at (1.1, 0.84); broken wheel/board pieces; 3 crate slabs +
  smashed crate box; 2 burst sacks + grain spill; 3 fallen stakes; torn bands + 5 rivets; rope; rag;
  2 ash patches; 7 sooty stones + 2 charcoal + 2 anchors + 14 chips; max height 0.81 m.
- **Clear band:** destroyed `x −1.55…1.55, z −0.9…0.9, y 0.9…2.0` free of colliders (climbable rubble low step).

### 5.4 Audit
All 24 barricade renders (12 LOD0 + 12 LOD1) opened and inspected; LOD1 state cues match LOD0 (stakes count
and gap; cheval crossing/snap pattern; cart upright vs rolled vs crushed/low + cargo). Destroyed states
contain no upright sheets/sails; all debris rests on the ground (min y 0).
