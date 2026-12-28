# WATER_OBJECTS — using the F3 water / sea prop set in game

Pair folder: `assets/tools/asset-pipeline/pairs/f3-water/` · branch `pass2/f3-water`.
Godot deliverables: `aether/assets/models/pairs/f3-water/<id>/` (`<id>.tscn` + `<id>_lod0.glb` +
`<id>_lod1.glb` + `<id>.json` + `<id>_validation.json` + `.import` sidecars).
No gameplay script, catalog or warmup file was edited by this pair — the notes below are for whoever wires
them in.

## 1. Waterline convention (read this first)

- **Every asset has `y = 0` at the water surface.** Geometry extends *below* (submerged) and *above* it.
- **Placement in the world:** set the scene root's `position.y = WorldGenerator.WATER_Y` (= **-2.0**) and
  `position.x/z` at the chosen spot; optional yaw around Y. Do **not** ground-snap these assets.
  - `y = 0` (local) → world `y = -2.0`.
  - `submerged_depth_m` (metadata) is how far the geometry descends below the sea plane (0.47–2.41 m).
    The world sea floor is at `y = -18`, so submerged parts float above the seabed unless placed on a
    rising shore shelf — they are decorative / **swim-through** (no colliders below the waterline).
  - `height_above_water_m` is the top of the geometry above the surface (0.78–10.98 m).
- **Shore placement:** find a spot where terrain height crosses `WATER_Y` (shoreline band). For the
  dock, put the `-Z` end on the bank with the deck top (`+1.39 m` local = `-0.61` world) meeting the bank;
  the collapsed `+Z` end should point out over deeper water. For the lily/reed cluster pick sheltered
  shallow coves; for the shipwreck / arch / statue pick water 5–15 m off shore. Keep `y = WATER_Y` so the
  painted algae band, barnacle crust, wet underside and flooded-interior water plane line up with the
  water shader.
- **Open water:** `sea_stack_cluster`, `tide_lantern_buoy`, `driftwood_debris` and `sunken_obelisk` read
  best as isolated landmarks in open water (stacks, beacon, drifting wreckage, leaning rune spire).

## 2. Quick reference table

| Asset id | Scene | LOD0 / LOD1 tris | LOD1 begins | Region tag | Materials | Colliders | Footprint X × Z | Height above water | Submerged |
| :--- | :--- | ---: | ---: | :--- | :--- | ---: | :--- | ---: | ---: |
| `shipwreck_boat` | `res://assets/models/pairs/f3-water/shipwreck_boat/shipwreck_boat.tscn` | 7 777 / 1 266 | 75 m | SUNLIT_WILDS | vcol | 6 | 9.6 × 5.4 m | +3.34 m | 1.79 m |
| `sunken_arch_ruin` | `…/sunken_arch_ruin/sunken_arch_ruin.tscn` | 6 655 / 764 | 90 m | SUNLIT_WILDS | vcol | 8 | 10.3 × 7.3 m | +7.94 m | 1.64 m |
| `sea_stack_cluster` | `…/sea_stack_cluster/sea_stack_cluster.tscn` | 4 582 / 1 180 | 140 m | BASALT_CANYONS | vcol | 5 | 11.5 × 10.0 m | +10.98 m | 2.40 m |
| `dock_ruin` | `…/dock_ruin/dock_ruin.tscn` | 4 775 / 597 | 70 m | SUNLIT_WILDS | vcol | 6 | 3.4 × 9.1 m | +3.53 m | 2.41 m |
| `lily_reed_cluster` | `…/lily_reed_cluster/lily_reed_cluster.tscn` | 3 474 / 672 | 45 m | SUNLIT_WILDS | vcol | 1 | 4.9 × 3.6 m | +1.51 m | 0.47 m |
| `drowned_statue_head` | `…/drowned_statue_head/drowned_statue_head.tscn` | 4 600 / 560 | 90 m | SUNLIT_WILDS | vcol | 4 | 5.3 × 4.7 m | +2.34 m | 1.39 m |
| `driftwood_debris` | `…/driftwood_debris/driftwood_debris.tscn` | 2 098 / 520 | 45 m | any | vcol | 3 | 5.3 × 4.3 m | +0.78 m | 0.69 m |
| `tide_lantern_buoy` | `…/tide_lantern_buoy/tide_lantern_buoy.tscn` | 2 402 / 651 | 120 m | CRYSTAL_HIGHLANDS | vcol + glow | 1 | 3.5 × 2.2 m | +3.00 m | 1.91 m |
| `sunken_obelisk` | `…/sunken_obelisk/sunken_obelisk.tscn` | 2 804 / 422 | 130 m | CRYSTAL_HIGHLANDS | vcol + glow | 4 | 5.4 × 3.7 m | +4.52 m | 1.60 m |
| `coral_crystal_garden` | `…/coral_crystal_garden/coral_crystal_garden.tscn` | 3 052 / 318 | 70 m | CRYSTAL_HIGHLANDS | vcol | 3 | 4.4 × 3.9 m | +1.82 m | 0.60 m |

Full paths: prefix `res://assets/models/pairs/f3-water/<id>/`. All scenes contain `LOD0`, `LOD1`
(`visibility_range_begin` = table value) and a `StaticBody3D` with box `CollisionShape3D`s. Metadata in
`<id>.json` repeats the table plus `waterline_y`, `submerged_depth_m`, `height_above_water_m`,
`footprint { width, depth, note }`, `colliders[]` (labelled), `colliders_note`, `swim_through[]`,
`waterline_story`, `silhouette_note`, `lod_note` and material/emissive notes.

## 3. Suggested spawn spots

- **SUNLIT_WILDS coast / shoreline band (terrain crosses WATER_Y):**
  - `dock_ruin` — shore end of the pier on the bank, broken sea end pointing out; ideal at a sheltered
    bay or near the village plateau shore. Walking on the deck works (3 contiguous walkable slabs, top at
    world `y = -0.61`), the last ~1.5 m is open (collapsed end) and everything under water is swim-through.
  - `shipwreck_boat` — 6–14 m off the shoreline, bow (`+X`, prow +2.7 m) pointing up-slope / to open
    water; reads from 75 m, cargo debris clusters around the hull.
  - `drowned_statue_head` — submerged just off a beach or beside a `sunken_citadel` / `ruin_arches` POI;
    face looks toward `+Z` (rotate so it faces the shore or the POI centre). Sits half under water with
    the plinth block broken off to `-X`.
  - `sunken_arch_ruin` — in 2–3 m of water near shore or on the seaward side of a `sunken_citadel` POI,
    colonnade front (`+Z`) facing land; top of the plinth is a walkable stone ledge (+0.55 m local).
  - `lily_reed_cluster` — calm inlets, coves, pond-like shallows near shore (0.5 m draft); clusters well
    with 2–3 copies offset by 2–4 m at different yaws. Soft step-over collider on one reed bed only.
  - `driftwood_debris` — anywhere open water / along shore; low floating debris, drifts well in front of
    the shipwreck or dock.
- **BASALT_CANYONS open water / shelf:**
  - `sea_stack_cluster` — the region's sea landmark (10.98 m main stack, tide-pool islet with starfish and
    teal pool on the `-Z` side, 6.5 m second pillar and 3.3 m rock tooth). LOD1 kicks in at 140 m; reads
    to 200 m+. Submerged skirts make it look anchored in the water.
- **CRYSTAL_HIGHLANDS coast / channels:**
  - `tide_lantern_buoy` — channel marker / night beacon; the emissive gem sits ~+2.75 m local above water
    (≈ 4.75 m above the sea plane at world `y = -2.0`). Chain + anchor stone trail toward `(1.9, 0.9)`.
  - `sunken_obelisk` — flooded ruin in the shallows, leaning toward `+X`; glowing runes on the `±Z`
    faces (rotate so a rune face looks toward the usual approach). Walkable pedestal top (+0.42 m local).
  - `coral_crystal_garden` — shallow reef knot in 0.5–1 m of water; pair with the buoy/obelisk.

## 4. Colliders & navigation

- Colliders are **axis-aligned boxes** in the `.tscn` `StaticBody3D`. Each metadata JSON labels them
  (`colliders[].label`) and documents `swim_through[]` parts with **no collision**: submerged bases/bilges,
  ropes, rigging, kelp, coral, crystals, loose planks, rubble, chains, anchors.
- **Walkable above-water slabs/ledges:** `dock_ruin` `deck_0..2` (top local +1.39), `sunken_arch_ruin`
  `plinth_top` (top local +0.55), `sunken_obelisk` `pedestal_top` (top local +0.42).
- Tallest colliders: `sea_stack_cluster` stacks (up to 10.2 m), `sunken_arch_ruin` `arch_ring` (y 5.85..7.85
  local), `tide_lantern_buoy` `buoy` (2.0 m tall), `shipwreck_boat` `mast` (2.9 m). All boxes stay within
  the asset footprint and reach above the waterline (validator-enforced); none extends below −4.5 m.
- Physics layer/mask are left to the spawning code — the `.tscn` ships a plain `StaticBody3D` identical in
  structure to the f2 world scenes.

## 5. Materials, emissive and rendering notes

- Pure-vcol assets (8 of 10): 1 material `world_vcol`, roughness 0.80, metallic 0, white base factor,
  no textures. Preview with the viewer `--vcol` flag (white vertex-colour override + COLOR_0 audit).
- `tide_lantern_buoy` (emissiveFactor `[0.45, 0.86, 1.0]`, roughness 0.72) and `sunken_obelisk`
  (`[0.35, 0.85, 1.0]`, roughness 0.72) carry a second material `world_glow` on their `*_glow` node.
  Preview them **without** `--vcol` (viewer reports `color0_check=SKIPPED (native materials)`). In engine,
  `world_glow` is a normal unlit-by-vertex-colour PBR material with `emissiveFactor`; add an OmniLight3D
  at the gem / rune shaft if you want it to light nearby water (not included in the scenes, same as f2).
- `dock_ruin`'s lantern is **pure vcol** amber glass (documented in metadata `emissive_note`); it renders
  bright gold with `--vcol` and needs no second material.
- `shipwreck_boat` includes an opaque flooded-interior water plane at local `y = 0` (inside the hull,
  visible through the port breach) added after the waterline patina so it keeps a murky teal colour;
  it is not a separate material.

## 6. LODs

- LOD1 is authored (not decimated) and keeps the silhouette + waterline story: still spans `y = 0`
  (validator checks `LOD1.minY <= 0.05`), keeps the glow material on the two emissive assets, drops
  bevels, halves lathe/blob/tube sides, and removes fine dressing (kelp, barnacles, moss, splinters,
  sail strips/some planks etc.). Switch distance = `visibility_range_begin` in the `.tscn` (45–140 m).
- The f2 `validate_world.mjs` conventions apply: LOD1 is packed with `gltfpack -noq -kn -km -si 1.0`.

## 7. Remaining weaknesses / future polish

- **`drowned_statue_head`**: reads as a crowned bearded colossus from all sides, but from the back/right
  the cranium is a fairly smooth dome and the carved features are stylised (blocky brow/beard wedges).
  A hand-sculpted or height-displaced head would beat the primitives; LOD1 is crude up close.
- **`sunken_arch_ruin`**: stone is mid-grey aged limestone but still light under the studio key light;
  plinth top is plain (block joints rely on tone variation, no mortar inset geometry); the LOD1 arch
  stub is short.
- **`shipwreck_boat`**: at 7 777 / 8 000 tris (tight); sail strips read best from the starboard side
  (back faces are slightly darkened); interior flooded plane is opaque (no real water shader); crate end
  of the boat is visually busy from directly above.
- **`dock_ruin`**: at 4 775 / 5 000 tris; rope coil on deck is a simple stack of three torus rings;
  collapsed sea-end has no collider (intended); moss/rot on planks is colour-only.
- **`sea_stack_cluster`**: crown blocks on stack A read slightly "turret"-like from the front; rock is
  still lighter than true basalt under bright light; tide-pool is opaque teal.
- **`lily_reed_cluster`**: at 3 474 / 3 500 tris (tight); no wind animation (static); pad undersides are
  dark simple fans; no LOD extra beyond authored LOD1.
- **Extras**: `driftwood_debris` is colour-light in bright sun and low (0.78 m) by design;
  `tide_lantern_buoy` is at 2 402 / 2 500 tris; `sunken_obelisk` rune glyphs are abstract bar-clusters
  (not a readable alphabet); `coral_crystal_garden` sea fans look dark when back-lit / in shadow (their
  bright side faces `-Z` on the pink fan); reef rocks are smooth low-poly blobs.
- No gameplay spawning, catalog entries, warmup/AssetResolver registration or audio were added (out of
  scope for this pair). To avoid a first-use hitch, preload the `.tscn` through the existing world asset
  warmup when wiring them in.
- No sky/water-plane integration in the review renders: the viewer floor sits at `y = 0`, so submerged
  parts are visible in dry renders — judge final looks in engine at `WATER_Y = -2.0`.
