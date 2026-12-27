# TALL SLICE A — Asset Pipeline, Catalog, Viewer & Custom Starter Rigs

**Owner:** one builder (Main, or a strong Helper: Opus 5.6 / Neon 4 High). **No subagents.**
**Reads:** `PACK\01_BUILDER_CONTRACT.md` (§2, §5, §6.1, §8), `PACK\reference\asset_catalog\README.md` + `catalog_recommended.json` + `ASSET_ALLOCATION.md` (the picks are already made and visually verified — do not re-decide them), `PACK\reference\AUDIO_ALLOCATION.md` (audio copy list), optional `PACK\reference\VFX_ALLOCATION.md` §4 (Binbun drop-in, optional), `PACK\game_config.json`, `ROOT\aether\scripts\shared\*.gd`, existing `ASSETS\tools\asset-pipeline\*`, and directory listings of `SRC` (never bulk-read `SRC`).
**Owns (write):** `tools/asset-pipeline/*`, `rig-ref/*`, `models/iron_man/*`, `models/jarvis_companion/*`, `aether/tools/viewer.gd`, `aether/tools/viewer.tscn`, `aether/assets/rigs/*`, `aether/assets/models/*`, `aether/assets/packs/*`, `aether/data/asset_catalog.json`, optional `aether/assets/BinbunVFX*` (see A13).
**Never:** write inside `SRC`; edit `aether/project.godot`, `aether/scripts/**`, `aether/scenes/**`; delete `game/.godot`.

This is a long slice. Work top-to-bottom. Every item has an acceptance check — do not skip ahead and leave holes. The gameplay slices run in parallel and only need `aether/data/asset_catalog.json` (valid schema) plus the two custom GLBs to exist; placeholders cover the time until your files land.

---

## A1. Tool & path sanity
- From `ASSETS`: `godot --version` (4.8.stable), `node --version` (v22.14.0), `gltfpack -h` (1.3), `node tools/asset-pipeline/smoke-test.mjs` (must pass before you change anything).
- Confirm `SRC` exists and is read-only for you. Never run `git` (not installed).

## A2. Inventory & harvest script — `tools/asset-pipeline/harvest-assets.mjs`
- Recursively scans `SRC` (arg `--src <dir>`, default `SRC`) for `.glb .gltf .fbx .obj .png .tga .jpg .wav .ogg .mp3 .tscn .gdshader`.
- Writes `tools/asset-pipeline/asset-catalog.json` (full metadata): `{ "generated_by": "harvest-assets.mjs", "packs": { "<Pack Name>": { "files": [ { "path": "relative/to/SRC", "ext": ".glb", "bytes": 123, "kind": "model|texture|audio|vfx|anim|other" } ], "count": N, "bytes": N } }, "totals": {...} }`. Keep it valid JSON; no absolute machine paths in `aether/data/asset_catalog.json`.
- Runs in < 20 s; `--json` prints the summary counts per pack.

## A3. Curated pack sync — `tools/asset-pipeline/sync-packs.mjs` (new, zero npm deps)
- **The picks are already made, audited and visually verified** — read `PACK\reference\asset_catalog\README.md`, then use `PACK\reference\asset_catalog\catalog_recommended.json` → `sync[]` (`{src, dest, bytes}`, 411 entries, ~232 MB, 0 unresolved URIs) and `fixups[]`. Do not re-decide picks; only add an extra file if something is genuinely missing and note it in your report.
- `sync-packs.mjs` copies every `sync[]` entry from `SRC\<src>` → `game\<dest>` (real copies, never symlinks, never move, never write into `SRC`). `dest` already includes `assets/packs/<category>/<file>` and is **flat per category** (MegaKit glTFs reference `.bin` + textures by bare filename in the same folder — never introduce subfolders for them). Apply `fixups[]`: they are already ordinary `sync[]` entries whose dest name differs from the source basename (alias copies satisfying glTF URIs).
- Must be **idempotent** (skip when dest exists with the same size), default to dry-run-safe behaviour, support `--apply`, and print a manifest `{src, dest, bytes}` + totals; write `tools/asset-pipeline/pack-manifest.json`.
- Budget: `catalog_recommended.json → budget` = 411 files / ~232 MB; hard limits 320 files / 260 MB. Every copied file must exist after sync (verify count + bytes).
- License/readme files: copy `License_Standard.txt` of Quaternius packs into `aether/assets/packs/LICENSE_quaternius_qal.txt`, UAL `License.txt` → `packs/LICENSE_ual_cc0.txt`, the Binbun `license.txt` → `packs/LICENSE_binbun_cc0.txt`, and write `packs/audio/README_source.txt` stating the 400 Sounds Pack has no license file inside.

## A4. Curated picks — use `catalog_recommended.json` (summary)
- `packs/mobs/` (6 GLB, 59.5 MB): `imp.glb`, `puglin.glb`, `elf_female.glb`, `elf_male.glb`, `orc_female.glb`, `orc_male.glb` — byte copies (textures embedded; never re-encode).
- `packs/hero_base/` (9 files, 14.2 MB): `Superhero_Male_FullBody.gltf` + `.bin` + 5 textures + 2 alias copies (`T_Hair_1_Normal_png.png`, `T_Eye_Normal_png.png` — source pack typos; see `fixups[]` and `ASSET_ALLOCATION.md` §8).
- `packs/anims/`: `ual1_standard.glb`, `ual2_standard.glb` (15.0 MB).
- `packs/nature/` (43 glTF, 101 files, 42.9 MB), `packs/props/` (48 glTF, 109 files, 39.5 MB), `packs/village/` (54 glTF, 129 files, 51.1 MB): exactly the `sync[]` picks — tree/rock/flower sets per biome, armory-bay props, village walls/floors/stairs/doors/roofs/vines. Rationale + tiles: `ASSET_ALLOCATION.md` §4–§5.
- `packs/audio/` (55 WAV, 9.8 MB): the copy list in `PACK\reference\AUDIO_ALLOCATION.md` §5 (source → lowercase game-tag names); the `audio` catalog block is already merged into `catalog_recommended.json`.
- Everything else in `SRC` (Synty POLYGON, SIDEKICK `.uasset`, Rokoko/Kevin Iglesias FBX, outfits/hair, extra village/props pieces) stays **out** of the sync by default; you may add the optional outfits/hair or extra village pieces only if a concrete need appears, staying inside the hard budget.

## A5. `aether/data/asset_catalog.json` — frozen schema v2
- Write the `catalog` block of `catalog_recommended.json` as `aether/data/asset_catalog.json` (`schema_version: 2`, every role key populated: `hero_iron_man`, `jarvis_companion`, `mobs.{4 biomes}` + `mobs.gimmicks.{6}`, `boss_colossus`, `poi.{4}`, `building.{8}`, `compound`, `world_props.{4}`, `animations`, `audio` incl. the 7 `null` synth tags, `vfx` `{}` unless you do A13). Its `res://assets/models/iron_man_lod0.glb` and `res://assets/models/jarvis_companion_lod0.glb` entries are satisfied by your own A10/A11 outputs.
- Every path must start with `res://assets/` and exist under `aether/` once A10/A11 are synced. Keep `tools/asset-pipeline/asset-catalog.json` as full source metadata (SRC-relative paths from A2); never put absolute machine paths into `aether/data/asset_catalog.json`.
- Write `tools/asset-pipeline/check-catalog.mjs` validating schema keys, `res://` prefix and file existence → prints `CATALOG OK <n> roles`.

## A6. `verify-glb.mjs` dual profiles
- Add `--profile vcol|pack` (order-independent, also `--profile=vcol`). Default (no flag) keeps today's behaviour so `smoke-test.mjs` still passes.
- `--profile vcol` (strict, custom GLBs): every primitive has `COLOR_0`; zero `images`/`textures`/`samplers`; `baseColorFactor` white (or absent); `POSITION`/`NORMAL`/`TANGENT` float (no quantized accessors); no `EXT_meshopt_compression` / `KHR_mesh_quantization` / Draco; valid skin (≤4 influences, joints in range); animations reference valid nodes/samplers; single embedded buffer, no external URIs.
- `--profile pack` (third-party GLBs): textures/images/PBR extensions allowed (`KHR_materials_emissive_strength` etc. OK); errors on external URIs, missing buffer, `EXT_meshopt_compression`, `KHR_mesh_quantization`; warnings on missing skin/animation; still prints primitives, skins, anims, extensions.
- Update `tools/asset-pipeline/README.md` with both profiles and the new scripts.

## A7. `aether/tools/viewer.gd` refactor (typed GDScript)
- Replace runtime `GLTFDocument` loading with native `load(res_path)` + `instantiate()` (the project is imported with `godot --headless --path aether --import` before capture). Resolve `--model res://…` to `ProjectSettings.globalize_path`, absolute paths allowed (they must already be inside the project + imported if `res://`-less; document that captures use `res://`).
- New flag `--vcol`: only then override every surface with a white `StandardMaterial3D` (`vertex_color_use_as_albedo = true`, roughness 0.82) and audit `COLOR_0` (`VIEWER color0_check=PASS|FAIL`). Without `--vcol`, keep the model's native materials/textures and print `VIEWER materials=native`.
- Keep CLI: `--model <res://…|abs>`, `--clip <name|index>`, `--time <sec>`, `--camera front|side|iso|quad`, `--out <png>`, plus `--vcol`. Unknown args → `VIEWER ERROR` + exit 2. Unknown `--clip` → error listing available clips + exit 1.
- Keep the studio (dark neutral env, key/rim lights, 48 m floor, 0.5/2 m grid, axis strips, 1280×800 Forward+), the quad 4-subviewport layout (front/side/iso/back), and the stdout lines `VIEWER model=`, `VIEWER meshes= surfaces= color0_surfaces= textured_materials=`, `VIEWER color0_check=`, `VIEWER skin_joints=`, `VIEWER skin_bones=`, `VIEWER camera=`, `VIEWER clips=`, `VIEWER animation_clip=…`, `VIEWER screenshot=… size=… bytes=…`, `VIEWER done`.
- Models without skeleton/animation (props) must capture cleanly (no error when no `AnimationPlayer` unless `--clip` was requested). Center/frame any model: compute the AABB of all `MeshInstance3D` under the subject and aim the camera at its center with a distance derived from its size (keep `FOCUS`/distance fallback 1.0 m / 4.5 m) so large pack props and both characters are framed.
- `viewer.tscn` stays valid, main scene untouched (Main switches it in slice F).

## A8. Rig intake (humanoid)
- Copy `SRC\Character Animations + Rig\Universal Animation Library\Unreal-Godot\UAL1_Standard.glb` → `rig-ref/humanoid_base.glb` (byte copy).
- Run `node tools/asset-pipeline/extract-rig.mjs rig-ref/humanoid_base.glb` → `rig-ref/rig-manifest.json` (expect **65 joints**; record the count and joint list summary in your report). Keep `rig-ref/README.md` accurate (append a "v2 intake" note; never modify the GLB afterwards).

## A9. BoneMap resource — `aether/assets/rigs/humanoid_bonemap.tres`
- A Godot `BoneMap` (with `SkeletonProfileHumanoid` profile) mapping the 65-joint UAL skeleton names (`root, pelvis, spine_01..03, neck_01, Head, clavicle_l, upperarm_l, lowerarm_l, hand_l, … thigh_l, calf_l, foot_l, ball_l …`) to the humanoid profile bones. Author the `.tres` (text) or generate it with a headless Godot script; load-test it with a small `--script` loader probe (`load("res://assets/rigs/humanoid_bonemap.tres") is BoneMap` — it touches no autoloads, so `--script` mode is fine) and via the project parse sweep. If a full 65-bone map is impractical, map at least the 15 core humanoid bones (hips, spine, chest, neck, head, both shoulders/upper arms/lower arms/hands, both upper legs/lower legs/feet) and note the rest as unmapped.

## A10. Iron Man custom GLB — `models/iron_man/` (the big one)
- Script `tools/asset-pipeline/build_iron_man.mjs` (Node ESM, zero npm deps; reuse `lib/glb.mjs` / new helpers). Build an armored superhero mesh on the **exact 65-joint UAL skeleton** read from `rig-ref/humanoid_base.glb` (keep the skeleton nodes + inverse bind matrices; replace the mannequin mesh with your armored geometry or add armor shells over it).
- Geometry: layered hard-surface look built from primitives — helmet with faceplate/eye slits, chest/torso plate with a circular chest-core emitter, back flaps, pauldrons, upper-arm/forearm armor, gauntlets, hip/thigh/shin armor, boots with jet vents. Vertex colors (linear `COLOR_0`, authored sRGB→linear): deep crimson primary, gold accents, cool cyan emissive-looking panels (for the chest core/eyes/palm discs), dark graphite joints. White `baseColorFactor`, **zero textures**, `COLOR_0` on every primitive, float POSITION/NORMAL/TANGENT, JOINTS_0/WEIGHTS_0 ≤ 4 influences. ≥ 2,500 and ≤ 25,000 triangles LOD0.
- Toggleable mark sub-meshes with **exact node names** (separate glTF mesh nodes, skinned to the same skeleton): `MkI_ScrapPlates` (rough scrap add-ons visible in lobby previews), `MkII_ShoulderPods` (shoulder missile pods), `Omega_WingFlaps_ChestAperture` (dorsal wing flaps + chest aperture ring).
- **9 canonical sockets** as extra non-deforming glTF nodes parented to the right joint nodes, named **exactly**: `Socket_PalmL` → `hand_l`, `Socket_PalmR` → `hand_r`, `Socket_ChestCore` → `spine_03`, `Socket_ShoulderPodL` → `clavicle_l` (or `upperarm_l`), `Socket_ShoulderPodR` → `clavicle_r`, `Socket_BootJetL` → `foot_l`, `Socket_BootJetR` → `foot_r`, `Socket_BackFlaps` → `spine_03`, `Socket_HeadVisor` → `Head`. Put them at sensible offsets (palms forward of hands, etc.).
- **14 clips, exact names** (see `ASSET_AUDIT.md` §2 table): `idle_grounded, run_sprint, mortal_sprint, hover_idle, flight_cruise, flight_boost, repulsor_aim_r, repulsor_dual_fire, unibeam_brace, slam_dive, slam_impact_pose, air_brake_flip, stall_tumble, aerial_exec_grab`. Preferred method: when joints are the same 65-joint skeleton as `UAL1_Standard.glb`/`UAL2_Standard.glb`, copy the source animation's channel/sampler data into the new GLB and rename it (add a loop/one-shot marker only in docs; glTF has no loop flag). Fallback: `anim.mjs`-style procedural keys. Every clip must exist and be non-empty.
- Pipeline: `node tools/asset-pipeline/build_iron_man.mjs` → `models/iron_man/raw.glb` → `verify-glb.mjs --profile vcol models/iron_man/raw.glb` → LODs via `lod.mjs --in models/iron_man/raw.glb --id iron_man --out-dir models/iron_man` (i.e. `iron_man_lod0.glb`, `_lod1`, `_lod2`; gltfpack `-noq -kn -km -si 1.0|0.5|0.25`) → `verify-glb.mjs --profile vcol models/iron_man` (3/3 PASS) → `node tools/asset-pipeline/sync-to-godot.mjs --id iron_man` (copies `iron_man_lod0/1/2.glb` → `aether/assets/models/`). Note: LODs must keep the 14 clips and named nodes (gltfpack `-kn -km -kn`… keep names; if a LOD drops clips/nodes, keep LOD0 at full data and accept simpler LOD1/2 — verify).

## A11. JARVIS custom GLB — `models/jarvis_companion/`
- Script `tools/asset-pipeline/build_jarvis.mjs`. Bespoke non-humanoid hover-chassis on its own small skeleton (12–24 joints is fine: `root, chassis, sensor_head, gyro_core, fin_l_1.., fin_r_1.., fin_c_1.., rail_arm_l_1, rail_arm_l_2, rail_arm_r_1, rail_arm_r_2, thruster_ring, ventral_ring, drone_bay_l, drone_bay_r` — your naming). Write `rig-ref/jarvis-manifest.json` describing it (joints, rest pose, sockets, clips).
- Look: armored domed sensor-head with glowing optic ring, compact chassis with central gyro core, 3 articulated dorsal prism fins (fan open in the prism clip), twin floating rail-arms, ventral tractor-emitter ring, underside thruster ring. Palette: brushed silver/steel + cyan/amber emissive accents + dark graphite. Vertex colors only, texture-free.
- **8 canonical sockets**, exact names: `Socket_SensorEye`, `Socket_RailArmL`, `Socket_RailArmR`, `Socket_PrismCore`, `Socket_VentralTractor`, `Socket_ThrusterRing`, `Socket_DroneBayL`, `Socket_DroneBayR` (the docs' "7" is wrong — there are 8).
- **6 clips, exact names**: `hover_skate_idle`, `rail_fire`, `prism_deploy_spread` (dorsal fins fan into a satellite prism dish — visibly different end pose), `blink_dash_squash`, `tow_carry`, `ragdoll_spark_spin`.
- Same pipeline as A10: `raw.glb` → `verify-glb.mjs --profile vcol` → LODs `lod.mjs --id jarvis_companion` → verify 3/3 → `sync-to-godot.mjs --id jarvis_companion` → `aether/assets/models/jarvis_companion_lod0.glb` (+ lod1/2).

## A12. Import & pack verification
- `godot --headless --path aether --import` — zero `SCRIPT ERROR`, zero failed imports among your synced files. (Large packs: watch for gltf files whose external `.bin`/textures were missed → copy the missing URIs or drop that file from the pick list; never leave a broken `.gltf` in `aether/assets/packs/`.)
- `node tools/asset-pipeline/check-catalog.mjs` → `CATALOG OK`.
- `node tools/asset-pipeline/verify-glb.mjs --profile pack` on every GLB you synced under `aether/assets/packs/mobs/` and `packs/anims/`.
- `node tools/asset-pipeline/verify-glb.mjs --profile vcol models/iron_man models/jarvis_companion` → 6/6 PASS.

## A13. Optional Binbun VFX sync (only if clean — everything is mapped for you)
- Only after A1–A12 + A14–A16 are green. Exact per-folder verdicts, the source→destination mapping, the minimal copy set (12 Binbun packs merged → `aether/assets/BinbunVFX_Vol2/<Pack>/…` and `aether/assets/BinbunVFX/<pack>/…`, ~6.4 MB) and all merge/typing gotchas are in `PACK\reference\VFX_ALLOCATION.md` §4 (read §4.1–4.5 before copying). Skip the broken demo scenes it lists (`*_scene_full.tscn`, `electric_scene_full.tscn`, `battle_fx_scene_free.tscn`, StatusFX demo, the stray `print("AA")` copy of `VFXControllerBB.gd`).
- Optional extras (only if you also want them; same doc): `GENERIC Particle FX` needs the capital-A `res://Assets/Particle_FX/` → `res://assets/Particle_FX/` path rewrite; `fire_rain` copies whole to `game/fire_rain/`.
- Verify with `godot --headless --path aether --import` (its 39 `class_name` GDScripts join the global cache — run `res://tools/parse_check.tscn` afterwards and make sure it is still `failed=0`). Then replace `"vfx": {}` in `aether/data/asset_catalog.json` with the `vfx` block from `VFX_ALLOCATION.md` §4 (50 tags, all resolvable under the mapping; `vfx_extra` only if you copied the extras). If any import or parse error appears, remove the copied VFX folders and leave `"vfx": {}` — slice E's procedural VFX is primary and must not depend on this.

## A14. Visual proof — PNG captures + inspection (keep PNGs under `models/iron_man/`, `models/jarvis_companion/`, `models/_reports/`)
Run non-headless (see contract §8) and `verify-png.mjs` each:
1. Iron Man `--vcol`: `--model res://assets/models/iron_man_lod0.glb --clip flight_boost --time 0.4 --camera quad --vcol` → file `models/iron_man/preview_quad_flight_boost_t0.40.png`.
2. Iron Man second angle: `--clip idle_grounded --time 0.5 --camera iso --vcol` → `preview_iso_idle_grounded_t0.50.png`.
3. JARVIS `--vcol`: `--model res://assets/models/jarvis_companion_lod0.glb --clip prism_deploy_spread --time 0.5 --camera quad --vcol` → `models/jarvis_companion/preview_quad_prism_deploy_spread_t0.50.png`.
4. Real pack Bestiary GLB, **native** (no `--vcol`): `--model res://assets/packs/mobs/imp.glb --camera quad --out models/_reports/preview_quad_imp_native.png`.
5. Real Quaternius humanoid, native: `--model res://assets/packs/mobs/orc_male.glb --clip Idle_Loop --time 0.6 --camera quad --out models/_reports/preview_quad_orc_native.png` (may need a clip from `packs/anims/ual1_standard.glb`; if the character GLB has no clips, capture without `--clip`).
6. One nature pick and one village pick, native, iso → `models/_reports/preview_iso_nature_*.png`, `preview_iso_village_*.png`.
Open every PNG with your image-reading tool and log PASS/FAIL: silhouette complete (no missing limbs), sockets/extra meshes visible where expected, vertex colors not washed out, native textures intact on pack GLBs, quad tiles all rendered. If a capture FAILS for visual reasons, fix the builder and rebuild (A10/A11) before moving on.

## A15. Catalog + resolver smoke
- A tiny headless Godot script (yours, under `aether/tools/` prefixed `a_check_`, or a Node JSON check) proving: `aether/data/asset_catalog.json` parses; every string path exists on disk; `res://assets/models/iron_man_lod0.glb` and `jarvis_companion_lod0.glb` exist; all 8 `building.*`, 4 `mobs.<BIOME>`, 6 `mobs.gimmicks.*`, 4 `poi.*` keys resolve. (The Testing Agent will re-verify through `AssetResolver` in the real game.)

## A16. Housekeeping
- `node tools/asset-pipeline/smoke-test.mjs` still passes.
- `tools/asset-pipeline/README.md` updated (new scripts, profiles, catalog schema, `--vcol`, pack copy rules).
- `models/iron_man/` and `models/jarvis_companion/` contain: `raw.glb`, `*_lod0/1/2.glb`, preview PNGs; `rig-ref/` contains `humanoid_base.glb`, `rig-manifest.json`, `jarvis-manifest.json`.

## SELF-CHECK (paste results in your report)
```powershell
node tools/asset-pipeline/smoke-test.mjs
node tools/asset-pipeline/check-catalog.mjs
node tools/asset-pipeline/verify-glb.mjs --profile vcol models/iron_man models/jarvis_companion      # 6/6 PASS
node tools/asset-pipeline/verify-glb.mjs --profile pack aether/assets/packs/mobs/*.glb aether/assets/packs/anims/*.glb
godot --headless --path aether --import                                                                # no SCRIPT ERROR / no failed import of your files
godot --headless --path aether res://tools/parse_check.tscn                                            # PARSE CHECK total=N failed=0, exit 0 (Main creates this in Phase 0)
godot --headless --path aether --check-only --script res://tools/viewer.gd                             # standalone script (no autoload refs) -> exit 0
# viewer captures (A14) + verify-png.mjs on each PNG + your visual PASS/FAIL lines
```
**Done = A1–A16 checked; report files, catalog role count, manifest joint count (65), clip lists, capture PASS/FAIL table, gaps.**


---

# v2.1 ADDITIONS — Slice A (authoritative over earlier text where they differ)

- **Working dirs changed:** Godot project = `ROOT\aether` (`GAME`); asset layer = `ROOT\assets` (`ASSETS`; in this brief every `ASSETS` path is relative to `ROOT\assets`). Run Node asset commands from `ASSETS`; run Godot commands from `ROOT` with `--path aether` (e.g. `godot --headless --path aether --import`). Sync destinations: `..\aether\assets\packs\<category>\...` and `..\aether\assets\models\...` → inside Godot these are `res://assets/packs/...`, `res://assets/models/...` (unchanged). Update `sync-to-godot.mjs` default out dir from `game/assets/models` to `../aether/assets/models` (relative to ASSETS).
- **Viewer moves into the game project:** copy `ASSETS\game\tools\viewer.gd|tscn` → `GAME\tools\viewer.gd|tscn` and apply the A7 refactor there (native `load().instantiate()`, `--vcol`, `VIEWER materials=native|vcol`). `ASSETS\game\` remains the legacy studio (do not delete it; do not run Godot against it for game gates).
- **Style normalizer (Quaternius-Midpoint Smooth Matte PBR):** copy `PACK\contracts_reference\style_normalizer.gd` → `GAME\tools\style_normalizer.gd` (Main/Stage 0 does the copy; you wire it). Attach it as the import script for synced third-party scenes under `GAME\assets\packs\` (per-file `import_script/path="res://tools/style_normalizer.gd"` in the `.import` after first import, or importer default — pick whichever survives `--import` cleanly and document it in `tools/asset-pipeline/README.md`). NEVER attach it to `iron_man_lod0.glb` / `jarvis_companion_lod0.glb`. Tiers: kaykit/kenney → BELOW; bestiary/highpoly/synty → ABOVE; everything else → MIDPOINT (our Quaternius nature/village/props/elf/orc/superhero = MIDPOINT; `packs/mobs/imp.glb` + `puglin.glb` = ABOVE — keep them in a `packs/mobs/bestiary/` subfolder or path containing `bestiary` so the heuristic tags them correctly, and update `catalog_recommended.json`-derived catalog paths accordingly, or adjust `_infer_tier` to match `packs/mobs/imp.glb|puglin.glb`). Record the resulting tier counts on a viewer capture (materials look matte, not glossy).
- **Catalog metadata:** in `tools/asset-pipeline/asset-catalog.json` tag every model with `style_tier` (`BELOW_QUATERNIUS` | `MIDPOINT_QUATERNIUS` | `ABOVE_QUATERNIUS`); `game` catalog (`GAME\data\asset_catalog.json`) = the `catalog` block of `catalog_recommended.json` (do not add machine paths).
- **Stage exit additions:** `--import` zero errors with normalizer wired; custom LODs 6/6 PASS `--profile vcol`; pack GLBs PASS `--profile pack`; `check-catalog.mjs` OK; render + inspect the 3 viewer PNGs.
