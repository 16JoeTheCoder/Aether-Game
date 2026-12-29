# Wave 3 · Lane W3-M — `landmarks`

Read `WAVE_CONTEXT.md`, `ART_STYLE.md`, `README.md`, this brief, and the one example generator
`/home/main/Documents/open-world/_work/custom_assets/world_slots/build_a1.mjs`.

Output folder: `aether/assets/models/generated/landmarks/` (8 assets, new folder). Wave 3.
Generator: `assets/tools/generated-pipeline/generators/landmarks/build_wave3_landmarks.mjs`.
Scratch/QC: `_work/generated_assets/landmarks/`.

Family: world landmarks (`theme: "wild"`, `tags: ["landmark", "wild"]`), each one a unique scenic
centrepiece. Palette base tokens timber `#6B4A32`, weathered stone `#8A8172`, teal-gray `#395463`,
aged brass `#B68B46`, linen `#D9C9A8`, moss `#5D744A`; one accent per landmark from Petrel orange
`#E8782E`, storm cyan `#6FD3FF`, web red `#D94B3D`. Weathered, half-reclaimed by nature, chunky and
readable from 60 m. No letters; pictograms/runes only. Every asset: `place: "floor"`, `wave: 3`,
`lane: "W3-M"`, `theme: "wild"`, `solid: true` unless noted. Grounded `min_y = 0`, centred, front -Z.
LOD1 keeps same node names/silhouette (simplify detail, keep primary mass).

| # | name | target size [w,h,d] m | solid | look & must-haves | LOD0 tris |
|---|---|---|---|---|---|
| 1 | `landmark_aether_crash_pod` | [3.5, 2.6, 3.2] | true | 3.5 m half-buried crash pod: tilted teal-gray/brass capsule hull nose-down in a crater mound of stone/earth, patched hull plates (mismatch brass/timber patches, rivets), cracked dark viewport inset, snapped landing strut, trailing closed-cable stubs, orange stripe, moss creeping up. | 2200–3600 |
| 2 | `landmark_hero_statue` | [2.2, 4.5, 2.2] | true | 4.5 m original generic hero statue on a stepped plinth (no existing-hero/Marvel likeness): heroic hands-on-hips/one-arm-raised pose, chunky cape, original visored helm with brass/teal crest, weathered stone with brass inlay lines, star pictogram plaque, chipped shoulder, moss. | 2600–3800 |
| 3 | `landmark_broken_gate` | [5.0, 4.2, 1.8] | true | 5 m broken gate: massive stone/teal-gray gateway with one pier intact and the other half-collapsed, heavy brass/timber gate leaf hanging askew from one hinge, fallen masonry blocks at the base, vine/moss, torn banner remnant, broken arch keystone. | 2400–3800 |
| 4 | `landmark_offering_bowl` | [1.6, 1.2, 1.6] | true | 1.6 m offering bowl: wide carved stone bowl on a pedestal with brass rim bands and rune marks, filled with chunky offering lumps (discs, fruit lumps, small flowers), moss and 2 small step stones at the base. | 1300–2500 |
| 5 | `landmark_world_tree_stump` | [5.0, 6.0, 5.0] | true | 6 m giant world-tree stump: huge weathered trunk with 5–6 flaring buttress roots spreading ~5 m, splintered uneven top rim, ridged top face, secondary ferns/mushrooms around the roots, moss carpets, carved pictogram marks in the bark, 2 broken hanging root stubs. | 2800–3800 |
| 6 | `landmark_sky_hook` | [2.2, 7.0, 2.6] | true | 7 m ruined cable anchor: crooked timber-and-teal-gray-metal pylon on stone footings with cross braces, big aged-brass hook-ring at the top, snapped cable stub curling down (thick closed tube), 2 pulley wheels, torn rope/banner remnant, moss. | 2400–3800 |
| 7 | `landmark_old_banner` | [1.6, 5.0, 1.2] | true | 5 m old war banner: thick leaning timber pole on a rocky cairn base with brass spearpoint finial and crossbar, huge tattered cloth banner (thick closed solid, ragged bottom edge, stitched patches, faded orange/teal bands, big abstract sun/star emblem), rope tassels, moss. | 1800–3400 |
| 8 | `landmark_meteor_shard` | [2.4, 2.2, 2.8] | true | 2.8 m meteor shard: jagged dark teal-gray/weathered-stone space rock half-buried in a darkened scorched crater rim, faceted main chunk with a storm-cyan/brass-flecked vein band (vertex colour, no emissive node needed), 2 smaller fragments beside, bare dark ground ring. | 1800–3200 |

Acceptance: all 8 built; `check_asset.mjs` PASS; `verify-glb.mjs --profile vcol` PASS; QC sheet
rendered + inspected per asset; sizes ±10%; palette sat ≤ 0.62; LOD ratio 35–60%; floor props
`min_y = 0`; no letters; landmark silhouettes distinct and readable from 60 m.
