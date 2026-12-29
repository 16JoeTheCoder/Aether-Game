# Wave 3 · Lane W3-F — `giant_flora_a2`

Read `WAVE_CONTEXT.md`, `ART_STYLE.md`, `README.md`, this brief, and the one example generator
`/home/main/Documents/open-world/_work/custom_assets/world_slots/build_a1.mjs`.

Output folder: `aether/assets/models/generated/giant_flora_a2/` (4 assets, new folder). Wave 3.
Generator: `assets/tools/generated-pipeline/generators/giant_flora_a2/build_wave3_flora_a2.mjs`.
Scratch/QC: `_work/generated_assets/giant_flora_a2/`.

Family: oversized super-nature (`theme: "wild"`, `tags: ["super_nature", "wild", "flora"]`). Palette
moss `#5D744A`, root green `#6FA347` (keep sat ≤ 0.62), timber `#6B4A32`, linen `#D9C9A8`, aged brass
`#B68B46`, weathered stone `#8A8172`; accent Petrel orange `#E8782E` and muted web-red / hex-magenta
blends (sat ≤ 0.62). Same chunky toy-like super-nature language as Wave 2 `super_nature_a/b`: flower/
seed/leaf forms are thick closed solids, **no alpha planes, no paper-thin sheets**. Every asset:
`place: "floor"`, `wave: 3`, `lane: "W3-F"`, `theme: "wild"`. Grounded `min_y = 0`, centred, front -Z.
LOD1 keeps same node names/silhouette.

| # | name | target size [w,h,d] m | solid | look & must-haves | LOD0 tris |
|---|---|---|---|---|---|
| 1 | `giant_thistle` | [1.8, 2.5, 1.8] | true | 2.5 m thistle: sturdy stem with spiny winged ridges, 2–3 big round spiky flower heads (closed cone-spike clusters, muted hex-magenta/brass/linen shades), jagged basal leaves, moss clump base. | 1700–3100 |
| 2 | `giant_seed_head` | [1.6, 3.0, 1.6] | true | 3 m giant seed-head plant: thick bent stem, big bulbous pod cap (~0.9 m) with crown ridge and open pores showing chunky seed balls inside (all solid geometry), 2–3 curling side stems with smaller pods, broad base leaves. | 1700–3000 |
| 3 | `giant_moss_mound` | [2.5, 1.4, 2.5] | true | 2.5 m wide moss mound: layered rounded moss cushions (soft lumpy silhouette), 3–4 chunky mushrooms/bracket caps, small fern fronds, 2 stones, a little root arch — reads as a soft bounce-pad mound. | 1500–2800 |
| 4 | `giant_reed_cluster` | [2.0, 3.2, 2.0] | true | 3.2 m reed cluster: 8–10 thick jointed reed stalks of varied heights, 4–5 big sausage-shaped seed heads (timber/linen tuft tips), long thick strap leaves, moss/stone base clump. | 1500–2900 |

Acceptance: all 4 built; `check_asset.mjs` PASS; `verify-glb.mjs --profile vcol` PASS; QC sheet
rendered + inspected per asset; sizes ±10%; palette sat ≤ 0.62; LOD ratio 35–60%; floor props
`min_y = 0`; no thin sheets/alpha planes; no letters.
