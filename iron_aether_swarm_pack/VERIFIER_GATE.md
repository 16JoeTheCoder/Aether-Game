# VERIFIER_GATE — Lean Verification Gates (v2, verified commands)

Run from `ROOT` = `C:\Users\Josef\Documents\Aether-Game\assets`. Record PASS/FAIL evidence in `PLAN.md` (Testing Agent owns the gate table). Do not build giant test frameworks; pass these four gates cleanly.

> **Verified facts about this host (2026-12-27):** Godot `4.8.stable.official.6b1d9928d`; the open Godot editor window (`Aether - Godot Engine`) is on `Documents\aether`, an empty project, not our target `ROOT\aether` (still: headless only, never delete `game/.godot`, never run the GUI editor); `godot --headless --path aether --check-only` **without** `--script` boots the main scene and is NOT a checker; `--check-only --script <file>` only works for scripts without autoload references (it fails with `Identifier not found: GameEvents` otherwise); PNG captures need a real window (non-headless viewer).

## Gate 1 — Native Import, Compile Sweep & Boot

```powershell
# 1) import (builds .godot cache, class_name cache, .import files)
godot --headless --path aether --import

# 2) compile-sweep every GDScript in a real scene run (autoloads active, so GameEvents/NetProtocol/AssetResolver compile)
godot --headless --path aether res://tools/parse_check.tscn
#    expect "PARSE CHECK total=N failed=0" and exit 0; failures print "PARSE FAIL res://..." + SCRIPT ERROR lines

# 3) boot the real main scene headless for 120 frames
godot --headless --path aether --quit-after 120 2>&1 | Select-String -Pattern 'SCRIPT ERROR|ERROR|Parse Error'
```
**PASS criteria:** (1) exits 0 with zero `SCRIPT ERROR` / `Failed to load` lines for project files; (2) the sweep prints `failed=0`, exits 0 and the `total=N` count matches `(Get-ChildItem game -Recurse -Filter *.gd).Count - 1` (all `.gd` under `aether/` except `parse_check.gd` itself); (3) the boot scan prints **no lines**. (GDScript *warnings* like unused variables are tolerated; `SCRIPT ERROR`, parse errors and load errors are not.) Record N and the exit codes. `tools/parse_check.gd|tscn` is owned by Main (source in `01_BUILDER_CONTRACT.md` §8); if it is missing, record Gate 1 as FAIL and report it as a bug — you do not author product/tooling files other than `smoke_test.*`.

## Gate 2 — Visual Asset Gate (`viewer.tscn` + `verify-glb.mjs` + `verify-png.mjs`)

**2a. Contract checks (Node, from `ROOT`):**
```powershell
node tools/asset-pipeline/verify-glb.mjs --profile vcol models/iron_man models/jarvis_companion      # 6/6 PASS (lod0/1/2 each)
node tools/asset-pipeline/verify-glb.mjs --profile pack aether/assets/packs/mobs/*.glb aether/assets/packs/anims/*.glb
node tools/asset-pipeline/check-catalog.mjs                                                           # CATALOG OK
node tools/asset-pipeline/smoke-test.mjs                                                              # existing tool self-test still passes
```
**2b. Captures (non-headless `godot --path aether res://tools/viewer.tscn -- …`), each checked with `node tools/asset-pipeline/verify-png.mjs <png>` and opened/inspected:**

| # | Asset | Command tail | Pass criteria |
| :--- | :--- | :--- | :--- |
| 1 | Custom Iron Man (`--vcol`) | `--model res://assets/models/iron_man_lod0.glb --clip flight_boost --time 0.4 --camera quad --vcol --out <ROOT>/models/iron_man/preview_quad_flight_boost_t0.40.png` | stdout `VIEWER skin_joints=65`, `VIEWER clips=` lists all 14 names (`idle_grounded … aerial_exec_grab`), `VIEWER color0_check=PASS`, 9 socket nodes and 3 mark sub-mesh nodes present, `verify-glb --profile vcol` PASS, PNG valid 1280×800, quad tiles all rendered, complete silhouette, armored parts attached to the right joints, no missing limbs |
| 2 | Custom JARVIS (`--vcol`) | `--model res://assets/models/jarvis_companion_lod0.glb --clip prism_deploy_spread --time 0.5 --camera quad --vcol --out <ROOT>/models/jarvis_companion/preview_quad_prism_deploy_spread_t0.50.png` | stdout `VIEWER skin_joints=` = manifest joint count (12–24), `VIEWER clips=` lists the 6 names (`hover_skate_idle, rail_fire, prism_deploy_spread, blink_dash_squash, tow_carry, ragdoll_spark_spin`), 8 `JARVIS_SOCKETS` nodes present, `verify-glb --profile vcol` PASS, PNG valid, dorsal fins visibly fanned in the prism pose, silhouette complete |
| 3 | Downloaded Bestiary GLB, **native** (no `--vcol`) | `--model res://assets/packs/mobs/imp.glb --camera quad --out <ROOT>/models/_reports/preview_quad_imp_native.png` | stdout `VIEWER materials=native`, `VIEWER textured_materials=` > 0, PNG valid, textured monster intact (no vertex loss), quad tiles rendered |

Supporting captures (recommended, not gate-blocking if #1–#3 pass): Iron Man `--clip idle_grounded --time 0.5 --camera iso --vcol`; `packs/mobs/orc_male.glb` native; one nature + one village pack pick native. The 14 clip names, 9/8 socket names, 3 mark sub-mesh names and joint count are checked with the viewer or a tiny headless probe — quote the stdout line that proves each.

## Gate 3 — Non-Vacuous Runtime Smoke Test (`aether/tools/smoke_test.gd`)

Run either `godot --headless --path aether res://tools/smoke_test.tscn` (recommended: autoloads active) or `godot --headless --path aether --script res://tools/smoke_test.gd` (the test must install stand-in autoloads at `/root` first — `--script` SceneTree runs have no autoloads). The test must mutate real state and assert real outcomes; it prints `SMOKE nn PASS/FAIL …` per invariant and exits 0 only when all 10 pass. Total runtime ≤ 90 s.

1. **Config & Catalog Integrity:** `aether/data/game_config.json` and `aether/data/asset_catalog.json` parse; `island_radius_m == 750.0`; through `AssetResolver`: `hero_iron_man`, `jarvis_companion`, `mobs.<BIOME>` (all 4), `mobs.gimmicks.*` (all 6), `boss_colossus`, `poi.<BIOME>` (all 4), all 8 `building.<MODULE>`, `audio.gore_splat` resolve to existing `res://` files (`FileAccess.file_exists` + `ResourceLoader.exists` for the 2 custom GLBs); ≥ 6 distinct files across ≥ 3 categories.
2. **Deterministic WorldGen:** `generate(1337, [])` twice → identical `get_poi_positions()` (≥ 16, same order) and identical `get_terrain_height_at()` samples; 45 m compound plateau flat (heights within 0.05 m for r ≤ 40); 4 distinct biomes across ring midpoints; `generate()` duration recorded (< 4 s expected).
3. **Iron Man Flight & Power Triangle:** double-tap `jump_ascend` within 0.28 s moves `GROUNDED → HOVER`; cruise/boost reachable (`FLIGHT_CRUISE`/`FLIGHT_BOOST`); pushing heat to `100` while airborne → `ICING_STALL`; Ground Slam (or landing slam) clears the stall and vents heat below 100.
4. **Zero-Glitch Hero Camera Mask:** `hero.get_camera_rig().get_spring_arm().collision_mask == 3` (layers 1+2 only), on ground and in flight.
5. **Non-Glitchy 2 m Building & Shared Aether:** solo lobby starts at 250 aether; `REINFORCED_WALL` (25) then `REPULSOR_BUMPER` (70) placed via `BuildManager.place_module` → aether 225 then 155; snapped 2.0 m grid positions; only primitive `BoxShape3D`/wedge colliders under both (zero `ConcavePolygonShape3D`); bumper overlap produces a launch impulse equal to `bumper_launch_impulse` (42.0) (body velocity jump or the module's recorded last launch).
6. **World Stability & Boss Trigger:** `set_stability(100→50→25→1→0)`: `herald_spawned` at 50 and 25 only; boss (`is_boss_awakened()` / node in group `"boss"`) only at 0; default run → `is_ascended() == false` (4.5x, 8500 HP); maxed run → `is_ascended() == true`, `get_max_hp() == 13500`, scale 5.5x.
7. **Desperate Last Stand:** Compound Core HP → 0 via `apply_damage` → `desperate_last_stand_triggered` fires once, `is_destroyed()`, hero `is_mortal_respawn_enabled() == false`, `+15%` heat-dissipation overclock active, run NOT ended (phase stays `DESPERATE_LAST_STAND`/`ACTIVE_RUN`).
8. **Mortal Respawn & Power Core:** killing the hero while the beacon lives drops a Power Core (`get_power_core_node()` or `pickups` node with `pickup_kind == "power_core"`), emits `hero_mortal_respawned`, hero → `MORTAL_DEPOWERED`; reaching the core emits `hero_power_core_reclaimed` and restores armored `GROUNDED` state.
9. **Independent JARVIS & Pool Caps:** solo boot spawns active `JarvisWingman` (tier 1); `upgrade_jarvis_tier(2)` then `(3)` with enough aether → tier 2 then 3, exactly 300 + 650 aether spent, `jarvis_tier_upgraded` twice, `jarvis_toast_emitted` observed; `RagdollPool.get_active_count() <= 16` after 40 requests; `GorePool.get_active_gib_count() <= 32` and `get_active_decal_count() <= 64` after 60 gore payloads (`gib_count 6`), and both still capped with `gore_level = 0` (counts do not grow).
10. **Profile Persistence & Victory Cutscene:** `BadgeId.ASCENDED_SLAYER` unlocked → `save()` → fresh `ProfileStore.load_profile()` → `has_badge == true` from `user://iron_aether_profile.json` (restore the user's real profile afterwards); boss kill / `boss_collapsed` → `victory_cutscene_started` fires with live `squad_states` (heroes + JARVIS in solo) carrying `damage_wear` and `blood_splatter`; cutscene runs `victory_cutscene_duration_s` (8.0 ± 0.5 s wall clock) and `run_completed(true, …)` fires after it.


11. **Style Normalizer, Hero Kit, Impact Bus & Prism Relay:** copy/load `res://tools/style_normalizer.gd` and assert it `extends EditorScenePostImport` with the three tier constants (`BELOW_QUATERNIUS`, `MIDPOINT_QUATERNIUS`, `ABOVE_QUATERNIUS`); instantiate `HeroKitResource.load_kit("res://data/heroes/iron_man_kit.tres")` → `hero_id == &"IRON_MAN"`, 9 socket entries, 3 mark submeshes, `ground_speed` 8.5 / `hover_speed` 16.0 / `boost_speed` 62.0, `max_roll_bank_deg` 40.0, ≥ 5 ability tags; `PhysicsImpactBus.make_payload(1, 10.0, "t")` → `to_dict()` has all 8 keys; `set_active_mutators([MutatorId.PINBALL_CHAOS])` → `get_impulse_multiplier() == 2.0` (reset to `[]` → 1.0); `PrismRelayInterface.refract_ability(get_tree(), &"unibeam", origin, dir, 1.0)` returns a Dictionary with key `accepted` (false when no relay active; with a JARVIS in prism relay state → accepted true, multiplier ≈ `prism_relay_damage_mult` 1.85).
12. **Tactical Overlord Mode, Wall of Shame, Early-Rising Colossus & Telemetry:** (a) on a solo run forced into `DESPERATE_LAST_STAND` with the local hero eliminated (`is_eliminated() == true`), the host path emits `overlord_mode_entered(1)` within 1 s; calling `NetProtocol.request_overlord_action(OverlordAction.PAINT_PYLON_LOCK, pos)` with an alive Targeting Pylon creates a node in group `"painted_lock_target"`; `CALL_ORBITAL_BARRAGE` with ≥ 220 aether spends exactly 220 and emits `emergency_protocol_triggered`; `PILOT_JARVIS` flips JARVIS `is_manual_piloted()` (when solo JARVIS exists); (b) `ProfileStore.record_wall_of_shame(rec.to_dict())` with `launch_distance_m` 84.0 then a smaller record keeps 84.0, `save()` → fresh `ProfileStore.load_profile()` → `get_last_wall_of_shame().launch_distance_m == 84.0`, `wall_of_shame_recorded` fired; `StarterCompound` exposes `get_armory_bay_count() == 5` and has a `WallOfShameHologram` node; (c) `RunDirector.set_quick_test(true)` → `get_run_duration_s() == 600.0` and Colossus early-rise time 240 s (standard mode: 3600.0 / 1500.0 from config); after the early-rise time (drive the clock or call `spawn_early_rising_colossus()`) a boss exists in group `"boss"` with `get_boss_phase() == GameTypes.BossPhase.EARLY_RISING`, `is_boss_awakened() == false`, and ≥ 1 collision body in group `"boss_surface"` on layer 2; (d) `RunDirector.record_spike("wall_splat")` emits `telemetry_spike_logged`; `write_telemetry_trace()` returns an existing path under `user://telemetry/` and `run_telemetry_ready` fired with keys `seconds_between_spectacle_spikes`, `flight_vs_ground_uptime_ratio`, `multi_mob_wall_splat_count`, `friendly_fire_launch_count`, `stability_slope_samples`. (Restore the user's profile + telemetry folder afterwards.)

If a slice's public API differs slightly from the registry names, the test uses the real method names it finds and the Testing Agent notes the difference under Bugs/Drift for Main. An invariant that cannot be exercised because a required node/method is missing is a **FAIL** for that invariant.

## Gate 4 — Final Artifacts
- `PLAN.md` holds `## Build v2` (slice statuses from Main) and `## Testing Agent Report (v2)` with the PASS/FAIL table, commands, evidence lines, smoke output, and `### Bugs for Main Builder` (empty when clean).
- `HANDOFF.md` at `ROOT\HANDOFF.md`, strictly **< 2 KB** (2048 bytes): gate summary table, scene entry paths + exported `class_name`s, catalog coverage, next polish targets.
- Final user-facing summary: gates passed, how to launch (`godot --path aether` or F5 in the open editor), remaining gaps.
