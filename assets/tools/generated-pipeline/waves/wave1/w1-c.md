# Wave 1 · Lane W1-C — `hero_hexhand`

Read `WAVE_CONTEXT.md`, `ART_STYLE.md`, `README.md`, this brief, and the one example generator
`/home/main/Documents/open-world/_work/custom_assets/role_gear/build_c3.mjs`.

Output folder: `aether/assets/models/generated/hero_hexhand/` (7 assets, new folder).
Generator: `assets/tools/generated-pipeline/generators/hero_hexhand/build_wave1_hexhand.mjs`.
Scratch/QC: `_work/generated_assets/hero_hexhand/`.

Family: Hexhand — flashy duelist sorcerer. Palette base aged brass `#B68B46`, teal-gray metal
`#395463` (use dark plum via shade(timber) ok? keep to tokens: mix timber `#6B4A32` + teal-gray),
linen `#D9C9A8` card faces; accent hex magenta `#D94AA8` (glow gems, lining). Sharp card shapes,
brass filigree, asymmetric cape. Every asset: `place: "wearable"`, `solid: false`, `wave: 1`,
`lane: "W1-C"`, `tags: ["hero_gear", "hexhand"]`. Asset origin = socket/grip point; Y up, front -Z.
Cards must be closed solids (no zero-thickness planes — use extruded boxes ~2–3 cm thick). Emissive
geometry = child node named exactly `emissive_slot`; LOD1 keeps the same node names.

| # | name | target size [w,h,d] m | attach_bone / offset / socket_role | pivots | look & must-haves | LOD0 tris |
|---|---|---|---|---|---|---|
| 1 | `hexhand_card_holster` | [0.46, 0.24, 0.28] | `pelvis` / [0, 0, 0] / `card_holster` | — | Hip belt/holster ring around Y (origin at waist centre): leather band, rectangular card case with 3 card tabs sticking out (closed solids), brass hex buckle, one small brass bell/stud. | 700–1400 |
| 2 | `hexhand_card_fan` | [0.55, 0.42, 0.07] | `hand_l` / [0, 0.06, -0.03] / `card_fan` | — | Five chunky cards fanned from a grip hub (spread across +X, overlapping like a hand of cards): each card ~0.16×0.22×0.025 with bevelled edges, brass rim, linen face with a raised diamond/dot pictogram and magenta back; small brass fan-rivet at the pivot. Origin at bottom grip point. | 700–1400 |
| 3 | `hexhand_card` | [0.16, 0.22, 0.03] | `hand_r` / [0, 0.06, -0.02] / `card` | — | Single thick card: brass frame edge, magenta back panel with hex symbol, linen front with diamond rune and corner brass studs. Origin at bottom grip centre. | 500–900 |
| 4 | `hexhand_staff_head` | [0.35, 0.38, 0.14] | `hand_r` / [0, 0.08, -0.02] / `staff_head` | `emissive_slot` | Staff head: brass collar/socket sleeve at the bottom (around Y=0, Ø ~0.09, 0.12 tall) rising into a crescent (two curved horns cradling an eye), glowing magenta eye orb = `emissive_slot`, 3 small brass prongs, a hanging charm ring. Origin at collar base. | 700–1500 |
| 5 | `hexhand_half_cape` | [0.62, 0.82, 0.20] | `spine_03` / [0, 0.10, 0.18] / `cape` | — | Asymmetric half cape: origin at the top-left shoulder clasp (large brass hex medallion), cloth hangs down -Y and back +Z to about -0.80, ends in 3 tattered points at different lengths, heavy folds (layered slabs), magenta lining strip showing on one edge, 2 brass corner weights. Mesh spans below origin (min_y ≈ -0.80). | 800–1700 |
| 6 | `hexhand_collar` | [0.38, 0.26, 0.34] | `neck_01` / [0, 0.02, 0] / `collar` | — | High duelist collar open at the front (-Z): flared half-ring behind the neck rising to two points, brass trim edge, magenta inner lining, small hex studs, origin at neck base centre. | 600–1100 |
| 7 | `hexhand_arcane_orb` | [0.18, 0.20, 0.18] | `hand_l` / [0.05, 0.10, -0.08] / `arcane_orb` | `emissive_slot` | Caged glow orb: 6 brass cage ribs around a faceted magenta orb (`emissive_slot`), brass polar caps top/bottom, small grip/handle nub at the bottom (-Y). Origin at handle base. | 550–1000 |

Acceptance: all 7 built; `check_asset.mjs` PASS for the folder; `verify-glb.mjs --profile vcol` PASS;
QC sheet rendered + inspected for each asset; sizes within ±10%; palette sat ≤ 0.75 (keep ≤ 0.62
except glow); LOD ratio 35–60%; every declared `emissive_slot` node exists; no letters on cards (use
diamond/hex pictograms).
