# Feel Pass Cleanup — Missing Clips, Creature/Hero Stills Fixes & All Leftovers

**Status:** follow-up to the completed Feel Pass (`feelpass` @ `3317bb6`). The four main slices are committed and
all listed gates passed. This pass closes everything still open before merge. Untracked handoff file — never
commit `FEEL_PASS_LEFTOVERS.md`, `FEEL_PASS_PROMPT.md`, `JOSEF-PLAYTEST-NOTE.md`, `DEPLOY_SERVER_PROMPT.md`,
`CONTINUE_NEXT_PASS.md` or any other prompt/note file.

**Repo:** `/home/main/Documents/Aether-Game`, branch **`feelpass`** (`3317bb6`, 4 feel-pass commits on top of
`nextpass` = 7 ahead of `main` @ `49fa5b2`; Dec 30). Working tree clean except the untracked prompt/note files.
`feelpass` is not pushed, not merged; do **not** merge to `main` / push until Josef has playtested and the user
says go. Stay on `feelpass`, commit by file name per slice.

## Team & rules (same as the Feel Pass)

- **Lead / main = Neon 4 High** (`antigravity` / `gemini-4-neon`, `thought_level: high`): hard code, clip
  selection/retargeting logic, data fixes, audit, integration, gates, commits.
- **Workers = DeepSeek V4.1 Flash 1214 High** via T3 Code `delegate_task`:
  target `{ providerInstanceId: "opencode", model: "opencode-go/deepseek-v4.1-flash", options: { variant: "high" } }`
  or `{ providerInstanceId: "opencode", model: "vercel/deepseek/deepseek-v4.1-flash-1214", options: { variant: "high" } }`,
  runtimeMode `full-access`. **No fixed cap — run as many concurrent workers as independent owned-file slices justify.**
  Menial/isolated work, asset/animation authoring, tool/reel/doc updates, verification runs. Every brief: exact files
  owned, acceptance criteria, self-verification commands (parse_check, relevant tool/reel, throwaway
  `XDG_DATA_HOME`/`APPDATA`, inspect own captures + diff), return evidence. No commits by workers. Imports: lead only,
  serialized. Renders/QC/reels: `gdq --path aether ...` (machine-wide queue, start independent jobs together, no slots).
- Read `AGENTS.md`, `FEEL_PASS_PROMPT.md` (all three addenda), `HANDOFF.md`, `build/review/NOTES.md`,
  `decision.md`, `log.md`.
- Standing rules: strictly typed GDScript; tuning in `data/game_config.json`/`data/feel.json`; damage/knockback
  through `PhysicsImpactBus`; no global `Engine.time_scale`; native `Trail3D`; no Blender; no downloads; never
  write in `assets/fresh untouched assets/`; server has no art; old saves must load (`run_save_v1.dat` + v2/v3);
  pooled/zero-alloc effects in combat; new assets/effects registered in `warmup.gd`; hitch budget ~80 ms; no
  prompt/note files committed; commit by file name (`git add <files>`).

---

## 1. Creature & boss reel fixes (missing clips + stills defects — NOT yet done)

`build/review/NOTES.md` still lists these; none of them are in the Feel Pass diff. Fix the clip mapping /
playback / grounding in `aether/data/beasts.json`, `aether/scripts/ai/enemy_base.gd` (and creature anim code),
and author replacement clips via the generated-assets pipeline or code-driven pose if the pack has no usable
clip. Re-render `creature_reel` / `boss_reel` stills and check.

1. **`beasts.json` bug:** Apatosaurus `death` still points at `Armature|Stegosaurus_Death` — find the real
   Apatosaurus death clip (or author/retarget one); death must not shoot the neck vertical through the ground.
2. **Dinosaur deaths (upright/flip/sink):** T-rex (rears and falls backward — lead said reads fine, recheck
   only), Stegosaurus (attack frames 4–6 show stretched/distorted mesh; death stands upright), Triceratops
   (death flips upright), Velociraptor (death flips upright), Parasaurolophus (death dips below floor line).
   Ground/rotate/fade death poses correctly.
3. **Grazer deaths flattened/sunk:** bull, cow, deer, donkey, horse, horse_white, fox, stag, husky, shiba_inu,
   alpaca — death rows look flattened or sunk into the floor. Fix ground offset / pose. Alpaca attack also
   reads as a head bob with no lunge — give it a real lunge attack.
4. **Leech:** black slab rotates and clips through the body in attack and hit frames — fix its attack/hit pose.
5. **Dwarf asleep (people sheet 07):** body sinks partly into the floor in the sleep pose — fix.
6. **False alarms (leave alone):** Sentinel and riftling_b hovering shields, Dino Tyrant "semi-transparent"
   flash, T-rex fall.

## 2. Hero reel stills items & remaining missing clips

The Feel Pass added `punt_kick`, stronger `hit_react_*`, `long_fall_flail`, `carry_ally`, `superhero_landing`,
Tempest `tempest_drive_*` + upright flight, Rootcaller hover/flight, `ring_cage`, Hexhand `hex_staff_*` /
`card_flick_*`, `swing_release`. Verify the stills reels for all six heroes and close what remains:

1. **Tempest:** `call_strike`, `call_storm`, `call_bolt`, `aerial_exec_grab` look almost identical — make them
   distinct; `body_check` has no contact pose (hammer held high) — add a real contact pose; verify no remaining
   used swing/drive clip passes the hammer through the torso.
2. **Skein:** `knockdown` row has standing frames in the middle — fix; `swing_release` and `leap_launch` are the
   same crouch — differentiate.
3. **Rootcaller:** `rootquake`, `earth_launch`, `aerial_exec_grab`, `slam_dive` are the same crouch — distinct
   poses; casting poses distinct.
4. **Ringwright:** `slam_dive` vs `aerial_exec_grab` still close to `call_storm` — check/differentiate; confirm
   `ring_cage` reads now.
5. **Hexhand:** confirm staff no longer passes through the body (`swing_a` frame 4, `knockdown` frame 4) and
   the purple cloth no longer clips the torso (`web_shot`).
6. **Petrel:** `slope` pose — no slope handling visible on slopes; add a slope pose/blend.
7. **Still-missing clips/poses (author them — budget is open, no downloads):** slip onto back, one-foot hop,
   two-handed overhead raise, shoulder charge, two-palm blast, heave from ground, catch, wing attack, heavy
   titan walk, standing stagger (non-floor), quick get-up, tail swipe (Dino Tyrant), rope pull, staff
   strikes/vault, air flip, slope pose. Also from the Superpass log if still present: summoned imps show a
   T-pose for a moment; Rift Archon marches in its idle pose; Dino Tyrant lacks a real stagger/tail clip.
   Author via `HeroPoseBank` / generated animation clips (follow `ART_STYLE.md` and the generated pipeline);
   check with `hero_reel` / `creature_reel` / `boss_reel`.
8. **Remote animation parity:** verify every attack/action of all six heroes broadcasts to peers
   (`broadcast_anim`): Petrel flare/parry, micro-missiles, tractor grab/hurl; Tempest thunderclap/weapon recall;
   all six new `1/2/X` moves. Add missing calls + a parity check if feasible.
9. **Tool note:** `creature_reel` prints harmless RID-leak messages at exit — clean up if trivial.

## 3. World, systems & look leftovers

1. **Dwarf idle clip hitch on outpost reclaim** (known since next pass) — reproduce and fix.
2. **Guard patrol speed/gait:** `DwarfAlly.PATROL_SPEED = 2.4` (guards ×0.85); confirm walk/run stride matches
   speed after the gait fixes; guards should not look like they jog oddly.
3. **Sky / beacon / map:** verify no stray tall beams remain anywhere (skyline monolith columns, ping pillars,
   waypoint pillar, power cores), exactly one red beacon for the awake/marching boss mirrored on HUD compass,
   edge markers and map; map legend/labels clean at all zooms.
4. **Cutscenes over the new layout:** run `cutscene_reel.tscn` (all seven scenes) — opening fly-over, boss
   entrances, Colossus unlock, village falling, victory — fix any camera blocked by new village/airfield
   geometry or subtitle placement; `boss_entrance` subtitle must not cover the boss.
5. **Copy sweep:** remove leftover "compound", "ship's locker", "deck", "launch ring", "Wall of Share",
   "TAB locker", "Q/E/R/Z" hints from all UI/lobby/pause/map/prompts; HUD stays stripped down.
6. **Optional cheap wins now that authoring is allowed:** helmet on the trophy wall; mud + shallow-water patches.
7. **Performance:** run `tools/hitch.tscn` with the bigger village, +12 dwarves, 42 icons, new map — worst
   event must stay under ~80 ms; fix regressions via pooling/warmup; generation solo under 4000 ms.
8. **`npm run check` reliability:** the audit rerun of `npm run check` failed under its 8-way parallel load:
   `smoke world` V1 ("elf_warden does not sleep" etc.) and `smoke lobby` check 38 (generation 11,493 ms vs
   7,500 ms budget); `smoke_test --part=world` solo passed. Make `run.mjs check` deterministic — e.g. run the
   timing-sensitive smoke parts sequentially or isolate their timing assertions (do not just raise budgets);
   confirm two consecutive clean `npm run check` runs.
9. **Input/action cleanup:** `project.godot` still declares `ability_q`, `ability_e`, `refresh_r`, `stance_z`,
   `weapon_slot_3` (dead compatibility paths); `fire_repulsor`/`fire_missiles`/`weapon_slot_1/2` are reused by
   the new `1/2` contract — keep what the contract/tools need, remove the rest, and clean stale legacy names in
   `smoke_test.gd` KEYS / `hero_combat.gd` guarded paths only if safe (all gates must stay green).

## 4. Tools, captures and docs

1. **Refresh capture tools for the new game:** `ui_reel.gd`, `shot.gd`, `plane_reel.gd`, `hero_reel.gd`,
   `creature_reel.gd`, `boss_reel.gd`, `cutscene_reel.gd` — make sure they run against the new TitleScreen /
   lobby / save browser / loading screen / village / airfield / map, and regenerate the stills into
   `build/review/` for Josef (title/lobby/menu/saves/loading/stats/settings/map/hud, six hero reels, creatures,
   bosses, cutscenes, day/night).
2. **Docs:** `HANDOFF.md` still contains the old "What Is Built (Passes 1–12 …)" text (armory bays, launch
   ring, 6 dwarves), the old 10-step play checklist and the old "Missing animation clips" list — update to the
   real Feel Pass state, a new play checklist (sandbox, title/saves, six heroes 1/2/X, camera, plane, village/
   airfield, map/beacon, lobby/cards) and the current leftover list. Add this cleanup to `log.md`/`decision.md`/
   `PLAN.md`. `README.md` doc map check.
3. **`DEPLOY_SERVER_PROMPT.md` (untracked, never commit):** update step 5 join instructions ("TAB, address,
   password, Join" → the new title/lobby flow) and note the server must be rebuilt from the final branch;
   verify `npm run server:build` + `server_test.mjs` after changes.
4. **Final gates before handing back:** `npm run check` twice, `node run.mjs islands` (504/504), `server:build`
   + `server_test.mjs` (crew victory fall listen load comedy, timing-sensitive ones solo), `hitch.tscn`,
   `respawn_check`, `sandbox_check`, `feel_pass_check`, `boss_motion --part=0`, old fixture save, `check-catalog`.
   Commit each slice on `feelpass` by file name. Report gate table, what changed, captures, and anything left.
   **Do not merge `main` or push** until Josef has played it and the user says go.
