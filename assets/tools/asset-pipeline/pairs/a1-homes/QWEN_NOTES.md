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
- **Destroyed remnant (was FATAL floating sail on all 6)**: cut to a torn LOWER-slope section
  (`c[1] < ridgeRise*0.6`), anchored low (`floorY+0.5`) with 22° sag / 14° lean so it rests on
  the stubs/rubble; +2 charred purlins propping the torn edge + a rubble pile at its base.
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

Logged per building in log.md after side-by-side + LOD1 inspection.

## Remaining weak spots (budget-limited)

- Townhouse upper floor not truly jettied (flush walls + belt brackets) — structural, out of scope.
- Banners/shop sign still simple painted boards (silhouette reads; close-up bland).
- Big-house intact headroom tight (farmhouse 60, gabled 115, timber 131 tris) — no further adds.
