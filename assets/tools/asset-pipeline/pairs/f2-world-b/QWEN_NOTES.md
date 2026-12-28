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
