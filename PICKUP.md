# PICKUP — c1-faith-a (branch `pass1/c1-faith-a`)

**State: DONE (Wave 1 visual finish for church, chapel, bell_tower).** DeepSeek W3, 2026-12-28.
Branch `pass1/c1-faith-a`, all work committed + pushed; tree clean except untracked reference `deepseek.md` / `qwen.md`.

## Result

| Asset | State | LOD0 tris | Budget | LOD1 tris | Height (m) |
| :--- | :--- | ---: | ---: | ---: | ---: |
| church | under_construction | 19 077 | 30 000 | 2 672 | 8.74 |
| church | intact | 28 776 | 30 000 | 2 445 | 22.56 |
| church | damaged | 29 332 | 30 000 | 2 585 | 22.56 |
| church | destroyed | 16 478 | 30 000 | 1 576 | 6.04 |
| chapel | under_construction | 8 434 | 15 000 | 1 308 | 7.18 |
| chapel | intact | 13 937 | 15 000 | 1 073 | 9.73 |
| chapel | damaged | 14 433 | 15 000 | 1 189 | 9.73 |
| chapel | destroyed | 8 620 | 15 000 | 876 | 2.11 |
| bell_tower | under_construction | 11 494 | 15 000 | 1 260 | 8.06 |
| bell_tower | intact | 14 538 | 15 000 | 1 288 | 21.91 |
| bell_tower | damaged | 14 038 | 15 000 | 1 328 | 21.91 |
| bell_tower | destroyed | 8 920 | 15 000 | 972 | 5.24 |

- `validate_faith.mjs` → **440/440 PASS** (exit 0); `verify-glb.mjs --profile vcol` → **12/12 GLBs per asset PASS**.
- Godot `--headless --path aether --import` run clean in this worktree.
- 24 renders in `assets/tools/asset-pipeline/pairs/c1-faith-a/renders/` — every state LOD0 (`<asset>_<state>_quad.png`) and LOD1 (`<asset>_<state>_lod1_quad.png`) — every PNG opened and inspected; all pass `verify-png.mjs`.
- Continuity audit + collapse story: `assets/tools/asset-pipeline/pairs/c1-faith-a/COLLAPSE_STORY.md`.
- Full change list + remaining weaknesses: `log.md` §7 and `decision.md` §9.

## Key fixes (shape/material only; no layout/collider/LOD/metadata edits)

- Slate palettes deepened to dark blue-grey; `faithKitColor()` roof branch regraded from tile pack hue (deep slate 3-tone per tile, streaks, occasional moss/dark tiles) — no more pale lavender.
- Masonry: stronger per-block hue/value spread, wider joints backed by a dark mortar core in `addMasonryTower`, lime/drip weather streaks (`addWeatherStreaks` now has `skip`), added to bell tower; `addRuinWall` for destroyed states.
- Spire winding fixed (was inside-out); spires now read as solid shingles; torn break faces (`addSpireBreakFaces`) with ragged rim + recessed dark caps; fallen segments rolled so both ends rest on ground.
- Belfry: pale pointed voussoirs + inner order + keystone, single low louvre slat, raised headstock, larger bells (church 1.62, bell tower 1.38, chapel 0.86).
- Chapel bell-cote raised 0.78 m above the gable apex with wider posts so the bell reads from the front; front bargeboard finial removed; bell visible. Height 9.73 m (< 10 m cap).
- Bell tower gallery: 3-row staggered deck planks, joists, brackets, corner posts with caps, balusters, mid/top rails, plank ends.
- Destroyed states re-authored: no filtered kit walls/roofs (killed cream triangular sails); ragged ruin walls, charred study timbers, collapsed slate roof heaps (`addSlateHeap`), fallen spire sections, fallen bells/crosses/cote pieces, graded rubble.
- Under-construction: hoist ropes shortened (no pole above jib); dark interior cap inside open tower tops.
- LOD1 damage continuity: dark roof-hole/breach patches and ragged stump-top blocks on damaged/destroyed LOD1s.

## Remaining weaknesses (honest)

- Slate tile rows still read as large flat bands at close range (pack roof is flat-shaded per-face; no textures).
- Destroyed spire chunks read somewhat sculptural/corrugated up close (stepped frustum rows); torn ends are jagged but still square-section.
- Matter of taste: roof regrade is medium-deep steel blue; could go a hair greyer.
- Chapel destroyed is intentionally a low rubble field (max height 2.11 m) — silhouette is low for far LOD swapping.
- LOD1 gable/roof outlines are simple slabs; windows are colour patches.
- Weather streaks are thin quads — readable at mid range, vanish in LOD1 (expected).

## Next (this worker / chain)

Move to worktree `c2-defence` (`pass2/c2-defence`): IMPORT FIRST (no `.import` for c2 assets yet), full visual pass on watchtower, wall_straight, wall_corner, gate_house, gate_leaf × 4 states + LOD1. NOT barricades.
