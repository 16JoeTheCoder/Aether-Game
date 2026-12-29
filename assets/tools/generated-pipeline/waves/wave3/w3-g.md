# Wave 3 · Lane W3-G — `giant_flora_b1`

Read `WAVE_CONTEXT.md`, `ART_STYLE.md`, `README.md`, this brief, and the one example generator
`/home/main/Documents/open-world/_work/custom_assets/world_slots/build_a1.mjs`.

Output folder: `aether/assets/models/generated/giant_flora_b1/` (4 assets, new folder). Wave 3.
Generator: `assets/tools/generated-pipeline/generators/giant_flora_b1/build_wave3_flora_b1.mjs`.
Scratch/QC: `_work/generated_assets/giant_flora_b1/`.

Family: oversized super-nature (`theme: "wild"`, `tags: ["super_nature", "wild", "flora"]`). Palette
moss `#5D744A`, root green `#6FA347`, timber `#6B4A32`, linen `#D9C9A8`, aged brass `#B68B46`,
weathered stone `#8A8172`, teal-gray `#395463`; glow accent storm cyan `#6FD3FF` inside named
`emissive_slot` nodes only (keep the **vertex colour saturation ≤ 0.62** — the folder-wide palette
audit applies to glow geometry too, same as Wave 2 `super_nature_b`). Every asset: `place: "floor"`,
`wave: 3`, `lane: "W3-G"`, `theme: "wild"`. Grounded `min_y = 0`, centred, front -Z. LOD1 keeps same
node names/silhouette. No thin sheets/alpha planes; no letters.

| # | name | target size [w,h,d] m | solid | pivots | look & must-haves | LOD0 tris |
|---|---|---|---|---|---|---|
| 1 | `giant_glow_cap` | [3.2, 4.0, 3.2] | true | `emissive_slot` | 4 m giant glow mushroom: thick curving stem with skirt ring, huge domed cap (~3.2 m wide) with spots on top, gill underside carrying a storm-cyan `emissive_slot` ring/core (chunky gill ridges), 2 smaller caps nested at the base, moss and 2 stones. | 2200–3600 |
| 2 | `giant_spore_pod` | [2.4, 2.8, 2.4] | true | `emissive_slot` | 2.8 m spore pod plant: bulbous ribbed pod (~1.3 m) split along 4 seams revealing a storm-cyan `emissive_slot` glowing core, thick sepals cupping it, curling tendrils, 3 big base leaves, one smaller closed secondary pod. | 2000–3400 |
| 3 | `giant_tendril` | [2.4, 4.0, 2.4] | true | — | 4 m curling giant tendril: thick spiralling vine column rising from a moss/stone base, 3–4 curling side tendrils ending in chunky hooks/coils, a few broad thick leaves, one closed bud at the top. | 1800–3300 |
| 4 | `giant_root_arch` | [5.0, 3.6, 2.2] | true | — | 5 m woven root arch (passable): two thick braided trunk-root pillars meeting in an arch with a clear opening ≥ 2.4 m wide and ≥ 2.6 m high, spiralling root strands, moss patches, 2 bracket fungi, short hanging rootlets (attached, closed solids), stone footings. | 2400–3800 |

Acceptance: all 4 built; `check_asset.mjs` PASS; `verify-glb.mjs --profile vcol` PASS; QC sheet
rendered + inspected per asset; sizes ±10%; palette sat ≤ 0.62 (including glow geometry); LOD ratio
35–60%; `emissive_slot` node present in `giant_glow_cap` and `giant_spore_pod` LOD0/LOD1; root arch
opening passable; floor props `min_y = 0`; no letters.
