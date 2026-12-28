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

---

# Storehouse (deferred Wave 1 asset) — built and passed (DeepSeek V4.1 W1)

New builder `build_storehouse.mjs` (template: `build_elder_hall.mjs`); shared lib helpers untouched in
this round (`addQuoins` and `addNoticeBoard` were exercised for the first time and worked as written:
addQuoins = 3 alternating long/short courses per corner at y0=0.36; addNoticeBoard = rotY 90 on the
right wall with shingle cap + pinned parchment sheets). Palette/roof/sky language is identical to
elder_hall/tavern/healer_hut (weathered red-brown roof, warm limewash/stone, muted moss).

## Layout / signature
- 6 x 8 m walls (3 x 4 bays of 2 m: front/back x = -2,0,2; sides z = -3,-1,1,3), floorY 0.35,
  wallTop 3.47, `Roof_RoundTiles_6x8` (ridge 8.36) + `Roof_Front_Brick6` front/back gables,
  roof overhang x +-4.12 / z +-4.85. Pivot = ground centre of the wall rectangle, door on +Z.
- Walls: all stone-brick (`UnevenBrick_Straight` / `Window_Thin_Round`) with centre front bay
  `Plaster_Door_Round`; side windows are framed glazed panes with iron bars; loft window on the
  front gable is a small barred opening in a stone sill/lintel frame.
- Signature double doors: two 0.92 x 2.3 m plank leaves (`planks: 5, strapRows: 2, studs: false`,
  iron ring pulls) hinged at x = -+0.92 with pack `DoorFrame_Round_WoodDark`, flanked by 5-course
  ashlar jamb stacks, heavy stone lintel (3.22 m) with warm keystone + iron strap plates, and a
  2-tier stone threshold slab; clearance x -0.9..0.9, height 2.3.
- Corner quoin buttresses (3 alternating courses at all 4 corners, y 0.36..~1.74), coarse 2-course
  plinth (`stoneMin 1.95, stoneMax 2.75`, door skip), 4 corner posts + belt beams + 8 braces.
- Roof trim: bargeboards, finials, ridge caps, 4 muted moss patches.
- Hoist beam + rope hook on the front gable: beam at y = wallTop+2.55 = 6.02 projecting to z = 5.62,
  knee brace, iron pulley collar, rope down to a J-hook with a hanging grain sack (centre y~3.42,
  z~5.46); damaged = snapped rope (no sack), destroyed = fallen hoist beam + rope on the front rubble.
- Clutter: 5 grain sacks (4 stacked/grouped + 1 loose) left of the door, pack `Prop_Crate` on the
  left wall, barrel right of the door, lantern right of the door, `keys` hanging sign on the front
  right wall (x 2.32, y 2.85), `addNoticeBoard` on the right side wall (x 3.38, z 2.55, rotY 90).
- No chimney (differentiates silhouette from elder_hall/tavern/healer_hut); roof + front hoist
  beam/finials carry the 60 m read.

## Validation / contract / renders

| check | result |
| :--- | :--- |
| `build_storehouse.mjs` | all 4 states <= 15000, LOD1 < 62% of LOD0 |
| `validate_civic.mjs` | **PASS storehouse 142/142**, summary assets=4 checks=568 passed=568 failed=0 |
| `verify-glb.mjs --profile vcol storehouse` | **8/8 PASS** |
| `verify-png.mjs` | 8 quads + 1 continuity strip VALID |

| state | LOD0 tris | LOD1 tris | LOD1 % | height | colliders |
| :--- | ---: | ---: | ---: | ---: | ---: |
| under_construction | 10100 | 2722 | 27% | 8.36 | 6 |
| intact | 14755 | 3713 | 25% | 9.06 | 6 |
| damaged | 14804 | 3927 | 27% | 9.06 | 7 |
| destroyed | 9510 | 1776 | 19% | 3.30 | 5 |

Renders (all inspected PASS): `renders/storehouse_{under_construction,intact,damaged,destroyed}[_lod1]_quad.png`
+ `renders/storehouse_continuity_strip.png` (4 states L->R).
Verdicts: under PASS (plinth/joists/back 3 bays + left bay/framing/roof skeleton + back-left tiled
patch/scaffold/stacks); intact PASS (weathered red-brown roof, flagged stone walls, quoins, double
doors + stone jambs/lintel/threshold, hanging hoist sack, keys sign, notice board, sacks/crate/barrel
all read cleanly, no orange); damaged PASS (enlarged ragged back-left roof hole with dark attic
shade + charred rafters, right wall bay r1 breached with low clipped stub + splinters + leaning
beam, left door leaf ajar 55 deg, back-left quoins broken to 2 courses, snapped hoist rope, graded
breach/roof spill); destroyed PASS (no vertical sails: clipped ragged stubs with front-left corner
surviving, 3 leaning tiled roof planes with charred undersides + attached rafters/purlins on
rubble, broken quoin stacks + 5 fallen blocks, graded sooty angular rubble with ash patch, fallen
ridge/rafters, fallen hoist beam + rope, both doors flat charred in front of the threshold).
Continuity audit: **PASS** (same 6x8 footprint/pivot and door bay; under -> intact -> damaged ->
destroyed escalation; damaged hole/breach epicentres reused for destroyed soot; surviving front-left
corner consistent with collapse falling toward the back-left hole / right breach).

## Storehouse collapse-story (runtime transition input; pivot = ground centre of wall rect; +Z = door)

- Footprint: wall centre planes x = -3..+3, z = -4..+4 (6 x 8 m); roof overhang x -4.12..4.12,
  z -4.85..4.85; intact bounds x -4.34..4.12, z -4.9..5.69, height 9.06 (finials), healthy ground
  line y = 0. Door/hoist axis: x = 0 on the +Z front (double door z = 4.0, hoist beam above at
  y = 6.02 projecting to z = 5.62; there is no apse - rear (-Z) has only the centred thin window).
- Damaged:
  - roof hole: ragged ellipse over the back-left roof, centre (-1.70, wallTop+2.20 = 5.67, -2.20),
    nominal half-extents rx 1.40 m, rz 1.57 m (filter rx^2/3.15 + rz^2/4.0 > 0.62 + noise), dark
    attic shade (#15100d) under x -2.9..0.4, z -3.9..-0.5; scorch centre (-1.70, 5.67, -2.20) r 3.1.
  - wall breach: right (+X) face x = +3.0, ground bay r1 = z -2..0 (centre z = -1.0), level 0,
    ragged low stub height 0.95 +- 0.18 m above floorY (1.3 m nominal above ground); breach centre
    (3.0, 1.4, -1.0); scorch centre (3.0, 1.4, -1.0) r 2.2; leaning beam out to (4.62, 0.28, -0.95).
  - door: left leaf open 55 deg, right leaf shut; hoist rope snapped (ends y~5.47); quoins back-left
    reduced to 2 courses, right-front 3 courses; 2 sacks + barrel + notice board survive; signs/lantern.
  - damaged spill: breach rubble (3.55, -1.0) rx 0.92 rz 1.35; roof spill left of wall (-2.45, -2.35).
- Destroyed:
  - surviving corner: **front-left** (-3, +4): front-left bay f0 (h up to ~3.2 m), left front bay
    l3 (z 1..3, h up to ~2.9 m), left mid l2 (h ~1.0-1.6 m), left rear l1 low, front door bay
    remnant f1 ragged ~1.0-1.7 m, low stubs at f2/b0/b2/r2/r3 (0.7-1.2 m); front-left quoin stack 4
    courses, back-left 2, front-right 2, back-right 1 + 5 fallen quoin blocks on rubble.
  - collapsed roof planes (tile-side up, charred underside, 2-3 charred rafters + purlin each):
    * primary: high (-2.90, 1.85, 1.20) on the surviving left/front stub -> low (-0.54, 0.24, -0.44);
      slope 29 deg, 3.30 x 2.30 m, down-slope dir (0.82, -0.57).
    * secondary: high (-0.75, 1.05, -1.15) -> low (0.43, 0.17, -2.64); slope 25 deg, 2.10 x 1.60 m,
      dir (0.62, -0.78) on the main mound.
    * tertiary (breach side): high (2.35, 0.92, -1.35) -> low (3.20, 0.16, -0.38); slope 30 deg,
      1.50 x 1.15 m, dir (0.66, 0.75) on the right spill.
  - roof fall zone / rubble: main mound (-0.65, -1.85) rx 2.0 rz 2.05 with ash patch (y 0.014);
    support piles under planes at (-0.75, -1.15), primary low (-0.54, -0.44), secondary low
    (0.43, -2.64), tertiary low (3.20, -0.38); breach pile (3.30, -1.00); back pile (-0.40, -4.35);
    front pile (0.35, 4.70); exterior left pile (-3.65, -0.90); tiles scattered around each.
  - timbers: charred uprights at (-3.0, 4.0) h 2.35, (-3.0, 1.0) h 2.6, (2.8, 3.7) h 1.2; fallen
    ridge (-2.35, 0.52, 2.90) -> (1.75, 1.95, -1.20); fallen hoist beam (0.90, 0.34, 2.40) ->
    (2.35, 0.62, 4.95) with pulley collar + rope; charred joists at z -2.2/-0.8/0.8, floor boards
    near front-left; iron bracket stub at (2.42, 2.55, 4.08).
  - fallen double doors (flat, charred): leaf A centre (-0.55, 0.17, 4.66) yaw 79 deg; leaf B centre
    (0.62, 0.17, 4.88) yaw 101 deg (both 0.92 x 2.30 m, 5 planks, 2 strap rows); threshold slab
    remains at (0.1, 0.13, 4.42).
  - debris extra: 2 tipped charred grain sacks at (-2.62, 4.55) and (-2.15, 4.90); 3 broken barrel
    staves front-right (~2.2..3.0, 4.5..5.2).
- Colliders: intact 5 walls + sack-stack blocker (6); damaged back/left/front walls + 2 right-wall
  segments around the breach + breach spill (7); destroyed main mound/collapsed roof, front-left
  surviving stubs/corner, right breach rubble, back rubble, front rubble/fallen doors (5).
- Under-construction: full plinth + threshold; floor frame + joists + back-third boards; 4 posts;
  back 3 bays + left rear bay laid; stud framing + top plates + mid rail + 4 braces; roof skeleton
  (ridge, 10 rafter pairs, purlins, battens, 2 trusses, back-left tiled patch ~z<-1.7/x<0.2);
  front-right scaffold (2 lifts) + ladder; timber stack left, 2 block stacks right, rubble, mortar
  tub, trestle. Colliders 6.

## Storehouse remaining weaknesses
- LOD1 roof is the plain dark-brown `addLodRoof` slab (flat vs LOD0 tile bands); gable kit remains
  full-detail in LOD1 (existing shared behaviour), so LOD1 is ~25% of LOD0.
- Intact headroom 245 tris, damaged 196 tris — no further adds without removals.
- Rope/hook geometry is simple bevelled boxes; hanging sack is a facetted blob (reads at distance).
- Destroyed height drops to 3.30 m (no chimney landmark) — intentional lower, wider ruin silhouette;
  front-left stub + primary plane carry the read.
- Stone-barred side windows use simple frame panes + 3 iron bars; notice board is only on the right
  wall (edge-on from front).
