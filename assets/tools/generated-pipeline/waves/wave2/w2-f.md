# Wave 2 · Lane W2-F — `village_life_b`

Read `WAVE_CONTEXT.md`, `ART_STYLE.md`, `README.md`, this brief, and the one example generator
`/home/main/Documents/open-world/_work/custom_assets/world_slots/build_a1.mjs`.

Output folder: `aether/assets/models/generated/village_life_b/` (4 assets, new folder). Wave 2.
Generator: `assets/tools/generated-pipeline/generators/village_life_b/build_wave2_village_b.mjs`.
Scratch/QC: `_work/generated_assets/village_life_b/`.

Family: village-life / festival props (`theme: "village"`, `tags: ["village_life", "village"]`). Palette
timber `#6B4A32`, linen `#D9C9A8`, aged brass `#B68B46`, weathered stone `#8A8172`, teal-gray
`#395463`, moss `#5D744A`; accent Petrel orange `#E8782E`. Every asset: `place: "floor"`, `wave: 2`,
`lane: "W2-F"`, `theme: "village"`. Grounded `min_y = 0`, centred, front -Z. LOD1 keeps same node
names/silhouette.

| # | name | target size [w,h,d] m | solid | pivots | look & must-haves | LOD0 tris |
|---|---|---|---|---|---|---|
| 1 | `village_bell` | [2.4, 2.8, 1.4] | true | — | 2.8 m gable-frame bell: two sturdy posts + small shingled gable roof (distinct from human_bell_frame), brass-capped log beam, bronze bell with clapper, knotted rope with orange tassel, diagonal braces, stone feet. | 1500–2800 |
| 2 | `clothesline` | [3.2, 2.3, 0.7] | true | — | 3.2 m clothesline: 2 forked timber poles on stone bases, sagging rope (closed catenary tube), 4 chunky cloths (linen, orange-striped, teal-gray patch, polo with 2 patches) hanging over the line with 2 pegs each, one cloth flapping at an angle. | 1300–2600 |
| 3 | `birdhouse_tower` | [1.1, 2.4, 1.1] | true | — | 2.4 m crooked birdhouse tower: leaning post with 4 stacked mismatched birdhouses (little roofs, round dark entry holes, perches), one tin-can/hat topper, vine wrap, small ladder rung, stone base. | 1400–2700 |
| 4 | `festival_long_table` | [3.2, 1.0, 1.8] | true | — | 3.2 m festival long table: thick plank tabletop on trestle legs, 2 benches, woven runner (linen/orange stripes), plates, mugs, bread loaf, small flower jug, a banner scrap tied to one leg. | 1400–2800 |

Acceptance: all 4 built; `check_asset.mjs` PASS; `verify-glb.mjs --profile vcol` PASS; QC sheet rendered +
inspected per asset; sizes ±10%; palette sat ≤ 0.62; LOD ratio 35–60%; floor props `min_y = 0`; no
letters.
