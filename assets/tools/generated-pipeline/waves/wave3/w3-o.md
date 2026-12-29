# Wave 3 · Lane W3-O — gate / QC (no new assets)

Read `WAVE_CONTEXT.md`, `ART_STYLE.md`, `assets/tools/generated-pipeline/README.md`, this brief.
Do not read other lanes' briefs or game code. You own **quality gate + QC sheets** for all 14 Wave 3
builder folders; never create or edit assets, sidecars, generators or shared files.

## Expected roster (72 assets)

- `breakables_more_a` (4): break_bench_intact, break_bench_broken, break_chair_intact, break_chair_broken
- `breakables_more_b` (4): break_stall_intact, break_stall_broken, break_lantern_intact, break_lantern_broken
- `slapstick_more_a` (4): slap_giant_mallet, slap_banana_peel, slap_trampoline, slap_launch_spring
- `slapstick_more_b` (4): slap_padded_post, slap_water_spray, slap_helmet_launcher, slap_comedy_button
- `giant_flora_a1` (4): giant_pitcher_plant, giant_dandelion, giant_orchid, giant_bulb
- `giant_flora_a2` (4): giant_thistle, giant_seed_head, giant_moss_mound, giant_reed_cluster
- `giant_flora_b1` (4): giant_glow_cap, giant_spore_pod, giant_tendril, giant_root_arch
- `giant_flora_b2` (4): giant_bracket_fungus, giant_vine_curtain, giant_crystal_lotus, giant_cattail
- `hero_alt_gear` (8): petrel_alt_bracer, tempest_alt_axe_head, skein_alt_web_shooter, ringwright_alt_halo, rootcaller_alt_crown, hexhand_alt_staff, hero_alt_jetpack, hero_alt_battle_skirt
- `gore_dismember` (8): ragdoll_limb_arm, ragdoll_limb_leg, ragdoll_limb_head, ragdoll_stump_cap, ragdoll_armor_chunk, ragdoll_helmet_cracked, ragdoll_trophy_hand, ragdoll_boot_chunk
- `festival_a` (4): festival_ring_toss, festival_scoreboard, festival_strength_bell, festival_cheer_stand
- `festival_b` (4): festival_confetti_cannon, festival_podium, festival_flag_bunting, festival_prize_shelf
- `landmarks` (8): landmark_aether_crash_pod, landmark_hero_statue, landmark_broken_gate, landmark_offering_bowl, landmark_world_tree_stump, landmark_sky_hook, landmark_old_banner, landmark_meteor_shard
- `village_upgrades` (8): upgrade_forge_bellows, upgrade_granary_sacks, upgrade_healer_herb_shelf, upgrade_tavern_garden, upgrade_barracks_rack, upgrade_workshop_bench, upgrade_shrine_offerings, upgrade_watchtower_brazier

## Duties

1. **Wait for the builders.** Poll the 14 folders every ~30–45 s (`sleep 30` in shell) until all 72
   `<name>/<name>_lod0.glb` + `<name>_lod1.glb` + `<name>.json` exist under
   `aether/assets/models/generated/<folder>/`. Cap the wait at ~50 minutes; then report MISSING and
   evaluate what exists.
2. **Validators.** Run per folder:
   - `node assets/tools/generated-pipeline/check_asset.mjs aether/assets/models/generated/<folder>`
   - `node assets/tools/generated-pipeline/verify-glb.mjs aether/assets/models/generated/<folder> --profile vcol`
   Record every FAIL verbatim. Confirm sidecar `wave: 3`, `lane`, `tags`, `theme`
   (`village` for breakables/slapstick/festival/village_upgrades; `wild` for flora/landmarks),
   `break_pair` both directions in `breakables_more_a` / `breakables_more_b`, `emissive_slot` /
   `spin_pivot` booleans match existing nodes, `hero_alt_gear` wearables carry a valid UAL
   `attach_bone` + `attach_offset_m` + `socket_role`, and `hero_alt_gear` is accepted under the hero
   gear budget (check_asset.mjs `HERO_GEAR_FOLDERS` includes `hero_alt_gear`).
3. **QC sheets.** Expected builder sheets: `_work/generated_assets/<folder>/<name>_qc.png`. Render any
   missing sheet yourself through the queue (never call godot directly for QC):
   ```bash
   QC_GLB=res://assets/models/generated/<folder>/<name>/<name>_lod0.glb \
   QC_OUT=/home/main/Documents/Aether-Game/_work/generated_assets/<folder>/<name>_qc.png \
   QC_LABEL=<name> \
   assets/tools/generated-pipeline/qc_run.sh --path aether --rendering-driver vulkan --resolution 1280x960 \
     res://tools/generated_qc/qc_turntable.tscn
   ```
   Render LOD1 sheets for the biggest pieces (landmark_world_tree_stump, landmark_hero_statue,
   landmark_sky_hook, festival_strength_bell, giant_glow_cap, giant_root_arch, hero_alt_jetpack,
   hero_alt_battle_skirt) to `_work/generated_assets/gate/lod1_<name>.png` and inspect them.
4. **Strict visual audit.** Open EVERY QC PNG with the `read` tool and judge:
   - Silhouette readable in all 4 cells; chunky, finished, on-theme (slapstick reads funny/springy;
     flora reads oversized and closed-solid; festival reads celebratory fairground; landmarks read as
     big unique scenic pieces; village upgrades read as each service; alt gear reads on-hero and
     distinct from Wave 1 gear; gore_dismember reads as stylized painted-toy debris, non-gruesome).
   - No floating/misplaced/intersecting/inside-out geometry, no exploded parts, no thin alpha-like
     sheets, no missing sub-features promised in the brief, no text/letters/digits anywhere.
   - Palette within ART_STYLE family and saturation limits (hero_alt_gear glow accents allowed ≤ 0.76;
     all world folders ≤ 0.62 even in glow nodes); sizes plausible/±10% of the brief; floor props
     grounded; gates/arches passable (`giant_root_arch`, `landmark_broken_gate` opening);
     `giant_vine_curtain` has a visible gap; breakable broken halves visibly match their intact
     partner (scale/palette/footprint); wearables have wearable proportions and clean socket origins.
   - Sidecar metadata complete and consistent; `break_pair` both ways; pivots declared only when the
     node exists; no duplicate-looking assets.
   - Any asset below the bar gets REJECT with concrete fix instructions.
5. **Write the report** to `assets/tools/generated-pipeline/waves/wave3/gate_report.md`: counts
   requested 72 / present / check_asset / verify-glb / sheets inspected / rejects; per-folder asset table
   (name, lod0, lod1, ratio, size, min_y, check, sheet inspected, verdict PASS|REJECT, issue/fix);
   `## Rejects` numbered defects + required fixes; `## Missing`; `## Evidence` (commands + summary lines).
6. **Return a compact final report** to the lead: counts, PASS/REJECT list with one-line reasons,
   report path. Scratch: `_work/generated_assets/gate/`. No commits, no `godot --import`, no game code.
