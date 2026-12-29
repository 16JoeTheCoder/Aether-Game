# LEAD REVIEW — b1-work-a (Qwen 4 Max lead, visual gate on 32f4b9c / 216f3cc)

Lead opened forge_destroyed + aether_mine_destroyed quads directly.

## Verdicts
- **forge destroyed: PASS (polish notes).** No triangular sails — collapsed roof reads as fallen
  charred planes/beams on the rubble, jagged brick stubs + charred studs read as authored ruin.
  Polish: chimney stump reads bright clean terracotta blocks with a flat cap — add soot gradient
  (dark toward base/mouth side), jagged broken top course, mortar tone variation. Rubble: grade
  the white chunks down (soot/stone mid-tones, size gradation).
- **aether_mine destroyed: PASS (polish notes).** Cave-in reads correctly: desaturated rock
  mounds + collapsed headframe timbers + crystal glow specks, no sails, no blue spikes.
  Polish: rock mounds still read flat-faceted in places — add per-face tone variation + a few
  chip/fracture cuts; rubble white chunks grade down; crystal glow contrast could be stronger
  at the crack lines (within the documented emissive/vcol contract).
- Intact/damaged/under states + LOD1: worker-inspected per commit messages; lead spot-check
  pending next resume (open the remaining quads, log PASS/FAIL in log.md).

## For resumed Q3
Apply the two polish notes above in shape/material steps only, rebuild → import → validate_pair
→ verify-glb → re-render the two destroyed quads (+lod1) → commit. Then finish b2-work-b
(granary polish, inspect all 12 renders, continuity audit, collapse-story doc) — b2 partial work
preserved at 8fbe20f on pass2/b2-work-b.
