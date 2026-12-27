# ASSET CATALOG — START HERE (navigation hub for Opus 5.6 & any builder)

> **v3 path note:** the Godot project is now `ROOT\aether` (`res://`); `catalog_recommended.json → dest_root` is `aether/` (so `sync[].dest` like `assets/packs/mobs/imp.glb` lands in `ROOT\aether\assets\packs\...`). Source paths (`SRC = ROOT\assets\fresh untouched assets`) are unchanged. `ASSETS` = `ROOT\assets` (asset tools/models/rig-ref).


Everything about the downloads in `SRC` (`C:\Users\Josef\Documents\Aether-Game\assets\fresh untouched assets`, read-only) is catalogued here. **Do not scan `SRC`.** Look it up in this folder. All 45 packs / 9,393 files are covered; the 387 usable 3D models were rendered and visually inspected (0 failed tiles).

## Read in this order (stop as soon as you have what you need)

| # | File | Answers | Read when |
| :--- | :--- | :--- | :--- |
| 1 | **`ASSET_ALLOCATION.md`** | Which asset goes to which game part (hero, JARVIS, mobs, boss, biome props, POIs, compound, 8 building modules, VFX, audio) + visual notes + gotchas | **first — always** |
| 2 | **`catalog_recommended.json`** | Machine-readable: `sync[]` copy manifest (411 files, ~232 MB) + ready `catalog` block for `aether/data/asset_catalog.json` | slice A (sync + catalog), anyone checking a role path |
| 3 | `../asset_previews/sheets/sheet_01..09.png` + `TILE_INDEX.md` | Visual contact sheets of all 387 renderable models (tile number = index in `TILE_INDEX.md` / `index.tsv`) | when you want to see the pick |
| 4 | Detail lookups | `INVENTORY.md` (45-pack overview + verdicts), `MODELS_CHARACTERS.md`, `MODELS_NATURE.md`, `MODELS_PROPS.md`, `MODELS_VILLAGE.md`, `MODELS_SYNTY_AND_SKIP.md`, `ANIMATIONS.md`, `TEXTURES.md`, `LICENSES.md` | only for the pack/asset you are picking from |
| — | `../AUDIO_ALLOCATION.md`, `../VFX_ALLOCATION.md`, `../ASSET_AUDIT.md`, `../MCP_SETUP.md` | Audio tags/files/synth list · VFX scenes/roots/mapping · audit summary · Godot MCP clients | audio (E), VFX (E/slice A optional), reference |

## "I need…" lookup

| I need… | Go to | Pre-decided pick (already in `catalog_recommended.json`) |
| :--- | :--- | :--- |
| Hero Iron Man / JARVIS meshes | `ASSET_ALLOCATION.md` §2 | **custom slice-A GLBs** on the 65-joint UAL rig; `hero_base/Superhero_Male_FullBody.gltf` is the only suitable body reference |
| Hero 14 clip sources | `../ASSET_AUDIT.md` §2 + `ANIMATIONS.md` | UAL1/UAL2 mapping table |
| Mob visuals (4 biomes + 6 gimmicks + herald + boss) | `ASSET_ALLOCATION.md` §3 | `mobs.{BIOME}` + `mobs.gimmicks.*` + `boss_colossus` (Imp, Puglin, Elf×2, Orc×2) |
| Biome foliage / rocks | `ASSET_ALLOCATION.md` §4 | `world_props.{BIOME}` (43 nature glTFs synced) |
| POIs, compound armory bay | `ASSET_ALLOCATION.md` §5.1–5.2 | `poi.{BIOME}`, `compound` |
| 8 building module visuals | `ASSET_ALLOCATION.md` §5.3 | `building.{8 keys}` (colliders stay primitive `BoxShape3D`; turret/pad/capacitor/pylon partly procedural) |
| Audio SFX / music | `../AUDIO_ALLOCATION.md` (catalog block already merged) | 55 WAVs synced; stems + boss roar + shock fence synthesized |
| VFX flipbooks/scenes | `../VFX_ALLOCATION.md` | procedural primary; Binbun CC0 scenes optional (copy whole pack only) |
| Textures / license | `TEXTURES.md` / `LICENSES.md` | Quaternius QAL, UAL CC0, Binbun CC0; 400 Sounds Pack has no license file |
| What NOT to use | `MODELS_SYNTY_AND_SKIP.md`, `INVENTORY.md` (SKIP column) | Synty POLYGON packs, SIDEKICK (.uasset), Rokoko mocap, Kevin Iglesias FBX |

## Folder map

| File | Kind | Contents |
| :--- | :--- | :--- |
| `README.md` | hub | this file |
| `ASSET_ALLOCATION.md` | hand-written | game-part → asset allocation, visual descriptions, gotchas |
| `catalog_recommended.json` | generated | `sync[]` (src → dest + bytes), `fixups[]`, `catalog` (role → `res://`), budget stats |
| `INVENTORY.md` / `INVENTORY.json` | generated | all 45 packs: counts, sizes, verdicts; JSON = every file (9,393), all 422 glTF/GLB metadata, 400 WAV durations |
| `MODELS_CHARACTERS.md` | generated | 11 character GLBs/glTFs + 8 hairs + 4 outfits + 26 modular parts + texture variations |
| `MODELS_NATURE.md` / `MODELS_PROPS.md` / `MODELS_VILLAGE.md` | generated | 68 / 94 / 176 items with path, size, mesh+texture counts |
| `MODELS_SYNTY_AND_SKIP.md` | generated | Synty/Unreal packs: what is inside, why skipped |
| `ANIMATIONS.md` | generated | UAL1+UAL2 clip names & lengths (86), Kevin Iglesias stems, Rokoko summary |
| `TEXTURES.md` | generated | every texture file per pack |
| `LICENSES.md` | hand-written | license per pack + flags |
| `gltf_details.json`, `animations_parsed.json` | generated data | raw parsed metadata |
| `../asset_previews/sheets/` | rendered | `sheet_01..09.png`, `index.tsv`, `TILE_INDEX.md`, `render_log.txt` |
| `../asset_previews/pack_overviews/` | copied | 13 official Quaternius/Binbun preview images |
| `../asset_previews/audio_catalog.tsv` | generated | 400 WAVs: folder, file, duration, bytes |

Sheet ranges: `sheet_01` = chars(0–10) + hair(11–18) + outfits(19–22) + parts(23–47) · `sheet_02` = part(48) + nature(49–95) · `sheet_03` = nature(96–116) + props(117–143) · `sheet_04` = props(144–191) · `sheet_05` = props(192–210) + village(211–239) · `sheet_06` = village(240–287) · `sheet_07` = village(288–335) · `sheet_08` = village(336–383) · `sheet_09` = village(384–386).

## 30-second facts (don't get surprised)

- **Humanoid rig = 65-joint Quaternius UAL rig** (`ual1_standard.glb`, `ual2_standard.glb`: 43 clips each, CC0). Elf/Orc/Superhero share the same 65 joints → UAL clips play directly. **Imp & Puglin are 55-joint with no clips** → procedural motion.
- **Not in the downloads (build procedurally):** sci-fi/robot/mech models, JARVIS parts, crystals, turrets, jump pads, sky-drop pods, energy effects, music loops/stems, UI icons/fonts. Templates/placeholders are procedural; kit-bash with village/props where noted.
- **Audio = 400 WAV SFX only** (avg 1.3 s; no ogg/mp3, no loops) → synth the 4 adaptive layers.
- **VFX = Binbun CC0 Godot scenes** that reference `res://assets/BinbunVFX_Vol2/...` / `res://assets/BinbunVFX/...` (copy whole pack or don't copy at all). Procedural VFX is the primary path.
- **No KayKit / Kenney / Sonniss / Shapeforms / Leohpaz / Ultimate Monsters packs exist.** Synty POLYGON/SIDEKICK content is skipped (FBX-only greybox / `.uasset`).
- **Sync plan** = `catalog_recommended.json → sync[]`: 411 files / ~232 MB (mobs 59.5, village 51.1, nature 42.9, props 39.5, anims 15.0, hero_base 14.2, audio 9.8 MB). Hard budget 320 files / 260 MB.
- **Gotchas** (flat glTF texture URIs, Superhero normal-map typo fix-ups, village scale/flat floors, hair platinum color, TwistedTree = red trees, Imp/Puglin looks): `ASSET_ALLOCATION.md` §8.

## Who uses what

- **Slice A (assets):** copy `sync[]` from `SRC` → `aether/` (flat glTF + `.bin` + textures per folder, apply `fixups[]`, never touch `SRC`); write `aether/data/asset_catalog.json` = `catalog` block from `catalog_recommended.json` (its `res://assets/models/iron_man_lod0.glb` / `jarvis_companion_lod0.glb` entries are created by slice A itself); then build the two custom GLBs.
- **Slices B / C / D / E:** never reference pack paths directly — call `AssetResolver` with the role keys (`mobs.<BIOME>`, `mobs.gimmicks.<X>`, `boss_colossus`, `poi.<BIOME>`, `world_props.<BIOME>`, `building.<MODULE>`, `compound`, `hero_iron_man`, `jarvis_companion`, `audio.<tag>`). If a key is missing, use your placeholder/procedural path (contract §5).
- **Testing Agent:** `smoke_test` invariant 1 checks the catalog roles resolve — the expected keys are exactly those in `catalog_recommended.json → catalog`.
