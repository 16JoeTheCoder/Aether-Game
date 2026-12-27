# HANDOFF: Iron Aether Swarm, end of Pass 1B

**Start:** `npm run dev` (test world, F1-F12) | `npm run game` | `npm run quick` (10-minute run) | `npm run check` (parse + smoke)

| Gate | Result |
| :--- | :--- |
| Import, parse check, headless boot | PASS (102 scripts, 0 errors) |
| GLB contracts vcol / pack | PASS 49/49, 10/10 |
| Catalog, asset self-test, 4 viewer quads | PASS |
| Smoke test | PASS 23/23, 74 s |

**Entry points:** `scenes/main.tscn` (`main.gd`), `scenes/player/*_hero.tscn`, `scenes/boss/*.tscn`, `scripts/dev/test_world.gd`.
**Classes:** `PetrelHero` > `TempestHero`, `SkeinHero`; `HeroCombat` > `TempestCombat`, `SkeinCombat`; `BossBase` > `AshenColossus`, `BossHiveLord`, `BossRiftArchon`; `RunDirector`, `WorldGenerator`, `NetManager`, `HalyardWingman`, `Warmup`.
**Add a character:** kit in `data/`, scene, one line in `scripts/core/roster.gd`, entry in `warmup.gd`. Rules: `AGENTS.md`. Bodies left: `ASSET_REUSE_PLAN.md`.
**Catalog:** 170 roles. Boss, mob and audio files are git-ignored for licence reasons; `.gitignore` says how to recreate them.

**Next**
1. Play it: balance, camera and swing feel.
2. Two-PC co-op session over ENet.
3. Boss arrivals still cost one 40-70 ms frame.
4. Retire the unused first-pass `iron_man` / `jarvis_companion` models.
