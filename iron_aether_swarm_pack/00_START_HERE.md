# 00_START_HERE — Iron Aether Swarm Build Pack v3 (Unified Two-Pass: Opus 5.6 Scaffolder → Antigravity Executioner)

**Engine:** Godot 4.8-stable (Forward+, Jolt Physics 5.6.0, strictly typed GDScript) · **Repo:** `C:\Users\Josef\Documents\Aether-Game` (GitHub `16JoeTheCoder/Aether-Game`, branch `main`)
**Runners:** OpenCode (Claude Opus 5.6 / Sonnet 5.6 / Haiku 5.5) **or** Google Antigravity (Gemini 4 Neon High / Helium High / Helium Medium) — all briefs are plain Markdown, no tool-specific assumptions.

---

## 1. What changed in v3 (POST_ZIP_DELTA merge)

| v2 (previous pack) | v3 (this pack) |
| :--- | :--- |
| 1 Main + ≤1 Helper tall-slice hand-offs | **Unified top-to-bottom execution**: **Pass 1 = Opus 5.6 Full Scaffold** (one cohesive run, Stage 0 → Stage 6, no isolated worker specs) → **Pass 2+ = Antigravity Executioner & Feel Grinder** (iterative polish/playtest passes). Helper subagents only as optional dynamic helpers during the scaffold (e.g. running the Testing Agent). |
| Godot project at `assets\game` | **Godot project moved to `Aether-Game\aether`** (repo root `aether\` = `res://`); asset-pipeline layer stays in `Aether-Game\assets` |
| 10 smoke invariants | **12 invariants** (adds style normalizer / HeroKit / PhysicsImpactBus / PrismRelay, Tactical Overlord + Wall of Shame, Early-Rising climbable Colossus + telemetry) |
| — | **New systems:** Tactical Overlord Mode, 5 Hero Armory Bays + rotating 3D Wall of Shame, Early-Rising Climbable Colossus (minute 25 horizon, kinematic surface anchoring), Hero-Agnostic Core Spine (`HeroKitResource`, `PhysicsImpactBus`, `PrismRelayInterface`), Quaternius-Midpoint PBR `style_normalizer.gd` (EditorScenePostImport), Spectacle-Per-Minute telemetry trace, `--quick-test` 10-minute pacing mode |
| Godot 4.8 notes | Added guardrails: native `Trail3D`, Jolt Physics, non-allocating space queries, texture streaming, **no GDScript file may inherit its own inner class** (`GameTypes` structs stay flat composed classes) |

Everything from v2 stays: tall-slice briefs are now the **Stage checklists (Appendix)** the Scaffolder reads per stage; the audited asset catalog + allocation + contact sheets are the only asset truth.

---

## 2. Roles

| Role | Tool / model | Count | Mandate & exit criteria |
| :--- | :--- | :--- | :--- |
| **Pass 1 — Full Plan Scaffolder** | **OpenCode · Claude Opus 5.6** | 1 run | Reads `MASTER_BUILD_SPEC.md` + `01_BUILDER_CONTRACT.md` + `game_config.json` + catalog hub. Executes **Stage 0 → Stage 6** top-to-bottom: freezes contracts → harvests/syncs/normalizes downloads → builds `iron_man` + `jarvis_companion` GLBs → full typed GDScript/`.tscn` scaffold of every Pass 1 system → integration → gates. **Exits only when** `--import`, compile sweep, boot scan, 3+ viewer PNGs and `smoke_test` (12/12) PASS, `PLAN.md` updated, `< 2 KB HANDOFF.md` emitted. No isolated worker prompts; a helper subagent may be used dynamically where parallel work truly helps (e.g. Testing Agent). |
| **Execution Passes — Executioner & Feel Grinder** | **Antigravity · Gemini 4 Neon (High)** (Helium High ok for lighter polish) | 1+ passes | Ingests the verified scaffold and grinds **feel**: flight acceleration / banking weight / SpringArm camera feel, boss choreography + kinematic climbable surface anchoring, blood-mist/VFX/audio stem timing, ENet sync/physics fixes, interactive runtime playtesting. Logs every pass in `PLAN.md` → `## Execution Pass Log`. |
| **Verifier / Testing Agent** | OpenCode · Claude Haiku 5.5 **or** Antigravity · Helium 4 Medium | 1 per verification round | Owns `aether/tools/smoke_test.gd` (+ `.tscn`), `PLAN.md` evidence, `HANDOFF.md`. Never edits product code. |

**Hard cuts (never build in Pass 1):** playable Heroes #2–#5 (only `HeroKitResource` slots + lobby holographic silhouettes), persistent open-world save mode, wood/stone/scrap chopping, passive +% stat chests, Rust/Bevy work, Blender MCP, more isolated worker swarms.

---

## 3. Ground truth (audited 2026-12-27)

```text
ROOT   = C:\Users\Josef\Documents\Aether-Game                (git repo root; GitHub 16JoeTheCoder/Aether-Game, branch main)
GAME   = C:\Users\Josef\Documents\Aether-Game\aether         (Godot 4.8 project; res://; the user has this open in the Godot editor)
ASSETS = C:\Users\Josef\Documents\Aether-Game\assets        (asset-pipeline layer: tools/asset-pipeline, models/, rig-ref/, legacy viewer studio game/)
SRC    = C:\Users\Josef\Documents\Aether-Game\assets\fresh untouched assets   (READ-ONLY downloads: 9,393 files, 4.5 GB; spaces in the name — quote it)
PACK   = C:\Users\Josef\Documents\Aether-Game\iron_aether_swarm_pack
```

- **Tools:** `godot` 4.8.stable.official.6b1d9928d (PATH shim `C:\Users\Josef\tools\godot-4.8\godot.cmd`), `node` v22.14.0, `gltfpack` 1.3. **`git` is NOT on PATH** — use `& "C:\Program Files\Git\cmd\git.exe"` (repo already has `origin` configured; two-PC flow = `git checkout main && git pull`; push with `git push origin main`).
- **Where to run commands:**
  - Godot commands: from `ROOT` → `godot --headless --path aether --import`, `godot --headless --path aether res://tools/parse_check.tscn`, `godot --headless --path aether --quit-after 120`, `godot --path aether res://tools/viewer.tscn -- …`.
  - Asset-pipeline Node commands: from `ASSETS` (`cd assets`) → `node tools/asset-pipeline/verify-glb.mjs …`, `node tools/asset-pipeline/sync-packs.mjs …`; curated copies go to `..\aether\assets\packs\…` (the Godot project's `res://assets/packs/`).
- **Current `GAME` (`aether/`) state:** fresh Godot 4.8 default project — `project.godot` (`config/name="Aether"`, Forward Plus, `rendering_device/driver.windows="d3d12"`, `physics/3d/physics_engine="Jolt Physics"`, stretch `canvas_items`/`expand`), `icon.svg`, `.godot/` cache. **No scenes/scripts/data yet** — the scaffold creates them. The legacy viewer (`viewer.gd|tscn`, project "Asset Pipeline Studio") sits in `ASSETS\game\` — slice A copies/refactors it into `GAME\tools\viewer.gd|tscn`.
- **Editor:** the user has `ROOT\aether` open in the Godot editor. Build with `--headless` commands only; never delete `aether/.godot/`; never launch the GUI editor for automation. PNG captures for the viewer run non-headless briefly (§8 of contract).
- **Audited assets:** humanoid rig = **65-joint Quaternius UAL rig** (`ual1_standard.glb`, `ual2_standard.glb`, 43 clips each, CC0) — the brainstorm log's "53-joint" is stale; JARVIS = **8** sockets; audio = WAV SFX only (no stems → synthesize); Binbun VFX = Godot scenes with `res://assets/BinbunVFX*` refs (optional; procedural VFX primary); no KayKit/Kenney/Sonniss/Shapeforms/Leohpaz packs exist. Everything is catalogued + allocated: **read `PACK\reference\asset_catalog\README.md`** (picks pre-made, 387 models rendered to 9 contact sheets, `catalog_recommended.json` = 411-file sync manifest + ready catalog).
- **`ASSETS\engines\`** still exists on disk (Bevy viewer, ~1.8 GB) — it is git-ignored and out of scope; never build on or import it.

---

## 4. Pack map

| File | Who reads it | Purpose |
| :--- | :--- | :--- |
| `00_START_HERE.md` | everyone (first) | this file |
| **`MASTER_BUILD_SPEC.md`** | **Opus 5.6 (primary)** | **The unified top-to-bottom Pass 1 build spec** (Stages 0–6, deltas, guardrails, exit criteria) |
| **`pass1_assets\KICKOFF_PASS1_ASSETS.md`** (+ `BACKLOG.md`, `GAP_ASSETS_SPEC.md`, `asset_ledger.json`, `asset-ledger.mjs`) | **Pass 1A Asset Lead (Opus 5.6 Medium + helpers)** | **Pass 1A before Pass 1B:** burn the untouched-asset backlog to 0 in an orderly batch queue (`SRC` 9,393 files: SYNCED / COMPATIBLE_OPTIONAL / RETIRED / REFERENCE) + build the custom assets the downloads lack (Iron Man, JARVIS, 16 gap props) + Stage 0 foundation in `aether\`. Kickoff prompt: `pass1_assets\KICKOFF_PASS1_ASSETS.md` |
| `01_BUILDER_CONTRACT.md` | everyone | paths, Phase 0, single-builder ownership, catalog schema, frozen registry (§6 + §10 v2.1 delta), Phase state machine, command cookbook |
| `02_MASTER_GDD.md` | as needed | game design + v2.1 additions (Overlord, Wall of Shame, early-rising Colossus, 5-hero roadmap) |
| `03_SLICES.md` | as needed | the tall briefs re-indexed to Stages 0–6 (Appendix checklists) |
| `tall/A…F_*.md` | Scaffolder, per stage | Stage checklists: A assets/rigs · B hero · C world/AI/JARVIS/boss · D net/building/lobby · E presentation · F integration |
| `testing/TESTING_AGENT_BRIEF.md` + `VERIFIER_GATE.md` | Testing Agent + Scaffolder | gates + 12-invariant smoke test + evidence format |
| `reference/asset_catalog/README.md` | anyone touching art | catalog hub: `ASSET_ALLOCATION.md`, `catalog_recommended.json`, `INVENTORY.md`, `MODELS_*.md`, `ANIMATIONS.md`, `TEXTURES.md`, `LICENSES.md` |
| `reference/asset_previews/sheets/` | optional visual lookup | 9 contact sheets (387 tiles), `TILE_INDEX.md`, `render_log.txt` |
| `reference/AUDIO_ALLOCATION.md`, `reference/VFX_ALLOCATION.md` | E (audio/VFX), A (optional VFX) | audio tags/copy list/synth list; VFX folders/roots/mapping |
| `reference/ASSET_AUDIT.md`, `reference/MCP_SETUP.md` | reference | audit summary; Godot MCP clients (OpenCode / Claude Desktop / Antigravity) |
| `game_config.json` | everyone | single source of tuning numbers (v2.1: + `colossus_early_rise`, `tactical_overlord`, `quick_test_pacing`, `style_normalizer`, `lobby`, tier/weather effects) |
| `contracts_reference/*.gd` | Phase 0 copies → `aether/scripts/shared/` | `game_types`, `game_events`, `net_protocol`, `asset_resolver`, `hero_kit_resource`, `physics_impact_bus`, `prism_relay_interface`, `style_normalizer` |
| `antigravity/` | Antigravity users | drop-in copies of `AGENTS.md` + `.agents/` (installed at `ROOT`) |

---

## 5. Launching it

### Pass 1 — OpenCode · Claude Opus 5.6 (Full Scaffold)
1. OpenCode with working directory `C:\Users\Josef\Documents\Aether-Game` (or `aether\`).
2. Model **Claude Opus 5.6**. Paste the **Kickoff Prompt** (§6). It works Stage 0 → Stage 6 in order, logging each stage in `PLAN.md`.
3. When it reports done: run the **Testing Agent** (Haiku 5.5, prompt §6c). Fix only real bugs it reports; re-run gates.

### Pass 2+ — Antigravity · Executioner & Feel Grinder
1. Open `C:\Users\Josef\Documents\Aether-Game` in Antigravity (rules/agents/skill are installed: `AGENTS.md`, `.agents\rules\iron-aether.md`, `.agents\agents\iron-executioner.md`, `.agents\skills\iron-aether-build\SKILL.md`). The Godot editor is already open on `aether/`.
2. Pick the `iron-executioner` agent with **Gemini 4 Neon (High)** (Helium High acceptable for lighter polish loops) and paste the **Executioner Prompt** (§6b). Each pass: pick a feel target → change → playtest via `--quick-test` → log in `PLAN.md` → repeat.

---

## 6. Kickoff Prompt — Pass 1 Scaffolder (copy-paste, OpenCode · Claude Opus 5.6)

```text
You are executing PASS 1 (Full Top-to-Bottom Architectural Scaffold) for "Iron Aether Swarm", a Godot 4.8-stable stylized superhero open-world survival game (Iron Man archetype + JARVIS companion, 1-5P co-op, 4 biomes, Ashen Colossus boss).

ROOT  = C:\Users\Josef\Documents\Aether-Game        (git repo root; GitHub 16JoeTheCoder/Aether-Game, branch main; git.exe is at C:\Program Files\Git\cmd\git.exe, not on PATH)
GAME  = ROOT\aether                                  (Godot 4.8 project = res:// ; the user has this open in the Godot editor)
ASSETS= ROOT\assets                                  (asset-pipeline layer: tools/asset-pipeline, models, rig-ref, SRC = ASSETS\fresh untouched assets - READ-ONLY 4.5 GB)
PACK  = ROOT\iron_aether_swarm_pack

READ FIRST (only these): PACK\MASTER_BUILD_SPEC.md, PACK\01_BUILDER_CONTRACT.md, PACK\game_config.json, PACK\reference\asset_catalog\README.md. Read each PACK\tall\<stage>.md checklist only when you reach that stage. Never scan SRC - look assets up in the catalog.

EXECUTE STAGES 0 -> 6 TOP-TO-BOTTOM (no isolated worker specs, no 1A/1B split). The stage checklists are PACK\tall\A_ASSETS_AND_RIGS.md (Stage 0-1), B_HERO.md (Stage 3), C_WORLD_AI_BOSS.md (Stage 4), D_NET_BUILDING_LOBBY.md (Stage 2b), E_PRESENTATION.md (Stage 5), F_INTEGRATION.md (Stage 6), plus the v2.1 additions in each brief and MASTER_BUILD_SPEC.md. Sequence: 0 contracts + asset sync (catalog_recommended.json sync[] -> GAME\assets\packs, style_normalizer.gd post-import, viewer into GAME\tools) -> 1 custom iron_man + jarvis_companion GLBs (65-joint UAL rig, --profile vcol, LODs, viewer PNGs) -> 2 world_gen + POIs + multiplayer spine + Danger Room (5 armory bays, Wall of Shame hologram) + compound + 8-module building + protocols + profile_store + Tactical Overlord Mode -> 3 Iron Man hero (camera, flight, rig animator, combat via PhysicsImpactBus, augments, combos, mortal respawn) -> 4 bestiary + gimmicks + ragdolls + JARVIS (PrismRelayInterface, manual pilot) + RunDirector (early-rising climbable Colossus at minute 25, telemetry trace, --quick-test pacing) + Ashen/Ascended Colossus -> 5 shaders, environment, gore pool, VFX, audio mixer (synth stems + WAV SFX), HUD (incl. Tactical Overlord overlay), victory cutscene -> 6 main.tscn/main.gd integration + gates.

HELPERS: you may dynamically delegate a focused subtask to a helper subagent only when parallel work genuinely helps (e.g. running the Testing Agent). Do NOT split into isolated worker prompts.

RULES THAT NEVER BEND:
- Never write inside SRC. Copy curated files only (GAME\assets\packs\, GAME\assets\models\). Never touch ~/.config/opencode.
- Typed GDScript only. Tuning from GAME\data\game_config.json. No compile-time preload() of files another agent may still be writing - use AssetResolver / guarded runtime load().
- Compile check: `godot --headless --path aether --import` then `godot --headless --path aether res://tools/parse_check.tscn` (create parse_check.gd|tscn in Stage 0 from contract section 8; prints PARSE CHECK total=N failed=0, exit 0). `--check-only` without `--script` is NOT a check, and `--check-only --script <file>` fails on scripts that reference autoloads (standalone scripts only).
- Godot 4.8 guardrails: native Trail3D for thruster/visor/missile trails; Jolt Physics (already set in GAME\project.godot) + non-allocating space queries; no GDScript file may inherit its own inner class (GameTypes structs stay flat composed classes); typed arrays; never delete aether/.godot; automate headless only (viewer PNG capture is the only non-headless command).
- Assets are pre-decided: 65-joint UAL rig (not 53), JARVIS 8 sockets, JARVIS/Imp/Puglin notes per ASSET_ALLOCATION.md; no sci-fi models, crystals, turrets, pods or music stems exist - build them procedurally / synthesize.
- Hard cuts: playable Heroes #2-#5 (only HeroKitResource slots + lobby holographic silhouettes), persistent open-world save, Blender MCP, Rust/Bevy work (ignore assets\engines), wood/stone/scrap chopping, +% passive stat chests.
- Exit ONLY when MASTER_BUILD_SPEC.md section "Exit criteria" is fully met: stages logged in PLAN.md, import + compile sweep + boot scan clean, 3+ viewer PNGs inspected, smoke_test 12/12 PASS, HANDOFF.md < 2 KB at ROOT\HANDOFF.md. Start with Stage 0 now.
```

### 6b. Executioner Prompt — Antigravity · Gemini 4 Neon (High)

```text
You are the EXECUTIONER & FEEL GRINDER for Iron Aether Swarm (Godot 4.8). ROOT = C:\Users\Josef\Documents\Aether-Game ; GAME = ROOT\aether ; PACK = ROOT\iron_aether_swarm_pack.
Read PACK\00_START_HERE.md, PACK\MASTER_BUILD_SPEC.md section "Execution passes", ROOT\PLAN.md (scaffold + gate results), and ROOT\HANDOFF.md. Then run iterative polish passes on the existing scaffold: flight acceleration/banking weight & SpringArm camera feel; boss choreography + kinematic climbable Colossus anchoring; 18+ blood mist/VFX/audio stem timing; Tactical Overlord + Wall of Shame polish; ENet physics sync; interactive runtime playtests using `godot --path aether -- --quick-test` (10-minute compressed loop; also verify the standard 60-minute constants). Keep every script strictly typed; run `godot --headless --path aether --import` + `godot --headless --path aether res://tools/parse_check.tscn` after every pass; never delete aether/.godot; never touch SRC; never edit smoke_test assertions to pass. Log each pass (change, evidence, before/after numbers) under `## Execution Pass Log` in ROOT\PLAN.md and update ROOT\HANDOFF.md. Do not rebuild the scaffold - improve it.
```

### 6c. Testing Agent prompt (Claude Haiku 5.5 / Helium 4 Medium)

```text
You are the TESTING AGENT for Iron Aether Swarm (Godot 4.8). ROOT = C:\Users\Josef\Documents\Aether-Game ; GAME = ROOT\aether ; PACK = ROOT\iron_aether_swarm_pack.
Read PACK\testing\TESTING_AGENT_BRIEF.md, PACK\VERIFIER_GATE.md and PACK\01_BUILDER_CONTRACT.md sections 6-8 & 10. Author and run the gates and the 12-invariant non-vacuous smoke test. You own only aether/tools/smoke_test.gd (and smoke_test.tscn if needed), PLAN.md (append evidence) and HANDOFF.md. Never edit product code; never weaken an assertion to get a PASS. Report every PASS/FAIL with the command and key output lines, and list product bugs for the builders to fix.
```

---

## 7. Done means

- `VERIFIER_GATE.md` Gates 1–3 PASS with recorded evidence (12/12 smoke invariants), `PLAN.md` holds the PASS/FAIL table, `HANDOFF.md` at `ROOT\HANDOFF.md` is < 2 KB (exported symbols, scene entry paths, catalog coverage, open polish items).
- `godot --headless --path aether --import` exits 0 with zero `SCRIPT ERROR`; `godot --headless --path aether res://tools/parse_check.tscn` prints `PARSE CHECK total=N failed=0` exit 0; `godot --headless --path aether --quit-after 120` boots `main.tscn` with zero `SCRIPT ERROR`/`ERROR`.
- `git add -A && git commit -m "…" && git push origin main` from `ROOT` (use `C:\Program Files\Git\cmd\git.exe`) so the other PC can `git checkout main && git pull`. (`assets/fresh untouched assets/` and `assets/engines/` are git-ignored — never commit them.)
