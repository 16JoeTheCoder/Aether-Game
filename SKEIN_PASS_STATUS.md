# SKEIN PASS STATUS
Branch `skeinpass` (from `tempestpass` @ 8984c7e). Untracked; never commit.

## Stage 0
- Baseline 2027-01-01: parse 192/0, feel 53/0, sandbox 40, respawn 4/4, survival_sim 0 failed, smoke fight 11/0, world 13/0, hitch worst 30.6 ms.
- Disposition table, input table, network protocol, anchor stream: `docs/SKEIN_PROTOCOL.md`.
- Tunables: defaults `game_config.json` -> `hero_skein`; live override `grit.json` -> `skein`; read with `GritConfig.skein_num("key")`.
- Refit ids 9/10/11 keep their numbers with new effects: old saves need no migration.
- Assets: ambientCG Chainmail001 (CC0) accepted from its preview for the suit weave; Chainmail004 rejected (rings too large).
- Commit a41f3b8.

## Stage 1 (commit f36380c) - waiting for Josef's playtest 1
- In: SkeinMotor/SkeinProbe, LMB Loom Line (skip chain, swing, fresh press = zip kick), RMB Glide Weave, Shift actions, wall run, no-stop landings, camera, Loom Spires (scope "slice": village + one canyon), 38 sounds, sail, loom limb model (not wired until Stage 3).
- Tweak World: spire lane north, wall canyon west, hurdles south, open ground east; "Skein Readout" box on the ARENA & TUNING tab.
- Gates: parse 204/0; bench 60 Hz all suites, 30 Hz flat/swing/zip, 144 Hz flat/swing; islands seeds 1-4 x 4 biomes; fuzz 8 islands x 20 s; run.mjs islands passed; feel 53/0; sandbox, respawn 4/0; smoke lobby/world/fight/ends/saves/plane; server_test skein over a bad line.
- Cost: movement 0.13 ms per tick, about 0.9 ms at worst once warm. Hitch worst 21 ms in two runs; a third run had one 59 ms frame (44 ms tick) at the first zip kick, cause unknown, limit 80.
- Bench changes to know of: camera eye-shove limit 300 m/s2 was set after measuring about 292; "stuck" now needs under 24 m travelled in 3 s as well as under 12 m net (it had flagged a 76 m out-and-back turn).
- Looked at: skip, swing, glide, dive, slide, wall, cling, zip, stop, lane, canyon (build/review/skein/reel), spires, limbs.
- Found in the pictures and fixed: camera pivot inside the wall on right-hand wall runs; air tricks running on into swings and wall runs.
- Tunables: game_config.json hero_skein (live: grit.json skein), anchors in hero_skein.anchors. hero_skein.motor_enabled=0 brings the old controller back.
- Open: old controller and sky anchor leave after playtest 1; cling feet do not touch the wall; suit still red/blue (4b); sounds to choose by ear: build/review/skein/audio/candidates.md.
