# PICKUP — b2-work-b (branch `pass2/b2-work-b`, chain W2 first half)

## Status: COMPLETE (Wave 1 finish pass done)

All three assets (workshop, market_stalls, granary) × 4 states finished, rebuilt, imported, validated
**445/445 PASS**, `verify-glb --profile vcol` **24/24 PASS**, 24/24 renders (12 LOD0 + 12 LOD1 quads)
opened and inspected **PASS**, continuity audits + collapse-story docs written in
`assets/tools/asset-pipeline/pairs/b2-work-b/QWEN_NOTES.md`.

## What changed this pass

- **granary**: 8-sided bell cupola (replaces pyramid), 2-course split ashlar piers with mortar core +
  bevelled caps, damaged `roofFilter` wiring fixed (roof hole + charred rafters now visible),
  destroyed rebuilt with grounded brick masonry stubs + near-horizontal fallen roof panels +
  toppled cupola louvres/finial + fallen sheaf board + graded rubble (no floating sail), hidden deck
  planks / under-floor barrels removed for budget; LOD1 roof slab fixed.
- **market_stalls**: folded awning drape (12×4 cells, 2-fold wave, valley shading; UC half awning
  too), 3-column folded hanging banners, destroyed rags lifted clear of ash + folded double layer +
  rolled hem ridges, UC pad stones + diagonal brace + half-built counter trestle, darker graded
  rubble.
- **workshop**: 2-course bevelled ashlar plinth (killed duplicate plinth in damaged/UC), applied
  half-timbering on both gables, deeper 5-fold awning drape, destroyed rebuilt with grounded brick
  stubs + perpendicular fallen roof panels (no mid-air roof quadrant) + grounded rafters + fallen
  sign lying flat (no floating sign) + folded cloth scraps; LOD1 full roof slab + gable wedge removal.
- **shared (`lib_work.mjs`)**: weathered dark red-brown roof tile palette/grade, desaturated flat
  moss, folded `addBanner`, graded size-distributed sooty `addRubblePile`, `addFallenRoofPanel`
  (`rotY`), `addMasonryStub` brick tone, `addPlinth` `blockW`, `addRoofSlabLod` axis-z tilt fix.

## Final tri counts (LOD0/LOD1)

- workshop: UC 10788/2764 · intact 14919/4101 · damaged 13835/3867 · destroyed 8975/1715
- market_stalls: UC 4594/1268 · intact 11612/2414 · damaged 12520/2492 · destroyed 5866/1522
- granary: UC 10534/2976 · intact 14743/4013 · damaged 14483/3939 · destroyed 10105/1962

## Build / verify commands

```
node assets/tools/asset-pipeline/pairs/b2-work-b/build_workshop.mjs
node assets/tools/asset-pipeline/pairs/b2-work-b/build_market_stalls.mjs
node assets/tools/asset-pipeline/pairs/b2-work-b/build_granary.mjs
node assets/tools/asset-pipeline/pairs/b2-work-b/validate_b.mjs
node assets/tools/asset-pipeline/verify-glb.mjs --profile vcol aether/assets/models/pairs/b2-work-b/workshop aether/assets/models/pairs/b2-work-b/market_stalls aether/assets/models/pairs/b2-work-b/granary
```

## Remaining weaknesses (honest, non-blocking)

- Roof tiles still read warm terracotta on the key-lit slope (vertex colour + strong studio key);
  shadow slope reads weathered dark brown. Workshop intact 14919/15000 tris (81 headroom).
- Granary piers are small at 60 m; ashlar joints read within ~15 m.
- Cloth folds are geometric cell waves + valley shading (no normal maps); destroyed market rags
  remain stylised striped sheets up close.
- LOD1 roofs/brick stubs are coarse boxes by design; silhouettes match all 4 states.

## Chain next

Worktree b1-work-a (forge + aether_mine destroyed polish per `pairs/b1-work-a/LEAD_REVIEW.md`).
