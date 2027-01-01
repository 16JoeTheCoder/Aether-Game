# PLAN — Iron Aether Swarm

## Build v3 - Pass 1A Assets

Backlog result: **UNTOUCHED 9,393 -> 0** (SYNCED 788, COMPATIBLE_OPTIONAL 1,020, RETIRED 7,538, REFERENCE 47).

| Batch | Files | UNTOUCHED before -> after (batch order) | Result |
| ---: | ---: | :--- | :--- |
| 0 junk/docs | 1,495 | 9,393 -> 7,898 | 1,453 RETIRED, 42 REFERENCE |
| 1 core sync | 411 | 7,898 -> 7,487 | 411 SYNCED (SHA-256 identical, 243,361,956 bytes) |
| 2 kit extras | 469 | 7,487 -> 7,018 | 469 COMPATIBLE_OPTIONAL |
| 3 character extras | 208 | 7,018 -> 6,810 | 206 COMPATIBLE_OPTIONAL, 2 RETIRED (`Superhero_Female_FullBody` references a missing texture) |
| 4 VFX | 399 | 6,810 -> 6,411 | 377 SYNCED, 22 RETIRED (proposal was 390 / 9; see below) |
| 5 FBX anims / audio bank | 1,989 | 6,411 -> 4,422 | 345 COMPATIBLE_OPTIONAL (every WAV parsed), 1,639 RETIRED, 5 REFERENCE |
| 6 Synty / Unreal / twins | 4,422 | 4,422 -> 0 | 4,422 RETIRED |

The batches were worked in parallel (0, 5, 6, then 1, then 2-4), so the before/after column shows batch order, not wall-clock order.
Batch 4 differs from the proposal because these were not copied: the cloud sky shader (9 files, needs manual adoption), a duplicate
script with a debug print, a demo scene and three logo images.

### Stage 0
Contracts, config, 5 hero kits, 4 autoloads, 7 physics layers, 25 input actions, parse check, viewer and style normalizer are in `aether/`.
Texture streaming is on (`rendering/textures/streaming/enabled=true`). `run/main_scene` is unset. `tools/style_normalizer.gd` differs from
the contract copy by one condition: it tags `packs/mobs/imp.glb` and `puglin.glb` as `ABOVE_QUATERNIUS`.

### Custom models
| Model | Triangles LOD0/1/2 | Contents |
| :--- | :--- | :--- |
| `iron_man` | 23,202 / 11,644 / 8,258 | 65-joint UAL skeleton, 3 mark meshes, 9 sockets, 14 clips |
| `jarvis_companion` | 15,216 / 9,534 / 6,090 | 20 joints, 8 sockets, 6 clips |
| 16 gap props (11 MUST, 5 NICE) | 302 - 1,382 | static, catalog keys `custom.<name>` |

Two Iron Man clips do not use the sources suggested in ASSET_AUDIT section 2, which read as a leap and a crouched lunge:
`flight_cruise` = UAL1 `Jump_Loop` leaned 32 degrees, `flight_boost` = the glide phase of UAL1 `Swim_Fwd_Loop`, looped.
gltfpack cannot simplify many small hard-edged plates, so both characters generate a separate mesh per LOD and pass it through `lod.mjs` at 1.0.

### Open items for Pass 1B
See `HANDOFF_PASS1A.md`.
## Testing Agent Report (Pass 1A)

Full evidence: `iron_aether_swarm_pack\pass1_assets\PASS1A_VERIFY_REPORT.md`.

| Gate | Result | Exit |
| :--- | :--- | ---: |
| `asset-ledger.mjs verify` | UNTOUCHED=0, missing=0, stale=0 | 0 |
| `sync-packs.mjs --verify` / `sync-vfx.mjs` | 411/411, 0 to copy; VFX 377, 0 differs | 0 / 0 |
| `verify-kit-extras.mjs` | 2 broken (Superhero_Female), both RETIRED | 1 (expected) |
| `verify-glb --profile vcol` (iron_man, jarvis, custom, game copies) | 4/4, 4/4, 36/36, 26/26 | 0 |
| `verify-glb --profile pack` (mobs, anims) | 8/8 | 0 |
| `verify-png` (24 previews) | 24 VALID | 0 |
| `godot-import --parse` | import error_lines=0; PARSE CHECK failed=0 | 0 |
| `check-catalog.mjs` | CATALOG OK | 0 |
| `smoke-test.mjs` | SMOKE TEST PASS | 0 |
| Independent ledger audit | 788 SYNCED all mapped and present; 0 empty reasons; PLAN burn-down matches ledger | - |

Visual: iron_man flight_boost, jarvis prism_deploy_spread, _reports imp native, and gap props power_core, arc_turret, crystal_cluster all inspected: PASS.

Caveats: batch 4 is 377 SYNCED / 22 RETIRED (backlog said 390 / 9; explained above in this file). Not run: optional FBX import test, in-game smoke_test scene.

## Build v3 - Pass 1B: playable game, three heroes, three titans (2026-12-27)

Everything runs: lobby, island, building, director, companion, boss, last stand, victory. Visible names are originals; contract ids are internal.

| Character | Exact source (under `assets/fresh untouched assets/3D Models/`) | Made for it |
| :--- | :--- | :--- |
| Hero 1 Petrel | custom, UAL rig (`build_petrel.mjs`) | - |
| Hero 2 Tempest | `Universal Base Characters/.../Superhero_Male_FullBody.gltf`, `Hair_Beard` | plates, `storm_hammer`, `storm_axe`, `storm_mantle_halo` |
| Hero 3 Skein | `Universal Base Characters/Base Characters/Godot - UE/Superhero_Female_FullBody.gltf`; `Modular Character Outfits - Fantasy/Exports/glTF (Godot-Unreal)/Modular Parts/Female_Ranger_{Head_Hood,Feet_Boots,Feet_Kneepads,Arms_Bracer}.gltf` | `wrist_spinneret`, `chest_emblem`, `loom_leg` |
| Boss 1 Ashen Colossus | custom (`build_colossus.mjs`) | - |
| Boss 2 Hive-Lord | copy of the Bestiary `Imp.glb` | `glowing_armor_plate`, `rift_crystal_cluster`, `prism_obelisk_shield` |
| Boss 3 Rift-Archon | copy of `Characters - Fantasy Races Kit/Exports/GLB (Godot-Unreal)/Elf_Male.glb` | `storm_crown`, `archon_robe`, `archon_mantle`, `archon_sleeve` |

The pass 1A ledger lists `Superhero_Female_FullBody` as RETIRED because its texture is missing; only its geometry is used, with vertex colours.

### Frozen files changed for integration
`physics_impact_bus.gd`, `game_types.gd`, `game_events.gd`, `hero_kit_resource.gd`, `asset_resolver.gd` (keeps scenes in memory),
`project.godot` (keys, interpolation), `game_config.json`, `storm_breaker_kit.tres`, `build_custom_props.mjs`. Additions only, no ids renumbered.

### Gates
| Gate | Result |
| :--- | :--- |
| Import and parse check | PASS, 102 scripts, failed=0 |
| Headless boot, 120 frames | PASS, no error lines |
| `verify-glb --profile vcol` (heroes, companion, titan, gear, shared parts) | PASS 49/49 |
| `verify-glb --profile pack` (mobs, anims, bosses) | PASS 10/10 |
| `check-catalog.mjs`, asset `smoke-test.mjs` | PASS, 170 roles |
| Viewer quads + `verify-png`: `storm_breaker`, `web_slinger` (`--vcol`), `boss_2`, `boss_rift_archon` (native) | PASS 4/4, looked at |
| `tools/smoke_test.tscn` | PASS 23/23 in 74 s |

Smoke 01-12 are the pack invariants (09 and 12 split into parts), 13 keys, 14-16 heroes, 17-18 bosses, 19 test world.
The test holds foes still, switches Halyard off during hero checks and calls `summon_boss` and `skip_phase`; it does not judge balance or feel.

### Worst frame per event, LOW, 1600x900, integrated Radeon (`tools/hitch.tscn`)
Explosion 221 -> 16 ms, Colossus arrival 267 -> 72, Hive-Lord 248 -> 37, Rift-Archon 252 -> 49, its last phase 279 -> 21.
Cause: effect scenes were read from disk each time. Loading a run takes about 6 s in exchange.

### Open
- Co-op over a real network has not been played. Balance and feel need hands on the keyboard.
- `iron_man` and `jarvis_companion` first-pass models, `build_iron_man.mjs` and `iron_man_kit.tres` are no longer shown; the smoke test still reads the kit.
- Licences: see `HANDOFF_PASS1A.md`.

## Execution Pass Log — Code Passes 1–12 & Asset Wiring (2026-12-29)

Completed all 12 passes of `CODE_PASSES.md` plus `WIRINGPASS.md` asset wiring autonomously on `main`.

| Pass | Scope | Commit | Gate Result |
| :--- | :--- | :--- | :--- |
| Pass 1 + Wiring A + Petrel fix | `HeroPoseBank`, `AnimationTree` upper-body blend, 34-building `StructureController` + `CollapseFx` + 6-voice structure SFX, Petrel back-feather removal & rebuild | `8ef2329` | Parse 105/0, Smoke 25/25, vcol 3/3 |
| Passes 2–4 + Opt/Dismember | Flight poses/lean/camera lag/FOV/dust/wind, Skein swing/wall-run/tricks, 4-phase superhero tumble hits, zero-alloc `RagdollPool` (16) + `DismemberPool` (32) + `DismemberModifier`, `Quality` budgets | `4d5d7f8` | Parse 107/0, Smoke 27/27 |
| Passes 5–6 + Boss prep | Clean HUD + boss scene dimming/outline, simplified keys (`F` / `Hold Z + 1 2 3` / `M`), 2-hour survival rules/contracts/anti-spiral, `survival_sim.tscn`, curated `trex_boss.fbx` & `mech_george.gltf` | `fdeb404` | Parse 108/0, Smoke 28/28, Sim 6/6 (`idle_zero=106.67m`) |
| Passes 7–8 | 5 mutated beast species (3 stages + host-authoritative limb/tail/head dismemberment -> limp/crawl/bleed/decap), dwarf village/allies/mining/raids, 3 outposts, 3 lairs, `WorldMapOverlay` + Elder's Board + waypoints, sky/water props, tighter scatter cells | `de47f12` | Parse 111/0, Smoke 30/30 |
| Passes 9–10 | Aim assist + curving throws, melee anchor lunge & boss stagger kneel, 3D boss aim-ahead + shootable/LOS-breakable `BossMissile`, lair challenge (`F`), marching boss intercept/retreat, boss tool rewards, 5 optional bosses (8 total), `F7` hitbox debug draw, combo/hit-react variety, Skein speed damage, playable Heroes 4–6 (`Ringwright`, `Rootcaller`, `Hexhand`) | `601b2d2` | Parse 126/0, Smoke 34/34 |
| Pass 11 | Persistent `ProfileStore.player_token`, `NetManager` leave/rejoin restore, downed-leave death penalty, sub-in unused hero + team average Mark level, post-village-fall dead-stay-dead & new-join rejection, clean host-disconnect run end | `143f626` | Parse 126/0, Smoke 35/35, Sim 6/6 |
| Pass 12 | Final 2-hour pacing balance audit, `hitch.gd` collapse/dismember benchmarks, catalog & asset pipeline verification, updated `HANDOFF.md` & `PLAN.md` | HEAD | Parse 126/0, Smoke 35/35, Sim 6/6, Catalog 437/541 |

## Super pass (2026-12-29)

Stages 1 to 6 done on branch `superpass`: run rules, island generator and map, boss movement, saved run, dedicated server, verification.
Evidence and open points: `log.md`. Next: `NEXT_PASS_PROMPT.md` with `NEXT_PASS_REVISION.md`.

## Next pass (2026-12-30)

Stages 1 to 6d done on branch `nextpass`: animation, impact, content, style, sky, cutscenes, screens, voices, plane, cooked armour.
Gate results: table in `HANDOFF.md`. What was found and left out: `log.md`. Reasons: `decision.md`.
Repeat: `npm run check`, `node run.mjs islands`, `npm run server:build`, then `node aether/tools/server_test.mjs [name]` (`quick` only by name, ten minutes).

## Feel Pass + Addenda 1–3 (2026-12-30, branch `feelpass`)

Stages 0–7 plus Addenda 1, 2 and 3 complete on branch `feelpass`:
- Stage 0 respawn/load-in fix (`respawn_check.tscn` 4/4 PASS)
- Stage 1 flat-plane Sandbox Arena & Tuning Lab (`sandbox_check.tscn` 27/27 PASS, `npm run sandbox`)
- Stage 2 + Addendum 1A–C unified 5-tier Feel Spec (`feel.json`), all 6 heroes converted to `1/2/X`, Petrel superhero landing, Tempest forward drive & storm-god flight, Skein pendulum swing, Ringwright/Rootcaller/Hexhand signature moves & pose fixes, `punt_kick`, stronger hit reactions, upright titan stagger, night windows, cutscene subtitles, `cutscene_reel --out=`
- Stages 3–4 enemy crowd reduction (`MOB_CAP` 12), "helplessness that scales" co-op curve, varied ragdoll/gore/effects gating (`feel_pass_check.tscn` 36/36 PASS)
- Stages 5–7 + Addenda 2–3 stripped HUD + smooth camera + single red active-boss sky beacon + clear sky + cohesive parchment World Map + Living Village Home + wider `IslandPlan` v3 (504/504 seeds PASS) + front paved airfield + real plane flight physics + `hero_cards.json` & 42-icon `IconKit` + Fortnite/CoD 3D animated Lobby + real `LoadingScreen` + singleplayer `Esc` pause & 10 local save slots (`npm run check` PASS, `server:test` 6/6 PASS).

## Feel Pass Cleanup / Leftovers (2026-12-30, branch `feelpass`)

| Slice | Commit | Scope | Evidence |
| :--- | :--- | :--- | :--- |
| Slice 1 | `f9928b5` | `BeastPoseBank` (grounded dino/grazer deaths, Apatosaurus death, Stegosaurus attack, Alpaca IK lunge, Dino Tyrant stagger/tail), Leech carapace, Rift Archon glide march, imp T-pose fix, dwarf sleep lift & idle-clip warmup | Creature/boss/people reels visually verified; `parse_check` 184/0 |
| Slice 2 | `dee2f1f` | `HeroPoseBank.author_overrides()` post-`HeroMotion.fill()`, all remaining missing clips authored, distinct 6-hero reel poses, Hexhand cape/staff fix, Petrel slope pose, 6-hero `broadcast_anim` parity | All 6 hero reels visually verified; `feel_pass_check` 39/39 |
| Slice 3 | `96e249d` | Deterministic `run.mjs check` + V1 `_until` polling, dead legacy action removal, PowerCore/PingBoard beam cleanup, cutscene letterbox & beacon hide, single red map marker, LoadingScreen gradient fix, helmet trophy + mud/water patches, copy sweep | Two consecutive `npm run check` PASS; all 7 cutscenes verified |
| Slice 4 | `8160b1a` | `GorePool` pre-warm + burst caps, `ping_beam` warmup, `hitch.gd` async-world wait + `outpost reclaim`, refreshed `ui_reel`/`shot`/`plane_reel` tools & full `build/review/` capture refresh | Solo `hitch.tscn` worst frame **32.9 ms** (<80 ms); `build/review/` refreshed & inspected |
| Slice 5 | HEAD | Final solo gate suite, `build/review/NOTES.md`, `HANDOFF.md`, `README.md`, `log.md`, `decision.md`, `PLAN.md`, untracked `DEPLOY_SERVER_PROMPT.md` | Full final gate table in `HANDOFF.md` |
| Tooling | `ce63b89` + follow-up | Host concurrency policy (no fixed worker/render caps), `qc_run.sh`/`qc_batch.sh` → system-wide `gdq` queue with `GDQ_FPS=0` default, 90 % GPU ceiling / no fixed job caps in shared config, AGENTS/README/`.agents`/pipeline docs updated | `bash -n`, `node --check`, `parse_check` 184/0, `qc_run.sh` + `qc_batch.sh` PASS via gdq; 12-job final Vulkan batch in one process **3.7 s** (12/12 PNGs); 12 parallel renders PASS |

## Tempest Deep Pass (2027-01-01, branch `tempestpass`)

Stages 0-5 of the Tempest rebuild: new kit (LMB combo, RMB throw and haul, Q Stormcall, E Sky-Leap, X Odinforce), cape, helm, forged weapon, lightning, storm sounds, server suite `odin`. What happened: `log.md`; choices: `decision.md`; gates: `HANDOFF.md`. Waiting for Josef's playtest.
