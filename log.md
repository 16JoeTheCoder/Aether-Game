# Execution Log — Aether-Game Code Passes

- **2026-12-29 Pass 1 + Wiring Phase A:**
  - Created `aether/scripts/player/hero_pose_bank.gd`, `aether/scripts/building/structure_controller.gd`, `aether/scripts/vfx/collapse_fx.gd`, `aether/data/sfx_structure_manifest.json`, `aether/data/structure_collapse.json`.
  - Updated `hero_rig_animator.gd`, `hero_flight_modifier.gd`, `petrel_controller.gd`, `hero_combat.gd`, `tempest_hero.gd`, `skein_hero.gd`, `net_manager.gd`, `audio_mixer.gd`, `asset_catalog.json`, `game_config.json`, `build_petrel.mjs` + rebuilt `petrel_lod{0,1,2}.glb`.
  - Verification pending via `helium-tester`.
- **2026-12-29 Passes 2–4 + Optimization/Dismember Foundation:**
  - Updated `game_types.gd`, `game_config.json`, `hero_pose_bank.gd`, `hero_camera.gd`, `hero_rig_animator.gd`, `petrel_controller.gd`, `skein_animator.gd`, `skein_hero.gd`, `audio_mixer.gd`, `visor_overlay.gd`, `main.gd`, `net_manager.gd`, `gore_pool.gd`, `vfx_manager.gd`, `ragdoll_pool.gd`, `quality.gd`.
  - Created `aether/data/beast_dismember.json`, `aether/scripts/ai/dismember_modifier.gd`, `aether/scripts/ai/dismember_pool.gd`.
  - Fixed `_phase` inheritance in `NetManager._spawn_hero()`.
- **2026-12-29 Passes 5–6:**
  - Updated `project.godot`, `AGENTS.md`, `game_config.json`, `hero_combat.gd`, `petrel_controller.gd`, `mortal_respawn.gd`, `build_manager.gd`, `lobby_controller.gd`, `hud_root.gd`, `visor_overlay.gd`, `environment_controller.gd`, `boss_base.gd`, `run_director.gd`.
  - Curated Pass 9 source copies `aether/assets/packs/bosses/trex_boss.fbx` & `mech_george.gltf` + `asset_catalog.json` (437 roles / 541 paths).
  - Created `aether/tools/survival_sim.gd` & `.tscn` (6/6 PASS).
- **2026-12-29 Passes 7–8:**
  - Created `aether/scripts/world/dwarf_ally.gd`, `aether/scripts/world/outpost_controller.gd`, `aether/scripts/ui/world_map_overlay.gd`.
  - Updated `enemy_base.gd`, `world_gen.gd`, `run_director.gd`, `environment_controller.gd`, `hud_root.gd`, `warmup.gd`, `game_config.json`.

## Pass 9 (Combat, Boss Brains, Lairs, Marching Bosses & 5 Optional Bosses) — In Verification
- Added `aether/scripts/ai/boss_missile.gd` (shootable/reflectable/LOS-breakable limited-turn homing missile) and 5 new optional bosses (`siege_chieftain`, `imp_swarm_captain`, `aegis_titan`, `dino_tyrant`, `mech_overlord` — kit `.tres`, script `.gd`, scene `.tscn`).
- Upgraded `boss_base.gd`, `ashen_colossus.gd`, `boss_hive_lord.gd`, `boss_rift_archon.gd` with 3D aim-ahead, context-aware attack selection, team-scaled stagger/kneel, host-checked melee anchors & lunge ejection, marching boss retreat, debug hitbox wireframes (`F7`), and `audit_boss_size()`.
- Upgraded `hero_combat.gd`, `tempest_combat.gd`, `skein_combat.gd`, `storm_hammer.gd`, `petrel_controller.gd`, `run_director.gd`, `world_map_overlay.gd`, `roster.gd`, `game_config.json` with ranged aim assist, curving throws, melee anchor lunge, lair challenge (`F`), boss tool rewards, and marching boss map tracking.

## Pass 10 (Animation Variety & Heroes 4–6) — In Verification
- Added `ringwright_hero/combat/animator/kit/scene`, `rootcaller_hero/combat/animator/kit/scene`, `hexhand_hero/combat/animator/kit/scene`.
- Upgraded `hero_pose_bank.gd`, `hero_rig_animator.gd`, `hero_combat.gd`, `tempest_combat.gd`, `skein_combat.gd`, `petrel_controller.gd`, `enemy_base.gd`, `roster.gd`, `identity.gd`, `lobby_controller.gd`, `game_config.json`.
- Fixed Pass 9 `HeroCombat.assist_aim` camera-ray parallax so close-range repulsor shots always stay dead-center on target.

## Pass 11 (Co-op Leave, Rejoin & Sub-in) — In Verification
- Updated `aether/scripts/net/profile_store.gd` with persistent `player_token` & `ensure_player_token()`.
- Updated `aether/scripts/net/net_manager.gd` with `_rpc_register_token`, `handle_peer_leave`, `register_peer_token`, `pick_available_hero`, `get_team_average_tier`, post-village-fall rejoin/rejection rules, and clean host-disconnect run end.

## Pass 12 (Fun Check & Final Polish) — Complete
- Extended `aether/tools/hitch.gd` with beast dismemberment & house collapse benchmarks.
- Updated `PLAN.md`, `HANDOFF.md`, `decision.md`, `log.md`.
- Running final full gate suite (`parse_check`, `smoke_test`, `survival_sim`, `check-catalog.mjs`, `assets/smoke-test.mjs`) before final commit & push.

# Superpass log (branch `superpass`, tag `pre-superpass`)

## Stage 1 — Run rules: done
- `npm run check` now runs parse check, rules simulator and four smoke parts side by side, each with its own `user://` folder (about 40 s). A check that breaks off on a script error counts as failed.
- Verdicts changed because the rule changed: 12c (7200 s -> 14400 s; bounty and early riser removed), 26 (3 lairs -> 8), 19 (new test-world keys), 27 (challenge uses the lair's own place). New: 36 boss ledger, 37 neglect and raids.
- `survival_sim` plays the real `RunRules` with idle, good, average and poor teams, 20 seeds each: good wins 20/20 in 136 min, average 15/20 in 220 min, poor 0/20.

## Stage 0 — Server memory spike
- Exported Linux dedicated server (visuals stripped) idling in the lobby: peak RSS 173 MB. With a running world and fight: see Stage 5.

## Stage 3 — Islands, settlements, map: done
- `node run.mjs islands`: 504 seeds, 0 failed (about 45 s, 8 processes). `tools/site_data_check.tscn` checks the settlement templates.
- New files: `island_plan.gd`, `ping_board.gd`, `site_assets.json`, `settlement_templates.json`, `island_chart.gdshader`, `ping_beam.gdshader`, `tools/portraits.tscn` (renders the boss coins; run it again when a boss changes its look).
- `world.biome_rings` became `world.biomes`. Nothing assumes rings any more.
- Verdicts: 02 and 26 follow the new world, 37 allows three blows (the shielded Archon can be the neglected boss), 38 is new (every asset has its place). 26 also covers pings and boss discovery.
- Repaired `destroyed` states: tavern, elder hall, storehouse, healer hut, watchtower, gate house, six homes; also lair_easy, waypoint pillar, stone bridge.
- Looked at captures of the village, five settlements, two bridges, three lairs, coast, map and ping beam. Not seen yet: teammates moving on the map in a real co-op game (Stage 6).
- Captures: add `--disable-vsync`, or a hidden window runs at 1 fps.

## Stage 2 — Boss movement and clips: done
- `tools/boss_motion.tscn` (`-- --part=0..3`): 65 checks, all pass. No attack moves more than 1.6 m per tick, hurts before 0.8 s, or ends off its mark. `tools/boss_reel.tscn` records one strip per boss.
- Shared moves `swing`, `hold_kneel`, `trample`, `_cast` live in `BossBase`.
- Weak: the Tyrant has no real stagger or tail clip; summoned imps show a T-pose for a moment; Archon marches in its idle pose. Only Josef can judge the look.

## Stage 4 — Saved run: done
- `scripts/net/run_save.gd`: checksum + data, written beside and renamed, one backup, falls back when torn, refuses another `IslandPlan.VERSION`.
- Nodes in `late_sync` give `get_save` / `load_save`; `NetManager.save_run()` / `resume_run()` gather them. Autosave 60 s, last player leaving, closing the window.
- Smoke 39 is new. **Smoke 31 changed**: it asserted "a leaver whose hero was taken returns as a new player" and the old register/leave API; it now asserts the new rules plus the five refusals.

## Stage 5 — Dedicated server: done
- `--server` or the exported build. Join: ENet, then `SceneMultiplayer` authentication (password, version, seats), then `_rpc_ready`, `_rpc_catch_up`, `_rpc_enter`. Unauthenticated peers cannot send any RPC.
- New run: `_rpc_start_over` reloads the scene everywhere and keeps the connection; claims, captain and password are static.
- **Measured on two cores, five bots roaming plus boss fights: 279 MB peak, 22% of one core, 60 ticks/s, 14 kB/s each way per player.** Target was 1.2 GB.
- Found by the bots and fixed: freed bosses broke `get_second_boss_line`; the map and its names used the multiplayer authority, so every crewmate was "Petrel".

## Stage 6 — Verification
- `npm run server:test`: crew (two on one hero, wrong password, leave, return, kill -9, resume, new player), victory (8 bosses, cutscene, second run), fall, listen (hosting from a game), load.
- Warmup now draws whole titans: first arrivals cost about 20 ms on an empty shader cache (Archon 1289, Colossus 102 before).
- Teammates seen moving live on the map in a real three-player session.
- Known noise: headless clients print `Parameter "material" is null` (dummy renderer). SIGTERM loses up to 60 s of play, because Godot has no hook for it.
- Not covered: real internet latency and packet loss, the actual server machine, a four-hour session, feel.

# Next pass (branch `nextpass`)
## Stage 1 — Animation: built, not judged
- All hand-keyed melee, hit, roll and throw moves of the six heroes now come from library clips (`data/hero_moves/*.json`), contact frame on the hit time. Enemies, titans, dwarves and beasts match stride to speed; clients now see enemy attacks and flinches (they never did). Dwarves no longer draw three bodies at once.
- Only stills were looked at. Whether it feels right is for Josef to say.
## Stage 2 — Impact and sound: built, not heard
- Hit-stop on the two fighters only, camera kick, debris by surface, footsteps by ground, six synthesized music layers, slots in `aether/assets/music/README.md`.
## Stage 3b — One art style: done
- `ArtStyle` puts one shared shader on every borrowed model. Judged on `tools/shot.tscn -- --shots style --hour 12` and `--hour 0`.
## Stage 4 — Sky: done
- Day and night from the run clock (`DayClock`), so nothing to sync or save. Big moon, stars, aurora, weather by region, lit windows.
## Stage 3 — World content and settlements: done
- Airfield island, growing home village, dressed settlements and lairs, villagers with a day, new beasts. 504 seeds pass every island rule. Island models are fetched on worker threads: 4.5 s became about 3.3 s.
## Stage 5 — Cutscenes: built, timing not judged
- Seven scenes from `data/cutscenes.json`. The camera sweeps its whole path and looks for another angle when a wall, hill or house is in the way.
## Stage 6 — Screens and motion: done
- Title, parchment map, recap card, menus in motion, sonic boom and other motion effects, finisher close-up.
- **Found on the way:** since commit 4bee543 the normal camera sat inside the hero's head, because the spring arm's length was overwritten. Third person is back.
## Stage 6b — Voices: wired, not recorded
- 6 heroes, Halyard and the dwarves have cues, subtitles and a babble stand-in. `import-voices.mjs` and the voice booth (`voice-booth/index.html`) take real recordings.
## Stage 6c — The plane: done
- Own model. Board, fly, jump out, hold, send home, crash, rebuild. Also tested with a pilot and a passenger over a line with 60 to 110 ms delay each way and 2 % loss, and with somebody joining in flight.
- The server clock now waits until the first player has built the island.
## Stage 6d — Cooked armour: built, not judged
- `CookedLedger` (host): six plates for each life, a tally for the whole session. The tally only paints the armour and writes the report cards; it changes no number.
- Lost plates: helmet = static and swaying view, chest = more damage and no shield, shoulder = thrown further and weaker blows, gauntlet = recoil, back = the jets give out, boots = slippery. All gone = one hard impact ends it, and the next life brings a new suit.
- In the air: steer a little, jump just before the ground to land on your feet, bowl over enemies, be caught by a flying friend. `F` kicks a friend who lies there (`SHIFT + F` when they are down, `F` alone revives), and throws a broken plate for one point of damage.
- Props answer back: bounce pads, awnings and caps, a spring glove, barrels, crates, pots, signs, coops, hay, anvils.
- Fixed while testing: a slip was as violent as a titan's blow; the punt first asked for a clip that does not exist.
- **Left out:** mud and shallow water (no asset fits), a helmet on the trophy wall.
## Finish
- Review of all reels (stills): notes in `build/review/NOTES.md`. The Aegis Titan held a crystal larger than itself; it now has a round shield on its arm.
- Main open point: hit reactions are nearly invisible in stills, and the punt looks more like a sliding tackle than a kick.

# Feel Pass + Addenda 1–3 log (branch `feelpass`)

- **Stage 0 (Respawn/load-in fall-through):** fixed `PetrelHero.reappear()` deferred collider disable, respawning gravity fall, `safe_ground_y()` terrain/slab snapping, `RunDirector` safe respawn points, `Main`/`NetManager` load-in/swap settling, and `ground_point()` plane exclusion. Added `aether/tools/respawn_check.tscn` (4/4 PASS).
- **Stage 1 (Sandbox flat arena & tuning lab):** added `WorldGenerator.generate_sandbox_flat()`, `LobbyController.set_sandbox_hidden()`, `NetManager.sandbox_switch_hero()`, `SandboxMode` (`aether/scripts/dev/sandbox_mode.gd`), `SandboxPanel` (`aether/scripts/ui/sandbox_panel.gd`), `npm run sandbox`, and `aether/tools/sandbox_check.tscn` (27/27 PASS).
- **Stage 2 + Addendum 1A–C (Unified feel, all 6 heroes `1/2/X`, poses & look closures):** authored `aether/data/feel.json`, updated `HitFeel` & `PhysicsImpactBus`, converted all 6 heroes (`Petrel`, `Tempest`, `Skein`, `Ringwright`, `Rootcaller`, `Hexhand`) to `1/2/X` with `hero_ultimate_ready_changed` alerts, Petrel double-Space `superhero_landing`, Tempest forward `tempest_drive_*` + upright storm-god flight, Skein 1-tap mid-air pendulum swing (no `Engine.time_scale`), `punt_kick`, stronger `hit_react_*`, Rootcaller hover/flight, Ringwright `ring_cage` & `Alt` blink, Hexhand non-clipping staff/card poses & `Alt` vault, upright humanoid titan stagger, warm night windows, lower cutscene subtitles, `cutscene_reel --out=`, dwarf patrol gait, and `voice_player.gd` cue remap.
- **Stages 3–4 (Enemies, co-op scaling, effects variety):** cut `MOB_CAP` 34 → 12, packs 1–3, raised individual HP, halved small-mob damage, reworked `match.player_scaling` for "helplessness that scales", and added `PhysicsImpactBus` per-target gore/ragdoll cooldown & feel-tier gating.
- **Stages 5–7 + Addendum 2 & 3 (HUD, camera, living village, front airfield, plane, beacon, map, lobby, loading, pause & 10 local saves):** stripped HUD timer & clutter, added red active-boss beacon (`RunDirector`) + compass/edge/map markers, cleared stray sky beams (`world_gen.gd`, `ping_board.gd`), upgraded cohesive `WorldMapOverlay`, replaced walled sci-fi compound with open-air Village Square + Smithy repair bench, bumped `IslandPlan.VERSION = 3` (504/504 seeds PASS, v1/v2 saves load) with wider village + extra dwarves + front paved airfield (`z = 114`), upgraded `DwarfPlane` with persistent throttle/bank-to-turn/stall/instruments, built `hero_cards.json` + 42-icon `IconKit`, rebuilt `TitleScreen` lobby + `LoadingScreen` + `SaveSlotPanel` (10 local slots + Esc singleplayer pause + Field Commands), updated `smoke_test.gd`, `AGENTS.md`, `README.md`, `ASSET_BIBLE_AND_HANDOFF.md`, and added `aether/tools/feel_pass_check.tscn` (36/36 PASS).

## Feel Pass Cleanup / Leftovers (2026-12-30, branch `feelpass`)

- **Slice 1 (`f9928b5`) — Creatures, dinos, grazers, leech, bosses & dwarves:** added `BeastPoseBank` (`aether/scripts/ai/beast_pose_bank.gd`) with grounded side-collapse deaths for Apatosaurus (replacing `Stegosaurus_Death` in `beasts.json`), Stegosaurus (plus clean horizontal tail-sweep attack), Triceratops, Velociraptor, and Parasaurolophus; grounded grazer deaths (`_ground_grazer_death`) + IK-foot-synced `Attack_Lunge` for Alpaca; flush dorsal carapace on `spine_03` for `RIFT_LEECH_JUGGERNAUT` & `SIEGE_BREACHER`; upright `tyrant_stagger` & `tyrant_tail_swipe` for `DINO_TYRANT`; `Spell_Simple_Idle` / `Swim_Fwd` hover march for `RIFT_ARCHON`; immediate `_player.advance(0.0)` in `EnemyBase._ready()` (no imp T-pose); lifted dwarf sleep pose (`+0.16 m`), pre-warmed `DwarfAlly` library in `Warmup` (eliminating outpost reclaim idle-clip hitch), and adjusted guard patrol gait.
- **Slice 2 (`dee2f1f`) — Hero reels, missing clips & 6-hero `broadcast_anim` parity:** added `HeroPoseBank.author_overrides()` running *after* `HeroMotion.fill()` so UAL stand-ins never overwrite authored poses; authored all remaining missing clips (`slope_stance`, `slip_back`, `one_foot_hop`, `overhead_raise`, `shoulder_charge`, `two_palm_blast`, `heave_ground`, `catch_ally`, `standing_stagger`, `quick_get_up`, `rope_pull`, `staff_vault`, `air_flip`, `wing_attack`, `heavy_titan_walk`) and distinct silhouettes across Tempest, Skein, Rootcaller, Ringwright, Hexhand, and Petrel; fixed T-pose arm axes on `web_slinger_lod0.glb` rigs, Hexhand cape/staff clipping, and `HeroFeet` slope detection (`>= 10°`); completed `broadcast_anim` parity across all six heroes; expanded `feel_pass_check.gd` to 39/39 checks.
- **Slice 3 (`96e249d`) — Gate reliability, dead actions, cutscenes, copy sweep & village polish:** serialized timing-sensitive `smoke lobby` and capped parallel check pool at 2 in `run.mjs` (two consecutive clean `npm run check` passes, world gen ~3.46–3.50 s); switched smoke V1 villager sleep wait to `_until(..., 2.5)`; removed legacy dead input actions (`weapon_slot_3`, `ability_q`, `ability_e`, `refresh_r`, `stance_z`); removed 70 m `PowerCore` sky beam & dead `PingBoard.BEAM_M`; hid `_boss_beacon` during cutscenes and moved cutscene title/subtitle cleanly into `BAR = 0.12` letterbox bands; enforced single red boss map marker; fixed `LoadingScreen` gradient index error; added client-only village helmet trophy plinth and deterministic mud/shallow-water ground patches; swept stale "compound"/"ship's locker"/"launch ring" copy.
- **Slice 4 (`8160b1a`) — Perf (`hitch.tscn`) & capture tools:** pre-warmed `GorePool` and capped per-frame bursts (`mass death` 97.8 ms → 31.4 ms), pre-warmed `ping_beam.gdshader`, fixed `hitch.gd` to wait on `world.is_generated()` and added `outpost reclaim` (18.8 ms; overall worst frame **32.9 ms** < 80 ms); refreshed `ui_reel.gd`, `shot.gd`, `plane_reel.gd`, `cutscene_reel.gd`, `hero_reel.gd`, `creature_reel.gd`, `people_reel.gd` and regenerated + visually verified all review stills in `build/review/` (`NOTES.md` updated).
- **Slice 5 — Docs & final gate verification:** refreshed `HANDOFF.md`, `README.md`, `log.md`, `decision.md`, `PLAN.md` (and untracked `DEPLOY_SERVER_PROMPT.md`) with full solo gate evidence.

## Host Concurrency / Render Tooling (2026-12-30, branch `feelpass`)

- **No fixed subagent or render caps:** `AGENTS.md`, `README.md`, `.agents/*`, `assets/AGENTS.md` and the local prompt files now state the host policy (RTX 3060 12 GB, i5-10400F 6c/12t, 32 GB RAM): as many concurrent DeepSeek V4.1 Flash 1214 High workers as independent owned-file slices justify (`opencode-go/deepseek-v4.1-flash` or `vercel/deepseek/deepseek-v4.1-flash-1214`, `variant: high`), each self-verifying with its own throwaway profile and inspecting its own captures/diff; no "max 4"/"max 5" limits.
- **System-wide `gdq` queue adopted:** `assets/tools/generated-pipeline/qc_run.sh` and `qc_batch.sh` no longer use the 3-slot `/tmp/aether_qc_*.lock` queue — they hand jobs to the computer-wide `gdq` launcher (or fall back to direct `--disable-vsync --max-fps 0` when `gdq` is absent). `qc_run.sh`/`qc_batch.sh` default `GDQ_FPS=0` for frame-stepped stills. Host `~/.config/gdq.json`: **no fixed job-count/burst/slot caps** (`max_gpu_jobs`/`max_cpu_jobs`/`burst_jobs` = 0 = unlimited), **GPU ceiling 90 %** (no new GPU job starts at/above 90 %), VRAM/RAM safety reserves (800 MB / 3 GB free), CPU % gates CPU jobs only, shared busy sample across launchers; `VIP=1 gdq` only for timing runs; imports stay serialized. 12-job final Vulkan QC batch in one process: **3.7 s** with scripts default (`GDQ_FPS=0`) vs 5.3 s at 60 fps; 12 separate parallel launches ~9 s; 12 serial ~41 s.

# Tempest Deep Pass (2027-01-01, branch `tempestpass`)

- **Stage 0 (`7f9a102`):** `grit.json` → `tempest` section, `GritConfig.tempest_num()`, `StormFx` contract.
- **Stages 1–2 (`4f2dc55`):** new Tempest kit: three-step hammer combo (LMB), self-aiming throw with ricochets and a held haul (RMB), Stormcall (Q), Sky-Leap crater (E), Odinforce (X). Removed his orbital strike, cage, dome, fissure, thunderbolt and boulder throw. New signals `hero_kill_scored`, `hero_damage_dealt`; HUD bar for the time left.
- **Stage 3a (`85bf09c`):** 21 storm sounds (synthesis plus two CC-BY-3.0 recordings, `docs/CREDITS.md`), icons, warm-up. Removed the beret, halo, rocket pack, patchwork skirt and second weapon; iron circlet and a darker navy instead.
- **Stage 3b (`a7f9d5c`):** horned helm (CC0), eyes, forged weapon shader for all three tiers.
- **Stage 3c (`ba485af`, `22f3a29`):** branching lightning, sky strikes, scars, dust front; `tools/tempest_reel.tscn`; tapered wake behind the thrown hammer.
- **Stage 3d (`359aaab`, `2ec37e9`):** simulated cape with fur mantle; second version smoothed on the GPU. Two traps: a skeleton's final pose (with the flight lean) can only be read inside `skeleton_updated`, and anything attached by hand to a smoothed body must use `get_global_transform_interpolated()`, or it runs half a metre ahead in a boost.
- **Tests (`8c9b5b9`, `11ff163`):** server suite `odin`; `hitch.tscn -- --tempest`. Fixed a 180 ms freeze the first time any body hit a wall (`impact_01` was loaded in the fight; it concerned every hero).
- **Stage 4 (`662350e` and the commit before it):** day, dusk, grit on/off captures in `build/review/tempest/final/`. Crater and scorch marks used to hang in the air when he landed on a giant or struck a flyer; they now snap to the ground. Cape tunables added to `grit.json`; feel check 53 proves the hot-reload on the living hero.
- **Stage 5:** gates in `HANDOFF.md`. The server now logs its run clock when it falls asleep and wakes; the `crew` suite compares those, because a leaving player's own clock can lag by several seconds and made the test pass or fail by luck.
