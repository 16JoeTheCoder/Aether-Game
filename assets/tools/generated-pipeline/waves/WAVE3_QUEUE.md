# Super-Wave 3 — PREPPED, QUEUED, NOT STARTED

**Status: PREPPED — DO NOT RUN unless Josef explicitly says "go wave 3".** All 14 builder lane briefs
(`waves/wave3/w3-a.md` … `w3-n.md`), the gate brief (`waves/wave3/w3-o.md`) and the merged 8-subagent
execution plan (`waves/wave3/W3_PLAN.md`) are written and ready. `check_asset.mjs` now lists
`hero_alt_gear` in `HERO_GEAR_FOLDERS`. Nothing has been generated or imported for Wave 3 yet.

Wave 3 follows the same operating model, `ART_STYLE.md`, `WAVE_CONTEXT.md`, palette, pipeline gates,
3-slot QC queue and lead-commit rules as Waves 1–2. Use the merged 8-subagent shape (7 double-lane
builders + 1 gate) to respect provider rate limits. Output root stays
`aether/assets/models/generated/<folder>/`; all 14 folders are new; sidecar `wave: 3`; `check_asset.mjs`
accepts wave 3.

## Planned lanes — 14 builder lanes (72 assets) + 1 gate

| Lane | Folder | Assets |
|---|---|---|
| W3-A | `breakables_more_a` | `break_bench_intact/broken` (1.8 m), `break_chair_intact/broken` (1 m) — 4 |
| W3-B | `breakables_more_b` | `break_stall_intact/broken` (2.4 m), `break_lantern_intact/broken` (2.8 m, amber `emissive_slot`) — 4 |
| W3-C | `slapstick_more_a` | `slap_giant_mallet` (2.4 m), `slap_banana_peel` (0.5 m oversized comic peel), `slap_trampoline` (2.8 m crate-lid spring pad), `slap_launch_spring` (1.2 m coil launcher) — 4 |
| W3-D | `slapstick_more_b` | `slap_padded_post` (2.4 m), `slap_water_spray` (1.8 m pump/nozzle), `slap_helmet_launcher` (1.6 m), `slap_comedy_button` (1.2 m giant red floor button, no text) — 4 |
| W3-E | `giant_flora_a1` | `giant_pitcher_plant` (3 m), `giant_dandelion` (2.4 m), `giant_orchid` (3 m), `giant_bulb` (2.2 m) — 4 |
| W3-F | `giant_flora_a2` | `giant_thistle` (2.5 m), `giant_seed_head` (3 m), `giant_moss_mound` (2.5 m wide), `giant_reed_cluster` (3.2 m) — 4 |
| W3-G | `giant_flora_b1` | `giant_glow_cap` (4 m), `giant_spore_pod` (2.8 m, `emissive_slot`), `giant_tendril` (4 m), `giant_root_arch` (5 m) — 4 |
| W3-H | `giant_flora_b2` | `giant_bracket_fungus` (3 m), `giant_vine_curtain` (5 m tall × 2 m), `giant_crystal_lotus` (2.6 m, cyan `emissive_slot`), `giant_cattail` (3.2 m) — 4 |
| W3-I | `hero_alt_gear` | `petrel_alt_bracer`, `tempest_alt_axe_head`, `skein_alt_web_shooter`, `ringwright_alt_halo`, `rootcaller_alt_crown`, `hexhand_alt_staff`, `hero_alt_jetpack`, `hero_alt_battle_skirt` — 8 (wearables, UAL bones/sockets as in `assets/rig-ref/rig-manifest.json`) |
| W3-J | `gore_dismember` | `ragdoll_limb_arm`, `ragdoll_limb_leg`, `ragdoll_limb_head`, `ragdoll_stump_cap`, `ragdoll_armor_chunk`, `ragdoll_helmet_cracked`, `ragdoll_trophy_hand`, `ragdoll_boot_chunk` — 8 (stylized, non-gruesome, capsule-friendly, no textures) |
| W3-K | `festival_a` | `festival_ring_toss` (2 m post + pegs/rings), `festival_scoreboard` (2.4 m blank pictogram counter), `festival_strength_bell` (4.5 m mallet + bell), `festival_cheer_stand` (4 m two-tier timber stand) — 4 |
| W3-L | `festival_b` | `festival_confetti_cannon` (1.8 m), `festival_podium` (3 m three-step plinth), `festival_flag_bunting` (6 m rope + chunky flags), `festival_prize_shelf` (2 m) — 4 |
| W3-M | `landmarks` | `landmark_aether_crash_pod` (3.5 m half-buried), `landmark_hero_statue` (4.5 m original generic hero, no Marvel likeness), `landmark_broken_gate` (5 m), `landmark_offering_bowl` (1.6 m), `landmark_world_tree_stump` (6 m), `landmark_sky_hook` (7 m ruined cable anchor), `landmark_old_banner` (5 m), `landmark_meteor_shard` (2.8 m) — 8 |
| W3-N | `village_upgrades` | `upgrade_forge_bellows` (2.2 m), `upgrade_granary_sacks` (2 m), `upgrade_healer_herb_shelf` (2.2 m), `upgrade_tavern_garden` (3 m planter), `upgrade_barracks_rack` (3 m), `upgrade_workshop_bench` (2.6 m), `upgrade_shrine_offerings` (2 m), `upgrade_watchtower_brazier` (2.4 m, ember `emissive_slot`) — 8 |
| W3-O | gate/QC | validate all 15 folders, render missing sheets via 3-slot queue, inspect every sheet, write `waves/wave3/gate_report.md` |

Per-lane briefs are written: `waves/wave3/w3-a.md` … `w3-o.md` (same structure as `waves/wave1`/`wave2`);
execution plan: `waves/wave3/W3_PLAN.md`; gate/QC counts: 72 assets requested. When Josef says
"go wave 3", run S1–S4 first then S5–S8 per `W3_PLAN.md`, then the lead index/catalog/import/gates,
handoff + bible update and `waves/wave3/WIRING_MAP.md`.
