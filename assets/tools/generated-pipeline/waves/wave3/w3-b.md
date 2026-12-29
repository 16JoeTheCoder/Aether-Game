# Wave 3 · Lane W3-B — `breakables_more_b`

Read `WAVE_CONTEXT.md`, `ART_STYLE.md`, `README.md`, this brief, and the one example generator
`/home/main/Documents/open-world/_work/custom_assets/world_slots/build_a1.mjs`.

Output folder: `aether/assets/models/generated/breakables_more_b/` (4 assets = 2 intact/broken pairs,
new folder). Wave 3.
Generator: `assets/tools/generated-pipeline/generators/breakables_more_b/build_wave3_breakables_b.mjs`.
Scratch/QC: `_work/generated_assets/breakables_more_b/`.

Family: village breakables (`theme: "village"`, `tags: ["breakable", "break_pair"]` plus one extra tag
per pair: `stall` / `lantern`). Palette timber `#6B4A32`, linen `#D9C9A8`, aged brass `#B68B46`,
teal-gray `#395463`, weathered stone `#8A8172`, clay/terracotta (mix Petrel orange `#E8782E` + timber,
sat ≤ 0.62), moss. Each pair matches in scale, palette and footprint so the broken version can swap in
place: same origin (floor centre, min_y = 0), broken parts snapped/fragmented with visible raw fracture
faces and scattered pieces staying inside the intact footprint ±15%. Each sidecar carries
`"break_pair": "<partner id>"` (both directions). Intact `solid: true`, broken `solid: false`. Every
asset: `place: "floor"`, `wave: 3`, `lane: "W3-B"`, `theme: "village"`. Grounded `min_y = 0`, front -Z.
LOD1 keeps same node names/silhouette. No letters; signs are pictograms only.

| # | name | target size [w,h,d] m | solid | pivots | look & must-haves | LOD0 tris |
|---|---|---|---|---|---|---|
| 1 | `break_stall_intact` | [2.4, 2.4, 1.4] | true | — | 2.4 m market stall: 4 timber posts on stone feet, plank counter, thick sloped linen awning (closed solid, sagging, patched, orange stripe, rope ties), brass hanging scale with 2 pans, pictogram sign board over counter (mug/bread mark, brass corners), 2 baskets with produce lumps. `break_pair: "break_stall_broken"`. | 1500–2800 |
| 2 | `break_stall_broken` | [2.5, 1.2, 1.6] | false | Collapsed stall remains: 2 posts snapped, awning fallen in folds over the counter, counter split into 2 halves leaning, baskets tipped with produce lumps rolled nearby, sign board broken in half (pictogram split), rope/splinters inside footprint. `break_pair: "break_stall_intact"`. | 1400–2600 |
| 3 | `break_lantern_intact` | [0.85, 2.8, 0.85] | true | `emissive_slot` | 2.8 m village lamp post: timber post on a stone wedge base with rope wrap, curved brass bracket arm, hanging cage lantern (brass/teal-gray frame, closed chambered panes, inner amber-orange `emissive_slot` glow core), small ring finial, a little moss. `break_pair: "break_lantern_broken"`. | 1300–2400 |
| 4 | `break_lantern_broken` | [1.2, 0.75, 1.1] | false | — | Fallen lamp post remains: snapped post stub leaning off the stone base, lantern on its side with bent cage and dark empty core (no glow), shards as closed solid chunks (no thin sheets), splinters and popped brass bracket inside footprint. `break_pair: "break_lantern_intact"`. | 1200–2200 |

Acceptance: all 4 built; `check_asset.mjs` PASS (validates `break_pair` sibling both ways and
`emissive_slot` node presence only on the intact lantern); `verify-glb.mjs --profile vcol` PASS; QC
sheet rendered + inspected per asset (broken matches intact); sizes ±10%; palette sat ≤ 0.62; LOD
ratio 35–60%; floor props `min_y = 0`; no letters.
