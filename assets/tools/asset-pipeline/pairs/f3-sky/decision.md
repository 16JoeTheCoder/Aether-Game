# Pair F3 (Sky) — decisions, budgets, contract and rebuild guide

Branch `pass2/f3-sky` (forked from `pass2/f2-world-b` at `0229d79`). Self-contained pair folder
`assets/tools/asset-pipeline/pairs/f3-sky/` — nothing in `pairs/f2-world-b`, gameplay scripts,
`aether/data/asset_catalog.json` or the build pack is touched.

## 1. File map

| What | Where |
| :--- | :--- |
| Build scripts | `pairs/f3-sky/lib_sky.mjs` (self-contained helper/emit library), `build_moons.mjs` (rift_moon, moon_eclipse, sky_rift_tear, sky_aurora_arc, sky_constellation_shards), `build_clouds.mjs` (sky_cloud_bank, sky_cloud_storm, sky_cloud_lenticular), `build_isle.mjs` (sky_floating_isle), `build_sky.mjs` (CLI + `DEFS` metadata) |
| Validator | `pairs/f3-sky/validate_f3_sky.mjs` → `validation_report.json` + per-asset `*_validation.json` |
| Render driver | `pairs/f3-sky/render_all.sh` (`bash …/render_all.sh [id …]`; sequential Godot viewer, 3 retries) |
| Renders (18 quad + 2 hero) | `pairs/f3-sky/renders/<id>_quad.png`, `<id>_lod1_quad.png`, `rift_moon_iso.png`, `sky_floating_isle_iso.png` |
| Layer-1 intermediates | `assets/models/pairs/f3-sky/<id>/` (`<id>_lod0.glb`, `<id>_lod1_raw.glb`, `<id>_lod1.glb`, `<id>.tscn`, `<id>.json`) |
| Godot deliverables | `aether/assets/models/pairs/f3-sky/<id>/` (`<id>_lod0.glb`, `<id>_lod1.glb`, `*.glb.import`, `<id>.tscn`, `<id>.json`, `<id>_validation.json`) |
| Docs | `decision.md` (this), `SKY_OBJECTS.md` (usage/placement/mood palette), `log.md` (PASS log, render list, tri table, weaknesses) |

## 2. Asset set, budgets and numbers (validator output, 720/720 checks)

| Asset | `sky_role` | LOD0 tris | Budget | LOD1 tris | LOD1 cap | Model size W×H×D (m) | Pivot | Material(s) | Emissive factor | Render mode |
| :--- | :--- | ---: | ---: | ---: | ---: | :--- | :--- | :--- | :--- | :--- |
| `rift_moon` | moon | 9 202 | 12 000 | 2 286 | 3 000 | 13.4 × 12.4 × 13.3 | visual centre | vcol + glow | `[0.55, 0.90, 1.00]` | native |
| `moon_eclipse` | eclipse | 4 774 | 5 000 | 1 184 | 2 400 | 13.4 ×12.8 × 2.9 | visual centre | vcol + glow | `[1.00, 0.74, 0.36]` | native |
| `sky_rift_tear` | rift | 3 596 | 4 000 | 1 178 | 1 900 | 14.5 × 11.1 × 3.3 | visual centre | vcol + glow | `[0.60, 0.92, 1.00]` | native |
| `sky_cloud_bank` | cloud | 3 366 | 4 500 | 504 | 2 100 | 28.0 × 7.6 × 7.8 | visual centre | vcol | — | `--vcol` |
| `sky_cloud_storm` | cloud | 4 794 | 5 000 | 726 | 2 400 | 33.8 × 18.1 × 9.6 | visual centre | vcol | — | `--vcol` |
| `sky_cloud_lenticular` | cloud | 1 608 | 3 000 | 134 | 1 400 | 15.3 × 7.5 × 8.3 | visual centre | vcol | — | `--vcol` |
| `sky_floating_isle` | island | 6 550 | 8 000 | 1 122 | 3 600 | 14.6 × 17.6 × 15.9 | plateau top centre (y = 0) | vcol | — | `--vcol` |
| `sky_aurora_arc` | aurora | 3 014 | 4 000 | 656 | 1 800 | 26.1 × 21.5 × 6.6 | visual centre | vcol + glow | `[0.42, 0.95, 0.88]` | native |
| `sky_constellation_shards` | star | 2 340 | 3 000 | 510 | 1 400 | 15.4 × 9.5 × 2.6 | visual centre | vcol + glow | `[0.66, 0.88, 1.00]` | native |

LOD1 switch distances (`visibility_range_begin` in each scene): 130 m isle · 170 m rift_tear · 200 m rift_moon ·
220 m moon_eclipse · 240 m aurora / constellation · 260 m clouds (bank, lenticular) · 280 m storm. Every asset is
well inside its budget, has a lighter authored LOD1 and **zero colliders**.

## 3. Material / vcol contract (same as f2 §3, extended to sky)

- **`sky_vcol`**: white `baseColorFactor`, metallic 0, roughness **0.8**, untextured. All albedo comes from
  `COLOR_0` (linear RGBA float, sRGB hex → linear via `hex()`).
- **Optional `sky_glow`** (second primitive, node `<Root>_glow`): white factor, metallic 0, roughness 0.72,
  `emissiveFactor` per asset (table above). Used for the rift core of `rift_moon`, the inner corona ring / beads /
  diamond-ring flares / molten embers of `moon_eclipse`, the hot core seam of `sky_rift_tear`, the glow hem ribbons /
  glints of `sky_aurora_arc`, and the star cores / filaments / sparkle crosses of `sky_constellation_shards`.
  glTF `emissiveFactor` is not multiplied by `COLOR_0`; glow geometry still carries lit vertex colour.
- **Pure vcol (1 material)**: `sky_cloud_bank`, `sky_cloud_storm`, `sky_cloud_lenticular`, `sky_floating_isle`.
  Bright accents (storm lightning, isle waterfall, lantern, crystals, flowers) are near-white vertex colour.
- Material count is 1 or 2 per asset (validator enforces). Zero textures / images / samplers. Forbidden:
  `-c/-cc/-cz` meshopt/quantization (`verify-glb --profile vcol` enforces FLOAT POSITION/NORMAL/TANGENT),
  baseColorFactor tint, colliders.
- **Packing**: LOD0 written directly by `writeGlbEx`; LOD1 is authored (`LOD.simple` → fewer segments, straight
  boxes, detail dropped) and packed with `gltfpack -noq -kn -km -si 1.0`. Verified 18/18 with
  `node assets/tools/asset-pipeline/verify-glb.mjs --profile vcol aether/assets/models/pairs/f3-sky`.

### Palette tuning note (bright studio key)
The pipeline viewer's key light (2.2) + ambient (0.55) clips anything above linear ≈0.2–0.3 on sun-facing faces.
Cloud palettes were therefore authored as **saturated mid-albedo** tones (e.g. fair cloud `mid #4a56a0`, `lit #7e86c4`,
`hi #c8c6e4`, `rim #d8a470`, bounce `#98687c`) so the lit crowns read pale while the body keeps its lavender/blue
hue, with cool/peach underbellies. This matches the game's `golden` sun energy (2.1); in darker moods the scene's
own sun colour (cool blue in `storm`, red in `blood`, violet in `arcane`) tints the same geometry correctly.
Validator guards this with a vertex-colour audit (`distinct ≥ 30–60`, luminance span `≥ 0.45–0.55`, near-white
fraction caps, mean luminance window).

## 4. Pivot / bounds / scene rules

- All assets except `sky_floating_isle`: **pivot at visual centre (0, 0, 0)**; bounds centre within
  `0.12 × axis extent + 0.15 m` per axis. Front is **+Z** (fissure, eclipse flare, torn lips, waterfall, shrine).
- `sky_floating_isle`: **pivot at plateau top centre** (y = 0 is the grass plateau plane; turf edge ±0.15 m, keel
  and debris chains hang to −13.0 m, tree/shrine rise to +4.55 m). Documented in metadata `pivot`.
- Scene (`<id>.tscn`, `load_steps=3`): `Node3D` root → `LOD0` (instanced GLB, `cast_shadow = 0`) + `LOD1`
  (instanced GLB, `cast_shadow = 0`, `visibility_range_begin = <lodDist>`). **No `StaticBody3D` / `CollisionShape3D`**.
  Sky objects should never cast shadows on the world; the scene switches that off at the instance level.
- Metadata (`<id>.json`): `asset_id, name, kind:"sky_prop", sky_role, units, pivot, scene, glb_lod0, glb_lod1,
  lod1_begin_distance_m, lod0_triangles, lod1_triangles, triangle_budget_lod0/1, bounds_min/max, size, footprint
  {width, depth, height}, materials, [glow_emissive_factor, glow_material, glow_triangles_lod0], usage_note,
  silhouette_note, lod_note, palette_note, placement {distance_m, scale, height_m, rotation_note},
  mood_palette {best, ok, note}, colliders: []`.

## 5. Design choices per asset

- **`rift_moon`** — 84×44 flat-shaded sphere (R 5 m, 0.37 m facets) displaced by low-frequency lumps, 16 craters
  (6 front, 10 far-side; bowls to −0.93 m, raised rims +0.64 m, central peaks +0.7 m) and a jagged 72-sample rift
  polyline: −0.56 m trench, +0.33 m lips, 8 secondary branch cracks. Baked 3-tone terminator (sun ≈ +X+Y+Z; far side
  cool indigo `#1c1a38` → lavender `#8d88ae` → ivory `#cfc6d6`, rim highlight `#f2ebe2`), dark maria patches
  (`#625f84`→`#302d52`), fissure colour band (white-cyan core → cyan → violet → ember flecks at lips) and spill halo.
  Geometry overlay: 56-station 5-row fissure ribbon (violet → cyan-hot → violet), emissive zigzag core ribbon,
  emissive motes, 13×2 lip teeth, 8 drifting rock shards, 7 pulled-out cyan/violet crystal shards + twin sprouts,
  broken halo ring: 40 slots (≈28 faceted glints + companions) tilted −26°/−22°, cyan-tinted on the rift side.
  LOD1: 40×22 sphere, 26-station ribbon, 3 shards, 2 crystals, 13 halo slots, no teeth.
- **`moon_eclipse`** — front/back spherical caps (Rc 6.6 / 9.5, R 4 m) with 10 relief craters + 4 maria, dark
  aubergine palette (`#0a0712`→`#241a36`→`#48345e`) with warm corona bounce and ember-lit rims on the diamond-ring
  side; chamfered rim band (lit ember→gold arc). Corona: emissive inner ring (64-seg, r 4.02–4.34), vcol gold→ember
  collar, 40 long back rays + 24 short front rays (faceted kites, wind-biased to the upper-left), 15 emissive Baily
  beads along the exposed limb, 4-point diamond flare at −38° (emissive, 2.55 m long + trailing cross), 3 small
  flares, tilted orbit of 10 ember shards (2 molten emissive) + 5 ember slivers. LOD1: 20-seg disc, 16+10 rays,
  28-seg ring, 6 beads, 1 flare, 5 shards.
- **`sky_rift_tear`** — local slit frame (s along, w across, z out) canted −24° in XY, half-length 7.4 m, max
  half-width ≈1.95 m: hull-width profile with bulge and edge noise. Layers: back lid (deep indigo, double-sided) +
  void rim frame; bright interior lens (7 cross strips: violet edge → cyan → white-hot centre, faceted z bulge);
  emissive zigzag core ribbon (double-sided, 34 stations); peeled-back torn lips per side (bright violet inner edge →
  violet ridge → indigo jagged tooth tips, double-sided); 8 branching cracks (3 emissive); 16 orbiting torn shards
  (9 vcol shard plates, 4 crystal gems, 3 emissive slivers); 6 filament arcs (2 emissive, 4 saturated cyan/violet);
  9 drifting motes. LOD1: 15 stations, 5 shards, 2 branches, 2 arcs, 3 motes.
- **`sky_cloud_bank`** — 41 billow lobes on a flat shadowed shelf (floor at y −3.65, soft-flattened belly 14%):
  left tower (4 lobes), centre-right hero cumulus (6 lobes to y ≈ 4.0), low right shoulder, mid fillers front + back,
  8 trailing wisps, 8 rim tufts. Each lobe is a lat-long blob with low-frequency lump jitter, soft floor, and a
  5-tone normal-graded palette plus hash facet variation, warm rim on sun-grazing crowns, peach bounce underbellies.
  LOD1: 14 lobes (6×4) + 1 wisp cluster.
- **`sky_cloud_storm`** — 56 lobes + extras: two-tier sheared anvil slab (15 flattened lobes, x −14.5…+15), 7-layer
  billowing tower with front/back shoulders and crown puffs reaching the anvil, 12-lobe dark shelf base, shelf front
  lip puffs, 7 scud puffs underneath, 7 wide rain curtains (faceted 4-sided wedges with pale streaks), and a jagged
  ≥5-station lightning bolt in front of the storm (z ≈ 4.6–5.0) with 3 branches (LOD1: 1 coarse bolt, 4 curtains).
  Dark slate-indigo body (`#0a0c20`→`#454e90`), warm golden rims (`#c08a5a`) on the sun-grazing tops (rimBoost
  1.3–1.5 on anvil/crown).
- **`sky_cloud_lenticular`** — 5 faceted lens (saucer) shells with a rim band (smooth-equator profile, lumpy rim,
  tilted + yawed, 22×7) stacked with offsets: 7.0×1.15 → 5.6 → 4.2 → 2.9 → 1.75 m radii, plus 4 side eddies.
  Cream-gold rim band, lavender-blue shadowed bellies, warm crowns. LOD1: 3 lenses (10×3) + 1 eddy.
- **`sky_floating_isle`** — pivot on the plateau top. 7-ring × 32-segment irregular plateau (radius 4.1–5.9 m) with
  painterly grass patches, winding dirt trail, pond + stream bed tint, 12 grass tufts, 9 flowers, pebbles; ragged
  turf lip with 10 hanging turf tongues; three stratified cliff bands (sandstone / warm grey / slate purple, 24+
  per-face jag, crack columns, wet dark streak behind the fall, moss caps); inverted keel (6 × 18 rings, hanging
  fins, tip at y −8.75); 8 hanging spires (3 segments + spike); 11 rock chunks in 2 debris chains + rim dangles
  (to y −13.0); faceted pond (14 seg, foam ring gems, rim stones, lily pads) + thick stream ribbon + 3-rafter
  waterfall (8 stations, 5.6 m drop, white-cyan centre streak, teal edges, lip foam gems, 5-puff mist, falling drops);
  wind-bent tree (5-segment curved trunk, root flares, 3 branches, 8 wind-stretched foliage lobes, 11 leaf-blade
  sprays, base rocks); ruined shrine on a 2-tier octagonal dais (steps, 4 pillars + capitals, broken jagged tops,
  lintel + cap block + gold keystone gem, broken back wall, fallen lintel + rubble, pedestal + bronze lantern with
  emissive-looking vcol amber core gem, posts, roof, finial gem); crystal vein cluster (8 cyan/violet gems + cyan
  vein ribbon) on the back-left flank; 12 orbiting chips (4 mossy caps), 2 mini islets (rock + grass cap + tiny tree
  /crystals); 7 hanging vines with leaf blades. LOD1: 14-seg plateau/strata, coarse keel, 3 spires, 3 debris, 4 tree
  clumps, simplified shrine, 2-station fall, 4 chips, 2 mini islets static.
- **`sky_aurora_arc`** — arch centred on the pivot (y offset −3.25, z +0.95): 5 pleated curtains (hero front, three
  deeper behind, one short front-left) sweeping ±60° along x = 14.2 sin θ, hem `2.6 − 11.2 (1−cos θ)/(1−cos 62°)`,
  jagged drips, wavy top, 4 tiers (6 in LOD0) of vertical ripple, front + back faceted surfaces, serrated hem strip
  with bright mint underside. Colours mint → teal/cyan → sky blue → violet → deep violet; per-station ray
  striations. 17 vertical ray fins on the two hero curtains, 3 flat emissive hem ribbons (mint/white, mint, sky),
  12 star glints (6 emissive). LOD1: 3 curtains (14 stations, 3 tiers), 1 glow ribbon, 4 glints.
- **`sky_constellation_shards`** — 12 star crystals laid out as a winged sky-serpent (head, hero heart, body, tail,
  two 3-star wings, 2 minor stars), 10 links. Crystals: `addGem` (5–8 sides, shoulder, twist) + mirrored shorter back
  gem + emissive core gem, 4 palette families (hero blue-cyan-white, gold, cyan, violet); hero star gets emissive and
  vcol 4-point sparkle crosses. Filaments: bowed 9-station faceted ribbons (emissive ice-cyan gradient) with a bead
  gem at each bow midpoint. 2 dashed elliptical orbit arcs around the hero star (16 + 14 dashes, 3 emissive),
  7 distant star glints, 14 dust gems. LOD1: 10 stars (hero gets core + back gem), 5 filaments, 8 dashes.

## 6. Validator (`validate_f3_sky.mjs`, 720/720 PASS)

Per asset (≈80 checks): LOD0 + LOD1 GLB vcol contract (`validateGlb` + `validateVcolProfile`), budgets and
`≤ 75%` LOD1 rule, metadata tri match, material count/names/roughness/metallic/white factor/no textures/emissive
match, **vertex-colour audit** (distinct colours, luminance span, near-white fraction, mean luminance), max
dimension / height / not-flat, pivot rules (centred per axis; isle: horizontal centre + ≥20 plateau vertices on
y≈0 plane + keel below / tree above), LOD1 envelope (±0.8 m), metadata fields (ids, role, pivot, units, scene/GLB
paths, lod distance, bounds/size/footprint, placement ranges, all-8-mood coverage, notes, no colliders, glow
documentation), scene text (res:// paths, visibility range, `cast_shadow = 0` ×2, no physics nodes), layer-1
mirror byte-equality (4 files), `.import` sidecars, and render audits (PNG decode 1280×800, subject coverage > 2%,
≥40 colour buckets, highlight pixels). Writes `validation_report.json` + `<id>_validation.json`.

## 7. Rebuild / validate / render (from worktree root)

```bash
node assets/tools/asset-pipeline/pairs/f3-sky/build_sky.mjs all          # or a single id (see DEFS in build_sky.mjs)
godot --headless --path aether --import                                  # creates *.glb.import; never delete aether/.godot
node assets/tools/asset-pipeline/pairs/f3-sky/validate_f3_sky.mjs        # PASS 720/720
node assets/tools/asset-pipeline/verify-glb.mjs --profile vcol aether/assets/models/pairs/f3-sky   # 18/18
bash assets/tools/asset-pipeline/pairs/f3-sky/render_all.sh [id ...]     # 18 quad renders (+ hero iso manually)
```

Render modes: pure-vcol assets (`sky_cloud_bank`, `sky_cloud_storm`, `sky_cloud_lenticular`,
`sky_floating_isle`) are rendered with `--vcol`; emissive-accent assets (`rift_moon`, `moon_eclipse`,
`sky_rift_tear`, `sky_aurora_arc`, `sky_constellation_shards`) are rendered **without** `--vcol` so the documented
`sky_glow` material shows (same convention as f2 landmarks).

**Do not touch:** `emitSkyAsset` metadata wiring, `sky_vcol` roughness 0.8 / white factor / metallic 0, the
2-material cap, gltfpack flags, validator thresholds, `sky_role` tags, pivot conventions, collider-free scene shape.
Edit palettes (`PAL_*`), shape builders (`build*`) and `DEFS[id].meta.placement / mood_palette` notes freely; rebuild
and re-validate after any change. Bump the asset's `triangle_budget_lod0/1` in `DEFS` + validator `SPECS` together
if a redesign legitimately needs more triangles.
