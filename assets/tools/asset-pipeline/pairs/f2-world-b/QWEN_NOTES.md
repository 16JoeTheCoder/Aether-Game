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
