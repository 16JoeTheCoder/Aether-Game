# Wave 2 · Lane W2-K — `super_nature_a`

Read `WAVE_CONTEXT.md`, `ART_STYLE.md`, `README.md`, this brief, and the one example generator
`/home/main/Documents/open-world/_work/custom_assets/world_slots/build_a1.mjs`.

Output folder: `aether/assets/models/generated/super_nature_a/` (4 assets, new folder). Wave 2.
Generator: `assets/tools/generated-pipeline/generators/super_nature_a/build_wave2_nature_a.mjs`.
Scratch/QC: `_work/generated_assets/super_nature_a/`.

Family: oversized super-nature (`theme: "wild"`, `tags: ["super_nature", "wild"]`). Palette moss
`#5D744A`, root green `#6FA347` (plant accents, keep sat ≤ 0.62), timber `#6B4A32`, linen `#D9C9A8`,
aged brass `#B68B46`; accent Petrel orange `#E8782E` (flower petals / painted tips). Toy-like,
chunky, closed-solid leaves/blades (thick extrusions — no alpha planes, no paper-thin sheets). Every
asset: `place: "floor"`, `wave: 2`, `lane: "W2-K"`, `theme: "wild"`, `tags: ["super_nature", "wild"]`.
Grounded `min_y = 0`, centred, front -Z. LOD1 keeps same node names/silhouette (simplified leaf
count/shape, still reads at 40 m).

| # | name | target size [w,h,d] m | solid | look & must-haves | LOD0 tris |
|---|---|---|---|---|---|
| 1 | `giant_fern` | [3.5, 3.5, 3.5] | true | 3.5 m arching fern: thick curled central shoot (fiddlehead spiral) + 6–7 big arching fronds (each a curved thick rib with 5–7 chunky closed leaflets, moss/root-green shades), 2 small ground shoots, moss base clump. | 1800–3200 |
| 2 | `giant_sunflower` | [2.4, 4.8, 2.4] | true | 4.8 m sunflower with 1.3 m head: chunky leaning stem (~0.4 m thick) with 4 big closed leaves, big round head facing -Z with 2 rings of thick petals (Petrel orange / brass-yellow blends), big seed disc with spiral seed bumps, leafy base mound. | 2000–3400 |
| 3 | `giant_pod_plant` | [2.6, 3.0, 2.6] | true | 3 m pod plant: 3 big pods (0.8–1.1 m) splitting into 3–4 thick valve petals each, exposing clusters of round seeds/pearls inside (closed spheres), curling tendrils, 4 broad base leaves, moss clump; one pod lower/older. | 1900–3300 |
| 4 | `giant_grass_clump` | [2.0, 1.6, 2.0] | true | 1.6 m tall × 2 m wide grass clump: 12–14 broad chunky blades (thick extrusions curving outward, varied heights, moss/root green shades), 3 seed-head stalks with chunky grain bundles, moss/root base. | 1600–3000 |

Acceptance: all 4 built; `check_asset.mjs` PASS; `verify-glb.mjs --profile vcol` PASS; QC sheet rendered +
inspected per asset; sizes ±10%; palette sat ≤ 0.62; LOD ratio 35–60%; floor props `min_y = 0`; no
thin sheets/alpha planes; no letters.
