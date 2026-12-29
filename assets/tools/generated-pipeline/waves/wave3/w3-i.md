# Wave 3 · Lane W3-I — `hero_alt_gear`

Read `WAVE_CONTEXT.md`, `ART_STYLE.md`, `README.md`, this brief, and the one example generator
`/home/main/Documents/open-world/_work/custom_assets/role_gear/build_c3.mjs`.

Output folder: `aether/assets/models/generated/hero_alt_gear/` (8 assets, new folder). Wave 3.
Generator: `assets/tools/generated-pipeline/generators/hero_alt_gear/build_wave3_hero_alt.mjs`.
Scratch/QC: `_work/generated_assets/hero_alt_gear/`.

Family: alternate hero cosmetics / alt gear wearables for the six heroes + 2 shared pieces. Palette
per hero uses the shared tokens teal-gray `#395463`, aged brass `#B68B46`, linen `#D9C9A8`, timber
`#6B4A32`, moss `#5D744A` plus the hero accent: Petrel orange `#E8782E`, storm cyan `#6FD3FF` (Tempest),
web red `#D94B3D` (Skein), ring teal `#47C9B8` (Ringwright), root green `#6FA347` (Rootcaller),
hex magenta `#D94AA8` (Hexhand). Hero-gear budget (450–1850 tris, saturation ≤ 0.76 allowed, keep
≤ 0.62 except glow accents). Every asset: `place: "wearable"`, `solid: false`, `wave: 3`,
`lane: "W3-I"`, `tags: ["hero_gear", "alt_gear", <hero tag>]`. Asset origin = socket/grip/attachment
point, front -Z, Y up. `attach_offset_m` below = suggested offset from the bone bind position to the
asset origin in rest-pose world axes. Declare `emissive_slot` / `spin_pivot` ONLY where the table says
so and put a node with that exact name in LOD0/LOD1. LOD1 keeps same node names/silhouette.

| # | name | target size [w,h,d] m | attach_bone / offset / socket_role | pivots | look & must-haves | LOD0 tris |
|---|---|---|---|---|---|---|
| 1 | `petrel_alt_bracer` | [0.24, 0.30, 0.26] | `lowerarm_r` / [-0.06, 0.18, 0.0] / `bracer` | `emissive_slot` | Petrel alt forearm bracer (torus-like cuff around Y axis centred on origin): teal-gray plate shell with a swept-back fin ridge, brass latch + 2 rivets, linen wrap peeking at the ends, Petrel-orange inlay ring = `emissive_slot` glowing band. | 500–1100 |
| 2 | `tempest_alt_axe_head` | [0.55, 0.50, 0.16] | `hand_r` / [0, 0.08, -0.02] / `axe_head` | `emissive_slot` | Tempest alt storm-axe head (head only, no haft; origin at the haft eye centre): chunky double-bit axe head, teal-gray blades with brass spine bands and beard hooks, storm-cyan rune inlay strip across the cheek = `emissive_slot`, brow spike. | 700–1400 |
| 3 | `skein_alt_web_shooter` | [0.26, 0.34, 0.30] | `lowerarm_r` / [-0.06, 0.18, 0.0] / `web_shooter` | `emissive_slot` | Skein alt wrist web-shooter: chunky brass/teal-gray housing clamped to the forearm, brass spool with visible thread grooves and 1–2 spare cartridges, web-red cloth wrap + nozzle tip, web-red glow dot = `emissive_slot`. | 600–1200 |
| 4 | `ringwright_alt_halo` | [0.95, 0.95, 0.18] | `spine_03` / [0, 0.12, 0.20] / `halo` | `spin_pivot`, `emissive_slot` | Ringwright alt back halo: armillary-style double interlocked brass rings with 6 small orb nodes on the outer ring, teal-gray hub mount plate, ring-teal glowing inner band = `emissive_slot`; ring assembly is a child node named `spin_pivot` whose axis is Z (ring lies in XY plane facing -Z), hub/mount in root part. | 800–1600 |
| 5 | `rootcaller_alt_crown` | [0.36, 0.32, 0.36] | `Head` / [0, 0.10, 0] / `crown` | `emissive_slot` | Rootcaller alt crown: twisted root tiara band around Y with two asymmetric branching antler tines, 3 small closed leaf buds, moss tufts, a single root-green glowing seed pearl = `emissive_slot` at the brow. | 500–1200 |
| 6 | `hexhand_alt_staff` | [0.36, 1.85, 0.36] | `hand_r` / [0, 0.08, -0.02] / `staff` | `emissive_slot` | Hexhand alt full staff (origin at grip point ~0.85 m above butt; shaft along Y from -0.85 to +1.0): twisted timber/brass shaft, top head like an open hand of 4 curved brass card-blades cradling a caged hex-magenta orb = `emissive_slot`, 2 small hanging ring charms, butt cap spike. No letters. | 800–1600 |
| 7 | `hero_alt_jetpack` | [0.55, 0.55, 0.30] | `spine_03` / [0, 0.10, 0.20] / `jetpack` | `emissive_slot` | Shared alt jetpack: compact twin-thruster pack (back toward +Z, nozzles down), teal-gray/brass pack body with linen heat-wrap bands, 2 angled nozzle pods with storm-cyan glowing cores = `emissive_slot`, orange stripe, 2 mounting straps on the front side. | 700–1500 |
| 8 | `hero_alt_battle_skirt` | [0.55, 0.45, 0.45] | `pelvis` / [0, 0, 0] / `battle_skirt` | — | Shared alt battle skirt: thick brass-studded belt ring around Y (origin at pelvis centre) with 5–6 layered hanging tassets: teal-gray plate strips and linen/moss cloth panels with orange hem stripe, front panel split for leg movement; hangs toward -Y. | 700–1500 |

Acceptance: all 8 built; `check_asset.mjs` PASS (validates UAL bones, offsets, hero budget);
`verify-glb.mjs --profile vcol` PASS; QC sheet rendered + inspected per asset; sizes ±10%; palette sat
≤ 0.62 for non-glow colours (≤ 0.76 allowed for glow accents); LOD ratio 35–60%; `spin_pivot` node in
`ringwright_alt_halo`; `emissive_slot` node wherever declared; no letters.
