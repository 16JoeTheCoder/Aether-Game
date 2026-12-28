# PICKUP — a1-homes (branch `pass1/a1-homes`)

Status: **COMPLETE (round 3)** — LEAD_REVIEW rework orders executed, all 6 houses verified.
Branch worktree `/home/main/Documents/Aether-Game-worktrees/a1-homes`.

## Current state
- Builder: `assets/tools/asset-pipeline/pairs/a1-homes/build_houses.mjs` (shared lib `homes_lib.mjs`, recipes `recipes.mjs`)
- Validator: `node assets/tools/asset-pipeline/pairs/a1-homes/validate_homes.mjs` → **576/576 PASS**
- `verify-glb.mjs --profile vcol aether/assets/models/pairs/a1-homes` → **48/48 PASS**
- Renders: 48 LOD0+LOD1 quads + 6 continuity strips under `pairs/a1-homes/renders/`; all inspected, PASS.
- Notes: `QWEN_NOTES.md` (Appendix R3 + collapse-story addendum for all 6 houses), `log.md` Round 2/3.

## Final tri counts (LOD0 / LOD1)
| house | under | intact | damaged | destroyed |
| :-- | :-- | :-- | :-- | :-- |
| house_cottage_small | 8700 / 2531 | 12169 / 4615 | 11996 / 5578 | 7926 / 2718 |
| house_longhouse | 8903 / 2758 | 11946 / 5697 | 11790 / 6705 | 7236 / 2532 |
| house_townhouse | 7388 / 2248 | 12899 / 6330 | 12959 / 7442 | 7060 / 2522 |
| house_farmhouse_l | 12618 / 3977 | 14940 / 9864 | 14780 / 10380 | 12227 / 3296 |
| house_gabled_town | 8934 / 2866 | 14885 / 7587 | 14478 / 8622 | 8220 / 2811 |
| house_timber_hall | 9268 / 2963 | 14869 / 7963 | 14233 / 9005 | 8830 / 2831 |

## Next
- Handoff to runtime transition pass (staged intact→damaged→destroyed swaps) using the R3
  collapse-story coordinates in `QWEN_NOTES.md`.
- Optional low-priority polish only: LOD1 roof colour slightly lighter/pinker than LOD0
  (gltfpack vertex-colour averaging); destroyed wall stubs still broad (height field frozen).
- Never commit `deepseek.md` / `qwen.md`.
