# Wave 1 · Lane W1-E — `hero_cores_plates`

Read `WAVE_CONTEXT.md`, `ART_STYLE.md`, `README.md`, this brief, and the one example generator
`/home/main/Documents/open-world/_work/custom_assets/role_gear/build_c3.mjs`.

Output folder: `aether/assets/models/generated/hero_cores_plates/` (7 assets, new folder).
Generator: `assets/tools/generated-pipeline/generators/hero_cores_plates/build_wave1_cores_plates.mjs`.
Scratch/QC: `_work/generated_assets/hero_cores_plates/`.

Family: shared hero chest cores + greaves, plus three jagged neutral boss break plates.
Cards 1–4: `place: "wearable"`, `solid: false`, `tags: ["hero_gear", "shared"]`.
Cards 5–7: `place: "floor"` (grounded, min_y = 0), `solid: false`, `tags: ["boss_gear", "break_plate"]`.
All: `wave: 1`, `lane: "W1-E"`. Palette base teal-gray metal `#395463`, aged brass `#B68B46`,
linen `#D9C9A8`; accents: storm cyan `#6FD3FF` (small core glow) and Petrel orange `#E8782E`
(large core glow + boss plates painted marks). Asset origin = socket/grip point for wearables; floor
props centred on X/Z with min_y = 0 and front toward -Z. Emissive geometry = child node named exactly
`emissive_slot`; LOD1 keeps the same node names.

| # | name | target size [w,h,d] m | attach_bone / offset / socket_role | pivots | look & must-haves | LOD0 tris |
|---|---|---|---|---|---|---|
| 1 | `hero_mark_core_small` | [0.14, 0.14, 0.06] | `spine_03` / [0, 0.06, -0.15] / `core_small` | `emissive_slot` | Small chest core: brass octagon bezel, 3 mounting tabs, raised faceted cyan gem = `emissive_slot`. Faces -Z, origin at bezel centre. | 450–800 |
| 2 | `hero_mark_core_large` | [0.24, 0.24, 0.08] | `spine_03` / [0, 0.06, -0.16] / `core_large` | `emissive_slot` | Large chest core: chunky 6-sided gear bezel with 6 brass bolts, teal-gray backing ring, big faceted orange gem = `emissive_slot`, two small side vanes. Faces -Z, origin at centre. | 600–1100 |
| 3 | `hero_boot_greave_l` | [0.24, 0.42, 0.26] | `calf_l` / [0, 0.14, 0.02] / `greave_l` | — | Left shin guard: chunky teal-gray shell wrapping front (-Z) and sides of the shin, brass knee cap plate, linen strap bands with brass buckles, orange toe-stripe, 1 rivet row. NOTE: use `calf_l` (the 65-joint manifest's lower-leg bone; there is no `lowerleg_l`). Origin at shin centre. | 600–1200 |
| 4 | `hero_boot_greave_r` | [0.24, 0.42, 0.26] | `calf_r` / [0, 0.14, 0.02] / `greave_r` | — | Mirror of #3 with a different rivet/strap layout; `calf_r`. | 600–1200 |
| 5 | `boss_break_plate_a` | [0.70, 0.50, 0.58] | — | — | 0.7 m jagged neutral armour chunk: curved iron/teal-gray hull fragment with 3 visible fracture faces (lighter raw metal), brass seam strip, 2 snapped bolt stubs, orange painted chevron mark; rests on a stable fracture face (min_y=0). | 700–1400 |
| 6 | `boss_break_plate_b` | [1.00, 0.72, 0.82] | — | — | 1.0 m chunk in the same family: layered plates with a bent teal ridge, brass rivet row, broken edge notches, orange painted stripe; min_y=0. | 900–1700 |
| 7 | `boss_break_plate_c` | [1.40, 0.95, 1.10] | — | — | 1.4 m heavy chunk: thick curved hull fragment + inner rib strut, brass seam with bolts, big fracture face, orange painted sun/cog mark, small base rubble pieces attached; min_y=0. | 1100–1800 |

Acceptance: all 7 built; `check_asset.mjs` PASS for the folder; `verify-glb.mjs --profile vcol` PASS;
QC sheet rendered + inspected for each asset; sizes within ±10%; palette sat ≤ 0.75 (keep ≤ 0.62
except glow/emblem); LOD ratio 35–60%; `emissive_slot` nodes exist in cards 1–2; floor plates have
`min_y = 0`; no letters.
