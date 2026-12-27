# AUDIO_ALLOCATION — `SRC\Sound\400 Sounds Pack` → Iron Aether Swarm

`SRC = C:\Users\Josef\Documents\Aether-Game\assets\fresh untouched assets` (read-only; nothing in `SRC` was modified).
Audited 2026-12-27 by reading every WAV header + sample data on disk. Machine-readable catalog: [`asset_previews/audio_catalog.tsv`](asset_previews/audio_catalog.tsv) (400 rows: `folder`, `file`, `duration_s`, `bytes`).

**How to read this file.** Counts, names, durations, channels, sizes, peak dBFS and loop-seam RMS were **measured** from the files. What a file *sounds like* was **inferred from its filename, duration, loudness and zero-crossing rate (ZCR, a brightness proxy)** — nobody auditioned 400 files by ear for this audit. Audition the 55 recommended files once (`godot --path aether res://tools/<audio_preview>`) before locking the mix; the fallbacks named in the tables are all in `SRC` and cost nothing to swap.

---

## 1. Summary

| Fact | Measured value |
| :--- | :--- |
| Files | **400 `.wav`**, 0 other audio formats (no `.ogg`, `.mp3`, `.flac`, `.opus`) |
| Size | 89,384,390 bytes = **85.2 MiB** (all files sit in the 15 sub-folders; none at pack root) |
| Format | RIFF/WAVE PCM (`fmt` tag 1), 44.1 kHz, 16-bit; **358 stereo, 42 mono**; all 400 have a canonical 44-byte header (`fmt ` at 12, `data` at 36) and **no `smpl` loop chunk** |
| Mono files | all 25 `Retro\*`, all 16 `Footsteps\digital\*`, `Other\ghost_long.wav` |
| Duration | total **518.3 s** (8.6 min); mean 1.296 s; min **0.071 s** (`Environment\water_drop_synthetic.wav`); max **17.136 s** (`Environment\water_dripping.wav`) |
| Duplicates | **none by content** (400 distinct MD5 hashes). One name clash only: `punch.wav` exists in `Combat and Gore\` (0.56 s, stereo) **and** `Retro\` (0.16 s, mono) — different audio |
| Godot import | imports as `AudioStreamWAV` (no loop flag set — arm loops at runtime, see §3) |

### 1.1 Folder census

| Folder (under `400 Sounds Pack\`) | Files | Total s | Avg s | Min–Max s | Size | What it is |
| :--- | ---: | ---: | ---: | :--- | ---: | :--- |
| `Card and Board` | 24 | 15.8 | 0.66 | 0.15–2.39 | 2.66 MiB | cards, poker chips, dice — casino/board table foley; not needed by the game |
| `Combat and Gore` | 17 | 10.0 | 0.59 | 0.18–1.08 | 1.68 MiB | bone snap, crunches, punches, splats, squelches — core gore bank (all 0 dBFS) |
| `Environment` | 24 | 62.8 | 2.62 | 0.07–17.14 | 10.57 MiB | air burst, wind, water loops, doors, clocks, locks, zippers |
| `Footsteps` | 17 | 7.6 | 0.45 | 0.24–0.67 | 1.28 MiB | foley footsteps: carpet, concrete, gravel, vinyl + foley_creak_1 |
| `Footsteps/digital` | 16 | 5.1 | 0.32 | 0.30–0.35 | 0.43 MiB | 16 mono synth-style footsteps (grass/gravel/snow/wood ×4; identical durations per set) |
| `Human` | 17 | 10.9 | 0.64 | 0.33–1.81 | 1.84 MiB | coughs, belches, whistle, 11 male grunts (man_0..10) |
| `Items` | 24 | 18.2 | 0.76 | 0.19–2.36 | 3.06 MiB | coins, gems, bells, keys, books, map, shovel, pencil, tennis ball, air pump |
| `Machines` | 7 | 9.4 | 1.34 | 0.81–2.18 | 1.58 MiB | drill, hairdryer, hydraulics, industrial door, razor — only 7 files |
| `Match Three` | 20 | 33.0 | 1.65 | 0.84–2.40 | 5.55 MiB | match-3 game blips: match_synth_1..10 + match_xylophone_1..10 (quiet bed material) |
| `Materials` | 33 | 29.0 | 0.88 | 0.31–2.48 | 4.89 MiB | metal, glass, ceramic, wood, cardboard, paper, stone, clothing impacts |
| `Musical Effects` | 111 | 223.8 | 2.02 | 0.31–4.20 | 37.66 MiB | 111 one-shot jingles: 10 instruments × 11 moods + horror_sting (NOT loops/stems) |
| `Other` | 20 | 38.4 | 1.92 | 0.26–11.78 | 6.11 MiB | whooshes, white noise, applause, ghost, keyboard, match, snap, twang, foley misc |
| `Retro` | 25 | 14.1 | 0.56 | 0.10–1.33 | 1.19 MiB | all mono 8/16-bit arcade SFX: explosions, jumps, power up/down, coins, hurt, blip |
| `UI` | 30 | 30.9 | 1.03 | 0.13–2.58 | 5.20 MiB | click/pop/toggle (loud), sci_fi_* (medium-quiet), synth_* sweeps (very quiet) |
| `Weapons` | 15 | 9.3 | 0.62 | 0.27–0.96 | 1.56 MiB | shot_muffled, harsh_thud, sword clashes/slices, weapon equip/pickup/upgrade |
| **Total** | **400** | **518.3** | **1.30** | **0.07–17.14** | **85.24 MiB** (89,384,390 B) | |

### 1.2 What does NOT exist (do not go looking)

- **No music, loops or stems.** No `.ogg/.mp3`, no long music beds, no drum/bass/pad loops. `Musical Effects` is **111 one-shot jingles** (0.31–4.20 s) = 10 instruments × 11 moods + `horror_sting.wav`. The 4 adaptive music layers (`stem_calm`, `stem_combat`, `stem_cataclysm` + wind-shear layer) and **all three `stem_*` catalog tags must be synthesized** (AudioMixer, §6).
- **No creature / boss / monster voices.** `Human` is coughs, belches, a whistle and 11 male grunts (`man_0..10`, 0.37–0.66 s, 0 dBFS); nothing roars → `boss_roar` is **SYNTH**.
- **No klaxon / siren / alarm loop** → `alarm_klaxon` loop is **SYNTH**; nearest WAV is `UI\synth_warning.wav` (2.11 s, very quiet −21 dBFS).
- **No electric zap / arc / thunder / shock sound** → `shock_fence` is **SYNTH** with WAV transients.
- **No sub-bass one-shots** (lowest explosions ZCR ≈ 385–600 Hz; 16-bit 44.1 kHz) → hit-stop bass and the sub layer of `sonic_boom` are **SYNTH**.
- **No fire/embers crackle loop** (`Environment\fire_lighting.wav` is a 0.65 s ignition one-shot; `Other\light_match.wav` 1.28 s) → `embers_loop` is **SYNTH**.
- **No jet/thruster/flight loop, no stasis/energy hum, no portal or energy-beam tone.** Only 7 files are longer than 4 s: `Environment\water_dripping.wav` 17.14 s, `Other\applause.wav` 11.78 s, `Environment\water_boiling_loop.wav` 10.01 s, `Environment\ambient_wind.wav` 8.61 s, `Other\white_noise_long.wav` 6.03 s, `Other\ghost_long.wav` 4.16 s, `Environment\water_babbling_loop.wav` 4.02 s (plus `Environment\clock_ticking.wav` at exactly 4.00 s).

### 1.3 Surprises worth knowing before mixing

1. **Loudness is wildly inconsistent between folders** (measured peak dBFS):
   - `Weapons`, `Combat and Gore`, `Materials`, `Human`, `Card and Board`, `Machines\drill_whizz|hairdryer` are mastered hot (**0 dBFS peak**; 147 of the 400 files contain samples within 0.03 dB of full scale).
   - `Musical Effects` are mastered **quiet**: peaks −1 … −23 dBFS (median ≈ −13). Normalize per jingle (+8 … +18 dB).
   - `UI`: `click_double_*`, `pop_*`, `toggle_*` are 0 dBFS, but `sci_fi_*` are −6 … −15, `synth_*` are −12 … **−21** (`synth_warning` −21.3, `synth_process_complete` −20.7, `synth_error` −17.3), and `select_1..4` are **−23 dBFS** (essentially inaudible without +20 dB).
   - `Items`: `gem_collect` −13, `coin_collect` −12, `heart_collect` −15, `coin_jingle_small` 0, `coins_gather_quick` 0.
   - `Footsteps`: foley concrete/gravel peak −10 … −14 except `concrete_2` −2 and `gravel_4` 0; `digital_*` mono files are −5 … −10 (gravel digital is 0).
   - `Match Three`: all −11 … −16 dBFS; `Environment\ambient_wind` −11; `Other\white_noise_*` −12; `Machines\hydraulic_down` −10, `hydraulic_up` −5.
   → **Put a per-tag gain trim in the AudioMixer** (values in §3 / §4); do not trust source level.
2. **Only 3 files are actual loops** (`ambient_wind`, `water_boiling_loop`, `water_babbling_loop`), and only `water_boiling_loop` is near-seamless. Seam measurements (RMS of first/last 30 ms, first/last sample):

   | File | Dur | Peak | Head RMS | Tail RMS | First → last sample | Loop verdict |
   | :--- | ---: | ---: | ---: | ---: | :--- | :--- |
   | `Environment\ambient_wind.wav` | 8.61 s | −11 dB | 3.7 % | 2.9 % | 1892 → 87 | fades in/out → **not seamless**; 0.4–0.5 s equal-power crossfade or trim middle 1.0–8.0 s |
   | `Environment\water_boiling_loop.wav` | 10.01 s | 0 dB | 7.2 % | 5.7 % | −2518 → −2406 | **loops directly** (`LOOP_FORWARD`) |
   | `Environment\water_babbling_loop.wav` | 4.02 s | −2 dB | 0.7 % | 1.6 % | 368 → −248 | soft start/end → ok with 30–50 ms crossfade |
   | `Other\white_noise_long.wav` | 6.03 s | −12 dB | 7.0 % | 1.3 % | −581 → 7 | fades out → crossfade 0.3 s |
   | `Machines\hairdryer.wav` | 2.18 s | 0 dB | 2.1 % | 0.0 % | 724 → 2 | one-shot with fade; loop by overlapping two voices every ~1.9 s or crossfade 0.15 s |
   | `Machines\drill_whizz.wav` | 2.00 s | 0 dB | 0.3 % | 0.2 % | 126 → 43 | quiet head/tail → crossfade 0.1–0.15 s or overlap retrigger |
3. **No 8-bit "laser/zap"** in `Retro` — `Retro` is arcade coins, explosions, jumps, `power_up/down`, `ghost`, `wobble`, `menu_blip`. Repulsor/Unibeam must be built by pitching/layering `Weapons\shot_muffled`, `Retro\power_up*`, `Machines\drill_whizz|hairdryer` and SYNTH layers.
4. **Only 2 jingles are hot enough to play as-is**: `brass_level_complete` (−1 dBFS) and `brass_positive_long` / `brass_chime_positive`. Everything else in `Musical Effects` needs a gain lift.
5. **`Musical Effects` instrument × mood grid is complete** (10 × 11 = 110 + `horror_sting.wav`); file names are always `<instrument>_<mood>.wav` except the global `horror_sting.wav`.

---

## 2. Complete file inventory (all 400 files, duration in seconds)

Durations = `dataSize / byteRate` from the RIFF header, rounded to 0.01 s (full precision in `asset_previews/audio_catalog.tsv`).

### Card and Board — 24 files, 15.8 s

`card_draw_1.wav` 0.35 · `card_draw_2.wav` 0.23 · `card_draw_3.wav` 0.34 · `card_fan.wav` 0.40 · `card_fan_2.wav` 0.66 · `chips_drop.wav` 1.18 ·
`chips_gather.wav` 0.36 · `chips_gather_2.wav` 0.67 · `chips_gather_3.wav` 0.51 · `chips_in_sack_shake.wav` 2.39 · `chips_in_sack_short.wav` 0.60 · `chips_place_1.wav` 0.34 ·
`chips_place_2.wav` 0.33 · `chips_place_3.wav` 0.15 · `chips_stack.wav` 0.28 · `chips_stack_2.wav` 0.85 · `dice_grab.wav` 0.34 · `dice_roll_1.wav` 0.43 ·
`dice_roll_2.wav` 0.55 · `dice_roll_3.wav` 0.77 · `dice_roll_4.wav` 0.63 · `dice_shake_2.wav` 1.39 · `dice_shake_3.wav` 0.94 · `dice_shake_4.wav` 1.14

### Combat and Gore — 17 files, 10.0 s

`bone_snap.wav` 0.93 · `crunch.wav` 1.08 · `crunch_quick.wav` 0.35 · `crunch_splat.wav` 0.76 · `crunch_splat_2.wav` 0.60 · `kick.wav` 0.29 ·
`punch.wav` 0.56 · `punch_2.wav` 0.18 · `punch_3.wav` 0.40 · `slap.wav` 0.69 · `splat_double_quick.wav` 0.48 · `splat_quick.wav` 0.33 ·
`squelching_1.wav` 0.87 · `squelching_2.wav` 0.85 · `squelching_3.wav` 0.46 · `squelching_4.wav` 0.79 · `swipe.wav` 0.39

### Environment — 24 files, 62.8 s

`air_burst.wav` 0.30 · `ambient_wind.wav` 8.61 · `clock_tick_only.wav` 0.94 · `clock_ticking.wav` 4.00 · `clock_tock_only.wav` 0.98 · `creaky_door_long.wav` 3.97 ·
`creaky_door_short.wav` 0.84 · `door_close.wav` 0.84 · `door_knock.wav` 1.04 · `door_open.wav` 1.64 · `fire_lighting.wav` 0.65 · `gurgling.wav` 2.16 ·
`ice_in_water.wav` 0.49 · `lock_lock.wav` 0.96 · `lock_quick.wav` 0.61 · `lock_unlock.wav` 0.81 · `water_babbling_loop.wav` 4.02 · `water_boiling_loop.wav` 10.01 ·
`water_dripping.wav` 17.14 · `water_drop_medium.wav` 0.69 · `water_drop_synthetic.wav` 0.07 · `water_splashing.wav` 1.15 · `zipper_down.wav` 0.53 · `zipper_up.wav` 0.35

### Footsteps — 17 files, 7.6 s

`foley_creak_1.wav` 0.51 · `foley_footstep_carpet_1.wav` 0.49 · `foley_footstep_carpet_2.wav` 0.61 · `foley_footstep_carpet_3.wav` 0.55 · `foley_footstep_carpet_4.wav` 0.67 · `foley_footstep_concrete_1.wav` 0.29 ·
`foley_footstep_concrete_2.wav` 0.28 · `foley_footstep_concrete_3.wav` 0.24 · `foley_footstep_concrete_4.wav` 0.26 · `foley_footstep_gravel_1.wav` 0.48 · `foley_footstep_gravel_2.wav` 0.53 · `foley_footstep_gravel_3.wav` 0.34 ·
`foley_footstep_gravel_4.wav` 0.61 · `foley_footstep_vinyl_1.wav` 0.46 · `foley_footstep_vinyl_2.wav` 0.37 · `foley_footstep_vinyl_3.wav` 0.38 · `foley_footstep_vinyl_4.wav` 0.55

### Footsteps/digital — 16 files, 5.1 s

`digital_footstep_grass_1.wav` 0.32 · `digital_footstep_grass_2.wav` 0.30 · `digital_footstep_grass_3.wav` 0.31 · `digital_footstep_grass_4.wav` 0.35 · `digital_footstep_gravel_1.wav` 0.32 · `digital_footstep_gravel_2.wav` 0.30 ·
`digital_footstep_gravel_3.wav` 0.31 · `digital_footstep_gravel_4.wav` 0.35 · `digital_footstep_snow_1.wav` 0.32 · `digital_footstep_snow_2.wav` 0.30 · `digital_footstep_snow_3.wav` 0.31 · `digital_footstep_snow_4.wav` 0.35 ·
`digital_footstep_wood_1.wav` 0.32 · `digital_footstep_wood_2.wav` 0.30 · `digital_footstep_wood_3.wav` 0.31 · `digital_footstep_wood_4.wav` 0.35

### Human — 17 files, 10.9 s

`belch_1.wav` 0.42 · `belch_2.wav` 0.93 · `belch_3.wav` 0.33 · `cough_double.wav` 1.21 · `cough_short.wav` 0.91 · `man_0.wav` 0.55 ·
`man_1.wav` 0.41 · `man_10.wav` 0.41 · `man_2.wav` 0.37 · `man_3.wav` 0.48 · `man_4.wav` 0.58 · `man_5.wav` 0.51 ·
`man_6.wav` 0.66 · `man_7.wav` 0.49 · `man_8.wav` 0.37 · `man_9.wav` 0.51 · `whistle.wav` 1.81

### Items — 24 files, 18.2 s

`air_pump.wav` 0.52 · `book_close.wav` 0.19 · `book_open.wav` 0.72 · `broom_sweep_1.wav` 0.59 · `broom_sweep_2.wav` 0.74 · `coin_collect.wav` 1.40 ·
`coin_jingle_small.wav` 0.58 · `coins_gather_medium.wav` 0.88 · `coins_gather_quick.wav` 0.48 · `coins_gather_small.wav` 0.40 · `gem_collect.wav` 1.68 · `heart_collect.wav` 0.79 ·
`item_equip.wav` 0.30 · `jingle_bells_1.wav` 1.14 · `jingle_bells_2.wav` 0.79 · `keys_jingling.wav` 0.51 · `map_close.wav` 0.60 · `map_open.wav` 0.60 ·
`page_turn.wav` 0.91 · `pencil_eraser.wav` 0.84 · `pencil_scribble.wav` 2.36 · `shovel_dig.wav` 0.60 · `tennis_ball_bounce_1.wav` 0.31 · `tennis_ball_bounce_2.wav` 0.24

### Machines — 7 files, 9.4 s

`drill_whizz.wav` 2.00 · `hairdryer.wav` 2.18 · `hydraulic_down.wav` 0.94 · `hydraulic_up.wav` 1.13 · `industrial_door_close.wav` 0.81 · `industrial_door_open.wav` 0.93 ·
`razor_buzz.wav` 1.42

### Match Three — 20 files, 33.0 s

`match_synth_1.wav` 2.40 · `match_synth_10_MAX.wav` 2.34 · `match_synth_2.wav` 2.38 · `match_synth_3.wav` 2.35 · `match_synth_4.wav` 2.35 · `match_synth_5.wav` 2.27 ·
`match_synth_6.wav` 2.29 · `match_synth_7.wav` 2.27 · `match_synth_8.wav` 2.26 · `match_synth_9.wav` 2.24 · `match_xylophone_1.wav` 1.08 · `match_xylophone_10_MAX.wav` 1.07 ·
`match_xylophone_2.wav` 1.06 · `match_xylophone_3.wav` 1.07 · `match_xylophone_4.wav` 1.03 · `match_xylophone_5.wav` 1.01 · `match_xylophone_6.wav` 0.92 · `match_xylophone_7.wav` 0.84 ·
`match_xylophone_8.wav` 0.89 · `match_xylophone_9.wav` 0.84

### Materials — 33 files, 29.0 s

`aluminium_can_pick_up.wav` 0.44 · `aluminium_can_place.wav` 0.51 · `bamboo_drop.wav` 0.31 · `cardboard_box_close.wav` 1.17 · `cardboard_drop.wav` 0.95 · `cardboard_hit.wav` 0.69 ·
`cardboard_pick_up.wav` 1.03 · `cardboard_push.wav` 1.32 · `cardboard_tear.wav` 1.14 · `ceramic_jar_close.wav` 0.56 · `ceramic_jar_open.wav` 0.45 · `clothing_1.wav` 1.22 ·
`clothing_2.wav` 1.50 · `clothing_thud.wav` 0.66 · `concrete_scrape.wav` 0.86 · `cork_stabbed.wav` 0.34 · `glass_ping_big.wav` 1.17 · `glass_ping_small.wav` 0.67 ·
`metal_blunt_tap.wav` 0.42 · `metal_clang.wav` 0.59 · `paper_move.wav` 0.65 · `paper_scrunch.wav` 1.01 · `paper_sort.wav` 1.17 · `paper_tear_1.wav` 0.87 ·
`paper_tear_2.wav` 1.23 · `pottery_clang.wav` 0.56 · `stone_push_long.wav` 2.48 · `stone_push_medium.wav` 1.74 · `stone_push_short.wav` 0.93 · `wood_small_drop.wav` 0.53 ·
`wood_small_gather.wav` 0.84 · `wood_small_hollow.wav` 0.45 · `wood_small_pickup.wav` 0.56

### Musical Effects — 111 files, 223.8 s

110 files follow the pattern `<instrument>_<mood>.wav` (e.g. `8_bit_chime_positive.wav`), each cell = duration s / peak dBFS. Plus 1 standalone: `horror_sting.wav` (0.88 s, −17 dB).

| Instrument | chime_positive | chime_quick | positive_long | mystery | inn | level_start | level_complete | defeated | negative | negative_long | negative_quick |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `8_bit` | 0.31 / -17 | 0.38 / -17 | 1.21 / -17 | 1.21 / -17 | 2.95 / -17 | 2.08 / -17 | 3.09 / -14 | 3.08 / -17 | 0.83 / -23 | 0.83 / -23 | 0.38 / -17 |
| `brass` | 0.40 / -4 | 0.40 / -9 | 1.23 / -6 | 1.23 / -10 | 2.98 / -5 | 2.10 / -10 | 3.10 / -1 | 3.10 / -6 | 0.85 / -10 | 0.85 / -12 | 0.40 / -5 |
| `grand_piano` | 0.98 / -14 | 1.08 / -9 | 1.94 / -11 | 2.00 / -11 | 3.74 / -12 | 2.88 / -11 | 3.78 / -10 | 3.89 / -10 | 1.52 / -13 | 1.64 / -11 | 1.11 / -13 |
| `harpsichord` | 1.14 / -13 | 1.07 / -13 | 1.90 / -12 | 1.50 / -12 | 3.62 / -12 | 2.62 / -13 | 3.70 / -8 | 3.00 / -11 | 1.45 / -14 | 1.55 / -11 | 1.15 / -10 |
| `music_box` | 1.65 / -14 | 1.57 / -15 | 2.40 / -10 | 2.00 / -12 | 4.12 / -13 | 3.12 / -9 | 4.20 / -10 | 3.50 / -10 | 1.95 / -13 | 2.05 / -7 | 1.65 / -14 |
| `sitar` | 1.34 / -18 | 1.26 / -20 | 2.35 / -13 | 2.00 / -16 | 4.12 / -18 | 3.12 / -16 | 3.90 / -14 | 3.50 / -14 | 1.66 / -18 | 2.05 / -13 | 1.48 / -16 |
| `steel_drums` | 1.15 / -14 | 1.07 / -13 | 1.90 / -10 | 1.50 / -10 | 3.62 / -14 | 2.62 / -9 | 3.70 / -12 | 3.00 / -10 | 1.45 / -15 | 1.55 / -8 | 1.15 / -12 |
| `synth_bass` | 0.50 / -13 | 0.50 / -16 | 1.33 / -13 | 1.32 / -12 | 3.07 / -16 | 2.20 / -14 | 3.20 / -9 | 3.20 / -15 | 0.95 / -18 | 0.95 / -15 | 0.50 / -15 |
| `vibraphone` | 1.37 / -13 | 1.29 / -16 | 2.30 / -9 | 1.72 / -9 | 3.87 / -12 | 3.02 / -10 | 3.96 / -12 | 3.27 / -7 | 1.67 / -15 | 1.86 / -3 | 1.50 / -15 |
| `xylophone` | 1.04 / -12 | 1.03 / -12 | 1.64 / -14 | 1.45 / -12 | 3.68 / -16 | 2.66 / -13 | 3.40 / -12 | 2.94 / -11 | 1.34 / -18 | 1.25 / -14 | 1.09 / -15 |

Moods (columns): `chime_positive` (short positive cue), `chime_quick`, `positive_long`, `mystery`, `inn` (shop/rest), `level_start`, `level_complete`, `defeated`, `negative`, `negative_long`, `negative_quick`. Every instrument has all 11; nothing is missing.

### Other — 20 files, 38.4 s

`applause.wav` 11.78 · `controller_button_press.wav` 1.11 · `controller_button_press_2.wav` 1.38 · `drink_slurp.wav` 1.02 · `elastic_twang.wav` 0.27 · `finger_click.wav` 0.53 ·
`ghost_long.wav` 4.16 · `itching.wav` 1.31 · `keyboard_typing.wav` 3.62 · `light_match.wav` 1.28 · `munching_food.wav` 1.15 · `paste.wav` 0.82 ·
`record_scratch.wav` 0.31 · `slide_and_click.wav` 0.81 · `snap.wav` 0.26 · `subtle_knock.wav` 0.37 · `white_noise_long.wav` 6.03 · `white_noise_short.wav` 1.09 ·
`whoosh_1.wav` 0.33 · `whoosh_2.wav` 0.77

### Retro — 25 files, 14.1 s

`coin.wav` 0.33 · `coin_2.wav` 0.33 · `coin_3.wav` 0.51 · `coin_4.wav` 0.48 · `explosion_large.wav` 1.33 · `explosion_medium.wav` 1.21 ·
`explosion_quick.wav` 0.65 · `explosion_small.wav` 0.70 · `fall_quick.wav` 0.43 · `ghost.wav` 0.66 · `grow_big.wav` 1.07 · `hurt.wav` 0.21 ·
`jump.wav` 0.56 · `jump_short.wav` 0.33 · `jump_square.wav` 0.62 · `lose.wav` 1.06 · `menu_blip.wav` 0.10 · `power_down.wav` 0.52 ·
`power_down_2.wav` 0.34 · `power_up.wav` 0.64 · `power_up_2.wav` 0.73 · `punch.wav` 0.16 · `throw.wav` 0.35 · `undesired_effect.wav` 0.48 ·
`wobble.wav` 0.28

### UI — 30 files, 30.9 s

`cancel.wav` 0.15 · `click_double_off.wav` 0.37 · `click_double_off_2.wav` 0.62 · `click_double_on.wav` 0.30 · `click_double_on_2.wav` 0.53 · `pop_1.wav` 0.22 ·
`pop_2.wav` 0.19 · `pop_3.wav` 0.23 · `pop_4.wav` 0.29 · `sci_fi_cancel.wav` 1.56 · `sci_fi_confirm.wav` 1.50 · `sci_fi_deselect.wav` 1.62 ·
`sci_fi_disallow.wav` 1.50 · `sci_fi_error.wav` 1.62 · `sci_fi_hover.wav` 0.76 · `sci_fi_hover_high.wav` 0.57 · `sci_fi_select.wav` 1.56 · `sci_fi_select_big.wav` 1.68 ·
`select_1.wav` 0.13 · `select_2.wav` 0.18 · `select_3.wav` 0.18 · `select_4.wav` 0.18 · `synth_cancel.wav` 2.42 · `synth_confirmation.wav` 2.53 ·
`synth_error.wav` 2.14 · `synth_process_complete.wav` 2.26 · `synth_shut_down.wav` 2.58 · `synth_warning.wav` 2.11 · `toggle_off.wav` 0.43 · `toggle_on.wav` 0.48

### Weapons — 15 files, 9.3 s

`harsh_thud.wav` 0.51 · `shot_muffled.wav` 0.56 · `sword_clash.wav` 0.35 · `sword_clash_2.wav` 0.27 · `sword_drop.wav` 0.96 · `sword_light.wav` 0.36 ·
`sword_sharpen.wav` 0.56 · `sword_slice.wav` 0.77 · `sword_unsheath.wav` 0.71 · `weapon_drop.wav` 0.78 · `weapon_equip.wav` 0.80 · `weapon_equip_short.wav` 0.29 ·
`weapon_pick_up.wav` 0.91 · `weapon_unequip.wav` 0.66 · `weapon_upgrade.wav` 0.79

---

## 3. Game SFX allocation — required catalog tags

Legend: **WAV** = ship the listed file(s); **WAV + SYNTH** = WAV is the primary sample but a synth layer is required to sell it; **SYNTH** = nothing in the pack fits, AudioMixer must generate it (`audio.<tag> = null`). Pitches are `AudioStreamPlayer3D.pitch_scale` multipliers. Peak dBFS = measured source level.

| Tag | Primary WAV (folder → `file.wav`) | Dur / peak | Layering, pitch, loop advice | Verdict |
| :--- | :--- | :--- | :--- | :--- |
| `repulsor` | `Weapons\shot_muffled.wav` → `repulsor.wav` | 0.56 s / 0 dB | Palm bolt: `pitch_scale` 1.25–1.5 (+4…+7 st), random ±6 % per shot, −4 dB. Layer `repulsor_charge.wav` (`Retro\power_up.wav`, 0.64 s, 4.8 kHz ZCR) at −8 dB, pitch 1.2, delayed 15 ms for the rising "pew" tail, and `air_burst.wav` at −10 dB for the air crack. At high fire-rate cut the tail at 0.35 s (`max_polyphony = 2` per hero). | **WAV** |
| `missile` | `Other\whoosh_2.wav` → `missile_whoosh.wav` | 0.77 s / −5 dB | Micro-missile launch: pitch 0.9–1.15 random, +4 dB; layer `air_burst.wav` (−4 dB) at t = 0 as the igniter pop. Impact: `explosion_small.wav` (pitch 1.1–1.25) or `explosion_medium.wav` (pitch 1.25), −4 dB. | **WAV** |
| `unibeam` | `Machines\drill_whizz.wav` → `unibeam_whine.wav` **+** `Machines\hairdryer.wav` → `unibeam_hiss.wav` | 2.00 s / 0 dB; 2.18 s / 0 dB | No loop in pack. **Sustained loop:** two `AudioStreamPlayer3D`s with duplicated `AudioStreamWAV`s set to `loop_mode = LOOP_FORWARD` — hiss layer at pitch 0.80–0.88 (low-pass ≈ 3 kHz, −4 dB) is the body; whine layer at pitch 0.55–0.70 (−6 dB) is the turbine. Because both files fade in/out, either overlap-retrigger every ~1.85 s or set `loop_begin/loop_end` to the steady middle (e.g. 0.2–1.8 s) and crossfade 0.15 s. **Wind-up** `power_up_2.wav` (0.73 s), **wind-down** `power_down_2.wav` (0.34 s); raise hiss pitch 0.85→1.05 as the beam ramps. | **WAV loop (crossfaded) + optional SYNTH sub hum** |
| `slam` | `Retro\explosion_medium.wav` → `explosion_medium.wav` **+** `Weapons\harsh_thud.wav` → `harsh_thud.wav` (+ `Combat and Gore\crunch.wav`) | 1.21 s / −2 dB; 0.51 s / 0 dB; 1.08 s / 0 dB | Layer: `explosion_medium` at 0 dB pitch 0.92, `harsh_thud` at −3 dB pitch 0.85 (body punch), `crunch` at −6 dB only when gore targets are inside the radius. Heavier variant: `explosion_large` pitch 0.9. Duck the music bus −3 dB for 0.15 s. | **WAV** |
| `sonic_boom` | `Retro\explosion_large.wav` → `explosion_large.wav` | 1.33 s / −3 dB | Low-pass ≈ 700 Hz (2-pole), pitch 0.75–0.82, +3 dB post-LP; pre-roll `missile_whoosh.wav` reversed, 0.5 s, −6 dB. **Add SYNTH sine drop 90 → 35 Hz under it** — the pack has no real sub. | **WAV + SYNTH sub** |
| `gore_splat` | `Combat and Gore\squelching_1.wav` → `squelching_1.wav` (+ `squelching_2..4.wav`, `splat_quick.wav`, `splat_double_quick.wav`, `crunch.wav`) | 0.46–0.87 s / 0 dB | Random bank of 6 (all 0 dBFS → play at −6 … −10 dB), pitch 0.9–1.15; heavy kills add `crunch.wav` −4 dB. Keep `squelching_1` as the catalog default. | **WAV** |
| `wall_splat` | `Combat and Gore\crunch_splat_2.wav` → `crunch_splat_2.wav` **+** `Combat and Gore\bone_snap.wav` → `bone_snap.wav` | 0.60 s / 0 dB; 0.93 s / 0 dB | Pitch 0.95, −3 dB; `bone_snap.wav` at −4 dB, 20 ms later, pitch 1.0–1.1. Optional `harsh_thud` pitch 0.8 for body-on-rock. In-pack (uncopied) alts: `crunch_splat.wav` (0.76 s), `slap.wav`. | **WAV** |
| `build_snap` | `Machines\hydraulic_up.wav` → `hydraulic_up.wav` (+ `Materials\metal_clang.wav`) | 1.13 s / −5 dB | Snap-into-place: `hydraulic_up` at +4 dB, pitch 1.0–1.12 random; `metal_clang.wav` at −7 dB, 80 ms in. (`Other\snap.wav` 0.26 s, 0 dBFS is an in-pack transient alternative, not copied.) Place/destroy recipes in §3.2. | **WAV** |
| `alarm_klaxon` | `UI\synth_warning.wav` → `ui_synth_warning.wav` | 2.11 s / **−21 dB** | Nearest WAV is a very quiet synth warning sweep (40 kHz ZCR = bright). **Boost +18 … +20 dB**; use at pitch 1.0–1.2 as the alert stinger on state change. It is not a repeating klaxon → **the looping klaxon itself is SYNTH** (two-tone saw, §6). | **SYNTH loop + WAV stinger** |
| `boss_roar` | — | — | **SYNTH only.** Nothing in the pack is a creature voice. Optional WAV underlay: `explosion_large.wav` pitch 0.5, −6 dB, 1.3 s. `audio.boss_roar = null`. | **SYNTH** |
| `stem_calm` | — | — | **SYNTH** — adaptive music layer 1 (pad). `audio.stem_calm = null`. | **SYNTH** |
| `stem_combat` | — | — | **SYNTH** — adaptive music layer 2 (percussion + brass). `audio.stem_combat = null`. | **SYNTH** |
| `stem_cataclysm` | — | — | **SYNTH** — adaptive music layers 3+4 (supersonic wind shear, klaxon/heartbeat/choir). `audio.stem_cataclysm = null`. | **SYNTH** |

### 3.1 Additional useful SFX

| Need | Catalog key | File(s) (folder → destination) | Dur / peak | Advice (gain, pitch, layers, SYNTH fallback) |
| :--- | :--- | :--- | :--- | :--- |
| UI hover | `ui_hover` | `UI\sci_fi_hover.wav` → `ui_sci_fi_hover.wav` | 0.76 s / −12 dB | +10 dB, play low (−16…−12 dB), pitch 1.0–1.05; in-pack alts `select_1..4.wav` (0.13–0.18 s but **−23 dB**, need +20 dB). |
| UI click | `ui_click` | `UI\click_double_on.wav` → `ui_click_double_on.wav` | 0.30 s / 0 dB | −8 dB, pitch 1.0–1.1. In-pack alts `click_double_on_2`, `pop_1..4`, `toggle_on/off`. |
| UI confirm | `ui_confirm` | `UI\sci_fi_confirm.wav` → `ui_sci_fi_confirm.wav` | 1.50 s / −9 dB | +8 dB; snappier alternative `Items\item_equip.wav` (0.30 s, 0 dBFS). |
| UI cancel | `ui_cancel` | `UI\sci_fi_cancel.wav` → `ui_sci_fi_cancel.wav` | 1.56 s / −12 dB | +10 dB. In-pack error/deny: `UI\synth_error.wav` (2.14 s, −17 dB → +16 dB). |
| JARVIS toast chime | `jarvis_chime` | `UI\synth_confirmation.wav` → `ui_synth_confirmation.wav` | 2.53 s / −12 dB | +10 dB, pitch 1.08–1.15, duck under voice. Softer in-pack alt: `Musical Effects\vibraphone_chime_positive.wav` (1.37 s, −13 dB) or `steel_drums_chime_positive.wav` (1.15 s, −14 dB). |
| Badge / achievement unlock | `badge_unlock` | `Musical Effects\brass_level_complete.wav` → `brass_level_complete.wav` | 3.10 s / −1 dB | Play as-is (0 dB). In-pack alts: `steel_drums_level_complete.wav` (3.70 s, −12 dB), `xylophone_chime_positive.wav` (1.04 s, −12 dB), `8_bit_level_complete.wav` (3.09 s, −14 dB). |
| Aether pickup | `aether_pickup` | `Items\gem_collect.wav` → `gem_collect.wav` | 1.68 s / −13 dB | +12 dB, pitch 1.0 → 1.3 rising with pickup combo. In-pack small variants: `coin_jingle_small.wav` (0.58 s, 0 dBFS), `coins_gather_small.wav` (0.39 s, 0 dBFS), `coins_gather_medium.wav` (0.88 s). |
| Aether spend | `aether_spend` | `Items\coins_gather_quick.wav` → `coins_gather_quick.wav` | 0.48 s / 0 dB | −6 dB, pitch 0.95–1.05. In-pack alt `coin_collect.wav` (1.40 s, −12 dB → +10 dB). |
| Jump | `jump` | `Retro\jump.wav` → `retro_jump.wav` | 0.56 s / −2 dB | Pitch 1.0–1.1. For thruster hop use `jet_boost` (`whoosh_1`) + `air_burst` instead of the 8-bit jump. In-pack alts `jump_short`, `jump_square`. |
| Jet boost | `jet_boost` | `Other\whoosh_1.wav` → `whoosh_1.wav` | 0.33 s / 0 dB | Pitch 1.1–1.3, −2 dB, layer `air_burst.wav` +2 dB. **Sustained flight has no loop** → SYNTH filtered-noise jet bed (§6), pitch/volume driven by thrust. |
| Air brake | `air_brake` | `Environment\air_burst.wav` → `air_burst.wav` | 0.30 s / −6 dB | +6 dB, pitch 0.65–0.80 (reverse the buffer for a boost-start chirp). |
| Missile lock beep | `missile_lock` | `Retro\menu_blip.wav` → `menu_blip.wav` | 0.10 s / −8 dB | Pitch 1.6–1.9, retrigger at 8–12 Hz while lock builds (final lock = continuous tone, SYNTH square). In-pack alt `UI\select_4.wav` (0.18 s, −23 dB). |
| Shield parry | `shield_parry` | `Weapons\sword_clash.wav` → `sword_clash.wav` | 0.35 s / 0 dB | −4 dB, pitch 1.0–1.2; shimmer layer `power_up_2.wav` pitch 1.4 at −10 dB. In-pack alts `sword_clash_2.wav` (0.27 s), `Materials\metal_clang.wav`, `Materials\glass_ping_big.wav` (1.17 s). |
| Harpoon fire | `harpoon_fire` | `Other\elastic_twang.wav` → `elastic_twang.wav` | 0.27 s / 0 dB | Pitch 0.75–0.9, + `whoosh_1.wav` −4 dB; optional `shot_muffled.wav` pitch 0.8 −6 dB as the launcher thump. |
| Harpoon hit | `harpoon_hit` | `Materials\cork_stabbed.wav` → `cork_stabbed.wav` | 0.34 s / 0 dB | −3 dB, pitch 0.9, + `harsh_thud.wav` pitch 0.9 −3 dB; on cable taut/reel add `elastic_twang.wav` pitch 1.3 −10 dB. |
| Stun / stasis | `stun` (+ `stun_hum` SYNTH) | `Retro\wobble.wav` → `wobble.wav` | 0.28 s / −2 dB | Stun hit: `wobble` pitch 0.7–0.85 + `power_down_2.wav` −4 dB. Held **stasis field loop is SYNTH** (slow detuned warble, §6); in-pack bed option `Match Three\match_synth_1..10.wav` (2.26–2.40 s soft synth tones, −11…−16 dB → +14 dB, looped with crossfade). |
| Icing / freeze | `freeze` | `Environment\ice_in_water.wav` → `ice_in_water.wav` | 0.49 s / 0 dB | Pitch 0.9–1.1; crystalline ping layer `Materials\glass_ping_small.wav` (0.67 s, −1 dB, in-pack) or `bone_snap.wav` pitch 1.4; shatter `Materials\glass_ping_big.wav` (1.17 s, 0 dBFS). |
| Heal / repair | `heal`, `repair` | `Items\heart_collect.wav` → `heart_collect.wav`; `Retro\power_up_2.wav` → `power_up_2.wav` | 0.79 s / −15 dB; 0.73 s / −2 dB | Heal: +14 dB, pitch 1.0–1.15. Repair: `power_up_2` pitch 0.95–1.1 (+ optional SYNTH ratchet ticks); in-pack alt `Weapons\weapon_upgrade.wav` (0.79 s, 0 dBFS, mechanical). |
| Build place | `build_place` | `Machines\hydraulic_down.wav` → `hydraulic_down.wav` | 0.94 s / −10 dB | +8 dB, pitch 0.9–1.0, `metal_clang.wav` −8 dB at 0.3 s. |
| Build destroy | `build_destroy` | `Retro\explosion_small.wav` → `explosion_small.wav` | 0.70 s / −2 dB | Pitch 0.9, + `metal_clang.wav` −3 dB; in-pack rubble `Materials\concrete_scrape.wav` (0.86 s, −3 dB), `stone_push_short.wav` (0.93 s, −4 dB). |
| Sky-drop pod impact | `pod_incoming`, `pod_impact` | `Retro\fall_quick.wav` → `fall_quick.wav`; `explosion_large.wav` + `harsh_thud.wav` + `metal_clang.wav` | 0.43 s / −2 dB; 1.33 s / −3 dB | Incoming: `fall_quick` pitch 0.7, started 1.0–0.4 s before impact with rising gain. Impact: `explosion_large` pitch 0.85, `harsh_thud` pitch 0.75, `metal_clang` pitch 0.7 −4 dB (pod clang). |
| Orbital barrage flare + impact | `orbital_flare`, `orbital_impact` | `Retro\grow_big.wav` → `grow_big.wav`; `Environment\fire_lighting.wav` → `fire_lighting.wav`; `explosion_large.wav` / `explosion_medium.wav` | 1.07 s / −2 dB; 0.65 s / 0 dB | Flare: `grow_big` pitch 1.0–1.2 (rising charge) + `fire_lighting` (ignition crack). Impacts: alternate `explosion_large` (pitch 0.9) / `explosion_medium` (pitch 1.0) spaced 0.12–0.2 s, duck music. |
| Meteor whoosh / impact | `meteor_streak`, `meteor_impact` | `fall_quick.wav`; `explosion_medium.wav` (small: `explosion_small.wav`) | 0.43 s; 1.21 s | Streak: `fall_quick` pitch 0.8–1.0 with gain ramp + optional SYNTH descending noise sweep. Impact: `explosion_medium` pitch 1.15 (+ sub SYNTH drop for the big ones). |
| Shock fence zap | `shock_fence` | — (transients only: `air_burst.wav` pitch 1.3, `elastic_twang.wav` pitch 1.9) | — | **SYNTH**: 100 Hz gated noise buzz + 6–9 kHz arc crackle, 0.12–0.25 s per tick; loop while the fence is energised. No electric sound exists in the pack. |
| Player hurt | `player_hurt` | `Retro\hurt.wav` → `retro_hurt.wav` (+ optional `Human\man_*.wav`) | 0.21 s / −2 dB | Pitch 0.9, −2 dB, + `metal_clang.wav` −10 dB for armor; in-pack voice grunt `Human\man_0..10.wav` (0.37–0.66 s, 0 dBFS) at −6 dB, pitch 0.9–1.05. |
| Friendly-fire bonk | `friendly_bonk` | `Retro\punch.wav` → `retro_punch.wav` | 0.16 s / −2 dB | Pitch 0.9–1.1, −4 dB. In-pack alts `Combat and Gore\punch_2.wav` (0.18 s), `Combat and Gore\punch.wav` (0.56 s), `kick.wav`. |
| Ragdoll thud | `ragdoll_thud` | `Materials\clothing_thud.wav` → `clothing_thud.wav` | 0.66 s / 0 dB | −4 dB, pitch 0.85, + `harsh_thud.wav` pitch 0.9 −4 dB at 0 ms. In-pack `Combat and Gore\slap.wav` (0.69 s). |
| Footsteps on ground | `footstep_concrete`, `footstep_gravel` | `Footsteps\foley_footstep_concrete_1..2.wav` → `footstep_concrete_1..2.wav`; `Footsteps\foley_footstep_gravel_1..2.wav` → `footstep_gravel_1..2.wav` | 0.29/0.28 s (−10/−2 dB); 0.48/0.53 s (−10/−11 dB) | Trim all to about −6 dB peak; random pitch 0.94–1.06, alternate variants. Concrete = compound, basalt, crystal. Gravel = Ash Rift / rubble. **In-pack uncopied biome sets:** `foley_footstep_gravel_3..4`, `foley_footstep_carpet_1..4` (interiors), `foley_footstep_vinyl_1..4`, and mono synth-y `Footsteps\digital\digital_footstep_{grass,snow,gravel,wood}_1..4.wav` (0.30–0.35 s, −5…−10 dB) — pick 2 per biome if you want four distinct surfaces. |
| Ambient wind loop | `ambient_wind` | `Environment\ambient_wind.wav` → `ambient_wind.wav` | 8.61 s / −11 dB | **Not seamless** (see §1.3): +8 dB, loop with 0.4–0.5 s crossfade (two players 4.3 s apart or trimmed middle window); low-pass 1.2 kHz and −6 dB for caves / indoor compound. |
| Water / steam loop | `water_steam_loop` | `Environment\water_boiling_loop.wav` → `water_boiling_loop.wav` | 10.01 s / 0 dB | **Loops directly**; −8 dB, pitch 0.80–0.95, low-pass ≈ 5 kHz for steam vents. In-pack extras: `water_babbling_loop.wav` (4.02 s, −2 dB, crossfade 40 ms), `water_dripping.wav` (17.14 s), `gurgling.wav` (2.16 s). |
| Embers / fire crackle | `embers_ignite` (+ `embers_loop` SYNTH) | `Environment\fire_lighting.wav` → `fire_lighting.wav` | 0.65 s / 0 dB | Ignition one-shot: pitch 0.9–1.0, −3 dB (also the orbital flare igniter and napalm ignite). **Crackle bed is SYNTH** (§6). In-pack `Other\light_match.wav` (1.28 s, 0 dBFS) for a match-strike accent. |
| Boss footsteps / hit | `boss_step`, `boss_hit` | `harsh_thud.wav` + `explosion_small.wav`; `explosion_medium.wav` + `metal_clang.wav` | 0.51 + 0.70 s; 1.21 + 0.59 s | Step: `harsh_thud` pitch 0.55–0.65 + `explosion_small` pitch 0.55 at −6 dB (+ SYNTH 45 Hz thump). Hit: `explosion_medium` pitch 0.80 + `metal_clang` pitch 0.60 at −6 dB. Scale down slightly for arena distance; no unique monster sounds exist. |
| Countdown alarm | `countdown_tick` | `Environment\clock_tick_only.wav` → `clock_tick.wav` | 0.94 s / −2 dB | One tick per second for the last 10 s (pitch 1.0, −4 dB); in-pack partner `clock_tock_only.wav` (0.98 s, 0 dBFS) on even seconds, `clock_ticking.wav` (4.00 s) as a bed. Last 3 s: SYNTH 880 Hz beeps (§6). |
| Black-box hit-stop bass | `hitstop_bass` | — (WAV transient: `harsh_thud.wav` pitch 0.5, −3 dB) | — | **SYNTH**: 55 → 35 Hz sine drop over 0.25 s, hard-clipped, with a 5 ms noise click; bypass reverb. The pack has no sub-bass one-shot. |

### 3.2 Layer recipes (copy-paste for the AudioMixer)

| Event | Recipe (all files already in the copy list) |
| :--- | :--- |
| Repulsor single shot | `repulsor.wav` p=1.35 ±6 % @ −4 dB + `repulsor_charge.wav` p=1.2 @ −8 dB (15 ms delay) + `air_burst.wav` p=1.1 @ −10 dB |
| Repulsor overcharge shot | `repulsor.wav` p=1.1 @ −1 dB + `repulsor_charge.wav` p=0.95 @ −3 dB + `power_up_2.wav` p=1.2 @ −8 dB |
| Micro-missile launch | `missile_whoosh.wav` p=1.0 ±15 % @ +4 dB + `air_burst.wav` p=1.0 @ −4 dB |
| Unibeam sustain | `unibeam_hiss.wav` looped p=0.85 @ −4 dB (LP 3 kHz) + `unibeam_whine.wav` looped p=0.62 @ −6 dB; wind-up `power_up_2.wav`, wind-down `power_down_2.wav` |
| Ground slam | `explosion_medium.wav` p=0.92 @ 0 dB + `harsh_thud.wav` p=0.85 @ −3 dB + `crunch.wav` @ −6 dB + SYNTH sub drop |
| Sonic boom | `missile_whoosh.wav` reversed 0.5 s @ −6 dB + `explosion_large.wav` p=0.78 @ +3 dB (LP 700 Hz) + SYNTH 90→35 Hz |
| Gore burst | random of `squelching_1..4.wav`, `splat_quick.wav`, `splat_double_quick.wav` @ −6…−10 dB p=0.9–1.15 (+ `crunch.wav` @ −4 dB on kill) |
| Wall splat | `crunch_splat_2.wav` p=0.95 @ −3 dB + `bone_snap.wav` p=1.05 @ −4 dB (20 ms later) |
| Build snap | `hydraulic_up.wav` p=1.06 @ +4 dB + `metal_clang.wav` @ −7 dB (80 ms later) |
| Build destroy | `explosion_small.wav` p=0.9 @ −2 dB + `metal_clang.wav` p=0.85 @ −3 dB |
| Pod impact | `explosion_large.wav` p=0.85 @ 0 dB + `harsh_thud.wav` p=0.75 @ −2 dB + `metal_clang.wav` p=0.7 @ −4 dB |
| Orbital flare | `grow_big.wav` p=1.1 @ −3 dB + `fire_lighting.wav` @ −2 dB (0.25 s into the ramp) |
| Player hurt | `retro_hurt.wav` p=0.9 @ −2 dB + `metal_clang.wav` p=1.1 @ −10 dB |
| Stun hit | `wobble.wav` p=0.78 @ −2 dB + `power_down_2.wav` @ −4 dB |
| Freeze / icing | `ice_in_water.wav` p=1.0 @ −2 dB + `bone_snap.wav` p=1.4 @ −8 dB |
| Shield parry | `sword_clash.wav` p=1.1 @ −4 dB + `power_up_2.wav` p=1.4 @ −10 dB |
| Harpoon fire / hit | `elastic_twang.wav` p=0.8 @ 0 dB + `whoosh_1.wav` p=1.1 @ −4 dB / `cork_stabbed.wav` p=0.9 @ −3 dB + `harsh_thud.wav` p=0.9 @ −3 dB |
| Boss step / hit | `harsh_thud.wav` p=0.6 @ 0 dB + `explosion_small.wav` p=0.55 @ −6 dB / `explosion_medium.wav` p=0.8 @ 0 dB + `metal_clang.wav` p=0.6 @ −6 dB |
| Badge unlock | `brass_level_complete.wav` @ 0 dB (no layers) |

---

## 4. Recommended `audio` block for the AssetResolver catalog

Copy into the catalog JSON (keys = catalog tags; values = `res://` paths of the files in §5, or `null` where AudioMixer synthesizes). Every non-null path exists in the §5 copy list; `null` keys are the SYNTH entries.

```json
{
  "audio": {
    "repulsor": "res://assets/packs/audio/repulsor.wav",
    "repulsor_charge": "res://assets/packs/audio/repulsor_charge.wav",
    "missile": "res://assets/packs/audio/missile_whoosh.wav",
    "unibeam": "res://assets/packs/audio/unibeam_whine.wav",
    "unibeam_hiss": "res://assets/packs/audio/unibeam_hiss.wav",
    "slam": "res://assets/packs/audio/explosion_medium.wav",
    "sonic_boom": "res://assets/packs/audio/explosion_large.wav",
    "gore_splat": "res://assets/packs/audio/squelching_1.wav",
    "wall_splat": "res://assets/packs/audio/crunch_splat_2.wav",
    "build_snap": "res://assets/packs/audio/hydraulic_up.wav",
    "alarm_klaxon": "res://assets/packs/audio/ui_synth_warning.wav",
    "boss_roar": null,
    "stem_calm": null,
    "stem_combat": null,
    "stem_cataclysm": null,

    "ui_hover": "res://assets/packs/audio/ui_sci_fi_hover.wav",
    "ui_click": "res://assets/packs/audio/ui_click_double_on.wav",
    "ui_confirm": "res://assets/packs/audio/ui_sci_fi_confirm.wav",
    "ui_cancel": "res://assets/packs/audio/ui_sci_fi_cancel.wav",
    "jarvis_chime": "res://assets/packs/audio/ui_synth_confirmation.wav",
    "badge_unlock": "res://assets/packs/audio/brass_level_complete.wav",
    "aether_pickup": "res://assets/packs/audio/gem_collect.wav",
    "aether_spend": "res://assets/packs/audio/coins_gather_quick.wav",
    "jump": "res://assets/packs/audio/retro_jump.wav",
    "jet_boost": "res://assets/packs/audio/whoosh_1.wav",
    "air_brake": "res://assets/packs/audio/air_burst.wav",
    "missile_lock": "res://assets/packs/audio/menu_blip.wav",
    "shield_parry": "res://assets/packs/audio/sword_clash.wav",
    "harpoon_fire": "res://assets/packs/audio/elastic_twang.wav",
    "harpoon_hit": "res://assets/packs/audio/cork_stabbed.wav",
    "stun": "res://assets/packs/audio/wobble.wav",
    "freeze": "res://assets/packs/audio/ice_in_water.wav",
    "heal": "res://assets/packs/audio/heart_collect.wav",
    "repair": "res://assets/packs/audio/power_up_2.wav",
    "build_place": "res://assets/packs/audio/hydraulic_down.wav",
    "build_destroy": "res://assets/packs/audio/explosion_small.wav",
    "pod_incoming": "res://assets/packs/audio/fall_quick.wav",
    "pod_impact": "res://assets/packs/audio/explosion_large.wav",
    "orbital_flare": "res://assets/packs/audio/grow_big.wav",
    "orbital_impact": "res://assets/packs/audio/explosion_large.wav",
    "meteor_streak": "res://assets/packs/audio/fall_quick.wav",
    "meteor_impact": "res://assets/packs/audio/explosion_medium.wav",
    "shock_fence": null,
    "player_hurt": "res://assets/packs/audio/retro_hurt.wav",
    "friendly_bonk": "res://assets/packs/audio/retro_punch.wav",
    "ragdoll_thud": "res://assets/packs/audio/clothing_thud.wav",
    "footstep_concrete": "res://assets/packs/audio/footstep_concrete_1.wav",
    "footstep_gravel": "res://assets/packs/audio/footstep_gravel_1.wav",
    "ambient_wind": "res://assets/packs/audio/ambient_wind.wav",
    "water_steam_loop": "res://assets/packs/audio/water_boiling_loop.wav",
    "embers_ignite": "res://assets/packs/audio/fire_lighting.wav",
    "embers_loop": null,
    "countdown_tick": "res://assets/packs/audio/clock_tick.wav",
    "hitstop_bass": null,
    "boss_step": "res://assets/packs/audio/harsh_thud.wav",
    "boss_hit": "res://assets/packs/audio/explosion_medium.wav"
  }
}
```

Notes for the resolver:
- **56 keys**: the 13 required tags + 43 extra. **7 are `null` (SYNTH-only):** `boss_roar`, `stem_calm`, `stem_combat`, `stem_cataclysm`, `shock_fence`, `embers_loop`, `hitstop_bass`. Two more (`alarm_klaxon`, `sonic_boom`) point at a WAV **and** need a synth layer for full effect.
- Files in the copy list that are **not** a tag value (variant/layer bank, load by path or by `DirAccess` scan of `packs/audio/`): `crunch.wav`, `splat_quick.wav`, `splat_double_quick.wav`, `squelching_2.wav`, `squelching_3.wav`, `squelching_4.wav`, `bone_snap.wav`, `metal_clang.wav`, `power_down_2.wav`, `footstep_concrete_2.wav`, `footstep_gravel_2.wav` (11 files; every one is used by a recipe in §3.2). (`power_up_2.wav` is `repair`; `explosion_medium.wav` is `slam`, `boss_hit`, `meteor_impact`; `explosion_large.wav` is `sonic_boom`, `pod_impact`, `orbital_impact`; `harsh_thud.wav` is `boss_step`; `fall_quick.wav` is `pod_incoming`, `meteor_streak`; `air_burst.wav` is `air_brake`.)
- `packs/audio/` should also get the pack's terms note if you redistribute (the pack folder ships no license file — see `ASSET_AUDIT.md`; it is a third-party download, ship only inside the game).

---

## 5. Copy list — 55 source WAVs → `aether/assets/packs/audio/`

Exact list: **55 files, 62.1 s of audio, 9.80 MiB (10,277,312 bytes)**. Source paths are relative to `SRC\Sound\400 Sounds Pack\`; destination paths are relative to `aether\assets\packs\audio\`. Copy with a literal path (folder names contain spaces); never write into `SRC`.

| # | Source under `SRC\Sound\400 Sounds Pack\` | → Destination in `aether/assets/packs/audio/` | Dur (s) | Bytes | Peak dBFS | Role |
|---:|---|---|---:|---:|---:|---|
| 1 | `Weapons/shot_muffled.wav` | `repulsor.wav` | 0.56 | 98,860 | 0 | tag primary: repulsor (+ missile/harpoon transient layer) |
| 2 | `Retro/power_up.wav` | `repulsor_charge.wav` | 0.64 | 56,344 | -2 | tag: repulsor_charge (alt/charged shot, layer on repulsor) |
| 3 | `Other/whoosh_2.wav` | `missile_whoosh.wav` | 0.77 | 135,212 | -5 | tag primary: missile |
| 4 | `Environment/air_burst.wav` | `air_burst.wav` | 0.30 | 53,292 | -6 | tag: air_brake; layer: missile ignite, jet hop, harpoon fire, shock-fence transient |
| 5 | `Machines/drill_whizz.wav` | `unibeam_whine.wav` | 2.00 | 352,336 | 0 | tag primary: unibeam (whine layer) |
| 6 | `Machines/hairdryer.wav` | `unibeam_hiss.wav` | 2.18 | 384,044 | 0 | tag: unibeam_hiss (sustained noise layer for unibeam) |
| 7 | `Retro/power_up_2.wav` | `power_up_2.wav` | 0.73 | 64,716 | -2 | tag: repair; layer: unibeam wind-up, shield recharge, parry shimmer |
| 8 | `Retro/power_down_2.wav` | `power_down_2.wav` | 0.34 | 29,738 | -2 | layer: unibeam/overcharge wind-down, stun tail |
| 9 | `Retro/explosion_medium.wav` | `explosion_medium.wav` | 1.21 | 106,990 | -2 | tag primary: slam (also boss_hit, pod_impact, meteor_impact) |
| 10 | `Weapons/harsh_thud.wav` | `harsh_thud.wav` | 0.51 | 89,644 | 0 | tag: boss_step; layer: slam body, hit-stop transient, ragdoll, harpoon hit |
| 11 | `Combat and Gore/crunch.wav` | `crunch.wav` | 1.08 | 190,508 | 0 | layer: slam gore crunch, heavy gore burst |
| 12 | `Retro/explosion_large.wav` | `explosion_large.wav` | 1.33 | 117,410 | -3 | tag primary: sonic_boom (also orbital_impact, pod_impact) |
| 13 | `Combat and Gore/splat_quick.wav` | `splat_quick.wav` | 0.33 | 57,388 | 0 | gore bank (short splat) |
| 14 | `Combat and Gore/splat_double_quick.wav` | `splat_double_quick.wav` | 0.48 | 84,012 | 0 | gore bank (double splat) |
| 15 | `Combat and Gore/squelching_1.wav` | `squelching_1.wav` | 0.87 | 153,644 | 0 | tag primary: gore_splat |
| 16 | `Combat and Gore/squelching_2.wav` | `squelching_2.wav` | 0.85 | 149,548 | 0 | gore bank variant |
| 17 | `Combat and Gore/squelching_3.wav` | `squelching_3.wav` | 0.46 | 81,964 | 0 | gore bank variant |
| 18 | `Combat and Gore/squelching_4.wav` | `squelching_4.wav` | 0.79 | 139,308 | 0 | gore bank variant |
| 19 | `Combat and Gore/crunch_splat_2.wav` | `crunch_splat_2.wav` | 0.60 | 106,540 | 0 | tag primary: wall_splat |
| 20 | `Combat and Gore/bone_snap.wav` | `bone_snap.wav` | 0.93 | 163,884 | 0 | layer: wall_splat crack, crystal/ice shatter accent |
| 21 | `Machines/hydraulic_up.wav` | `hydraulic_up.wav` | 1.13 | 198,700 | -5 | tag primary: build_snap |
| 22 | `Materials/metal_clang.wav` | `metal_clang.wav` | 0.59 | 104,492 | 0 | layer: build_snap/place, build_destroy, shield_parry alt, boss_hit |
| 23 | `UI/synth_warning.wav` | `ui_synth_warning.wav` | 2.11 | 372,596 | -21 | tag primary: alarm_klaxon (WAV layer; boost gain, see notes) |
| 24 | `UI/click_double_on.wav` | `ui_click_double_on.wav` | 0.30 | 53,292 | 0 | tag: ui_click |
| 25 | `UI/sci_fi_hover.wav` | `ui_sci_fi_hover.wav` | 0.76 | 133,320 | -12 | tag: ui_hover |
| 26 | `UI/sci_fi_confirm.wav` | `ui_sci_fi_confirm.wav` | 1.50 | 263,764 | -9 | tag: ui_confirm |
| 27 | `UI/sci_fi_cancel.wav` | `ui_sci_fi_cancel.wav` | 1.56 | 275,028 | -12 | tag: ui_cancel |
| 28 | `UI/synth_confirmation.wav` | `ui_synth_confirmation.wav` | 2.53 | 445,868 | -12 | tag: jarvis_chime |
| 29 | `Musical Effects/brass_level_complete.wav` | `brass_level_complete.wav` | 3.10 | 547,204 | -1 | tag: badge_unlock |
| 30 | `Retro/menu_blip.wav` | `menu_blip.wav` | 0.10 | 8,488 | -8 | tag: missile_lock |
| 31 | `Retro/jump.wav` | `retro_jump.wav` | 0.56 | 49,198 | -2 | tag: jump |
| 32 | `Other/whoosh_1.wav` | `whoosh_1.wav` | 0.33 | 57,388 | 0 | tag: jet_boost; layer: harpoon fire, dodge |
| 33 | `Items/gem_collect.wav` | `gem_collect.wav` | 1.68 | 297,040 | -13 | tag: aether_pickup |
| 34 | `Items/coins_gather_quick.wav` | `coins_gather_quick.wav` | 0.48 | 84,012 | 0 | tag: aether_spend |
| 35 | `Weapons/sword_clash.wav` | `sword_clash.wav` | 0.35 | 61,484 | 0 | tag: shield_parry |
| 36 | `Other/elastic_twang.wav` | `elastic_twang.wav` | 0.27 | 47,148 | 0 | tag: harpoon_fire; layer: shock-fence twang (pitched up) |
| 37 | `Materials/cork_stabbed.wav` | `cork_stabbed.wav` | 0.34 | 60,460 | 0 | tag: harpoon_hit |
| 38 | `Retro/wobble.wav` | `wobble.wav` | 0.28 | 24,752 | -2 | tag: stun |
| 39 | `Environment/ice_in_water.wav` | `ice_in_water.wav` | 0.49 | 86,060 | 0 | tag: freeze |
| 40 | `Items/heart_collect.wav` | `heart_collect.wav` | 0.79 | 139,348 | -15 | tag: heal |
| 41 | `Machines/hydraulic_down.wav` | `hydraulic_down.wav` | 0.94 | 165,932 | -10 | tag: build_place |
| 42 | `Retro/explosion_small.wav` | `explosion_small.wav` | 0.70 | 61,926 | -2 | tag: build_destroy; layer: boss_step sub, crystal pop |
| 43 | `Retro/fall_quick.wav` | `fall_quick.wav` | 0.43 | 37,964 | -2 | tag: pod_incoming (also meteor_streak) |
| 44 | `Retro/grow_big.wav` | `grow_big.wav` | 1.07 | 94,534 | -2 | tag: orbital_flare |
| 45 | `Environment/fire_lighting.wav` | `fire_lighting.wav` | 0.65 | 114,732 | 0 | tag: embers_ignite; layer: orbital flare ignition, napalm ignite |
| 46 | `Retro/hurt.wav` | `retro_hurt.wav` | 0.21 | 18,996 | -2 | tag: player_hurt |
| 47 | `Retro/punch.wav` | `retro_punch.wav` | 0.16 | 14,160 | -2 | tag: friendly_bonk |
| 48 | `Materials/clothing_thud.wav` | `clothing_thud.wav` | 0.66 | 116,780 | 0 | tag: ragdoll_thud |
| 49 | `Environment/clock_tick_only.wav` | `clock_tick.wav` | 0.94 | 165,932 | -2 | tag: countdown_tick |
| 50 | `Environment/ambient_wind.wav` | `ambient_wind.wav` | 8.61 | 1,518,232 | -11 | tag: ambient_wind |
| 51 | `Environment/water_boiling_loop.wav` | `water_boiling_loop.wav` | 10.01 | 1,765,420 | 0 | tag: water_steam_loop |
| 52 | `Footsteps/foley_footstep_concrete_1.wav` | `footstep_concrete_1.wav` | 0.29 | 50,732 | -10 | tag: footstep_concrete |
| 53 | `Footsteps/foley_footstep_concrete_2.wav` | `footstep_concrete_2.wav` | 0.28 | 49,708 | -2 | footstep variant |
| 54 | `Footsteps/foley_footstep_gravel_1.wav` | `footstep_gravel_1.wav` | 0.48 | 84,524 | -10 | tag: footstep_gravel |
| 55 | `Footsteps/foley_footstep_gravel_2.wav` | `footstep_gravel_2.wav` | 0.53 | 92,716 | -11 | footstep variant |

**TOTAL: 55 files · 62.1 s · 9.80 MiB (10,277,312 bytes)**

**Optional extras if the copy budget can stretch** (all verified present in `SRC`, not counted above): `Footsteps\foley_footstep_concrete_3..4.wav`, `foley_footstep_gravel_3..4.wav`, `Footsteps\digital\digital_footstep_{grass,snow}_1..4.wav` (mono biome footsteps), `Combat and Gore\crunch_splat.wav` (0.76 s wall-splat alt), `Materials\glass_ping_small.wav` + `glass_ping_big.wav` (freeze/shatter), `Environment\clock_tock_only.wav` + `clock_ticking.wav` (countdown), `Environment\water_babbling_loop.wav` (4.02 s water loop), `Items\coin_jingle_small.wav` (0.58 s pickup tick), `Items\item_equip.wav` (0.30 s equip confirm), `UI\synth_error.wav` (UI deny), `UI\synth_process_complete.wav` (build complete, +20 dB), `Other\snap.wav` (0.26 s transient), `Materials\concrete_scrape.wav` + `stone_push_short.wav` (rubble/boss scrape), `Materials\cork_stabbed.wav` sibling `Combat and Gore\punch_2.wav` (bonk alt), `Human\man_0..10.wav` (grunts), `Weapons\sword_clash_2.wav`, `Weapons\weapon_upgrade.wav`.

---

## 6. Synth list — what AudioMixer must generate procedurally

All of this is the AudioMixer's job (`AudioStreamGenerator` push-buffer or cached 16-bit `AudioStreamWAV` built in code; 44.1 kHz mono is fine). **No file in `SRC` covers any of it.**

### 6.1 Adaptive music — 4 layers (drive from `StabilityTier` / `GamePhase` / boss state)

| Layer | Catalog tag / role | Sound-design hint |
| :--- | :--- | :--- |
| **1. Calm pad** | `stem_calm` (always on at base) | D-minor drone: 3 detuned saw/triangle voices (D2, A2, F3 ±6 cents) → 2-pole low-pass at ~700 Hz with slow LFO (0.08 Hz) on cutoff; plus a 4-note arpeggio (D4–F4–A4–C5) on a triangle with 400 ms attack and dotted-quarter spacing at 64 BPM. Bake 16 s seamless loop (8 beats × 2), equal-power crossfade the tail. Level −16 LUFS-ish, duck −6 dB under `stem_combat` when combat intensity > 0.5. |
| **2. Driving percussion / brass** | `stem_combat` (fade in with threat) | 116–124 BPM. Kick: sine 120 → 45 Hz pitch drop over 90 ms with 8 ms click. Snare: band-passed white noise 1.5–4 kHz + 180 Hz body. Hats: 7 kHz high-passed noise bursts at 16ths, accent pattern. Brass: 4-voice stacked saws (D2/A2/D3/F3) with 5 ms attack, 120 ms decay, low-pass sweeping 600 → 2200 Hz on the downbeat stabs (stabs on beat 1 and the "and" of 3). Pre-bake a 4-bar (≈8 s) loop; add a 1-bar fill variant for phase changes. |
| **3. Supersonic wind shear** | `stem_cataclysm` top layer | White noise → state-variable band-pass, centre frequency swept 400 ↔ 1800 Hz at 0.3 Hz, Q ≈ 1.2, with amplitude flutter (7 Hz, ±2 dB), plus a thin 2.8 kHz / 2.83 kHz detuned sine pair beating at 30 Hz. Map pitch and gain to player speed / altitude / sonic-boom state (0 at hover, full above Mach threshold); high-pass 250 Hz so it cuts over layers 1–2. |
| **4. Klaxon / heartbeat / choir** | `stem_cataclysm` (fade in at critical stability / boss phases) | (a) Klaxon: two-tone minor second (440 / 466 Hz or 392 / 466 Hz) on saw+square through a 1.1 kHz low-pass, gated 0.35 s on / 0.35 s off, 3 repetitions then 2 s rest. (b) Heartbeat: two 55 Hz sine thumps (lub-dub, 0.16 s apart) every 0.85 s at boss low-HP, exponential decay 80 ms. (c) Choir: 4 detuned saw/triangles (D3, A3, D4, F4 ±10 cents) through three parallel formant band-passes (600 Hz / 1100 Hz / 2600 Hz, Q ≈ 6), 600 ms attack / 900 ms release, slow swell every 4 bars. Mix (a) −10 dB, (b) −4 dB, (c) −8 dB. |

Mix rule: layers 1–2 are loops started together and **gain-crossfaded** (`linear_to_db`) by a single `intensity` value; layers 3–4 are additive one-shots/loops with their own triggers. Total music bus should sit ~8 dB under SFX; duck −3 dB / 150 ms on `slam`, `orbital_impact`, `badge_unlock`.

### 6.2 Procedural SFX (anything marked SYNTH above)

| Synth item | Tags | Hint |
| :--- | :--- | :--- |
| **Boss roar** | `boss_roar` | 2.5–3.5 s, three phases: 0.25 s inhale (band-passed noise rising 200 → 900 Hz), 1.8 s growl (two saws at 55–85 Hz drifting apart, slow 5 Hz vibrato, waveshaper soft-clip, formant band-pass 350/800/1900 Hz sweeping down 20 %), 0.7 s decay with sub sine 42 Hz and noise tail. Add slight random pitch ±3 % per call; optional WAV underlay `explosion_large.wav` pitch 0.5 at −6 dB. Layer a shorter 0.9 s variant for hits. |
| **Klaxon loop** | `alarm_klaxon` | 440/466 Hz saw+square, 0.35 s on/off, 2-pole LP 1.8 kHz, 2 % pitch droop at the end of each blip; loop file 2.8 s. Trigger `ui_synth_warning.wav` (+18 dB, pitch 1.1) on alarm start. |
| **Sonic-boom sub drop** | (layer on `sonic_boom`) | Sine 90 → 35 Hz exponential over 0.9 s, 10 ms attack, tanh saturation; mix under `explosion_large.wav`. Also a shorter 0.35 s version for `slam` / meteor. |
| **Hit-stop bass** | `hitstop_bass` | 55 → 35 Hz sine over 0.25 s, hard clip for odd harmonics, 5 ms noise click at t = 0, no reverb; play on the SFX bus dry. Layered with `harsh_thud.wav` pitch 0.5. |
| **Shock-fence zap** | `shock_fence` | Per tick (0.12–0.25 s): 100 Hz square-gated white noise (duty 40 %) + 7 kHz high-passed arc crackle bursts (3–6 random micro-bursts) + 2.2 kHz ring decay; random pitch ±10 %. Energised idle loop: 100 Hz hum (saw → LP 600 Hz) + sparse crackle ticks. |
| **Embers / fire crackle loop** | `embers_loop` | Loop 6–10 s: brown noise low-passed at 500 Hz at −20 dB bed + Poisson-spaced crackle pops (exponentially decaying 1–4 kHz band-passed noise bursts, 3–25 ms, 6–18 per second, random amplitude) + occasional low "whump" (90 Hz sine, 150 ms). Pitch-shift bed per biome. |
| **Stasis field hum** | (layer on `stun` / stasis aura) | Two saws at 98 Hz and 98.7 Hz (0.7 Hz beat) → low-pass 500 Hz with 0.3 Hz LFO, plus a slow 4 Hz tremolo; rises a fifth (×1.498) when a target is trapped. |
| **Jet / flight sustain bed** | (layer on `jet_boost`) | White noise → band-pass whose centre follows thrust (300 Hz hover → 1400 Hz boost), plus 60 Hz engine hum; fade with thrust input; small 1.5 s loop morphed by filter, no crossfade needed since it is noise. |
| **Missile lock beep (pattern)** | (layer on `missile_lock`) | Square 1.8 kHz, 40 ms at 9 Hz while acquiring; switch to continuous 2.4 kHz tone when locked. `menu_blip.wav` pitch 1.75 can replace the acquiring beep. |
| **Countdown final beeps** | (layer on `countdown_tick`) | 880 Hz sine, 90 ms, 1 per second for the last 3 s, 1760 Hz on zero. |
| **UI deny / build complete (optional)** | (no catalog key) | One-liner beeps if the quiet `UI\synth_error.wav` / `synth_process_complete.wav` (−17/−21 dB) are not copied. |

### 6.3 Engine notes for the AudioMixer

- **Looping WAVs:** Godot imports every file as `AudioStreamWAV` with looping off and no `smpl` chunk. At load: `var s := load(path) as AudioStreamWAV; s.loop_mode = AudioStreamWAV.LOOP_FORWARD; s.loop_begin = <sample>; s.loop_end = <sample>` (duplicate the stream first if it is shared). For `unibeam_hiss`/`unibeam_whine` and `ambient_wind` use two players offset by half the loop with 0.15–0.5 s gain crossfades, or loop only the steady middle window (see the seam table in §1.3).
- **Per-tag trim table** (to add to the source level): `ui_hover` +10 dB, `ui_confirm` +8, `ui_cancel` +10, `jarvis_chime` +10, `aether_pickup` +12, `heal` +14, `freeze` 0, `build_place` +8, `build_snap` +4, `ambient_wind` +8, `air_brake` +6, `alarm_klaxon` +18, `water_steam_loop` −8, `footstep_concrete` normalize both variants to −6 dB peak, `footstep_gravel` +5 dB, `gore_*` −6…−10 dB, `brass_level_complete` 0 dB. `select_1..4` (+20 dB) and `synth_warning/error/process_complete` (+16…+20 dB) are the extreme cases.
- **Voices:** cap 3D SFX polyphony (2 per hero weapon, 4 per gore bank, 8 global for footsteps); 2D UI bus separate from 3D with a limiter on Master. Godot 4.8 `AudioStreamPlayer3D` pitch randomization lives in `pitch_scale`; no pitch-randomization option exists on the node.
- **Bus layout suggestion:** `Master → Music (layers 1–4) | SFX (World 3D, UI 2D, Gore 2D) | Voice (JARVIS)`. Sidechain music −3 dB on `slam`/`orbital_impact`/`badge_unlock`; −6 dB when `jarvis_chime` or `badge_unlock` plays.
