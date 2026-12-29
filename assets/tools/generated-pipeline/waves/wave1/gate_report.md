# Wave 1 Gate Report — Lane W1-O (QC / quality gate)

Generated: 2026-12-29 (final files; builders settled 15:14Z, audit 15:15–15:22Z)

## Counts

- Requested: **72**
- Present: **72** (all 14 folders, lod0 + lod1 + sidecar)
- check_asset.mjs: **72/72 PASS** (14/14 folders exit 0)
- verify-glb.mjs --profile vcol: **72/72 PASS** (14/14 folders exit 0; 144 files)
- QC sheets inspected: **72/72** LOD0 sheets (+ **8/8** LOD1 centrepiece sheets), all fresh vs final GLBs
- Sidecar metadata audit: **72/72 ok** (aether_use, wave:1, lane, tags, attach_bone on UAL-65 for all wearables, attach_offset_m, socket_role, pivot booleans match LOD0+LOD1 nodes; no break_pair)
- **Verdicts: 72 PASS / 0 REJECT**
- Missing: **none**

## hero_ringwright

check_asset: `check_asset: 7/7 passed, 0 failed` | verify-glb: `14/14 file(s) passed the asset contract.`

| asset | lod0 | lod1 | ratio | size (m) | min_y | check | sheet | verdict | issue/fix |
|---|---:|---:|---:|---|---:|---|---|---|---|
| ringwright_chakram | 1172 | 512 | 43.7% | 0.48x0.52x0.10 | — (wearable) | PASS | y | PASS | Crescent chakram, brass hub, teal rim serration; reads in all 4 views. |
| ringwright_chakram_large | 1640 | 708 | 43.2% | 0.87x0.92x0.14 | — (wearable) | PASS | y | PASS | ok |
| ringwright_halo | 1496 | 616 | 41.2% | 0.89x0.89x0.16 | — (wearable) | PASS | y | PASS | ok |
| ringwright_wrist_ring_l | 516 | 196 | 38% | 0.20x0.09x0.20 | — (wearable) | PASS | y | PASS | ok |
| ringwright_wrist_ring_r | 552 | 208 | 37.7% | 0.21x0.09x0.21 | — (wearable) | PASS | y | PASS | ok |
| ringwright_chest_sun | 860 | 416 | 48.4% | 0.38x0.38x0.10 | — (wearable) | PASS | y | PASS | ok |
| ringwright_pauldron_l | 1396 | 508 | 36.4% | 0.43x0.32x0.39 | — (wearable) | PASS | y | PASS | Dome shell with linen inner liner visible at bottom edge; coherent. |

## hero_rootcaller

check_asset: `check_asset: 7/7 passed, 0 failed` | verify-glb: `14/14 file(s) passed the asset contract.`

| asset | lod0 | lod1 | ratio | size (m) | min_y | check | sheet | verdict | issue/fix |
|---|---:|---:|---:|---|---:|---|---|---|---|
| rootcaller_gauntlet_l | 1210 | 600 | 49.6% | 0.31x0.36x0.31 | — (wearable) | PASS | y | PASS | ok |
| rootcaller_gauntlet_r | 1186 | 600 | 50.6% | 0.31x0.36x0.32 | — (wearable) | PASS | y | PASS | ok |
| rootcaller_root_pauldron | 930 | 404 | 43.4% | 0.55x0.52x0.42 | — (wearable) | PASS | y | PASS | ok |
| rootcaller_seed_pod_belt | 1582 | 668 | 42.2% | 0.5x0.23x0.48 | — (wearable) | PASS | y | PASS | ok |
| rootcaller_thorn_crown | 890 | 436 | 49% | 0.29x0.2x0.27 | — (wearable) | PASS | y | PASS | ok |
| rootcaller_stone_bracer | 764 | 384 | 50.3% | 0.23x0.29x0.24 | — (wearable) | PASS | y | PASS | ok |
| rootcaller_back_roots | 918 | 512 | 55.8% | 0.72x0.69x0.28 | — (wearable) | PASS | y | PASS | ok |

## hero_hexhand

check_asset: `check_asset: 7/7 passed, 0 failed` | verify-glb: `14/14 file(s) passed the asset contract.`

| asset | lod0 | lod1 | ratio | size (m) | min_y | check | sheet | verdict | issue/fix |
|---|---:|---:|---:|---|---:|---|---|---|---|
| hexhand_card_holster | 1356 | 600 | 44.2% | 0.43x0.25x0.29 | — (wearable) | PASS | y | PASS | ok |
| hexhand_card_fan | 1304 | 620 | 47.5% | 0.57x0.43x0.07 | — (wearable) | PASS | y | PASS | ok |
| hexhand_card | 556 | 212 | 38.1% | 0.16x0.22x0.03 | — (wearable) | PASS | y | PASS | ok |
| hexhand_staff_head | 824 | 386 | 46.8% | 0.35x0.39x0.13 | — (wearable) | PASS | y | PASS | ok |
| hexhand_half_cape | 1212 | 476 | 39.3% | 0.64x0.83x0.21 | — (wearable) | PASS | y | PASS | Tattered plum panels with magenta edge + brass hex clasp; intentional panel gaps. |
| hexhand_collar | 864 | 368 | 42.6% | 0.39x0.27x0.34 | — (wearable) | PASS | y | PASS | ok |
| hexhand_arcane_orb | 824 | 412 | 50% | 0.17x0.21x0.17 | — (wearable) | PASS | y | PASS | ok |

## hero_wearables

check_asset: `check_asset: 5/5 passed, 0 failed` | verify-glb: `10/10 file(s) passed the asset contract.`

| asset | lod0 | lod1 | ratio | size (m) | min_y | check | sheet | verdict | issue/fix |
|---|---:|---:|---:|---|---:|---|---|---|---|
| hero_shoulder_plate_l | 804 | 312 | 38.8% | 0.45x0.3x0.44 | — (wearable) | PASS | y | PASS | ok |
| hero_shoulder_plate_r | 872 | 328 | 37.6% | 0.45x0.32x0.45 | — (wearable) | PASS | y | PASS | ok |
| hero_rocket_pack | 1528 | 768 | 50.3% | 0.55x0.54x0.30 | — (wearable) | PASS | y | PASS | ok |
| hero_utility_belt | 1488 | 588 | 39.5% | 0.53x0.19x0.46 | — (wearable) | PASS | y | PASS | ok |
| hero_cape_short | 1372 | 564 | 41.1% | 0.71x0.88x0.22 | — (wearable) | PASS | y | PASS | ok |

## hero_cores_plates

check_asset: `check_asset: 7/7 passed, 0 failed` | verify-glb: `14/14 file(s) passed the asset contract.`

| asset | lod0 | lod1 | ratio | size (m) | min_y | check | sheet | verdict | issue/fix |
|---|---:|---:|---:|---|---:|---|---|---|---|
| hero_mark_core_small | 492 | 176 | 35.8% | 0.13x0.15x0.06 | — (wearable) | PASS | y | PASS | ok |
| hero_mark_core_large | 840 | 300 | 35.7% | 0.26x0.23x0.08 | — (wearable) | PASS | y | PASS | ok |
| hero_boot_greave_l | 856 | 336 | 39.3% | 0.23x0.42x0.27 | — (wearable) | PASS | y | PASS | ok |
| hero_boot_greave_r | 1040 | 428 | 41.2% | 0.24x0.42x0.27 | — (wearable) | PASS | y | PASS | ok |
| boss_break_plate_a | 788 | 428 | 54.3% | 0.74x0.47x0.60 | 0.000 | PASS | y | PASS | ok |
| boss_break_plate_b | 972 | 372 | 38.3% | 1.00x0.71x0.87 | 0.000 | PASS | y | PASS | ok |
| boss_break_plate_c | 1232 | 528 | 42.9% | 1.39x0.89x1.19 | 0.000 (check) | PASS | y | PASS | Orange sun emblem; two small base lumps read as rubble/feet; back broken facet. |

## lair_hive

check_asset: `check_asset: 7/7 passed, 0 failed` | verify-glb: `14/14 file(s) passed the asset contract.`

| asset | lod0 | lod1 | ratio | size (m) | min_y | check | sheet | verdict | issue/fix |
|---|---:|---:|---:|---|---:|---|---|---|---|
| lair_hive_gate | 2958 | 1154 | 39% | 5.28x4.61x1.7 | 0.000 (check) | PASS | y | PASS | ok |
| lair_hive_pod_cluster | 2168 | 822 | 37.9% | 2.22x2.36x2.37 | 0.000 (check) | PASS | y | PASS | Tan pod cluster on blue base with amber hex emblem. |
| lair_hive_pillar | 2118 | 962 | 45.4% | 1.4x5.01x1.38 | 0.000 (check) | PASS | y | PASS | ok |
| lair_hive_sac | 1536 | 618 | 40.2% | 1.47x1.77x1.37 | 0.000 (check) | PASS | y | PASS | ok |
| lair_hive_ribcage_arch | 2416 | 980 | 40.6% | 4.3x3.81x1.58 | 0.000 (check) | PASS | y | PASS | Blue ribcage arch with hanging tendons; passable opening. |
| lair_hive_defender_throne | 2086 | 822 | 39.4% | 2.63x2.82x2.04 | 0.000 (check) | PASS | y | PASS | ok |
| trophy_hive_heart | 1680 | 656 | 39% | 1.06x1.21x0.93 | 0.000 (check) | PASS | y | PASS | ok |

## lair_archon

check_asset: `check_asset: 7/7 passed, 0 failed` | verify-glb: `14/14 file(s) passed the asset contract.`

| asset | lod0 | lod1 | ratio | size (m) | min_y | check | sheet | verdict | issue/fix |
|---|---:|---:|---:|---|---:|---|---|---|---|
| lair_archon_gate | 2732 | 1352 | 49.5% | 5.08x4.79x1.86 | 0.000 | PASS | y | PASS | ok |
| lair_archon_pylon | 2152 | 840 | 39% | 1.50x4.48x1.50 | 0.000 | PASS | y | PASS | ok |
| lair_archon_mirror_shard | 1700 | 848 | 49.9% | 1.87x3.17x1.23 | 0.000 | PASS | y | PASS | Fractured mirror shard in brass frame on rubble base; readable. |
| lair_archon_plinth | 1908 | 996 | 52.2% | 2.23x0.94x2.23 | 0.000 | PASS | y | PASS | ok |
| lair_archon_rune_ring | 1696 | 880 | 51.9% | 4.20x0.04x4.20 | 0.000 | PASS | y | PASS | Flat 4.2 m ground rune ring (4 cm thick), segmented rune dashes; reads as floor ring. |
| trophy_archon_halo | 1504 | 656 | 43.6% | 1.48x1.40x0.51 | 0.000 | PASS | y | PASS | ok |
| trophy_archon_mask | 1320 | 600 | 45.5% | 0.77x1.12x0.60 | 0.000 | PASS | y | PASS | Gold face bars are stylized/crossing but attached; mask silhouette reads. |

## lair_colossus

check_asset: `check_asset: 4/4 passed, 0 failed` | verify-glb: `8/8 file(s) passed the asset contract.`

| asset | lod0 | lod1 | ratio | size (m) | min_y | check | sheet | verdict | issue/fix |
|---|---:|---:|---:|---|---:|---|---|---|---|
| lair_colossus_chain | 1848 | 984 | 53.2% | 6.62x0.72x1.76 | 0.000 | PASS | y | PASS | ok |
| lair_colossus_broken_plate | 1932 | 1024 | 53% | 4.47x2.35x2.59 | 0.000 | PASS | y | PASS | ok |
| lair_colossus_chime | 2952 | 1676 | 56.8% | 2.77x3.81x1.92 | 0.000 | PASS | y | PASS | ok |
| lair_colossus_shackle | 2136 | 1200 | 56.2% | 3.14x2.42x2.47 | 0.000 | PASS | y | PASS | ok |

## colossus_plates

check_asset: `check_asset: 4/4 passed, 0 failed` | verify-glb: `8/8 file(s) passed the asset contract.`

| asset | lod0 | lod1 | ratio | size (m) | min_y | check | sheet | verdict | issue/fix |
|---|---:|---:|---:|---|---:|---|---|---|---|
| boss_armor_plate_a | 1142 | 616 | 53.9% | 2.2x1.8x0.9 | 0.000 (check) | PASS | y | PASS | ok |
| boss_armor_plate_b | 1074 | 560 | 52.1% | 1.6x1.3x0.8 | 0.000 (check) | PASS | y | PASS | ok |
| boss_armor_plate_c | 1658 | 848 | 51.1% | 2.7x2.2x1 | 0.000 (check) | PASS | y | PASS | ok |
| trophy_colossus_core | 1678 | 772 | 46% | 1.2x1.6x1 | 0.000 (check) | PASS | y | PASS | ok |

## lair_chieftain

check_asset: `check_asset: 5/5 passed, 0 failed` | verify-glb: `10/10 file(s) passed the asset contract.`

| asset | lod0 | lod1 | ratio | size (m) | min_y | check | sheet | verdict | issue/fix |
|---|---:|---:|---:|---|---:|---|---|---|---|
| lair_raid_war_tent | 3364 | 1416 | 42.1% | 5.33x3.81x4.79 | 0.000 | PASS | y | PASS | A-frame patchwork tent with red pictograms; entrance opening clear. |
| lair_raid_totem | 2660 | 992 | 37.3% | 1.73x4.60x1.49 | 0.000 | PASS | y | PASS | ok |
| lair_raid_war_drum | 2200 | 852 | 38.7% | 1.57x1.55x1.39 | 0.000 | PASS | y | PASS | ok |
| lair_raid_weapon_rack | 2362 | 1268 | 53.7% | 2.28x2.21x0.84 | 0.000 | PASS | y | PASS | ok |
| trophy_chieftain_horn | 1314 | 538 | 40.9% | 1.05x1.17x0.63 | 0.000 | PASS | y | PASS | ok |

## lair_imp

check_asset: `check_asset: 3/3 passed, 0 failed` | verify-glb: `6/6 file(s) passed the asset contract.`

| asset | lod0 | lod1 | ratio | size (m) | min_y | check | sheet | verdict | issue/fix |
|---|---:|---:|---:|---|---:|---|---|---|---|
| lair_imp_cage_pile | 2014 | 1120 | 55.6% | 2.52x2.72x2.13 | 0.000 | PASS | y | PASS | ok |
| lair_imp_standard | 1480 | 756 | 51.1% | 1.64x3.21x0.64 | 0.000 | PASS | y | PASS | Banner painted with imp-face pictogram (no text/letters). |
| trophy_imp_crown | 1416 | 770 | 54.4% | 0.92x0.87x0.79 | 0.000 | PASS | y | PASS | ok |

## lair_aegis

check_asset: `check_asset: 3/3 passed, 0 failed` | verify-glb: `6/6 file(s) passed the asset contract.`

| asset | lod0 | lod1 | ratio | size (m) | min_y | check | sheet | verdict | issue/fix |
|---|---:|---:|---:|---|---:|---|---|---|---|
| lair_aegis_statue | 3488 | 1448 | 41.5% | 1.94x3.8x1.65 | 0.000 (check) | PASS | y | PASS | ok |
| lair_aegis_shield_rack | 3128 | 1258 | 40.2% | 2.6x2.4x1.07 | 0.000 (check) | PASS | y | PASS | ok |
| trophy_aegis_shield | 1964 | 732 | 37.3% | 1.24x1.6x0.57 | 0.000 (check) | PASS | y | PASS | ok |

## lair_dino

check_asset: `check_asset: 3/3 passed, 0 failed` | verify-glb: `6/6 file(s) passed the asset contract.`

| asset | lod0 | lod1 | ratio | size (m) | min_y | check | sheet | verdict | issue/fix |
|---|---:|---:|---:|---|---:|---|---|---|---|
| lair_dino_ribcage | 3206 | 1430 | 44.6% | 5.92x3.79x1.79 | 0.000 | PASS | y | PASS | Bone arch with banners, passable; readable. |
| lair_dino_nest | 2864 | 1302 | 45.5% | 3.13x1.17x3.08 | 0.000 | PASS | y | PASS | ok |
| trophy_dino_tooth | 1276 | 564 | 44.2% | 0.72x1.29x0.61 | 0.000 | PASS | y | PASS | ok |

## lair_mech

check_asset: `check_asset: 3/3 passed, 0 failed` | verify-glb: `6/6 file(s) passed the asset contract.`

| asset | lod0 | lod1 | ratio | size (m) | min_y | check | sheet | verdict | issue/fix |
|---|---:|---:|---:|---|---:|---|---|---|---|
| lair_mech_cable_stack | 2824 | 1316 | 46.6% | 2.53x2.19x1.91 | 0.000 | PASS | y | PASS | Cable reel with snaking cable to socket + red spark tip; reads. |
| lair_mech_engine_block | 3168 | 1396 | 44.1% | 3.20x2.81x2.02 | 0.000 | PASS | y | PASS | ok |
| trophy_mech_core | 2116 | 1000 | 47.3% | 1.03x1.44x0.93 | 0.000 (check) | PASS | y | PASS | ok |

## Rejects

None. All 72 assets passed validators, sidecar audit and strict 4-view visual audit (silhouette, joins, palette, grounding/scale, declared pivots visible and sensible).

## Missing

None. All 72 expected assets present in the 14 folders.

## LOD1 centrepiece sheets (8/8 inspected, silhouette holds)

- `_work/generated_assets/gate/lod1_lair_hive_gate.png` — PASS (39.0%)
- `_work/generated_assets/gate/lod1_lair_hive_pillar.png` — PASS (45.4%)
- `_work/generated_assets/gate/lod1_lair_hive_ribcage_arch.png` — PASS (40.6%; hanging tendons reduced to 4 thin sticks, arch silhouette intact)
- `_work/generated_assets/gate/lod1_lair_aegis_statue.png` — PASS (41.5%)
- `_work/generated_assets/gate/lod1_lair_raid_war_tent.png` — PASS (42.1%)
- `_work/generated_assets/gate/lod1_lair_mech_engine_block.png` — PASS (44.1%)
- `_work/generated_assets/gate/lod1_lair_colossus_chime.png` — PASS (56.8%)
- `_work/generated_assets/gate/lod1_lair_colossus_broken_plate.png` — PASS (52.3%)

## Evidence

Polling (roster check every ~35 s; all 72 complete at 15:06:51Z):
```
15:06:51 present=72/72 ... (poll log in _work/generated_assets/gate/)
```

Validators (re-run on final files after builders settled at 15:14Z):
```
node assets/tools/generated-pipeline/check_asset.mjs aether/assets/models/generated/hero_ringwright -> exit 0 | check_asset: 7/7 passed, 0 failed
node assets/tools/generated-pipeline/verify-glb.mjs aether/assets/models/generated/hero_ringwright --profile vcol -> exit 0 | 14/14 file(s) passed the asset contract.
node assets/tools/generated-pipeline/check_asset.mjs aether/assets/models/generated/hero_rootcaller -> exit 0 | check_asset: 7/7 passed, 0 failed
node assets/tools/generated-pipeline/verify-glb.mjs aether/assets/models/generated/hero_rootcaller --profile vcol -> exit 0 | 14/14 file(s) passed the asset contract.
node assets/tools/generated-pipeline/check_asset.mjs aether/assets/models/generated/hero_hexhand -> exit 0 | check_asset: 7/7 passed, 0 failed
node assets/tools/generated-pipeline/verify-glb.mjs aether/assets/models/generated/hero_hexhand --profile vcol -> exit 0 | 14/14 file(s) passed the asset contract.
node assets/tools/generated-pipeline/check_asset.mjs aether/assets/models/generated/hero_wearables -> exit 0 | check_asset: 5/5 passed, 0 failed
node assets/tools/generated-pipeline/verify-glb.mjs aether/assets/models/generated/hero_wearables --profile vcol -> exit 0 | 10/10 file(s) passed the asset contract.
node assets/tools/generated-pipeline/check_asset.mjs aether/assets/models/generated/hero_cores_plates -> exit 0 | check_asset: 7/7 passed, 0 failed
node assets/tools/generated-pipeline/verify-glb.mjs aether/assets/models/generated/hero_cores_plates --profile vcol -> exit 0 | 14/14 file(s) passed the asset contract.
node assets/tools/generated-pipeline/check_asset.mjs aether/assets/models/generated/lair_hive -> exit 0 | check_asset: 7/7 passed, 0 failed
node assets/tools/generated-pipeline/verify-glb.mjs aether/assets/models/generated/lair_hive --profile vcol -> exit 0 | 14/14 file(s) passed the asset contract.
node assets/tools/generated-pipeline/check_asset.mjs aether/assets/models/generated/lair_archon -> exit 0 | check_asset: 7/7 passed, 0 failed
node assets/tools/generated-pipeline/verify-glb.mjs aether/assets/models/generated/lair_archon --profile vcol -> exit 0 | 14/14 file(s) passed the asset contract.
node assets/tools/generated-pipeline/check_asset.mjs aether/assets/models/generated/lair_colossus -> exit 0 | check_asset: 4/4 passed, 0 failed
node assets/tools/generated-pipeline/verify-glb.mjs aether/assets/models/generated/lair_colossus --profile vcol -> exit 0 | 8/8 file(s) passed the asset contract.
node assets/tools/generated-pipeline/check_asset.mjs aether/assets/models/generated/colossus_plates -> exit 0 | check_asset: 4/4 passed, 0 failed
node assets/tools/generated-pipeline/verify-glb.mjs aether/assets/models/generated/colossus_plates --profile vcol -> exit 0 | 8/8 file(s) passed the asset contract.
node assets/tools/generated-pipeline/check_asset.mjs aether/assets/models/generated/lair_chieftain -> exit 0 | check_asset: 5/5 passed, 0 failed
node assets/tools/generated-pipeline/verify-glb.mjs aether/assets/models/generated/lair_chieftain --profile vcol -> exit 0 | 10/10 file(s) passed the asset contract.
node assets/tools/generated-pipeline/check_asset.mjs aether/assets/models/generated/lair_imp -> exit 0 | check_asset: 3/3 passed, 0 failed
node assets/tools/generated-pipeline/verify-glb.mjs aether/assets/models/generated/lair_imp --profile vcol -> exit 0 | 6/6 file(s) passed the asset contract.
node assets/tools/generated-pipeline/check_asset.mjs aether/assets/models/generated/lair_aegis -> exit 0 | check_asset: 3/3 passed, 0 failed
node assets/tools/generated-pipeline/verify-glb.mjs aether/assets/models/generated/lair_aegis --profile vcol -> exit 0 | 6/6 file(s) passed the asset contract.
node assets/tools/generated-pipeline/check_asset.mjs aether/assets/models/generated/lair_dino -> exit 0 | check_asset: 3/3 passed, 0 failed
node assets/tools/generated-pipeline/verify-glb.mjs aether/assets/models/generated/lair_dino --profile vcol -> exit 0 | 6/6 file(s) passed the asset contract.
node assets/tools/generated-pipeline/check_asset.mjs aether/assets/models/generated/lair_mech -> exit 0 | check_asset: 3/3 passed, 0 failed
node assets/tools/generated-pipeline/verify-glb.mjs aether/assets/models/generated/lair_mech --profile vcol -> exit 0 | 6/6 file(s) passed the asset contract.
```

QC renders (all through 3-slot queue `assets/tools/generated-pipeline/qc_run.sh`, `-P 3`, never godot directly, no `--import`):
```
QC_GLB=res://assets/models/generated/<folder>/<name>/<name>_lod0.glb \
QC_OUT=/home/main/Documents/Aether-Game/_work/generated_assets/<folder>/<name>_qc.png \
QC_LABEL=<name> \
assets/tools/generated-pipeline/qc_run.sh --path aether --rendering-driver vulkan --resolution 1280x960 res://tools/generated_qc/qc_turntable.tscn
# 46 stale-missing QC sheets re-rendered + 8 LOD1 sheets (_lod1.glb) rendered to _work/generated_assets/gate/lod1_<name>.png: 54/54 rc=0
QC_TURNTABLE ok label=lair_aegis_statue glb=res://assets/models/generated/lair_aegis/lair_aegis_statue/lair_aegis_statue_lod1.glb out=/home/main/Documents/Aether-Game/_work/generated_assets/gate/lod1_lair_aegis_statue.png size_m=1.96,3.80,1.64 min_y=0.000
QC_TURNTABLE ok label=lair_colossus_broken_plate glb=res://assets/models/generated/lair_colossus/lair_colossus_broken_plate/lair_colossus_broken_plate_lod1.glb out=/home/main/Documents/Aether-Game/_work/generated_assets/gate/lod1_lair_colossus_broken_plate.png size_m=4.48,2.34,2.61 min_y=0.000
QC_TURNTABLE ok label=lair_colossus_chime glb=res://assets/models/generated/lair_colossus/lair_colossus_chime/lair_colossus_chime_lod1.glb out=/home/main/Documents/Aether-Game/_work/generated_assets/gate/lod1_lair_colossus_chime.png size_m=2.77,3.81,1.92 min_y=0.000
QC_TURNTABLE ok label=lair_hive_gate glb=res://assets/models/generated/lair_hive/lair_hive_gate/lair_hive_gate_lod1.glb out=/home/main/Documents/Aether-Game/_work/generated_assets/gate/lod1_lair_hive_gate.png size_m=5.16,4.61,1.62 min_y=0.000
QC_TURNTABLE ok label=lair_hive_pillar glb=res://assets/models/generated/lair_hive/lair_hive_pillar/lair_hive_pillar_lod1.glb out=/home/main/Documents/Aether-Game/_work/generated_assets/gate/lod1_lair_hive_pillar.png size_m=1.37,5.01,1.33 min_y=0.000
QC_TURNTABLE ok label=lair_hive_ribcage_arch glb=res://assets/models/generated/lair_hive/lair_hive_ribcage_arch/lair_hive_ribcage_arch_lod1.glb out=/home/main/Documents/Aether-Game/_work/generated_assets/gate/lod1_lair_hive_ribcage_arch.png size_m=4.29,3.81,1.53 min_y=0.000
QC_TURNTABLE ok label=lair_mech_engine_block glb=res://assets/models/generated/lair_mech/lair_mech_engine_block/lair_mech_engine_block_lod1.glb out=/home/main/Documents/Aether-Game/_work/generated_assets/gate/lod1_lair_mech_engine_block.png size_m=3.21,2.81,2.02 min_y=0.000
QC_TURNTABLE ok label=lair_raid_war_tent glb=res://assets/models/generated/lair_chieftain/lair_raid_war_tent/lair_raid_war_tent_lod1.glb out=/home/main/Documents/Aether-Game/_work/generated_assets/gate/lod1_lair_raid_war_tent.png size_m=5.24,3.81,4.79 min_y=0.000
QC_TURNTABLE ok label=boss_break_plate_a glb=res://assets/models/generated/hero_cores_plates/boss_break_plate_a/boss_break_plate_a_lod0.glb out=/home/main/Documents/Aether-Game/_work/generated_assets/hero_cores_plates/boss_break_plate_a_qc.png size_m=0.74,0.47,0.60 min_y=0.000
QC_TURNTABLE ok label=boss_break_plate_b glb=res://assets/models/generated/hero_cores_plates/boss_break_plate_b/boss_break_plate_b_lod0.glb out=/home/main/Documents/Aether-Game/_work/generated_assets/hero_cores_plates/boss_break_plate_b_qc.png size_m=1.00,0.71,0.87 min_y=0.000
QC_TURNTABLE ok label=hero_boot_greave_l glb=res://assets/models/generated/hero_cores_plates/hero_boot_greave_l/hero_boot_greave_l_lod0.glb out=/home/main/Documents/Aether-Game/_work/generated_assets/hero_cores_plates/hero_boot_greave_l_qc.png size_m=0.23,0.42,0.27 min_y=-0.208
QC_TURNTABLE ok label=hero_boot_greave_r glb=res://assets/models/generated/hero_cores_plates/hero_boot_greave_r/hero_boot_greave_r_lod0.glb out=/home/main/Documents/Aether-Game/_work/generated_assets/hero_cores_plates/hero_boot_greave_r_qc.png size_m=0.24,0.42,0.27 min_y=-0.208
QC_TURNTABLE ok label=hero_cape_short glb=res://assets/models/generated/hero_wearables/hero_cape_short/hero_cape_short_lod0.glb out=/home/main/Documents/Aether-Game/_work/generated_assets/hero_wearables/hero_cape_short_qc.png size_m=0.71,0.88,0.22 min_y=-0.822
QC_TURNTABLE ok label=hero_mark_core_large glb=res://assets/models/generated/hero_cores_plates/hero_mark_core_large/hero_mark_core_large_lod0.glb out=/home/main/Documents/Aether-Game/_work/generated_assets/hero_cores_plates/hero_mark_core_large_qc.png size_m=0.26,0.23,0.08 min_y=-0.115
QC_TURNTABLE ok label=hero_mark_core_small glb=res://assets/models/generated/hero_cores_plates/hero_mark_core_small/hero_mark_core_small_lod0.glb out=/home/main/Documents/Aether-Game/_work/generated_assets/hero_cores_plates/hero_mark_core_small_qc.png size_m=0.13,0.15,0.06 min_y=-0.067
QC_TURNTABLE ok label=hero_rocket_pack glb=res://assets/models/generated/hero_wearables/hero_rocket_pack/hero_rocket_pack_lod0.glb out=/home/main/Documents/Aether-Game/_work/generated_assets/hero_wearables/hero_rocket_pack_qc.png size_m=0.55,0.54,0.30 min_y=-0.258
QC_TURNTABLE ok label=hero_utility_belt glb=res://assets/models/generated/hero_wearables/hero_utility_belt/hero_utility_belt_lod0.glb out=/home/main/Documents/Aether-Game/_work/generated_assets/hero_wearables/hero_utility_belt_qc.png size_m=0.53,0.19,0.46 min_y=-0.113
QC_TURNTABLE ok label=hexhand_arcane_orb glb=res://assets/models/generated/hero_hexhand/hexhand_arcane_orb/hexhand_arcane_orb_lod0.glb out=/home/main/Documents/Aether-Game/_work/generated_assets/hero_hexhand/hexhand_arcane_orb_qc.png size_m=0.17,0.21,0.17 min_y=0.000
QC_TURNTABLE ok label=hexhand_card glb=res://assets/models/generated/hero_hexhand/hexhand_card/hexhand_card_lod0.glb out=/home/main/Documents/Aether-Game/_work/generated_assets/hero_hexhand/hexhand_card_qc.png size_m=0.16,0.22,0.03 min_y=0.000
QC_TURNTABLE ok label=hexhand_card_fan glb=res://assets/models/generated/hero_hexhand/hexhand_card_fan/hexhand_card_fan_lod0.glb out=/home/main/Documents/Aether-Game/_work/generated_assets/hero_hexhand/hexhand_card_fan_qc.png size_m=0.57,0.43,0.07 min_y=0.002
QC_TURNTABLE ok label=hexhand_card_holster glb=res://assets/models/generated/hero_hexhand/hexhand_card_holster/hexhand_card_holster_lod0.glb out=/home/main/Documents/Aether-Game/_work/generated_assets/hero_hexhand/hexhand_card_holster_qc.png size_m=0.43,0.25,0.29 min_y=-0.103
QC_TURNTABLE ok label=hexhand_collar glb=res://assets/models/generated/hero_hexhand/hexhand_collar/hexhand_collar_lod0.glb out=/home/main/Documents/Aether-Game/_work/generated_assets/hero_hexhand/hexhand_collar_qc.png size_m=0.39,0.27,0.34 min_y=-0.003
QC_TURNTABLE ok label=hexhand_half_cape glb=res://assets/models/generated/hero_hexhand/hexhand_half_cape/hexhand_half_cape_lod0.glb out=/home/main/Documents/Aether-Game/_work/generated_assets/hero_hexhand/hexhand_half_cape_qc.png size_m=0.64,0.83,0.21 min_y=-0.787
QC_TURNTABLE ok label=hexhand_staff_head glb=res://assets/models/generated/hero_hexhand/hexhand_staff_head/hexhand_staff_head_lod0.glb out=/home/main/Documents/Aether-Game/_work/generated_assets/hero_hexhand/hexhand_staff_head_qc.png size_m=0.35,0.39,0.13 min_y=0.000
QC_TURNTABLE ok label=lair_archon_gate glb=res://assets/models/generated/lair_archon/lair_archon_gate/lair_archon_gate_lod0.glb out=/home/main/Documents/Aether-Game/_work/generated_assets/lair_archon/lair_archon_gate_qc.png size_m=5.08,4.79,1.86 min_y=0.000
QC_TURNTABLE ok label=lair_archon_mirror_shard glb=res://assets/models/generated/lair_archon/lair_archon_mirror_shard/lair_archon_mirror_shard_lod0.glb out=/home/main/Documents/Aether-Game/_work/generated_assets/lair_archon/lair_archon_mirror_shard_qc.png size_m=1.87,3.17,1.23 min_y=0.000
QC_TURNTABLE ok label=lair_archon_plinth glb=res://assets/models/generated/lair_archon/lair_archon_plinth/lair_archon_plinth_lod0.glb out=/home/main/Documents/Aether-Game/_work/generated_assets/lair_archon/lair_archon_plinth_qc.png size_m=2.23,0.94,2.23 min_y=0.000
QC_TURNTABLE ok label=lair_archon_pylon glb=res://assets/models/generated/lair_archon/lair_archon_pylon/lair_archon_pylon_lod0.glb out=/home/main/Documents/Aether-Game/_work/generated_assets/lair_archon/lair_archon_pylon_qc.png size_m=1.50,4.48,1.50 min_y=0.000
QC_TURNTABLE ok label=lair_archon_rune_ring glb=res://assets/models/generated/lair_archon/lair_archon_rune_ring/lair_archon_rune_ring_lod0.glb out=/home/main/Documents/Aether-Game/_work/generated_assets/lair_archon/lair_archon_rune_ring_qc.png size_m=4.20,0.04,4.20 min_y=0.000
QC_TURNTABLE ok label=lair_colossus_broken_plate glb=res://assets/models/generated/lair_colossus/lair_colossus_broken_plate/lair_colossus_broken_plate_lod0.glb out=/home/main/Documents/Aether-Game/_work/generated_assets/lair_colossus/lair_colossus_broken_plate_qc.png size_m=4.47,2.35,2.59 min_y=0.000
QC_TURNTABLE ok label=lair_colossus_chain glb=res://assets/models/generated/lair_colossus/lair_colossus_chain/lair_colossus_chain_lod0.glb out=/home/main/Documents/Aether-Game/_work/generated_assets/lair_colossus/lair_colossus_chain_qc.png size_m=6.62,0.72,1.76 min_y=0.000
QC_TURNTABLE ok label=lair_colossus_chime glb=res://assets/models/generated/lair_colossus/lair_colossus_chime/lair_colossus_chime_lod0.glb out=/home/main/Documents/Aether-Game/_work/generated_assets/lair_colossus/lair_colossus_chime_qc.png size_m=2.77,3.81,1.92 min_y=0.000
QC_TURNTABLE ok label=lair_colossus_shackle glb=res://assets/models/generated/lair_colossus/lair_colossus_shackle/lair_colossus_shackle_lod0.glb out=/home/main/Documents/Aether-Game/_work/generated_assets/lair_colossus/lair_colossus_shackle_qc.png size_m=3.14,2.42,2.47 min_y=0.000
QC_TURNTABLE ok label=lair_dino_nest glb=res://assets/models/generated/lair_dino/lair_dino_nest/lair_dino_nest_lod0.glb out=/home/main/Documents/Aether-Game/_work/generated_assets/lair_dino/lair_dino_nest_qc.png size_m=3.13,1.17,3.08 min_y=0.000
QC_TURNTABLE ok label=lair_dino_ribcage glb=res://assets/models/generated/lair_dino/lair_dino_ribcage/lair_dino_ribcage_lod0.glb out=/home/main/Documents/Aether-Game/_work/generated_assets/lair_dino/lair_dino_ribcage_qc.png size_m=5.92,3.79,1.79 min_y=0.000
QC_TURNTABLE ok label=lair_imp_cage_pile glb=res://assets/models/generated/lair_imp/lair_imp_cage_pile/lair_imp_cage_pile_lod0.glb out=/home/main/Documents/Aether-Game/_work/generated_assets/lair_imp/lair_imp_cage_pile_qc.png size_m=2.52,2.72,2.13 min_y=0.000
QC_TURNTABLE ok label=lair_imp_standard glb=res://assets/models/generated/lair_imp/lair_imp_standard/lair_imp_standard_lod0.glb out=/home/main/Documents/Aether-Game/_work/generated_assets/lair_imp/lair_imp_standard_qc.png size_m=1.64,3.21,0.64 min_y=0.000
QC_TURNTABLE ok label=lair_mech_cable_stack glb=res://assets/models/generated/lair_mech/lair_mech_cable_stack/lair_mech_cable_stack_lod0.glb out=/home/main/Documents/Aether-Game/_work/generated_assets/lair_mech/lair_mech_cable_stack_qc.png size_m=2.53,2.19,1.91 min_y=0.000
QC_TURNTABLE ok label=lair_mech_engine_block glb=res://assets/models/generated/lair_mech/lair_mech_engine_block/lair_mech_engine_block_lod0.glb out=/home/main/Documents/Aether-Game/_work/generated_assets/lair_mech/lair_mech_engine_block_qc.png size_m=3.20,2.81,2.02 min_y=0.000
QC_TURNTABLE ok label=lair_raid_totem glb=res://assets/models/generated/lair_chieftain/lair_raid_totem/lair_raid_totem_lod0.glb out=/home/main/Documents/Aether-Game/_work/generated_assets/lair_chieftain/lair_raid_totem_qc.png size_m=1.73,4.60,1.49 min_y=0.000
QC_TURNTABLE ok label=lair_raid_war_drum glb=res://assets/models/generated/lair_chieftain/lair_raid_war_drum/lair_raid_war_drum_lod0.glb out=/home/main/Documents/Aether-Game/_work/generated_assets/lair_chieftain/lair_raid_war_drum_qc.png size_m=1.57,1.55,1.39 min_y=0.000
QC_TURNTABLE ok label=lair_raid_war_tent glb=res://assets/models/generated/lair_chieftain/lair_raid_war_tent/lair_raid_war_tent_lod0.glb out=/home/main/Documents/Aether-Game/_work/generated_assets/lair_chieftain/lair_raid_war_tent_qc.png size_m=5.33,3.81,4.79 min_y=0.000
QC_TURNTABLE ok label=lair_raid_weapon_rack glb=res://assets/models/generated/lair_chieftain/lair_raid_weapon_rack/lair_raid_weapon_rack_lod0.glb out=/home/main/Documents/Aether-Game/_work/generated_assets/lair_chieftain/lair_raid_weapon_rack_qc.png size_m=2.28,2.21,0.84 min_y=0.000
QC_TURNTABLE ok label=ringwright_chakram glb=res://assets/models/generated/hero_ringwright/ringwright_chakram/ringwright_chakram_lod0.glb out=/home/main/Documents/Aether-Game/_work/generated_assets/hero_ringwright/ringwright_chakram_qc.png size_m=0.48,0.52,0.10 min_y=-0.262
QC_TURNTABLE ok label=ringwright_chakram_large glb=res://assets/models/generated/hero_ringwright/ringwright_chakram_large/ringwright_chakram_large_lod0.glb out=/home/main/Documents/Aether-Game/_work/generated_assets/hero_ringwright/ringwright_chakram_large_qc.png size_m=0.87,0.92,0.14 min_y=-0.462
QC_TURNTABLE ok label=ringwright_chest_sun glb=res://assets/models/generated/hero_ringwright/ringwright_chest_sun/ringwright_chest_sun_lod0.glb out=/home/main/Documents/Aether-Game/_work/generated_assets/hero_ringwright/ringwright_chest_sun_qc.png size_m=0.38,0.38,0.10 min_y=-0.192
QC_TURNTABLE ok label=ringwright_halo glb=res://assets/models/generated/hero_ringwright/ringwright_halo/ringwright_halo_lod0.glb out=/home/main/Documents/Aether-Game/_work/generated_assets/hero_ringwright/ringwright_halo_qc.png size_m=0.89,0.89,0.16 min_y=-0.443
QC_TURNTABLE ok label=ringwright_pauldron_l glb=res://assets/models/generated/hero_ringwright/ringwright_pauldron_l/ringwright_pauldron_l_lod0.glb out=/home/main/Documents/Aether-Game/_work/generated_assets/hero_ringwright/ringwright_pauldron_l_qc.png size_m=0.43,0.32,0.39 min_y=-0.104
QC_TURNTABLE ok label=ringwright_wrist_ring_l glb=res://assets/models/generated/hero_ringwright/ringwright_wrist_ring_l/ringwright_wrist_ring_l_lod0.glb out=/home/main/Documents/Aether-Game/_work/generated_assets/hero_ringwright/ringwright_wrist_ring_l_qc.png size_m=0.20,0.09,0.20 min_y=-0.044
QC_TURNTABLE ok label=ringwright_wrist_ring_r glb=res://assets/models/generated/hero_ringwright/ringwright_wrist_ring_r/ringwright_wrist_ring_r_lod0.glb out=/home/main/Documents/Aether-Game/_work/generated_assets/hero_ringwright/ringwright_wrist_ring_r_qc.png size_m=0.21,0.09,0.21 min_y=-0.044
QC_TURNTABLE ok label=rootcaller_gauntlet_l glb=res://assets/models/generated/hero_rootcaller/rootcaller_gauntlet_l/rootcaller_gauntlet_l_lod0.glb out=/home/main/Documents/Aether-Game/_work/generated_assets/hero_rootcaller/rootcaller_gauntlet_l_qc.png size_m=0.31,0.36,0.31 min_y=-0.160
QC_TURNTABLE ok label=trophy_archon_halo glb=res://assets/models/generated/lair_archon/trophy_archon_halo/trophy_archon_halo_lod0.glb out=/home/main/Documents/Aether-Game/_work/generated_assets/lair_archon/trophy_archon_halo_qc.png size_m=1.48,1.40,0.51 min_y=0.000
QC_TURNTABLE ok label=trophy_archon_mask glb=res://assets/models/generated/lair_archon/trophy_archon_mask/trophy_archon_mask_lod0.glb out=/home/main/Documents/Aether-Game/_work/generated_assets/lair_archon/trophy_archon_mask_qc.png size_m=0.77,1.12,0.60 min_y=0.000
QC_TURNTABLE ok label=trophy_chieftain_horn glb=res://assets/models/generated/lair_chieftain/trophy_chieftain_horn/trophy_chieftain_horn_lod0.glb out=/home/main/Documents/Aether-Game/_work/generated_assets/lair_chieftain/trophy_chieftain_horn_qc.png size_m=1.05,1.17,0.63 min_y=0.000
QC_TURNTABLE ok label=trophy_dino_tooth glb=res://assets/models/generated/lair_dino/trophy_dino_tooth/trophy_dino_tooth_lod0.glb out=/home/main/Documents/Aether-Game/_work/generated_assets/lair_dino/trophy_dino_tooth_qc.png size_m=0.72,1.29,0.61 min_y=0.000
QC_TURNTABLE ok label=trophy_imp_crown glb=res://assets/models/generated/lair_imp/trophy_imp_crown/trophy_imp_crown_lod0.glb out=/home/main/Documents/Aether-Game/_work/generated_assets/lair_imp/trophy_imp_crown_qc.png size_m=0.92,0.87,0.79 min_y=0.000
```

Sidecar audit: `node _work/generated_assets/gate/sidecars.mjs` -> 72/72 ok, 0 ERR (log: `_work/generated_assets/gate/sidecars.log`).
Per-asset final stats: `_work/generated_assets/gate/final_table.json`, `final_table.log`.
Validator logs: `_work/generated_assets/gate/check_<folder>.log`, `verify_<folder>.log`.
