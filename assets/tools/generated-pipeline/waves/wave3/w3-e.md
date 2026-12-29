# Wave 3 · Lane W3-E — `giant_flora_a1`

Read `WAVE_CONTEXT.md`, `ART_STYLE.md`, `README.md`, this brief, and the one example generator
`/home/main/Documents/open-world/_work/custom_assets/world_slots/build_a1.mjs`.

Output folder: `aether/assets/models/generated/giant_flora_a1/` (4 assets, new folder). Wave 3.
Generator: `assets/tools/generated-pipeline/generators/giant_flora_a1/build_wave3_flora_a1.mjs`.
Scratch/QC: `_work/generated_assets/giant_flora_a1/`.

Family: oversized super-nature (`theme: "wild"`, `tags: ["super_nature", "wild", "flora"]`). Palette
moss `#5D744A`, root green `#6FA347` (keep sat ≤ 0.62), timber `#6B4A32`, linen `#D9C9A8`, aged brass
`#B68B46`, weathered stone `#8A8172`; accent Petrel orange `#E8782E` and muted web-red `#D94B3D`
(sparingly on petals/veins, sat ≤ 0.62). Same chunky toy-like super-nature language as Wave 2
`super_nature_a/b`: flower/leaf forms are thick closed solids, **no alpha planes, no paper-thin
sheets**. Every asset: `place: "floor"`, `wave: 3`, `lane: "W3-E"`, `theme: "wild"`. Grounded
`min_y = 0`, centred, front -Z. LOD1 keeps same node names/silhouette (simplified leaf/petal counts,
still readable at 40 m).

| # | name | target size [w,h,d] m | solid | look & must-haves | LOD0 tris |
|---|---|---|---|---|---|
| 1 | `giant_pitcher_plant` | [2.2, 3.0, 2.2] | true | 3 m pitcher plant cluster: one tall curved pitcher (~3 m) plus one lower side pitcher, each with a thick rolled rim collar, overhanging hood lid, orange/red veined banding on moss/root-green body, 4 broad base leaves, one curled tendril. | 2000–3400 |
| 2 | `giant_dandelion` | [2.0, 2.4, 2.0] | true | 2.4 m dandelion: slightly leaning thick stem, jagged basal leaf rosette, big round seed-head ball (~0.9 m) made of chunky closed seed-tuft puffs (linen/pale-brass/root-green shades, no thin cards), 2–3 attached seed tufts on short stalk tips around the head, moss clump base. | 1900–3300 |
| 3 | `giant_orchid` | [2.4, 3.0, 2.2] | true | 3 m orchid: arching thick stem with 3–4 big chunky blooms (each 5–6 thick petals, hex-magenta muted toward linen/brass within sat ≤ 0.62, orange throat), 2 thick base leaves, moss mound, one closed bud. | 2000–3400 |
| 4 | `giant_bulb` | [2.2, 2.2, 2.2] | true | 2.2 m sprouting bulb: half-buried layered bulb (linen/aged-brass papery skin bands, root-green shoots) with 3 thick curling shoot leaves rising to ~2.2 m, exposed chunky root toes at the base, 2 moss/stone lumps. | 1600–3000 |

Acceptance: all 4 built; `check_asset.mjs` PASS; `verify-glb.mjs --profile vcol` PASS; QC sheet
rendered + inspected per asset; sizes ±10%; palette sat ≤ 0.62; LOD ratio 35–60%; floor props
`min_y = 0`; no thin sheets/alpha planes; no letters.
