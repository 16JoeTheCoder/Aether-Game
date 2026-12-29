# Gate batch (Wave 0) — decisions, build notes and Qwen hand-off

Assets: **`house_01`** (Medieval Village MegaKit cottage, 4 swap-in-place states) and
**`wolf_mutated`** (Ultimate Animal Pack wolf, stage 1, with dismemberment proof).
Pair: DeepSeek (build scripts, proportions, splits, colliders, LODs, budgets, metadata) → Qwen
(shapes that read well, materials, colour, wear, glow, poses; final say on looks).

## 1. File map

| What | Where |
| :--- | :--- |
| Build scripts + libs | `assets/tools/asset-pipeline/gate/` — `build_house_01.mjs`, `build_wolf_mutated.mjs`, `lib_gate.mjs` (PNG codec, colour mesh kit, GLB packer, gltfpack wrapper, LOD switch), `lib_megakit.mjs` (MegaKit glTF loader + texture sampler), `render_gate.mjs` (viewer renders + frame strips), `validate_gate.mjs` (gate validator) |
| Layer-1 intermediates | `assets/models/gate/house_01/`, `assets/models/gate/wolf_mutated/` (lod0, lod1, lod1_raw, limbs, dismembered, tscn copies, JSON) |
| Godot deliverables | `aether/assets/models/pairs/gate/house_01/`, `aether/assets/models/pairs/gate/wolf_mutated/` (GLBs + `.import`, `.tscn` scenes, `*.json` metadata, `*_validation.json`) |
| Renders | `assets/tools/asset-pipeline/gate/renders/` (house: `*_quad.png`, `*_iso.png`, `intact_lod1_iso.png`; wolf: `idle_quad/iso/side`, `lod1_quad`, `dismembered_quad/iso`, `limbs_quad`, and `wolf_clip_<clip>_strip.png` for all 9 clips) |
| Reports | `validate_gate.mjs` → `gate/validation_report.json` + per-asset `*_validation.json` (190/190 checks pass) |
| Notes | this file (`decision.md`) and `log.md` |

## 2. Material strategy (decided)

### house_01 — custom vertex-colour GLB (`verify-glb.mjs --profile vcol`), one shared material per state
- **Why:** the repo contract for custom models is `vcol` (every primitive has `COLOR_0`, zero textures,
  white `baseColorFactor`); `sync-to-godot.mjs` only accepts `vcol` GLBs, `verify-glb.mjs --profile vcol`
  passes, a building is one mesh + one material as the brief asks, four states swap without texture
  dependencies, and the whole building stays a single `res://.../*.glb` import with no sidecar PNGs.
- **How the MegaKit parts are used:** every kit `.gltf` is loaded read-only (`lib_megakit.mjs`), its
  base-colour PNGs (`Textures/T_*_BaseColor.png`) are decoded in Node and sampled at each triangle's UV
  centroid → flat per-face linear vertex colours, then graded in `kitColor()` (moss-stripe fix on
  `MI_RoundTiles`, darker tile/wood/plaster grade, ground-contact AO, eave shadow, noise). Geometry of the
  kit is untouched (no regrouping), only filtered/re-placed where a state needs breaks (roof hole, wall
  breach, collapsed roof, wall stubs, under-construction roof patch).
- **Real geometry added on top (all vertex-coloured, bevelled where visible):** 2-course stone plinth
  with individually jittered blocks + mortar core, 4 corner posts on stone pads, top belt beams, 8 corner
  braces, gable bargeboards + carved finials, 7 ridge-cap blocks, roof moss cushions, chimney cap + 2
  clay pots, door steps + threshold, flower boxes (foliage + flowers), iron lantern, barrel (lathe +
  hoops), bench, firewood stack, clay pots, scaffolding, ladder, floor frame/joists/boards, timber and
  brick stacks, rubble piles (stones, rocks, fallen tiles), charred rafters/studs/beams, hanging door,
  broken trestle table, attic shade board.
- **Roughness:** single material `roughnessFactor 0.8`, `metallicFactor 0` (inside 0.68–0.85).

### wolf_mutated — custom vertex-colour GLB (`vcol`) + ONE emissive accent material
- **Why:** the pack `Wolf.gltf` is already texture-less (4 flat-colour materials, no images), so baking
  those 4 materials into `COLOR_0` (fur gradient, paler underside/legs, dark paws/tail, muzzle mask,
  grime noise, glowing cyan eyes) keeps the pack body, skeleton and weights exactly as shipped and makes
  the GLB pass `--profile vcol`. A second material `wolf_glow` (white base, `emissiveFactor [0.28, 0.24, 0.70]`)
  is used only for the **crystals + eyes** (primitive 2) so the aether growths really
  emit in Godot; both materials validate under `vcol` (white factor, no textures). Material count 2.
- **Not remeshed, not subdivided, not retargeted:** body vertices/normals/weights are the pack's 1962
  tris / 3994 verts; only the unit scale (×0.62), vertex colours and new bone-welded pieces are added.
- **Honest weak point:** the base body is a low-poly pack mesh (1962 tris, faceted); the quality comes
  from attached pieces and colour, as the brief allows. Qwen can push the fur palette further.

## 3. house_01 — design

- Pivot: ground centre of the 4.0 × 6.0 m wall rectangle (wall centre planes x = ±2, z = ±3), door on **+Z**
  (bay x = 0..2, centre x = 1.0, clear opening x 0.42..1.58, 2.3 m high). Floor/plinth top y = 0.35,
  wall top y = 3.47, roof ridge y = 7.19, finial/chimney max 8.36 (intact/damaged).
- Kit parts: 10 wall panels (plaster/uneven-brick/window/door/wood-grid variants), `Roof_RoundTiles_4x6`,
  2 × `Roof_Front_Brick4` gables, `Window_Wide_Round1` + open/closed shutters, `DoorFrame_Round_WoodDark`,
  `Door_4_Round`, `Prop_Chimney`, `Prop_Crate`, `Floor_WoodDark` tiles (damaged/under-construction).
- **States (same footprint/pivot, each: one mesh, one material, one scene, 4–6 box colliders, LOD0 + LOD1):**

| State | LOD0 tris | LOD1 tris | Height | Composition / colliders |
| :--- | ---: | ---: | ---: | :--- |
| `under_construction` | 9753 | 3313 | 7.25 m | full plinth, floor joists + boards, 4 posts, 3 wall panels + stud framing, roof skeleton (ridge, 9 rafter pairs, purlins, battens), back-left tiled patch, front scaffold + ladder, timber/brick/stone stacks, trestle. 6 colliders; front door bay is open framing. |
| `intact` | 13351 | 6340 | 8.36 m | full kit + all trim, flower boxes, lantern, clutter, bench, wood pile. 5 colliders leave the door opening (x 0.42..1.58, z = 3) walkable. |
| `damaged` | 14668 | 8039 | 8.36 m | ragged roof hole (back-right) + charred rafters + attic shade, breached right-rear wall bay with splintered studs, door hanging open 42°, scorched tint around both breaches, fallen tiles, broken table inside, toppled crate. 6 colliders. |
| `destroyed` | 9864 | 2188 | 5.98 m | charred wall stubs cut by a noise height field, rear-left roof remnant sagging into the ruin, chimney stump, fallen ridge + rafters, foundation gaps, door flat on the ground, rubble field (72 stones/rocks + 33 tiles), charred joists/boards. 4 colliders (blockers). |

- **Far LOD:** not gltfpack-decimated LOD0 (flat-shaded vertex-colour faces are disconnected, so
  `gltfpack -si` only shaved 1–10%). Instead the builder authors LOD1 itself with `LOD1 = true` /
  `LOD.simple = true`: bevelled boxes → plain boxes, segment counts halved, detail pieces (braces, moss,
  finials collars, flower boxes, lantern, pots, half the rubble) dropped, heavy kit parts swapped for
  cheap stand-ins (chimney → box, pack door → 1 box + frame, pack window frame → glass pane, ridge caps →
  one box), then packed by **`gltfpack -noq -kn -km -si 1.0`**. Scenes show LOD1 from **45 m** via
  `visibility_range_begin = 45.0` on the LOD1 instance (`Node3D` range works in Godot 4.8; the scene
  reports 2 mesh nodes, only LOD0 renders at viewer distance).
- **Metadata:** `aether/assets/models/pairs/gate/house_01/house_01.json` — footprint (`5.52 × 7.58`
  incl. roof overhang, `wall_w 4.0`, `wall_d 6.0`), per-state height/size/bounds/triangles/colliders,
  `door_direction "+Z"`, `door_clearance`, `region_tag "temperate_village"`, `pivot`, `material`,
  per-state scene + GLB paths, `lod1_begin_distance_m 45.0`.

## 4. wolf_mutated — design

- Source: `assets/fresh untouched assets/ultimate animal pack/Wolf.gltf` (Quaternius, CC0). **51-joint
  skeleton, skin weights and all 12 pack clips kept**; scale ×0.62 baked into node translations, vertex
  positions, inverse bind matrices and animation translation tracks → **0.76 m wide** (body 0.66 +
  shoulder crystals) × **1.66 m** ear height × **3.44 m** nose-to-tail, forward **+Z**, pivot on the
  ground between the paws. 3948 tris LOD0 (body+attachments 3778 in primitive `wolf_vcol`, crystals+eyes
  170 in primitive `wolf_glow`), 1953 tris LOD1 (body only, `gltfpack -noq -kn -km -si 0.72`, same 51
  joints + all 9 clips). Scene `wolf_mutated.tscn`: LOD0 + LOD1 (`visibility_range_begin = 38.0`), 7 box
  colliders (torso, hindquarters, neck/head, 4 legs), 51-joint `AnimationPlayer` from the GLB.
- **Clips (required API names; reuse first, author only what is missing):**

| Clip | Kind | Length | Source / motion |
| :--- | :--- | ---: | :--- |
| `idle` | reused | 3.333 s loop | pack `Idle` |
| `stalk` | derived | 1.067 s loop | pack `Walk` + world-space deltas: neck/head lowered ~10°/8°/5°, head lifted 8° to keep eyes forward, tail lowered 11°/7°/5°, ears back 12°, body −3.5 cm crouch |
| `run` | reused | 0.567 s loop | pack `Gallop` |
| `howl` | **authored** | 3.2 s one-shot | Idle base keys + curve: brace, chest +3.5 cm, torso/neck 5°+15°+19°+13°, head +27° (muzzle to sky), tail tuck −15°, ears back 24°; hold 0.95–2.3 s with 5.5 Hz head tremor, slow yaw/roll sway, breathing; settle by 3.05 s |
| `charge` | derived | 0.567 s loop | pack `Gallop` + head/neck thrust low (−14°/−9°/−4°, head +9°), torso2 −4°, tail streaming +16°, ears flat, body −5 cm / +3 cm forward |
| `pounce` | reused | 0.933 s one-shot | pack `Gallop_Jump` |
| `hit` | reused | 0.667 s one-shot | pack `Idle_HitReact1` |
| `knockdown` | **authored from Death** | 1.6 s one-shot | pack `Death` resampled ×1.45 (collapse in 0.73 s), holds down, then a weak head/neck lift (head +17°, neck +9°/+7°, ears back, small body heave) at 0.82–1.52 s → downed but alive |
| `death` | reused | 1.067 s one-shot | pack `Death` |

- **Mutations (separate pieces welded rigidly, weight 1.0, to one bone; all in builder functions):**
  6 dorsal bone scutes + back-swept spurs (Torso3, Torso2, Torso2, Torso, Back, Back), 4 shoulder rib plates
  with spurs (Torso3/Torso2 ×2 sides), 4 tail scutes (Tail2/Tail4/Tail6/Tail7), 12 dark hackle mane
  tufts from crown to shoulders (Head/Neck3/Neck2/Neck1/Torso3), 7 aether crystals in two clusters
  (left shoulder Torso3/Torso2 ×4, rump Back ×3 — emissive primitive), 4 sabre fangs (Head), 10 claws
  (FF.L/R, FFB.L/R), 4 foreleg bone spurs (FrontUpperLeg.L/R), 3 raised flank scar ridges (Torso2).
  Attachments + caps = 1986 tris.
- **Dismemberment math (proved on the wolf; script = `build_wolf_mutated.mjs` → `buildDismemberment`):**
  - Regions by **dominant bone weight** of each vertex; triangle region = majority of its 3 vertices:
    `head` (Neck3, Head, Ears), `tail` (Tail1..8), `leg_front_l/r` (FrontShoulder/Upper/Lower + IKFrontLeg + FF),
    `leg_back_l/r` (BackShoulder/BackLeg/BackUpper/Lower + IKBackLeg + FFB), `body` (Body, Back, Torso..3, Neck1-2).
  - **Critical rig fact:** the paws are skinned to `IKFrontLeg.L/R`, `FF.L/R`, `IKBackLeg.L/R`, `FFB.L/R`,
    which are children of the armature root (not of the leg chain) and animated in every pack clip.
    Scaling only `FrontShoulder.L` would leave the paw behind → each leg's cut set includes its IK bones.
  - Cut table (all values in `wolf_mutated.json → dismemberment.limbs`):

| Limb | Cut bones (scale → 0.02) | Cap welded to | Socket (local, m) | Limb tris | Max collapse of chain verts | IK paw speck |
| :--- | :--- | :--- | :--- | ---: | ---: | :--- |
| `head` | Neck3 | Neck2 | 0, 1.245, 0.969 | 678 | 0.074 m | — |
| `tail` | Tail1 | Back | 0, 1.158, −0.501 | 518 | 0.117 m | — |
| `leg_front_l` | FrontShoulder.L, IKFrontLeg.L | Torso2 | 0.138, 0.896, 0.585 | 330 | 0.151 m | 0.107 m blob at (0.203, 0.134, 0.650), 0.77 m from socket |
| `leg_front_r` | FrontShoulder.R, IKFrontLeg.R | Torso2 | −0.138, 0.896, 0.585 | 326 | 0.106 m | same mirrored |
| `leg_back_l` | BackShoulder.L, IKBackLeg.L | Back | 0.133, 1.084, −0.377 | 320 | 0.181 m | 0.211 m blob at (0.212, 0.126, −0.635), 1.00 m from socket |
| `leg_back_r` | BackShoulder.R, IKBackLeg.R | Back | −0.133, 1.084, −0.377 | 320 | 0.181 m | same mirrored |

  - **Stump caps** (6, built by `buildCap`, colours in `CAPS`) are welded to the parent bone and sit
    *inside* the intact body; they become visible when the cut bones are scaled. Chain verts blend with
    the body (residual offsets above), so **leg caps on the back legs are slightly smaller than the
    blended collapse blob (cap radius 0.127–0.140 m vs 0.181 m collapse)** — in the proof render the
    visible result is acceptable because the collapsed verts are mostly hidden inside the torso; Qwen
    should enlarge/flatten the cap or add a fur/gore ruff to hide it cleanly.
  - **Ready-made static limbs:** `wolf_mutated_limbs.glb` — 6 static mesh nodes `limb_<region>` (+ cap at the
    cut end), each **pivot at its cut socket (0,0,0)**, so the game spawns one at `socket_local` and
    throws it. `wolf_mutated_dismembered.glb` is the visual proof: body triangles skinned with the cut
    bones at 0.02 (linear-blend skinning evaluated in the script, including seam blending) + the 6 limbs
    laid on the ground around it.
  - **Godot usage caveat (documented in metadata):** the pack clips carry scale tracks (=1) for every
    joint, so an active `AnimationPlayer` overwrites a bone pose scale. Set the cut-bone scales after
    animation (or strip/ignore scale tracks, or stick to the separate-limb mesh route). The IK-paw
    vertices collapse to the IK bone origin (speck 0.11–0.21 m radius of collapsed geometry at the old
    paw position) unless you also move those bones' pose position to the cut socket or hide limb regions
    with a separate mesh instance. This is the honest limit of the single-skinned-mesh route.

## 5. Qwen — where to edit (shape + material steps only)

**Edit only these files:** `build_house_01.mjs`, `build_wolf_mutated.mjs` (and the colour/primitive
helpers in `lib_gate.mjs` only if you need new primitives — keep existing signatures). After edits
re-run the two builders; splits, LODs, colliders, scenes, metadata and budget numbers regenerate.

### `build_house_01.mjs`
- **Palette:** `PALETTE` block (`const P = { … }`, near top; `timber`, `stone[]`, `roofTile`, `moss`, `leaf`, …).
- **Kit colour grade:** `kitColor()` (roof tile green→moss fix, darkening, AO, eave shadow, noise) and
  `scorchAt()`. Per-state extra tint callbacks are the `kitColor((col, mat, c) => …)` calls at the top of
  `buildDamaged()` and `buildDestroyed()`.
- **Shape builders (custom geometry):** `addStone`, `buildPlinth`, `buildPostsAndBeams`, `buildRoofTrim`
  (bargeboards, finials, ridge caps, moss), `buildChimneyTop`, `addGlassPane`, `buildFlowerBox`,
  `buildLantern`, `addBarrel`, `addBench`, `addWoodPile`, `addPot`, `addRubblePile`, `addAtticShade`.
- **State composition:** `buildIntact()`, `buildDamaged()`, `buildDestroyed()`, `buildUnderConstruction()`
  (kit part placement, damage cut filters `holeRadius`, `stubH`, `gapMask`, roof remnant transform `sag/lean/drop`,
  clutter placement).
- **Far LOD substitutions:** `addKitLod()` + the `LOD1` guards inside the helpers.
- **Do NOT touch:** `LAYOUT` numbers (footprint/pivot/collider metadata derives from them), collider
  arrays returned by each state, `tscn()`, `main()` output/metadata code, `vertex/tri budget checks`,
  gltfpack call. Adding triangles is fine up to 15 000 per state (current: intact 13 351, damaged 14 668
  — damaged has only ~330 tris headroom, so remove something if you add).

### `build_wolf_mutated.mjs`
- **Palette:** `W` + `CRYSTAL` near the top.
- **Fur painting:** `bodyColour(matName, p)` (gradient, mask, paws, tail tip, grain noise).
- **Mutation shapes:** `buildBoneArmor()`, `buildHackles()`, `buildCrystals()`, `buildFangsAndClaws()`,
  `buildScars()` — all authored in **pre-scale wolf coordinates** (+Z forward, +Y up, +X = wolf's left),
  scaled by `S = 0.62` on emit. `addCrystal` palette = `CRYSTAL`.
- **Stump caps:** `CAPS` table (position `at`, `radius`, `rot`, parent `bone`) + `buildCap()` colours.
- **Proof layout:** `PROOF_LAYOUT` (where each limb lies around the body in the proof GLB).
- **Clips:** `buildClips()` — deltas for `stalk`, `charge`, `howl`, `knockdown` (`pitch/roll/yaw`
  world-space helpers; positive `pitch` = nose up). Even though clips are "animation", they live in the
  script's authored-motion step and re-run with the build.
- **Do NOT touch:** `S`, `REGIONS`, `CUTS`, `CUT_SCALE`, `loadBody()` skin/weight handling,
  `makeClip()`/`writeSkinnedWolf()`/`GlbOut`, `buildDismemberment()`, `wolfScene()`, metadata writer,
  gltfpack call, `member`/primitive split (vcol body + glow).

### What is weak / placeholder-looking right now (Qwen: fix these first)
1. **House roof tiles** still read bright orange under the studio key light (texture avg is (178,84,48));
   grade deeper weathered red-brown, more value variation, fewer green faces. **Roof moss cushions**
   read as flat light-green patches — restyle (darker, smaller, tucked into tile valleys) or drop.
2. **Right/left side windows** are plain dark glass quads with thin mullions (no thick timber frame);
   add frames/sills/shutters or place the pack `Window_T*` frames (watch the 15k budget; drop lower-value
   clutter tris like the far pot/plank/one moss patch if needed).
3. **Destroyed state:** the roof remnant reads as a floating sail with a long fan of exposed rafters
   under it; the back wall stub is a large flat plaster "tombstone". Trim the remnant's rafters, cut
   the stubs lower/add rubble and charred beam ends on the cut edges, strengthen the soot gradient.
4. **Damaged state:** the roof hole is small from afar and the breached right wall reads best only
   from the side — enlarge the hole slightly, add more charred splinters/tiles on the right side.
5. **Wolf hackles** read as thin black thorns rather than fur — thicken/recurve or add a second row;
   **bone plates** are small cream spikes, could be chunkier scutes; **caps** need gore/fur styling and
   the back-leg caps enlarged (see table); **fangs** could be more prominent; **fur** is fairly uniform
   dark brown-grey — push contrast between dorsal, flank, belly and legs.
6. **Wolf `stalk`** tail is still carried fairly high (the `Walk` clip raises it); `knockdown` head-lift
   is subtle in the strip — if you change `howl/knockdown` curves, re-render the strips.

## 6. Rebuild / render / validate (exact commands, run from the worktree root)

```powershell
# 1. rebuild both assets (writes layer-1 + Godot folders, scenes, metadata, LODs)
node assets\tools\asset-pipeline\gate\build_house_01.mjs
node assets\tools\asset-pipeline\gate\build_wolf_mutated.mjs
#    (add --no-lod to either builder for fast look-dev; --stats on house prints per-section tri counts)

# 2. re-import into Godot (needed after any GLB change; never delete aether\.godot)
godot --headless --path aether --import

# 3. renders (viewer.tscn; ~5 min for everything)
node assets\tools\asset-pipeline\gate\render_gate.mjs all
#    or: ... render_gate.mjs house | wolf | clips [--only howl]

# 4. validation (exit 0 = all checks pass; writes validation_report.json + per-asset *_validation.json)
node assets\tools\asset-pipeline\gate\validate_gate.mjs

# 5. standalone contract checks
node assets\tools\asset-pipeline\verify-glb.mjs --profile vcol aether\assets\models\pairs\gate\house_01 aether\assets\models\pairs\gate\wolf_mutated
```

Viewer facts: the wolf renders **without `--vcol`** (native materials keep the emissive glow; COLOR_0 is
still used and audited as `color0_surfaces=2/2`), the house renders **with `--vcol`**. `render_gate.mjs`
already passes the right flags. On Windows `godot` is a `.cmd` shim, so the render script spawns it
through the shell.
