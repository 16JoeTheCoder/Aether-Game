# Wave 1 · Lane W1-H — `lair_colossus`

Read `WAVE_CONTEXT.md`, `ART_STYLE.md`, `README.md`, this brief, and the one example generator
`/home/main/Documents/open-world/_work/custom_assets/world_slots/build_a1.mjs`.

Output folder: `aether/assets/models/generated/lair_colossus/` (4 assets, new folder).
Generator: `assets/tools/generated-pipeline/generators/lair_colossus/build_wave1_colossus.mjs`.
Scratch/QC: `_work/generated_assets/lair_colossus/`.

Family: Ashen Colossus lair (`boss: "ASHEN_COLOSSUS"`, `theme: "lair"`). Palette teal-gray iron
`#395463` (shades), aged bronze/brass `#B68B46`, weathered stone/ash `#8A8172`, linen `#D9C9A8` cloth
scraps; accent muted red (ember glow through `emissive_slot`; keep red vertex colours ≤ 0.62 sat,
glow nodes may go to 0.75). Heavy, oversized, chipped, riveted war-machine debris. Every asset:
`place: "floor"`, `wave: 1`, `lane: "W1-H"`, `tags: ["lair", "colossus"]`, `boss: "ASHEN_COLOSSUS"`,
`theme: "lair"`. Grounded `min_y = 0`, centred, front -Z. Emissive geometry = child node named
exactly `emissive_slot`; LOD1 keeps same node names/silhouette.

| # | name | target size [w,h,d] m | solid | pivots | look & must-haves | LOD0 tris |
|---|---|---|---|---|---|---|
| 1 | `lair_colossus_chain` | [7.0, 0.7, 1.8] | true | — | 7 m broken chain: 5–6 oversized chunky links (~0.9–1.1 m each) lying in a lazy S-curve, ends anchored to a broken iron staple block + snapped shackle eye, one bent link, ground contact along the whole run; min_y = 0. | 1500–2800 |
| 2 | `lair_colossus_broken_plate` | [4.5, 2.2, 2.8] | true | — | 4.5 m half-buried armour plate: huge curved hull plate rising at ~35° from an ash/stone mound (front face toward -Z), jagged fractured top edge with 3 teeth, rivet rows, brass seam band, a torn hinge stub, small rubble at base. | 1800–3200 |
| 3 | `lair_colossus_chime` | [2.8, 3.8, 2.0] | true | `emissive_slot` | 3.8 m cracked bronze bell on frame: sturdy two-post timber/iron frame with crossbeam and braces, big bronze bell (Ø ~1.6 m, patina bands, 3 carved rings, a jagged vertical crack), hanging clapper, muted red `emissive_slot` ember glow inside the crack + small ember at the clapper; linen rag tied to one post. | 2200–3600 |
| 4 | `lair_colossus_shackle` | [2.8, 2.4, 2.0] | true | — | 2.8 m giant shackle: massive iron cuff ring broken open (gap ~0.5 m), hinge knuckle, locking bolt loop, 2 m of heavy chain stub trailing into a stone anchor block, rivets and orange rust-paint mark. | 1500–2800 |

Acceptance: all 4 built; `check_asset.mjs` PASS for the folder; `verify-glb.mjs --profile vcol` PASS;
QC sheet rendered + inspected for each asset; sizes within ±10%; palette sat ≤ 0.62 except glow
accents ≤ 0.76; LOD ratio 35–60%; `emissive_slot` node exists in the bell; floor props `min_y = 0`;
no letters.
