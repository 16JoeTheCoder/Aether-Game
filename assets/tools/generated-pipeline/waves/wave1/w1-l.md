# Wave 1 · Lane W1-L — `lair_aegis`

Read `WAVE_CONTEXT.md`, `ART_STYLE.md`, `README.md`, this brief, and the one example generator
`/home/main/Documents/open-world/_work/custom_assets/world_slots/build_a1.mjs`.

Output folder: `aether/assets/models/generated/lair_aegis/` (3 assets, new folder).
Generator: `assets/tools/generated-pipeline/generators/lair_aegis/build_wave1_aegis.mjs`.
Scratch/QC: `_work/generated_assets/lair_aegis/`.

Family: Aegis Titan lair (`boss: "AEGIS_TITAN"`, `theme: "lair"`). Palette weathered bronze / aged
brass `#B68B46` (patina via moss `#5D744A` + pale teal mixes, keep sat ≤ 0.62), teal-gray metal
`#395463`, weathered stone `#8A8172`, linen `#D9C9A8`; accent ring teal `#47C9B8` sparingly on
shield emblems (vertex ≤ 0.62; optional no `emissive_slot`). Guardian-statue craft: bold armour
plates, thick shields, chain drapery, chipped edges, moss/verdigris patches. Every asset:
`place: "floor"`, `wave: 1`, `lane: "W1-L"`, `tags: ["lair", "aegis"]`, `boss: "AEGIS_TITAN"`,
`theme: "lair"`. Grounded `min_y = 0`, centred, front -Z. LOD1 keeps same node names/silhouette.

| # | name | target size [w,h,d] m | solid | look & must-haves | LOD0 tris |
|---|---|---|---|---|---|
| 1 | `lair_aegis_statue` | [1.8, 3.8, 1.6] | true | 3.8 m weathered bronze guardian statue on a stepped stone base: crested helm with teal plume ridge, broad pauldrons, chest plate with ring emblem, a big tower shield (1.6 m tall) resting in front with a cracked chunk missing at the top corner, one hand gripping a short spear planted on the base, verdigris/moss patches, 2–3 missing chips. Facing -Z. | 2400–3700 |
| 2 | `lair_aegis_shield_rack` | [2.6, 2.4, 1.0] | true | 2.6 m shield rack: sturdy timber + iron frame with feet, three tower shields (brass rim, different emblems: ring, chevron, tower mark; one with a bent corner and a dent), heavy chains draped across the rack, 2 base weights. | 1800–3200 |
| 3 | `trophy_aegis_shield` | [1.2, 1.6, 0.6] | false | 1.6 m captured shield on a stone plinth: battered bronze tower shield standing upright facing -Z, with a big jagged chunk missing from the lower-right edge, bent brass rim, ring emblem in teal, 2 arrows/bolts stuck in the face, brass plaque pictogram on the plinth. | 1300–2400 |

Acceptance: all 3 built; `check_asset.mjs` PASS for the folder; `verify-glb.mjs --profile vcol` PASS;
QC sheet rendered + inspected for each asset; sizes within ±10%; palette sat ≤ 0.62; LOD ratio 35–60%;
floor props `min_y = 0`; no letters.
