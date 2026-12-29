# Wave 2 · Lane W2-C — `race_human`

Read `WAVE_CONTEXT.md`, `ART_STYLE.md`, `README.md`, this brief, and the one example generator
`/home/main/Documents/open-world/_work/custom_assets/world_slots/build_a1.mjs`.

Output folder: `aether/assets/models/generated/race_human/` (7 assets, new folder). Wave 2.
Generator: `assets/tools/generated-pipeline/generators/race_human/build_wave2_human.mjs`.
Scratch/QC: `_work/generated_assets/race_human/`.

Family: human haven town dressing (`theme: "human_haven"`, `tags: ["race", "human", "human_haven"]`).
Palette timber `#6B4A32`, weathered stone `#8A8172`, aged brass `#B68B46`, linen `#D9C9A8`, teal-gray
`#395463`; accent Petrel orange `#E8782E` sparingly on painted marks/cloth. Warm, sturdy, hand-built
village craft. Signage only as pictograms (bread, fish, apple, mug, star — no letters). Every asset:
`place: "floor"`, `wave: 2`, `lane: "W2-C"`, `theme: "human_haven"`. Grounded `min_y = 0`, centred,
front -Z. LOD1 keeps same node names/silhouette.

| # | name | target size [w,h,d] m | solid | pivots | look & must-haves | LOD0 tris |
|---|---|---|---|---|---|---|
| 1 | `human_bell_frame` | [2.6, 3.6, 1.6] | true | — | 3.6 m timber bell frame: two braced posts + crossbeam (no roof), bronze bell with clapper hanging in brass yoke, knotted pull rope with brass ring, orange-painted band on beam, stone footing blocks. | 1500–2800 |
| 2 | `human_market_sign` | [1.6, 2.6, 0.8] | true | — | 2.6 m freestanding pictogram sign post: timber post with iron base bracket + stone weight, curled iron bracket holding a round/oval wooden sign board (painted orange/linen pictogram: bread/apple shape, raised border), 2 small hanging charms, no letters. | 1000–1900 |
| 3 | `human_ale_rack` | [1.8, 1.8, 1.0] | true | — | 1.8 m ale rack: timber two-post rack with 2 horizontal casks on pegs (hoops, brass taps), lower shelf with 4 chunky mugs and a pitcher, linen cloth draped on one end, rope straps, stone feet. | 1300–2500 |
| 4 | `human_town_noticeboard` | [2.0, 2.2, 0.7] | true | — | 2.2 m roofed noticeboard: two timber posts, shingled little gable roof, plank board with 5 pinned blank notices (linen/cream shades, wax seals, curled corners — no letters, only tiny scribble marks/pictograms), brass pins, base stones. | 1400–2600 |
| 5 | `human_plough` | [2.4, 1.2, 0.9] | true | — | 2.4 m wooden beam plough: long timber frame, iron share + coulter blade, curved handles, rope/harness stub, small wooden depth wheel, worn orange mark, resting horizontal on the ground. | 1000–1900 |
| 6 | `human_well_shrine` | [2.4, 2.8, 2.0] | true | — | 2.8 m roofed well + shrine shelf: round stone well ring (Ø ~1.6 m, dark water disc inside), timber posts with winch roller + rope + bucket, little shingled roof, small brass-clasped niche shelf with offering bowl/lantern stub, moss and flower tufts. | 1800–3200 |
| 7 | `human_gravestone_pair` | [1.4, 1.5, 0.6] | true | — | 1.4 m pair of leaning headstones (one taller rounded, one shorter with a chipped corner), carved pictogram marks (star, tree, shield — no letters), moss patches, small earth/stone mound, brass wreath ring on one. | 1000–1900 |

Acceptance: all 7 built; `check_asset.mjs` PASS; `verify-glb.mjs --profile vcol` PASS; QC sheet rendered +
inspected per asset; sizes ±10%; palette sat ≤ 0.62; LOD ratio 35–60%; floor props `min_y = 0`; no
letters anywhere (pictograms only).
