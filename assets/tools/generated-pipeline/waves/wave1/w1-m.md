# Wave 1 · Lane W1-M — `lair_dino`

Read `WAVE_CONTEXT.md`, `ART_STYLE.md`, `README.md`, this brief, and the one example generator
`/home/main/Documents/open-world/_work/custom_assets/world_slots/build_a1.mjs`.

Output folder: `aether/assets/models/generated/lair_dino/` (3 assets, new folder).
Generator: `assets/tools/generated-pipeline/generators/lair_dino/build_wave1_dino.mjs`.
Scratch/QC: `_work/generated_assets/lair_dino/`.

Family: Dino Tyrant lair (`boss: "DINO_TYRANT"`, `theme: "lair"`). Palette bone/horn linen `#D9C9A8`
(shades), weathered stone `#8A8172`, moss `#5D744A`, timber `#6B4A32`; accent root green `#6FA347`
painted clan marks (sat ≤ 0.62). Prehistoric, big curved bones, claw gouges, earth mounds, woolly
cloth strips. Every asset: `place: "floor"`, `wave: 1`, `lane: "W1-M"`, `tags: ["lair", "dino"]`,
`boss: "DINO_TYRANT"`, `theme: "lair"`. Grounded `min_y = 0`, centred, front -Z. LOD1 keeps same node
names/silhouette.

| # | name | target size [w,h,d] m | solid | look & must-haves | LOD0 tris |
|---|---|---|---|---|---|
| 1 | `lair_dino_ribcage` | [6.0, 3.8, 1.8] | true | 6 m half-buried ribcage arch: 6–7 giant curved ribs springing from two low earth/stone mounds, one rib snapped shorter, a spine ridge beam along the top, knuckle joints at the base, 4 torn cloth strips (linen/timber/root green) tied and hanging from ribs, a half-buried horn at one end. | 2200–3600 |
| 2 | `lair_dino_nest` | [3.0, 1.2, 3.0] | true | 3 m nest: woven branch/grass basin (ring wall ~0.7 m high, overlapping sticks, moss lining), 5 big speckled eggs (0.45–0.6 m, linen + moss speckles), one egg cracked open with shell shards beside it, 2 small feathers, outer twigs and stones. | 1600–3000 |
| 3 | `trophy_dino_tooth` | [0.7, 1.3, 0.6] | false | 1.3 m curved tooth on a timber/stone base: big curved fang (bone/linen, root knob, 2 hairline grooves, root-green painted band) lashed with rope to two timber posts on a stone plinth with brass plaque (tooth pictogram), small claw-like shards at the base. | 1000–2200 |

Acceptance: all 3 built; `check_asset.mjs` PASS for the folder; `verify-glb.mjs --profile vcol` PASS;
QC sheet rendered + inspected for each asset; sizes within ±10%; palette sat ≤ 0.62; LOD ratio 35–60%;
floor props `min_y = 0`; no letters.
