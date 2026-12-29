# Wave 2 · Lane W2-L — `super_nature_b`

Read `WAVE_CONTEXT.md`, `ART_STYLE.md`, `README.md`, this brief, and the one example generator
`/home/main/Documents/open-world/_work/custom_assets/world_slots/build_a1.mjs`.

Output folder: `aether/assets/models/generated/super_nature_b/` (4 assets, new folder). Wave 2.
Generator: `assets/tools/generated-pipeline/generators/super_nature_b/build_wave2_nature_b.mjs`.
Scratch/QC: `_work/generated_assets/super_nature_b/`.

Family: oversized super-nature, woodland/glow side (`theme: "wild"`, `tags: ["super_nature", "wild"]`).
Palette moss `#5D744A`, root green `#6FA347`, timber `#6B4A32`, linen `#D9C9A8`, weathered stone
`#8A8172`, teal-gray `#395463`; accent storm cyan `#6FD3FF` (glow only) + web red `#D94B3D` (small
berries, sat ≤ 0.62). Chunky closed solids, no alpha planes. Every asset: `place: "floor"`, `wave: 2`,
`lane: "W2-L"`, `theme: "wild"`, `tags: ["super_nature", "wild"]`. Grounded `min_y = 0`, centred,
front -Z. Emissive geometry = child node named exactly `emissive_slot`; LOD1 keeps same node
names/silhouette.

| # | name | target size [w,h,d] m | solid | pivots | look & must-haves | LOD0 tris |
|---|---|---|---|---|---|---|
| 1 | `giant_luminous_mushroom` | [3.0, 3.8, 3.0] | true | `emissive_slot` | 3.8 m cap cluster: 3 mushrooms (one 3.8 m tall with 2.4 m cap, two 1.4–2 m) with thick stipes + rings, spotted caps (moss/teal-gray with linen spots), underside gills as cyan `emissive_slot` glow ring/disc, 3 tiny base mushrooms + moss/stone clump. | 1900–3300 |
| 2 | `giant_creeper_root` | [4.0, 3.2, 1.8] | true | — | 4 m twisting arch: thick braided creeper/root rising from two mossy earth mounds and arching over a clear opening ≥ 2.2 m wide × 2.4 m high, bark ridge segments, 3 hanging vine loops with leaves, root flares at bases, small flowers. | 2000–3400 |
| 3 | `giant_bramble` | [2.5, 2.2, 2.5] | true | — | 2.5 m thorn bush: 6–7 thick arching canes tangled from a central root clump, big conical thorns along canes, dark moss/root-green shades, 5 web-red berries/small leaf clusters, one broken cane stub. | 1800–3200 |
| 4 | `giant_clover_patch` | [2.4, 0.25, 2.4] | false | — | 2.4 m flat clover patch (≤ 0.25 m tall, non-solid ground cover): 6–7 chunky flat clover leaves (thick ~0.05–0.08 m closed discs, 3-leaflet or round shapes, notched), short stems, 2 small linen/brass flower puffs, moss base disc; min_y = 0. | 1200–2400 |

Acceptance: all 4 built; `check_asset.mjs` PASS; `verify-glb.mjs --profile vcol` PASS; QC sheet rendered +
inspected per asset; sizes ±10%; palette sat ≤ 0.62 (≤ 0.76 only cyan glow); LOD ratio 35–60%;
`emissive_slot` exists in the mushroom; floor props `min_y = 0`; clover patch ≤ 0.3 m tall; no letters.
