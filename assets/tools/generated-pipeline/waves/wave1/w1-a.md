# Wave 1 · Lane W1-A — `hero_ringwright`

Read `WAVE_CONTEXT.md`, `ART_STYLE.md`, `README.md`, this brief, and the one example generator
`/home/main/Documents/open-world/_work/custom_assets/role_gear/build_c3.mjs`.

Output folder: `aether/assets/models/generated/hero_ringwright/` (7 assets, new folder).
Generator: `assets/tools/generated-pipeline/generators/hero_ringwright/build_wave1_ringwright.mjs`.
Scratch/QC: `_work/generated_assets/hero_ringwright/`.

Family: Ringwright — athletic, spinning ring-knight. Palette base teal-gray metal `#395463`, aged brass
`#B68B46`, linen `#D9C9A8`; accent ring teal `#47C9B8` (glow nodes) and a little Petrel orange only on
tiny enamel marks if needed. Deliberate 2–5° asymmetry, layered overlapping plates, chunky readable
silhouettes. Every asset: `place: "wearable"`, `solid: false`, `wave: 1`, `lane: "W1-A"`,
`tags: ["hero_gear", "ringwright"]`. `attach_offset_m` values below are suggestions (asset origin =
socket/grip point; Y up, front -Z). Emissive geometry must be a child node named exactly
`emissive_slot`. LOD1 must keep the same node names.

| # | name | target size [w,h,d] m | attach_bone / offset / socket_role | pivots | look & must-haves | LOD0 tris |
|---|---|---|---|---|---|---|
| 1 | `ringwright_chakram` | [0.52, 0.52, 0.10] | `hand_r` / [0, 0.08, -0.02] / `chakram` | — | Crescent throwing blade (C-shape opening toward +X), forged inner grip hub with brass wrap, ring-teal enamel inlay stripe, 3 brass rivet studs. Origin at grip hub centre. | 600–1300 |
| 2 | `ringwright_chakram_large` | [0.92, 0.92, 0.14] | `hand_r` / [0, 0.08, -0.02] / `chakram_large` | `emissive_slot` | Two-handed great crescent: layered brass spine + teal-gray blade, serrated outer arc (3–4 notches), inner counter-ring; glowing ring-teal `emissive_slot` inlay arc inside the crescent. Origin at grip centre. | 900–1750 |
| 3 | `ringwright_halo` | [0.90, 0.90, 0.16] | `spine_03` / [0, 0.12, 0.20] / `halo` | `spin_pivot`, `emissive_slot` | Back orbit frame: big brass outer ring with 4 teal-gray arc segments and 8 small spikes, inner teal ring, central hub mount plate. The spinning ring assembly is a child node named `spin_pivot` (pivot on the ring axis); hub/mount in the root part. Ring-teal `emissive_slot` node = glowing inner band. Ring lies in XY plane facing -Z (axis along Z). | 900–1700 |
| 4 | `ringwright_wrist_ring_l` | [0.20, 0.09, 0.20] | `lowerarm_l` / [0.06, 0.18, 0.0] / `wrist_ring_l` | — | Wrist hoop (torus around Y axis centred on origin): teal-gray band, brass clasp block on one side, 2 teal enamel inlay notches, small brass stud. Slight asymmetry. | 500–900 |
| 5 | `ringwright_wrist_ring_r` | [0.20, 0.09, 0.20] | `lowerarm_r` / [-0.06, 0.18, 0.0] / `wrist_ring_r` | — | Mirror family of #4 with a different clasp arrangement (brass plate + orange enamel dot). | 500–900 |
| 6 | `ringwright_chest_sun` | [0.38, 0.38, 0.10] | `spine_03` / [0, 0.06, -0.16] / `chest_sun` | `emissive_slot` | Sun disc facing -Z: brass octagonal bezel, 8 chunky alternating rays, teal-gray backing disc, raised teal gem core = `emissive_slot` node, 4 brass mount studs. Origin at disc centre. | 700–1400 |
| 7 | `ringwright_pauldron_l` | [0.42, 0.30, 0.40] | `upperarm_l` / [0, 0.06, 0] / `pauldron_l` | — | Left shoulder: 3 overlapping layered plates (teal-gray base, brass rim, linen under-pad peeking), extends toward +X from the origin at the shoulder joint; brass ridge crest, 2 teal enamel stripes, one bent plate corner. | 700–1500 |

Acceptance: all 7 built; `check_asset.mjs` PASS for the folder; `verify-glb.mjs --profile vcol` PASS;
QC sheet rendered + inspected for each asset at `_work/generated_assets/hero_ringwright/<name>_qc.png`;
sizes within ±10% of the table; palette sat ≤ 0.75 (keep ≤ 0.62 except emissive accents); LOD ratio
35–60%; `spin_pivot` present as a node in `ringwright_halo` LOD0/LOD1; `emissive_slot` present wherever
declared; no letters.
