# PASS1A Verify Report (Testing Agent) - FINAL

Status: all gates run (Part 2). Every failure or mismatch is listed as found; no product file was edited and no ledger `set` was run in Part 2.

## Gate table

| # | Command (from ASSETS unless noted) | Output line (real) | Exit | Result |
| ---: | :--- | :--- | ---: | :--- |
| 1a | `asset-ledger.mjs verify` | `VERIFY src_files=9393 ledger_files=9393 missing_from_ledger=0 stale_in_ledger=0 UNTOUCHED=0` | 0 | PASS |
| 1b | `asset-ledger.mjs status` | `LEDGER files=9393 done=9393 UNTOUCHED=0 (100.0% burnt down)` | 0 | PASS |
| 2a | `sync-packs.mjs --verify` | `SYNC files=411/411 bytes=243361956 copied=0 to_copy=0 errors=0` | 0 | PASS |
| 2b | `sync-vfx.mjs` | `VFX present=377 to_copy=0 differs=0` | 0 | PASS |
| 3 | `verify-kit-extras.mjs` | `batch 2: files=469 ok=469 broken=0`; `batch 3: files=208 ok=206 broken=2`; `TOTAL files=677 broken_or_unhandled=2` | 1 | PASS as expected (exactly the 2 Superhero_Female files broken) |
| 4a | `verify-glb.mjs --profile vcol models/iron_man` | `4/4 file(s) passed the asset contract.` | 0 | PASS |
| 4b | `verify-glb.mjs --profile vcol models/jarvis_companion` | `4/4 file(s) passed the asset contract.` | 0 | PASS |
| 4c | `verify-glb.mjs --profile vcol models/custom` | `36/36 file(s) passed the asset contract.` | 0 | PASS |
| 4d | `verify-glb.mjs --profile vcol ../aether/assets/models` | `26/26 file(s) passed the asset contract.` | 0 | PASS |
| 5 | `verify-glb.mjs --profile pack ../aether/assets/packs/mobs ../aether/assets/packs/anims` | `8/8 file(s) passed the asset contract.` | 0 | PASS |
| 6 | `verify-png.mjs` on 24 PNGs (iron_man 2, jarvis 2, `_reports` 4, custom 16 iso) | all 24 `VALID ... 1280x800 8-bit truecolor RGB` | 0 | PASS |
| 7 | `godot-import.mjs --parse` | `IMPORT exit=0 error_lines=0`; `PARSE CHECK total=36 failed=0` | 0 | PASS |
| 8 | `check-catalog.mjs` | `CATALOG OK 170 roles (274 paths)` | 0 | PASS |
| 9 | `smoke-test.mjs` | `SMOKE TEST PASS` (8 ok lines, incl. foot-grounding residual 2.3e-8 max) | 0 | PASS |
| 10 | Independent ledger audit (own script, `_p1a_tmp\audit.mjs`) | see Ledger audit below | - | PASS |

## Ledger summary

- Final `status`: `done=9393 UNTOUCHED=0`; SYNCED 788, COMPATIBLE_OPTIONAL 1,020, RETIRED 7,538, REFERENCE 47.
- Per batch (total / UNTOUCHED): b0 1495/0, b1 411/0, b2 469/0, b3 208/0, b4 399/0, b5 1989/0, b6 4422/0.
- Per batch dispositions: b0 1,453 RETIRED + 42 REFERENCE; b1 411 SYNCED; b2 469 COMPATIBLE_OPTIONAL; b3 206 COMPATIBLE_OPTIONAL + 2 RETIRED (Superhero_Female_FullBody .gltf/.bin); b4 377 SYNCED + 22 RETIRED; b5 345 COMPATIBLE_OPTIONAL + 1,639 RETIRED + 5 REFERENCE; b6 4,422 RETIRED.
- Batches 2-3 check: every batch-2 file is COMPATIBLE_OPTIONAL; batch-3 has 206 COMPATIBLE_OPTIONAL and the 2 Superhero_Female files RETIRED.

## Ledger audit (own read-only script)

- All 788 SYNCED entries map through pack-manifest.json (411) or vfx-manifest.json (377) to a copy under `aether/`. 0 without mapping, 0 missing copy, 0 size mismatches (bytes checked where the manifest records them).
- 40 random SYNCED entries: 40/40 copies exist.
- Entries with empty reason: 0.
- PLAN.md burn-down table matches the ledger exactly on every row (batch 0 1,453 RETIRED / 42 REFERENCE; batch 3 206 / 2; batch 4 377 / 22; batch 5 345 / 1,639 / 5; batch 6 4,422; totals 788 / 1,020 / 7,538 / 47).

## Visual inspection (PNG)

- `models/iron_man/preview_quad_flight_boost_t0.40.png`: PASS. Four views of the prone flight pose, red/gold armour, silhouette complete, repulsor fins visible, colours vivid. The figure is small in frame, so detail on the sockets and marks is hard to judge at this size.
- `models/jarvis_companion/preview_quad_prism_deploy_spread_t0.50.png`: PASS. Hover chassis with three deployed prism panels and cyan core, silhouette complete, colours vivid.
- `models/_reports/preview_quad_imp_native.png`: PASS. Native textures intact (skin, brown shorts, claws, bracers), no vertex-colour flattening.
- Gap prop `custom/power_core`: PASS. Gyro-ring sphere with yellow core; small white mounting cubes float slightly off the rings (cosmetic).
- Gap prop `custom/arc_turret`: PASS. Tripod turret with two cyan barrels; the barrels overlap from this angle, so the turret reads as a turret but not clearly as two separate guns.
- Gap prop `custom/crystal_cluster`: PASS. Vivid cyan/magenta crystals on a grey base; clean and readable.

## Caveats and deviations (reported as found)

1. Batch 4 is 377 SYNCED / 22 RETIRED, not the 390 / 9 in BACKLOG. PLAN.md explains the difference (cloud sky shader, a duplicate script with a debug print, a demo scene, three logo images were not copied). Not a failure, but a mismatch with the backlog text.
2. verify-kit-extras exits 1 by design: 2 broken Superhero_Female files (missing `T_Eye_Normal_png.png` texture). Both are RETIRED, as required.
3. Custom gap props: 16 game copies (`aether/assets/models/custom/`); sky_drop_pod and skyline_beacon_monolith also have LOD1/2. All 16 have `custom.*` catalog keys.
4. Iron Man: 14 clips and 65 joints (verified by verify-glb output). The 3 mark meshes and 9 sockets are not checked by these gates; only the visual preview was inspected.
5. Not run: the optional Godot FBX import test (skipped by brief), and any in-game smoke (`smoke_test.tscn`, `--quick-test`), which needs the Stage 1+ scene. Visual checks above are the PNG previews only.

## Scratch files

`ASSETS\tools\asset-pipeline\_p1a_tmp\`: groups.mjs, samp.mjs, ext.mjs, list.mjs, list2.mjs, pref.mjs, b6reason.mjs, rnd.mjs, dirs.mjs, wavparse.mjs, plan.mjs, plan2.mjs, ops.json, apply.mjs, docs2.mjs, audit.mjs.
