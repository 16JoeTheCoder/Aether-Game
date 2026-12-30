# 08 — Merge & Integration Checklist

Audience: **Claude** (lead wiring agent) with Antigravity for follow-up polish. Use top-to-bottom. Commands assume bash in `/home/main/Documents/Aether-Game` (main checkout) unless a different `workdir` is stated. `git` is on PATH in this Linux environment (AGENTS' Windows path note does not apply here).

---

## 1. Snapshot preconditions (verify before merging)

- [ ] Main checkout is on `main` at **`b152340`** and clean except the two untracked reference files:
  ```bash
  cd /home/main/Documents/Aether-Game
  git log --oneline -1              # expect: b152340 Pass 1B: playable game, heroes Tempest and Skein, titans Hive-Lord and Rift-Archon, smoke test
  git status --short                # expect only: ?? deepseek.md   ?? qwen.md
  ```
- [ ] Godot editor state understood: the user's Godot editor may be open on main `aether/`. Automate with `--headless` only; never delete `aether/.godot/`; never launch the GUI editor; on file-lock errors wait 5 s, retry once, else ask the user to close the editor briefly. (The worker rule "never run Godot in the main checkout" was for pair workers in worktrees; the wiring agent runs the AGENTS quick commands in main.)
- [ ] Read-only third-party tree `assets/fresh untouched assets/` is never written, moved or deleted.
- [ ] Every worktree HEAD / cleanliness re-checked (**mandatory — worktrees were still being written while the Bible was compiled; fix passes were active in `gate` and `e1-dwarves` at snapshot**):
  ```bash
  for d in /home/main/Documents/Aether-Game-worktrees/*/; do
    echo "$(basename "$d") | $(git -C "$d" branch --show-current) | $(git -C "$d" log --oneline -1) | dirty=$(git -C "$d" status --porcelain | grep -vE '^\?\? (deepseek|qwen)\.md$' | wc -l)"
  done
  ```
  Expected at snapshot (2026-12-28 ~21:05 UTC; dirty counts were still changing in gate/e1):

  | Worktree | Branch | HEAD | Dirty (excl. refs) |
  | :--- | :--- | :--- | :--- |
  | gate | `gate/house-wolf` | `6021b39` | **≥10 modified + 2 untracked tmp files** (still growing at snapshot) — fix pass writing on `house_01` destroyed state (`build_house_01.mjs`, both `house_01.json`, destroyed `_lod0/_lod1/_lod1_raw` GLBs, `house_01_validation.json`, `validation_report.json`, `tmp_plane_lod0.glb{,.import}`) — see §5.3 |
  | a1-homes | `pass1/a1-homes` | `809ada7` | 0 |
  | a2-civic | `pass2/a2-civic` | `c2e7a96` | 0 |
  | b1-work-a | `pass1/b1-work-a` | `8258b10` | 0 |
  | b2-work-b | `pass2/b2-work-b` | `2add959` | 0 |
  | c1-faith-a | `pass1/c1-faith-a` | `4932151` | 0 |
  | c2-defence | `pass2/c2-defence` | `16c0b95` | 0 |
  | e1-dwarves | `pass1/e1-dwarves` | `a7b93d7` | **≥76 modified** (still growing at snapshot) — fix pass rebuilding GLBs/metadata/renders; see §5.3 |
  | f1-world-a | `pass2/f1-world-a` | `e9a1140` | 0 |
  | f2-world-b | `pass2/f2-world-b` | `51610f7` | 0 |
  | f3-sky | `pass2/f3-sky` | `b33af83` | 0 |
  | f3-water | `pass2/f3-water` | `3f4bd8c` | 0 — committed + pushed (11 commits since `0229d79`), docs present (`decision.md`, `log.md`, `WATER_OBJECTS.md`); not yet in the independent QA audit register |
  | transition-audio | `pass2/transition-audio` | `9ddb733` | 0 |
  | asset-bible | `pass2/asset-bible` | `b152340` | docs only (`?? docs/`, lead commits) |
  | asset-viewer | `pass2/asset-viewer` | `b152340` | 0 — separate tooling branch created alongside the snapshot, no asset pair |
- [ ] Know the conflict topology found at snapshot (this is the single most important merge fact):
  - **Every branch except transition-audio, asset-bible and asset-viewer carries an inherited copy of the `gate` checkpoint** (`assets/models/gate/` 24 files + `aether/assets/models/pairs/gate/` 33 files + `assets/tools/asset-pipeline/gate/` 35 files = **92 files**, identical content `C` across all 11 branches). Only `gate/house-wolf` has the updated gate pair (`G`): **65 of the 92 files differ** between `C` and `G` (16 pair files, 24 layer-1 files, 25 tool/doc/render files). `d-creatures` exists only on `gate/house-wolf`, so it never conflicts.
  - **Every branch adds a root `PICKUP.md`** with different content (f3-sky's and f3-water's are unchanged from their fork point `0229d79`, so they merge cleanly once f2 is in). All other branches conflict add/add on `PICKUP.md` alone (zero game impact).
  - All branches forked from `b152340`; no branch is an ancestor of another. `pass2/f3-sky` and `pass2/f3-water` carry f2 history only up to `0229d79` (f2 later advanced to `51610f7` via Wave 2).
  - Nothing outside `assets/tools/asset-pipeline/pairs|gate|sfx`, `assets/models/...`, `aether/assets/models/pairs/...`, root `PICKUP.md`, and (transition-audio only) `.gitignore` + `assets/tools/asset-pipeline/package.json` is touched by any branch.

---

## 2. Recommended merge order

All asset branches are path-disjoint **except** the shared gate checkpoint copies and root `PICKUP.md`. Do **not** merge directly in worktrees; merge into the main checkout on `main`.

**Order used below (lowest conflict cost):**

1. **`pass1/a1-homes`** — first; brings root `PICKUP.md` into main without a conflict.
2. **`pass2/a2-civic`**
3. **`pass1/b1-work-a`**
4. **`pass2/b2-work-b`**
5. **`pass1/c1-faith-a`**
6. **`pass2/c2-defence`**
   - Steps 2–6 are independent (any order after step 1). Each will conflict **only** on `PICKUP.md`; resolve with `git checkout --ours PICKUP.md && git add PICKUP.md` (keeps the version already in main; or `--theirs` if you prefer the newer handoff note). Do not commit `deepseek.md` / `qwen.md`.
7. **`pass2/f1-world-a`** — references `res://assets/models/pairs/gate/house_01/house_01_{intact,damaged,destroyed}.tscn` (paths exist in the checkpoint copy already in main, and will be replaced by gate's final version in step 9). Conflicts: `PICKUP.md` only.
8. **`pass2/f2-world-b`** — Wave 2 (`51610f7`) included. Conflicts: `PICKUP.md` only.
9. **`pass2/f3-sky`** — must come **after f2** (forked from f2 at `0229d79`; merging before f2 would drag the pre-Wave-2 f2 snapshot into main). It touches only `pairs/f3-sky` paths and leaves `PICKUP.md` at the fork blob → **zero conflicts** if f2 is already merged.
10. **`pass1/e1-dwarves`** — merge takes committed `a7b93d7` (522/522); the dirty fix-pass files are *not* in the merge. Resolve `PICKUP.md`; preferably wait until the fix worker finishes and commits, or merge the committed state and accept it as-is (§5.3).
11. **`gate/house-wolf`** — **merge gate last** among the branches carrying the checkpoint, so the 65 C-vs-G add/add conflicts are resolved exactly once with gate's final content (wait for the fix worker to commit + validate, or merge committed `6021b39` and discard the WIP — §5.3):
    ```bash
    git merge --no-ff gate/house-wolf
    # expected conflicts: PICKUP.md + 65 gate-path files (both added)
    git checkout --theirs -- assets/models/gate aether/assets/models/pairs/gate assets/tools/asset-pipeline/gate
    git add -- assets/models/gate aether/assets/models/pairs/gate assets/tools/asset-pipeline/gate
    git checkout --ours PICKUP.md && git add PICKUP.md
    git status --short    # no unmerged paths left
    git commit -m "Merge gate/house-wolf: gate pair (house_01, wolf_mutated) + d-creatures, gate final"
    ```
    This brings d-creatures (12 stages; absent elsewhere), the final gate pair, and the gate/d-creatures tools, docs and renders. If you *must* merge gate earlier (e.g. gate → f1 narrative order), every later branch merge will raise the same 65 gate conflicts — resolve each time with `git checkout --ours -- assets/models/gate aether/assets/models/pairs/gate assets/tools/asset-pipeline/gate` (main already holds gate's final version), or `git merge -X ours <branch>` (safe only because branches are otherwise path-disjoint).
12. **`pass2/f3-water`** — committed at `3f4bd8c` (clean, pushed, docs `decision.md`/`log.md`/`WATER_OBJECTS.md`); merge after f2 (it sits on the same fork point `0229d79`; all its files are new under `pairs/f3-water`, so it applies cleanly). Optional: rebase onto `pass2/f2-world-b` or `main` first. It is the only pair not yet covered by the independent QA audit register — merging is safe for the build, flag it for the post-merge QA pass.
13. **`pass2/transition-audio`** — conflicts: none expected (`.gitignore` line, `package.json` script, `aether/assets/packs/audio/structure_*.wav`, `assets/tools/asset-pipeline/sfx/**`). Adds a tracked WAV exception.
14. **`pass2/asset-bible`** — docs only (`docs/asset_bible/*.md`); lead commits the working-tree docs then merges (or commits directly on `main`). No conflicts. (`pass2/asset-viewer`, if it produces tooling, is independent of all asset paths — merge it separately when ready.)

**Merge mechanics**: use `git merge --no-ff <branch>` per branch with a message naming the branch + HEAD; check `git status` after each; never `git add -A`; never merge a dirty worktree's uncommitted files (they are not part of the branch). After each merge, sanity-check no unwanted paths leaked:

```bash
git show --stat --oneline HEAD | tail -5
git diff --name-only HEAD~1 HEAD | grep -E '^(deepseek|qwen)\.md$' && echo "BAD: reference file committed"
```

**Why not one octopus merge**: `PICKUP.md` and the 65 gate-path files need a deterministic resolution (gate's version); sequential merges keep each conflict trivial and auditable.

**After the merges** (before Godot):
```bash
# Optional but recommended — drift check on the merged tree
cd /home/main/Documents/Aether-Game/assets
node tools/asset-pipeline/check-catalog.mjs            # expect unchanged: CATALOG OK 170 roles (274 paths)
cd ..
for p in gate a1-homes a2-civic b1-work-a b2-work-b c1-faith-a c2-defence e1-dwarves f1-world-a f2-world-b f3-sky f3-water; do
  node assets/tools/asset-pipeline/verify-glb.mjs --profile vcol "aether/assets/models/pairs/$p"
done
```
Expected `verify-glb` counts (verified read-only at snapshot): gate 12/12, a1 72/72, a2 32/32, b1 24/24, b2 42/42, c1 36/36, c2 64/64, e1 18/18, f1 26/26, f2 36/36, f3-sky 18/18, f3-water 20/20, d-creatures 48/48 — **448 GLBs total across all pairs, all passing**. (If the gate/e1 fix workers committed rebuilt GLBs, re-run their verify-glb and validators; counts stay the same.)

---

## 3. Per-branch validation commands and expected pass counts

Run in each branch's worktree (or in main after merge) **only if you need a fresh report** — every validator **rewrites** `assets/tools/asset-pipeline/pairs/<pair>/validation_report.json` and each `<id>_validation.json` in place (dirtying the tree). Committed reports already match the committed state at snapshot (with the gate/e1 caveats of §1/§5.3). `verify-glb.mjs` is read-only.

| Branch / pair | Validator command (from repo/worktree root) | Expected result | `verify-glb --profile vcol` | Renders in `…/renders/` |
| :--- | :--- | :--- | :--- | ---: |
| `gate/house-wolf` (gate) | `node assets/tools/asset-pipeline/gate/validate_gate.mjs` | `190/190` PASS (exit 0) | `12/12` | 25 |
| `gate/house-wolf` (d-creatures) | `node assets/tools/asset-pipeline/pairs/d-creatures/validate_creatures.mjs` | report `total 748, passed 748, failed 0` | `48/48` | 144 |
| `pass1/a1-homes` | `node assets/tools/asset-pipeline/pairs/a1-homes/validate_homes.mjs` | report `total_checks 864, failed 0, houses 9, wave1 6, wave2 3` | `72/72` | 83 |
| `pass2/a2-civic` | `node assets/tools/asset-pipeline/pairs/a2-civic/validate_civic.mjs` | `568/568` PASS (4 assets × 142) | `32/32` | 36 |
| `pass1/b1-work-a` | `node assets/tools/asset-pipeline/pairs/b1-work-a/validate_pair.mjs` | `PASS 278/278` | `24/24` | 26 |
| `pass2/b2-work-b` | `node assets/tools/asset-pipeline/pairs/b2-work-b/validate_b.mjs` | `788/788` PASS (445 wave 1 + 146 windmill + 149 sawmill + 48 mine_cart) | `42/42` | 44 |
| `pass1/c1-faith-a` | `node assets/tools/asset-pipeline/pairs/c1-faith-a/validate_faith.mjs` | `676/676` PASS (incl. Wave 2 `ruined_castle`, `crypt`, `graveyard`) | `36/36` | 38 |
| `pass2/c2-defence` | `node assets/tools/asset-pipeline/pairs/c2-defence/validate_c2.mjs` | `769/769` PASS (incl. barricades) | `64/64` | 64 |
| `pass1/e1-dwarves` | `node assets/tools/asset-pipeline/pairs/e1-dwarves/validate_dwarves.mjs` | `522/522` (6 looks) | `18/18` | 84 |
| `pass2/f1-world-a` | `node assets/tools/asset-pipeline/pairs/f1-world-a/validate_f1.mjs` | `259/259` PASS (+ `verify_glb` 26/26 in report) | `26/26` | 16 |
| `pass2/f2-world-b` | `node assets/tools/asset-pipeline/pairs/f2-world-b/validate_world.mjs` | `707/707` PASS (432 Wave 1 + 275 Wave 2) | `36/36` | 35 |
| `pass2/f3-sky` | `node assets/tools/asset-pipeline/pairs/f3-sky/validate_f3_sky.mjs` | `F3-SKY VALIDATION: PASS (720/720 checks, 9 assets)` | `18/18` | 20 |
| `pass2/f3-water` | `node assets/tools/asset-pipeline/pairs/f3-water/validate_f3_water.mjs` | report `524/524`, `ok: true` (10 assets) | `20/20` | 31 |
| `pass2/transition-audio` | `node assets/tools/asset-pipeline/sfx/build_structure_sfx.mjs --verify-only` | `SFX QC PASS: 11/11 tracks` (exit 0) | n/a | 11 waveform previews |
| `pass2/asset-bible` | docs only | — | — | — |
| `pass2/asset-viewer` | tooling (no asset pair) | — | — | — |

Notes:
- Line-1 of `validate_gate.mjs` etc. are `#!/usr/bin/env node`; run with `node <path>` from the worktree/repo root (validators resolve paths relative to their own location, so cwd usually does not matter — the PICKUP commands assume the worktree root).
- On Linux the f2-world-b **build** scripts' CLI guard can fail to fire (`import.meta.url === file:///...`); call the exported `run(which)` / `buildIcons()` / `buildPortraits()` through a tiny importer script if you need to rebuild f2 assets. Validators work directly. (PICKUP `f2-world-b`.)
- Validators overwrite reports; if you run them in merged main and do not want to commit refreshed reports, restore with `git checkout -- <report paths>`.
- Render inspection is already logged per pair (`log.md` / `PICKUP.md` / `QWEN_NOTES.md`); spot-check renders only where §5.3 flags open items (gate fix pass, e1 fix pass, f3-water QA review).

---

## 4. Post-merge Godot steps (main checkout)

Run from `/home/main/Documents/Aether-Game`. Headless only (editor may be open on `aether/`).

1. **Import** (creates `.godot` entries for every merged GLB/scene and `.wav.import` for the 11 `structure_*.wav`):
   ```bash
   godot --headless --path aether --import
   # or, serialised under a machine-wide lock:
   cd assets && node tools/asset-pipeline/godot-import.mjs && cd ..
   ls aether/assets/packs/audio/structure_*.wav.import | wc -l    # expect 11
   ```
   Watch for `ERROR` / missing-resource lines; fix before proceeding. Do not commit anything under `aether/.godot/`.
2. **Parse check**:
   ```bash
   godot --headless --path aether res://tools/parse_check.tscn
   # expect: PARSE CHECK total=102 failed=0   (102 at b152340; new scripts raise total)
   ```
3. **Smoke test** (full run ≈ 75 s; `npm run check` = parse + smoke):
   ```bash
   npm run check
   # expect: SMOKE TEST passed=23 failed=0 seconds=~75–85
   ```
   (Assets alone should not change the 23 verdicts; if you add `StructureController`/tests, the count goes up.)
4. **Catalog**: add the key blocks from `01_WIRING_AND_PIPELINE.md` §3.4 (structures, structure_props, world_objects, water_props, sky_objects, creatures, dwarves, village, icons, boss_portraits, audio.structure_*), then:
   ```bash
   cd assets && node tools/asset-pipeline/check-catalog.mjs && cd ..
   # expect: CATALOG OK <roles> roles (<paths> paths)   (baseline 170 roles / 274 paths)
   ```
   Every new path must exist in `aether/` first; do not add `f3-water` tags/paths until it is merged.
5. **Warmup additions** (`aether/scripts/core/warmup.gd`): structure state `PackedScene`s, one warm `StructureController` template, `CollapseFx.prewarm()`, 11 structure `AudioStream`s, collapse/metadata JSON caches, and any newly spawned sky/water/village/creature/dwarf scenes. Keep `_kept` references and `Warmup.release()` behaviour.
6. **Hitch check** (budget ≤ ~80 ms per event; add events to `aether/tools/hitch.gd` for the new paths):
   ```bash
   godot --path aether --resolution 1600x900 res://tools/hitch.tscn -- --quality 0
   # read every "HITCH <label> worst frame X ms" line; all ≤ ~80 ms; loading line reported separately
   ```
7. **Viewer spot renders** (real window, sequential, absolute `--out`; buildings/props use `--vcol`, skip `--vcol` for `d-creatures`, `wolf_mutated`, `f2-world-b` glow assets and `f3-sky` glow assets):
   ```bash
   godot --path aether res://tools/viewer.tscn -- \
     --model res://assets/models/pairs/a1-homes/house_cottage_small/house_cottage_small_intact_lod0.glb \
     --camera quad --vcol --out "$PWD/renders_check/house_cottage_small_intact.png"
   node assets/tools/asset-pipeline/verify-png.mjs renders_check/*.png
   ```
   Spot-check the merged gate `house_01_destroyed` (WIP decision) and one asset per family; delete `renders_check/` afterwards (never commit scratch).
8. **GLB contract re-check** on the merged tree (see §2 command loop; 448 GLBs total across pairs, all `vcol` pass).
9. **Do not run `sync-to-godot.mjs` without `--file` + `--out-dir`** (AGENTS rule 15); pair assets are already in the Godot mirror.

---

## 5. Integration checklists

### 5.1 Runtime transition pass (steps 1–10 with test gates)

Full design, data schema and code skeletons: `01_WIRING_AND_PIPELINE.md` §4.

- [ ] **1. Merged tree baseline** — all §4.1–4.3 gates green (`parse_check failed=0`, smoke 23/23, catalog OK, 448 GLBs verified). **Gate:** green.
- [ ] **2. SFX bank wiring** — merge `pass2/transition-audio`; import (11 `.wav.import`); copy `assets/tools/asset-pipeline/sfx/sfx_structure_manifest.json` → `aether/data/sfx_structure_manifest.json` (or bake recipe constants); add 11 `audio.structure_*` catalog tags. **Gate:** `check-catalog` OK; `build_structure_sfx.mjs --verify-only` 11/11; `AudioMixer.play_at("structure_collapse_burst_01", pos)` audibly plays in test world.
- [ ] **3. Collapse-story data** — generate `aether/data/structure_collapse.json` from `QWEN_NOTES.md` / `COLLAPSE_STORY.md` for the 34 four-state buildings (at least a1/a2/b1/b2/c1/c2 + gate `house_01` before enabling breaks; f1 outposts later). **Gate:** JSON valid; every `assets.<id>` exists in metadata; spot-check 4 entries against docs (`house_cottage_small`, `church`, `house_01`, `workshop`).
- [ ] **4. Catalog structure roles** — add `structures.<id>` (`meta` + state scenes) for the 34 four-state buildings (incl. `house_01`); add `structure_props.<id>` for f1 outposts and single-state f1/f2/c1 props/village; optionally `world_objects`, `water_props`, `sky_objects`, `creatures`, `dwarves`, `village`, `icons`, `boss_portraits`. **Gate:** `check-catalog.mjs` OK.
- [ ] **5. `StructureController` + `CollapseFx`** — add `aether/scripts/building/structure_controller.gd` and `aether/scripts/vfx/collapse_fx.gd` per `01` §4.3–4.4 (states pre-instantiated once; `_apply_state` toggles `visible` / `process_mode` / deferred collider `disabled`; set `LOD0.visibility_range_end = LOD1.visibility_range_begin`; set `StaticBody3D.collision_layer = 2`; no instantiate/free at break time). **Gate:** `parse_check failed=0`; place one structure in test world (`scripts/dev/test_world.gd`) and see all 4 states swap without errors.
- [ ] **6. Audio tuned path + mixer recipe** — add `play_at_tuned` + `play_structure_transition` to `audio_mixer.gd` (burst/rumble/debris/damage/build_complete/repair gains, offsets, pitch ±4–7 %); consider raising `VOICES` (14) or a dedicated structure pool. **Gate:** collapse layers line up with the 0.16 s swap (listen in test world).
- [ ] **7. Warmup + hitch** — extend `warmup.gd` (all state PackedScenes used at spawn, one warm controller template, `CollapseFx.prewarm()`, 11 streams, JSON caches); add a "structure collapse" event to `hitch.gd`. **Gate:** every `HITCH` label ≤ ~80 ms; loading unchanged.
- [ ] **8. HP/construction/repair + RPC** — `set_construction(1.0)` → `intact` (build_complete cue, swap 0.45 s); `apply_damage` via `PhysicsImpactBus` (`damageable` group, optional `player_built` meta) → `damaged` at `damaged_ratio` (0.6, swap 0.05 s) → `destroyed` at 0 HP (swap 0.16 s); `repair()` → `intact` at `heal_ratio` (0.95, repair cue, swap 0.12 s); host broadcasts `rpc_set_state(state_index, server_time_ms, fx_seed, kind)` once per transition (`@rpc("authority","call_local","reliable")`); deterministic seed = `hash([asset_id, instance_seed, state_index, server_time_ms])`. **Gate:** new smoke_test verdict (HP→states, collider/visibility toggles, single-player `call_local`), 24/24; two-peer test shows identical timing/pattern; no per-frame RPC.
- [ ] **9. World placement wiring** — one family at a time: f1 `village_dwarf` (after gate), f1 outposts/props, f2 lairs/landmarks/objects, f3-sky anchors (`SKY_OBJECTS.md`, shadows off, `+Z` toward play area, `sky_glow` bloom), f3-water props at `y = WATER_Y (-2.0)`, e1 dwarves + d-creature spawns. **Gate per family:** `hitch.tscn` ≤ 80 ms; smoke green; viewer/spot renders; collider layers correct (terrain layer 1, built layer 2 where required).
- [ ] **10. Polish pass** — tune per-size swap delays/VFX scale (`effect_scale`), burst variant selection (`suggested_burst`), camera shake strength/reach, audio balance vs. existing `slam`/`sonic_boom`; put tunables in `game_config.json` (`structures` section) rather than constants if others tune them. **Gate:** full checklist green; numbers logged in `PLAN.md`.

### 5.2 Asset-family registration checklist

| Family | Catalog keys | New code / consumers | Warmup | Notes |
| :--- | :--- | :--- | :--- | :--- |
| Transition audio (11 WAVs) | `audio.structure_*` (11) | `AudioMixer.play_at_tuned` + `play_structure_transition`; manifest copy to `aether/data/` | 11 streams | `.wav.import` created by import; tracked via `.gitignore` exception |
| 4-state structures (34: gate 1, a1 9, a2 4, b1 3, b2 5, c1 4, c2 8) | `structures.<id>.{meta,under_construction,intact,damaged,destroyed}` | `StructureController` + spawn + `structure_collapse.json` | all state scenes + template | colliders layer 2; LOD0 end-range fix |
| Two-state f1 outposts (3) | `structure_props.<id>.{meta,broken,rebuilt}` | `StructureController` (2-state variant) or simple visibility swap | both scenes | swap `broken` ↔ `rebuilt` |
| Single-state buildings/props (f1 `dwarf_shrine`, `ruined_church`, 4 props; c1 `ruined_castle`, `graveyard`; b2 `mine_cart`; f2 18 objects; c2 none) | `world_objects.<id>` / `structure_props.<id>` | placement in `WorldGenerator` / POI / village | scenes that spawn mid-run | `ruined_*` are landmarks (no states) |
| f1 `village_dwarf` layout | `village.<id>` | instancing at a SUNLIT_WILDS POI; gate must be merged; swap-in plots A/B/C for other pairs | village scene + referenced scenes | 146,114/150,000 tris incl. LODs, 60 colliders |
| f3-sky (9) | `sky_objects.<id>` | sky anchor in `EnvironmentController` / `WorldGenerator`; mood table per `SKY_OBJECTS.md` | spawned sky scenes | collider-free, shadows off, +Z front; glow via `sky_glow` |
| f3-water (10, when merged) | `water_props.<id>` | shoreline/POI placement at `y = WATER_Y`; pivot y=0 is waterline | spawned water scenes | wait for branch commit + docs |
| e1-dwarves (6) | `dwarves.<id>` | village/camp NPC spawns (12 embedded clips) | 6 models | capsule contract r 0.36 h 1.32, facing +Z |
| d-creatures (12) + gate `wolf_mutated` | `creatures.<id>` | critter spawns + stage escalation (s1→s2→s3 same individual); render without `--vcol` (emissive) | models | own skeletons (38–51 joints), 9 clips |
| f2 icons / boss portraits | `icons.<id>`, `boss_portraits.<id>` | map/HUD icons; lobby/boss cards | textures optional | portraits manifest keeps `placeholder: true` (validator) |

### 5.3 Outstanding visual fixes / WIP decisions

- [ ] **gate fix pass in flight at snapshot (10 modified + 2 untracked tmp files in worktree `gate`)** — a worker was re-authoring the `house_01` destroyed state (`build_house_01.mjs` charred rubble grade/palette + `burn`, `house_01_destroyed_lod0/lod1` + layer-1 `_raw`, regenerated `house_01.json` / `house_01_validation.json` / `validation_report.json`, plus `tmp_plane_lod0.glb{,.import}`). Snapshot observation: the modified `house_01.json` had `triangles_lod1: null` (committed values were 3313/6460/8092/2999) — verify it is restored. **Act on a re-check:** if the worker has committed a clean, validated state (gate `validate_gate.mjs` **190/190**, `verify-glb` 12/12, re-rendered destroyed quads inspected, `tmp_plane_*` removed, `triangles_lod1` present), merge that new HEAD. Otherwise merge committed `6021b39` (clean, 190/190, renders inspected) and discard the dirty WIP (`git -C …/gate checkout -- …` + delete `tmp_plane_*` after confirming with the lead). **Never merge a dirty worktree's files.**
- [ ] **e1-dwarves fix pass in flight at snapshot (76 modified tracked files)** — a worker was rebuilding all 6 looks (`build_dwarves.mjs`, probes, GLBs, metadata, validation JSONs, renders). Committed HEAD `a7b93d7` is Qwen's round-2 pass (522/522, 18/18, 84 PNGs; worker died on quota before final inspection/log). **Re-check:** if a clean validated commit landed (522/522, 18/18, renders inspected + logged), merge that HEAD; otherwise merge `a7b93d7` as-is (it is validated + rendered) or inspect/commit the WIP manually per the pair's PICKUP.
- [ ] **f3-water (now committed at `3f4bd8c`)** — docs (`decision.md`, `log.md`, `WATER_OBJECTS.md`) are committed; pair `log.md` records all 31 renders inspected OK and `verify-png.mjs` VALID; 524/524 and 20/20. **Open item:** it is the only pair not covered by the independent visual QA audit (`06_QA_AUDIT_REGISTER.md`) — schedule a QA review after merge; no blocking fix is known. Known weaknesses: `WATER_OBJECTS.md` §7.
- [ ] **QA audit register** — read `06_QA_AUDIT_REGISTER.md`; close any FATAL items it lists before or immediately after merge; accepted weaknesses (per-pair list in `01_WIRING_AND_PIPELINE.md` §6.1 and each pair's `QWEN_NOTES.md`/`PICKUP.md`) are documented as out of scope unless the lead promotes them.
- [ ] **Hard cuts** — do not scaffold Heroes #4–#5, Boss #4 Siege Chieftain, persistent save mode, or any other AGENTS hard cut. Asset reuse rules (AGENTS character rules 1–15) apply to any new character.
- [ ] **After any pair rebuild** — `godot --headless --path aether --import` (in that worktree), pair validator, `verify-glb --profile vcol`, re-render, `verify-png.mjs`; never hand-edit GLBs; gltfpack always `-noq -kn -km -si R` (never `-c/-cc/-cz`).

---

## 6. Quick command appendix

```bash
# --- Git / worktrees (read-only inspection) ---
cd /home/main/Documents/Aether-Game
git log --oneline -1
git status --short
for d in /home/main/Documents/Aether-Game-worktrees/*/; do
  echo "$(basename "$d") | $(git -C "$d" branch --show-current) | $(git -C "$d" log --oneline -1) | dirty=$(git -C "$d" status --porcelain | grep -vE '^\?\? (deepseek|qwen)\.md$' | wc -l)"
done

# --- Merge sequence (recommended) ---
# (merge each branch after checking it is clean; resolve PICKUP.md with --ours; gate last with --theirs on gate paths)
for b in pass1/a1-homes pass2/a2-civic pass1/b1-work-a pass2/b2-work-b pass1/c1-faith-a pass2/c2-defence pass2/f1-world-a pass2/f2-world-b pass2/f3-sky pass1/e1-dwarves; do
  git merge --no-ff "$b" || { echo "resolve (expected only PICKUP.md)"; break; }
done
# gate:
git merge --no-ff gate/house-wolf
git checkout --theirs -- assets/models/gate aether/assets/models/pairs/gate assets/tools/asset-pipeline/gate
git add -- assets/models/gate aether/assets/models/pairs/gate assets/tools/asset-pipeline/gate
git checkout --ours PICKUP.md && git add PICKUP.md
git commit -m "Merge gate/house-wolf: gate + d-creatures (final)"
# then: pass2/transition-audio (clean), pass2/asset-bible (docs), pass2/f3-water (only when committed)

# --- Asset checks (read-only) ---
cd /home/main/Documents/Aether-Game/assets && node tools/asset-pipeline/check-catalog.mjs && cd ..
node assets/tools/asset-pipeline/verify-glb.mjs --profile vcol aether/assets/models/pairs/<pair>
node assets/tools/asset-pipeline/verify-png.mjs path/to/*.png
node assets/tools/asset-pipeline/sfx/build_structure_sfx.mjs --verify-only

# --- Pair validators (per worktree/repo root; rewrite reports in place) ---
node assets/tools/asset-pipeline/gate/validate_gate.mjs                              # 190/190
node assets/tools/asset-pipeline/pairs/d-creatures/validate_creatures.mjs            # 748/748
node assets/tools/asset-pipeline/pairs/a1-homes/validate_homes.mjs                   # 864/864
node assets/tools/asset-pipeline/pairs/a2-civic/validate_civic.mjs                   # 568/568
node assets/tools/asset-pipeline/pairs/b1-work-a/validate_pair.mjs                   # 278/278
node assets/tools/asset-pipeline/pairs/b2-work-b/validate_b.mjs                      # 788/788
node assets/tools/asset-pipeline/pairs/c1-faith-a/validate_faith.mjs                 # 676/676
node assets/tools/asset-pipeline/pairs/c2-defence/validate_c2.mjs                    # 769/769
node assets/tools/asset-pipeline/pairs/e1-dwarves/validate_dwarves.mjs               # 522/522
node assets/tools/asset-pipeline/pairs/f1-world-a/validate_f1.mjs                    # 259/259
node assets/tools/asset-pipeline/pairs/f2-world-b/validate_world.mjs                 # 707/707
node assets/tools/asset-pipeline/pairs/f3-sky/validate_f3_sky.mjs                    # 720/720
node assets/tools/asset-pipeline/pairs/f3-water/validate_f3_water.mjs                # 524/524

# --- Godot (main checkout; headless only, editor may be open) ---
godot --headless --path aether --import
godot --headless --path aether res://tools/parse_check.tscn                                  # PARSE CHECK total=102 failed=0
godot --headless --path aether res://tools/smoke_test.tscn                                   # SMOKE TEST passed=23 failed=0 (~75 s)
npm run check                                                                                 # parse + smoke
godot --path aether --resolution 1600x900 res://tools/hitch.tscn -- --quality 0              # every HITCH <= ~80 ms
godot --path aether res://tools/viewer.tscn -- --model res://assets/models/pairs/<pair>/<id>/<id>_<state>_lod0.glb --camera quad --vcol --out "$PWD/renders_check/<name>.png"
godot --path aether res://tools/viewer.tscn -- --model res://assets/models/pairs/f3-sky/rift_moon/rift_moon_lod0.glb --camera iso --out "$PWD/renders_check/rift_moon.png"   # native materials, no --vcol
npm run dev                                                                                   # test world F1–F12
npm run quick                                                                                 # --quick-test
```

Windows note (from AGENTS.md): `git` is not on PATH there — use `C:\Program Files\Git\cmd\git.exe`; render `--out` paths must be absolute.
