# Wave 2 · Lane W2-O — gate / QC (no new assets)

Read `WAVE_CONTEXT.md`, `ART_STYLE.md`, `assets/tools/generated-pipeline/README.md`, this brief.
Do not read other lanes' briefs or game code. You own **quality gate + QC sheets** for all 14 Wave 2
builder folders; never create or edit assets, sidecars, generators or shared files.

## Expected roster (69 assets)

- `race_elf` (7): elf_waystone, elf_living_arch, elf_star_lantern, elf_leaf_banner, elf_moon_basin, elf_seed_rack, elf_standing_shrine
- `race_orc` (7): orc_totem, orc_war_banner, orc_hide_rack, orc_spiked_fence, orc_forge_anvil, orc_champion_post, orc_weapon_pile
- `race_human` (7): human_bell_frame, human_market_sign, human_ale_rack, human_town_noticeboard, human_plough, human_well_shrine, human_gravestone_pair
- `race_dwarf` (6): dwarf_mine_winch, dwarf_ore_cart, dwarf_rune_anvil, dwarf_brew_vat, dwarf_deep_lamp, dwarf_mining_stack
- `village_life_a` (4): training_dummy, wrestling_ring_post, trophy_cabinet, hero_wanted_board
- `village_life_b` (4): village_bell, clothesline, birdhouse_tower, festival_long_table
- `airfield_a` (4): airfield_windsock, runway_edge_light, runway_strip_marker, airfield_fuel_drums
- `airfield_b` (4): airfield_hangar_frame, airfield_tool_cart, airfield_control_tower, airfield_repair_crane
- `plane_kit_a` (4): plane_ramp, plane_seat, plane_prop_engine, plane_wing_brace
- `plane_kit_b` (4): plane_cockpit_frame, plane_cargo_straps, plane_wreck_tail, plane_wreck_wing
- `super_nature_a` (4): giant_fern, giant_sunflower, giant_pod_plant, giant_grass_clump
- `super_nature_b` (4): giant_luminous_mushroom, giant_creeper_root, giant_bramble, giant_clover_patch
- `breakables_pairs` (8): break_barrel_intact, break_barrel_broken, break_crate_intact, break_crate_broken, break_pot_intact, break_pot_broken, break_sign_intact, break_sign_broken
- `slapstick_toys` (2): slap_spring_glove, slap_bounce_pad

## Duties

1. **Wait for the builders.** Poll the 14 folders every ~30–45 s (`sleep 30` in shell) until all 69
   `<name>/<name>_lod0.glb` + `<name>_lod1.glb` + `<name>.json` exist under
   `aether/assets/models/generated/<folder>/`. Cap the wait at ~45 minutes; then report MISSING and
   evaluate what exists.
2. **Validators.** Run per folder:
   - `node assets/tools/generated-pipeline/check_asset.mjs aether/assets/models/generated/<folder>`
   - `node assets/tools/generated-pipeline/verify-glb.mjs aether/assets/models/generated/<folder> --profile vcol`
   Record every FAIL verbatim. Confirm sidecar `theme` (`elf_grove`/`orc_hold`/`human_haven`/`mining_camp`/
   `village`/`airfield`/`wild`), `wave: 2`, `lane`, `tags`, `break_pair` both directions in
   `breakables_pairs`, and `emissive_slot` booleans match existing nodes.
3. **QC sheets.** Expected builder sheets: `_work/generated_assets/<folder>/<name>_qc.png`. Render any
   missing sheet yourself through the queue (never call godot directly for QC):
   ```bash
   QC_GLB=res://assets/models/generated/<folder>/<name>/<name>_lod0.glb \
   QC_OUT=/home/main/Documents/Aether-Game/_work/generated_assets/<folder>/<name>_qc.png \
   QC_LABEL=<name> \
   assets/tools/generated-pipeline/qc_run.sh --path aether --rendering-driver vulkan --resolution 1280x960 \
     res://tools/generated_qc/qc_turntable.tscn
   ```
   Render LOD1 sheets for the biggest pieces (elf_living_arch, airfield_hangar_frame,
   airfield_control_tower, plane_wreck_wing, plane_wreck_tail, giant_sunflower, orc_totem, human_well_shrine)
   to `_work/generated_assets/gate/lod1_<name>.png` and inspect them.
4. **Strict visual audit.** Open EVERY QC PNG with the `read` tool and judge:
   - Silhouette readable in all 4 cells; chunky, finished, on-theme (race identity clear for race_*;
     plane kit reads dwarf-built patched; super nature reads oversized and closed-solid; slapstick reads
     funny/bouncy).
   - No floating/misplaced/intersecting/inside-out geometry, no exploded parts, no thin alpha-like
     sheets, no missing sub-features promised in the brief, no text/letters.
   - Palette within ART_STYLE family and saturation limits; sizes plausible/±10% of the brief; floor
     props grounded; gates/arches passable; plane kit has no glass; flat pieces (runway_strip_marker ≤
     0.07 m, giant_clover_patch ≤ 0.3 m, rope/cable spools) flat; breakable broken halves visibly match
     their intact partner (scale/palette/footprint).
   - Sidecar metadata complete and consistent; `break_pair` both ways; no duplicate-looking assets.
   - Any asset below the bar gets REJECT with concrete fix instructions.
5. **Write the report** to `assets/tools/generated-pipeline/waves/wave2/gate_report.md`: counts
   requested 69 / present / check_asset / verify-glb / sheets inspected / rejects; per-folder asset table
   (name, lod0, lod1, ratio, size, min_y, check, sheet inspected, verdict PASS|REJECT, issue/fix);
   `## Rejects` numbered defects + required fixes; `## Missing`; `## Evidence` (commands + summary lines).
6. **Return a compact final report** to the lead: counts, PASS/REJECT list with one-line reasons,
   report path. Scratch: `_work/generated_assets/gate/`. No commits, no `godot --import`, no game code.
