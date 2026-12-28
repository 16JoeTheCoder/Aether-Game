# PICKUP — a2-civic (branch `pass2/a2-civic`)

Status: **ALL BUILT ASSETS COMPLETE + VISUALLY PASSED** — `elder_hall`, `tavern`, `healer_hut`,
`storehouse` (4 states + LOD1 each). Storehouse build commit `e0918e1`; docs/PICKUP commits follow
on `pass2/a2-civic` (see `git log -1`).
Worktree `/home/main/Documents/Aether-Game-worktrees/a2-civic`. `refinery` still NOT built.

## Current state
- Builders: `assets/tools/asset-pipeline/pairs/a2-civic/build_{elder_hall,tavern,healer_hut,storehouse}.mjs`
  (shared lib `lib_civic_parts.mjs`; `lib_civic.mjs`, `lib_civic_kit.mjs` unchanged).
- Validator: `node assets/tools/asset-pipeline/pairs/a2-civic/validate_civic.mjs` → **568/568 PASS**
  (4 assets × 142 checks; storehouse 142/142).
- `verify-glb.mjs --profile vcol aether/assets/models/pairs/a2-civic/storehouse` → **8/8 PASS**
  (whole pair: 36 + 8 = 44 files incl. raw LOD1 intermediates).
- Renders: 32 state/LOD1 quads + 4 continuity strips in `pairs/a2-civic/renders/`; all inspected PASS.
- Docs: `QWEN_NOTES.md` (visual pass, storehouse collapse-story, remaining weaknesses), `log.md`
  (visual pass + storehouse entry), `decision.md` (addenda).

## Final tri counts (LOD0 / LOD1)
| asset | under | intact | damaged | destroyed | budget |
| :-- | :-- | :-- | :-- | :-- | --: |
| elder_hall | 12421 / 3342 | 17957 / 4703 | 17788 / 4626 | 9528 / 1892 | 18000 |
| tavern | 10602 / 2944 | 17632 / 5633 | 17709 / 5437 | 9012 / 1733 | 18000 |
| healer_hut | 9015 / 2392 | 14966 / 3692 | 11819 / 3183 | 7785 / 1533 | 15000 |
| storehouse | 10100 / 2722 | 14755 / 3713 | 14804 / 3927 | 9510 / 1776 | 15000 |

## Storehouse (deferred Wave 1) — DONE
`build_storehouse.mjs`: 6x8 m fortified stone-brick storehouse (3x4 bays), weathered red-brown
`Roof_RoundTiles_6x8` + `Brick6` gables, double plank doors (2x 0.92x2.3, 5 planks, 2 straps) in
ashlar jamb stacks + heavy lintel/keystone + threshold, 3-course corner quoin buttresses, coarse
2-course plinth, hoist beam + rope hook + hanging sack + barred loft window on the front gable,
keys hanging sign, notice board (tested), 5 sacks/crate/barrel/lantern. Destroyed: front-left
corner survives, 3 leaning tiled roof planes + rafters on graded sooty rubble + ash, broken quoins,
fallen hoist beam, flat charred double doors. `addQuoins` / `addNoticeBoard` exercised without
helper changes. Collapse story in `QWEN_NOTES.md`.

## Next
- Optional polish only: LOD1 roofs are plain dark-brown `addLodRoof` slabs (existing shared
  behaviour); budgets tight (elder intact 43, healer intact 34, tavern damaged 291, storehouse
  intact 245 / damaged 196 headroom); healer_hut kiln collider absent in intact (colliders frozen);
  destroyed wall stubs broad (height fields frozen); storehouse has no tall ruin landmark (3.30 m).
- `refinery` remains NOT built (out of Wave 1 scope).
- Never commit `deepseek.md` / `qwen.md`.
