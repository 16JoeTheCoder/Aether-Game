# Wave 2 · Lane W2-A — `race_elf`

Read `WAVE_CONTEXT.md`, `ART_STYLE.md`, `README.md`, this brief, and the one example generator
`/home/main/Documents/open-world/_work/custom_assets/world_slots/build_a1.mjs`.

Output folder: `aether/assets/models/generated/race_elf/` (7 assets, new folder). Wave 2.
Generator: `assets/tools/generated-pipeline/generators/race_elf/build_wave2_elf.mjs`.
Scratch/QC: `_work/generated_assets/race_elf/`.

Family: elf grove dressing (`theme: "elf_grove"`, `tags: ["race", "elf", "elf_grove"]`). Palette linen
`#D9C9A8`, moss `#5D744A`, timber `#6B4A32`, aged brass `#B68B46`, weathered stone `#8A8172`; accent
storm cyan `#6FD3FF` (glow only, sat ≤ 0.75 inside glow node) and pale linen/brass. Graceful curved
boughs, leaf-cut shapes, still chunky and readable at 40 m. Every asset: `place: "floor"`,
`wave: 2`, `lane: "W2-A"`, `theme: "elf_grove"`. Grounded `min_y = 0`, centred, front -Z. Emissive
geometry = child node named exactly `emissive_slot`; LOD1 keeps same node names/silhouette.

| # | name | target size [w,h,d] m | solid | pivots | look & must-haves | LOD0 tris |
|---|---|---|---|---|---|---|
| 1 | `elf_waystone` | [1.1, 2.6, 1.0] | true | `emissive_slot` | 2.6 m standing rune stone: tapered monolith leaning ~3°, carved rune bands (diamonds/chevrons, no letters) with cyan `emissive_slot` glow strips, moss cap/base, brass arch cap, small stacked base stones. | 1400–2600 |
| 2 | `elf_living_arch` | [4.8, 4.0, 1.6] | true | — | 4.8 m passable bough arch: two woven tree-trunk pillars (braided tubes) meeting in a curved bough arch (clear opening ≥ 2.6 m wide, ≥ 3.0 m high), leaf clusters (closed solids), 2 linen ribbons, brass ring clasps, moss. | 2200–3400 |
| 3 | `elf_star_lantern` | [1.2, 2.8, 1.2] | true | `emissive_slot` | 2.8 m post with hanging 5-point star lamp: curved timber post with spiral root base, brass hook arm, hanging chunky star (cyan `emissive_slot` core inside brass frame), leaf ornaments + 2 small dangling charms. | 1400–2600 |
| 4 | `elf_leaf_banner` | [1.3, 3.4, 0.7] | true | — | 3.4 m leaf-cut pole banner: slender curved pole with leaf finial and brass rings, big leaf-shaped cloth banner (moss/linen, brass ring clasp, cyan-enamel star pictogram, scalloped lower edge, tattered corner), pole base stone. | 1200–2300 |
| 5 | `elf_moon_basin` | [2.0, 1.3, 2.0] | true | — | 2 m basin: carved stone birdbath basin on a fluted pedestal, crescent-moon brass/linen inlay on the bowl rim, static teal-gray water disc inside, moss ring at base, 2 curved root/stone ornaments. | 1500–2800 |
| 6 | `elf_seed_rack` | [1.8, 1.8, 0.9] | true | — | 1.8 m seed rack: timber two-tier tilted trays holding 4 pots with big seedlings/leaves, seed bags, brass tag plaques with leaf/seed pictograms, glassless small frame, moss. | 1300–2500 |
| 7 | `elf_standing_shrine` | [1.1, 1.6, 0.9] | true | — | 1.6 m standing shrine: slanted stone tablet with rune carvings (diamond/ring marks), stone bowl on a low pedestal in front with bright leaf/water, moss pads and 3 small flowers, brass candle cup. | 1300–2400 |

Acceptance: all 7 built; `check_asset.mjs` PASS; `verify-glb.mjs --profile vcol` PASS; QC sheet rendered +
inspected per asset; sizes ±10%; palette sat ≤ 0.62 (≤ 0.76 only cyan glow); LOD ratio 35–60%;
`emissive_slot` present where declared; floor props `min_y = 0`; no letters.
