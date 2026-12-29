# Pair F (World) — Wave 1 part 2 — decisions, budgets and Qwen hand-off

Branch `pass2/f2-world-b` (base gate commit `191f17e`). DeepSeek built scripts, proportions, part placement,
mesh splits, colliders, LODs, budgets, metadata, validator and 2D placeholders. Qwen does the visual pass
(shapes that read well, materials, colour, wear, glow, final say on looks) by editing the palette/shape
functions and re-running the scripts. No gameplay scripts, no shared files touched.

## 1. File map

| What | Where |
| :--- | :--- |
| Build scripts + lib | `assets/tools/asset-pipeline/pairs/f2-world-b/` — `lib_world.mjs`, `build_lairs.mjs`, `build_landmarks.mjs`, `build_structures.mjs`, `build_icons.mjs`, `validate_world.mjs` |
| Layer-1 intermediates | `assets/models/pairs/f2-world-b/<asset_id>/` (`*_lod0.glb`, `*_lod1_raw.glb`, `*_lod1.glb`, `.tscn`, `.json`) |
| Godot deliverables | `aether/assets/models/pairs/f2-world-b/<asset_id>/` (`*_lod0.glb`, `*_lod1.glb`, `.glb.import`, `<id>.tscn`, `<id>.json`, `<id>_validation.json`) |
| 2D deliverables | `aether/assets/models/pairs/f2-world-b/icons/` (`*.svg`, `icons.json`), `.../boss_portraits/` (`*.svg`, `*.png`, `boss_portraits.json`) |
| Spot-check renders (2 only) | `assets/tools/asset-pipeline/pairs/f2-world-b/renders/` — `lair_deadly_quad.png`, `bridge_stone_arch_quad.png` |
| Reports | `validate_world.mjs` → `pairs/f2-world-b/validation_report.json` + per-asset `*_validation.json` (432/432 checks pass) |

## 2. Asset list, budgets and numbers (validator output)

| Asset | Kind | LOD0 tris | Budget | LOD1 tris | Height | Footprint | Colliders | Material(s) |
| :--- | :--- | ---: | ---: | ---: | ---: | :--- | ---: | :--- |
| `lair_easy` | boss_lair (easy, SUNLIT_WILDS, slot HIVE_LORD) | 5 962 | 15 000 | 672 | 7.3 m | 28.9 × 29.2 m | 16 | vcol + glow |
| `lair_hard` | boss_lair (hard, BASALT_CANYONS, slot ASHEN_COLOSSUS) | 11 438 | 30 000 | 3 144 | 11.1 m | 30.6 × 31.4 m | 25 | vcol + glow |
| `lair_deadly` | boss_lair (deadly, ASH_RIFT, slot RIFT_ARCHON) | 9 819 | 60 000 | 2 398 | 23.2 m | 44.3 × 44.6 m | 20 | vcol + glow |
| `lm_sunlit_wilds` | region_landmark (SUNLIT_WILDS) | 4 859 | 30 000 | 580 | 41.6 m | 21.9 × 21.6 m | 5 | vcol + glow |
| `lm_basalt_canyons` | region_landmark (BASALT_CANYONS) | 2 257 | 22 000 | 1 199 | 48.7 m | 25.0 × 20.2 m | 6 | vcol + glow |
| `lm_crystal_highlands` | region_landmark (CRYSTAL_HIGHLANDS) | 2 098 | 16 000 | 365 | 39.8 m | 16.3 × 15.2 m | 5 | vcol + glow |
| `lm_ash_rift` | region_landmark (ASH_RIFT) | 1 848 | 22 000 | 721 | 51.4 m | 17.6 × 17.2 m | 8 | vcol + glow |
| `waypoint_light_pillar` | waypoint_marker (region any) | 1 790 | 9 000 | 597 | 34.5 m | 6.5 × 6.5 m | 6 | vcol + glow |
| `bridge_stone_arch` | bridge | 10 256 | 20 000 | 1 928 | 4.9 m | 8.2 × 29.8 m (deck 4.3 × 22 m) | 21 | vcol |
| `bridge_timber_rope` | bridge | 4 588 | 14 000 | 544 | 5.2 m | 4.8 × 23.7 m (deck 3.2 × 19 m) | 12 | vcol |
| `well` | prop | 5 924 | 9 000 | 728 | 4.3 m | 5.4 × 5.3 m | 4 | vcol |

Budgets are caps; every asset is comfortably inside. Landmarks/lairs are deliberately lean so Qwen has
head-room (tris are cheap; add layered detail freely up to the cap). `lm_*` are tall single-purpose
navigation silhouettes (30–51 m): they must read from 250 m+ against terrain, waypoint beam from the air.

2D: 6 map icons (`house`, `mine`, `church`, `lair`, `landmark`, `outpost`) = 128×128 SVG, self-contained.
3 boss portrait cards (`ashen_colossus`, `hive_lord`, `rift_archon`) = **PLACEHOLDER** cards: SVG 512×512 with
name/ascended/tagline labels + PNG 512×512 emblem-only (procedural raster, font-free). They are clean labelled
placeholders, not painted art; replace or overpaint in the visual pass (see §5).

## 3. Material strategy (same as gate)

- **Vertex-colour GLB (`--profile vcol`), zero textures.** `world_vcol`: white base factor, metallic 0,
  roughness **0.8** (matte, within 0.68–0.85). All colour comes from `COLOR_0` (linear), palettes authored
  as sRGB hex and converted in `hex()`.
- **Optional second primitive `world_glow`** (`*_glow` node, white base factor, roughness 0.72, metallic 0,
  `emissiveFactor` set per asset): embers/braziers/lava runes `[1.0, 0.62, 0.28]`, sun orbs `[1.0, 0.72, 0.26]`,
  crystal spire `[0.32, 0.78, 1.0]`, waypoint beam `[0.38, 0.86, 1.0]`, ash monolith `[1.0, 0.5, 0.2]`.
  **Contract detail:** glTF `emissiveFactor` is not multiplied by `COLOR_0`, so the glow colour in engine is
  the per-asset factor; `COLOR_0` on glow geometry is still meaningful as lit base colour. Bridges and well
  have one material only. Material count is 1 or 2 for every asset (validator enforces ≤2).
- **LOD1**: authored, not decimated — the builder runs twice; with `LOD.simple = true` boxes lose bevels
  (44→12 tris), blobs/lathes/spikes halve segments, detail branches/dressing/trims drop. Raw LOD1 is packed
  by `gltfpack -noq -kn -km -si 1.0` (frozen flags). Scenes show LOD1 at `visibility_range_begin`
  (55–120 m: well 55, lairs 70/90/120, bridges 100/110, pillar 220, landmarks 260).
- **Pivot / ground**: pivot at footprint centre on y = 0; builder snaps any vertex below y = 0 to 0; all masses
  rest on or below the floor disc (no floaters). Gate/approach is **+Z** for every lair, landmark and bridge.

## 4. Design choices per asset

### Boss lairs (read EASY / HARD / DEADLY from the air; lair, not boss — boss slot only a tag)
- **`lair_easy` (SUNLIT_WILDS, easy, HIVE_LORD):** low mossy ring — earthen berm mounds + moss cushions,
  11 standing stones with 3 lintels, boulder den cave at −Z with hide curtain, twin carved skull totems at the
  +Z gate, central bonfire with ember glow, loose boulders/log bench/flowers, 2 MegaKit `Prop_Crate` instances
  (`addCrate`). Silhouette: low organic circle in green/gold with a tiny orange ember core.
- **`lair_hard` (BASALT_CANYONS, hard, ASHEN_COLOSSUS):** fortified spiked arena — two-course basalt wall ring
  with crenellations + iron spikes + inner step ring, 8 buttresses, 8 spiked pylons (4 with ember braziers), twin
  8-sided gate towers (11.1 m with crown merlons, spike and banner), arch lintel with iron portcullis fangs,
  sand arena floor with flagstone ring, duel circle, basalt cross, crimson banners, leaning wooden stakes,
  crates. Silhouette: crenellated stone ring + twin towers, grey with crimson banners and orange brazier dots.
- **`lair_deadly` (ASH_RIFT, deadly, RIFT_ARCHON):** jagged obsidian crater-fortress — 18 tall leaning
  obsidian teeth (base+tip tapers up to ~23 m) on a cliff-blob rim, emissive lava seams on alternating teeth,
  7 glowing lava fissures + 3 lava pools on the ash floor, obsidian paving, gate of two 14 m horned pillars
  (3 iron collars + glow collar, 4-segment curved horns, crown spikes, braziers, tattered banners) under a
  sloped obsidian arch with hanging bone fangs, central keeper spire on a 3-step octagonal plinth at −Z (21 m
  jagged lathe, 4 horn blades, 8 shards, glowing rift crystal + 3 small crystals), 4 chain pillars with sagging
  broken chains to anchor blocks, 3 bone-rib arches, stalagmite shards, skull pile. Silhouette: jagged crown,
  glowing crystal at the back, horned gate, red-orange glow. Spot-check render: `renders/lair_deadly_quad.png`.
- Colliders: ring of axis-aligned boxes around the rim/wall (skipping the +Z gate arc), gate towers/pillars,
  keep/den/totems/pylons/bonfire/crates. Gate openings on +Z are >6 m clear.

### Region landmarks (one per real region id in `game_config.json → world.biome_rings`)
- **`lm_sunlit_wilds` — World-Tree Spire (41.6 m):** twisted 10-gon trunk lathe, 8 buttress roots, 7 spiralling
  bark ridges, 5 tiers of branches (23 branches) each with 3-blob leaf clusters + golden hanging sun orbs
  (glow), crown canopy + glowing sun-orb finial, mossy root mound, shrub ring.
- **`lm_basalt_canyons` — Canyon Sentinel Spire (48.7 m):** 7 hexagonal basalt columns on a stepped plinth
  (47 / 31 / 26 / 23 / 19 / 15 / 13 m), ochre strata banding via `strata(t)` + ochre band rings, horned crowns
  on the top three, amber beacon crystal (glow) inside an iron ring at 44 m, 4 fallen column drums, boulders,
  2 ochre pennant poles at the +Z approach.
- **`lm_crystal_highlands` — Highland Crystal Spire (39.8 m):** octagonal 3-tier stone plinth, 8 rune stones
  with emissive cyan/violet inlays and moss caps, 7 giant outer crystals (main 38 m + 6 leaning 10–22 m, mixed
  cyan and violet palettes) with collar shards, 5 emissive inner shards (glow), 12 small base crystals, 12 rim
  rocks.
- **`lm_ash_rift` — Ashen Rift Monolith (51.4 m):** 44 m colossal sword-monolith tilted 7°: 11.2 m crossguard
  with horned quillons, 6-gon blade lathe squashed to a blade cross-section, dark fullers on both faces with 5
  emissive rune bars each, broken-tip shards, 6 edge nicks, 3 glowing edge seams per side, ash crater mound,
  glowing core disc, 4 obsidian anchor obelisks with iron collars + 4 sagging chain tubes to the blade, 14 base
  shards.
- **`waypoint_light_pillar` (34.5 m):** octagonal 2-step dais with inlaid glow ring, 4 stone pylons with bronze
  collars, spikes and glow inlays, bronze emitter pedestal with glowing crystal, 34.5 m faceted emissive beam
  column + bright inner core, 3 floating bronze halo rings with 4 crystal studs each (glow), 4 base crystals,
  corner rocks. Beam is collision-free; 6 colliders on dais/emitter/pylons.

### Bridges + well
- **`bridge_stone_arch` (span 22 m along Z, deck 4.3 m wide, rise 2.95 m):** 16 horizontal bevelled deck slabs
  on a cosine arch, kerbs, spandrel walls, parapets with posts/caps/moss balls, 4 big end piers with ball
  finials, voussoir arch ring both faces + keystone medallion, 2 abutments with wing walls + moss, 2 cutwater
  piers, waterline rocks. **Colliders: 15 deck boxes (max step 0.43 m < 0.45 m player step-up, so the deck is
  walkable end to end), 2 abutments, 4 end piers.** Note: the deck is a ramp of horizontal steps, not a smooth
  slope — a CharacterBody3D walks it; a rigid-body cart would bump (Qwen cannot change that without changing
  metadata; a smooth ramp would need a rotated collider which the box-only scene format does not carry).
- **`bridge_timber_rope` (span 19 m along Z, deck 3.2 m wide, sag 0.28 m):** 21 bevelled planks with yaw
  jitter and nails, 2 sagging stringers + cross joists, 2 four-post trestle towers (stone footings, cap beam,
  X-braces, knee braces, pennants), 4 sagging rope lines (2 heights per side, r 0.05–0.062, with hangers),
  rope coils on posts, bank rocks. **Colliders: 8 flat deck boxes following the sag + 4 tower posts.** Rope
  rails do not collide (intentional).
- **`well` (4.3 m tall):** 8-facet stone ring with rim cap stones + rim blocks, inner shaft faces, water disc,
  moss clumps, 7 paving slabs, 2 timber posts with stone footings and braces, tie beam + ridge beam, pitched
  shingle roof (2 slopes, 5×6=30 staggered shingles per slope, bargeboards, eave fascia, ridge cap), winch
  axle with iron rings, crank arm + wooden grip, rope coils + drop rope, 8-sided bucket with iron bands and
  handle, rope coil on ground, brass lantern on post, kit `Prop_Crate` (box stand-in in LOD1).
  **Colliders: well ring, 2 posts, crate (4).** Water/bucket/axle are decorative (no interaction script).

### 2D
- Map icons: rounded-square badge with warm parchment rim + one bold pictogram per icon; ids exactly
  `house, mine, church, lair, landmark, outpost`; `icons.json` lists res:// paths, colours and usage.
- Boss portraits: `ashen_colossus` (cinder titan torso, horns, fissure cracks, ember core; `lair_hard`
  suggestion), `hive_lord` (winged insectoid, crown horns, magenta eyes; `lair_easy`), `rift_archon` (robed
  figure, prism halo, floating prisms, violet core; `lair_deadly`). Names read from `aether/data/bosses/*.tres`
  (`ASHEN_COLOSSUS` has no display_name in its .tres → card uses "Ashen Colossus"). **Placeholders** — see §5.

## 5. Qwen — where to edit (shape + material steps only) and what NOT to touch

**Edit only:** `PAL_LAIR` / `PAL_STRUCT` / `LM_PAL` (hex palettes at the top of each builder), and the shape
functions `buildLairEasy/Hard/Deadly`, `buildLmWilds/Canyons/Crystal/Ash`, `buildWaypoint`,
`buildBridgeStone/Timber`, `buildWell` (plus helpers in `lib_world.mjs`: `addLathe`, `addTaper`, `addRock`,
`addBanner`, `addBrazier` — keep signatures). Emissive factor per asset is the `glowEmissive` field in the
`DEFS` tables (do not remove the field, adjust values if you restyle glow). After edits re-run the builders,
then `godot --headless --path aether --import`, renders, and `validate_world.mjs`.

**Do NOT touch:** the `{ vcol, glow, colliders }` return shape, the collider arrays/labels (validator checks
deck steps, gate colliders, counts), `STONE_ARCH` / `TIMBER_BRIDGE` deck profiles (walkability math),
`emitAsset(...)` metadata wiring, `world_vcol` roughness 0.8 / white factor / metallic 0, the 2-material cap,
gltfpack flags (`-noq -kn -km -si 1.0`), `validate_world.mjs` thresholds. Adding triangles is fine up to each
budget in §2. Do not rename asset ids, region tags, difficulty tags or boss slots. Rendered spot-checks in
`renders/` are evidence, not adjusted by Qwen (Qwen's own renders go in a new folder or overwrite these).

**What is weak / placeholder right now (Qwen: fix these first)**
1. **All shapes are blocky code primitives.** Quality comes from silhouette + palette. Priority: `lair_easy`
   is the weakest (organic berm reads as a ring of grey-green blobs; moss cushions flat; den mouth needs a
   stronger carved-rock frame + hide awning; totems are simple). `lair_hard` wall segments are visibly boxy at
   close range (add bevel/wear variation, more banner/wall detail; 18k tris of head-room). `lair_deadly`
   reads well from afar (see `renders/lair_deadly_quad.png`) but obsidian is uniformly dark — push purple/hi
   edge highlights and glowing seams; teeth could be more irregular.
2. **Landmarks are under-detailed for their caps** (2–5k tris against 16–30k budgets): `lm_sunlit_wilds`
   leaf blobs are round and uniform (add tiers, leaf plates, bark colour) and it is the best of the four;
   `lm_basalt_canyons` columns are clean 6-gons (add chips, fractures, terracing, more drums; fallen drums
   were moved by a rotate-last-triangles hack — check they sit flush); `lm_crystal_highlands` crystals are
   single 5–6 sided addCrystal shards (add secondary facets/base clusters, stronger cyan-violet gradient, glow
   shards need to be visibly brighter than vcol ones); `lm_ash_rift` blade is a smooth lathe — add fuller
   geometry, edge wear, guard detail, and check chain arcs don't clip the blade; rune bars are simple boxes.
3. **`waypoint_light_pillar`** is clean but small in detail; beam is an opaque emissive 8-gon column (no alpha)
   — in engine it will read as a solid glowing rod; additive/unshaded halo or billboard is a Godot material
   tweak outside this pipeline. Palette is bronze/cyan; Qwen may push contrast.
4. **`bridge_timber_rope`** is the leanest structure (4.6k): ropes are 5-sided tubes, towers lack plank
   texture variation; add rope thickness, plank wear, more rocks/grass. `well` roof shingles are floating
   boxes above thin slopes — they read fine at distance; check up close. Bucket is static.
5. **Boss portrait PNGs are emblem-only raster placeholders (no text) and the SVGs carry labels + a generic
   prism emblem instead of the PNG emblem** — they are consistent as a card set but not painted art. Qwen:
   either paint over `boss_portraits/*.png` (512×512, keep names) and replace the SVG centre emblem with the
   same art, or regenerate both from `build_icons.mjs` (edit `BOSSES[].draw` and the SVG template). Keep the
   manifest fields + ids, they are validated.
6. **Map icons** are simple flat SVGs; `church` has a stray invisible rect (`opacity 0.001`) left from layout
   — safe to delete when restyling. Keep 128×128 viewBox, no external refs.

## 6. Rebuild / import / validate / spot-render (exact commands, from worktree root)

```powershell
# 1. rebuild (writes layer-1 + Godot folders, scenes, metadata, LODs); each accepts all|easy|hard|deadly etc.
node assets\tools\asset-pipeline\pairs\f2-world-b\build_lairs.mjs all
node assets\tools\asset-pipeline\pairs\f2-world-b\build_landmarks.mjs all
node assets\tools\asset-pipeline\pairs\f2-world-b\build_structures.mjs all
node assets\tools\asset-pipeline\pairs\f2-world-b\build_icons.mjs

# 2. re-import (needed after any GLB/SVG/PNG change; never delete aether\.godot)
godot --headless --path aether --import

# 3. validate (exit 0 = pass; writes validation_report.json + per-asset *_validation.json)
node assets\tools\asset-pipeline\pairs\f2-world-b\validate_world.mjs

# 4. standalone contract check
node assets\tools\asset-pipeline\verify-glb.mjs --profile vcol aether\assets\models\pairs\f2-world-b

# 5. spot render (non-headless viewer, ~10 s each; omit --vcol to keep the emissive material)
godot --path aether res://tools/viewer.tscn -- --model res://assets/models/pairs/f2-world-b/lair_deadly/lair_deadly_lod0.glb --camera quad --out <abs>.png
```

## 7. Wave 2 addendum — static world objects, dwarf props & beast nests (DeepSeek V4.1 Flash)

Same branch, same contract as §3/§5: vertex-colour GLB (`world_vcol` roughness 0.8, white base factor, metallic 0,
zero textures), optional second `world_glow` primitive (roughness 0.72, per-asset `emissiveFactor`), ≤2 materials,
gltfpack `-noq -kn -km -si 1.0`, authored LOD1 via `LOD.simple`, pivot at footprint centre y = 0, +Z approach where
meaningful, box colliders in `.tscn` + metadata. New single-state placeables carry `states: ['intact']`; colliders
and metadata are listed in `QWEN_NOTES.md` (Wave 2 section) and each asset's `<id>.json`.

New files: `lib_props.mjs` (shared Wave 2 helpers; Wave 1 builders untouched) and one `build_<id>.mjs` per asset.
`validate_world.mjs` keeps all 432 Wave 1/2D checks and adds 7 specs (275 checks) for the new assets: budget,
richness floor (`minTris`), collider min/max, height band, pure-vcol vs documented glow factor match, `states`,
and the `rock_arch` walk-through opening clearance rule (no collider in |x| < 2.4 m, y < 3.2 m; clearance metadata).
Glow factors: `crystal_field` [0.45, 0.86, 1.0], `campsite` [1.0, 0.62, 0.28], `dwarf_workbench` [0.45, 0.86, 1.0].
Render protocol: pure-vcol objects WITH `--vcol`; the three glow objects WITHOUT `--vcol`.
