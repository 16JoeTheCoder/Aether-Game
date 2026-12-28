# QWEN_NOTES — Pair B (Work) Wave 1 visual finish (b2-work-b)

Qwen partial pass (`8fbe20f`) finished by DeepSeek V4.1 Flash (W2). Shape/material steps only;
LAYOUT, colliders, LOD logic, `writeAsset` metadata/tscn writers, validator thresholds and gltfpack
flags untouched. Shared palette / kit grading / cloth / rubble / fallen-roof / masonry-stub helpers
live in `lib_work.mjs`.

## Verdicts (all 24 renders opened and inspected: 12 states LOD0 + 12 states LOD1)

| Asset | under_construction | intact | damaged | destroyed | LOD1 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| workshop | PASS | PASS | PASS | PASS | PASS |
| market_stalls | PASS | PASS | PASS | PASS | PASS |
| granary | PASS | PASS | PASS | PASS | PASS |

Validator: `validate_b.mjs` **445 / 445 PASS** (exit 0). `verify-glb --profile vcol`: 24 / 24 GLBs
PASS. `verify-png.mjs`: 24 / 24 PNGs VALID. Renders are in `renders/` (24 files:
`<asset>_<state>_quad.png` + `<asset>_<state>_lod1_quad.png`).

## What changed (shape/material only)

**lib_work.mjs (shared):**
- Palette: roof tiles → weathered dark red-brown `#5f4134 / #33221b`; moss → desaturated `#56604c`.
  `makeKitColor` tile grade mixes 0.90 toward the ramp + stone-grey (kills the pale orange / green-blue
  streaks), plaster grade ages toward warm-grey + damp base.
- `addPlinth`: optional `blockW` (wider ashlar blocks); two offset courses with core mortar.
- `addClothAwning`: fold wave amplitude / count, valley shading (was unused by callers), stronger
  drape; `addBanner`: 3-column folded drape with pinned top → rippling hem, valley shading, ragged
  bottom jitter, emblem offset follows the fold.
- `addRubblePile`: graded sooty rubble — mid/dark stone base, 26% charred chunks, size-correlated
  tone, small-chip bias (size^1.45), darker edge-highlighted blocks, soot-dark tiles/wood.
- `addFallenRoofPanel`: optional `rotY`; kit roof chunk filtered to one slope, auto-grounded on the
  rubble (no vertical sail), wood trim dropped, char gradient; LOD1 slab via `lodSlab`.
- `addMasonryStub`: optional `tone: 'brick'` (warm eroded brick palette, jittered joints, top cap
  blocks, fallen loose bricks) + depth/blockH options; still supports stone tone default.
- `addRoofSlabLod`: fixed `axis:'z'` slab tilt sign (was inverted → V "wings" on granary LOD1) and
  gable wedge is skipped when `gableCol` is null; builders now always pass a roof slab for
  `roofLod: true` (intact/damaged workshop + granary previously had NO roof in LOD1).

**build_workshop.mjs:**
- Plinth → 2-course bevelled ashlar (wider blocks) in all 4 states; removed duplicated plinth in
  damaged/UC (`buildShell` now takes `plinth:false` there) −~1750 hidden tris.
- Added applied half-timbering on both end gables (`gableTrim`: tie beam, king post, raking braces,
  collar, louvred vent recess; damaged version charred, no vent) to break the flat cream kit gable.
- Awning: deeper sag + 5-fold wave + valley shading (`nDeep:4`); destroyed cloth scraps folded.
- Moss cushions flattened/desaturated, sunk to roof surface.
- Destroyed: removed the floating mid-air kit roof quadrant + filtered wall half-quads. Replaced with
  grounded brick masonry stubs (`addMasonryStub`), 2 near-horizontal fallen roof panels
  (`addFallenRoofPanel`, rotY 90, charred, auto-grounded), grounded rafters, fallen sign lying flat
  (`buildSign({fallen:true})`), darker graded rubble.
- Fixed LOD1: full roof slab now emitted; gable wedge boxes removed (kit gable already drawn).

**build_market_stalls.mjs:**
- Awning: 12×4 cells with 2-fold wave, deeper sag, valley shading (all stalls + UC half awning);
  UC sawhorse cloth folded.
- Hanging banners: new folded 3-column drape (clothier intact/damaged + destroyed draped banners).
- Destroyed rags: lifted to y 0.155–0.21 clear of the ash mound (no z-fight), 2-fold drape + crumpled
  darker fold-over flap on each + rolled hem tube; darker shade.
- UC strengthened: pad stones under stall 0 posts, diagonal brace across stall 1 back posts,
  half-built counter frame trestle; keeps the row readable as a construction site.
- Shared darker graded rubble applied to damaged/destroyed.

**build_granary.mjs:**
- Piers → authored 2-course split ashlar (lower course split along X, upper along Z over a dark
  mortar core) + wider bevelled cap + stone tone variation (8 piers × 5 bevelled blocks).
- Cupola: flat 4-face pyramid replaced by an 8-sided curved bell/ogee cupola (lathe profile, 6
  rings, alternating tile facet tones, eave board, iron finial); UC keeps the open timber frame.
- Roof grading: darker weathered roof rectangle; flat desaturated moss patches.
- Damaged: fixed `buildRoof` filter wiring (`roofFilter` was stored on the placement object and
  never passed to `K`), so the front-right (−? see story) roof hole + 4 charred rafters are actually
  cut now. Door open, right-front bay breach, broken stairs, grain spill, rubble.
- Destroyed: removed floating mid-air roof quadrant + floating wall panels. Grounded brick masonry
  stubs (L back-left + left + right-rear footing), 2 near-horizontal fallen roof panels
  (auto-grounded, charred), grounded ridge + rafters, toppled cupola louvres/finial, fallen sheaf
  board on rubble, darker graded rubble. Piers keep 2-course ashlar.
- Budget funded by removing hidden interior deck planks (edge planks remain) and two under-floor
  barrels hidden behind the deck/piers.
- LOD1: full/partial roof slab emitted correctly; cupola/bell remains in LOD1 silhouette.

## Final numbers (LOD0 / LOD1 tris, budget 15000, validator PASS)

| Asset | State | LOD0 | LOD1 | Colliders | Height | Bounds XZ |
| :--- | :--- | ---: | ---: | ---: | ---: | :--- |
| workshop | under_construction | 10788 | 2764 | 6 | 7.06 | x -4.00..4.40, z -2.76..3.59 |
| workshop | intact | 14919 | 4101 | 6 | 8.05 | x -4.42..4.16, z -2.76..4.30 |
| workshop | damaged | 13835 | 3867 | 6 | 7.62 | x -4.42..4.50, z -2.76..4.30 |
| workshop | destroyed | 8975 | 1715 | 4 | 2.91 | x -4.20..3.64, z -3.12..4.49 |
| market_stalls | under_construction | 4594 | 1268 | 4 | 2.96 | x -4.74..4.74, z -1.09..1.81 |
| market_stalls | intact | 11612 | 2414 | 6 | 2.96 | x -5.23..5.06, z -1.09..1.47 |
| market_stalls | damaged | 12520 | 2492 | 6 | 2.96 | x -5.23..5.06, z -1.11..1.70 |
| market_stalls | destroyed | 5866 | 1522 | 4 | 1.85 | x -5.15..5.02, z -1.35..1.90 |
| granary | under_construction | 10534 | 2976 | 6 | 8.80 | x -3.07..3.69, z -2.94..2.72 |
| granary | intact | 14743 | 4013 | 7 | 9.08 | x -2.92..3.28, z -2.79..4.31 |
| granary | damaged | 14483 | 3939 | 6 | 9.08 | x -2.77..3.65, z -2.79..4.32 |
| granary | destroyed | 10105 | 1962 | 4 | 2.15 | x -2.77..3.79, z -2.90..3.76 |

## State continuity audit

All four states of each asset keep the same pivot (ground centre), same wall/bay planes and same
operator story; swap-in-place overlap >60% XZ, centre shift <0.45 m, footprint declared matches
intact bounds within ±15%.

- **workshop:** UC → intact: plinth + floor + 2 built wall bays + stud bays → full walls; roof
  skeleton + half tile patch (right half) → full roof; front-right scaffold/ladder removed; workbench
  frame + 2 top planks → full bench + tool wall; chimney cap + platform → full stack + pots.
  Intact → damaged: roof hole stays in the +X half (world x ≈ +0.1..+3.3, z ≈ −1.25..+1.6, above
  y≈4.4) carried into the destroyed fallen roof panels (same tile grade); right low side wall (x=+3,
  z 0.2..1.8) smashed to stubs (damaged) → gone (destroyed, only charred post stub at x=+3,z≈+2);
  front-right awning third torn (damaged) → awning rail + torn cloth on the ground (destroyed);
  broken workbench right end → collapsed trestle + fallen top boards (destroyed); sign askew →
  sign lying flat at same front-right position (2.15, z 3.72).
- **market_stalls:** same three stall frames at x = −3.15 / 0 / +3.15, same counter line z ≈ 0.3
  and customer side +Z in every state. UC partial stall 0 frame/awning + stall 1 back beam + stall 2
  pads/timber stack → intact 3 dressed stalls (green/clothier-red/baker-blue identities preserved)
  → damaged: stall 0 awning right torn + leaning front posts + broken counter; stall 1 awning centre
  hole + dropped/ragged hanging cloths (same cloth colours) + collapsed table; stall 2 baker awning
  front-right corner fallen + leaning posts; goods on the ground → destroyed: post stubs at the same
  4×3 post coordinates, collapsed counter slabs at each stall centre, rags in the original stripe
  sets + dropped banner colours, cloth rolls, produce/bread heaps, ash + rubble.
- **granary:** raised floor on the 8 pier positions in every state (UC 8 piers, intact 8, damaged 7
  with right-front skipped, destroyed 5 standing + 2 toppled on the same grid). UC → intact: half
  deck → full deck; 3 wall panels → 8; roof skeleton + back-left tile patch → full roof; cupola
  frame → bell cupola. Intact → damaged: front-right roof hole cut from the same roof geometry + 4
  charred rafters, right-front wall bay breached (x=+2,z=+1), front-left window bay ragged top,
  back-right wall ragged, door open 62°, stairs broken, grain spill at front. Destroyed: the roof
  hole region becomes the two fallen roof panels on the rubble; grounded brick stubs sit at the
  back-left/left/right-rear wall lines; burst sacks/grain heaps at the same front stock corners;
  sheaf board fallen at the front door side; cupola louvres + finial on the front-right rubble.

## Collapse story (for the runtime transition VFX pass) — metres from pivot

### WORKSHOP — pivot ground centre; walls x ±3.0, z ±2.0; open front +Z; floor y 0.30; wallTop 3.42;
ridge 7.14; plinth x ±3.25, z ±2.25 (2 courses 0.15).
- **Chimney / fire origin:** kit chimney at (x −2.05, z −1.15), top ≈ 8.05 (pots to 8.05).
  Damaged scorch centred near front-left roof hole; destroyed char whole shell + interior.
- **Intact:** awning z 2.08..3.65 (back y 3.20 → front y 2.56), front valance z 3.67; hanging sign
  (2.15, 2.56, 3.68); roof hole source region when damaged: upper +X roof half x ≈ 0.1..3.3,
  z ≈ −1.25..+1.6, y > 4.4; rafters around (x −1.55..+0.93, ridge → z +1.55); workbench back wall
  z −1.24; grindstone (−3.95, 1.05); log pile x 3.5..3.95, z −1.55..0.35; chopping block (3.85,1.1);
  barrel (3.45,2.35); bucket (2.85,2.55); crates (−3.55,2.2); sack (−2.55,2.55); bale (−4.05,−0.6).
- **Damaged:** roof hole chars/ragged at x ≈ +0.1..3.3, z ≈ −1.25..1.6; 5 charred rafters + 1
  purlin above; right low wall (x=+3, z 0.2..1.8) smashed to 3 rows of jagged plank stubs + fallen
  boards at (3.25,0.12,1.0); right awning third torn (u > 0.6) + broken right strut; sign tilted
  24° at same spot; workbench right end snapped (legs missing x>1, fallen plank at (1.35,0.42,−0.74));
  toppled items: broken barrel (1.9,−0.2), crates (2.3,0.5,0.7)/(2.1,0,1.35), grindstone tilt 8°;
  scattered logs near x 3.6..4.0, z −1.4..−0.2; ash on floor (2.2,−0.9) rx0.9 rz0.8; roof-tile
  debris on floor at (−0.6,0.9) rx0.85 rz0.7 (y0 0.30).
- **Destroyed:** plinth with gaps (survive back/left more than front/right); charred post stubs:
  (−3, 1.9) h1.9 lean, (−3, −2) h2.6, (3, −2) h2.2, (3, 2) h0.85, (−1.02, 2) h1.2; grounded brick
  masonry stubs: back-left (−1.55, −1.84) w2.35 h1.95, left (−2.84, −0.95) rot90 w1.95 h1.55,
  right-rear (2.45, −1.84) w1.45 h1.6 (all from plinth top y0=0.30, ragged); fallen roof panels
  near-horizontal: main back-left slope over x ≈ −2.8..+2.4, z ≈ −2.8..+2.2, y 0.62..1.0; smaller
  right-front chunk x ≈ 1.2..3.2, z ≈ −1.9..2.2, y 0.30..0.6; ridge beam from (−2.95,0.42,2.05) to
  (2.55,1.08,−1.15); rafters at (−2.2,1.06,−1.6)→(0.7,1.28,−0.35), (0.5,0.34,1.6)→(2.65,0.82,0.35),
  (−1.7,0.96,−1.85)→(−0.3,1.24,−0.55); workbench ruin at x −1.3..0.65, z −1.3..−0.55 (top boards
  at (−0.6,0.42,−0.75) and (0.5,0.2,0.1)); fallen awning rail (−2.4,0.16,3.15)→(1.2,0.42,2.4);
  cloth scrap field x −2.5..−0.9, z 1.6..3.25 y≈0.16..0.34; valance strip x 0.3..2.6, z 2.55;
  fallen sign lying flat around (2.15, 0.24, 3.72) rotZ 38 + charred plank (2.05,0.12,4.15);
  toppled grindstone (−3.7,1.15); broken barrel (3.3,2.3); ash (0.4,0.5) rx2.2 rz1.9 h0.14; rubble
  ellipses (1.5,0.7) rx1.7 rz1.8 yMax0.9, (−1.6,0.9) rx1.2 rz1.4, (2.9,−1.5) rx0.9 rz1.2.
- **Swap points:** UC→intact front scaffold/ladder + material stacks vanish; intact→damaged hole/
  awning tear; damaged→destroyed remaining bare roof skeleton + upper wall panels collapse into the
  two ground roof panels and brick stubs. Debris/dust masks best at (1.5, 0.7) (main rubble) and
  (1.7, 5.0, 0.0) (roof hole).

### MARKET_STALLS — pivot ground centre of row; stalls at x = −3.15, 0, +3.15; posts ±1.42 (X),
±0.92 (Z); back top 2.86, front top 2.34; counter line z ≈ +0.3 (front face z ≈ +0.71, skirt to
y 0.4); customer side +Z.
- Stall 0 greengrocer (green/cream/gold), stall 1 clothier (crimson/gold/cream + teal/plum/rose
  hanging cloths), stall 2 baker (blue/cream/rose).
- **Intact:** awnings z −1.04..+1.12, front valance z +1.13 (y 2.36 down 0.24); clothier 5 hanging
  banners x −1.0..+1.0, z −0.45..−0.39, y 2.84 down 0.95–1.31; signs at cx ±1.22, y ≈2.18, z 1.0;
  lantern bracket at (−1.37, 2.14, 0.97).
- **Under construction:** stall 0 frame + 4 pad stones + half awning x −4.73..−2.70 + half valance
  + bare counter; stall 1 4 posts + back beam + diagonal brace + half-built counter trestle (x
  −3.50..−2.00, z 0.35); stall 2 4 pad stones + timber stack (x 2.65..3.40, z −0.3..1.4) + trestle;
  cloth rolls near x −2.0..−1.1, z −0.55..0.55 and x 0.2..1.45, z 1.25..1.5; crate + folded cloth
  (−0.25,1.45); sawhorse cloth (1.45..2.55, 1.22..1.5); barrel (3.2,1.0); bales (4.25,−0.35) +
  (4.3,0.46,−0.32); crate (1.95,0.75) + cloth stack; sacks (−4.25,−0.45)/(−4.3,−0.1); lantern stake
  (−1.78,1.65,−0.8).
- **Damaged:** stall 0 awning torn right of u>0.55; front posts lean 10°/5°, front-right shortened
  14%; counter split/broken right; tipped crate (−3.55,0.34,1.35), produce spill (x −2.65..−1.55,
  z 1.25), basket (−2.05,0.16,1.15). Stall 1 awning torn centre (u 0.3..0.72, v>0.15) + left edge
  u<0.14; front-right post lean 7°; counter collapsed; hanging cloths ragged half (3) + 3 dropped
  banners draped at x 0.1..0.86, y 1.15, z 0.9..1.04; rubble (−0.6,1.15) rx0.7 rz0.45 + wood; ash
  (−2.25,1.0) rx0.7 rz0.45. Stall 2 awning corner fallen u>0.68; posts lean 6°/9°, heights 0.9/0.8;
  bread spill (2.85..4.15, z 1.15), basket (3.9,0.2,1.25), broken barrel (1.48,0.35).
- **Destroyed:** charred post stubs at each stall's 4 posts, heights stall0 [1.25,0.7,0.5,0.9],
  stall1 [1.7,0.45,1.05,0.6], stall2 [0.95,1.35,0.55,0.8]; collapsed counter slabs at each cx
  (z ≈ 0.25, tilted, charred planks + broken legs); fallen beams across each stall + one kicked-up
  beam at stall1 (−0.6..0.9, y 0.5..1.2, z −1.2..−0.6); torn striped rags (original stripe sets,
  soot-darkened, folded, lifted clear of ash): stall0 (−3.05,1.15) 2.3×1.25, stall1 (−0.4,1.25)
  2.0×1.3, stall1 (0.8,−0.45) 1.2×1.8, stall2 (2.95,1.2) 2.2×1.2; banners draped over debris at
  x 0.6..1.5, z 0.15..0.99, y 0.3..0.42; produce spill (−2.85,1.05) 1.5×0.8, bread spill (2.95,1.0)
  1.4×0.75; baskets (−4.05,−0.25) and (4.1,0.4); cloth rolls (x −0.85..−0.55, z −0.3..0.75 and
  0.7..1.7, z 0.9..1.5); sacks (−4.85,0.6) and (4.8,−0.2); broken barrels (−4.45,−0.2) & (1.48,0.1);
  ash mound (0, 0.2) rx4.6 rz1.1 h0.10; rubble ellipses at (−2.95,0.1), (0.3,−0.2), (2.95,0.2)
  rx1.4 rz1.0 yMax0.4–0.45; fallen sign (4.35, 0.06, 1.6) + iron lantern (0.4,0.09,1.55).
- **Swap masks:** stall centres (x −3.15/0/+3.15, z 0.3) and the awning line z ≈ +0.2–1.0 for dust
  bursts; cloth rag fields above are the ground targets for the awning/dropped-banner meshes.

### GRANARY — pivot ground centre; wall planes 4.0×4.0 (x ±2.0, z ±2.0); floor y 0.82; wallTop 3.94;
ridge 7.67; cupola cap top 9.08; door on +Z at x=+1.0; stairs landing z 2.02..2.46, 5 treads z
2.48..3.76.
- **Piers:** 8 at (±1.82, ±1.82), (0, ±1.82), (±1.82, 0); 2-course split ashlar h 0.62 + cap 0.11.
- **Under construction:** all 8 piers + sill beams/joists/braces + back-half deck (z −2.06..+0.10);
  3 wall panels (back x=−1 brick, back x=+1 plaster, left z=−1 plaster) + top plates + studs; roof
  skeleton (ridge along Z, 7 rafter pairs, purlins, battens) + back gable truss; half tile patch
  (back-left slope x < 0.2, z −2.6..+0.6); open cupola frame; right-side scaffold x 2.42..3.24,
  z −2.14..2.19; back ladder; stone/timber stacks + sacks/crate/barrel.
- **Intact:** full roof + gables + 6 ridge caps + moss + bell cupola; stairs 5 treads + landing +
  rail; stock pallet/sacks (−2.75..−1.25, z 2.15..2.85); open sack + grain spill (2.85,1.5),
  (2.72,1.88), (2.38,1.72); barrels right (2.72,−0.7), (2.7,−1.35); crates under floor (−1.15,1.3)
  and (0.75,1.35); pots (−2.75,1.5), (−2.55,1.72); basket (−0.35,2.5); lantern bracket at
  (0.34, y 2.87, z 2.02); sheaf board over door (1.0, y 3.68, z 2.34).
- **Damaged:** scorch centre (1.0, 5.94, 1.2) r 2.7 strength 0.9; roof hole on +X slope front half:
  world x > 0.25, z > −0.4, 0.6x + z > 0.9 + ragged; 4 charred rafters z −0.1..1.4 from ridge to
  right eave; right-front wall bay (x=+2,z=+1) cut to ragged ~1.25–2.15 m above floor; front-left
  window bay ragged top (above wallTop−0.45); back-right wall cut above wallTop−0.2; door swung open
  62°; frame trim charred, no eave brackets; cupola full; stairs broken (missing steps 1–2, tread 3
  hanging, bent right rail), 4-step collider; torn sack + grain mounds (−1.5,2.85) and (1.5,2.45);
  broken barrel (2.9,0.35); sheaf board tilted 14° dropped 0.1; splintered studs at (x=+1.95,
  z 0.85/1.3/1.7, h 0.8–1.9); rubble (1.45,1.45) y0 0.82 + (2.75,1.5); ash on floor (1.2,−1.1) rx1
  rz0.8.
- **Destroyed:** 5 standing piers (indices 0,1,3,6,7) + 2 toppled blocks (2.55,0.28,1.55) and
  (2.2,0.22,2.05); skipped piers 2 (1.82,−1.82), 4 (1.82,0), 5 (−1.82,1.82); 4 charred joists still
  spanning left half at y≈0.64–0.67 + 1 dropped joist (−1.78,0.5,0.95)→(0.65,0.34,0.82); 5 charred
  floor planks; grounded brick stubs: back-left (−1.15,−1.9) w2.35 h1.62, left (−1.9,−0.95) rot90
  w2.3 h1.38, right-rear (1.62,−1.9) w1.25 h0.82; fallen roof panels near-horizontal: main back-left
  slope over x ≈ −2.4..+2.3, z ≈ −2.55..+0.85, y 0.66..1.1; smaller front chunk z 1.17..2.7,
  x ≈ −2.2..+2.3, y 0.30..0.6; ridge beam (−2.45,0.98,−1.85)→(2.15,0.86,−0.45); grounded rafters
  (y 0.3–1.42); post stubs (−2,2,1.15), (−1.95,−2,1.85), (2,−2,1.35), (−0.45,2,0.75); toppled cupola
  louvre posts/slats near (0.7..1.85, y 0.1–0.36, z 2.0..2.55) + iron finial (2.2,0.12,2.2); smashed
  stairs stringer at (x 0.4..1.6, z 2.6..3.75) + 2 treads; burst sacks + grain heaps (−1.55,2.45),
  (2.15,2.0), (0.15,0.4); broken barrel (2.65,−0.35); crate (1.55,0.18,1.75); fallen sheaf board at
  (1.15, 0.42, 2.38) rotZ 70; ash mound (0.2,0.0) rx2.4 rz2.0 h0.13; rubble ellipses (0.9,−0.4)
  rx1.8 rz1.7 yMax0.95 (22 tiles), (−1.5,1.1) rx1.2 rz1.4, (2.6,1.0) rx0.95 rz1.1.
- **Swap masks:** collapse centre (1.4, 0.6) roof drop + (0.0, 0.2) floor/deck; hole VFX at
  front-right roof (1.4, 5.9, 1.1) for intact→damaged; wall breach smoke at (2.0, 1.8, 1.0); grain
  dust at (−1.55, 2.45) and (2.15, 2.0). Destroyed debris masks at those same points.

## Remaining weaknesses (honest)

- Roof tiles in direct studio key light still read warm terracotta on the lit slope (weathering
  grade is darker red-brown on the shadowed slope); no textures by contract, so this is vertex-colour
  lighting response. LOD0 intact workshop is at 14919/15000 tris (81 headroom).
- Granary piers are small at 60 m; the 2-course ashlar joint detail reads best within ~15 m.
- Market cloth folds are geometric cell waves + valley shading, not normal-mapped micro-folds;
  destroyed rags are improved but still read as stylised striped sheets near ground.
- LOD1 roof slabs are plain boxes (by design, coarse far LOD); gable trim / ridge caps disappear at
  45 m+, silhouette stays correct. Granary destroyed LOD1 brick stubs become plain boxes.
- Workshop destroyed sheaf/sign gotcha resolved by lying the sign flat; no remaining mid-air slabs.
