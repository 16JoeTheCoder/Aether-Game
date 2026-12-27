# ASSET_AUDIT — What is actually in `SRC` and how to use it (audited 2026-12-27)

> **Start at the catalog hub instead: `asset_catalog/README.md`.** It links the full inventory (`asset_catalog/INVENTORY.md`), complete per-pack model lists (`MODELS_*.md`), animations (`ANIMATIONS.md`), the pre-made copy manifest + catalog (`catalog_recommended.json`), the game-part allocation (`asset_catalog/ASSET_ALLOCATION.md`), the rendered contact sheets (`../asset_previews/sheets/`, 387 models, 9 sheets) and the audio/VFX catalogs (`../AUDIO_ALLOCATION.md`, `../VFX_ALLOCATION.md`). This file remains the short audit summary.

`SRC = C:\Users\Josef\Documents\Aether-Game\assets\fresh untouched assets` — **read-only**, 9,393 files, 4,529 MB. Folder name contains spaces; always quote it.
Everything below was measured on disk (file counts, GLB headers, WAV headers, `.tscn` headers). Trust this file over any older pack text.

## 0. TL;DR for builders

- **Humanoid rig:** Quaternius Universal Animation Library rig — **65 joints**, 43 clips per library (UAL1 + UAL2 = 86 clips), CC0, shipped as `.glb` (`Unreal-Godot/UAL1_Standard.glb`, `UAL2_Standard.glb`). `Superhero_Male/Female_FullBody.gltf`, `Elf_*`, `Orc_*` all use the **same 65-joint skeleton** (same joint names), so UAL clips play on them directly.
- **Bestiary:** only **2** animated-rig (but animation-less) monsters: `Imp.glb` (9.4 MB, 55 joints, embedded textures) and `Puglin.glb` (7.9 MB, 55 joints) — Quaternius "Bestiary – Dungeon Monsters Kit" free version, QAL license.
- **Audio:** one "400 Sounds Pack" — **400 `.wav` files, 85 MB, avg 1.3 s, longest 17 s**, general SFX + short musical jingles. **No `.ogg`, no `.mp3`, no music loops, no stems, no Sonniss/Shapeforms/Leohpaz/Kenney packs.**
- **VFX:** 15 folders — 12 Binbun-style **Godot scene/shader projects** (CC0) + "GENERIC Particle FX" (14 GPUParticles scenes/tres) + `fire_rain` + `CloudSourceCode`. **Not flipbook textures; not Kenney.** Their scenes reference `res://assets/BinbunVFX_Vol2/...` / `res://assets/BinbunVFX/...` absolute paths, so a scene copied alone is broken.
- **3D environment:** Quaternius-style Fantasy/Medieval/Nature MegaKits as `.gltf + .bin + .mtl/.fbx/.obj` triples (no `.glb`), plus Synty POLYGON packs: mostly FBX source (`POLYGON Generic`), Godot-format projects (`POLYGON Starter (Godot)`, `Holiday Weapons`, `Pride Weapons`, `Wheelchair`), and `SIDEKICK Starter Unreal` which is **`.uasset` only — unusable in Godot**.
- **No KayKit. No Quaternius "Ultimate Monsters". No Synty "Free POLYGON" by that name.** Do not go looking; map from the tables below.

## 1. Directory census of `SRC`

| Top folder | Pack | Files | Size | Usable formats |
| :--- | :--- | ---: | ---: | :--- |
| 3D Models | Bestiary - Dungeon Monsters Kit | 22 | 46.5 MB | **2 GLB** (Imp, Puglin) + FBX + textures |
| 3D Models | Characters - Fantasy Races Kit | 47 | 96.5 MB | **4 GLB** (Elf_F/M, Orc_F/M, 65 joints, textures embedded) |
| 3D Models | Universal Base Characters | 112 | 126.4 MB | **Superhero_Male_FullBody.gltf, Superhero_Female_FullBody.gltf** (65 joints, 7 embedded images) + hairstyles |
| 3D Models | Modular Character Outfits - Fantasy | 195 | 279.9 MB | 50 glTF outfit parts (Ranger/Peasant) — optional gear |
| 3D Models | Stylized Nature MegaKit | 454 | 116.5 MB | 68 glTF (trees, dead/twisted trees, bushes, grass, flowers, mushrooms, rocks) + textures |
| 3D Models | Fantasy Props MegaKit | 517 | 155.3 MB | 94 glTF (barrels, chests, banners, candles, cages, chains, anvil, books...) |
| 3D Models | Medieval Village MegaKit | 936 | 166.3 MB | 176 glTF (modular walls, floors, doors/frames, roofs, stairs, balconies, bridges, towers) |
| 3D Models | POLYGON Generic SourceFiles v3 | 584 | 125.1 MB | Synty: 467 **FBX only** (no gltf) + textures; generic greybox/decals — low value |
| 3D Models | POLYGON Starter (Godot) | 356 | 13.5 MB | whole Godot project (own `.godot`, `.res`, `.tscn`); do not cherry-pick |
| 3D Models | POLYGON Holiday Weapons / Pride Weapons / Wheelchair | 2421 / 85 / 122 | 152 / 4.7 / 7.8 MB | theme irrelevant; skip |
| 3D Models | POLYGON BowAndCrossbow / QuadBike SourceFiles | 8 / 17 | 0.4 / 1 MB | FBX source only; skip |
| 3D Models | SIDEKICK Starter Unreal | 918 | 167.8 MB | **`.uasset` only — skip** |
| Character Animations + Rig | Universal Animation Library (UAL1) | 9 | 60.7 MB | **GLB 65 joints, 43 clips** (CC0) + FBX Unity variants |
| Character Animations + Rig | Universal Animation Library 2 (UAL2) | 13 | 69.4 MB | **GLB 65 joints, 43 clips** (CC0) + `Mannequin_F.glb` (65 joints, 0 clips) |
| Character Animations + Rig | Kevin Iglesias Human/Dwarf ... Animations FREE (9 packs) + dummies | ~1,090 | ~824 MB | **FBX only** + blend; different rigs; skip unless needed |
| Character Animations + Rig | Rokoko Free Mocap FBX 263 | 583 | 1,949 MB | **FBX only**, Mixamo-suffixed; heavy; skip by default |
| Sound | 400 Sounds Pack | 400 | 85.2 MB | **WAV only** |
| VFX | 15 folders | 515 | 21.1 MB | Godot `.tscn`/`.gdshader`/`.gd`/`.tres`/`.res`/`.png`/`.hdr` (see §5) |

## 2. Rigs, joints and clip names (verified from GLB JSON)

- **65-joint skeleton** (UAL1, UAL2, Mannequin_F, Elf_Female, Elf_Male, Orc_Female, Orc_Male, Superhero_Male_FullBody, Superhero_Female_FullBody):
  `root, pelvis, spine_01, spine_02, spine_03, neck_01, Head, clavicle_l, upperarm_l, lowerarm_l, hand_l, index_01_l, index_02_l, index_03_l, index_04_leaf_l, middle_01_l..middle_04_leaf_l, pinky_01_l..pinky_04_leaf_l, ring_01_l..ring_04_leaf_l, thumb_01_l..thumb_04_leaf_l` (same `_r`), `thigh_l, calf_l, foot_l, ball_l, ball_leaf_l, thigh_r, calf_r, foot_r, ball_r, ball_leaf_r`.
- **55-joint skeleton** (Imp, Puglin): same core names without pinky/ball_leaf: `root, pelvis, spine_01..03, neck_01, Head, clavicle/upperarm/lowerarm/hand + index/middle/ring/thumb chains, thigh/calf/foot/ball`.
- **UAL1 clips (43):** `A_TPose, Crouch_Fwd_Loop, Crouch_Idle_Loop, Dance_Loop, Death01, Driving_Loop, Fixing_Kneeling, Hit_Chest, Hit_Head, Idle_Loop, Idle_Talking_Loop, Idle_Torch_Loop, Interact, Jog_Fwd_Loop, Jump_Land, Jump_Loop, Jump_Start, PickUp_Table, Pistol_Aim_Down, Pistol_Aim_Neutral, Pistol_Aim_Up, Pistol_Idle_Loop, Pistol_Reload, Pistol_Shoot, Punch_Cross, Punch_Jab, Push_Loop, Roll, Sitting_Enter, Sitting_Exit, Sitting_Idle_Loop, Sitting_Talking_Loop, Spell_Simple_Enter, Spell_Simple_Exit, Spell_Simple_Idle_Loop, Spell_Simple_Shoot, Sprint_Loop, Swim_Fwd_Loop, Swim_Idle_Loop, Sword_Attack, Sword_Idle, Walk_Formal_Loop, Walk_Loop`.
- **UAL2 clips (43):** `A_TPose, Chest_Open, ClimbUp_1m, Consume, Farm_Harvest, Farm_PlantSeed, Farm_Watering, Hit_Knockback, Idle_FoldArms_Loop, Idle_Lantern_Loop, Idle_No_Loop, Idle_Rail_Call, Idle_Rail_Loop, Idle_Shield_Break, Idle_Shield_Loop, Idle_TalkingPhone_Loop, LayToIdle, Melee_Hook, Melee_Hook_Rec, NinjaJump_Idle_Loop, NinjaJump_Land, NinjaJump_Start, OverhandThrow, Shield_Dash, Shield_OneShot, Slide_Exit, Slide_Loop, Slide_Start, Sword_Block, Sword_Dash, Sword_Heavy_Combo, Sword_Regular_A, Sword_Regular_A_Rec, Sword_Regular_B, Sword_Regular_B_Rec, Sword_Regular_C, Sword_Regular_C_Combo(Regular_Combo), TreeChopping_Loop, Walk_Carry_Loop, Yes, Zombie_Idle_Loop, Zombie_Scratch, Zombie_Walk_Fwd_Loop`.
  (The two `Sword_Regular_*` combo entries are named `Sword_Regular_Combo` / `Sword_Regular_C`; list them from the GLB rather than trusting this prose.)
- The "53-joint rig" in older docs is `examples/placeholder/rig.glb` (demo fixture, synthetic). It is **not** a target rig.

### Suggested Iron Man 14-clip mapping (same 65-joint skeleton → copy animation data, rename)
| Game clip name | Source clip (library) |
| :--- | :--- |
| `idle_grounded` | `Idle_Loop` (UAL1) |
| `run_sprint` | `Sprint_Loop` (UAL1) |
| `mortal_sprint` | `Jog_Fwd_Loop` (UAL1) |
| `hover_idle` | `Idle_Shield_Loop` (UAL2) |
| `flight_cruise` | `NinjaJump_Idle_Loop` (UAL2) |
| `flight_boost` | `Shield_Dash` (UAL2) |
| `repulsor_aim_r` | `Pistol_Aim_Neutral` (UAL1) |
| `repulsor_dual_fire` | `Pistol_Shoot` (UAL1) |
| `unibeam_brace` | `Spell_Simple_Shoot` (UAL1) |
| `slam_dive` | `NinjaJump_Start` (UAL2) |
| `slam_impact_pose` | `NinjaJump_Land` (UAL2) |
| `air_brake_flip` | `Roll` (UAL1) |
| `stall_tumble` | `Hit_Knockback` (UAL2) |
| `aerial_exec_grab` | `Melee_Hook` (UAL2) |
If a clip cannot be copied cleanly, generate a procedural clip of that exact name (pose keyframes) — the name must exist in the final GLB, contents may be approximate.

## 3. Bestiary / mob mapping (no dedicated art exists for the gimmicks — derive them)

| Role | Catalog key | Base asset(s) | How |
| :--- | :--- | :--- | :--- |
| Wilds swarmers | `mobs.SUNLIT_WILDS` | `Imp.glb`, `Orc_Male.glb` | Imp 1.5–2.0x, Orc 1.5x; tint via `biome_rim.gdshader` |
| Basalt raiders | `mobs.BASALT_CANYONS` | `Orc_Male.glb`, `Orc_Female.glb`, `Puglin.glb` | 2.0–2.5x |
| Crystal elites | `mobs.CRYSTAL_HIGHLANDS` | `Elf_Male.glb`, `Elf_Female.glb`, `Puglin.glb` | 2.5–3.0x |
| Ash Rift heavies | `mobs.ASH_RIFT` | `Orc_Male.glb`, `Puglin.glb`, `Imp.glb` | 3.0–3.5x |
| `BILE_TICK` | `mobs.gimmicks.BILE_TICK` | `Imp.glb` (scaled ~0.9–1.1x, glowing belly sphere added in C) | puntable suicide chain-detonator |
| `HOOK_HARPY` | `mobs.gimmicks.HOOK_HARPY` | `Imp.glb` or `Elf_Female.glb` with wing/harpoon props built in C | flying harpoon tether |
| `MIRROR_SENTINEL` | `mobs.gimmicks.MIRROR_SENTINEL` | `Elf_Male.glb` + shield disc mesh | frontal reflection |
| `RIFT_LEECH_JUGGERNAUT` | `mobs.gimmicks.RIFT_LEECH_JUGGERNAUT` | `Orc_Male.glb` at 3.5x + siphon ring | stability drain |
| `SIEGE_BREACHER` | `mobs.gimmicks.SIEGE_BREACHER` | `Orc_Male.glb` (armored, ram) | anti-turtle raid unit |
| `VOID_HUNTER` | `mobs.gimmicks.VOID_HUNTER` | `Puglin.glb` / `Imp.glb` dark-tinted | boss add |
| Boss | `boss_colossus` | `Orc_Male.glb` as base body; C builds the 4.5x/5.5x colossus with armor-plate meshes, core, plates | `game_config.json → boss_colossus` |
| Herald | (C internal) | `Orc_Male.glb` / `Elf_Male.glb` elite-tinted | 50% / 25% stability mini-boss |

All of the above GLBs embed their textures (`images` 4–8) → the **pack** profile (textured) applies; do **not** run them through the `vcol` contract or gltfpack re-compression. Copy them as-is into `aether/assets/packs/mobs/`.

## 4. Environment / POI / building mapping

- `packs/nature/` ← from `Stylized Nature MegaKit\glTF\` (each item = `.gltf` + `.bin`, optionally external textures — copy the `.gltf`, its `.bin`, and referenced textures preserving relative paths). Picks: `CommonTree_1..5`, `DeadTree_1..5`, `Bark_TwistedTree`, `Bush_*`, `Grass_*`, `Fern_1`, `Flower_*`, `Mushroom_*`, rock items — list the folder to pick exact names. Biome use: Wilds = green trees/bushes/flowers; Basalt = dead trees, rocks, pillars (scale rocks up); Crystal = rocks + procedural crystal meshes in C; Ash Rift = dead trees + rocks.
- `packs/village/` ← from `Medieval Village MegaKit\glTF\` (walls, corners, floors, doors/frames, stairs/ramps, balconies, tower/bridge pieces) → Starter Compound armory bay shell/ruin POIs/building module visuals (building gameplay colliders stay primitive `BoxShape3D` regardless of visual mesh).
- `packs/props/` ← from `Fantasy Props MegaKit\Exports\glTF\` (barrels, chests, cages, chains, banners, candles, anvil, weapon racks) → POI dressing; also `Superhero_Male_FullBody.gltf` (hero base/mortal body reference) into `packs/hero_base/`.
- Budget: keep total synced packs under ~120 MB and < 150 files; prefer .gltf that are self-contained-ish (check the `"images"`/`"buffers"` URIs of each gltf with a 5-line Node script before copying; copy every referenced URI).
- Synty FBX (`POLYGON Generic`) can be skipped; the Quaternius kits cover every biome/compound need.

## 5. VFX folders (all Godot-native, different from the old prompt's description)

| Folder | Contents | Use |
| :--- | :--- | :--- |
| `ExplosionFXFree` (Binbun, CC0) | `vfx_air_explosion_01.tscn`, `vfx_ground_explosion_01.tscn`, `vfx_nuke_explosion_01.tscn` + shaders/scripts | good match for slam / barrage / boss hits — only if copied whole |
| `HitFXFree` (CC0) | `vfx_hit_01/02`, `vfx_impact_01/02`, `vfx_big_impact_01/02` | melee/repulsor impacts |
| `ElectricFXFree` (CC0) | `vfx_ball_lightning_01`, `vfx_zap_lightning_01` | arc lightning, shock fence |
| `FlameFXFree` (CC0) | `vfx_basic_fire_01` | napalm wake, fire props |
| `ElementalMagicFXFree` (CC0) | fire area/cast/projectile | meteor trail |
| `DarkMagicFXFree` (CC0) | evil area/ball/projectile | Rift/void effects |
| `BattleFXFree` (CC0) | charge/claw/shield/slash/swing blanks | shield/parry rings |
| `StatusFXFree` (CC0) | `vfx_status_shatter` (uses `format=4` tscn) | icing/stall shatter |
| `GodotBeamVFXFree` | `base_beam_vfx.tscn` + beam shaders/controller | **Unibeam / orbital beams** |
| `GodotLootVFX` | loot beam scenes common→mythic | Power Core / Super-Charge Core / meteor beacons |
| `MagicProjectilesVFX` | 12 projectile scenes (basic/javelin/wave) | repulsor bolts, micro-missiles |
| `PortalVFX` | `simple_portal_vfx.tscn` | sky-tear / rift |
| `GENERIC Particle FX` | 14 GPUParticles `.tscn` (fire, smoke, dust, rain, snow, fog, leaves, flies, sun beam) | ambient biome particles, fog/weather |
| `fire_rain` | `fire_rain.tscn` + `.res` meshes | meteor shower |
| `CloudSourceCode` | triplanar cloud `.gdshader` + `.tres` | sky layer |

**Critical gotcha:** every Binbun `.tscn` references its scripts/shaders as `res://assets/BinbunVFX_Vol2/<Pack>/...` (or `res://assets/BinbunVFX/beam_vfx/...` for the beam pack). To use them you must copy the **whole folder named `assets`' content** into `aether/assets/` so those `res://assets/...` paths resolve (e.g. `SRC\VFX\ExplosionFXFree\assets\BinbunVFX_Vol2\...` → `aether/assets/BinbunVFX_Vol2/...`; `SRC\VFX\GodotBeamVFXFree\BinbunVFX\...` → `aether/assets/BinbunVFX/...`). Copying one `.tscn` (or placing it under `aether/assets/packs/vfx/...`) breaks the references.
Because that is fragile and unowned by anyone but slice A/E, **the primary VFX path is procedural** (GPUParticles3D + custom shaders built in `aether/scripts/vfx/*` and `aether/assets/shaders/*`). Slice A may sync the Binbun packs into `aether/assets/BinbunVFX*` only if it verifies with `godot --headless --path aether --import` that every copied scene loads; `vfx.<tag>` catalog entries then point at those `res://assets/BinbunVFX*/...tscn` files. Otherwise leave `vfx` empty — E never depends on them.

## 6. Audio (WAV only) — folders, durations and SFX mapping

| Folder | Files | Notes / examples |
| :--- | ---: | :--- |
| `Combat and Gore` | 17 | `bone_snap, crunch, crunch_quick, crunch_splat, crunch_splat_2, kick, punch, punch_2, punch_3, slap, splat_double_quick, splat_quick, squelching_1..4, swipe` |
| `Weapons` | 15 | `harsh_thud, shot_muffled, sword_*` |
| `Machines` | 7 | `drill_whizz, hydraulic_down/up, industrial_door_close/open` |
| `Environment` | 24 | `air_burst, ambient_wind (8.6 s), water_boiling_loop (10 s), water_babbling_loop (4 s), fire_lighting, ...` |
| `Retro` | 25 | `explosion_large/medium/quick/small, power_up, power_up_2, power_down, hurt, jump, coin` |
| `Musical Effects` | 111 | short 1–4 s jingles per instrument (8-bit, brass, grand_piano, harpsichord, music_box, sitar, steel_drums, synth_bass, vibraphone, xylophone × ~11 moods) — **not** loopable stems |
| `UI` | 30 | `click_double_on/off, pop_*, cancel ...` |
| `Other` | 20 | `applause, elastic_twang, finger_click ...` |
| `Materials` | 33 | `cardboard_*, metal/hard impacts ...` |
| `Items` | 24 | `coins_gather_medium, book_*, air_pump ...` |
| `Footsteps` | 33 | carpet/gravel/grass variations |
| `Human` | 17 | coughs/belches/voice grunts |
| `Match Three` | 20 | synth blips |
| `Card and Board` | 24 | misc |

Durations: 400 files, min 0.07 s, max 17.14 s, avg 1.30 s, total 8.6 min. Format: uncompressed `.wav` (16-bit PCM). Godot imports them as `AudioStreamWAV`.

**Suggested catalog `audio.<tag>` mapping** (copy to `aether/assets/packs/audio/`):

| Tag | Source file(s) | Notes |
| :--- | :--- | :--- |
| `repulsor` | `Weapons/shot_muffled.wav` (+ layered `power_up.wav` synth in mixer) | short zap |
| `missile` | `Environment/air_burst.wav` or `Retro/throw.wav` | whoosh |
| `unibeam` | `Retro/power_up_2.wav` / `Machines/drill_whizz.wav` | looped/pitched by AudioMixer |
| `slam` | `Retro/explosion_medium.wav` + `Combat and Gore/crunch.wav` | layered |
| `sonic_boom` | `Retro/explosion_large.wav` (low-pass) | bass thump |
| `gore_splat` | `Combat and Gore/splat_quick.wav`, `splat_double_quick.wav`, `squelching_1..4.wav`, `crunch_splat.wav` | random pick |
| `wall_splat` | `Combat and Gore/crunch_splat_2.wav`, `bone_snap.wav` | |
| `build_snap` | `Machines/hydraulic_up.wav` + `Materials/...metal...` | |
| `alarm_klaxon` | `Retro/power_down.wav` or `Musical Effects/horror_sting.wav` (pitched) — else synthesize | |
| `boss_roar` | synthesize (low saw/noise) or `Retro/explosion_large.wav` pitched down | |
| `stem_calm`, `stem_combat`, `stem_cataclysm` | **leave `null`** | AudioMixer synthesizes 4 adaptive layers (pad / percussion-brass / wind-shear / klaxon-choir-heartbeat) with `AudioStreamGenerator` or code-built `AudioStreamWAV`, raising intensity with `StabilityTier`/`GamePhase`; WAV SFX layer on top |

## 7. Licenses (keep the license files when copying packs into `aether/assets/packs/`)

- **Quaternius** (Bestiary, Fantasy Races, Universal Base Characters, Modular Outfits, MegaKits, UAL): QAL v1.0 / CC0 (UAL). Commercial use OK, no credit needed, **don't redistribute the raw asset packs as assets** — ship them only as part of the game; never commit/copy `fresh untouched assets/` wholesale into a public release.
- **Binbun VFX** (`BattleFX`, `DarkMagicFX`, `ElectricFX`, `ElementalMagicFX`, `ExplosionFX`, `FlameFX`, `HitFX`, `StatusFX`, Beam/Loot/Projectiles/Portal): CC0 per their `license.txt`.
- **Synty POLYGON** packs: Synty license (not needed if skipped as recommended).

## 8. Existing pipeline facts slice A must respect

- `tools/asset-pipeline/extract-rig.mjs [glb]` writes `rig-ref/rig-manifest.json` (auto-selects the single `.glb` in `rig-ref/`).
- `anim.mjs` presets are only `idle`, `lurch`, `hold_then_snap` (foot-grounded, heuristic bone roles incl. Quaternius names). Extending it with new presets is allowed but retarget-copy from UAL is cheaper and better.
- `verify-glb.mjs` today accepts only `--allow-missing-color0` / `--json`; unknown options exit 2. Add `--profile vcol|pack` without breaking the default mode used by `smoke-test.mjs`.
- `sync-to-godot.mjs` validates every file with the strict vcol contract and copies to `aether/assets/models/` only. Pack copies (textured GLBs, glTF, audio) need a separate path (e.g. `sync-packs.mjs` or a `--pack` mode) that skips the vcol check for `pack`-profile assets.
- `lod.mjs` / gltfpack rule for **custom** models only: `-noq -kn -km -si 1.0|0.5|0.25` (never `-c`, `-cc`, `-cz`; no quantization, no meshopt).
- `viewer.gd` currently loads via runtime `GLTFDocument` (drops vertices on the demo fixture), always overrides with white vcol material, and has no `--vcol` flag. Slice A replaces that with native `load().instantiate()` and preserves native materials unless `--vcol` is passed.
