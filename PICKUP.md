# PICKUP — b1-work-a (branch `pass1/b1-work-a`, chain W2 second half)

## Status: COMPLETE (lead-review polish closed)

Both assets (forge, aether_mine) × 4 states finished, rebuilt, imported, validated **185/185 PASS**,
`verify-glb --profile vcol` **16/16 PASS**, **18/18 renders** (16 state quads LOD0+LOD1 + 2 intact spot
quads) re-rendered, opened and inspected **PASS**. Lead review orders in `LEAD_REVIEW.md` are all closed.

## What changed this pass

- **lib_pair.mjs**: graded sooty `addRubblePile` (mid/dark stone base, charred chunks, size^1.5
  distribution, size-correlated tone, darker blocks/tiles, ash dust).
- **forge destroyed**: chimney stump (`buildForgeStack` with `ragged: true`, only destroyed — damaged
  9.3 m stump stays on the old path for budget) now has soot gradient heaviest at base/mouth side,
  authored 2/3-block bond per course, recessed mortar bands with tone variation, jagged broken rim
  blocks around a recessed charred flue (no flat cap), loose tumbling bricks; broken plinth darkened
  0.3→0.62 so rubble/foundation chunks read soot/stone mid-tones. LOD1 stump gets soot-graded 2-box
  shaft + broken crown.
- **aether_mine destroyed**: `addRock` per-face tone variation (warm/cool facets + crevice shading) +
  `fractured` option (angular chipped plates + dark fracture seam strips) on destroyed rocks; crystal
  palette deepened/brightened for contrast + 9 crack-line crystal veins on cave-in/flank fracture
  faces (vertex colour only, no emissive extension); extra low-wide rear cover boulder; rubble fields
  graded down via new `addRubblePile` + higher darken values.

## Final tri counts (LOD0/LOD1, budget 15000, colliders unchanged)

- forge: UC 9554/3620 · intact 14884/6026 · damaged 14947/5340 · destroyed 13261/3909
- aether_mine: UC 6560/1460 · intact 8338/1832 · damaged 7564/1342 · destroyed 11191/1357

## Checks

- `validate_pair.mjs`: PASS 185/185 (exit 0)
- `verify-glb --profile vcol aether/assets/models/pairs/b1-work-a/forge aether_mine`: 16/16 PASS
- `verify-png.mjs renders/*.png`: 18/18 VALID; every PNG opened and inspected PASS

## Remaining weaknesses (honest, non-blocking)

- forge damaged 14947/15000 (53 headroom), intact 14884 (116 headroom) — remove hidden geometry first.
- forge key-lit roof slope still warm terracotta; LOD1 chimney is a plain 2-box shaft + crown.
- mine rear shows a narrow dark crevice between boulders from directly behind (reads as cave shadow);
  LOD1 rocks are coarse faceted cones (authored far LOD, silhouette correct).
- crystal glow is vertex-colour highlight contrast only (documented vcol contract; no emissive).

## Notes

- `refinery` remains NOT BUILT (out of Wave 1 visual scope; spec in HANDOFF/decision).
- Full collapse-story coordinates (metres from pivot) are in `assets/tools/asset-pipeline/pairs/b1-work-a/QWEN_NOTES.md`.
