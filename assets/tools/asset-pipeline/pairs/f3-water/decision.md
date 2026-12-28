# Pair F3 (Water / Sea prop set) — decisions, contracts and rebuild notes

Branch `pass2/f3-water` (forked from `pass2/f2-world-b` at `0229d79`). Exclusive worktree
`/home/main/Documents/Aether-Game-worktrees/f3-water`. No gameplay scripts, no `aether/data/asset_catalog.json`,
no existing f2 files, no build-pack files touched. Everything new lives under `pairs/f3-water/`,
`assets/models/pairs/f3-water/` (layer 1) and `aether/assets/models/pairs/f3-water/` (Godot deliverables).

## 1. File map

| What | Where |
| :--- | :--- |
| Library (self-contained) | `pairs/f3-water/lib_water.mjs` — primitives re-exported from `gate/lib_gate.mjs` + adapted `pairs/f2-world-b/lib_world.mjs` helpers (`addLathe`, `addRing`, `addTaper`, `addRock`, `writeGlbEx`, `tscn`, `emitAsset`, `reportRow`) + water-specific helpers |
| Builder entry | `pairs/f3-water/build_water.mjs` — `all \| shipwreck \| arch \| seastack \| dock \| lily \| statue \| debris \| buoy \| obelisk \| coral` (or the full asset id) |
| Per-asset modules | `pairs/f3-water/assets/{shipwreck,arch_ruin,sea_stack,dock_ruin,lily_cluster,statue_head,driftwood,buoy,obelisk,coral}.mjs` — each exports `DEF { id, rootName, kind, name, budget, lod1Budget?, lodDist, glowEmissive?, meta, build }` |
| Validator | `pairs/f3-water/validate_f3_water.mjs` → `validation_report.json` + per-asset `<id>_validation.json` |
| Docs | `pairs/f3-water/decision.md`, `log.md`, `WATER_OBJECTS.md` |
| Renders (31 PNGs) | `pairs/f3-water/renders/` — `<id>_quad.png` + `<id>_lod1_quad.png` for all 10, plus iso/hero views |
| Layer-1 intermediates | `assets/models/pairs/f3-water/<id>/` (`*_lod0.glb`, `*_lod1_raw.glb`, `*_lod1.glb`, `.tscn`, `.json`) |
| Godot deliverables | `aether/assets/models/pairs/f3-water/<id>/` (`*_lod0.glb`, `*_lod1.glb`, `*.glb.import`, `<id>.tscn`, `<id>.json`, `<id>_validation.json`) |

## 2. Waterline convention (the core contract of this pair)

- **`y = 0` is the water surface** for every asset. In game every scene is placed with its origin at
  `WorldGenerator.WATER_Y = -2.0` (see `aether/scripts/world/world_gen.gd`: sea plane at `WATER_Y = -2.0`,
  world floor at `y = -18`).
- Geometry extends **below** `y = 0` (`submerged_depth_m`, 0.47 m for the lily pads up to 2.41 m for the
  dock piles) and **above** it (`height_above_water_m`). `emitAsset` does **not** snap anything to ground
  (unlike f2); instead it throws if nothing is submerged (`minY > -0.3`), if the depth exceeds the 4.4 m
  seabed guard, or if nothing rises above water (`maxY < 0.5`).
- Every asset metadata JSON records: `waterline_y: 0.0`, `submerged_depth_m`, `height_above_water_m`,
  `bounds_min/max`, `size`, `footprint { width, depth, note }`, `region_tag`, `silhouette_note`,
  `waterline_story`, `placement` (mentions `WATER_Y`), `colliders_note`, `swim_through[]`, `lod_note`.
- **Waterline styling** is produced by a post-process (`addPatina` in `lib_water.mjs`) applied to every
  vcol mesh (never to glow meshes):
  - algae / slime green-teal band with a noisy top edge around `y = 0 .. bandTop` (0.32–0.46 m),
  - soaked darkening + deep teal blend below `y = 0` down to `deepY` (0.6–1.2 m),
  - patchy pale **barnacle crust islands** in the splash zone (`crustMin .. crustMax`, quantised spatial
    noise so whole triangles flip to crust → flake-like patches).
  Authored details sit on top: hanging kelp ribbons (`seaweedStrand`), explicit barnacle bump clusters
  (`barnacleCluster`), moss cushions (`mossBlob`), coral (`coralBranches`), crystals (`crystalCluster`).
  Deliberately "floating" surfaces that should keep their own colour (shipwreck interior flood water,
  sea-stack tide pool, lily pads/flowers) are built AFTER the patina or from clean palettes.
- Front/approach: `+Z` is the front for arch ruin, statue head, lily cluster, dock sea end (`-Z` shore end),
  obelisk pedestal front; shipwreck bow is `+X` (yawed 20°).

## 3. Material strategy (vcol contract, same as gate / f2)

- **Default: one material `world_vcol`** — white `baseColorFactor`, metallic 0, roughness **0.80**, no
  textures/images/samplers; all colour is linear `COLOR_0`. Pure-vcol assets: `shipwreck_boat`,
  `sunken_arch_ruin`, `sea_stack_cluster`, `dock_ruin`, `lily_reed_cluster`, `drowned_statue_head`,
  `driftwood_debris`, `coral_crystal_garden`.
- **Documented 2-material emissive accent** (`world_glow`: white base factor, roughness **0.72**, metallic 0,
  per-asset `emissiveFactor`) only where a real native glow is the point:
  - `tide_lantern_buoy` — `[0.45, 0.86, 1.0]` (matches the f2 crystal spire / waypoint beam cyan); glow mesh =
    faceted aether gem, inner orb, 2 halo rings, 4 shards, 4 float glyph studs.
  - `sunken_obelisk` — `[0.35, 0.85, 1.0]`; glow mesh = rune glyph bars (2 faces), dangling spine strips,
    collar band, pedestal rune strip, fallen-tip runes.
  - Both ship a separate `*_glow` node in LOD0 and keep the 2 materials in LOD1; the validator enforces
    material count = 2, `world_glow` present with the exact emissiveFactor, roughness 0.72, and a
    `materials_note` in metadata. **Review renders for these two omit `--vcol`** (as f2 landmarks do).
- `dock_ruin` keeps **pure vcol**: its lantern lamp is bright vertex-coloured amber glass
  (`#ffd76a / #ffb43c / #fff0b8`, documented in `emissive_note`), so `--vcol` renders work. `sunken_arch_ruin`
  and `coral_crystal_garden` crystals are bright vcol (no emissive material).
- **LOD1**: authored, not decimated — the builder runs twice with `LOD.simple = true` (boxes lose bevels
  44→12 tris, lathes/blobs/tubes halve sides, detail branches drop), raw LOD1 is packed with
  `gltfpack -noq -kn -km -si 1.0` (frozen flags; never `-c/-cc/-cz`). Scenes show LOD1 at
  `visibility_range_begin` (45–140 m per asset).
- **Colliders**: axis-aligned box colliders only (`.tscn` `StaticBody3D` + `CollisionShape3D`/`BoxShape3D`,
  translation-only transforms, same format as f2). Boxes wrap **solid above-water parts**; every metadata
  JSON lists the intended `swim_through` parts (submerged bases, ropes, kelp, coral, loose debris…).
  `dock_ruin` decks are three contiguous walkable slabs with top at `y = +1.39`; `sunken_arch_ruin`
  plinth top and `sunken_obelisk` pedestal top are also walkable ledges.

## 4. Asset table (validator output)

| Asset | Kind / region | LOD0 tris / budget | LOD1 tris | LOD1 at | Height above water | Submerged | Footprint (X × Z) | Colliders | Materials |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: | :--- | ---: | :--- |
| `shipwreck_boat` | water_prop · SUNLIT_WILDS | 7 777 / 8 000 | 1 266 (≤ 2 500) | 75 m | +3.34 m | 1.79 m | 9.6 × 5.4 m | 6 | vcol |
| `sunken_arch_ruin` | water_prop · SUNLIT_WILDS | 6 655 / 8 000 | 764 | 90 m | +7.94 m | 1.64 m | 10.3 × 7.3 m | 8 | vcol |
| `sea_stack_cluster` | water_prop · BASALT_CANYONS | 4 582 / 7 000 | 1 180 | 140 m | +10.98 m | 2.40 m | 11.5 × 10.0 m | 5 | vcol |
| `dock_ruin` | water_prop · SUNLIT_WILDS | 4 775 / 5 000 | 597 | 70 m | +3.53 m | 2.41 m | 3.4 × 9.1 m | 6 | vcol |
| `lily_reed_cluster` | water_prop · SUNLIT_WILDS | 3 474 / 3 500 | 672 | 45 m | +1.51 m | 0.47 m | 4.9 × 3.6 m | 1 | vcol |
| `drowned_statue_head` | water_prop · SUNLIT_WILDS | 4 600 / 5 000 | 560 | 90 m | +2.34 m | 1.39 m | 5.3 × 4.7 m | 4 | vcol |
| `driftwood_debris` | water_prop · any | 2 098 / 3 000 | 520 | 45 m | +0.78 m | 0.69 m | 5.3 × 4.3 m | 3 | vcol |
| `tide_lantern_buoy` | water_prop · CRYSTAL_HIGHLANDS | 2 402 / 2 500 | 651 | 120 m | +3.00 m | 1.91 m | 3.5 × 2.2 m | 1 | vcol + glow |
| `sunken_obelisk` | water_prop · CRYSTAL_HIGHLANDS | 2 804 / 4 500 | 422 | 130 m | +4.52 m | 1.60 m | 5.4 × 3.7 m | 4 | vcol + glow |
| `coral_crystal_garden` | water_prop · CRYSTAL_HIGHLANDS | 3 052 / 4 000 | 318 | 70 m | +1.82 m | 0.60 m | 4.4 × 3.9 m | 3 | vcol |

## 5. Design choices per asset

- **`shipwreck_boat`** — a boat-frame scratch mesh (14 stations × 5 strakes × port/starboard, tables for
  beam/keel/sheer) is tipped into the water by one basis (pitch 11° bow-up, roll 24° onto starboard,
  yaw 20°) and translated so the starboard gunwale is awash and the starboard bilge is –1.7 m under.
  Port-side amidships breach + starboard bow shot-hole reveal 28 curved ribs, inner planking and a
  water-coloured flooded-interior plane solved analytically onto world `y = 0` (added after patina).
  Curved prow with carved head, snapped stern post + rudder, transom boards, thwarts (one snapped),
  keelson, snapped mast (iron bands, 5 splinters), lashed yard, 5 tattered solid-cloth sail strips
  hanging in world space (canvas → ochre stripe → sea-stained tip), 6 catenary rigging ropes + snapped
  trailing line, kelp, barnacle crust, floating broken crate + rope coil, sprung barrel, 6 planks, oar.
- **`sunken_arch_ruin`** — 3-course block plinth (lower two submerged, top +0.55 m), 3 fluted columns
  (A full + capital carrying the arch, B leaning 6° with snapped fracture crown, C stump), 6 surviving
  voussoirs of a 9-block semicircular arch ending in a ragged broken stub past the keystone (crown at
  ~+7.9 m), archivolt mouldings + keystone boss, toppled column of 4 drums + capital sliding off the
  front-right corner into the water (plus a rolled-off drum), fallen lintel with frieze grooves,
  fallen voussoir on the plinth, 4 coral clusters, cyan + violet aether crystal clusters, moss cushions,
  kelp, barnacle crust, 10 rubble chunks.
- **`sea_stack_cluster`** — 4 strata stacks (A 10.98 m, B 6.4 m, D 3.35 m, islet C 2.0 m with a
  tide-pool crown: raised rim, basin and teal water disc added after patina + starfish/shells), built by
  `addSeaStack`: ring profiles with a wave-cut waist at `y = 0` (0.72 R vs 1.32 R base), shelf lips,
  setback tiers, per-level radius jitter + sway, 10-bed strata colour cycle, overhang/undercut shading,
  craggy crown blocks; ledges, buttress fins, flank chips, 11 low half-submerged rocks, moss cushions
  and grass tufts placed on the setback shelves, pale guano-dusted uppers, barnacle crust at the undercut.
- **`dock_ruin`** — pier along Z (shore −Z, collapsed sea end +Z), deck at +1.38 m: 10 posts (2 snapped
  stubs with splinters, all leaning), 2 sagging stringers snapped early + dangling broken chunk, 14
  joists (2 collapsed at the end), 21 plank slots with 5 gaps, 3 half-planks with splintered ends,
  sagging/yawed planks, grain strips, flat nail quads, moss/rot smears, 3 low curb boards, 7 X-braces +
  snapped dangling brace, collapsed-end plank drooping into the water + floating plank, 2 bollards, 3
  hanging iron rings, rope coil + tail, post wraps, mooring line into the water, and a crooked lantern
  post (bent top, bracket, iron scroll brace) with an 8-facet glowing amber glass lamp in an iron cage
  (pure vcol).
- **`lily_reed_cluster`** — 10 notched lily pads (14-wedge fans with per-vertex radial gradients, 4
  palettes, raised veins, darker rims, undersides, submerged stems), 3 open water-lily blossoms (8+7+5
  cupped petals in 3 rings with pink/white gradients + faceted gold heart with 9 stamens) + 1 bud + 2 bud
  stalks, 4 reed/cattail clumps (up to 14 slender bent double-sided blades, 3 broad leaves, up to 3
  cattails each with brown seedheads + pale spike tips, root collars, short base blades).
- **`drowned_statue_head`** — upright local bust (cranium + back hair locks, face mass, cheekbones,
  temples, heavy brow beams, eyelid ridges, dark sockets + shadowed eyeballs + pupils, surviving nose
  bridge over a dark smashed cavity with pale chips + brow crack, moustache bars with drooping tips,
  down-turned lips with dark bite line, chin, 16 tapered beard wedge locks in 2 rows + chin locks,
  ears, 10-block crenellated crown band with a smashed gap + 5 battlement merlons (one snapped short),
  neck with crease ring, 2-tier plinth with moulding grooves) tipped 54° on its side (pitch −24°, yaw 22°)
  so crown/brow rise +2.34 m and plinth/beard/right cheek sit 1.39 m under; world-space kelp, moss on
  the top surfaces, barnacle clusters, 8 rubble chunks, broken plinth block, nose fragment + crown tooth
  in the shallows.
- **`driftwood_debris`** — sideways barrel + swamped upright barrel (tilted lids/interiors), tumbled
  open crate with loose lid slats + iron strap, 2.5 m snapped spar with rope wraps + splinters, 6
  drifting planks with grain/splinters, two rope tangles draped over barrel/crate + coiled loop, kelp,
  moss, barnacles.
- **`tide_lantern_buoy`** — 12-facet red/white painted float (plate variation), iron rub rail + 10
  rivets, deck cap, bronze mast + 2 guard rings with 4 spokes + ladder rungs, lantern housing (collar,
  4 curved ribs with studs, cap, finial spike, halo ring), cyan glow gem + orb + 2 halo rings + 4
  shards + 4 float glyph studs (`world_glow`), mooring eye, catenary chain with 8 collar sleeves to a
  half-buried anchor stone with iron ring, kelp, barnacles.
- **`sunken_obelisk`** — 27°-leaning 4-face square shaft (10 tapered bands, 2 carved dark rune channels,
  banding grooves, jagged broken crown with blobs + 4 shards), glowing rune glyphs (7 runes per face on
  ±Z + spine strips + collar band + pedestal strip + fallen-tip runes on `world_glow`), 3-block ×
  3-tier half-sunk pedestal with broken corner chunks, fallen pyramidion (block + 4-sided pyramid),
  7 rubble rocks, 2 broken shaft blocks, 3 coral clusters, cyan + violet vcol crystal clusters, moss,
  grass tufts, kelp, barnacles.
- **`coral_crystal_garden`** — 6 half-submerged reef rocks, 4 branching staghorn corals, 2 ribbed banded
  brain corals, 2 sea fans (8/7 overlapping rib webs + cross tubes + bright tips), 5-tube gold tube-coral
  rosette with dark mouths, teal anemone with 11 magenta-tipped tentacles, starfish, 4 shells, 3 aether
  crystal clusters (cyan ×2, violet ×1), kelp, moss, barnacles.

## 6. What not to touch when restyling

- `emitAsset` waterline checks, `MAT_VCOL` roughness 0.8 / white factor / metallic 0, the 2-material cap,
  `gltfpack` flags (`-noq -kn -km -si 1.0`), the metadata schema keys the validator reads, and the
  collider arrays/labels (validator checks counts and ranges). Keep `waterline_y: 0.0` and the
  `WATER_Y` mention in `placement`.
- Do not add a `world_glow` material to a pure-vcol asset (validator requires exactly 1 material) and do
  not remove it from `tide_lantern_buoy` / `sunken_obelisk`.
- Asset ids, region tags, layer-1 folder names and `RES_ROOT` stay as they are.

## 7. Rebuild / import / validate / render (cwd = worktree root)

```bash
node assets/tools/asset-pipeline/pairs/f3-water/build_water.mjs all          # or a key / asset id
godot --headless --path aether --import
node assets/tools/asset-pipeline/pairs/f3-water/validate_f3_water.mjs       # expect PASS 524/524
node assets/tools/asset-pipeline/verify-glb.mjs --profile vcol aether/assets/models/pairs/f3-water   # 20/20
# renders (pure vcol assets add --vcol; buoy + obelisk omit it to keep world_glow)
godot --path aether res://tools/viewer.tscn -- --model res://assets/models/pairs/f3-water/<id>/<id>_lod0.glb --camera quad --vcol --out <abs>/renders/<id>_quad.png
```
