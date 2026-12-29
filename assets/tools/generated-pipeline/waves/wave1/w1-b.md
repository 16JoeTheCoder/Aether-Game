# Wave 1 · Lane W1-B — `hero_rootcaller`

Read `WAVE_CONTEXT.md`, `ART_STYLE.md`, `README.md`, this brief, and the one example generator
`/home/main/Documents/open-world/_work/custom_assets/role_gear/build_c3.mjs`.

Output folder: `aether/assets/models/generated/hero_rootcaller/` (7 assets, new folder).
Generator: `assets/tools/generated-pipeline/generators/hero_rootcaller/build_wave1_rootcaller.mjs`.
Scratch/QC: `_work/generated_assets/hero_rootcaller/`.

Family: Rootcaller — earthy chunky druid guardian. Palette base timber `#6B4A32`, weathered stone
`#8A8172`, moss `#5D744A`, linen `#D9C9A8`; accent root green `#6FA347` (glow nodes) + aged brass
`#B68B46` sparingly. Bark texture via faceted tubes and overlapping ridges, moss cushions, roots that
wrap and curl. Every asset: `place: "wearable"`, `solid: false`, `wave: 1`, `lane: "W1-B"`,
`tags: ["hero_gear", "rootcaller"]`. Asset origin = socket/grip point; Y up, front -Z. Emissive geometry
= child node named exactly `emissive_slot`; LOD1 keeps the same node names.

| # | name | target size [w,h,d] m | attach_bone / offset / socket_role | pivots | look & must-haves | LOD0 tris |
|---|---|---|---|---|---|---|
| 1 | `rootcaller_gauntlet_l` | [0.30, 0.36, 0.32] | `hand_l` / [0, 0.06, -0.02] / `gauntlet_l` | `emissive_slot` | Fist gauntlet of layered bark plates and a weathered-stone knuckle slab, vine wrap around wrist, moss tuft on top, small root-green glowing seam = `emissive_slot`. Origin at palm/fist centre. | 600–1350 |
| 2 | `rootcaller_gauntlet_r` | [0.30, 0.36, 0.32] | `hand_r` / [0, 0.06, -0.02] / `gauntlet_r` | `emissive_slot` | Mirror family of #1 with a different stone plate arrangement and a thicker root vine (asymmetry). | 600–1350 |
| 3 | `rootcaller_root_pauldron` | [0.55, 0.52, 0.42] | `upperarm_r` / [0, 0.06, 0] / `pauldron_r` | — | Right shoulder: wrapped root cage around a stone core, 2 short carved antler prongs rising up/out, moss strips, a root tendril curling toward -X; origin at shoulder joint, main mass extends toward -X. | 850–1700 |
| 4 | `rootcaller_seed_pod_belt` | [0.50, 0.22, 0.46] | `pelvis` / [0, 0.0, 0] / `belt` | `emissive_slot` | Belt ring around Y (origin at waist centre): woven root/vine band with 3 hanging seed pods (2 closed, 1 split), the split pod has a glowing root-green `emissive_slot` seed; brass buckle-shaped stone disc; 2 small leaf sprigs. | 800–1600 |
| 5 | `rootcaller_thorn_crown` | [0.28, 0.20, 0.28] | `Head` / [0, 0.10, 0] / `crown` | — | Crown band around Y (origin at band centre): twisted thorn branches with 4–5 short antler/thorns rising, small moss tuft, 3 linen leaf ties, one broken thorn. | 600–1200 |
| 6 | `rootcaller_stone_bracer` | [0.22, 0.30, 0.24] | `lowerarm_l` / [0.06, 0.16, 0] / `bracer_l` | — | Left forearm: thick mossy stone slab on the outer side + vine straps + 2 brass studs; one chipped slab corner; origin at forearm centre, slab sits toward +X. | 600–1200 |
| 7 | `rootcaller_back_roots` | [0.75, 0.70, 0.28] | `spine_03` / [0, 0.10, 0.20] / `back_roots` | — | Back piece: bark backplate with 5–6 thick curling roots sprouting out to both sides and up (asymmetric, one big curl to the left), a few moss pads and small leaf sprouts; origin at back mount centre, mass behind at +Z. | 950–1700 |

Acceptance: all 7 built; `check_asset.mjs` PASS for the folder; `verify-glb.mjs --profile vcol` PASS;
QC sheet rendered + inspected for each asset; sizes within ±10%; palette sat ≤ 0.75 (keep ≤ 0.62
except glow); LOD ratio 35–60%; every declared `emissive_slot` node exists; no letters.
