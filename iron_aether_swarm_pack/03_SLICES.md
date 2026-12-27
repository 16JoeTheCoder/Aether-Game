# 03_SLICES — Tall Slice Index, Ordering & Done Criteria

Every slice is a **tall** work package: one brief, one owner, 12–22 numbered deliverables, self-contained, zero file overlap with other slices. A slice owner reads: `01_BUILDER_CONTRACT.md`, `game_config.json`, `aether/scripts/shared/*.gd` (after Phase 0), and its own brief — nothing else in `PACK` except `reference/ASSET_AUDIT.md` for slices that touch assets.

## Slice table

| Slice | Brief | Owns (short) | Size | Suggested owner |
| :--- | :--- | :--- | :--- | :--- |
| **0** | `01_BUILDER_CONTRACT.md` §3 | project.godot, shared/*, data/game_config.json | ~15 min | Main |
| **A** | `tall/A_ASSETS_AND_RIGS.md` (+ pre-made picks: `reference/asset_catalog/README.md`, `catalog_recommended.json`) | tools/asset-pipeline, rig-ref, models, aether/assets/*, catalog, viewer | Heavy | Main, or strong helper (Opus 5.6 / Neon High) |
| **B** | `tall/B_HERO.md` | scripts/player, scenes/player | Heavy | Main, or strong helper |
| **C** | `tall/C_WORLD_AI_BOSS.md` | scripts/world, scripts/ai, scenes/world/poi, scenes/enemies, scenes/boss | Heaviest | Main, or **strong helper (default helper pick)** |
| **D** | `tall/D_NET_BUILDING_LOBBY.md` | scripts/net, scripts/building, scenes/compound, scenes/building | Medium-heavy | Main, or helper (Opus/Sonnet/Helium High) |
| **E** | `tall/E_PRESENTATION.md` | shaders, scripts/vfx, scripts/audio, scripts/ui, scripts/cinematics, scenes/ui, scenes/vfx, scenes/world/environment_* | Medium | Main, or **light helper (default Sonnet 5.6 / Helium High pick)** |
| **F** | `tall/F_INTEGRATION.md` | main.gd, main.tscn, project.godot main scene | ~20 min + fixes | **Main only** |
| **G** | `testing/TESTING_AGENT_BRIEF.md` + `VERIFIER_GATE.md` | smoke_test.*, PLAN.md evidence, HANDOFF.md | Medium | **Testing Agent only** (Haiku 5.5 / Helium Medium) |

## Ordering

- **No helper:** `0 → A → B → D → C → E → F → G`.
- **Strong helper takes C:** Main `0 → A → B → D → E → F`; Helper `C` (starts right after its prompt; needs Phase 0 files present, otherwise codes against `PACK\contracts_reference` + `PACK\game_config.json` exactly as written).
- **Strong helper takes A:** Main `0 → B → D → C → E → F`; Helper `A`.
- **Light helper takes E:** Main `0 → A → B → D → C → F`; Helper `E`.
- **Light helper takes D:** Main `0 → A → B → C → E → F`; Helper `D`.

Slices only talk through the frozen registry (`01_BUILDER_CONTRACT.md` §6): `GameEvents`, `NetProtocol`, `AssetResolver`, `GameTypes`, the `class_name`s and public methods in §6.1, the combat payload contract §6.2, the physics layers §6.3, the shader uniforms §6.4 and the InputMap §6.5. They never import each other's scripts with `preload`/`extends` (runtime `load()` guarded by `ResourceLoader.exists()` is allowed only for the optional presentation shader path described in §6.4).

## Per-slice done criteria (self-check before reporting)

Each owner runs, from `ROOT`:

```powershell
godot --headless --path aether --import
godot --headless --path aether res://tools/parse_check.tscn    # scene-mode compile sweep: "PARSE CHECK total=N failed=0", exit 0
```

(`aether/tools/parse_check.gd|tscn` is created by Main in Phase 0 — source in `01_BUILDER_CONTRACT.md` §8. Do not try `--check-only --script` on scripts that reference autoloads: it fails with `Identifier not found: GameEvents`.)

plus the slice-specific checks at the end of its brief (each brief has a "SELF-CHECK" section). A slice is done when:
1. every deliverable exists at the exact frozen path / `class_name` / method signature;
2. its SELF-CHECK list is green (paste the commands + key output lines in the report, or in `PLAN.md` if you are Main);
3. nothing outside its owned paths was modified;
4. the project still imports cleanly and boots as far as it can (viewer until F, `main.tscn` after F).

## Integration risk list (known from the audit — handle proactively)

| Risk | Mitigation baked into the briefs |
| :--- | :--- |
| Catalog schema drift (A writes one shape, B/C/D/E look up another) | Frozen schema `01_BUILDER_CONTRACT.md` §5.3; role keys listed there |
| Slice code calling `AssetResolver.load_scene_or_fallback` which did not exist in v1 | Fixed `contracts_reference/asset_resolver.gd` (v2) |
| "53-joint rig" never existed in `SRC` | Canonical rig = 65-joint UAL/Quaternius rig; gate updated |
| "14 baked clips" via `anim.mjs` (only 3 presets exist) | Slice A retargets/copies same-skeleton UAL clips into the 14 names, or writes new presets |
| JARVIS "7 sockets" vs 8 in `GameTypes` | 8 is canonical everywhere |
| VFX packs are full Godot projects with `res://assets/...` references | Procedural VFX primary; Binbun optional only when copied whole with layout preserved |
| Audio asks for ogg/mp3 loop stems that don't exist | WAV SFX from the 400-sounds pack + procedurally synthesized adaptive stems |
| `--check-only` without `--script` boots the main scene; `--check-only --script` cannot compile autoload references | Gate uses the scene-mode compile sweep `res://tools/parse_check.tscn` (verified on 4.8; source in contract §8) |
| A Godot editor window is open (on `Documents\aether`, an empty project — not our target) | Editor etiquette in contract §8; headless only; never delete `.godot`; target is `ROOT\aether` |
| Smoke test via `--script` has no autoloads | Testing brief explains stand-in autoloads / scene-based test |
| Heavy worldgen in a headless smoke test | Slice C keeps `generate()` under ~3 s at `terrain_resolution` 257 or exposes a `fast_smoke` flag; Testing brief caps total runtime |


---

## v3 addendum — Stage <-> checklist map (see `MASTER_BUILD_SPEC.md`)

`tall/A…F_*.md` are now **Stage checklists** read by the Pass 1 Scaffolder as it reaches each stage; each brief ends with a "v2.1 ADDITIONS" block that overrides older text where they differ. Stage 0 + 1 = `tall/A`; Stage 2 = `tall/D` + `tall/C` C1; Stage 3 = `tall/B`; Stage 4 = `tall/C` C2–C7; Stage 5 = `tall/E`; Stage 6 = `tall/F`. The Testing Agent runs `VERIFIER_GATE.md` (12 invariants). The Antigravity Executioner polishes the verified scaffold per `00_START_HERE.md` §6b and logs `PLAN.md → ## Execution Pass Log`.
