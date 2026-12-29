# Wave 2 · Lane W2-B — `race_orc`

Read `WAVE_CONTEXT.md`, `ART_STYLE.md`, `README.md`, this brief, and the one example generator
`/home/main/Documents/open-world/_work/custom_assets/world_slots/build_a1.mjs`.

Output folder: `aether/assets/models/generated/race_orc/` (7 assets, new folder). Wave 2.
Generator: `assets/tools/generated-pipeline/generators/race_orc/build_wave2_orc.mjs`.
Scratch/QC: `_work/generated_assets/race_orc/`.

Family: orc war-camp dressing (`theme: "orc_hold"`, `tags: ["race", "orc", "orc_hold"]`). Palette hide/
timber `#6B4A32` (shades), weathered stone `#8A8172`, teal-gray iron `#395463`, aged brass `#B68B46`,
bone linen `#D9C9A8`; accent web red `#D94B3D` war paint (vertex sat ≤ 0.62). Rough lashed poles, thick
tusks, chipped wood, bold red pictograms (fists, chevrons, fangs — no letters). Every asset:
`place: "floor"`, `wave: 2`, `lane: "W2-B"`, `theme: "orc_hold"`. Grounded `min_y = 0`, centred, front
-Z. LOD1 keeps same node names/silhouette.

| # | name | target size [w,h,d] m | solid | pivots | look & must-haves | LOD0 tris |
|---|---|---|---|---|---|---|
| 1 | `orc_totem` | [1.8, 5.0, 1.6] | true | — | 5 m tusked painted totem (distinct from lair_raid_totem): 5 stacked rough carved blocks on a stone/hide base, 2 huge upward tusks at mid, iron band straps, red chevron/fang pictograms on hide/linen panels, 2 hanging bone charms, leaning iron spear head top. | 1900–3300 |
| 2 | `orc_war_banner` | [1.6, 4.0, 0.8] | true | — | 4 m torn hide banner on a thick bone/timber pole: lashed crossbar, big hide banner with torn tail edge and red fist pictogram, brass grommets, 2 tusk charms, bound stone base, fluttering fold slabs. | 1400–2600 |
| 3 | `orc_hide_rack` | [2.2, 2.2, 1.0] | true | — | 2.2 m hide rack: rough timber A-frame with rope lashings, 3 stretched hides of different shapes/patches (linen/hide/timber tones), one loose corner peeling, scraping tool hanging, stone feet. | 1300–2400 |
| 4 | `orc_spiked_fence` | [3.2, 1.7, 0.9] | true | — | 3.2 m spiked barricade: 6 sharpened log stakes (one bent/leaning, different heights), 2 horizontal lashed crossbeams, iron brackets, red paint band on 2 stakes, base dirt/stone wedges. | 1300–2500 |
| 5 | `orc_forge_anvil` | [1.5, 1.6, 1.2] | true | `emissive_slot` | 1.6 m forge anvil: big iron anvil on a strapped stone/timber block, coal bed beside it with glowing ember `emissive_slot` chunks, hand bellows box, tongs + hammer leaning/hanging. | 1400–2700 |
| 6 | `orc_champion_post` | [1.4, 2.8, 1.2] | true | — | 2.8 m carved champion post: thick notched timber trunk with carved fanged face near top, iron cap and bolt band, 2 chains hanging from iron rings with hook ends, red painted rings, stone pile base. | 1400–2700 |
| 7 | `orc_weapon_pile` | [1.8, 1.5, 1.6] | true | — | 1.8 m weapon heap on a hide mat: 3 leaning round shields (brass bosses, red/iron paint), 3 spears stuck up at angles, 2 chunky cleavers/swords, 1 battered iron helm, rope bundle. | 1400–2700 |

Acceptance: all 7 built; `check_asset.mjs` PASS; `verify-glb.mjs --profile vcol` PASS; QC sheet rendered +
inspected per asset; sizes ±10%; palette sat ≤ 0.62 (≤ 0.76 only ember glow); LOD ratio 35–60%;
`emissive_slot` present in the forge; floor props `min_y = 0`; no letters.
