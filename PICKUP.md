# PICKUP — a2-civic (branch `pass2/a2-civic`)

Status: **visual pass COMPLETE** for `elder_hall`, `tavern`, `healer_hut` (4 states + LOD1 each).
Worktree `/home/main/Documents/Aether-Game-worktrees/a2-civic`. `storehouse` still NOT built.

## Current state
- Builders: `assets/tools/asset-pipeline/pairs/a2-civic/build_{elder_hall,tavern,healer_hut}.mjs`
  (shared lib `lib_civic_parts.mjs`; `lib_civic.mjs`, `lib_civic_kit.mjs` unchanged).
- Validator: `node assets/tools/asset-pipeline/pairs/a2-civic/validate_civic.mjs` → **426/426 PASS**
- `verify-glb.mjs --profile vcol models/pairs/a2-civic/{elder_hall,tavern,healer_hut}` → **36/36 PASS**
- Renders: 24 LOD0/LOD1 quads + 3 continuity strips in `pairs/a2-civic/renders/`; all inspected PASS.
- Docs: `QWEN_NOTES.md` (what changed, collapse-story table, continuity audit, remaining weaknesses),
  `log.md` (visual pass entry), `decision.md` (addendum).

## Final tri counts (LOD0 / LOD1)
| asset | under | intact | damaged | destroyed | budget |
| :-- | :-- | :-- | :-- | :-- | --: |
| elder_hall | 12421 / 3342 | 17957 / 4703 | 17788 / 4626 | 9528 / 1892 | 18000 |
| tavern | 10602 / 2944 | 17632 / 5633 | 17709 / 5437 | 9012 / 1733 | 18000 |
| healer_hut | 9015 / 2392 | 14966 / 3692 | 11819 / 3183 | 7785 / 1533 | 15000 |

## Next
- Optional polish only (budgets tight on intact/damaged: elder 43, healer 34, tavern damaged 291
  headroom): LOD1 roof slab flatness; healer_hut kiln collider absent in intact (colliders frozen);
  destroyed stubs broad (height fields frozen).
- `storehouse` spec remains in `HANDOFF.md` §2 for a later pass (do not build refinery).
- Never commit `deepseek.md` / `qwen.md`.
