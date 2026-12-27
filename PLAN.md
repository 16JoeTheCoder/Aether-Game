# PLAN — Iron Aether Swarm

## Build v3 - Pass 1A Assets

Backlog result: **UNTOUCHED 9,393 -> 0** (SYNCED 788, COMPATIBLE_OPTIONAL 1,020, RETIRED 7,538, REFERENCE 47).

| Batch | Files | UNTOUCHED before -> after (batch order) | Result |
| ---: | ---: | :--- | :--- |
| 0 junk/docs | 1,495 | 9,393 -> 7,898 | 1,453 RETIRED, 42 REFERENCE |
| 1 core sync | 411 | 7,898 -> 7,487 | 411 SYNCED (SHA-256 identical, 243,361,956 bytes) |
| 2 kit extras | 469 | 7,487 -> 7,018 | 469 COMPATIBLE_OPTIONAL |
| 3 character extras | 208 | 7,018 -> 6,810 | 206 COMPATIBLE_OPTIONAL, 2 RETIRED (`Superhero_Female_FullBody` references a missing texture) |
| 4 VFX | 399 | 6,810 -> 6,411 | 377 SYNCED, 22 RETIRED (proposal was 390 / 9; see below) |
| 5 FBX anims / audio bank | 1,989 | 6,411 -> 4,422 | 345 COMPATIBLE_OPTIONAL (every WAV parsed), 1,639 RETIRED, 5 REFERENCE |
| 6 Synty / Unreal / twins | 4,422 | 4,422 -> 0 | 4,422 RETIRED |

The batches were worked in parallel (0, 5, 6, then 1, then 2-4), so the before/after column shows batch order, not wall-clock order.
Batch 4 differs from the proposal because these were not copied: the cloud sky shader (9 files, needs manual adoption), a duplicate
script with a debug print, a demo scene and three logo images.

### Stage 0
Contracts, config, 5 hero kits, 4 autoloads, 7 physics layers, 25 input actions, parse check, viewer and style normalizer are in `aether/`.
Texture streaming is on (`rendering/textures/streaming/enabled=true`). `run/main_scene` is unset. `tools/style_normalizer.gd` differs from
the contract copy by one condition: it tags `packs/mobs/imp.glb` and `puglin.glb` as `ABOVE_QUATERNIUS`.

### Custom models
| Model | Triangles LOD0/1/2 | Contents |
| :--- | :--- | :--- |
| `iron_man` | 23,202 / 11,644 / 8,258 | 65-joint UAL skeleton, 3 mark meshes, 9 sockets, 14 clips |
| `jarvis_companion` | 15,216 / 9,534 / 6,090 | 20 joints, 8 sockets, 6 clips |
| 16 gap props (11 MUST, 5 NICE) | 302 - 1,382 | static, catalog keys `custom.<name>` |

Two Iron Man clips do not use the sources suggested in ASSET_AUDIT section 2, which read as a leap and a crouched lunge:
`flight_cruise` = UAL1 `Jump_Loop` leaned 32 degrees, `flight_boost` = the glide phase of UAL1 `Swim_Fwd_Loop`, looped.
gltfpack cannot simplify many small hard-edged plates, so both characters generate a separate mesh per LOD and pass it through `lod.mjs` at 1.0.

### Open items for Pass 1B
See `HANDOFF_PASS1A.md`.
## Testing Agent Report (Pass 1A)

Full evidence: `iron_aether_swarm_pack\pass1_assets\PASS1A_VERIFY_REPORT.md`.

| Gate | Result | Exit |
| :--- | :--- | ---: |
| `asset-ledger.mjs verify` | UNTOUCHED=0, missing=0, stale=0 | 0 |
| `sync-packs.mjs --verify` / `sync-vfx.mjs` | 411/411, 0 to copy; VFX 377, 0 differs | 0 / 0 |
| `verify-kit-extras.mjs` | 2 broken (Superhero_Female), both RETIRED | 1 (expected) |
| `verify-glb --profile vcol` (iron_man, jarvis, custom, game copies) | 4/4, 4/4, 36/36, 26/26 | 0 |
| `verify-glb --profile pack` (mobs, anims) | 8/8 | 0 |
| `verify-png` (24 previews) | 24 VALID | 0 |
| `godot-import --parse` | import error_lines=0; PARSE CHECK failed=0 | 0 |
| `check-catalog.mjs` | CATALOG OK | 0 |
| `smoke-test.mjs` | SMOKE TEST PASS | 0 |
| Independent ledger audit | 788 SYNCED all mapped and present; 0 empty reasons; PLAN burn-down matches ledger | - |

Visual: iron_man flight_boost, jarvis prism_deploy_spread, _reports imp native, and gap props power_core, arc_turret, crystal_cluster all inspected: PASS.

Caveats: batch 4 is 377 SYNCED / 22 RETIRED (backlog said 390 / 9; explained above in this file). Not run: optional FBX import test, in-game smoke_test scene.
