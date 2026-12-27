# BACKLOG — Pass 1A: burn the untouched asset backlog to 0 (orderly queue)

**Goal:** every file in `SRC` (`ROOT\assets\fresh untouched assets`, **9,393 files / 4.5 GB**) moves from `UNTOUCHED` to a final disposition, batch by batch, until `UNTOUCHED == 0` — **and** the custom assets the downloads don't contain (Iron Man, JARVIS, gap props) exist, are verified, and are categorised in the game's asset library.

**The queue is data, not prose:** `asset_ledger.json` (next to this file) — one entry per SRC file: `{pack, status, lane, batch, proposed, target, reason}`. All 9,393 start `UNTOUCHED` with a pre-assigned `batch` / `lane` / `proposed` disposition. Tool (already copied to `ASSETS\tools\asset-pipeline\asset-ledger.mjs`; source of truth = pack copy):

```powershell
# from ASSETS (C:\Users\Josef\Documents\Aether-Game\assets)
node tools/asset-pipeline/asset-ledger.mjs status        # UNTOUCHED count + per-batch table + sync counts
node tools/asset-pipeline/asset-ledger.mjs next          # smallest batch with UNTOUCHED work + examples
node tools/asset-pipeline/asset-ledger.mjs set --status <SYNCED|COMPATIBLE_OPTIONAL|RETIRED|REFERENCE> --reason "<why>" (--pack "<substr>" | --prefix "<path/prefix>" | --regex "<js-regex>" | --file "<rel path>") [--only-untouched] [--dry-run]
node tools/asset-ledger.mjs verify                       # exit 0 only when every SRC file is in the ledger AND UNTOUCHED == 0
```

**Dispositions**
| Status | Meaning |
| :--- | :--- |
| `SYNCED` | Real file copied into the game: `GAME\assets\packs\<category>\…` (or `GAME\assets\models\…` / `GAME\assets\BinbunVFX*\…`) and verified (`--import` clean, catalog OK). |
| `COMPATIBLE_OPTIONAL` | Valid, Godot-import-ready asset left in `SRC` as an optional extra (NOT copied into the game; verified: glTF URIs resolve / WAV parses / GLB opens). Can be synced later with the same script. |
| `RETIRED` | Not used — reason recorded (redundant format twin, editor junk, broken references, wrong format `.uasset`/FBX-only, rig mismatch, theme skip, not needed). `SRC` itself is never modified. |
| `REFERENCE` | License / readme / preview / import-guide docs. |

**Rule: never flip a status to fake progress.** Flip a batch only after its real work is done and verified. Anything that fails verification is `RETIRED` with the failure as the reason (or fixed), never `COMPATIBLE_OPTIONAL`/`SYNCED`.

## The ordered queue (work top-to-bottom; ~5–8 min per batch)

| Batch | Lane | Files | Work | Who | Exit criteria → ledger flip |
| ---: | :--- | ---: | :--- | :--- | :--- |
| **0** | `Z-junk` (1,423) + `Z-docs` (72) | 1,495 | Spot-check (grep a sample of 20 per lane), then flip: junk → `RETIRED` ("source-pack editor cache/junk"), docs → `REFERENCE` ("license/readme/preview") | Haiku 5.5 (or Main in 1 min) | 0 UNTOUCHED in b0 |
| **1** | `A-sync` — the audited runtime core | 411 | `sync-packs.mjs --apply` per `catalog_recommended.json → sync[]` + `fixups[]` → `GAME\assets\packs\{mobs,hero_base,anims,nature,props,village,audio}`; license files; wire `style_normalizer.gd`; write `GAME\data\asset_catalog.json` (catalog block, vfx `{}` until b4); `--import` clean | Main (Opus 5.6 M) | files on disk = 411 + bytes match, `check-catalog.mjs` OK, import zero errors → flip the 411 → `SYNCED` |
| **2** | `B-kit-extras` — rest of Nature / Props / Village kits | 469 | `verify-kit-extras.mjs`: for every non-synced `.gltf` parse JSON, confirm all `buffers[].uri` + `images[].uri` resolve (same folder or pack `Textures/`); `.bin` pairs to an ok glTF; textures exist. OK → `COMPATIBLE_OPTIONAL`; broken → `RETIRED` (reason = missing URI) | Sonnet 5.6 M writes the sweep script, Haiku runs + flips | 0 UNTOUCHED in b2; broken count reported |
| **3** | `C-char-extras` — outfits (glTF), hairstyles glTF, UAL RM/Mannequin_F, texture variations, Bestiary/Fantasy-Races loose textures, Universal Base female set | 208 | Same URI/closure check (`verify-kit-extras.mjs` covers `outfits` + `hairstyles` + textures); flip OK → `COMPATIBLE_OPTIONAL`, broken → `RETIRED` | Sonnet + Haiku | 0 UNTOUCHED in b3 |
| **4** | `E-vfx` — Binbun VFX, GENERIC Particle FX, fire_rain, CloudSourceCode | 399 (390 SYNCED + 9 RETIRED proposed) | Follow `reference\VFX_ALLOCATION.md` §4.1–4.5 exactly: 12 Binbun packs merged → `GAME\assets\BinbunVFX_Vol2\<Pack>\…` + `GAME\assets\BinbunVFX\<pack>\…`; GENERIC Particle FX → `GAME\assets\Particle_FX\…` with `res://Assets/` → `res://assets/` rewrite in copied text files; `fire_rain` → `GAME\fire_rain\`; skip broken demos/junk. `--import` + parse sweep `failed=0`. Then add `vfx` (50 tags) + `vfx_extra` blocks to `GAME\data\asset_catalog.json` | Sonnet 5.6 M (copy + import), Main merges catalog | import clean, parse `failed=0`, scenes load via `AssetResolver` → flip usable files → `SYNCED`; broken demos/junk → `RETIRED` |
| **5** | `D-fi-anims` (1,051) + `D-ual-extras` (10) + `F-rokoko` (583) + `F-audio-bank` (345) | 1,989 | Audio bank: 345 non-mapped WAVs are valid → `COMPATIBLE_OPTIONAL` ("optional SFX bank"). Kevin Iglesias FBX/blend, Rokoko FBX, UAL FBX/blend twins → `RETIRED` per proposed reason. Optional evidence: import-test ONE Kevin Iglesias `HumanF@Idle01.fbx` and ONE Rokoko FBX in a throw-away project copy (`%TEMP%`) to confirm the FBX importer verdict — record in the report | Haiku 5.5 (flips + import test) | 0 UNTOUCHED in b5 |
| **6** | `G-retired` — Synty POLYGON packs, SIDEKICK `.uasset`, FBX/OBJ/Unity twins, Legacy outfits, Unreal normals, hair Unity FBX | 4,422 | Spot-check 20 entries; flip `RETIRED` with the proposed reasons (they already carry target/reason) | Haiku 5.5 | 0 UNTOUCHED in b6 |
| **7** | — | 0 | none (no fallback entries) | — | — |
| **★** | **Custom assets (not in SRC)** | — | **Iron Man GLB** (Main), **JARVIS GLB** (Opus 5.6 M helper), **gap props** (Sonnet 5.6 M): see `GAP_ASSETS_SPEC.md` + `tall/A_ASSETS_AND_RIGS.md` A8–A11; sync → `GAME\assets\models\…`; `custom` keys in catalog; previews verified | Main + helpers | 6/6 custom LODs PASS `--profile vcol`, previews PASS, catalog `custom.*` resolves |
| **END** | — | — | `asset-ledger.mjs verify` → exit 0 (`UNTOUCHED=0`, `missing=0`, `stale=0`); `check-catalog.mjs` OK; `parse_check.tscn` `failed=0`; `--import` clean; 3+ viewer PNGs + 2+ gap-prop PNGs inspected; `PLAN.md` burn-down table; commit + push | Main | all green |

**Projected burn-down after each batch** (`asset-ledger.mjs status` → `UNTOUCHED=`): start **9,393** → b0 **7,898** → b1 **7,487** → b2 **7,018** → b3 **6,810** → b4 **6,411** → b5 **4,422** → b6 **0**. Record the real numbers after each batch in `ROOT\PLAN.md` → `## Build v3 — Pass 1A Assets`.

## Custom deliverables (the "assets we haven't made")

| Deliverable | Owner | Source spec | Output |
| :--- | :--- | :--- | :--- |
| Iron Man GLB (65-joint UAL skeleton, 3 mark sub-meshes, 9 sockets, 14 clips) + LODs | Main (Opus 5.6 Medium) | `tall/A` A8–A10, A12, A14, v2.1 | `ASSETS\models\iron_man\*` → `GAME\assets\models\iron_man_lod{0,1,2}.glb` |
| JARVIS hover-chassis GLB (bespoke rig 12–24 joints, 8 sockets, 6 clips) + `jarvis-manifest.json` + LODs | Opus 5.6 Medium helper | `tall/A` A11–A12, A14, v2.1 | `ASSETS\models\jarvis_companion\*` → `GAME\assets\models\jarvis_companion_lod{0,1,2}.glb` |
| Gap props Tier 1 (MUST: 11) + Tier 2 (NICE: 5) | Sonnet 5.6 Medium helper | `GAP_ASSETS_SPEC.md` | `ASSETS\models\custom\<name>\*` → `GAME\assets\models\custom\<name>_lod0.glb` (+LODs where >1,200 tris) |
| Riguments: `rig-ref\humanoid_base.glb`, `rig-ref\rig-manifest.json` (65 joints), `rig-ref\jarvis-manifest.json`, `GAME\assets\rigs\humanoid_bonemap.tres` | Main + Opus helper | `tall/A` A8–A9 | files on disk + report |
| Stage 0 foundation in `GAME` (contracts, config, hero kits, parse_check, viewer, style normalizer; project.godot autoloads/layers/InputMap) | Main | `01_BUILDER_CONTRACT.md` §3 | compile sweep `failed=0` |

**Categorisation is already done** (`reference\asset_catalog\README.md`: audited picks, 411-file sync manifest, 55-WAV audio map, VFX mapping). The only new catalog edits: `custom` object (gap models), optional `vfx` / `vfx_extra` (batch 4), and `hero_iron_man` / `jarvis_companion` paths are satisfied by the custom GLBs.

## Helper prompts (Main spawns via its subagent tool with the matching model)

- **Opus 5.6 Medium helper — JARVIS GLB:** *"Read PACK\00_START_HERE.md §3–4, PACK\01_BUILDER_CONTRACT.md §2/§5/§8, PACK\tall\A_ASSETS_AND_RIGS.md (A7–A12, A14 + v2.1 ADDITIONS) and PACK\reference\ASSET_ALLOCATION.md §2. Build ONLY the custom JARVIS companion: `ASSETS\models\jarvis_companion\` (build_jarvis.mjs, raw + LOD0/1/2, 12–24-joint bespoke rig, 8 sockets Socket_SensorEye/RailArmL/RailArmR/PrismCore/VentralTractor/ThrusterRing/DroneBayL/DroneBayR, 6 clips hover_skate_idle/rail_fire/prism_deploy_spread/blink_dash_squash/tow_carry/ragdoll_spark_spin, vcol only) + `ASSETS\rig-ref\jarvis-manifest.json`; `verify-glb.mjs --profile vcol` 3/3 PASS; `sync-to-godot.mjs --id jarvis_companion --out-dir ../aether/assets/models`; 2 viewer PNGs (iso idle + quad prism_deploy_spread) verified + inspected; `--import` clean. Do not touch Iron Man, gap props, aether scripts/scenes, or SRC. Report files, clip list, verification lines, previews."*
- **Sonnet 5.6 Medium helper — gap props (+ VFX):** *"Read PACK\pass1_assets\GAP_ASSETS_SPEC.md, PACK\tall\A_ASSETS_AND_RIGS.md A6/A7/A12 + v2.1 ADDITIONS, PACK\reference\VFX_ALLOCATION.md §4. Execute GAP_ASSETS_SPEC: `ASSETS\tools\asset-pipeline\build_custom_props.mjs` (+ lib/props.mjs) builds every MUST model then NICE models as vcol static GLBs under `ASSETS\models\custom\<name>\`, verify `--profile vcol` PASS, sync to `../aether/assets/models/custom/`, render iso preview PNGs + verify-png + inspect. Only after all 16 are green and imported cleanly: do the optional Binbun VFX drop-in per VFX_ALLOCATION §4 and report copied folders + catalog `vfx`/`vfx_extra` JSON. Also write `ASSETS\tools\asset-pipeline\verify-kit-extras.mjs` (glTF URI closure checker for the ledger batch 2/3 sweep). Do not touch models/iron_man, models/jarvis_companion, rig-ref, aether scripts/scenes, or SRC."*
- **Haiku 5.5 helper — ledger sweeps + verification:** *"Read PACK\pass1_assets\BACKLOG.md, PACK\pass1_assets\GAP_ASSETS_SPEC.md (verification commands), PACK\01_BUILDER_CONTRACT.md §2/§8, PACK\VERIFIER_GATE.md. As the Testing Agent for Pass 1A: flip ledger batches 0, 5, 6 to their proposed dispositions with `node tools/asset-pipeline/asset-ledger.mjs set …` (from ASSETS; spot-check samples first, reasons required); run `verify-kit-extras.mjs` and apply its OK/broken results to batches 2–3; run all verification commands (verify-glb vcol on models/iron_man, models/jarvis_companion, models/custom; --profile pack on synced pack GLBs; verify-png on previews; `--import` error scan; parse_check.tscn; check-catalog.mjs; `asset-ledger.mjs verify`; viewer captures if asked) and write `PACK\pass1_assets\PASS1A_VERIFY_REPORT.md` + append `## Testing Agent Report (Pass 1A)` to ROOT\PLAN.md. You may write only: ledger `set` calls, the two report files, and your own scratch scripts under `ASSETS\tools\asset-pipeline\_p1a_tmp\`. Never edit product files; never flip a status you did not verify."*
