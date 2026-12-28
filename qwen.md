# qwen.md — Qwen 4 Max visual takeover (Aether-Game, Wave 1)

**Role:** You are **Qwen 4 Max**, the visual lead with the final say on looks, running a team of **5 Qwen 4 Max workers** (one per workstream below). Qwen has unlimited usage; do this thoroughly.

**Your job:** the DeepSeek workers built the backbone (build scripts, proportions, splits, colliders, LODs, triangle budgets, metadata, validators) in 10 git worktrees. Every asset so far was validated **numerically**, most were never rendered. You take each worktree's assets to the quality bar: render → inspect every PNG → fix fatal/placeholder looks → polish shapes & materials → rebuild with the existing scripts → re-validate → re-render → commit + push.

**Cold-start rule (keep it cheap):** read **this file only**, then for each pair you work on read ONLY its `decision.md`, `HANDOFF.md` and (if needed) `log.md` in `assets/tools/asset-pipeline/pairs/<pair>/`. Do not explore the repo, git history, other pairs' files, root `PLAN.md`/`HANDOFF.md` or the build pack. Open `assets/tools/asset-pipeline/gate/MODEL_TEAM.md`, `assets/AGENTS.md` or `assets/tools/asset-pipeline/README.md` only if something here is unclear. Everything else you need (worktree, branch, assets, scripts, validator, weak points, rules) is in this file and those 2–3 pair notes.

> `qwen.md` is a reference file copied into every worktree root. Never commit it.

---

## 1. Where everything is

All worktrees live under `C:\Users\Josef\Documents\Aether-Game-worktrees\`. Each is a full git checkout on its own branch, already pushed to `origin`, with `assets\fresh untouched assets` junctioned (READ-ONLY) and `aether\.godot` pre-imported.
**Never work in the main checkout `C:\Users\Josef\Documents\Aether-Game`** (Josef's Godot editor is open there — do not touch its `.godot`, its files, or run Godot in it).

Every worktree also contains the inherited gate checkpoint files (`assets/tools/asset-pipeline/gate/`, `assets/models/gate/`, `aether/assets/models/pairs/gate/house_01`, `.../gate/wolf_mutated`, `pairs/d-creatures/` from the checkpoint). In all worktrees **except `gate`**, ignore the `gate/` assets — they are base copies from the shared checkpoint. Only edit the pair folders assigned to you.

| Worktree dir | Branch | HEAD | Pair folder (`pairs/<x>/`) | Delivered assets |
| :--- | :--- | :--- | :--- | :--- |
| `gate` | `gate/house-wolf` | `5ce1a24` | `gate` + `d-creatures` | `house_01` (4 states); `wolf_mutated`; `bull_mutated_s1..s3`, `stag_mutated_s1..s3`, `fox_mutated_s1..s3`, `husky_mutated_s1..s3` |
| `a1-homes` | `pass1/a1-homes` | `3c13c25` | `a1-homes` | `house_cottage_small`, `house_longhouse`, `house_townhouse`, `house_farmhouse_l`, `house_gabled_town`, `house_timber_hall` (4 states each) |
| `a2-civic` | `pass2/a2-civic` | `6d41c89` | `a2-civic` | `elder_hall`, `tavern`, `healer_hut` (4 states each) |
| `b1-work-a` | `pass1/b1-work-a` | `450ccd7` | `b1-work-a` | `forge`, `aether_mine` (4 states each) |
| `b2-work-b` | `pass2/b2-work-b` | `d0e1dae` | `b2-work-b` | `workshop`, `market_stalls`, `granary` (4 states each) |
| `c1-faith-a` | `pass1/c1-faith-a` | `e61985a` | `c1-faith-a` | `church`, `chapel`, `bell_tower` (4 states each) |
| `c2-defence` | `pass2/c2-defence` | `57ed60c` | `c2-defence` | `watchtower`, `wall_straight`, `wall_corner`, `gate_house`, `gate_leaf` (4 states each) |
| `e1-dwarves` | `pass1/e1-dwarves` | `b92235c` | `e1-dwarves` | `dwarf_miner`, `dwarf_smith`, `dwarf_elder`, `dwarf_guard`, `dwarf_farmer`, `dwarf_matron` |
| `f1-world-a` | `pass2/f1-world-a` | `46a4eee` | `f1-world-a` | `dwarf_shrine`, `prop_lantern_post`, `prop_banner_post`, `prop_well`, `prop_barricade`, `outpost_watchpost` (broken+rebuilt), `outpost_supply_depot` (broken+rebuilt), `outpost_signal_post` (broken+rebuilt) |
| `f2-world-b` | `pass2/f2-world-b` | `856ebe8` | `f2-world-b` | `lair_easy`, `lair_hard`, `lair_deadly`, `lm_sunlit_wilds`, `lm_basalt_canyons`, `lm_crystal_highlands`, `lm_ash_rift`, `waypoint_light_pillar`, `bridge_stone_arch`, `bridge_timber_rope`, `well`, `icons/` (6 SVG), `boss_portraits/` (3 SVG+PNG) |

Per pair, the three mirrors:
- **Godot-ready:** `aether/assets/models/pairs/<pair>/<asset>/` — `<asset>_<state>.tscn` (or `<asset>.tscn`), `*_lod0.glb`, `*_lod1.glb` (creatures also `*_limbs.glb`, `*_dismembered.glb`), `.import`, `<asset>.json`, `<asset>_validation.json`.
- **Layer-1 intermediates:** `assets/models/pairs/<pair>/<asset>/`
- **Tools/scripts/notes/renders:** `assets/tools/asset-pipeline/pairs/<pair>/` — build scripts, `validate_*.mjs`, `decision.md`, `log.md`, `HANDOFF.md`, `renders/`.

**Needs a first import before rendering (no `.import` yet):** `c2-defence`, `f1-world-a`. Run `godot --headless --path aether --import` in the worktree first.

---

## 2. Rules — what Qwen may edit and must not touch

From `MODEL_TEAM.md` and `assets/AGENTS.md`:

- **Qwen edits only the shape and material steps** in the build scripts: palettes (`P`, `PAL_*`, kit colour grades), shape/material helpers (`add*`, `build*` composition details, trims, bevels, windows, clutter, glow/emissive primitives, wear/moss/damage dressing), colour/wear and — for characters — pose/clip delta curves and bolt-on placement.
- **Do NOT touch:** layout constants and footprints, collider arrays / clearance contracts, dismemberment `CUTS`/`REGIONS`/split tables, skinning/LBS math, LOD logic, metadata/scene writers, validator thresholds, budget checks, `gltfpack` flags, sync/emit helpers. Every pair's `decision.md`/`HANDOFF.md` names its forbidden symbols — obey it.
- **After ANY edit, re-run the pair's build script(s)** so GLBs, LODs, scenes, metadata regenerate from the scripts (never hand-edit a GLB), then `godot --headless --path aether --import` in that worktree, then the pair validator and `verify-glb.mjs`, then re-render. Nothing may go stale.
- **Budgets (triangles, enforced by scripts/validators):** house 15k (elder_hall/tavern 18k), church 30k, chapel/bell tower 15k, animal 15k, dwarf 12k, boss 60k, village 150k with LODs. Stay under; if you need room, remove something.
- **GLB contract:** custom GLBs are vertex-colour only (`--profile vcol`), white factor, no textures; a few assets (e.g. `d-creatures`, some `f2-world-b` pieces) keep one emissive accent material — their `decision.md` says so. `gltfpack` is always `-noq -kn -km -si R`; never `-c/-cc/-cz`.
- **Read-only:** `assets\fresh untouched assets` (never write/move/delete/create). Never edit `aether/data/asset_catalog.json`, `aether/scripts/**`, `aether/scenes/**`, `aether/tools/**`, gameplay code, or another pair's folders. No gameplay scripts. Never merge to main.
- **One worker per worktree/branch.** Never let two Qwen workers edit the same worktree at the same time.
- **Git:** stage files **by name** (never `git add -A`); commit after every asset (message says what changed); push with `& 'C:\Program Files\Git\cmd\git.exe' push` (upstream already set). Leave the tree clean. Do not commit `qwen.md`. File-lock errors: wait 5 s, retry once.

### Quality bar
Medium poly, not blocky low poly. Readable silhouette at 60 m, layered detail up close, bevelled edges, material variation (stone, wood, metal, fur/hide), wear and damage that tells a story. Stylized matte, **roughness 0.68–0.85**. Redo anything that looks like a placeholder. Fix the specific "still weak" items listed in each pair's `decision.md`, `log.md` and `HANDOFF.md`.

---

## 3. Render protocol (do this for EVERY asset)

1. Once per worktree: `godot --headless --path aether --import` (needed after new GLBs / first time in c2, f1).
2. Non-headless PNG capture (a Godot window opens ~10 s; one at a time, stagger across your own worker — don't run 5 captures on one machine at once):

```powershell
godot --path aether res://tools/viewer.tscn -- --model res://assets/models/pairs/<pair>/<asset>/<asset>_intact_lod0.glb --camera quad --out C:/Users/Josef/Documents/Aether-Game-worktrees/<wt>/assets/tools/asset-pipeline/pairs/<pair>/renders/<asset>_intact_quad.png
```

   Flags: `--camera quad` (front/side/iso/back in one PNG) or `front|side|iso|back`; `--clip <name> --time <sec>` for animations; `--yaw <deg>`; `--vcol` forces the white vertex-colour override + COLOR_0 audit (use for buildings/props/dwarves/creatures unless the pair's `decision.md` says to keep native materials — e.g. `d-creatures` and some `f2-world-b` assets must render **without** `--vcol` so the emissive crystals/eyes/glow show).
3. **What to render:**
   - Buildings (4 states): `<asset>_{under_construction,intact,damaged,destroyed}_quad.png` — every state.
   - Creatures (wolf, bull, stag, fox, husky): quad of every stage, plus **one frame strip per clip** for all 9 clip names (`idle, stalk, run, howl, charge, pounce, hit, knockdown, death`) — sample 4–6 times across each clip (separate PNGs or one strip; composite if you like).
   - Dwarves: quad of each look + frame strip for `idle, walk, run, mine, carry, cower, cheer, repair, talk, attack, hit, death` (all 12 clip names; at least idle/walk/mine/cheer/cower/carry/repair full strips).
   - World assets: quad per state/variant (outposts: broken + rebuilt; walls/gates/leaves: all 4 states; lairs/landmarks/bridges/well/pillar/shrine/props: quad; icons & boss portraits: open the SVG/PNG).
4. **Actually open and look at every PNG** (don't just generate it). Record PASS/FAIL + fixes in the pair's `log.md`; save all renders in `assets/tools/asset-pipeline/pairs/<pair>/renders/` and commit them.
5. If the viewer says `model not found or not imported`, run `godot --headless --path aether --import` again. `node assets/tools/asset-pipeline/verify-png.mjs <png>` checks PNG structure.
6. After fixing and rebuilding, re-render the changed views so the committed renders match the final GLBs.

---

## 4. The Qwen team — 5 workers, each a longer scope

Spawn **5 Qwen 4 Max subagents** (model `alibaba-token-plan/qwen4-max`), one per row. Give each worker: this file's §1–§3 + its row below + the "Your worktree" details (its `decision.md`/`log.md`/`HANDOFF.md`). Max 5 concurrent; each owns its worktrees/branches exclusively.

| Worker | Theme | Worktrees (do in this order) | Scope |
| :--- | :--- | :--- | :--- |
| **Q1** | Homes & civic | `a1-homes` → `a2-civic` | 6 houses + `elder_hall`, `tavern`, `healer_hut` — 9 buildings × 4 states |
| **Q2** | Faith & defence | `c1-faith-a` → `c2-defence` | church, chapel, bell_tower; watchtower, wall_straight, wall_corner, gate_house, gate_leaf — 8 buildings × 4 states (c2: run headless import first) |
| **Q3** | Work | `b1-work-a` → `b2-work-b` | forge, aether_mine; workshop, market_stalls, granary — 5 buildings × 4 states |
| **Q4** | Characters | `gate` → `e1-dwarves` | `house_01` + `wolf_mutated` + 4 creatures × 3 stages (pairs/d-creatures); 6 dwarf looks × 12 clips |
| **Q5** | World | `f1-world-a` → `f2-world-b` | shrine, 4 props, 3 outposts (broken/rebuilt); 3 lairs, 4 region landmarks, light pillar, 2 bridges, well, icons, boss portraits (f1: headless import first) |

**Work order inside each worker** (per asset):
1. Read the pair `decision.md` + `HANDOFF.md` + `log.md`; note forbidden symbols and exact rebuild command.
2. `godot --headless --path aether --import` once in the worktree.
3. Baseline: render every state/clip of the asset as-is → inspect → write a defect list (fatal vs weak-list).
4. Fix fatals first (floating/interpenetrating parts, door/roof on wrong face, collapsed/missing shapes, placeholder look, stray slivers), then the `decision.md` weak-list polish. Edit only allowed shape/material functions. Rebuild script → re-import → pair validator → `verify-glb.mjs` → re-render → inspect.
5. Commit + push that asset (scripts, regenerated GLBs/scenes/metadata, `.import`, renders, updated `log.md`). Update `decision.md` with what changed (or add `QWEN_NOTES.md` in the pair tools folder).
6. Move to the next asset. At the end of a worktree: verify tree clean, all checks pass, all renders present; report asset list, tris, checks, renders count, remaining weaknesses.

**Exact rebuild/validate/render commands:** each pair's `decision.md`/`HANDOFF.md` has them (cwd differs per pair: some expect worktree root, some `assets/`). Quick script map (all under `assets/tools/asset-pipeline/`):

| Pair | Build scripts | Validator |
| :--- | :--- | :--- |
| gate | `gate/build_house_01.mjs`, `gate/build_wolf_mutated.mjs` (`gate/render_gate.mjs` renders gate set) | `gate/validate_gate.mjs` |
| d-creatures | `pairs/d-creatures/build_creature.mjs [--species bull\|stag\|fox\|husky\|all]` | `pairs/d-creatures/validate_creatures.mjs` |
| a1-homes | `pairs/a1-homes/build_houses.mjs` | `pairs/a1-homes/validate_homes.mjs` |
| a2-civic | `pairs/a2-civic/build_elder_hall.mjs`, `build_tavern.mjs`, `build_healer_hut.mjs` | `pairs/a2-civic/validate_civic.mjs` |
| b1-work-a | `pairs/b1-work-a/build_forge.mjs`, `build_aether_mine.mjs` | `pairs/b1-work-a/validate_pair.mjs` |
| b2-work-b | `pairs/b2-work-b/build_workshop.mjs`, `build_market_stalls.mjs`, `build_granary.mjs` | `pairs/b2-work-b/validate_b.mjs` |
| c1-faith-a | `pairs/c1-faith-a/build_church.mjs`, `build_chapel.mjs`, `build_bell_tower.mjs` | `pairs/c1-faith-a/validate_faith.mjs` |
| c2-defence | `pairs/c2-defence/build_watchtower.mjs`, `build_walls.mjs`, `build_gate.mjs` | `pairs/c2-defence/validate_c2.mjs` |
| e1-dwarves | `pairs/e1-dwarves/build_dwarves.mjs [--only miner\|smith\|elder\|guard\|farmer\|matron]` | `pairs/e1-dwarves/validate_dwarves.mjs` |
| f1-world-a | `pairs/f1-world-a/build_props.mjs`, `build_outposts.mjs` | `pairs/f1-world-a/validate_f1.mjs` |
| f2-world-b | `pairs/f2-world-b/build_lairs.mjs all`, `build_landmarks.mjs all`, `build_structures.mjs all`, `build_icons.mjs` | `pairs/f2-world-b/validate_world.mjs` |

Plus `verify-glb.mjs --profile vcol <dirs>` per pair's notes.

**Not built — do NOT start these (they belong to the afternoon DeepSeek pass, which will add them to branches later):**
- `a2-civic`: `storehouse` + `refinery` (moved from B1)
- `c2-defence`: `barricade_stakes`, `barricade_cheval`, `barricade_cart`
- `f1-world-a`: `ruined_church`, `village_dwarf` layout scene + layout JSON + `VILLAGE_LAYOUTS.md`
- New afternoon scopes (Siege Chieftain boss, dwarf props & beast nests, additional animals/buildings) — not yet on branches.
If you finish your scope, report to the lead; do not invent new assets.

---

## 5. Known weak points / first things to check (from DeepSeek hand-offs)

- **Roof tiles everywhere read bright orange/red** (`a1-homes`, `b1-work-a`, `a2-civic`, `gate/house_01`) — grade to weathered red-brown, remove green/yellow streaks; moss flat blobs.
- **Destroyed / damaged / under_construction states were almost never rendered** (only A1/B1/B2/C1 spot-rendered a few intact views) — `destroyed` roof remnants can read as floating sails/rough slabs; check every one first.
- **A1 houses:** side windows thin frames, porch/lean-to plank planes, farmhouse roof valley notch, budget headroom tight (~100–700 tris) — remove clutter to make room.
- **A2 civic:** elder_hall belfry roof 4 flat tris + sagged pack-roof remnant; tavern balcony posts poke eave, busiest state noisy; healer_hut square shell, kiln outside collider boxes, herb bundles blobby.
- **B1:** forge chimney candy-striped, furnace-mouth glow small; aether_mine rock blobs too blue/spiky, tunnel back plane flat from rear, interior very dark.
- **B2:** market_stalls cloth faceted (no folds), granary cupola pyramid, plinths one course; rubble rags may z-fight ash mounds.
- **C1:** roof slate pale lavender; tower masonry clean cream blocks (needs variation/joints/weathering); belfry arches rectangular, bell small from far; destroyed lying spire segments/rubble unrendered.
- **C2:** all unrendered until now; watchtower plain gallery railing + destroyed roof wedge spills large; wall stones flat colour; gate lintel reads block course not arch; gate_leaf ring after origin-lathe filter + flat plank tone. (Run import first!)
- **D creatures:** mutation pieces placed from auto bone-box anchors — may float/intersect on horns, antlers, fox/husky ears and tails; caps generic gore ellipsoids; fur contrast modest; LOD1 identical across 3 stages; horns/antlers unchanged from pack. Render without `--vcol` (native emissive). `wolf_mutated` notes in `gate/decision.md`.
- **E1 dwarves:** colours picked blind — validate every look; stray slivers behind head/shoulder in `dwarf_miner`/`dwarf_guard` idle; custom beard cones, shawls, circlet, aprons, hats, pauldrons never rendered; idle crouch dips AABB ~7 cm; pack texture softening from 21k→11k.
- **F1:** bell-cote slabs untested, no emissive lantern/crystal (keep vcol contract if adding one); broken roof heaps rough slabs; rebuilt LOD1 very coarse (878–1006 tris); outposts / props unrendered.
- **F2:** lair_easy blobby mounds/flat moss; lair_hard boxy wall blocks; lair_deadly obsidian too uniform dark (needs purple/edge highlights, wilder teeth); landmarks are single-shard crystals / 6-gon basalt columns (needs chips/fractures/terracing/glow contrast); bridges pale uniform stone, timber bridge lean; well shingles float above thin slopes; `waypoint_light_pillar` opaque emissive column; **boss_portraits are placeholder cards** (emblem-only PNG, generic prism SVG emblem) and icons are flat pictograms — may need nicer art/manifest; icons manifest + portrait manifests in those folders.
- **Gate house_01:** orange-red roof, moss patches flat, side-window frames missing, destroyed roof remnant rafters fan out / back wall stub flat plaster.

---

## 6. Tooling facts

- `godot` (4.8), `node` 22, `gltfpack` 1.3 are on PATH. `git` is not — use `& 'C:\Program Files\Git\cmd\git.exe'`.
- Work on `fail`: a pair validator exiting non-zero means revert/fix; every pair validator is re-runnable.
- Viewer CLI reference: `aether/tools/viewer.gd` header comments (`--model`, `--clip`, `--time`, `--camera front|side|iso|quad`, `--yaw`, `--hide`, `--vcol`, `--out`). Viewer PNGs must go to an absolute path.
- `verify-glb.mjs --profile vcol <dir>` checks COLOR_0, no textures, white base factor, skins, no forbidden extensions. Some assets legitimately carry one emissive material — see their `decision.md`; if `verify-glb` flags one, follow the pair's documented validator invocation instead of removing the look, and never add textures to vcol assets.
- After `godot --headless --path aether --import` in a worktree, only stage your own pair's new `.import` files by name.
- PC load: do renders sequentially inside each worker; if all 5 workers render at once the GPU will queue, that's fine, just don't loop endlessly.

---

## 7. Definition of done (per worker)

For every asset in your worktrees:
- [ ] Every state / clip / variant rendered and **visually inspected**; renders saved under that pair's `renders/` and committed.
- [ ] Fatal defects fixed; weak-list items addressed as far as the budget allows; no placeholder look.
- [ ] Build scripts rebuilt the outputs (no hand-edited GLBs); pair validator passes; `verify-glb` passes.
- [ ] Metadata/scene/collider/LOD outputs regenerated by the scripts, unchanged contracts.
- [ ] `log.md` updated with PASS/FAIL + renders; `decision.md` updated with what changed / what is still weak.
- [ ] Commits pushed to the worktree's branch; working tree clean.

End with a plain-text report per worktree: assets touched, what changed, tri counts, validator/verify results, render file list, remaining weak spots.
