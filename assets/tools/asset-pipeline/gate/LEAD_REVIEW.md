# LEAD REVIEW — gate pair (Qwen 4 Max lead, after Q4 quota-crash)

## Preserved
- `d-creatures` committed by lead at `87c653e` — creatures validator **748/748 PASS** (all 12
  stage GLBs + .import sidecars). Creature work is safe; renders/clip strips + continuity audit
  still pending.

## HELD UNCOMMITTED — gate pair WIP (house_01 + wolf_mutated)
`validate_gate.mjs` = **189/190, 1 FAIL**:
`house_01_destroyed: pivot centred on footprint (centre 0.51, -0.11)`

The destroyed-state rework shifted the footprint centre outside tolerance. Resumed Q4:
1. Fix in the **shape/composition steps only** (`build_house_01.mjs` destroyed dressing:
   rebalance rubble piles / roof remnant / wall-stub mass around the footprint centre, or pull
   the offending outlier pieces back inside the intact footprint). NEVER edit pivot/footprint
   math, colliders or the validator threshold.
2. Rebuild → headless import → `validate_gate.mjs` must be **190/190** before committing the
   gate pair. Wolf checks currently pass; commit house_01 + wolf together once green.
3. Then: inspect every gate render (house_01 4 states + wolf quads/clip strips, wolf WITHOUT
   --vcol per its decision.md), state-continuity audit + collapse-story doc (see addendum),
   log.md PASS/FAIL, commit+push.
4. Peak bar applies: house_01 destroyed must not show the triangular-sail remnant pattern the
   lead flagged in a1-homes (see a1-homes/LEAD_REVIEW.md on branch pass1/a1-homes) — collapsed
   roof planes leaning on stubs/rubble, graded sooty rubble.

## Remaining Q4 scope after gate
- d-creatures: render quads per stage + 9-clip frame strips (no --vcol), inspect all, mutation
  flush-placement check at clip extremes, stage-continuity audit, log + commit.
- e1-dwarves: full pass (6 looks × 12 clips), untouched so far.
