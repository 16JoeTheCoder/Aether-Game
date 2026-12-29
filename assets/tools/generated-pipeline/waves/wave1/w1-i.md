# Wave 1 · Lane W1-I — `colossus_plates`

Read `WAVE_CONTEXT.md`, `ART_STYLE.md`, `README.md`, this brief, and the one example generator
`/home/main/Documents/open-world/_work/custom_assets/world_slots/build_a1.mjs` (for closed-solid
chunk construction; prop colours/motifs follow this brief).

Output folder: `aether/assets/models/generated/colossus_plates/` (4 assets, new folder).
Generator: `assets/tools/generated-pipeline/generators/colossus_plates/build_wave1_colossus_plates.mjs`.
Scratch/QC: `_work/generated_assets/colossus_plates/`.

Family: separable Ashen Colossus armour plates + core trophy (`boss: "ASHEN_COLOSSUS"`,
`theme: "lair"`). Palette teal-gray iron `#395463` (shades `#2F3F4B`-ish etc.), aged bronze/brass
`#B68B46`, weathered stone `#8A8172`, linen `#D9C9A8`; accent muted red ember (`emissive_slot` on the
trophy core; red painted mark, vertex sat ≤ 0.62). The three armour plates share one design language:
thick curved hull shells with riveted brass seam bands, a jagged multi-notch fracture edge exposing
lighter raw metal, bolt-stub holes, and the same 3-bar/chevron Colossus emblem (no letters). Every
asset: `place: "floor"`, `solid: false`, `wave: 1`, `lane: "W1-I"`, `tags: ["boss_gear",
"colossus_plates"]`, `boss: "ASHEN_COLOSSUS"`, `theme: "lair"`. Grounded `min_y = 0`, centred, front
-Z. `emissive_slot` node on the trophy core only; LOD1 keeps same node names/silhouette.

| # | name | target size [w,h,d] m | pivots | look & must-haves | LOD0 tris |
|---|---|---|---|---|---|
| 1 | `boss_armor_plate_a` | [2.2, 1.8, 0.9] | — | 2.2 m plate: curved shoulder/chest shell leaning on its lower fracture face, thick rolled brass rim on one side, rivet row, big jagged break along top/left with 3 notches, emblem patch on the face, 2 bolt stubs. | 1100–1900 |
| 2 | `boss_armor_plate_b` | [1.6, 1.3, 0.8] | — | 1.6 m mid plate in the same family: double-layer shell with an inner rib visible at the fracture, brass seam band, same emblem smaller, 1 bent corner, rivets. | 950–1700 |
| 3 | `boss_armor_plate_c` | [2.7, 2.2, 1.0] | — | 2.7 m crown/back plate: biggest layered curved shell with a raised central ridge, brass medallion with the emblem, 2 rows of rivets, long jagged fracture along one side with exposed layered metal, broken hinge lugs. | 1400–2200 |
| 4 | `trophy_colossus_core` | [1.2, 1.6, 1.0] | `emissive_slot` | 1.6 m trophy: stone plinth with brass plaque (pictogram), ribs of a broken iron cage arching over a faceted ember core (`emissive_slot` core + glowing seam), 2 chain stubs, small ash rubble, one bent rib. | 1500–2600 |

Acceptance: all 4 built; `check_asset.mjs` PASS for the folder; `verify-glb.mjs --profile vcol` PASS;
QC sheet rendered + inspected for each asset; sizes within ±10%; palette sat ≤ 0.62 (≤ 0.76 only on
trophy core glow); LOD ratio 35–60%; `emissive_slot` node exists in the trophy; floor props
`min_y = 0`; plates visibly match each other in the four sheets; no letters.
