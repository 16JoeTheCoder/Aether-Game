# Wave 3 · Lane W3-D — `slapstick_more_b`

Read `WAVE_CONTEXT.md`, `ART_STYLE.md`, `README.md`, this brief, and the one example generator
`/home/main/Documents/open-world/_work/custom_assets/world_slots/build_a1.mjs`.

Output folder: `aether/assets/models/generated/slapstick_more_b/` (4 assets, new folder). Wave 3.
Generator: `assets/tools/generated-pipeline/generators/slapstick_more_b/build_wave3_slapstick_b.mjs`.
Scratch/QC: `_work/generated_assets/slapstick_more_b/`.

Family: slapstick comedy toys (`theme: "village"`, `tags: ["slapstick", "village"]`). Palette web red
`#D94B3D`, linen `#D9C9A8`, aged brass `#B68B46`, teal-gray `#395463`, timber `#6B4A32`, stone
`#8A8172`, moss `#5D744A`; accent Petrel orange `#E8782E`. Same toy-like oversized silhouette language
as Wave 2 `slapstick_toys`: springy/bouncy/spring-loaded read, bold shapes, obvious fasteners. Every
asset: `place: "floor"`, `wave: 3`, `lane: "W3-D"`, `theme: "village"`. Grounded `min_y = 0`, centred,
front -Z. LOD1 keeps same node names/silhouette. No letters/numbers; pictograms only.

| # | name | target size [w,h,d] m | solid | look & must-haves | LOD0 tris |
|---|---|---|---|---|---|
| 1 | `slap_padded_post` | [0.9, 2.4, 0.9] | true | 2.4 m padded bouncy post: sturdy timber post on a broad stone base, wrapped in thick striped padding (web-red/linen bands with rope ties, stitched patches, brass studs), fat rounded top cap, one side slightly dented — clearly something you bounce off. | 1400–2500 |
| 2 | `slap_water_spray` | [0.9, 1.8, 1.3] | true | 1.8 m hand-pump water-spray stand: riveted teal-gray/brass tank on timber legs, big crank lever handle, curved thick hose to a wide nozzle pointing -Z with a valve wheel, orange water-drop pictogram on the tank, brass bands, small drip tray (closed solid, no water sheet). | 1500–2700 |
| 3 | `slap_helmet_launcher` | [1.2, 1.6, 1.3] | true | 1.6 m spring-loaded helmet launcher: timber/iron frame with an angled launch rail pointing up and forward (-Z), big coil spring under a cup/cradle holding a chunky spare helmet (teal-gray dome, brass crest, orange stripe), rope trip-line to a pedal/lever, brass gauge dial with tick marks only (no digits), 2 spare helmets on a side rack. | 1500–2700 |
| 4 | `slap_comedy_button` | [1.3, 1.2, 1.3] | true | 1.2 m giant "do not press" floor button: round stone/teal-gray plinth with brass rivets, huge domed web-red button cap (thick solid, brass collar), big orange downward-arrow pictogram on top, 2 small side horn/bell cones on the plinth — reads instantly as a comedy button. | 1000–2000 |

Acceptance: all 4 built; `check_asset.mjs` PASS; `verify-glb.mjs --profile vcol` PASS; QC sheet
rendered + inspected per asset; sizes ±10%; palette sat ≤ 0.62; LOD ratio 35–60%; floor props
`min_y = 0`; no letters/digits; closed solids only.
