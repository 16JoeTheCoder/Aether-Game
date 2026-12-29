# Wave 3 · Lane W3-C — `slapstick_more_a`

Read `WAVE_CONTEXT.md`, `ART_STYLE.md`, `README.md`, this brief, and the one example generator
`/home/main/Documents/open-world/_work/custom_assets/world_slots/build_a1.mjs`.

Output folder: `aether/assets/models/generated/slapstick_more_a/` (4 assets, new folder). Wave 3.
Generator: `assets/tools/generated-pipeline/generators/slapstick_more_a/build_wave3_slapstick_a.mjs`.
Scratch/QC: `_work/generated_assets/slapstick_more_a/`.

Family: slapstick comedy toys (`theme: "village"`, `tags: ["slapstick", "village"]`). Palette web red
`#D94B3D`, linen `#D9C9A8`, aged brass `#B68B46`, teal-gray `#395463`, timber `#6B4A32`, stone
`#8A8172`; accent Petrel orange `#E8782E`. Same toy-like oversized silhouette language as Wave 2
`slapstick_toys`: springy/bouncy read, bold shapes, obvious fasteners. Every asset: `place: "floor"`,
`wave: 3`, `lane: "W3-C"`, `theme: "village"`. Grounded `min_y = 0`, centred, front -Z. LOD1 keeps
same node names/silhouette. No letters.

| # | name | target size [w,h,d] m | solid | look & must-haves | LOD0 tris |
|---|---|---|---|---|---|
| 1 | `slap_giant_mallet` | [1.5, 2.4, 1.2] | true | 2.4 m giant comedic mallet standing head-up: barrel-sized staved timber head (1.0–1.2 m diameter, brass end bands, orange star/target ring painted on the faces, a plank missing/patched), thick rope-wrapped handle planted in a chunky stone/timber base block so it reads top-heavy and bonk-ready. | 1500–2800 |
| 2 | `slap_banana_peel` | [0.9, 0.5, 0.9] | false | 0.5 m tall oversized comic banana peel: 3–4 thick curved peel flaps splayed out from a centre stem (all chunky closed solids, warm aged-brass/linen yellow blend, brown-ish tips, inner pale face), one flap curling up higher for a clear trip-hazard silhouette. `solid: false`, low wide footprint. | 800–1500 |
| 3 | `slap_trampoline` | [2.8, 1.0, 2.8] | true | 2.8 m crate-lid spring pad: big round/octagonal taut hide-lid pad (linen/brass rim, zigzag rope lacing, orange target ring), 6–8 chunky closed coil springs (thick tubes) lifting the pad ~0.5 m, heavy timber/stone base ring with 2 sandbag weights, short rope handles. | 1600–3000 |
| 4 | `slap_launch_spring` | [1.2, 1.2, 1.2] | true | 1.2 m vertical coil launcher: heavy base block with brass plate and corner bolts, 4-turn thick teal-gray/brass coil spring, top plunger plate with padded web-red/linen pad, orange up-chevron pictogram on the pad and a side pull-lever with rope tassel. | 1200–2300 |

Acceptance: all 4 built; `check_asset.mjs` PASS; `verify-glb.mjs --profile vcol` PASS; QC sheet
rendered + inspected per asset; sizes ±10%; palette sat ≤ 0.62; LOD ratio 35–60%; floor props
`min_y = 0`; no letters; comedic silhouette unmistakable, closed solids only.
