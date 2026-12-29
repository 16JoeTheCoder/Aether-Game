# Wave 1 · Lane W1-K — `lair_imp`

Read `WAVE_CONTEXT.md`, `ART_STYLE.md`, `README.md`, this brief, and the one example generator
`/home/main/Documents/open-world/_work/custom_assets/world_slots/build_a1.mjs`.

Output folder: `aether/assets/models/generated/lair_imp/` (3 assets, new folder).
Generator: `assets/tools/generated-pipeline/generators/lair_imp/build_wave1_imp.mjs`.
Scratch/QC: `_work/generated_assets/lair_imp/`.

Family: Imp Swarm Captain lair (`boss: "IMP_SWARM_CAPTAIN"`, `theme: "lair"`). Palette scrap iron
teal-gray `#395463` (shades), aged brass `#B68B46`, timber `#6B4A32`, linen `#D9C9A8`; accent web red
`#D94B3D` painted marks (vertex sat ≤ 0.62). Crooked, comedic, scrappy: mismatched sizes, bent bars,
patched scrap, crude pictogram faces (eyes/teeth/hand marks — no letters). Every asset:
`place: "floor"`, `wave: 1`, `lane: "W1-K"`, `tags: ["lair", "imp"]`, `boss: "IMP_SWARM_CAPTAIN"`,
`theme: "lair"`. Grounded `min_y = 0`, centred, front -Z. LOD1 keeps same node names/silhouette.

| # | name | target size [w,h,d] m | solid | look & must-haves | LOD0 tris |
|---|---|---|---|---|---|
| 1 | `lair_imp_cage_pile` | [2.6, 2.6, 2.2] | true | 2.6 m stacked scrap cages: 3–4 mismatched iron cages (bars, brass corner brackets, rivets) stacked askew on a scrap base, one cage door hanging open on a broken hinge, one cage tipped on its side, a scrap plank ramp, small bones/cloth inside, red paint handprint on the biggest cage. | 1800–3200 |
| 2 | `lair_imp_standard` | [1.6, 3.2, 0.7] | true | 3.2 m crooked banner pole: leaning timber pole on a stone wedge base, crossbar with one bent arm, tattered scrap-hide banner with a crude imp face pictogram (two eyes + toothy grin, red/linen/iron patches), 3 little brass bells hanging at different heights, rope ties. | 1300–2400 |
| 3 | `trophy_imp_crown` | [0.9, 0.9, 0.8] | false | 0.9 m dented brass crown on a scrap loot crate: oversized 3-point crown tilted on a small riveted crate/chest with rope handle and a coin pile/latch, red felt band, one bent point and a patch plate. | 1200–2200 |

Acceptance: all 3 built; `check_asset.mjs` PASS for the folder; `verify-glb.mjs --profile vcol` PASS;
QC sheet rendered + inspected for each asset; sizes within ±10%; palette sat ≤ 0.62; LOD ratio 35–60%;
floor props `min_y = 0`; no letters.
