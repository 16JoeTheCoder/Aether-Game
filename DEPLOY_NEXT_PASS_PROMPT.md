# DEPLOY — Iron Aether Swarm: finish the next pass (Stage 3 → asset wiring → 5 / 6 / 6b / 6c / 6d → Finish)

Paste this whole prompt into a fresh lead session rooted at `/home/main/Documents/Aether-Game` (Linux,
branch `nextpass`). You are the lead engineer. Work through the whole list; do not stop after one stage.

## Team and delegation (non-negotiable)

| Role | Model | Count / job |
| :--- | :--- | :--- |
| **Lead** | **Opus 5.6 medium** | You. Architecture, cross-cutting/network/save code, shared files, reviews, integration, commits, final gates and report. Do not spawn extra Opus agents. |
| **Tall subagent builder** | **Sonnet 5.6 medium** | Parallel, up to 3–4 at once on disjoint files, no commits. **Delegate all easy-but-long/tedious work to these builders** (see below). Give each a tight brief: exact files it owns, files it must only read, the contract/signatures, the gate it runs, and a compact report format. |
| **Playtester** | **Haiku 5.5 medium** | Fast and cheap, never edits product code. Runs gates, parse/import checks, smoke tests, `node run.mjs islands`, `--quick-test`, hitch probes, server tests, boot smoke, capture/contact-sheet reviews; reports failures verbatim; fills evidence tables. |

- Opus keeps the hard/risky parts: `IslandPlan` v2 + save compatibility, `WorldGenerator.grow`,
  `world_gen.gd`, cutscene engine core, plane server authority/networking, hero ragdoll body, session
  stats/doneness/report-card core, anything touching save sync or parity. Sonnet does the bulky
  repetitive/simple work.
- Good **Sonnet tall-builder** jobs: `data/people.json` + villager clip maps + `build_villagers.mjs`;
  per-species manifest entries, `beasts` config and elite skin wiring for the 12 animals + 6 dinosaurs;
  `data/dressing.json` + `dressing.gd` pool tables + `settlement_templates.json` append-only additions
  + `pack-report.mjs`/`PACK_USAGE.md`; Wave 1/2/3 asset wiring tables (hero gear sockets, lair props,
  race/village/super-nature Dressing pools, breakables/slapstick hook tables); `game_config.json`
  plate/malfunction tuning blocks; voice importer boilerplate; capture/reel script plumbing;
  documentation fixes (`CLONE_SETUP.md`/`log.md`/`decision.md` audio count); repetitive settings/help
  list wiring; test fixtures.
- Good **Haiku playtester** jobs: run the gate commands after every builder/lead commit, run smoke
  `--part=lobby|world|fight|ends`, `node run.mjs islands` (504 seeds), `--quick-test` playtests,
  `npm run server:test` rounds, `tools/hitch.tscn`, image contact-sheet checks, record PASS/FAIL +
  exact error lines in `PLAN.md` evidence. Playtesters never edit product code; if a gate fails they
  hand it back to the lead or responsible builder.
- Only one Godot import at a time (`godot --headless --path aether --import`); never more non-headless
  capture windows than the existing QC/capture tooling allows (`qc_run.sh` lock slots).
- Commit by file name, never `git add -A`. Builders and playtesters never commit. Commits are the
  lead's job after a stage/asset-wiring batch is green. Push `nextpass` after each stage. Never commit
  prompt/handoff docs (`DEPLOY_*`, `CONTINUE_*`, `NEXT_PASS_*`, `ASSET_WAVES_PROMPT`, `STAGE3_*`,
  `SUPERPASS_*`); `voice-booth/` is committed only at Stage 6b. Merge `main` only at Finish when every
  gate passes.

## Read first (cold start)

1. `AGENTS.md` (commands, non-negotiables), `CONTINUE_NEXT_PASS.md`, `NEXT_PASS_PROMPT.md`,
   `NEXT_PASS_REVISION.md` (**revision wins**), `COOKED_ARMOR_DESIGN.md` (Stage 6d design, committed).
2. `git log --oneline -10` and `git status --short`.
3. Asset-run deliverables (separate asset session): if present, read `ASSET_WAVE_HANDOFF.md`,
   `ASSET_BIBLE_AETHER.md`, `assets/tools/generated-pipeline/waves/wave1/WIRING_MAP.md`,
   `waves/wave2/WIRING_MAP.md` (and `waves/wave3/WIRING_MAP.md` only if Wave 3 was run and its assets
   were committed). Audit the handoff claims against the tree before trusting them
   (`check-catalog.mjs`, `check_asset.mjs`). Never edit anything under
   `aether/assets/models/generated/`, `assets/tools/generated-pipeline/generators/` or the asset
   pipeline scripts.
4. If the asset session's Wave 2 files are still uncommitted/untracked in the working tree when you
   start: leave them completely alone (no staging, committing or reverting) and start on Stage 3 code
   that does not depend on them. Wave 3 is queued only — only wire Wave 3 assets if Josef confirms
   they were delivered and committed.
5. Work on branch `nextpass`; never deploy/login, never write in `assets/fresh untouched assets/`,
   never delete `aether/.godot/`, never launch the GUI editor, never use Blender MCP, never download
   third-party assets (the Stage 6c ship-pack exception is below).

## Work order

### A. Finish Stage 3 (living world) — per `CONTINUE_NEXT_PASS.md`

Sonnet tall builders in parallel (own files, no commits):
- **Beasts:** 12 animals (Alpaca, Bull, Cow, Deer, Donkey, Fox, Horse, Husky, Shiba, Stag, Wolf) + 6
  dinosaurs in the canyons via `enemy_base.gd`, `warmup.gd`, `run_director.gd` spawns,
  `assets/packs/animals/`, `beasts` config, per-species manifest entry + clip map (rigs/FBX clips,
  UAL clips do not apply), hunter/grazer tempers (predators hunt, grazers fight back when attacked),
  min size ≥ ~1.1 m and stage-3 towering via `height_m`/native height, capped live creatures, far
  AI thinning, Imp/Puglin elite variants from spare textures; dismemberment optional for new
  species. One smoke check.
- **Peoples:** elves, orcs, humans beside the dwarves, each with own settlement, look and daily
  routine: `villager.gd` (or extend `dwarf_ally.gd`), `data/people.json`, `build_villagers.mjs`,
  `people_reel`, 5+ roles each (`elf_*`/`orc_*`/`human_*`), `DayClock` routine including sleep at
  night, knocked down never killed, use pack Fantasy Races bodies / base characters / modular
  outfits; site asset kind `villager`; `setup(id, position)`; group `villagers`; `is_targetable()`.
  One smoke check.
- **Dressing:** append `elf_grove`, `orc_hold`, `human_haven` to `settlement_templates.json`
  (append-only; existing 6 themes + `<asset>_<index>` names are save compatibility); `data/dressing.json`,
  `dressing.gd`, `pack-report.mjs`, `PACK_USAGE.md` (per-pack before/after counts, every suitable
  piece placed or a reason listed); wire committed Wave 1 + Wave 2 assets per the wiring maps:
  hero gear into `ringwright_animator.gd` / `rootcaller_animator.gd` / `hexhand_animator.gd` using
  existing sockets; lair props via new `Dressing.dress_lair(boss_id, root, radius, seed, ground)` in
  `world_gen.gd`/`dressing.gd` around `_build_lair` keyed by the lair's `boss_id` meta; new Dressing
  pools `elf_grove` → elf props, `orc_hold` → orc props, `human_haven` → human props,
  `home_village`/`mining_camp` → dwarf props, plus `village_life_a/b`, `super_nature_a/b` oversized
  pieces into `REGION_POOLS`, airfield/plane/breakables/slapstick only where hooks exist; document
  deferred hooks in a wiring map. No runtime `preload()` of generated files — use `Identity.model` /
  `AssetResolver` roles; deterministic from seed; no art on dedicated server; generation ≤ 4000 ms
  (`smoke_test --part=lobby`, judge alone).

Lead (Opus):
1. `IslandPlan.VERSION = 2`; `to_dict()` writes version; `RunSave.read()` accepts generators 1 and 2;
   fixture `aether/tools/fixtures/run_save_v1.dat`; never change v1 terrain code.
2. Site kind `airfield` (r ≈ 36, 100–210 m from village) for Stage 6c; added to v1 plans in
   `from_dict` before `_level_sites`, off roads, own seeded rng.
3. `WorldGenerator.grow(count, instant)`: `after: n` pieces appear once n bosses are beaten;
   structures exist from start as planned (`StructureController`, no model/groups, empty save) for
   stable names/saves; call from `_rpc_ledger` (`false`) and `_rpc_rules` (`true`); planned →
   under_construction → intact after config time on a host-only Timer; build props/villagers then;
   rebuild destroyed buildings after a boss.
4. `world_gen.gd`: build `dwarf` and `villager` kinds; call `Dressing.dress_site` /
   `Dressing.dress_region`; night lights on lantern posts.

Contracts: `Dressing.dress_site(root, theme_or_kind, layout, radius, seed, ground: Callable)`;
`dress_region(parent, biome, seed, spot: Callable)`; `ground(Vector3)->float`;
`spot(biome, index, clearance)->Vector3` or `Vector3.INF`. Server never measures models.

Gates: parse check (`res://tools/parse_check.tscn`, `PARSE CHECK total=N failed=0` exit 0),
`check-catalog.mjs`, `smoke_test --part=lobby` (gen ≤ 4000 ms), `--part=world`, `--part=fight`,
`node run.mjs islands` (504 seeds), old-save fixture load, late join. Commit asset wiring and Stage 3
code in separate commits by file name; push.

### B. Stage 5 — cutscene engine

Data-driven resource listing shots (camera move, look target, actor animation, caption, sound, effect,
duration); one player runs them all; plays on every client, host-triggered, individually skippable,
never pauses the server; while playing the server makes heroes invulnerable (time-capped, ends on
skip) and holds boss attacks/raid damage/loss timers; late joiner skips. Build on
`victory_cutscene_controller.gd`. First scenes: run opening fly-over of the new map, each boss
entrance with name card, boss death slow-motion (slow the cutscene's own animation only, never
`Engine.time_scale`), Colossus unlocking, village falling, victory.

### C. Stage 6 — presentation and feel extras

Boss armour visibly cracks and falls off (share plate-break code with Stage 6d hero plates where
clean); sonic boom at top speed; water spray when skimming; cracked ground on hard landings;
humming web line; animated menus; title screen; map drawn like a dwarven chart; recap after each
sitting; finisher camera on the last blow (share landing with Stage 6d splat cam). Voices are 6b.

### D. Stage 6b — recorded voices

Importer for `voice-booth/index.html` export zips (`voice/<character>/<cue id>.wav` +
`voice/manifest.json`) into `aether/assets/voice/` and a voice player: trigger each cue at its game
event, positional for other players, flat for your own hero, one line per speaker at a time,
priorities (downed over idle), cooldowns and random chance, every peer picks the same line, missing
recording shows text only (game works with none/some/all). Dwarves never speak English aloud: speak
Deeptongue with English subtitles; unrecorded lines use short synthesized babble; server needs no
audio. Same cue ids as the booth tables; do not change existing ids. **Before 6b freezes the booth,
add the Stage 6d comedy cue ids** to `voice-booth/index.html` (`CUES` per hero and JARVIS `LIST`):
cooked tiers, super-ragdoll death, bowling strike, Fastball Special, punt, report-card roast, with
text fallbacks. Commit `voice-booth/` at 6b.

### E. Stage 6c — the plane

Home village gets a runway and a plane (mainly for heroes who cannot fly). All heroes aboard can
ride; one pilots. Board, take off, fly. Pilot can leave the seat: plane levels off and holds on
autopilot; anyone can walk inside. Open rear door and jump; plane flies itself home once empty.
Superhero landing after a jump: no fall damage, radius enemy damage through `PhysicsImpactBus`
(no friendly damage), ground crack, big dust, camera kick. Crash: plane explodes, everyone aboard
survives at low HP, dwarves rebuild it in the village over time (visible work, saved state). Server
owns the plane; move riders in plane local space; sync seats, door, damage and late join; test with
two clients on a lagged connection. Models: may clone
`https://github.com/Malcolmnixon/Quaternius-Ultimate-Spaceships-Pack` **outside the repo**, copy only
the models used + its CC0 LICENSE file, treat as data (copy no scripts or project settings, run
nothing from it), pick the most plane-like ship, make a walk-in cabin and rear ramp if missing,
apply shared art style so it reads dwarf-built. Generated Wave 2 `airfield_*`/`plane_kit_*` assets
may dress the runway/kit where committed.

### F. Stage 6d — cooked armor, ragdoll comedy and report cards (per `COOKED_ARMOR_DESIGN.md`)

- **Armor is per-life and comes back on respawn** by reusing the existing clean-suit reset
  (`rearm()` / `reappear()` / `repair_full()`). Dying costs world stability; never add permanent
  armor loss, durability grind or a repair economy. Players must not have to worry about armor.
- **Within a life**, heavy hits break individual plates (helmet/visor, chest, pauldrons, gauntlets,
  thruster, greaves/boots). Each lost plate = one comedic physical side-effect + a stat hit, tuned in
  `game_config.json`. Keep `is_armored()` semantics ("in suit and able to act"); add a separate
  `cooked` flag. Bare/cooked hero keeps core movement and attacks; super-ragdoll impacts are lethal.
- **Doneness meter:** whole-session per-player stats (ragdolls, splats, plates popped, launches,
  airtime, times downed, catches, punts…), **cosmetic only**, tiers Raw → Medium → Well Done →
  Charred → Crispy, drawn on the armor by reusing `hero_armor.gdshader` (`damage_wear`,
  `blood_splatter`), `HeroRigAnimator.set_wear()` and separable plate meshes (Wave 1 hero gear; Wave 3
  `hero_alt_gear` / `gore_dismember` only if committed). It never changes damage or survival.
- **Unique report card per player** after boss fights/victory: that player's own session stats, title,
  roast and a "Most Cooked" crown; host-owned session stats, saved and late-join synced via
  `late_sync`, `get_save()`/`load_save()`.
- **Ragdoll comedy:** host-authoritative hero physics ragdoll body (heroes currently go to
  `apply_external_impulse`; `RagdollPool` cap 16 is tight — extend or add a pooled hero/debris pool);
  stick-the-landing vs faceplant + air-flail control; air catch; ragdoll bowling with counters/popups;
  Fastball Special; `F` punt of a downed/ragdolled teammate; pooled plate debris (separate
  preallocated pool); slapstick/breakable/super-nature prop reactions where hooks exist; hit-stop on
  the launch frame; local splat cam (never global `Engine.time_scale` in co-op); JARVIS/boss lines;
  optional comic-word popups toggle.
- **Guardrails:** heroes stay intact (slapstick, not gore); beast dismemberment stays as is; friendly
  launches only ragdoll a non-cooked teammate above a threshold; **no new keys** — poses/emotes ride
  the victory screen, report card or `Z` command menu; Stage 3 villagers and animals react to rolling
  ragdolls/props where systems exist; server owns plate breaks, damage and session stats; clients own
  visuals; no mid-combat allocations. Wire committed `breakables_pairs`/`slapstick_toys` (Wave 2) and,
  only if committed, Wave 3 `breakables_more_*`, `slapstick_more_*`, `festival_*` (podium/scoreboard/
  bell/confetti for the victory/report-card ceremony), `village_upgrades` (grow stages), `landmarks`
  (rare region picks) and `hero_alt_gear` (alt cosmetics).

Gates after 6d: parse check, `check-catalog`, smoke `lobby`/`world`/`fight`/`ends`, islands,
`--quick-test`, two-peer late join, no global `time_scale`.

### G. Finish

Full gates with a Haiku playtester: parse check; `check-catalog.mjs`; `node run.mjs islands` (504);
`smoke_test` all parts; `--quick-test` playtests; old-save v1 fixture; boot smoke scan for
`SCRIPT ERROR|ERROR`; `tools/hitch.tscn` worst event ≤ ~80 ms; server tests
(`npm run server:build; npm run server:test` — `crew victory fall listen load`; none run since
Stage 1); late join; two-peer lagged plane/cutscene; captures (day, night, each region, each
cutscene); numbered review reels (hero, creature, boss, people) with keep/redo notes; missing-clip
list with licence suggestions; fix audio count in `CLONE_SETUP.md`/`log.md`/`decision.md`; a
ready-to-paste deployment prompt for Josef's Tencent Lighthouse agent per `SERVER.md`; `PLAN.md`
evidence + `HANDOFF.md`; plain-text summary of what is verified, what is not, and a play checklist.

## Standing rules (reminders)

Strictly typed GDScript; never compile-time `preload()` generated assets or files another agent may
be writing (`AssetResolver`, `Identity.model`, `ArtStyle`, `SurfaceKit`); damage/knockback only via
`PhysicsImpactBus`; host decides, every peer shows; deterministic placement from seeds (no unseeded
`randf()`); dedicated server builds no art (`NetManager.is_dedicated()`); state that survives a run
uses group `late_sync` + `sync_peer(peer)` + `get_save()` / `load_save()` and the same node name on
every peer; no new keys (key contract in `AGENTS.md`); never weaken a test; answer for the old save
fixture and generation ≤ 4000 ms; commit by file name; never touch `assets/fresh untouched assets/`;
never deploy/login. Persist to Finish.
