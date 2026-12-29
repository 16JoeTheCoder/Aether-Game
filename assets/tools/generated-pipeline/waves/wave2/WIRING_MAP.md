# Wave 2 wiring map — Living World & Airfield (for the Opus 5.6 Stage 3 pass)

**This session did NOT touch game code.** Wave 2 delivered assets, sidecars, the regenerated
`aether/data/generated_assets.json` + `aether/data/asset_catalog.json` roles and the Godot import.
Everything below is the wiring brief for the later Opus pass. All assets are reachable as
`generated.<folder>.<id>`; sidecars carry `theme` (`elf_grove`, `orc_hold`, `human_haven`,
`mining_camp`, `village`, `airfield`, `wild`), `tags`, `size_m`, `place`, `solid`, `break_pair`.

Game rules that always apply: strictly typed GDScript; `Identity.model(path, size, Color.WHITE)` /
`AssetResolver` roles (no compile-time `preload()` of generated files); deterministic placement from
seed/plan; `NetManager.is_dedicated()` builds no art; no late-sync state for static dressing;
generation ≤ 4000 ms; missing files never crash; do not modify the 241 imported asset folders or game
code outside the minimal wiring.

---

## 1. `aether/scripts/world/dressing.gd` — pools & eligible folders

Current facts:
- `OUTDOOR_FOLDERS` = `["world_slots", "yard_street", "small_creatures", "village_life", "nursery",
  "story_props"]`; `_eligible(id)` requires the folder in this list AND `place == "floor"`.
- `THEME_POOLS` already keys `elf_grove`, `orc_hold`, `human_haven`, `home_village`, `mining_camp`,
  `lair`, `outpost`, `village`, `farmstead`, `market_town`, `sanctuary`, `border_fort`.
- `REGION_POOLS` is indexed by biome `[1..4]` (sunlit / basalt / crystal / ash), 8 scenic picks + 3
  critters per cell.
- `Dressing.make_prop(id, with_collision)` handles LOD0 (< 44 m) / LOD1 (< 290 m), `ArtStyle.dress`,
  collision box for `solid` pieces > 0.55 m.

Add the new folders to `OUTDOOR_FOLDERS` (existing pools reference explicit IDs, so adding folders
cannot change current placement until new IDs are added to pools): `race_elf`, `race_orc`,
`race_human`, `race_dwarf`, `village_life_a`, `village_life_b`, `airfield_a`, `airfield_b`,
`plane_kit_a`, `plane_kit_b`, `super_nature_a`, `super_nature_b`, `breakables_pairs`,
`slapstick_toys`. (Do **not** add `hero_*`/`lair_*`/`colossus_plates`; they are not land dressing.)

Suggested pool additions (keep entries ≤ existing density; dedupe vs the 241 pool IDs, e.g. existing
`village_life` folder IDs are different from `village_life_a`/`_b`):
- `elf_grove`: `elf_waystone`, `elf_star_lantern`, `elf_leaf_banner`, `elf_moon_basin`,
  `elf_seed_rack`, `elf_standing_shrine`, plus suitable village props (`elf_living_arch` only as a
  low-count accent — its 4.8 m footprint is large; prefer it in a separate rare/grove-centre pick).
- `orc_hold`: `orc_totem`, `orc_war_banner`, `orc_hide_rack`, `orc_spiked_fence`, `orc_forge_anvil`,
  `orc_champion_post`, `orc_weapon_pile`, plus rough camp/farm props (existing `campfire_ring`,
  `hay_stack`, etc.).
- `human_haven`: `human_bell_frame`, `human_market_sign`, `human_ale_rack`,
  `human_town_noticeboard`, `human_plough`, `human_well_shrine`, `human_gravestone_pair`, plus
  market/farm props.
- `home_village` / `mining_camp`: `dwarf_mine_winch`, `dwarf_ore_cart`, `dwarf_rune_anvil`,
  `dwarf_brew_vat`, `dwarf_deep_lamp`, `dwarf_mining_stack` where appropriate (mining_camp: winch,
  ore cart, deep lamp, mining stack, rune anvil; home_village: brew vat, deep lamp, rune anvil).
- Generic `village` / `farmstead` / `market_town`: suitable `village_life_a` + `village_life_b` props
  (`training_dummy`, `wrestling_ring_post`, `trophy_cabinet`, `hero_wanted_board`, `village_bell`,
  `clothesline`, `birdhouse_tower`, `festival_long_table`).
- `slapstick_toys`: `slap_spring_glove`, `slap_bounce_pad` as rare comedy accents (not every site).
- `super_nature_a` / `super_nature_b`: add the 8 oversized pieces across `REGION_POOLS` (e.g. 2 per
  biome, avoiding overlap with current scatter): sunlit — `giant_sunflower`, `giant_fern`,
  `giant_clover_patch`, `giant_grass_clump`; basalt — `giant_bramble`, `giant_creeper_root`,
  `giant_pod_plant`; crystal — `giant_luminous_mushroom`, `giant_fern` etc.; ash — `giant_pod_plant`,
  `giant_creeper_root`. Big footprints (2–4.8 m) are handled by `_size_of` spacing and the
  `clearance` argument of `_dress_spot` — consider only picking them for the region scenic loop and
  keeping them out of dense site pools. Check generation stays under the 4000 ms gate.

`Dressing.dress_region` currently picks 8 random props from `REGION_POOLS[biome-1]` via `_eligible`;
`Dressing.dress_site` picks `clamp(radius*0.48, 7, 20)` (5 for `lair`/`outpost`). No new network/save
state: placement stays deterministic from the seed.

---

## 2. Airfield (`airfield_a`, `airfield_b`, `plane_kit_a`, `plane_kit_b`)

**No `airfield` site kind exists in this branch.** `WorldGenerator._build_site` (`world_gen.gd`)
matches kinds `village`, `settlement`, `lair`, `outpost`, `poi` and falls back to a plain prop; site
kinds generated in `IslandPlan` are `village`, `settlement`, `lair`, `outpost`, `poi`, `landmark`,
`water`, `bridge`. There is no hangar/runway/plane site and no `plane_*` assembly system.

Do not invent a whole new gameplay site in the wiring pass. Hooks for later:
- If an airfield site kind is added later (island site spec `{"kind": "airfield", "type": ...}`),
  build a flat apron and dress it from `airfield_a` (windsock, 4–6 runway_edge_light, runway_strip_marker
  strips in a line, fuel drums) + `airfield_b` (hangar frame at the head, control tower, tool cart,
  repair crane), all grounded `place: "floor"`.
- Plane assembly (Stage 6c) attachment pieces: `plane_cockpit_frame` (core), `plane_seat` (inside
  cockpit), `plane_ramp` (rear hinge edge at +Z of frame), `plane_prop_engine` (front -Z of nose),
  `plane_wing_brace` (strut from cockpit/lower wing), `plane_cockpit_frame` + `plane_wing_brace` fit,
  `plane_cargo_straps` (floor cargo bay), `plane_wreck_tail` / `plane_wreck_wing` (wreck variants).
  Sidecar sizes give the footprints; no sockets are baked into the plane kit beyond origin/orientation
  (front -Z, min_y = 0).
- Optional low-risk dressing hook: an `airfield_a`/`airfield_b` prop pool for `home_village` was
  judged likely to read badly (a windsock/hangar in the home village) — prefer leaving airfield props
  unplaced until the real site exists; if a placeholder is wanted, use only `airfield_fuel_drums`,
  `airfield_tool_cart`, `airfield_repair_crane` near the dwarf mining camp, not the runway pieces.

---

## 3. Breakables (`breakables_pairs`)

Pairs: `break_barrel_intact`/`break_barrel_broken`, `break_crate_intact`/`break_crate_broken`,
`break_pot_intact`/`break_pot_broken`, `break_sign_intact`/`break_sign_broken` (same origin/footprint,
matching palette; each sidecar has `break_pair` set to its partner id; intact `solid: true`, broken
`solid: false`).

Existing gameplay system for destructibles is `aether/scripts/world/destructible_scatter.gd`
(`DestructibleScatter`, MultiMesh + `ScatterProp`, host-authoritative `GameEvents.prop_destroyed`,
`late_sync` + `get_save`/`load_save`). Wiring the generated pairs into a real breakable system is a
later gameplay pass, not static swaps.

If a purely decorative placement is wanted before then: add only `break_*_intact` IDs to a small
"village clutter" pool (sparingly), never both halves, and never fake destruction by swapping static
models. Recommended: defer until the breakable state hook exists for `ScatterProp` (replace
scatter's primitive shape with the intact/broken pair, show broken variant on `_on_prop_destroyed`).

---

## 4. Gates after the Opus Wave 2 wiring

`godot --headless --path aether res://tools/parse_check.tscn`;
`timeout 130 godot --headless --path aether res://tools/smoke_test.tscn -- --part=lobby` (generation
≤ 4000 ms); `--part=world`; `node run.mjs islands`; `node assets/tools/asset-pipeline/check-catalog.mjs`.
Commit wiring separately from assets; do not merge `main`.
