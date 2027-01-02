# MINI-WAVE — Wire all Wave 3 assets (fresh Antigravity session, Sonnet 5.5)

Paste this whole prompt into a fresh Antigravity session rooted at `/home/main/Documents/Aether-Game`
(branch `main`). You are the only agent; do **not** spawn subagents. Work minimally: read only the four
files named below, make the listed edits, run the gates, commit by file name, push.

## Precondition — check first, stop if Wave 3 is not fully delivered

```bash
python3 - <<'EOF'
import json, os
d=json.load(open('aether/data/generated_assets.json'))
w3=[a for a in d['assets'] if a.get('wave')==3]
f=sorted({a.get('folder') for a in w3})
print(len(w3), len(f), f)
EOF
ls aether/assets/models/generated | grep -E 'breakables_more|slapstick_more|giant_flora|hero_alt_gear|gore_dismember|festival_|landmarks|village_upgrades'
```

Expected: **72 assets, 14 folders**, all 14 folders present on disk. If not, print what is missing and
**stop** — do not wire half a wave. Also run `git status --short`: leave all untracked `*.md` prompt docs
alone; never stage/commit/revert them.

## Read only

- `aether/data/dressing.json` (edit pools)
- `aether/scripts/player/hero_gear.gd` (small; `wear()` signature)
- `aether/scripts/player/hero_rig_animator.gd` lines ~100–170 (`_ready`) and `aether/scripts/player/`
  `ringwright_animator.gd` / `rootcaller_animator.gd` / `hexhand_animator.gd` / `tempest_animator.gd`
  only around their gear/`_ready` lines
- `aether/scripts/vfx/plate_debris.gd` lines 1–15 (`ROLES`)

Do **not** read W3 briefs, `ASSET_BIBLE_AND_HANDOFF.md`, `log.md`, `decision.md`, or the rest of the repo.
Everything needed is in this prompt. No new systems, no new keys, no UI, no refactors, no new asset files.

## 1. `aether/data/dressing.json` — pools (bulk of the work)

`Dressing._eligible()` only accepts a folder in `folders` and `place == "floor"`; existing `SlapstickProp`
kinds are only `bounce | glove | break | coop | hay | anvil` — reuse them, add no kinds.

1. **`folders`**: append these 12 folders (do **not** add `hero_alt_gear` or `gore_dismember`):
   `breakables_more_a, breakables_more_b, slapstick_more_a, slapstick_more_b, giant_flora_a1,
   giant_flora_a2, giant_flora_b1, giant_flora_b2, festival_a, festival_b, landmarks, village_upgrades`.
2. **`region_giants`** (4 arrays = biome 1 sunlit, 2 basalt, 3 crystal, 4 ash) — append, no duplicates:
   - biome 1: `giant_pitcher_plant, giant_dandelion, giant_orchid, giant_bulb, giant_thistle, giant_seed_head, giant_moss_mound, giant_reed_cluster, landmark_hero_statue, landmark_world_tree_stump, landmark_offering_bowl, landmark_old_banner`
   - biome 2: `giant_thistle, giant_seed_head, giant_moss_mound, giant_reed_cluster, giant_bracket_fungus, giant_vine_curtain, giant_cattail, landmark_aether_crash_pod, landmark_broken_gate, landmark_meteor_shard, landmark_sky_hook`
   - biome 3: `giant_glow_cap, giant_spore_pod, giant_tendril, giant_root_arch, giant_crystal_lotus, giant_orchid, giant_bulb, landmark_offering_bowl, landmark_hero_statue, landmark_sky_hook, landmark_broken_gate`
   - biome 4: `giant_bracket_fungus, giant_vine_curtain, giant_cattail, giant_glow_cap, giant_spore_pod, giant_tendril, giant_root_arch, giant_crystal_lotus, landmark_meteor_shard, landmark_aether_crash_pod, landmark_old_banner, landmark_world_tree_stump`
3. **`site`** pools — append (no duplicates). Festivals list = `festival_ring_toss, festival_scoreboard,
   festival_strength_bell, festival_cheer_stand, festival_confetti_cannon, festival_podium,
   festival_flag_bunting, festival_prize_shelf`. Upgrades list = `upgrade_forge_bellows,
   upgrade_granary_sacks, upgrade_healer_herb_shelf, upgrade_tavern_garden, upgrade_barracks_rack,
   upgrade_workshop_bench, upgrade_shrine_offerings, upgrade_watchtower_brazier`. Only the `_intact`
   breakables go in pools; `Dressing` picks each `_broken` sibling automatically via `_intact`→`_broken`.
   - `home_village`: all 8 Festivals, all 8 Upgrades, `break_bench_intact, break_chair_intact, break_stall_intact, break_lantern_intact`, `slap_banana_peel, slap_trampoline, slap_launch_spring, slap_padded_post, slap_comedy_button, slap_water_spray, slap_helmet_launcher, slap_giant_mallet`
   - `village`: same festivals, breakables and toys list as `home_village`
   - `market_town`: `break_bench_intact, break_chair_intact, break_stall_intact, break_lantern_intact, festival_ring_toss, festival_scoreboard, festival_prize_shelf, festival_flag_bunting, slap_banana_peel, slap_trampoline`
   - `farmstead`: `break_bench_intact, break_chair_intact, break_stall_intact, slap_banana_peel, slap_trampoline, slap_launch_spring`
   - `human_haven`: `break_bench_intact, break_chair_intact, break_stall_intact, break_lantern_intact, festival_ring_toss, festival_scoreboard, festival_cheer_stand, festival_podium, slap_trampoline, slap_launch_spring, slap_padded_post, slap_banana_peel`
   - `mining_camp`: `upgrade_forge_bellows, upgrade_workshop_bench, upgrade_barracks_rack, break_lantern_intact, slap_launch_spring`
   - `elf_grove`: `break_bench_intact, break_chair_intact, slap_padded_post, slap_banana_peel`
   - `orc_hold`: `break_bench_intact, break_chair_intact, break_lantern_intact, slap_giant_mallet`
4. **`accents`** pools — append:
   - `home_village`: `slap_banana_peel, slap_comedy_button, slap_trampoline, break_bench_intact, break_chair_intact`
   - `village`: `slap_banana_peel, slap_comedy_button, slap_trampoline, break_stall_intact`
   - `market_town`: `break_stall_intact, slap_banana_peel, festival_prize_shelf`
   - `farmstead`: `break_chair_intact, slap_banana_peel`
   - `human_haven`: `break_stall_intact, slap_trampoline, festival_confetti_cannon`
   - `mining_camp`: `upgrade_healer_herb_shelf, slap_launch_spring`
   - `elf_grove`: `slap_banana_peel`
   - `orc_hold`: `slap_giant_mallet`
5. **`slapstick.kinds`** — add exactly these:
   `"break_bench_intact":"break", "break_chair_intact":"break", "break_stall_intact":"break",
   "break_lantern_intact":"break", "slap_giant_mallet":"glove", "slap_trampoline":"bounce",
   "slap_launch_spring":"bounce", "slap_padded_post":"bounce", "slap_water_spray":"glove",
   "slap_helmet_launcher":"glove", "slap_comedy_button":"bounce", "giant_moss_mound":"bounce"`.
   `slap_banana_peel` stays decorative (no kind). Do not map festivals/upgrades.
6. **`slapstick.sites`** — append the matching breakable/toy ids to:
   - `home_village` and `village`: all 4 `break_*_intact` + all 7 kinds-mapped `slap_*` toys
   - `market_town`: `break_bench_intact, break_chair_intact, break_stall_intact, break_lantern_intact, slap_trampoline, slap_comedy_button`
   - `farmstead`: `break_bench_intact, break_chair_intact, break_stall_intact, slap_trampoline, slap_launch_spring`
   - `human_haven`: `break_bench_intact, break_chair_intact, break_lantern_intact, slap_trampoline, slap_comedy_button, slap_water_spray`
   - `mining_camp`: `break_lantern_intact, slap_launch_spring, slap_giant_mallet`
   - `elf_grove`: `slap_padded_post`; `orc_hold`: `slap_giant_mallet, break_chair_intact`

## 2. `aether/data/game_config.json` — slapstick bounce numbers

Add under `slapstick.bounce_m_s`:
`"slap_trampoline": 17.0, "slap_launch_spring": 15.0, "slap_padded_post": 13.0,
"slap_comedy_button": 14.0, "giant_moss_mound": 14.0` (keep existing keys unchanged).

## 3. `hero_alt_gear` — 8 simple `HeroGear.wear` calls

In `hero_rig_animator.gd` `_ready()`, after the skeleton/socket setup (near `_bind_shader()`), add a small
helper that wears the three non-conflicting hero pieces + the two shared pieces via
`HeroGear.wear(self, id, bone, offset, Vector3.ZERO, slot, false)` using `_kit.hero_id`
(`"PETREL","STORM_BREAKER","WEB_SLINGER","RINGWRIGHT","ROOTCALLER","HEXHAND"`). Size default 1.0; `-Z` is
the hero's back. Do **not** also attach the Ringwright/Rootcaller/Hexhand pieces here — they are clean
swaps in their own animators below, so nothing is worn twice.

| when | piece id (`generated.hero_alt_gear.`) | bone | offset | slot |
| :--- | :--- | :--- | :--- | :--- |
| `_kit.hero_id == "PETREL"` | `petrel_alt_bracer` | `lowerarm_r` | `(-0.06, 0.18, 0.0)` | `bracer` |
| `== "STORM_BREAKER"` | `tempest_alt_axe_head` | `hand_r` | `(0.0, 0.08, -0.02)` | `alt_weapon` |
| `== "WEB_SLINGER"` | `skein_alt_web_shooter` | `lowerarm_r` | `(-0.06, 0.18, 0.0)` | `web_shooter` |
| all 6 | `hero_alt_jetpack` | `spine_03` | `(0.0, 0.10, -0.20)` | `jetpack_alt` |
| all 6 | `hero_alt_battle_skirt` | `pelvis` | `(0.0, 0.0, 0.0)` | `skirt_alt` |

Make the three same-slot swaps clean, tiny edits (do not attach these in the base helper):
- `ringwright_animator.gd`: replace the `GEAR + "halo"` call with `HeroGear.wear(self, "generated.hero_alt_gear.ringwright_alt_halo", "spine_03", Vector3(0.0, 0.12, -0.20), Vector3.ZERO, "back")` (keep `_halo_pivot = HeroGear.part(halo, "spin_pivot")`); hide `_orbit_root` as it already does when `halo != null`.
- `rootcaller_animator.gd`: replace the `GEAR + "thorn_crown"` call with `HeroGear.wear(self, "generated.hero_alt_gear.rootcaller_alt_crown", "Head", Vector3(0.0, 0.10, 0.0), Vector3.ZERO, "helmet", false, 0.75)`.
- `hexhand_animator.gd`: if `HeroGear.load_piece("generated.hero_alt_gear.hexhand_alt_staff")` returns non-null, use it as `_staff` instead of building the primitive shaft/head/tips; keep the existing parent/transform code after it.
- `tempest_animator.gd`: leave the W1 weapon/halo alone; the base helper attaches the alt axe head to `hand_r`.
`HeroGear.wear` already returns null on dedicated server. Total worn: all 8 alt pieces.

## 4. `gore_dismember` — prepend 8 roles to `PlateDebris.ROLES`

In `aether/scripts/vfx/plate_debris.gd`, **prepend** (before the 6 existing roles, so all 8 always enter the
pool):
`"generated.gore_dismember.ragdoll_armor_chunk", "generated.gore_dismember.ragdoll_helmet_cracked",
"generated.gore_dismember.ragdoll_boot_chunk", "generated.gore_dismember.ragdoll_trophy_hand",
"generated.gore_dismember.ragdoll_stump_cap", "generated.gore_dismember.ragdoll_limb_arm",
"generated.gore_dismember.ragdoll_limb_leg", "generated.gore_dismember.ragdoll_limb_head"`.
That is the whole hook; no folder entry, no other files.

## 5. Leftover W1/W2 plane kit (6 unused props from `plane_kit_a/b`)

If their folders exist in `generated_assets.json`, append to `AIRFIELD_PIECES` in
`aether/scripts/world/world_gen.gd` (near line 785): `["plane_prop_engine", -18.0, 22.0, 0.0],
["plane_ramp", -9.0, 20.0, 0.0], ["plane_seat", -17.0, 26.0, 0.0], ["plane_wing_brace", -15.0, 28.0, 0.0],
["plane_cockpit_frame", -21.0, 26.0, 0.0], ["plane_cargo_straps", -12.0, 26.0, 0.0]`. (One-line array addition;
skip if any id is absent.)

## Gates (run once each, in order; no other full test suites)

```bash
godot --headless --path aether --import
godot --headless --path aether res://tools/parse_check.tscn            # PARSE CHECK total=175 failed=0
(cd assets && node tools/asset-pipeline/check-catalog.mjs)             # CATALOG OK
godot --headless --path aether res://tools/smoke_test.tscn -- --part=lobby   # SMOKE TEST passed=22 failed=0
godot --headless --path aether res://tools/smoke_test.tscn -- --part=world   # SMOKE TEST passed=13 failed=0
```

If a gate fails, fix only the lines you changed (or report the exact error and stop); never weaken a test.
Do not run `npm run check` (parallel timing flake) or `islands` unless asked.

## Commit

Commit **only the files you edited**, by file name (never `git add -A`), e.g.:

```bash
git add aether/data/dressing.json aether/data/game_config.json aether/scripts/player/hero_rig_animator.gd \
  aether/scripts/player/ringwright_animator.gd aether/scripts/player/rootcaller_animator.gd \
  aether/scripts/player/hexhand_animator.gd aether/scripts/vfx/plate_debris.gd [aether/scripts/world/world_gen.gd]
git commit -m "Wire Wave 3 generated assets into dressing, hero alt gear and debris"
git push origin main
```

Never touch `aether/assets/models/generated/**`, `assets/tools/generated-pipeline/**`,
`aether/data/generated_assets.json`, `aether/data/asset_catalog.json`, `voice-booth/`, or prompt docs.

## Report back (≤ 25 lines)

Files changed; per-folder asset count wired (14 folders / 72 assets); gate result lines verbatim;
anything skipped and why. No prose padding.
