# LEAD REVIEW — a1-homes (Qwen 4 Max lead, visual gate on commit 6f1c8c6)

Round-2 rebuild preserved by lead after worker quota-crash: validator 576/576 PASS, 48 LOD0+LOD1
renders on disk and committed. Lead opened renders directly; verdicts below are the rework order
for the resumed Q1 worker. Peak bar applies ("passable" = FAIL).

## Verdicts

### house_cottage_small — intact: PASS (minor polish left)
- Roof orange is GONE — reads weathered brown/taupe with per-tile variation. Good.
- Residual: a few small green/teal streaks remain on the side roof slope (side + iso views).
  Kill them in `makeTint()` / `roofGrade` (green-stripe suppression), not by adding geometry.
- Silhouette, half-timber gable, door/window/garden dressing all read well at distance and close.

### house_timber_hall — destroyed: FAIL (fatal look)
### house_gabled_town — destroyed: FAIL (same pattern → SYSTEMIC in shared buildDestroyed)
- The collapsed roof remnant reads as **tall flat triangular sails** standing vertically around
  the perimeter (visible in all 4 views of both houses). This is the placeholder look the peak
  bar forbids — it reads as shards/sails, not a collapsed roof.
- Rubble piles read **bright white/grey "popcorn"** — too clean, no soot/size gradation.

## Rework order (shape/material steps only — homes_lib.mjs buildDestroyed + helpers)
1. Replace the vertical triangle remnants with **collapsed roof planes**: large roof sections
   leaning at 20–45° against surviving wall stubs or resting on the rubble field, tile-side up
   with the weathered roof grade + charred underside tone, broken/jagged edges, charred beam
   ends and a few rafters still attached. Nothing vertical-and-flat; nothing floating.
2. Keep the surviving-corner logic and collider blockers as-is (forbidden symbols untouched);
   the remnant transform/`gapMask` composition is editable, the wall-cut height field is not.
3. Rubble: darken + grade (soot near scorch centres, grey stone mid-tones, size gradation
   large chunks → small chips), merge/offset any z-fighting with the ground plane.
4. Apply to ALL SIX houses (shared helper) — then inspect every destroyed AND damaged render
   for the same sail pattern; damaged's charred rafters must correspond to destroyed's remains
   (state continuity addendum still applies).
5. Budgets: the 3 big houses have ~100–700 tris headroom — remove equivalent weight (hidden
   faces, duplicate slivers, unseen backside detail) before adding roof-plane geometry.
6. Rebuild → import → validate_homes → verify-glb → re-render changed states (+LOD1) → inspect
   → update log.md with PASS/FAIL per state → commit+push per asset.

## Still pending from round 2 (worker died before doing these)
- Visual inspection of all 48 renders (lead only spot-checked 3).
- State-continuity audit (side-by-side strips) + continuity PASS/FAIL in log.md.
- Collapse-story doc completion in QWEN_NOTES.md (verify it covers all 6 houses precisely).
- log.md round-2 entry.
