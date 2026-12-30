# HANDOFF: Iron Aether Swarm — Next pass

**Start:** `npm run dev` (test world, F1–F12) | `npm run game` | `npm run quick` (10-minute compressed run) | `npm run check` (parse + smoke)

| Gate (2026-12-30, next pass) | Result |
| :--- | :--- |
| Parse check, catalog, pacing simulation | PASS: 175 scripts, 833 roles, 3 of 3 |
| Smoke test, six parts (`lobby world fight saves plane ends`) | PASS: 52 checks, old save included |
| `node run.mjs islands` | PASS: 504 seeds; building one island takes 3.3 to 3.7 s |
| Exported Linux server with bot players | PASS: crew, victory, fall, listen, load, comedy; plane and scenes over a line with 60 to 110 ms delay each way and 2 % loss |
| `server_test.mjs quick`: a whole compressed run, two bots, ten minutes | PASS, no script error |
| Boot and `--quick-test` boot, headless | no error line |
| `tools/hitch.tscn`, low quality, 1600x900 | worst event 42 ms (first plate lost); titans arrive in 22 to 32 ms |

**Not verified:** feel, animation and timing by eye, sound by ear, a human co-op session, the real internet, the real server machine, a four-hour run.

**Next pass** (details in `log.md`, reasons in `decision.md`): library animation, impact and music layers, one art style, day and night, an airfield island
with growing settlements and villagers, seven cutscenes, title, map and recap screens, voices with subtitles, a flyable plane, cooked armour with report
cards. Where the list below differs, `log.md` is right.

## What Is Built (Passes 1–12 + Asset Wiring)
- **6 Original Playable Heroes (`Roster.HERO_KITS`, 6 lobby bays):**
  1. **Petrel** (`petrel_hero.tscn`) — flight suit, repulsors/gravity well, lock-on missiles, arc laser, Keel Beam (back feathers removed in `build_petrel.mjs`).
  2. **Tempest** (`storm_breaker_hero.tscn`) — maul/axe melee & curving throw, chain lightning, ground breaker, orbital strike.
  3. **Skein** (`web_slinger_hero.tscn`) — pendulum swing with alternating hands, wall run, 3 release tricks, speed-scaled kinetic damage (`1.0x–2.4x`).
  4. **Ringwright** (`ringwright_hero.tscn`) — Ring Volley, curving returning Ring Saw, Ring Cage, Q Ring Guard, E Ring Step blink, X Grand Ring Barrage.
  5. **Rootcaller** (`rootcaller_hero.tscn`) — Lift & Throw (raises rocks from bare ground, host-synced & capped at 6), Root Snare, Thorn Burst, Q Rock Wall (capped at 3), E Earth Launch, X Titan Rootquake.
  6. **Hexhand** (`hexhand_hero.tscn`) — Charged Talisman Cards, 3-hit Explosive Staff Melee (with boss anchor lunge), Card Mines, Q Arcane Vault, E Scatter Burst, X Wild-Card Storm.
- **8 Bosses (`Roster.BOSS_KITS`, simple capsule + bone hitboxes, `F7` debug wireframe toggle):**
  - **3 Core Win Bosses (lairs in 1/2/3 skull order):** `HIVE_LORD` -> unlocks Storm-Core Grapple, `RIFT_ARCHON` -> unlocks Prism Anti-Armor Lens, `ASHEN_COLOSSUS` -> unlocks Titan Core Overcharge.
  - **5 Optional Challenge Bosses:** `SIEGE_CHIEFTAIN` (`orc_male`), `IMP_SWARM_CAPTAIN` (`puglin` 3x), `AEGIS_TITAN` (`orc_male` bronze/teal + obelisk shield), `DINO_TYRANT` (`trex_boss.fbx`), `MECH_OVERLORD` (`mech_george.gltf` PBR override).
  - **Boss Brains:** 3D aim-ahead prediction, shootable/parryable/LOS-breakable `BossMissile`, context-aware attack picking, team-scaled stagger/kneel punish window, host-checked melee anchor lunges, lair challenge via `F`, marching boss settlement advance & 15% HP retreat.
- **5 Mutated Dismemberable Beast Species (`beast_dismember.json`):** `wolf`, `bull`, `fox`, `husky`, `stag` with 3 stability-driven stages (15-pt recovery hysteresis), host-authoritative bone shrinking + stump caps + zero-alloc 32-cap `DismemberPool` + limp/crawl/bleed/decapitation.
- **Living World & Survival Loop:** 34 four-state destructible/repairable structures (`StructureController` + `CollapseFx` + 6-voice structure SFX), dwarf home village + 6 allied dwarves + host passive mining, 3 broken->rebuilt outposts (respawn & fast travel), `M` World Map Overlay + Dwarf Elder's Guide Board + click-to-drop waypoint pillar, 2-hour run cap, anti-spiral death rules, additive `2.5x` contract multiplier.
- **Co-op & Performance:** Per-PC `player_token`, leaver restore on rejoin, downed-leave death penalty, sub-in unused hero at team average Mark level, post-village-fall dead-stay-dead & new-join block, clean host-disconnect run end, zero-alloc `RagdollPool` (16) & `DismemberPool` (32), `Quality` preset scaling for ragdolls/limbs/VFX/AI-LOD/scatter distance.

## Play checklist for Josef

Only you can judge feel, timing, sound and looks. The tests cover rules, not taste.

1. **Camera first.** Normal play is in third person again; it had been stuck inside the head since an earlier pass. Check distance and shoulder on every hero.
2. **Moves.** Every hero: run, stop, jump, both attacks, being thrown and getting up. Notes per move are in `build/review/NOTES.md`.
3. **The plane.** Airfield: walk up the ramp, `F` at the yoke, fly, `F` to leave the yoke (it holds its course), `F` at the door, jump. Then crash it and watch the rebuild.
4. **Cooked armour.** Take heavy hits from a titan until plates crack and fall. Does each missing plate feel funny, not unfair? The numbers are in `game_config.json` under `cooked`.
5. **In the air.** Get thrown: steer, press jump just before the ground, fly into a group. With a friend: catch them in the air, kick them with `F` (`SHIFT + F` when they are down).
6. **Props.** Jump on an awning, a mushroom cap and a bounce pad, walk past a spring glove, smash crates and a coop.
7. **A titan with a friend.** Entrance scene, fight, last blow, fall scene, report cards. Hold `F` to skip one.
8. **Night in the village**, then a raid.
9. **Save and resume.** Leave a run, come back: recap card, plane, plates, tally and buildings as before.
10. **Voices.** They are babble until recordings go in through the voice booth (`voice-booth/index.html`).

## Missing animation clips

No pack we own has these, so the nearest clip stands in. Free sources that fit the licence: Quaternius (CC0) and Mixamo (free to use in a game, the raw files may not be published, so they stay out of the public repository).

- a kick (the punt uses the start of the slide)
- being carried and carrying a friend
- arms and legs flailing in a long fall
- hopping on one foot, slipping on the back
- stronger flinches when hit (today they are close to standing still)
- a hover and a flight pose for Rootcaller, and more distinct casting poses
- deaths for the long-necked and horned dinosaurs

Review sheets with keep/redo notes for every hero, creature, titan and villager: `build/review/` (not in git).
