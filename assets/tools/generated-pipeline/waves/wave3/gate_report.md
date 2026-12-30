# Wave 3 — Gate / QC report (Lane W3-O)

Date: 2026-12-30 · Branch: `nextpass` · Auditor: Wave 3 subagent S8 (W3-O)

## Counts

| Metric | Result |
| --- | --- |
| Requested | 72 |
| Present (LOD0 + LOD1 + sidecar) | 72 / 72 (14 / 14 folders) |
| `check_asset.mjs` | 72 / 72 PASS, 0 FAIL |
| `verify-glb.mjs --profile vcol` | 144 / 144 GLBs PASS (72 LOD0 + 72 LOD1) |
| QC sheets inspected (4 cells each) | 72 / 72 (32 clean builder sheets + 40 gate re-renders of glitched sheets) |
| LOD1 QC sheets inspected (8 big pieces) | 8 / 8 |
| Missing | 0 |
| REJECT | **0** |
| PASS | **72 / 72** |

## Sidecar & contract audit

- `wave: 3` on all 72. `lane` is single-valued per folder and matches the 14-lane roster:
  breakables_more_a=W3-A, breakables_more_b=W3-B, slapstick_more_a=W3-C, slapstick_more_b=W3-D,
  giant_flora_a1=W3-E, giant_flora_a2=W3-F, giant_flora_b1=W3-G, giant_flora_b2=W3-H,
  hero_alt_gear=W3-I, gore_dismember=W3-J, festival_a=W3-K, festival_b=W3-L,
  landmarks=W3-M, village_upgrades=W3-N.
- `tags` non-empty on all 72; `aether_use` present on all 72.
- `theme`: `village` on all 4 breakables_more_a + 4 breakables_more_b + 4 slapstick_more_a + 4 slapstick_more_b + 4 festival_a + 4 festival_b + 8 village_upgrades = 32/32 correct; `wild` on all 4+4+4+4 giant_flora + 8 landmarks = 24/24 correct. (`hero_alt_gear` and `gore_dismember` carry no `theme`; not required for those folders. `biome` is absent on all sidecars — optional per README schema.)
- `break_pair`: reciprocal both ways on all 4 pairs within their folders: `break_bench_intact` ↔ `break_bench_broken` and `break_chair_intact` ↔ `break_chair_broken` in breakables_more_a; `break_stall_intact` ↔ `break_stall_broken` and `break_lantern_intact` ↔ `break_lantern_broken` in breakables_more_b. All 8 targets exist in the same folder.
- Pivots: `emissive_slot` declared on break_lantern_intact, giant_glow_cap, giant_spore_pod, giant_crystal_lotus, hero_alt_jetpack, hexhand_alt_staff, petrel_alt_bracer, ringwright_alt_halo, rootcaller_alt_crown, skein_alt_web_shooter, tempest_alt_axe_head, upgrade_forge_bellows, upgrade_watchtower_brazier — node exists in both LOD0 and LOD1 in every case. `spin_pivot` declared on ringwright_alt_halo — node exists in both LOD0 and LOD1. No asset declares a pivot node it lacks; no GLB has an undeclared pivot node. LOD0 and LOD1 node-name sets are identical on all 72.
- `hero_alt_gear` (W3-I): all 8 are `place: wearable`, each carries a valid 65-joint UAL `attach_bone` (`pelvis`, `spine_03`, `hand_r`, `lowerarm_r`, `Head`), numeric `attach_offset_m` [x,y,z], and `socket_role` (`battle_skirt`, `jetpack`, `staff`, `bracer`, `halo`, `crown`, `web_shooter`, `axe_head`). `check_asset.mjs` accepts the folder under the hero-gear budget (`HERO_GEAR_FOLDERS` includes `hero_alt_gear`); tris 852–1440, LOD1 40–56%.
- All world assets `place: floor`, world `min_y = 0.000`; wearables sit around the socket origin (negative `min_y` expected).
- Sidecar `size_m` matches GLB bounds on all 72 (check_asset tolerance); `tris_lod0`/`tris_lod1` match GLBs; LOD1/LOD0 ratios 36.8–58.5% (inside 35–60%).
- Not checked (out of read scope): per-brief numeric size targets (±10%) and comparison against Wave 1 gear assets. All dimensions are plausible for their prop class and match their sidecars/GLBs.

## Visual audit summary

All 72 assets inspected in all 4 QC cells (front, 3/4 hero, side, back), plus 8 LOD1 sheets for the largest pieces.
- Silhouettes readable and chunky; closed solids, no floating/intersecting/inside-out geometry, no exploded parts, no alpha-card sheets.
- Palettes within ART_STYLE tokens/accents; `check_asset` palette limits pass on all 72 (world ≤ 0.62, hero/glow ≤ 0.76; no channel < 0x21, no near-white).
- No text, letters or digits anywhere — only pictograms/runes (chevron/star/cup/sun/star-medal/mug/abstract rune diamonds/cross marks).
- Slapstick props read springy/funny (giant star mallet, banana peel, trampoline, launch spring, padded post, water spray, helmet launcher, big red comedy button).
- Giant flora read oversized, closed-solid and wild; `giant_root_arch` has a clear passable opening (~2.3 m free span in front/back and side views); `giant_vine_curtain` has a clear visible gap between the two vine piers under the top beam.
- Festival props read fairground/celebratory (ring toss, mark board with dots/hand/star pictograms, strength bell with mallet, bleachers, confetti cannon, podium, bunting, prize shelf).
- Landmarks read as unique large scenic pieces; `landmark_broken_gate` has a clear passable opening between the broken stub and arching pier. `landmark_old_banner` and `landmark_world_tree_stump` carry pictograms/runes only.
- Village upgrades read as each service (bellows+hearth, granary sacks, healer herb shelf, tavern planter, barracks weapon rack, workshop bench, shrine offerings, watchtower brazier).
- `gore_dismember` reads as stylized painted-toy debris (blue/gold/cream armor, cracked helmet with dark interior, gauntlet trophy, boot chunk, arm/leg segments, stump cap) — non-gruesome, no red gore.
- Breakable pairs match in scale, palette and footprint: bench (1.81×0.97×0.67 intact vs 1.8×0.57×1.02 broken), chair (0.88×1.08×0.81 vs 1.05×0.63×1.08), stall (2.34×2.34×1.38 vs 2.39×1.14×1.52), lantern (0.8×2.82×0.87 vs 1.22×0.77×1.13); same timber/brass/cream/teal/orange trim in intact and debris.
- `hero_alt_gear` wearables have wearable proportions, clean socket origins, distinct silhouettes per hero (Petrel orange-banded teal bracer, Tempest double axe head with cyan zigzag, Skein web-shooter with red canister/spools, Ringwright gold/teal halo, Rootcaller antler crown, Hexhand magenta-orb staff, shared jetpack and battle skirt). Glow accents are on named `emissive_slot` nodes; halo has `spin_pivot`.
- No duplicate-looking assets across or within folders (the two reed-like sets differ: `giant_reed_cluster` has cream-tipped seed ovals, `giant_cattail` has brown cylindrical cattail heads with spikes).

## Per-folder asset table

### `breakables_more_a`

| name | lod0 | lod1 | ratio | size (m) | min_y | check | sheet inspected | verdict | issue/fix |
| --- | ---: | ---: | ---: | --- | ---: | --- | --- | --- | --- |
| break_bench_broken | 1028 | 392 | 38.1% | 1.8x0.57x1.02 | 0 | PASS | `gate/w3/rr1/breakables_more_a/break_bench_broken_qc.png` (re-rendered) | PASS | — |
| break_bench_intact | 1452 | 560 | 38.6% | 1.81x0.97x0.67 | 0 | PASS | `_work/generated_assets/breakables_more_a/break_bench_intact_qc.png` (builder) | PASS | — |
| break_chair_broken | 1400 | 652 | 46.6% | 1.05x0.63x1.08 | 0 | PASS | `gate/w3/rr1/breakables_more_a/break_chair_broken_qc.png` (re-rendered) | PASS | — |
| break_chair_intact | 1436 | 528 | 36.8% | 0.88x1.08x0.81 | 0 | PASS | `gate/w3/rr1/breakables_more_a/break_chair_intact_qc.png` (re-rendered) | PASS | — |

### `breakables_more_b`

| name | lod0 | lod1 | ratio | size (m) | min_y | check | sheet inspected | verdict | issue/fix |
| --- | ---: | ---: | ---: | --- | ---: | --- | --- | --- | --- |
| break_lantern_broken | 1244 | 692 | 55.6% | 1.22x0.77x1.13 | 0 | PASS | `_work/generated_assets/breakables_more_b/break_lantern_broken_qc.png` (builder) | PASS | — |
| break_lantern_intact | 1536 | 860 | 56% | 0.8x2.82x0.87 | 0 | PASS | `gate/w3/rr1/breakables_more_b/break_lantern_intact_qc.png` (re-rendered) | PASS | — |
| break_stall_broken | 2000 | 922 | 46.1% | 2.39x1.14x1.52 | 0 | PASS | `_work/generated_assets/breakables_more_b/break_stall_broken_qc.png` (builder) | PASS | — |
| break_stall_intact | 2464 | 1228 | 49.8% | 2.34x2.34x1.38 | 0 | PASS | `gate/w3/rr1/breakables_more_b/break_stall_intact_qc.png` (re-rendered) | PASS | — |

### `slapstick_more_a`

| name | lod0 | lod1 | ratio | size (m) | min_y | check | sheet inspected | verdict | issue/fix |
| --- | ---: | ---: | ---: | --- | ---: | --- | --- | --- | --- |
| slap_banana_peel | 928 | 360 | 38.8% | 0.92x0.49x0.93 | 0 | PASS | `gate/w3/rr1/slapstick_more_a/slap_banana_peel_qc.png` (re-rendered) | PASS | — |
| slap_giant_mallet | 1890 | 916 | 48.5% | 1.5x2.41x1.17 | 0 | PASS | `gate/w3/rr1/slapstick_more_a/slap_giant_mallet_qc.png` (re-rendered) | PASS | — |
| slap_launch_spring | 1720 | 706 | 41% | 1.28x1.16x1.16 | 0 | PASS | `gate/w3/rr1/slapstick_more_a/slap_launch_spring_qc.png` (re-rendered) | PASS | — |
| slap_trampoline | 2676 | 1286 | 48.1% | 2.91x1.02x2.91 | 0 | PASS | `_work/generated_assets/slapstick_more_a/slap_trampoline_qc.png` (builder) | PASS | — |

### `slapstick_more_b`

| name | lod0 | lod1 | ratio | size (m) | min_y | check | sheet inspected | verdict | issue/fix |
| --- | ---: | ---: | ---: | --- | ---: | --- | --- | --- | --- |
| slap_comedy_button | 1444 | 712 | 49.3% | 1.34x1.19x1.25 | 0 | PASS | `gate/w3/rr1/slapstick_more_b/slap_comedy_button_qc.png` (re-rendered) | PASS | — |
| slap_helmet_launcher | 2332 | 1364 | 58.5% | 1.16x1.59x1.24 | 0 | PASS | `gate/w3/rr1/slapstick_more_b/slap_helmet_launcher_qc.png` (re-rendered) | PASS | — |
| slap_padded_post | 1884 | 1092 | 58% | 0.94x2.45x0.96 | 0 | PASS | `_work/generated_assets/slapstick_more_b/slap_padded_post_qc.png` (builder) | PASS | — |
| slap_water_spray | 2064 | 1070 | 51.8% | 0.9x1.77x1.34 | 0 | PASS | `_work/generated_assets/slapstick_more_b/slap_water_spray_qc.png` (builder) | PASS | — |

### `giant_flora_a1`

| name | lod0 | lod1 | ratio | size (m) | min_y | check | sheet inspected | verdict | issue/fix |
| --- | ---: | ---: | ---: | --- | ---: | --- | --- | --- | --- |
| giant_bulb | 1934 | 936 | 48.4% | 2.2x2.2x2.2 | 0 | PASS | `_work/generated_assets/giant_flora_a1/giant_bulb_qc.png` (builder) | PASS | — |
| giant_dandelion | 3262 | 1360 | 41.7% | 2x2.4x2 | 0 | PASS | `gate/w3/rr1/giant_flora_a1/giant_dandelion_qc.png` (re-rendered) | PASS | — |
| giant_orchid | 3100 | 1416 | 45.7% | 2.4x2.99x2.2 | 0 | PASS | `gate/w3/rr1/giant_flora_a1/giant_orchid_qc.png` (re-rendered) | PASS | — |
| giant_pitcher_plant | 2262 | 988 | 43.7% | 2.2x3x2.2 | 0 | PASS | `_work/generated_assets/giant_flora_a1/giant_pitcher_plant_qc.png` (builder) | PASS | — |

### `giant_flora_a2`

| name | lod0 | lod1 | ratio | size (m) | min_y | check | sheet inspected | verdict | issue/fix |
| --- | ---: | ---: | ---: | --- | ---: | --- | --- | --- | --- |
| giant_moss_mound | 2308 | 912 | 39.5% | 2.5x1.4x2.5 | 0 | PASS | `_work/generated_assets/giant_flora_a2/giant_moss_mound_qc.png` (builder) | PASS | — |
| giant_reed_cluster | 2992 | 1360 | 45.5% | 2x3.2x2 | 0 | PASS | `gate/w3/rr1/giant_flora_a2/giant_reed_cluster_qc.png` (re-rendered) | PASS | — |
| giant_seed_head | 2976 | 1382 | 46.4% | 1.6x3x1.6 | 0 | PASS | `_work/generated_assets/giant_flora_a2/giant_seed_head_qc.png` (builder) | PASS | — |
| giant_thistle | 2844 | 1300 | 45.7% | 1.8x2.5x1.8 | 0 | PASS | `_work/generated_assets/giant_flora_a2/giant_thistle_qc.png` (builder) | PASS | — |

### `giant_flora_b1`

| name | lod0 | lod1 | ratio | size (m) | min_y | check | sheet inspected | verdict | issue/fix |
| --- | ---: | ---: | ---: | --- | ---: | --- | --- | --- | --- |
| giant_glow_cap | 2554 | 1204 | 47.1% | 3.24x4.09x3.22 | 0 | PASS | `gate/w3/rr1/giant_flora_b1/giant_glow_cap_qc.png` (re-rendered) | PASS | — |
| giant_root_arch | 2798 | 1150 | 41.1% | 5.19x3.71x2.07 | 0 | PASS | `gate/w3/rr1/giant_flora_b1/giant_root_arch_qc.png` (re-rendered) | PASS | — |
| giant_spore_pod | 2452 | 1302 | 53.1% | 2.39x2.76x2.33 | 0 | PASS | `_work/generated_assets/giant_flora_b1/giant_spore_pod_qc.png` (builder) | PASS | — |
| giant_tendril | 2018 | 1112 | 55.1% | 2.25x4x2.2 | 0 | PASS | `_work/generated_assets/giant_flora_b1/giant_tendril_qc.png` (builder) | PASS | — |

### `giant_flora_b2`

| name | lod0 | lod1 | ratio | size (m) | min_y | check | sheet inspected | verdict | issue/fix |
| --- | ---: | ---: | ---: | --- | ---: | --- | --- | --- | --- |
| giant_bracket_fungus | 2734 | 1196 | 43.7% | 2.15x3.03x1.91 | 0 | PASS | `gate/w3/rr1/giant_flora_b2/giant_bracket_fungus_qc.png` (re-rendered) | PASS | — |
| giant_cattail | 1974 | 830 | 42% | 1.37x3.22x1.31 | 0 | PASS | `_work/generated_assets/giant_flora_b2/giant_cattail_qc.png` (builder) | PASS | — |
| giant_crystal_lotus | 2296 | 1042 | 45.4% | 2.52x2.18x2.51 | 0 | PASS | `_work/generated_assets/giant_flora_b2/giant_crystal_lotus_qc.png` (builder) | PASS | — |
| giant_vine_curtain | 3016 | 1396 | 46.3% | 2.32x5.4x1.54 | 0 | PASS | `gate/w3/rr1/giant_flora_b2/giant_vine_curtain_qc.png` (re-rendered) | PASS | — |

### `hero_alt_gear`

| name | lod0 | lod1 | ratio | size (m) | min_y | check | sheet inspected | verdict | issue/fix |
| --- | ---: | ---: | ---: | --- | ---: | --- | --- | --- | --- |
| hero_alt_battle_skirt | 1132 | 508 | 44.9% | 0.56x0.44x0.47 | -0.399 | PASS | `_work/generated_assets/hero_alt_gear/hero_alt_battle_skirt_qc.png` (builder) | PASS | — |
| hero_alt_jetpack | 1316 | 652 | 49.5% | 0.56x0.58x0.32 | -0.289 | PASS | `gate/w3/rr1/hero_alt_gear/hero_alt_jetpack_qc.png` (re-rendered) | PASS | — |
| hexhand_alt_staff | 1440 | 734 | 51% | 0.34x1.91x0.34 | -0.852 | PASS | `_work/generated_assets/hero_alt_gear/hexhand_alt_staff_qc.png` (builder) | PASS | — |
| petrel_alt_bracer | 904 | 408 | 45.1% | 0.23x0.3x0.28 | -0.15 | PASS | `gate/w3/rr1/hero_alt_gear/petrel_alt_bracer_qc.png` (re-rendered) | PASS | — |
| ringwright_alt_halo | 1124 | 628 | 55.9% | 0.94x0.94x0.19 | -0.469 | PASS | `_work/generated_assets/hero_alt_gear/ringwright_alt_halo_qc.png` (builder) | PASS | — |
| rootcaller_alt_crown | 1048 | 424 | 40.5% | 0.36x0.3x0.38 | -0.033 | PASS | `_work/generated_assets/hero_alt_gear/rootcaller_alt_crown_qc.png` (builder) | PASS | — |
| skein_alt_web_shooter | 1152 | 550 | 47.7% | 0.28x0.33x0.3 | -0.165 | PASS | `_work/generated_assets/hero_alt_gear/skein_alt_web_shooter_qc.png` (builder) | PASS | — |
| tempest_alt_axe_head | 852 | 472 | 55.4% | 0.55x0.51x0.16 | -0.244 | PASS | `gate/w3/rr1/hero_alt_gear/tempest_alt_axe_head_qc.png` (re-rendered) | PASS | — |

### `gore_dismember`

| name | lod0 | lod1 | ratio | size (m) | min_y | check | sheet inspected | verdict | issue/fix |
| --- | ---: | ---: | ---: | --- | ---: | --- | --- | --- | --- |
| ragdoll_armor_chunk | 872 | 472 | 54.1% | 0.67x0.57x0.39 | 0 | PASS | `_work/generated_assets/gore_dismember/ragdoll_armor_chunk_qc.png` (builder) | PASS | — |
| ragdoll_boot_chunk | 864 | 354 | 41% | 0.33x0.35x0.5 | 0 | PASS | `gate/w3/rr1/gore_dismember/ragdoll_boot_chunk_qc.png` (re-rendered) | PASS | — |
| ragdoll_helmet_cracked | 1492 | 708 | 47.5% | 0.54x0.57x0.59 | 0 | PASS | `gate/w3/rr1/gore_dismember/ragdoll_helmet_cracked_qc.png` (re-rendered) | PASS | — |
| ragdoll_limb_arm | 916 | 508 | 55.5% | 0.76x0.25x0.26 | 0 | PASS | `_work/generated_assets/gore_dismember/ragdoll_limb_arm_qc.png` (builder) | PASS | — |
| ragdoll_limb_head | 876 | 414 | 47.3% | 0.47x0.5x0.5 | 0 | PASS | `gate/w3/rr1/gore_dismember/ragdoll_limb_head_qc.png` (re-rendered) | PASS | — |
| ragdoll_limb_leg | 1408 | 816 | 58% | 0.89x0.3x0.39 | 0 | PASS | `_work/generated_assets/gore_dismember/ragdoll_limb_leg_qc.png` (builder) | PASS | — |
| ragdoll_stump_cap | 708 | 376 | 53.1% | 0.49x0.25x0.49 | 0 | PASS | `_work/generated_assets/gore_dismember/ragdoll_stump_cap_qc.png` (builder) | PASS | — |
| ragdoll_trophy_hand | 1244 | 586 | 47.1% | 0.38x0.33x0.48 | 0 | PASS | `_work/generated_assets/gore_dismember/ragdoll_trophy_hand_qc.png` (builder) | PASS | — |

### `festival_a`

| name | lod0 | lod1 | ratio | size (m) | min_y | check | sheet inspected | verdict | issue/fix |
| --- | ---: | ---: | ---: | --- | ---: | --- | --- | --- | --- |
| festival_cheer_stand | 2194 | 844 | 38.5% | 4.3x2.17x2.04 | 0 | PASS | `gate/w3/rr1/festival_a/festival_cheer_stand_qc.png` (re-rendered) | PASS | — |
| festival_ring_toss | 1732 | 684 | 39.5% | 1.32x2.04x1.3 | 0 | PASS | `gate/w3/rr1/festival_a/festival_ring_toss_qc.png` (re-rendered) | PASS | — |
| festival_scoreboard | 1620 | 628 | 38.8% | 1.77x2.38x0.65 | 0 | PASS | `gate/w3/rr1/festival_a/festival_scoreboard_qc.png` (re-rendered) | PASS | — |
| festival_strength_bell | 2498 | 1032 | 41.3% | 2.25x4.5x1.82 | 0 | PASS | `gate/w3/rr1/festival_a/festival_strength_bell_qc.png` (re-rendered) | PASS | — |

### `festival_b`

| name | lod0 | lod1 | ratio | size (m) | min_y | check | sheet inspected | verdict | issue/fix |
| --- | ---: | ---: | ---: | --- | ---: | --- | --- | --- | --- |
| festival_confetti_cannon | 2164 | 1064 | 49.2% | 0.93x1.69x1.25 | 0 | PASS | `gate/w3/rr1/festival_b/festival_confetti_cannon_qc.png` (re-rendered) | PASS | — |
| festival_flag_bunting | 1732 | 718 | 41.5% | 6.32x3.47x0.48 | 0 | PASS | `gate/w3/rr1/festival_b/festival_flag_bunting_qc.png` (re-rendered) | PASS | — |
| festival_podium | 1668 | 688 | 41.2% | 3.12x1.5x2.23 | 0 | PASS | `_work/generated_assets/festival_b/festival_podium_qc.png` (builder) | PASS | — |
| festival_prize_shelf | 2454 | 1292 | 52.6% | 1.86x2.02x0.58 | 0 | PASS | `gate/w3/rr1/festival_b/festival_prize_shelf_qc.png` (re-rendered) | PASS | — |

### `landmarks`

| name | lod0 | lod1 | ratio | size (m) | min_y | check | sheet inspected | verdict | issue/fix |
| --- | ---: | ---: | ---: | --- | ---: | --- | --- | --- | --- |
| landmark_aether_crash_pod | 2314 | 1040 | 44.9% | 3.4x2.79x3.16 | 0 | PASS | `_work/generated_assets/landmarks/landmark_aether_crash_pod_qc.png` (builder) | PASS | — |
| landmark_broken_gate | 2918 | 1524 | 52.2% | 5.33x4.26x1.72 | 0 | PASS | `gate/w3/rr1/landmarks/landmark_broken_gate_qc.png` (re-rendered) | PASS | — |
| landmark_hero_statue | 2618 | 1440 | 55% | 2.25x4.36x2.14 | 0 | PASS | `_work/generated_assets/landmarks/landmark_hero_statue_qc.png` (builder) | PASS | — |
| landmark_meteor_shard | 2148 | 968 | 45.1% | 2.45x2.21x2.84 | 0 | PASS | `gate/w3/rr1/landmarks/landmark_meteor_shard_qc.png` (re-rendered) | PASS | — |
| landmark_offering_bowl | 2292 | 958 | 41.8% | 1.58x1.16x1.57 | 0 | PASS | `gate/w3/rr1/landmarks/landmark_offering_bowl_qc.png` (re-rendered) | PASS | — |
| landmark_old_banner | 2740 | 1224 | 44.7% | 1.64x5.18x1.19 | 0 | PASS | `gate/w3/rr1/landmarks/landmark_old_banner_qc.png` (re-rendered) | PASS | — |
| landmark_sky_hook | 3572 | 1386 | 38.8% | 2.34x6.98x2.63 | 0 | PASS | `gate/w3/rr1/landmarks/landmark_sky_hook_qc.png` (re-rendered) | PASS | — |
| landmark_world_tree_stump | 3684 | 1568 | 42.6% | 4.84x5.94x4.82 | 0 | PASS | `gate/w3/rr1/landmarks/landmark_world_tree_stump_qc.png` (re-rendered) | PASS | — |

### `village_upgrades`

| name | lod0 | lod1 | ratio | size (m) | min_y | check | sheet inspected | verdict | issue/fix |
| --- | ---: | ---: | ---: | --- | ---: | --- | --- | --- | --- |
| upgrade_barracks_rack | 2640 | 1426 | 54% | 2.96x2.28x0.99 | 0 | PASS | `gate/w3/rr1/village_upgrades/upgrade_barracks_rack_qc.png` (re-rendered) | PASS | — |
| upgrade_forge_bellows | 1800 | 772 | 42.9% | 2.26x1.55x1.23 | 0 | PASS | `gate/w3/rr1/village_upgrades/upgrade_forge_bellows_qc.png` (re-rendered) | PASS | — |
| upgrade_granary_sacks | 2300 | 1180 | 51.3% | 2.13x1.73x1.57 | 0 | PASS | `_work/generated_assets/village_upgrades/upgrade_granary_sacks_qc.png` (builder) | PASS | — |
| upgrade_healer_herb_shelf | 2512 | 1204 | 47.9% | 2.28x2.07x0.68 | 0 | PASS | `_work/generated_assets/village_upgrades/upgrade_healer_herb_shelf_qc.png` (builder) | PASS | — |
| upgrade_shrine_offerings | 2566 | 1240 | 48.3% | 1.95x1.9x1.26 | 0 | PASS | `_work/generated_assets/village_upgrades/upgrade_shrine_offerings_qc.png` (builder) | PASS | — |
| upgrade_tavern_garden | 2852 | 1624 | 56.9% | 3.11x1.71x2.21 | 0 | PASS | `gate/w3/rr1/village_upgrades/upgrade_tavern_garden_qc.png` (re-rendered) | PASS | — |
| upgrade_watchtower_brazier | 2366 | 1088 | 46% | 1.52x2.44x1.63 | 0 | PASS | `gate/w3/rr1/village_upgrades/upgrade_watchtower_brazier_qc.png` (re-rendered) | PASS | — |
| upgrade_workshop_bench | 2552 | 1090 | 42.7% | 2.45x1.62x1.29 | 0 | PASS | `_work/generated_assets/village_upgrades/upgrade_workshop_bench_qc.png` (builder) | PASS | — |

## Rejects

None — 0 assets rejected. No numbered defects.

## Missing

None — all 72 assets present with LOD0 + LOD1 + sidecar, all 72 QC sheets inspected, all 8 requested LOD1 sheets rendered and inspected.

## Evidence

### Validators (run from repo root)

```
node assets/tools/generated-pipeline/check_asset.mjs aether/assets/models/generated/<folder>
```
Per-folder summary lines (full logs in `_work/generated_assets/gate/w3/check_<folder>.log`):
- breakables_more_a: `check_asset: 4/4 passed, 0 failed`
- breakables_more_b: `check_asset: 4/4 passed, 0 failed`
- slapstick_more_a: `check_asset: 4/4 passed, 0 failed`
- slapstick_more_b: `check_asset: 4/4 passed, 0 failed`
- giant_flora_a1: `check_asset: 4/4 passed, 0 failed`
- giant_flora_a2: `check_asset: 4/4 passed, 0 failed`
- giant_flora_b1: `check_asset: 4/4 passed, 0 failed`
- giant_flora_b2: `check_asset: 4/4 passed, 0 failed`
- hero_alt_gear: `check_asset: 8/8 passed, 0 failed`
- gore_dismember: `check_asset: 8/8 passed, 0 failed`
- festival_a: `check_asset: 4/4 passed, 0 failed`
- festival_b: `check_asset: 4/4 passed, 0 failed`
- landmarks: `check_asset: 8/8 passed, 0 failed`
- village_upgrades: `check_asset: 8/8 passed, 0 failed`
Total: 72/72 PASS, 0 FAIL.

```
node assets/tools/generated-pipeline/verify-glb.mjs aether/assets/models/generated/<folder> --profile vcol
```
Per-folder summary lines (logs in `_work/generated_assets/gate/w3/verify_<folder>.log`):
- breakables_more_a `8/8 file(s) passed the asset contract.`
- breakables_more_b `8/8 file(s) passed the asset contract.`
- slapstick_more_a `8/8 file(s) passed the asset contract.`
- slapstick_more_b `8/8 file(s) passed the asset contract.`
- giant_flora_a1 `8/8 file(s) passed the asset contract.`
- giant_flora_a2 `8/8 file(s) passed the asset contract.`
- giant_flora_b1 `8/8 file(s) passed the asset contract.`
- giant_flora_b2 `8/8 file(s) passed the asset contract.`
- hero_alt_gear `16/16 file(s) passed the asset contract.`
- gore_dismember `16/16 file(s) passed the asset contract.`
- festival_a `8/8 file(s) passed the asset contract.`
- festival_b `8/8 file(s) passed the asset contract.`
- landmarks `16/16 file(s) passed the asset contract.`
- village_upgrades `16/16 file(s) passed the asset contract.`
Total: 144/144 GLBs PASS (each with COLOR_0, zero extensions, neutral material).

Sidecar audit: `node _work/generated_assets/gate/w3/audit.mjs` → 72 assets, lanes 1:1 per folder, 0 pivot/node/break_pair/bone/theme errors (raw dump `_work/generated_assets/gate/w3/audit.json`).

### QC sheet provenance

- Builder sheets live at `_work/generated_assets/<folder>/<name>_qc.png` (1280×960, Vulkan, md5-unique, newer than LOD0).
- **QC capture defect found:** the shared `qc_turntable`/`qc_batch` capture intermittently produced one quadrant with a zoomed/clipped silhouette or an empty (blank) quadrant (e.g. orchid side cell 1.32× larger, cropped at the bottom; blank quadrant on `festival_cheer_stand`, `upgrade_forge_bellows`, `upgrade_watchtower_brazier`, and several LOD1 sheets). 40 of the 72 builder sheets had at least one such bad quadrant (tagged in `_work/generated_assets/gate/w3/anomaly1.txt`).
- Per the brief those sheets were treated as NOT inspected. All 40 were re-rendered through the 3-slot queue with the Vulkan 1280×960 final path:
  `assets/tools/generated-pipeline/qc_batch.sh --final _work/generated_assets/gate/w3/jobs_rr.tsv`
  (job list + batch log in `_work/generated_assets/gate/w3/`), iterating until every one of the four cells was complete and mutually consistent (`_work/generated_assets/gate/w3/checkpaths.py` → `total 40 flagged 0`). Clean re-renders are stored in `_work/generated_assets/gate/w3/rr1/<folder>/<name>_qc.png`; the builder sheets were left untouched outside the gate scope. All 72 sheets (32 clean builder + 40 clean gate re-renders) were opened and inspected cell by cell with the read tool; spot re-inspections of re-rendered sheets matched the builder views.
- LOD1 sheets for the 8 required big pieces were rendered through the same queue (Vulkan 1280×960) and inspected (`_work/generated_assets/gate/lod1_*.png`, quadrant check clean):
  `lod1_landmark_world_tree_stump.png`, `lod1_landmark_hero_statue.png`, `lod1_landmark_sky_hook.png`, `lod1_festival_strength_bell.png`, `lod1_giant_glow_cap.png`, `lod1_giant_root_arch.png`, `lod1_hero_alt_jetpack.png`, `lod1_hero_alt_battle_skirt.png`.
  Each LOD1 keeps the LOD0 silhouette, primary masses, palette, and named nodes (`emissive_slot`/`spin_pivot` present where declared); 36.8–58.5% of LOD0 triangles.

### Scope

Only `assets/tools/generated-pipeline/waves/wave3/gate_report.md` and `_work/generated_assets/gate/` were written. No assets, sidecars, generators, data files or game code were edited; no commits, no `godot --import`.
