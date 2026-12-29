# Wave 2 · Lane W2-H — `airfield_b`

Read `WAVE_CONTEXT.md`, `ART_STYLE.md`, `README.md`, this brief, and the one example generator
`/home/main/Documents/open-world/_work/custom_assets/world_slots/build_a1.mjs`.

Output folder: `aether/assets/models/generated/airfield_b/` (4 assets, new folder). Wave 2.
Generator: `assets/tools/generated-pipeline/generators/airfield_b/build_wave2_airfield_b.mjs`.
Scratch/QC: `_work/generated_assets/airfield_b/`.

Family: dwarf-built airfield structures (`theme: "airfield"`, `tags: ["airfield"]`). Palette timber
`#6B4A32`, teal-gray metal `#395463`, aged brass `#B68B46`, linen `#D9C9A8`, weathered stone
`#8A8172`; accent Petrel orange `#E8782E`. Heavy timber + riveted iron, open frames, readable at 40 m.
Every asset: `place: "floor"`, `wave: 2`, `lane: "W2-H"`, `theme: "airfield"`. Grounded `min_y = 0`,
centred, front -Z. LOD1 keeps same node names/silhouette.

| # | name | target size [w,h,d] m | solid | pivots | look & must-haves | LOD0 tris |
|---|---|---|---|---|---|---|
| 1 | `airfield_hangar_frame` | [6.0, 4.2, 3.2] | true | — | 6 m open hangar arch frame: 4 timber/iron portal ribs (bent-arch or gambrel profile) linked by 5 ridge/edge purlins, brass joint plates with bolts, diagonal rope bracing, concrete/stone buttress feet with guy stakes; open both ends and no roof skin (skeleton only). | 2200–3600 |
| 2 | `airfield_tool_cart` | [1.8, 1.4, 1.0] | true | — | 1.8 m wheeled tool cart: timber/iron two-wheel cart with push handle, 2 shelves holding wrench, oil can, hammer, small toolbox, rag, chunky spoked wheels with brass hubs, orange paint mark. | 1200–2400 |
| 3 | `airfield_control_tower` | [3.0, 6.5, 3.0] | true | — | 6.5 m timber control tower: four braced legs on stone pads, zig-zag stair or ladder on one side, boxed lantern room at the top with hip roof + open window frames (no glass), brass antenna mast with orange pennant and a small windsock vane, amber lamp box inset, platform railing. | 2400–3700 |
| 4 | `airfield_repair_crane` | [3.4, 4.5, 2.2] | true | — | 4.5 m jib crane: timber/iron A-frame base on stone/sleeper skids with hand winch drum + crank, angled jib arm with pulley wheel, hanging chain + big hook, counterweight block, brass spec plate. | 1900–3400 |

Acceptance: all 4 built; `check_asset.mjs` PASS; `verify-glb.mjs --profile vcol` PASS; QC sheet rendered +
inspected per asset; sizes ±10%; palette sat ≤ 0.62; LOD ratio 35–60%; floor props `min_y = 0`; hangar
frame genuinely open; no letters.
