# Wave 1 · Lane W1-G — `lair_archon`

Read `WAVE_CONTEXT.md`, `ART_STYLE.md`, `README.md`, this brief, and the one example generator
`/home/main/Documents/open-world/_work/custom_assets/world_slots/build_a1.mjs`.

Output folder: `aether/assets/models/generated/lair_archon/` (7 assets, new folder).
Generator: `assets/tools/generated-pipeline/generators/lair_archon/build_wave1_archon.mjs`.
Scratch/QC: `_work/generated_assets/lair_archon/`.

Family: Rift-Archon lair (`boss: "RIFT_ARCHON"`, `theme: "lair"`). Palette weathered stone `#8A8172`,
teal-gray metal `#395463`, aged brass `#B68B46`, linen `#D9C9A8`; accent storm cyan `#6FD3FF`
(glow crystals, rune inlays). Clean geometric rune marks (diamonds/chevrons/rings — no letters), tall
shards, floating-crystal motifs supported by stone. Every asset: `place: "floor"`, `wave: 1`,
`lane: "W1-G"`, `tags: ["lair", "archon"]`. Grounded `min_y = 0`, centred, front -Z. Emissive geometry =
child node named exactly `emissive_slot`; LOD1 keeps same node names/silhouette.

| # | name | target size [w,h,d] m | solid | pivots | look & must-haves | LOD0 tris |
|---|---|---|---|---|---|---|
| 1 | `lair_archon_gate` | [5.0, 4.8, 1.8] | true | `emissive_slot` | 5 m ring gate with grounded step buttresses: two carved stone buttresses (with rune marks + brass caps) carrying a big stone/brass ring (outer Ø ~4.4 m, passable inner opening ≥ 3.0 m wide × 3.2 m high clear), 8 brass rune studs, cyan `emissive_slot` crystal inlays on the ring, cracked lintel block. | 2400–3700 |
| 2 | `lair_archon_pylon` | [1.5, 4.5, 1.5] | true | `emissive_slot` | 4.5 m rune crystal pylon: tapered octagonal stone pillar with brass bands, stepped base, topped by a cluster of 3–4 big faceted cyan crystal shards (`emissive_slot`), rune carvings, small floating shard supported on a brass pin. | 1700–3000 |
| 3 | `lair_archon_mirror_shard` | [1.8, 3.2, 1.2] | true | — | 3.2 m leaning mirror shard: giant faceted slab (pale linen/teal-gray facets, brass edge frame, cracked into 3 facet planes) leaning ~10° from a jagged stone base with 2 support shards, cyan enamel rune mark. No textures; facets via flat faces. | 1500–2800 |
| 4 | `lair_archon_plinth` | [2.2, 0.9, 2.2] | true | `emissive_slot` | Rune dais 2.2 m across: two-step octagonal stone platform (0.25 m + 0.65 m steps) with inlaid brass rune ring and cyan `emissive_slot` glow channel, 4 corner brass studs, one chipped step. | 1600–2800 |
| 5 | `lair_archon_rune_ring` | [4.2, 0.04, 4.2] | false | — | Flat floor ring: outer Ø 4.2 m, band width ~0.55 m, thickness 0.03 m, raised low rune studs (≤ 2 cm high) and inlaid brass/cyan segments, built as a ring of closed segments; min_y = 0; no tall parts. | 1000–2000 |
| 6 | `trophy_archon_halo` | [1.4, 1.4, 0.5] | false | — | 1.4 m broken halo on a stone plinth: cracked brass ring (~1.2 m Ø) missing a 90° arc, cyan crystal inlay on one side, 2 stone support prongs, base plaque with rune pictogram; mounted upright facing -Z. | 1200–2200 |
| 7 | `trophy_archon_mask` | [0.8, 1.1, 0.6] | false | — | 1.1 m cracked mask on a small stone stand: elongated stylised mask (stone/linen pale faces, teal-gray brow), one eye cracked away with brass repair strips, cyan eye inset, rune on forehead, 2 shard horns; facing -Z. | 1100–2000 |

Acceptance: all 7 built; `check_asset.mjs` PASS for the folder; `verify-glb.mjs --profile vcol` PASS;
QC sheet rendered + inspected for each asset; sizes within ±10%; palette sat ≤ 0.62 (≤ 0.76 only on
cyan glow accents); LOD ratio 35–60%; declared `emissive_slot` nodes exist; floor props `min_y = 0`;
`lair_archon_rune_ring` stays within 0.04 m height; gate passable; no letters.
