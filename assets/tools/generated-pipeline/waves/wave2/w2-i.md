# Wave 2 · Lane W2-I — `plane_kit_a`

Read `WAVE_CONTEXT.md`, `ART_STYLE.md`, `README.md`, this brief, and the one example generator
`/home/main/Documents/open-world/_work/custom_assets/world_slots/build_a1.mjs`.

Output folder: `aether/assets/models/generated/plane_kit_a/` (4 assets, new folder). Wave 2.
Generator: `assets/tools/generated-pipeline/generators/plane_kit_a/build_wave2_plane_a.mjs`.
Scratch/QC: `_work/generated_assets/plane_kit_a/`.

Family: dwarf-built plane kit (`theme: "airfield"`, `tags: ["plane_kit", "airfield"]`). Palette aged
brass `#B68B46`, teal-gray metal `#395463`, linen/patched canvas `#D9C9A8`, timber `#6B4A32`,
weathered stone `#8A8172`; accent Petrel orange `#E8782E`. Patched panels, rivets, ribs, bolted
brackets — chunky dieselpunk/steampunk hand-built, never sleek sci-fi or modern. Every asset:
`place: "floor"`, `wave: 2`, `lane: "W2-I"`, `theme: "airfield"`. Grounded `min_y = 0`, centred,
front -Z. LOD1 keeps same node names/silhouette.

| # | name | target size [w,h,d] m | solid | pivots | look & must-haves | LOD0 tris |
|---|---|---|---|---|---|---|
| 1 | `plane_ramp` | [2.0, 1.6, 2.6] | true | — | 2.6 m ribbed rear cargo ramp: deployed plank/metal ramp sloping up from ground at -Z to ~1.4 m at +Z (hinge edge high), 5 ribbed cross slats + 2 side stringers, 2 cylindrical hinge barrels with bolt plates at the high edge, brass edge caps, linen grip strips, patched panel. | 1500–2900 |
| 2 | `plane_seat` | [0.9, 1.1, 0.9] | true | — | 1 m chunky bucket seat: riveted brass/teal-gray shell with ribbed back, thick linen cushion + head pad (patched), 2 harness straps with brass buckles draped over the back, short mounting frame legs, floor bolt plates. | 1000–1900 |
| 3 | `plane_prop_engine` | [1.9, 1.9, 0.9] | true | — | 1.6 m radial 3-blade engine on a low timber cradle (reads standing): riveted cooling cowl with 3 visible cylinders/rocker covers, brass nose cone, 3 broad laminated wooden propeller blades with brass leading-edge caps and orange tip bands, front faces -Z. | 1400–2800 |
| 4 | `plane_wing_brace` | [1.6, 2.8, 1.2] | true | — | 2.8 m wing brace strut: long ribbed brass/teal-gray tubular strut angled ~55° with bolted fork fittings + brass plates at both ends, linen wrap band mid-span, one end resting on a small timber/stone block so it stands; orange inspection mark. | 900–1800 |

Acceptance: all 4 built; `check_asset.mjs` PASS; `verify-glb.mjs --profile vcol` PASS; QC sheet rendered +
inspected per asset; sizes ±10%; palette sat ≤ 0.62; LOD ratio 35–60%; floor props `min_y = 0`; no
letters.
