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
