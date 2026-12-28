# VILLAGE_LAYOUTS — Wave 1 world/village layout plan

Owned by **f1-world-a** (`build_village.mjs`). The live scene is
`aether/assets/models/pairs/f1-world-a/village_dwarf/village_dwarf.tscn` with metadata
`village_dwarf.json`; baked proof meshes `village_dwarf_lod0.glb` / `village_dwarf_lod1.glb` exist for the
viewer/validator only. Instances reference each asset's **stable `res://` `.tscn` scene** (never copied).

## Region tag

Dwarf village = `DWARF_VILLAGE` site tag inside the **SUNLIT_WILDS** ring
(`game_config.json → world.biome_rings[0]`, radii 45–250 m). `DWARF_VILLAGE` is not a biome id.

## `village_dwarf` — placed now (Wave 1)

Lot 48 × 44 m, pivot ground centre of the green/well at (0, 0). Two road gates: **+Z main road** (x ±2.8,
z 7.8..22) and **-X west road** (z ±2.4, x -24..-8.2); the perimeter barricade chain has matching gaps.

| Role | Asset: state | Placed | Tri LOD0 + LOD1 |
| :--- | :--- | :--- | ---: |
| Homes (gate `house_01`) | intact ×3, damaged ×1, destroyed ×1 | west (-15, 6.2, rotY 90), south (0, -15, 0), east (15, 1, 270), south-west damaged (-14.2, -6.6, 90), north-east destroyed (14.6, 11.4, 270) | 3×19 691 + 22 707 + 12 052 |
| Shrine | `dwarf_shrine : ruined_stone` | inner ring NW (-7.2, 11.4, rotY 180, door -Z) | 14 857 + 3 141 |
| Watchpost | `outpost_watchpost : rebuilt` | +Z entrance east of the main road (7.2, 16.4, rotY 180, ladder -Z inward) | 8 948 + 1 022 |
| Depot | `outpost_supply_depot : rebuilt` | inner ring SE (7.6, -11.2, rotY 0, open front +Z to green) | 11 924 + 1 128 |
| Green | `prop_well` at (0,0) + 4 × `prop_lantern_post` at (±5, ±5) facing the well | lanterns lit, shutters closed | 2 300 + 524; 4×708 + 4×110 |
| Banners | 3 × `prop_banner_post` | plaza road (-3.6, 16, 0), NW corner (-20.8, 20, 0), SE corner (20.8, -20, 0) | 3×284 + 3×106 |
| Barricade chain | 6 × `prop_barricade` | N edge ±4.4 (gap x -3.1..3.1), W edge z ±4.6 (gap z -3.3..3.3), S edge x ±8 | 6×570 + 6×96 |

**Totals:** 22 instances, 45 merged box colliders, **146 114 tris incl. LOD0+LOD1** (budget 150 000, headroom
3 886). Tri totals are verified against each source GLB and the baked proof GLBs by `validate_f1.mjs`.

## Past / future pair buildings — how A–E plug in (8 layouts)

Pair assets grouped: **A** = a1-homes (6 house types) + a2-civic (elder_hall, tavern, healer_hut; storehouse
reserved); **B** = b1-work-a (forge, aether_mine) + b2-work-b (workshop, market_stalls, granary, refinery);
**C** = c1-faith-a (church, chapel, bell_tower) + c2-defence (watchtower, wall_straight, wall_corner,
gate_house, gate_leaf); **D** = d-creatures (creature/mutation spawns); **E** = e1-dwarves (villager/crowd
spawns). D/E contribute spawn markers + NPC/critter placement only, never footprints.

The game's 8 site layouts are the 4 biome-ring villages × 2 (village + border outpost). Each has one live
layout JSON in f1-world-a; unplaced rows are swap-in plots, not new assets.

| # | Layout id | Ring / site | Placed now (Wave 1) | Swap-in later (pairs A–E) |
| :- | :--- | :--- | :--- | :--- |
| 0 | `village_dwarf` (**live**) | SUNLIT_WILDS ring 0, 45–250 m | gate house_01 states ×5; f1 shrine, watchpost, depot, well, lantern ×4, banner ×3, barricade ×6 | **Plot A** (SE, 17.5/-12.5, 8×7): elder_hall / tavern / storehouse (a2). **Plot B** (NE, 20.8/18.4, 5.2×5.2): forge / refinery (b1/b2). **Plot C** (NW, -15/18.8, 9×6): chapel / wall_straight / wall_corner / gate_house (c1/c2). D: 2–3 critter dens at perimeter. E: 8–12 dwarf villagers around green. |
| 1 | `village_wilds_hamlet` | SUNLIT_WILDS ring 0, 90–240 m | f1 `outpost_signal_post:rebuilt` + `prop_lantern_post` ×3 + `prop_banner_post` ×2 + `prop_barricade` ×4 | a1-homes ×4 (intact/damaged mix); a2 healer_hut; b2 market_stalls ×2 + granary. D: wilds critters. E: 4–6 villagers. |
| 2 | `village_canyon_camp` | BASALT_CANYONS ring 1, 250–440 m | f1 `outpost_supply_depot:rebuilt` + `outpost_signal_post:rebuilt` + `prop_barricade` ×6 | b1 forge + aether_mine; b2 workshop; c2 wall_straight/corner chain + gate_house (canyon gate); a1-homes ×2 damaged. D: canyon beasts. E: 4–6 miners. |
| 3 | `village_crystal_hold` | CRYSTAL_HIGHLANDS ring 2, 440–610 m | f1 `ruined_church` landmark + `dwarf_shrine` + `outpost_watchpost:rebuilt` + well + lantern ×4 | c1 chapel + bell_tower; a2 elder_hall; a1-homes ×2; c2 wall segments. D: highland creatures. E: 4–6 highlanders. |
| 4 | `village_ash_refuge` | ASH_RIFT ring 3, 610–750 m | f1 `ruined_church` + `outpost_watchpost:rebuilt` + `outpost_signal_post:rebuilt` + barricade ×6 | c2 full wall/gate ring + watchtower; a2 elder_hall/tavern (shelter); b2 refinery; a1-homes ×2 destroyed/damaged. D: rift creatures. E: 4–6 refugees. |
| 5 | `outpost_wilds_border` | SUNLIT_WILDS / BASALT border | f1 3 outposts (watchpost/depot/signal, broken or rebuilt per raid state) + props | c2 watchtower + wall_straight ×4; b2 granary small; a1-homes ×1. D: border pack. E: 2–4 guards. |
| 6 | `outpost_canyon_crossing` | BASALT / CRYSTAL border | f1 3 outposts + `prop_well` + barricades ×4 | b2 market_stalls ×3 + workshop; c2 gate_house/gate_leaf + walls; a2 storehouse. D: pack beasts. E: 4 traders. |
| 7 | `outpost_rift_picket` | CRYSTAL / ASH border | f1 `outpost_signal_post` + `outpost_watchpost` + barricades ×6 + banner ×2 | c2 wall_straight ×6 + watchtower; c1 chapel (field shrine); b1 forge; a2 healer_hut. D: rift scouts. E: 2–4 pickets. |

### Placement rules used across all 8 layouts
- All instances rotate in 90° steps so `xfBox` transformed box colliders stay exact; every building door faces a
  plaza/road (door clearance rectangle kept free of other footprints, roads and the green — validator-enforced).
- Village budget ≤ **150 000** tris including LOD0+LOD1; each swap-in plot is reserved in the layout JSON
  (`swap_in_plots`) and checked to be inside the lot and clear of every placed footprint, road and other plot.
- Pair C church/defence buildings reference `res://assets/models/pairs/pairs/<pair>/...tscn` once their pairs land;
  plot sizes above fit the c1/c2 footprints without moving the f1 skeleton (green, roads, shrine, watchpost, depot).
