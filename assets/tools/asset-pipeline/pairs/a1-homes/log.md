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
