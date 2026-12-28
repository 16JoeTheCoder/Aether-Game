# a2-civic log - DeepSeek pass (2026-12-28, 12:27-12:54)

Worktree `C:\Users\Josef\Documents\Aether-Game-worktrees\a2-civic`, branch `pass2/a2-civic` (base `191f17e`).
Window: 12:27 -> 13:00 hard stop. Qwen (second pass) not started.

## What was built, in order

1. **Read** gate `MODEL_TEAM.md`, `decision.md`, `lib_gate.mjs`, `lib_megakit.mjs`, `build_house_01.mjs`,
   `assets/AGENTS.md`, pipeline README, `sync-to-godot.mjs`, `verify-glb.mjs`; probed MegaKit part bounds
   (roofs 4x4/4x6/4x8/6x8/6x10/6x12/8x12, gables Brick2/4/6/8, walls 2.00 x 3.12 m, doors, frames, windows,
   chimney, crate, wagon, vine, dormer, floor tiles).
2. **Libs** (copied from gate, gate untouched): `lib_civic.mjs`, `lib_civic_kit.mjs`; new `lib_civic_parts.mjs`
   (palette, `kitColor`, `scorchAt`, `addKitLod` far-LOD substitutions, `addLodRoof`, 30+ shape builders, `emitAsset`).
3. **`elder_hall`** - first build exceeded budget (intact 20629/18000): widened plinth stones, removed pack
   shutters, second banner/pot/bench/notice board, gable frame boxes. Damaged 20122 -> removed duplicated panes
   (`withPanes:false`), fewer rafters/rubble, smaller tile count -> under budget. Destroyed roof remnant cut to
   the lower left slope (`c[1] <= 2.9`) so it hugs the stubs (height 8.02 -> 6.11). Commit `4be54bd`.
4. **`tavern`** - intact first 22734/18000: plinth stones widened, joist ends 20 -> 8, balusters 15 -> 9,
   shutters dropped, 3 panes unframed, second table/stool/crate/bench/woodpile/pot/banner/flower box dropped ->
   17604. Commit `5518a26`.
5. **`healer_hut`** - intact first 15322/15000: third herb bed dropped -> 14798. Commit `e41436f`.
6. **Validator** `validate_civic.mjs` - first run 421/426 (5 `same_footprint_edges` failures: the check compared
   destroyed/under-construction outer bounds against the intact state's projecting clutter). Replaced with
   `same_footprint_wall_rect` (every state covers and is centred on the wall rectangle; outer bounds may differ
   because of detached clutter). Re-run: **426/426 PASS**.
7. **Docs**: `decision.md`, `log.md`, `HANDOFF.md`; `godot --headless --path aether --import` for `.import` files.

## PASS / FAIL numbers (validator run, exit 0)

| Asset | State | LOD0 tris | Budget | LOD1 tris | LOD1 % | Height (m) | Colliders | Checks |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: | :--- |
| elder_hall | under_construction | 12619 | 18000 | 3334 | 26% | 8.36 | 6 | PASS |
| elder_hall | intact | 17851 | 18000 | 4687 | 26% | 11.41 | 5 | PASS |
| elder_hall | damaged | 17714 | 18000 | 4598 | 26% | 11.41 | 6 | PASS |
| elder_hall | destroyed | 9507 | 18000 | 2061 | 22% | 6.11 | 5 | PASS |
| tavern | under_construction | 10602 | 18000 | 2944 | 28% | 10.30 | 6 | PASS |
| tavern | intact | 17604 | 18000 | 5633 | 32% | 11.32 | 5 | PASS |
| tavern | damaged | 17745 | 18000 | 5425 | 31% | 11.32 | 6 | PASS |
| tavern | destroyed | 8511 | 18000 | 1811 | 21% | 8.58 | 5 | PASS |
| healer_hut | under_construction | 9015 | 15000 | 2392 | 27% | 7.15 | 6 | PASS |
| healer_hut | intact | 14798 | 15000 | 3644 | 25% | 8.19 | 5 | PASS |
| healer_hut | damaged | 11997 | 15000 | 3115 | 26% | 8.19 | 7 | PASS |
| healer_hut | destroyed | 6897 | 15000 | 1497 | 22% | 5.09 | 5 | PASS |
| storehouse | all | - | 15000 | - | - | - | - | NOT BUILT (afternoon pass) |

- `verify-glb.mjs --profile vcol`: elder_hall 8/8 PASS, tavern 8/8 PASS, healer_hut 8/8 PASS (24 GLBs: 1
  primitive, 1 material, COLOR_0 + NORMAL, no textures/URIs/forbidden extensions, roughness 0.8, metallic 0).
- `validate_civic.mjs`: SUMMARY assets=3 checks=426 passed=426 failed=0 (see `validation_report.json`).
- Renders: **none** (per time-box rules DeepSeek ran no viewer; no non-headless Godot was started in this window).

## Section stats (from `--stats`, LOD0)

- elder_hall intact: walls 2141, roof+gables 4956, windows+door 3244, chimney 938, plinth 1588, posts+beams 1056,
  roof trim+belfry 1574, front dressing 1018, clutter 1336.
- elder_hall damaged: walls 1894, roof+gables 4764, windows+door 3350, chimney 938, plinth 1488, posts+beams 1056,
  roof trim+belfry 1278, rubble+clutter 2946.
- elder_hall destroyed: plinth 1532, wall stubs 247, roof remnant 781, charred timbers 2322, rubble 4956 (some
  trimmed by the later `c[1] <= 2.9` roof cut and tile cuts; final 9507).
- tavern intact: walls 2915, roof+gables 3620, windows+door 2148, chimney 938, plinth 1324, posts+beams 1012,
  trim+balcony+awning+sign 3448, dressing 910, clutter 1289.
- healer_hut intact: walls 1087, roof+gables 2500, windows+door 1878, chimney 938, plinth 1588, posts+beams 880,
  roof trim 720, kiln+dressing 2102, garden 3105.

## Notes / issues found

- Kit `Roof_RoundTiles_6x10` is 4300 tris and `Door_4_Round` is 1228 tris: custom plank doors (350-450 tris) were
  used for all three buildings; the hall gable rosette + shields are cheap replacements for pack ornament tris.
- Plinth stone widths had to be widened (1.15-2.15 m on hall/tavern) to fit the budgets; they still jitter and
  chamfer individually (44 tris each) but read as larger ashlar blocks - Qwen may prefer fewer, larger blocks with
  stronger colour variation.
- The under-construction colliders in `build_elder_hall.mjs` are finalised through a wrapper (`STATES[0][1]`)
  because the first inline table had a stray placeholder row; works, slightly ugly - safe to clean up in Qwen pass
  as long as the replacement table keeps 6 boxes and leaves the door bay open.
- `addBelfry` roof is 4 flat triangles + dark gable triangles; acceptable at distance, thin up close.
- Unused helpers in `lib_civic_parts.mjs` (`addQuoins`, `addNoticeBoard`, `addHerbBundle` used by hut, `addAwning`
  used by tavern, `addRoundKiln` used by hut): `addQuoins` and `addNoticeBoard` are intended for `storehouse` /
  afternoon work; `addQuoins` was not exercised by any built asset yet - test it when building the storehouse.
