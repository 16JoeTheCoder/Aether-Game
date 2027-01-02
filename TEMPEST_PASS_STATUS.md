# TEMPEST PASS STATUS
Branch `tempestpass` (from `gritpass` @ 554a160). Untracked; never commit.

## Stage 0 - recon, assets, schema
- Baseline 2027-01-01: parse 187/0, feel_pass 49/0, sandbox 40, survival_sim 0 failed, smoke fight 11/0.
- Assets by eye (`build/review/tempest/assets/`): Mint cape REJECTED (malformed torso flap, plastic toy red) -> own simulated cloth cape; Spangenhelm REJECTED (dome plates missing from the file); Mint horned helmet (CC0) ACCEPTED, horns to be repainted dark iron/bronze.
- Tunables: `aether/data/grit.json` -> `tempest.*`, read with `GritConfig.tempest_num`.
- VFX contract: `scripts/vfx/storm_fx.gd` (`StormFx`).

## Stages 1-2 - core kit and Odinforce (4f2dc55)
- LMB 3-step combo (never throws); RMB tap = self-targeting throw with ricochets and auto-return, held = haul; Q Stormcall; X Odinforce (shockwave + helmet state, kills/damage extend, hard cap). High and looking down, LMB dives. LMB with the hammer away = lightning fist.
- Host owns Odinforce time, shockwave damage and the damage multipliers (`HeroCombat.damage_dealt_mult/damage_taken_mult`, applied in `NetManager._on_damage_received`). Late joiners get it through `late_sync`; it is deliberately not saved (short buff).
- Removed: orbital strike, cage, static dome, fissure, thunderbolt, boulder throw, thunder aura. The prism split lives on in Q.
- Gates: parse 197/0, feel 52/0, sandbox 40, npm run check PASSED.
- Workers out: vfx, cape, regalia, audio, reel (stubs committed for cape/regalia/audio until they land).

## Stage 3a — audio + look cleanup (committed)
- Sound bank: 21 `tempest_*.wav`, synthesis + two CC-BY-3.0 thunder recordings only (`docs/CREDITS.md`). Nobody has listened to it yet. Candidates for Josef: `build/review/tempest/audio/` crack_A/B/C, boom_A/B/C, hit_A/B/C (A is wired for crack and boom; the three hits rotate).
- Levels are live in `grit.json` → `tempest.tempest_audio_*`.
- Look: removed the blue beret, spiked halo, rocket pack, patchwork skirt and the second weapon in the right hand. Iron circlet instead; armour paint darker (storm navy). E no longer shows the cyan hoop.
- Gates: parse 203/0, feel 52/0, full smoke 52/0 (run before the last small edit to the slam ring and take-off bolt; only parse ran after it).
- Still with workers: VFX scars, cape in motion, weapon glow, reel tool.

## Worker model change (Josef, 2027-01-01)
- OpenCode Go ran out of usage. All workers now use `opencode` / `vercel/deepseek/deepseek-v4.1-flash-1214`, `variant: high`. Do not use `opencode-go/...` for new workers.
- VFX, cape, regalia and reel restarted with short wrap-up briefs; audio was already finished.

## Stage 3b — regalia (committed)
- Horned helm (Mint.gg, CC0) materialises and shatters; eyes subtle at rest, blazing in Odinforce; weapon is dark forged steel with lit runes on all three tiers. Lead-inspected: `build/review/tempest/wip/lead_reg2.png`, `lead5.png`, `lead6/crop.png`.
- Slam dust now falls in a ring around him, so he stays visible.
- Gates: parse 197/0, feel 52/0, smoke fight 11/0 (circlet offsets nudged afterwards: parse only).
- Known: runes are procedural strokes; cape worker is removing a soft dark ball near his shoulder.

## Stage 3c — lightning VFX + capture reel (committed)
- Branching bolts, giant triple-strike for the ultimate, radial scars that cool to char, low dust front. Lead-inspected: `wip/lead_vfx3.png`, `lead_final1.png`, `lead7.png`.
- `res://tools/tempest_reel.tscn`: 23 in-game shots (`--shots`, `--cam`, `--dusk`, `--tier`, `--grit`).
- Thrown hammer: tapered wake instead of a flat slab.
- Gates: parse, feel 52/0, sandbox 40 pass (before the wake change; parse 192/0 after it).
- Open: cape motion (worker running), then server rebuild + `odin` suite, hitch, full captures, docs, final gates.

## Stage 3d + gates (committed)
- Cape committed (359aaab); worker is doing one last round (cheaper, livelier in cruise).
- `server-test odin`: PASSED (hammer, grant, timer, end, friend, late joiner). Two earlier failures: first broken cape files, then a bot that started watching before it had loaded.
- Hitch: general list all < 71 ms; Tempest list worst 22.7 ms. Fixed a 180 ms freeze the first time any enemy hit a wall (effect was loaded in the fight, affects every hero).
- respawn_check, catalog (918 roles) run; islands running. Still to do: 2x `npm run check`, other server suites, final captures, docs.
- Note for Josef: the six heroes share a flight-boost ring effect that is thick and white; left alone.
- Islands 504/504 PASS. respawn 4/4 PASS.
- Cape round 2 (GPU-smoothed, 0.26 ms) REJECTED in game: flips up at idle, crumples in cruise, wraps forward in boost (`wip/lead8.png`). Sent back; the committed cape (359aaab, ~1.4 ms) is the safe fallback.

## Stages 4-5: FINAL, waiting for the playtest
- Cape accepted in idle, run, cruise, boost and leap (2ec37e9). Crater marks snap to the ground (7fbfbd1). Cape tunables and hot-reload proof (662350e). Server clock log and fixed `crew` test (a952a1e).
- Inspected: `build/review/tempest/final/sheet_*.png` (day, dusk, grit on/off).
- Tunables: `grit.json` → `tempest`: `tempest_audio_*`, `lmb_*`, `throw_*`/`return_*`/`recall_*`, `storm_*`, `leap_*`, `odinforce_*`, `helmet_*`/`eye_*`, `cape_*`.
- Licences: helm CC0 (Mint.gg), two thunder recordings CC-BY-3.0, see `docs/CREDITS.md`.

| Gate (2027-01-01, branch `tempestpass`) | Result |
| :--- | :--- |
| Parse check | 192 scripts, 0 failed |
| `npm run check`, two runs in a row on the final code | PASS x2 |
| `feel_pass_check` (headless and in a window) | 53/53 |
| `sandbox_check`, `respawn_check` | 40, 4/4 |
| Catalog | 918 roles OK |
| `node run.mjs islands` | 504/504 (before the cape and crater edits; island code untouched since) |
| Server build and suites `odin crew victory fall squad listen plane comedy scenes load` | all ok. Run at most two at a time: ten at once overload this PC and every one fails |
| `hitch.tscn`, 20 events | last full run worst 34.7 ms. One earlier run showed a single 86 ms frame at the report cards (80 ms limit); not seen in the two runs after it |
| `hitch.tscn -- --tempest` | worst 30.2 ms; cape 0.32 ms per frame |
| Windowed `--test-world` | exit 0, no script errors |

Open: nobody has listened to the storm sounds (candidates in `build/review/tempest/audio/`, notes in `candidates.md`); the thick white boost ring shared by all six heroes was left alone; the dust front is faint in daylight; the runes are procedural strokes.
