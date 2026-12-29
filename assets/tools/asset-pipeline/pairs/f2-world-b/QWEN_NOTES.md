# QWEN_NOTES — F2 (World) visual takeover, Wave 1 (Qwen 4 Max, Q5) — PARTIAL (wrap-up order)

Only `lair_easy` was finished before Josef's full wrap-up override. Everything else in f2 is UNTOUCHED
DeepSeek backbone (validated 432/432) and is picked up by DeepSeek / a later solo vision worker.

## lair_easy (DONE, committed)
- Fatal fix: lintels floated at y 4.25 above 2.7-4.1 m menhirs → now seated at min(pair heights)+0.32.
- Berm mounds: rock outcrops + inner terrace steps break the blob silhouette; moss cushions graded
  moss→earth at the skirt via colorFn (no flat green paint).
- Den: carved wedge arch over mouth + 4-strip hide awning shed outward; mouth/jambs kept.
- Gate totems: bigger graded skulls + dark socket eyes; horns kept.
- Bonfire: teepee logs added, ember glow blob enlarged (0.7 r); glow material unchanged (documented emissive).
- Grass tufts (14×3 spikes) around arena floor; palette desaturated gold-greens + warm grey stone:
  moss #556b3a #64793f #75884a; stone #7a7668 #6b675c #878274; stoneDark #4e4b40; hide #9a7c52/#b39468;
  bone #cfc4a8; flower #d09a34 #b95f7c #d6c26e.
- Tris 7210/15000 LOD0, 672 LOD1; 16 colliders unchanged; validator 432/432; verify-glb 2/2 (lair_easy).
- Render: `renders/lair_easy_quad.png` (no --vcol, emissive ember kept), inspected.
- Still weak: berm base forms remain blobby at 250 m; moss caps read flat from directly above;
  flowers tiny. Acceptable for EASY tier at distance; next pass can sculpt berms into terraced earthworks.

## NOT started (remaining f2 scope, in priority order per decision.md §5)
lair_hard boxy walls (18k headroom); lair_deadly obsidian purple/edge highlights + wilder teeth;
lm_sunlit_wilds leaf plates/bark; lm_basalt_canyons chips/terracing + fallen-drum flush check;
lm_crystal_highlands secondary facets + glow contrast; lm_ash_rift fuller geometry/edge wear/chain clip check;
waypoint_light_pillar beam reads as opaque rod (taper + vertical gradation within vcol/glow contract);
bridge_stone_arch per-stone variation/mortar/wear; bridge_timber_rope lean check + rope sag/thickness + plank grain;
well shingle float check up close; icons layered pictograms (delete church opacity-0.001 rect);
boss_portraits placeholder cards → real emblem art in build_icons.mjs BOSSES[].draw + SVG template.
Render protocol: lairs/landmarks/pillar WITHOUT --vcol (documented world_glow emissive); bridges/well WITH --vcol.
Commands + forbidden symbols: decision.md §5/§6 and HANDOFF.md.

## DEEPSEEK W4 WRAP-UP — ALL REMAINING f2 ITEMS COMPLETE
DeepSeek W4 (branch pass2/f2-world-b) finished every item in the untouched list above, each rebuilt → imported →
validator 432/432 → verify-glb 2/2 → re-rendered → inspected → logged → committed → pushed:
- lair_hard (29.3k tris) — split fractured basalt courses, chips/cracks/ochre streaks, stepped buttresses, pylon+gate ember slits,
  iron-bound barrels/spears/rubble.
- lair_deadly (20.6k) — violet obsidian palette + edge highlights, 3-segment kinked asymmetric teeth, glow seams/branches,
  zigzag lava fissures with hot cores, glowing gate/keep veins, purple crystal clusters, beaded chains.
- lm_basalt_canyons (9.3k) — terraced hex drums w/ chipped ledges, cracks, side stubs, layered strata; flush lying-drum rebuild;
  plinth/lichens/rubble/banners cairns.
- lm_crystal_highlands (5.7k) — graded cyan/violet/teal, secondary facet slivers/twin sprouts, 9 hot glow needles + base glow
  needles, rune-band plinth, crystal-veined rocks. glowEmissive [0.45,0.86,1.0].
- lm_sunlit_wilds (15.1k) — 5-tone leaf palette, flat leaf-blade sprays on all 32 branches + 6 tiers, bark rings/knots/ridges,
  layered canopy + fern/grass/flower ring, orb lantern clusters.
- lm_ash_rift (8.1k) — fixed tilt-locked runes/fullers/glow (were floating in side view), edge wear rails + nicks, stepped tip,
  layered guard/crater/anchors, clearance-checked bowed chains with beaded links.
- waypoint_light_pillar (5.8k) — vcol graded tapered light sheath + thin emissive core + star-ray collars + ribbons + motes;
  richer dais/pylons/emitter/halos/crystals.
- bridge_stone_arch (19.9k) — aged mid-tone stone, mortar joints, deck flagstones/puddles/cracks, split kerbs, coping courses,
  detailed posts/piers/voussoirs/medallion, abutment face relief + landing step matching walk colliders, wing walls, cutwaters.
- bridge_timber_rope (13.4k) — plank grain/wear/knots/splits/nails, plumb strapped towers + pulleys + shingled caps + wavy
  pennants, thicker braided sagging ropes + hangers/knots/lashings, sleeper landings + rocks/grass.
- well (8.9k) — fixed inverted roof basis + X ridge beam (now proper gable), rafters, flush lapped shingle rows, ridge cap +
  finials, stone seams/rope notch, post grain/straps/pegs, lantern cage, bucket water/staves, coils, pail, flowers.
- icons — layered SVG pictograms, church opacity-0.001 rect deleted; previews in renders/.
- boss_portraits — composed emblem art in build_icons.mjs BOSSES[].draw + matched vector SVG card; manifest ids/fields kept
  (`placeholder: true` stays because validator requires it).
Continuity: ash rift rune/chain lock, well roof, basalt drum flushness fixed; all collider arrays and deck profiles unchanged.
Remaining weaknesses + tri table: PICKUP.md at root.

## DEEPSEEK WAVE 2 — static world objects + dwarf props & beast nests (all 7 DONE)

Branch `pass2/f2-world-b`. Seven new single-state placeables, built by `build_<id>.mjs` in this folder using the new
additive helper file `lib_props.mjs` (palette `PAL_COMMON`, strata blocks/rocks, moss patches/drapes, lichen, chips,
grass tufts, flowers, ferns, vines, shards, bark tubes, bones, ribs, planks, hide/canvas panels, winding-safe helpers).
No Wave 1 builder/asset was changed; allocator/collider/metadata/emit wiring follows Wave 1 conventions.

### Tri table (validator 707/707 PASS; verify-glb 36/36 PASS)

| Asset | Kind | Region tag | LOD0 tris | Budget | LOD1 tris | Height | Bounds X×Z | Colliders | Materials | Glow factor |
| :--- | :--- | :--- | ---: | ---: | ---: | ---: | :--- | ---: | :--- | :--- |
| `rock_arch` | world_object | SUNLIT_WILDS | 10 456 | 12 000 | 1 424 | 9.50 m | 13.7 × 6.2 m | 4 | vcol | — |
| `giant_roots` | world_object | SUNLIT_WILDS | 5 645 | 8 000 | 679 | 4.47 m | 9.3 × 8.7 m | 3 | vcol | — |
| `crystal_field` | world_object | CRYSTAL_HIGHLANDS | 4 644 | 5 000 | 752 | 4.29 m | 5.8 × 5.3 m | 2 | vcol + glow | [0.45, 0.86, 1.0] |
| `campsite` | world_object | any | 5 873 | 6 000 | 1 028 | 2.50 m | 6.2 × 6.7 m | 4 | vcol + glow | [1.0, 0.62, 0.28] |
| `beast_nest` | world_object | SUNLIT_WILDS | 3 782 | 4 000 | 1 029 | 0.76 m | 4.6 × 4.5 m | 1 | vcol | — |
| `bone_pile` | world_object | BASALT_CANYONS | 2 393 | 2 500 | 631 | 1.27 m | 3.8 × 2.8 m | 1 | vcol | — |
| `dwarf_workbench` | prop | BASALT_CANYONS | 3 327 | 3 500 | 667 | 1.91 m | 4.0 × 2.0 m | 2 | vcol + glow | [0.45, 0.86, 1.0] |

### Placement notes (footprint / colliders / orientation)
- `rock_arch` — walk-through axis along Z (+Z approach), opening clear 5.6 m wide × 5.4 m high (legs at x = ±4.3 m; arch
  soffit centre ≥ 6.2 m). Colliders: `leg_left`, `leg_right` (2.95 × 5.45 × 3.15 m), `buttress_left`, `buttress_right`
  (outer feet). Nothing collides in |x| < 2.8 m. Also fits BASALT_CANYONS with a darker tint.
- `giant_roots` — radial, ~9.3 × 8.7 m, trunk hollow 2.75 m box (h 4.1 m) + two root-cluster boxes (`roots_east`,
  `roots_west`). Root arches reach ~2.3 m; tips out to r ~4.0 m. SUNLIT_WILDS clearings/forest edges.
- `crystal_field` — radial, 5.8 × 5.3 m; `crystal_core` 3.3 × 2.3 × 3.0 m + `satellite_cluster` at (1.85, -1.0).
  CRYSTAL_HIGHLANDS outcrops; glow factor cyan [0.45, 0.86, 1.0] (world_glow).
- `campsite` — +Z = tent entrance/camp front. Tent 3.05 × 2.06 × 3.3 m, fire ring 1.55 × 0.72 × 1.55 m at (0.95, 1.3),
  crate at (-2.25, 1.0), shield/pennant pole at (2.62, -1.35); log seats/firewood/bedroll decorative (no colliders).
  Region `any`, warm ember glow [1.0, 0.62, 0.28].
- `beast_nest` — 4.6 × 4.5 m dirt apron, single 2.75 × 0.96 × 2.65 m `nest` collider; hide drape faces ~+Z/+X quadrant;
  eggs top ~0.72 m. SUNLIT_WILDS beast territories.
- `bone_pile` — 3.8 × 2.8 m, single `bone_pile` collider 2.9 × 1.24 × 1.9 m; ribcage centred, horned skull at +X.
  BASALT_CANYONS / dry-biome dressing. No glow.
- `dwarf_workbench` — bench top 2.34 × 0.86 m at y 0.99..1.04, vice protrudes +Z; colliders `workbench` (2.5 × 1.1 × 0.95 m)
  and `stool` at (1.28, 0.64); scrap bucket + leaning planks at (-1.32, 0.6) decorative. Aether lantern at
  (-0.72, 1.52, -0.24), cyan glow [0.45, 0.86, 1.0]. BASALT_CANYONS / dwarf outposts.

### Renders (all inspected; verify-png 14/14 VALID, 1280×800)
`renders/<id>_quad.png` (LOD0) and `renders/<id>_lod1_quad.png` (LOD1) for all 7 ids. Pure-vcol assets rendered WITH
`--vcol`; crystal_field / campsite / dwarf_workbench rendered WITHOUT `--vcol` (world_glow emissive visible).

### Remaining weaknesses
- `rock_arch`: legs still partly read as stacked weathered blocks from the side (boulders + moss drape soften it);
  studio light washes the warm-grey stone toward cream on sun-facing faces; 3 rounds spent — leave further sculpting.
- `giant_roots`: trunk outer shell is fairly smooth (bark ridges are applied tubes, not displaced geometry); hollow
  interior reads only from the broken side; ferns are simple V-fold fronds; 5.6k/8k headroom for another root.
- `crystal_field`: base is rounded dark boulders + slate plates rather than a fully fractured outcrop; glow needles are
  mostly buried inside the tall shards (glow reads at base slivers + emissive material, not alpha halos); 4.6k/5k.
- `campsite`: canvas panels are low-poly quads with flat box patches; guy ropes are thin 4-sided tubes; LOD1 drops
  patches, shield disc and most ground dressing (tent/fire/tripod/stand silhouette kept); 5.9k/6k no headroom.
- `beast_nest`: hide drape is blob-based rather than a hanging cloth panel (torn flaps + spots added); LOD1 eggs
  simplify to angular white facets/cones; claw gouges on the dirt apron are subtle at aerial distance; 3.8k/4k.
- `bone_pile`: ribs read very bright (bleached) against the earth mound; rib arcs are simple 5-point tubes; 2.4k/2.5k.
- `dwarf_workbench`: small tools vanish at 60 m (read at 8–15 m); several small parts bevel-0 to stay under 3.5k;
  lantern is a single crystal + blob in a wire cage (no glass/alpha by contract); 3.3k/3.5k.
