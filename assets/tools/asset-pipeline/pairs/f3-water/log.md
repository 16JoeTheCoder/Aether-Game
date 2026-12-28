# Pair F3 (Water / Sea prop set) — build log

Branch `pass2/f3-water` (forked from `pass2/f2-world-b` @ `0229d79`). Worktree
`/home/main/Documents/Aether-Game-worktrees/f3-water`. All numbers below come from
`validate_f3_water.mjs` (`PASS 524/524`, `validation_report.json`), `verify-glb.mjs --profile vcol`
(20/20 GLBs) and `verify-png.mjs` (31/31 renders VALID).

## Build passes

| # | Command | Result |
| :--- | :--- | :--- |
| 1 | `godot --headless --path aether --import` (fresh worktree) | PASS — `.godot` generated |
| 2 | `node …/f3-water/build_water.mjs shipwreck` | PASS — 7 777 / LOD1 1 266 (then 7 799 → 7 777 after interior-water rework) |
| 3 | `node …/build_water.mjs arch` | PASS — 6 655 / 764 (after palette fix) |
| 4 | `node …/build_water.mjs seastack` | PASS — 3 710 → 4 411 → 4 582 / 1 180 (after strata + shelf/moss rework) |
| 5 | `node …/build_water.mjs dock` | PASS — 5 923 over budget → 4 687 → 4 775 / 597 |
| 6 | `node …/build_water.mjs lily` | PASS — 3 534 over budget → 3 474 / 672 |
| 7 | `node …/build_water.mjs statue` | PASS — 4 276 → 4 336 → 4 600 / 560 |
| 8 | `node …/build_water.mjs debris`, `buoy`, `obelisk`, `coral` | PASS — 2 098/520 · 2 402/651 · 2 804/422 · 3 034→3 052/318 |
| 9 | `node …/build_water.mjs all` | PASS — all 10 assets re-emitted deterministically |
| 10 | `godot --headless --path aether --import` | PASS — 20 `.glb.import` sidecars (10 × LOD0/LOD1) |
| 11 | `node …/validate_f3_water.mjs` | **PASS — 524/524 checks**, 10 assets, 31 renders inventoried |
| 12 | `node assets/tools/asset-pipeline/verify-glb.mjs --profile vcol aether/assets/models/pairs/f3-water` | **20/20 files passed** the vcol contract (exit 0) |
| 13 | `node assets/tools/asset-pipeline/verify-png.mjs assets/tools/asset-pipeline/pairs/f3-water/renders/*.png` | **31/31 VALID** 1280×800 8-bit RGB PNGs |

## Fix-ups during build (honest log)

- `lib_water.mjs`: `linearPalette` now skips nested objects (palettes with sub-palettes such as `sail`,
  `coral`, `pads`); `addRock` no longer clamps to a ground plane (rocks must sink); `emitAsset` replaced
  f2's ground snap with waterline guards (nothing submerged / nothing above water / depth > 4.4 m throw).
- `build_water.mjs`: CLI main check failed silently for relative paths → switched to
  `pathToFileURL(path.resolve(process.argv[1]))`.
- **shipwreck**: first interior flood plane clamped to the sheer, which turned it into a flat "lid" over
  the high side of the hull → rebuilt as a separate mesh emitted only for grid cells where the world
  `y = 0` plane lies inside the hull, and added AFTER the patina so it keeps a murky teal colour; sail
  back faces lightened so canvas reads from the shaded side.
- **arch ruin**: first render was blown-out pale mint (stone palette ~#9a9585 + `world_glow`-style top
  highlights + bright algae) → stone palette darkened to #4c4941..#7d786b, highlight mixes cut, algae/deep
  colours deepened; fixed a negative array index in step block selection; barnacle clusters shrunk and
  warmed.
- **sea stack**: (1) low-rock `addRock` colourFn mixed the face centroid as if it were a colour →
  rainbow blobs; now closes over the rock colour. (2) first stack profile read as smooth pale cones →
  re-profiled with wave-cut waist, shelf lips and setback tiers, 10-bed strata colour cycle (dark seams,
  ochre beds), 17% per-level radius jitter + centre sway, craggy crown blocks instead of cone tips and
  horn spikes, green-teal palette darker; moss/grass/guano/ledges/chips re-anchored on the new profile
  (some were previously buried inside the rock).
- **dock**: first build 5 923 > 5 000 → joists bevel 0 (flat boxes), 1 grain strip per plank, single-quad
  nails, 6 barnacle clusters, 2 post wraps, 3-segment stringers; palette darkened (wood/post/beam/weather),
  amber glass saturated, 2 curb boards added, lamp enlarged. Decorative moss/rot smears are colour on the
  plank top + a few moss cushions.
- **lily**: pad top fans were wound downward → reversed; ring/vein budget trimmed to fit 3 500; lamina
  stems/undulating rim kept.
- **statue**: `beam()` passed a blob-style colourFn to `addBeam` (addBox face-key object) → replaced with
  face-key colour function; head read as a "spiky tiki mask" in round 1 → crown spikes replaced by
  battlement merlons, eyes changed from white googly balls to dark socket + shadowed stone eyeball + small
  pupil, beard shrunk to 2 rows of 13 chunky locks over a solid beard mass, stone palette cooled/darkened,
  plinth shrunk and sunk (OFFy 1.34 → 0.79 → submerged 1.39 m), rubble base colours darkened.
- **obelisk**: stray placeholder line removed; kelp list nested-array bug fixed; shaft kept dark with
  bright cyan runes on ±Z faces + collar band.
- **coral**: sea-fan ribs widened and cross tubes brightened (fan web now solid rather than fishbone),
  pink fan kept at the `-Z` side (bright from the back view `iso_b`).
- `validate_f3_water.mjs`: `summarizeGlb` has no `samplers` count → `(counts.samplers ?? 0) === 0`;
  removed a nonsense always-true waterline check in favour of a metadata units/pivot check.

## Validation summary (10 assets, 524/524 checks)

```
ok   shipwreck_boat         LOD0  7777/8000  LOD1 1266  h=+3.34 m   submerged 1.79 m  size 9.6x5.4    colliders 6  mats 1
ok   sunken_arch_ruin       LOD0  6655/8000  LOD1  764  h=+7.94 m   submerged 1.64 m  size 10.3x7.3   colliders 8  mats 1
ok   sea_stack_cluster      LOD0  4582/7000  LOD1 1180  h=+10.98 m  submerged 2.40 m  size 11.5x10.0  colliders 5  mats 1
ok   dock_ruin              LOD0  4775/5000  LOD1  597  h=+3.53 m   submerged 2.41 m  size 3.4x9.1    colliders 6  mats 1
ok   lily_reed_cluster      LOD0  3474/3500  LOD1  672  h=+1.51 m   submerged 0.47 m  size 4.9x3.6    colliders 1  mats 1
ok   drowned_statue_head    LOD0  4600/5000  LOD1  560  h=+2.34 m   submerged 1.39 m  size 5.3x4.7    colliders 4  mats 1
ok   driftwood_debris       LOD0  2098/3000  LOD1  520  h=+0.78 m   submerged 0.69 m  size 5.3x4.3    colliders 3  mats 1
ok   tide_lantern_buoy      LOD0  2402/2500  LOD1  651  h=+3.00 m   submerged 1.91 m  size 3.5x2.2    colliders 1  mats 2 (vcol + glow)
ok   sunken_obelisk         LOD0  2804/4500  LOD1  422  h=+4.52 m   submerged 1.60 m  size 5.4x3.7    colliders 4  mats 2 (vcol + glow)
ok   coral_crystal_garden   LOD0  3052/4000  LOD1  318  h=+1.82 m   submerged 0.60 m  size 4.4x3.9    colliders 3  mats 1
```

What the validator enforces: GLB vcol contract (`validateGlb` + `validateVcolProfile`), budgets (LOD0 and
LOD1 where set), LOD1 < 80% LOD0, material count (1 pure vcol / exactly 2 for the two documented glow
assets incl. `world_glow` emissive match in LOD0+LOD1), roughness 0.68–0.85, metallic 0, white base
factor, zero textures/images/samplers, waterline bounds (straddles y = 0, submerged ≥ per-asset min,
height ≥ per-asset min, seabed guard 4.4 m), footprint centring, metadata consistency
(`waterline_y === 0`, submerged/height within 0.06 m, footprint tracks GLB, region, placement mentions
WATER_Y, silhouette/waterline/collider notes, glow/material notes, res:// paths), labelled box colliders
(count range, positive sizes, inside footprint, reach above water), `.tscn` (LOD0+LOD1, visibility range,
box shapes/nodes == metadata count, load_steps, res:// paths), layer-1 mirrors, Godot metadata and
`.glb.import` sidecars for both LODs.

## Renders & inspection (31 PNGs, all opened with the read tool)

Render protocol: pure-vcol assets use `--vcol`; `tide_lantern_buoy` and `sunken_obelisk` are rendered
WITHOUT `--vcol` to keep `world_glow` (viewer reports `color0_check=SKIPPED (native materials)`).

| Asset | Rounds | Files in `renders/` | Inspection verdict |
| :--- | ---: | :--- | :--- |
| `shipwreck_boat` | 3 | `shipwreck_boat_quad.png`, `shipwreck_boat_lod1_quad.png`, `shipwreck_boat_iso.png` | OK — listed hull with tall prow, snapped mast + splinters, tattered sail strips, exposed ribs & flooded interior through the port breach, rigging, kelp, crate/barrel/planks; LOD1 keeps hull/prow/mast/sails/debris |
| `sunken_arch_ruin` | 3 | `sunken_arch_ruin_quad.png`, `sunken_arch_ruin_lod1_quad.png`, `sunken_arch_ruin_iso.png` | OK — aged grey stone, 3 columns (full/leaning-broken/stump), broken arch hook past the keystone, toppled column, fallen lintel, coral + cyan/violet crystals, teal waterline band; LOD1 reads as the same ruin |
| `sea_stack_cluster` | 3 | `sea_stack_cluster_quad.png`, `sea_stack_cluster_lod1_quad.png`, `sea_stack_cluster_iso.png` | OK — stepped stratified stacks with undercut, mossy ledges, tide-pool islet with teal pool + starfish; LOD1 simplified but keeps tide pool |
| `dock_ruin` | 3 | `dock_ruin_quad.png`, `dock_ruin_lod1_quad.png`, `dock_ruin_iso.png` | OK — crooked pier on leaning piles, missing/half planks, braces, rope coil, bollards, hanging + floating planks, amber lantern glowing under the crooked post; LOD1 clean |
| `lily_reed_cluster` | 2 | `lily_reed_cluster_quad.png`, `lily_reed_cluster_lod1_quad.png`, `lily_reed_cluster_iso.png` | OK — teal/green/yellow pads with notches, pink/white blossoms + gold hearts, cattails with brown heads; LOD1 keeps pads/flowers/cattails |
| `drowned_statue_head` | 3 | `drowned_statue_head_quad.png`, `drowned_statue_head_lod1_quad.png`, `drowned_statue_head_iso.png` | OK — tipped bearded head with battlement crown, brow/eyes/smashed nose/mouth, beard locks, plinth block, kelp/moss, half under water; LOD1 blocky but recognisable |
| `driftwood_debris` | 2 | `driftwood_debris_quad.png`, `driftwood_debris_lod1_quad.png`, `driftwood_debris_iso.png` | OK — floating barrels, tumbled crate, rope tangles, spar, planks read as half-sunk wreckage; LOD1 plain but legible |
| `tide_lantern_buoy` (no `--vcol`) | 1 | `tide_lantern_buoy_quad.png`, `tide_lantern_buoy_lod1_quad.png`, `tide_lantern_buoy_iso.png` | OK — red/white float, bronze mast + cage, glowing cyan gem clearly emissive, chain + anchor stone; LOD1 keeps glow |
| `sunken_obelisk` (no `--vcol`) | 1 | `sunken_obelisk_quad.png`, `sunken_obelisk_lod1_quad.png`, `sunken_obelisk_iso.png` | OK — leaning dark shaft with bright cyan rune columns + collar band on both faces, broken crown, pedestal, coral/crystals, fallen tip; LOD1 keeps spine runes + glow |
| `coral_crystal_garden` | 2 | `coral_crystal_garden_quad.png`, `coral_crystal_garden_lod1_quad.png`, `coral_crystal_garden_iso.png`, `coral_crystal_garden_iso_b.png` | OK — vibrant staghorn/brain/tube corals, sea fans (brightest from the `iso_b` back view), anemone, starfish, cyan/violet crystals, kelp; LOD1 simplified |

All 31 PNGs pass `verify-png.mjs` (1280×800, 8-bit truecolour RGB).

## Remaining weaknesses

See `WATER_OBJECTS.md` §7 (statue sculpt simplicity + smooth LOD1, light limestone under studio key light,
shipwreck/dock/lily/buoy tight to budget, opaque flood water / tide pool, static vegetation, coral sea
fan dark from the lit-behind side, no engine lighting for glow, no gameplay wiring).

## Commits

Per-asset commits on `pass2/f3-water` (see `git log` for hashes; branch pushed with
`git push -u origin pass2/f3-water`): infra (lib + builder + validator) → `shipwreck_boat` →
`sunken_arch_ruin` → `sea_stack_cluster` → `dock_ruin` → `lily_reed_cluster` → `drowned_statue_head` →
`driftwood_debris` → `tide_lantern_buoy` → `sunken_obelisk` → `coral_crystal_garden` → docs.
