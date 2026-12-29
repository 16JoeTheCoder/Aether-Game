# Wave 1 · Lane W1-O — gate / QC (no new assets)

Read `WAVE_CONTEXT.md`, `ART_STYLE.md`, `assets/tools/generated-pipeline/README.md`, this brief.
Do not read other lanes' briefs or game code. You own **quality gate + QC sheets** for all 14 Wave 1
builder folders; you never create or edit assets, sidecars, generators or shared files.

## Expected roster (72 assets)

- `hero_ringwright`: ringwright_chakram, ringwright_chakram_large, ringwright_halo, ringwright_wrist_ring_l, ringwright_wrist_ring_r, ringwright_chest_sun, ringwright_pauldron_l
- `hero_rootcaller`: rootcaller_gauntlet_l, rootcaller_gauntlet_r, rootcaller_root_pauldron, rootcaller_seed_pod_belt, rootcaller_thorn_crown, rootcaller_stone_bracer, rootcaller_back_roots
- `hero_hexhand`: hexhand_card_holster, hexhand_card_fan, hexhand_card, hexhand_staff_head, hexhand_half_cape, hexhand_collar, hexhand_arcane_orb
- `hero_wearables`: hero_shoulder_plate_l, hero_shoulder_plate_r, hero_rocket_pack, hero_utility_belt, hero_cape_short
- `hero_cores_plates`: hero_mark_core_small, hero_mark_core_large, hero_boot_greave_l, hero_boot_greave_r, boss_break_plate_a, boss_break_plate_b, boss_break_plate_c
- `lair_hive`: lair_hive_gate, lair_hive_pod_cluster, lair_hive_pillar, lair_hive_sac, lair_hive_ribcage_arch, lair_hive_defender_throne, trophy_hive_heart
- `lair_archon`: lair_archon_gate, lair_archon_pylon, lair_archon_mirror_shard, lair_archon_plinth, lair_archon_rune_ring, trophy_archon_halo, trophy_archon_mask
- `lair_colossus`: lair_colossus_chain, lair_colossus_broken_plate, lair_colossus_chime, lair_colossus_shackle
- `colossus_plates`: boss_armor_plate_a, boss_armor_plate_b, boss_armor_plate_c, trophy_colossus_core
- `lair_chieftain`: lair_raid_war_tent, lair_raid_totem, lair_raid_war_drum, lair_raid_weapon_rack, trophy_chieftain_horn
- `lair_imp`: lair_imp_cage_pile, lair_imp_standard, trophy_imp_crown
- `lair_aegis`: lair_aegis_statue, lair_aegis_shield_rack, trophy_aegis_shield
- `lair_dino`: lair_dino_ribcage, lair_dino_nest, trophy_dino_tooth
- `lair_mech`: lair_mech_cable_stack, lair_mech_engine_block, trophy_mech_core

## Duties

1. **Wait for the builders.** Poll the 14 folders every ~30–45 s (`sleep 30` in shell) until all 72
   `<name>/<name>_lod0.glb` + `<name>_lod1.glb` + `<name>.json` exist in
   `aether/assets/models/generated/<folder>/`. Cap the wait at ~45 minutes; if some are still missing
   after that, report them as MISSING and evaluate what exists.
2. **Validators.** As folders complete, run (from repo root):
   - `node assets/tools/generated-pipeline/check_asset.mjs aether/assets/models/generated/<folder>`
   - `node assets/tools/generated-pipeline/verify-glb.mjs aether/assets/models/generated/<folder> --profile vcol`
   Record every FAIL line verbatim.
3. **QC sheets.** For every asset, the expected sheet is
   `_work/generated_assets/<folder>/<name>_qc.png`. If it is missing, render it yourself through the
   queue (never call godot directly for QC; never more than 3 windows):
   ```bash
   QC_GLB=res://assets/models/generated/<folder>/<name>/<name>_lod0.glb \
   QC_OUT=/home/main/Documents/Aether-Game/_work/generated_assets/<folder>/<name>_qc.png \
   QC_LABEL=<name> \
   assets/tools/generated-pipeline/qc_run.sh --path aether --rendering-driver vulkan --resolution 1280x960 \
     res://tools/generated_qc/qc_turntable.tscn
   ```
   Also render one LOD1 sheet for each of the 8 biggest centrepieces (gates, pillar, ribcage arch, statue,
   war tent, engine block, chime, broken plate) to
   `_work/generated_assets/gate/lod1_<name>.png` and inspect it (LOD1 silhouette must still read).
4. **Strict visual audit (you are the gate).** Open every QC PNG with the `read` tool and judge:
   - Silhouette readable in all 4 cells (front/3-4/side/back); asset fills the frame sensibly.
   - No floating/misplaced/intersecting parts, no inside-out/black faces, no exploded geometry, no
     missing or absurdly scaled parts; overlaps at joins; looks finished and chunky like the brief.
   - Palette in family (ART_STYLE limits) — flag any out-of-palette/neon pure-white/pure-black look.
   - Proportions/size plausible vs the brief's target size; floor props sit on the ground; wearables are
     coherent objects centred near the origin; gates passable; text-free.
   - `spin_pivot` / `emissive_slot` nodes visible and sensible where declared.
   - Sidecar metadata: `aether_use`, `wave: 1`, `lane`, `tags` present; wearables have `attach_bone`
     (valid 65-joint UAL name) + `attach_offset_m` + `socket_role`; `break_pair` n/a; declared pivot
     booleans match nodes. Flag duplicate/ambiguous assets or placeholder-looking geometry.
   - Any asset not meeting the bar gets REJECT with concrete fix instructions.
5. **Write the report** to `assets/tools/generated-pipeline/waves/wave1/gate_report.md`:
   - Header: counts requested 72 / present / check_asset pass-fail / verify-glb pass-fail / sheets
     inspected / rejects.
   - Per folder: asset table (name, lod0, lod1, ratio, size, min_y, check, sheet inspected y/n,
     verdict PASS|REJECT, issue/fix note).
   - `## Rejects` section: numbered per asset with exact defects + required fix.
   - `## Missing` section (if any).
   - `## Evidence`: exact command lines run + summary lines.
6. **Return a compact final report** to the lead: counts, PASS/REJECT list with one-line reasons,
   report path. Do not modify any asset, sidecar, generator, index or catalog file.

Scratch for your logs: `_work/generated_assets/gate/`. No commits, no `godot --import`, no game code.
