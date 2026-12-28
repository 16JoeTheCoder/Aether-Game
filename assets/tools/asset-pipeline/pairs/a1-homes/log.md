# Pair A — Homes (Wave 1, first half) — build log

Run date: 2026-12-28. Worktree `a1-homes`, branch `pass1/a1-homes` (base gate commit `191f17e`).
All commands run from the worktree root.

## Build 1 — parametric builder + first 4 houses (`bf472ea`, pushed)

`node assets\tools\asset-pipeline\pairs\a1-homes\build_houses.mjs` succeeded for cottage, longhouse,
townhouse, gabled town (four states + LOD1 each). Failed (expected, over budget) for farmhouse_l
(22 695 intact) and timber_hall (18 377 intact). Diagnosed with the per-section profiler in
`homes_lib.mjs` (`PROF`, enabled with `stats: true`): the chamfered box is 44 tris (not 26), kit
window+shutters ≈ 490 tris, kit door ≈ 1 548, custom window with bevelled frame ≈ 214, 2-course plinth
≈ 2 600 on a 24 m perimeter. Optimisations applied globally: unbevelled window mullions/frames/sills
and fence parts, unbevelled post pads/braces, large-roof trim (bargeboards, finials, ridge caps, moss)
unbevelled, stone-size control (`plinthStone`), per-level kit-window selection in `dressOpenings`
(`kitWide/kitThin` accept `true | false | [levels]`), trimmed clutter lists.

## Build 2 — all six houses (`2aa7ce0`, pushed)

```
house_cottage_small (Croft cottage):
  under_construction  tris  8784 / 15000  lod1 2531  bounds [[-4.6,0,-2.74],[2.75,7.26,4.1]]
  intact              tris 12121 / 15000  lod1 4615  bounds [[-4.6,0,-2.88],[2.87,8.35,3.17]]
  damaged             tris 12126 / 15000  lod1 5574  bounds [[-4.6,0,-2.88],[3.16,8.35,3.17]]
  destroyed           tris  7765 / 15000  lod1 1311  bounds [[-4.6,0,-2.7],[3.24,5.14,3.16]]
house_longhouse (Longhouse):
  under_construction  tris  9083 / 15000  lod1 2750  bounds [[-2.91,0,-4.83],[2.69,7.24,6.1]]
  intact              tris 11850 / 15000  lod1 5697  bounds [[-3.26,0,-4.91],[2.93,8.15,5.17]]
  damaged             tris 11982 / 15000  lod1 6697  bounds [[-3.27,0,-4.91],[3.29,8.15,5.12]]
  destroyed           tris  7428 / 15000  lod1 1204  bounds [[-3.21,0,-4.79],[3.25,5.15,5.11]]
house_townhouse (Two-storey townhouse):
  under_construction  tris  7504 / 15000  lod1 2240  bounds [[-3.01,0,-3.79],[3.01,10.37,5.1]]
  intact              tris 12731 / 15000  lod1 6330  bounds [[-3.2,0,-3.85],[2.93,11.46,3.92]]
  damaged             tris 12941 / 15000  lod1 7438  bounds [[-3.2,0,-3.85],[3.28,11.46,3.85]]
  destroyed           tris  7149 / 15000  lod1 1135  bounds [[-3.17,0,-3.74],[3.16,8.32,4.24]]
house_farmhouse_l (L-shaped farmhouse):
  under_construction  tris 12770 / 15000  lod1 3973  bounds [[-4.12,0,-4.83],[7.69,8.42,6.1]]
  intact              tris 14820 / 15000  lod1 9840  bounds [[-4.12,0,-4.91],[8.24,9.33,5.02]]
  damaged             tris 14870 / 15000  lod1 10384 bounds [[-4.12,0,-5.71],[8.24,9.33,5.02]]
  destroyed           tris 12593 / 15000  lod1 2255  bounds [[-4.17,0,-4.82],[8.17,5.43,5.13]]
house_gabled_town (Gabled stone house):
  under_construction  tris  9144 / 15000  lod1 2862  bounds [[-4.12,0,-5.9],[4.04,8.42,7.1]]
  intact              tris 14741 / 15000  lod1 7587  bounds [[-4.23,0,-6.01],[4.78,9.33,6.09]]
  damaged             tris 14590 / 15000  lod1 8614  bounds [[-4.23,0,-6.01],[4.78,9.33,6.09]]
  destroyed           tris  8575 / 15000  lod1 1519  bounds [[-3.99,0,-5.82],[4.24,5.5,5.95]]
house_timber_hall (Timber hall):
  under_construction  tris  9386 / 15000  lod1 2951  bounds [[-4.97,0,-5.9],[4.9,9.53,7.1]]
  intact              tris 14701 / 15000  lod1 7963  bounds [[-4.98,0,-6.08],[5.19,10.44,6.79]]
  damaged             tris 14297 / 15000  lod1 8993  bounds [[-4.98,0,-6.08],[5.19,10.44,7.42]]
  destroyed           tris  9760 / 15000  lod1 1710  bounds [[-5.04,0,-5.83],[5.38,6.05,6.19]]
```
All 24 LOD0 states ≤ 15 000 tris; every LOD1 lighter than its LOD0; all states grounded (min y = 0).

## Validation

| Step | Result |
| :--- | :--- |
| `godot --headless --path aether --import` | exit 0, 48 `.glb.import` sidecars created under `aether/assets/models/pairs/a1-homes/` (6 houses × 4 states × 2 LODs) |
| `node ...\validate_homes.mjs` (before import) | FAIL 552/576 — only the 24 "Godot .import sidecars present" checks missing (expected before import); all geometry/budget/collider/metadata/door checks passed after fixing: door-gap half-width 0.62/0.66 (timber hall double door overlapped by 2 cm), cottage under-construction garden bed added (state centre spread 0.95 m → PASS ≤ 0.75 m) |
| `node ...\validate_homes.mjs` (after import) | **PASS 576/576 checks, 0 failed** (96 per house): vcol profile (no textures, COLOR_0 on the single primitive, white base colour), 1 material roughness 0.8 in 0.68–0.85, 1 mesh / 1 primitive, tris ≤ 15000, LOD1 < LOD0, pivot at ground, state centre spread, metadata tris/bounds/height match GLBs, scene instances LOD0+LOD1 with `visibility_range_begin = 45.0`, box-collider count matches metadata (≥3), door opening walkable in under_construction / intact / damaged, layer-1 intermediates + metadata copies present |

Per-asset stats are in `assets/tools/asset-pipeline/pairs/a1-homes/validation_report.json` and each
`aether/assets/models/pairs/a1-homes/<id>/<id>_validation.json`.

## Spot renders (non-headless viewer, 10 s each — fatal-bug check only, NOT the Qwen review set)

| Render | Result |
| :--- | :--- |
| `renders/spot_cottage_intact_quad.png` | PASS — door, window + flower box, gable + bargeboards, ridge caps, chimney + pots, garden bed, crate/barrel/pot clutter all in place; roof reads warm orange-red (known weak point); no floating or misplaced parts seen |
| `renders/spot_farmhouse_intact_quad.png` | PASS — L footprint reads clearly, two front doors, main + wing gables, wing roof meets main roof as a cross-gable (small valley notch, noted for Qwen), main chimney present, lean-to on the left wall visible in rear view, roof olive/honey |

Not inspected yet (Qwen): longhouse, townhouse, gabled town, timber hall; all damaged / destroyed /
under_construction states; all LOD1 GLBs.

## Open items / hand-off

- Qwen visual pass: see `decision.md` §5 (what to edit, weak points list).
- No gameplay scripts, no catalog/warmup/shared-file edits, nothing written to `gate/` or
  `fresh untouched assets/`. Only Pair A folders + `assets/models/pairs/a1-homes/` +
  `aether/assets/models/pairs/a1-homes/` were written.

---

## Round 2 — Qwen visual pass (preserved in `6f1c8c6`, lead review `cfe68ad`)

Palette/shape pass over all six houses: roofs re-graded to weathered red-brown (roof orange
removed), moss restyled, side/back window frames recessed, porch/lean-to fascia + wall ledger,
farmhouse valley flashing, destroyed stubs sooted, 48 state+LOD1 renders rendered. Validator
576/576 PASS. Lead review (`LEAD_REVIEW.md`): cottage intact PASS with minor green roof streaks;
all destroyed states FAIL — collapsed remnant still read as tall flat vertical triangular sails
around the perimeter, rubble read as bright white/grey "popcorn" with no soot/size grading.
Rework order handed to DeepSeek W1 (round 3 below).

## Round 3 — DeepSeek W1 execution of LEAD_REVIEW (`homes_lib.mjs` shape/material steps only)

Commands (worktree root, branch `pass1/a1-homes`):
`node assets/tools/asset-pipeline/pairs/a1-homes/build_houses.mjs` → `godot --headless --path aether --import`
→ `node assets/tools/asset-pipeline/pairs/a1-homes/validate_homes.mjs` →
`node assets/tools/asset-pipeline/verify-glb.mjs --profile vcol aether/assets/models/pairs/a1-homes` →
48 renders (`--camera quad --vcol`, LOD0+LOD1) + 6 continuity strips (`ffmpeg` side-by-side).

What changed (see `QWEN_NOTES.md` Appendix R3 for full detail):
- Destroyed vertical triangle sails removed: old kit-roof remnant deleted; new `addCollapsedRoof()`
  builds large tiled roof planes leaning 20–45° (high edge on surviving back-left wall stub top,
  low edge 0.17–0.24 m off ground on rubble), tile-side up in weathered roof grade + charred
  underside/sides, jagged broken cells, attached charred rafters + purlin; secondary smaller plane
  on the rubble mound; support rubble piles. Wall panels are now clipped geometrically along the
  same `stubH` height field (field/surviving-corner/blockers untouched) so stubs have ragged broken
  tops instead of full-height triangular wall sails. Fallen door now lies flat in front of threshold.
- `addRubblePile()` rewritten: angular graded stones (large chunks → medium blocks → small chips),
  grey mid-tones + soot darkening, optional `grade` (destroyed `gradeC`: soot near the same
  hole/breach epicentres, ash flecks) and `ash` scorched-earth polygon; tiles/ground lifted to
  remove ground-plane z-fighting; removed round "popcorn" blobs.
- `makeTint()`: green/teal tile streaks map to roofGrade/roofTileDark (never moss); yellow streaks
  to roofTile/grade; roof desat 0.8 + deeper 0.55 scale. Destroyed TINT darker charred stubs/plinth.

### Validation / contract

| Step | Result |
| :--- | :--- |
| `build_houses.mjs` | all 6 houses × 4 states built; all LOD0 ≤ 15 000; every LOD1 < LOD0 |
| `validate_homes.mjs` | **PASS 576/576 checks, 0 failed** |
| `verify-glb.mjs --profile vcol aether/assets/models/pairs/a1-homes` | **48/48 contracted GLBs PASS** (single primitive, COLOR_0, white factor, roughness 0.8, no textures) |
| `verify-png.mjs` renders | 49 state/LOD1 quad PNGs + 6 continuity strips VALID (50 incl. 2 legacy spot renders) |

| house | under_construction | intact | damaged | destroyed | LOD1 (u/i/d/x) | centre spread |
| :--- | ---: | ---: | ---: | ---: | :--- | ---: |
| house_cottage_small | 8700 | 12169 | 11996 | 7926 | 2531 / 4615 / 5578 / 2718 | 0.456 m |
| house_longhouse | 8903 | 11946 | 11790 | 7236 | 2758 / 5697 / 6705 / 2532 | 0.476 m |
| house_townhouse | 7388 | 12899 | 12959 | 7060 | 2248 / 6330 / 7442 / 2522 | 0.646 m |
| house_farmhouse_l | 12618 | 14940 | 14780 | 12227 | 3977 / 9864 / 10380 / 3296 | 0.644 m |
| house_gabled_town | 8934 | 14885 | 14478 | 8220 | 2866 / 7587 / 8622 / 2811 | 0.645 m |
| house_timber_hall | 9268 | 14869 | 14233 | 8830 | 2963 / 7963 / 9005 / 2831 | 0.295 m |

### Render inspection — all 48 state/LOD1 PNGs opened, PASS/FAIL

| asset | under | intact | damaged | destroyed | LOD1 quads | verdict |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| house_cottage_small | PASS | PASS — green side streaks gone, weathered brown roof | PASS — hole/breach/ajar door/soot | PASS — no sails; leaning tiled plane + ash patch + graded rubble | PASS (silhouette + muted dark roof) | **PASS** |
| house_longhouse | PASS | PASS | PASS | PASS — collapsed planes lean onto rubble, no vertical triangles | PASS | **PASS** |
| house_townhouse | PASS | PASS | PASS | PASS — tiled slab leaning across ruin, sooty graded rubble | PASS | **PASS** |
| house_farmhouse_l | PASS | PASS — olive roof by palette | PASS | PASS — both blocks ruined, slabs lean, rubble graded | PASS | **PASS** |
| house_gabled_town | PASS | PASS | PASS | PASS — red-brown collapsed slab, no sails | PASS | **PASS** |
| house_timber_hall | PASS | PASS | PASS | PASS — big tiled plane + secondary on mound, soot around chimney | PASS | **PASS** |

### State-continuity audit (side-by-side strips, L→R: under → intact → damaged → destroyed)

Strips saved as `renders/<id>_continuity_strip.png` (4 quads side by side, 2560×400) and opened.

| house | continuity | evidence |
| :--- | :--- | :--- |
| house_cottage_small | **PASS** | same 4×4 footprint/pivot; door/gable/chimney stay fixed; roof hole right-rear → collapsed planes fall front-right, back-left stubs survive; scorch centres shared hole/breach |
| house_longhouse | **PASS** | same 4×8 footprint; two chimneys; hole rear-right + right bay1 breach → front-right ruin, left/rear stub tall; planes lean from rear-left toward front-right |
| house_townhouse | **PASS** | 2-storey shell intact → upper right-rear hole + right bay0 breach → ground ruin with chimney stump at back-left, slab falling front-right; no upper floor remains |
| house_farmhouse_l | **PASS** | L footprint persists through all states (main + wing at offset 5,2); hole main rear-right + back bay1 breach → main and wing each keep back-left stubs with own collapsed planes; lean-to zone preserved |
| house_gabled_town | **PASS** | 6×10 shell; hole right-rear + right bay3 breach → right/front collapse, back-left stub; ridge cresting gone with roof; plane leans to front-right |
| house_timber_hall | **PASS** | 8×10 hall; hole right-rear + right bay2 breach → huge front-right ruin, chimney stump back-left; big plane from rear wall + lower plane on mound; banner pole remains charred |

Remaining weaknesses logged in `QWEN_NOTES.md` (LOD1 roofs slightly lighter/pinker from gltfpack
colour averaging; destroyed wall stubs still broad panels due to frozen height field; farmhouse
roof olive by palette). Round-3 tree committed + pushed per asset.
