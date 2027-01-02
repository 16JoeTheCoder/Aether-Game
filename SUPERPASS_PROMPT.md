# Super pass: boss rules, new map, saves, dedicated server

You are the lead engineer on Aether-Game (Godot 4.8, strict GDScript, 1-5 player co-op). Run as **Opus 5.6, medium effort**. Work through to the end without stopping to ask; record judgement calls in `decision.md`.

## Team
- **You (Opus 5.6 medium):** architecture and the hard parts (run rules, boss movement, networking, map generator, save system). You own the shared files: `run_director.gd`, `net_manager.gd`, `net_protocol.gd`, `world_gen.gd`, `boss_base.gd`, `game_types.gd`, `game_config.json`.
- **Sonnet 5.6 medium subagents:** easier building work on separate files (per-boss attack scripts, asset placement data, settlement templates, test-world keys, docs). Never two agents in one file.
- **Haiku 5.5 medium subagents:** run gates, bot playtests and captures, and report. They never edit product code.

## Start
`git pull` on `main`. Read `AGENTS.md`, `HANDOFF.md`, `CODE_PASSES.md`, `WIRINGPASS.md`, `decision.md`, `log.md`. Where they disagree with this file, this file wins. `WIRINGPASS.md` section 4 is out of date (much of it is done), so check the code. Run `npm run check` for a baseline (expected 126 scripts, 0 errors, smoke 35/35).

## Rules
- Lean code. Tuning in `aether/data/game_config.json`. Reuse what exists.
- Never write in `assets/fresh untouched assets/`. Do not delete `aether/.godot/`.
- Keep `decision.md` (choices, for Josef) and `log.md` (state, for the next agent).
- Before changing anything, tag the current `main` as `pre-superpass`, push the tag, and work on branch `superpass`.
- After each stage: `npm run check` green, add smoke verdicts for the new rules, stage files by name (never `git add -A`), commit, push `superpass`. Never wait for a PR.
- Merge into `main` and push only when the parse check, smoke test, 500-seed validator and exported-server bot test all pass. Otherwise leave `main` alone and say so first in your summary.
- If a stage's gate cannot be met, commit only what passes, log it, and skip the stages that depend on it.
- Update verdicts that assert rules this file replaces (for example 7200 s, the bounty, `slot_taken`), and log each one. Never loosen any other test.

## Stage 0: server memory spike (do this first)
A headless run of the smoke test peaked at 1.9 GB RSS. The target server has 2 cores and 2 GB. Try a Linux x86_64 dedicated-server export (visuals stripped) and measure it. You may download the official Godot 4.8-stable export templates from the official Godot release. Log the number; it decides how hard Stage 5 must trim.

## Stage 1: run rules
- **Bug:** one boss kill currently wins (`are_bosses_down()` counts only the bounty picks). Kill credit also goes to the newest boss, not the one that died. Replace both with a ledger of beaten boss IDs.
- **Eight bosses.** Seven in any order (Hive-Lord, Rift-Archon, Siege Chieftain, Imp Captain, Aegis Titan, Dino Tyrant, Mech Overlord), each with its own lair. The five that were optional now count. The Ashen Colossus is the finale: its lair stays locked until the other seven are beaten, then it wakes in its powered-up (ascended) form. Beating it wins.
- `_awakened` never resets in a normal run, so missions stop after the first boss. Replace it with "a boss is alive now", so missions, meteors and void hunters resume between bosses. The host refuses challenges to beaten or locked bosses and uses its own lair position.
- Bosses cannot currently hurt the new buildings (`BossBase._strike` omits `built_structure`), and a march does nothing on arrival. Boss and raid damage must hit `built_structure` and reclaimed outposts, with a smoke verdict.
- Village lost = `CompoundCore` destroyed. That starts the Last Stand (no respawns). The run is lost, and the save ends, on squad wipe, the Colossus countdown or the 14400 s cap.
- Remove the random bounty. Double Feature now means neglect wakes two bosses. The three existing boss tools stay.
- **Neglect:** 15 minutes of play with no boss challenged (never before minute 20) wakes one unbeaten non-final boss. Warn everyone, show it on the map, and have it walk at least 4 minutes straight to the village. It attacks buildings there even with no hero nearby. It retreats after losing 15% HP, as marches do now. Killing it counts. The old minute-30 village protection must not block this.
- Only the Colossus may start the last-phase countdown that loses the run.
- **Length: 4 hours of play** (set both `match.run_duration_s` and `survival.run_duration_s` to 14400), over many sittings. Start by doubling the drain time bands and halving the rates, then tune. Make `survival_sim` drive the real rule code instead of its own copy, with good, average and poor teams and an eight-boss route.
- Late joiners receive living bosses, beaten bosses and locks.
- Test world: pick any of the 6 heroes, summon any of the 8 bosses, and give the hitbox toggle its own key (F7 currently also spawns beasts).

## Stage 2: boss movement and animation
- **No teleports for any boss**, including Hive-Lord and Rift-Archon blinks, the Archon's phase 3 jump to map centre, and the instant charges, dashes and leaps of Chieftain, Aegis, Dino and Imp Captain.
- One shared attack pattern: wind up, travel, hit, recover. The host drives the travel, clients follow it smoothly, the hit lands where and when the body arrives, and terrain is respected.
- Give each boss matching clips for every phase using existing animations (`ASSET_REUSE_PLAN.md`). No sliding in an idle pose, no snapping between clips. Keep every heavy attack signalled at least 0.8 s ahead.
- Add the missing `hit_tags` entries for the five newer bosses.

## Stage 3: map and assets
- The host computes the site list (positions, types, rotations, stable node names) and sends it to clients, including late joiners. Clients never re-derive it, because float differences between Linux and Windows could change placements and break RPC node paths.
- Every run keeps its own seed. Replace the concentric biome rings with **Voronoi biome regions**, and space lairs, outposts and settlements with **Poisson-disk sampling**. Keep the village at the centre. Difficulty follows distance from the village. Generate the whole island at load; no chunk streaming.
- Check every system that assumes rings or fixed positions: height, colour, scatter, hazards, spawns, raids, marches, map screen.
- **Place all 34 destructible buildings every run**, in random settlements built from templates, so walls, gates and barricades sit sensibly.
- **Place every asset we made** under `aether/assets/models/pairs/` (buildings, props, world, sky, water, icons, creatures, dwarves). Add a check that fails when an asset is unused; list any deliberate exception with its reason.
- Render the `destroyed` states listed in `WIRINGPASS.md` section 6 and fix only those still broken.
- A headless validator over at least 500 seeds: every site dry, flat, reachable on foot from the village, not overlapping, all 8 lairs present.
- Building damage and rebuild state reaches late joiners. Watch load time and memory: do not load all four states of every building if it can be avoided.

## Stage 4: save and resume
- One save slot held by the host or server. Autosave every 60 s and when the last player leaves; write atomically and keep one backup.
- Saved: seed, generator version, time played, stability, contracts, shared supplies, beaten bosses, boss tools, outposts, building states, village state, and each character (hero, Mark level, augments, HP, position) by `player_token`.
- Returning players get their own character. New players pick any hero not in use and start at the team's average Mark level. An absent player's progress stays saved; if their hero is taken when they return, they pick another and keep their level. This replaces the current "returns as a new player" rule.
- The clock stops when nobody is connected. A boss fight in progress reloads with that boss back at its lair, full HP.
- `_rpc_apply_join_state` omits HP and augments today. Send both to the returning client, and verify on that client, not only on the host.
- A save with a different generator version is refused with a clear message and left untouched.
- A lost village or won run ends the save. "New run" asks for confirmation.
- Add a command-line token override so two instances on one PC count as two players.

## Stage 5: dedicated server
- `--server` mode: no host hero, no camera or UI work. Peer 1 is not a player: accept 5 clients (today `host_game` opens `max_players - 1`), leave peer 1 out of player counts, scaling, hero spawning and averages, and audit every `get_local_hero()` and `sender_id = 1`. A new run must reset the server without a restart. The first player to join is captain (starts, picks contracts, new run); the role passes on if they leave. The run no longer ends when any player leaves.
- Room password, 5 players max, configurable UDP port (default 7777). Reject RPCs from unauthenticated peers.
- Export preset and a build script for a Linux x86_64 server. Targets under a 2-core limit: peak RSS at most 1.2 GB, stable server tick in a late-run fight with all 5 players. Report CPU, memory and bytes per second per client. If a target is missed, say so with the numbers.
- Add `SERVER.md`: build, copy, run as a systemd service, open the UDP port, update, back up the save. Do not log in to or deploy to any real server.

## Stage 6: verify
- Haiku testers run bot clients against the **exported** server: join, move, fight, wrong password, leave, rejoin, new player takes a free hero, server restart and resume, all 8 bosses through to victory, village loss. Compare map layout hashes between server and clients.
- If a display is available, take short captures of each boss attack and of five different maps, and look at them. Run `tools/hitch.tscn` with a cold shader cache: the first Colossus and Rift-Archon arrivals took 1.5 s and 1.3 s on a first run. Warm those effects at load.
- Update `AGENTS.md` (Windows paths, old hard cuts), `HANDOFF.md`, `PLAN.md`.

## Finish
Push `superpass` (and `main` only under the rule above) and stop. End with a short plain-text summary: what changed, what is verified and how, what is **not** verified (nothing here tests how it feels), and a play checklist for Josef. Then give a ready-to-paste prompt for his deployment agent to put the server on a Tencent Lighthouse instance (2 cores, 2 GB) using `SERVER.md`; it must ask Josef for the instance and access details rather than assume them.
