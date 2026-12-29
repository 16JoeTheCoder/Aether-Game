# Wave 3 · Lane W3-N — `village_upgrades`

Read `WAVE_CONTEXT.md`, `ART_STYLE.md`, `README.md`, this brief, and the one example generator
`/home/main/Documents/open-world/_work/custom_assets/world_slots/build_a1.mjs`.

Output folder: `aether/assets/models/generated/village_upgrades/` (8 assets, new folder). Wave 3.
Generator: `assets/tools/generated-pipeline/generators/village_upgrades/build_wave3_village_upgrades.mjs`.
Scratch/QC: `_work/generated_assets/village_upgrades/`.

Family: home-village upgrade dressing (`theme: "village"`, `tags: ["upgrade", "village"]`) — one prop
per village service, meant for `WorldGenerator.grow` stage additions. Palette timber `#6B4A32`,
weathered stone `#8A8172`, aged brass `#B68B46`, teal-gray `#395463`, linen `#D9C9A8`, moss `#5D744A`;
warm accents Petrel orange `#E8782E`, web red `#D94B3D`, root green `#6FA347` (sat ≤ 0.62). Chunky,
hand-built, patched, readable at 40 m. Signs/pictograms only — no letters/numbers. Every asset:
`place: "floor"`, `wave: 3`, `lane: "W3-N"`, `theme: "village"`, `solid: true`. Grounded `min_y = 0`,
centred, front -Z. LOD1 keeps same node names/silhouette.

| # | name | target size [w,h,d] m | pivots | look & must-haves | LOD0 tris |
|---|---|---|---|---|---|
| 1 | `upgrade_forge_bellows` | [2.2, 1.6, 1.2] | `emissive_slot` | 2.2 m forge bellows + hearth: two-chamber timber-framed leather(linen) bellows with brass hinge and nozzle pointing into a stone hearth block, coal lumps and a warm orange-ember bed = `emissive_slot`, long pull handle, tongs/hammer on a side rack. | 1500–2800 |
| 2 | `upgrade_granary_sacks` | [2.0, 1.6, 1.6] | — | 2 m grain-sack stack: 6–7 plump tied linen/hemp sacks stacked on a timber pallet, brass grain-emblem tags (pictogram only), wooden scoop with a small grain mound, rope tie, one sack leaning against the stack. | 1300–2400 |
| 3 | `upgrade_healer_herb_shelf` | [2.2, 2.0, 0.7] | — | 2.2 m herb-drying shelf: timber A-frame rack with 3 rails/shelves hung with herb bundles (moss/root-green leaf clusters, linen ties), ceramic jars with pictogram labels, mortar and pestle on the shelf, front -Z. | 1400–2600 |
| 4 | `upgrade_tavern_garden` | [3.0, 1.6, 2.4] | — | 3 m tavern garden planter: rectangular timber/stone raised planter full of chunky leafy greens and flowers (orange/red accents), 2 barrel planters, small trellis with vine, tiny ale barrel and mug pictogram sign, edge bench plank, watering can. | 1600–2900 |
| 5 | `upgrade_barracks_rack` | [3.0, 2.2, 1.0] | — | 3 m barracks weapon rack: long timber rack on stone feet holding 5–6 chunky upright spears/swords/axes (closed shapes), 2 shields hanging on the front rail, brass end caps, rope lacing, painted orange chevron mark, small lantern hook. | 1600–2900 |
| 6 | `upgrade_workshop_bench` | [2.6, 1.6, 1.2] | — | 2.6 m workshop bench: heavy timber workbench with a tool board (saw, hammer, chisels), brass vise, plank pile beneath, teal-gray anvil block on one end, half-built crate, peg pictograms on the back board. | 1600–3000 |
| 7 | `upgrade_shrine_offerings` | [2.0, 1.8, 1.2] | — | 2 m shrine with offerings: small stone/brass bell-arch shrine on a plinth with a hanging brass bell, ledges crowded with offering bowls, candle stubs, ribbons and flower garlands, carved rune/pictogram marks, moss at the base. | 1400–2700 |
| 8 | `upgrade_watchtower_brazier` | [1.6, 2.4, 1.6] | `emissive_slot` | 2.4 m watchtower brazier: tripod stand (teal-gray/stone legs, timber braces) holding a wide brass/iron brazier bowl, charcoal lumps with an ember-orange `emissive_slot` glow core, log stack beside it, small tattered pennant pole, rope lashings. | 1400–2600 |

Acceptance: all 8 built; `check_asset.mjs` PASS; `verify-glb.mjs --profile vcol` PASS; QC sheet
rendered + inspected per asset; sizes ±10%; palette sat ≤ 0.62; LOD ratio 35–60%; `emissive_slot`
nodes present where declared; floor props `min_y = 0`; no letters/digits.
