# Wave 3 · Lane W3-K — `festival_a`

Read `WAVE_CONTEXT.md`, `ART_STYLE.md`, `README.md`, this brief, and the one example generator
`/home/main/Documents/open-world/_work/custom_assets/world_slots/build_a1.mjs`.

Output folder: `aether/assets/models/generated/festival_a/` (4 assets, new folder). Wave 3.
Generator: `assets/tools/generated-pipeline/generators/festival_a/build_wave3_festival_a.mjs`.
Scratch/QC: `_work/generated_assets/festival_a/`.

Family: festival / victory-ceremony props (`theme: "village"`, `tags: ["festival", "village"]`).
Palette web red `#D94B3D`, Petrel orange `#E8782E`, linen `#D9C9A8`, aged brass `#B68B46`, timber
`#6B4A32`, teal-gray `#395463`, moss sparingly. Chunky fairground craft: bunting, rope lacing, brass
corner brackets, painted pictograms (stars, rings, flags, chevrons — **never letters or numbers**).
Every asset: `place: "floor"`, `wave: 3`, `lane: "W3-K"`, `theme: "village"`. Grounded `min_y = 0`,
centred, front -Z. LOD1 keeps same node names/silhouette.

| # | name | target size [w,h,d] m | solid | look & must-haves | LOD0 tris |
|---|---|---|---|---|---|
| 1 | `festival_ring_toss` | [1.4, 2.0, 1.4] | true | 2 m ring-toss post: timber post on a stepped stone/brass base, 5–6 peg arms at staggered heights with painted orange/red target rings on the boards, 3 rope/brass rings hanging on pegs + 2 resting at the base, small pennant on top. | 1300–2400 |
| 2 | `festival_scoreboard` | [1.8, 2.4, 0.6] | true | 2.4 m blank pictogram scoreboard: timber A-frame with a wide plank board, brass corner brackets, rows of peg tracks with sliding wooden bead markers (no digits or letters), star/flag/hand pictograms, chalk tray, bunting swag across the top, front -Z. | 1400–2600 |
| 3 | `festival_strength_bell` | [2.2, 4.5, 1.8] | true | 4.5 m strength-bell tower: two heavy timber uprights + crossbeam on stone feet, big brass bell hanging in a teal-gray yoke, tall lever rail with a sliding weight hammer and guide rail, rope pull, painted orange target-star striking plate, bunting across the top. | 2200–3600 |
| 4 | `festival_cheer_stand` | [4.0, 2.2, 2.2] | true | 4 m two-tier timber cheer stand / bleacher: stepped plank bench rows on two tiers with railing posts and brass caps, side steps/ladder, bunting tied to the rail, small planter/rope, moss at the feet; open steps face -Z. | 1800–3200 |

Acceptance: all 4 built; `check_asset.mjs` PASS; `verify-glb.mjs --profile vcol` PASS; QC sheet
rendered + inspected per asset; sizes ±10%; palette sat ≤ 0.62; LOD ratio 35–60%; floor props
`min_y = 0`; no letters/digits.
