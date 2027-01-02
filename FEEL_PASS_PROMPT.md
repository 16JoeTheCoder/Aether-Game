# Feel Pass — "MUCK but superpowers"

**This file is a handoff prompt. It is untracked and must never be committed.** `JOSEF-PLAYTEST-NOTE.md` is the
source of truth for the direction; it is also untracked and must not be committed. If Josef changes a call, his
word wins over this file.

**Direction:** fun game, not a spreadsheet. Low brain power, high physical impact, readable chaos.
**"Helplessness that scales"**: more players = everyone progressively weaker, bosses stay threatening,
everyone still gets their moments. Restraint over clutter. Only Josef judges feel, animation, looks and sound;
automated gates must stay green but passing gates is not the goal. Verify by actually playing
(`npm run dev` / sandbox mode) as well as running tools.

**Read all three ADDENDA at the bottom as part of this prompt.** They expand the pass (one unified feel, all
six heroes converted, all previously left-open items closed, world/home/airfield/plane/map rework, and the
start/save/UI/hero-card polish review) and override this text where they conflict.

---

## 0. Team and roles (this pass)

| Role | Model | Job |
| :--- | :--- | :--- |
| **Lead / main** | **Neon 4 High** | All hard code: shared input contract, `HeroCombat` base, Petrel/Tempest/Skein mechanics, camera feel, respawn-bug root cause, co-op scaling logic, integration, audit of every sub-agent diff, commits, final gates. Finishes anything a sub-agent left below bar. |
| **Workers** | **DeepSeek V4.1 Flash 1214 High** via T3 Code | Menial and isolated work, 3D modeling / animation assets, UI construction, data/config entries, docs, test tooling, verification runs. **No fixed cap — run as many concurrent workers as independent owned-file slices** (both `opencode-go/deepseek-v4.1-flash` and `vercel/deepseek/deepseek-v4.1-flash-1214`, `variant: high`). Every worker self-verifies before hand-back. |

**Start state:** checkout `nextpass` @ `1fbdf60` (3 Wave 3 asset commits ahead of `main` @ `49fa5b2`).
Create branch `feelpass` from `nextpass` (or fast-forward `main` to `nextpass` first, then branch). Read
`AGENTS.md` (non-negotiables, commands, rules), `JOSEF-PLAYTEST-NOTE.md`, `HANDOFF.md`, `decision.md`,
`log.md`, `build/review/NOTES.md` (stills-only notes; weak spots there are known and not all in scope).

### Sub-agent contract (non-negotiable)

Every sub-agent brief the lead hands out must contain:
1. **Exact files owned** (create/edit only these; nothing else). No commits.
2. **Acceptance criteria** written as observable facts, tied to Josef's note.
3. **Self-verification commands** the worker must run before returning:
   - `godot --headless --path aether res://tools/parse_check.tscn` (or a narrower check when the task has no
     scene to sweep) — must print `failed=0`, exit 0.
   - The relevant gate/tool for its area: `smoke_test.tscn --part=<lobby|world|fight|saves|plane|ends>`,
     `survival_sim.tscn`, `ship`/`ui_reel`/`shot`/`hero_reel`/`viewer` renders, or a dedicated test script it
     adds under `aether/tools/`.
   - Run Godot with its own throwaway `XDG_DATA_HOME` / `APPDATA` temp folder so it never touches the shared
     `user://` profile or saves.
   - **Imports:** never run `--import` inside a worker lane; the lead runs it serialized (system/project import lock). If no new asset was added, do not run `--import`.
   - **Renders/QC/reels:** go through the machine-wide `gdq` queue (`gdq --path aether ...` or `qc_run.sh`/`qc_batch.sh`; it adds `--disable-vsync`/`--max-fps 60` and runs as many jobs as the GPU/RAM/CPU can take). Start independent renders together — no slot waiting, no "one window at a time"; `VIP=1 gdq` only for timing runs.
4. **Return format:** files changed, one-line what/why each, exact commands run + result lines, known risks,
   anything the lead must wire. If its own checks are red, it fixes them before returning; if blocked, it
   returns early with the blocker instead of half-built code.
5. **Style:** minimal diffs, no speculative refactors, no dead code, strictly typed GDScript, tuning in
   `aether/data/game_config.json`, respect the 65-joint rig, `PhysicsImpactBus` damage rule, native `Trail3D`,
   no Blender, no global `Engine.time_scale`, server has no art.

The lead audits every returned diff, runs the combined gates, and either fixes small issues itself or sends a
tight follow-up. Keep as many workers live as there are independent file slices (no fixed cap); a worker is done when its evidence is attached.

---

## 1. Locked decisions (defaults; Josef can override)

- **Key contract (first three heroes — Petrel, Tempest, Skein):**
  - Movement unchanged: `WASD`, `Space` (context: jump / takeoff / dive-land / sky-leap / wall-kick / swing
    trigger), `Ctrl`, `Shift`, `Alt`.
  - **`1` and `2` only** (also `LMB` = 1, `RMB` = 2): two context-sensitive attacks — one damage/precision,
    one AOE/control. No `3`, no separate weapon-slot model.
    - **Petrel:** 1 = Repulsor (precision/ranged), 2 = missiles / gravity AOE. X = Unibeam ultimate.
      Double-tap Space in flight = thruster cut → superhero landing.
    - **Tempest:** 1 = heavy hammer drive (clean forward push, no flourish), 2 = lightning / ground-breaker
      AOE. X = storm ultimate. Unique flight animation (hammer-forward, upright storm-god — not Iron Man's
      pose).
    - **Skein:** 1 = Web Line (traversal + control: swing/zip/pull/bind, contextual), 2 = Web Strike
      (speed-scaled damage, web shots/slam). X = blitz ultimate. Real pendulum swinging is core movement.
  - **`X` = ultimate only**, tap, with a clear on-screen + audio "ready" alert. No hold-assemble on X.
  - **`Q`, `E`, `R` removed from normal play** — iconic moves are folded into 1/2/X, movement, or automatic.
  - **`Z` command menu cut from the core loop** — no prompts, no input. Build/sky-drop/barrage/recall/fence/
    prism/squad ping move to the pause / locker menu (or drop if not needed); ping may stay on middle-mouse/map.
  - **`F` and `M` stay** as they are. Heroes 4–6 are converted to the same contract in the addendum — no
    legacy Q/E/R/Z/3 compatibility path survives this pass.
  - Update everything that teaches or asserts keys: `project.godot`, `HeroCombat`, per-hero scripts,
    `hud_root.gd` (`KEYS`/`CONTRACTS`), lobby/locker copy, `voice_player.gd` triggers, `AGENTS.md` rule 10,
    `smoke_test.gd` key checks.
- **Sandbox:** a real launchable mode — `npm run sandbox` / `--sandbox` plus a button on the start screen.
  Flat arena, terrain attacks still work (ground slams, craters, rock lift, shockwaves), instant hero switching
  (first three, all six if cheap), Mark level set + auto-level toggle, spawn small enemy / pack / boss
  (including Colossus), clear all, reset position, health/difficulty knob. No saves, no clock, no stability
  drain. Normal world untouched; `--test-world` stays as the dev harness.
- **Saves:** single-player uses **10 local save slots** in `user://` (name, hero, timestamp; save / load /
  overwrite / delete) reachable from lobby and pause menu. Host/co-op `run_save` stays as it is. Old saves
  must still load.
- **Pause:** `Esc` pauses the game in singleplayer only (clock, world sim, enemies, bosses, stability frozen)
  with resume / save / load / quit-to-lobby. Never pauses a co-op or dedicated-server run.
- **Tuning numbers** (enemy counts/HP, small-enemy damage, co-op curve, effect gating) are starting points
  verified in the sandbox — the lead tunes by playing; only Josef judges the final feel.

---

## 2. Stages (in Josef's priority order)

### Stage 0 — Respawn / load-in fall-through (bug). Owner: Neon.
- Hero falls through the map on respawn or load-in. Fix: landing on valid terrain / guaranteed safe spawn,
  collision and physics interpolation settled before control starts. Covers normal spawn, respawn, sandbox
  hero switch, late join / co-op enter.
- Likely surfaces: `MortalRespawn._finish_respawn`, `RunDirector.get_nearest_respawn_point` +
  `register_respawn_point`, `NetManager._rpc_enter` / `_spawn_hero`, `PetrelHero.reappear` / `recall_to`,
  `WorldGenerator.get_spawn_points`.
- Add a regression tool/smoke check. Workers can supply test tooling + evidence.

### Stage 1 — Sandbox mode. Owner: Neon (arena world, mode wiring, hero switch/level/target APIs) + one worker (control panel UI + test/tool run).
- Flat-plane arena with its own ground height source and collision so terrain attacks work; clean, uncluttered.
- On-demand targets: 1 small enemy, a pack, a boss/Colossus; clear all; reset position; optional difficulty/
  health knob. Instant hero switching without restart or losing position. Level control: set Mark, auto-level
  toggle.
- Workers may own the panel UI, labels/copy, and the verification run (`ui_reel`/`shot` capture + smoke).

### Stage 2 — First three heroes + simplified contract. Owner: Neon for all mechanics.
- **Lead first:** shared contract in `project.godot`, `HeroCombat` base (1/2/LMB/RMB mapping, X readiness
  signal, removing Q/E/R/Z reads from normal play), hero-aware flight hook in `HeroRigAnimator` so Tempest can
  own his own flight clips/poses.
- **Petrel:** double-tap Space while flying cuts thrusters → dramatic dive into a **superhero landing**
  (three-point crouch, dust/shockwave, camera punch, impact AOE, flight off, no fall damage), low or high,
  flat or terrain; 1 = Repulsor, 2 = missiles/gravity AOE.
- **Tempest:** hammer drives forward cleanly (remove the flourish/wind-up that reads wrong); **unique flight
  animation** (not the shared superhero flight pose); 1 = heavy hammer, 2 = lightning/ground AOE.
- **Skein:** real pendulum swinging as core movement (fluid anchors, momentum, release, re-anchor); web serves
  traversal and combat contextually; 1 = Web Line, 2 = Web Strike so neither is dead and swinging competes
  with flying/running. Files: `skein_hero.gd`, `skein_combat.gd`, `skein_animator.gd`.
- **Workers:** modeling/animation assets (flight pose/clip data if needed), HUD/copy/locker hint updates,
  smoke-test updates, capture reels (`hero_reel` etc.) for Neon and Josef.

### Stage 3 — Enemies, crowd size, co-op scaling. Owner: Neon (logic) + worker (config/tuning entries, bot runs).
- Fewer concurrent enemies: cut spawn counts/caps/raid sizes to roughly a third; each remaining enemy tougher
  and with more presence/HP; small enemies deal much less damage; fewer overlapping telegraphs, clearer
  separation/readability.
- Rework `match.player_scaling`: no more `mob_density` growth with party size. Starting shape: density flat/
  down, squad output down with players, boss HP up, slight damage-taken pressure. Everyone keeps openings
  (stagger windows, revives, heroic plays). Verify 1P / 2P / 3P+ in sandbox and with bots.
- Surfaces: `run_director.gd`, `enemy_base.gd`, `game_config.json`, boss kits/brains where needed.

### Stage 4 — Ragdoll, dismemberment, effects variety. Owner: Neon (gating rules in `PhysicsImpactBus` /
hit tags) + worker (config entries + reel/test evidence).
- Keep the full library (ragdolls, dismemberment, gibs, splatters, impacts) but vary the trigger: routine
  small hits restrained (flash/sparks/flinch); launches, boss slams, finishers, executions, huge hits still go
  full spectacle. Per-enemy cooldowns so one hit does not max everything. Tune `physics_and_gore` / `hit_tags`
  and the pools without raising allocation cost in combat (`RagdollPool` 16 / `DismemberPool` 32 budgets).

### Stage 5 — HUD strip-down + camera smoothness. Owner: worker (HUD; with Neon audit) + Neon (camera).
- **HUD:** remove the run timer entirely; keep health, stamina, map, world stability, aether count, plus the
  ultimate-ready alert. No key-hint clutter, no ability bar, no extra numbers. Update
  `hud_root.gd` / `visor_overlay.gd`, lockers/lobby copy, smoke expectations. `Esc` menu stays for pause.
- **Camera:** smooth/damped follow ground and flight, no snapping/jitter on takeoff, landing, boosts, hits;
  gentle flight banking and speed-based pull-back; hero clearly framed, aim reliable. `hero_camera.gd`.

### Stage 6 — Lobby + real loading screen. Owner: worker(s) under Neon integration.
- Replace the cheap start screen with a Fortnite/CoD-style lobby: heroes visible in-scene with cool idle/
  waiting animations, Smash-Bros-style hero selection cards showing each hero's abilities at a glance
  (first three prioritized), pick hero → play spawns you in with minimal friction. Build on
  `lobby_controller.gd` bays/stands and `title_screen.gd`.
- Real loading screen: never blank during run entry/world generation — hero showcase/art, tips, progress.
  Verify with captures (`ui_reel`, `shot`).

### Stage 7 — Singleplayer pause + 10 local saves. Owner: Neon (pause + save core + net authority) + worker (slot browser UI + tests).
- `Esc` pauses singleplayer (frozen clock, sim, enemies, bosses, stability) with pause menu; co-op/server
  untouched. 10 local slots in `user://` (name, hero, timestamp; save/load/overwrite/delete), independent of
  host `run_save`; restores full run deterministically; old-save compatibility kept.

---

## 3. Gates and finish

- Keep green throughout: `npm run check` (parse, survival_sim, smoke parts `lobby world fight saves plane
  ends`), `node run.mjs islands`, server build + `server_test.mjs` (crew, victory, fall, listen, load, comedy,
  `quick`), `tools/hitch.tscn` worst event under ~80 ms.
- Save compatibility: old fixture save (`aether/tools/fixtures/run_save_v1.dat`) must still load.
- Commit by file name only (`git add <files>`), never `git add -A`, never stage/revert prompt/note files or
  the other session's work. Commit per stage with clear messages. Update `log.md`, `decision.md`,
  `HANDOFF.md`, `PLAN.md`, `AGENTS.md` (key contract) as you go; do not commit `FEEL_PASS_PROMPT.md` or
  `JOSEF-PLAYTEST-NOTE.md`.
- Finish with: gate table, what only Josef can judge (feel, camera, hero animations, lobby feel), captures for
  the first three heroes in the sandbox, and stop for Josef's hands-on playtest. If he asks for changes, fix
  those before merging anything else.

---

# ADDENDUM — same pass, expanded scope (overrides above where they conflict)

Josef's follow-up: **one unified feel across the whole game**, permission to **author new effects/assets**
(the token budget is open for it), **close every previously left-open item**, and **give the next three
heroes (Ringwright, Rootcaller, Hexhand) the same treatment** as the first three. No compatibility path,
no "later pass" holds. Same team rules: hard code/design/audit by Neon 4 High, menial/isolated/3D/UI/data/
verification by as many concurrent DeepSeek V4.1 Flash workers as independent slices justify (no fixed cap; both models), self-verified before hand-back.

## A. One unified feel (Neon owns the spec; workers build assets to it)

- Write and implement **one feel spec** — data-driven (in `aether/data/game_config.json` or a new
  `aether/data/feel.json`) and owned by shared code (`HitFeel`, `Fx`, `VfxManager`, `AudioMixer`,
  `PhysicsImpactBus`, `HeroCamera`): gravity tiers (light / medium / heavy / titan / finisher) each with
  consistent hit-stop (attacker + target only, never global `Engine.time_scale`), camera kick, flash, surface
  sparks/debris, impulse, hit-react length, layered SFX, VFX timing, telegraph minimums.
- **Every** hero (all six), every enemy, every boss, every prop slapstick moment uses the same grammar:
  same timing language, same weight tiers, same colour/read rules. Variety comes from each hero's
  **identity** (unique animation pose, VFX shape/colour, SFX, rhythm) inside that one grammar — never from
  different rules per hero.
- **Author more effects freely — budget is open.** New procedural VFX/shaders/SFX synth layers, new pose-bank
  clips, new generated assets (use the generated-assets pipeline + its QC queue if 3D props/models are needed:
  e.g. trophy helmet, mud/shallow-water patches, kick/attack props). No downloads of unlicensed stuff; follow
  `ART_STYLE.md`/generator rules; everything pooled/zero-alloc in combat, registered in `warmup.gd`, no
  hitch above ~80 ms. 3D modeling/animation authoring is worker work; the feel design is Neon's.
- Log the feel spec in `decision.md` so later passes cannot drift from it.

## B. Heroes 4–6 get the same treatment (Ringwright, Rootcaller, Hexhand)

Converted to the same **`1` / `2` + `X`** contract, no Q/E/R/Z/3, same movement key set, same game feel:

- **Ringwright:** 1 = Ring Volley (ranged precision), 2 = Ring Saw / Ring Cage (AOE/control, returning saw),
  X = Grand Ring Barrage. Blink/guard folded into movement/contextual auto. Fix `ring_cage` pose (unreadable).
- **Rootcaller:** 1 = rock lift/hurl + stone sweep (damage), 2 = root snare / thorn burst (AOE/control),
  X = Titan Rootquake. Earth launch rides movement/jump or contextual; rock wall folds into context.
  Fix missing **hover_idle / flight_cruise / flight_boost** poses and make casting poses distinct
  (rootquake / earth_launch / aerial_exec_grab / slam_dive currently look like one crouch).
- **Hexhand:** 1 = talisman card throw (charged, ranged), 2 = staff melee / explosive strike, X = Wild-Card
  Storm. Mines/vault folded contextually. Fix staff passing through the body (`swing_a` frame 4, `knockdown`
  frame 4), purple cloth clipping through torso (`web_shot`).
- **All six heroes** now: no legacy input path; update `project.godot`, `HeroCombat` and all six hero/combat
  scripts, `AGENTS.md` rule 10, `hud_root.gd` KEYS/CONTRACTS + lockers, lobby cards (abilities for all six),
  sandbox hero switch (all six), `voice_player.gd` triggers, `bot.gd`, `smoke_test.gd` key/ability checks.
  Make sure each hero still has distinct identity in look/sound/rhythm, not just renamed copies.

## C. Close every previously left-open item

**Animation / pose fixes (author new clips where the library has none — no downloads):**
- A real **kick** clip for the punt (all heroes) — the slide stand-in is gone.
- **Stronger hit reactions** (l/r/back) for all heroes (currently near-idle), plus visible flinch/knockback
  variety on enemies and villagers.
- Missing clips from prior lists where the new move kits touch them: carry + being carried, long-fall arms/
  legs flail, slip onto back, one-foot hop, two-handed overhead raise, shoulder charge, two-palm blast,
  heave from ground, catch, wing attack, heavy titan walk, standing stagger, quick get-up, tail swipe, rope
  pull, card flick, staff strikes/vault, air flip, slope pose.
- Tempest: hammer passing through torso in `swing_b`/`swing_heavy`; differentiate `call_strike`/`call_storm`/
  `call_bolt`/`aerial_exec_grab`; `body_check` contact pose; unique flight pose (hammer-forward, upright).
- Skein: `knockdown` standing frames; `swing_release`/`leap_launch` same crouch.
- Ringwright `ring_cage`; Rootcaller hover/flight + casting; Hexhand staff/cloth fixes.
- Creature/boss reels: **Leech** slab clipping through body in attack/hit frames; **dinosaur deaths** —
  Apatosaurus neck shooting vertical through ground, Stegosaurus attack stretch + upright death,
  Triceratops/Velociraptor flips, Parasaurolophus dipping below floor, T-rex recheck (read fine in stills);
  alpaca attack lunge; flattened/sunk death rows on grazers (bull/cow/deer/donkey/horse/fox/stag) where cheap.
  (Sentinel/riftling_b hovering shields, Dino Tyrant flash and T-rex fall were judged false alarms — leave
  them.)
- Humanoid titan **stagger drops them flat to the floor** — replace with a proper upright stagger/kneel.
- Guards jogging ~2 m/s — fix patrol speed to match their gait; dwarf idle clip hitch on outpost reclaim.

**Remote sync / co-op parity:**
- Add missing `broadcast_anim` for every attack that lacks it (Petrel flare/parry, micro-missiles, tractor
  grab/hurl; Tempest thunderclap/weapon recall; and every new 1/2/X move on all six). Every peer must see
  every move.

**Look / scene fixes:**
- Night windows too white (`world_body.gdshaderinc`) — fix.
- Lobby name labels overlap each other/walls, "WALL OF SHARE" copy wrong — fixed by the lobby rework.
- Cutscene `boss_entrance` subtitle sits on top of the boss figure — reposition.
- Optional cheap wins if budget allows: helmet on the trophy wall, mud + shallow-water patches (author a
  fitting asset now that new assets are authorised).

**Tooling / docs cleanup:**
- `cutscene_reel` silently ignores `--out=` — fix tool.
- Smoke "world generation under 4000 ms" flake under concurrent load — make the check robust (retry or
  isolate) so parallel workers/tests don't false-fail.
- `CONTINUE_NEXT_PASS.md` is stale (still says Stage 3 not written) — update or archive from the doc map.
- `README.md` doc map refresh; `ASSET_BIBLE_AND_HANDOFF.md` still says Wave 3 is "not yet wired / next pass"
  — verify Wave 3 wiring in `1fbdf60` is complete (all families placed/dressed) and correct the stale text.
- Update `AGENTS.md` rule 10 (new six-hero contract), `log.md`, `decision.md`, `HANDOFF.md`, `PLAN.md`;
  refresh `DEPLOY_SERVER_PROMPT.md` if any server-visible code changed. Never commit this file or
  `JOSEF-PLAYTEST-NOTE.md`.
- Regenerate review reels/captures for Josef into `build/review/` (all six heroes, creatures + bosses,
  day/night captures, lobby, sandbox, cutscenes) so he can judge the redo items by eye.
- Re-run every gate after all six heroes are converted (parse, smoke parts, islands, server bot tests,
  hitch, old fixture save, late join, two-client animation parity).

---

# ADDENDUM 2 — World, home, airfield, plane, map + how the lead's work lands

Josef's second follow-up: push further; make sure the lead's (Neon's) work actually ships instead of being
wasted; give active bosses a clear visual; clear the sky of stray beacons and keep **one red beacon for the
active boss**; make the **map cohesive so everything can be found**; **villages are too small and too few
dwarves**; the **airfield doesn't look like an airfield** and must sit **right in front of home**; **drop the
starter base/compound — live in the village with small repair tools**; **make the plane handle like a plane**.
This overrides the earlier text where it conflicts.

## 0. Making the lead's work land (process rules)

The pass fails if the lead burns its budget on toy plans or re-verifying sub-agent noise. Enforce:

1. **Foundations first, in small committed pieces.** Lead commits the locked contracts before delegating:
   input contract (`1/2/X`), the feel spec data + helpers, sandbox API, and this addendum's world data
   keys. Every stage lands as a playable, committed slice — never a big-bang merge at the end.
2. **Tests-first for every change the lead makes.** Lead writes the failing assertion/tool step (smoke,
   `respawn_check`, sandbox script, headless feel audit printing hit-stop/camera-kick/damage numbers), then
   implements until green. That is the proof the work exists; prose is not.
3. **The sandbox is the lead's workbench.** Every mechanic is wired into sandbox the moment it exists so the
   lead can exercise it (scripted + manual) and tune numbers before moving on. Cheap instrumentation in the
   sandbox: damage numbers toggle, ability hit/DPS counter, training dummy that respawns.
4. **Workers return evidence only.** Diffs + exact command results + risk lines. Lead reads the diff, not
   the worker's transcript. Anything not green goes back to the worker with the failing command output.
5. **Sub-agents are for volume, lead is for the hard 20%.** Data tables, UI panels, docs, tests, captures,
   3D/animation authoring and verification runs are delegated; contracts, shared systems, hero mechanics,
   performance-sensitive code and integration stay with the lead.
6. **Definition of done per stage:** committed on `feelpass`, gates green, exercised in sandbox (capture or
   tool evidence), `decision.md`/`log.md` updated one line. No stage is "mostly done" without a commit.
7. **Protect the lead's context.** Summaries over logs; one worker per file group; no fixed concurrency cap — fan out
   as many as independent slices justify; stop launching once the queue is empty; re-audit before adding scope. If the lead is fixing worker code, the
   brief or the self-verification was bad — fix the brief next time, don't absorb the mess.
8. **Time-box gold-plating.** Ship the unified feel, then the world rework, then polish; collect Josef's
   playtest notes and turn them around in a short follow-up commit rather than endlessly polishing blind.

## D. World: sky, active boss beacon, map

**One beacon rule.** The sky stays clear. Remove the stray sky clutter:
- the 4 `_build_hazards` skyline beacon monoliths and their 420 m light columns (`world_gen.gd`), or reduce
  them to ground-level ruins with no sky column;
- the 700 m tall per-player ping pillars (`ping_board.gd`) — pings stay on the map/compass (ground ring at
  most), not as sky beams; the `waypoint_light_pillar` prop no longer shoots a beam skyward;
- any other constant vertical light columns (power cores, flares) unless tied to a single live event.

**Active boss visual — exactly one red beacon.**
- When a boss is awake (including marching), one strong red vertical beacon sits at the boss's world position
  (readable from across the island, unmissable, uncluttered). It follows a marching boss; it goes out when
  the boss is beaten, retreats home asleep, or despawns. Only one boss beacon is shown at a time (the nearest/
  most urgent if two are ever awake).
- Active boss also gets an unmistakable presence: existing halo/rim + red nameplate when close, and a red
  compass/edge marker so you can always find it; entering/awakening plays its entrance cue.
- Sleeping lairs get no beacon (just the lair on the map once discovered).

**Cohesive world map (`world_map_overlay.gd`) — "I need to know where everything is".**
- One clear parchment chart with a consistent legend and icon set for: **Home village**, the 3 settlements
  (elf/orc/human), the 3 outposts (held/lost), the **airfield** (runway icon), **all 8 lairs** with state
  (undiscovered `?`, sealed, awake, marching, beaten), the **active boss** as the same red marker as the
  world beacon, the plane's location, points of interest/landmarks, roads (on zoom), crew arrows/colors,
  pings. Everything discoverable is findable without hovering blindly; labels don't overlap; zoom levels
  keep it readable.
- Same colour language everywhere: red = active boss/threat, hero colours = crew, warm gold/amber = home and
  friendly, teal/cyan = aether/objectives. HUD compass mirrors the red boss marker and waypoints.

## E. Home is the village (no starter base/compound)

- **Remove the walled starter compound** (`LobbyController` hull, walls, dome, plaza, launch ring geometry,
  floating wall-of-shame hologram). The crew lives in the **home village** on the island from the start:
  spawn/respawn at the village square, armory locker as a dwarf smithy/wardrobe, launch/deploy from the
  village (bell/notice board), emergency protocols from the village heart, siege/defense target is the
  village (its beacon/bell), not a separate CompoundCore. Keep the underlying logic that still serves the run
  (hero pick/lobby, launch flow, locker, wall of shame as a village board, build manager, protocol triggers,
  sandbox hide toggle), but rebuilt to fit a living village instead of a sci-fi base.
- **Small tools to repair ourselves:** village workbench + anvil/forge stations (hold `F`) where you repair
  your own suit/armor plates and clean up — a home ritual, no armor economy (per-life reset rule still holds;
  bench just saves a respawn trip; cosmetic doneness tally unchanged). Maybe also a field-repair tool that
  fixes structures in the village. No new permanent buffs.
- Home village layout rework: open, lived-in, no compound walls; buildings/props arranged around a square
  with the airfield right in front (below).
- Old saves must still load (`IslandPlan.VERSION` bump with old generators kept, fixture save v1 + current
  version pass).

## F. Villages bigger, more dwarves and life

- **Scale up villages** — especially the home village — larger footprint, more structures, clearer
  districts (square/smithy/market/quarters/festival yard), more dressing; bump the island's home flat radius
  and the settlement templates (`settlement_templates.json`), keeping the island rules valid across all 504
  seeds (`node run.mjs islands`) and the village never overlapping the airfield.
- **More dwarves around**: multiply the home-village dwarf population (no longer 6) with real routines
  (mining, smithing, hauling, drinking, chatting, patrolling, cheering, repairing); add wandering dwarves /
  small groups on the roads and around the airfield, outposts and village edges; allied dwarves react to
  raids, boss falls and launches. Raise settlement people counts too so villages feel inhabited day and
  night. Keep them cheap (shared meshes, LOD, capped AI far away, no hitch).
- Use the already-wired Wave 3 `village_upgrades`, `festival_*` props and `village_life` assets to make
  growth after each boss visibly transform the village.

## G. Airfield: looks like an airfield, right in front of home

- **Placement:** airfield directly in front of the home village (on the village's main gate/front axis,
  connected road/taxiway), not 100–210 m away. Reserve the strip as flat graded ground; bump
  `IslandPlan.VERSION` with old generator paths kept for saves; verify all 504 seeds.
- **Looks like an airfield:** long paved/unpaved runway with threshold markings, centre dashes, numbers and
  edge lights; apron/taxiway; open-front hangar with the plane parked inside or on the apron; control tower
  with lit cab; windsock; fuel drums/bowser; tool cart, maintenance crane, crates, workbench; a couple of
  dwarf ground crew at work; landing approach clear of obstacles. Make the runway long enough that
  takeoff/landing feels right with the new flight model.

## H. Plane handles like a plane

- Rework `dwarf_plane.gd` / pilot input + HUD into a light, readable flight model: throttle up/down that
  holds speed, drag/glide when throttled back, **bank-to-turn** with A/D (coordinated roll + yaw, not flat
  arcade turn), pitch/climb (W/S or stick, pitch tied to lift; no arbitrary hover), **stall** below lift
  speed (nose drops, warning), takeoff run + rotation speed, ground steering/braking, proper flare/landing
  (gentle touchdown ok, fast/sideways impact crashes), wind/engine sound linked to speed/throttle, prop spin,
  camera FOV/speed feel, simple instrument readout (speed / altitude / throttle). Keep it simple enough for
  jump-in fun, keep the pilot-seat exit autopilot, rear-door jump, crash, rebuild, and host authority /
  late-join sync. Update plane tests / `plane_reel`.

## I. Further brainstorm — wasted potential worth grabbing if the budget allows

- **Sandbox as a tuning lab:** respawning training dummies (ground + flying) with DPS/hit counters and a
  damage-number toggle, cooldown reset, time-of-day/sky switch, enemy AI on/off, difficulty knob — makes
  hero tuning fast and measurable for Josef.
- **Verticality & traversal playground:** rock spires/arches/cliff edges near the village and airfield for
  Skein's swinging, updraft/wind columns for Petrel, jumpable ridges — hero movement gets to show off.
- **World life:** roaming dwarf patrols, beast herds migrating, birds/ambient life, festival days in the
  village, more settlement activity; each biome has a landmark visible from afar (Wave 3 landmarks).
- **Readable threat:** health bars/telegraph rings only for elites and bosses; small mobs quiet; raid and
  boss-x directions on the compass; consistent red = danger language.
- **Ritual & impact:** landing craters/dust, boss entrance camera + name card already exist — tie the red
  beacon and compass marker into awakening; trophy wall in the village grows.
- **Progression visibility:** Mark tier visible on armor, village growth tied to bosses, repair bench as
  home ritual.
- **Keep it honest:** no downloads, all new assets self-authored/generated through the repo pipeline,
  pooled + warmup-registered, gates green, capture reels refreshed for Josef.

---

# ADDENDUM 3 — Start flow, saves, hero cards/icons/stats + full review sweep

Josef's third follow-up: the start menu must not only say "continue session" every time — there must be a
clear **New Session / Continue / Load-saves** flow with a real slot browser; player count and **which heroes
are in use** must be visible alongside it; sprinkle **icons, stats and polish** across the heroes and
everything; and sweep the whole project for what was missed. Overrides above where it conflicts.

## J. Title, start menu and save-slot flow (no more auto "continue" ambush)

Today the captain gets a forced modal ("A saved run is waiting" / Continue / Start a new run / Not now) and
there is one fixed host save. Replace with a real front end:

- **Title / main menu** (the live title screen over the village/airfield, not the compound): **Continue**
  (only if a save exists; names the save: hero, party size, time, bosses), **New Run**, **Load Game**
  (opens the save browser), **Sandbox**, **Host / Join**, **Settings**, **Quit**. No modal ambush at boot;
  the player chooses.
- **Save browser:** the 10 local singleplayer slots as rich cards — slot name, **hero portrait(s) + party
  size and exactly which heroes are in use**, bosses beaten, elapsed time, stability, timestamp,
  Mark/level, where you are. Actions: load / save here / overwrite / delete (confirm) / rename optional.
  Empty slots clearly "New save in slot N". Continue resumes the most recent slot.
- **Co-op/host save** stays separate from the 10 solo slots: offer it in Continue when it exists; New Run
  in solo lets the player pick a slot (or auto into the next free slot); a legacy `user://run_save` found at
  first launch should be offered for Continue/import, never silently forced.
- **Pause menu** mirrors the same load/save-slot UI in singleplayer (Esc pause per Stage 7). Saving state,
  pause, and auto-save to the active slot must never freeze or save in co-op.
- **Cohesive party visibility:** in the lobby and the save browser show **player count** (e.g. "Solo",
  "2 of 5 players") and **each hero in use** — hero card shows little player-colour/name badges for who
  picked it, "Taken" vs "Available", and a team roster strip with hero icon + player name + colour.
  Update the lobby `_build_menu` hero grid to cards (portrait, role, ability icons, stats, occupancy).
  Rename "Ship's locker" / "deck" / launch-ring copy to village-home terms once the compound is gone.

## K. Hero cards, stats, icons, polish (everything)

- **Hero card data** in a new `aether/data/hero_cards.json` (do not bloat networking): per hero — role
  label, difficulty 1–5, stat bars (Damage, AOE, Mobility, Toughness), and the three abilities **1 / 2 / X**
  with names, one-line descriptions, and icon ids (matching the new contract; six heroes). Lobby cards,
  hero select, pause/help, sandbox panel and loading tips read from it.
- **Icon system:** one consistent ink/parchment/amber/teal icon set (procedurally drawn helper like the recap
  card icons, or generated PNGs): 18 ability icons, role icons, stat icons, map legend icons, boss skulls,
  save/slot icons, party/player icons, ultimate-ready badge, status icons (downed, protected, cooked tier,
  boss phases), ability cooldown pips. Used cohesively across lobby, hero cards, save slots, map legend,
  report/recap cards, pause, loading screen, HUD ultimate alert (in-game HUD itself stays stripped down).
- **Stats visible:** profile/lifetime stats panel (playtime, bosses beaten, most played hero, favourite
  ability, badges, wall of shame) accessible from the menu; per-hero mastery/usage count; boss card stats
  (portrait, skulls, state, tip) on the map/lobby; report cards keep their per-player flavour.
- **Polish pass over every screen:** equal spacing/typography, hover/press/selected/focus states, keyboard
  navigation (W/S/Enter/Esc/arrows), UI sound ticks (hover/click/back/confirm), smooth UiMotion
  transitions, loading screen with hero art/tips and real progress, consistent wording (no leftover
  "compound"/"ship"/"deck" terms once home is the village), settings accessible (graphics, comic words,
  audio levels, fullscreen), title→lobby→spawn hand-off feels intentional. Showcase idle/waiting hero
  animations in the lobby; selected hero stands forward; alt gear/cosmetics visible.

## L. Full review sweep — things we noticed were missed (fix if affected)

Ripple effects of the earlier addenda that will break or be forgotten if not on the list:

1. **Command/build access after `Z` is cut:** build mode, sky-drop pod, orbital barrage, recall home, shock
   fence, prism, squad ping must stay reachable from the pause/locker menu buttons (and build controls
   R/LMB/RMB documented on screen); `squad_ping` stays on middle-mouse/map; `hero_combat.gd`'s command
   state machine is simplified, not left half-dead.
2. **JARVIS manual pilot (`hud_root._piloting`)** and voice triggers (`voice_player.gd`) reference
   `ability_q`/`ability_e`/`fire_missiles` — remap to the new actions.
3. **Cutscenes and capture tools** assume the compound/village layout and old keys: re-verify and fix
   `data/cutscenes.json` camera paths for the new village/airfield (opening fly-over, each boss entrance —
   subtitle no longer over the boss — Colossus unlock, village falling, victory), `tools/ui_reel.gd`,
   `shot.gd`, `plane_reel.gd`, `hero_reel.gd`, `creature_reel.gd`, `boss_motion.gd`, `hitch.gd`,
   `survival_sim.gd`, `smoke_test.gd`, `bot.gd`, `server_test.mjs`.
4. **Old terms/systems tied to the compound:** `world.compound_plateau_radius_m`, `get_compound_center`,
   `COMPOUND_PLATEAU` biome, spawn default `(5,0.3,3)`, `(x,0.2,7)` lobby spawn, `main.gd` blast-door
   open/close, `lobby_controller.start_recall()`, `CompoundCore`/`compound_core_hp_changed` (visor core
   readout, last-stand trigger, emergency protocol anchor) — all must move cleanly to the village heart/
   bell/board, not point at a deleted compound.
5. **Island/save migration:** `IslandPlan.VERSION` bump for bigger home village + adjacent airfield; keep
   old generators so v1/v2 saves load; `island_check` 504 seeds; fixture save passes; sandbox and
   `--test-world` both coexist.
6. **Smoke/gate expectations:** update key-contract checks, add checks for sandbox, solo pause, save slots,
   new map markers, beacon uniqueness, hero-card data, and fix the generation-time flake under load.
7. **Co-op/late-join parity for everything new:** six-hero animations (`broadcast_anim`), plane flight
   model, pause only in solo, slots only in solo, map markers, active-boss beacon, village population sync,
   host `run_save` untouched by slot logic.
8. **Performance:** more dwarves/villagers, bigger villages, new VFX and UI cards must keep warmup and
   `hitch.tscn` in budget; pooled/zero-alloc; LOD far AI; generation under 4000 ms solo.
9. **Audio polish:** menu ticks, ultimate-ready cue, new ability/plane/village sounds synthesized (no
   downloads), audio mix priority so many entities don't drown important cues.
10. **Docs/assets hygiene:** update `AGENTS.md` rule 10 (six-hero contract), `README.md` doc map,
    `ASSET_BIBLE_AND_HANDOFF.md` stale "Wave 3 not yet wired" text (verify wiring is complete),
    archive/update stale `CONTINUE_NEXT_PASS.md`, refresh `DEPLOY_SERVER_PROMPT.md` if server code changed,
    update `log.md`/`decision.md`/`HANDOFF.md`/`PLAN.md`. Never commit prompt/note files.
11. **Definition of done for the polish half:** every screen reachable from the title in under 3 clicks,
    no text referencing removed systems, no modal blocking New Run, screenshots captured via `ui_reel`
    for Josef, gates green, committed.
