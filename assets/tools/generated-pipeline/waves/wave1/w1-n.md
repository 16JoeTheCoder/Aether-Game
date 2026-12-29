# Wave 1 · Lane W1-N — `lair_mech`

Read `WAVE_CONTEXT.md`, `ART_STYLE.md`, `README.md`, this brief, and the one example generator
`/home/main/Documents/open-world/_work/custom_assets/world_slots/build_a1.mjs`.

Output folder: `aether/assets/models/generated/lair_mech/` (3 assets, new folder).
Generator: `assets/tools/generated-pipeline/generators/lair_mech/build_wave1_mech.mjs`.
Scratch/QC: `_work/generated_assets/lair_mech/`.

Family: Mech Overlord lair (`boss: "MECH_OVERLORD"`, `theme: "lair"`). Palette teal-gray metal
`#395463` (shades), aged brass `#B68B46`, weathered stone `#8A8172`, linen `#D9C9A8` (rags), timber
`#6B4A32`; accent web red `#D94B3D` for painted hazard marks (vertex ≤ 0.62) and red glow through
`emissive_slot`. Chunky clockwork/steam-meets-scrap: pipes, rivets, spools, bent plates, warning
stripes (painted diagonal bands, no letters). Every asset: `place: "floor"`, `wave: 1`, `lane: "W1-N"`,
`tags: ["lair", "mech"]`, `boss: "MECH_OVERLORD"`, `theme: "lair"`. Grounded `min_y = 0`, centred,
front -Z. Emissive geometry = child node named exactly `emissive_slot`; LOD1 keeps same node
names/silhouette.

| # | name | target size [w,h,d] m | solid | pivots | look & must-haves | LOD0 tris |
|---|---|---|---|---|---|---|
| 1 | `lair_mech_cable_stack` | [2.6, 2.2, 2.0] | true | `emissive_slot` | 2.6 m cable spool stack: one big timber spool (Ø 2.0 m, 1.3 m wide) upright/leaning with 3 big flange holes, thick cables wound around it and trailing off into 2 coiled floor coils, a frayed cable end with 3 exposed wires + red spark (`emissive_slot`), brass hub bolts, timber wedges. | 1600–3000 |
| 2 | `lair_mech_engine_block` | [3.2, 2.8, 2.0] | true | — | 3.2 m ruined engine: chunky V-engine block with 4 exhaust stacks (one bent, one broken short), ribbed casing with a cracked open panel showing inner gears/pistons, big belt wheel + smaller gear at the front, pipe runs with brass couplings, oil-pan base, red hazard bands, rags. | 2200–3600 |
| 3 | `trophy_mech_core` | [1.0, 1.4, 0.9] | false | `emissive_slot` | 1.4 m trophy: stone/metal plinth with brass plaque (gear pictogram), a glowing faceted core in a broken 6-bar iron cage (2 bars bent open), brass coupling collar at the base, cable stubs, red `emissive_slot` core + 2 glow seams. | 1400–2600 |

Acceptance: all 3 built; `check_asset.mjs` PASS for the folder; `verify-glb.mjs --profile vcol` PASS;
QC sheet rendered + inspected for each asset; sizes within ±10%; palette sat ≤ 0.62 (≤ 0.76 only on
red glow accents); LOD ratio 35–60%; declared `emissive_slot` nodes exist; floor props `min_y = 0`;
no letters.
