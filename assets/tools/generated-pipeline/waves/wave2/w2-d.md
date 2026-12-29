# Wave 2 · Lane W2-D — `race_dwarf`

Read `WAVE_CONTEXT.md`, `ART_STYLE.md`, `README.md`, this brief, and the one example generator
`/home/main/Documents/open-world/_work/custom_assets/world_slots/build_a1.mjs`.

Output folder: `aether/assets/models/generated/race_dwarf/` (6 assets, new folder). Wave 2.
Generator: `assets/tools/generated-pipeline/generators/race_dwarf/build_wave2_dwarf.mjs`.
Scratch/QC: `_work/generated_assets/race_dwarf/`.

Family: dwarf hold / mining camp dressing (`theme: "mining_camp"`, `tags: ["race", "dwarf",
"mining_camp"]`). Palette teal-gray metal `#395463`, aged brass `#B68B46`, timber `#6B4A32`, weathered
stone `#8A8172`, linen `#D9C9A8`; accent Petrel orange `#E8782E` (ember glow and painted marks).
Chunky riveted hand-built machinery, brass gauges/pipes, stout proportions. Every asset:
`place: "floor"`, `wave: 2`, `lane: "W2-D"`, `theme: "mining_camp"`. Grounded `min_y = 0`, centred,
front -Z. Emissive geometry = child node named exactly `emissive_slot`; LOD1 keeps same node
names/silhouette.

| # | name | target size [w,h,d] m | solid | pivots | look & must-haves | LOD0 tris |
|---|---|---|---|---|---|---|
| 1 | `dwarf_mine_winch` | [2.0, 3.0, 1.6] | true | — | 3 m timber winch: A-frame/portal with big spoked winch drum wrapped in rope, iron crank handle, ratchet pawl, rope running over a pulley to a hanging bucket, brass fittings, stone footing. | 1700–3100 |
| 2 | `dwarf_ore_cart` | [2.2, 1.8, 1.3] | true | — | 2.2 m loaded ore cart (distinct from existing `mine_cart`): V-sided riveted steel/teal tub with brass bands, 4 chunky spoked wheels, loaded heap of ore chunks + 3 storm-cyan crystal chunks, front brass lamp box, tow handle, short timber rail sleepers under wheels. | 1700–3100 |
| 3 | `dwarf_rune_anvil` | [1.6, 1.8, 1.2] | true | `emissive_slot` | 1.8 m rune anvil: massive riveted iron anvil on a stone/iron stand, rune engravings (diamond/hammer marks, no letters) with orange-hot inlay, small side coal box with orange `emissive_slot` ember bed, hammer resting on the anvil face, tongs hook. | 1400–2800 |
| 4 | `dwarf_brew_vat` | [1.8, 1.8, 1.5] | true | — | 1.8 m copper/brass brew vat on 4 iron legs: big riveted vat with domed lid + brass valve wheel and gauge, bent pipe run with two valves, front brass tap (mug sitting under it), linen rag and foam drips, stone drip tray. | 1600–3000 |
| 5 | `dwarf_deep_lamp` | [1.1, 3.2, 1.1] | true | `emissive_slot` | 3.2 m iron lamp post: heavy riveted fluted post on a stone foot, caged lantern head with pyramidal brass cap and amber `emissive_slot` core, hanging tool ring/hook, 2 orange paint bands. | 1200–2400 |
| 6 | `dwarf_mining_stack` | [2.0, 2.0, 1.3] | true | — | 2 m mining stack: 2 chunky banded crates + 1 small barrel at the base, pickaxe and shovel leaning against them, lantern hanging on a crate corner, coil of rope, iron mining helmet with lamp resting on top. | 1500–2900 |

Acceptance: all 6 built; `check_asset.mjs` PASS; `verify-glb.mjs --profile vcol` PASS; QC sheet rendered +
inspected per asset; sizes ±10%; palette sat ≤ 0.62 (≤ 0.76 only ember/amber glow); LOD ratio 35–60%;
declared `emissive_slot` nodes exist; floor props `min_y = 0`; no letters.
