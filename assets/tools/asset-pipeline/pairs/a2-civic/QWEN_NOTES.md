# QWEN_NOTES — a2-civic visual pass (DeepSeek V4.1 W1, round 1)

Visual takeover of `elder_hall`, `tavern`, `healer_hut` (all four states + LOD1, rendered and
inspected for the first time). Edits confined to shape/material steps: `lib_civic_parts.mjs`
(palette, `kitColor`, helpers) and the `build*` composition in the three builders. No layout
numbers, collider arrays, metadata/scene writers, budgets, validators or gltfpack flags changed.
Storehouse/refinery NOT touched (not built).

## Validation / contract

| Step | Result |
| :--- | :--- |
| `build_elder_hall.mjs`, `build_tavern.mjs`, `build_healer_hut.mjs` | all LOD0 ≤ budget (18000 / 18000 / 15000) |
| `validate_civic.mjs` | **426/426 checks PASS**, exit 0 |
| `verify-glb.mjs --profile vcol models/pairs/a2-civic/{elder_hall,tavern,healer_hut}` | **36/36 PASS** (24 deliverable LOD0/LOD1 + raw LOD1 intermediates) |
| `verify-png.mjs` | 24 state/LOD1 quads + 3 continuity strips PASS |
| renders | 24 PNGs under `pairs/a2-civic/renders/` + `*_continuity_strip.png` |

| asset | under | intact | damaged | destroyed | LOD1 (u/i/d/x) |
| :--- | ---: | ---: | ---: | ---: | :--- |
| elder_hall | 12421 | 17957 | 17788 | 9528 | 3342 / 4703 / 4626 / 1892 |
| tavern | 10602 | 17632 | 17709 | 9012 | 2944 / 5633 / 5437 / 1733 |
| healer_hut | 9015 | 14966 | 11819 | 7785 | 2392 / 3692 / 3183 / 1533 |

## What changed (visual)

### Shared (`lib_civic_parts.mjs`)
- **Palette language unified with a1-homes**: weathered red-brown roofs — `roofTile #6e4433`,
  `roofGrade #52332a`, `roofTileDark #31201a`; moss darkened/desaturated `#49513a` / `#585f42`;
  warm limewash plaster `plasterDirty #c6b391` / `plasterTint #e3d6b8`.
- **`kitColor()` rewritten**: roof tiles desaturated 0.8, pulled to palette, deepened (0.55),
  3-tone painterly mottle + ridge sun-bleach; green/teal tile streaks mapped to
  `roofGrade/roofTileDark` (never moss), yellow streaks to roofTile/grade. Plaster gets warm
  3-tone limewash mottle (damp crevices + worn highlights); timber gets grain/seam mottle;
  brick/uneven-brick gets 3-tone mottle. Roof orange is gone on all three buildings.
- **`buildRoofTrim()` moss**: muted graded patches (vs flat green blobs), tucked flatter, fewer
  segments on big roofs.
- **`addRubblePile()` rewritten**: angular graded stones only (large chunks → medium blocks →
  small chips; no round "popcorn" blobs), grey stone mid-tones + soot via `darken`, optional
  `grade` callback (destroyed passes `destroyedGrade(EPIC)` → soot at the same damage epicentres,
  ash flecks), optional `ash` scorched-earth polygon under the main mound (y = 0.014),
  tiles lifted off the ground plane (no z-fighting).
- **`addCollapsedRoof()` new** (shared): broken tiled roof slab leaning 20–45° from a high-edge
  contact point (surviving wall stub) down to a low edge resting on the rubble field; tile-side up
  in the weathered roof grade, charred underside/sides, jagged ragged cells, attached charred
  rafters + cross purlin; clamped ≥ 0.008 m above ground, never vertical, never floating.
- **`addKitClipped()` new**: clips kit wall panels geometrically along the *same* noise height
  fields (subdivided once) so destroyed wall stubs end in ragged broken tops, never full-height
  triangular sails.
- **`addFallenPlankDoor()` new**: lays a `addPlankDoor` leaf flat on the rubble (charred, skewed,
  slightly tilted) instead of standing vertically on edge.
- **`destroyedScorch()` / `destroyedGrade()` new**: destroyed-state soot/char/ash grading tied to
  each building's damaged-state scorch epicentres.
- **`addBelfry()` roof rebuilt**: 3-band stepped shingled pyramid with lap-shadow strips, eave
  overhang + dark soffit ring + 4 corner brackets (was 4 flat triangles); finial kept; LOD1 uses
  simple quads. (`elder_hall` intact 17957 / 18000.)
- **`addRoundKiln()` restyled**: flared base course + banded warm stone/clay courses, terracotta
  daubed dome with sooty crown, banded flue, arched mouth with warm ember bed + hot core,
  stone arch + keystone. (Hearth-ledge/keystone kept bevel-free for budget.)
- **`addHerbBundle()` / `addHerbBed()`**: bundles now two overlapping tapered leaf clusters + a
  dangling sprig + blossom instead of one blob; beds use deeper herb greens, taller foliage,
  sprig spikes on tall plants.

### `elder_hall`
- Destroyed fully reworked: clipped ragged wall stubs along the same height fields; two collapsed
  tiled roof planes (primary leaning from the surviving left wall stub top into the collapsed
  half, secondary resting on the main rubble mound) + propping rubble; graded sooty rubble with
  ash patch under the main mound; fallen door leaf flat on the threshold rubble; charred
  stubs/joists/boards/uprights/ridge kept; chimney stump remains the back-left landmark.
  Old sagging pack-roof slice (vertical sailor) deleted.
- Intact/damaged/under: new weathered roof grade, restyled moss, shingled belfry roof (was 4 flat
  tris), warm plaster/wood/stone grades. Existing double door/banners/shields/lantern/steps kept.

### `tavern`
- Destroyed reworked the same way: clipped stubs, two collapsed roof planes (primary from the
  surviving left wall, secondary on the mound), graded rubble + ash, flat fallen door, broken
  balcony beam + sunken broken chimney (5.84 m) retained as landmarks.
- Intact/damaged: balcony support posts shortened to `wallTop - 0.30` with corbel caps (no longer
  poke through the roof eave, ~0.15 m clearance); railing herb/flower trough added on the balcony
  front (fills the old "no flower box" weak point); awning calmed from 7 bold red stripes to 6
  muted clothDeep/aged-cream stripes so the busiest state reads less noisy; reclaimed roof grade.
- Under: roof grade + new moss style only (tris unchanged).

### `healer_hut`
- Destroyed reworked: clipped stubs, two collapsed roof planes (primary off the left wall,
  secondary on the mound), graded sooty rubble + ash patch, fallen green door flat in front,
  warm terracotta kiln still standing as the ruin landmark, broken chimney stump.
- Intact/damaged/under: kiln turned to face front-left (`rotY -38`, visible glowing mouth) and
  restyled (banded warm stone, terracotta dome, banded flue, ember glow, keystone); herb beds
  fuller with sprigs/flowers and deeper greens; hanging bundles fuller (2 clusters + sprig +
  blossom); warm limewash plaster/mossy stone/terracotta palette; reclaimed roof grade.
- Under: dry-stone kiln ring rotation unchanged; roof patch/grades updated.

## Collapse-story doc (pivot = ground centre of wall rectangle; +Z = door)

All three buildings keep a **back-left surviving corner**; collapse proceeds from the damaged-state
hole/breach toward the front/right rubble field. Colliders (frozen) already describe the mounds:
elder_hall main mound at (1.0, 0.8), tavern at (0.4, -1.4), healer_hut at (0.4, 0.3) + kiln box.

| asset | footprint / wallTop / ridgeTop | damaged hole (world x,y,z + radius) | damaged breach | destroyed surviving stubs | primary collapsed plane (high edge → low edge, slope / size) | secondary plane (high → low, slope / size) | chimney stump | fall zone / rubble / ash |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| elder_hall | 6×10 m, wall 3.47, ridge 8.16→ roof top 11.47 incl. belfry | right-rear roof, hole centre (2.7, 5.67, -1.3), scorch r 3.2 | right wall bays r1 (z=-2) + r2 (z=0), scorch (3.0, 1.4, -2.0) r 2.3 | left wall rear/front (WL(-4), WL(-2), WL(2)), back-left (WB(-2), WB(2)), front door jambs (WF(-2), WF(0)) | high (-2.90, 1.95, -2.60) on left-wall stub → low (-0.36, 0.24, -1.68); 32° · 3.20 × 2.40 m | high (0.55, 1.05, 0.55) → low (2.00, 0.17, 1.94); 24° · 2.20 × 1.70 m | (-2.10, -2.50), ruined top 4.49 m | main mound (1.5, 1.6) rx 1.75 rz 3.2 (ash patch + 14 tiles), piles at (-1.6,-2.6), (3.9,-2.6), (1.9,-4.3), (0.2,5.65); fallen door flat at (-0.35, 0.17, 5.52) yaw 78° |
| tavern | 4×8 m, 2 storeys, wall 6.59, ridge 10.30 | upper right-rear roof, hole centre (1.6, 8.29, -2.2), scorch r 3.0 | back-right ground b1 (x≈1, z=-4) + upper back-right ub1 + right upper ur2 (z=1), scorch (0.6, 1.3, -4.0) r 2.4 and (2.2, 5.2, 1.2) r 1.8 | left wall rear (WL(-3)) + left mid (WL(-1)) + upper left rear fragment (WL(-3, up)), front-left bay (WF(-1)), right rear (WR(-3)), back right (WB(1)) | high (-1.90, 1.50, -3.00) on left-wall stub → low (0.40, 0.24, -2.03); 27° · 2.80 × 2.00 m | high (0.35, 1.05, -0.30) → low (1.16, 0.17, 1.30); 26° · 2.00 × 1.50 m | (-1.10, -2.30), broken shaft top 5.84 m | main mound (0.85, -1.0) rx 1.3 rz 2.6 (ash + 12 tiles), piles at (-1.25,-2.3), (0.4,-4.65), (0.9,4.75), (2.85,1.4); broken balcony beam front at z≈4.3; fallen door flat at (0.75, 0.17, 4.50) yaw 84° |
| healer_hut | 4×4 m, wall 3.42, ridge 7.15, kiln at (-2.92,-0.55) r0.70 | right-front roof, hole centre (1.6, 5.42, 0.9), scorch r 2.7 | right-front bay r1 (z=1), scorch (2.1, 1.4, 1.2) r 1.9 | front-left bay (WF(-1)), front door bay left (WF(1)), left wall bays (WL(-1), WL(1)), back-left (WB(-1)) + standing kiln | high (-1.90, 1.80, -1.50) on left-wall stub → low (-0.24, 0.22, -0.80); 41° · 2.40 × 1.70 m | high (0.60, 1.02, 0.30) → low (1.48, 0.17, 1.48); 30° · 1.70 × 1.30 m | (-1.15, -0.85), broken shaft top 4.93 m | main mound (0.7, 0.35) rx 1.35 rz 1.45 (ash + 11 tiles), piles at (-1.15,-1.0), (1.9,-1.7), (0.8,2.55); kiln dome + flue survive at left; fallen green door flat at (0.55, 0.17, 2.42) yaw 82° |

Notes for the later runtime transition pass: every collapsed plane has charred rafters + a cross
purlin under it and propping rubble piles at its high/low edges; the primary plane's high edge is
placed on the surviving wall-stub line (x = -halfW + 0.10 for all three) so it can be swapped in
over the damaged hole at the same collapse vector (down-slope directions: elder 0.94/0.34,
tavern 0.92/0.39, healer 0.92/0.39; secondary ~ (0.7,0.7) / (0.45,0.89) / (0.6,0.8)).

## Continuity audit (under_construction → intact → damaged → destroyed) — PASS

Side-by-side strips `renders/<id>_continuity_strip.png` (4 quads L→R, 2560×400) opened and checked:

| asset | verdict | evidence |
| :--- | :--- | :--- |
| elder_hall | **PASS** | same 6×10 footprint + 0.35 floor pivot; bell-cote/ridge/door centre x=0 fixed; under scaffold → walls/roof → right-rear hole + right bays r1/r2 breach + left leaf hanging → left/back-left stubs survive, 2 tiled planes fall front-right, chimney stump at (-2.1,-2.5), flat fallen leaf in front; scorch epicentres shared. |
| tavern | **PASS** | same 4×8 two-storey shell; balcony/awning/sign fixed on front/right; under framing → intact → upper right-rear hole + back-right/right-upper breaches + door ajar 56° → left/rear stubs + upper-left fragment survive, slabs fall front-right onto mound, chimney snapped at 5.84 m, flat door at threshold; sign gone in damaged/destroyed (torn bracket stub survives in damaged). |
| healer_hut | **PASS** | same 4×4 cottage + kiln at left; kiln ring in under → full warm kiln in intact/damaged/destroyed; herb beds shrink from 2 beds (under frames → intact → damaged right bed wrecked → destroyed frames gone); hole right-front + bay z=1 breach → front-left/back-left stubs survive, 2 planes fall toward front-right; green door flat in front in destroyed. |

## Render inspection (all 24 PNGs opened; PASS/FAIL)

| asset | under | intact | damaged | destroyed | LOD1 (4) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| elder_hall | PASS — framing/scaffold/roof skeleton, darker tile patch | PASS — weathered red-brown roof, stepped shingle bell-cote, warm limewash, no orange | PASS — ragged right-rear roof hole, charred rafters, right wall breach, ajar leaf, belfry survives | PASS — no sails; clipped ragged stubs, 2 leaning tiled planes + rafters, graded sooty rubble + ash, flat fallen door, chimney stump | PASS — clean silhouettes, belfry pyramid, dark roof slab |
| tavern | PASS — 2-storey framing/scaffold | PASS — balanced awning stripes, posts stop under eave, railing planter, weathered roof | PASS — upper rear-right hole + back/right breaches, sign bracket stub, balcony/awning survive | PASS — no sails; leaning tile planes, graded rubble + ash, broken chimney, flat fallen door | PASS — silhouette + trim read at 45 m |
| healer_hut | PASS — framing + kiln ring + herb frames | PASS — warm terracotta kiln visible left, spiky fuller herb beds, leafy hanging bundles, weathered roof, warm plaster | PASS — right-front hole/breach, hanging green door, kiln/bed survive, graded spill | PASS — no sails; leaning tile planes, kiln dome landmark, graded rubble + ash, flat green door | PASS — kiln/silhouette read at 45 m |

## Remaining weaknesses (budget / frozen-scope limited)

- **LOD1 roofs** are the existing plain dark-brown `addLodRoof` slabs (no tile bands) — silhouette
  and colour language correct at 45 m, but flat compared with LOD0. `gltfpack` colour averaging can
  lighten them slightly.
- **Healer hut kiln collider**: intact colliders array is sliced to 5 entries in the builder, so
  the kiln has no dedicated collider box in the intact state (damaged/destroyed include it).
  Collider arrays are frozen by scope — flagged for gameplay/transition pass.
- **Budgets are tight on intact/damaged**: elder_hall intact 17957/18000 (43 tris), tavern intact
  17632/damaged 17709, healer_hut intact 14966/15000 (34 tris) — no further geometry adds without
  removing something.
- **Destroyed wall stubs** are still broad plaster/stone panels from some angles (height fields
  frozen; clipping only removes full-height triangular sails).
- **Elder hall gable rosette / banners / shields** are still flat painted relief panels at close
  range; tavern sign emblem is simple relief work; destroyed chimney stumps are tall smooth shafts.
- **Tavern destroyed** chimney stump (5.84 m) dominates the ruin silhouette; acceptable landmark
  but slightly tall relative to the surviving stubs (~1.5–2.4 m).
