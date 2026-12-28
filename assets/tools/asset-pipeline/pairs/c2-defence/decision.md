# Pair C2 "Faith & defence" Wave 1 (second half) — decisions and Qwen hand-off

DeepSeek pass, 2026-12-28. Scope: watchtower, wall segments, gate, barricades from the Medieval Village MegaKit + custom bevelled geometry. Delivered before the 13:00 stop: **watchtower, wall_straight, wall_corner, gate_house, gate_leaf**; **barricades** are specified in `HANDOFF.md` for the afternoon pass.

## 1. Approach (same contract as `gate/`)
- Every asset copies the gate pattern: `lib_def.mjs` (palette + primitives) on top of `lib_c2.mjs`/`lib_kit.mjs` (verbatim copies of the gate libs with corrected relative roots — `gate/` is untouched).
- MegaKit parts (wall panels, windows/shutters, door frame/leaf, `Roof_Tower_RoundTiles`) are loaded read-only and baked to flat per-face vertex colours through `kitColor()` (moss-stripe fix on tiles, plaster/brick/wood grades, ground AO, noise, optional scorch).
- All other geometry is real bevelled geometry: chamfered stone blocks (`addStoneRing`), beams/braces, merlons with cap stones, banners, shields, lanterns, ladders, barrels/crates/sacks, rubble fields, fallen beams.
- Output per state: one vertex-colour GLB (`--profile vcol`, one mesh, one primitive, one material roughness 0.8 / metallic 0, no textures), authored far LOD (`LOD1` flag → plain boxes, fewer segments, dropped detail, cone roof stand-in, kit panels kept) packed with `gltfpack -noq -kn -km -si 1.0`, `.tscn` with LOD0 + LOD1 (`visibility_range_begin`) + box colliders, `<id>.json` metadata, `<id>_validation.json`.
- No shared files touched. No Godot import / renders were run before the stop (see HANDOFF).

## 2. Assets
### watchtower (4.0 × 4.0 m, pivot ground centre, door/ladder/banner +Z, budget 18 000)
Stone ground storey 5 × 0.5 m courses (door gap x −0.74..0.74, frame + door leaf swung open inward), timber/plaster upper storey 3.12 m (8 kit panels: wide window + shutters front-left, straight front-right behind the ladder, uneven brick back-left, thin window back-right, wood-grid and straight on the sides), corbelled gallery ring at 2.5 m with railing (ladder gap front-right), `Roof_Tower_RoundTiles` (top 12.41) + iron weather vane (13.40), red/gold swallowtail banner, shields, lantern, barrel/crate/sack props, leaning ladder x 1.35 to the gallery.
States: `under_construction` (4 full courses + 5th on back/left, 3 panels + stud framing, gallery frame, roof skeleton of king pole/rafters/purlins, scaffold with planks, stacks, banner), `intact`, `damaged` (roof hole + scorched right-front upper wall with charred studs, broken railing, stones missing from right base, rubble both at the breach and under the roof hole, tattered banner, broken ladder), `destroyed` (jagged 2–3 course stone stump, charred studs, fallen roof quarter lying beside the stump, fallen ladder, broken banner, beams, rubble field, 2 colliders).
Colliders keep the +Z doorway (x −0.56..0.56, h 2.0, z 2.0) free in under_construction/intact/damaged.

### wall_straight (4.0 m × 0.84 m × 3.37 m, pivot ground centre, tiles every 4.0 m along X, budget 15 000)
Stone body 5 courses with a projecting plinth course, wall-walk slab + planks, 8 merlons with cap stones, arrow slits with sills, banner + shield + lantern on +Z, moss. States: under_construction (1–2 face courses + timber shoring frames, stone/plank piles, mortar trough), intact (solid; 1 collider), damaged (walkable breach x −0.58..0.58 through the middle with charred stubs and flank rubble; 2 colliders leave the gap free), destroyed (jagged 1–2 course stubs, fallen merlons/beams, rubble; 1 low collider).

### wall_corner (L corner, pivot at OUTER corner, arms +X and +Z to 4.0 m, bastion radius 0.8 to 6.48 m, budget 15 000)
Round 10-sided stone bastion drum at (0.66, 0.66) with string courses, corbelled head and tiled conical cap + iron finial, two stone legs with walkway, merlons on the outer faces and a low inner parapet lip, banners on both legs, shield on the bastion, arrow slit, moss.
Snap: straight A centre (6.0, 0, 0.42) rot 0; straight B centre (0.42, 0, 6.0) rotY 90. States: under_construction (bastion drum to 2.6 m no cap, 1–3 leg courses, shoring, stacks), intact, damaged (bastion cap broken/scorched, breaches near the bastion on the X leg — collider gap x 1.70..2.24 — and at the far end of the Z leg, rubble), destroyed (bastion stump 1.6 m, leg fragments, fallen merlons, rubble).

### gate_house (6.0 × 3.0 m, pivot ground centre, passage along Z, budget 15 000)
Two bevelled stone piers (x ±1.2..±3.0, 4.2 m, 7 courses), stone lintel with keystone-style block courses on both faces, dark passage ceiling, timber lintel beams at 3.05 m, corbel stones, iron portcullis teeth (bottom 2.63 m, no collider), hinge brackets on the passage walls, parapet kerbs, wall-walk planks, 12 merlons, banner over the opening, 2 lanterns, 2 shields, moss, barrel. Clear passage x −1.2..1.2, height 2.95 (colliders: 2 pier boxes + lintel box above 3.155 m).
States: under_construction (right pier 4 courses, left 3, shoring frame in the passage leaving 1.68 m clear, scaffold on the front-right, stone/mortar/plank stacks), intact, damaged (left pier top partly gone, broken left lintel course + charred stubs, left merlons/top missing, fallen merlon + rubble outside the passage, tattered banner; passage still clear, left pier collider capped at 3.7 m), destroyed (jagged pier stumps to ~2 m, fallen lintel beam across the rear of the passage, charred stubs, rubble, broken banner; front half of the passage z −0.7..1.5 stays walkable).

### gate_leaf (2.4 × 3.0 × 0.14 m, pivot ground centre, hinge at local x = −1.2, budget 6000)
6 vertical planks, battens + diagonal brace on the back, 3 riveted iron straps and 2 edge straps on the front, iron knocker ring + handle plate. States: under_construction (frame + 3 planks + leaning spare planks + trestle + tool), intact (closed, 1 collider), damaged (right corner broken away, bottom strap torn loose and hanging, splinters), destroyed (fallen broken planks, hinge stub, strap, debris chips, 1 low collider, air above 0.4 m free).

## 3. Qwen — where to edit (shape + material steps only)
- **Palette + shared shapes:** `lib_def.mjs` — `P` (palette), `kitColor`/`scorchAt` (kit grading), `addStoneRing` (block sizes/protrusion), `addBanner`, `addLadder`, `addShield`, `addLantern`, `addBarrel`, `addCrate`, `addSack`, `addRubblePile`, `addFallenBeam`. Keep signatures.
- **`build_watchtower.mjs`:** `addStoneBase`, `addDoor`, `addUpperStorey` (panel choice/placement, window frames, braces), `addGallery` (floor/corbels/railing), `addRoof` (kit swap/cone profile/vane), `addTowerBanner`, `addProps`, and the four `build*` state functions (damage locations, rubble counts, skip masks).
- **`build_walls.mjs`:** `wallRun` calls (block sizes/courses), `merlons`, `walkway`, `arrowSlit`, `mossFoot`, `bastion` profile/colours/cap, dressing in `wallStraightIntact` / `cornerIntact`, damage masks (`skip` callbacks) in damaged/destroyed builders.
- **`build_gate.mjs`:** `pier`, `lintelFace`, `houseMerlons`, `houseTop`, `portcullis`, `hinges`, `gateDressing`, leaf `leafPlank`/`leafBands` and the state builders.
- **Do NOT touch:** `L`/`G`/`TILE`/`LEAF` dimension tables, collider arrays, `clear`/`door_clearance` contracts, `finalizeAsset`/`tscnText`, `validate_c2.mjs` SPECS (update only if a tile dimension genuinely changes), `gate/` files.

## 4. What is weak right now (fix first)
1. Nothing has been rendered yet — check for misplacements (banner vs gallery rail on the tower, roof brackets vs banner, keystone lintel blocks, roof wedge placement in `watchtower_destroyed`, knocker ring on `gate_leaf_intact`).
2. Watchtower: gallery railing is plain posts/rails; banner brackets pass through the rail zone; roof cone is the unmodified pack part — grade and add eave trim; `damaged` is near the 18k budget? (15 946 — has headroom).
3. Walls: stone blocks are uniform in colour (only hash pick + noise); add more moss/weathering bands, chipped edges, darker plinth. Merlon caps are simple slabs. `wall_corner` inner faces are bare.
4. Gate: the lintel reads as a flat block course rather than an arch; add voussoir rotation or a raised keystone; the passage interior is plain dark stone; destroyed-state fallen lintel beam lies straight — break it into two pieces.
5. Gate leaf: wood grain/plank tone is flat; iron straps could get rust variation; knocker ring is an 8-segment torus of beams.
6. Barricades: not built (spec in HANDOFF).


---

## 5. DeepSeek W3 finish pass notes (2026-12-28) — DONE

All five assets given full renders + visual pass (`watchtower`, `wall_straight`, `wall_corner`,
`gate_house`, `gate_leaf`). 484/484 validator PASS, verify-glb vcol 12/12 per asset, 40 renders inspected.
Barricades remain unbuilt / out of scope.

**Edited:** `lib_def.mjs` (palette, addStone faces, addStoneRing joints/colours/core, kitColor roof/rock/metal,
rubble anchors/chips, new addRuinWall/addTileHeap); `build_watchtower.mjs`; `build_walls.mjs`;
`build_gate.mjs`. **Not touched:** `L`/`G`/`TILE`/`LEAF` dimension tables, collider arrays,
`clear`/`door_clearance` contracts, `finalizeAsset`/`tscnText`, `validate_c2.mjs` SPECS, `gate/` files.
Note: `lib_def.mjs` gained `stoneLight`, `roofTileGrey` palette entries; `addStoneRing` gained optional
`coreH`/`gap`/`mossy`; `addStone` colour now supports 3-tone face functions.

**Remaining weaknesses:** documented in `QWEN_NOTES.md` §3 (flat-shaded kit tile banding; smooth bastion
stump up close; watchtower destroyed ash pit slightly boxy; pier plugs still block-grid silhouette;
knocker ring faceted; LOD1 boxes/colour patches; wall_straight UC thin core band). Open build order:
`build_watchtower.mjs`, `build_walls.mjs`, `build_gate.mjs`, `validate_c2.mjs`, then Godot import.


---

## 6. Barricades (W3 follow-up) — DONE

- `build_barricades.mjs` added: `barricade_stakes` (budget 3000, footprint 3.0 × 0.6), `barricade_cheval`
  (budget 2500, 3.0 × 1.0), `barricade_cart` (budget 5000, 3.2 × 1.8); 4 states each, LOD0/LOD1, scenes,
  metadata + validation JSONs. Helpers: `stake`, `stump`, `fallenStake`, `ironBand`, `lash`, `clothStrip`,
  `smallCrate`, `lyingWheel`, `grainSpill`, `chip`, `ropeCoil`, `mallet`, `wagonKit` (Prop_Wagon via
  `addKit` + basis transform + squash/centred bounds), `wagonLod1` stand-in.
- `validate_c2.mjs`: 3 new SPECS incl. `destroyed` clear bands (`stakes`/`cheval` y 0.6…2.0, `cart` y 0.9…2.0);
  total checks 484 → **769 (769/769 PASS)**; all earlier assets untouched and still PASS.
- Destroyed colliders: one low box each (heights 0.34 / 0.36 / 0.74); standing states block the lane width.
- Remaining weaknesses: listed in `log.md` §9 and `QWEN_NOTES.md` §5 (stylised budget detail; LOD1 cart box
  stand-in; destroyed stones render lighter than charcoal; squashed wagon reads plank-bed-like from above;
  rope collars/wheel faceted).
