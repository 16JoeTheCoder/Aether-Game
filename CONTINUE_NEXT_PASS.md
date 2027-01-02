# Continue next pass

**State:** `nextpass` @ `ddec177` (pushed, not merged to `main`). Committed: Stages 1, 2, 3b, 4 (`4bee543`); Wave 1 assets (`e15621a`); cooked armor design (`78fdf4b`); Wave 3 lane briefs/plan (`ddec177`). Wave 2 assets were delivered by the separate asset session (check `git log` / `ASSET_WAVE_HANDOFF.md` + `ASSET_BIBLE_AETHER.md`). `check` and islands passed at `4bee543`; feel, sound, two-peer sync untested. **Stage 3 not written.**
**Read on demand:** `NEXT_PASS_PROMPT.md` + `NEXT_PASS_REVISION.md` (revision wins), `COOKED_ARMOR_DESIGN.md` (Stage 6d), `STAGE3_BRIEF_COMMON.md`, `AGENTS.md` (commands/rules), `log.md` (details of 4bee543). Paste-ready session kickoff: `DEPLOY_NEXT_PASS_PROMPT.md` (Opus 5.6 medium lead + Sonnet 5.6 medium tall builders + Haiku 5.5 medium playtesters).
**Working tree:** prompt/handoff files, `voice-booth/` (commit only at 6b), and whatever the separate asset session leaves untracked (do not stage/commit/revert those). Old builder agent ids are dead.

## Next: Stage 3

Start 3 new Sonnet-medium builders in parallel (no commits, own files); lead does map/growth.
- **Beasts:** `enemy_base.gd`, `warmup.gd`, `run_director.gd` spawns, `assets/packs/animals/`, `beasts` config. 12 animals + 6 dinosaurs; size from `height_m`/native manifest height; min 1.1 m, stage 3 towering; hunter/grazer tempers; Imp/Puglin elite textures; one smoke check.
- **Peoples:** `dwarf_ally.gd` or `villager.gd`, `data/people.json`, `build_villagers.mjs`, `people_reel`. Elves, orcs, humans; 5+ roles each; `DayClock` routine, sleep at night; knocked down, never killed; one smoke check.
- **Dressing:** append `elf_grove`, `orc_hold`, `human_haven` to `settlement_templates.json`; `data/dressing.json`, `dressing.gd`, `pack-report.mjs`, `PACK_USAGE.md`. Pieces may have `"after": n`.

**Lead work (designed, not written):**
1. `IslandPlan.VERSION=2`; `to_dict()` writes its version; `RunSave.read()` accepts generators 1 and 2. Fixture `aether/tools/fixtures/run_save_v1.dat`. Never change v1 terrain code.
2. Site kind `airfield` (r ~36, 100–210 m from village) for 6c. Add to v1 plans in `from_dict` before `_level_sites`, off roads, own seeded rng.
3. `WorldGenerator.grow(count, instant)`: `after: n` pieces appear once n bosses are beaten. Structures exist from start as planned (`StructureController`, no model/groups, empty save) for stable names/saves. Call from `_rpc_ledger` (`false`) and `_rpc_rules` (`true`): planned → under_construction → intact after config time on a host-only Timer. Build props/villagers then. Rebuild destroyed buildings after a boss.
4. `world_gen.gd`: build `dwarf` and `villager` kinds; call `Dressing.dress_site` / `dress_region`; night lights on lantern posts.

**Contracts:**
- `Dressing.dress_site(root, theme_or_kind, layout, radius, seed, ground: Callable)`; `dress_region(parent, biome, seed, spot: Callable)`; `ground(Vector3)->float`; `spot(biome,index,clearance)->Vector3` or `Vector3.INF`.
- Villagers: site asset kind `villager`, ids `elf_*`/`orc_*`/`human_*`; `setup(id, position)`; group `villagers`; `is_targetable()`.
- Beasts: config `height_m` / native manifest height; server never measures models.
- Existing 6 themes and building names `<asset>_<index>` are save compatibility: append only.

## Then

Stages 5, 6, 6b, 6c, 6d, Finish per prompt. Commit `voice-booth/` at 6b. **6d cooked armor / ragdoll comedy / per-player report cards:** full design in `COOKED_ARMOR_DESIGN.md` (committed `78fdf4b`); armor resets on respawn (death costs world stability), doneness = session stats drawn on armor via existing wear shader/plates, unique report card per player, no new keys. Before merging to `main`: `check`, islands, server tests (`crew victory fall listen load`; none run since Stage 1), `boss_motion`, `hitch`, old-save load, late join. Finish also needs numbered hero review reel, fix audio count in `CLONE_SETUP.md`/`log.md`/`decision.md`, play checklist, missing-clip list, deployment prompt.
**Missing clips:** two-handed overhead raise, shoulder charge, two-palm blast, heave from ground, catch, flying/hover loops, wing attack, heavy titan walk, standing stagger, quick get-up, tail swipe, rope pull, card flick, staff strikes/vault, air flip.

## Gotchas

- New APIs in 4bee543: `ArtStyle`, `DayClock`, `EnvironmentController.hold_hour`, `HitFeel`, `AudioMixer` slots, `HeroMotion` + `data/hero_moves/*.json`, `HeroFeet`, `SurfaceKit.wear/dye_of`, `EnemyBase._rpc_act` (untested with two peers). Dwarves draw one body, no far LOD.
- Night windows too white (`world_body.gdshaderinc`). Missing `broadcast_anim`: Petrel Q flare/parry, micro-missiles, tractor grab/hurl; Tempest thunderclap/weapon recall.
- Boss stagger drops humanoid titans to floor; guards jog (~2 m/s); check dwarf idle clip hitch on outpost reclaim.
- Smoke “generation under 4000 ms” flakes under 3 concurrent heavy jobs (4827 ms vs 2899 ms alone): judge alone.
- Commands are in `AGENTS.md`; character shots: `tools/shot.tscn -- --no-hud --shots style,village,market_town --hour 12 --out <dir>` (hour 0/23 night). Reels: `tools/hero_reel.tscn -- --hero=0..5 --no-video --out=<dir>`, `creature_reel.tscn`, `boss_reel.tscn` if present.

## Rules

- Commit by file name, never `git add -A`; never commit prompt/handoff files (except `voice-booth/` at 6b). No deploy/login, never write `assets/fresh untouched assets/`, never delete `aether/.godot/`.
- Sonnet-medium builders, Haiku tests, no extra Opus agents. Merge to `main` only when every gate passes, push, stop.
- Only Josef judges animation quality. Old saves must load (fixture is proof).
