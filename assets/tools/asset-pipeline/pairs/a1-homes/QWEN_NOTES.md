# QWEN_NOTES — a1-homes visual takeover (Q1, Wave 1)

Visual pass over the six DeepSeek houses. Edits confined to shape/material steps in
`homes_lib.mjs` (makeTint/mottle/desat, buildRoofTrim moss, dressOpenings frames,
buildDestroyed remnant + stubs + scorch) and `recipes.mjs` (palettes, lean-to/porch fascia,
farmhouse valley flashing). No layout/collider/LOD/metadata/budget/gltfpack changes.
Validator 576/576, verify-glb 48/48 PASS after every rebuild.

## Unified palette language (final hexes, linear sRGB authoring)

Roofs graded to **weathered red-brown** (pack orange desaturated 0.62, pulled 0.72 to
`roofTile` + 0.42 to `roofGrade`); green/teal/yellow texture streaks killed; 3-tone painterly
mottle (crevice `roofTileDark` + base + worn grey-brown highlight) + ridge sun-bleach.

| house | roofTile | roofGrade | roofTileDark | moss / mossLight |
| :-- | :-- | :-- | :-- | :-- |
| cottage_small | #6a4a37 | #4f382b | #2f221a | #49513a / #585f42 |
| longhouse | #7a5638 | #5a3f2a | #382a1c | #525a3c / #626a46 |
| townhouse | #5e4a44 (slate-brown) | #463833 | #2c2422 | #49513c / #585f44 |
| farmhouse_l | #6a6444 (olive-brown) | #4f4a33 | #302d1f | #565f3c / #666e46 |
| gabled_town | #6e4433 | #52332a | #31201a | #4d543a / #5c6244 |
| timber_hall | #6e4030 (umber) | #523026 | #311e18 | #4d5438 / #5c6242 |

Shared (P defaults): stone warm-grey array #8d8679/#7b756a/#999184/#837c70/#6b665c with
per-block vary + mortar #46413b; timber weathered brown #5e4128 / dark #3f2c1b / light #7c5c38
/ grey #665c4e (grain mottle); iron #33353b worn edge #63666d; char #221b17 / soot #16130f.
Plaster limewash 3-tone (damp crevice + tint + pale highlight). Moss now desaturated graded
patches (dark base → moss top → light flecks), tucked flatter (radii y 0.032).

## What changed (visual)

- **Roof tiles**: orange/pink → weathered red-brown; green/teal/yellow streaks removed;
  painterly 3-tone variation + ridge bleach. Biggest upgrade across all six.
- **Destroyed remnant (round 2)**: cut to a torn LOWER-slope kit section; still read as vertical sails, so
  **round 3 replaced it entirely** with authored collapsed roof planes (see Appendix R3).
- **Destroyed stubs**: stronger soot (0.6·grad → char 0.88) + raggeder height field (extra
  hash octave) + localized scorch intensifying at the SAME hole/breach epicenters as damaged.
- **Side/back windows**: real recessed frames — thicker jambs (0.13), added bottom rail,
  dark reveal backing behind the glass (was bare pane + 3 thin sticks).
- **Moss**: graded desaturated tucked patches (was flat light-green blobs).
- **Porch / lean-to**: fascia board at low eave + ledger at wall (longhouse porch, hall porch,
  farmhouse/gabled lean-tos) — built roof edges, plank tone variation.
- **Farmhouse valley**: flashing beams along the wing/main roof intersection (hides notch).

## Collapse-story doc (for later runtime debris/dust VFX + staged swaps)

Pivot = ground centre of main-block wall rectangle; door faces **+Z**. Bay centre along a
side = `-half + 1 + 2*bay`. Surviving corner for all six = **back_left** `(-halfW,-halfD)`;
collapse biases toward front-right. Rubble mound centre ≈ `(+0.2·halfW, +0.15·halfD)`.

| house | roof hole (block-local x,y,z / radii) | breach face/bay/level → world along | scorch centres | roof fall zone | chimney stump |
| :-- | :-- | :-- | :-- | :-- | :-- |
| cottage_small | b0 (1.22, 5.52, -1.15) r(1.05,0.95,1.15) right-rear roof | right bay0 L0 → z=-1 | hole + (right,+1.35,z-1) | right wall outside, z≈-1.4 | (1.02,-0.92) |
| longhouse | b0 (1.2, 5.52, -2.25) r(1.05,0.95,1.35) right-rear | right bay1 L0 → z=-1 | hole + (right,+1.35,z-1) | right wall, z≈-2.5 | (-1.0,-2.55) |
| townhouse | b0 (1.22, 11.76, -1.1) r(1.05,0.95,1.15) upper right-rear | right bay0 L0 → z=-2 | hole + (right,+1.35,z-2) | right wall, z≈-1.4 | (-1.05,-1.1) |
| farmhouse_l | b0 (1.7, 6.22, -2.25) r(1.35,1.15,1.5) main right-rear | back bay1 L0 → x=0 | hole + (back,+1.35,x0) | back wall, x≈0 | b0 (-1.45,-2.2) |
| gabled_town | b0 (1.75, 6.22, -2.2) r(1.35,1.15,1.6) right-rear | right bay3 L0 → z=+2 | hole + (right,+1.35,z2) | right wall, z≈+1.7 | (-1.6,-2.6) |
| timber_hall | b0 (2.0, 6.67, -2.4) r(1.55,1.3,1.8) right-rear | right bay2 L0 → z=0 | hole + (right,+1.35,z0) | right wall, z≈-0.3 | b0 (-1.25,-2.9) |

Farmhouse wing block offset (5,2); its roof valley flashing runs x≈3.11, y≈4.3, z -0.85..4.85.
Destroyed rubble field: main mound in collapsed (front-right) half + 3 scatter piles
(breach side, rear, outer); roof tiles scattered under the hole side; charred joists +
floor boards at surviving corner; fallen door flat in front of threshold (+Z).

## Continuity audit (under_construction → intact → damaged → destroyed)

Logged per building in log.md after side-by-side + LOD1 inspection. Round-3 side-by-side strips
(`renders/<id>_continuity_strip.png`, 4 states L→R) inspected: PASS for all six (see log.md).

## Remaining weak spots (budget-limited)

- Townhouse upper floor not truly jettied (flush walls + belt brackets) — structural, out of scope.
- Banners/shop sign still simple painted boards (silhouette reads; close-up bland).
- Big-house intact headroom tight (farmhouse 60, gabled 115, timber 131 tris) — no further adds.
- LOD1 roofs read slightly lighter/pinker than LOD0 because gltfpack simplification averages the
  per-tile vertex colours (all six houses; silhouette/ROOF colour language still correct at 45 m).
- Destroyed wall stubs still read as fairly large plaster/stone panels from some angles (wall-cut
  height field itself is frozen; round 3 only clipped triangles along the field so the tops are
  ragged instead of tall triangular sails).
- Farmhouse roof remains olive/khaki by palette design (not orange); some dark olive moss/grade
  stripes can read slightly greenish under the key light.

---

## Appendix R3 — DeepSeek V4.1 W1 execution of LEAD_REVIEW (round 3)

Edits confined to `homes_lib.mjs` shape/material steps (no layout/collider/LOD/metadata/validator/
gltfpack changes; `stubH` height-field formula, surviving-corner logic, blockers untouched):

1. **Destroyed collapsed roof planes** — removed the vertical kit-roof remnant and the big vertical
   triangular wall-triangle tops. New shared helpers:
   - `addCollapsedRoof()`: broken tiled slab (3×3 primary / 2×2 secondary ragged cells, tile-side up
     in the weathered roof grade, charred undersides/sides, jagged edges via trimmed edge cells +
     missing low/high corner cells, 2–3 charred rafters + cross purlin still attached underneath).
     Slope clamped 20–45° from horizontal; low edge lifted 0.17–0.24 m; high edge rests on the
     surviving back-left wall stub top (computed from the same `stubH`); nothing vertical/floating.
   - Per house, block 0: 3.5 m × 1.65–2.70 m primary plane from the back-left stub toward the
     collapsed front-right half + ~56% smaller secondary plane resting on the rubble mound (rubble
     piles added under its high edge and around the primary plane's low edge).
   - `buildDestroyed` wall panels are now clipped geometrically along the same height field
     (exactly the same `stubH` values; big kit triangles subdivided for ~1 m resolution), so stubs
     end in ragged broken tops instead of full-height triangular sails.
   - Fallen front door now lies **flat** parallel to the front wall in front of the threshold
     (charred, slightly skewed/tilted; inside the existing footprint bounds).
2. **Rubble** — `addRubblePile()` rewritten: no round blobs; all angular stones in a size gradation
   (large chunks → medium blocks → small chips), grey mid-tone stone mixed toward stoneDark, soot
   darkening tied to `darken`, optional `grade` callback (destroyed uses `gradeC`: soot near the
   same hole/breach epicentres as damaged, grey mid-tones away, occasional ash flecks), optional
   `ash` scorched-earth polygon under the main mound (y = 0.014, clear of the ground plane); tiles
   lifted to y = 0.085–0.16, no coplanar faces on the ground.
3. **Roof streaks / grade** — `makeTint()` green/teal detection now maps to
   `mix(roofGrade, roofTileDark, 0.62)` (never to `P.moss`), yellow streak maps to roofTile/grade;
   roof desat 0.8, deeper scale 0.55. Cottage side/iso green streaks gone; all roofs read
   weathered red-brown (farmhouse olive by palette).
4. **Destroyed TINT** — stubs/plinth darker charred (scale 0.44→char 0.94, plinth darken 0.45,
   ash flecks) so surviving walls read sooty rather than sand-coloured; roof planes use `gradeC`
   with the same epicentre soot.
5. **Budgets** — all 24 LOD0 states ≤ 15 000 (big-house headroom kept: farmhouse 60, gabled 115,
   timber 131 intact). Destroyed states are lighter than round 2 (6.9–12.2k LOD0).

### Collapse-story addendum (destroyed collapsed roof planes, world coords from pivot; +Z = door)

`stubTop@high` = height field top before +0.04 offset; high edge y ≈ min(2.15, stubTop+0.04);
low edge top y = 0.24 (primary) / 0.17 (secondary) then beams/rafters reach ~0.05–0.1 m above ground.
Primary slope = asin((highY − 0.24)/len); secondary = asin((highY2 − 0.17)/len2), highY2 = 0.82+0.1·min(2,halfW).

| house | block | primary high edge (x,y,z) | primary low edge (x,z) | slope / len × wid | secondary high edge (x,y,z) | secondary low edge (x,z) | slope / len × wid | stubTop@high |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- | :-- | --: |
| cottage_small | b0 (0,0) | (-1.16, 2.13, -1.72) | (-0.11, -0.34) | 44° / 2.40×1.65 | (0.24, 1.02, 0.08) | (1.13, 0.62) | 39° / 1.34×1.02 | 2.09 |
| longhouse | b0 (0,0) | (-1.16, 2.02, -3.44) | (-0.09, -0.62) | 31° / 3.50×1.65 | (0.24, 1.02, 0.16) | (1.75, 1.07) | 26° / 1.96×1.02 | 1.98 |
| townhouse | b0 (0,0) | (-1.16, 2.12, -2.58) | (-0.10, -0.49) | 39° / 3.00×1.65 | (0.24, 1.02, 0.12) | (1.48, 0.87) | 30° / 1.68×1.02 | 2.08 |
| farmhouse_l | b0 (0,0) | (-1.74, 2.04, -3.44) | (-0.25, -0.83) | 31° / 3.50×2.46 | (0.36, 1.02, 0.16) | (1.87, 1.07) | 26° / 1.96×1.53 | 2.00 |
| farmhouse_l | b1 wing (5,2) | (3.84, 2.13, 0.28) | (4.89, 1.66) | 44° / 2.40×1.65 | (5.24, 1.02, 2.08) | (6.13, 2.62) | 39° / 1.34×1.02 | 2.09 |
| gabled_town | b0 (0,0) | (-1.74, 1.98, -4.30) | (-0.48, -1.54) | 30° / 3.50×2.46 | (0.36, 1.02, 0.20) | (1.87, 1.11) | 26° / 1.96×1.53 | 1.94 |
| timber_hall | b0 (0,0) | (-2.32, 1.89, -4.30) | (-0.72, -1.66) | 28° / 3.50×2.70 | (0.48, 1.02, 0.20) | (1.99, 1.11) | 26° / 1.96×1.67 | 1.85 |

Chimney stump heights (ruined cap top): cottage 4.30, longhouse 4.30 (first chimney at (-1.0,-2.55);
second at (-1.0,2.1) has no stump), townhouse 4.30 (default chimney at (-1.05,-1.1)), farmhouse main
4.42 at (-1.45,-2.2), gabled 4.42 at (-1.6,-2.6), timber hall 4.53 at (-1.25,-2.9).
Fallen door lies flat centred at (door_x − 0.28, y≈0.14, halfD + 0.44), yaw 90°±13° (long axis along X),
charred; flat scorched-earth ash patch centred at main mound (+0.2·halfW·(−sx0), +0.15·halfD·(−sz0)).
All destroyed heights ≤ 4.53 m (lower than damaged), consistent with collapse progression from the
damaged hole (right-rear / upper) and breach through the same side toward the front-right ruin.

---

# Wave 2 addendum — static buildings (DeepSeek V4.1 Flash, `stable` first)

Same palette language as Wave 1 (weathered red-brown roof tiles graded by `makeTint`, warm stone,
weathered brown timber, sooty graded rubble, collapsed roof planes 20–45°). `stable` palette:
roofTile `#6e4433`, roofGrade `#52332a`, roofTileDark `#31201a`, moss `#4d543a`/`#5c6244`,
timber `#5e4128`/`#3f2c1b`/`#7c5c38`/`#665c4e`, stone `#8d8679/#7b756a/#999184/#837c70/#6b665c`,
clothRed `#8a3a2c`, clothBlue `#3f5e86`, leather `#5a3a26`. Kit gable plaster is graded ×0.86 toward
`plasterDirty`; kit wood trim ×0.92; hay bales use `straw` mixed 0.38 toward `timberLight` ×0.86.

## Triangle table (LOD0 / LOD1)

| asset | under | intact | damaged | destroyed |
| :--- | ---: | ---: | ---: | ---: |
| stable | 8670 / 3682 | 14740 / 9180 | 14728 / 9176 | 11170 / 2338 |

## Collapse-story — `stable` (world coords from pivot; +Z = open stall front)

Pivot = ground centre of the 12 × 6 m wall rectangle. Wall planes x ±6, z ±3. Open front (+Z) has 5 bays:
posts at x = −6, −3.6, −1.2, 1.2, 3.6, 6; centre bay x −1.2..1.2 = walkable open entry (door clearance
x −0.6..0.6, z 3.0, height 2.3); stalls centred x = −4.8, −2.4, +2.4, +4.8 (half-doors at z 3.06,
y 0.38..1.43; vertical partitions at x = −3.6, −1.2, 1.2, 3.6 from z 0.26..2.96, top rail y 1.82;
stall rear barriers at z 0.30 with hay racks above). Roof `Roof_RoundTiles_6x12` rotY 90 placed at
y = 2.95 (plate), ridge along X at z = 0, tile top ≈ 2.95 + 4.55 − 1.36·|z|; finial tips 8.64.

- **Damaged hole**: world centre `(3.05, 5.35, 1.75)` (front-right roof slope above stall x 2.4),
  radii `(1.55, 1.15, 1.55)` (ragged ellipsoid cut; attic ceiling clipped over the same footprint,
  charred rafter stubs + broken ridge stub around the hole; ridge caps removed |x−3.05|<1.55).
  Scorch centre `(3.05, 5.35, 1.75)` radius 2.4 strength 1.0 (kit) / 3.6 (custom grade).
- **Damaged breach**: front stall bay centred `x = 2.4`, front plane `z = 3.0`, height 0..1.05:
  half-door torn off one hinge and hanging skewed (hinge at x 1.53, model rotY 48° outward, sag 0.42),
  partition x = 1.2 front half (z 1.55..2.96) torn out with a leaning top-rail stub, stall rear barrier
  x 1.32..3.48 ragged to ~0.5 m, hay rack broken (3 bent bars), tipped trough at `(2.75, 0.16, 3.72)`
  rotY 28°, 2 planks + hay spill `(2.25, 0.05, 3.35)` + plinth stones `(3.55..4.5, 3.35..3.8)`.
  Scorch centre `(2.4, 1.05, 3.05)` radius 2.1 strength 0.85. Roof-fall zone: debris piles centred
  `(3.15, 3.55)` rx 0.85 rz 0.62 (4 stones, 2 tiles) and `(4.3, 3.05)` rx 0.9 rz 0.7 (4 stones, 2 tiles);
  front-right post x 3.6 tilted 4°.
- **Destroyed surviving stubs**: back-left corner post charred to y 2.45 at (−6.02, −2.98); back wall
  stone stubs `topFn` 1.5 (x −6) → ~0.42 (x ≥ 1.2) + boards to ~2.26 at x −5.9 tapering out by x −0.6;
  left wall stone + boards tapering back → front (1.5 → 0.45); right wall low 0.3–0.76; front plinth
  fragments x −6..−3.9 and x 4.3..6 only (entry threshold stone kept); charred post stubs heights
  0.92 (x −3.6), 1.12 (−1.2), 0.52 (1.2), 0.38 (3.6), 0.78 (−6), 0.36 (6).
- **Collapsed roof planes** (tile side up, charred undersides/rafters, `addCollapsedRoof`):

| plane | high edge (x,y,z) | low edge (x,z) | dir (dx,dz) | slope | len × wid | rests on |
| :--- | :--- | :--- | :--- | ---: | :--- | :--- |
| primary | (−3.35, 2.02, −2.45) | (−0.48, −0.60) | (0.84, 0.54) | 27.5° | 3.85 × 2.35 | back-left board/stone stub top (~2.0) → rubble at low edge |
| secondary | (0.25, 1.12, 0.20) | (1.80, 1.43) | (0.78, 0.62) | 25.6° | 2.20 × 1.45 | rubble pile (0.35, 0.35) → main mound |
| tertiary | (3.75, 0.98, 0.30) | (4.18, 1.67) | (0.30, 0.95) | 29.8° | 1.65 × 1.15 | right-front rubble (3.85, 0.55) → breach rubble |

  Low-edge y 0.24 (primary) / 0.17 / 0.16; attached rafters reach ~0.05–0.1 above ground.
- **Destroyed rubble / ash**: main mound centre `(1.8, 1.25)` rx 2.9 rz 2.0, yMax 1.12, 26 stones +
  12 tiles + ash patch; breach-side front pile `(2.6, 3.45)` rx 1.45 rz 0.78 (11 stones, 6 tiles);
  back-left pile `(−4.5, −2.3)` rx 1.05 rz 0.85 (9 stones, 6 tiles); outer-left `(−6.1, 1.55)`
  rx 0.68 rz 1.3 (8 stones, 4 tiles); outer-right `(6.45, 0.6)` rx 0.72 rz 1.25 (8 stones, 4 tiles);
  interior stall-floor piles `(−2.0, 0.55)` rx 1.5 rz 0.95 (10 stones, 5 tiles) and `(0.9, −1.55)`
  rx 1.4 rz 0.85 (8 stones, 4 tiles); plane-support piles `(0.35, 0.35)` and `(3.85, 0.55)`.
  Fallen charred hoist beam `(4.1, 0.46, 1.1) → (6.35, 0.95, 1.9)`; broken wheel `(4.35, 0.36, 2.45)`;
  charred hay bale `(−0.4, 0.42, 1.55)`; fallen half-door boards `(2.25, 0.07, 3.28..2.62)`.
  Max destroyed height 2.91 m (far below damaged 8.64).
- **Colliders**: standing states 5 boxes — back `(0,1.55,−3) 12.5×3.1×0.5`, left `(−6,1.55,0)
  0.5×3.1×6.4`, right `(6,1.55,0) 0.5×3.1×6.4`, front-left `(−3.72,1.45,3) 4.56×2.9×0.45`,
  front-right `(4.8,1.45,3) 2.4×2.9×0.45` (entry gap x −1.2..1.2). Damaged adds low breach box
  `(2.4,0.5,3) 2.4×1.0×0.5`. Under-construction: 7 boxes (back, left, right half, front-left,
  front-right, scaffold `(−3.72,2.15,3.95) 3.8×4.3×0.8`, material stack `(4.0,0.5,4.35) 2.4×1.0×1.0`).
  Destroyed: 4 blockers — mound `(1.75,0.62,1.0) 5.2×1.25×3.4`, back-left stub `(−4.9,0.9,−2.2)
  2.4×1.8×1.8`, front-right rubble `(4.7,0.5,1.7) 2.3×1.0×2.7`, outer-left rubble `(−6.35,0.35,1.4)
  1.2×0.7×2.4`.

## Remaining weaknesses (Wave 2)

- `stable` intact/damaged headroom is only ~260/272 tris (kit 6×12 roof is 4 752 tris); LOD1 ~9.2k is
  heavier than Wave 1 LOD1s (roof + gables survive simplification), roof reads slightly lighter/pinker
  in LOD1 (same gltfpack colour averaging as Wave 1).
- Destroyed earth floor is one flat box (dusty brown); viewer's strong blue ambient + glossy default
  specular lifts very dark vertex colours toward grey, so dark earth is authored around 0.02–0.03
  linear warm brown rather than near-black.
- Gable plaster (kit `Roof_Front_Brick6`) reads bright cream in full key light; hay bales still read
  fairly yellow in LOD0 before charring.
- Interior tack on the back wall is mostly visible from iso/rear-through-openings; stall interiors are
  dark from the front.

## `bathhouse` palette + collapse-story (Wave 2)

Palette: roofTile `#63473c` (slate-brown), roofGrade `#4a3a33`, roofTileDark `#2d2420`; timber
`#553a28`/`#38261a`/`#73553a`/`#61584c`; stone `#8e877a/#7d766a/#9b9488/#857e72/#6c665c`; plaster
`#d9ceb8`/`#c2b49a`; copper `#8a5a3a` / `#5c3a24` / `#b07a4e`, verdigris `#55706a` (10% on tank
bands), iron `#33353b`/`#63666d`, clothBlue `#3f5e86`, clothCream `#cfc3a8`. Kit gable plaster
×0.84 toward `plasterDirty`; wood trim ×0.90; shutters = timber/grey blend + 10% clothBlue.

Triangles (LOD0 / LOD1): under 8426 / 2934 · intact 14208 / 6906 · damaged 13647 / 6897 ·
destroyed 11077 / 1798.

Collapse story — `bathhouse` (world coords from pivot; +Z = front porch; pivot = ground centre of the
8 × 7 m wall rectangle; wall planes x ±4, z ±3.5; eave/plate P = 3.47, ridge along Z at y = 9.47,
roof overhang to z ±5.16, x ±4.98; cupola finial 10.84):

- **Door / porch**: doorway x −0.73..0.73 at z 3.5 (clearance x −0.66..0.66, height 2.3); 3 steps at
  z 3.62/4.02/4.42; porch posts x ±1.25 at z 4.62 (y 0.32..3.35) on stone pads, eave beam y 3.35;
  porch bench at (2.6, 3.85) right, post lantern (-1.25, 2.55, 4.74).
- **Damaged roof hole**: world centre `(2.1, 6.5, -0.9)` (right-rear slope), radii `(1.5, 1.15, 1.65)`;
  attic shade board at y 3.53 fills the attic; ridge caps skipped |z+0.9|<1.15; charred rafter ends
  around the hole; dangling eave plank at `(3.1, 4.05, 3.85)`; cupola tilted −7° about Z.
  Scorch centre `(2.1, 6.5, -0.9)` radius 2.5 strength 1.0.
- **Damaged wall breach**: right wall plane x = 4.0, opening z −0.38..0.78 (centre 0.55), y 1.24..2.58;
  low plaster stub z 0.28..0.78 y 1.22..1.55; upper plaster z −0.38..0.78 y 2.58..3.33; right stone
  base top course missing |z−0.55|<0.7; broken studs at (4.0, z −0.22) h 1.1 and (4.0, z 0.64) h 0.8;
  fallen plaster shards + plank + rubble outside `(4.35..4.7, 0.15..1.2)`, 7-stone rubble pile at
  `(4.65, 0.55)` rx 0.7 rz 0.85 with 3 tiles; tiles below the roof hole at `(3.35, -0.55)` rx 0.8
  rz 0.65. Scorch centre `(4.0, 1.75, 0.55)` radius 2.2 strength 0.9. Right-wall window at z 1.35
  loses its outer shutter (leaf lying at `(4.55, 0.1, 1.75)`). Porch post x 1.25 leans +5°.
- **Damaged tank leak**: tank (r 0.56, h 1.42) on 1.32 m stand at `(4.68, -1.25)`; tilted rotZ −31°,
  rotX 6°, front-right stand leg missing; burst feed-pipe stub from wall at `(4.2, 2.05, -1.15)`;
  broken pipe pieces on ground `(4.4..5.4, z -1.8..-0.4)`; wet dark patch `(4.55, 0.056, -0.70)`
  size 1.35 × 1.25; small rubble `(4.7, -0.65)`. Scorch epicentre `(4.68, 1.9, -1.25)`.
- **Destroyed surviving stubs**: back stone stub `topFn` 1.79 (x −4) → 1.24 (x ≥ 1.6) + plaster
  remnants to y 2.35 (x −4..−1.4), 1.72 (x −1.4..0.4), 1.48 (x 0.4..2.1); left stone stub 1.40 (z −3.5)
  → 0.55 (z ≥ 1.8) + plaster to 2.15 (z −3.5..−0.9) and 1.65 (z −0.9..0.9); right stone 0.82 (z −3.5)
  → 0.32 (z ≥ 0.2); front-right stone 0.7 (x 0.9) → 0.3 (x 3.4); front-left stone 0.74 (x −4) → 0.32
  (x −1.6). Charred back-left corner post + splinter to y 3.02 at `(−3.96, −3.48)` (max height);
  other corner/front posts snapped 0.6–1.35; porch posts snapped ~0.95–1.2 at ±1.25, z 4.62.
- **Collapsed roof planes** (tile up, 20–45°, charred undersides + rafters):

| plane | high edge (x,y,z) | low edge (x,z) | dir (dx,dz) | slope | len × wid | rests on |
| :--- | :--- | :--- | :--- | ---: | :--- | :--- |
| primary | (−2.75, 2.06, −2.55) | (−0.15, −0.74) | (0.82, 0.57) | 29.9° | 3.65 × 2.45 | back-left plaster/stone stub (~2.0) → rubble at low edge |
| secondary | (0.45, 1.16, 0.35) | (1.95, 1.71) | (0.74, 0.67) | 26.1° | 2.25 × 1.50 | rubble pile (0.55, 0.45) → main mound |
| tertiary | (2.95, 1.02, 0.75) | (3.42, 2.04) | (0.34, 0.94) | 32.1° | 1.62 × 1.15 | right-front rubble (3.05, 0.85) → breach rubble |

- **Destroyed rubble / ash**: main mound `(1.45, 1.25)` rx 2.65 rz 1.95 yMax 1.12 (26 stones, 12 tiles,
  ash); right/breach pile `(4.35, 0.55)` rx 1.1 rz 1.15; porch/front pile `(0.65, 4.1)` rx 1.7 rz 0.75;
  back-left `(−3.25, −2.35)` rx 1.0 rz 0.85; outer-left `(−4.7, 1.55)` rx 0.68 rz 1.25; interior back
  `(1.0, −2.2)` rx 1.3 rz 0.8; back outside `(0.3, −4.0)` rx 1.7 rz 0.75; plane supports `(0.55, 0.45)`,
  `(3.05, 0.85)`, low edge p1 `(−0.5, −0.19)`; floor box y 0.06 with 5 ash patches + 4 broken flags.
- **Toppled tank**: lying on its side at `(4.35, 0.54, 1.55)` (rotX −82°, rotZ 12°, length 1.42 along
  −Z/+Y), empty broken stand remains at `(4.68, −1.25)`; broken pipe runs on the ground
  `(3.9→5.6, z 1.0..2.5)`; fallen cupola box `(2.55, 0.35, 2.15)` + 2 cap boards `(2.1, 2.55)` /
  `(3.0, 1.85)`; fallen porch eave beam `(−2.2, 0.42, 3.2) → (1.8, 0.3, 4.35)`; 3 charred door leaves
  flat on the porch `(x −0.36..0.42, z 3.8..4.3)`; fallen back window? none.
- **Colliders**: standing 5 boxes — back `(0,1.75,−3.5) 8.4×3.5×0.5`, left `(−4,1.75,0) 0.5×3.5×7.4`,
  right `(4,1.75,0) 0.5×3.5×7.4`, front-left `(−2.45,1.75,3.5) 3.1×3.5×0.5`, front-right
  `(2.45,1.75,3.5) 3.1×3.5×0.5` (door gap x −0.9..0.9). Damaged: right wall split into two boxes
  (full above y 1.0 at the breach, low 1.0 m breach box `(4.0,0.5,0.55) 0.5×1.0×1.6`) + debris box
  `(4.55,0.85,0.5) 1.4×1.7×1.8` → 7 boxes. Under-construction: 7 boxes (back, left, right-half
  `(4.0,0.85,−1.95) 0.5×1.7×3.5`, front-left, front-right, scaffold `(2.55,2.2,4.65) 2.8×4.4×0.8`,
  timber stack `(−5.05,0.45,0.25) 1.1×0.9×2.8`). Destroyed: 5 blockers — main mound
  `(1.45,0.62,1.1) 4.8×1.25×3.2`, back-left stub `(−3.55,0.85,−2.4) 2.3×1.7×1.8`, right/breach rubble
  `(4.3,0.5,0.7) 2.2×1.0×2.6`, outer-left `(−4.5,0.35,1.4) 1.2×0.7×2.3`, porch pile
  `(0.6,0.35,4.05) 3.4×0.7×1.3`.

## Remaining weaknesses (Wave 2)

- `bathhouse` back wall is plain plaster (frame + one thin window only); porch posts moved to x ±1.25
  to sit between door frame and window shutters (tight but clean).
- Destroyed earth floor is a single flat box (rendered dusty mauve-grey under the blue ambient);
  bright copper tank reads orange-copper in full key light.

## `library` palette + collapse-story (Wave 2, optional third asset)

Palette: roofTile `#684a3b`, roofGrade `#4c392f`, roofTileDark `#2e221c`; timber
`#4c3a2c/#33261c/#6a513a/#5d554a`; stone `#8a8478/#797468/#979186/#827c71/#69645a`; plaster
`#ddd2ba`/`#c4b69c`; books `#8e3f32` (red), `#3e5a7c` (blue), `#4e6748` (green), `#b08a44` (ochre),
`#d8ccb0` (cream), `#7e3a2e` (cloth red); sign board `bookBlue` + cream open-book emblem.

Triangles (LOD0 / LOD1): under 7499 / 2941 · intact 14460 / 8358 · damaged 14577 / 8341 ·
destroyed 9233 / 1626.

Collapse story — `library` (world coords from pivot; +Z = front door/porch; pivot = ground centre of
the 7 × 6 m wall rectangle; walls x ±3.5, z ±3.0; ground floor 0.35..3.47, belt beam y 3.44, upper
floor 3.58..6.44, top plate 6.52, roof base 6.59, ridge 11.48, finial 12.22):

- **Door / porch**: doorway x −0.66..0.66 at z 3.0 (single kit door, frame top 2.90); steps at
  z 3.14 / 3.52 / 3.88; porch posts x ±1.45 at z 3.78 (y 0.32..6.39) on pads, porch eave beam at
  y 6.39 spanning x −2.05..2.05, tie beams back to the plate; book-emblem sign at (0, 3.09, 3.14);
  book crates at (−2.55, 3.5)/(−2.52, +0.69 high, 3.52) and (2.55, 3.48)/(2.56, +0.66 high, 3.5);
  bench at (−4.02, 0.55) with book stack; lantern (−1.45, 2.55, 3.91).
- **Damaged roof hole**: world centre `(1.85, 8.85, -0.75)` (right-rear roof slope), radii
  `(1.4, 1.1, 1.45)`; attic shade board y 6.65; ridge caps skipped |z+0.75|<1.15; charred rafter ends
  around hole; hanging eave plank at `(2.75, 4.05, 3.3)`. Scorch centre `(1.85, 8.85, -0.75)`
  radius 2.6 strength 1.0.
- **Damaged wall breach**: upper right wall plane x = 3.5, torn opening z 0.38..1.50 (centre 0.94),
  y 4.02..5.88; upper-right arched window (z 1.35) removed (frame/glass gone, hanging red book at
  (2.15, 3.95, 3.42)); broken studs at (3.5, z 0.42) h 1.0 and (3.5, z 1.46) h 0.72 from y 3.6;
  rubble pile (4.1, 0.95) rx 0.62 rz 0.78 with 2 tiles, 6 loose books + 2 plaster shards at
  x 3.75..4.5 / z 0.35..1.5; fallen roof tiles pile (3.4, −0.7) rx 0.75 rz 0.85 (4 tiles). Scorch
  centre `(3.5, 4.95, 0.92)` radius 2.3 strength 0.9. Right crate stack tipped (crates at (2.7, 0.31,
  3.55) and (2.35, 0.27, 4.05)), 10 loose books scattered (x 1.75..3.25, z 3.35..4.3); sign askew
  11°, right porch post leans 4.5°.
- **Destroyed surviving stubs**: stone topFn — back 1.8 (x −3.5) → 1.25 (x ≥ 1.6); left 1.45 (z −3) →
  0.5 (z ≥ 1.7); right 0.94 (z −3) → 0.32 (z ≥ 0.5); front-right 0.7 (x 0.85) → 0.28 (x 3.0);
  front-left 0.76 (x −3.6) → 0.3 (x −1.0). Ragged plaster remnants (strip boxes 0.42–0.46 wide,
  charred 0.78–0.88): back x −3.42..−0.15 top 1.52 → 2.57 + noise; left z −2.92..0.85 top 1.5 → 2.4;
  right (front face) x −3.42..−1.55 top 1.3 → 1.85; front-left z −2.92..−1.15 top 1.24 → 1.66.
  Charred back-left corner post + splinter to y 3.75 at `(-3.5, -3.0)` (max height); belt-beam stubs
  from the corner to (−0.85, 3.24, −3.0) and (−3.5, 3.2, −0.55); other corner/front posts snapped
  0.65–1.5; porch posts snapped 1.0–1.3 at ±1.45, z 3.78.
- **Collapsed roof planes** (tile up, 20–45°, charred undersides + rafters):

| plane | high edge (x,y,z) | low edge (x,z) | dir (dx,dz) | slope | len × wid | rests on |
| :--- | :--- | :--- | :--- | ---: | :--- | :--- |
| primary | (−2.55, 2.32, −2.45) | (−0.45, −0.87) | (0.80, 0.60) | 38.4° | 3.35 × 2.30 | back-left plaster/stone stub (~2.3) → rubble at low edge |
| secondary | (0.35, 1.16, 0.45) | (1.73, 1.77) | (0.72, 0.69) | 27.4° | 2.15 × 1.45 | rubble (0.5, 0.5) → main mound |
| tertiary | (2.55, 1.02, 0.85) | (2.98, 2.13) | (0.32, 0.95) | 32.5° | 1.60 × 1.15 | right-front rubble (2.6, 0.95) → breach/porch rubble |

- **Destroyed rubble / ash**: main mound `(1.35, 1.2)` rx 2.45 rz 1.9 yMax 1.12 (24 stones, 11 tiles,
  ash); right/breach `(3.65, 0.6)` rx 0.95 rz 1.1 (10 stones, 5 tiles); porch/front `(0.6, 4.0)`
  rx 1.7 rz 0.78 (9 stones, 4 tiles); back-left `(−2.9, −2.3)` rx 0.9 rz 0.8; outer-left `(−4.1, 1.55)`
  rx 0.68 rz 1.2; back outside `(0.3, −3.6)` rx 1.6 rz 0.75; plane supports `(0.5, 0.5)`, `(2.6, 0.95)`,
  low p1 `(−0.75, −0.37)`. Broken bookcase stub at `(−2.35, −2.55)` (charred frame y 1.26..2.9 with
  remaining books); 18 scattered books + 4 broken crate boards + 4 charred planks in the rubble;
  fallen sign board `(0.95, 0.09, 3.95)`; fallen porch beam `(−2.4, 0.42, 3.3) → (1.9, 0.3, 4.2)`;
  broken steps (top step kept at (0, 0.15, 3.14), mid step chunk at (−0.5, 0.11, 3.52)); floor box
  y 0.06 with 5 ash patches + 4 broken flags.
- **Colliders**: standing 7 — back `(0,3.3,−3) 7.4×6.6×0.5`, left `(−3.5,3.3,0) 0.5×6.6×6.4`, right
  `(3.5,3.3,0)`, front-left `(−2.14,3.3,3) 2.72×6.6×0.5`, front-right `(2.14,3.3,3)`, crate stacks
  `(−2.55,0.65,3.5) 0.75×1.3×0.75` and `(2.55,0.65,3.48) 0.72×1.3×0.72`. Under construction 7 — back,
  left, right-half `(3.5,0.85,−1.8) 0.5×1.7×2.8`, front-left, front-right, scaffold
  `(1.98,2.6,4.2) 2.6×5.2×0.8`, stack `(4.15,0.45,−0.6) 0.95×0.9×3.4`. Damaged 7 — back, left,
  right-upper `(3.5,3.3,−1.5) 0.5×6.6×3.0`, right-breach `(3.5,2.0,1.25) 0.5×4.0×1.6`, front-left,
  front-right, tipped crates `(2.55,0.4,3.6) 1.4×0.8×1.0`. Destroyed 5 — main mound
  `(1.35,0.62,1.1) 4.6×1.25×3.2`, back-left stub `(−3.0,0.95,−2.35) 2.2×1.9×1.8`, right/breach
  `(3.65,0.5,0.7) 2.1×1.0×2.5`, outer-left `(−4.1,0.35,1.4) 1.2×0.7×2.3`, porch pile
  `(0.6,0.35,4.0) 3.4×0.7×1.3`.
