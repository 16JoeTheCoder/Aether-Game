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
