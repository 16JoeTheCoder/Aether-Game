# Wave 1 · Lane W1-J — `lair_chieftain`

Read `WAVE_CONTEXT.md`, `ART_STYLE.md`, `README.md`, this brief, and the one example generator
`/home/main/Documents/open-world/_work/custom_assets/world_slots/build_a1.mjs`.

Output folder: `aether/assets/models/generated/lair_chieftain/` (5 assets, new folder).
Generator: `assets/tools/generated-pipeline/generators/lair_chieftain/build_wave1_chieftain.mjs`.
Scratch/QC: `_work/generated_assets/lair_chieftain/`.

Family: Siege Chieftain raid camp (`boss: "SIEGE_CHIEFTAIN"`, `theme: "lair"`). Palette hide/timber
`#6B4A32` (shades), weathered stone `#8A8172`, aged brass `#B68B46`, linen/hide `#D9C9A8`; accent war
red `#D94B3D` painted marks (vertex sat ≤ 0.62; use shade/mix to stay in range). Chunky raider
craft: lashed poles, stitched hides with patches, big tusks, war-paint pictograms (cheverons,
tusks, fists — no letters). Every asset: `place: "floor"`, `wave: 1`, `lane: "W1-J"`,
`tags: ["lair", "raid"]`, `boss: "SIEGE_CHIEFTAIN"`, `theme: "lair"`. Grounded `min_y = 0`, centred,
front -Z. LOD1 keeps the same node names/silhouette.

| # | name | target size [w,h,d] m | solid | look & must-haves | LOD0 tris |
|---|---|---|---|---|---|
| 1 | `lair_raid_war_tent` | [5.0, 3.8, 4.4] | true | 5 m open-front hide war tent: ridge pole + 6 lashed timber poles, patched hide roof/canopy with visible stitches, open entrance facing -Z with one flap pulled back, 2 tusk ornaments flanking the entrance, red war-paint zigzag on the roof, interior shadowed back wall (closed), ground stakes and rope pegs. | 2200–3600 |
| 2 | `lair_raid_totem` | [1.6, 4.5, 1.5] | true | 4.5 m tusked painted totem: 4 stacked carved blocks on a stone base, big curved tusks at the mid block, jagged crown of spikes, red/linen painted tusk & chevron pictograms, brass ring collar, 2 hanging bone charms. | 1800–3200 |
| 3 | `lair_raid_war_drum` | [1.6, 1.5, 1.4] | true | 1.5 m war drum on X-frame stand: big hide drum Ø ~1.1 m with rope lacing in a zigzag, rim studs, tilted ~15°, 2 chunky beaters (one resting across the stand, one leaning), red painted band, stone feet. | 1400–2600 |
| 4 | `lair_raid_weapon_rack` | [2.2, 2.2, 0.8] | true | 2.2 m weapon rack: A-frame timber rack with crossbar, 5 spears with varied leaf/serrated heads, 2 chunky cleavers hanging on pegs, 1 round shield leaning on the frame (brass boss, red painted ring), rope lashings. | 1300–2400 |
| 5 | `trophy_chieftain_horn` | [1.0, 1.1, 0.6] | false | 1.1 m war horn on plinth: big curved horn (linen/bone tones, brass rim band, red stripe, brass mouthpiece) mounted upright on two timber/stone cradle posts on a stone plinth with small pictogram plaque, leather strap hanging. | 1200–2200 |

Acceptance: all 5 built; `check_asset.mjs` PASS for the folder; `verify-glb.mjs --profile vcol` PASS;
QC sheet rendered + inspected for each asset; sizes within ±10%; palette sat ≤ 0.62; LOD ratio 35–60%;
floor props `min_y = 0`; tent entrance visibly open; no letters.
