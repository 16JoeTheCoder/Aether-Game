# Aether Super-Waves — Asset Bible & Handoff (Waves 1–3)

**Branch:** `nextpass` (do not merge `main`, do not touch the pre-existing untracked files).
**Delivered across three asset super-waves:** Super-Wave 1 (Hero & Boss Identity, 72 assets in 14
folders), Super-Wave 2 (Living World & Airfield, 69 assets in 14 folders) and Super-Wave 3 (Alternate
Gear, Upgrades, Slapstick, Flora, Landmarks & Festivals, 72 assets in 14 folders) — **213 new original
procedural assets** (426 GLB files with LOD1), 213 sidecars, generators, index/catalog entries and
Godot import. **No game code was modified by the asset waves.** Waves 1–2 were wired in the
Stage 3/6d commits on `nextpass` (`381c678` … `49fa5b2`), and **Wave 3 was wired in commit `1fbdf60`**
(all 14 families integrated into dressing, hero alt gear, breakables, slapstick and debris).

---

## 1. Quick start for the wiring session

1. Reference wiring briefs (all three waves now wired):
   - `assets/tools/generated-pipeline/waves/wave3/WIRING_MAP.md` (Wave 3, wired in `1fbdf60` — reference)
   - `assets/tools/generated-pipeline/waves/wave1/WIRING_MAP.md` (Wave 1, wired in Stage 3/6d — reference)
   - `assets/tools/generated-pipeline/waves/wave2/WIRING_MAP.md` (Wave 2, wired in Stage 3/6d — reference)
   - gate evidence: `waves/wave1/gate_report.md`, `waves/wave2/gate_report.md`, `waves/wave3/gate_report.md`.
2. Every asset is reachable as `generated.<folder>.<id>` in `aether/data/asset_catalog.json` and as an
   entry (with `size_m`, `place`, `solid`, `lod0`, `lod1`, sockets/pivots, `theme`, `tags`,
   `aether_use`) in `aether/data/generated_assets.json`. Load with
   `Identity.model(path, size, Color.WHITE)` or `AssetResolver.get_path_for_role("generated.<folder>.<id>")`.
   Never compile-time `preload()` a generated scene; a missing file must never crash.
3. Wave 3 wiring follows the current game hooks (not the pre-Stage-3 descriptions): land dressing is
   driven by `aether/data/dressing.json` + `Dressing` (`aether/scripts/world/dressing.gd`), reacting
   props by `SlapstickProp`, hero wearables by `HeroGear.wear()`, limb debris by `DismemberPool` /
   `PlateDebris`, and village growth by `WorldGenerator.grow()`. See §7.4 and `waves/wave3/WIRING_MAP.md`.
   Commit wiring separately from assets, push `nextpass`; never merge `main`.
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
  `check_asset.mjs`, `godot-import.mjs`, `build-waves-index.mjs`, `qc_run.sh`, `qc_batch.sh`,
  `smoke-test.mjs`, `extract-rig.mjs`, `anim.mjs`, `rig-ref/rig-manifest.json`, `README.md`,
  `WAVE_CONTEXT.md`, `waves/`). Runtime QC scenes live in `aether/tools/generated_qc/`
  (`qc_turntable.*`, `qc_anim.*`, `qc_batch.*`).
- **Asset layout:** `aether/assets/models/generated/<folder>/<name>/<name>_lod0.glb`,
  `<name>_lod1.glb`, `<name>.json`.
- **Generators (tracked, deterministic):** `assets/tools/generated-pipeline/generators/<folder>/build_*.mjs`
  (one per lane; rebuild all raw GLBs + sidecars + packs GLBs through `lod.mjs -noq -kn -km -si 1.0`).
- **Scratch (untracked, git-ignored):** `_work/generated_assets/<folder>/` (raw GLBs, QC PNGs, logs,
  gate scratch). QC sheets for all three waves: `_work/generated_assets/<folder>/<name>_qc.png` (2×2
  front/3-4/side/back at 1280×960; Wave 3 clean copies also in `_work/generated_assets/gate/w3/rr1/`).
- **Commands:**
  ```bash
  node assets/tools/generated-pipeline/check_asset.mjs aether/assets/models/generated/<folder>
  node assets/tools/generated-pipeline/verify-glb.mjs aether/assets/models/generated/<folder> --profile vcol
  node assets/tools/generated-pipeline/build-waves-index.mjs      # regenerates index + inserts new folders in catalog
  node assets/tools/asset-pipeline/check-catalog.mjs
  node assets/tools/generated-pipeline/godot-import.mjs --parse   # locked import + parse sweep (lead only)
  # Batched QC (one Godot launch per job list, through the machine-wide gdq queue; start batches together):
  assets/tools/generated-pipeline/qc_batch.sh --preview jobs.tsv   # OpenGL 960x720 iteration
  assets/tools/generated-pipeline/qc_batch.sh --final   jobs.tsv   # Vulkan 1280x960 final sheets
  ```
  `qc_batch.sh` has a known intermittent capture glitch (first cell stale/cropped/blank on some
  renders): always check all 4 quadrants of each sheet and re-render affected assets individually with
  `qc_run.sh` (Vulkan 1280x960).
- **Sidecar fields (new waves in addition to the core):**
  `aether_use` (sentence), `wave` (1|2|3), `lane` (`W1-A` … `W3-N`), `tags`, optional `theme`
  (`elf_grove`, `orc_hold`, `human_haven`, `mining_camp`, `village`, `airfield`, `wild`), `boss` (kit
  `boss_id`), `socket_role`, `attach_bone` + `attach_offset_m` (for `place: "wearable"`), `break_pair`
  (partner id in `breakables_pairs`, `breakables_more_a`, `breakables_more_b`), and boolean
  `emissive_slot` / `spin_pivot` / `sway_pivot` only when the LOD0 + LOD1 root has a node named exactly that.
- **`place`:** `floor` (land dressing-eligible when the folder is in `aether/data/dressing.json`
  `"folders"` and `place == "floor"`), `wall`, `ceiling`, `table_top`, `wearable` (hero gear — never
  land dressing).
- **Strict `check_asset.mjs` rules for new wave assets (`wave` present):** both GLBs pass the
  `--profile vcol` contract; sidecar tris match the GLBs; LOD1 34–61%; declared pivot nodes exist;
  `attach_bone` is a real 65-joint UAL bone (`assets/rig-ref/rig-manifest.json`); `break_pair` sibling
  exists; LOD0 tri budget (hero-gear folders: 450–1850, world: 600–3800); palette saturation/dark/white
  limits; floor props world `min_y` within 0.03 m of 0; `size_m` matches GLB bounds within max(5 cm, 10%).
  `HERO_GEAR_FOLDERS` includes `hero_alt_gear` (hero budget + hero saturation allowance).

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

## 6. Wave 3 — Alternate Gear, Upgrades, Slapstick, Flora, Landmarks & Festivals (72 assets, 14 folders)

New folders: `breakables_more_a` (theme `village`, bench + chair intact/broken pairs),
`breakables_more_b` (`village`, market stall + lamp post pairs; `break_lantern_intact` has an amber
`emissive_slot`), `slapstick_more_a` (`village`: giant mallet, comic banana peel, crate-lid
trampoline, coil launcher), `slapstick_more_b` (`village`: padded post, water-spray pump, helmet
launcher, giant floor button), `giant_flora_a1` / `giant_flora_a2` / `giant_flora_b1` /
`giant_flora_b2` (`wild` oversized flora; `giant_glow_cap`, `giant_spore_pod`, `giant_crystal_lotus`
carry `emissive_slot`; `giant_root_arch` is a passable 5 m arch; `giant_vine_curtain` is non-solid
with a visible gap), `hero_alt_gear` (8 `place: "wearable"` alternate hero cosmetics; all carry
`emissive_slot`, `ringwright_alt_halo` also `spin_pivot`), `gore_dismember` (8 stylized non-gruesome
floor debris chunks), `festival_a` / `festival_b` (`village` fairground pieces: ring toss, blank
pictogram scoreboard, strength bell, cheer stand, confetti cannon, podium, bunting span, prize
shelf), `landmarks` (`wild` big scenic pieces 1.6–7 m: crash pod, original hero statue, broken gate,
offering bowl, world-tree stump, sky hook, old banner, meteor shard) and `village_upgrades`
(`village` service upgrades; `upgrade_forge_bellows` + `upgrade_watchtower_brazier` have
`emissive_slot`).

All world assets are `place: "floor"` with `min_y = 0`; `hero_alt_gear` wearables use valid 65-joint
UAL `attach_bone` + `attach_offset_m` + `socket_role`; `break_pair` is reciprocal both ways on all 4
pairs; every asset has authored LOD1 (35–60%); sizes are within ±10% of the lane briefs (lead audit);
no letters/digits anywhere (pictograms/runes only). Wave 3 was built by 7 double-lane builders + 1
gate in the merged 8-subagent shape (`waves/wave3/W3_PLAN.md`); gate result **72 PASS / 0 REJECT / 0
missing** (`waves/wave3/gate_report.md`). Wiring hints: `waves/wave3/WIRING_MAP.md`.


#### Wave 3 catalogue

#### `breakables_more_a` — W3-A (4 assets)

theme `village`

| Asset | Size w×h×d (m) | Place / solid | LOD0 / LOD1 (ratio) | Socket / pivots | Use in Aether |
|---|---|---|---|---|---|
| `break_bench_broken` | 1.8×0.57×1.02 | floor / no-col | 1028 / 392 (38%) | pair `break_bench_intact` | Smashed remains of the timber village bench: heaped split planks, cracked leg, snapped back rail and popped brass strap. |
| `break_bench_intact` | 1.81×0.97×0.67 | floor / solid | 1452 / 560 (39%) | pair `break_bench_broken` | Intact chunky timber village bench with brass strap bands, a painted chevron back rail and a rope-lashed arm. |
| `break_chair_broken` | 1.05×0.63×1.08 | floor / no-col | 1400 / 652 (47%) | pair `break_chair_intact` | Collapsed village chair on its side: split woven seat halves, snapped legs, cracked back slats, bent brass bracket and loose strands. |
| `break_chair_intact` | 0.88×1.08×0.81 | floor / solid | 1436 / 528 (37%) | pair `break_chair_broken` | Intact oversized timber village chair with a chunky woven linen seat, ladder back, brass brackets and painted circle rail mark. |

#### `breakables_more_b` — W3-B (4 assets)

theme `village`

| Asset | Size w×h×d (m) | Place / solid | LOD0 / LOD1 (ratio) | Socket / pivots | Use in Aether |
|---|---|---|---|---|---|
| `break_lantern_broken` | 1.22×0.77×1.13 | floor / no-col | 1244 / 692 (56%) | pair `break_lantern_intact` | Fallen village lamp post remains: snapped post stub on a cracked stone base, lantern cage on its side with dark empty core, bent brass bracket, splinters and shards. |
| `break_lantern_intact` | 0.8×2.82×0.87 | floor / solid | 1536 / 860 (56%) | emissive_slot; pair `break_lantern_broken` | Intact village lamp post: timber post on a stone wedge base, rope wrap, curved brass bracket and hanging cage lantern with a glowing core. |
| `break_stall_broken` | 2.39×1.14×1.52 | floor / no-col | 2000 / 922 (46%) | pair `break_stall_intact` | Collapsed village market stall remains: snapped posts, fallen folded awning, split counter halves, tipped baskets, broken sign board and scattered splinters. |
| `break_stall_intact` | 2.34×2.34×1.38 | floor / solid | 2464 / 1228 (50%) | pair `break_stall_broken` | Intact village market stall with four timber posts, sloped patched linen awning, plank counter, brass hanging scale, pictogram sign and two baskets of produce. |

#### `slapstick_more_a` — W3-C (4 assets)

theme `village`

| Asset | Size w×h×d (m) | Place / solid | LOD0 / LOD1 (ratio) | Socket / pivots | Use in Aether |
|---|---|---|---|---|---|
| `slap_banana_peel` | 0.92×0.49×0.93 | floor / no-col | 928 / 360 (39%) | — | Oversized comic banana peel splayed on the ground as a trip-hazard slapstick prop. |
| `slap_giant_mallet` | 1.5×2.41×1.17 | floor / solid | 1890 / 916 (48%) | — | Giant comedic mallet standing head-up on a stone base, used as a bonk-ready slapstick village hazard. |
| `slap_launch_spring` | 1.28×1.16×1.16 | floor / solid | 1720 / 706 (41%) | — | Vertical coil launcher with padded plunger pad, up-chevron pictogram and side pull-lever. |
| `slap_trampoline` | 2.91×1.02×2.91 | floor / solid | 2676 / 1286 (48%) | — | Crate-lid spring pad trampoline with rope lacing and sandbag weights for bouncing slapstick stunts. |

#### `slapstick_more_b` — W3-D (4 assets)

theme `village`

| Asset | Size w×h×d (m) | Place / solid | LOD0 / LOD1 (ratio) | Socket / pivots | Use in Aether |
|---|---|---|---|---|---|
| `slap_comedy_button` | 1.34×1.19×1.25 | floor / solid | 1444 / 712 (49%) | — | Giant do-not-press floor button with domed web-red cap, orange down-arrow and two brass side bells. |
| `slap_helmet_launcher` | 1.16×1.59×1.24 | floor / solid | 2332 / 1364 (58%) | — | Spring-loaded helmet launcher with angled rail, cradle helmet, gauge dial and rope trip-line pedal. |
| `slap_padded_post` | 0.94×2.45×0.96 | floor / solid | 1884 / 1092 (58%) | — | Striped padded bouncy post on a stone base, an oversized slapstick obstacle you bounce off. |
| `slap_water_spray` | 0.9×1.77×1.34 | floor / solid | 2064 / 1070 (52%) | — | Hand-pump water-spray stand with riveted tank, crank handle, red hose and wide nozzle with valve wheel. |

#### `giant_flora_a1` — W3-E (4 assets)

theme `wild`

| Asset | Size w×h×d (m) | Place / solid | LOD0 / LOD1 (ratio) | Socket / pivots | Use in Aether |
|---|---|---|---|---|---|
| `giant_bulb` | 2.2×2.2×2.2 | floor / solid | 1934 / 936 (48%) | — | Half-buried layered giant bulb with curling root-green shoot leaves and chunky root toes. |
| `giant_dandelion` | 2×2.4×2 | floor / solid | 3262 / 1360 (42%) | — | Giant dandelion with a chunky linen seed-head ball, drifting tuft tips and jagged basal leaves. |
| `giant_orchid` | 2.4×2.99×2.2 | floor / solid | 3100 / 1416 (46%) | — | Three-metre arching orchid with chunky muted hex-magenta blooms, orange throats and a closed bud. |
| `giant_pitcher_plant` | 2.2×3×2.2 | floor / solid | 2262 / 988 (44%) | — | Oversized super-nature pitcher plant cluster with a tall veined pitcher, side pitcher and overhanging hoods. |

#### `giant_flora_a2` — W3-F (4 assets)

theme `wild`

| Asset | Size w×h×d (m) | Place / solid | LOD0 / LOD1 (ratio) | Socket / pivots | Use in Aether |
|---|---|---|---|---|---|
| `giant_moss_mound` | 2.5×1.4×2.5 | floor / solid | 2308 / 912 (40%) | — | Wide layered moss mound with chunky mushrooms, bracket caps, fern fronds, stones and a little root arch. |
| `giant_reed_cluster` | 2×3.2×2 | floor / solid | 2992 / 1360 (45%) | — | Tall cluster of jointed reeds with five sausage-shaped seed heads, linen tuft tips and thick strap leaves. |
| `giant_seed_head` | 1.6×3×1.6 | floor / solid | 2976 / 1382 (46%) | — | Three-metre seed-head plant with a crown-ridged pod cap, open pores with chunky seed balls and curling side pods. |
| `giant_thistle` | 1.8×2.5×1.8 | floor / solid | 2844 / 1300 (46%) | — | Giant spiny thistle with winged stem ridges and three round muted hex-magenta spiky flower heads. |

#### `giant_flora_b1` — W3-G (4 assets)

theme `wild`

| Asset | Size w×h×d (m) | Place / solid | LOD0 / LOD1 (ratio) | Socket / pivots | Use in Aether |
|---|---|---|---|---|---|
| `giant_glow_cap` | 3.24×4.09×3.22 | floor / solid | 2554 / 1204 (47%) | emissive_slot | A four-metre super-nature glow mushroom landmark with a storm-cyan gill ring. |
| `giant_root_arch` | 5.19×3.71×2.07 | floor / solid | 2798 / 1150 (41%) | — | A five-metre woven root arch with a clear 2.4 x 2.6 m passable opening. |
| `giant_spore_pod` | 2.39×2.76×2.33 | floor / solid | 2452 / 1302 (53%) | emissive_slot | A ribbed spore pod plant split along four seams to show its glowing cyan core. |
| `giant_tendril` | 2.25×4×2.2 | floor / solid | 2018 / 1112 (55%) | — | A four-metre curling giant vine column with hook-coiled tendrils and a closed top bud. |

#### `giant_flora_b2` — W3-H (4 assets)

theme `wild`

| Asset | Size w×h×d (m) | Place / solid | LOD0 / LOD1 (ratio) | Socket / pivots | Use in Aether |
|---|---|---|---|---|---|
| `giant_bracket_fungus` | 2.15×3.03×1.91 | floor / solid | 2734 / 1196 (44%) | — | A three-metre bracket fungus cluster of banded half-moon shelves stepped up a dead stump. |
| `giant_cattail` | 1.37×3.22×1.31 | floor / solid | 1974 / 830 (42%) | — | A three-metre super-nature cattail group with thick sausage seed heads and strap leaves. |
| `giant_crystal_lotus` | 2.52×2.18×2.51 | floor / solid | 2296 / 1042 (45%) | emissive_slot | A crystal lotus on a wide pad leaf with layered petals and a glowing ring-teal crystal core. |
| `giant_vine_curtain` | 2.32×5.4×1.54 | floor / no-col | 3016 / 1396 (46%) | — | A five-metre hanging vine curtain between two rooted pillars with a clear pass-through gap. |

#### `hero_alt_gear` — W3-I (8 assets)

| Asset | Size w×h×d (m) | Place / solid | LOD0 / LOD1 (ratio) | Socket / pivots | Use in Aether |
|---|---|---|---|---|---|
| `hero_alt_battle_skirt` | 0.56×0.44×0.47 | wearable / no-col | 1132 / 508 (45%) | bone `pelvis` off `0,0,0`; role `battle_skirt` | Shared alternate brass-studded belt with layered plate and cloth tassets and a split front panel. |
| `hero_alt_jetpack` | 0.56×0.58×0.32 | wearable / no-col | 1316 / 652 (50%) | bone `spine_03` off `0,0.1,0.2`; role `jetpack`; emissive_slot | Shared alternate compact twin-thruster jetpack with linen heat wraps and cyan glowing nozzle cores. |
| `hexhand_alt_staff` | 0.34×1.91×0.34 | wearable / no-col | 1440 / 734 (51%) | bone `hand_r` off `0,0.08,-0.02`; role `staff`; emissive_slot | Hexhand alternate twisted timber and brass staff cradling a caged magenta orb in four card-blades. |
| `petrel_alt_bracer` | 0.23×0.3×0.28 | wearable / no-col | 904 / 408 (45%) | bone `lowerarm_r` off `-0.06,0.18,0`; role `bracer`; emissive_slot | Petrel alternate teal-gray forearm bracer with swept fin, brass latch and an orange inlay band. |
| `ringwright_alt_halo` | 0.94×0.94×0.19 | wearable / no-col | 1124 / 628 (56%) | bone `spine_03` off `0,0.12,0.2`; role `halo`; emissive_slot; spin_pivot | Ringwright alternate armillary back halo with interlocked brass rings and a teal glowing inner band. |
| `rootcaller_alt_crown` | 0.36×0.3×0.38 | wearable / no-col | 1048 / 424 (40%) | bone `Head` off `0,0.1,0`; role `crown`; emissive_slot | Rootcaller alternate twisted-root crown with asymmetric antler tines and a green glowing seed pearl. |
| `skein_alt_web_shooter` | 0.28×0.33×0.3 | wearable / no-col | 1152 / 550 (48%) | bone `lowerarm_r` off `-0.06,0.18,0`; role `web_shooter`; emissive_slot | Skein alternate wrist web-shooter with brass thread spool, spare cartridges and a red glow dot. |
| `tempest_alt_axe_head` | 0.55×0.51×0.16 | wearable / no-col | 852 / 472 (55%) | bone `hand_r` off `0,0.08,-0.02`; role `axe_head`; emissive_slot | Tempest alternate double-bit storm-axe head with brass spine bands and a cyan rune inlay strip. |

#### `gore_dismember` — W3-J (8 assets)

| Asset | Size w×h×d (m) | Place / solid | LOD0 / LOD1 (ratio) | Socket / pivots | Use in Aether |
|---|---|---|---|---|---|
| `ragdoll_armor_chunk` | 0.67×0.57×0.39 | floor / no-col | 872 / 472 (54%) | — | Broken teal armour plate shard with jagged edge, bent brass rim, orange stripe and torn strap stub. |
| `ragdoll_boot_chunk` | 0.33×0.35×0.5 | floor / no-col | 864 / 354 (41%) | — | Loose armoured boot chunk with brass toe cap, cracked thick sole, two buckled straps and closed shin cuff. |
| `ragdoll_helmet_cracked` | 0.54×0.57×0.59 | floor / no-col | 1492 / 708 (47%) | — | Cracked hero-style teal helmet with a big jagged wedge broken out, brass crest and dark visor. |
| `ragdoll_limb_arm` | 0.76×0.25×0.26 | floor / no-col | 916 / 508 (55%) | — | Stylized toy-like arm debris piece with linen sleeve, vambrace plate and capped shoulder ring. |
| `ragdoll_limb_head` | 0.47×0.5×0.5 | floor / no-col | 876 / 414 (47%) | — | Stylized dummy-style head debris piece with teal dome, brass crest and closed banded neck cap. |
| `ragdoll_limb_leg` | 0.89×0.3×0.39 | floor / no-col | 1408 / 816 (58%) | — | Stylized toy-like leg debris piece with linen wraps, teal greave plate and chunky boot. |
| `ragdoll_stump_cap` | 0.49×0.25×0.49 | floor / no-col | 708 / 376 (53%) | — | Loose round padded armoured cap ring with brass rim, crossed linen straps and four rivets. |
| `ragdoll_trophy_hand` | 0.38×0.33×0.48 | floor / no-col | 1244 / 586 (47%) | — | Loose armoured gauntlet hand with teal finger plates, brass knuckle studs and banded cuff. |

#### `festival_a` — W3-K (4 assets)

theme `village`

| Asset | Size w×h×d (m) | Place / solid | LOD0 / LOD1 (ratio) | Socket / pivots | Use in Aether |
|---|---|---|---|---|---|
| `festival_cheer_stand` | 4.3×2.17×2.04 | floor / solid | 2194 / 844 (38%) | — | Two-tier timber cheer stand with railing, side steps, bunting swag and flower planter for village victory ceremonies. |
| `festival_ring_toss` | 1.32×2.04×1.3 | floor / solid | 1732 / 684 (39%) | — | Festival ring-toss post with staggered peg arms, painted target boards and rope/brass rings for village fairgrounds. |
| `festival_scoreboard` | 1.77×2.38×0.65 | floor / solid | 1620 / 628 (39%) | — | Blank fairground scoreboard with sliding wooden bead markers and star/flag/hand pictograms for village festivals. |
| `festival_strength_bell` | 2.25×4.5×1.82 | floor / solid | 2498 / 1032 (41%) | — | Tall fairground strength-bell tower with hanging brass bell, guide rail, sliding weight and painted orange strike plate. |

#### `festival_b` — W3-L (4 assets)

theme `village`

| Asset | Size w×h×d (m) | Place / solid | LOD0 / LOD1 (ratio) | Socket / pivots | Use in Aether |
|---|---|---|---|---|---|
| `festival_confetti_cannon` | 0.93×1.69×1.25 | floor / solid | 2164 / 1064 (49%) | — | Fairground confetti cannon on a two-wheel timber carriage with brass/teal barrel and packed paper burst. |
| `festival_flag_bunting` | 6.32×3.47×0.48 | floor / no-col | 1732 / 718 (41%) | — | Six-metre fairground bunting span between two timber poles with sagging rope, eleven flags and star medallion. |
| `festival_podium` | 3.12×1.5×2.23 | floor / solid | 1668 / 688 (41%) | — | Three-step festival podium plinth with brass corner strips, pictogram fronts, linen runner and corner flags. |
| `festival_prize_shelf` | 1.86×2.02×0.58 | floor / solid | 2454 / 1292 (53%) | — | Timber prize display shelf with three shelves, pictogram back board, linen runner and chunky trophy prizes. |

#### `landmarks` — W3-M (8 assets)

theme `wild`

| Asset | Size w×h×d (m) | Place / solid | LOD0 / LOD1 (ratio) | Socket / pivots | Use in Aether |
|---|---|---|---|---|---|
| `landmark_aether_crash_pod` | 3.4×2.79×3.16 | floor / solid | 2314 / 1040 (45%) | — | Weathered half-buried Aether crash pod landmark half reclaimed by a crater mound. |
| `landmark_broken_gate` | 5.33×4.26×1.72 | floor / solid | 2918 / 1524 (52%) | — | Ruined stone gateway landmark with one pier collapsed and a heavy gate leaf hanging askew. |
| `landmark_hero_statue` | 2.25×4.36×2.14 | floor / solid | 2618 / 1440 (55%) | — | Original generic visored hero statue on a stepped stone plinth with a star plaque. |
| `landmark_meteor_shard` | 2.45×2.21×2.84 | floor / solid | 2148 / 968 (45%) | — | Half-buried faceted meteor shard with a storm-cyan vein in a scorched crater rim. |
| `landmark_offering_bowl` | 1.58×1.16×1.57 | floor / solid | 2292 / 958 (42%) | — | Carved stone offering bowl on a runed pedestal filled with offerings and moss. |
| `landmark_old_banner` | 1.64×5.18×1.19 | floor / solid | 2740 / 1224 (45%) | — | Leaning 5 m war banner with a tattered sun-emblem cloth on a rocky cairn base. |
| `landmark_sky_hook` | 2.34×6.98×2.63 | floor / solid | 3572 / 1386 (39%) | — | Crooked 7 m ruined cable-anchor pylon with a big aged-brass hook-ring, pulleys and a snapped cable. |
| `landmark_world_tree_stump` | 4.84×5.94×4.82 | floor / solid | 3684 / 1568 (43%) | — | Giant 6 m world-tree stump with flaring buttress roots, splintered crown, runes and mushrooms. |

#### `village_upgrades` — W3-N (8 assets)

theme `village`

| Asset | Size w×h×d (m) | Place / solid | LOD0 / LOD1 (ratio) | Socket / pivots | Use in Aether |
|---|---|---|---|---|---|
| `upgrade_barracks_rack` | 2.96×2.28×0.99 | floor / solid | 2640 / 1426 (54%) | — | Village barracks upgrade: long weapon rack with spears, swords, axes, shields and a chevron mark. |
| `upgrade_forge_bellows` | 2.26×1.55×1.23 | floor / solid | 1800 / 772 (43%) | emissive_slot | Village forge upgrade: twin-chamber bellows feeding a stone hearth with a glowing ember bed. |
| `upgrade_granary_sacks` | 2.13×1.73×1.57 | floor / solid | 2300 / 1180 (51%) | — | Village granary upgrade: stack of tied grain sacks on a timber pallet with brass grain tags and scoop. |
| `upgrade_healer_herb_shelf` | 2.28×2.07×0.68 | floor / solid | 2512 / 1204 (48%) | — | Village healer upgrade: timber A-frame herb drying shelf with bundles, labelled jars and mortar. |
| `upgrade_shrine_offerings` | 1.95×1.9×1.26 | floor / solid | 2566 / 1240 (48%) | — | Village shrine upgrade: small bell-arch shrine on a stepped plinth crowded with offerings and garlands. |
| `upgrade_tavern_garden` | 3.11×1.71×2.21 | floor / solid | 2852 / 1624 (57%) | — | Village tavern upgrade: raised vegetable planter with barrels, trellis, ale sign, bench and watering can. |
| `upgrade_watchtower_brazier` | 1.52×2.44×1.63 | floor / solid | 2366 / 1088 (46%) | emissive_slot | Village watchtower upgrade: tripod brazier with an ember core, log stack and tattered pennant pole. |
| `upgrade_workshop_bench` | 2.45×1.62×1.29 | floor / solid | 2552 / 1090 (43%) | — | Village workshop upgrade: heavy workbench with tool board, brass vise, anvil block and half-built crate. |



---

## 7. Wiring guide (condensed; exact details in the three WIRING_MAP.md files)

**Current state:** Waves 1–2 were wired in the Stage 3/6d commits on `nextpass` (`381c678` … `49fa5b2`):
hero gear through `HeroGear` in the hero animators, lair dressing through `Dressing.dress_lair`
(`aether/data/dressing.json` `lairs`), Wave 1–2 folders in `dressing.json` `folders`/pools,
breakables/slapstick through `SlapstickProp`, airfield built by `WorldGenerator._build_airfield`.
Subsections 7.1–7.3 are the original Wave 1–2 briefs kept as reference. **Wave 3 (§7.4) is the active
next wiring pass** — all 14 Wave 3 folders are indexed/catalogued but not yet placed or wired.

### 7.1 Wave 1 — hero gear → animators (reference; wired in Stage 3)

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
| shared `hero_wearables` / `hero_cores_plates` | `hero_shoulder_plate_l/r`, `hero_rocket_pack` (`emissive_slot`), `hero_utility_belt`, `hero_cape_short`, `hero_mark_core_small/large` (`emissive_slot`), `hero_boot_greave_l/r` (`calf_l`/`calf_r`) | per sidecar | portable kit for any hero animator; surfaces also used by `HeroPlates` (`hero_plates.gd`) |

### 7.2 Wave 1 — lair dressing (reference; wired in Stage 3)

`WorldGenerator._build_lair(site)` sets `lair.set_meta("boss_id", id)` and `_build_site` calls
`Dressing.dress_site(node, "lair", ...)` and `Dressing.dress_lair(boss_id, node, radius, seed, ground)`
(`aether/data/dressing.json` `"lairs"` carries `front`, `ring`, `trophy` per boss). Mapping:
`HIVE_LORD→lair_hive`, `RIFT_ARCHON→lair_archon`, `ASHEN_COLOSSUS→lair_colossus` + `colossus_plates`,
`SIEGE_CHIEFTAIN→lair_chieftain`, `IMP_SWARM_CAPTAIN→lair_imp`, `AEGIS_TITAN→lair_aegis`,
`DINO_TYRANT→lair_dino`, `MECH_OVERLORD→lair_mech`. Boss/debris chunks use `PlateDebris.ROLES`
(`hero_cores_plates` + `colossus_plates`).

### 7.3 Wave 2 — Dressing pools, airfield, breakables (reference; wired in Stage 3/6d)

- `aether/data/dressing.json` `"folders"` includes `race_elf`, `race_orc`, `race_human`, `race_dwarf`,
  `village_life_a`, `village_life_b`, `airfield_a`, `airfield_b`, `plane_kit_a`, `plane_kit_b`,
  `super_nature_a`, `super_nature_b`, `breakables_pairs`, `slapstick_toys` (+ Wave 1 lair folders).
  Pools: `elf_grove`/`orc_hold`/`human_haven`/`mining_camp`/`people`, `home_village` etc. site pools,
  `super_nature_*` in `region_giants`; slapstick toys in `accents`/`slapstick.sites`.
- Airfield: Stage 3/5 added the `airfield` site kind (`WorldGenerator._build_airfield`), with the
  Wave 2 `airfield_a`/`airfield_b` kit + Stage 6/6c plane. `plane_kit_a/b` parts are assembly hints.
- Breakables/slapstick: `SlapstickProp` (`aether/scripts/world/slapstick_prop.gd`) watches
  `slapstick.kinds` (`bounce`, `glove`, `break`, `coop`, `hay`, `anvil`) in `dressing.json`;
  `break` props swap `_intact` → `_broken` via `Dressing.make_prop`, host-authoritative with
  `late_sync` + `get_save`/`load_save`. `DestructibleScatter`/`ScatterProp` remains the multimesh
  breakable system.

### 7.4 Wave 3 — active next wiring pass (full detail in `waves/wave3/WIRING_MAP.md`)

Current hooks to use (not the old constant-based descriptions): `Dressing` reads
`aether/data/dressing.json` (`folders`, `site`, `people`, `accents`, `slapstick`, `region`,
`region_giants`); `HeroGear.wear(animator, role_id, bone, offset, turn, slot, along_bone, size)`
mounts wearables; `DismemberPool.throw_limb(...)` / `PlateDebris.ROLES` handle debris; `WorldGenerator`
`grow(count, instant)` / `_growth` handles village growth; `SlapstickProp` handles reacting props.

1. **`dressing.json` folders:** add the 12 world folders — `breakables_more_a`,
   `breakables_more_b`, `slapstick_more_a`, `slapstick_more_b`, `giant_flora_a1`, `giant_flora_a2`,
   `giant_flora_b1`, `giant_flora_b2`, `festival_a`, `festival_b`, `landmarks`, `village_upgrades`.
   Do **not** add `hero_alt_gear` (wearables) or `gore_dismember` (debris pool, not land).
2. **Breakables (`breakables_more_a/b`):** add the 4 intact IDs to `slapstick.kinds` as `"break"`
   (`break_bench_intact`, `break_chair_intact`, `break_stall_intact`, `break_lantern_intact`) and to
   `slapstick.sites`/`accents` sparingly. `SlapstickProp` auto-loads the broken partner through
   `_intact`→`_broken` (all 4 pairs follow the naming); both halves must be eligible. Optionally
   extend the `_break()` aether-bonus ID list. Never place the `_broken` halves directly.
3. **Slapstick more (`slapstick_more_a/b`):** `slap_trampoline` and `slap_padded_post` map cleanly to
   existing kind `"bounce"` (add `game_config.json` `slapstick.bounce_m_s` entries; `max_props` cap
   60). `slap_giant_mallet`, `slap_launch_spring`, `slap_helmet_launcher`, `slap_comedy_button`,
   `slap_banana_peel`, `slap_water_spray` need small new `SlapstickProp` kinds (`mallet`/`launch`/
   `slip`/`spray`/`button`) or can start as plain decor via `accents`/pools; keep site counts unchanged.
4. **Giant flora (`giant_flora_a1/a2/b1/b2`):** add the 16 IDs to `region_giants` distributed across
   the 4 biomes (keep `giants_per_biome: 3` so generation stays ~3.5 s); `giant_moss_mound` can be
   kind `"bounce"`; other giants are visual-only (solid non-bounce needs a small `dress_region`
   extension); `emissive_slot` glow nodes on glow-cap/spore-pod/crystal-lotus are authored emissive
   only; `giant_root_arch` passable, `giant_vine_curtain` non-solid gap.
5. **Landmarks:** 1.6–7 m pieces. Preferred: a rare `region_landmarks` pass in `Dressing.dress_region`
   (1–2 picks/biome, clearance 5–6 m, `make_prop(id, true, false)` for colliders) or add them to
   `region` sparingly; alternative: `site_assets.json` entries with `kind: "landmark"` (once-each
   `IslandPlan` placement; measure generation ≤ 4000 ms). `landmark_broken_gate` opening faces asset Z.
6. **Festival (`festival_a/b`):** add to `home_village`/`market_town`/`village` site pools + sparse
   `accents`; `festival_flag_bunting` (`solid: false`, 6.3 m span, rope ~3.2 m) rare/ceremony only.
   Optional growth piece via `settlement_templates.json` `"after": N` + `WorldGenerator.grow()`, and
   victory/report-card staging in `recap_card.gd` / `cooked_cards.gd`. `festival_scoreboard` is a
   blank pictogram counter (no digits).
7. **Village upgrades (`village_upgrades`):** add to `home_village` and fitting site pools / `people`
   (or a `grow()`-driven upgrade set); forge bellows + watchtower brazier have `emissive_slot` nodes
   (optional `OmniLight3D` via the `_light_post` pattern, skip dedicated server).
8. **Hero alt gear (`hero_alt_gear`):** 8 `HeroGear.wear` role IDs (`generated.hero_alt_gear.<id>`);
   `HeroGear` works in hero model space (hero faces **+Z**, flip the sidecar's -Z front; existing
   `ringwright_halo` call shows the sign). Per-hero alt swaps: `petrel_alt_bracer` (`lowerarm_r`),
   `tempest_alt_axe_head` (`hand_r`), `skein_alt_web_shooter` (`lowerarm_r`), `ringwright_alt_halo`
   (`spine_03`, spin `spin_pivot`), `rootcaller_alt_crown` (`Head`), `hexhand_alt_staff` (`hand_r`,
   grip origin), `hero_alt_jetpack` (`spine_03`), `hero_alt_battle_skirt` (`pelvis`); all have
   `emissive_slot`; keep Wave 1 defaults and gate alt pieces behind a cosmetic flag/loadout.
9. **Gore (`gore_dismember`):** feed `DismemberPool.throw_limb(at, impulse, role_path, Color.WHITE,
   scale, "")` with `generated.gore_dismember.ragdoll_limb_*` roles; append `ragdoll_armor_chunk`,
   `ragdoll_helmet_cracked`, `ragdoll_trophy_hand`, `ragdoll_boot_chunk` to `PlateDebris.ROLES`;
   optionally mount `ragdoll_stump_cap` in `DismemberModifier.attach_stump_cap` (keep sphere fallback).
   Single-mesh GLBs; no `*_limbs.glb` node names required.
10. **Gates after wiring:** parse check; `smoke_test --part=lobby` (22 checks, deterministic world
    ≤ 4000 ms — run solo, not beside islands), `--part=world`, `--part=fight` if hero/combat touched;
    `node run.mjs islands`; `check-catalog.mjs`. Commit wiring separately; push `nextpass`.

---

## 8. Gate evidence (asset waves only, no game-code wiring)

All numbers below were re-run on the final files on branch `nextpass` (Waves 1–2 re-verified 2026-12-29 /
Wave 3 on 2026-12-30).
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
- Game gates on that asset-only state: `smoke_test --part=lobby` **16/16 PASS** (deterministic world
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

### Super-Wave 3 — Alternate Gear, Upgrades, Slapstick, Flora, Landmarks & Festivals (commit `520b557`)

- **72 assets, 14 new folders**, 144 GLBs + 72 sidecars + `.import`; **144,302 LOD0 tris / 67,518 LOD1
  tris** (LOD0 per asset 708–3,684; LOD1/LOD0 ratios 36.8–58.5%). All 4 `breakables_more_a/b`
  reciprocal `break_pair` links verified; sizes all within ±10% of lane brief targets (lead audit: 72
  targets parsed, 0 missing, 0 out of tolerance); `hero_alt_gear` 8 wearables all valid UAL bones /
  offsets / `socket_role` under the hero budget (852–1440 tris).
- `check_asset.mjs` over the 14 folders: **72/72 PASS, 14/14 folders exit 0**.
- `verify-glb.mjs --profile vcol` over the 14 folders: **144/144 files PASS, 14/14 exit 0**
  (`check_asset: 4/4`×8, `8/8`×6; `8/8`/`16/16` file passes per folder).
- Independent gate/QC subagent: **72 PASS / 0 REJECT / 0 missing**; all 72 final LOD0 sheets inspected
  (4 cells each) + 8/8 LOD1 sheets (`landmark_world_tree_stump`, `landmark_hero_statue`,
  `landmark_sky_hook`, `festival_strength_bell`, `giant_glow_cap`, `giant_root_arch`,
  `hero_alt_jetpack`, `hero_alt_battle_skirt`). 40/72 builder sheets had the `qc_batch` camera-capture
  glitch (stale/zoomed/blank front quadrant); the gate re-rendered all 40 through the queue with
  `qc_run.sh` (Vulkan 1280x960) until clean, inspected the clean copies, and those copies were synced
  over the builder-sheet paths; 32 builder sheets were already clean. Report:
  `waves/wave3/gate_report.md`.
- Pivot audit: 13 assets declare `emissive_slot` + `ringwright_alt_halo` declares `spin_pivot`; every
  declared node exists in both LOD0 and LOD1, LOD0/LOD1 node sets identical on all 72; no undeclared
  pivot nodes.
- Locked import: `IMPORT exit=0 error_lines=0`; parse check: **`PARSE CHECK total=175 failed=0`**.
- Index/catalog: `build-waves-index.mjs` → `INDEX written: 454 assets (382 preserved + 72 new) across
  63 folders`; `--check` → `INDEX OK count=454 (454 preserved + 0 new)`;
  `check-catalog.mjs` → `CATALOG OK 905 roles (1039 paths)`.
- Game gates on the final asset state on `nextpass` (which now carries Stage 3–6d game code):
  - `smoke_test --part=lobby`: **`SMOKE TEST passed=22 failed=0 seconds=30.4`**, deterministic world
    **3499 ms** ≤ 4000 ms (solo run; SMOKE 38 PASS, 105 folders, 4 unplaced on purpose).
  - `smoke_test --part=world`: **`SMOKE TEST passed=13 failed=0 seconds=20.0`**.
  - `node run.mjs islands`: **`ISLANDS from=0 checked=63 failed=0 avg_ms=574 slowest_ms=769
    tries_per_island=1.00` → `ISLANDS PASSED`**.
  - (A first lobby run launched in parallel with the islands test read 4336 ms / SMOKE 38 FAIL; the
    solo rerun above passed — benchmark hygiene noted in §9.)

### Final combined state after all three waves (assets + docs)

```
node assets/tools/generated-pipeline/build-waves-index.mjs --check -> INDEX OK count=454 (454 preserved + 0 new)
node assets/tools/asset-pipeline/check-catalog.mjs                -> CATALOG OK 905 roles (1039 paths)
```

- `aether/data/generated_assets.json`: **454 assets** = 241 existing (verbatim preserved, original
  `aether_use`) + 72 Wave 1 + 69 Wave 2 + 72 Wave 3, across **63 folders** (21 original + 42 new).
- `aether/data/asset_catalog.json`: `generated` now has 63 folders (`generated.<folder>.<id>` roles
  for every new GLB; existing content untouched, new folders inserted textually).
- Totals for the 213 new assets: **397,426 LOD0 tris / 179,960 LOD1 tris**, 426 GLBs, 213 sidecars,
  42 deterministic generators.
- Wave 1–2 are wired in the Stage 3/6d game commits; **Wave 3 is indexed/catalogued but not wired**
  (wiring brief: `waves/wave3/WIRING_MAP.md`).

### QC coverage & lead audit

- Every asset has a fresh 2×2 turntable sheet: builder iterations in
  `_work/generated_assets/<folder>/<name>_qc.png`; gates re-rendered stale/glitched sheets from final
  GLBs into `_work/generated_assets/gate/qc/` (Wave 2) / `_work/generated_assets/gate/w3/rr1/`
  (Wave 3; synced over builder sheets), plus 8 LOD1 sheets per wave under `_work/generated_assets/gate/`.
  All 213 final sheets were inspected by the independent gate subagents **and** reviewed by the lead
  across folder montages (`_work/audit/`). No unresolved visual or contract defects.
- Gate-found issues were fixed before the gate reports: Wave 1 archon glow colours clamped and trophy
  LOD1 ratios re-authored; `check_asset.mjs` "near pure white" rule corrected mid-Wave-1 to allow
  storm-cyan `#6FD3FF`; Wave 2 builders iterated LOD ratios, sizes and palette; Wave 3 had 0 rejects on
  first gate pass (only QC capture re-renders and lead-side size audit).

### Tooling speed-ups (commit `111be60`, tested)

```
QC_BATCH=2 jobs (Vulkan final)  -> QC_BATCH done jobs=2 failed=0  (both QC_TURNTABLE ok lines)
QC_BATCH=2 jobs (OpenGL preview)-> QC_BATCH done jobs=2 failed=0  (both QC_TURNTABLE ok lines)
```

- `qc_batch.sh --final|--preview <jobs.tsv>`: one Godot launch renders a whole job list (640×480 cells
  Vulkan 1280×960 final; 480×360 cells OpenGL 960×720 preview), one queue slot held for the batch.
  Known caveat: intermittent stale/blank first-view capture (see §9) — verify all 4 quadrants.
- `qc_anim.gd`: one `frame_post_draw` per frame + `QC_LAYOUT=8x1` cheap 8×1 preview strip.
- `qc_run.sh`: 0.25 s slot polling (stale-pid lock cleanup unchanged). Docs updated with the
  "re-render only changed assets" rule.

---

## 9. Caveats, minor notes, deferred items

- **No game-code wiring in the asset sessions:** `aether/scripts/**` was untouched by the Wave 1–3
  asset deliveries; only `aether/data/generated_assets.json`, `aether/data/asset_catalog.json`
  (`generated` section textual insert) and the new asset folders + Godot `.import` files changed in
  `aether/`. Waves 1–2 wiring and Stage 3–6d game code landed on `nextpass` in later commits
  (`381c678` … `49fa5b2`); **Wave 3 assets (`520b557`) sit on top of that code and are not yet
  wired** (all 14 folders indexed/catalogued, pure data/pool/code wiring remains).
- **Unwired Wave 3 families:** `breakables_more_a/b`, `slapstick_more_a/b`, `giant_flora_a1/a2/b1/b2`,
  `hero_alt_gear`, `gore_dismember`, `festival_a/b`, `landmarks`, `village_upgrades` — one-line hook
  summary in §7.4, exact suggested IDs/pool placements in `waves/wave3/WIRING_MAP.md`.
- **Bone name:** UAL manifest uses `calf_l` / `calf_r`; the original prompt's `lowerleg_l/r` does not
  exist in the 65-joint rig — greaves and the WIRING_MAP use `calf_*`.
- **Palette check:** `check_asset.mjs` "near pure white" rule only flags low-saturation near-white so
  the storm-cyan token `#6FD3FF` passes (fixed during Wave 1 gating). World folders allow sat ≤ 0.62
  even inside `emissive_slot`; hero gear (`hero_alt_gear`) ≤ 0.76 on glow accents.
- **Wave 3 size audit (lead):** all 72 sidecar `size_m` values are within ±10% of the lane brief
  targets (script comparison brief tables → sidecars; 0 violations, 0 missing).
- **Minor visual notes** (non-blocking, recorded by builders/gate):
  - Wave 1–2: Ringwright wrist rings read as chunky bands/cuffs; Rootcaller thorn crown reads
    antler-crown; Colossus chain is low-profile/wide; `hero_utility_belt` band is linen-cream; LOD1
    intentionally simplifies rivets/details; some `lair_*`/`race_*` palettes read bright cream under
    QC studio lighting.
  - Wave 3: `slap_launch_spring`/`slap_comedy_button` pictogram chevrons sit on the top faces (read
    best from above); `slap_water_spray` hose is partly occluded from straight front (reads in 3/4 +
    side); slapstick palettes use desaturated red/orange derivatives to stay ≤ 0.62 sat; some light
    palettes (granary sacks, cream linen) read bright in full sun; `upgrade_forge_bellows` bellows
    leather is linen-toned.
- **QC batch capture glitch (Wave 3):** `qc_batch.sh --final`/`--preview` intermittently captured a
  stale/zoomed/blank first (front) camera quadrant. On Wave 3 it affected many builder sheets; the
  gate treated 40/72 builder sheets as NOT inspected and re-rendered them through the queue with
  `qc_run.sh` (Vulkan 1280x960) until all 4 cells were clean, then inspected all 72 sheets + 8 LOD1
  sheets. Clean re-renders live in `_work/generated_assets/gate/w3/rr1/<folder>/<name>_qc.png` and
  were synced over the builder-sheet paths in `_work/generated_assets/<folder>/<name>_qc.png`.
  Future waves: verify all 4 quadrants of every batch sheet and re-render glitched ones individually
  (or fix the batch camera race).
- **Benchmark hygiene:** the first Wave 3 lobby smoke run ran concurrently with `node run.mjs islands`
  and measured world generation at 4336 ms (FAIL); running it solo measured 3499 ms PASS (≤ 4000 ms
  gate). Do not run generation benchmarks in parallel.
- **Wave 3 complete; no Wave 4 queued.** `waves/WAVE3_QUEUE.md` now records the completed status.
- **Pre-existing untracked files left untouched** (`ASSET_WAVES_PROMPT.md`, `CONTINUE_NEXT_PASS.md`,
  `DEPLOY_NEXT_PASS_PROMPT.md`, `DEPLOY_SERVER_PROMPT.md`, `MINI_WAVE_WIRE3_PROMPT.md`,
  `NEXT_PASS_PROMPT.md`, `NEXT_PASS_REVISION.md`, `STAGE3_BRIEF_COMMON.md`, `SUPERPASS_PROMPT.md`,
  `voice-booth/` if present).

---

## 10. File & commit inventory

- **Prep commit:** `721085a` — pipeline copy (`assets/tools/generated-pipeline/`), `ART_STYLE.md`,
  runtime QC scenes (`aether/tools/generated_qc/`), `.gitignore` (`_work/`), lane briefs.
- **Wave 1 assets commit:** `e15621a` — 72 assets / 14 folders under
  `aether/assets/models/generated/`, generators, sidecars, Godot `.import` files, index/catalog
  update, gate report, `WIRING_MAP.md`.
- **Tooling commit:** `111be60` — batched QC renderer (`qc_batch.sh` + `qc_batch.tscn`), OpenGL
  preview mode, cheaper `qc_anim` capture (`QC_LAYOUT=8x1`), 0.25 s queue poll, QC docs.
- **Wave 2 assets commit:** `0417746` — 69 assets / 14 folders, generators, sidecars,
  `.import` files, index/catalog update, `GENERATED_ASSETS.md` update, gate report, `WIRING_MAP.md`.
- **Wave 1–2 docs commits:** `19c0c16` + `a30c2ec` — first combined `ASSET_BIBLE_AND_HANDOFF.md`
  (superseded by this Waves 1–3 revision).
- **Wave 3 briefs/plan + parallel design commits:** `78fdf4b` (`COOKED_ARMOR_DESIGN.md`), `ddec177`
  (Wave 3 briefs `waves/wave3/w3-a.md`…`w3-o.md`, `W3_PLAN.md`, `hero_alt_gear` in
  `HERO_GEAR_FOLDERS` in `check_asset.mjs`).
- **Stage 3–6d game commits between Wave 2 and Wave 3 (on `nextpass`, pre-existing):** `381c678`
  (Stage 3 assets + wiring), `b2e462a` (Stage 3/5), `d609873` (Stage 6b), `261f8ad` (Stage 6/6c),
  `56326d9` (Stage 6d), `49fa5b2` (finish/gate). They wired Waves 1–2 and added game code; they did
  not modify Wave 3 asset folders.
- **Wave 3 assets commit:** `520b557` — 72 assets / 14 new folders (144 GLBs, 72 sidecars,
  `.import`), 14 deterministic generators, index/catalog update (`INDEX OK count=454`, 63 folders;
  `CATALOG OK 905 roles (1039 paths)`), `GENERATED_ASSETS.md` Wave 3 section, `WAVE3_QUEUE.md`
  completed status, `waves/wave3/gate_report.md`, `waves/wave3/WIRING_MAP.md`.
- **Docs commit:** this combined `ASSET_BIBLE_AND_HANDOFF.md` (committed right after the Wave 3
  assets commit).
- **Scratch (never committed):** `_work/generated_assets/` (raw GLBs, QC PNGs incl. gate re-renders
  `gate/w3/rr1/`, logs, gate scratch), `_work/audit/`, `_work/*.md` working sources.
- **Pipeline docs for future waves:** `assets/tools/generated-pipeline/README.md`,
  `WAVE_CONTEXT.md`, `waves/wave1/…`, `waves/wave2/…` (incl. `WAVE2_PLAN.md`), `waves/wave3/…`
  (`w3-a.md`…`w3-o.md`, `W3_PLAN.md`, `WIRING_MAP.md`, `gate_report.md`), `waves/WAVE3_QUEUE.md`.
