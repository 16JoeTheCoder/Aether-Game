# Wave 1 wiring map — Hero & Boss Identity (for the Opus 5.6 Stage 3 pass)

**This session did NOT touch game code.** Wave 1 delivered assets, sidecars, the regenerated
`aether/data/generated_assets.json` + `aether/data/asset_catalog.json` roles and the Godot import.
Everything below is the exact wiring brief for the later Opus wiring pass. All assets are reachable as
`generated.<folder>.<id>` in `asset_catalog.json`; metadata (size, socket, pivots) is in
`generated_assets.json` and each `<name>.json` sidecar.

Game rules that always apply: strictly typed GDScript; no compile-time `preload()` of generated files
(use `Identity.model(path, size, Color.WHITE)` or `AssetResolver.get_path_for_role("generated.<folder>.<id>")`);
deterministic placement from seed; `NetManager.is_dedicated()` builds no art (`ArtStyle.dress` already
returns early); no late-sync state for static dressing; keep generation under 4000 ms; missing files
must not crash.

---

## 1. Hero gear (72 minus lairs = 33 hero/shared assets)

### Socket facts (`aether/scripts/player/hero_rig_animator.gd`)

- `_kit.socket_map` gives named sockets in the hero model: `back_flaps`, `boot_l`, `boot_r`,
  `chest_core`, `hand_r`, `head_visor`, `palm_l`, `palm_r`, `shoulder_l`, `shoulder_r`.
- `PACK_SOCKET_BONES` fallback bones (`_ensure_fallback_sockets`): `palm_l→hand_l`, `palm_r→hand_r`,
  `hand_r→hand_r`, `wrist_l→lowerarm_l`, `wrist_r→lowerarm_r`, `chest_core→spine_03`,
  `head_visor→Head`, `shoulder_l→clavicle_l`, `shoulder_r→clavicle_r`, `boot_l→foot_l`,
  `boot_r→foot_r`, `back_flaps→spine_02`. So `get_socket("wrist_l")` / `get_socket("wrist_r")`
  exist at runtime even though they are not in the kit `socket_map`.
- No sockets exist for `pelvis`, `neck_01`, `calf_l`/`calf_r`, `upperarm_l`/`upperarm_r`,
  `lowerarm_*` other than `wrist_*`. Use `BoneAttachment3D` on the 65-joint skeleton (bone names from
  `assets/rig-ref/rig-manifest.json`: `pelvis`, `neck_01`, `calf_l`, `calf_r`, `upperarm_l`,
  `upperarm_r`, `spine_03`) or reuse the nearest existing socket as noted per asset.
- **Important name note:** UAL has `calf_l`/`calf_r` (lower leg), NOT `lowerleg_l/r`. Greaves carry
  `attach_bone: "calf_l"` / `"calf_r"`.
- Asset origin = socket/grip point; front is -Z; `attach_offset_m` in each sidecar is the rest-pose
  offset from the bone bind position to the asset origin (suggested placement relative to the bone
  attachment, informational — sockets above already carry their own transforms).

### Ringwright — `aether/scripts/player/ringwright_animator.gd`

Current primitives to replace: `_orbit_root` + 3 `Fx.ring` `_orbit_rings` on `back_flaps` (local
`Vector3(0, 0.05, -0.18)`), `_wrist_l` / `_wrist_r` rings on `wrist_l` / `wrist_r` (fallbacks
`palm_l` / `hand_r` / `palm_r`), `set_ring_held()` hides `_wrist_r`; `update_pose()` spins the rings
(`_spin`, `ring_node.rotation.y`, `_wrist_*.rotation.y`).

| asset | sidecar socket / attach | suggested socket in animator | wiring notes |
|---|---|---|---|
| `ringwright_halo` | `spine_03`, offset `[0,0.12,0.20]`, pivots `spin_pivot`, `emissive_slot` | `get_socket("back_flaps")` at old `_orbit_root` offset `(0, 0.05, -0.18)` | 0.9 m back orbit frame; add as `Node3D` from `Identity.model(res://assets/models/generated/hero_ringwright/ringwright_halo/ringwright_halo_lod0.glb, Vector3(0.9,0.9,0.16), Color.WHITE)`; spin `spin_pivot` child around its Z axis in `update_pose` (same `_spin` speed as old rings, alternating direction if desired); remove/replace `_orbit_rings` loop. `emissive_slot` can pulse with `_spin`. |
| `ringwright_wrist_ring_l` | `lowerarm_l`, offset `[0.06,0.18,0.0]` | `get_socket("wrist_l")` (existing) | replace `_wrist_l`; keep spinning `.rotation.y = _spin * 2.5`; node origin is the hoop centre (torus around Y). |
| `ringwright_wrist_ring_r` | `lowerarm_r`, offset `[-0.06,0.18,0.0]` | `get_socket("wrist_r")` (existing) | replace `_wrist_r`; keep `visible = _ring_held` in `set_ring_held()` and spinning `- _spin * 2.8`. |
| `ringwright_chakram` | `hand_r`, offset `[0,0.08,-0.02]` | `get_socket("hand_r")` | 0.52 m hand crescent, origin at grip hub; use as held blade (e.g. visible while `_ring_held`, hidden while Ring Saw is thrown). |
| `ringwright_chakram_large` | `hand_r`, offset `[0,0.08,-0.02]` | `get_socket("hand_r")` | 0.92 m two-handed great crescent; use for the Ring Saw / heavy throw state or keep hidden when `_ring_held` is false. |
| `ringwright_chest_sun` | `spine_03`, offset `[0,0.06,-0.16]` | `get_socket("chest_core")` | 0.38 m sun disc facing -Z; base class already attaches `_sparks` to `chest_core`; add the sun as a sibling, pulse `emissive_slot`. |
| `ringwright_pauldron_l` | `upperarm_l`, offset `[0,0.06,0]` | `get_socket("shoulder_l")` (clavicle_l) or BoneAttachment `upperarm_l` | 0.42 m left pauldron extending +X; asset metadata says `upperarm_l` — prefer BoneAttachment3D on `upperarm_l` so it follows the arm, origin at shoulder joint. |

### Rootcaller — `aether/scripts/player/rootcaller_animator.gd`

Current primitives to replace: 2 box `MossPauldron_*` on `shoulder_l` / `shoulder_r`, `_palm_l` /
`_palm_r` emerald balls on `palm_l` / `palm_r`, `CrystalBarkCrest` on `head_visor` (with `_pulse`
animation in `update_pose`).

| asset | sidecar socket / attach | suggested socket in animator | wiring notes |
|---|---|---|---|
| `rootcaller_root_pauldron` | `upperarm_r`, offset `[0,0.06,0]` (asset is the right shoulder: antler + root wrap) | `get_socket("shoulder_r")` or BoneAttachment `upperarm_r` | replaces right `MossPauldron` (keep/replace left with existing simple or keep left primitive since only right is generated). |
| `rootcaller_gauntlet_l` | `hand_l`, offset `[0,0.06,-0.02]`, pivot `emissive_slot` | `get_socket("palm_l")` (bone hand_l) or BoneAttachment `hand_l` | replaces `_palm_l` ball; pulse `emissive_slot` scale with `_pulse` (same 0.92–1.06 breathing). |
| `rootcaller_gauntlet_r` | `hand_r`, offset `[0,0.06,-0.02]`, pivot `emissive_slot` | `get_socket("palm_r")` / `get_socket("hand_r")` | replaces `_palm_r` ball; pulse `emissive_slot`. |
| `rootcaller_seed_pod_belt` | `pelvis`, offset `[0,0,0]`, pivot `emissive_slot` | BoneAttachment3D `pelvis` | belt ring around Y; pivot `emissive_slot` = glowing seed pod. |
| `rootcaller_thorn_crown` | `Head`, offset `[0,0.10,0]` | `get_socket("head_visor")` | replaces `CrystalBarkCrest`; 0.28 m crown band around Y. |
| `rootcaller_stone_bracer` | `lowerarm_l`, offset `[0.06,0.16,0]` | `get_socket("wrist_l")` (lowerarm_l) or BoneAttachment `lowerarm_l` | mossy slab on outer +X side. |
| `rootcaller_back_roots` | `spine_03`, offset `[0,0.10,0.20]` | `get_socket("back_flaps")` (spine_02) | curling roots on the back, mass at +Z. |

### Hexhand — `aether/scripts/player/hexhand_animator.gd`

Current primitives to replace: `_staff` (`Fx.tube(0.035, 1.85)` + balls) on `hand_r`/`palm_r` using
`GRIP_AT`, `GRIP_BASIS`, `GRIP_SLIDE`, `PLANT_SLIDE`, `_hold_staff()`; 4 orbiting card quads on
`chest_core` (`_card_root`, `_cards`, `update_pose`).

| asset | sidecar socket / attach | suggested socket in animator | wiring notes |
|---|---|---|---|
| `hexhand_staff_head` | `hand_r`, offset `[0,0.08,-0.02]`, pivot `emissive_slot` | inside `_staff` node at the top of the shaft | 0.35 m crescent/eye head, origin at collar base (collar wraps the shaft end); mount at local `(0, +0.86, 0)` on the existing staff (or rebuild `_staff` shaft + generated head as a child) so it follows `_hold_staff()` exactly. Pulse `emissive_slot`. |
| `hexhand_card_fan` | `hand_l`, offset `[0,0.06,-0.03]` | `get_socket("palm_l")` | 5-card closed-solid fan; replaces the left-hand card presence (old cards orbit the chest — can keep orbit or swap to fan). |
| `hexhand_card` | `hand_r`, offset `[0,0.06,-0.02]` | `get_socket("hand_r")`/`palm_r` at `GRIP_AT` | single 0.16×0.22 m held card, origin at bottom grip centre. |
| `hexhand_arcane_orb` | `hand_l`, offset `[0.05,0.10,-0.08]`, pivot `emissive_slot` | `get_socket("palm_l")` (offset from fan) | 0.18 m caged glow orb; pulse `emissive_slot`. |
| `hexhand_half_cape` | `spine_03`, offset `[0,0.10,0.18]` | `get_socket("back_flaps")` | origin at shoulder clasp, cloth hangs -Y/-back to ~-0.80. |
| `hexhand_collar` | `neck_01`, offset `[0,0.02,0]` | `get_socket("chest_core")` (spine_03) or BoneAttachment `neck_01` | high duelist collar open toward -Z. |
| `hexhand_card_holster` | `pelvis`, offset `[0,0,0]` | BoneAttachment3D `pelvis` | belt ring around Y with card case. |

### Shared hero gear (`hero_wearables`, `hero_cores_plates`)

Portable kit for any hero animator (petrel/tempest/skein/iron man base etc.); none wired yet.
`hero_shoulder_plate_l/r` (`upperarm_l/r`), `hero_rocket_pack` (`spine_03`, `emissive_slot`,
`Vector3(0.55,0.52,0.30)`), `hero_utility_belt` (`pelvis`), `hero_cape_short` (`spine_03`, hangs -Y to
~-0.82), `hero_mark_core_small`/`hero_mark_core_large` (chest cores, `spine_03`, `emissive_slot`),
`hero_boot_greave_l/r` (wearable, `calf_l`/`calf_r`, offset `[0,0.14,0.02]`).

---

## 2. Lair dressing (`aether/scripts/world/world_gen.gd`, `aether/scripts/world/dressing.gd`)

**Existing hook:** `WorldGenerator._build_lair(site)` (`world_gen.gd` ~line 628) creates the generic
`lair_easy|hard|deadly` prop via `_prop(...)`, adds it to `boss_lairs`, sets
`lair.set_meta("boss_id", id)` and appends `_lairs.append({...})`. `_build_site` then calls
`Dressing.dress_site(node, "lair", [], float(site["r"]), dress_seed, dress_ground)` where
`site["r"]` is 20 / 22 / 28 m by skulls. `Dressing.dress_site` currently uses theme `"lair"` and places
only 5 generic props at distance `0.5r .. r-1.5`.

**Suggested clean addition (not yet written):** a static
`Dressing.dress_lair(boss_id: StringName, root: Node3D, radius: float, seed: int, ground: Callable) -> int`
(or a `FOLDERS` parameter on `dress_site`) that:
1. Maps `boss_id` → folder(s) (table below) and places a deterministic ring of pieces from that
   folder: one centrepiece (gate or big arch/statue/tower) at the lair's front side, 2–4 medium pieces
   on a ring at `0.45r .. 0.85r` (avoiding the generic lair model footprint — reuse the
   `blocked`/`placed` spacing logic from `dress_site`, keep distance ≥ 8 m from centre), and optionally
   the matching `trophy_*` on a pedestal near the centre or lair side (decor only).
2. Uses `Dressing.make_prop(id, true)` (handles LOD0 < 44 m, LOD1 < 290 m, `Identity.model` →
   `ArtStyle.dress`, one collision box for `solid: true` and size > 0.55 m). Requires the new folders to
   pass `Dressing._eligible` — either add them to `OUTDOOR_FOLDERS` (safe: existing pools reference
   explicit IDs, so only new pool entries can select them) or use a lair-specific eligible list.
3. Is called from `_build_lair` / `_build_site` after `lair.set_meta("boss_id", id)`:
   `Dressing.dress_lair(id, lair, float(site["r"]), hash([_seed, site["name"], "lair_dress"]), Callable(self, "_ground_at"))`.
   Keep the existing generic lair model under/behind the new pieces. Respect `Quality` for counts if
   desired; deterministic per seed; no save/network state.
4. Node names: `lair_dress_<id>_<i>` (stable), group not required (rebuilt from seed on every peer).

| boss_id (from `data/bosses/*.tres`) | folder | pieces (available IDs) |
|---|---|---|
| `HIVE_LORD` | `lair_hive` | gate, pillar, pod_cluster, sac, ribcage_arch, defender_throne, trophy_hive_heart |
| `RIFT_ARCHON` | `lair_archon` | gate, pylon, mirror_shard, plinth, rune_ring (flat floor piece near centre), trophy_archon_halo, trophy_archon_mask |
| `ASHEN_COLOSSUS` | `lair_colossus` + `colossus_plates` | lair_colossus: chain, broken_plate, chime, shackle; colossus_plates: boss_armor_plate_a/b/c (debris ring), trophy_colossus_core |
| `SIEGE_CHIEFTAIN` | `lair_chieftain` | lair_raid_war_tent, lair_raid_totem, lair_raid_war_drum, lair_raid_weapon_rack, trophy_chieftain_horn |
| `IMP_SWARM_CAPTAIN` | `lair_imp` | lair_imp_cage_pile, lair_imp_standard, trophy_imp_crown |
| `AEGIS_TITAN` | `lair_aegis` | lair_aegis_statue, lair_aegis_shield_rack, trophy_aegis_shield |
| `DINO_TYRANT` | `lair_dino` | lair_dino_ribcage, lair_dino_nest, trophy_dino_tooth |
| `MECH_OVERLORD` | `lair_mech` | lair_mech_cable_stack, lair_mech_engine_block, trophy_mech_core |

Note: `Dressing._eligible` also requires `place == "floor"`; all lair/trophy/boss-plate assets are
`place: "floor"`. All hero gear is `place: "wearable"`, so it can never be picked as land dressing even
if a hero folder is added to `OUTDOOR_FOLDERS`.

---

## 3. Trophy display & boss plates (deferred unless a hook is trivial)

- No simple existing trophy display hook was found; `wonder_home` props from the 241 are also unplaced.
  Trophies available as `generated.<folder>.<trophy_id>`: `trophy_hive_heart`, `trophy_archon_halo`,
  `trophy_archon_mask`, `trophy_colossus_core`, `trophy_chieftain_horn`, `trophy_imp_crown`,
  `trophy_aegis_shield`, `trophy_dino_tooth`, `trophy_mech_core`. Hooks for Stage 5/6: boss defeat
  reward / home trophy room / lair centre pedestal.
- `BossBase` (`scripts/ai/boss_base.gd`) finds plates by name `Plate_%d` inside the boss model
  (`kit.plate_count`, `kit.plate_hp`) and hides them when broken. Generated separable chunks available:
  `hero_cores_plates.boss_break_plate_a/b/c` (0.7/1.0/1.4 m neutral iron/brass/teal chunks) and
  `colossus_plates.boss_armor_plate_a/b/c` (2.2/1.6/2.7 m matching Colossus plates with fracture faces
  and emblems). Use them as detached debris/plate-swap visuals when a plate breaks, or later in the
  Colossus kit scene; not wired this session.

---

## 4. Gates after the Opus Wave 1 wiring

`godot --headless --path aether res://tools/parse_check.tscn`;
`smoke_test --part=lobby`; `smoke_test --part=world`; `node run.mjs islands`; `check-catalog.mjs`;
`smoke_test --part=fight` if hero/combat code was touched. Commit wiring separately from assets.
