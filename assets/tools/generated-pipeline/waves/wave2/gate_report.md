# Wave 2 — Gate / QC Report (Lane W2-O)

Date: 2026-12-29 (poll window 22:24–22:36 local; final audit after last builder write 22:46)

## Summary
- Requested: 69 assets across 14 folders
- Present (lod0 + lod1 + sidecar): 69 / 69 (no missing)
- check_asset.mjs: 69 / 69 pass (14 / 14 folders exit 0)
- verify-glb.mjs --profile vcol: 138 / 138 GLBs pass (14 / 14 folders exit 0)
- QC sheets inspected: 69 / 69 LOD0 sheets (fresh renders of final GLBs, all read with `read` tool) + 8 / 8 requested LOD1 sheets = 77 PNGs inspected
- Sidecar contract: all 69 have correct `theme` (elf_grove/orc_hold/human_haven/mining_camp/village/airfield/wild), `wave: 2`, `lane` (W2-A..W2-N), non-empty `tags` + `aether_use`, `break_pair` reciprocal both ways in breakables_pairs, and all 7 `emissive_slot: true` declarations match real `emissive_slot` nodes in LOD0/LOD1 (no undeclared pivot nodes).
- QC_TURNTABLE stdout `size_m` and `min_y=0.000` match sidecar `size_m` for all 69; every floor prop grounded at min_y 0.000.
- **Rejects: 0**

> Sheet note: several builder sheets were older than the final rebuilt GLBs (e.g. race_human 6/7, almost all of breakables_pairs, plane_kit_a/b, super_nature_b, village_life_a/b, airfield_a/b). To stay inside the gate write boundary, all 69 sheets were re-rendered from the final files through `qc_run.sh` into `_work/generated_assets/gate/qc/<folder>__<name>_qc.png` (snapshot md5 verified unchanged before/after rendering); these are the sheets audited below.

## Per-folder verdicts

### race_elf
| asset | lod0 | lod1 | ratio | size_m (QC) | min_y | check | sheet inspected | verdict | notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| elf_leaf_banner | 1476 | 540 | 37% | 1.3x3.37x0.69 | 0.000 | PASS | gate/qc/race_elf__elf_leaf_banner_qc.png | PASS | linen leaf-charge banner (cyan star), solid slab; grounded |
| elf_living_arch | 3284 | 1220 | 37% | 4.94x4.14x1.5 | 0.000 | PASS | gate/qc/race_elf__elf_living_arch_qc.png | PASS | passable leaf-wrapped timber arch; LOD1 same silhouette/passable |
| elf_moon_basin | 2184 | 768 | 35% | 2x1.37x1.98 | 0.000 | PASS | gate/qc/race_elf__elf_moon_basin_qc.png | PASS | stone basin with cyan water, crescent ornament; grounded |
| elf_seed_rack | 2138 | 1040 | 49% | 1.82x1.93x0.96 | 0.000 | PASS | gate/qc/race_elf__elf_seed_rack_qc.png | PASS | timber rack with pots/seedlings, leaning brace; grounded |
| elf_standing_shrine | 2044 | 964 | 47% | 1.12x1.5x0.91 | 0.000 | PASS | gate/qc/race_elf__elf_standing_shrine_qc.png | PASS | stele + basin + candle/flowers; grounded |
| elf_star_lantern | 1872 | 820 | 44% | 1.15x2.86x1.21 | 0.000 | PASS | gate/qc/race_elf__elf_star_lantern_qc.png | PASS | star lantern on hook arm, emissive node; grounded |
| elf_waystone | 1490 | 554 | 37% | 1.06x2.61x0.92 | 0.000 | PASS | gate/qc/race_elf__elf_waystone_qc.png | PASS | stone monolith, cyan runes, moss cap, grounded |

### race_orc
| asset | lod0 | lod1 | ratio | size_m (QC) | min_y | check | sheet inspected | verdict | notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| orc_champion_post | 2268 | 992 | 44% | 1.46x2.78x1.16 | 0.000 | PASS | gate/qc/race_orc__orc_champion_post_qc.png | PASS | carved orc-face post, helmet cap, chains; grounded |
| orc_forge_anvil | 2466 | 884 | 36% | 1.62x1.59x1.28 | 0.000 | PASS | gate/qc/race_orc__orc_forge_anvil_qc.png | PASS | teal anvil on timber block, tools, embers (emissive node) |
| orc_hide_rack | 1652 | 640 | 39% | 2.25x2.13x0.98 | 0.000 | PASS | gate/qc/race_orc__orc_hide_rack_qc.png | PASS | A-frame hide drying rack with pegs/hides; grounded |
| orc_spiked_fence | 2000 | 736 | 37% | 3.14x1.74x0.89 | 0.000 | PASS | gate/qc/race_orc__orc_spiked_fence_qc.png | PASS | sharpened stake fence, blue brackets, rocks; grounded |
| orc_totem | 2636 | 976 | 37% | 1.82x4.93x1.71 | 0.000 | PASS | gate/qc/race_orc__orc_totem_qc.png | PASS | stacked timber totem, tusks, blue bands, banner; LOD1 ok |
| orc_war_banner | 1788 | 732 | 41% | 1.56x3.95x0.78 | 0.000 | PASS | gate/qc/race_orc__orc_war_banner_qc.png | PASS | hide banner, red hand pictogram, rope base; grounded |
| orc_weapon_pile | 2598 | 1092 | 42% | 1.71x1.54x1.64 | 0.000 | PASS | gate/qc/race_orc__orc_weapon_pile_qc.png | PASS | shield/spear/helmet pile on dirt mound; grounded |

### race_human
| asset | lod0 | lod1 | ratio | size_m (QC) | min_y | check | sheet inspected | verdict | notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| human_ale_rack | 2410 | 1236 | 51% | 1.91x1.83x1.09 | 0.000 | PASS | gate/qc/race_human__human_ale_rack_qc.png | PASS | rack with barrel, mugs, jug, cloth (solid) ; grounded |
| human_bell_frame | 1296 | 580 | 45% | 2.6x3.56x1.56 | 0.000 | PASS | gate/qc/race_human__human_bell_frame_qc.png | PASS | timber bell frame, brass bell, rope; grounded |
| human_gravestone_pair | 1008 | 456 | 45% | 1.46x1.51x0.66 | 0.000 | PASS | gate/qc/race_human__human_gravestone_pair_qc.png | PASS | two headstones (tree/star+ring), mound/flowers; grounded |
| human_market_sign | 1084 | 488 | 45% | 1.63x2.63x0.78 | 0.000 | PASS | gate/qc/race_human__human_market_sign_qc.png | PASS | round fruit-pictogram sign, hanging charms; grounded |
| human_plough | 1082 | 464 | 43% | 2.36x1.17x0.95 | 0.000 | PASS | gate/qc/race_human__human_plough_qc.png | PASS | wheeled timber/iron plough; grounded |
| human_town_noticeboard | 1152 | 552 | 48% | 2.04x2.13x0.7 | 0.000 | PASS | gate/qc/race_human__human_town_noticeboard_qc.png | PASS | roofed board, pin pictogram notices (abstract squiggles, no letters) |
| human_well_shrine | 2364 | 1208 | 51% | 2.41x2.8x1.92 | 0.000 | PASS | gate/qc/race_human__human_well_shrine_qc.png | PASS | roofed stone well, winch, bucket, shrine box; LOD1 ok |

### race_dwarf
| asset | lod0 | lod1 | ratio | size_m (QC) | min_y | check | sheet inspected | verdict | notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| dwarf_brew_vat | 2590 | 1368 | 53% | 1.74x1.91x1.48 | 0.000 | PASS | gate/qc/race_dwarf__dwarf_brew_vat_qc.png | PASS | copper vat on teal legs, gears/pipe/gauge, mug; grounded |
| dwarf_deep_lamp | 1860 | 972 | 52% | 1.01x3.29x1 | 0.000 | PASS | gate/qc/race_dwarf__dwarf_deep_lamp_qc.png | PASS | teal lamp post, brass lantern (emissive node); grounded |
| dwarf_mine_winch | 3008 | 1270 | 42% | 2.01x2.98x1.66 | 0.000 | PASS | gate/qc/race_dwarf__dwarf_mine_winch_qc.png | PASS | timber winch frame, drum/rope, blue crank; grounded |
| dwarf_mining_stack | 2348 | 1040 | 44% | 1.93x1.92x1.35 | 0.000 | PASS | gate/qc/race_dwarf__dwarf_mining_stack_qc.png | PASS | crate+helmet, pickaxe, barrel, shovel; grounded |
| dwarf_ore_cart | 2930 | 1240 | 42% | 2.21x1.84x1.41 | 0.000 | PASS | gate/qc/race_dwarf__dwarf_ore_cart_qc.png | PASS | teal metal cart on rails, brass trim, ore+cyan crystals; grounded |
| dwarf_rune_anvil | 1442 | 602 | 42% | 1.72x1.74x1.15 | 0.000 | PASS | gate/qc/race_dwarf__dwarf_rune_anvil_qc.png | PASS | teal anvil on stone pedestal, rune diamonds, emissive embers |

### village_life_a
| asset | lod0 | lod1 | ratio | size_m (QC) | min_y | check | sheet inspected | verdict | notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| hero_wanted_board | 2374 | 916 | 39% | 2.09x2.21x0.63 | 0.000 | PASS | gate/qc/village_life_a__hero_wanted_board_qc.png | PASS | roofed wanted board, blank posters, ribbon, pictograms |
| training_dummy | 1810 | 722 | 40% | 1.79x2.15x0.95 | 0.000 | PASS | gate/qc/village_life_a__training_dummy_qc.png | PASS | sack dummy, pot helmet, spring club arm, spiked base |
| trophy_cabinet | 1496 | 832 | 56% | 1.4x1.79x0.69 | 0.000 | PASS | gate/qc/village_life_a__trophy_cabinet_qc.png | PASS | timber display cabinet, shelves, red runner; grounded |
| wrestling_ring_post | 1316 | 600 | 46% | 1.05x2.39x0.96 | 0.000 | PASS | gate/qc/village_life_a__wrestling_ring_post_qc.png | PASS | ring post, pennant, rope loops, weight stones; grounded |

### village_life_b
| asset | lod0 | lod1 | ratio | size_m (QC) | min_y | check | sheet inspected | verdict | notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| birdhouse_tower | 2110 | 798 | 38% | 1.04x2.49x1.06 | 0.000 | PASS | gate/qc/village_life_b__birdhouse_tower_qc.png | PASS | crooked post, 4 birdhouses, vine; grounded |
| clothesline | 1598 | 920 | 58% | 3.26x2.21x0.7 | 0.000 | PASS | gate/qc/village_life_b__clothesline_qc.png | PASS | two forked posts, rope, 4 solid jagged-hem garments; grounded |
| festival_long_table | 2108 | 944 | 45% | 3x1.07x1.82 | 0.000 | PASS | gate/qc/village_life_b__festival_long_table_qc.png | PASS | trestle table + benches, cloth, food/mugs; grounded |
| village_bell | 2542 | 1062 | 42% | 2.41x2.83x1.28 | 0.000 | PASS | gate/qc/village_life_b__village_bell_qc.png | PASS | timber frame, brass bell, rope, patched roof; grounded |

### airfield_a
| asset | lod0 | lod1 | ratio | size_m (QC) | min_y | check | sheet inspected | verdict | notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| airfield_fuel_drums | 2584 | 1026 | 40% | 1.83x1.42x1.17 | 0.000 | PASS | gate/qc/airfield_a__airfield_fuel_drums_qc.png | PASS | 3 pallet drums, hand pump, hose; grounded |
| airfield_windsock | 2016 | 816 | 40% | 1.92x4.19x1.25 | 0.000 | PASS | gate/qc/airfield_a__airfield_windsock_qc.png | PASS | tripod pole, orange/linen striped sock, guy rope; grounded |
| runway_edge_light | 912 | 464 | 51% | 0.42x0.7x0.42 | 0.000 | PASS | gate/qc/airfield_a__runway_edge_light_qc.png | PASS | brass/teal bollard lantern, emissive node; grounded |
| runway_strip_marker | 1360 | 720 | 53% | 4x0.06x0.8 | 0.000 | PASS | gate/qc/airfield_a__runway_strip_marker_qc.png | PASS | flat 0.06 m teal/orange chevron strip, no letters; grounded |

### airfield_b
| asset | lod0 | lod1 | ratio | size_m (QC) | min_y | check | sheet inspected | verdict | notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| airfield_control_tower | 3430 | 1216 | 35% | 2.97x6.53x2.97 | 0.000 | PASS | gate/qc/airfield_b__airfield_control_tower_qc.png | PASS | tall timber lookout tower, ladder, cabin, blue roof, flag; LOD1 ok |
| airfield_hangar_frame | 3240 | 1692 | 52% | 5.98x4.26x3.2 | 0.000 | PASS | gate/qc/airfield_b__airfield_hangar_frame_qc.png | PASS | open 4-bay arched timber truss hangar frame; passable; LOD1 ok |
| airfield_repair_crane | 2700 | 1340 | 50% | 3.52x4.5x2.2 | 0.000 | PASS | gate/qc/airfield_b__airfield_repair_crane_qc.png | PASS | A-frame crane, boom, hook/chain, hanging crate, winch; grounded |
| airfield_tool_cart | 1846 | 796 | 43% | 1.72x1.44x1.03 | 0.000 | PASS | gate/qc/airfield_b__airfield_tool_cart_qc.png | PASS | 2-wheel hand cart, toolbox/tools, shelf; grounded |

### plane_kit_a
| asset | lod0 | lod1 | ratio | size_m (QC) | min_y | check | sheet inspected | verdict | notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| plane_prop_engine | 2276 | 894 | 39% | 1.79x1.98x0.92 | 0.000 | PASS | gate/qc/plane_kit_a__plane_prop_engine_qc.png | PASS | 3-blade wooden prop, teal radial engine, stand; no glass |
| plane_ramp | 1956 | 876 | 45% | 1.98x1.62x2.74 | 0.000 | PASS | gate/qc/plane_kit_a__plane_ramp_qc.png | PASS | patched teal/brass wedge ramp, cleats, tread strips; no glass |
| plane_seat | 1700 | 760 | 45% | 0.94x1.11x0.88 | 0.000 | PASS | gate/qc/plane_kit_a__plane_seat_qc.png | PASS | patched teal cockpit seat, cream cushion, straps, brass; no glass |
| plane_wing_brace | 1188 | 580 | 49% | 1.72x2.82x1.14 | 0.000 | PASS | gate/qc/plane_kit_a__plane_wing_brace_qc.png | PASS | angled patched strut, brass end brackets, footing; no glass |

### plane_kit_b
| asset | lod0 | lod1 | ratio | size_m (QC) | min_y | check | sheet inspected | verdict | notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| plane_cargo_straps | 1488 | 668 | 45% | 1.12x0.36x1.17 | 0.000 | PASS | gate/qc/plane_kit_b__plane_cargo_straps_qc.png | PASS | flat pallet, brass cleats/rings, strap tubes; grounded |
| plane_cockpit_frame | 3316 | 1236 | 37% | 1.56x1.81x2.54 | 0.000 | PASS | gate/qc/plane_kit_b__plane_cockpit_frame_qc.png | PASS | open-frame patched teal cockpit tub, roll cage, gauges; no glass |
| plane_wreck_tail | 2280 | 834 | 37% | 3.08x3.8x1.69 | 0.000 | PASS | gate/qc/plane_kit_b__plane_wreck_tail_qc.png | PASS | broken-base tail fin + stabilizer, patches; LOD1 ok |
| plane_wreck_wing | 1948 | 726 | 37% | 4.46x1.72x2.07 | 0.000 | PASS | gate/qc/plane_kit_b__plane_wreck_wing_qc.png | PASS | angled broken wing section, strut, patches; LOD1 ok |

### super_nature_a
| asset | lod0 | lod1 | ratio | size_m (QC) | min_y | check | sheet inspected | verdict | notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| giant_fern | 2136 | 932 | 44% | 3.57x3.45x3.5 | 0.000 | PASS | gate/qc/super_nature_a__giant_fern_qc.png | PASS | giant stalk/leaf clump on mound, fiddlehead; closed solids |
| giant_grass_clump | 1964 | 970 | 49% | 2.11x1.61x2 | 0.000 | PASS | gate/qc/super_nature_a__giant_grass_clump_qc.png | PASS | giant grass blades + tan seed heads, mound; closed |
| giant_pod_plant | 2672 | 1132 | 42% | 2.7x3x2.43 | 0.000 | PASS | gate/qc/super_nature_a__giant_pod_plant_qc.png | PASS | 3 seed pods on stalks/leaves, mound; closed |
| giant_sunflower | 2242 | 1042 | 46% | 2.34x4.79x2.27 | 0.000 | PASS | gate/qc/super_nature_a__giant_sunflower_qc.png | PASS | 4.8 m sunflower, petals/seed disc, leaves; LOD1 ok |

### super_nature_b
| asset | lod0 | lod1 | ratio | size_m (QC) | min_y | check | sheet inspected | verdict | notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| giant_bramble | 2428 | 1168 | 48% | 2.46x2.31x2.37 | 0.000 | PASS | gate/qc/super_nature_b__giant_bramble_qc.png | PASS | thorny bramble, red berries, thorns, mound; closed |
| giant_clover_patch | 1956 | 984 | 50% | 2.37x0.23x2.45 | 0.000 | PASS | gate/qc/super_nature_b__giant_clover_patch_qc.png | PASS | flat 0.23 m clover patch with flowers; grounded |
| giant_creeper_root | 2178 | 932 | 43% | 4.18x3.3x1.79 | 0.000 | PASS | gate/qc/super_nature_b__giant_creeper_root_qc.png | PASS | root arch with hanging vines/pods, passable; grounded |
| giant_luminous_mushroom | 2436 | 1152 | 47% | 2.9x3.8x2.84 | 0.000 | PASS | gate/qc/super_nature_b__giant_luminous_mushroom_qc.png | PASS | giant green mushroom, cyan glow ring (emissive node), 2 small caps; grounded |

### breakables_pairs
| asset | lod0 | lod1 | ratio | size_m (QC) | min_y | check | sheet inspected | verdict | notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| break_barrel_broken | 1156 | 652 | 56% | 0.98x0.53x0.97 | 0.000 | PASS | gate/qc/breakables_pairs__break_barrel_broken_qc.png | PASS | collapsed stave/hoop half-height; matches intact palette/footprint |
| break_barrel_intact | 1412 | 600 | 42% | 0.98x1.1x0.98 | 0.000 | PASS | gate/qc/breakables_pairs__break_barrel_intact_qc.png | PASS | barrel, brass/blue hoops, patch; matches broken |
| break_crate_broken | 1020 | 536 | 53% | 1.07x0.54x1.05 | 0.000 | PASS | gate/qc/breakables_pairs__break_crate_broken_qc.png | PASS | collapsed panels/debris, same gear/arrow/brass; matches intact |
| break_crate_intact | 1540 | 682 | 44% | 1.06x1.02x1.08 | 0.000 | PASS | gate/qc/breakables_pairs__break_crate_intact_qc.png | PASS | crate, gear/arrow pictogram, brass corners, crowbar |
| break_pot_broken | 736 | 304 | 41% | 0.88x0.34x0.89 | 0.000 | PASS | gate/qc/breakables_pairs__break_pot_broken_qc.png | PASS | clay shards with green band; matches intact palette/footprint |
| break_pot_intact | 998 | 466 | 47% | 0.8x0.8x0.7 | 0.000 | PASS | gate/qc/breakables_pairs__break_pot_intact_qc.png | PASS | clay pot, handles, lid, green band; grounded |
| break_sign_broken | 1192 | 704 | 59% | 1.37x1.07x0.82 | 0.000 | PASS | gate/qc/breakables_pairs__break_sign_broken_qc.png | PASS | snapped post + fallen mug board, same rocks/palette; matches intact |
| break_sign_intact | 1236 | 712 | 58% | 1.43x2x0.49 | 0.000 | PASS | gate/qc/breakables_pairs__break_sign_intact_qc.png | PASS | rock-based post, hanging mug pictogram board, orange pennant |

### slapstick_toys
| asset | lod0 | lod1 | ratio | size_m (QC) | min_y | check | sheet inspected | verdict | notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| slap_bounce_pad | 2676 | 1060 | 40% | 2.33x0.89x2.33 | 0.000 | PASS | gate/qc/slapstick_toys__slap_bounce_pad_qc.png | PASS | round stitched pad on 4 legs + spring, handles |
| slap_spring_glove | 1940 | 772 | 40% | 1.49x2.2x1.49 | 0.000 | PASS | gate/qc/slapstick_toys__slap_spring_glove_qc.png | PASS | pink foam glove on brass/blue coil spring, round base |

## Rejects
None. All 69 assets meet the brief/ART_STYLE bar: readable silhouettes in all 4 views, closed chunky geometry, no floating/exploded/inside-out parts, no alpha-like sheets, palette within family (teal/brass/timber/stone + single accents, no neon/pure black/white), grounded floor props (min_y 0.000), passable arches/gates (elf_living_arch, giant_creeper_root, airfield_hangar_frame), flat strips (runway_strip_marker 0.06 m ≤ 0.07 m, giant_clover_patch 0.23 m ≤ 0.3 m), no glass in plane kit, no letters/words (only pictograms/runes/abstract marks), slapstick toys read funny/bouncy, and all 4 breakable pairs match their intact partner in palette, scale and footprint.

## LOD1 sheets inspected (8/8)
- elf_living_arch — `_work/generated_assets/gate/lod1_elf_living_arch.png` — PASS (4.93×4.13×1.42 vs LOD0 4.94×4.14×1.50; same arch silhouette, passable)
- airfield_hangar_frame — `_work/generated_assets/gate/lod1_airfield_hangar_frame.png` — PASS (5.98×4.26×3.20; braces simplified, open/passable)
- airfield_control_tower — `_work/generated_assets/gate/lod1_airfield_control_tower.png` — PASS (2.98×6.53×2.98; tower/ladder/cabin preserved)
- plane_wreck_wing — `_work/generated_assets/gate/lod1_plane_wreck_wing.png` — PASS (4.45×1.70×2.07; patches reduced, silhouette kept)
- plane_wreck_tail — `_work/generated_assets/gate/lod1_plane_wreck_tail.png` — PASS (3.09×3.80×1.69; fin/stabilizer preserved)
- giant_sunflower — `_work/generated_assets/gate/lod1_giant_sunflower.png` — PASS (2.32×4.78×2.23; fewer petals, same head/stalk)
- orc_totem — `_work/generated_assets/gate/lod1_orc_totem.png` — PASS (1.82×4.93×1.67; bands/tusks/banner/spear kept)
- human_well_shrine — `_work/generated_assets/gate/lod1_human_well_shrine.png` — PASS (2.41×2.80×1.92; roof planks simplified, winch/bucket/well kept)

## Missing
None — 69/69 present.

## Evidence
Poll: 22:24:20 present=0/69 → 22:36:40 present=69/69 (`_work/generated_assets/gate/poll.log`); final builder write 1798558803.24 (plane_kit_b); md5 snapshot of 207 asset files unchanged before/after QC (`_work/generated_assets/gate/snapshot.md5`).

```
node assets/tools/generated-pipeline/check_asset.mjs aether/assets/models/generated/<folder>   # x14
  check_asset: 7/7 passed, 0 failed  (race_elf)
  check_asset: 7/7 passed, 0 failed  (race_orc)
  check_asset: 7/7 passed, 0 failed  (race_human)
  check_asset: 6/6 passed, 0 failed  (race_dwarf)
  check_asset: 4/4 passed, 0 failed  (village_life_a, village_life_b, airfield_a, airfield_b, plane_kit_a, plane_kit_b, super_nature_a, super_nature_b)
  check_asset: 8/8 passed, 0 failed  (breakables_pairs)
  check_asset: 2/2 passed, 0 failed  (slapstick_toys)
  all 14 folders exit=0 (logs in _work/generated_assets/gate/val_final/)

node assets/tools/generated-pipeline/verify-glb.mjs aether/assets/models/generated/<folder> --profile vcol   # x14
  138/138 file(s) passed the asset contract; all 14 folders exit=0

QC: QC_GLB=res://assets/models/generated/<folder>/<name>/<name>_lod{0,1}.glb QC_OUT=.../gate/qc/... QC_LABEL=<name> \
    assets/tools/generated-pipeline/qc_run.sh --path aether --rendering-driver vulkan --resolution 1280x960 res://tools/generated_qc/qc_turntable.tscn
  69/69 LOD0 + 8/8 LOD1 rendered rc=0, QC_TURNTABLE ok lines logged (_work/generated_assets/gate/logs/, render_lod0.log, render_lod1.log)
  QC size_m/min_y vs final sidecar: all 69 match (max delta ≤ 0.01 rounding), min_y=0.000 on every floor prop
```
