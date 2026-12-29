# Wave 2 · Lane W2-E — `village_life_a`

Read `WAVE_CONTEXT.md`, `ART_STYLE.md`, `README.md`, this brief, and the one example generator
`/home/main/Documents/open-world/_work/custom_assets/world_slots/build_a1.mjs`.

Output folder: `aether/assets/models/generated/village_life_a/` (4 assets, new folder). Wave 2.
Generator: `assets/tools/generated-pipeline/generators/village_life_a/build_wave2_village_a.mjs`.
Scratch/QC: `_work/generated_assets/village_life_a/`.

Family: village-life / comedy props (`theme: "village"`, `tags: ["village_life", "village"]`). Palette
timber `#6B4A32`, linen `#D9C9A8`, aged brass `#B68B46`, weathered stone `#8A8172`, teal-gray
`#395463`; accent Petrel orange `#E8782E` + web red `#D94B3D` sparingly on cloth/paint. Every asset:
`place: "floor"`, `wave: 2`, `lane: "W2-E"`, `theme: "village"`. Grounded `min_y = 0`, centred, front
-Z. LOD1 keeps same node names/silhouette.

| # | name | target size [w,h,d] m | solid | pivots | look & must-haves | LOD0 tris |
|---|---|---|---|---|---|---|
| 1 | `training_dummy` | [1.9, 2.1, 1.0] | true | — | 2.1 m battered training dummy: stuffed linen torso patched with stitched plates on a timber post, bucket/iron pot helm, one springy coil arm (helix tube) holding a wooden club, other arm a stub, sandbag stone base, a few straw tufts. | 1500–2900 |
| 2 | `wrestling_ring_post` | [1.0, 2.4, 1.0] | true | — | 2.4 m corner post: chunky timber post wrapped in 3 rope turns with 2 trailing rope stubs (no full ring), brass cap, torn orange/red corner pennant, 3 stone weights around the base. | 1000–2000 |
| 3 | `trophy_cabinet` | [1.4, 1.8, 0.7] | true | — | 1.8 m open cabinet: freestanding timber display cabinet with 3 empty shelves, open glassless front (closed back/sides), 4 empty brass pegs/hooks, 2 small blank pictogram plaques, red cloth runner strip, short bracket feet. | 1300–2500 |
| 4 | `hero_wanted_board` | [2.0, 2.2, 0.6] | true | — | 2.2 m wanted board: two timber posts + shingled top, board with 3 empty portrait frames (brass corners, blank linen panels) and 3 crime pictograms (burst/star, hammer, lightning bolt — no letters), a red seal stamp, dangling rope/lantern hook, base stones. | 1500–2800 |

Acceptance: all 4 built; `check_asset.mjs` PASS; `verify-glb.mjs --profile vcol` PASS; QC sheet rendered +
inspected per asset; sizes ±10%; palette sat ≤ 0.62; LOD ratio 35–60%; floor props `min_y = 0`; no
letters (pictograms only).
