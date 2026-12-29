# Wave 3 · Lane W3-J — `gore_dismember`

Read `WAVE_CONTEXT.md`, `ART_STYLE.md`, `README.md`, this brief, and the one example generator
`/home/main/Documents/open-world/_work/custom_assets/world_slots/build_a1.mjs`.

Output folder: `aether/assets/models/generated/gore_dismember/` (8 assets, new folder). Wave 3.
Generator: `assets/tools/generated-pipeline/generators/gore_dismember/build_wave3_gore.mjs`.
Scratch/QC: `_work/generated_assets/gore_dismember/`.

Family: stylized ragdoll/dismemberment debris props (`tags: ["debris", "ragdoll", "gore"]`). **Toy-like
and non-gruesome** — these are chunky painted-toy pieces with neat capped/banded cut ends, no raw
flesh, no blood sheets, no letters. Capsule-friendly (near-capsule proportions so a simple capsule
collider fits the silhouette). Palette teal-gray `#395463`, aged brass `#B68B46`, linen `#D9C9A8`,
timber `#6B4A32`, moss `#5D744A`, weathered stone `#8A8172`; muted web-red `#D94B3D` / rust-brown
wrap bands only as accents (vertex sat ≤ 0.62). Every asset: `place: "floor"` (lying as a loose
ground prop, `min_y = 0`, centred on X/Z, front -Z), `solid: false`, `wave: 3`, `lane: "W3-J"`. All are
closed solids; LOD1 keeps same node names/silhouette.

| # | name | target size [w,h,d] m | look & must-haves | LOD0 tris |
|---|---|---|---|---|
| 1 | `ragdoll_limb_arm` | [0.75, 0.26, 0.28] | Stylized arm segment lying along X: linen/teal-gray sleeve with 2 brass studs, teal-gray vambrace plate on the forearm half, mitten-like closed hand/fist, capped shoulder end with a brass/rust band ring. | 700–1400 |
| 2 | `ragdoll_limb_leg` | [0.90, 0.32, 0.36] | Stylized leg segment lying along X: thick thigh/calf with linen wrap bands, teal-gray greave plate, brass knee/buckle cap, chunky boot at one end, capped hip end with a banded ring. | 750–1500 |
| 3 | `ragdoll_limb_head` | [0.48, 0.50, 0.50] | Stylized dummy-style head: chunky rounded head-helmet combination (teal-gray dome with brass crest ridge, linen face plate/visor band with a simple eye-slit, ear caps), neck stump closed with a neat brass/leather banded cap; no gore, no letters. | 800–1500 |
| 4 | `ragdoll_stump_cap` | [0.50, 0.24, 0.50] | Loose cap piece: round padded/armoured cap ring (teal-gray plate + brass rim + crossed linen straps and 4 rivets, domed centre), closed solid, sits flat on ground. | 600–1200 |
| 5 | `ragdoll_armor_chunk` | [0.70, 0.55, 0.40] | Broken armor plate shard: chunky chest/shoulder plate fragment with jagged cracked edge, bent brass rim, orange enamel stripe, 2 rivets and a torn strap stub — reads as a flying-off plate, sits upright/flat on ground. | 800–1600 |
| 6 | `ragdoll_helmet_cracked` | [0.55, 0.55, 0.60] | Cracked hero-style helmet: teal-gray dome with a big jagged wedge broken out of one side (thick solid rim), brass crest fin, dark eye-slit visor band, neck ring, scuff marks. | 800–1600 |
| 7 | `ragdoll_trophy_hand` | [0.40, 0.35, 0.45] | Loose armoured gauntlet hand (chunky fist or half-open hand): teal-gray finger plates, brass knuckle studs, wide brass-banded cuff with a linen wrap stub, closed solid. | 600–1300 |
| 8 | `ragdoll_boot_chunk` | [0.35, 0.35, 0.50] | Loose armoured boot lower chunk: teal-gray boot with brass toe cap, thick cracked sole, 2 straps/buckles and a short shin cuff ring (closed, no hole through), scuffed linen patch. | 600–1300 |

Acceptance: all 8 built; `check_asset.mjs` PASS; `verify-glb.mjs --profile vcol` PASS; QC sheet
rendered + inspected per asset; sizes ±10%; palette sat ≤ 0.62; LOD ratio 35–60%; floor props
`min_y = 0`; non-gruesome toy aesthetic (no flesh/blood planes); no letters.
