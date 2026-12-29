# Wave 1 · Lane W1-D — `hero_wearables`

Read `WAVE_CONTEXT.md`, `ART_STYLE.md`, `README.md`, this brief, and the one example generator
`/home/main/Documents/open-world/_work/custom_assets/role_gear/build_c3.mjs`.

Output folder: `aether/assets/models/generated/hero_wearables/` (5 assets, new folder).
Generator: `assets/tools/generated-pipeline/generators/hero_wearables/build_wave1_wearables.mjs`.
Scratch/QC: `_work/generated_assets/hero_wearables/`.

Family: shared generic hero gear (neutral enough for any hero). Palette base teal-gray metal `#395463`,
aged brass `#B68B46`, linen `#D9C9A8`; accent Petrel orange `#E8782E` (painted marks, thruster glow)
and storm cyan `#6FD3FF` allowed on the thruster glow only. Chunky, toy-like, athletic. Every asset:
`place: "wearable"`, `solid: false`, `wave: 1`, `lane: "W1-D"`, `tags: ["hero_gear", "shared"]`.
Asset origin = socket/grip point; Y up, front -Z. Emissive geometry = child node named exactly
`emissive_slot`; LOD1 keeps the same node names.

| # | name | target size [w,h,d] m | attach_bone / offset / socket_role | pivots | look & must-haves | LOD0 tris |
|---|---|---|---|---|---|---|
| 1 | `hero_shoulder_plate_l` | [0.44, 0.30, 0.42] | `upperarm_l` / [0, 0.06, 0] / `shoulder_plate_l` | — | Left pauldron: 3 overlapping curved plates (teal-gray top, brass trim, linen pad edge), brass rivets, orange painted chevron patch, one chipped corner; origin at shoulder joint, mass extends +X. | 700–1400 |
| 2 | `hero_shoulder_plate_r` | [0.44, 0.30, 0.42] | `upperarm_r` / [0, 0.06, 0] / `shoulder_plate_r` | — | Mirrored right pauldron with different plate split + orange stripe (asymmetry). | 700–1400 |
| 3 | `hero_rocket_pack` | [0.55, 0.52, 0.30] | `spine_03` / [0, 0.10, 0.22] / `rocket_pack` | `emissive_slot` | Twin-thruster backpack: central teal-gray housing with brass bands, two fat cylindrical thruster pods left/right with flared nozzles pointing down (-Y), linen heat-blanket patch, orange painted marks, top carry handle, wing-stub fins; `emissive_slot` node = glowing nozzle cores (cyan/orange). Origin at back mount centre, pods at +Z behind. | 900–1750 |
| 4 | `hero_utility_belt` | [0.50, 0.20, 0.44] | `pelvis` / [0, 0, 0] / `utility_belt` | — | Belt ring around Y (origin at waist centre): thick linen/leather band, chunky brass hex buckle, 3 pouches of different sizes with flaps + brass studs, one small tool loop and a coil of rope hanging on one hip. | 700–1500 |
| 5 | `hero_cape_short` | [0.70, 0.85, 0.22] | `spine_03` / [0, 0.10, 0.18] / `cape` | — | Short heavy cape: origin at the top back yoke (shoulder clasp bar with 2 brass discs), thick cloth hangs down -Y to about -0.82 and back +Z, 4 heavy vertical folds (closed solids), bottom edge uneven/torn in 2 spots, orange trim stripe; mesh spans below origin (min_y ≈ -0.82). | 800–1600 |

Acceptance: all 5 built; `check_asset.mjs` PASS for the folder; `verify-glb.mjs --profile vcol` PASS;
QC sheet rendered + inspected for each asset; sizes within ±10%; palette sat ≤ 0.75 (keep ≤ 0.62
except glow); LOD ratio 35–60%; `emissive_slot` node exists in `hero_rocket_pack`; no letters.
