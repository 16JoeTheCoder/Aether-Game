# Josef playtest note — feel & simplification pass

**Date:** 2026-12-30 · **Source:** Josef, hands-on playtest (`npm run game` / `npm run dev`, Pop!_OS)
**Status:** Notes only. No code changed by this pass, no commit, no plan doc.
**For:** the planning agent taking over the next feel pass.

## The one-line direction

> **"MUCK but superpowers."** Variety is cool, but this is a *fun* game, not a spreadsheet. Low brain power, high physical impact, readable chaos.

Secondary principle: **"helplessness that scales."** The fun comes from being overwhelmed in a way that stays readable and fair, not from clutter or a HUD full of numbers. Take inspiration from comparable superhero/co-op games on *restraint*: don't overcrowd the player, and don't let a bigger squad make the threat trivial.

Every item below is in service of that. When a decision trades mechanical depth for moment-to-moment feel, take the feel.

## Priority order (do in this order)

1. **Fix respawn / load-in fall-through** — outright bug, blocks play.
2. **Sandbox testing mode** — needed to test everything else quickly.
3. **First three heroes** — simplify inputs, ultimate alert, Iron Man landing, Thor hammer + flight animation.
4. **Enemies, crowd size & co-op scaling** — fewer, stronger, readable; more players = tougher.
5. **Ragdoll / dismemberment / effects variety** — keep it sick, stop spamming maximum.
6. **HUD strip-down** — remove the timer, keep only the essential readouts.
7. **Camera smoothness.**
8. **Lobby + real loading screen.**
9. **Singleplayer pause & 10 local saves.**

---

## 0. Bug: falling through the map on respawn / load-in

> "when im dead and respawning or loading in, i fall through the map which is a bad thing"

- Fix first: when loading into the world or respawning after death, the hero must land solidly on valid terrain (or a guaranteed safe spawn point), with collision and physics interpolation settled before player control starts.
- No dropping through the floor, no falling into the void during the transition, no need to spam jump/recall to recover.
- Applies to normal spawn, respawn, sandbox hero switching, and late join/co-op enter.

## 1. Sandbox mode (build first)

> "probably make a game mode sandbox testing that i can switch heroes easily ... in an area where the map is kinda js a flat plane, but still can do the terrain attacks so i can test this all out ... and i can set my level or level up automatically"

- A separate launchable mode (or a clearly labelled option from the start menu; `npm run dev` / `--test-world` may be the natural base, but it needs to be a real playable mode, not a cheat-key list).
- **Flat-plane arena**: clean, uncluttered ground for reading movement/combat, but **terrain attacks must still work there** — ground slams, crater/rock-lift/earth-style moves, shockwaves, etc. Do not stub out terrain interaction because the floor is flat.
- **Instant hero switching** (at least among the first three; all six if trivial), without restarting the run or losing position.
- **Level control**: set my level directly, plus an auto-level-up toggle so I can see progression and scaling on demand.
- **On-demand targets**: spawn 1 small enemy, a pack, and a boss/Colossus; clear all; reset position; optional difficulty/health knob. Goal is rapid A/B feel testing, not a balanced game mode.
- Keep the real game's normal world untouched — this is a test harness with a flat arena, not the replacement for the open world.

## 2. Heroes — first three only

> "lets tweak the heroes first and keep ironman, thor and spiderman first."

Focus the pass on **Petrel (Iron Man), Tempest (Thor), Skein (Spider-Man)**. Do not spend this pass tuning the other three.

### 2a. Shared input contract: make it simple

> "1 2 3 is kinda confusing with the amount of attacks he can do ... js vary attacks based on what hes fighting? so its just 1 and 2. so AOE and damage with x as ultimate ability"
> "q and e also just too many abilities and attacks kinda makes my mind go crazy."
> "same thing wtf is Z."
> "the variety is cool, but its a fun game, lets not have too much brain power like that."

- Reduce the combat keys to **1 and 2 + X**:
  - **1** and **2** are two clear roles, context-sensitive to what you're fighting (crowd vs single, ground vs air, boss plate vs mob). Either split works — **damage vs AOE**, or **melee vs ranged** — planner can pick the split that reads best per hero, but the player should only ever have two attacks to think about.
  - **X** = ultimate, **with a clear alert when it is ready** (visual/audio cue on screen, not something you have to guess or check a meter for).
  - LMB/RMB should map cleanly onto 1/2 without a separate weapon-slot mental model.
- **Remove or radically simplify Q and E** — no separate ability bar to memorize. If an iconic hero move must survive (e.g. Thor's throw, Spider-Man's swing), fold it into the context-sensitive 1/2/LMB/RMB or make it automatic/situational rather than another button.
- **Z command menu: cut it from the core loop** (or hide it in a separate advanced/team-orders layer that never prompts during normal play). Josef does not understand what it is and does not want to.
- Preserve hero *identity* and variety through **what the attacks look and feel like per hero**, not through more buttons.
- Note for the planner: the current key contract is documented in `AGENTS.md` rule 10 and referenced by `aether/scripts/ui/hud_root.gd` (`KEYS` / `CONTRACTS`) and `aether/tools/smoke_test.gd`. HUD hints, lobby copy, and smoke assertions need to follow the simplified contract so the screen isn't teaching removed keys.

### 2b. Petrel / Iron Man — double Space landing

> "pietrel the iron man guy double space should turn off flight and js send him to the ground in a cool superhero setting"

- Double-tap `Space` while flying = **cut thrusters and dive/land**, not a polite hover toggle.
- Intended feel: thrusters cut, dramatic descent / controlled slam into a **superhero landing** (three-point crouch, impact dust/shockwave, brief camera punch, maybe a small AOE on impact), then back on the ground with flight off.
- Must read as deliberate and cool, not like a physics glitch or falling damage. Should work from low and high altitude, over flat ground and terrain.
- Single `Space` remains jump/takeoff as expected.

### 2c. Per-hero feel (first pass targets)

- **Petrel / Iron Man:** flight, repulsors, missiles, the double-Space landing above, context 1/2.
- **Tempest / Thor:** heavy melee feel, throw, lightning, ground breaker; fewer buttons, same spectacle. **Two specific animation fixes:**
  - **Hammer:** "shouldnt move his hammer like that just move it forward" — stop the current flourish/wind-up motion; the hammer should simply drive/push forward cleanly with the attack.
  - **Flight:** "he needs unique animation flying too different from IRONMAN" — Thor must not fly in Iron Man's pose. Give him his own distinct flight animation (e.g. hammer-forward, upright/commanding storm-god posture) rather than the shared superhero flight clip. Note: `aether/scripts/player/hero_rig_animator.gd` `_uses_authored_flight()` currently returns `true` for every hero, so all heroes share the same authored flight poses — this needs to be hero-aware.
  - Hammer/weapon code: `aether/scripts/player/tempest_combat.gd`.
- **Skein / Spider-Man:**
  - "spiderman should actually swing and use his webs to move around or attack depending on scenario / need to balance 1 and 2 for that"
  - **Real swinging must be core to how he moves**, not a gimmick: shoot a web to an anchor and actually pendulum-swing through the world, with momentum, release and re-anchor feeling fluid. Wall-run stays smooth and automatic.
  - **Webs serve both traversal and combat depending on the situation** — swinging / web-zip / pulling yourself to a point when moving, web shots / binds / slams when fighting. The same simple two-button scheme must support both without memorizing a trick list.
  - **Balance `1` and `2` specifically around this**: make sure one button is genuinely worth using for movement/control and the other for damage (or that each adapts cleanly by scenario — airborne vs grounded, anchor in range vs enemy in front), so neither button feels dead and swinging never loses to just flying/running.
  - Likely surfaces: `aether/scripts/player/skein_hero.gd` (swing/traversal), `aether/scripts/player/skein_combat.gd` (web attacks), `aether/scripts/player/skein_animator.gd`.

## 3. Enemies — far fewer, individually tougher

> "small enemies are js wayy to hard to fight and do so much damage like damn man."
> "WAYY too many enemies, im thinking decrease by a lot please. js make each enemy stronger."
> "like its crowd control and confusing i kinda dont know whats happening."

- **Cut spawn counts / caps / raid sizes by a lot** (think roughly a third or fewer concurrent enemies; planner to pick exact numbers and verify in-game).
- **Make each remaining enemy hit harder / have more presence and HP** so a fight is a handful of clear, readable duels rather than a swarm.
- **Reduce damage from small enemies specifically** — right now little mobs chunk the player disproportionately. Bigger enemies should feel dangerous; small ones should not delete you.
- **Readability**: fewer overlapping telegraphs, less screen clutter, clear separation between enemies so you can tell what is attacking you. Current state is "I kinda don't know what's happening."
- Take inspiration from similar games on **not overcrowding the player** — a small number of distinct threats you can read is better than a crowd you can't parse.
- Check `aether/scripts/world/run_director.gd` (spawn cadence, waves, raids, despawn) and `aether/data/game_config.json` (enemy HP/damage/scale/spawn tuning) as the likely tuning surfaces.

## 3b. "Helplessness that scales" — co-op difficulty

> "what makes the game fun is helplesness that scales / with more people everyone js becomes progressively weaker. or else bosses js too easy to kill / everybody still have their moments"

- **More players = everyone progressively weaker**, not just more HP on the boss. Scale so a 2–5P squad is still pressured and bosses stay a real threat instead of getting melted.
- Everyone must **still have their moments**: each player gets readable openings to land meaningful hits, revive, clash with a titan, or pull off a heroic play. Weakening the squad should raise tension, never make an individual feel useless.
- This is a feel target, not just a damage multiplier — check boss HP/phase pacing, stagger windows, attack cadence, and revive/downed pressure with 1, 2, and 3+ heroes.

## 3c. Ragdoll, dismemberment & effects — vary, don't spam

> "more ragdoll and dismemberment like. keep effects sick, but we're overdoing it. still utilize all, js vary them"

- **Keep the full effect library in play** — ragdolls, dismemberment, gibs, splatters, impacts — but **vary when and how hard they fire** instead of triggering maximum spectacle on every hit.
- Big hits, boss slams, launches, executions and finishers should still look sick and be the moments that pop. Routine small hits should be restrained so the big ones read as big.
- Goal: *more* ragdoll/dismemberment presence overall through well-chosen moments, less constant visual noise. "More" means better distribution and variety, not turning everything up to 11.
- Likely surfaces: `PhysicsImpactBus`, `RagdollPool` / `DismemberPool`, `Fx`, `aether/data/game_config.json` (`physics_and_gore`), and hit/impulse tagging in hero and boss attacks.

## 3d. HUD — strip it down

> "also minimize hud remove the timer, so they js worry about health and stamina and map and the world stability and number of aether"

- **Remove the run timer** from the HUD entirely. No countdown, no elapsed clock.
- Keep only: **health, stamina, map, world stability, and aether count**. Plus the **ultimate-ready alert** from §2a when `X` is available.
- No key-hint clutter, no ability bar, no extra numbers competing for attention. Support the "low brain power" goal: the player should be looking at the world and the fight.
- `aether/scripts/ui/hud_root.gd` is the surface to update alongside the simplified key contract.

## 4. Camera

> "camera lacks smoothness"

- Smooth/damped follow on ground and in flight, no snapping or jitter on takeoff, landing, boosts, and hits.
- Gentle flight banking and speed-based pull-back if it helps readability; keep the hero clearly framed and the aim reliable.
- Look at `aether/scripts/player/hero_camera.gd`.

## 5. Lobby & loading screen

> "the starting menu feels cheap and roblox like"
> "the start menu im thinking fortnite lobby type or cod lobby / waiting animations and cool idle animations, and you can select your heroes in cards and see each ability like super smash bros or other games. / then js spawn in"
> "and loading screen needs to be real, because now it js blanks"

- **Replace the cheap-looking start screen with a lobby** in the spirit of Fortnite / CoD lobbies:
  - Heroes visible in the scene with **cool idle / waiting animations** (not static cards on a flat menu).
  - **Hero selection cards** with clear previews of each hero's abilities, Smash-Bros-style — readable at a glance, no paragraph of text.
  - Selecting a hero and hitting play **just spawns you in** — minimal friction, no nested menus.
  - Prioritize the first three heroes (Petrel / Tempest / Skein) for the lobby showcase.
- **Real loading screen**: currently it goes blank while loading. Needs an actual designed loading state (art/tips/hero showcase/progress indication) so the transition never shows an empty void.
- Look at `aether/scripts/ui/title_screen.gd`, `aether/scenes/ui/`, and the run-entry/transition flow in `aether/scripts/main.gd`.

## 6. Singleplayer: Escape pause & 10 local save slots

> "in singleplayer, escape pauses the game, and can have up to 10 saves in singleplayer that saves locally not on server wide."

- **`Escape` pauses the game in singleplayer** — actually freezes the run (clock, world sim, enemies, bosses, stability) with a pause menu (resume, save/load, quit to lobby). Today `Escape` only toggles the menu/map in `aether/scripts/ui/hud_root.gd` without stopping the game.
- Pause is **singleplayer only**; do not freeze the world for other players in co-op/dedicated-server runs.
- **Up to 10 singleplayer save slots, local to this machine** (`user://`), independent of the server-wide/host run save. Saving/loading a slot should restore the full run state deterministically, including old-save compatibility where possible.
- Keep the 10 slots easy to browse from the lobby and/or pause menu (slot name, hero, timestamp), with clear save/load/overwrite/delete.
- Likely surfaces: `aether/scripts/net/run_save.gd` (currently one fixed `user://run_save` stem), `aether/scripts/ui/hud_root.gd`, `aether/scripts/net/net_manager.gd` (tree pause handling), and the lobby flow.

---

## Guardrails

- **Do not commit this note or any plan doc** — it is a handoff note for the next planner.
- Keep the existing strictly typed GDScript / `game_config.json` tuning / `PhysicsImpactBus` damage rules / asset rules in `AGENTS.md`.
- Only Josef judges feel, animation and looks; automated gates (`npm run check`, `node run.mjs islands`) should still pass after changes, but passing gates is not the goal of this pass.
- Verify by actually playing (`npm run dev` / sandbox mode), not just by checking smoke results.

## Genuine open decisions for the planner / Josef

- Keep `Z` entirely cut, or park team orders in an opt-in advanced layer? Josef's instinct: cut from the core loop.
- `1`/`2` split: **damage vs AOE**, or **melee vs ranged** (can vary by hero, but keep it to two attacks per hero). For Skein specifically, decide how the two buttons balance web traversal/swinging vs web combat.
- Exact target numbers for enemy count vs per-enemy HP/damage, and the co-op weakening curve for 2–5P — needs in-game tuning, not a guess.
- How aggressively to gate ragdoll/dismemberment so big hits pop without constant noise — judge by eye.
- Should the sandbox flat arena be a separate launch mode, a menu option, or an evolved `test_world`? Josef just wants to launch it easily and switch heroes instantly.
- Should the 10 local singleplayer slots coexist with the existing server/host `run_save`, or replace it for solo runs? Either way, co-op saves must not be affected.
