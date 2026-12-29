# Wave 3 · Lane W3-L — `festival_b`

Read `WAVE_CONTEXT.md`, `ART_STYLE.md`, `README.md`, this brief, and the one example generator
`/home/main/Documents/open-world/_work/custom_assets/world_slots/build_a1.mjs`.

Output folder: `aether/assets/models/generated/festival_b/` (4 assets, new folder). Wave 3.
Generator: `assets/tools/generated-pipeline/generators/festival_b/build_wave3_festival_b.mjs`.
Scratch/QC: `_work/generated_assets/festival_b/`.

Family: festival / victory-ceremony props (`theme: "village"`, `tags: ["festival", "village"]`).
Palette web red `#D94B3D`, Petrel orange `#E8782E`, linen `#D9C9A8`, aged brass `#B68B46`, timber
`#6B4A32`, teal-gray `#395463`, ring teal `#47C9B8` (bunting accent), moss sparingly. Chunky
fairground craft: bunting, rope lacing, brass corner brackets, painted pictograms (stars, flags,
laurels — **never letters or numbers**). Every asset: `place: "floor"`, `wave: 3`, `lane: "W3-L"`,
`theme: "village"`. Grounded `min_y = 0`, centred, front -Z. LOD1 keeps same node names/silhouette.

| # | name | target size [w,h,d] m | solid | look & must-haves | LOD0 tris |
|---|---|---|---|---|---|
| 1 | `festival_confetti_cannon` | [0.9, 1.8, 1.2] | true | 1.8 m confetti cannon: brass/teal-gray barrel angled up-forward (-Z) on a timber carriage with 2 closed wheels, rope pull lanyard, funnel muzzle packed with a chunky burst of closed-solid multicolour paper rosettes/confetti chunks (red/orange/teal/linen), orange bands, burst-star pictogram plaque. | 1400–2600 |
| 2 | `festival_podium` | [3.0, 1.4, 2.2] | true | 3 m three-step podium plinth: 3 stepped timber blocks (centre step tallest) with brass corner strips, front star/laurel/flag pictograms, linen runner cloth over the front, 2 small flags on back corners; flat standable tops, front -Z. | 1500–2700 |
| 3 | `festival_flag_bunting` | [6.0, 3.4, 0.5] | false | 6 m bunting span: two timber/brass poles on stone feet with a sagging thick rope between them at ~3.2 m, 9–11 chunky triangular/rectangular closed-solid flags in web red/Petrel orange/linen/ring teal, central star medallion, rope knots; `solid: false`. | 1600–2900 |
| 4 | `festival_prize_shelf` | [1.8, 2.0, 0.6] | true | 2 m prize shelf: timber display stand with 3 shelves and a back board painted with star/laurel pictograms, brass corner brackets, cloth runner, chunky closed-solid prizes (cups, ribbons, boxed medal, small crown on top shelf), bunting on top edge, front -Z. | 1500–2800 |

Acceptance: all 4 built; `check_asset.mjs` PASS; `verify-glb.mjs --profile vcol` PASS; QC sheet
rendered + inspected per asset; sizes ±10%; palette sat ≤ 0.62; LOD ratio 35–60%; floor props
`min_y = 0`; no letters/digits.
