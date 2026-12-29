# Wave 2 · Lane W2-M — `breakables_pairs`

Read `WAVE_CONTEXT.md`, `ART_STYLE.md`, `README.md`, this brief, and the one example generator
`/home/main/Documents/open-world/_work/custom_assets/world_slots/build_a1.mjs`.

Output folder: `aether/assets/models/generated/breakables_pairs/` (8 assets = 4 intact/broken pairs,
new folder). Wave 2.
Generator: `assets/tools/generated-pipeline/generators/breakables_pairs/build_wave2_breakables.mjs`.
Scratch/QC: `_work/generated_assets/breakables_pairs/`.

Family: village breakables (`theme: "village"`, `tags: ["breakable", "break_pair"]` for all; extra tag
`barrel`/`crate`/`pot`/`sign` per pair). Palette timber `#6B4A32`, linen `#D9C9A8`, aged brass
`#B68B46`, teal-gray `#395463`, weathered stone `#8A8172`, clay/terracotta (mix Petrel orange `#E8782E`
+ timber, sat ≤ 0.62), moss. **Each pair matches in scale, palette and footprint** so the broken
version can swap in place: same origin (floor centre, min_y = 0), broken halves snapped/fragmented
with visible raw fracture faces and scattered pieces staying inside the intact footprint ±15%. Each
sidecar carries `"break_pair": "<partner id>"` (both directions). Intact `solid: true`, broken
`solid: false`. Every asset: `place: "floor"`, `wave: 2`, `lane: "W2-M"`, `theme: "village"`. Grounded
`min_y = 0`, front -Z. LOD1 keeps same node names/silhouette.

| # | name | target size [w,h,d] m | solid | look & must-haves | LOD0 tris |
|---|---|---|---|---|---|
| 1 | `break_barrel_intact` | [0.9, 1.1, 0.9] | true | 1.1 m coopered barrel: stave ridges, 3 brass/iron hoops, bung plug, orange paint mark, lid with plank gap; `break_pair: "break_barrel_broken"`. | 1000–2000 |
| 2 | `break_barrel_broken` | [0.95, 0.55, 0.95] | false | Snapped barrel remains: lower half staves split outward with jagged raw ends, one hoop popped loose and lying, 3–4 loose staves + splinters, torn lid half leaning; reads as the same barrel destroyed. `break_pair: "break_barrel_intact"`. | 900–1900 |
| 3 | `break_crate_intact` | [1.0, 1.0, 1.0] | true | 1.0 m crate: plank sides with corner battens + brass nails, pictogram stencil (arrow/cog, no letters), hand grips on two sides, rope tie, slightly uneven planks. `break_pair: "break_crate_broken"`. | 900–1800 |
| 4 | `break_crate_broken` | [1.05, 0.5, 1.05] | false | Shattered crate remains: 2 broken side panels + corner post standing, lid snapped in two lying askew, scattered planks/slats with jagged ends, nails, rope tail. `break_pair: "break_crate_intact"`. | 800–1700 |
| 5 | `break_pot_intact` | [0.75, 0.8, 0.75] | true | 0.8 m clay pot: bulging terracotta body with painted brass/orange band + chevron mark, thick rim, two small ear handles, lid/plug, chipped rim notch. `break_pair: "break_pot_broken"`. | 800–1600 |
| 6 | `break_pot_broken` | [0.85, 0.35, 0.85] | false | Broken pot remains: base ring + 4–5 curved shards spread outward with jagged edges, inside darker shading, a few spilled pebble/seed lumps; same terracotta + band paint. `break_pair: "break_pot_intact"`. | 700–1500 |
| 7 | `break_sign_intact` | [1.4, 2.0, 0.5] | true | 2.0 m village sign: timber post with stone wedge base, hanging/double-sided plank sign board (pictogram: mug/bread mark, brass corner brackets, rope ties), small pennant. `break_pair: "break_sign_broken"`. | 1000–2000 |
| 8 | `break_sign_broken` | [1.4, 1.1, 0.8] | false | Broken sign remains: snapped post stub leaning on the stone base, sign board cracked into 2 halves lying/leaning (pictogram split across), broken bracket + rope, splinters. `break_pair: "break_sign_intact"`. | 900–1800 |

Acceptance: all 8 built; `check_asset.mjs` PASS (validates `break_pair` sibling + matching schema);
`verify-glb.mjs --profile vcol` PASS; QC sheet rendered + inspected per asset; each broken version
rendered beside nothing but obviously matches its intact partner (compare sizes/palette); sizes ±10%;
palette sat ≤ 0.62; LOD ratio 35–60%; floor props `min_y = 0`; no letters.
