# HANDOFF — Pass 1A (assets) -> Pass 1B (scaffold)

**Ready in `aether/`:** Stage 0 foundation; 411 pack files; Iron Man and JARVIS (LOD0-2); 16 gap props; VFX drop-in; `data/asset_catalog.json` (170 roles).
**Catalog keys:** contract section 5 roles, plus `custom.<prop>` (16), `vfx.<tag>` (50), `vfx_extra.<tag>` (14).

**Commands** (from `assets/`): `node tools/asset-pipeline/<tool>`: `asset-ledger.mjs verify`, `check-catalog.mjs`, `godot-import.mjs --parse`.
**Fresh clone:** the repo is public, so license-restricted files are git-ignored. With SRC present run `sync-packs.mjs --apply`, `sync-vfx.mjs --apply`, then `godot-import.mjs`.

**Know before coding**
- Characters face +Z; gap props face -Z. Socket -Z = emission direction.
- All three mark meshes are visible on import: hide them per OriginTier.
- Clips import non-looping: set `loop_mode` (JARVIS: `rig-ref/jarvis-manifest.json`). In UAL files Godot strips `_Loop` from clip names (`Idle_Loop` -> `Idle`) and loops them.
- `flight_boost` is already prone and `flight_cruise` leans 32 degrees: HeroFlightModifier should add only small pitch.
- Imp and Puglin have 55 joints and no clips.

**Open items**
- Confirm licenses before release: 400 Sounds, GENERIC Particle FX (Synty branding), fire_rain, Binbun beam/loot/projectiles/portal.
- The 38 textures extracted from QAL mobs were removed from the history on 2026-12-27 (force-push; other clones must be made fresh). GitHub may still serve the old commit by its SHA until its Support purges it.
- `sky_drop_pod` and `skyline_beacon_monolith` LOD1/2 have the same triangle count as LOD0.
- `fire_rain` uses EditorInterface: test before exporting a build.
