# Aether Super-Waves — Asset Bible & Handoff for the Opus 5.6 Wiring Pass

**Branch:** `nextpass` (do not merge `main`, do not touch the pre-existing untracked files).
**Delivered in this asset session:** Super-Wave 1 (Hero & Boss Identity, 72 assets in 14 folders) and
Super-Wave 2 (Living World & Airfield, 69 assets in 14 folders) — **141 new original procedural GLBs**
(282 GLB files with LOD1), 141 sidecars, generators, index/catalog entries and Godot import. **No game
code was modified.** Stage 3 wiring is deliberately left to the Opus 5.6 session that reads this file
(see §6). Super-Wave 3 is queued only and **not started** (do not run it without Josef's explicit
"go wave 3").

---

## 1. Quick start for the wiring session

1. Read this file, then the two detailed wiring briefs:
   - `assets/tools/generated-pipeline/waves/wave1/WIRING_MAP.md` (hero gear + lair dressing)
   - `assets/tools/generated-pipeline/waves/wave2/WIRING_MAP.md` (dressing pools, airfield, breakables)
   - gate evidence: `waves/wave1/gate_report.md`, `waves/wave2/gate_report.md`.
2. Every asset is reachable as `generated.<folder>.<id>` in `aether/data/asset_catalog.json` and as an
   entry (with `size_m`, `place`, `solid`, `lod0`, `lod1`, sockets/pivots, `theme`, `tags`,
   `aether_use`) in `aether/data/generated_assets.json`. Load with
   `Identity.model(path, size, Color.WHITE)` or `AssetResolver.get_path_for_role("generated.<folder>.<id>")`.
   Never compile-time `preload()` a generated scene; a missing file must never crash.
3. Do the Wave 1 wiring first, commit separately from assets, push `nextpass`; then the Wave 2 wiring,
   commit separately, push. Gates after each wiring commit are in the WIRING_MAP files.
4. Never hand-edit `generated_assets.json` / the `generated` section of `asset_catalog.json` for new
   generated assets — keep using `node assets/tools/generated-pipeline/build-waves-index.mjs` (it
   preserves all existing entries and `aether_use`).

---

## 2. Art direction — Bright Saturday-Morning Super-Earth (full text in `ART_STYLE.md`)

- **Tone:** loud, heroic, comedic, chunky, readable at speed; Aether's tone (not calm analog Open World).
- **Tokens:** timber `#6B4A32`, weathered stone `#8A8172`, teal-gray metal `#395463`, aged brass
  `#B68B46`, linen `#D9C9A8`, moss `#5D744A`. Accents: Petrel orange `#E8782E`, storm cyan `#6FD3FF`,
  web red `#D94B3D`, ring teal `#47C9B8`, root green `#6FA347`, hex magenta `#D94AA8`.
- **Limits:** vertex colour only, zero textures; saturation ≤ 0.62 for world props, ≤ 0.75 for
  hero/boss glow-family accents; no channel below `0x21`; no near-white; no neon; ≤ 3 value zones +
  one accent per asset. Roughness 0.68–0.85 / specular ≤ 0.25 are applied at runtime by
  `ArtStyle.dress` (world) or `SurfaceKit` (hero/boss).
- **Shapes:** chunky primary mass, one readable secondary feature at 40 m, deliberate 2–5° asymmetry,
  overlapping joins, closed solids, 10–20% oversized world props, pictograms/runes only (never letters).
- **Scale/origin:** real-world metres; grounded floor props `min_y = 0`, centred, front `-Z`; wall
  pieces back at `z = 0` facing `+Z`; wearables origin at the socket/grip point, front `-Z`, with
  `attach_bone` (65-joint UAL name) + `attach_offset_m` in the sidecar; hanging pieces hang toward `-Y`.
- **Budgets:** world props LOD0 800–3,000 tris (big centrepieces up to 3,800, `check_asset` hard range
  600–3800); hero/boss attachments 500–1,800 (`check_asset` hard range 450–1850). Authored LOD1 is
  35–60% of LOD0 with the same node names and silhouette (`check_asset` enforces 34–61%).
- **Do not make:** modern/analog items, generic clutter (except the breakable pairs), new animals,
  building shells, interiors, alpha planes or text.

---

## 3. Pipeline, folders, sidecar schema

- **Pipeline copy:** `assets/tools/generated-pipeline/` (`lib/*.mjs`, `lod.mjs`, `verify-glb.mjs`,
  `check_asset.mjs`, `godot-import.mjs`, `build-waves-index.mjs`, `qc_run.sh`, `smoke-test.mjs`,
  `extract-rig.mjs`, `anim.mjs`, `rig-ref/rig-manifest.json`, `README.md`, `WAVE_CONTEXT.md`, `waves/`).
  Runtime QC scenes live in `aether/tools/generated_qc/qc_turntable.*` and `qc_anim.*`.
- **Asset layout:** `aether/assets/models/generated/<folder>/<name>/<name>_lod0.glb`,
  `<name>_lod1.glb`, `<name>.json`.
- **Generators (tracked, deterministic):** `assets/tools/generated-pipeline/generators/<folder>/build_*.mjs`
  (one per lane; rebuild all raw GLBs + sidecars + packs GLBs through `lod.mjs -noq -kn -km -si 1.0`).
- **Scratch (untracked, git-ignored):** `_work/generated_assets/<folder>/` (raw GLBs, QC PNGs, logs,
  gate scratch). QC sheets for both waves: `_work/generated_assets/<folder>/<name>_qc.png` (2×2
  front/3-4/side/back at 1280×960).
- **Commands:**
  ```bash
  node assets/tools/generated-pipeline/check_asset.mjs aether/assets/models/generated/<folder>
  node assets/tools/generated-pipeline/verify-glb.mjs aether/assets/models/generated/<folder> --profile vcol
  node assets/tools/generated-pipeline/build-waves-index.mjs      # regenerates index + inserts new folders in catalog
  node assets/tools/asset-pipeline/check-catalog.mjs
  node assets/tools/generated-pipeline/godot-import.mjs --parse   # locked import + parse sweep (lead only)
  ```
- **Sidecar fields (new waves additionally to the core):**
  `aether_use` (sentence), `wave` (1|2), `lane` (`W1-A`…`W2-N`), `tags`, optional `theme` (`elf_grove`,
  `orc_hold`, `human_haven`, `mining_camp`, `village`, `airfield`, `wild`), `boss` (kit `boss_id`),
  `socket_role`, `attach_bone` + `attach_offset_m` (for `place: "wearable"`), `break_pair` (partner id
  in `breakables_pairs`), and boolean `emissive_slot` / `spin_pivot` / `sway_pivot` only when the LOD0
  + LOD1 root has a node named exactly that.
- **`place`:** `floor` (land dressing-eligible when the folder is in `Dressing.OUTDOOR_FOLDERS` and
  `place == "floor"`), `wall`, `ceiling`, `table_top`, `wearable` (hero gear — never land dressing).
- **Strict `check_asset.mjs` rules for new wave assets (`wave` present):** both GLBs pass the
  `--profile vcol` contract; sidecar tris match the GLBs; LOD1 34–61%; declared pivot nodes exist;
  `attach_bone` is a real 65-joint UAL bone (`assets/rig-ref/rig-manifest.json`); `break_pair` sibling
  exists; LOD0 tri budget; palette saturation/dark/white limits; floor props world `min_y` within
  0.03 m of 0; `size_m` matches GLB bounds within max(5 cm, 10%).

---

## 4. Wave 1 — Hero & Boss Identity (72 assets, 14 folders)

New folders: `hero_ringwright`, `hero_rootcaller`, `hero_hexhand`, `hero_wearables`,
`hero_cores_plates` (hero/shared wearables + boss break plates), `lair_hive`, `lair_archon`,
`lair_colossus`, `colossus_plates`, `lair_chieftain`, `lair_imp`, `lair_aegis`, `lair_dino`,
`lair_mech`. All hero gear is `place: "wearable"`; all lair/trophy/boss-plate pieces are
`place: "floor"` and tagged with `theme: "lair"` + `boss: <HIVE_LORD|RIFT_ARCHON|ASHEN_COLOSSUS|
SIEGE_CHIEFTAIN|IMP_SWARM_CAPTAIN|AEGIS_TITAN|DINO_TYRANT|MECH_OVERLORD>` (boss plates in
`hero_cores_plates` are `boss_gear` without a boss tag; `colossus_plates` carries
`boss: ASHEN_COLOSSUS`).
Bone-name note: UAL's lower-leg bones are `calf_l` / `calf_r` (not `lowerleg_*`); the greaves use them.



#### Wave 1 catalogue

#### `hero_ringwright` — W1-A (7 assets)

| Asset | Size w×h×d (m) | Place / solid | LOD0 / LOD1 (ratio) | Socket / pivots | Use in Aether |
|---|---|---|---|---|---|
| `ringwright_chakram` | 0.48×0.52×0.1 | wearable / no-col | 1172 / 512 (44%) | bone `hand_r` off `0,0.08,-0.02`; role `chakram` | Ringwright's thrown crescent chakram blade held in the right hand. |
| `ringwright_chakram_large` | 0.87×0.92×0.14 | wearable / no-col | 1640 / 708 (43%) | bone `hand_r` off `0,0.08,-0.02`; role `chakram_large`; emissive_slot | Ringwright's two-handed great crescent blade with a glowing ring-teal inlay arc. |
| `ringwright_chest_sun` | 0.38×0.38×0.1 | wearable / no-col | 860 / 416 (48%) | bone `spine_03` off `0,0.06,-0.16`; role `chest_sun`; emissive_slot | Ringwright sun-disc chest emblem with brass octagonal bezel, alternating rays and a glowing teal gem core. |
| `ringwright_halo` | 0.89×0.89×0.16 | wearable / no-col | 1496 / 616 (41%) | bone `spine_03` off `0,0.12,0.2`; role `halo`; emissive_slot; spin_pivot | Ringwright back-mounted orbiting halo frame with a spinning ring assembly and glowing inner band. |
| `ringwright_pauldron_l` | 0.43×0.32×0.39 | wearable / no-col | 1396 / 508 (36%) | bone `upperarm_l` off `0,0.06,0`; role `pauldron_l` | Ringwright left shoulder pauldron with three layered plates, linen under-pad, brass crest and teal enamel stripes. |
| `ringwright_wrist_ring_l` | 0.2×0.09×0.2 | wearable / no-col | 516 / 196 (38%) | bone `lowerarm_l` off `0.06,0.18,0`; role `wrist_ring_l` | Ringwright left wrist hoop with a brass clasp block and teal enamel notches. |
| `ringwright_wrist_ring_r` | 0.21×0.09×0.21 | wearable / no-col | 552 / 208 (38%) | bone `lowerarm_r` off `-0.06,0.18,0`; role `wrist_ring_r` | Ringwright right wrist hoop with a brass plate clasp and petrel-orange enamel dot. |

#### `hero_rootcaller` — W1-B (7 assets)

| Asset | Size w×h×d (m) | Place / solid | LOD0 / LOD1 (ratio) | Socket / pivots | Use in Aether |
|---|---|---|---|---|---|
| `rootcaller_back_roots` | 0.72×0.69×0.28 | wearable / no-col | 918 / 512 (56%) | bone `spine_03` off `0,0.1,0.2`; role `back_roots` | Rootcaller bark backplate sprouting six thick curling roots, moss pads and small leaf sprouts. |
| `rootcaller_gauntlet_l` | 0.31×0.36×0.31 | wearable / no-col | 1210 / 600 (50%) | bone `hand_l` off `0,0.06,-0.02`; role `gauntlet_l`; emissive_slot | Rootcaller's left fist gauntlet of layered bark plates, a weathered stone knuckle slab and a glowing root-green seam. |
| `rootcaller_gauntlet_r` | 0.31×0.36×0.32 | wearable / no-col | 1186 / 600 (51%) | bone `hand_r` off `0,0.06,-0.02`; role `gauntlet_r`; emissive_slot | Rootcaller's right fist gauntlet with stacked stone plates, a thick vine wrap and a vertical root-green glow seam. |
| `rootcaller_root_pauldron` | 0.55×0.52×0.42 | wearable / no-col | 930 / 404 (43%) | bone `upperarm_r` off `0,0.06,0`; role `pauldron_r` | Rootcaller right shoulder pauldron: a root cage wrapped around a stone core with two carved antler prongs and a curling tendril. |
| `rootcaller_seed_pod_belt` | 0.5×0.23×0.48 | wearable / no-col | 1582 / 668 (42%) | bone `pelvis` off `0,0,0`; role `belt`; emissive_slot | Woven root belt with three hanging seed pods, one split open around a glowing root-green seed, and a brass-bossed stone buckle disc. |
| `rootcaller_stone_bracer` | 0.23×0.29×0.24 | wearable / no-col | 764 / 384 (50%) | bone `lowerarm_l` off `0.06,0.16,0`; role `bracer_l` | Rootcaller left forearm bracer: a chipped mossy stone slab bound by vine straps and two aged brass studs. |
| `rootcaller_thorn_crown` | 0.29×0.2×0.27 | wearable / no-col | 890 / 436 (49%) | bone `Head` off `0,0.1,0`; role `crown` | Twisted thorn-branch crown with rising antler thorns, linen leaf ties, a moss tuft and one broken thorn. |

#### `hero_hexhand` — W1-C (7 assets)

| Asset | Size w×h×d (m) | Place / solid | LOD0 / LOD1 (ratio) | Socket / pivots | Use in Aether |
|---|---|---|---|---|---|
| `hexhand_arcane_orb` | 0.17×0.21×0.17 | wearable / no-col | 824 / 412 (50%) | bone `hand_l` off `0.05,0.1,-0.08`; role `arcane_orb`; emissive_slot | Six-ribbed brass cage orb with a faceted magenta core held as Hexhand's arcane focus. |
| `hexhand_card` | 0.16×0.22×0.03 | wearable / no-col | 556 / 212 (38%) | bone `hand_r` off `0,0.06,-0.02`; role `card` | Single thick duelist card with brass rim, linen rune face and magenta hex back held in Hexhand's right hand. |
| `hexhand_card_fan` | 0.57×0.43×0.07 | wearable / no-col | 1304 / 620 (48%) | bone `hand_l` off `0,0.06,-0.03`; role `card_fan` | Five chunky hex-cards fanned from a brass grip hub in Hexhand's left hand. |
| `hexhand_card_holster` | 0.43×0.25×0.29 | wearable / no-col | 1356 / 600 (44%) | bone `pelvis` off `0,0,0`; role `card_holster` | Hexhand's hip belt and card holster holding his trio of duelist cards. |
| `hexhand_collar` | 0.39×0.27×0.34 | wearable / no-col | 864 / 368 (43%) | bone `neck_01` off `0,0.02,0`; role `collar` | High flared duelist collar with brass trim and magenta lining worn around Hexhand's neck. |
| `hexhand_half_cape` | 0.64×0.83×0.21 | wearable / no-col | 1212 / 476 (39%) | bone `spine_03` off `0,0.1,0.18`; role `cape` | Asymmetric hex-clasped half cape with three tattered points and magenta lining worn on Hexhand's back. |
| `hexhand_staff_head` | 0.35×0.39×0.13 | wearable / no-col | 824 / 386 (47%) | bone `hand_r` off `0,0.08,-0.02`; role `staff_head`; emissive_slot | Brass crescent staff head with a caged magenta eye orb socketed as Hexhand's casting focus. |

#### `hero_wearables` — W1-D (5 assets)

| Asset | Size w×h×d (m) | Place / solid | LOD0 / LOD1 (ratio) | Socket / pivots | Use in Aether |
|---|---|---|---|---|---|
| `hero_cape_short` | 0.71×0.88×0.22 | wearable / no-col | 1372 / 564 (41%) | bone `spine_03` off `0,0.1,0.18`; role `cape` | Short heavy teal-gray cape with a brass-disc clasp bar, four vertical folds, an orange trim stripe and a torn uneven hem. |
| `hero_rocket_pack` | 0.55×0.54×0.3 | wearable / no-col | 1528 / 768 (50%) | bone `spine_03` off `0,0.1,0.22`; role `rocket_pack`; emissive_slot | Twin-thruster backpack with teal-gray housing, brass bands, fat thruster pods, flared nozzles, linen heat-blanket patch, carry handle and wing-stub fins. |
| `hero_shoulder_plate_l` | 0.45×0.3×0.44 | wearable / no-col | 804 / 312 (39%) | bone `upperarm_l` off `0,0.06,0`; role `shoulder_plate_l` | Left shoulder pauldron of overlapping teal-gray plates with brass trim, linen pad edge, rivets, orange chevron patch and a chipped outer corner. |
| `hero_shoulder_plate_r` | 0.45×0.32×0.45 | wearable / no-col | 872 / 328 (38%) | bone `upperarm_r` off `0,0.06,0`; role `shoulder_plate_r` | Right shoulder pauldron with an asymmetric two-plate split, outer cap, brass trim, linen pad edge and orange painted stripe. |
| `hero_utility_belt` | 0.53×0.19×0.46 | wearable / no-col | 1488 / 588 (40%) | bone `pelvis` off `0,0,0`; role `utility_belt` | Waist utility belt with thick linen band, brass hex buckle, three flap pouches, a tool loop and a coiled rope on the hip. |

#### `hero_cores_plates` — W1-E (7 assets)

| Asset | Size w×h×d (m) | Place / solid | LOD0 / LOD1 (ratio) | Socket / pivots | Use in Aether |
|---|---|---|---|---|---|
| `boss_break_plate_a` | 0.74×0.47×0.6 | floor / no-col | 788 / 428 (54%) | — | Neutral boss break plate chunk: a 0.7 m jagged curved teal-gray hull fragment with raw fracture faces, brass seam, snapped bolts and an orange chevron mark. |
| `boss_break_plate_b` | 1×0.71×0.87 | floor / no-col | 972 / 372 (38%) | — | Neutral boss break plate chunk: a 1.0 m layered armour slab with a bent teal ridge, brass rivet row, broken edge notches and an orange painted stripe. |
| `boss_break_plate_c` | 1.39×0.89×1.19 | floor / no-col | 1232 / 528 (43%) | — | Neutral boss break plate chunk: a 1.4 m thick curved hull fragment with an inner rib strut, bolted brass seam, big fracture face, orange cog mark and base rubble. |
| `hero_boot_greave_l` | 0.23×0.42×0.27 | wearable / no-col | 856 / 336 (39%) | bone `calf_l` off `0,0.14,0.02`; role `greave_l` | Left shin greave: chunky teal-gray shell wrapping the shin front and sides, aged brass knee cap, linen strap bands with buckles and an orange toe stripe. |
| `hero_boot_greave_r` | 0.24×0.42×0.27 | wearable / no-col | 1040 / 428 (41%) | bone `calf_r` off `0,0.14,0.02`; role `greave_r` | Right shin greave: mirrored teal-gray shell with brass knee cap, three thinner linen straps with buckles and an orange toe stripe. |
| `hero_mark_core_large` | 0.26×0.23×0.08 | wearable / no-col | 840 / 300 (36%) | bone `spine_03` off `0,0.06,-0.16`; role `core_large`; emissive_slot | Large shared hero chest core: chunky six-tooth brass gear bezel with six bolts, teal-gray backing ring, side vanes and a big faceted Petrel-orange gem. |
| `hero_mark_core_small` | 0.13×0.15×0.06 | wearable / no-col | 492 / 176 (36%) | bone `spine_03` off `0,0.06,-0.15`; role `core_small`; emissive_slot | Small shared hero chest core: aged brass octagon bezel with three mounting tabs and a raised faceted storm-cyan gem. |

#### `lair_hive` — W1-F (7 assets)

theme `lair`, boss `HIVE_LORD`

| Asset | Size w×h×d (m) | Place / solid | LOD0 / LOD1 (ratio) | Socket / pivots | Use in Aether |
|---|---|---|---|---|---|
| `lair_hive_defender_throne` | 2.63×2.82×2.04 | floor / solid | 2086 / 822 (39%) | — | Hive defender's empty chitin throne with horned backrest and torn claw pictogram banner. |
| `lair_hive_gate` | 5.28×4.61×1.7 | floor / solid | 2958 / 1154 (39%) | emissive_slot | Passable chitin arch with glowing amber sacs framing the entrance to the Hive Lord lair. |
| `lair_hive_pillar` | 1.4×5.01×1.38 | floor / solid | 2118 / 962 (45%) | — | Five-metre twisted chitin pillar with a flared root base and broken hollow crown. |
| `lair_hive_pod_cluster` | 2.22×2.36×2.37 | floor / solid | 2168 / 822 (38%) | emissive_slot | Cluster of amber hive pods on spreading roots, one split open with glowing core. |
| `lair_hive_ribcage_arch` | 4.3×3.81×1.58 | floor / solid | 2416 / 980 (41%) | — | Ribcage arch of seven curved chitin ribs meeting a spine beam with dangling resin strands. |
| `lair_hive_sac` | 1.47×1.77×1.37 | floor / solid | 1536 / 618 (40%) | emissive_slot | Tripod-root pedestal holding a sagging egg sac veined with amber glow. |
| `trophy_hive_heart` | 1.06×1.21×0.93 | floor / no-col | 1680 / 656 (39%) | emissive_slot | Hive Heart trophy: a glowing amber-magenta heart cradled in chitin ribs on a stone plinth. |

#### `lair_archon` — W1-G (7 assets)

theme `lair`, boss `RIFT_ARCHON`

| Asset | Size w×h×d (m) | Place / solid | LOD0 / LOD1 (ratio) | Socket / pivots | Use in Aether |
|---|---|---|---|---|---|
| `lair_archon_gate` | 5.08×4.79×1.86 | floor / solid | 2732 / 1352 (49%) | emissive_slot | Rift-Archon lair ring gate: a carved stone-and-brass arch on stepped buttresses with cyan crystal inlays, framing the boss arena entrance. |
| `lair_archon_mirror_shard` | 1.87×3.17×1.23 | floor / solid | 1700 / 848 (50%) | — | Rift-Archon leaning mirror shard: a cracked three-facet pale slab in a brass frame rising from a jagged stone base with support shards. |
| `lair_archon_plinth` | 2.23×0.94×2.23 | floor / solid | 1908 / 996 (52%) | emissive_slot | Rift-Archon rune dais: a two-step octagonal stone plinth inlaid with a brass rune ring and a glowing cyan channel around a centre medallion. |
| `lair_archon_pylon` | 1.5×4.48×1.5 | floor / solid | 2152 / 840 (39%) | emissive_slot | Rift-Archon rune crystal pylon: a tapered octagonal stone pillar banded in brass and crowned with faceted storm-cyan crystal shards. |
| `lair_archon_rune_ring` | 4.2×0.04×4.2 | floor / no-col | 1696 / 880 (52%) | — | Rift-Archon floor rune ring: a flat 4.2 m segmented stone circle with brass and cyan inlay arcs and low geometric rune studs. |
| `trophy_archon_halo` | 1.34×1.4×0.51 | floor / no-col | 1504 / 656 (44%) | — | Rift-Archon trophy halo: a broken brass ring missing a ninety-degree arc, set with cyan crystal inlays on a stone plinth with prongs and a rune plaque. |
| `trophy_archon_mask` | 0.77×1.12×0.6 | floor / no-col | 1320 / 600 (45%) | — | Rift-Archon trophy mask: an elongated cracked stone mask on a small stand, one eye broken away and repaired with brass strips, one cyan eye and a forehead rune. |

#### `lair_colossus` — W1-H (4 assets)

theme `lair`, boss `ASHEN_COLOSSUS`

| Asset | Size w×h×d (m) | Place / solid | LOD0 / LOD1 (ratio) | Socket / pivots | Use in Aether |
|---|---|---|---|---|---|
| `lair_colossus_broken_plate` | 4.47×2.35×2.59 | floor / solid | 1932 / 1024 (53%) | — | Half-buried curved Ashen Colossus hull plate rising from an ash mound with three fractured teeth, brass seam band and torn hinge stub. |
| `lair_colossus_chain` | 6.62×0.72×1.76 | floor / solid | 1848 / 984 (53%) | — | Broken seven-metre colossus chain lying in an S-curve between a snapped staple block and shackle eye for Ashen Colossus lair dressing. |
| `lair_colossus_chime` | 2.77×3.81×1.92 | floor / solid | 2952 / 1676 (57%) | emissive_slot | Cracked bronze lair bell hanging in a timber and iron frame with ember glow in its fracture and clapper and a linen rag tied to one post. |
| `lair_colossus_shackle` | 2.96×2.3×2.03 | floor / solid | 2136 / 1200 (56%) | — | Giant broken colossus shackle cuff with hinge knuckle, locking bolt loop, chain stub and stone anchor block for the Ashen Colossus lair. |

#### `colossus_plates` — W1-I (4 assets)

theme `lair`, boss `ASHEN_COLOSSUS`

| Asset | Size w×h×d (m) | Place / solid | LOD0 / LOD1 (ratio) | Socket / pivots | Use in Aether |
|---|---|---|---|---|---|
| `boss_armor_plate_a` | 2.2×1.8×0.9 | floor / no-col | 1142 / 616 (54%) | — | Shed Ashen Colossus shoulder-chest plate leaning on its broken lower edge as lair cover. |
| `boss_armor_plate_b` | 1.6×1.3×0.8 | floor / no-col | 1074 / 560 (52%) | — | Shed Ashen Colossus mid armour plate propped on its fracture edge with a bent corner. |
| `boss_armor_plate_c` | 2.7×2.2×1 | floor / no-col | 1658 / 848 (51%) | — | Shed Ashen Colossus crown-back plate standing as a tall riveted lair slab. |
| `trophy_colossus_core` | 1.2×1.6×1 | floor / no-col | 1678 / 772 (46%) | emissive_slot | Trophy of the Ashen Colossus ember core: a glowing crystal caged in broken iron ribs on a stone plinth. |

#### `lair_chieftain` — W1-J (5 assets)

theme `lair`, boss `SIEGE_CHIEFTAIN`

| Asset | Size w×h×d (m) | Place / solid | LOD0 / LOD1 (ratio) | Socket / pivots | Use in Aether |
|---|---|---|---|---|---|
| `lair_raid_totem` | 1.73×4.6×1.49 | floor / solid | 2660 / 992 (37%) | — | Siege Chieftain raid camp: tusked carved totem pole with crown spikes and pictograms. |
| `lair_raid_war_drum` | 1.57×1.55×1.39 | floor / solid | 2200 / 852 (39%) | — | Siege Chieftain raid camp: tilted hide war drum on a lashed X-frame stand with beaters. |
| `lair_raid_war_tent` | 5.33×3.81×4.79 | floor / solid | 3364 / 1416 (42%) | — | Siege Chieftain raid camp: open-front hide war tent with tusks and war-paint zigzag. |
| `lair_raid_weapon_rack` | 2.28×2.21×0.84 | floor / solid | 2362 / 1268 (54%) | — | Siege Chieftain raid camp: A-frame weapon rack with spears, cleavers and a round shield. |
| `trophy_chieftain_horn` | 1.05×1.17×0.63 | floor / no-col | 1314 / 538 (41%) | — | War trophy: curved war horn with brass bands mounted on a cradled stone plinth. |

#### `lair_imp` — W1-K (3 assets)

theme `lair`, boss `IMP_SWARM_CAPTAIN`

| Asset | Size w×h×d (m) | Place / solid | LOD0 / LOD1 (ratio) | Socket / pivots | Use in Aether |
|---|---|---|---|---|---|
| `lair_imp_cage_pile` | 2.52×2.72×2.13 | floor / solid | 2014 / 1120 (56%) | — | Crooked stack of mismatched scrap-iron cages on a timber base: the Imp Swarm Captain locks up captives and broken toys here, with one door hanging open, a tipped cage, a plank ramp and a red paint handprint. |
| `lair_imp_standard` | 1.64×3.21×0.64 | floor / solid | 1480 / 756 (51%) | — | Crooked timber banner standard for the Imp Swarm Captain lair: a leaning pole on a stone wedge base carrying a tattered scrap-hide imp-face banner, a bent crossbar and three mismatched brass bells. |
| `trophy_imp_crown` | 0.92×0.87×0.79 | floor / no-col | 1416 / 770 (54%) | — | The Imp Swarm Captain loot trophy: a dented oversized 3-point brass crown with a bent point, red felt band and patch plate, tilted on a riveted scrap chest with rope handle, latch and spilling coins. |

#### `lair_aegis` — W1-L (3 assets)

theme `lair`, boss `AEGIS_TITAN`

| Asset | Size w×h×d (m) | Place / solid | LOD0 / LOD1 (ratio) | Socket / pivots | Use in Aether |
|---|---|---|---|---|---|
| `lair_aegis_shield_rack` | 2.6×2.4×1.07 | floor / solid | 3128 / 1258 (40%) | — | Chained timber and iron rack holding three Aegis tower shields for the lair armory. |
| `lair_aegis_statue` | 1.94×3.8×1.65 | floor / solid | 3488 / 1448 (42%) | — | Weathered bronze guardian statue of the Aegis Titan lair, shield planted before it and spear in hand. |
| `trophy_aegis_shield` | 1.24×1.6×0.57 | floor / no-col | 1964 / 732 (37%) | — | Captured Aegis Titan shield displayed on a stone plinth, bolt-riddled and missing a chunk. |

#### `lair_dino` — W1-M (3 assets)

theme `lair`, boss `DINO_TYRANT`

| Asset | Size w×h×d (m) | Place / solid | LOD0 / LOD1 (ratio) | Socket / pivots | Use in Aether |
|---|---|---|---|---|---|
| `lair_dino_nest` | 3.13×1.17×3.08 | floor / solid | 2864 / 1302 (45%) | — | Woven branch nest basin with five speckled dinosaur eggs, one cracked open. |
| `lair_dino_ribcage` | 5.92×3.79×1.79 | floor / solid | 3206 / 1430 (45%) | — | Half-buried six-metre dinosaur ribcage arch that marks the Dino Tyrant lair entrance. |
| `trophy_dino_tooth` | 0.72×1.29×0.61 | floor / no-col | 1276 / 564 (44%) | — | Curved dinosaur fang trophy lashed with rope to two timber posts on a stone plinth. |

#### `lair_mech` — W1-N (3 assets)

theme `lair`, boss `MECH_OVERLORD`

| Asset | Size w×h×d (m) | Place / solid | LOD0 / LOD1 (ratio) | Socket / pivots | Use in Aether |
|---|---|---|---|---|---|
| `lair_mech_cable_stack` | 2.53×2.19×1.91 | floor / solid | 2824 / 1316 (47%) | emissive_slot | A giant cable spool stack for the Mech Overlord lair, with live frayed spark cable and coiled floor cables. |
| `lair_mech_engine_block` | 3.2×2.81×2.02 | floor / solid | 3168 / 1396 (44%) | — | A ruined chunky V-engine block with exhaust stacks, belt wheel and cracked open gear panel for the Mech Overlord lair. |
| `trophy_mech_core` | 1.03×1.44×0.93 | floor / no-col | 2116 / 1000 (47%) | emissive_slot | A Mech Overlord trophy: a glowing faceted red core caged in broken iron on a brass-plaque stone plinth. |



---

## 5. Wave 2 — Living World & Airfield (69 assets, 14 folders)

New folders: `race_elf` (theme `elf_grove`), `race_orc` (`orc_hold`), `race_human` (`human_haven`),
`race_dwarf` (`mining_camp`), `village_life_a` / `village_life_b` (`village`), `airfield_a` /
`airfield_b` (`airfield`), `plane_kit_a` / `plane_kit_b` (`airfield`), `super_nature_a` /
`super_nature_b` (`wild`), `breakables_pairs` (`village`, 4 intact/broken pairs with `break_pair`
links both ways), `slapstick_toys` (`village`). All are `place: "floor"`. `airfield_*` and
`plane_kit_*` are tagged `airfield`; `plane_kit_*` are dwarf-built patched panels with no glass or
alpha cards. All assets have LOD1. Wave 2 sidecars carry `theme` + `tags` for the later pool wiring.



#### Wave 2 catalogue

#### `race_elf` — W2-A (7 assets)

theme `elf_grove`

| Asset | Size w×h×d (m) | Place / solid | LOD0 / LOD1 (ratio) | Socket / pivots | Use in Aether |
|---|---|---|---|---|---|
| `elf_leaf_banner` | 1.3×3.37×0.69 | floor / solid | 1476 / 540 (37%) | — | Tall leaf-cut cloth banner marking an elf grove hall or gathering place. |
| `elf_living_arch` | 4.94×4.14×1.5 | floor / solid | 3284 / 1220 (37%) | — | Passable living-bough elf arch framing grove entrances and sanctuaries. |
| `elf_moon_basin` | 2×1.37×1.98 | floor / solid | 2184 / 768 (35%) | — | Carved stone birdbath basin with a crescent-moon rim inlay and still teal water. |
| `elf_seed_rack` | 1.82×1.93×0.96 | floor / solid | 2138 / 1040 (49%) | — | Two-tier elf timber seed rack holding pots of seedlings, seed bags and leaf tag plaques. |
| `elf_standing_shrine` | 1.12×1.5×0.91 | floor / solid | 2044 / 964 (47%) | — | Small slanted rune-tablet elf shrine with a stone bowl and flowers for grove offerings. |
| `elf_star_lantern` | 1.15×2.86×1.21 | floor / solid | 1872 / 820 (44%) | emissive_slot | Curved elf post lantern with a hanging cyan star lamp lighting grove paths at dusk. |
| `elf_waystone` | 1.06×2.61×0.92 | floor / solid | 1490 / 554 (37%) | emissive_slot | Elf grove waystone monolith with glowing cyan rune strips marking paths through the wood. |

#### `race_orc` — W2-B (7 assets)

theme `orc_hold`

| Asset | Size w×h×d (m) | Place / solid | LOD0 / LOD1 (ratio) | Socket / pivots | Use in Aether |
|---|---|---|---|---|---|
| `orc_champion_post` | 1.46×2.78×1.16 | floor / solid | 2268 / 992 (44%) | — | Carved fanged champion post with hanging chains marking an orc duelling ground. |
| `orc_forge_anvil` | 1.62×1.59×1.28 | floor / solid | 2466 / 884 (36%) | emissive_slot | Orc field forge with an iron anvil, glowing ember bed, hand bellows and hanging tools. |
| `orc_hide_rack` | 2.25×2.13×0.98 | floor / solid | 1652 / 640 (39%) | — | Rough timber A-frame rack stretching three orc hides with a hanging scraping tool. |
| `orc_spiked_fence` | 3.14×1.74×0.89 | floor / solid | 2000 / 736 (37%) | — | Lashed spiked-log palisade section with red paint bands guarding orc hold borders. |
| `orc_totem` | 1.82×4.93×1.71 | floor / solid | 2636 / 976 (37%) | — | Five-metre tusked orc war totem marking the heart of an orc hold camp. |
| `orc_war_banner` | 1.56×3.95×0.78 | floor / solid | 1788 / 732 (41%) | — | Torn hide war banner with a red fist pictogram raised over orc camps and warbands. |
| `orc_weapon_pile` | 1.71×1.54×1.64 | floor / solid | 2598 / 1092 (42%) | — | Heap of round shields, spears, cleavers and a battered helm piled on a hide mat. |

#### `race_human` — W2-C (7 assets)

theme `human_haven`

| Asset | Size w×h×d (m) | Place / solid | LOD0 / LOD1 (ratio) | Socket / pivots | Use in Aether |
|---|---|---|---|---|---|
| `human_ale_rack` | 1.91×1.83×1.09 | floor / solid | 2410 / 1236 (51%) | — | A timber two-post ale rack holding two hooped casks, a tray of mugs and a pitcher, with a draped linen cloth. |
| `human_bell_frame` | 2.6×3.56×1.56 | floor / solid | 1296 / 580 (45%) | — | A stout timber bell frame with a bronze bell, clapper and knotted pull rope for the human haven square. |
| `human_gravestone_pair` | 1.46×1.51×0.66 | floor / solid | 1008 / 456 (45%) | — | A pair of leaning human headstones with star, tree and shield pictograms, moss and a brass wreath ring. |
| `human_market_sign` | 1.63×2.63×0.78 | floor / solid | 1084 / 488 (45%) | — | A freestanding timber market sign post with a curled iron bracket and a painted apple pictogram board (no letters). |
| `human_plough` | 2.36×1.17×0.95 | floor / solid | 1082 / 464 (43%) | — | A resting wooden beam plough with iron share, coulter, curved handles, rope hitch stub and a small depth wheel. |
| `human_town_noticeboard` | 2.04×2.13×0.7 | floor / solid | 1152 / 552 (48%) | — | A roofed timber town noticeboard with pinned blank notices, wax seals and pictogram marks (no letters). |
| `human_well_shrine` | 2.41×2.8×1.92 | floor / solid | 2364 / 1208 (51%) | — | A roofed round stone well with winch roller, rope and bucket plus a small brass-clasped shrine shelf. |

#### `race_dwarf` — W2-D (6 assets)

theme `mining_camp`

| Asset | Size w×h×d (m) | Place / solid | LOD0 / LOD1 (ratio) | Socket / pivots | Use in Aether |
|---|---|---|---|---|---|
| `dwarf_brew_vat` | 1.74×1.91×1.48 | floor / solid | 2590 / 1368 (53%) | — | A riveted copper brew vat on iron legs with domed lid, brass valve wheel, gauge, bent pipe run, front tap and drip-tray mug. |
| `dwarf_deep_lamp` | 1.01×3.29×1 | floor / solid | 1860 / 972 (52%) | emissive_slot | A tall riveted iron lamp post on a stone foot with a caged amber lantern head, hanging tool ring and orange paint bands. |
| `dwarf_mine_winch` | 2.01×2.98×1.66 | floor / solid | 3008 / 1270 (42%) | — | A stout timber A-frame mine winch with a rope-wrapped drum, ratchet pawl, crank handle and pulley bucket. |
| `dwarf_mining_stack` | 1.93×1.92×1.35 | floor / solid | 2348 / 1040 (44%) | — | A mining supply stack of two banded crates, a small barrel, leaning pickaxe and shovel, rope coil, lantern and a lamp helmet. |
| `dwarf_ore_cart` | 2.21×1.84×1.41 | floor / solid | 2930 / 1240 (42%) | — | A loaded V-sided teal ore cart with brass bands, four spoked wheels on rail sleepers, lamp box and storm-cyan crystals. |
| `dwarf_rune_anvil` | 1.72×1.74×1.15 | floor / solid | 1442 / 602 (42%) | emissive_slot | A massive riveted rune anvil on a stone stand with orange-hot rune inlay, resting hammer, tongs and a glowing ember coal box. |

#### `village_life_a` — W2-E (4 assets)

theme `village`

| Asset | Size w×h×d (m) | Place / solid | LOD0 / LOD1 (ratio) | Socket / pivots | Use in Aether |
|---|---|---|---|---|---|
| `hero_wanted_board` | 2.09×2.21×0.63 | floor / solid | 2374 / 916 (39%) | — | A two-post shingled wanted board with three empty portrait frames, three crime pictograms, a red wax seal and a hanging lantern hook. |
| `training_dummy` | 1.79×2.15×0.95 | floor / solid | 1810 / 722 (40%) | — | A battered village training dummy with a patched linen torso, pot helm, coiled spring arm and wooden club. |
| `trophy_cabinet` | 1.4×1.79×0.69 | floor / solid | 1496 / 832 (56%) | — | An open freestanding timber trophy cabinet with three empty shelves, brass hooks, blank plaques and a red cloth runner. |
| `wrestling_ring_post` | 1.05×2.39×0.96 | floor / solid | 1316 / 600 (46%) | — | A corner post of the village wrestling ring wrapped in rope turns with a torn orange-red pennant and stone weights. |

#### `village_life_b` — W2-F (4 assets)

theme `village`

| Asset | Size w×h×d (m) | Place / solid | LOD0 / LOD1 (ratio) | Socket / pivots | Use in Aether |
|---|---|---|---|---|---|
| `birdhouse_tower` | 1.04×2.49×1.06 | floor / solid | 2110 / 798 (38%) | — | A crooked timber post stacked with four mismatched birdhouses, a tin-can hat topper, vines and ladder rungs. |
| `clothesline` | 3.26×2.21×0.7 | floor / solid | 1598 / 920 (58%) | — | Two forked timber poles holding a sagging clothesline with four pegged cloths, one flapping in the breeze. |
| `festival_long_table` | 3×1.07×1.82 | floor / solid | 2108 / 944 (45%) | — | A festival trestle table with two benches, a striped woven runner, plates, mugs, bread, a flower jug and a banner scrap. |
| `village_bell` | 2.41×2.83×1.28 | floor / solid | 2542 / 1062 (42%) | — | A gable-frame village bell with a shingled teal roof, brass-capped log beam, bronze bell, clapper and an orange-tasselled pull rope. |

#### `airfield_a` — W2-G (4 assets)

theme `airfield`

| Asset | Size w×h×d (m) | Place / solid | LOD0 / LOD1 (ratio) | Socket / pivots | Use in Aether |
|---|---|---|---|---|---|
| `airfield_fuel_drums` | 1.83×1.42×1.17 | floor / solid | 2584 / 1026 (40%) | — | Three riveted fuel drums on a timber pallet with a brass hand pump, hose, drip tray and rope tie. |
| `airfield_windsock` | 1.92×4.19×1.25 | floor / solid | 2016 / 816 (40%) | — | Tall striped windsock on a stone-ballasted timber pole marking the airfield landing approach. |
| `runway_edge_light` | 0.42×0.7×0.42 | floor / no-col | 912 / 464 (51%) | emissive_slot | Squat riveted runway edge marker light with a caged amber lens and orange base ring. |
| `runway_strip_marker` | 4×0.06×0.8 | floor / no-col | 1360 / 720 (53%) | — | Flat four-metre painted runway strip marker with chevron pictograms and dashed centre line. |

#### `airfield_b` — W2-H (4 assets)

theme `airfield`

| Asset | Size w×h×d (m) | Place / solid | LOD0 / LOD1 (ratio) | Socket / pivots | Use in Aether |
|---|---|---|---|---|---|
| `airfield_control_tower` | 2.97×6.53×2.97 | floor / solid | 3430 / 1216 (35%) | — | Timber airfield control tower with braced legs, side ladder, open lantern room and pennant mast. |
| `airfield_hangar_frame` | 5.98×4.26×3.2 | floor / solid | 3240 / 1692 (52%) | — | Open six-metre timber-and-iron hangar portal frame skeleton with brass joints and guy stakes. |
| `airfield_repair_crane` | 3.52×4.5×2.2 | floor / solid | 2700 / 1340 (50%) | — | Timber and iron jib crane on sleeper skids with hand winch, pulley, hanging chain hook and counterweight. |
| `airfield_tool_cart` | 1.72×1.44×1.03 | floor / solid | 1846 / 796 (43%) | — | Two-wheel timber tool cart loaded with a toolbox, wrench, hammer, oil can and rags. |

#### `plane_kit_a` — W2-I (4 assets)

theme `airfield`

| Asset | Size w×h×d (m) | Place / solid | LOD0 / LOD1 (ratio) | Socket / pivots | Use in Aether |
|---|---|---|---|---|---|
| `plane_prop_engine` | 1.79×1.98×0.92 | floor / solid | 2276 / 894 (39%) | — | Dwarf-built radial three-blade propeller engine standing on a low timber cradle. |
| `plane_ramp` | 1.98×1.62×2.74 | floor / solid | 1956 / 876 (45%) | — | Dwarf-built deployed cargo ramp with ribbed slats, linen grip strips and brass hinge barrels. |
| `plane_seat` | 0.94×1.11×0.88 | floor / solid | 1700 / 760 (45%) | — | Chunky riveted brass and teal-gray bucket seat with linen cushions and harness straps. |
| `plane_wing_brace` | 1.72×2.82×1.14 | floor / solid | 1188 / 580 (49%) | — | Long ribbed brass and teal wing brace strut resting on a timber block and stone plinth. |

#### `plane_kit_b` — W2-J (4 assets)

theme `airfield`

| Asset | Size w×h×d (m) | Place / solid | LOD0 / LOD1 (ratio) | Socket / pivots | Use in Aether |
|---|---|---|---|---|---|
| `plane_cargo_straps` | 1.12×0.36×1.17 | floor / solid | 1488 / 668 (45%) | — | Low floor tie-down kit with planks, brass anchor rings, crossed buckled straps, rope coil and wooden chocks. |
| `plane_cockpit_frame` | 1.56×1.81×2.54 | floor / solid | 3316 / 1236 (37%) | — | Open riveted cockpit tub with a bucket seat, three-gauge instrument panel and five open brass and timber canopy hoops. |
| `plane_wreck_tail` | 3.08×3.8×1.69 | floor / solid | 2280 / 834 (37%) | — | Snapped and tilted tail wreck with a riveted fin, linen rudder on brass hinges and a braced horizontal stabilizer. |
| `plane_wreck_wing` | 4.46×1.72×2.07 | floor / solid | 1948 / 726 (37%) | — | Bent four-and-a-half metre wrecked wing resting on its torn root with exposed ribs, twisted flap and strut stub. |

#### `super_nature_a` — W2-K (4 assets)

theme `wild`

| Asset | Size w×h×d (m) | Place / solid | LOD0 / LOD1 (ratio) | Socket / pivots | Use in Aether |
|---|---|---|---|---|---|
| `giant_fern` | 3.57×3.45×3.5 | floor / solid | 2136 / 932 (44%) | — | Oversized 3.5 m wild fern with a curled fiddlehead spiral and seven arching fronds for the super-nature jungle floor. |
| `giant_grass_clump` | 2.11×1.61×2 | floor / solid | 1964 / 970 (49%) | — | Chest-high super-nature grass clump with chunky arching blades and three grain seed heads. |
| `giant_pod_plant` | 2.7×3×2.43 | floor / solid | 2672 / 1132 (42%) | — | Three-metre wild pod plant with three splitting seed pods full of pearl seeds and curling tendrils. |
| `giant_sunflower` | 2.34×4.79×2.27 | floor / solid | 2242 / 1042 (46%) | — | Towering 4.8 m giant sunflower with a 1.3 m two-ring head and chunky broad leaves, landmark flora of the wild biome. |

#### `super_nature_b` — W2-L (4 assets)

theme `wild`

| Asset | Size w×h×d (m) | Place / solid | LOD0 / LOD1 (ratio) | Socket / pivots | Use in Aether |
|---|---|---|---|---|---|
| `giant_bramble` | 2.46×2.31×2.37 | floor / solid | 2428 / 1168 (48%) | — | Two-and-a-half-metre tangled wild bramble bush with chunky conical thorns, web-red berries and a snapped cane. |
| `giant_clover_patch` | 2.37×0.23×2.45 | floor / no-col | 1956 / 984 (50%) | — | Flat non-solid super-nature clover patch ground cover with chunky three-leaflet clovers and small linen flower puffs. |
| `giant_creeper_root` | 4.18×3.3×1.79 | floor / solid | 2178 / 932 (43%) | — | Four-metre braided creeper root arch rising from two mossy mounds, framing a clear wild-biome passage. |
| `giant_luminous_mushroom` | 2.9×3.8×2.84 | floor / solid | 2436 / 1152 (47%) | emissive_slot | Giant three-mushroom cluster with spotted caps and a storm-cyan glowing gill underside for the wild woodland biome. |

#### `breakables_pairs` — W2-M (8 assets)

theme `village`

| Asset | Size w×h×d (m) | Place / solid | LOD0 / LOD1 (ratio) | Socket / pivots | Use in Aether |
|---|---|---|---|---|---|
| `break_barrel_broken` | 0.98×0.53×0.97 | floor / no-col | 1156 / 652 (56%) | pair `break_barrel_intact` | Smashed lower half of the village barrel with its popped hoop, loose staves and torn lid half. |
| `break_barrel_intact` | 0.98×1.1×0.98 | floor / solid | 1412 / 600 (42%) | pair `break_barrel_broken` | Intact coopered village barrel that breaks into break_barrel_broken when smashed. |
| `break_crate_broken` | 1.07×0.54×1.05 | floor / no-col | 1020 / 536 (53%) | pair `break_crate_intact` | Shattered crate remains with two broken panels, a split lid and scattered jagged slats. |
| `break_crate_intact` | 1.06×1.02×1.08 | floor / solid | 1540 / 682 (44%) | pair `break_crate_broken` | Intact plank supply crate with rope tie and cog-and-arrow stencil that swaps to break_crate_broken. |
| `break_pot_broken` | 0.88×0.34×0.89 | floor / no-col | 736 / 304 (41%) | pair `break_pot_intact` | Broken clay pot remains: base ring, curved painted shards spread outward and spilled seed lumps. |
| `break_pot_intact` | 0.8×0.8×0.7 | floor / solid | 998 / 466 (47%) | pair `break_pot_broken` | Intact painted clay storage pot with ear handles and a chipped rim that swaps to break_pot_broken. |
| `break_sign_broken` | 1.37×1.07×0.82 | floor / no-col | 1192 / 704 (59%) | pair `break_sign_intact` | Broken village sign: snapped post stub, the mug sign board split in two and a fallen bracket arm. |
| `break_sign_intact` | 1.43×2×0.49 | floor / solid | 1236 / 712 (58%) | pair `break_sign_broken` | Intact village hanging sign on a stone-wedged post with a mug pictogram and small orange pennant. |

#### `slapstick_toys` — W2-N (2 assets)

theme `village`

| Asset | Size w×h×d (m) | Place / solid | LOD0 / LOD1 (ratio) | Socket / pivots | Use in Aether |
|---|---|---|---|---|---|
| `slap_bounce_pad` | 2.33×0.89×2.33 | floor / solid | 2676 / 1060 (40%) | — | Big taut hide bounce pad on four splayed legs with twin coil springs and a painted orange bullseye. |
| `slap_spring_glove` | 1.49×2.2×1.49 | floor / solid | 1940 / 772 (40%) | — | Oversized bouncy boxing glove on a tall coil spring, a comic village slapstick toy that wobbles when bonked. |



---

## 6. Wiring guide for Opus 5.6 (condensed; exact details in both WIRING_MAP.md files)

### 6.1 Wave 1 — hero gear → animators

Sockets come from `hero_rig_animator.gd`: `_kit.socket_map` keys (`back_flaps`, `boot_l`, `boot_r`,
`chest_core`, `hand_r`, `head_visor`, `palm_l`, `palm_r`, `shoulder_l`, `shoulder_r`) plus
`PACK_SOCKET_BONES` fallback attachments (`palm_l→hand_l`, `palm_r→hand_r`, `hand_r→hand_r`,
`wrist_l→lowerarm_l`, `wrist_r→lowerarm_r`, `chest_core→spine_03`, `head_visor→Head`,
`shoulder_l→clavicle_l`, `shoulder_r→clavicle_r`, `boot_l→foot_l`, `boot_r→foot_r`,
`back_flaps→spine_02`). No sockets exist for `pelvis`, `neck_01`, `calf_l`/`calf_r`,
`upperarm_l`/`upperarm_r`, `lowerarm_*` (except wrists): use `BoneAttachment3D` on the 65-joint
skeleton (`assets/rig-ref/rig-manifest.json`). UAL lower-leg bones are `calf_l`/`calf_r` (greaves use
them). Load every piece with `Identity.model(res://assets/models/generated/<folder>/<name>/<name>_lod0.glb,
Vector3(w,h,d), Color.WHITE)`; never preload.

| Animator | Generated asset(s) | Socket / bone | Behaviour to preserve |
|---|---|---|---|
| `ringwright_animator.gd` | `ringwright_halo` (0.9 m, `spin_pivot`, `emissive_slot`) | `back_flaps` at old orbit offset `(0, 0.05, -0.18)` | spin `spin_pivot` child in `update_pose` (same `_spin` speed); replaces `_orbit_rings` |
| | `ringwright_wrist_ring_l/r` (0.2 m) | `wrist_l` / `wrist_r` | replace `_wrist_l`/`_wrist_r`; keep `set_ring_held()` visibility on right; keep `rotation.y` spin |
| | `ringwright_chakram` (0.52 m) / `ringwright_chakram_large` (0.92 m) | `hand_r` | held blade states (use `is_ring_held()` / Ring Saw state) |
| | `ringwright_chest_sun` (0.38 m, `emissive_slot`) | `chest_core` | sun disc faces -Z; sibling of base `_sparks`; pulse glow |
| | `ringwright_pauldron_l` | `shoulder_l` or BoneAttachment `upperarm_l` | left shoulder plate |
| `rootcaller_animator.gd` | `rootcaller_root_pauldron` | `shoulder_r` or BoneAttachment `upperarm_r` | replaces right `MossPauldron_*` |
| | `rootcaller_gauntlet_l/r` (`emissive_slot`) | `palm_l` / `palm_r` (hand_l/hand_r) | replace `_palm_l/_r` balls; pulse `emissive_slot` with `_pulse` |
| | `rootcaller_seed_pod_belt` (`emissive_slot`) | BoneAttachment `pelvis` | belt around Y, glowing pod |
| | `rootcaller_thorn_crown` | `head_visor` | replaces `CrystalBarkCrest` |
| | `rootcaller_stone_bracer` | `wrist_l` (lowerarm_l) or BoneAttachment `lowerarm_l` | outer +X slab |
| | `rootcaller_back_roots` | `back_flaps` | roots behind back (+Z) |
| `hexhand_animator.gd` | `hexhand_staff_head` (`emissive_slot`) | inside `_staff` node at shaft top (local y ≈ +0.86) | origin at collar base, +Y along staff; keep `_hold_staff()` transform/plant logic |
| | `hexhand_card_fan` | `palm_l` | 5 closed-solid cards |
| | `hexhand_card` | `hand_r`/`palm_r` at `GRIP_AT` | held card |
| | `hexhand_arcane_orb` (`emissive_slot`) | `palm_l` (offset `[0.05,0.10,-0.08]`) | caged orb, pulse glow |
| | `hexhand_half_cape` | `back_flaps` | hangs -Y/+Z from top-left clasp |
| | `hexhand_collar` | BoneAttachment `neck_01` (or `chest_core`) | open toward -Z |
| | `hexhand_card_holster` | BoneAttachment `pelvis` | belt/card case |
| shared `hero_wearables` / `hero_cores_plates` | `hero_shoulder_plate_l/r`, `hero_rocket_pack` (`emissive_slot`), `hero_utility_belt`, `hero_cape_short`, `hero_mark_core_small/large` (`emissive_slot`), `hero_boot_greave_l/r` (`calf_l`/`calf_r`) | per sidecar | portable kit for any hero animator; not wired yet |

### 6.2 Wave 1 — lair dressing

`WorldGenerator._build_lair(site)` (`aether/scripts/world/world_gen.gd` ~line 628) already sets
`lair.set_meta("boss_id", id)` and `_build_site` calls `Dressing.dress_site(node, "lair", [],
float(site["r"]), dress_seed, dress_ground)` (`r` = 20/22/28 m by skulls). Add a deterministic
`Dressing.dress_lair(boss_id, root, radius, seed, ground)` helper (or folder-aware `dress_site`) that
places the matching lair pieces around the generic lair model (keep it underneath/behind), avoiding
the lair footprint (≥ 8 m from centre, ring 0.45r..0.85r), using `Dressing.make_prop` (LOD0/LOD1
ranges, `Identity.model` → `ArtStyle.dress`, collision box for `solid`). Add the new folders to
`Dressing.OUTDOOR_FOLDERS` (safe: existing pools pick explicit IDs) so `_eligible` accepts them
(`place == "floor"`). Call from `_build_lair`/`_build_site`; no network/save state needed (seeded).
Mapping: `HIVE_LORD→lair_hive`, `RIFT_ARCHON→lair_archon`, `ASHEN_COLOSSUS→lair_colossus` +
`colossus_plates`, `SIEGE_CHIEFTAIN→lair_chieftain`, `IMP_SWARM_CAPTAIN→lair_imp`,
`AEGIS_TITAN→lair_aegis`, `DINO_TYRANT→lair_dino`, `MECH_OVERLORD→lair_mech`. Suggested pieces per
lair: one centrepiece (gate/arch/statue/tower) at the front side, 2–4 medium pieces on the ring, and
optionally the matching `trophy_*` near the centre/lair side. Trophies have no existing display hook
(defer to Stage 5/6). Boss plates: `BossBase` finds `Plate_%d` nodes in the boss model; generated
`boss_break_plate_a/b/c` and `boss_armor_plate_a/b/c` are detached debris/plate-swap candidates —
not wired.

### 6.3 Wave 2 — Dressing pools, airfield, breakables

- `dressing.gd`: add new folders to `OUTDOOR_FOLDERS`: `race_elf`, `race_orc`, `race_human`,
  `race_dwarf`, `village_life_a`, `village_life_b`, `airfield_a`, `airfield_b`, `plane_kit_a`,
  `plane_kit_b`, `super_nature_a`, `super_nature_b`, `breakables_pairs`, `slapstick_toys` (never
  hero/lair folders; hero gear is `place: "wearable"` and can never be land dressing).
  - `elf_grove` pool += elf props; `orc_hold` += orc props; `human_haven` += human props;
    `mining_camp` / `home_village` += dwarf props (see WIRING_MAP §1 for exact suggested IDs);
    `village` / `farmstead` / `market_town` += `village_life_a/b` props; slapstick toys rare accents;
    `super_nature_a/b` spread across `REGION_POOLS` biomes (2 per biome, big footprints handled by
    `_size_of` spacing and `_dress_spot` clearance). Keep `smoke_test --part=lobby` generation ≤ 4000 ms.
- Airfield: **no `airfield` site kind exists on this branch** (kinds: village/settlement/lair/outpost/
  poi/landmark/water/bridge). Do not invent a gameplay site; leave `airfield_a/b` + `plane_kit_a/b`
  unplaced and document the hook (see WIRING_MAP §2; plane kit socket hints for Stage 6c assembly).
  Optional: only `airfield_fuel_drums` / `airfield_tool_cart` / `airfield_repair_crane` near the dwarf
  mining camp if a placeholder is wanted.
- Breakables: `destructible_scatter.gd` (`DestructibleScatter`/`ScatterProp`) is the real breakable
  system; pairs are matching intact/broken footprints with `break_pair` both ways. Do not fake
  destruction with static swaps; wire later or place only intact pieces sparingly as village clutter.
- Gates after Wave 2 wiring: parse check, `smoke_test --part=lobby` (generation ≤ 4000 ms),
  `--part=world`, `node run.mjs islands`, `check-catalog.mjs`. Commit wiring separately; push
  `nextpass`; never merge `main`.

---

## 7. Gate evidence (this session — assets only, no game-code wiring)

All numbers below were re-run on the final files on branch `nextpass` (2026-12-29, before 22:55 WIB).
Queue scratch is git-ignored (`_work/`); every asset's Godot `.import` files are committed with its commit.

### Contract pipeline self-test

```
node assets/tools/generated-pipeline/smoke-test.mjs  ->  SMOKE TEST PASS (8/8 checks: verify-glb,
extract-rig, anim, clip preservation, grounding residuals, validator rejects quantization, lod.mjs
produces 3 validated LODs via real gltfpack)
```

### Super-Wave 1 — Hero & Boss Identity (commit `e15621a`)

- **72 assets, 14 new folders**, 144 GLBs (LOD0+LOD1) + 72 sidecars + `.import`; **117,142 LOD0 tris /
  52,770 LOD1 tris** (LOD0 per asset 492–3,488; LOD1 ratios 35.7–56.8%).
- `check_asset.mjs` over the 14 folders: **72/72 PASS, 14/14 folders exit 0**.
- `verify-glb.mjs --profile vcol` over the 14 folders: **144/144 files PASS, 14/14 exit 0**.
- Independent gate/QC subagent: **72 PASS / 0 REJECT / 0 missing**; 72/72 final LOD0 sheets + 8/8 LOD1
  centrepiece sheets inspected (`waves/wave1/gate_report.md`).
- Locked import: `IMPORT exit=0 error_lines=0`; parse check at that commit: `PARSE CHECK total=149 failed=0`.
- Index/catalog after W1: `INDEX OK count=313`; `CATALOG OK 764 roles (898 paths)`.
- Game gates on this asset-only state: `smoke_test --part=lobby` **16/16 PASS** (deterministic world
  **3602 ms** ≤ 4000 ms gate); `smoke_test --part=world` **10/10 PASS**; `node run.mjs islands`
  **ISLANDS PASSED** (504 seeds, 0 failed).

### Super-Wave 2 — Living World & Airfield (commit `0417746`)

- **69 assets, 14 new folders**, 138 GLBs + 69 sidecars + `.import`; **135,982 LOD0 tris / 59,672 LOD1
  tris** (LOD0 per asset 736–3,430). All 4 `breakables_pairs` reciprocal `break_pair` links verified.
- `check_asset.mjs` over the 14 folders: **69/69 PASS, 14/14 folders exit 0**.
- `verify-glb.mjs --profile vcol` over the 14 folders: **138/138 files PASS, 14/14 exit 0**.
- Independent gate/QC subagent: **69 PASS / 0 REJECT / 0 missing**; all 69 final LOD0 sheets were
  re-rendered from the final GLBs and inspected + 8/8 LOD1 sheets (`waves/wave2/gate_report.md`).
- Locked import: `IMPORT exit=0 error_lines=0`; parse check: `PARSE CHECK total=150 failed=0`
  (149 + new `qc_batch.gd`).

### Final combined state after both waves (assets + docs, no game code changes)

```
node assets/tools/generated-pipeline/build-waves-index.mjs --check -> INDEX OK count=382 (382 preserved + 0 new)
node assets/tools/asset-pipeline/check-catalog.mjs                -> CATALOG OK 833 roles (967 paths)
```

- `aether/data/generated_assets.json`: **382 assets** = 241 existing (verbatim preserved, original
  `aether_use`) + 72 Wave 1 + 69 Wave 2, across **49 folders**.
- `aether/data/asset_catalog.json`: `generated` now has 49 folders (`generated.<folder>.<id>` roles for
  every new GLB; existing content untouched, new folders inserted textually).
- Final game gates (code untouched by this session): `smoke_test --part=lobby` **16/16 PASS**
  (deterministic world 3602 ms), `--part=world` **10/10 PASS**, `node run.mjs islands` **ISLANDS PASSED**.
- Totals for the 141 new assets: **253,124 LOD0 tris / 112,442 LOD1 tris**.

### QC coverage & lead audit

- Every asset has a fresh 2×2 turntable sheet: builder iterations in
  `_work/generated_assets/<folder>/<name>_qc.png`; the gate re-rendered all stale builder sheets from
  final GLBs into `_work/generated_assets/gate/qc/` (Wave 2) and the builder folders (Wave 1), and
  8 LOD1 sheets per wave into `_work/generated_assets/gate/lod1_*.png`. All 141 final sheets were
  inspected by the gate subagent **and** reviewed by the lead across the folder montages
  (`_work/audit/`, including the final re-renders of `orc_totem`, `break_barrel_broken`,
  `break_crate_broken`, `slap_spring_glove`, `human_plough`, `hero_wearables`, `lair_archon`,
  `lair_colossus`). No unresolved visual or contract defects.
- Gate-found issues were fixed before the gate report: Wave 1 archon glow colours clamped to pass the
  world palette rule and trophy LOD1 ratios re-authored; hero_wearables shoulder plates/rocket pack
  simplified after self-review; Wave 2 builders iterated on LOD ratios, sizes and palette to pass the
  strict checks. (`check_asset.mjs` "near pure white" rule was corrected mid-Wave-1 to allow the
  storm-cyan token `#6FD3FF`; fix committed with Wave 1.)

### Tooling speed-ups (commit `111be60`, tested)

```
QC_BATCH=2 jobs (Vulkan final)  -> QC_BATCH done jobs=2 failed=0  (both QC_TURNTABLE ok lines)
QC_BATCH=2 jobs (OpenGL preview)-> QC_BATCH done jobs=2 failed=0  (both QC_TURNTABLE ok lines)
```

- `qc_batch.sh --final|--preview <jobs.tsv>`: one Godot launch renders a whole job list (640×480 cells
  Vulkan 1280×960 final; 480×360 cells OpenGL 960×720 preview), one queue slot held for the batch.
- `qc_anim.gd`: one `frame_post_draw` per frame + `QC_LAYOUT=8x1` cheap 8×1 preview strip.
- `qc_run.sh`: 0.25 s slot polling (stale-pid lock cleanup unchanged). Docs updated with the
  "re-render only changed assets" rule.

---

## 8. Caveats, minor notes, deferred items, Wave 3

- **No Stage 3 wiring in this session** (by instruction): `aether/scripts/**` untouched; only
  `aether/data/generated_assets.json`, `aether/data/asset_catalog.json` (`generated` section
  textual insert) and the new asset folders + Godot import files changed in `aether/`.
- **Unwired asset families:** all hero wearables (`hero_ringwright`, `hero_rootcaller`,
  `hero_hexhand`, `hero_wearables`, `hero_cores_plates`), all lair/trophy sets and boss plates
  (`lair_*`, `colossus_plates`), all Wave 2 folders (pools not yet extended), `airfield_*` and
  `plane_kit_*` (no airfield site), `breakables_pairs` (no breakable state), `slapstick_toys`
  (unplaced), `super_nature_a/b` (unplaced). All are indexed and catalogued, so wiring is pure code.
- **Bone name:** UAL manifest uses `calf_l` / `calf_r`; the original prompt's `lowerleg_l/r` does not
  exist in the 65-joint rig — greaves and the WIRING_MAP use `calf_*`.
- **Palette check:** `check_asset.mjs` "near pure white" rule only flags low-saturation near-white so
  the storm-cyan token `#6FD3FF` passes (fixed during Wave 1 gating).
- **Minor visual notes** (non-blocking, recorded by builders/gate): Ringwright wrist rings read as
  chunky bands/cuffs rather than thin hoops; Rootcaller thorn crown reads antler-crown; Colossus chain
  is low-profile/wide; `hero_utility_belt` band is linen-cream; LOD1 pieces intentionally simplify
  rivets/details; some `lair_*`/`race_*` palettes read bright cream under QC studio lighting.
- **Wave 3 is prepped and queued only** (`waves/WAVE3_QUEUE.md`, `waves/wave3/w3-a.md` … `w3-o.md`,
  `waves/wave3/W3_PLAN.md` — 72 assets in 14 new folders, merged 8-subagent plan; briefs added in a
  parallel commit `ddec177`, which also added `hero_alt_gear` to `HERO_GEAR_FOLDERS` in
  `check_asset.mjs`). Nothing has been generated or imported for Wave 3. Do not launch it without
  Josef's explicit "go wave 3".

---

## 9. File & commit inventory

- **Wave 1 assets commit:** `e15621a` — 14 new folders under `aether/assets/models/generated/`,
  generators under `assets/tools/generated-pipeline/generators/`, sidecars, Godot `.import` files,
  index/catalog update, gate report, `WIRING_MAP.md`.
- **Wave 2 assets commit:** `0417746` — 14 new folders (69 assets), generators, sidecars,
  `.import` files, index/catalog update, `GENERATED_ASSETS.md` update, gate report, `WIRING_MAP.md`.
- **Docs commit:** this combined `ASSET_BIBLE_AND_HANDOFF.md` (committed right after the Wave 2
  assets commit).
- **Prep commit:** `721085a` — pipeline copy (`assets/tools/generated-pipeline/`), `ART_STYLE.md`,
  runtime QC scenes (`aether/tools/generated_qc/`), `.gitignore` (`_work/`), lane briefs.
- **Tooling commit:** `111be60` — batched QC renderer (`qc_batch.sh` + `qc_batch.tscn`), OpenGL preview
  mode, cheaper `qc_anim` capture (`QC_LAYOUT=8x1`), 0.25 s queue poll, QC docs in `README.md` / `WAVE_CONTEXT.md`.
- **Scratch (never committed):** `_work/generated_assets/` (raw GLBs, QC PNGs, logs, gate scratch),
  `_work/audit/`.
- **Pipeline docs for future waves:** `assets/tools/generated-pipeline/README.md`,
  `WAVE_CONTEXT.md`, `waves/wave1/…`, `waves/wave2/…` (incl. `WAVE2_PLAN.md`, the 8-subagent
  rate-limit merge plan), `waves/WAVE3_QUEUE.md`, `waves/wave3/*.md` + `waves/wave3/W3_PLAN.md`.
- **Parallel commits on `nextpass` during this session (left intact, pushed with this branch):**
  `78fdf4b` (`COOKED_ARMOR_DESIGN.md`), `ddec177` (Wave 3 briefs + `W3_PLAN.md` + `hero_alt_gear`
  rule in `check_asset.mjs`). They do not modify any Wave 1–2 asset, generator or data file.
