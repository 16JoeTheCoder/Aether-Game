# Wave 3 wiring map — Alternate Gear, Living-World Upgrades, Slapstick, Flora, Landmarks & Festivals

**Status:** asset session only. Wave 3 delivered 72 assets in 14 new folders (GLBs + sidecars + generators +
`generated_assets.json` + `asset_catalog.json` roles + Godot import).
**No game code or data pools were modified.** Everything below is the wiring brief for the later
wiring pass (Opus / Stage 3–6d follow-up).

The game already wires Waves 1–2 (Stage 3/6d): land dressing runs through
`aether/data/dressing.json` (`Dressing` class, `aether/scripts/world/dressing.gd`), reacting props
through `SlapstickProp` (`slapstick` block in `dressing.json`), hero wearables through `HeroGear.wear()`
(`aether/scripts/player/hero_gear.gd`), boss/debris chunks through `DismemberPool`
(`aether/scripts/ai/dismember_pool.gd`) and `PlateDebris` (`aether/scripts/vfx/plate_debris.gd`), and
village growth through `WorldGenerator.grow()` (`aether/scripts/world/world_gen.gd`). The hints below
use those real hooks.

Game rules that always apply: strictly typed GDScript; no compile-time `preload()` of generated files
(`AssetResolver.get_path_for_role("generated.<folder>.<id>")`, `Identity.model(...)`); deterministic
placement from seed/plan; `NetManager.is_dedicated()` builds no art; no new network/save state for
static dressing; keep deterministic world generation ≤ 4000 ms (baseline 3602 ms); missing files
never crash; do not touch the 241 original folders; commit wiring separately from assets.

All Wave 3 assets are reachable as `generated.<folder>.<id>` in `asset_catalog.json`; metadata
(`size_m`, `place`, `solid`, tris, `attach_bone`, `attach_offset_m`, `socket_role`, `emissive_slot`,
`spin_pivot`, `break_pair`) is in `aether/data/generated_assets.json` and each `<name>.json` sidecar.

---

## 0. Folders & eligibility (`aether/data/dressing.json`)

Current `"folders"` has 29 entries (ending at `lair_mech`). Every Wave 3 folder that is land dressing
must be added there for `Dressing._eligible()` (folder listed **and** `place == "floor"`). Add only the
12 world folders:

`breakables_more_a`, `breakables_more_b`, `slapstick_more_a`, `slapstick_more_b`, `giant_flora_a1`,
`giant_flora_a2`, `giant_flora_b1`, `giant_flora_b2`, `festival_a`, `festival_b`, `landmarks`,
`village_upgrades`.

- **Do not** add `hero_alt_gear` (all `place: "wearable"`; mounted through `HeroGear`, never land dressing).
- **Do not** add `gore_dismember` unless you want its chunks in land dressing (it is for
  `DismemberPool`/`PlateDebris`; keep it out of the land pools).
- Adding folders alone changes nothing yet: every pool references explicit IDs. Add new IDs to pools
  in the next sections.
- `aether/data/generated_assets.json` is already updated with `folder`, `size_m`, `theme`, `lane`,
  `tags`, `wave: 3`, `aether_use`, `lod0`/`lod1` paths; `Dressing._load()` reads it directly.

---

## 1. `hero_alt_gear` (8 wearables) — alternate hero cosmetics

All 8 are `place: "wearable"`, `solid: false`, `tags: ["hero_gear", "alt_gear", <hero>]`; every one has
an `emissive_slot` node (LOD0+LOD1); `ringwright_alt_halo` also has a `spin_pivot` child (ring
assembly in XY plane, axis Z, hub/mount in root). `HeroGear.wear(animator, role_id, bone, offset,
turn, slot, along_bone, size)` mounts a piece by role id (e.g. `"generated.hero_alt_gear.petrel_alt_bracer"`),
handles dedicated-server suppression, bone lookup near-miss (returns null so the old primitive can
stay), `art_style`, and stores the piece in the animator's `hero_gear` metadata for `HeroGear.part()`.

**Coordinate note:** `HeroGear` places gear in hero model space where the hero faces **+Z**
(`HeroGear.FRONT` flips the -Z-authored asset). Sidecar `attach_offset_m` is in rest-pose world axes
where front is **-Z** (see Wave 1 map). Existing callers pass the **negative Z** (e.g. Wave 1
`ringwright_halo` sidecar `[0, 0.12, 0.20]` is called with offset `(0, 0.08, -0.24)`). Use the
existing Wave 1 wiring in each animator as the reference for the same bone/socket, and adjust.

| asset | role id | attach_bone / offset / socket_role | suggested wiring |
|---|---|---|---|
| `petrel_alt_bracer` | `generated.hero_alt_gear.petrel_alt_bracer` | `lowerarm_r` / `[-0.06, 0.18, 0]` / `bracer` | `HeroGear.wear(self, role, "lowerarm_r", Vector3(0.0, 0.18, 0.0), Vector3(0, 180, 0), "gauntlet_r", true, 0.7)`; alt for Petrel forearm (along-bone cuff). Pulse `HeroGear.part(piece, "emissive_slot")`. |
| `tempest_alt_axe_head` | `generated.hero_alt_gear.tempest_alt_axe_head` | `hand_r` / `[0, 0.08, -0.02]` / `axe_head` | Tempest alt raid gear: mount on `hand_r` at the axe haft socket / existing Wave 1 `storm_axe` head position; head-only 0.55 m; glow rune strip `emissive_slot`. |
| `skein_alt_web_shooter` | `generated.hero_alt_gear.skein_alt_web_shooter` | `lowerarm_r` / `[-0.06, 0.18, 0]` / `web_shooter` | Skein alt wrist housing on `lowerarm_r` along-bone; same weave fire point as her Wave 1 web-shooter; glow dot `emissive_slot`. |
| `ringwright_alt_halo` | `generated.hero_alt_gear.ringwright_alt_halo` | `spine_03` / `[0, 0.12, 0.20]` / `halo` | Ringwright alt back halo on `back` slot (`spine_03`, back side): swap with Wave 1 `ringwright_halo`; spin `HeroGear.part(piece, "spin_pivot").rotation.z` in `update_pose()`; pulse `emissive_slot`. |
| `rootcaller_alt_crown` | `generated.hero_alt_gear.rootcaller_alt_crown` | `Head` / `[0, 0.10, 0]` / `crown` | Rootcaller alt crown on `helmet` slot (`Head`, offset `(0, 0.17, 0)` like Wave 1 `thorn_crown`); alt swap; glow seed pearl `emissive_slot`. |
| `hexhand_alt_staff` | `generated.hero_alt_gear.hexhand_alt_staff` | `hand_r` / `[0, 0.08, -0.02]` / `staff` | Hexhand alt full staff (origin = grip point, shaft along Y from -0.85 to +1.0 m): mount as the `_staff` body on `hand_r`/`palm_r` with the existing `GRIP_AT`/`GRIP_BASIS`/`GRIP_SLIDE`/`PLANT_SLIDE` logic for the shaft; add Wave 1 `hexhand_staff_head` only if swapping the top; glow orb `emissive_slot`; 2 hanging ring charms are part of the mesh. |
| `hero_alt_jetpack` | `generated.hero_alt_gear.hero_alt_jetpack` | `spine_03` / `[0, 0.10, 0.20]` / `jetpack` | Shared alt jetpack for Petrel/Tempest/Skein (back toward +Z, nozzles down): `HeroGear.wear(..., "spine_03", Vector3(0, 0.10, -0.20), Vector3.ZERO, "back")`; alt to `hero_wearables.hero_rocket_pack`; glow cores `emissive_slot` (thruster FX optional). |
| `hero_alt_battle_skirt` | `generated.hero_alt_gear.hero_alt_battle_skirt` | `pelvis` / `[0, 0, 0]` / `battle_skirt` | Shared alt belt + tassets on `belt` slot (`pelvis`); hangs -Y; 0.55 m wide; add to any hero whose kit uses a belt; no pivots. |

Wiring suggestion: add a per-hero **alt cosmetic flag / loadout** (e.g. `GameConfig` or profile
toggle) that swaps the Wave 1 default piece for its `*_alt_*` counterpart in the animator's gear
build, so the existing Wave 1 look stays the default and no saved run changes. All pieces are
`Identity.model` friendly; add them to `warmup.gd` only if referenced in the first fight.

---

## 2. `gore_dismember` (8 stylized chunks) — ragdoll debris & plate swaps

All 8 are `place: "floor"`, min_y 0, closed solids, painted-toy palette (sat ≤ 0.62, no flesh/blood
planes, no text): `ragdoll_limb_arm` (0.76×0.25×0.26), `ragdoll_limb_leg` (0.89×0.30×0.39),
`ragdoll_limb_head` (0.47×0.50×0.50), `ragdoll_stump_cap` (0.49×0.25×0.49),
`ragdoll_armor_chunk` (0.67×0.57×0.39), `ragdoll_helmet_cracked` (0.54×0.57×0.59),
`ragdoll_trophy_hand` (0.38×0.33×0.48), `ragdoll_boot_chunk` (0.33×0.35×0.50).
They are single-mesh GLBs (no `*_limbs.glb` node names needed).

Existing hooks:
- **`DismemberPool.throw_limb(at, impulse, limb_glb_path, color, scale_mult, limb_node_name)`**
  (`aether/scripts/ai/dismember_pool.gd`) resolves any GLB path via `_resolve_limb_mesh`
  (`AssetResolver.get_path_for_role("generated.gore_dismember.ragdoll_limb_arm")` returns the LOD0 GLB).
  Pass the role path; `limb_node_name` can stay `""` for single-mesh GLBs. Color is a tint
  (vertex-color material is shared); pass `Color.WHITE` or a palette tint.
- **`PlateDebris.ROLES`** (`aether/scripts/vfx/plate_debris.gd`) is a fixed array of 6 cracked-plate
  roles; append `generated.gore_dismember.ragdoll_armor_chunk`, `ragdoll_helmet_cracked`,
  `ragdoll_trophy_hand`, `ragdoll_boot_chunk` as extra flying armour chunks (pool count grows with
  the stock; the chunks are much smaller than the boss plates, so keep boss plates first).
- **`DismemberModifier.attach_stump_cap()`** currently builds a `SphereMesh` stump cap; optionally
  mount `generated.gore_dismember.ragdoll_stump_cap` (via `HeroGear.load_piece` / `Identity.model`)
  on the surviving parent bone instead of the primitive sphere (keep the sphere fallback).
- **COOKED_ARMOR_DESIGN.md** (`§3–§5`, once implemented) calls for torn-off plate meshes; these 8
  chunks are the natural debris set for ragdoll limb loss and the "plates rain" beat.
- `RagdollPool` is capsule-only (no mesh swap) — leave it; `DismemberPool` is the limb visuals hook.

---

## 3. `breakables_more_a` + `breakables_more_b` (8 = 4 pairs) — village breakables

Pairs (reciprocal `break_pair` in both sidecars, intact `solid: true`, broken `solid: false`,
floor origin/footprint matched ±15%):
- `breakables_more_a`: `break_bench_intact`/`break_bench_broken`, `break_chair_intact`/`break_chair_broken`
- `breakables_more_b`: `break_stall_intact`/`break_stall_broken`,
  `break_lantern_intact`/`break_lantern_broken` (`break_lantern_intact` has an amber `emissive_slot`
  node; broken has none — no glow)

Existing hook (`aether/data/dressing.json` + `SlapstickProp`):
- Add the 4 intact IDs to `"slapstick": {"kinds": {...}}` with value `"break"`:
  `break_bench_intact`, `break_chair_intact`, `break_stall_intact`, `break_lantern_intact`.
  `SlapstickProp._ready()` automatically loads the partner via
  `Dressing.make_prop(prop_id.replace("_intact", "_broken"), false)` and shows it on break
  (all 4 broken IDs share the exact `_intact`→`_broken` naming, so no extra code is needed). Both
  halves must be `_eligible` (add both folders to `folders`; `make_prop` also checks `place == "floor"`).
  On break, `_wreck()` hides the intact art and shows the broken model post-collision.
- Add intact IDs to `"slapstick"."sites"` (and/or `"accents"`) sparingly:
  - `home_village` / `village` / `market_town` / `human_haven`: `break_bench_intact`,
    `break_stall_intact`, `break_lantern_intact`, `break_chair_intact`
  - `farmstead`: `break_bench_intact`, `break_chair_intact`
  - keep counts as-is (`count` per site) so placement density and 4000 ms budget stay unchanged.
  - `Dressing._place_slapstick` avoids roads and uses footprint radius + 1 m, so 2.4 m stalls fit
    the 42 m home village and ~28–36 m sites; check one island seed after adding.
- Optional: in `SlapstickProp._break()` the aether bonus check only names `break_pot_intact` /
  `break_crate_intact`; add the new IDs there if these should drop aether too.
- Do **not** add the `_broken` halves to pools (they are only swapped in by `SlapstickProp`).
- `break_lantern_intact` `emissive_slot` node is not auto-lit by `Dressing`; add a small lamp
  `OmniLight3D` via the existing `WorldGenerator._light_post()` pattern or leave the authored glow
  as-is.

---

## 4. `slapstick_more_a` + `slapstick_more_b` (8 props) — comedy props that answer back

`slapstick_more_a`: `slap_giant_mallet` (2.4 m, solid), `slap_banana_peel` (0.5 m, non-solid),
`slap_trampoline` (2.8 m, solid), `slap_launch_spring` (1.2 m, solid).
`slapstick_more_b`: `slap_padded_post` (2.4 m, solid), `slap_water_spray` (1.8 m, solid),
`slap_helmet_launcher` (1.6 m, solid), `slap_comedy_button` (1.2 m, solid).
All `theme: "village"`, `wave: 3`, floor-grounded, palette sat ≤ 0.62.

Existing hooks (`dressing.json` `slapstick` + `SlapstickProp` kinds: `bounce`, `glove`, `break`,
`coop`, `hay`, `anvil`):
- `slap_trampoline` → kind **`bounce`** (2.8 m crate-lid spring pad; add
  `game_config.json` `slapstick.bounce_m_s.slap_trampoline` e.g. 13–15, and optionally `bounce` sfx).
  Note `SlapstickProp._meet_hero` bounces when hero is descending within 0.6 m of `top()` (0.88 × 1.0 m
  collision top) and `_over` 42% footprint; pad top shape fits.
- `slap_padded_post` → kind **`bounce`** (soft padded column) or add a new `"post"` kind later; bounce
  works with its 0.94 m footprint.
- `slap_giant_mallet`, `slap_launch_spring`, `slap_helmet_launcher`, `slap_comedy_button`,
  `slap_banana_peel`, `slap_water_spray` do not match existing kinds one-to-one. Suggested wiring
  pass (small additions to `SlapstickProp`): add kinds e.g. `"mallet"` (swing/knockback like the
  existing glove `_pose`/`_strike` but sideways/timed), `"launch"` (launch spring/helmet launcher:
  upward + forward impulse via `hero.apply_external_impulse(..., "bounce")`), `"slip"` (banana peel:
  one-shot ragdoll/launch via `GameEvents` or `hero.apply_external_impulse`), `"spray"` (water burst
  + knockback), `"button"` (comedy trapdoor/launch). Until those exist, at minimum map the two
  bounce-compatible props and place the rest as plain decor via `accents`/`site` pools (their
  existing solid collision box comes for free from `Dressing.make_prop`).
- Add IDs to `slapstick.kinds`, `slapstick.sites` (e.g. `home_village`, `village`, `market_town`,
  `farmstead`, `human_haven`, `orc_hold`) and `accents` sparingly; keep `count` per site and remember
  `SlapstickProp.num("max_props", 60.0)` caps reacting props per island (`_may_react`).
- Optional ~2.4–2.8 m pieces (`slap_giant_mallet`, `slap_trampoline`) read best as rare accents,
  not dense site pools; `slap_banana_peel` is small and `solid: false` — place on paths/courtyards.
- No `emissive_slot`/`spin_pivot` nodes in this lane; no new network state (SlapstickProp already
  handles host authority and `late_sync` for breakables only).

---

## 5. `giant_flora_a1`, `giant_flora_a2`, `giant_flora_b1`, `giant_flora_b2` (16 oversized plants)

- `giant_flora_a1`: `giant_pitcher_plant` (3.0 m), `giant_dandelion` (2.4 m), `giant_orchid` (3.0 m), `giant_bulb` (2.2 m)
- `giant_flora_a2`: `giant_thistle` (2.5 m), `giant_seed_head` (3.0 m), `giant_moss_mound` (2.5 m wide), `giant_reed_cluster` (3.2 m)
- `giant_flora_b1`: `giant_glow_cap` (4.0 m, `emissive_slot`), `giant_spore_pod` (2.8 m, `emissive_slot`), `giant_tendril` (4.0 m), `giant_root_arch` (5.0 m, passable 2.4×2.6 m opening)
- `giant_flora_b2`: `giant_bracket_fungus` (3.0 m), `giant_vine_curtain` (5.0×2.3 m, `solid: false`, central pass-through gap), `giant_crystal_lotus` (2.6 m, cyan `emissive_slot`), `giant_cattail` (3.2 m)

All `theme: "wild"`, `wave: 3`, floor-grounded, world palette (sat ≤ 0.62 even in glow nodes),
closed solids.

Existing hook: `aether/data/dressing.json` `"region_giants"` (one array per biome 1–4:
sunlit / basalt / crystal / ash) and `"giants_per_biome": 3`. `Dressing.dress_region()` picks
`giants_per_biome` random giants per biome with `clearance = 4.0 m` and calls
`make_prop(id, bouncy, bouncy)` where `bouncy` is true only when `slapstick.kinds[id] == "bounce"`;
other giants are visual-only (no collider). Suggested per-biome additions (keep 3 picks/biome so
generation cost does not grow; pick overlap is random):
- sunlit (1): `giant_dandelion`, `giant_pitcher_plant`, `giant_orchid`, `giant_reed_cluster`, `giant_bulb`
- basalt (2): `giant_thistle`, `giant_seed_head`, `giant_tendril`, `giant_bracket_fungus`, `giant_root_arch`
- crystal (3): `giant_glow_cap`, `giant_crystal_lotus`, `giant_spore_pod`, `giant_orchid`
- ash (4): `giant_bracket_fungus`, `giant_tendril`, `giant_cattail`, `giant_seed_head`, `giant_root_arch`
- `giant_moss_mound` → add `"slapstick": {"kinds": {"giant_moss_mound": "bounce"}}` (reads as a soft
  bounce-pad mound, like the existing `giant_mushroom` bounce); `giant_vine_curtain` has
  `solid: false` and a passable gap — visual only. For solid scenic pieces with collision, a small
  extension to `dress_region` (e.g. per-id solid list or a `region_solids` pass with clearance 5–6 m
  and `make_prop(id, true, false)`) is the clean option; keep the generation budget in mind.
- `giant_glow_cap` / `giant_spore_pod` / `giant_crystal_lotus` have `emissive_slot` nodes; Dressing
  does not animate them — optional shader pulse or leave authored emissive. World saturation limit
  already enforced by `check_asset`.
- Large pieces (4–5 m) need clearance ≥ footprint/2 + 0.5; `dress_region` uses fixed clearance 4.0 m
  for the giants pass and `_spot_in` ensures they sit off fields/sites; `giant_root_arch` (5.2 m wide)
  and `giant_vine_curtain` (2.3×1.5 m) are best as rare picks, not every island in dense clusters.

---

## 6. `landmarks` (8 big scenic pieces)

`landmark_aether_crash_pod` (3.5 m, half-buried), `landmark_hero_statue` (4.5 m, original generic
hero, no Marvel likeness), `landmark_broken_gate` (5.3 m, opening passable), `landmark_offering_bowl`
(1.6 m), `landmark_world_tree_stump` (6.0 m), `landmark_sky_hook` (7.0 m), `landmark_old_banner`
(5.0 m), `landmark_meteor_shard` (2.8 m). All `theme: "wild"`, `wave: 3`, floor-grounded, world palette.

Existing hooks — two clean options (do not invent a new save system):
1. **Dressing rare scenic picks (lowest risk):** add them to `dressing.json` `"region"` pools (12
   picks per biome, clearance 2.5 m, visual-only unless `bounce` kind) or better add a new
   `"region_landmarks"` pass in `Dressing.dress_region()` with 1–2 picks per biome and clearance
   5–6 m (the 5–7 m pieces are much bigger than the `region` pass expects). `make_prop(id, true,
   false)` gives a collision box for `solid: true` > 0.55 m; keep `landmark_broken_gate` opening clear
   when choosing its yaw (opening faces along the asset's Z axis; rotate freely on open ground).
2. **IslandPlan landmark system (once-each naming):** `IslandPlan.assets()` reads
   `aether/data/site_assets.json`; entries with `"kind": "landmark"` are placed once per island by
   `_find_spot` (radius from `size_m`, `biomes: [...]`), and `WorldGenerator._build_site` builds them
   through `_prop(type)` → `Identity.model(entry["scene"], size, tint)`. To use this path, add entries
   for the new IDs in `site_assets.json` pointing `"scene"` at the `_lod0.glb` (or a small `.tscn`
   wrapper) and set `kind: "landmark"`, `biomes` (e.g. `landmark_aether_crash_pod` [1], `landmark_meteor_shard`
   [2,4], `landmark_world_tree_stump` [1,3], `landmark_hero_statue` [1], etc.). This grows the island
   plan's placement count and generation time — measure `smoke_test --part=lobby` (≤ 4000 ms).
Recommendation: keep `landmark_offering_bowl` (1.6 m) as a `region`/site pick and the 2.8–7 m pieces
in the new rare `region_landmarks` pass (1–2 per biome max) so 63-seed island tests stay fast.
- No lights/pivots/emissives in this lane; all closed solids with `solid: true` except none false.
  `landmark_meteor_shard` has a storm-cyan vein as vertex colour only (not an emissive node).

---

## 7. `festival_a` + `festival_b` (8 fairground pieces)

`festival_a`: `festival_ring_toss` (2.0 m), `festival_scoreboard` (2.4 m, blank pictogram counter, no
digits), `festival_strength_bell` (4.5 m mallet+bell), `festival_cheer_stand` (4.3 m two-tier timber
stand).
`festival_b`: `festival_confetti_cannon` (1.7 m), `festival_podium` (3.1 m three-step plinth),
`festival_flag_bunting` (6.3 m span, `solid: false`, rope at ~3.2 m), `festival_prize_shelf` (2.0 m).
All `theme: "village"`, `wave: 3`, floor-grounded, world palette, no text/letters/digits.

Existing hooks:
- **Home-village dressing:** add festival pieces sparingly to `dressing.json` `site.home_village`
  (and `market_town`/`village` for festivals) or `accents`: `festival_prize_shelf`,
  `festival_ring_toss`, `festival_scoreboard`, `festival_strength_bell`, `festival_cheer_stand`,
  `festival_podium`, `festival_confetti_cannon`; `festival_flag_bunting` has `solid: false` and a
  high rope — place as a rare accent/ceremony prop, not in dense site loops (spacing radius uses
  max(x,z)*0.5 ≈ 3.2 m). Keep site `count` unchanged so site layouts and generation time stay stable.
  `SlapstickProp` kinds are optional; `festival_ring_toss` / `festival_strength_bell` /
  `festival_comedy_button`-style interaction is future gameplay.
- **Village growth (`WorldGenerator.grow(count, instant)`):** growth pieces come from
  `data/settlement_templates.json` layout entries carrying `"after": <beaten boss count>` and
  `WorldGenerator._build_settlement()` → `_growth` → `_place_piece()` (which resolves
  `IslandPlan.assets()[id]` from `site_assets.json`). To make festival gear appear as the village
  grows, add a small "festival green" layout piece or a `_growth`-style call that places
  `festival_podium` / `festival_cheer_stand` / `festival_flag_bunting` after N bosses (needs a
  `site_assets.json` entry and `_place_piece` to accept the GLB scene). Keep names stable
  (`<id>_<i>`) and deterministic per seed; no save state needed (rebuilt from the ledger like
  `grow()`).
- **Victory / report-card ceremony:** `aether/scripts/ui/recap_card.gd` + `cooked_cards.gd` /
  `cooked_ledger.gd` (Stage 6d) present the end-of-run card; stage `festival_podium`,
  `festival_confetti_cannon`, `festival_flag_bunting` and `festival_prize_shelf` around the
  ceremony/recap staging (visual staging only; `Identity.model` + `ArtStyle.dress`; no new physics).
  `festival_scoreboard` is the natural blank pictogram board for the per-player report card stats.
- `upgrade_watchtower_brazier`-style lamps: no emissives in the festival lanes.

---

## 8. `village_upgrades` (8 service buildings/props)

`upgrade_forge_bellows` (2.2 m, `emissive_slot`), `upgrade_granary_sacks` (2.0 m),
`upgrade_healer_herb_shelf` (2.2 m), `upgrade_tavern_garden` (3.1 m),
`upgrade_barracks_rack` (3.0 m), `upgrade_workshop_bench` (2.6 m),
`upgrade_shrine_offerings` (2.0 m), `upgrade_watchtower_brazier` (2.4 m, `emissive_slot`).
All `theme: "village"`, `wave: 3`, floor-grounded, world palette.

Existing hooks:
- **Site dressing:** add upgrades to `dressing.json` `site.home_village` (and `village`,
  `farmstead`, `market_town`, `human_haven`, `mining_camp` as appropriate) or to `people.home_village`
  (the `people` pool is placed first, never left to chance). Sizes 2.0–3.1 m; `Dressing._stand`
  spaces by footprint radius + 0.45 m and `_place_slapstick` avoids roads; keep `target` count and
  generation time unchanged (baseline 3602 ms ≤ 4000 ms).
- **Growth hook:** for upgrades that should appear as the village grows with bosses, use
  `WorldGenerator.grow(count, instant)` / `_growth` entries with `"after": N`
  (`data/settlement_templates.json` pieces + `site_assets.json` entries) or call a small
  upgrade-placement helper from `grow()` that `Dressing.make_prop`s a deterministic upgrade set at
  fixed village-side spots (same order every peer). `grow()` is already called on every peer from
  the ledger; no new network/save state is needed.
- **Light/glow:** `upgrade_forge_bellows` and `upgrade_watchtower_brazier` have `emissive_slot`
  nodes (warm embers). Optional: create an `OmniLight3D` parented to the prop near the emissive
  node using the `WorldGenerator._light_post()` pattern (skip on dedicated server); keep lights
  few (home village only) for quality/perf.
- **Service identities:** pair with the village growth/hud by function — forge bellows beside the
  forge/workshop, granary sacks at the storehouse, herb shelf at the healer hut, tavern garden near
  the tavern, barracks rack near the hall/barracks, shrine offerings near the shrine, watchtower
  brazier at the watchtower (fixed offsets tuned after placement, deterministic).

---

## 9. Suggested order & gates after wiring

1. `aether/data/dressing.json` folders + pool additions (breakables, slapstick, flora, festival,
   landmarks, village upgrades); `SlapstickProp` kinds if adding new slapstick behaviors.
2. `hero_alt_gear` alt swaps in the 6 hero animators + shared pieces in `HeroGear`/`warmup`.
3. `gore_dismember` in `DismemberPool` (`throw_limb` role paths), `PlateDebris.ROLES`, optional
   `DismemberModifier.attach_stump_cap` model swap.
4. Ceremony/victory staging for festival pieces only if in scope for the pass.
5. Run: `godot --headless --path aether --import` (only after assets idle),
   `godot --headless --path aether res://tools/parse_check.tscn`,
   `timeout 130 godot --headless --path aether res://tools/smoke_test.tscn -- --part=lobby`
   (record deterministic world ms, must be ≤ 4000 ms), `--part=world`, `--part=fight` if hero/combat
   touched, `node run.mjs islands`, `node assets/tools/asset-pipeline/check-catalog.mjs`.
6. Commit wiring separately from assets; do not merge `main`; leave Wave 3 assets untouched.
