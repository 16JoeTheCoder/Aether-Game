# VFX_ALLOCATION — `SRC\VFX` (15 folders) → Iron Aether Swarm

`SRC = C:\Users\Josef\Documents\Aether-Game\assets\fresh untouched assets` (read-only; nothing in `SRC` was modified, no Godot run).
Everything below was read from disk on 2026-12-27: directory census, every `.tscn` header and node list, every `ext_resource` path, every `#include`, every `.gd` signature, every `license.txt`.
"`aether/`" = the Godot project `aether\` on disk = `res://`. "Usable scene" = effect scene you can instantiate; "demo/showroom" = scene that only showcases effects and is not needed at runtime.

**Scope of verification.** Static only — `res://` references were resolved against the copy mapping in §4 for all 40 `.tscn`, 100+ `.tres`, 44 `.gd`, 50+ shaders. Every reference was checked for existence on disk. Actual Godot 4.8 import (`godot --headless --path aether --import`) was **not** run by this audit and remains the gate before any Binbun scene is put in the catalog.

---

## 1. Summary — all 15 folders

Totals: **515 files, 22,153,146 bytes (21.13 MiB)**, **81 `.tscn`** = **64 usable effect scenes** (50 Binbun + 13 `GENERIC` prefabs + `fire_rain`) + **13 demo/showroom scenes** + **4 helper scenes** (`scene_empty` ×3, `guy.tscn`), **44 `.gd`**, **8 `license.txt`** (all CC0, Binbun3D).
Three reference families exist:

- **Root A — `res://assets/BinbunVFX_Vol2/<Pack>/...`** (8 packs; on disk `SRC\VFX\<Pack>\assets\BinbunVFX_Vol2\{<Pack>,shared}\`). Destination: `aether/assets/BinbunVFX_Vol2/<Pack>/` + one merged `aether/assets/BinbunVFX_Vol2/shared/`.
- **Root B — `res://assets/BinbunVFX/<sub>/...`** (4 packs; on disk `SRC\VFX\<Pack>\BinbunVFX\{<sub>,shared}\`). Destination: `aether/assets/BinbunVFX/<sub>/` + one merged `aether/assets/BinbunVFX/shared/`.
- **Other** — `GENERIC Particle FX` (`res://Assets/Particle_FX/...`, capital **A**), `fire_rain` (`res://fire_rain/...`), `CloudSourceCode` (no `res://` references at all).

| # | Folder | What it is | License (file on disk) | Files | Bytes | `.tscn` (effect / demo / helper) | Format notes | Required `res://` root (dest under `aether/`) |
|---:|:---|:---|:---|---:|---:|:---|:---|:---|
| 1 | `BattleFXFree` | Binbun "Battle FX": blank templates — charge, claw, shield, slash, swing | CC0 (Binbun3D) `BattleFX\license.txt` | 31 | 1,763,760 | 6 (5 / 1 / 0) | all `format=3`, `unique_id=` node attrs | `res://assets/BinbunVFX_Vol2/BattleFX/...` → `aether/assets/BinbunVFX_Vol2/` |
| 2 | `CloudSourceCode (triplanar shader)` | `shader_type sky` sky+cloud shader + 7 procedural NoiseTexture2D `.tres` | **none** | 11 | 6,908 | 0 | `.gdshader` + `.gdshaderinc` (0 bytes) + `.tres` + `.uid` | none (manual sky material) |
| 3 | `DarkMagicFXFree` | Binbun dark magic: evil area / ball / projectile | CC0 (header text says "Stylized Flame FX" — copy-paste) | 29 | 1,765,498 | 5 (3 / 2 / 0) | `format=3`, `unique_id=` | `res://assets/BinbunVFX_Vol2/DarkMagicFX/...` |
| 4 | `ElectricFXFree` | Binbun electric: ball lightning, zap lightning | CC0 | 24 | 2,675,819 | 5 (2 / 2 / 1 `shared/scene_empty`) | `format=3`, `unique_id=` | `res://assets/BinbunVFX_Vol2/ElectricFX/...` |
| 5 | `ElementalMagicFXFree` | Binbun elemental (fire): area, cast, projectile | CC0 | 28 | 1,503,785 | 5 (3 / 1 / 1 `shared/scene_empty`) | `format=3`, `unique_id=`, partial `.uid` | `res://assets/BinbunVFX_Vol2/ElementalMagicFX/...` |
| 6 | `ExplosionFXFree` | Binbun explosions: air, ground, nuke | CC0 | 23 | 1,774,679 | 4 (3 / 1 / 0) | `format=3`, `unique_id=` | `res://assets/BinbunVFX_Vol2/ExplosionFX/...` |
| 7 | `fire_rain` | One huge self-contained fire-meteor-rain cascade (20 GPUParticles3D) | **none** | 38 | 3,704,372 | 1 (1 / 0 / 0) | `format=3` **with** `unique_id=`, embedded `@tool` GDScript + 33 embedded shaders, 17 PNG, 3 `.res` meshes | `res://fire_rain/...` → `aether/fire_rain/` |
| 8 | `FlameFXFree` | Binbun stylized flame + overlay material | CC0 | 16 | 1,708,017 | 2 (1 / 1 / 0) | `format=3`, `unique_id=` | `res://assets/BinbunVFX_Vol2/FlameFX/...` |
| 9 | `GENERIC Particle FX` | Synty-branded particle prefabs (GPUParticles3D + StandardMaterial3D): fire, smoke, dust, fog, rain, snow, leaves, flies, sun beam, candle | **none on disk** (contains `SyntyLogo.svg` + `logo.png` → treat as Synty licence, unverified) | 48 | 2,773,063 | 14 (13 / 1 `Overview` / 0) | `format=3`, **no** `unique_id=`; own `project.godot` says Godot 4.5 Forward Plus | `res://Assets/Particle_FX/...` (capital A) → **rewrite** or `game/Assets/` |
| 10 | `GodotBeamVFXFree` | Binbun beam: one configurable `BaseBeamVFX` + controller | **none** | 15 | 34,668 | 1 (1 / 0 / 0) | `format=3`, `unique_id=`, `.uid` present | `res://assets/BinbunVFX/beam_vfx/...` → `aether/assets/BinbunVFX/` |
| 11 | `GodotLootVFX` | Binbun loot beams: floating + ground variants × 6 rarities | **none** | 45 | 161,926 | 13 (12 / 1 / 0) | `format=3`, `unique_id=`, `.uid` present | `res://assets/BinbunVFX/loot_effects/...` |
| 12 | `HitFXFree` | Binbun stylized hits: hit / impact / big_impact (pack dir is **`StylizedHitFX`**) | CC0 | 22 | 150,634 | 7 (6 / 1 / 0) | `format=3`, `unique_id=`, no `.import` (pure shader) | `res://assets/BinbunVFX_Vol2/StylizedHitFX/...` |
| 13 | `MagicProjectilesVFX` | Binbun projectiles: basic / javelin / wave × 4 colours | **none** | 129 | 259,839 | 13 (12 / 1 / 0) | `format=3`, **no** `unique_id=`, `.uid` present | `res://assets/BinbunVFX/magic_projectiles/...` |
| 14 | `PortalVFX` | Binbun portal: `SimplePortalVFX` (parallax/stencil portal) | **none** | 15 | 205,758 | 1 (1 / 0 / 0) | `format=3`, `unique_id=`, `.uid`; uses `stencil_mode` shader + `@export_tool_button` → needs Godot ≥ 4.5 | `res://assets/BinbunVFX/portal_vfx/...` |
| 15 | `StatusFXFree` | Binbun status: `vfx_status_shatter` + status overlay shaders + mannequin demo | CC0 | 41 | 3,664,420 | 4 (1 / 1 / 2 helper+demo) | **mixed**: effect = `format=3`; `status_fx_free.tscn` + `guy.tscn` = **`format=4`** | `res://assets/BinbunVFX_Vol2/StatusFX/...` |
| | **Total** | | | **515** | **22,153,146** | **81** | | |

**Broken / unresolvable references found (4 packs, 36 missing targets in total — all inside demo scenes except Portal's orphan shader):**

| Pack | Broken file | Missing targets | Effect on usable scenes |
|:---|:---|:---|:---|
| `BattleFXFree` | demo `battle_fx_scene_free.tscn` | 1: `effects/shield/vfx_blank_shield_02.tscn` | none — the 5 effect scenes resolve |
| `DarkMagicFXFree` | demo `dark_magic_fx_scene_full.tscn` | 18: `vfx_ball_evil_02`, `vfx_ball_void_01/02`, `vfx_ball_black_01/02`, `vfx_evil_area_02`, `vfx_void_area_01/02`, `vfx_black_area_01/02`, `vfx_evil_vortex`, `vfx_void_vortex`, `vfx_black_vortex`, `vfx_evil_projectile_02`, `vfx_void_projectile_01/02`, `vfx_black_projectile_01/02` (all full-pack scenes) | none — `dark_magic_fx_scene_free.tscn` and the 3 effect scenes resolve |
| `ElectricFXFree` | demo `electric_scene_full.tscn` | 16: `vfx_zap_lightning_02..04`, `vfx_zap_plasma_01/02`, `vfx_ball_lightning_02..04`, `vfx_ball_plasma_01/02`, `vfx_impact_lightning_01..04`, `vfx_impact_plasma_01/02` | none — `electric_scene_free.tscn` + 2 effect scenes resolve |
| `StatusFXFree` | demo `status_fx_free.tscn`, helper `shared/guy/guy.tscn` | 1: `StatusFX/effects/overlay/poison_overlay.tres` | none — `vfx_status_shatter.tscn` resolves |
| `PortalVFX` | orphan `src/shader/transparent.gdshader` (not referenced by any scene) | 3 shader includes: `util/blend.gdshaderinc`, `util/uvtools.gdshaderinc`, `util/alpha.gdshaderinc` (the pack only ships `util/dithering.gdshaderinc`) | none — scene uses `portal.gdshader`, `portal_glow.gdshader`, `portal_stencil.gdshader`, all of which resolve |

No other `res://` reference or `#include` is missing. `GENERIC Particle FX` (39 refs), `fire_rain` (20 refs), `GodotBeamVFXFree` (6), `GodotLootVFX` (73), `MagicProjectilesVFX` (137), `PortalVFX` (4), `HitFXFree` (43), `ExplosionFXFree` (30), `FlameFXFree` (10), `ElementalMagicFXFree` (19) all resolve 100 % under the §4 mapping.

**Surprises found:**

1. **`VFXControllerBB.gd` is not identical in every Vol2 pack.** `ExplosionFXFree`'s copy (94 lines) has an extra debug `print("AA")` inside `_restart_particles()`; the other 5 packs' copies (93 lines) do not. Everything else in the Vol2 `shared/` folders is byte-identical. When merging `shared/`, use the 93-line version (or strip the `print` line) — otherwise every Explosion restart prints `AA` to the log.
2. **`StatusFXFree` is the only pack with `format=4` scenes** (`status_fx_free.tscn`, `shared/guy/guy.tscn`) and the only one shipping a rigged mannequin (`shared/guy/guy.glb`, 598,844 bytes + `idle.anim`). Its effect scene `vfx_status_shatter.tscn` is ordinary `format=3`.
3. **Two demo scenes share the same scene UID** (`uid://b2kag0m8md31y`): `DarkMagicFXFree\...\dark_magic_fx_scene_full.tscn` and `FlameFXFree\...\flame_fx_free_scene.tscn`. Both are demos; skip the Dark one anyway.
4. **`MagicProjectilesVFX` ships 36 materials, 66 gradient/noise `.tres` and 2 `.ptex` graphs**; one material folder is misspelled `mrpojectile_javelin_02` (references match, so harmless). Do not rename inside the pack.
5. **`GENERIC Particle FX` is not Binbun** — mesh/material style is Synty (`SyntyLogo.svg`, `logo.png`) and it has no license file. Its scenes reference `res://Assets/Particle_FX/...` with a capital **A**; `aether/assets/` already exists lower-case, so on Windows/macOS the folder cannot exist separately — a text rewrite is required for case-sensitive export targets (see §4).
6. **`fire_rain` has no scripts as files** — its `@tool` inspector script is embedded as a `GDScript` sub-resource inside the 270 KB `.tscn` (plus 33 embedded shaders). Nothing external except `res://fire_rain/textures/*.png` and `res://fire_rain/meshes/*.res`. Its node lines carry `unique_id=` (Godot 4.6+ era serialization) — verify it imports on 4.8 before relying on it.
7. **`CloudSourceCode` is a sky shader, not a cloud layer mesh**, and its `shader/util/triplanar.gdshaderinc` is **0 bytes** and never included by `main.gdshader`. `night_noise_01/02` uniforms are not shipped as textures (assign any NoiseTexture2D).
8. **HitFXFree has zero textures/imports** — 22 files, 0.15 MB, 100 % procedural shaders: the cheapest, highest-value pack in the set.
9. **All 44 `.gd` files are `@tool`** (they execute in the editor only when a scene is opened in the editor; at runtime `_ready`/`play()` behave normally). None use `preload()` or dynamic `load()`; everything is wired through `.tscn` `ext_resource`.

---

## 2. Per-folder inventory of usable scenes

Paths in the "Scene" column are relative to the pack's reference root shown in the folder header; prefix with the root to get the `res://` path. "Anim" = animation clips in the scene's `AnimationPlayer` (length from the `.tscn`; unspecified length = Godot default 1.0 s).

### 2.1 `BattleFXFree` — root `res://assets/BinbunVFX_Vol2/` (on disk `BattleFXFree\assets\BinbunVFX_Vol2\`)
31 files, 1.76 MB. CC0. Scripts: `VFXBattleChargeBB.gd`, `VFXBattleShieldBB.gd`, `VFXBattleSlash.gd`, `VFXBattleSwingBB.gd` + shared `VFXControllerBB`, `VFXEmitterBB`, `VFXOmniLightBB`. Shaders: `attack_particles`, `claw`, `shards`, `shield_aura`, `shield_orbit`, `shield_shell`, `shield_surface`, `slash`, `swing` (+ shared `checker`, `sky`). All `format=3`, `unique_id`. "Blank" = no textures, pure shader — designed to be tinted via `primary_color/secondary_color/tertiary_color/emission`.

| Usable scene | Contents | Anim / script | One-line description |
|:---|:---|:---|:---|
| `BattleFX/effects/charge/vfx_blank_charge.tscn` | root `VFXBlankCharge`; 1 GPUParticles3D + 1 MeshInstance3D | `RESET`, `main` **2.4 s**, `stop`; `VFXBattleChargeBB.gd` | Energy charge / power-up aura converging on the caster; tint for Unibeam charge, Crossed-Unibeam wind-up, orbital flare charge |
| `BattleFX/effects/claw/vfx_blank_claw.tscn` | 6 MeshInstance3D slash quads | `main` **0.6 s**, `stop`; `VFXBattleSwingBB.gd` | 3-line claw rake; melee/claw attack swipes |
| `BattleFX/effects/shield/vfx_blank_shield_01.tscn` | 3 MeshInstance3D (shell / orbit / aura) + 1 GPUParticles3D | `open`/`close` (default 1.0 s); `VFXBattleShieldBB.gd` | Spherical shield / barrier dome; aegis bubble, mirror-shield dome reference |
| `BattleFX/effects/slash/vfx_blank_slash.tscn` | 1 MeshInstance3D arc + 1 GPUParticles3D | `open`/`close` (default 1.0 s); `VFXBattleSlashBB.gd` | Single slash arc; sword/parry swipe |
| `BattleFX/effects/swing/vfx_blank_swing.tscn` | 1 MeshInstance3D trail | `main` **0.5 s**, `stop`; `VFXBattleSwingBB.gd` | Weapon swing trail; harpoon/cable throw arc |
| *(demo)* `BattleFX/battle_fx_scene_free.tscn` | showroom with camera/lights | — | **BROKEN**: references missing `effects/shield/vfx_blank_shield_02.tscn`. Skip |

Other files: `icons/leaf.png`, `shared/suzanne.obj` (demo monkey), `shared/story_studio_02_1k.hdr` (demo HDRI), `shared/scene_empty`-style helpers are in other packs.

### 2.2 `DarkMagicFXFree` — root `res://assets/BinbunVFX_Vol2/`
29 files, 1.77 MB. CC0 (text says "Stylized Flame FX" — author copy-paste). Scripts `VFXDarkAreaBB`, `VFXDarkBallBB`, `VFXDarkProjectileBB` + shared. Shaders: `area_dark`, `dark_lift`, `dark_projectile_flares/_glow/_trail`, `dark_ring`, `dark_vortex`, `orb`, `void_aura`, `void_ball`, `void_core`, `void_particles` (+ shared).

| Usable scene | Contents | Anim / script | One-line description |
|:---|:---|:---|:---|
| `DarkMagicFX/effects/area/vfx_evil_area_01.tscn` | root `VFXEvilArea_01`; 4 MeshInstance3D ground rings/disc + OmniLight3D | `open`/`close` (1.0 s); `VFXDarkAreaBB.gd` — exports `area_radius` 1.0, `wave_frequency`, colour, light, audio | Lingering dark ground area field (corruption/vortex ring); recolour for gravity-well floor, sky-tear corruption, siphon zone |
| `DarkMagicFX/effects/ball/vfx_ball_evil_01.tscn` | 3 MeshInstance3D (core/aura/orb) + GPUParticles3D + OmniLight3D | `open`/`close` (1.0 s); `VFXDarkBallBB.gd` — `displacement_amount/frequency`, colour, light | Pulsating dark orb with displaced shell; recolour for repulsor gravity well core, void projectile charge, boss core |
| `DarkMagicFX/effects/projectile/vfx_evil_projectile_01.tscn` | 5 MeshInstance3D (core + flares + trail) + OmniLight3D | `open`; `VFXDarkProjectileBB.gd` | Dark projectile with flare trail; rift bolt / siphon shot |
| *(demo)* `DarkMagicFX/dark_magic_fx_scene_free.tscn` | showroom, 3 effects | — | Works; optional reference |
| *(demo)* `DarkMagicFX/dark_magic_fx_scene_full.tscn` | showroom advertising paid pack | — | **BROKEN** (18 missing scenes). Skip |

### 2.3 `ElectricFXFree` — root `res://assets/BinbunVFX_Vol2/`
24 files, 2.68 MB. CC0. Scripts `VFXElectricBallBB`, `VFXZapBB`, `VFXImpactLightningBB` (unreferenced by free scenes) + shared. Shaders `electric_particle`, `four_point_star`, `glow`, `ground_impact`, `ground_streaks`, `impact_sphere`, `zap` (+ shared).

| Usable scene | Contents | Anim / script | One-line description |
|:---|:---|:---|:---|
| `ElectricFX/effects/zap/vfx_zap_lightning_01.tscn` | root `VFXZapLightning_01`; 6 GPUParticles3D (main bolt, ground impact, ground streaks, impact sphere, glow, …) + OmniLight3D | `main` **1.4 s**; `VFXZapBB.gd` — exports `height` 6.0, `frequency`, `amplitude`, `noise_strength`, `impact_frequency`, `streaks_frequency`, colours | Vertical lightning strike from `height` metres to ground with ground-impact streaks; shock-fence arc, arcane lightning, electric boss adds |
| `ElectricFX/effects/ball/vfx_ball_lightning_01.tscn` | 4 GPUParticles3D (ball core + orbiting arcs) + OmniLight3D | `open` **1.4 s**, `close`; `VFXElectricBallBB.gd` — `frequency`, `amplitude`, colours | Crackling ball-lightning orb; crystal chain detonation node, stun orb, charged core |
| *(demo)* `ElectricFX/electric_scene_free.tscn` | showroom, 2 effects | — | Works; optional |
| *(demo)* `ElectricFX/electric_scene_full.tscn` | showroom advertising paid pack | — | **BROKEN** (16 missing scenes). Skip |
| *(helper)* `shared/scene_empty.tscn` | lit empty showroom floor | — | Not an effect |

### 2.4 `ElementalMagicFXFree` — root `res://assets/BinbunVFX_Vol2/`
28 files, 1.50 MB. CC0. Scripts `VFXElementalAreaBB`, `VFXElementalCastBB` (no `class_name`), `VFXElementalProjectileBB` + shared. Shaders `area_glow`, `area_ground`, `cast_flare`, `projectile_core`, `projectile_particles`, `projectile_streaks`, `projectile_tail` (+ shared).

| Usable scene | Contents | Anim / script | One-line description |
|:---|:---|:---|:---|
| `ElementalMagicFX/effects/area/vfx_fire_area_01.tscn` | root `VFXFireArea_01`; 3 MeshInstance3D (ground disc, glow, emblem) + GPUParticles3D | `open` **0.7 s** / `close` **0.7 s**; `VFXElementalAreaBB.gd` — exports `area_radius` 1.4, `animation_steps`, `particles_amount` 64, colour, light | Burning ground area / fire field; napalm pool, magma geyser warning ring, residual fire |
| `ElementalMagicFX/effects/cast/vfx_fire_cast_01.tscn` | 3 MeshInstance3D flares around caster | `main` **0.8 s**, `stop` 0.8 s; `VFXElementalCastBB.gd` | Fire cast flash at the caster's hands; napalm ignite burst, flare pop, fire-ability cast |
| `ElementalMagicFX/effects/projectile/vfx_fire_projectile_01.tscn` | 4 MeshInstance3D (core, head, tail, streaks) + GPUParticles3D + OmniLight3D | `open` **0.5 s** / `close` **0.5 s**; `VFXElementalProjectileBB.gd` — exports wave/spiral/particle params | Fiery projectile with streaming tail; meteor head, boss magma glob, napalm grenade |
| *(demo)* `ElementalMagicFX/elemental_magic_scene_free.tscn` | showroom, 3 effects, camera | — | Works; optional |
| *(helper)* `shared/scene_empty.tscn` | showroom floor | — | Not an effect |

### 2.5 `ExplosionFXFree` — root `res://assets/BinbunVFX_Vol2/`
23 files, 1.77 MB. CC0. Script `VFXExplosionBB.gd` (exports colours, `emission` 1.0, light, `noise_scale/scroll`, `smoke_texture`, `smoke_amount` 40, `use_stepped_shading`, audio). Shaders `explosion_bits`, `explosion_core`, `explosion_impact`, `explosion_rings`, `explosion_smoke`, `explosion_sphere`, `explosion_trails`, `smoke_trail` (+ shared). Each effect carries an `AudioStreamPlayer3D` with **no stream assigned** — audio is left to the game (play `audio.slam` / `audio.missile` tags instead).

| Usable scene | Contents | Anim / script | One-line description |
|:---|:---|:---|:---|
| `ExplosionFX/effects/ground/vfx_ground_explosion_01.tscn` | root `VFXGroundExplosion_01`; 8 GPUParticles3D (Core, Smoke, Rings, Impact1, Impact2, Shrapnel, Bits, BitsTrail) + OmniLight3D | `main` **2.6 s**; `VFXExplosionBB.gd` | Stylized ground explosion with shock rings, shrapnel, smoke; slam, pod impact, crystal chain, orbital impact, geyser burst |
| `ExplosionFX/effects/air/vfx_air_explosion_01.tscn` | 8 GPUParticles3D + OmniLight3D | `main` **2.6 s**; `VFXExplosionBB.gd` | Mid-air explosion (ring-heavy, bits + smoke trails); missile/air kills, sonic boom, sky-tear airburst |
| `ExplosionFX/effects/nuke/vfx_nuke_explosion_01.tscn` | 5 GPUParticles3D + 2 MeshInstance3D (sphere/rings) + OmniLight3D | `main` **4.0 s**, `stop`; `VFXExplosionBB.gd` | Large nuke/mushroom explosion with expanding sphere and rings; Crossed-Unibeam detonation, sky-tear shockwave, boss phase break |
| *(demo)* `ExplosionFX/explosion_fx_scene_free.tscn` | showroom, 3 effects | — | Works; optional |

⚠ `shared/script/VFXControllerBB.gd` in this pack contains the stray `print("AA")` (see §1).

### 2.6 `FlameFXFree` — root `res://assets/BinbunVFX_Vol2/`
16 files, 1.71 MB. CC0. Script `VFXFireBB.gd` (exports `emission` 6.0, light, `flame_scale` Vector2, `hide_core`, `particles_amount` 32, `wobble_frequency/scroll`, `proximity_fade`, audio). Shaders `fire_core`, `fire_overlay`, `fire_particle` (+ shared).

| Usable scene | Contents | Anim / script | One-line description |
|:---|:---|:---|:---|
| `FlameFX/effects/fire/vfx_basic_fire_01.tscn` | root `VFXBasicFire_01`; 1 GPUParticles3D + 1 core MeshInstance3D + OmniLight3D | `open` **0.4 s** / `close` **0.5 s**; `VFXFireBB.gd` | Stylized flame body (one looping fire emitter + core glow); napalm wake tiles, burning props, braziers, residual fire |
| *(material)* `FlameFX/effects/overlay/basic_fire_overlay_material.tres` | `ShaderMaterial` using `fire_overlay.gdshader` | — | Overlay material to set any prop mesh on fire (no scene of its own) |
| *(demo)* `FlameFX/flame_fx_free_scene.tscn` | showroom (`main` 4.0 s) | — | Works; optional |

### 2.7 `HitFXFree` (pack dir `StylizedHitFX`) — root `res://assets/BinbunVFX_Vol2/`
22 files, 0.15 MB, **no textures, no `.import` files**. CC0. Script `VFXImpactBB.gd` (exports colours, `emission` 1.0, light, `flash_noise_scale`, `hide_core`, `proximity_fade`, audio). Shaders `flare`, `four_point_star`, `glow`, `impact_core`, `impact_slash`, `impact_sphere`, `spiral_dust`, `streaks`, `util/blend_util.gdshaderinc` (+ shared `VFXControllerBB`, `VFXOmniLightBB`).

| Usable scene | Contents | Anim / script | One-line description |
|:---|:---|:---|:---|
| `StylizedHitFX/effects/hit/vfx_hit_01.tscn` | root `VFXHit_01`; 1 MeshInstance3D flash + 3 GPUParticles3D (four-point star, sparks, glow) + OmniLight3D | `main` **1.6 s**, `stop`; `VFXImpactBB.gd` | Light contact hit spark/star flash; repulsor bolt impact, harpoon hit, parry flash, drone bolt hit |
| `StylizedHitFX/effects/hit/vfx_hit_02.tscn` | 1 MeshInstance3D + 3 GPUParticles3D + OmniLight3D | `main` **1.6 s**; `VFXImpactBB.gd` | Alternate light hit (different streak/flare mix); second variation |
| `StylizedHitFX/effects/impact/vfx_impact_01.tscn` | root `VFXImpactSmall_01`; 2 MeshInstance3D + 5 GPUParticles3D + OmniLight3D | `main` **2.0 s**; `VFXImpactBB.gd` | Medium impact burst with spiral dust ring; melee hit, missile airburst, shield pings |
| `StylizedHitFX/effects/impact/vfx_impact_02.tscn` | root `VFXImpactSmall_02`; 2 MeshInstance3D + 5 GPUParticles3D + OmniLight3D | `main` **2.0 s**; `VFXImpactBB.gd` | Alternate medium impact |
| `StylizedHitFX/effects/big_impact/vfx_big_impact_01.tscn` | root `VFXBigImpact_01`; 2 MeshInstance3D + 5 GPUParticles3D + OmniLight3D | `main` **2.0 s**; `VFXImpactBB.gd` | Heavy impact with broad flash + dust; missile explosion, heavy melee, crystal shatter accent, boss hit |
| `StylizedHitFX/effects/big_impact/vfx_big_impact_02.tscn` | root `VFXBigImpact_02`; 2 MeshInstance3D + 5 GPUParticles3D + OmniLight3D | `main` **2.0 s**; `VFXImpactBB.gd` | Alternate heavy impact |
| *(demo)* `StylizedHitFX/stylized_hit_vfx_scene_free.tscn` | showroom, 6 effects | — | Works; optional |

### 2.8 `StatusFXFree` — root `res://assets/BinbunVFX_Vol2/`
41 files, 3.66 MB. CC0. Scripts `VFXStatusBB.gd` (no `class_name`; exports colours, `emission` 2.0, `hue_variation`, noise, `particles_amount` 32, `lifetime` 2.0, `emission_shape`, `particles_orbit/radial/vertical`, `proximity_fade`) + shared. Shaders: `aura_particle`, `aura_sphere`, `bubble_particle`, `heal_particle`, `ice_particle`, `noise_particle`, `sleep_particle`, `status_overlay`, `streaks`, `texture_particle`.

| Usable scene | Contents | Anim / script | One-line description |
|:---|:---|:---|:---|
| `StatusFX/effects/status/vfx_status_shatter.tscn` | root `VFXStatusShatter`; 1 MeshInstance3D + 1 GPUParticles3D | `open`/`close` (default 1.0 s); `VFXStatusBB.gd` | Status-break burst: orbiting shards fly off an aura shell; stasis/ice shatter on break, frozen-kill burst, crystal break |
| `StatusFX/effects/overlay/shatter_overlay.tres` | `ShaderMaterial` on `status_overlay.gdshader` | — | Screen/object overlay material used by the shatter effect |
| *(demo, `format=4`)* `StatusFX/status_fx_free.tscn` | 696 KB showroom on the mannequin, 21 spot lights, AnimationTree | — | **BROKEN** (missing `poison_overlay.tres`). Skip |
| *(helper, `format=4`)* `shared/guy/guy.tscn` (+ `guy.glb` 598 KB, `idle.anim`) | rigged mannequin | — | Demo mannequin only; skip |

**Unused-but-shipped shader material** (usable as manual reference, no scene/tres provided): `ice_particle.gdshader`, `heal_particle.gdshader`, `bubble_particle.gdshader`, `sleep_particle.gdshader`, `aura_sphere.gdshader`, `aura_particle.gdshader`, `noise_particle.gdshader`, `texture_particle.gdshader`. These are exactly the effects you need for aegis bubble / stasis net / heal aura / ice — read them when writing `aether/assets/shaders/*`.

### 2.9 `GodotBeamVFXFree` — root `res://assets/BinbunVFX/` (on disk `GodotBeamVFXFree\BinbunVFX\`)
15 files, 34.7 KB. No `license.txt`. Script `vfx_beam_controller.gd` (no `class_name`; `@tool`; typed) + shaders `beam_ball`, `beam_core`, `beam_flare`, `beam_outer`, `glow_particle` + `shared/texture/placeholder.png`. `format=3`, `unique_id`.

| Usable scene | Contents | Anim / script | One-line description |
|:---|:---|:---|:---|
| `beam_vfx/effects/base/base_beam_vfx.tscn` | root `BaseBeamVFX`; 6 MeshInstance3D (BeamStart, BeamCore, BeamOuter, BeamFlare1/2, BeamEnd) + 2 GPUParticles3D (start/end) + 3 `AudioStreamPlayer3D` (AudioStart/Mid/End, streams empty) | no animations — driven live by `vfx_beam_controller.gd`: exports `primary/secondary/tertiary_color`, `emission` 3.0, `noise_texture`, `noise_twist`, `scroll_speed`, `beam_radius` 0.2, `start_radius` 0.3, `start_flare`, `edge_softness`, `enable_end`, `pulse_strength/frequency/speed`, `start/end_emitting`, `start/end_amount`, `preview`, **`end_point : Node3D`**, `beam_length` 4.0, `open_amount` 0–1, audio fields; `follow_node()` | The workhorse beam: origin→`end_point` (or fixed `beam_length`), radius/length/colour/noise/pulse all live-tunable, `open_amount` ramps thickness 0→1 for wind-up; use for Unibeam, orbital sky beams, tractor/siphon tethers |

### 2.10 `GodotLootVFX` — root `res://assets/BinbunVFX/`
45 files, 0.16 MB. No `license.txt`. Scripts `vfx_loot.gd` (`class_name VFXLoot extends VFXEffect`) + shared `vfx_effect.gd` (`class_name VFXEffect`). Shaders `billboard_flare`, `glow_core`, `glow_tube`, `particle_star` + shared utils `uv_util.gdshaderinc`, `hsl_util.gdshaderinc`, `blend_util.gdshaderinc` → `_get_materials/_get_particles/_get_lights` lookups. `format=3`, `unique_id`, `.uid` present. No AnimationPlayer — effects are always-on loops (`emitting`, `amount`, `lifetime` exports).

| Usable scene | Contents (children besides root) | One-line description |
|:---|:---|:---|
| `loot_effects/effects/floating/loot_vfx_common.tscn` | `LootVFX_Common`: Ring_01, Ring_02, Flare, GlowCore + GPUParticles3D2 + OmniLight3D (4 meshes) | **Floating** loot marker, lowest tier: 2 ground rings + flare + glow core, **no** light pillars |
| `loot_effects/effects/floating/loot_vfx_uncommon.tscn` | `LootVFX_Uncommon`: Ring_01..03, Flare, GlowCore + GPUParticles3D2 + OmniLight3D (5 meshes) | Floating marker: adds third ring, still no pillars |
| `loot_effects/effects/floating/loot_vfx_rare.tscn` | `LootVFX_Rare`: Ring_01..03, Flare, GlowCore, **Pillar_01, Pillar_02** + GPUParticles3D2 + OmniLight3D (7 meshes) | Floating marker: first tier with the twin vertical light pillars (beam columns) |
| `loot_effects/effects/floating/loot_vfx_epic.tscn` | `LootVFX_Epic`: Ring_01..03, Flare, GlowCore, Pillar_01, Pillar_02 + **ShapeParticles** + GPUParticles3D2 + OmniLight3D | Rare node set + an extra particle emitter (`ShapeParticles`) |
| `loot_effects/effects/floating/loot_vfx_legendary.tscn` | `LootVFX_Legendary`: same 7 meshes + ShapeParticles + GPUParticles3D2 + OmniLight3D | Same node set as epic, legendary colours/intensity |
| `loot_effects/effects/floating/loot_vfx_mythic.tscn` | `LootVFX_Mythic`: same 7 meshes + ShapeParticles + GPUParticles3D2 + OmniLight3D | Same node set as epic, mythic colours/intensity — the brightest floating beacon |
| `loot_effects/effects/ground/ground_loot_vfx_common.tscn` | `GroundLootVFX_Common`: Ring_01, Flare, GlowCore, Pillar_01 + GPUParticles3D2 + OmniLight3D (4 meshes) | **Ground** pickup burst, common: 1 ring + flare + glow + single pillar |
| `loot_effects/effects/ground/ground_loot_vfx_uncommon.tscn` | `GroundLootVFX_Uncommon`: Ring_01, Ring_02, Flare, GlowCore, Pillar_01 + GPUParticles3D2 + OmniLight3D (5 meshes) | Ground burst: + second ring |
| `loot_effects/effects/ground/ground_loot_vfx_rare.tscn` | `GroundLootVFX_Rare`: Ring_01, Ring_02, **Flare, Flare2**, GlowCore, Pillar_01, Pillar_02 + GPUParticles3D2 + OmniLight3D (7 meshes) | Ground burst: 2 rings + 2 flares + glow + 2 pillars |
| `loot_effects/effects/ground/ground_loot_vfx_epic.tscn` | `GroundLootVFX_Epic`: same 7 meshes + **ShapeParticles** + GPUParticles3D2 + OmniLight3D | Rare node set + extra particle emitter |
| `loot_effects/effects/ground/ground_loot_vfx_legendary.tscn` | `GroundLootVFX_Legendary`: same as epic | Same node set as epic, legendary colours |
| `loot_effects/effects/ground/ground_loot_vfx_mythic.tscn` | `GroundLootVFX_Mythic`: same as epic | Same node set as epic, mythic colours |

Tier differences are node counts (4 → 5 → 7 meshes, +ShapeParticles from epic up) and default colours/parameters; everything is re-tintable through `VFXLoot.primary_color` / `secondary_color` / `emission`.
| *(demo)* `loot_effects/loot_vfx_scene.tscn` | showroom with 12 placed instances, camera, lights | Works; optional reference |

Exports on every loot scene (`VFXLoot`): `primary_color`, `secondary_color`, `emission` 2.0, `hue_variation` 0.05, `light_color/energy`, `density`, `glow_amount`, `shine_direction`, `flare_streaks`, `emitting`, `amount` 24, `lifetime`, `explosiveness`, `particle_texture`. Tier colour is just the default `primary_color` → **re-tint freely** (pod beacon, aether pickup, power core).

### 2.11 `MagicProjectilesVFX` — root `res://assets/BinbunVFX/`
129 files, 0.26 MB. No `license.txt`. Scripts `shared/script/vfx_controller.gd` (`class_name VFXController`; exports `preview`, `one_shot`, `autoplay`, `reset_particles`, `local_coords`, `speed_scale`, `primary/secondary/tertiary_color`, light params, `proximity_fade`, `alpha_mode`, `mesh_resolutions`; methods `play()`) and `shared/script/vfx_light.gd` (`class_name VFX_Light`). Shaders live in `shared/shader/` (`glow_fresnel`, `opaque`, `transparent`, `util/{alpha,blend,dithering,freshnel,uvtools}.gdshaderinc`). Materials: 36 `.tres` under `src/materials/<family>/<variant>/` (`_core`, `_head`, `_trail` or `_wave`), driven by procedural textures: 66 gradient/noise `.tres` in `shared/texture/{gradient,noise}`, `shared/texture/spirals.ptex`, `src/areas.ptex`. `format=3`, no `unique_id`. All 12 scenes: root `Node3D` (script `VFXController`), children `Head`, `Trail`, `Core` (MeshInstance3D, procedural meshes with `mesh_resolutions = 32`), `Light` (OmniLight3D), `AnimationPlayer`; the **wave** family replaces `Trail` with `Wave_01` + `Wave_02`.

| Family / scenes (in `magic_projectiles/effects/`) | Nodes | Anim | One-line description |
|:---|:---|:---|:---|
| **basic** — `mprojectile_basic/mprojectile_basic_vfx_01.tscn`, `_02`, `_03`, `_04` | MeshInstance3D ×3 (Head, Trail, Core) + OmniLight3D | `main` (loop, default 1.0 s), `oneshot` (default 1.0 s) | Round glowing energy bolt with short tail — repulsor bolts, JARVIS relay orbs, Valykrie bolts, charged shots (4 colour variants: 01…04) |
| **javelin** — `mprojectile_javelin/mprojectile_javelin_vfx_01.tscn`, `_02`, `_03`, `_04` | MeshInstance3D ×3 (Head, Trail, Core) + OmniLight3D | `main`, `oneshot` | Elongated dart/javelin bolt with long trail — micro-missiles, harpoon head, sniper/rail shots, meteor head (4 colour variants; material dir for 02 is misspelled `mrpojectile_javelin_02`) |
| **wave** — `mprojectile_wave/mprojectile_wave_vfx_01.tscn`, `_02`, `_03`, `_04` | MeshInstance3D ×4 (Wave_01, Wave_02, Head, Core) + OmniLight3D | `main` (loop), `oneshot` **0.6 s** | Expanding crescent shock-wave projectile — sonic boom, repulsor shock ring, boss shock waves, JARVIS pulse (4 colour variants) |
| *(demo)* `magic_projectiles_scene.tscn` | showroom, 12 projectiles, camera, spotlights | — | Works; optional reference |

### 2.12 `PortalVFX` — root `res://assets/BinbunVFX/`
15 files, 0.21 MB. No `license.txt`. Script `src/script/vfx_portal_controller.gd` (`class_name VFXPortalController`; `@tool`; `@export_tool_button`). Shaders `portal.gdshader`, `portal_glow.gdshader`, `portal_stencil.gdshader` (uses 4.5+ `stencil_mode`), `transparent.gdshader` (**orphan, broken includes**, see §1), `util/dithering.gdshaderinc`. `format=3`, `unique_id`.

| Usable scene | Contents | Anim / script | One-line description |
|:---|:---|:---|:---|
| `portal_vfx/effects/simple/simple_portal_vfx.tscn` | root `SimplePortalVFX_01`; 3 MeshInstance3D (PortalMesh, GlowMesh, StencilMesh) + GPUParticles3D + OmniLight3D; 176 KB (animation tracks + embedded GradientTexture/NoiseTexture sub-resources) | `open` **2.5 s**, `idle` **1.5 s** (loop), `close` **1.5 s**; `VFXPortalController`: exports `size` Vector2(2,2), `portal_mode` enum Opaque/Warp/**Stencil**, `primary_color`, `secondary_color`, `emission_strength` 2.0, `dither`, `shape_texture`, `noise_texture`, `shape_warp`, `open_amount` 0–1, `density`, `shrink_amount`, `edge_softness`, `depth`, `depth_mult`, `layers` 8, `fade`, `fade_mult`, `speed_scale`, `spin_motion`, `inward_motion`, `base_motion`, `emitting`, `amount` 32, `animation_speed`; methods `open()`, `close()` | Parallax-layer portal with swirling noise, glow rim, stencil masking and particles; scale to 20–40 m and tint dark-violet for the sky-tear, or 2 m for JARVIS relay gates |

### 2.13 `GENERIC Particle FX` — root `res://Assets/Particle_FX/` (capital **A**)
48 files, 2.77 MB. **No licence file** (Synty branding). 13 prefabs + Overview + 12 materials + 7 textures + project files. Older style: `format=3` without `unique_id`, each scene is a single `GPUParticles3D` root (Fire scenes cascade 2–3 child GPUParticles3D) with embedded Gradient/Curve/ParticleProcessMaterial sub-resources and **one** `ext_resource` pointing at a `StandardMaterial3D` `.tres` (or directly at `Generic_Sun_Beam_01.png`).

| Scene (`Prefabs/FX/…`) | Ext material / texture | One-line description |
|:---|:---|:---|
| `FX_Candle_Flame_01.tscn` | `Materials/FX/Candle_Flame_01.tres` | Small candle flame wisp (billboard sprite, 12 KB flame texture) |
| `FX_Dust_01.tscn` | `Dust_01.tres` | Floating dust motes, slow turbulence — sunlit air, Basalt/Crystal ambient |
| `FX_Dust_Soft_01.tscn` | `Dust_Soft_01.tres` | Soft dust clouds/puffs — low-g dust, ash drifts, footfall puffs |
| `FX_Fire_Large_01.tscn` | `Fire_Flames_01.tres` + `Ember_01.tres` | Large fire: flame strip-sheet (2.49 MB `Fire_Sheet_01.png`) + ember child emitter — burning buildings, napalm, braziers |
| `FX_Fire_Medium_01.tscn` | same | Medium fire (flames + embers) — burning props, fire traps, magma vents |
| `FX_Fire_Small_01.tscn` | same | Small fire (flames + embers) — small props, torches, napalm residue |
| `FX_Flies_01.tscn` | `FX_Flies_01.tres` (QuadMesh material) | Fireflies / glowing motes — Wilds & Crystal ambient, aether wisps |
| `FX_Fog_01.tscn` | `Fog_01.tres` | Soft ground fog puffs — dense ash fog, low-ground mist |
| `FX_Leaves_01.tscn` | `Leaves_01.tres` | Falling leaves — Wilds ambient |
| `FX_Rain_01.tscn` | `Rain_01.tres` | Rain streaks |
| `FX_Smoke_01.tscn` | `Smoke_01.tres` | Rising smoke puffs with turbulence — steam vents, explosions residue, ash vents |
| `FX_Snow_01.tscn` | `Snow_01.tres` | Falling snowflakes — Ash Rift ash fall (re-tint grey) |
| `FX_Sun_Beam_01.tscn` | `Textures/FX/Generic_Sun_Beam_01.png` | God-ray light shaft quad — sun shafts in Wilds/Crystal |
| *(demo)* `Scenes/Overview.tscn` | refs all 13 prefabs | Showroom with camera/light/WorldEnvironment |

Only **7 PNG textures** exist (`Fire_Sheet_01.png` 2.5 MB, `Generic_Candle_Flame_01`, `Generic_Circle_01`, `Generic_Circle_Soft_01`, `Generic_Leaf_01`, `Generic_Sun_Beam_01`, plus `logo.png`, `icon.svg`, `SyntyLogo.svg`). `Materials/FX/FX_Flies_01.tres` is actually a **QuadMesh** resource (despite living under Materials), `WorldEnvironment.tres` is demo-only.

### 2.14 `fire_rain` — root `res://fire_rain/` (on disk `fire_rain\fire_rain\`)
38 files, 3.70 MB. **No licence file.** One scene: `fire_rain/fire_rain.tscn` (270,038 bytes, `format=3`, `uid://cebu0u1sqbf8j`, `unique_id=` on all 24 nodes). 100 % self-contained except `res://fire_rain/textures/*.png` (17) and `res://fire_rain/meshes/*.res` (3).

| Scene | What it contains | How to use |
|:---|:---| :---|
| `fire_rain/fire_rain.tscn` | Root `Node3D` → `Collider` (`GPUParticlesCollisionBox3D`), `MainEmitters` (10 GPUParticles3D: Core, Trail, Glow, SubSparks, SubFlare, SubGlow, SubEmbers, SubSmoke, SubCrater, SubDebris), `SubEmitters` (10 GPUParticles3D: Sparks, EmbersProjectile, EmbersImpact, GroundImpact, Flare, Glow, Smoke, Shockwave, Crater, Debris). 33 embedded shaders + ShaderMaterials, 18 curves, 5 gradients, 3 procedural meshes (RibbonTrailMesh, QuadMesh, PlaneMesh), 1 embedded `@tool` GDScript that exposes 8 inspector groups driving node `seed` / `shader_parameter` values: **Random Seed, Radius, Main Color, Fire Color, Trail Color, Smoke Color, Crater Color, Debris Color** | Drop as a one-shot meteor/fire-rain barrage at a target point; drive `Radius`, `Main Color`, `Fire Color` through `set()`/`set_indexed()` or duplicate and edit defaults. No `AnimationPlayer`, no `play()` API — emission starts on `_ready()`; re-trigger by re-instantiating or calling `restart()` on the emitters. Theme: 512² fire/debris textures (flare, crater, impact, impact_dissolve, embers, swirl, vein, axial, glow, radial1–3, gauissan1, trail1 2048², vertical2/3/4) |

### 2.15 `CloudSourceCode (triplanar shader)` — no scene root
11 files, 6.9 KB. **No licence file.** No `.tscn`.

| File | What it is |
|:---|:---|
| `shader/main.gdshader` (95 lines) | `shader_type sky` procedural sky: day/sunset/night colour uniforms (`sky_day/horizon_day/horizon_sunset/sky_sunset/horizon_night/sky_night`), `day_night_mix` (or follows `LIGHT0_DIRECTION.y` when `use_directional_light`), horizon exponents; **clouds**: two scrolling planar parallax cloud layers sampled from `cloud_tex_01/02` with `cloud_tiling`, `wind_speed`, `cloud_density`, `cloud_depth`, `cloud_shape_exponent`, `cloud_occlude_exponent`, `cloud_color`; **stars**: `night_noise_01/02` star threshold; **sun** (`sun_scale/strength/color`) and **moon** (`moon_scale/strength/color`) discs |
| `textures/clouds/clouds_01..07.tres` | 7 `NoiseTexture2D` presets for `cloud_tex_*` / `night_noise_*` (FastNoiseLite enum: 0 = Simplex, 2 = Cellular, 3 = Perlin; fractal_type 2 = Ridged): `01` Simplex fBm 6-oct, 1024², skirt 0.2; `02` Perlin 8-oct, 1024², skirt 0.4; `03` Cellular f=0.008 (size not overridden); `04` Cellular 3-oct, 1024², `invert = true`; `05` Ridged 2-oct (size not overridden); `06` seed 2, Ridged (size not overridden); `07` Cellular f=0.0482 (size not overridden) — all `seamless = true`, generated at load, **no PNGs** |
| `shader/util/triplanar.gdshaderinc` | **0 bytes** — dead file, not included by `main.gdshader` |
| `shader/main.gdshader.uid`, `shader/util/triplanar.gdshaderinc.uid` | UID sidecars |

Not shipped: `night_noise_01/02` textures (use `clouds_01/02` or any noise). This is a sky shader you assign to `Environment.sky_material` (`ShaderMaterial` with this shader) — it is **not** a volumetric cloud mesh.

---

## 3. Game VFX allocation

Short-path convention: **`Vol2/…`** = `res://assets/BinbunVFX_Vol2/…`, **`BB/…`** = `res://assets/BinbunVFX/…`, **`PFX/…`** = `res://assets/Particle_FX/…` (after the §4 rewrite), **`fire_rain/…`** = `res://fire_rain/…`. Everything in column 3 is **optional polish**; column 4 is the procedural effect the game builds anyway (GPUParticles3D + emissive meshes + shaders) and must look complete without any Binbun scene. Every Binbun path listed here exists in the copy mapping of §4 and resolves after import.

| # | In-game effect | Optional free scene(s) (pack → short res path) | Procedural fallback (always built) |
|---:|:---|:---|:---|
| 1 | **Palm repulsor bolt** | `MagicProjectilesVFX` → `BB/magic_projectiles/effects/mprojectile_basic/mprojectile_basic_vfx_01..04.tscn` (one-shot via `VFXController.play()`); impact `HitFXFree` → `Vol2/StylizedHitFX/effects/hit/vfx_hit_01.tscn` | Pooled stretched capsule/quad streak (radius 0.06–0.1 m, length 0.9 m) with unshaded additive shader (core white `#eaffff` → rim `#58c8ff`, emission 6–10), short ribbon/particle trail, OmniLight3D flash 0.08 s, 6–10 spark particles at impact. Muzzle flash ring at palm socket. |
| 2 | **Repulsor gravity well** | `DarkMagicFXFree` → `Vol2/DarkMagicFX/effects/ball/vfx_ball_evil_01.tscn` (tinted cyan/violet, scaled 1.5–2×) + `effects/area/vfx_evil_area_01.tscn` as ground pull-ring | Central fresnel orb (inverted sphere, emission 4, pulsing) + spiral `GPUParticles3D` (radial accel negative, tangential accel 90–140, local_coords) pulling inward + inward-scrolling ring mesh (ring texture from GradientTexture2D) + 0.2 s charge flash; optional screen-warping quad. |
| 3 | **Micro-missile trail / explosion** | `MagicProjectilesVFX` → `BB/magic_projectiles/effects/mprojectile_javelin/mprojectile_javelin_vfx_01..04.tscn` (in flight); `ExplosionFXFree` → `Vol2/ExplosionFX/effects/air/vfx_air_explosion_01.tscn` (scaled 0.25–0.35) or `HitFXFree` → `Vol2/StylizedHitFX/effects/big_impact/vfx_big_impact_01/02.tscn` | Trail: `GPUParticles3D` local-coords smoke puffs (30–40/s, grey→orange gradient, 0.35 s life) + glow dot. Explosion: expanding fresnel sphere (0.1→0.45 m, 0.18 s) + 10–14 fire sparks + flash light + scorch decal. |
| 4 | **Napalm wake / flame trail** | `FlameFXFree` → `Vol2/FlameFX/effects/fire/vfx_basic_fire_01.tscn` (instances dropped along the path, tinted orange-red) + `Vol2/FlameFX/effects/overlay/basic_fire_overlay_material.tres`; burning pool `ElementalMagicFXFree` → `Vol2/ElementalMagicFX/effects/area/vfx_fire_area_01.tscn` | Ground burn patches: flat quads with scrolling-noise flame shader (additive, 2 octaves, vertical UV scroll), each with upward fire GPUParticles3D + ember particles + OmniLight3D; lifetime via `amount/timer`, fade last 25 %. |
| 5 | **Unibeam (sustained)** | `GodotBeamVFXFree` → `BB/beam_vfx/effects/base/base_beam_vfx.tscn` (set `end_point`, `beam_radius` 0.35–0.5, `emission` 4–6, white/cyan, ramp `open_amount` 0→1 over 0.3 s, `pulse_frequency` 25) | World-space `CylinderMesh`/`ImmediateMesh` from chest socket to hit point: inner core shader (fbm noise scrolling at 6–10 m/s, fresnel rim, emission 8–12) + outer additive shell at 1.5× radius (alpha 0.35) + 2 helix ribbon particles + impact sphere shader + OmniLight3D at mid-beam; FOV/camera shake ramp. |
| 6 | **Crossed Unibeam golden resonance detonation** | `BattleFXFree` → `Vol2/BattleFX/effects/charge/vfx_blank_charge.tscn` (wind-up, tint gold), `ExplosionFXFree` → `Vol2/ExplosionFX/effects/nuke/vfx_nuke_explosion_01.tscn` (scaled 0.6, emission 3, gold) then `effects/ground/vfx_ground_explosion_01.tscn` + `effects/air/vfx_air_explosion_01.tscn` | 1.5 s converge phase: particles stream from prism/hero to meeting point + growing glow sphere; burst: white flash sphere (emission 12→0, 0.25 s), 2–3 concentric expanding torus rings (gold `#ffd36a` → white, radius 1→25 m over 0.9 s), vertical light pillar, radial streak quads, 3 staggered ground bursts, full-screen additive flash (CanvasLayer) + 0.2 s hit-stop. |
| 7 | **Sonic boom cone / ring** | `ElectricFXFree`/`ExplosionFXFree` → `Vol2/ExplosionFX/effects/air/vfx_air_explosion_01.tscn` (ring-heavy, scaled 1.4–2×, emission 2) or `BattleFXFree` → `Vol2/BattleFX/effects/shield/vfx_blank_shield_01.tscn` scaled 4× for the dome edge; `MagicProjectilesVFX` → `BB/magic_projectiles/effects/mprojectile_wave/mprojectile_wave_vfx_01..04.tscn` as forward shock disc | Camera/velocity-aligned `ConeMesh` (30–40° half-angle, outward-facing, additive fresnel shader, emission 5, alpha 0.4→0 over 0.35 s) + 2 flat expanding ring quads/torus (radius 0.5→12 m, 1.2 s) + distortion band; FOV punch 70→84→70 over 0.3 s; dust ring on ground. |
| 8 | **Tractor beam tether** | `GodotBeamVFXFree` → `BB/beam_vfx/effects/base/base_beam_vfx.tscn` (`beam_radius` 0.06–0.09, `start_flare` 0.1, `emission` 3, `scroll_speed` (0, 3), `end_point` = grabbed target) | `ImmediateMesh` ribbon (12–16 segments) from hand to target, per-frame quadratic curve + sin/noise jitter (amp 0.05 m), additive UV-scroll shader; converge particles on target; endpoint glow sprite; detaches with 0.15 s fade. |
| 9 | **Harpoon tether** | `GodotBeamVFXFree` → `BB/beam_vfx/effects/base/base_beam_vfx.tscn` (very thin `beam_radius` 0.025, `start_radius` 0.03, warm orange, `emission` 2) — optional; a plain rope reads better | Taut cable: thin cylinder or 4-segment `ImmediateMesh` rope with gradient emission (hand hot → head dim), endpoint anchor flare, tension vibration via small sine offset; snap = short recoil + hit spark. |
| 10 | **Mirror-shield reflect flash** | `HitFXFree` → `Vol2/StylizedHitFX/effects/impact/vfx_impact_01.tscn` (tinted ice-cyan + gold, scaled 0.8) + `hit/vfx_hit_01.tscn`; dome reference `BattleFXFree` → `Vol2/BattleFX/effects/shield/vfx_blank_shield_01.tscn` | Mirror disc mesh (fresnel + radial sweep shader, metallic 1.0) flares on reflect: four-point star billboard (GradientTexture2D) 0.12 s + expanding ring 0.25 s + a short reflected bolt instance (using the repulsor bolt) leaving along the mirror normal; rim highlight pulse. |
| 11 | **Stasis gravity net** | `StatusFXFree` → `Vol2/StatusFX/effects/status/vfx_status_shatter.tscn` (on break; scale 0.8–1.2, tint violet-cyan) — read `ice_particle.gdshader`, `bubble_particle.gdshader`, `aura_sphere.gdshader` as reference | Net: domed grid shader (hex or lat-long lines, emission 3, violet/cyan, additive) on a sphere/icosahedron, lattice lines converging to centre particles, frozen debuff ring on enemies; continuous slow pulse. Break/burn: shatter shards (20–30 prism particles) + ring pop. |
| 12 | **JARVIS prism relay** | `MagicProjectilesVFX` → `BB/magic_projectiles/effects/mprojectile_basic/mprojectile_basic_vfx_01.tscn` or `_03` (relay orb between prisms); `GodotLootVFX` → `BB/loot_effects/effects/floating/loot_vfx_uncommon.tscn` (prism beacon, re-tinted amber) | 3–5 prism nodes (`PrismMesh`, emission 4, amber-white), each with a pulsing ring + short vertical beam column + ground ring; relay orb hops node→node every 0.22 s (fresnel sphere + trail ribbon) leaving thin link lines; final hop releases a `BaseBeam`-style beam or pulse ring. |
| 13 | **Valykrie drone bolts** | `MagicProjectilesVFX` → `BB/magic_projectiles/effects/mprojectile_basic/mprojectile_basic_vfx_02.tscn` or `_04` (per bolt, scaled 0.6); impact `HitFXFree` → `Vol2/StylizedHitFX/effects/hit/vfx_hit_02.tscn` scaled 0.6 | Pooled bright capsule streak (0.08×0.5 m, emission 8, per-drone accent tint) + short ribbon trail; impact = 0.08 s flash sprite + 4 sparks + tiny light; low emission budget because many drones fire. |
| 14 | **Aegis bubble** | `BattleFXFree` → `Vol2/BattleFX/effects/shield/vfx_blank_shield_01.tscn` (scale 3–5×, tint cyan/gold, `open`/`close` 1 s; exports shield/orbit/aura colours + emission) | Inverted sphere with fresnel + hex-cell shader (emission 2.5, additive, depth-test off for back faces), impact ripple driven by shader uniforms (`hit_pos`, `hit_time`), outer orbiting particles; tint/alpha driven by remaining shield HP; pop = shatter ring + particles. |
| 15 | **Sky-drop pod beacon + impact** | `GodotLootVFX` → `BB/loot_effects/effects/floating/loot_vfx_legendary.tscn` (or `mythic`, re-tinted to pod colour, scaled 2–4×) as beacon; `ExplosionFXFree` → `Vol2/ExplosionFX/effects/ground/vfx_ground_explosion_01.tscn` (scale 0.8) on landing | Beacon: tall additive cylinder column (height 60–100 m, scrolling noise, alpha fades with height) + double ground ring + OmniLight3D; incoming: stretched emissive capsule + fire/smoke trail + ground target ring growing; impact: ground burst, dust ring (24 particles), 0.4 s light, camera shake by distance + scorch decal. |
| 16 | **Orbital barrage flare + sky beams** | `ElementalMagicFXFree` → `Vol2/ElementalMagicFX/effects/cast/vfx_fire_cast_01.tscn` (flare pop at altitude, scale 3×); sky beams `BB/beam_vfx/effects/base/base_beam_vfx.tscn` (several, `beam_length` 100–150, `beam_radius` 0.5, `end_point` = target marker); impacts `Vol2/ExplosionFX/effects/ground/vfx_ground_explosion_01.tscn` ×N; if `fire_rain` copied: `fire_rain/fire_rain.tscn` for the falling wave | Flare: rising spark trail + bright OmniLight3D + expanding ring billboard at 60–80 m; beams: 3–5 vertical additive cylinders with downward-scrolling shader converging onto telegraph markers (red rings); impacts: pooled ground bursts staggered 0.1–0.2 s, shared with #6/#20, plus 0.5 s afterglow column. |
| 17 | **Shock fence pulse** | `ElectricFXFree` → `Vol2/ElectricFX/effects/zap/vfx_zap_lightning_01.tscn` (one per pylon span, `height` 3–3.5, `frequency` 0.8–1.2, pitched 1.3–1.6, emission 3, cyan) | Arc polylines between pylon posts: `ImmediateMesh` line ribbons with 8–12 jittered points re-rolled every 2–3 frames, additive white-cyan (emission 6) + second thicker ghost ribbon (alpha 0.3); post-top glow sprites, ground pulse ring travelling along the fence, small sparks at arc feet. |
| 18 | **Sky-tear awakening shockwave** | `PortalVFX` → `BB/portal_vfx/effects/simple/simple_portal_vfx.tscn` (the tear itself; `size` 20–40, dark violet/red, `open()` 2.5 s, `layers` 12, `portal_mode` Warp); `Vol2/ExplosionFX/effects/nuke/vfx_nuke_explosion_01.tscn` scaled 1.5–2× tinted violet at the horizon; `Vol2/DarkMagicFX/effects/area/vfx_evil_area_01.tscn` scaled 25–40× as ground corruption | Rift: huge vertical ellipse quad with layered swirl + edge-glow shader; shockwave: 2–3 expanding ground rings (radius 10→90 m over 1.4 s, additive, fade), ring-emitted dust wall GPUParticles3D, radial speed-line particles, screen vignette + wind streaks + 0.3 s FOV kick. |
| 19 | **Boss magma barrage / geyser** | `ElementalMagicFXFree` → `Vol2/ElementalMagicFX/effects/projectile/vfx_fire_projectile_01.tscn` (thrown glob, scale 1.5–2.5×), `effects/area/vfx_fire_area_01.tscn` (burning pool, scale 2–3×); `FlameFXFree` → `Vol2/FlameFX/effects/fire/vfx_basic_fire_01.tscn` (residual flames); `ExplosionFXFree` → `Vol2/ExplosionFX/effects/ground/vfx_ground_explosion_01.tscn` scaled 0.5 tinted orange; if copied `fire_rain/fire_rain.tscn` for the barrage | Geyser: 0.8 s warning ring/pool glow → upward column burst of emissive orange blobs (GPUParticles3D 24–40, gravity 9–12, scale 0.5–1.2 m) + additive flame streaks + embers + upward OmniLight flash; barrage: pooled lobbed emissive spheres with parabola motion and fire trail, each landing spawns burst + 2 s napalm patch (#4). |
| 20 | **Crystal chain detonation** | `ElectricFXFree` → `Vol2/ElectricFX/effects/ball/vfx_ball_lightning_01.tscn` (at each crystal, tint magenta-cyan, scaled 1.2–2×); `HitFXFree` → `Vol2/StylizedHitFX/effects/big_impact/vfx_big_impact_01.tscn`; `ExplosionFXFree` → `Vol2/ExplosionFX/effects/air/vfx_air_explosion_01.tscn` (scaled 0.35, magenta/cyan) | Per crystal: crystal shell flash (fresnel + facet shader, emission 8→0, 0.12 s) + 12–20 shard particles (sharp prism meshes, `GPUParticles3D` one-shot) + expanding ring; hop link: arc ribbon to next crystal 0.08 s later; flash light; escalating pitch in audio. |
| 21 | **Meteor streak + crater** | if copied `fire_rain/fire_rain.tscn` (full cascade; drive `Radius`/`Main Color`); else `ElementalMagicFXFree` → `Vol2/ElementalMagicFX/effects/projectile/vfx_fire_projectile_01.tscn` (head, scaled 2–3×, rotated along velocity) + `Vol2/ExplosionFX/effects/ground/vfx_ground_explosion_01.tscn` (crater hit, emission 2, orange) | Streak: stretched emissive sphere (0.6 m) + `GPUParticles3D` fire/smoke trail (80/s, 0.6 s life, local_coords=false) + OmniLight3D travelling with head + target ring on ground; crater: ground burst + dark scorch disc decal + lingering smoke column 3–4 s + embers. |
| 22 | **Aether siphon spire beam** | `GodotBeamVFXFree` → `BB/beam_vfx/effects/base/base_beam_vfx.tscn` (`beam_radius` 0.2–0.3, violet-teal, `emission` 4, `scroll_speed` (0, -4) to suggest flow INTO the spire, `end_point` = spire core); spire ornament `BB/loot_effects/effects/floating/loot_vfx_epic.tscn` scaled 2× | Siphon column: additive cylinder shader with upward-scrolling chevrons/noise + particles spiralling from player/structures up into the spire core, pulsing on each drain tick; ground ring pulsing with drain; spire core glow sphere. |
| 23 | **Power core / super-charge core pickup beams** | `GodotLootVFX` → `BB/loot_effects/effects/floating/loot_vfx_rare.tscn` (power core), `loot_vfx_legendary.tscn` / `loot_vfx_mythic.tscn` (super-charge), ground variants `ground_loot_vfx_rare/legendary/mythic.tscn` as pedestal | Own tier-coloured beam column (additive cylinder, height 6–20 m, scrolling noise) + ground ring + orbiting motes; colour and column height by core tier; pickup collect = ring collapse + flash. |
| 24 | **Explosive gore burst / blood mist** | none suitable (all Binbun packs are energy/magic; nearest is `Vol2/DarkMagicFX/effects/ball/vfx_ball_evil_01.tscn` recoloured crimson — not recommended, reads as magic) | Stylized comic gore: 10–18 gib particles (small spheres/capsules with dark crimson `#8a0f1c` + bright rim unshaded material, gravity, 0.8–1.2 s bounce-free) + 6–10 billboard blood-mist puffs (soft GradientTexture2D, alpha 0.6→0, scale 0.4→1.6 m) + flat ink-splat decal quads on ground (procedural threshold noise texture); capped by gore budget option. |
| 25 | **Magma-blood geyser** | `ElementalMagicFXFree` → `Vol2/ElementalMagicFX/effects/area/vfx_fire_area_01.tscn` scaled 1.5× tinted crimson-orange as the puddle; `FlameFXFree` → `Vol2/FlameFX/effects/fire/vfx_basic_fire_01.tscn` as residual flame | Puddle quad with animated lava shader (fbm + emissive cracks, crimson-orange); geyser = upward burst of emissive droplets (GPUParticles3D 30–40, gravity 11, scale 0.3–0.8 m, rim-lit crimson) + additive streak column + OmniLight3D; splash ring at fall-back. |
| 26 | **Wall-splat crack** | none (HitFX sparks only; `Vol2/StylizedHitFX/effects/impact/vfx_impact_01.tscn` may add the impact flash under the decal) | Wall decal quad aligned to surface: procedural radial crack texture (ink black + crimson core + rim light), 8–12 debris particles + thin dust puff; second lighter smear quad fading over 8–15 s; pooled decal limit (e.g. 24) — must not be Binbun-dependent. |
| 27 | **Weather — blood moon** | none (sky-shader parameters only) | `WorldEnvironment` lerp: sky/fog/ambient to deep red, DirectionalLight colour `#ff6a4a`, energy ×0.8; blood-moon disc via `CloudSourceCode` `moon_color`/`moon_scale` (0.06–0.09) or a sky billboard; red-tinted dust particles near camera. |
| 28 | **Weather — arcane lightning** | `ElectricFXFree` → `Vol2/ElectricFX/effects/zap/vfx_zap_lightning_01.tscn` (`height` 30–60, `frequency` 0.4, violet/cyan, emission 4; one at a random sky point per strike) — only visible if a strike lands in view | DirectionalLight3D energy flash 1.2→0.15 (0.06 s) + sky brighten + procedural jagged bolt mesh (branching polyline ribbon, additive, violet-white, 0.12 s) + afterglow 0.4 s; thunder = SYNTH (audio side). |
| 29 | **Weather — dense ash fog** | `GENERIC Particle FX` → `PFX/Prefabs/FX/FX_Fog_01.tscn` + `FX_Smoke_01.tscn` (3–6 instances around camera, slow drift) — only if GENERIC copied | `WorldEnvironment` depth/volumetric fog density ramp (0.01→0.06) + colour shift to warm grey + 8–12 large soft billboard fog puffs (GPUParticles3D box around camera, 4–8 m sprites, alpha 0.08–0.15) + floating ash motes. |
| 30 | **Weather — low-g** | none (not a particle asset) | No dedicated VFX: gameplay physics + subtle lifted dust particles (`PFX/FX_Dust_Soft_01` if copied, else own dust puffs) and a faint camera-drift shader; reuse jump/land dust. |
| 31 | **Ambient biome particles** (dust, leaves, embers, fireflies, rain, snow, sun shafts) | `GENERIC Particle FX` → `PFX/Prefabs/FX/FX_Dust_01.tscn`, `FX_Dust_Soft_01.tscn`, `FX_Leaves_01.tscn`, `FX_Flies_01.tscn`, `FX_Rain_01.tscn`, `FX_Snow_01.tscn`, `FX_Sun_Beam_01.tscn` (all 7 ambient prefabs; plus `FX_Fire_Large/Medium/Small_01.tscn` and `FX_Candle_Flame_01.tscn` for props/campfires, `FX_Smoke_01.tscn`, `FX_Fog_01.tscn`) | Camera-following `GPUParticles3D` box (≈ 24×14×24 m) per biome, 1–2 emitters each (≤ 300 particles total): Wilds = leaves + fireflies + sun-beam quads; Basalt = dust motes + sparse embers; Crystal = glinting motes (tiny high-emission quads); Ash Rift = slow grey ash flakes + embers (+ rain during storms); shafts = additive quads oriented to the sun with soft-gradient texture. |
| 32 | **Water / steam vents** | `GENERIC Particle FX` → `PFX/Prefabs/FX/FX_Smoke_01.tscn` / `FX_Fog_01.tscn` scaled 0.5–0.8 and tinted white (steam) — if copied | Steam: 2–3 stacked soft-puff emitters rising 1.5–3 m (billboard, alpha 0.35→0, turbulence), additive shimmer quad; water vent: arcing droplet `GPUParticles3D` from vent mouth + ripple ring quads; puddle glow optional. |
| 33 | **Cloud layer** | none in Binbun; `CloudSourceCode/shader/main.gdshader` is the reference (copy into `aether/assets/shaders/` to use) | Option A: `shader_type sky` with two parallax cloud layers (exactly the CloudSourceCode technique) as `Environment.sky_material`; Option B (low LOD): 2 large semi-transparent planes at 300–600 m height driven by scrolling seamless `NoiseTexture2D`; tint per biome/weather (blood moon = red-brown, ash = grey). |

---

## 4. Drop-in recommendation

### 4.1 Verdict per folder

| Folder | Verdict | Why |
|:---|:---|:---|
| `ExplosionFXFree` | **Drop-in whole** → `BinbunVFX_Vol2/ExplosionFX` | Highest value; 3 explosion scales cover slam, pod, orbital, crystal chain, geyser, sky-tear. Tiny (1.77 MB incl. 1.5 MB demo HDRI you can skip). |
| `HitFXFree` | **Drop-in whole** → `BinbunVFX_Vol2/StylizedHitFX` | Highest value/byte: 6 impact scenes in 0.15 MB, zero textures. Repulsor impacts, melee, missile, parry. |
| `ElectricFXFree` | **Drop-in (minus broken full demo)** → `BinbunVFX_Vol2/ElectricFX` | Shock fence arcs, arcane lightning, crystal nodes, stun orbs. |
| `FlameFXFree` | **Drop-in whole** → `BinbunVFX_Vol2/FlameFX` | 1 flame scene + overlay material; napalm wake, burning props. |
| `ElementalMagicFXFree` | **Drop-in whole** → `BinbunVFX_Vol2/ElementalMagicFX` | Fire area / cast / projectile: napalm pools, magma globs, flare pop, meteor head. |
| `DarkMagicFXFree` | **Drop-in (drop the 2 demo scenes)** → `BinbunVFX_Vol2/DarkMagicFX` | 3 scenes: gravity-well orb, dark area, dark projectile; easy to re-tint. Procedural fallback is primary. |
| `BattleFXFree` | **Drop-in effect scenes + shaders** → `BinbunVFX_Vol2/BattleFX` | Shield dome, charge, slash, swing, claw; good aegis/charge/flare reference. Skip broken `battle_fx_scene_free.tscn`. |
| `StatusFXFree` | **Drop-in effect only** → `BinbunVFX_Vol2/StatusFX` | Copy `effects/status/vfx_status_shatter.tscn`, `effects/overlay/shatter_overlay.tres`, `shader/*`, `script/VFXStatusBB.gd`, `license.txt`. **Skip** `status_fx_free.tscn`, `shared/guy/*` (broken demo, format=4, 2 MB). |
| `GodotBeamVFXFree` | **Drop-in whole** → `BinbunVFX/beam_vfx` | The single most reusable scene for Iron Aether Swarm (Unibeam, orbital beams, tethers); 34 KB. |
| `GodotLootVFX` | **Drop-in whole** → `BinbunVFX/loot_effects` (+ its `shared` additions) | 12 beam markers: pod beacon, core pickups, aether pickups, prism beacons. |
| `MagicProjectilesVFX` | **Drop-in whole** → `BinbunVFX/magic_projectiles` (+ its `shared` additions) | 12 projectile scenes in 3 families; repulsor bolts, missiles, JARVIS relay, drone bolts. |
| `PortalVFX` | **Drop-in (skip orphan `transparent.gdshader`)** → `BinbunVFX/portal_vfx` | Sky-tear portal; only **205 KB**. Needs Godot ≥ 4.5 (we target 4.8). |
| `GENERIC Particle FX` | **Copy + path rewrite** → `aether/assets/Particle_FX/` (see 4.3) | 13 ambient/FX prefabs for biome particles, weather, fires. Not Binbun; no licence file → licence risk to flag. |
| `fire_rain` | **Copy whole** → `aether/fire_rain/` (works unchanged), verify import on 4.8 | 3.7 MB single-scene meteor/fire-rain cascade for bulk orbital/meteor/boss barrages. Skip if the slice is size/risk-averse and needs only pooled single meteors. |
| `CloudSourceCode` | **Reference / manual copy only** | Not a scene; adopt `main.gdshader` + `clouds_0X.tres` into `aether/assets/shaders/` & `aether/assets/sky/` for the cloud-layer sky. |

**Top 7 for slice A:** `HitFXFree`, `ExplosionFXFree`, `GodotBeamVFXFree`, `MagicProjectilesVFX`, `GodotLootVFX`, `ElectricFXFree`, `GENERIC Particle FX` — plus `FlameFXFree` and `ElementalMagicFXFree` if fire/napalm is in the slice (they cost 3.2 MB). The 12 Binbun packs together are only **359 files / 6.35 MB (6.05 MiB)** after de-duplicating `shared/`; adding `GENERIC` (44 files, 2.77 MB) and `fire_rain` (38 files, 3.70 MB) makes **441 files / 12.82 MB (12.23 MiB)**.

### 4.2 Exact source → destination mapping

All destinations are relative to the Godot project (`aether\` on disk = `res://`). Keep every file inside each copied sub-folder **including `.import` and `.uid` sidecars** (they carry the UIDs the `.tscn` files point at; Godot regenerates anything missing). If a destination file already exists, compare before overwriting (only the conflicts in 4.4 collide).

| SRC (under `SRC\VFX\`) | → Destination under `aether\` ( = `res://`) | Notes |
|:---|:---|:---|
| `ExplosionFXFree\assets\BinbunVFX_Vol2\ExplosionFX\` | `assets\BinbunVFX_Vol2\ExplosionFX\` | + `shared\*` copied once (below) |
| `FlameFXFree\assets\BinbunVFX_Vol2\FlameFX\` | `assets\BinbunVFX_Vol2\FlameFX\` | |
| `HitFXFree\assets\BinbunVFX_Vol2\StylizedHitFX\` | `assets\BinbunVFX_Vol2\StylizedHitFX\` | note folder rename HitFXFree → StylizedHitFX |
| `ElectricFXFree\assets\BinbunVFX_Vol2\ElectricFX\` (minus `electric_scene_full.tscn`) | `assets\BinbunVFX_Vol2\ElectricFX\` | skip broken demo |
| `ElementalMagicFXFree\assets\BinbunVFX_Vol2\ElementalMagicFX\` | `assets\BinbunVFX_Vol2\ElementalMagicFX\` | |
| `DarkMagicFXFree\assets\BinbunVFX_Vol2\DarkMagicFX\` (minus `dark_magic_fx_scene_full.tscn`) | `assets\BinbunVFX_Vol2\DarkMagicFX\` | `dark_magic_fx_scene_free.tscn` can stay |
| `BattleFXFree\assets\BinbunVFX_Vol2\BattleFX\` (minus `battle_fx_scene_free.tscn`) | `assets\BinbunVFX_Vol2\BattleFX\` | skip broken demo |
| `StatusFXFree\assets\BinbunVFX_Vol2\StatusFX\` (only `effects\status\`, `effects\overlay\`, `shader\`, `script\`, `license.txt`) | `assets\BinbunVFX_Vol2\StatusFX\` | skip `status_fx_free.tscn`, `shared\guy\` |
| Vol2 `shared\` from any of the 8 packs: `assets\BinbunVFX_Vol2\shared\{script,shader,scene_empty.tscn,story_studio_02_1k.hdr,story_studio_02_1k.hdr.import,suzanne.obj,suzanne.obj.import}` | `assets\BinbunVFX_Vol2\shared\` | use the **non-Explosion** `script\VFXControllerBB.gd` (no `print("AA")`); keep `*.uid` from ElementalMagicFXFree/StatusFXFree |
| `GodotBeamVFXFree\BinbunVFX\beam_vfx\` | `assets\BinbunVFX\beam_vfx\` | |
| `GodotLootVFX\BinbunVFX\loot_effects\` | `assets\BinbunVFX\loot_effects\` | |
| `MagicProjectilesVFX\BinbunVFX\magic_projectiles\` | `assets\BinbunVFX\magic_projectiles\` | |
| `PortalVFX\BinbunVFX\portal_vfx\` (minus `src\shader\transparent.gdshader` + its `.uid`) | `assets\BinbunVFX\portal_vfx\` | drop broken orphan shader |
| BinbunVFX `shared\` – merge all four packs' `BinbunVFX\shared\` | `assets\BinbunVFX\shared\` | no path collisions (`placeholder.png` identical in all; `dithering.gdshaderinc`, `blend_util.gdshaderinc`, `hsl_util.gdshaderinc`, `uv_util.gdshaderinc` come only from GodotLootVFX; `alpha/blend/freshnel/uvtools.gdshaderinc`, gradients, noises, `spirals.ptex` only from MagicProjectilesVFX) |
| `GENERIC Particle FX\Assets\Particle_FX\` | `assets\Particle_FX\` | **+ rewrite `res://Assets/Particle_FX/` → `res://assets/Particle_FX/`** in the copied text files (see 4.3). Do not copy `project.godot`, `.editorconfig`, `.gitattributes`, `.gitignore`, `Textures\logo.png`, `Textures\SyntyLogo.svg`, `Textures\icon.svg` (optional to skip) |
| `fire_rain\fire_rain\` | `fire_rain\` (top-level in `aether\`, i.e. `res://fire_rain/`) | unchanged — scene refs `res://fire_rain/textures/...` and `res://fire_rain/meshes/...` resolve as-is (Godot UID cache for `.res` is rebuilt on import) |
| `CloudSourceCode (triplanar shader)\shader\main.gdshader` + `textures\clouds\clouds_01..07.tres` | `assets\shaders\sky_clouds.gdshader` + `assets\sky\clouds_01..07.tres` | manual; skip the 0-byte `triplanar.gdshaderinc`; fix the `cloud_tex`/`night_noise` sampler defaults in the material |

Sketch (PowerShell, literal paths; `$SRC` read-only source, `$G` = `...\assets\game`; adjust `-Exclude` as in the table):

```powershell
$SRC = 'C:\Users\Josef\Documents\Aether-Game\assets\fresh untouched assets\VFX'
$G   = 'C:\Users\Josef\Documents\Aether-Game\aether'
# Vol2 pack (repeat per pack; pack sub-folder name = 5th path segment)
Copy-Item -LiteralPath "$SRC\ExplosionFXFree\assets\BinbunVFX_Vol2\ExplosionFX" -Destination "$G\assets\BinbunVFX_Vol2\" -Recurse -Force
# Vol2 shared (once, from a pack that has the clean VFXControllerBB.gd, e.g. HitFXFree)
Copy-Item -LiteralPath "$SRC\HitFXFree\assets\BinbunVFX_Vol2\shared" -Destination "$G\assets\BinbunVFX_Vol2\" -Recurse -Force
# BinbunVFX packs (repeat for beam_vfx, loot_effects, magic_projectiles, portal_vfx) + merged shared
Copy-Item -LiteralPath "$SRC\GodotBeamVFXFree\BinbunVFX\beam_vfx" -Destination "$G\assets\BinbunVFX\" -Recurse -Force
Copy-Item -LiteralPath "$SRC\GodotLootVFX\BinbunVFX\shared" -Destination "$G\assets\BinbunVFX\" -Recurse -Force      # then MagicProjectilesVFX\BinbunVFX\shared (adds files only)
# GENERIC Particle FX + path rewrite (copied files only!)
Copy-Item -LiteralPath "$SRC\GENERIC Particle FX\Assets\Particle_FX" -Destination "$G\assets\Particle_FX" -Recurse -Force
$pfx = "$G\assets\Particle_FX"
Get-ChildItem -LiteralPath $pfx -Recurse -File -Include *.tscn,*.tres | ForEach-Object {
  $t = [IO.File]::ReadAllText($_.FullName); $n = $t.Replace('res://Assets/Particle_FX/', 'res://assets/Particle_FX/')
  if ($n -ne $t) { [IO.File]::WriteAllText($_.FullName, $n, (New-Object Text.UTF8Encoding($false))) }
}
# fire_rain (no rewrite)
Copy-Item -LiteralPath "$SRC\fire_rain\fire_rain" -Destination "$G\fire_rain" -Recurse -Force
```

### 4.3 `GENERIC Particle FX` path detail (capital-A)

- Scenes/materials say `res://Assets/Particle_FX/...` and `project.godot` declared `config/name="Particle_FX"`, features `("4.5","Forward Plus")`. Inside our project `res://` is `aether/`; `aether/assets` already exists, so a sibling `Assets` folder cannot coexist on Windows/macOS and would break on Linux export anyway.
- Recommended: destination `aether/assets/Particle_FX/` + literal replace `res://Assets/Particle_FX/` → `res://assets/Particle_FX/` in the **copied** 14 `.tscn` + 12 `.tres` (26 files, all plain text; only those in `aether/`, never in `SRC`). Then catalog paths are `res://assets/Particle_FX/Prefabs/FX/FX_*.tscn`.
- If the rewrite is skipped, scenes still load on Windows (case-insensitive) but print `res://Assets/...` load failures on case-sensitive export templates.
- The 13 prefabs are `GPUParticles3D` roots — instantiate as children of the effect holder and set `emitting`/`amount` from code; their materials (`StandardMaterial3D`, billboard) are shared, so re-tint per biome by `duplicate()`-ing the material first.
- Licence: Synty branding only; **no license.txt**. Keep the folder behind the same "third-party download, not redistributed standalone" rule as everything else and verify Synty free-asset terms before shipping a public build.

### 4.4 Merge conflicts and gotchas (the complete list)

1. `BinbunVFX_Vol2\shared\script\VFXControllerBB.gd`: ExplosionFXFree copy = `AFE76334…` with `print("AA")` in `_restart_particles()`; the other five are byte-identical without it. **Use the clean copy.**
2. `BinbunVFX_Vol2\shared\`.uid files exist only in `ElementalMagicFXFree` and `StatusFXFree`; the other packs' `shared` have none. Copy the `.uid` sidecars once; missing `.uid` files on scripts/shaders make Godot log "invalid UID … using text path" once and regenerate them — harmless but noisy.
3. `BinbunVFX\shared\texture\placeholder.png` is identical in GodotLootVFX / MagicProjectilesVFX / PortalVFX / GodotBeamVFXFree, but each `.import` names a different `uid` (Loot/Portal/Beam `uid://l7d36kr543fa`, Magic `uid://dq8jkeeag6vov`). One `.import` wins; all four reference the file by path too. Harmless.
4. `BinbunVFX\shared\script\`: LootVFX (`vfx_effect.gd`, `VFXEffect`), MagicProjectiles (`vfx_controller.gd` `VFXController`, `vfx_light.gd` `VFX_Light`) and Portal (`portal_vfx/src/script/vfx_portal_controller.gd` `VFXPortalController`) are disjoint — merge is clean. Beam's controller lives in `beam_vfx/src/script/` (no `class_name`).
5. Demo scene UID collision `uid://b2kag0m8md31y` (Dark full demo vs Flame free demo) — irrelevant if the Dark full demo is skipped.
6. `PortalVFX\...\transparent.gdshader` has 3 missing `#include`s (never referenced by the scene) — delete it from the copy so Godot's shader scanner never trips on it.
7. `MagicProjectilesVFX`: material folder `mrpojectile_javelin_02` (typo) must keep its name; 36 `.tres` materials expect the exact relative paths in `src/materials/...`; the `shared/texture/gradient|noise` `.tres` are procedural NoiseTexture2D/GradientTexture1D — no image files needed.
8. `fire_rain` is a single monolithic scene with an embedded `@tool` script; all 20 GPUParticles3D emit at `_ready()` (no `play()` method). Budget: 20 emitters × sub-emitters — instantiate one at a time and consider `amount_ratio` or LOD for 5-player co-op.
9. `GENERIC` `FX_Fire_Large/Medium/Small_01` rely on `Fire_Sheet_01.png` (2.49 MB flipbook) — the largest single texture in the whole VFX set (imported VRAM ~8 MB with mipmaps if BC7/uncompressed); fine for a few instances, avoid dozens.
10. `GENERIC` `Textures\logo.png` / `SyntyLogo.svg` / `icon.svg` are branding, not FX — can be left out of the copy.

### 4.5 GDScript typing audit (the "typed GDScript" rule)

44 `.gd` files ship with the packs; if copied into `aether/` they become part of the project and **will be visited by `parse_check`** (and every `class_name` below enters the global class cache).

- **All 44 are `@tool`.** 39 declare `class_name`; the 5 without are `vfx_beam_controller.gd`, `vfx_controller.gd`, `vfx_portal_controller.gd`, `VFXElementalCastBB.gd`, `VFXStatusBB.gd`.
- **Global class names added (23 unique):** `VFXControllerBB`, `VFXEmitterBB`, `VFXOmniLightBB`, `VFXBattleChargeBB`, `VFXBattleShieldBB`, `VFXBattleSlashBB`, `VFXBattleSwingBB`, `VFXDarkAreaBB`, `VFXDarkBallBB`, `VFXDarkProjectileBB`, `VFXElectricBallBB`, `VFXImpactLightningBB`, `VFXZapBB`, `VFXElementalAreaBB`, `VFXElementalProjectileBB`, `VFXExplosionBB`, `VFXFireBB`, `VFXImpactBB`, `VFXController`, `VFX_Light`, `VFXEffect`, `VFXLoot`, `VFXPortalController`. None collide with each other once `shared/` is de-duplicated; none exist in the game today, but Main's `aether/scripts` must not define the same names.
- **Typing:** every exported property, return type and helper (`_set_shader_param(key: String, value: Variant)`) is typed. Things a warnings-as-errors `untyped_declaration` setting would flag:
  - implicit setter parameters `set(v):` — used throughout every script (Godot idiom, not user code);
  - 3 untyped `value` params: `vfx_controller.gd → _set_light_prop(pname, value)` and `_set_shader_params(name, value)`; `vfx_portal_controller.gd → set_portal_param(param: String, value)`;
  - untyped lambda locals: `var play_button = func(): play()` / `stop_button` (VFXControllerBB), `play_open` / `play_close` (VFXPortalController); `vfx_controller.gd` local `var light = get_node_or_null("Light")`; `vfx_controller.gd` `enum Alpha_Mode` + `@export var alpha_mode : Alpha_Mode` is fine.
- **API floor:** `@export_tool_button` (VFXControllerBB, VFXPortalController, and the Vol2 element scripts' tool buttons) and `stencil_mode` in `portal_stencil.gdshader` require Godot ≥ 4.4 / 4.5; target is 4.8, so OK. No `preload()`, no dynamic `load()`, no autoload references, no OS/file APIs.
- **Debug leftover:** `ExplosionFXFree`'s `VFXControllerBB.gd` prints `AA` on every particle restart (see 4.1) — not fatal, but strip it or use the clean copy.
- **Safe pattern:** if the project's parse check treats third-party warnings as errors, either (a) copy the packs and fix the handful of lines above in the **copied** files, or (b) leave the Binbun packs out of `aether/` and treat them as procedural reference only — the game's own VFX path does not depend on them.

**Mandatory gate after copying:** `godot --headless --path aether --import`, then load every catalog `vfx` scene in a tiny headless test (`load(path).instantiate()`) and run `parse_check`. Drop any scene that fails and let the procedural fallback cover that effect. Note `parse_check` only compiles `.gd` under its scan roots — confirm `assets/BinbunVFX*/**/*.gd` is included so the 44 third-party scripts are actually checked.

### 4.6 Effort / size summary

| Copy set | Files | Bytes | MiB |
|:---|---:|---:|---:|
| 12 Binbun packs merged (`assets/BinbunVFX_Vol2` 161 + `assets/BinbunVFX` 198) | 359 | 6,345,055 | 6.05 |
| + `GENERIC Particle FX` (44, incl. `.import`) | 403 | 9,117,451 | 8.70 |
| + `fire_rain` (38, incl. 17 `.import`) | 441 | 12,821,823 | 12.23 |
| `CloudSourceCode` (manual: `main.gdshader` 4,779 B + 7 cloud `.tres` 2,090 B; 8 of its 11 files) | 8 | 6,869 | 0.01 |

---

## 5. Catalog `vfx` block suggestion

Every path below resolves after the §4.2 copy mapping (the `assets` tree for Vol2/BinbunVFX). Keys are optional catalog tags; `null` is not used here — the game's resolver should treat a missing key (or a failed `load()`) as "use procedural fallback".

```json
{
  "vfx": {
    "beam": "res://assets/BinbunVFX/beam_vfx/effects/base/base_beam_vfx.tscn",

    "explosion_ground": "res://assets/BinbunVFX_Vol2/ExplosionFX/effects/ground/vfx_ground_explosion_01.tscn",
    "explosion_air": "res://assets/BinbunVFX_Vol2/ExplosionFX/effects/air/vfx_air_explosion_01.tscn",
    "explosion_nuke": "res://assets/BinbunVFX_Vol2/ExplosionFX/effects/nuke/vfx_nuke_explosion_01.tscn",

    "fire_basic": "res://assets/BinbunVFX_Vol2/FlameFX/effects/fire/vfx_basic_fire_01.tscn",

    "hit_01": "res://assets/BinbunVFX_Vol2/StylizedHitFX/effects/hit/vfx_hit_01.tscn",
    "hit_02": "res://assets/BinbunVFX_Vol2/StylizedHitFX/effects/hit/vfx_hit_02.tscn",
    "impact_01": "res://assets/BinbunVFX_Vol2/StylizedHitFX/effects/impact/vfx_impact_01.tscn",
    "impact_02": "res://assets/BinbunVFX_Vol2/StylizedHitFX/effects/impact/vfx_impact_02.tscn",
    "big_impact_01": "res://assets/BinbunVFX_Vol2/StylizedHitFX/effects/big_impact/vfx_big_impact_01.tscn",
    "big_impact_02": "res://assets/BinbunVFX_Vol2/StylizedHitFX/effects/big_impact/vfx_big_impact_02.tscn",

    "zap_lightning": "res://assets/BinbunVFX_Vol2/ElectricFX/effects/zap/vfx_zap_lightning_01.tscn",
    "ball_lightning": "res://assets/BinbunVFX_Vol2/ElectricFX/effects/ball/vfx_ball_lightning_01.tscn",

    "fire_area": "res://assets/BinbunVFX_Vol2/ElementalMagicFX/effects/area/vfx_fire_area_01.tscn",
    "fire_cast": "res://assets/BinbunVFX_Vol2/ElementalMagicFX/effects/cast/vfx_fire_cast_01.tscn",
    "fire_projectile": "res://assets/BinbunVFX_Vol2/ElementalMagicFX/effects/projectile/vfx_fire_projectile_01.tscn",

    "dark_area": "res://assets/BinbunVFX_Vol2/DarkMagicFX/effects/area/vfx_evil_area_01.tscn",
    "dark_ball": "res://assets/BinbunVFX_Vol2/DarkMagicFX/effects/ball/vfx_ball_evil_01.tscn",
    "dark_projectile": "res://assets/BinbunVFX_Vol2/DarkMagicFX/effects/projectile/vfx_evil_projectile_01.tscn",

    "battle_charge": "res://assets/BinbunVFX_Vol2/BattleFX/effects/charge/vfx_blank_charge.tscn",
    "battle_claw": "res://assets/BinbunVFX_Vol2/BattleFX/effects/claw/vfx_blank_claw.tscn",
    "battle_shield": "res://assets/BinbunVFX_Vol2/BattleFX/effects/shield/vfx_blank_shield_01.tscn",
    "battle_slash": "res://assets/BinbunVFX_Vol2/BattleFX/effects/slash/vfx_blank_slash.tscn",
    "battle_swing": "res://assets/BinbunVFX_Vol2/BattleFX/effects/swing/vfx_blank_swing.tscn",

    "status_shatter": "res://assets/BinbunVFX_Vol2/StatusFX/effects/status/vfx_status_shatter.tscn",

    "portal": "res://assets/BinbunVFX/portal_vfx/effects/simple/simple_portal_vfx.tscn",

    "loot_float_common": "res://assets/BinbunVFX/loot_effects/effects/floating/loot_vfx_common.tscn",
    "loot_float_uncommon": "res://assets/BinbunVFX/loot_effects/effects/floating/loot_vfx_uncommon.tscn",
    "loot_float_rare": "res://assets/BinbunVFX/loot_effects/effects/floating/loot_vfx_rare.tscn",
    "loot_float_epic": "res://assets/BinbunVFX/loot_effects/effects/floating/loot_vfx_epic.tscn",
    "loot_float_legendary": "res://assets/BinbunVFX/loot_effects/effects/floating/loot_vfx_legendary.tscn",
    "loot_float_mythic": "res://assets/BinbunVFX/loot_effects/effects/floating/loot_vfx_mythic.tscn",
    "loot_ground_common": "res://assets/BinbunVFX/loot_effects/effects/ground/ground_loot_vfx_common.tscn",
    "loot_ground_uncommon": "res://assets/BinbunVFX/loot_effects/effects/ground/ground_loot_vfx_uncommon.tscn",
    "loot_ground_rare": "res://assets/BinbunVFX/loot_effects/effects/ground/ground_loot_vfx_rare.tscn",
    "loot_ground_epic": "res://assets/BinbunVFX/loot_effects/effects/ground/ground_loot_vfx_epic.tscn",
    "loot_ground_legendary": "res://assets/BinbunVFX/loot_effects/effects/ground/ground_loot_vfx_legendary.tscn",
    "loot_ground_mythic": "res://assets/BinbunVFX/loot_effects/effects/ground/ground_loot_vfx_mythic.tscn",

    "projectile_basic_01": "res://assets/BinbunVFX/magic_projectiles/effects/mprojectile_basic/mprojectile_basic_vfx_01.tscn",
    "projectile_basic_02": "res://assets/BinbunVFX/magic_projectiles/effects/mprojectile_basic/mprojectile_basic_vfx_02.tscn",
    "projectile_basic_03": "res://assets/BinbunVFX/magic_projectiles/effects/mprojectile_basic/mprojectile_basic_vfx_03.tscn",
    "projectile_basic_04": "res://assets/BinbunVFX/magic_projectiles/effects/mprojectile_basic/mprojectile_basic_vfx_04.tscn",
    "projectile_javelin_01": "res://assets/BinbunVFX/magic_projectiles/effects/mprojectile_javelin/mprojectile_javelin_vfx_01.tscn",
    "projectile_javelin_02": "res://assets/BinbunVFX/magic_projectiles/effects/mprojectile_javelin/mprojectile_javelin_vfx_02.tscn",
    "projectile_javelin_03": "res://assets/BinbunVFX/magic_projectiles/effects/mprojectile_javelin/mprojectile_javelin_vfx_03.tscn",
    "projectile_javelin_04": "res://assets/BinbunVFX/magic_projectiles/effects/mprojectile_javelin/mprojectile_javelin_vfx_04.tscn",
    "projectile_wave_01": "res://assets/BinbunVFX/magic_projectiles/effects/mprojectile_wave/mprojectile_wave_vfx_01.tscn",
    "projectile_wave_02": "res://assets/BinbunVFX/magic_projectiles/effects/mprojectile_wave/mprojectile_wave_vfx_02.tscn",
    "projectile_wave_03": "res://assets/BinbunVFX/magic_projectiles/effects/mprojectile_wave/mprojectile_wave_vfx_03.tscn",
    "projectile_wave_04": "res://assets/BinbunVFX/magic_projectiles/effects/mprojectile_wave/mprojectile_wave_vfx_04.tscn"
  }
}
```

**50 keys = all 50 usable Binbun effect scenes, 1:1** (24 Vol2 scenes: 5 Battle + 3 Dark + 2 Electric + 3 Elemental + 3 Explosion + 1 Flame + 6 Hit + 1 Status; 26 BinbunVFX scenes: 1 beam + 12 loot + 12 projectiles + 1 portal). Each path is unique; `loot_*` and `projectile_*` names encode the family/rarity for readability only. Demo/helper scenes are deliberately **not** in the block (`battle_fx_scene_free`, `dark_magic_fx_scene_full`, `electric_scene_full`, `status_fx_free`, `guy`, `scene_empty`, `loot_vfx_scene`, `magic_projectiles_scene`, `stylized_hit_vfx_scene_free`, `flame_fx_free_scene`, all `*_scene_free` showrooms).

### 5.1 Optional add-ons — only if `GENERIC Particle FX` / `fire_rain` were copied (and PFX rewritten)

These live outside `assets/BinbunVFX*/`, so they are a **separate block**; include it only when the §4.2/4.3 copy was done.

```json
{
  "vfx_extra": {
    "fire_rain": "res://fire_rain/fire_rain.tscn",

    "fx_candle_flame": "res://assets/Particle_FX/Prefabs/FX/FX_Candle_Flame_01.tscn",
    "fx_dust": "res://assets/Particle_FX/Prefabs/FX/FX_Dust_01.tscn",
    "fx_dust_soft": "res://assets/Particle_FX/Prefabs/FX/FX_Dust_Soft_01.tscn",
    "fx_fire_large": "res://assets/Particle_FX/Prefabs/FX/FX_Fire_Large_01.tscn",
    "fx_fire_medium": "res://assets/Particle_FX/Prefabs/FX/FX_Fire_Medium_01.tscn",
    "fx_fire_small": "res://assets/Particle_FX/Prefabs/FX/FX_Fire_Small_01.tscn",
    "fx_flies": "res://assets/Particle_FX/Prefabs/FX/FX_Flies_01.tscn",
    "fx_fog": "res://assets/Particle_FX/Prefabs/FX/FX_Fog_01.tscn",
    "fx_leaves": "res://assets/Particle_FX/Prefabs/FX/FX_Leaves_01.tscn",
    "fx_rain": "res://assets/Particle_FX/Prefabs/FX/FX_Rain_01.tscn",
    "fx_smoke": "res://assets/Particle_FX/Prefabs/FX/FX_Smoke_01.tscn",
    "fx_snow": "res://assets/Particle_FX/Prefabs/FX/FX_Snow_01.tscn",
    "fx_sun_beam": "res://assets/Particle_FX/Prefabs/FX/FX_Sun_Beam_01.tscn"
  }
}
```

### 5.2 Resolver notes

- **Instantiation cost:** every Vol2/Hit/Explosion/Beam/Loot/Projectile/Portal scene is a `Node3D` with `@tool` scripts and animations; instantiate through `load(path).instantiate()`, add as child, then call `play()` where exposed (`VFXController` projectiles: `play()`; `VFXControllerBB` scenes: `play()`/`stop()`, `one_shot = true` export stops looping; `BaseBeamVFX`: set `end_point` / `beam_length` / `open_amount`; `VFXPortalController`: `open()` / `close()`). `VFXLoot` scenes have no play/stop — toggle `emitting` or free the node.
- **Shipped audio slots are empty:** the `AudioStreamPlayer3D` nodes inside Battle/Elemental/Explosion/Hit/Flame/Beam scenes carry **no streams** — leave them silent (AudioMixer plays `audio.*` tags) or remove the nodes; do not expect sound from them.
- **Light budget:** most scenes carry an `OmniLight3D` (colour/energy exported). In 5-player co-op with hordes, pool instances and clamp `light_energy`/`max_polyphony`; hit/impact scenes at 0.15 MB are the cheapest to spam.
- **Re-tinting:** all Binbun scenes expose `primary_color`, `secondary_color`, `tertiary_color`, `emission` and `light_color` — set them on the instance before/after `add_child` (setters call `_set_shader_param`). Re-tint rather than editing the copied `.tscn`/shaders so packs stay replaceable.
- **`fire_rain` has no public `play()`** — duplicate & free, or restart emitters; tune via the embedded inspector properties (`Random Seed`, `Radius`, `Main Color`, `Fire Color`, `Trail Color`, `Smoke Color`, `Crater Color`, `Debris Color`) or per-node `shader_parameter/*` directly.
- **Never** put Binbun scenes under `aether/assets/packs/vfx/` or copy a single `.tscn` — the `res://assets/BinbunVFX*` and `res://assets/BinbunVFX_Vol2*` absolute roots are hard-coded in every scene.
