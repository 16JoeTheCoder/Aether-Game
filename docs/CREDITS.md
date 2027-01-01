# Credits and third-party licences

## Tempest sound bank (`aether/assets/packs/audio/tempest_*.wav`)

Built by `assets/tools/asset-pipeline/sfx/build_tempest_sfx.mjs` from ffmpeg synthesis and the two CC-BY-3.0
thunder recordings below (no other WAV is read as an input). Recordings were modified (trimmed, filtered,
pitch-shifted, layered):

- "Thunder" by Jerimee (https://opengameart.org/content/thunder), CC-BY-3.0, modified (trimmed, filtered, layered)
- "Thunder, Very Close, Rain, 01" by InspectorJ (https://opengameart.org/content/thunder-very-close-rain-01), CC-BY-3.0, modified (trimmed, filtered, layered)

Licence text for CC-BY-3.0: https://creativecommons.org/licenses/by/3.0/ (legal code: https://creativecommons.org/licenses/by/3.0/legalcode).
Source library records: `.assethub.json` in each AssetHub library folder (author, source URL and licence match the lines above).

### Per-file licence status

Contains CC-BY-3.0 material (attribution above applies):

- `tempest_thunder_crack_01.wav`, `tempest_thunder_crack_02.wav`, `tempest_thunder_crack_03.wav`
- `tempest_thunder_rumble_01.wav`, `tempest_thunder_rumble_02.wav`
- `tempest_hammer_hit_01.wav`, `tempest_hammer_hit_02.wav`, `tempest_hammer_hit_03.wav`
- `tempest_hammer_catch.wav`
- `tempest_stone_crumble.wav`
- `tempest_odin_boom.wav`
- `tempest_helmet_on.wav`
- Review candidates `crack_A.wav`, `crack_B.wav`, `crack_C.wav`, `boom_A.wav`, `boom_B.wav`, `boom_C.wav`, `hit_A.wav`, `hit_B.wav`, `hit_C.wav`

Pure synthesis (ffmpeg lavfi only, no third-party recordings; project-owned):

- `tempest_arc_01.wav`, `tempest_arc_02.wav`, `tempest_arc_03.wav`
- `tempest_hammer_whoosh_01.wav`, `tempest_hammer_whoosh_02.wav`
- `tempest_hammer_throw.wav`
- `tempest_odin_charge.wav`
- `tempest_helmet_off.wav`
- `tempest_odin_loop.wav`

## Skein sound bank (`aether/assets/packs/audio/skein_*.wav`)

Built by `assets/tools/asset-pipeline/sfx/build_skein_sfx.mjs` from pure ffmpeg synthesis (`anoisesrc` /
`aevalsrc` + filters). No third-party recording and no pack WAV is read as an input; the bank is project-owned,
so no CC-BY attribution is required.

All 38 wired files (pure synthesis, project-owned):

- `skein_line_fire_01.wav`, `skein_line_fire_02.wav`, `skein_line_fire_03.wav`
- `skein_line_hit_01.wav`, `skein_line_hit_02.wav`
- `skein_line_taut_01.wav`, `skein_line_taut_02.wav`
- `skein_line_release_01.wav`, `skein_line_release_02.wav`
- `skein_skip_01.wav`, `skein_skip_02.wav`
- `skein_glide_open.wav`, `skein_glide_close.wav`, `skein_glide_loop.wav`
- `skein_land_roll_01.wav`, `skein_land_roll_02.wav`
- `skein_zip_hit_01.wav`, `skein_zip_hit_02.wav`, `skein_zip_hit_03.wav`
- `skein_strike_01.wav`, `skein_strike_02.wav`, `skein_strike_03.wav`
- `skein_limb_out.wav`, `skein_limb_in.wav`
- `skein_limb_stab_01.wav`, `skein_limb_stab_02.wav`, `skein_limb_stab_03.wav`
- `skein_weave_absorb_01.wav`, `skein_weave_absorb_02.wav`
- `skein_weave_release_01.wav`, `skein_weave_release_02.wav`
- `skein_weave_hum.wav`, `skein_weave_crackle.wav`
- `skein_kinetic_on.wav`, `skein_kinetic_off.wav`
- `skein_rush_start.wav`, `skein_rush_hit_01.wav`, `skein_rush_hit_02.wav`

Review-only candidates (`build/review/skein/audio/`): `line_fire_A.wav`, `line_fire_B.wav`, `line_fire_C.wav`,
`glide_loop_A.wav`, `glide_loop_B.wav`, `glide_loop_C.wav`, `zip_hit_A.wav`, `zip_hit_B.wav`, `zip_hit_C.wav`,
`weave_release_A.wav`, `weave_release_B.wav`, `weave_release_C.wav`, `limb_stab_A.wav`, `limb_stab_B.wav`,
`limb_stab_C.wav` — pure synthesis as well (project-owned).

## 3D models

- "Viking Horned Helmet" by Mint.gg (https://mint.gg/free-3d-models/viking-horned-helmet), CC0
  (https://creativecommons.org/publicdomain/zero/1.0/)
