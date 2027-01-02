# GRIT PASS STATUS

**Branch:** `gritpass` (branched from `main` @ `8acf1ad`)
**Updated:** 2026-12-31
**Current State:** **PAUSED AT STAGE 5 APPROVAL GATE** — waiting for Josef's approval / tuning notes on the Stage 5 Grit visual direction before flipping `grit_palette.enabled = true` as default and running Stage 6 final gates & hand-off.

## Completed Slices

### Stage 0 — Contract + Foundations + Quick Fixes (`19bd25a`)
- Unified 6-hero key contract (`LMB`, `RMB`, `Q`, `E`, `X`, `F`, `M`, `Esc`); removed `1`/`2` actions & labels; wired working `special_q` & `special_e` for all 6 heroes.
- Added hot-reloadable `aether/data/grit.json` + `GritConfig`, `ProfileStore` v1->v3 migration + fixture, and fixed windowed `--test-world` `_spot_in` crash (verified before/after via `gdq`).
- Gates: `parse_check` 185/185, `npm run check` PASS, `feel_pass_check` 44/44, `sandbox_check` 28/28, windowed `--test-world` 0 `SCRIPT ERROR`.

### Stage 1 — Tweak World (`372a05d`)
- Replaced dropdown/F-key sandbox UI with a clean collapsed edge button (`TWEAK`) opening a tabbed visual card drawer: 6 hero switch cards, all 7 enemy types + Raider Pack + Training Dummy (live DPS), all 8 bosses, Mark/auto-level, all augments, God mode, difficulty/HP slider, damage numbers, sky cycle, live `grit.json` hot-reload (`GritConfig.reload_data()`), and Return to Home.
- Upgraded flat arena floor with procedural 10m/50m architectural grid & distance rings shader.
- Gates: `parse_check` 185/185, `sandbox_check` 39/39, `feel_pass_check` 44/44, windowed `--sandbox` (`gdq`) 0 errors.

### Stage 2 — Home Hub + Squad Screen Networking Milestone (`eee0bff`)
- Redesigned `TitleScreen` into a true **Home Hub** (`PLAY SOLO`, `SQUAD CO-OP`, `TWEAK WORLD`, `CONTINUE`, `LOAD GAME`, `STATS`, `SETTINGS`, `QUIT`) over the live 3D village/hero showcase, plus a **COD/Fortnite-style Squad Screen** (5 party slots with callsign, player colour, `HOST` badge, hero & `READY` pill; 6 hero picker cards with `AVAILABLE`/`SELECTED`/`TAKEN`; contracts; Host/Join by address + password; big `DEPLOY` wired to `LoadingScreen` -> `WorldGenerator`).
- Added host-authoritative 5-slot squad sync in `NetManager` (`squad_state_changed`, `set_squad_ready`, `set_player_name`, `get_squad_slots`, `deploy_squad`), `ProfileStore.player_name`, dedicated-server peer-1-no-hero enforcement, old-server fallback, and protocol note `docs/SQUAD_PROTOCOL.md`.
- Added bot-driven Squad E2E test (`squad` scenario in `server_test.mjs` + `bot.gd` `squad_ready`/`squad_deploy`).
- Gates: `parse_check` 185/185, `smoke lobby` 22/22 (including updated `SMOKE 43`), `server:build` OK, `server_test.mjs` `squad` OK, `listen` OK, `crew` OK.

### Stage 3 — HUD & World-Signage Declutter (`1c040f5`)
- Removed all world-space `Label3D` signs in village (`LobbyController` deploy bell, smithy, hearth, 6 hero bay plaques) and `WallOfShameHologram` floating text.
- Hid glowing lobby zone rings by default; reveal only on proximity (`radius + 4.5 m`).
- Stripped controls paragraph, key hints, village title billboard, amber mission marker, and redundant text from `HudRoot` and `VisorOverlay`; filtered toasts/ticker to critical alerts; `[F]` interact prompt shown only when in reach.
- Gates: `parse_check` 185/185, `smoke lobby` 22/22 (`SMOKE 24` updated), `feel_pass_check` 44/44.

### Stage 4 — Petrel Deep Pass (`7600392`)
- **Zero jetpack anywhere**: removed `hero_alt_jetpack` attachment; added palm stabilizer jets, boot lift thrusters, and two compact suit back-port thruster cones (no backpack mesh).
- **LMB Repulsor Blast**: heavy continuous palm blast (`0.72 s`) with layered cyan/white-gold beam, muzzle bloom, recoil pose, camera kick, and mandatory heat recharge lockout (`1.35 s`) with emitter dim + steam vent (cannot rapid-fire).
- **Q Repulsor Guard**: unique `repulsor_guard` brace clip in `HeroPoseBank`, upright front energy shield arc, damage absorption, projectile reflection, harpoon/tether break, and host-authoritative pushback wave.
- **E Thruster Dash**: directional air + ground burst dash with brief i-frames, icing-stall clear, thruster surge, trailing speed rings, and local FOV kick.
- **X Unibeam** (internal ids `keel_beam`/`keelbeam_brace` preserved; display name `Unibeam`): `380` DPS, `2.0x` width, `165 m` range, `0.30 s` chest-core charge-up, layered hot white-gold + amber sleeve beam, piercing enemies + bosses with host-authoritative armor shred (`BossBase` `late_sync` + save/load supported), local-only FOV/shake/hit-stop (`HitFeel.freeze`, `Engine.time_scale` untouched).
- Visual reel captured & inspected: `build/review/petrel_stage4/petrel_stage4_sheet.png` + `01..06`.
- Gates: `parse_check` 186/186, `survival_sim` PASS (`failed=0`), `sandbox_check` 40/40, `feel_pass_check` 49/49, `smoke_test` 52/52, `VIP=1 gdq hitch.tscn` all events `< 80 ms` (worst `mass death 70.8 ms`, bosses `22-29 ms`).

### Stage 5 — Grit / Tone Pass (PREVIEW — AWAITING APPROVAL)
- Wired complete toggleable Grit tone pass driven by `aether/data/grit.json` (`grit_palette.*` & `ui_theme.*`, hot-reloadable):
  - **Filmic lighting & bloom reduction** (`environment_controller.gd`): AGX `tonemap_white=4.6`, reduced bloom (`bloom_intensity=0.16`, `bloom_strength=0.52`, `glow_hdr_threshold=1.38`), `saturation=0.80`, `contrast=1.10`, `exposure=0.92`, cooler steel fill light, crisp readable night without neon haze.
  - **Worn darker steel armor inside AGENTS rule 4** (`hero_armor.gdshader`, `hero_rig_animator.gd`, `surface_kit.gd`): `roughness` strictly clamped `[0.68, 0.85]` (`armor_roughness=0.76`), `specular=0.20 <= 0.25`, `wear_floor=0.22`, subtle edge wear & grime, reduced lantern neon glow (`emissive_scale=0.65`) while preserving silhouette rim.
  - **Grounded VFX & UI** (`vfx_manager.gd`, `comic_words.gd`, `title_screen.gd`, `visor_overlay.gd`, `hero_combat.gd`): darker smoke/ember explosions, `ComicWords` default OFF (`comic_words_default: false`, toggleable in Settings), brushed steel/burnt-amber UI with high-contrast primary CTAs (`PLAY SOLO` / `DEPLOY`), muted HUD bars while keeping red boss beacon/danger indicators vivid, grounded combat copy.
- **7-scene BEFORE vs AFTER comparison captures** (built by `res://tools/grit_compare.tscn` via `gdq` on Vulkan Forward+):
  - UI comparison sheet (Home Hub, Squad Co-op, Tweak World, Gameplay HUD): `build/review/grit_compare/grit_compare_ui.png`
  - World/Combat comparison sheet (Petrel Flight/Repulsor, Village Day 14:30, Village Night 22:30): `build/review/grit_compare/grit_compare_world.png`
  - Full 7-row combined sheet: `build/review/grit_compare/grit_before_after_sheet.png`
  - Individual 1280x720 frames: `build/review/grit_compare/before/01..07.png` and `build/review/grit_compare/after/01..07.png`
- Gate: `parse_check` 187/187 PASS; `grit_compare` `--mode=before` & `--mode=after` both `failed=false` with 0 `SCRIPT ERROR`.

## Tunables Locations (`aether/data/grit.json` via `GritConfig`)
- `petrel.*`: Repulsor (`petrel_repulsor_damage`, `channel_s`, `recharge_s`, `range_m`, `knockback`, `energy_cost`, `tick_s`, `heat`), Guard (`petrel_guard_cooldown_s`, `duration_s`, `absorb`, `energy_cost`, `parry_window_s`, `pushback_radius_m`, `pushback_impulse`), Dash (`petrel_dash_cooldown_s`, `distance_m`, `duration_s`, `energy_cost`), Unibeam (`petrel_unibeam_dps`, `duration_s`, `width_mult`, `range_m`, `charge_s`, `armor_shred`, `shred_duration_s`, `knockback`, `omega_cost`, `base_cost`, `cooldown_s`, `fov_kick`).
- `grit_palette.*`: `enabled` (currently `false` awaiting Stage 5 approval), `comic_words_default`, `bloom_intensity`, `bloom_strength`, `saturation`, `contrast`, `exposure`, `emissive_scale`, `armor_roughness`, `armor_metallic`.
- `ui_theme.*`: `bg_dark`, `panel_bg`, `panel_border`, `text_primary`, `text_muted`, `accent_amber`, `accent_steel`, `accent_danger`.
- `tweak_world.*`: `arena_size_m`, `spawn_distance_m`, `pack_size`, `default_difficulty`, `panel_starts_collapsed`, `dummy_hp`.

## Open Items — Stage 5 Approval Requested
- **Awaiting Josef's approval (or tuning tweaks) on the Stage 5 Grit visual direction** shown in `build/review/grit_compare/grit_compare_ui.png` and `build/review/grit_compare/grit_compare_world.png`.
- Once approved (or tuned per feedback), I will enable `grit_palette.enabled: true` as default, add Stage 5 grit assertions to `feel_pass_check.gd`, commit Stage 5 final, and run **Stage 6** (full gate suite, refreshed `build/review/`, and hand-off docs).
