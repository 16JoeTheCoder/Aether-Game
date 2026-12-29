# Wave 3 · Lane W3-H — `giant_flora_b2`

Read `WAVE_CONTEXT.md`, `ART_STYLE.md`, `README.md`, this brief, and the one example generator
`/home/main/Documents/open-world/_work/custom_assets/world_slots/build_a1.mjs`.

Output folder: `aether/assets/models/generated/giant_flora_b2/` (4 assets, new folder). Wave 3.
Generator: `assets/tools/generated-pipeline/generators/giant_flora_b2/build_wave3_flora_b2.mjs`.
Scratch/QC: `_work/generated_assets/giant_flora_b2/`.

Family: oversized super-nature (`theme: "wild"`, `tags: ["super_nature", "wild", "flora"]`). Palette
moss `#5D744A`, root green `#6FA347`, timber `#6B4A32`, linen `#D9C9A8`, aged brass `#B68B46`,
weathered stone `#8A8172`, teal-gray `#395463`; glow accents storm cyan `#6FD3FF` and ring teal
`#47C9B8` inside named `emissive_slot` nodes only (keep **vertex saturation ≤ 0.62** — folder-wide
palette audit). Every asset: `place: "floor"`, `wave: 3`, `lane: "W3-H"`, `theme: "wild"`. Grounded
`min_y = 0`, centred, front -Z. LOD1 keeps same node names/silhouette. No thin sheets/alpha planes;
no letters.

| # | name | target size [w,h,d] m | solid | pivots | look & must-haves | LOD0 tris |
|---|---|---|---|---|---|---|
| 1 | `giant_bracket_fungus` | [2.2, 3.0, 1.8] | true | — | 3 m bracket fungus cluster on a dead stump/trunk chunk: 5–7 big overlapping half-moon shelf caps with concentric teal-gray/linen/brass bands and pale rims, chunky and stepped up the stump, moss and roots at base. | 1900–3300 |
| 2 | `giant_vine_curtain` | [2.2, 5.0, 1.6] | false | — | 5 m tall × 2 m wide vine curtain: two thick side vine pillars rooted in stone feet with a top cross-branch at ~5 m, 6–8 hanging chunky vine strands with leaf clusters and 2 hanging closed bulb pods, clear pass-through gap between strands; `solid: false`. | 2000–3500 |
| 3 | `giant_crystal_lotus` | [2.6, 2.2, 2.6] | true | `emissive_slot` | 2.6 m crystal lotus on a wide round pad leaf with an upturned rim: layered thick petals (linen/moss outside), faceted ring-teal/storm-cyan crystal core cluster = `emissive_slot` inside, moss/stone base. | 1900–3400 |
| 4 | `giant_cattail` | [1.4, 3.2, 1.4] | true | — | 3.2 m cattail group: 5–6 thick stalks with big timber/brown sausage seed heads (~0.8 m long, ~0.25 m thick), long thick strap leaves, moss clump and 2 stones at the base. | 1400–2600 |

Acceptance: all 4 built; `check_asset.mjs` PASS; `verify-glb.mjs --profile vcol` PASS; QC sheet
rendered + inspected per asset; sizes ±10%; palette sat ≤ 0.62; LOD ratio 35–60%; `emissive_slot`
node present in `giant_crystal_lotus` LOD0/LOD1; vine curtain has open gap; floor props
`min_y = 0`; no letters.
