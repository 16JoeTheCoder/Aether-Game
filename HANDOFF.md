# HANDOFF: Iron Aether Swarm — Tempest Deep Pass (`tempestpass`)

Tempest is rebuilt: hammer combo (LMB), hunting throw and haul (RMB), Stormcall (Q), Sky-Leap (E), Odinforce (X), cape, helm, lightning, storm sounds. Try it with `npm run sandbox`. Tune it in `aether/data/grit.json` → `tempest` (reloads while the sandbox runs). Captures: `build/review/tempest/final/`.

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

---

# Earlier: Feel Pass + Cleanup (`feelpass`)

**Start:** `npm run sandbox` (flat-plane Sandbox Arena & Tuning Lab) | `npm run dev` (test world, F1–F12) | `npm run game` | `npm run quick` (10-minute compressed run) | `npm run check` (parse + pacing + 6 smoke parts)

## Gate table

All gates freshly verified on branch `feelpass` after Slices 1–4 (`8160b1a`), with `server_test` suites and `hitch.tscn` run solo and `npm run check` confirmed on two consecutive clean runs:

| Gate (2026-12-30, branch `feelpass`) | Result |
| :--- | :--- |
| Parse check (`parse_check.tscn`) | PASS: 184 scripts, 0 failed |
| Catalog check (`check-catalog.mjs`) & asset pipeline (`smoke-test.mjs`) | PASS: 905 roles (1039 paths); `SMOKE TEST PASS` |
| Pacing simulation (`survival_sim.tscn`) | PASS: 5/5 profiles, 0 failed |
| `npm run check` — 2 consecutive clean runs (parse + rules + 6 smoke parts: `lobby world fight saves plane ends`) | PASS ×2: `CHECK PASSED` both runs; 52/52 checks (world gen 3463 ms / 3497 ms; V1 15 villagers; old fixture `run_save_v1.dat` loads) |
| `respawn_check.tscn` (Stage 0) | PASS: 4/4 (load-in, fatal respawn, underground recall, hero swap) |
| `sandbox_check.tscn` (Stage 1) | PASS: 27/27 (flat arena, instant 6-hero switch, Mark/auto-level, targets, terrain `ground_point`, no save) |
| `feel_pass_check.tscn` (Stages 2–7 + Addendum 1B + Cleanup) | PASS: 39/39 (all 6 heroes `1/2/X`, superhero landing, Tempest drive/flight, Skein swing, co-op scaling, effect gating, Esc solo pause, 10 local slots + v1 fixture, 23 authored clips, `beasts.json` fixes, 6-hero `broadcast_anim` parity) |
| `boss_motion.tscn --part=0` (+ parts `1`, `3` verified) | PASS: 0 failed (upright humanoid titan stagger, Dino Tyrant & Rift Archon checks) |
| `node run.mjs islands` (`IslandPlan` v3) | PASS: 504/504 seeds (`failed=0`, `tries_per_island=1.00`, avg 571–633 ms) |
| `hitch.tscn -- --quality 0` (solo, 1600×900, 20 events) | PASS: worst frame **32.9 ms** (<80 ms budget; `outpost reclaim` 18.8 ms, `mass death` 31.4 ms, `ASHEN_COLOSSUS` 32.3 ms, `RIFT_ARCHON` 32.9 ms) |
| Exported Linux server (`npm run server:build`) + sequential `server_test` (`crew`, `victory`, `fall`, `listen`, `load`, `comedy`) | PASS: all 6 suites `ok` (`SERVER TEST PASSED`) |

**Not verified (only Josef can judge):** hands-on flight/swing/camera feel, animation timing by eye, sound balance by ear, visual polish of the new 3D Lobby / Save Browser / Loading Screen / Front Airfield in a live window, and real human co-op.

## What is built (Feel Pass + Cleanup)

- **6 heroes on one control contract:** Petrel, Tempest, Skein, Ringwright, Rootcaller, Hexhand — `1/LMB` attack 1, `2/RMB` attack 2, `X` ultimate tap (visual + audio ready alert), `F` contextual interact/revive/grab/finisher, `M` map, `Esc` solo pause & Field Commands (no Q/E/R/Z/3). Tuning lives in `aether/data/feel.json` (5-tier Unified Feel Spec) and `aether/data/game_config.json`.
- **Sandbox Arena & Tuning Lab (`npm run sandbox`):** flat-plane test world with instant 6-hero switch, Mark/auto-level, target dummies, live feel sliders and boss spawn (no save). Enemy crowd cap `MOB_CAP = 12` with the co-op "helplessness that scales" curve and varied ragdoll/gore/effect spectacle gating.
- **Living Village Home & world:** open-air cobblestone village square with Hero Showcase, Village Deploy Bell, Dwarf Smithy repair bench, Trophy Board, warm night windows, +12 village dwarves and raids; wider `IslandPlan` v3 village; paved front airfield at `z=114` with the real `DwarfPlane` flight model (throttle, bank-to-turn, stall, instruments, crash-rebuild); single red active-boss sky beacon; cohesive parchment World Map (`M`).
- **Front end:** 3D animated Lobby (`TitleScreen`) framing the live heroes with `hero_cards.json` + 42 procedural `IconKit` icons, real `LoadingScreen`, 10 local singleplayer save slots (`user://sp_slot_NN`) with old `run_save_v1.dat` compatibility, plus Stats and Settings overlays.
- **Creature, boss & hero reel fixes:** grounded dinosaur and grazer deaths, real Apatosaurus death, Alpaca lunge, fitted Leech carapace, lifted dwarf sleep, distinct hero poses for every previously shared crouch, all previously missing clips authored in `HeroPoseBank` / `BeastPoseBank`, and 6-hero `broadcast_anim` parity.
- **Still in place from earlier passes:** 8 bosses (3 core win + 5 optional challenge), 5 mutated dismemberable beast species, 34 destructible/repairable structures, 3 reclaimable outposts, 1–5P host-authoritative co-op, 2-hour run cap.

## Play checklist for Josef

Only you can judge feel, timing, sound and looks. The tests cover rules, not taste.

1. **Sandbox & combat feel.** Run `npm run sandbox`; switch through all six heroes and try `1/LMB`, `2/RMB`, `X` (watch the ready alert) and `F` finisher / punt kick on targets. Move the Tuning Lab sliders.
2. **Title screen, 3D lobby, cards & saves.** On a normal start pick a hero card and try **NEW RUN**, **WALK VILLAGE / CO-OP**, **LOAD GAME** (10 local slots + legacy save), **CONTINUE**, **STATS**, **SETTINGS**. In singleplayer press `Esc` to confirm the world freezes (`PAUSED`), save/load a local slot and try Field Commands; in co-op `Esc` opens the running-world menu.
3. **Camera & hero movement.** Smooth damped third-person camera on every hero. Petrel: double-Space three-point superhero landing. Tempest: forward hammer drive and upright flight. Skein: 1-tap mid-air pendulum swing (no time slow).
4. **Village Home.** Walk the open square: Hero Showcase, Village Deploy Bell, Dwarf Smithy repair bench (`F`), the +12 dwarves, trophy board — then a raid and night windows.
5. **Front Airfield (`z=114`).** Walk up the ramp, `F` at the yoke, fly: throttle, bank-to-turn, stall, instruments; `F` to leave the yoke, `F` at the door. Crash it and watch the rebuild.
6. **Map & bosses.** `M` opens the parchment World Map; confirm exactly one red sky beacon marks the awake/marching boss (mirrored on compass and map). Run boss entrance, fight, death and victory cutscenes; hold `F` to skip one.
7. **Cooked armor, air-catch, props & report cards.** Let a titan crack your plates; get thrown, steer and press jump before the ground; with a friend catch them in the air and kick them with `F` (`Shift + F` when they are down); jump on an awning, a mushroom cap and a bounce pad; smash crates; read the report cards.
8. **Co-op / animation parity.** Two PCs: on the title screen press **WALK VILLAGE / CO-OP**, open the village menu (`Esc`), then use **Host** or enter the address and room password and press **Join** (dedicated server steps are in `DEPLOY_SERVER_PROMPT.md`). Confirm the party strip and IN USE hero cards update, and that every hero's `1/2/X` moves play remotely on the other screen.

## Animation clips status

The previously missing clips and poses have been authored in `HeroPoseBank` (`aether/scripts/player/hero_pose_bank.gd`) and `BeastPoseBank` (`aether/scripts/ai/beast_pose_bank.gd`): punt kick, stronger hit reactions, long-fall flail, carry/catch, superhero landing, Tempest drive/flight and distinct calls, Skein swing release/knockdown, Rootcaller hover/flight, Hexhand staff/vault, heavy titan walk/stagger, grounded dinosaur and grazer deaths, Apatosaurus death, Alpaca lunge, Leech attack/hit, lifted dwarf sleep and more. Only Josef can judge motion, timing and sound by eye and ear.

Review sheets with keep/redo notes live in `build/review/` (not in git): `reels/heroes/`, `reels/creatures/`, `reels/bosses/`, `reels/people/`, `cutscenes/`, `captures/` and `NOTES.md`.

## Notes

- Voices are babble until recordings go in through `voice-booth/index.html`.
- Untracked prompt/note files in the repo root (`FEEL_PASS_PROMPT.md`, `FEEL_PASS_LEFTOVERS.md`, `DEPLOY_SERVER_PROMPT.md`, `CONTINUE_NEXT_PASS.md`, `JOSEF-PLAYTEST-NOTE.md`, etc.) are local working notes — never stage or commit them.
