# QWEN_NOTES — Pair B (b1-work-a) visual takeover, Wave 1

Visual lead: Qwen 4 Max (Q3 — Work). Peak-bar pass over `forge` + `aether_mine` (4 states each).
Shape/material steps only; LAYOUT / colliders / emitAsset metadata / LOD pass / gltfpack untouched.

## Unified palette (final hexes, sRGB) — cross-pair language

| Family | Hex | Notes |
| :--- | :--- | :--- |
| Roof tile (weathered red-brown) | `#6b4a3a` base / `#3e2a22` dark | NOT orange; kit `MI_RoundTiles` graded to this ramp + grey-brown desat |
| Roof crevice / worn edge | dark ×0.7 / base ×1.3 | 3-tone course banding in `kitTint` |
| Moss (desaturated) | `#5d6850` / light `#6f7a5c` | graded patches, only on streak faces |
| Stone (warm grey, per-block) | `#8d8679 #7b756a #999184 #837c70 #6b665c` | PAL.stone[0..4] |
| Wood (weathered brown) | `#5e4128` / dark `#3f2c1b` / light `#7c5c38` / pale `#96764c` / cut `#b8935c` | grain via vary() |
| Metal (dark + worn edges) | `#33353b` / light `#63666d` | edgeColor highlights; anvil top steel ×2.1 |
| Forge brick (soot-graded) | `#7a4a32` / dark `#502e1e` / light `#8e5a3c` | heat stain `#5e3420` near mouth; soot `#16130f` |
| Forge glow (graded hot) | core `#ffe08a` → `#ffb347` → ember `#ff7a2a` → deep `#c43e12` | window glow `#f2a23c` |
| Mine rock (desaturated basalt) | `#5a5650 #4a4741 #6b655c #3b3833 #524c46` / warm `#6a5a52` | calm jitter 0.88–1.10; subtle violet under-bounce only |
| Aether crystal accent | `#243a8c #3f7fe0 #8fe0ff #e8fbff` | violet `#3f2178 #8452d8 #cdabff #f4eaff`; glow `#7fe0ff` |
| Tunnel interior | `#15141b` / mid `#23212e` | lifted ×1.3 in buildTunnel; back face = rock `#3b3833` + aether 0.18 |

## What changed (shape/material only)

**lib_pair.mjs (shared grader/helpers):** `kitTint` MI_RoundTiles → weathered red-brown 3-tone course
banding + green AND blue streak kill + desaturated moss; MI_Plaster → aged warm-grey + ground-damp
crevice. PAL roofTile/moss desaturated. `addAnvil` brighter steel top + worn edge. `addRubblePile` ash
mounds lifted/flattened (no z-fight with tile rags).

**build_forge.mjs:** chimney courses soot-graded dark red-brown, jittered course heights, close-value
quoins (kills candy-stripe), heat staining near mouth, stronger crown soot. Furnace mouth: larger/brighter
graded ember recess pushed proud of the grate, glowing jamb strips, warm ground spill, warm hearth edges.
Front gable: exposed king post + struts + forged iron plaque (no flat cream triangle). Removed never-visible
interior floor tiles (−192 tris) to fund the above. UC roof patch now gets the weathered grade. Destroyed
roof remnant re-laid near-horizontal across the rubble (was a vertical sail), end-cap trim dropped, charred,
+ 2 supporting rafters.

**build_aether_mine.mjs:** rock palette → warm slate, calmer jitter, facet/crevice shading + warm top light,
subtle aether under-bounce only (was spiky blue). Tunnel interior lifted ×1.3; back plane = crystal-bearing
rock face with 3 shallow depth rocks + back-wall vein; mouth-lit crystals added. Rear-cover boulders added
(intact/UC/destroyed) so the back never reads as a flat slab from behind. Wings graded cream→weathered brick.
Destroyed: tunnel `collapsed` mode (tilted sets, cave-in rock fill mouth→back), chunkier mouth rubble.

## Collapse story (for a later runtime VFX / staged-swap pass) — metres from pivot

### FORGE — pivot ground centre of 6×4 wall rect; door faces +Z (x=0, z=2.0)
- **Chimney/furnace:** stack at (x −3.84, z −0.10); furnace mouth on stack front z≈0.68. Scorch centre =
  furnace mouth / stack base; intensifies damaged→destroyed.
- **Damaged breach:** RIGHT wall rear bay (x=+3, z=−1) cut to ~0.5 m stub; roof hole centred
  (1.75, y≈5.9, −0.85) radii 1.25/1.05/1.45 on the right slope rear; front-right window broken; door open 38°.
  Scorch centres: hole (1.75,5.9,−0.85) r2.3 + breach (3.1,1.75,−1.0) r1.9. Fall zone: rubble outside the
  breached right bay at (2.9,1.9), (2.55,−2.6), (3.85,−1.0). Stack shortened 10.15→9.3 m, embers OUT.
- **Destroyed:** stack broken at 5.35 m (charred landmark, tallest left). Roof remnant = rear-left slope slid
  near-horizontal across rubble y≈0.6–1.0, x −3.6..2.8. All wall bays ragged stubs 0.3–1.3 m. Entrance blocked
  by collapsed mound (collider centre [0.5,0.6,0.35] 3.8×1.2×3.1). Rubble fields: (0.9,0.35) rx2.1 rz1.55,
  (−1.5,0.9), (3.9,−0.6), (2.4,2.85). Surviving corner: back-left stub + uprights (−1.9,−1.75).
  Scorch: charTint 0.85 whole + stack scorch 0.85 (same furnace centre, intensified).
- **UC→intact:** same ridge line (along Z); UC tiled back-left quarter → full roof; stud bays fill to panels;
  front scaffold + ladder + material stacks removed; chimney foundation bed → full stack.

### AETHER_MINE — pivot ground centre 6×4; mouth +Z (z 1.15), track exits +Z to 5.6
- **Portal/headframe:** posts x±1.62 z1.5 h3.5; lintel y3.82; awning over mouth. Scorch centre = tunnel
  mouth / headframe (right side 2.65,2.2,1.3).
- **Damaged breach:** LEFT wing (x −2.65, z1.25) cut to ragged stub; left post leans 7.5°, lintel tilt −2.2°
  drop 0.12, awning 5→3 planks; cart tipped 7° shifted to (0.18,3.3). Extra violet burst at breached left
  (−2.7,0.85,1.75). Fall zone: awning planks on ground (−2.3,2.6),(−0.9,2.15),(2.4,2.9); rubble outside left
  wing (−2.6,1.95). Scorch r1.9 at (2.65,2.2,1.3).
- **Destroyed:** mound slumped to low flanks; wings → 0.85 m stubs; left post snapped at 1.1 m leaning, right
  post toppled (2.15,0.19,2.05); lintel fallen diagonally across mouth z≈1.6–1.95; tunnel COLLAPSED (cave-in
  rock fill mouth→back, tilted timber sets); track broken from z2.3, lifted/kinked 4.2–5.0; cart smashed on
  side (1.25,0.34,3.85) tipped 76°; 5 spilled crystal clusters in front. Cave-in collider [0,0.9,1.15]
  3.5×1.8×2.1 blocks mouth. Rubble fields: mouth (0,1.75) rx1.95, wings (±2.6,2.2), front (0.2,4.7).
  Scorch: charTint 0.5 kit + charred rock 0.14 (same mouth centre). Surviving: low flank rocks + wing stubs.
- **UC→intact:** portal frame + king post (no awning/sign) → full portal; left wing built + right stud frame
  → both brick wings; sparse boulders → full mound; sleepers to z3.5 + rails 3.5→5.6 → full track + cart;
  right scaffold + ladder + rail stack removed.

## Continuity / peak-bar verdicts

- **forge — peak-bar: PASS.** Continuity PASS (UC→intact same ridge; damaged right-rear breach + right-slope
  roof hole carry into destroyed; scorch intensifies at furnace/stack). Destroyed now = authored charred
  masonry stubs (aligned to intact bays) + near-horizontal fallen roof panel on rubble + brick stump landmark;
  no floating sails. Remaining: roof slightly light terracotta on key-lit slope; LOD1 chimney plain box.
- **aether_mine — peak-bar: PASS.** Continuity PASS (left-wing breach + leaning post carry into destroyed
  collapse; cave-in fills mouth; rear reads as rock mound in every state). Remaining: small rear crown notch +
  side crystal-glow peek; LOD1 rocks coarser (recognizable).

Triage: forge 9552/14884/14947/12469; aether_mine 6560/8272/7498/7793 (LOD0). validate_pair 185/185;
verify-glb 8/8 each. 16 quads (8 LOD0 + 8 LOD1) rendered + inspected.

---

## DeepSeek finish pass (Wave 1 lead-review polish) — 185/185 PASS, 18 renders inspected

Lead review (`LEAD_REVIEW.md`) verdicts were PASS on both destroyed states with polish notes; all notes
are now closed (shape/material steps only; LAYOUT/colliders/emitAsset/LOD logic untouched).

### What changed

**lib_pair.mjs**
- `addRubblePile`: graded sooty rubble — mid/dark stone base (`stone → stoneDark` 0.52–0.88 mix),
  28% charred chunks, char mix `0.16 + D*(0.45–0.80)`, size-correlated tone (`0.70 + 0.22*sizeT`),
  ash-dusted 12%, small-chip-biased size distribution (`rnd^1.5`), darker edge-highlighted blocks,
  tiles biased 55% to dark tile with soot 0.22–0.67. Applied to forge + mine damaged/destroyed (and
  the tiny UC rubble piles).

**build_forge.mjs**
- `buildForgeStack` gained `ragged` (passed only for destroyed; damaged 9.3 m stump keeps the previous
  cheaper path so its 15000 budget stays intact).
- Destroyed chimney stump (broken at 5.35 m): core stops 0.2 m below the rim so the flue reads
  recessed/hollow; soot gradient is now heaviest at the base / furnace-mouth side (`smooth(0.62→0)`)
  easing up to the fracture edge, plus last-course char; courses split into an authored bond
  (2 blocks split on X on even courses / 3 blocks split on Z on odd courses) with per-block tone
  jitter; recessed mortar bands at every course joint with varied mortar/ash/soot tone; corner quoins
  darkened to sit close in value.
- Flat dark cap replaced by a jagged broken top course: ragged ring of half-charred/half-brick rim
  blocks with varying heights and tilt, two rim positions missing (notched silhouette), recessed
  charred flue floor, 3 loose tumbling bricks on the rim. LOD1 gets the soot-graded 2-box shaft plus
  two broken-crown boxes (no flat top).
- Destroyed broken plinth darkened (`darken 0.3 → 0.62`) so foundation chunks read soot/stone
  mid-tones instead of pale cream.

**build_aether_mine.mjs**
- `addRock`: stronger per-face tone variation (per-face hash + warm/cool facet split + top light +
  crevice shadow + subtle aether under-bounce); new `fractured` option adds angular chipped plates
  (fresh broken-rock tone, bevelled) + dark fracture seam strips embedded along the surface.
  Passed `fractured: 1` for all destroyed rock-face rocks (not on intact/UC/damaged, so their 60 m
  silhouette / budget are unchanged).
- Crystal palette boosted for glow contrast: deeper base blue/violet (`#1f2f78` / `#311a6e`), brighter
  mid/light/tip (`#8ee6ff` / `#f4fdff` blue, `#c79eff` / `#fbf2ff` violet), `aetherGlow #8feaff`.
  Destroyed adds 9 crack-line crystal veins along the cave-in and flank fracture faces (small clusters,
  33–45 cm, bright tips, blue alternating with violet) on top of the 5 spilled front clusters;
  crystal geometry is vertex-coloured only (no emissive extension/material — documented vcol contract).
- Rear cover: extra low-wide rear boulder added on both full and destroyed paths to further mask the
  tunnel back plane from behind.
- Mine destroyed rubble fields graded down via new `addRubblePile` + raised darken values
  (cave-in 0.15→0.36, flanks 0.30→0.34, spill 0.15→0.30).

### Final numbers (LOD0 / LOD1 tris, budget 15000; colliders unchanged)

| state | forge | aether_mine |
| :--- | :--- | :--- |
| under_construction | 9554 / 3620 (6) | 6560 / 1460 (6) |
| intact | 14884 / 6026 (6) | 8338 / 1832 (6) |
| damaged | 14947 / 5340 (7) | 7564 / 1342 (7) |
| destroyed | 13261 / 3909 (5) | 11191 / 1357 (5) |

### Checks / render verdicts (all PASS)

| Check | Result |
| :--- | :--- |
| `validate_pair.mjs` | PASS 185/185, exit 0 |
| `verify-glb --profile vcol` forge + aether_mine | PASS 16/16 (8 each) |
| `verify-png.mjs` renders | PASS 18/18 VALID |
| forge quads (UC / intact / damaged / destroyed × LOD0+LOD1) | PASS / PASS / PASS / PASS |
| forge intact spot quad | PASS |
| aether_mine quads (UC / intact / damaged / destroyed × LOD0+LOD1) | PASS / PASS / PASS / PASS |
| aether_mine intact spot quad | PASS |

Lead-review closure: forge destroyed chimney stump = soot-graded base→rim, jagged broken top course
(no flat cap), mortar tone variation, graded mid-tone rubble with size gradation — PASS. Mine destroyed
= per-face tone variation + chip/fracture cuts on rock mounds, graded soot/stone rubble, stronger
crystal glow contrast at crack lines — PASS. Continuity unchanged: same collapse story; new details
extend it: forge stump flue open at y≈5.35–5.9 m (rim blocks) with soot heaviest at y 0–2.4 / mouth
side; mine destroyed fracture seams + crystal veins sit on the cave-in front face (z≈0.9–1.3,
x −1.9..+2.0, y 0.5–2.1) and flank rocks.

### Remaining weaknesses (honest, non-blocking)

- Forge damaged is at 14947/15000 tris (53 headroom); intact 14884 (116 headroom). Future additions must
  remove hidden geometry first.
- Forge key-lit roof slope still reads warm terracotta; LOD1 chimney is a plain 2-box shaft + crown.
- Mine rear still shows a narrow dark crevice between rear boulders from directly behind (reads as a
  cave shadow); LOD1 rocks are coarse faceted cones (authored far LOD, silhouette correct).
- Crystal glow is vertex-colour highlight contrast only (no emissive material by contract).

---

## REFINERY — built by DeepSeek V4.1 Flash (deferred Wave 1 asset) — PASS

Deferred spec built top-to-bottom in `build_refinery.mjs` (same emitter / contract as forge +
aether_mine). Shape/material only; `emitAsset`, metadata and collider boxes per the validator pattern.
Validator: **278 / 278 PASS** across forge + aether_mine + refinery; `verify-glb --profile vcol` on
`aether/assets/models/pairs/b1-work-a` **24 / 24 PASS**; 26 / 26 PNGs VALID; all 8 refinery quads
(4 states × LOD0/LOD1) opened and inspected **PASS**.

### Design / palette
- 6 × 6 m wall rectangle (halfW 3, halfD 3), floorY 0.30, wallTop 3.42, ridge 8.31.
  Roof `Roof_RoundTiles_6x6` (overhang x ±4.12, z ±4.01) + `Roof_Front_Brick6` gables at z ±3.
  12 MegaKit `Wall_UnevenBrick_*` panels (door bay x=0 on +Z, wide window front-left x=-2, wide
  window left front bay z=+2; front-right bay is a blank wall with a copper pressure gauge + feed
  pipe; back/right sides all `Straight`), authored 5-plank iron-strapped door with copper ring
  handle, gable timber + iron plaque with copper diamond ring + glowing aether gem, hanging retort
  sign (intact), iron window bars with bevel-free bars + stone sills, 2-step front threshold.
- Weathered dark red-brown roof `#5a3e32 / #30201a` (same grade family as polished forge; no orange /
  no green-blue streaks), aged plaster, soot-stained brick.
- Two external stills on fired masonry pedestals: left **copper** (verdigris drip bands, copper/iron
  strap bands, sight-glass hatch with `#8feaff` glow) and right **iron** (strap bands, hatch), both
  r = 1.05, h = 6.0, on 3-course bevelled pedestals (2.02 m + cap/collar → vat base y 2.05; dome
  + nozzle to ~8.66 m). Pedestals carry a +Z firebox arch with graded ember glow (`#ffe08a → #ffb347
  → #ff7a2a → #c43e12`), grate + ash lip + ground spill (out/dark in damaged/destroyed).
- Feed pipes (`addPipe`, flanged union rings): left copper line and right iron line rise from the
  vat domes to the central roof-ridge aether converter at ~9.8 m (cradle + 4 canted copper posts +
  2 copper/verdigris coil rings + blue `#8ee6ff/#f4fdff` and violet `#c79eff/#fbf2ff` crystal
  clusters + iron braces + thin ridge condensing line to the back gable + two suspension struts).
- Front crystal hopper at (1.95, 3.62): teal-painted iron-bound funnel on 4 timber legs, iron rim,
  throat, catch crate, glowing blue/violet crystal charge; ore crates (Prop_Crate + raw ore with
  crystal bits), ground ore piles, copper ingot stack, barrels, coal/ash; window glow cool
  `#9fe6ff` to distinguish from the warm forge while the fireboxes stay warm.

### States
- **under_construction** — full bevelled plinth, sill plates + 7 joists + back-half deck boards;
  4 back/left-rear wall panels built, stud frames on right/left-front/front; roof skeleton (ridge,
  9 rafter pairs, purlins, battens, back gable truss) + tiled patch on back-left quarter; left
  copper still at half height (pedestal full, 3.0 m vat shell) + vertical pipe riser with torn end;
  right still foundation (1 brick course + loose blocks); two loose pipe lengths on the front-left
  ground; converter frame (cradle + 2 posts + 1 coil ring + socket ring, no crystals); 3-bay front
  scaffold (lifts 1.65/3.25/4.95) + ladder + timber/brick/stone stacks, trestle, crates, barrels.
- **intact** — full shell + roof/gables/trim; both stills fired (ember fireboxes + hatch glow);
  both pipe lines + copper/iron converter with crystals (~9.85 m); hopper standing with crystal
  charge; 2 ore crates + ore pile + ingot stack + 2 barrels.
- **damaged** — front-right roof hole + 6 charred rafters + purlin + attic shade; right wall
  front bay (x=+3, z=+2) breached to a ragged low stub + 3 charred studs + 3 rubble fields; iron
  still cracked/broken at 33%, leaning [+3°, +5.5°], firebox out; right pipe snapped into 3 pieces
  (rim stub, roof-draped dangling length, ground piece); copper still still fired; 5 crystal spill
  clusters front-right + hopper leaning 4.5° with spill; crates shifted, right barrel broken/
  charred; smoke scorch at hole + right still; door open −34°; left window broken; steps charred.
- **destroyed** — broken plinth ring with gaps; 6 grounded brick masonry stubs (back-left 2.0 m,
  back-mid 1.1 m, left 1.75 m, front-left 1.1 m, right-rear 1.65 m, right-front 0.95 m) + 4
  splintered uprights; 2 near-horizontal auto-grounded fallen roof panels (main left slope
  x -2.5..3.3, z -3.67..3.08, y 0.64..1.35; smaller right-slope chunk front-left, y 0.34..~0.8)
  with charred ridge pole + rafters beneath/over; both stills reduced to ragged pedestal stubs +
  broken vat stumps (copper kept 32%, leaning −6.5°; iron kept 28%, leaning +3.5°/+8.5°), soot
  0.72, 5 torn shards + dead firebox door on ground; 4 feed-pipe pieces draped over the collapsed
  roof; converter wreck (2 toppled coil rings, bent cradle beams/plate) + 10 scattered crystal
  clusters; collapsed hopper (buckled legs + 3 panels) + crates/broken barrels + fallen sign board;
  4 graded sooty rubble fields (main + 3 local) + ash mound + 2 bevel-free fallen-valve spikes.
  No floating sails/panels; roof panels grounded on rubble and tied to stubs by rafters.

### Final numbers (LOD0 / LOD1 tris, budget 15000, colliders, height)
| State | LOD0 | LOD1 | Colliders | Height |
| :--- | ---: | ---: | ---: | ---: |
| under_construction | 10220 | 4144 | 8 | 9.38 |
| intact | 14104 | 7218 | 8 | 9.85 |
| damaged | 14904 | 7407 | 9 | 9.82 |
| destroyed | 14116 | 2896 | 7 | 3.55 |

### Checks
| Check | Result |
| :--- | :--- |
| `validate_pair.mjs` (forge + aether_mine + refinery) | **PASS 278 / 278**, exit 0 |
| `verify-glb --profile vcol aether/assets/models/pairs/b1-work-a` | **24 / 24 PASS** (refinery 8/8) |
| `verify-png.mjs renders/*.png` | **26 / 26 VALID** (8 new refinery quads) |
| refinery renders (UC / intact / damaged / destroyed × LOD0+LOD1) | PASS / PASS / PASS / PASS |

### REFINERY collapse story (for the runtime transition pass) — metres from pivot
Pivot = ground centre of the 6 × 6 wall rectangle; +Z = door/customer face; door opening x −0.58..0.58
at z = +3.0, floorY 0.30, 2.3 m high; steps at z 3.06 / 3.38 (0..0.26 m). Roof eave y 2.64 at x ±4.12,
ridge y 8.31 along Z; gables at z ±3. Stills at x ±3.6, z −1.2, r 1.05, pedestal half 1.02 h 2.02
(firebox arch on +Z face at z −0.17, y 0.3..1.3), vat dome top 8.38, nozzle 8.66. Converter crystals
top ~9.85 at (0, y, 0). Hopper (1.95, 3.62), top rim y 1.62, catch crate y 0.54.

- **Roof/pipe failure epicentres (damaged):** roof hole centred **(1.9, 5.70, 1.0)** radii
  (1.45, 1.20, 1.65) + 0.55 noise (front-right slope; world x ≈ 0.4..3.4, z ≈ −0.65..2.65);
  sunk line / right still scorch centre **(3.6, 5.2, -1.0)** r 2.2. Charred rafters on +X slope at
  z = 0.25 / 0.85 / 1.55 / 2.2 from ridge (0.1, 8.13) to (3.4/2.5/3.1/2.2, roof eave); two rafters on
  −X slope at z = 0.4 / 1.4 reach x −2.4 / −3.0; ridge spike at (0, 8.19, −2.45).
- **Damaged wall breach:** right face (+X) front bay, bay centre x=+3, z=+2 (panel spans z +1..+3);
  cut to ragged stub top y ≈ 0.96..1.46 m (floorY + 0.66 + 0.5·noise); 3 charred studs at
  (3.05, z 1.1 / 1.85 / 2.55) h 2.3 / 1.75 / 1.2; rubble at (3.85, 1.95) rx 0.8 rz 1.15, (2.75, 2.6)
  rx 1.0 rz 0.7, (4.05, 0.1) rx 0.8 rz 0.85; ash patch (3.55, 0.55) rx 1.2 rz 1.3.
- **Damaged stills/pipes:** copper (−3.6, −1.2) intact + fired (soot 0.14); iron (+3.6, −1.2) broken
  at 33% (kept 4.02 m → top ~6.07 before lean), leans +3° X / +5.5° Z, firebox out, 3 crack seams;
  3 torn plates on ground at (4.55, 0.72), (4.85, −0.25), (4.35, 1.35). Right pipe: rim stub
  (3.88, 6.0, −1.08) → (4.04, 6.85, −1.0) + jagged tip; dangling length from converter
  (0.5, 9.26, −0.1) → (0.75, 8.8, −0.28) → (0.92, 8.1, −0.4) → (1.08, 6.9, −0.54) resting on the
  right roof slope; fallen ground section (2.35, 0.16, 1.55) → (3.1, 0.26, 1.0) → (3.85, 0.17, 0.35).
  Crystal spill clusters at (3.95, 1.6), (4.45, 2.15), (3.35, 2.3), (2.75, 3.55), (2.35, 3.95);
  hopper leans 4.5° about its base; door open −34° on hinge (x −0.56, z 3.08); left window broken;
  front-right gauge dark; scattered crates (−2.2, 3.45) / (−3.0, 3.65), broken/charred barrel (4.3, 1.1).
- **Destroyed roof fall zone:** main roof panel from the left (−X) slope lies near-horizontal across
  the ruin: world x ≈ −2.5..3.3, z ≈ −3.67..3.08, y ≈ 0.64..1.35 (higher edge on +X / ridge side,
  lower edge on −X / eave side, resting on the rubble mound and rear stubs); smaller right-slope
  chunk rotated 24° lies front-left ≈ x −2.5..2.4, z −1.0..2.9, y 0.34..0.8. Ridge pole fallen
  from (−2.4, 0.34, 2.05) → (1.85, 1.0, −1.35); 4 supporting/overlying charred rafters at
  (−2.1, 0.72, −1.55)→(0.45, 1.02, −0.45), (0.55, 0.3, 1.65)→(2.45, 0.78, 0.45),
  (−1.35, 0.34, 0.15)→(0.55, 0.72, 1.25), (1.6, 0.28, 2.35)→(2.55, 0.62, 1.55). Below the roof
  panels: broken plinth ring (gaps strongest +X/+Z), 5 floor joists at z −1.6/−0.4/0.8/1.9 and 6
  charred floor boards at x −1.9..−0.95, z −2.35..−0.65.
- **Surviving stubs / uprights (destroyed):** brick masonry stubs aligned to wall bays (y0 0.30):
  back-left (−2, −3) rot 180 cols 3 h ≈ 2.0; back-mid (0, −3) cols 2 h ≈ 1.1; left (−3, −1.0)
  rot −90 cols 3 h ≈ 1.75; front-left (−2, +3) cols 2 h ≈ 1.1; right-rear (+3, −1.6) rot 90 cols 3
  h ≈ 1.65; right-front (+3, +1.7) cols 2 h ≈ 0.95. Splintered uprights at (−3, 2.55) h 2.1,
  (−2.15, −3) h 2.0, (0.4, −3) h 1.65, (+3, −2.2) h 1.9.
- **Destroyed stills:** copper pedestal stub (2 ragged courses ~0.8–1.4 m) + copper vat stump
  broken 68% (kept 1.92 m from y 1.14 → top ≈ 3.06 + 5 torn spikes), leaning −6.5° about Z
  (outward −X), soot 0.72; iron pedestal stub + iron vat stump broken 72% (kept 1.68 m from y 1.08 →
  top ≈ 2.76 + spikes), leaning +3.5° X / +8.5° Z, soot 0.72. Torn shards at (−4.55, 0.16, 0.55),
  (−4.75, 0.13, −0.55), (4.7, 0.17, 0.15), (4.45, 0.12, 1.45), (−4.15, 0.11, −2.15); dead firebox
  door plate at (−4.15, 0.2, 0.95).
- **Destroyed pipes (draped on the collapsed roof / rubble):** copper (−2.0, 0.76, 2.4) →
  (−1.0, 0.9, 1.9) → (0.2, 1.04, 2.4) → (1.2, 1.16, 2.6); copper-dark (0.3, 1.02, −1.8) →
  (1.2, 1.14, −1.0) → (2.1, 1.26, −0.2) → (2.8, 1.34, 0.7); iron (−2.5, 0.7, 1.8) → (−1.8, 0.78, 1.0)
  → (−0.9, 0.89, 0.2) → (−0.2, 0.97, −0.5); iron-light (3.2, 0.47, 2.9) → (2.5, 0.72, 2.75) →
  (1.7, 0.97, 2.5) → (0.9, 1.08, 2.2).
- **Destroyed converter wreck:** toppled main coil ring at (0.5, 0.74, 0.4) (tilted 74°/24°/16°),
  smaller verdigris ring at (−0.62, 0.46, −0.5) (66°/−32°/14°), twisted cradle beams (−1.55, 0.52,
  0.35)→(0.35, 0.82, −0.55) and (0.75, 0.62, −0.8)→(1.85, 0.4, −0.25), cradle plate at (0.72, 0.64, 0.85).
- **Destroyed hopper & rubble:** hopper at (1.95, 3.62) collapsed (3 buckled legs + 3 funnel panels
  at (−0.25, 0.65), (0.55, 0.35), (−0.45, −0.35) relative); crates at (−2.45, 0.12, 2.75),
  (−2.95, 0.13, 2.35); broken barrels at (−1.95, 2.95) and (4.1, 1.35); fallen sign board
  (−1.75, 0.14, 2.95). Rubble fields: main (0.3, 0.35) rx 2.55 rz 2.25 count 30 yMax 1.0 + 14 tiles
  + ash; (−3.2, 1.9) rx 1.15 rz 1.05 count 12; (3.25, 1.95) rx 1.15 rz 1.05 count 12; (0.2, −2.6)
  rx 2.0 rz 0.9 count 14. Ash mound blob at (−0.2, 0.9) rx 2.4 rz 1.8 h 0.13.
  Scattered crystals (10 clusters): (−1.55, 2.35), (−2.35, 1.55), (−0.55, 2.85), (0.55, 2.55),
  (1.85, 2.55), (2.85, 3.15), (4.25, 1.95), (−3.85, 1.95), (0.15, 0.15) on the roof debris, (3.85, −0.1).
- **Continuity / swap masks:** UC→intact: left half-vat rises to full dome + nozzle, right foundation
  becomes full still, both pipe lines + converter crystals added, hopper installed, roof skeleton →
  full tiles, walls/studs → full brick shell. Intact→damaged: right still + right-front roof slope
  are the shared failure origin (hole + snap scorch), right-front wall bay breach, hopper/right
  crates shift, crystal spill under breach. Damaged→destroyed: same right roof hole expands into the
  collapsed roof panels, both stills drop to stumps (left copper also fails from collapse), all
  pipes end on the roof/rubble, hopper collapses, rubble mound fills the entrance (blocked by
  collider [0.4, 0.65, 0.3] 4.2 × 1.3 × 3.6). Dust/smoke swap masks: (1.9, 5.7, 1.0) roof hole,
  (3.6, 5.2, -1.0) right still, (0.5, 0.8, 0.3) roof/rubble centre, (1.95, 0.8, 3.62) hopper.

### Remaining weaknesses (refinery, honest)
- Roof kit `Roof_RoundTiles_6x6` is 3244 tris + 12 MegaKit walls/windows make LOD0 tight: damaged
  14904/15000 (96 headroom), intact 14104, destroyed 14116, UC 10220; LOD1 is relatively rich
  (7218/7407 on intact/damaged) because kit roof/wall geometry is kept in LOD1 by the lib emitter.
- Front-right bay has no window (wall gauge instead) to fund the two stills/pipes/converter within
  15k; hanging sign only in intact (destroyed has a fallen board; damaged sign omitted).
- Gable plaque diamond ring is simple boxes; converter crystals are vertex-colour highlight glow
  (no emissive material by contract); pedestal fireboxes are small at 60 m behind the hopper/stills.
- Destroyed main roof panel is large and covers much of the interior (intentional collapse spread,
  reads as collapsed roof over rubble); LOD1 roof panels are plain slabs by design.
