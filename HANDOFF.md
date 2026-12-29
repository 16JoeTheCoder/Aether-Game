# HANDOFF: Iron Aether Swarm — Super pass

**Start:** `npm run dev` (test world, F1–F12) | `npm run game` | `npm run quick` (10-minute compressed run) | `npm run check` (parse + smoke)

| Gate (2026-12-29, super pass) | Result |
| :--- | :--- |
| `npm run check` | PASS: 137 scripts parse, pacing simulation, 39 smoke verdicts |
| `node run.mjs islands` | PASS: 504 seeds |
| `npm run server:test` (exported Linux server with bot players) | PASS: crew, victory, fall, listen, load |
| `tools/boss_motion.tscn` | PASS: 65 checks |
| `tools/hitch.tscn`, empty shader cache, RTX 3060 | worst event 26 ms (Archon arrival was 1289 ms) |

**Super pass** (details in `log.md`): new island every run, minimal map with crew and pings, eight-boss ledger with a sealed finale, bosses that travel,
saved run, dedicated server (`SERVER.md`). Where the list below differs (three core bosses, two hours, stage counts), `log.md` is right.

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

## Recommended Hands-On Playtest Checklist for Josef
1. **Flight, Swing & Hits:** Fly Petrel (check upper-body shooting mid-flight, takeoff/landing/idle variety, speed FOV/dust/whoosh); swing & wall-run Skein (check line alignment, alternating hands, release tricks, high-speed kick damage); take a Colossus sweep in `npm run dev` to judge the back-first tumble -> down -> get-up cadence.
2. **Beasts & Dismemberment:** Fight mutated wolves/stags/bulls at Stage 1 vs Stage 3; target limbs/heads to verify clean stump caps, limp -> crawl transitions, and FPS stability with `Quality` Low/Med/High.
3. **Boss Fight (Flyer + Melee) & New Heroes:** Press `M` to inspect the Elder's Board & drop a waypoint; challenge a lair with `F`; test flying dodging/shooting `BossMissile`s and melee anchor lunges (`Tempest`/`Skein`/`Hexhand`); try `Ringwright`, `Rootcaller`, and `Hexhand` in the 6 lobby bays; toggle `F7` to verify boss/hero hitboxes.
4. **Two-PC Co-op & GPU Hitch Check:** Run a two-PC ENet session (test leave, rejoin restore, downed leave, sub-in) and run `godot --path aether --resolution 1600x900 res://tools/hitch.tscn -- --quality 0` on the RTX 3060 to verify all events stay under 80 ms.
