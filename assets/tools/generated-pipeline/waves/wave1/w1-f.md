# Wave 1 · Lane W1-F — `lair_hive`

Read `WAVE_CONTEXT.md`, `ART_STYLE.md`, `README.md`, this brief, and the one example generator
`/home/main/Documents/open-world/_work/custom_assets/world_slots/build_a1.mjs`.

Output folder: `aether/assets/models/generated/lair_hive/` (7 assets, new folder).
Generator: `assets/tools/generated-pipeline/generators/lair_hive/build_wave1_hive.mjs`.
Scratch/QC: `_work/generated_assets/lair_hive/`.

Family: Hive-Lord lair (`boss: "HIVE_LORD"`, `theme: "lair"`). Palette chitin teal-gray `#395463`
(and darker/lighter shades of it), weathered stone `#8A8172`, timber bones `#6B4A32`, linen webbing
`#D9C9A8`; warm amber accent (`#B68B46` brass → amber glow through `emissive_slot`, keep saturation
≤ 0.62 for the amber). Carapace plates, twisted ribbed pillars, sticky pod sacs, bold overlaps,
claw gouges. Every asset: `place: "floor"`, `wave: 1`, `lane: "W1-F"`, `tags: ["lair", "hive"]`.
Grounded: `min_y = 0`, centred, front -Z. Emissive geometry = child node named exactly
`emissive_slot`; LOD1 keeps the same node names and silhouette.

| # | name | target size [w,h,d] m | solid | pivots | look & must-haves | LOD0 tris |
|---|---|---|---|---|---|---|
| 1 | `lair_hive_gate` | [5.2, 4.6, 1.6] | true | `emissive_slot` | Passable chitin arch: two thick curved carapace pillars (inner opening ≥ 2.6 m wide, ≥ 3.4 m high clear), overlapping rib plates, arched top beam with horn spikes, amber glowing sacs (`emissive_slot`) in 3 recesses, hanging resin drips, base rubble. | 2400–3600 |
| 2 | `lair_hive_pod_cluster` | [2.4, 2.2, 2.2] | true | `emissive_slot` | Cluster of 5–6 amber pods (sizes 0.5–1.1 m) on a root/chitin base, one pod split open showing inner glow (`emissive_slot` pod seams + split interior), small tendrils holding pods, 2 broken husks. | 1800–3000 |
| 3 | `lair_hive_pillar` | [1.4, 5.0, 1.4] | true | — | 5 m twisted chitin pillar: 3–4 fused twisted stalks spiraling up, ribbed knuckles, flared root base, jagged broken top with a hollow crown, 2 small side horns. | 1800–3200 |
| 4 | `lair_hive_sac` | [1.5, 1.8, 1.5] | true | `emissive_slot` | Floor-supported hanging sac: thick tripod stalk/root pedestal lifting a big sagging egg sac (closed geometry, 3 overlapping lobes, no alpha cards), amber veins = `emissive_slot` strip node, drips at base, 2 small auxiliary sacs. | 1400–2600 |
| 5 | `lair_hive_ribcage_arch` | [4.2, 3.8, 1.6] | true | — | 4.2 m ribcage arch: 7 curved chitin ribs springing from two base mounds meeting at a spine beam, one rib broken/short, hanging resin strands (closed tubes), small carapace shield at crown. | 2200–3400 |
| 6 | `lair_hive_defender_throne` | [2.6, 2.8, 2.2] | true | — | Empty perch/throne: chitin seat with tall horned carapace backrest, claw armrests, 2-step base; tall pole behind with a hanging torn bug-claw pictogram banner (linen + teal-gray + amber mark, no letters); side spike ornaments. | 2000–3400 |
| 7 | `trophy_hive_heart` | [1.0, 1.2, 0.9] | false | `emissive_slot` | 1.2 m trophy: stone plinth with brass plaque (pictogram), chitin rib cage cradling a big amber-magenta heart (`emissive_slot` heart + glow seam), 2 broken rib stubs, small amber crystal shard at base. | 1400–2400 |

Acceptance: all 7 built; `check_asset.mjs` PASS for the folder; `verify-glb.mjs --profile vcol` PASS;
QC sheet rendered + inspected for each asset; sizes within ±10%; palette sat ≤ 0.62 for world amber
(≤ 0.76 only on glow-family accents if needed); LOD ratio 35–60%; declared `emissive_slot` nodes exist;
floor props have `min_y = 0`; gate opening truly passable; no letters.
