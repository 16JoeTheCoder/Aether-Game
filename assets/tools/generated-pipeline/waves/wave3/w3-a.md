# Wave 3 · Lane W3-A — `breakables_more_a`

Read `WAVE_CONTEXT.md`, `ART_STYLE.md`, `README.md`, this brief, and the one example generator
`/home/main/Documents/open-world/_work/custom_assets/world_slots/build_a1.mjs`.

Output folder: `aether/assets/models/generated/breakables_more_a/` (4 assets = 2 intact/broken pairs,
new folder). Wave 3.
Generator: `assets/tools/generated-pipeline/generators/breakables_more_a/build_wave3_breakables_a.mjs`.
Scratch/QC: `_work/generated_assets/breakables_more_a/`.

Family: village breakables (`theme: "village"`, `tags: ["breakable", "break_pair"]` plus one extra tag
per pair: `bench` / `chair`). Palette timber `#6B4A32`, linen `#D9C9A8`, aged brass `#B68B46`,
teal-gray `#395463`, weathered stone `#8A8172`, clay/terracotta (mix Petrel orange `#E8782E` + timber,
sat ≤ 0.62), moss. Each pair matches in scale, palette and footprint so the broken version can swap in
place: same origin (floor centre, min_y = 0), broken parts snapped/fragmented with visible raw
fracture faces and scattered pieces staying inside the intact footprint ±15%. Each sidecar carries
`"break_pair": "<partner id>"` (both directions). Intact `solid: true`, broken `solid: false`. Every
asset: `place: "floor"`, `wave: 3`, `lane: "W3-A"`, `theme: "village"`. Grounded `min_y = 0`, front -Z.
LOD1 keeps same node names/silhouette. No letters.

| # | name | target size [w,h,d] m | solid | look & must-haves | LOD0 tris |
|---|---|---|---|---|---|
| 1 | `break_bench_intact` | [1.8, 0.95, 0.65] | true | 1.8 m timber bench: chunky plank seat with 2 brass/iron strap bands and visible fasteners, 3 shaped legs on stone foot pads, low back rail with a painted orange chevron mark, rope lash on one arm, worn notches. `break_pair: "break_bench_broken"`. | 1100–2000 |
| 2 | `break_bench_broken` | [1.9, 0.6, 0.95] | false | Snapped bench remains: seat planks split and heaped/leaning, one leg standing cracked with raw end, back rail snapped in two, popped brass strap, splinters and a loose foot pad; same palette/footprint as intact. `break_pair: "break_bench_intact"`. | 1000–1900 |
| 3 | `break_chair_intact` | [0.85, 1.05, 0.85] | true | ~1 m oversized chair: timber frame, chunky woven linen/rope seat, ladder back with 2 slats, brass corner brackets, one foot wrapped in cloth, orange painted circle mark on seat rail. `break_pair: "break_chair_broken"`. | 900–1700 |
| 4 | `break_chair_broken` | [1.05, 0.6, 1.05] | false | Collapsed chair on its side: 2 legs snapped at raw ends, seat split into two halves with loose woven strands, back slats cracked/leaning, brass bracket bent, splinters inside footprint. `break_pair: "break_chair_intact"`. | 850–1600 |

Acceptance: all 4 built; `check_asset.mjs` PASS (validates `break_pair` sibling both ways);
`verify-glb.mjs --profile vcol` PASS; QC sheet rendered + inspected per asset (broken version visibly
matches its intact partner in scale/palette/footprint); sizes ±10%; palette sat ≤ 0.62; LOD ratio
35–60%; floor props `min_y = 0`; no letters.
