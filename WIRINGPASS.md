# WIRINGPASS — handoff for the next agent (main is merged, do not cold-start)

Written 2026-12-29 after merging **all 15 asset/tooling branches into `main`**. Read this file top to
bottom before touching anything; then read `CODE_PASSES.md` (the new gameplay roadmap) and `AGENTS.md`.

---

## 0. TL;DR — state of `main`

- **Every branch is merged into `main`** (no more per-pair worktrees or branch switching):
  `pass1/a1-homes`, `pass2/a2-civic`, `pass1/b1-work-a`, `pass2/b2-work-b`, `pass1/c1-faith-a`,
  `pass2/c2-defence`, `pass2/f1-world-a`, `pass2/f2-world-b`, `pass2/f3-sky`, `pass2/f3-water`,
  `pass1/e1-dwarves`, `gate/house-wolf` (gate pair + d-creatures, final), `pass2/transition-audio`,
  `pass2/asset-bible`, `pass2/asset-viewer`.
- **No gameplay code changed since `b152340`.** `git diff b152340..HEAD -- aether/scripts aether/scenes
  aether/data/game_config.json aether/project.godot aether/tools` is empty. `main` is still the same
  playable Pass 1B game; it now also contains all Wave 1/2 models, metadata, renders, SFX, docs and the
  Asset Viewer.
- **Verified on merged `main`:** `godot --headless --path aether --import` exit 0 (0 errors),
  `parse_check.tscn` **total=102 failed=0**, `smoke_test.tscn` **23/23 passed (74.9 s)**,
  `check-catalog.mjs` **170 roles (274 paths)**, `verify-glb --profile vcol` **448/448** across pairs,
  `build_structure_sfx.mjs --verify-only` **11/11**, viewer `cargo test` **39/39**, viewer index
  **158 assets / 278 clips / 66 audio** (now scanned from the single main checkout).
- **Two work streams are next** (see §1):
  1. **WIRING PASS** — wire the merged assets into the running game (catalog, warmup, transitions,
     audio bank, placement). Nothing of the runtime wiring is done yet.
  2. **CODE PASSES** — `CODE_PASSES.md` (Pass 0–12, Gemini 4 Neon lead). This is the new gameplay
     roadmap and it **replaces the old brief** on bosses/heroes/survival/raids where it differs.
- **Merged + committed by this pass:** 11 generated `aether/assets/packs/audio/structure_*.wav.import`
  UID files (repo convention tracks `.import`), `CODE_PASSES.md` (copied from Josef's attachment),
  this `WIRINGPASS.md`, and root `.gitignore` entries for `asset-viewer-state.json` / `renders_check/`.
- **Cleanup done alongside the merge:** old Wave 1 worker prompt files `deepseek.md` / `qwen.md` removed
  (untracked), stale a1-homes root `PICKUP.md` replaced with a short repo index, `assets/engines/`
  (unused git-ignored Bevy viewer, 1.8 GB) and `assets/tools/asset-pipeline/_p1a_tmp/` scratch removed.
  If a `deepseek.md` / `qwen.md` ever reappear, never commit them.

---

## 1. Which stream goes first, and how they fit

`CODE_PASSES.md` is the gameplay/animation roadmap; this file covers the asset wiring. They are mostly
disjoint in files, but they meet in a few places, so the rule is:

1. **Wiring first (or in parallel on disjoint files).** It is small, low-risk, and unlocks what is
   already built: 34 four-state buildings + their collapse SFX + f1 outposts/village + sky/water + 6
   dwarves + 12 beast stages + icons/portraits. `CODE_PASSES.md` Pass 0 (models) is effectively done
   asset-side (gate `house_01` four states + `wolf_mutated` + `d-creatures` s1–s3 + dismembered limbs);
   Pass 7 assumes beasts and Pass 8 assumes the world/dwarf assets exist — they all sit on the merged
   `main`.
2. **If doing `CODE_PASSES.md` first**, do not touch the files listed in §4 (wiring map) unless the
   pass genuinely needs them, so the wiring pass can still apply cleanly. In particular `warmup.gd`,
   `asset_resolver.gd`, `asset_catalog.json`, `audio_mixer.gd` and `world/world_gen.gd` are shared
   between Pass 8/9 and wiring — coordinate those edits in one commit stream.
3. **Conflicts with older docs:** `AGENTS.md` still has the old hard cuts (Heroes #4–#5 only, no new
   bosses). `CODE_PASSES.md` (lines 139–161, 123) explicitly supersedes that: Heroes #4–#6 are
   Ringwright / Rootcaller / Hexhand, Bosses #4+ are Siege Chieftain, Imp Swarm Captain, Aegis Titan,
   one dinosaur, one mech; six heroes total with Waystone/Lumen/Rivet after Pass 12. The **frozen**
   list at the end of `CODE_PASSES.md` still applies (no bosses beyond Pass 9 list, no new biomes/modes,
   no Wall of Shame/cutscene polish, do not remove old Iron Man/JARVIS assets yet). Update `AGENTS.md`
   key contract in Pass 5 as `CODE_PASSES.md` says.
4. `CODE_PASSES.md` line 3 references `MODEL_TEAM.md` — it is **not** in the repo; the model-side state
   is this file + `docs/asset_bible/` + `asset-viewer`.

---

## 2. Ground rules (unchanged)

- Work in `/home/main/Documents/Aether-Game` on `main`. Stage files **by name** (`git add path/...`),
  never `git add -A`; never commit `deepseek.md` / `qwen.md`; commit + push each pass.
- Strictly typed GDScript; all tuning in `aether/data/game_config.json`; no compile-time `preload()` of
  assets/scripts another agent may still be writing (use `AssetResolver` / guarded runtime `load()`).
- Headless Godot only unless explicitly doing a short-lived viewer render; never delete `aether/.godot/`;
  on file-lock errors wait 5 s and retry once.
- Never write in `assets/fresh untouched assets/` (read-only, git-ignored). No Blender; gltfpack always
  `-noq -kn -km -si R`. `sync-to-godot.mjs` always with `--file` + `--out-dir` (AGENTS rule 15).
- Damage/knockback only through `PhysicsImpactBus` (or `Fx.blast`); host decides, every peer shows.
- New characters: follow AGENTS "Character rules" and `ASSET_REUSE_PLAN.md`; one 65-joint Quaternius
  skeleton for humanoids; `data/heroes` + scene + `roster.gd` (append only; order = network id); never
  start from zero.
- After any change run `npm run check` (parse + smoke) before committing.

---

## 3. Folder / file map — where everything lives

### Docs & handoff
| Path | What |
| :--- | :--- |
| `WIRINGPASS.md` | This file (current state, next steps, file map). |
| `CODE_PASSES.md` | New gameplay roadmap Pass 0–12 + kickoff prompt for Neon (source of truth for gameplay work). |
| `AGENTS.md` | Non-negotiables, layout, commands, character rules. |
| `HANDOFF.md`, `HANDOFF_PASS1A.md`, `PLAN.md`, `PICKUP.md` | Pass 1A/1B handoff + build log; `PICKUP.md` is the a1-homes head note kept by the merge. |
| `ASSET_REUSE_PLAN.md` | Source bodies, unused clips/FBX (melee, throwing, casting, flying FBX licence check for Pass 2). |
| `docs/asset_bible/00_INDEX.md` | Start here for assets. |
| `docs/asset_bible/01_WIRING_AND_PIPELINE.md` | **§3 catalog key blocks, §4 runtime transition design + GDScript skeletons, §6.1 accepted weaknesses.** |
| `docs/asset_bible/02…05_*.md` | Per-family specs (buildings, faith/defence, world/characters, sky/water/SFX). |
| `docs/asset_bible/06_QA_AUDIT_REGISTER.md` | Visual audit findings (open FATALs listed in §6 below). |
| `docs/asset_bible/08_MERGE_AND_INTEGRATION_CHECKLIST.md` | Merge checklist — **§1–§2 already done**; §4–§5 remain as the wiring checklist. |
| `aether/decision.md`, `aether/log.md` / root `decision.md`, `log.md` | Per-pass notes `CODE_PASSES.md` asks each team to keep (create on first pass). |

### Game code (all in `aether/`, untouched since `b152340`)
| Area | Files |
| :--- | :--- |
| Boot / autoloads | `project.godot` (7 physics layers, 25 input actions, autoloads), `scripts/main.gd`, `scenes/main.tscn`, `scripts/core/roster.gd`, `identity.gd`, `game_config.gd`, `warmup.gd`, `fx.gd`, `surface_kit.gd`, `quality.gd` |
| Player | `scripts/player/petrel_controller.gd` (movement states, flight, launches, ragdoll threshold, `apply_external_impulse`, tether/swing, wall run), `hero_rig_animator.gd` (single-clip `_play`/`_clip_for`/`update_pose`, 0.15 s blend, `play_once`, flight bank/pitch), `hero_flight_modifier.gd` (bone pose modifier: bank/lean/recoil/grip arms), `hero_combat.gd` (weapons, suit modes, `start_beam`, `_use_weapon`, `play_once` calls), `tempest_combat.gd`, `tempest_hero.gd`, `tempest_animator.gd`, `skein_combat.gd`, `skein_hero.gd`, `skein_animator.gd`, `hero_camera.gd` (SpringArm, FOV/bank/shake), `hero_missile.gd`, `storm_hammer.gd`, `storm_boulder.gd`, `skein_mine.gd`, `mortal_respawn.gd`, `power_core.gd` |
| Scenes | `scenes/player/petrel_hero.tscn`, `storm_breaker_hero.tscn`, `web_slinger_hero.tscn` |
| AI / bosses | `scripts/ai/boss_base.gd` (rim/halo/key light, attack helpers), `ashen_colossus.gd`, `boss_hive_lord.gd`, `boss_rift_archon.gd`, `halyard_wingman.gd`, `mirror_prism.gd`, `prism_core.gd`, `void_orb.gd`, `super_charge_core.gd`, `enemy_base.gd` (modes, windup, ragdoll), `creature_anims.gd` (`SOURCES` + `attach()`), `ragdoll_pool.gd` (cap 16 flying tumble bodies; heroes branch calls `apply_external_impulse`), `scenes/boss/*.tscn`, `scenes/enemies/*.tscn` |
| World | `scripts/world/run_director.gd` (stability, tiers, heralds, bosses, weather, meteors, raids, missions, bounty; 1004 lines), `world_gen.gd` (8 km terrain, 4 biomes, POI placement, scatter cells `PROP_CELL_M`/`DECOR_CELL_M`, water `WATER_Y=-2.0`), `poi_builder.gd` (POI kinds + `VILLAGE` path), `world_zone.gd`, `scatter_prop.gd`, `destructible_scatter.gd`, `volatile_crystal.gd` |
| Building | `scripts/building/compound_core.gd` (home base/power core — Pass 6/8 replaces with village), `build_manager.gd`, `build_module.gd`, `emergency_protocols.gd`, `sky_drop_pod.gd`; `scenes/compound/*.tscn` |
| UI | `scripts/ui/hud_root.gd` (banner 58 pt, feed/ticker, `KEYS` hint string, menu, augments, uplink, summary — Pass 5 target), `visor_overlay.gd`, `wall_of_shame_hologram.gd`; `scenes/ui/hud_root.tscn` |
| VFX / audio | `scripts/vfx/vfx_manager.gd`, `environment_controller.gd` (weather/biome look), `gore_pool.gd`, `scripts/audio/audio_mixer.gd` (`VOICES` 14, `play_at`, spatial pool), `scripts/core/fx.gd` |
| Net / profile | `scripts/net/net_manager.gd` (ENet host/join, hero spawn/pick, motion snapshots `_rpc_motion`, damage/ragdoll, build/tractor/finisher/assemble RPCs, aether shared stash), `net_protocol.gd` (snapshot packing, 178 lines), `lobby_controller.gd`, `profile_store.gd` |
| Shared | `scripts/shared/game_types.gd` (enums `MovementState`, `GamePhase`, `StabilityTier`, mutators, structs), `game_events.gd`, `hero_kit_resource.gd`, `net_protocol.gd`, `physics_impact_bus.gd`, `asset_resolver.gd`, `style_normalizer.gd`, `prism_relay_interface.gd` |
| Dev / tools | `scripts/dev/test_world.gd` (F1–F12 test hooks, `--quick-test`), `tools/smoke_test.gd` + `.tscn` (23 verdicts, ~75 s), `tools/parse_check.gd/.tscn`, `tools/hitch.gd/.tscn`, `tools/perf.gd/.tscn`, `tools/shot.gd/.tscn`, `tools/viewer.gd/.tscn` (renders), `tools/style_normalizer.gd` |
| Data | `aether/data/game_config.json` (keys: `match`, `world`, `hero_iron_man` [Petrel + shared flight/combat], `hero_tempest`, `hero_skein`, `building`, `stability_and_director`, `boss_colossus`, `boss_hive_lord`, `boss_rift_archon`, `physics_and_gore`, `mutators`, `lobby`, `quick_test_pacing`, …; `GameConfig.num/bool/dict`), `data/heroes/*.tres` (7 kits incl. 4 unused: aegis_titan, mach_blink, rift_weaver, iron_man), `data/bosses/*.tres` (3), `data/asset_catalog.json` (170 roles) |

### Asset pipeline (`assets/tools/asset-pipeline/`, run Node 22)
| Path | What |
| :--- | :--- |
| `check-catalog.mjs` | Catalog drift check (run from `assets/`; expect 170 roles / 274 paths). |
| `verify-glb.mjs --profile vcol <dir>` | GLB contract check (448 GLBs across pairs all pass). |
| `verify-png.mjs` | Render validity. |
| `sfx/build_structure_sfx.mjs`, `sfx/sfx_structure_manifest.json` | 11-track procedural SFX generator/verifier + manifest (manifest **not yet copied** to `aether/data/`). |
| `pairs/<pair>/` | Per-family builders, validators, `validation_report.json`, renders, and docs (`decision.md`, `log.md`, `QWEN_NOTES.md`, `HANDOFF.md`, `VILLAGE_LAYOUTS.md` for f1, `WATER_OBJECTS.md` for f3-water). |
| `pairs/f1-world-a/`, `f2-world-b/`, `f3-sky/`, `f3-water/`, `e1-dwarves/`, `d-creatures/`, `gate/` + `gate/` tool dir | World/village/outposts, lairs/landmarks/icons/portraits/well/bridges, sky, water, 6 dwarves, 12 beast stages + dismembered meshes, house_01 4 states + wolf_mutated. |
| `lib/bodykit.mjs`, `lib/skinned.mjs`, `build_petrel.mjs` | Hero/creature model builders (Pass 2 removes Petrel's back feathers in `build_petrel.mjs` `buildOmega`, keep chest lantern). |
| `sync-to-godot.mjs` | Only with `--file` + `--out-dir`. |

### Merged asset locations (`aether/`)
- `aether/assets/models/pairs/<pair>/<id>/<id>_<state>_lodN.glb` + `.tscn` + `<id>.json`/`_validation.json`
- `aether/assets/models/pairs/d-creatures/<species>/…`; `aether/assets/models/pairs/gate/house_01|wolf_mutated`
- Scene pairs (`<id>_<state>.tscn`) are **not wired**: they currently set only `LOD1.visibility_range_begin`;
  `StaticBody3D` default collision layer 1 → buildings need layer 2 (spec `01_WIRING_AND_PIPELINE.md`).
- `aether/assets/packs/audio/structure_*.wav` (11, tracked via `.gitignore` exception) + `.wav.import`
  (11, committed). Manifest source: `assets/tools/asset-pipeline/sfx/sfx_structure_manifest.json`.

### Asset Viewer (`asset-viewer/`, Rust axum + embedded Three.js)
- Run from repo root: `./asset-viewer/run.sh` (Linux) / `.\asset-viewer\run.ps1` (Windows) → compiles on
  first run (Rust ≥1.80), opens `http://127.0.0.1:4173`. No `--all-worktrees` needed any more (main only).
- Indexes all **158 assets / 278 clips / 66 audio** (models, states, LODs, clips, renders, metadata, icons,
  portraits, WAVs). Mark viewed/approved/needs-fix, notes, and **comments**: per-asset/state/clip
  comments with `Comments · N open` navigator (`C`), Open/Resolved/All tabs, `Go to` jumps to asset +
  state + clip, Resolve/Reopen, `Copy open comments` Markdown checklist.
- **Agent-readable feed** — read comments without opening the UI:
  - `GET /api/comments?status=open` → `{open, resolved, count_open, count_resolved}` (each with
    `assetKey`, `assetName`, `state`, `variant`, `clip`, `text`, `status`, `created_at`)
  - `GET /api/export` → Markdown report with `## Comments` first
  - or read the state file directly: default `./asset-viewer-state.json` (git-ignored), shape `{viewed,
    status, notes, comments: [{id, assetKey, clip, state, variant, text, status, created_at}], updated_at}`.
  - Other endpoints: `GET /api/index`, `POST /api/reindex`, `GET/POST /api/state`,
    `GET /files/{root_id}/{rel}`. CLI: `--root`, `--port`, `--host`, `--state`, `--no-open`, `--generic`.
- **Generic 3D project mode** (`--generic` or non-Aether root): scans any `.glb`/`.gltf` (grouped by
  folder → `generic/<folder>`), parses clips/metadata/previews/renders — reusable for future projects.
- Full docs: `asset-viewer/README.md`. Tests: `cd asset-viewer && cargo test` (39) and Playwright against
  the running server (screenshots scripts in `/tmp/opencode/viewer_final_test.cjs` if still present).

---

## 4. WIRING PASS — what remains, file by file

Nothing below is done yet. Follow `docs/asset_bible/08_MERGE_AND_INTEGRATION_CHECKLIST.md` §4–§5 and
`01_WIRING_AND_PIPELINE.md` §3–§4.

| Step | Files to touch / create | Notes |
| :--- | :--- | :--- |
| 1. SFX manifest + audio | **new** `aether/data/sfx_structure_manifest.json` (copy from `assets/tools/asset-pipeline/sfx/sfx_structure_manifest.json`); `aether/scripts/audio/audio_mixer.gd`; `aether/data/asset_catalog.json` (`audio.structure_*` ×11) | Add `play_at_tuned` + `play_structure_transition`; check `VOICES` (14) / dedicated pool; `.wav.import` already committed. |
| 2. Collapse story data | **new** `aether/data/structure_collapse.json` | Generate for the 34 four-state buildings from each pair's `QWEN_NOTES.md` / `COLLAPSE_STORY.md` (at least gate/a1/a2/b1/b2/c1/c2). |
| 3. Catalog entries | `aether/data/asset_catalog.json` (+ run `check-catalog.mjs`) | Add `structures.<id>` (34 four-state: gate 1, a1 9, a2 4, b1 3, b2 5, c1 4, c2 8), `structure_props` (3 f1 outposts broken/rebuilt + single-state props), `world_objects`, `sky_objects` (9), `water_props` (10), `creatures` (12 d-creatures + `wolf_mutated`), `dwarves` (6), `village.village_dwarf`, `icons`, `boss_portraits`. Exact blocks: `01_WIRING_AND_PIPELINE.md` §3.4. |
| 4. Runtime transition code | **new** `aether/scripts/building/structure_controller.gd`, **new** `aether/scripts/vfx/collapse_fx.gd` | Skeletons in `01_WIRING_AND_PIPELINE.md` §4.3–4.4: pre-instantiate states once, toggle `visible`/`process_mode`/deferred collider `disabled`; fix `LOD0.visibility_range_end = LOD1.visibility_range_begin`; set building colliders to layer 2; never instantiate/free at break time. |
| 5. HP / repair / network sync | `structure_controller.gd`, `scripts/shared/physics_impact_bus.gd`, `scripts/net/net_manager.gd` (`_on_damage_received` / RPC pattern), `scripts/shared/net_protocol.gd`, `scripts/world/run_director.gd` (if host-owned) | `set_construction`, `apply_damage` via `PhysicsImpactBus` (`damageable` group), `repair()`; host broadcasts `rpc_set_state(state_index, server_time_ms, fx_seed, kind)` once per transition; deterministic seed = `hash([asset_id, instance_seed, state_index, server_time_ms])`. |
| 6. Warmup + hitch | `aether/scripts/core/warmup.gd`, `aether/tools/hitch.gd` (add collapse event) | Preload kept references: state `PackedScene`s, one warm controller template, `CollapseFx.prewarm()`, 11 streams, JSON caches, spawned sky/water/village/creature/dwarf scenes. Budget ≤ ~80 ms per hitch event. |
| 7. Placement | `aether/scripts/world/world_gen.gd` (`_place_pois`, `get_poi_*`, `WATER_Y`), `poi_builder.gd` (`VILLAGE = "res://assets/packs/village/"` currently points at old pack — update to pairs path), `world/run_director.gd` (spawns/outposts/raids), `aether/scripts/vfx/environment_controller.gd` (sky anchors, mood), `dwarf`/`creature` spawns in `enemy_base.gd`/`creature_anims.gd`/`asset_resolver.gd`/`roster.gd`/`identity.gd` | One family at a time: f1 village (needs gate merged — it is), f1 outposts/props, f2 lairs/landmarks, f3-sky (`SKY_OBJECTS.md`, shadows off, +Z front, `sky_glow`), f3-water at `y = WATER_Y (-2.0)` (pivot y=0 = waterline), e1 dwarves + d-creatures. Per family gate: `hitch.tscn` ≤80 ms, smoke green, spot renders. |
| 8. Tests | `aether/tools/smoke_test.gd` (add structure verdict e.g. HP→states, collider/visibility toggles, single-player `call_local`), `aether/scripts/dev/test_world.gd` (place one 4-state structure) | Baseline 23 verdicts; count rises with new verdicts. |
| 9. Tunables | `aether/data/game_config.json` (`structures` section: swap delays, `effect_scale`, shake, audio balance), `aether/scripts/core/game_config.gd` (only if a typed accessor is needed) | §4 spec timing table: damage swap 0.05 s, destroy 0.16 s, build complete 0.45 s, repair 0.12 s (from `01` §4). |

Copy-ready design, schema, timing table and GDScript skeletons: `docs/asset_bible/01_WIRING_AND_PIPELINE.md` §4.
Family registration matrix: `08_MERGE_AND_INTEGRATION_CHECKLIST.md` §5.2. Per-family placement facts:
`02`–`05` and each pair's `VILLAGE_LAYOUTS.md` / `SKY_OBJECTS.md` / `WATER_OBJECTS.md`.

**Known caveats to fix while wiring:**
- Pair state `.tscn`s set only `LOD1.visibility_range_begin`; buildings' `StaticBody3D` are layer 1 by
  default (should be layer 2); LOD0 end range must be set to LOD1 begin.
- `f3-water` is the only pair without an independent visual-QA audit (builder-reported PASS 524/524,
  vcol 20/20, 31 renders); schedule a viewer review, known weaknesses in `WATER_OBJECTS.md` §7.
- `f2-world-b` build scripts' CLI guard can fail on Linux (`import.meta.url === file:///...`) — validators
  run directly; call exported `run(which)` through a tiny importer if rebuilding.
- Do not run `sync-to-godot.mjs` without `--file` + `--out-dir`; pair GLBs are already mirrored.

---

## 5. CODE PASSES — file map per pass (`CODE_PASSES.md`)

Use this as the index; symbols named are current entry points on `main`. Update `AGENTS.md` key
contract in Pass 5 as `CODE_PASSES.md` requires.

| Pass | Main files to read/change | Notes |
| :--- | :--- | :--- |
| **0. Models** | `assets/tools/asset-pipeline/pairs/gate/*`, `pairs/d-creatures/*`, `build_petrel.mjs`; catalog render review in Asset Viewer | Already delivered on `main`: `house_01` intact/damaged/destroyed (+ under_construction), `wolf_mutated` s1–s3, d-creatures 4 species × 3 stages with dismembered limbs. Josef approves via viewer comments. |
| **1. Animation spine** | `player/hero_rig_animator.gd` (`update_pose`, `_clip_for`, `_play`, `play_once`, `_override`, `_player`), `player/hero_flight_modifier.gd`, `player/petrel_controller.gd` (state machine, `update_pose` call), `tempest_animator.gd`, `skein_animator.gd`, `petrel_controller.gd` + `tempest_hero.gd` + `skein_hero.gd`, `player/hero_combat.gd` (`play_once`, `_use_weapon`, `start_beam`), `shared/game_types.gd` (`MovementState`, snapshot struct), `shared/net_protocol.gd` + `net/net_manager.gd` (`_rpc_motion`, `_physics_process`, snapshots — add on-floor/attack/takeoff/release events, remote skinning parity), `data/heroes/*.tres`, `ui/hud_root.gd` (no HUD change yet), `tools/smoke_test.gd` | Replace single full-body clip playback with AnimationTree / upper-body attack layer that aims while boosting; add takeoff/freefall/landing states + pose-authoring step; sync animation events and on-floor state. Gate: shooting mid-flight keeps legs flying. |
| **2. Flight** | `petrel_controller.gd` (`AIR_STATES`, hover/cruise/boost speeds, acceleration, `TIER_SPEED`, state transitions), `hero_camera.gd` (`_fov_goal`/`_fov`, `_bank_goal`, spring arm lag, `add_shake`), `hero_rig_animator.gd` (flight poses, variants idle/takeoff/landing, `_pivot` pitch/bank), `hero_flight_modifier.gd`, `core/fx.gd` (`Fx.blast`, trails, sparks), `vfx/vfx_manager.gd`, `audio/audio_mixer.gd` (whoosh), `ui/visor_overlay.gd` (speed lines?), `data/game_config.json` (`hero_iron_man.*` — Petrel + shared flight/combat), `assets/tools/asset-pipeline/build_petrel.mjs` (`buildOmega`: remove back feathers, keep chest lantern, rebuild via `--file --out-dir`) | Real flight poses, acceleration tilt, camera lag, speed FOV, whoosh/dust, 2–3 variants. Optional one-attempt flight clip retarget from unused FBX (check licence first; see `ASSET_REUSE_PLAN.md`). Gate: Josef plays 5 minutes. |
| **3. Swing & wall run** | `petrel_controller.gd` (swing/tether `_tether_anchor`, `_launch_*`, wall run, `GRAVITY`, `AIR_STATES`), `hero_rig_animator.gd` (body aligns to line, alternating hands, backswing/bottom/release, freefall, wall tilt), `hero_flight_modifier.gd` (`grip`, `_arm_l/_arm_r`, `_point`), `skein_hero.gd`/`skein_animator.gd`/`skein_combat.gd` (Skein zip/slingshot; shared swing helpers), `shared/game_types.gd`, `hero_camera.gd`, `fx.gd`, `data/game_config.json` (`hero_skein.*`, `hero_iron_man.*`), `net_manager.gd`/`net_protocol.gd` (release tricks sync) | Body faces the line; alternating hands; 3 release tricks; freefall; wall tilt. Gate: Josef plays 15 minutes. |
| **4. Superhero hits** | `petrel_controller.gd` (`RAGDOLL_THRESHOLD` 24.0, `RAGDOLL_S` 1.1, `apply_external_impulse`, `_launch_*`, `GameTypes.MovementState.RAGDOLL/DOWNED`), `hero_rig_animator.gd` (`stall_tumble`, `play_once`, `DOWNED`/`RAGDOLL` clip mapping), `shared/game_types.gd`, `shared/physics_impact_bus.gd`, `ai/boss_base.gd` + `ashen_colossus.gd` (attack impulses 24/34/26 today; add `launch`/`stagger`/`chip` tags in data), `data/bosses/*.tres` + `core/boss_kit_resource.gd`, `data/game_config.json` (`boss_colossus`, `physics_and_gore`), `net/net_manager.gd` + `net_protocol.gd` (hit direction/launch/impact/down/get-up phases), `tools/smoke_test.gd`, `scripts/dev/test_world.gd` (Colossus hit test hook) | Back-first tumble, slam into rock/tree, down 1.5–2.5 s, get-up; tag every boss hit in data (not impulse threshold); keep capsule + animation-driven rotation (no physics ragdoll on players); recovery/immunity vs stun-lock. `ragdoll_pool.gd` stays for enemies only. Gate: Josef judges a test-world Colossus hit. |
| **5. Clean screen** | `ui/hud_root.gd` (`CONTRACTS`, `KEYS` string, `_build_banner`/`_build_feed`/`_build_title`/`_build_menu`/`_build_uplink`/`_build_summary`, banner 58 pt, ticker limits, `show_banner`, `_keys`, phase/state hooks), `ui/visor_overlay.gd`, `ui/wall_of_shame_hologram.gd`, `scenes/ui/hud_root.tscn`, `vfx/environment_controller.gd` (dim/desaturate, weather, bloom per boss fight), `vfx/vfx_manager.gd`, `core/fx.gd`, `ai/boss_base.gd` (rim/halo/light layer 16), `core/quality.gd`, `project.godot` input map (remove `V G B T U H C`), `petrel_controller.gd`/`hero_combat.gd` (key handlers), `scripts/dev/test_world.gd` (F-bindings), `tools/smoke_test.gd`, `AGENTS.md` (key contract) | Smaller banner (~30 pt, higher), ≤2 companion + ≤2 ticker lines, hide key hints after first minutes, fade full/idle HUD; boss-fight focus: dim/desaturate world, thin weather/bloom, hide ticker, boss outline + clear ground warnings; keep only movement/mouse/1 2 3/Q/E/R/X/F/Z; hold `Z` command menu pick 1 2 3. Gate: mid-fight screenshot reads at a glance. |
| **6. Survival rules** | `world/run_director.gd` (stability `_stability`/`_apply_stability`/`drain_stability`, tiers, `_call_second_boss`, heralds, weather, meteors, raids, `run_duration_s` 2 h cap, death/outpost/boss rewards), `player/mortal_respawn.gd`, `petrel_controller.gd` (downed/bleedout/crawl/revive/protection, remove power-core run + Mark loss), `player/power_core.gd`, `building/compound_core.gd` (home village replaces core → permadeath), `net/net_manager.gd` (death cost cap 1/60 s, shared stash %, team sync), `net/profile_store.gd`, `net/lobby_controller.gd` (contract multipliers + one big multiplier, lobby UI), `shared/game_types.gd` (`GamePhase`, `StabilityTier`, `Mutators`), `shared/game_events.gd`, `data/game_config.json` (`match`, `stability_and_director`, `mutators`, `boss_*`), `ui/hud_root.gd` (stability/aether display, death summary), **new** headless sim tool (e.g. `aether/tools/survival_sim.gd` + `.tscn` or reuse `--quick-test`), `tools/smoke_test.gd` | Stability table + death costs + aether drops; contract multipliers (+10/+10/+30/+30/+40/+40%, cap 2.5×); anti-spiral rules; respawn village/outpost 5 s + 5 s protection; bleed out 20 s co-op, crawl, free revive; home village fall = permadeath. Gate: headless 2-hour simulation → different endings for good/average/poor teams. |
| **7. Beasts** | `ai/enemy_base.gd` (`Mode`, chase/windup/stagger/ragdoll/dead, push threshold 14, dismember hooks), `ai/creature_anims.gd` (`SOURCES`, `attach` — 65-joint Quaternius skeleton, d-creatures own 38–51 joint rigs), `ai/ragdoll_pool.gd` (cap flying pieces 32), `vfx/gore_pool.gd` (`default_gore_level`/setting), `world/run_director.gd` (spawn packs/stages 1–3, stage escalation + 15-pt recovery drop, cap live enemies ~34, sync stage to late joiners), `net/net_manager.gd`/`net_protocol.gd`, `data/game_config.json` (`physics_and_gore`, beast tuning), `aether/assets/models/pairs/d-creatures/*` (stages + dismembered capsules), `entity` spawn via `asset_resolver.gd`/`identity.gd`, `world/world_gen.gd`/`poi_builder.gd` (spawn points), `tools/smoke_test.gd` | Stalk/charge/pounce, 3 stages (1.0×/1.25×/1.5× with bone/crystal growths, aura, knockdown), dismemberment enemies-only with clean stump caps + throw ready-made limb, host-owned, cap 32 pieces, respect gore setting; prove on one wolf first. Gate: s1 scary & beatable, s3 clearly worse; limbs come off cleanly. |
| **8. World & dwarves** | `world/world_gen.gd` (`_place_pois`, `get_poi_positions/kind/biome`, `POI_FLATTEN_M`, `_build_scatter`, `_cells`, `_chunk`, `_decorate`, `PROP_CELL_M`/`DECOR_CELL_M`, culling + instancing/merged meshes), `world/poi_builder.gd` (`KINDS`, `VILLAGE` path → f1 `village_dwarf` layout), `world/run_director.gd` (raids 5-min no-kill → nearest outpost 90 s warning, mining passive income on host, upgrades, stability slows/fears dwarves, outpost reclaim/fall), `world/world_zone.gd`, `world/destructible_scatter.gd`, `building/*` (dwarf base help), `player/mortal_respawn.gd` (village/outpost respawn + fast travel), `net/net_manager.gd` + `net_protocol.gd` (mining, outposts, raids, respawns), `ui/hud_root.gd` + **new map/waypoint UI** (`ui/` map screen with icons, `M`, waypoint light pillar `f2-world-b/waypoint_light_pillar`, guide board with 3 boss portraits), `core/roster.gd`, `core/identity.gd`, `core/asset_resolver.gd`, `core/warmup.gd`, `shared/asset_resolver.gd`, `data/asset_catalog.json` (village, outposts, world_objects, sky_objects, water_props, dwarves, icons, boss_portraits), `tools/hitch.gd`, `tools/perf.gd`, `tools/smoke_test.gd`, `scripts/dev/test_world.gd` | Dwarves are allies: start in their village, mine aether (host), help build/upgrade, fear falling stability; outposts broken→rebuilt (+10 first time, mining up, respawn/fast travel; lost if raid overruns); no threat beaten for 5 min → raid; map icons + click waypoint light pillar; guide board portraits order Hive-Lord → Rift-Archon → Colossus; distance culling/chunking. Uses merged f1/f2/f3-sky/f3-water/e1 assets + `docs/asset_bible/04,05`, f1 `VILLAGE_LAYOUTS.md`, `SKY_OBJECTS.md`, `WATER_OBJECTS.md`. Gate: 60 fps RTX 3060 1600×900, no hitch >80 ms. |
| **9. Combat & bosses** | `ai/boss_base.gd` (attack helpers, telegraphs ≥0.8 s, punish windows, aim-ahead prediction 3D, attack selection by hero behavior), `ai/ashen_colossus.gd`, `ai/boss_hive_lord.gd`, `ai/boss_rift_archon.gd`, `ai/halyard_wingman.gd`, `ai/mirror_prism.gd`, `ai/prism_core.gd`, `ai/void_orb.gd`, `ai/super_charge_core.gd`, `player/hero_combat.gd` (aim assist bend, melee lock-on/lunge/throw), `tempest_combat.gd`, `skein_combat.gd`, `player/storm_hammer.gd`, `storm_boulder.gd`, `hero_missile.gd`, `skein_mine.gd`, `skein_animator.gd`, `shared/game_types.gd` (hit tags), `core/boss_kit_resource.gd`, `core/roster.gd` (append boss kits), `core/identity.gd`, `data/bosses/*.tres` + new kits, `data/game_config.json` (`boss_*`), `world/poi_builder.gd` (lair POIs), `world/run_director.gd` (bosses appear only when challenged at lair; stability drain while unbeaten; at 0% cataclysm/raids; marching bosses 4 min+, interceptable, retreat when hurt; boss tool rewards), `ui/hud_root.gd` (guide board, boss cards, warnings), `tools/hitch.gd` (boss arrival one-frame 40–70 ms issue), `tools/smoke_test.gd`, `ASSET_REUSE_PLAN.md` (unused bodies/clips: `orc_male`, `puglin`, `elf_female`, melee/throwing/casting clips/FBX), `assets/tools/asset-pipeline/lib/{bodykit,skinned}.mjs` | Boss order Hive-Lord (1 skull), Rift-Archon (2), Colossus (3); boss kills +20 stability + tool; 50%/25% heralds → alpha beasts; new bosses optional. Melee without climbing: lock-on lunge to fixed anchors, host checks lunge; aim assist bends ranged shots/thrown weapons; homing missiles limited turn; every heavy telegraphed ≥0.8 s; hitboxes simple capsule + a few bone-following boxes + debug draw; hero capsule. Gate: Josef judges one boss fight as flyer and as melee hero. |
| **10. Polish + heroes 4–6** | `core/roster.gd`, `data/heroes/*.tres`, `scenes/player/*.tscn`, `player/hero_combat.gd` + subclasses (`_use_weapon`, `ability_q`, `ability_e`, `refresh`, `finish`, `cycle_stance`, `start_beam`), `hero_rig_animator.gd`, `shared/hero_kit_resource.gd`, `player/petrel_controller.gd` (base class), `net/net_manager.gd` (hero picks/locker, >3 heroes), `net/lobby_controller.gd`, `ui/hud_root.gd` (locker/HUD), `core/warmup.gd`, `core/identity.gd`, `assets/tools/asset-pipeline/build_*.mjs` (new hero looks via `bodykit.mjs`/`skinned.mjs`; existing builds in `pairs/e1-dwarves`, `build_petrel.mjs`; `sync-to-godot.mjs --file --out-dir`), `tools/smoke_test.gd` | Ringwright (ring volley/ring saw/ring cage, ring guard/ring step; hammer throw reuse), Rootcaller (lift & throw/root snare/thorn burst, rock wall/launch foes; tractor grab + destructible rocks/trees), Hexhand (cards/explosive staff/card mines, vault/scatter burst; missiles + melee combo); Skein speed-scaled damage; combo cycling/hit reactions; no move identical 3× running. Rule: new hero = existing body + clips + shader reskin + bolt-ons, kit data first, HUD/lobby read the kit. |
| **11. Co-op** | `net/net_manager.gd` (leave/rejoin/sub-in, player token save/restore character+level+place, empty place takeover, average Mark level, >5 heroes list logic capped 5, host leave ends run, dead-stays-dead after village falls), `net/profile_store.gd` (token), `net/net_protocol.gd`, `net/lobby_controller.gd`, `player/petrel_controller.gd` (downed/revive/bleedout), `player/mortal_respawn.gd`, `world/run_director.gd` (host authority, save state), `shared/game_types.gd`, `ui/hud_root.gd` (join/revive prompts), `scripts/dev/test_world.gd`, `tools/smoke_test.gd` | Leaver saved by PC token; new player takes empty place or duplicates until 6 heroes exist (5 max players); leaving while downed counts as death; host must stay. Gate: two-PC full run incl. one leave + rejoin, beasts, lairs, revives. |
| **12. Fun check** | `data/game_config.json` (all tuning), `world/run_director.gd`, `player/petrel_controller.gd`, `scripts/dev/test_world.gd` (`--quick-test`), headless sim from Pass 6, `PLAN.md` / `decision.md` / `log.md` | Balance, 2-hour run length cap; log results. |

**Cross-cutting files almost every pass touches:** `aether/data/game_config.json` (+ `scripts/core/game_config.gd`),
`aether/scripts/shared/game_types.gd`, `game_events.gd`, `net_protocol.gd`, `aether/scripts/net/net_manager.gd`,
`aether/scripts/ui/hud_root.gd`, `aether/scripts/dev/test_world.gd`, `aether/tools/smoke_test.gd`,
`aether/tools/hitch.gd`, `aether/scripts/core/warmup.gd`, `aether/scripts/core/roster.gd`,
`aether/scripts/core/identity.gd`, `aether/scripts/shared/asset_resolver.gd`, `aether/scripts/shared/physics_impact_bus.gd`,
`AGENTS.md`, `PLAN.md`, plus per-pass `decision.md` / `log.md`.

**Checks after every pass:**
```bash
cd /home/main/Documents/Aether-Game
godot --headless --path aether res://tools/parse_check.tscn      # PARSE CHECK total=102 failed=0 baseline (rises with new scripts)
godot --headless --path aether res://tools/smoke_test.tscn       # 23/23 baseline (~75 s); add a verdict per new rule
(cd assets && node tools/asset-pipeline/check-catalog.mjs)       # 170 roles / 274 paths baseline (add new keys)
node assets/tools/asset-pipeline/verify-glb.mjs --profile vcol aether/assets/models/pairs/<pair>
godot --path aether --resolution 1600x900 res://tools/hitch.tscn -- --quality 0   # every HITCH <= ~80 ms
```

---

## 6. Open visual QA items (not blockers for code passes; can be fixed via viewer comments)

From `docs/asset_bible/06_QA_AUDIT_REGISTER.md` (independent audit at snapshot); remaining FATALs on
building worktrees, **not yet fixed**:

- `a2-civic`: `tavern_destroyed` (floating slab + beam, chimney sail fins), `elder_hall_destroyed`
  (+ LOD1 sails / floating beam), `storehouse_destroyed` (+ LOD1 billboard slab), `healer_hut_destroyed`
  (vertical slab).
- `c2-defence`: `watchtower_destroyed` (tray + hovering posts), `gate_house_destroyed` (hollow stubs +
  floating beams), `wall_corner_destroyed` tray motif, `gate_house_intact/damaged` portcullis/arch.
- `f2-world-b`: `lair_easy` (blobby berms, floating bars/disc), `waypoint_light_pillar` (opaque rod),
  `bridge_stone_arch` (pale cream).
- `a1-homes`: various `destroyed`/LOD1 palette drift + blank rear walls + over-damaged `damaged` states;
  minor LOD1 palette issues in `a1-homes`/`a2-civic`/`f1`/`b1`.
- `f3-water`: no independent audit yet (see §4 caveats).
- Fixed since audit: gate `house_01_destroyed`, gate wolf/d-creatures, all 6 e1 dwarves (PASS).

Workflow for selective fixes: open the viewer, add comments on flagged assets/clips (they save to
`asset-viewer-state.json`), then an agent reads `GET /api/comments?status=open` (or the state file) and
dispatches targeted sub-agents per commented asset; resolve comments when verified.

---

## 7. Cleanup performed / remaining

- All 15 branches merged into `main` (merge commits kept, full history preserved). The 15 local and
  remote branches were deleted; the worktrees under `/home/main/Documents/Aether-Game-worktrees/`
  were removed, so there is exactly one checkout: `/home/main/Documents/Aether-Game`.
- `main` is pushed to `origin/main`. Run the viewer from the repo root: `./asset-viewer/run.sh`.
- Re-verify at the start of each session with the §3 quick commands; if a worktree was recreated,
  `./asset-viewer/run.sh --root . --all-worktrees` still works.
