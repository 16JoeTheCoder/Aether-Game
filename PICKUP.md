# PICKUP — b1-work-a (branch `pass1/b1-work-a`, chain W2 second half)

## Status: COMPLETE — forge, aether_mine AND deferred refinery all built/validated

## New this pass: refinery (deferred Wave 1 asset)
- `assets/tools/asset-pipeline/pairs/b1-work-a/build_refinery.mjs` builds all 4 states × LOD0/LOD1 +
  `.tscn` scenes, `refinery.json`, `refinery_validation.json`, `.import`s, layer-1 mirrors.
- Design: 6×6 m brick hall, weathered red-brown `Roof_RoundTiles_6x6` + `Roof_Front_Brick6` gables
  at z ±3 (ridge 8.31); copper still (left) + iron still (right) on fired masonry pedestals at
  x ±3.6, z −1.2 (r 1.05, h 6.0, firebox arch ember glow, patina/strap bands, glow hatch) rising
  to ~8.66 m; flanged feed pipes to the roof-ridge aether crystal converter (~9.85 m, blue + violet
  clusters, coil rings, cradle/struts, ridge condensing line); front crystal hopper at (1.95, 3.62)
  with crystal charge + catch crate; ore crates, ore piles, copper ingot stack, barrels, pressure
  gauge on front-right bay, gable timber + iron plaque/aether diamond, hanging retort sign, 5-plank
  iron-strapped door; cool `#9fe6ff` window glow + warm fireboxes.
- States: UC (plinth, floor frame/deck half, 4 wall bays + studs, roof skeleton + back-left tile
  patch, half-height copper still, right still foundation, partial pipe + loose pipes, converter
  frame, scaffold + ladder, site stores); intact; damaged (front-right roof hole + charred rafters,
  right wall front-bay breach + charred studs, iron still broken 33% leaning + cracked, right pipe
  snapped into 3 pieces, 5 crystal spill clusters, leaning hopper, smoke scorch at hole/right still,
  door open −34°); destroyed (broken plinth, 6 grounded brick stubs + 4 uprights, 2 near-horizontal
  auto-grounded collapsed roof panels + charred ridge/rafters, both stills broken to pedestal/vat
  stumps + 5 shards, 4 pipes draped over roof, toppled converter rings + 10 scattered crystal
  clusters, collapsed hopper + crates/broken barrels/fallen sign, 4 graded rubble fields + ash).

## Numbers (LOD0/LOD1 tris, budget 15000)
- forge: UC 9554/3620 · intact 14884/6026 · damaged 14947/5340 · destroyed 13261/3909
- aether_mine: UC 6560/1460 · intact 8338/1832 · damaged 7564/1342 · destroyed 11191/1357
- refinery: UC 10220/4144 (8 col) · intact 14104/7218 (8) · damaged 14904/7407 (9) · destroyed 14116/2896 (7)

## Checks
- `validate_pair.mjs`: **PASS 278/278** (exit 0) incl. refinery
- `verify-glb --profile vcol aether/assets/models/pairs/b1-work-a`: **24/24 PASS**
- `verify-png.mjs renders/*.png`: **26/26 VALID**; all refinery quads inspected PASS
- Renders committed: `renders/refinery_{under_construction,intact,damaged,destroyed}_quad.png` + `_lod1_quad.png`

## Docs
- `QWEN_NOTES.md`: refinery palette/design, tri table, checks, full REFINERY collapse story in metres
  from pivot (roof hole (1.9, 5.70, 1.0) r~1.5; breach x=+3, z=+2 stub top 0.96–1.46 m; scorch
  epicentres hole + right still (3.6, 5.2, -1.0); collapsed roof panel coverage; stumps/shards/pipes/
  converter/hopper/rubble/crystal positions; swap masks).
- `log.md`: refinery PASS table + fix round notes; `decision.md` §6 addendum.

## Remaining weaknesses
- refinery damaged 14904/15000 (96 headroom); LOD1 7218/7407 rich (kit roof/walls kept by emitter).
- front-right bay has no window (wall gauge + copper pipe instead) to fund stills/pipes/converter.
- hanging sign only in intact (fallen board in destroyed, omitted in damaged); crystal glow is vcol
  highlight contrast only; pedestal fireboxes small at 60 m; collapsed roof covers most of the ruin.
- forge damaged 14947/15000 (53 headroom), intact 14884 (116 headroom).

## Notes
- `refinery` is now DONE; no further assets deferred in this pair. Branch pushed; tree clean except
  untracked `deepseek.md` / `qwen.md`.
