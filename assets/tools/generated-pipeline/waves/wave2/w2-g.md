# Wave 2 · Lane W2-G — `airfield_a`

Read `WAVE_CONTEXT.md`, `ART_STYLE.md`, `README.md`, this brief, and the one example generator
`/home/main/Documents/open-world/_work/custom_assets/world_slots/build_a1.mjs`.

Output folder: `aether/assets/models/generated/airfield_a/` (4 assets, new folder). Wave 2.
Generator: `assets/tools/generated-pipeline/generators/airfield_a/build_wave2_airfield_a.mjs`.
Scratch/QC: `_work/generated_assets/airfield_a/`.

Family: dwarf-built airfield ground kit (`theme: "airfield"`, `tags: ["airfield"]`). Palette timber
`#6B4A32`, teal-gray metal `#395463`, aged brass `#B68B46`, linen `#D9C9A8`, weathered stone
`#8A8172`; accent Petrel orange `#E8782E` / amber glow. Chunky, riveted, hand-painted. Every asset:
`place: "floor"`, `wave: 2`, `lane: "W2-G"`, `theme: "airfield"`. Grounded `min_y = 0`, centred,
front -Z. Emissive geometry = child node named exactly `emissive_slot`; LOD1 keeps same node
names/silhouette.

| # | name | target size [w,h,d] m | solid | pivots | look & must-haves | LOD0 tris |
|---|---|---|---|---|---|---|
| 1 | `airfield_windsock` | [1.8, 4.2, 1.2] | true | — | 4.2 m windsock: tapered timber/metal pole with brass swivel collar and ring, horizontal fat striped windsock (orange/linen bands, 4 segmented closed rings tapering, open-looking dark end cap), halyard rope, tripod/stone ballast base. | 1400–2700 |
| 2 | `runway_edge_light` | [0.45, 0.7, 0.45] | false | `emissive_slot` | 0.7 m squat runway marker light: riveted teal-gray base plate, chunky short post, 4-bar brass cage around an amber `emissive_slot` lens, brass cap, orange paint ring. | 700–1400 |
| 3 | `runway_strip_marker` | [4.0, 0.06, 0.8] | false | — | 4 m flat runway marker strip: low chunky painted plate (thickness ≤ 0.05 m) with linen/brass chevron pictograms and dashed segments, 4 low raised bolt studs, orange edge stripe; min_y = 0; strict flat profile. | 800–1600 |
| 4 | `airfield_fuel_drums` | [1.8, 1.4, 1.2] | true | — | 1.4 m fuel drums: 3 riveted drums (teal-gray, orange-banded, dented brass/linen one) on a timber pallet base, brass hand pump with hose + nozzle mounted on one drum, drip tray, rope tie. | 1500–2900 |

Acceptance: all 4 built; `check_asset.mjs` PASS; `verify-glb.mjs --profile vcol` PASS; QC sheet rendered +
inspected per asset; sizes ±10%; palette sat ≤ 0.62 (≤ 0.76 only amber glow); LOD ratio 35–60%;
`emissive_slot` exists in the edge light; floor props `min_y = 0`; the strip marker stays ≤ 0.07 m tall;
no letters.
