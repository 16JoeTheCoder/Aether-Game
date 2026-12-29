# Pair A — Homes (Wave 1, first half) — decisions, budgets and Qwen hand-off

Six medieval houses, each with **four swap-in-place states** (`under_construction`, `intact`, `damaged`,
`destroyed`), identical footprint/pivot (ground centre of the main-block wall rectangle, door side **+Z**),
one vertex-coloured mesh + one shared white PBR material per state (roughness 0.8, metallic 0),
authored far LOD (`LOD1`), Godot scenes with box colliders, JSON metadata and a validator.
DeepSeek built the scripts, proportions, splits, colliders, LODs, budgets, metadata and validation.
Qwen does the visual pass (shapes that read well, colour, wear, glow, renders) by editing only the
shape / material steps listed in §5, then re-running the two commands in §6.

## 1. File map

| What | Where |
| :--- | :--- |
| Recipes (the 6 houses: bays, roof, doors, chimneys, clutter, damage points, extras, palettes) | `assets/tools/asset-pipeline/pairs/a1-homes/recipes.mjs` |
| Parametric builder library (adapted from `gate/build_house_01.mjs`; copies nothing from gate at runtime except lib helpers) | `assets/tools/asset-pipeline/pairs/a1-homes/homes_lib.mjs` |
| CLI builder (all six or `--house <id>`; `--no-lod`, `--quiet`) | `assets/tools/asset-pipeline/pairs/a1-homes/build_houses.mjs` |
| Validator (exits non-zero on failure, writes `validation_report.json` + per-asset `<id>_validation.json`) | `assets/tools/asset-pipeline/pairs/a1-homes/validate_homes.mjs` |
| Layer-1 intermediates (`*_lod0.glb`, `*_lod1_raw.glb`, `*_lod1.glb`, `*.tscn`, `<id>.json`) | `assets/models/pairs/a1-homes/<id>/` |
| Godot deliverables (`*.glb`, `*.glb.import`, `*.tscn`, `<id>.json`, `<id>_validation.json`) | `aether/assets/models/pairs/a1-homes/<id>/` |
| Spot-check renders (2, non-headless, 10 s each; NOT the review set — Qwen renders later) | `assets/tools/asset-pipeline/pairs/a1-homes/renders/spot_*.png` |

## 2. Strategy

- **One recipe = one house.** A recipe lists `blocks` (1 block, or 2 for the L-shaped farmhouse). Each
  block is a grid of 2 m MegaKit wall-panel bays per storey (`levels`), a MegaKit `Roof_RoundTiles_*` +
  `Roof_Front_Brick*` gable pair, front-side doors (bay indices), chimneys, plinth style. The library turns
  the same spec into the four states, so footprint, pivot, door clearance, colliders and metadata can
  never drift between states.
- **Material:** same decision as the gate — `vcol` vertex-colour GLBs (every primitive has `COLOR_0`,
  zero textures, white `baseColorFactor`, one material `roughnessFactor 0.8`). MegaKit `.gltf` parts
  are loaded read-only through `gate/lib_megakit.mjs`; their base-colour PNGs are sampled per triangle
  and graded in `makeTint()` with the recipe palette (roof tiles, plaster, wood, brick, AO, eave shadow, noise).
- **Per-state look:**
  - `intact`: all bays, roof + gables, kit window frames + shutters on the front (and back where cheap),
    custom glass + mullions + timber frames on sides/backs, door + 3-step stone stair, chimney(s) + cap
    + clay pots, stone plinth (1–2 courses, bigger blocks on big perimeters), corner posts/pads/belt
    beams/braces (extra mid belt on 2-storey), bargeboards, finials, ridge-cap row, moss cushions,
    flower boxes, lantern, clutter list + per-house extras (garden, porch, sign, banners, lean-to...).
  - `damaged`: ragged ellipsoid hole cut out of the roof kit (+ gable corner if in range), attic shade
    board, 3 exposed charred rafters + broken ridge stubs around the hole, fallen tiles, breached wall
    bay replaced by a ragged plinth-height stub + 2 charred studs + plaster chunk + rubble pile outside
    + broken trestle inside, door swung open 38°, roof trim burned near the hole, corner post tilted,
    soot/scorch tint radius around both damage points.
  - `destroyed`: every wall panel cut by a noise height field biased toward the surviving corner
    (`destroy.keep = back_left`), collapsed roof remnant (roof kit filtered to that corner) sagged into
    the ruin, chimney stump, plinth gaps, charred joists + a few floor boards, 3 splintered uprights,
    fallen ridge pole + 3 leaning rafters, fallen door, 4 rubble piles (auto-scaled to footprint),
    charred barrel staves, 4 blocker colliders (mound, corner stub, side stub, outer rubble).
  - `under_construction`: full plinth + door beds, sill plates + joists + partial floor boards, corner
    posts, top plates + mid rails + studs on all sides, diagonal braces, a few finished wall panels
    (`build.walls`), roof skeleton (ridge pole, rafter pairs, purlins, battens on small roofs) + a tiled
    roof patch, back gable truss, front scaffold (4 posts, 3 lifts, planks, braces) + ladder, timber /
    brick / stone stacks, mortar tub, trestle. Colliders: wall boxes (door bay open) + scaffold + stacks.
- **Far LOD (`LOD1`):** authored by the same builders with `LOD1 = true, LOD.simple = true`: plain boxes
  (no bevels), halved lathe/blob segments, detail pieces dropped (braces, moss, collars, lantern, pots,
  flower foliage, pots, half the rubble/wood pile), heavy kit parts swapped for cheap stand-ins
  (`KIT_LOD`: doors → slab boxes, frames/shutters/roof windows → dropped, kit windows → glass pane,
  chimneys → box, crate → box, dormer → box). Then packed with **`gltfpack -noq -kn -km -si 1.0`**.
  Scene shows LOD1 from **45 m** (`visibility_range_begin = 45.0`).
- **Scenes:** `aether/.../<id>/<id>_<state>.tscn` — root `Node3D`, `LOD0`, `LOD1`, `StaticBody3D` with
  `BoxShape3D` colliders. Front wall colliders are split around every door bay (`doorGaps()`, gap
  half-width 0.62 / 0.66 for the double door) so the door clearance box in metadata is always walkable
  in `under_construction`, `intact` and `damaged`. On `damaged` the breach bay gets a 1.2 m low stub box.
- **Metadata (`<id>.json`):** `asset_id`, `name`, `kind`, `style`, `description`, `source_pack`, `units`,
  `pivot`, `door_direction "+Z"`, `region_tag`, `material`, `door_clearance` (main door: x_min/x_max/z/
  height), `extra_doors` (secondary doors on other blocks), `blocks` (halfW/halfD/offset/storeys/roof/
  gable), `footprint` (intact bounds width/depth + main wall_w/wall_d), `lod.begin_distance_m`, and per
  state: `scene`, `glb_lod0`, `glb_lod1`, `triangles_lod0/1`, `bounds_min/max`, `size`, `height`,
  `colliders[ {type:'box', center, size} ]`.

## 3. The six houses (distinct recipes / silhouettes, all in `recipes.mjs`)

| id | Name | Main block | Roof / gable | Signature features | Region tag |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `house_cottage_small` | Croft cottage | 4 × 4 m, 1 storey | `Roof_RoundTiles_4x4` / `Brick4` | smallest home; stone shell, right-rear chimney, kitchen-garden bed + picket fence, cool peat-brown roof | `temperate_village` |
| `house_longhouse` | Longhouse | 4 × 8 m, 1 storey | `Roof_RoundTiles_4x8` / `Brick4` | long hall: plaster front on fieldstone, two `Prop_Chimney2` chimneys, timber door porch, long woodpile, honey/ochre roof | `temperate_village` |
| `house_townhouse` | Two-storey townhouse | 4 × 6 m, **2 storeys** (wall top 6.59 m, ridge ~10.3 m) | `Roof_RoundTiles_4x6` / `Brick4` | fieldstone ground floor + plastered upper floor, mid belt beams + brackets, shop sign, upper flower boxes, slate-violet roof | `temperate_town` |
| `house_farmhouse_l` | L-shaped farmhouse | 6 × 8 m main + 4 × 4 m front-right wing at offset (5, 2) | `6x8` + `Brick6`, wing `4x4` + `Brick4` | true L footprint, two front doors (main centre, wing), cross-gable roofs, left lean-to wood store, moss-green roof | `temperate_village` |
| `house_gabled_town` | Gabled stone house | 6 × 10 m, 1 storey, steep roof (ridge ~8.4 m, 9.3 m w/ finials) | `Roof_RoundTiles_6x10` / `Brick6` | wide 3-bay stone front, ridge cresting spikes, right lean-to shed, deep red-brown roof | `temperate_town` |
| `house_timber_hall` | Timber hall | 8 × 10 m, 1 storey, tall roof (ridge ~9.5 m, chimney ~10.4 m) | `Roof_RoundTiles_8x10` / `Brick8` | largest home: double door under timber porch with knee braces, two flanking banners, twin chimneys, oversized finials, ridge crest, umber/red roof | `temperate_village` |

## 4. Budget evidence (triangles; budget 15 000 per state)

| House | under_construction | intact | damaged | destroyed | LOD1 range |
| :--- | ---: | ---: | ---: | ---: | :--- |
| `house_cottage_small` | 8784 (LOD1 2531) | 12121 (4615) | 12126 (5574) | 7765 (1311) | 1311–5574 |
| `house_longhouse` | 9083 (2750) | 11850 (5697) | 11982 (6697) | 7428 (1204) | 1204–6697 |
| `house_townhouse` | 7504 (2240) | 12731 (6330) | 12941 (7438) | 7149 (1135) | 1135–7438 |
| `house_farmhouse_l` | 12770 (3973) | 14820 (9840) | 14870 (10384) | 12593 (2255) | 2255–10384 |
| `house_gabled_town` | 9144 (2862) | 14741 (7587) | 14590 (8614) | 8575 (1519) | 1519–8614 |
| `house_timber_hall` | 9386 (2951) | 14701 (7963) | 14297 (8993) | 9760 (1710) | 1710–8993 |

Validator: **576/576 checks pass** (96 per house: 24 per state × 4 states). Triangles are tight on the
three big houses (farmhouse_l, gabled_town, timber_hall: 100–700 tris headroom on intact/damaged) —
if Qwen adds geometry there, remove something of equal weight or shrink the set of clutter items.

## 5. Qwen — where to edit, what NOT to touch

**Edit only:** `recipes.mjs` (palettes, `clutter`, `extras`, recipe layout choices) and the
shape/material helpers in `homes_lib.mjs` listed below (keep their signatures). Then re-run §6.

- **Palettes (material step):** each recipe's `palette` (keys: `timber/timberDark/timberLight`,
  `stone[]`, `roofGrade/roofTileDark/roofTile`, `moss/mossLight`, `plasterTint/plasterDirty`,
  `brickTint`, `cloth/clothBlue`, …). Defaults live in `P` at the top of `homes_lib.mjs`.
- **Kit colour grade:** `makeTint()` (roof tile green-stripe fix → `roofGrade` mix, plaster tint, wood
  mix, brick tint, ground AO, eave shadow, noise) and `scorchAt()`; per-state scorch callbacks are at the
  top of `buildDamaged()` / `buildDestroyed()`.
- **Shape builders:** `addStone`, `buildPlinth`, `buildPostsAndBeams`, `buildRoofTrim`,
  `buildChimneyTop`, `addGlassPane`, `addFlowerBox`, `addLantern`, `addBarrel`, `addBench`,
  `addWoodPile`, `addPot`, `addRubblePile`, `addAtticShade`, `addFence`, `dressOpenings`.
- **Per-house extras:** `extras.intact / damaged / destroyed / under` in `recipes.mjs` (garden bed,
  porches in longhouse & hall, shop sign + belt brackets in townhouse, lean-to in farmhouse/gabled town,
  banners + ridge cresting, cottage fence/garden; also `KIT_LOD` for far-LOD stand-ins).
- **State composition:** `buildIntact`, `buildDamaged`, `buildDestroyed`, `buildUnderConstruction`
  (damage cuts: `holeTest`, `stubH`, `gapMask`, remnant transform; clutter placement).
- **Do NOT touch:** `wallBoxes`/`doorGaps` (colliders), the door-bay index → `door_clearance` math in
  `build_houses.mjs`, `tscn()`, metadata writer, `TRI_BUDGET` check, `gltfpack` flags, output folders,
  `blocks[].halfW/halfD/offset/roof` numbers unless you also re-verify colliders and metadata
  (`validate_homes.mjs` exits non-zero if footprint/centre/door checks fail).

### What is weak / placeholder-looking right now (Qwen: fix these first)
1. **Roof tiles** still read bright orange-red under the key light on the cottage and townhouse (the
   pack tile texture is orange; `makeTint` grades it but the cottage/ townhouse roof still reads warm).
   Push the palette (`roofGrade`, `roofTileDark`) and grade harder; the farmhouse (olive) and timber
   hall (umber) already read differently. **Moss cushions** are flat green blobs on the roof — restyle or
   drop. Ridge caps on large roofs are now unbevelled boxes (budget) — restyle cheaply if you can.
2. **Side/back windows** on all houses are custom glass panes + plain timber frames (no deep reveal or
   shutters, 12-tri boxes to save budget). Readable at distance, thin up close — add depth without
   blowing the budget on `house_farmhouse_l` / `house_gabled_town` / `house_timber_hall`.
3. **Longhouse / farmhouse / hall porches and lean-tos** are plain plank planes on timber posts — no
   shingles, sag or shadow detail; banners on the hall are flat coloured boxes (fine silhouette, bland
   close up). The farmhouse wing roof intersects the main roof with a visible notch in the valley (reads
   as a cross-gable L from the spot render, but the valley has no flashing/trim).
4. **Destroyed state** shares the gate's weakness: the sagging roof remnant at the surviving corner can
   read as a floating sail (especially on the 6×10 / 8×10 roofs where the remnant patch is large);
   wall stubs are big flat plaster/stone panels. Trim the remnant further, add charred beam ends, rubble
   on the cut edges, darker soot gradient. Colliders are only 4 blockers (mound + stubs).
5. **Damaged state:** the roof hole is modest and the breach is a single bay; fallen tiles are sparse.
   Enlarge the hole a little or add splinters/tiles (watch the 15k budget on the 3 big houses).
6. **Townhouse upper floor** is not truly jettied (flush walls, conveyed only by belt beams + 4
   brackets); the shop sign is a plain coloured board; the upper front window is a custom pane (budget).
7. **Under-construction state** is identical in structure for every house (same scaffold/joists/roof
   skeleton pattern, scaled); it reads well but could get per-house hooks via `extras.under` /
   `extras.block(..., 'under')`.
8. **No full renders yet** — only two 10 s quad spot renders exist (`renders/spot_cottage_intact_quad.png`,
   `renders/spot_farmhouse_intact_quad.png`): cottage and farmhouse intact read correctly (door, gable,
   roof, chimney, clutter in place, no floating parts seen). The other four houses, all damaged /
   destroyed / under-construction states and every LOD1 still need Qwen's four-side renders + LOD1 shots.

## 6. Exact rebuild / validate commands (run from the worktree root)

```powershell
# 1. rebuild all six houses (writes layer-1 + Godot folders, LODs, scenes, metadata)
node assets\tools\asset-pipeline\pairs\a1-homes\build_houses.mjs
#    one house:  node assets\tools\asset-pipeline\pairs\a1-homes\build_houses.mjs --house house_timber_hall
#    fast look-dev (skip gltfpack LOD1): add --no-lod

# 2. re-import into Godot (needed after any GLB change so the .import sidecars stay fresh)
godot --headless --path aether --import

# 3. validate (exit 0 = pass; rewrites validation_report.json + per-asset *_validation.json)
node assets\tools\asset-pipeline\pairs\a1-homes\validate_homes.mjs

# 4. standalone contract check (optional; the validator already runs the same vcol profile)
node assets\tools\asset-pipeline\verify-glb.mjs --profile vcol aether\assets\models\pairs\a1-homes

# 5. Qwen renders (non-headless, viewer.tscn; repeat per house/state, add _lod1 for the far LOD)
godot --path aether res://tools/viewer.tscn -- --model res://assets/models/pairs/a1-homes/house_timber_hall/house_timber_hall_intact_lod0.glb --camera quad --vcol --out <abs>\house_timber_hall_intact_quad.png
```

Viewer facts: use `--camera quad` (front/top/iso/rear in one 1280×800 image) with `--vcol`; the
cottage and farmhouse spot renders were produced with exactly this command. `godot` is a `.cmd` shim on
Windows (PowerShell invokes it directly). Never run the GUI editor; `--import` headless only.

---

## Wave 2 addendum — static buildings (same pipeline, new assets)

Wave 2 extends this pair with non-residential static buildings (`stable`, `bathhouse`, optional
`library`) without touching Wave 1 recipes or outputs:

| What | Where |
| :--- | :--- |
| Wave 2 descriptors (id, name, palette, footprint, door, pivot) | `wave2_registry.mjs` (`WAVE2_SPECS` = built assets; `BATHHOUSE_SPEC` / later library switched in when built) |
| Wave 2 helpers (blocky stone runs, board walls, half-doors, troughs, hay, saddles, wheel, `ridgeXTrim`, scaffold, `emitAsset`) | `wave2_lib.mjs` |
| Builder per asset | `build_<id>.mjs` (`build_stable.mjs`, …) — same CLI (`--no-lod`, `--quiet`, `--stats` on stable) |
| Validator | `validate_homes.mjs` now runs Wave 1 recipes + `WAVE2_SPECS` (96 checks per asset; 672 checks with `stable`) |

Additive exports in `homes_lib.mjs` (no Wave 1 behaviour change): `setEnv({palette,lod1,tint})`,
`setTint(fn)`, `setBlockContext(block)` so custom builders reuse `makeTint`, `kit`, `addCollapsedRoof`,
`addRubblePile`, `addStone`, `addLathe`, `addGlassPane`, etc. Wave 1 was re-validated 576/576 with the
extended validator.

Wave 2 render/verification conventions are identical to Wave 1: quad renders from `viewer.tscn`
(`--camera quad --vcol`), LOD1 shots, 2560×400 continuity strips via `ffmpeg` hstack of the four
640×400-scaled state quads, `verify-png.mjs`, `verify-glb.mjs --profile vcol`.
