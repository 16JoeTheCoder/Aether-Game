# Wave 2 · Lane W2-J — `plane_kit_b`

Read `WAVE_CONTEXT.md`, `ART_STYLE.md`, `README.md`, this brief, and the one example generator
`/home/main/Documents/open-world/_work/custom_assets/world_slots/build_a1.mjs`.

Output folder: `aether/assets/models/generated/plane_kit_b/` (4 assets, new folder). Wave 2.
Generator: `assets/tools/generated-pipeline/generators/plane_kit_b/build_wave2_plane_b.mjs`.
Scratch/QC: `_work/generated_assets/plane_kit_b/`.

Family: dwarf-built plane kit (`theme: "airfield"`, `tags: ["plane_kit", "airfield"]`). Palette aged
brass `#B68B46`, teal-gray metal `#395463`, linen/patched canvas `#D9C9A8`, timber `#6B4A32`,
weathered stone `#8A8172`; accent Petrel orange `#E8782E`. Patched, riveted, hand-built; **no glass
textures or transparent planes** (open frames / solid linen panels). Every asset: `place: "floor"`,
`wave: 2`, `lane: "W2-J"`, `theme: "airfield"`. Grounded `min_y = 0`, centred, front -Z. LOD1 keeps
same node names/silhouette.

| # | name | target size [w,h,d] m | solid | pivots | look & must-haves | LOD0 tris |
|---|---|---|---|---|---|---|
| 1 | `plane_cockpit_frame` | [1.6, 1.8, 2.6] | true | — | 2.6 m open cockpit/canopy frame: riveted teal-gray tub with side panels and floor plate, one bucket seat inside (linen pad), 5 curved brass/timber canopy hoops arching over the opening (open, no glass), instrument panel block with 3 round painted gauges (needle marks, no text), windscreen frame only, bolt tabs at base. | 1800–3400 |
| 2 | `plane_cargo_straps` | [1.2, 0.35, 1.2] | true | — | 1.2 m floor tie-down kit: chunky floor plate/planks with 4 brass anchor rings, 2 crossed thick leather/linen straps with big brass buckles, a coil of rope, 2 wooden chocks; low profile (≤ 0.35 m). | 800–1600 |
| 3 | `plane_wreck_tail` | [3.2, 4.0, 1.6] | true | — | 4 m snapped tail section: tall riveted vertical fin + horizontal stabilizer (span ~3 m) with linen-covered rudder on brass hinges, snapped jagged root end showing ribs/spar, bent strut, resting tilted on the ground, patched panels, orange tip stripe. Faces -Z. | 1900–3400 |
| 4 | `plane_wreck_wing` | [4.5, 1.6, 2.0] | true | — | 4.5 m bent wing: thick ribbed wing (wing-root cross-section visible at torn end with 5 ribs + spars, bent ~20° mid-span), patched canvas/teal panels, brass tip cap, twisted aileron flap, strut stub, resting on the ground at ~20°; orange stripe. Faces -Z. | 1900–3400 |

Acceptance: all 4 built; `check_asset.mjs` PASS; `verify-glb.mjs --profile vcol` PASS; QC sheet rendered +
inspected per asset; sizes ±10%; palette sat ≤ 0.62; LOD ratio 35–60%; floor props `min_y = 0`; no glass/
transparent surfaces; no letters.
