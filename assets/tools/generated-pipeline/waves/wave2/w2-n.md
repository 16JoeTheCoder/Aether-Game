# Wave 2 · Lane W2-N — `slapstick_toys`

Read `WAVE_CONTEXT.md`, `ART_STYLE.md`, `README.md`, this brief, and the one example generator
`/home/main/Documents/open-world/_work/custom_assets/world_slots/build_a1.mjs`.

Output folder: `aether/assets/models/generated/slapstick_toys/` (2 assets, new folder). Wave 2.
Generator: `assets/tools/generated-pipeline/generators/slapstick_toys/build_wave2_slapstick.mjs`.
Scratch/QC: `_work/generated_assets/slapstick_toys/`.

Family: slapstick comedy toys (`theme: "village"`, `tags: ["slapstick", "village"]`). Palette web red
`#D94B3D`, linen `#D9C9A8`, aged brass `#B68B46`, teal-gray `#395463`, timber `#6B4A32`, stone
`#8A8172`; accent Petrel orange `#E8782E`. Oversized comic silhouettes, springy/bouncy read, bold
shapes. Every asset: `place: "floor"`, `wave: 2`, `lane: "W2-N"`, `theme: "village"`, `tags:
["slapstick", "village"]`. Grounded `min_y = 0`, centred, front -Z. LOD1 keeps same node
names/silhouette.

| # | name | target size [w,h,d] m | solid | look & must-haves | LOD0 tris |
|---|---|---|---|---|---|
| 1 | `slap_spring_glove` | [1.6, 2.2, 1.6] | true | 2.2 m bouncy boxing glove on a big coil spring: chunky rope-bound timber/stone base plate, tall brass/teal helical coil spring (thick closed tube helix, 4–5 turns), big padded red web-red boxing glove on top (thumb, wrist cuff with brass studs, linen patches/stitch lines, orange knuckle stripe), glove tilted ~12° forward with comedic bounce posture. | 1600–3000 |
| 2 | `slap_bounce_pad` | [2.4, 0.9, 2.4] | true | 2.4 m taut hide/barrel-lid bounce pad on short legs: big round taut pad (linen/brass-rimmed hide stretched over a lid, rope zigzag lacing around the rim, brass corner caps), 4 short splayed timber/metal legs lifting it ~0.5 m, 2 visible coil springs tucked under near the centre, rope handles, small orange target ring painted on the hide. | 1400–2800 |

Acceptance: both built; `check_asset.mjs` PASS; `verify-glb.mjs --profile vcol` PASS; QC sheet rendered +
inspected per asset; sizes ±10%; palette sat ≤ 0.62; LOD ratio 35–60%; floor props `min_y = 0`; no
letters; comedic silhouette unmistakable.
