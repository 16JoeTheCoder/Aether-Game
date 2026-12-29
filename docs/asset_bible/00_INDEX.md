# Aether-Game Asset Bible — 00 Index

**What this is:** the complete integration reference for the **Aether-Game** asset branches built in Pass 2 (13 asset/audio branches across 15 worktrees, including `asset-bible` docs and the `asset-viewer` tooling worktree) and the next workstream (runtime structure-state transitions). It documents what exists on each branch, the real wiring surface on `main`, how every new asset family should be registered in `asset_catalog.json` / `warmup.gd`, the proposed transition-pass design (with GDScript skeletons and the new SFX bank), the QA audit register, and an ordered, copy-pasteable merge + integration checklist so Claude (lead wiring agent) and Antigravity can land everything safely.

**Snapshot:** 2026-12-28, ~21:05 UTC, compiled read-only from:
- main checkout `/home/main/Documents/Aether-Game` on branch `main`, HEAD **`b152340`** (`Pass 1B: playable game, heroes Tempest and Skein, titans Hive-Lord and Rift-Archon, smoke test`);
- all worktrees under `/home/main/Documents/Aether-Game-worktrees/` (`a1-homes`, `a2-civic`, `b1-work-a`, `b2-work-b`, `c1-faith-a`, `c2-defence`, `gate`, `e1-dwarves`, `f1-world-a`, `f2-world-b`, `f3-sky`, `f3-water`, `transition-audio`, `asset-bible`, plus `asset-viewer` created during the snapshot).

> **Live-tree caveat:** worktree workers were still writing when this was compiled — `gate` and `e1-dwarves` had active fix passes (uncommitted changes growing: gate ≥10 modified + tmp files, e1 ≥76 modified at 21:05), and `f3-water` was committed + pushed at `3f4bd8c` moments before snapshot. Every HEAD/cleanliness/validator number below is the snapshot value — **re-run the survey before merging** (§ "Re-checking HEADs").

## Re-checking HEADs and cleanliness

```bash
cd /home/main/Documents/Aether-Game
git log --oneline -1                                   # main HEAD
git branch -a --list 'pass*' '*gate*' '*bible*' '*viewer*'
for d in /home/main/Documents/Aether-Game-worktrees/*/; do
  n=$(basename "$d")
  echo "$n | $(git -C "$d" branch --show-current) | $(git -C "$d" log --oneline -1) | dirty=$(git -C "$d" status --porcelain | grep -vE '^\?\? (deepseek|qwen)\.md$' | wc -l)"
done
# per-pair committed validator counts (read-only read of the reports):
python3 - <<'EOF'
import json, os, glob
W='/home/main/Documents/Aether-Game-worktrees'
for f in sorted(glob.glob(W+'/*/assets/tools/asset-pipeline/*/validation_report.json') + glob.glob(W+'/*/assets/tools/asset-pipeline/pairs/*/validation_report.json')):
    d=json.load(open(f))
    s=d.get('summary') if isinstance(d.get('summary'),dict) else d
    print(f.split('/')[-4], '->', {k: d[k] for k in ('summary','total','passed','failed','ok','totals') if k in d})
EOF
```

The exact `deepseek.md` / `qwen.md` reference files at worktree roots are **never committed** (untracked in every worktree). Workers must not be active in a worktree when you merge it.

---

## Map of the Asset Bible files

Directory: `/home/main/Documents/Aether-Game-worktrees/asset-bible/docs/asset_bible/` (branch `pass2/asset-bible`, worktree HEAD `b152340`; the docs are in the working tree for the lead to commit).

| File | Author | Contents (actual / intended) | Status at snapshot |
| :--- | :--- | :--- | :--- |
| `00_INDEX.md` | this writer | What the bible is, snapshot + re-check commands, file map, quick counts, branch/worktree table, how to use | present (this file) |
| `01_WIRING_AND_PIPELINE.md` | this writer | `main` wiring surface (AssetResolver, asset_catalog.json + check-catalog rules, AudioMixer, Warmup, heroes/bosses/roster, world/POI/zones/environment, buildings/GameEvents/PhysicsImpactBus/Fx/VfxManager, tools), Pass 1A/1B inventory, pair directory conventions + metadata schema, proposed catalog key scheme, **runtime transition pass design + GDScript skeletons**, transition SFX bank, known gaps & risks | present |
| `02_BUILDINGS_HOMES_CIVIC_WORK.md` | parallel writer | Pair **a1-homes / a2-civic / b1-work-a / b2-work-b** — 22 static buildings/props (tris, colliders, footprints, states, collapse stories, weaknesses) | present |
| `03_FAITH_DEFENCE.md` | parallel writer | Pair **c1-faith-a + c2-defence** — church, chapel, bell_tower, crypt, graveyard, ruined_castle; watchtower, walls, gate_house, gate_leaf, barricades | present |
| `04_WORLD_AND_CHARACTERS.md` | parallel writer | **f1-world-a, f2-world-b, gate (+ d-creatures), e1-dwarves** — world props/landmarks/lairs, village layout, gate buildings, creatures, dwarf characters; notes dirty gate/e1 state | present |
| `05_SKY_WATER_SFX.md` | parallel writer | **f3-sky**, **f3-water**, **transition-audio (`structure_*` SFX)** — placements, waterline convention, SFX recipes/wiring | present |
| `06_QA_AUDIT_REGISTER.md` | parallel writer | Independent visual QA audit register (FATAL / weakness findings per pair, state of fixes) — **read this for visual quality status** | present |
| `07_*` | — | No `07_*` file existed in the directory at snapshot (number reserved / unused); check the directory before relying on it | absent at snapshot |
| `08_MERGE_AND_INTEGRATION_CHECKLIST.md` | this writer | Ordered merge checklist (conflict topology, per-branch validators, post-merge Godot steps, warmup/catalog registration checklists, transition-pass checklist, outstanding fixes, command appendix) | present |

Companion per-pair sources of truth (in each worktree): root `PICKUP.md`, `assets/tools/asset-pipeline/pairs/<pair>/{decision,log,HANDOFF,QWEN_NOTES}.md`, `COLLAPSE_STORY.md` (c1), `SKY_OBJECTS.md` (f3-sky), `WATER_OBJECTS.md` (f3-water), `renders/`, `validation_report.json`; and `assets/tools/asset-pipeline/sfx/{README.md,sfx_structure_manifest.json}` (transition-audio).

---

## Quick counts by pair / branch

Numbers verified at snapshot from committed `validation_report.json` / `PICKUP.md` and a read-only `verify-glb.mjs --profile vcol` pass over every worktree (448 GLBs total, all passing; 646 render PNGs across pair `renders/` dirs).

| Pair / worktree | Branch | HEAD | Tree (excl. ref files) | Assets | Validator (pass count) | verify-glb (`vcol`) | Renders | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- | ---: | ---: | :--- |
| **gate** | `gate/house-wolf` | `6021b39` | **dirty — fix pass writing** (10 modified + 2 untracked tmp) | `house_01` (4 states) + `wolf_mutated` | `validate_gate.mjs` **190/190** (committed) | 12/12 | 25 | destructive-state WIP uncommitted; see `06` & 08 §5.3 |
| **d-creatures** (same wt) | `gate/house-wolf` | `6021b39` | (same worktree) | `bull/stag/fox/husky_mutated_s1..s3` (12 stages) | `validate_creatures.mjs` **748/748** | 48/48 | 144 | committed by lead; visual pass PASS (`gate` commits `57f4717` etc.) |
| **a1-homes** | `pass1/a1-homes` | `809ada7` | clean | 9 buildings × 4 states: 6 houses + `stable`, `bathhouse`, `library` | `validate_homes.mjs` **864/864** | 72/72 | 83 | Wave 1 576 + Wave 2 3×96 |
| **a2-civic** | `pass2/a2-civic` | `c2e7a96` | clean | 4 buildings × 4 states: `elder_hall`, `tavern`, `healer_hut`, `storehouse` | `validate_civic.mjs` **568/568** | 32/32 | 36 | `refinery` built in b1 instead |
| **b1-work-a** | `pass1/b1-work-a` | `8258b10` | clean | 3 buildings × 4 states: `forge`, `aether_mine`, `refinery` | `validate_pair.mjs` **278/278** | 24/24 | 26 | |
| **b2-work-b** | `pass2/b2-work-b` | `2add959` | clean | 5 × 4 states (`workshop`, `market_stalls`, `granary`, `windmill`, `sawmill`) + `mine_cart` (1 state) | `validate_b.mjs` **788/788** | 42/42 | 44 | Wave 1 445 + windmill 146 + sawmill 149 + mine_cart 48 |
| **c1-faith-a** | `pass1/c1-faith-a` | `4932151` | clean | 4 × 4 states (`church`, `chapel`, `bell_tower`, `crypt`) + `ruined_castle` (`ruined`) + `graveyard` (1 state) | `validate_faith.mjs` **676/676** | 36/36 | 38 | Wave 2 3 assets |
| **c2-defence** | `pass2/c2-defence` | `16c0b95` | clean | 8 × 4 states: watchtower, wall_straight, wall_corner, gate_house, gate_leaf, barricade_stakes/cheval/cart | `validate_c2.mjs` **769/769** | 64/64 | 64 | barricades built W3 follow-up |
| **e1-dwarves** | `pass1/e1-dwarves` | `a7b93d7` | **dirty — fix pass rebuilding** (≥76 modified) | 6 looks: miner, smith, elder, guard, farmer, matron | `validate_dwarves.mjs` **522/522** (committed) | 18/18 | 84 | committed round-2 pass; fix pass mid-flight |
| **f1-world-a** | `pass2/f1-world-a` | `e9a1140` | clean | 9 asset dirs (`dwarf_shrine`, 4 props, 3 outposts broken/rebuilt, `ruined_church`) + **`village_dwarf` layout** | `validate_f1.mjs` **259/259** | 26/26 | 16 | village needs gate `house_01` tscn paths |
| **f2-world-b** | `pass2/f2-world-b` | `51610f7` | clean | 18 single-state 3D (`lair_easy/hard/deadly`, `lm_sunlit_wilds/basalt_canyons/crystal_highlands/ash_rift`, `waypoint_light_pillar`, `bridge_stone_arch`, `bridge_timber_rope`, `well`, `rock_arch`, `giant_roots`, `crystal_field`, `campsite`, `beast_nest`, `bone_pile`, `dwarf_workbench`) + `icons/` (6 SVG) + `boss_portraits/` (3 SVG+PNG, `placeholder: true`) | `validate_world.mjs` **707/707** | 36/36 | 35 | Wave 2 = 7 new objects (rock_arch … dwarf_workbench) |
| **f3-sky** | `pass2/f3-sky` | `b33af83` | clean | 9 sky objects (`rift_moon`, `moon_eclipse`, `sky_rift_tear`, 3 clouds, `sky_floating_isle`, `sky_aurora_arc`, `sky_constellation_shards`) | `validate_f3_sky.mjs` **720/720** | 18/18 | 20 | forked from f2 @ `0229d79`; `SKY_OBJECTS.md` spec |
| **f3-water** | `pass2/f3-water` | `3f4bd8c` | clean | 10 water props (`shipwreck_boat`, `sunken_arch_ruin`, `sea_stack_cluster`, `dock_ruin`, `lily_reed_cluster`, `drowned_statue_head`, `driftwood_debris`, `tide_lantern_buoy`, `sunken_obelisk`, `coral_crystal_garden`) | `validate_f3_water.mjs` **524/524** | 20/20 | 31 | committed + pushed (11 commits since `0229d79`), docs incl. `WATER_OBJECTS.md`; **not in independent QA audit yet** |
| **transition-audio** | `pass2/transition-audio` | `9ddb733` | clean | **11 WAVs** `structure_*` + generator `build_structure_sfx.mjs` + `sfx_structure_manifest.json` + `README.md` + 11 waveform previews | built-in `--verify-only` **SFX QC PASS 11/11** | n/a | 11 previews | not imported (no `.wav.import`), not wired; `.gitignore` exception + `sfx:structure` npm script |
| **asset-bible** | `pass2/asset-bible` | `b152340` | docs untracked (`?? docs/`) | this directory | — | — | — | lead commits |
| **asset-viewer** | `pass2/asset-viewer` | `b152340` | clean | separate tooling branch created alongside the snapshot (no asset pair) | — | — | — | independent |

**Asset totals:** 34 four-state structures (gate 1 + a1 9 + a2 4 + b1 3 + b2 5 + c1 4 + c2 8), 3 two-state f1 outposts, 27 single-state buildings/props/objects (f1 6 + c1 2 + b2 `mine_cart` 1 + f2 18), 9 sky objects, 10 water props, 6 dwarves, 12 creature stages + `wolf_mutated`, 1 village layout, 6 icons + 3 boss portraits, 11 tracked SFX.

---

## Branch / worktree table (merge-relevant)

| Branch | Worktree | Ahead of main | Clean? | What it contains | Merge notes |
| :--- | :--- | ---: | :--- | :--- | :--- |
| `pass1/a1-homes` | `a1-homes` | 16 commits | clean | Homes pair (9 × 4 states) | Merge first (brings root `PICKUP.md` without conflict) |
| `pass2/a2-civic` | `a2-civic` | 13 | clean | Civic pair (4 × 4 states) | conflicts only `PICKUP.md` |
| `pass1/b1-work-a` | `b1-work-a` | 12 | clean | Work A (`forge`, `aether_mine`, `refinery`) | conflicts only `PICKUP.md` |
| `pass2/b2-work-b` | `b2-work-b` | 16 | clean | Work B (5 × 4 states + `mine_cart`) | conflicts only `PICKUP.md` |
| `pass1/c1-faith-a` | `c1-faith-a` | 16 | clean | Faith A (4 × 4 states + 2 single-state) | conflicts only `PICKUP.md` |
| `pass2/c2-defence` | `c2-defence` | 12 | clean | Defence (8 × 4 states incl. barricades) | conflicts only `PICKUP.md` |
| `pass2/f1-world-a` | `f1-world-a` | 23 | clean | World A (shrine, props, outposts, `ruined_church`, `village_dwarf`) | references gate `house_01` tscn `res://` paths |
| `pass2/f2-world-b` | `f2-world-b` | 30 | clean | World B (18 single-state objects + icons + portraits) | merge before f3-sky / f3-water |
| `pass2/f3-sky` | `f3-sky` | 33 | clean | Sky (9 objects) | forked from f2 @ `0229d79`; clean merge after f2 |
| `pass2/f3-water` | `f3-water` | 33+ (11 since fork) | clean | Water (10 props) | forked from f2 @ `0229d79`; clean merge after f2 |
| `pass1/e1-dwarves` | `e1-dwarves` | 9 | **dirty (fix pass)** | Dwarves (6 looks) | merge committed or wait for fix commit — never merge dirty files |
| `gate/house-wolf` | `gate` | 19 | **dirty (fix pass)** | gate pair (`house_01`, `wolf_mutated`) + d-creatures (12) | **merge last among checkpoint-carrying branches** (see conflict topology in 08 §1–2) |
| `pass2/transition-audio` | `transition-audio` | 1 | clean | 11 structure SFX + generator + manifest + docs | no conflicts; `.gitignore` + package.json |
| `pass2/asset-bible` | `asset-bible` | 0 (+docs) | docs untracked | this bible | docs only; lead commits |
| `pass2/asset-viewer` | `asset-viewer` | 0 | clean | tooling | independent |

**Critical merge topology (details in `08` §1–2):** every branch except transition-audio / asset-bible / asset-viewer carries an identical inherited copy `C` of the gate checkpoint (92 files under `assets/models/gate/`, `aether/assets/models/pairs/gate/`, `assets/tools/asset-pipeline/gate/`), while `gate/house-wolf` has the final `G` — **65 of those 92 files differ**, so merging gate against any other branch raises 65 add/add conflicts. Resolve once by merging non-gate branches first (all identical `C` → no conflicts except root `PICKUP.md`) and **gate last**, taking `--theirs` for the three gate paths. Every branch also adds its own root `PICKUP.md` (add/add conflict after the first merge). Full ordered procedure + commands: `08_MERGE_AND_INTEGRATION_CHECKLIST.md` §2.

---

## How to use this bible (wiring agent)

1. **Read `01_WIRING_AND_PIPELINE.md` §1 first** — it is the concrete map of `main` at `b152340`: what `AssetResolver` does, what `asset_catalog.json` really contains (170 roles / 274 paths), how `AudioMixer` resolves tags, what `Warmup` preloads, how buildings/world/VFX/tools work. Nothing in the pair branches changes any of that.
2. **Then read the family volume** for the assets you are wiring: `02` (a1/a2/b1/b2 buildings), `03` (c1/c2 faith & defence), `04` (f1/f2 world, gate + creatures, dwarves), `05` (f3-sky, f3-water, transition SFX). Each gives per-asset numbers, states, colliders, placements, collapse stories, accepted weaknesses.
3. **Read `06_QA_AUDIT_REGISTER.md` before planning any visual fix**; it is the independent audit verdict, separate from the green numeric validators.
4. **Follow `08_MERGE_AND_INTEGRATION_CHECKLIST.md` top-to-bottom.** Step 1 (preconditions) + §2 (merge order + conflict resolution) get a clean merged tree; §4 (import, parse check, smoke, catalog, warmup, hitch, viewer) verifies it; §5 gives the transition-pass 10-step plan and per-family registration checklists.
5. **Registration rule of thumb** (01 §3.4): audio tags are catalog-only (`audio.<tag>` → playable through existing `AudioMixer.play_at` / `play_ui`, plus warmup for the first-play hitch); **everything else needs both a catalog entry and new consumer code** — no current runtime code reads `structures.*`, `world_objects.*`, `sky_objects.*`, etc. `check-catalog.mjs` fails if any catalog path does not exist on disk in `aether/`.
6. **Runtime transition pass** (not implemented): 01 §4 contains the full design — `StructureController` pre-instantiating all state scenes once (swap = `visible` + `process_mode` + deferred `CollisionShape3D.disabled`), LOD via `visibility_range`, HP/construction-driven state, collapse VFX masked timing (burst t=0, swap ≈ 0.16 s, debris ≈ 0.12 s, settle 2–3 s; pooled `GPUParticles3D`, no `RigidBody` spawns), host-authoritative single RPC with `(state, server_time_ms, fx_seed)`, audio recipe from `sfx_structure_manifest.json` via a new tuned `AudioMixer` path, `structure_collapse.json` schema, and clean `StructureController` / `CollapseFx` / `AudioMixer` skeletons.
7. **Hard rules that never change** (AGENTS.md + `assets/AGENTS.md`): never write in `assets/fresh untouched assets/`; never edit/delete `aether/.godot/`; headless Godot only in main (editor may be open — wait 5 s / retry once on locks); `sync-to-godot.mjs` only with `--file` + `--out-dir`; `gltfpack` always `-noq -kn -km -si R`; custom GLBs are vertex-colour only (documented emissive exceptions: `wolf_mutated`, d-creatures, f2/f3 glow accents rendered without `--vcol`); `Roster` hero/boss order is the network id (append only); never commit `deepseek.md` / `qwen.md`; hard cuts stay cut (Heroes #4–#5, Boss #4 Siege Chieftain, persistent save, etc.).

**Conventions used across the bible:** paths are relative to a repo/worktree root (`aether/` is the Godot project, `res://` = `aether/`); "tris" are LOD0 triangles unless stated; "states" are `under_construction`, `intact`, `damaged`, `destroyed` unless the asset is listed with `broken`/`rebuilt` or a single state; "metres from pivot" collapse coordinates follow each pair's metadata axes (`+Y` up, `+Z` = door/entrance side, `+X` = right/east). Where this bible proposes new catalog keys, data files, scripts or code, it is marked **proposed** / "not implemented".
