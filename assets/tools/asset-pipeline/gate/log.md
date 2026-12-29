# Gate batch log — DeepSeek pass (2026-12-28)

Worktree `C:\Users\Josef\Documents\Aether-Game-worktrees\gate`, branch `gate/house-wolf`.
Scope: approval-gate Wave 0 — one house (`house_01`, 4 states) + one mutated wolf (`wolf_mutated`,
stage 1) end to end. Qwen (second pass) not started.

## What was built, in order

1. **Read the briefs** — `gate/MODEL_TEAM.md`, `AGENTS.md`, `assets/AGENTS.md`, `ASSET_REUSE_PLAN.md`,
   `assets/tools/asset-pipeline/README.md`, `lib/glb.mjs`, `lib/props.mjs`, `lib/meshkit.mjs`,
   `sync-to-godot.mjs`, `verify-glb.mjs`, `aether/tools/viewer.gd`.
2. **Probed the source packs** (read-only):
   - MegaKit: 176 glTF modular parts, 2 m grid, walls 2.00 × 3.12 m (exterior = local +Z, double sided),
     `Roof_RoundTiles_4x6` 2520 tris (5.51 × 4.23 × 7.57 m), gables `Roof_Front_Brick4`, 6 base-colour
     PNGs + Glass/Metal/Vine without PNG (palette fallbacks).
   - `Wolf.gltf`: 53 nodes (51 joints + mesh + armature), 4 primitives, 1962 tris, 3994 verts, **no
     textures** (4 flat-colour materials), 12 clips × 153 channels at 30 fps, bind bbox 1.065 × 2.681 ×
     5.553 m (huge, scaled ×0.62).
3. **Wrote `lib_gate.mjs`** — PNG decode/encode (zlib, 8-bit), colour math (sRGB↔linear), `ColourMesh`,
   watertight chamfered `addBox` (44 tris: 6 faces + 12 edge chamfers + 8 corners; fixed an early
   duplicated-chamfer bug that inflated every box to 68 tris), `addBeam`, `addSpike`, `addBlob`,
   `addCrystal`, `addTube`, GLB packer with one shared white PBR material, `gltfpack` wrapper,
   `LOD.simple` far-LOD switch.
4. **Wrote `lib_megakit.mjs`** — loads kit glTFs, samples base-colour PNG per triangle UV centroid,
   places parts (rotY/mirror/translate), optional per-triangle filter + world-space colour filter.
5. **Built `house_01`** (`build_house_01.mjs`): 4 states from MegaKit walls/roof/gables/door/chimney
   plus custom bevelled geometry (plinth stones, posts, beams, braces, bargeboards, finials, ridge caps,
   moss, chimney cap+pots, steps, flower boxes, lantern, barrel, bench, wood pile, pots, scaffolding,
   ladder, joists/boards, stacks, rubble, charred rafters, attic shade). Iterated with quad/iso renders:
   - v1 (kit only): good proportions; 6323 tris for 2 walls + roof + door + chimney.
   - v2 full states: 17.5k / 19.1k / 13.0k / 14.9k tris → over budget; fixed duplicated box chamfers
     (68→44 tris), widened plinth stones, trimmed lantern/woodpile/bench/flower boxes/double barrel/
     floor tiles/ridge caps/moss, restyled destroyed roof remnant (rear-left sagging chunk instead of
     floating wing), added `--stats` section counters.
   - v3 colour grade: roof tiles deeper red-brown, wood/plaster darker, moss tone for green texture
     stripes, base palette darkened.
   - v4 far LOD: gltfpack `-si 0.42` on LOD0 only shaved 1–10% (flat-shaded faces are disconnected) →
     builder now authors LOD1 itself (`LOD1`/`LOD.simple`: plain boxes, halved segments, detail pieces
     dropped, heavy kit parts swapped) + `gltfpack -noq -kn -km -si 1.0`; added LOD1 door stand-in box
     after the LOD1 iso render showed an empty doorway.
6. **Built `wolf_mutated`** (`build_wolf_mutated.mjs`): source skeleton/weights/clips kept, scale ×0.62
   baked through translations/mesh/IBM/animation tracks; fur vertex colours; 12 hackle tufts, 6 dorsal
   scutes + spurs, 4 shoulder rib plates, 4 tail scutes, 7 emissive crystals, 4 fangs, 10 claws, 4 bone
   spurs, 3 flank scars, 6 stump caps; 9 clips (`idle/stalk/run/howl/charge/pounce/hit/knockdown/death`);
   own GLB writer (skinned, 2 primitives, 51 joints, 9 animations); LOD1 = body only via gltfpack
   `-si 0.72` (keeps 51 joints + all 9 clips); dismemberment: region split, cut table, LBS-evaluated
   proof GLB, static limbs GLB, scene + metadata + validator.
7. **Validator** (`validate_gate.mjs`): 190 checks (GLB vcol contract via `lib/glb.mjs`, budgets,
   material counts, primitives, roughness, bounds/pivot/footprint, metadata↔GLB numbers, scene wiring +
   collider counts, door-opening clearance test, wolf skeleton identity vs source, required clips +
   durations, limb pivots at sockets, proof/limbs files, render PNGs). `190/190 passed`, exit 0.
8. **Renders** (`render_gate.mjs`): house 4 × quad + 4 × iso + LOD1 iso; wolf idle quad/iso/side, LOD1
   quad, dismembered quad/iso, limbs quad; 9 clip strips (5 side frames each, 426×266 per frame, 2 px
   separators). All opened and inspected.

## Real numbers (from `validation_report.json` / metadata)

| Asset | File | Tris LOD0 | Tris LOD1 | Materials | Size / height | Notes |
| :--- | :--- | ---: | ---: | ---: | :--- | :--- |
| house_01 | `house_01_under_construction_lod0/lod1.glb` | 9753 | 3313 | 1 | 6.55 × 7.25 × 8.07 m | 6 colliders |
| house_01 | `house_01_intact_lod0/lod1.glb` | 13351 | 6340 | 1 | 6.34 × 8.36 × 7.66 m | 5 colliders, door walkable |
| house_01 | `house_01_damaged_lod0/lod1.glb` | 14668 | 8039 | 1 | 6.60 × 8.36 × 7.87 m | 6 colliders |
| house_01 | `house_01_destroyed_lod0/lod1.glb` | 9864 | 2188 | 1 | 6.40 × 5.98 × 7.48 m | 4 colliders |
| wolf_mutated | `wolf_mutated_lod0.glb` | 3948 (body+att 3778 / glow 170) | — | 2 | 0.76 × 1.66 × 3.44 m | 51 joints, 9 clips, 7 colliders |
| wolf_mutated | `wolf_mutated_lod1.glb` | — | 1953 | 2 | same | body only, 51 joints, 9 clips |
| wolf_mutated | `wolf_mutated_limbs.glb` | 2492 | — | 1 | 6 nodes at origin | pivots at cut sockets |
| wolf_mutated | `wolf_mutated_dismembered.glb` | 4428 | — | 1 | body + 6 limbs laid out | LBS proof |

House LOD0 section counts (intact, `--stats`): walls 1207, roof+gables 3024, windows 856, door 1548,
chimney 938, plinth 2248, posts+beams 880, roof trim 808, steps 132, window dressing 738, clutter 972.
All 9 house GLBs (+ `_lod1_raw.glb` layer-1 intermediates) and 4 wolf GLBs pass
`verify-glb.mjs --profile vcol` (9/9 and 4/4).

## Checks — PASS/FAIL

| Check | Result |
| :--- | :--- |
| `verify-glb.mjs --profile vcol` on house_01 (8 GLBs) and wolf_mutated (4 GLBs) | PASS 12/12 |
| `validate_gate.mjs` (190 checks incl. renders) | PASS 190/190, exit 0 |
| house budgets ≤ 15 000 tris per state (LOD0) | PASS 9753 / 13351 / 14668 / 9864 |
| house one mesh / one primitive / one material / roughness 0.8 | PASS (all states) |
| house far LOD lighter + grounded + same height | PASS (LOD1 23–55% of LOD0) |
| house pivot at ground & footprint centre; metadata height = bounds | PASS (min y = 0.000 all states) |
| house colliders leave door opening (x 0.42..1.58, z = 3) walkable | PASS (intact, damaged, under_construction) |
| house scenes instance LOD0+LOD1, `visibility_range_begin = 45.0`, collider count = metadata | PASS |
| wolf budget ≤ 15 000 | PASS 3948 |
| wolf materials ≤ 2 (vcol body + emissive accent), roughness 0.78 / 0.60 | PASS |
| wolf keeps 51-joint skeleton in source order | PASS (names identical to Wolf.gltf) |
| wolf 9 required clips present, durations match metadata | PASS |
| wolf pivot at ground (min y −0.006), size 0.76 × 1.66 × 3.44 | PASS |
| wolf LOD1 lighter (1953) + keeps 51 joints and 9 clips | PASS |
| limbs GLB 6 nodes, tri sum = cut table, origin inside every limb bound box | PASS |
| dismembered proof GLB 7 meshes, grounded | PASS |
| renders: 9 house PNGs, 6 wolf stills, 9 clip strips valid PNGs | PASS |
| visual inspection of every render (see notes below) | PASS with weak points listed in `decision.md` §5 |

## Render inspection notes (opened every PNG)

- `house_01_intact_quad/iso`: reads as a lived-in timber/plaster cottage (door, window + shutters,
  flower boxes, lantern, crate, bench, chimney, finials, stone plinth); LOD1 hidden at viewer distance
  (scene reports 2 mesh nodes, 1 visible); `house_01_intact_lod1_iso`: simpler but coherent, door
  stand-in added after first LOD1 render showed a hole. **Weak:** roof still orange-ish; right/left
  window glass quads unframed; moss patches flat.
- `house_01_damaged_quad/iso`: roof hole with charred rafters + dark attic visible, door hanging open,
  breached right-rear wall with splintered studs, scorch tint, fallen tiles. **Weak:** hole small from
  front; breach mainly visible from the side.
- `house_01_destroyed_quad/iso`: rear-left sagging roof remnant, charred stubs, chimney stump, fallen
  ridge + rafters, door on the ground, 72 rubble pieces + 33 tiles, joists/boards. **Weak:** roof
  remnant rafters fan out and the remnant reads a bit sail-like; back wall stub is a flat plaster shape.
- `house_01_under_construction_quad/iso`: very readable frame: plinth, joists/boards, posts, 3 panels,
  stud framing, full rafter/purlin/batten skeleton, tiled patch, scaffold + ladder, materials stacks.
- `wolf_mutated_idle_quad/iso/side` (native materials): dark charcoal/brown wolf with paler belly/legs,
  hackle mane from crown to shoulders, cream bone spurs along spine and tail, lavender/violet emissive
  crystal clusters (left shoulder, rump), sabre fangs, glowing cyan eye, dark claws. Body is clearly the
  pack low-poly base; reads well at viewer distance. **Weak:** hackles thin, bone plates small, caps
  brown-red blobs, fur contrast modest.
- `wolf_mutated_lod1_quad`: clean body-only wolf, all clips/rig intact.
- `wolf_mutated_dismembered_quad/iso`: head, tail and 4 legs removed, body stump caps exposed (neck,
  tail base, shoulders, hips), limbs resting on the ground around the body. **Weak:** caps look like
  plain gore discs (no fur ruff/teeth), back-leg caps slightly smaller than the LBS collapse blob.
- `wolf_mutated_limbs_quad`: 6 limbs all at origin (pivots at sockets) — head fills the frame, the
  other limbs sit behind/inside; fine as a parts file, the dismembered GLB is the readable proof.
- Clip strips (side view, 5 frames each):
  - `idle` — subtle breathing/weight shift, matches pack Idle.
  - `stalk` — low head/neck prowl walk, tail still fairly high (pack Walk carries it high).
  - `run` — pack Gallop, full stride cycle visible.
  - `howl` — stand → chest up, head thrown back, muzzle to the sky → hold with tremor → settle. Reads clearly.
  - `charge` — gallop with head thrust low/forward, tail streaming horizontally, ears flat.
  - `pounce` — gallop → gather/crouch → leap → stretch → land (pack Gallop_Jump).
  - `hit` — recoil and recover (pack Idle_HitReact1).
  - `knockdown` — fast collapse onto the side at 0.22, down at 0.4–0.85 with a weak head lift (subtle in strip).
  - `death` — rear/lurch, twist and fall, stays down (pack Death).

## Issues hit and fixed

- `addBox` produced 0 triangles at first (indexing bug in corner helper) and then 68 tris/box (duplicate
  chamfer strips) → rewritten: 44 tris, watertight (0 open edges), volume verified 0.9857 for a 1 m cube
  with 0.05 chamfer.
- `build_destroyed` first transform treated roof-local Y as world Y → geometry −1.14 m below ground;
  fixed to rotate roof-local height about the wall top; rubble/moss below y=0 now snapped to 0.
- gltfpack `-si 0.42` did not meaningfully decimate the flat-shaded LOD0 → authored LOD1 in the builder.
- Wolf: `writeSkinnedWolf` LOD path passed attachment triangles against a body-only vertex slice (fixed
  filter `!t.bone`); IBM computation simplified (rest scales are all 1 → rigid inverse); cap meshes were
  double-scaled (fixed: caps authored pre-scale, scaled on emit); proof layout sank limbs underground
  (now each limb is auto-dropped onto the ground after rotation); footprint width is 0.76 m (body 0.66
  + shoulder crystals) and is now measured from the built bounds instead of hard-coded.
- `render_gate.mjs` initially failed to spawn `godot` from Node (`.cmd` shim on Windows) → spawn with
  `shell: true`.
- Validator initially expected body width 0.66 and grounded limbs GLB → corrected: limbs are pivoted at
  cut sockets (checked as "origin inside limb bounds"), footprint compared to measured bounds.

## Still open / handed to Qwen

See `decision.md` §5 for the prioritised weak-point list, exact edit points and "do not touch" list.
No blockers; nothing outside `assets/tools/asset-pipeline/gate/`, `assets/models/gate/`,
`aether/assets/models/pairs/gate/` and `assets/tools/asset-pipeline/gate/renders/` was modified.

---

# Qwen visual pass addendum (2026-12-28, rounds 2–3)

Full render inspection of every gate PNG (house 4 states quad+iso, intact LOD1 iso, wolf quad/iso/
side/LOD1/dismembered/limbs + 9 clip strips), then two fix rounds. Renders re-generated from the
final GLBs (`renders/`), house with `--vcol`, wolf native emissive.

## Round 2 (after baseline inspection)
- **house destroyed:** chimney shaft snapped at 1.62 m above the ruin floor (was a full-height
  monolith) with jagged filter cut + ruined cap stones + 3 charred brick lips; soot tint strengthened
  with a vertical rise gradient + ash dusting at the feet + fine mottling; back-LEFT stub got the
  same dressing the back-right had (brick core along the snap, 2 charred stud ends, foot rubble);
  5 soot streak boxes on the back wall faces; second collapsed roof plane (right-slope patch tipped
  28° onto the mound, eave buried in rubble, upper edge propped on 3 charred stubs — no floating
  sail); ash bed blob under the main scatter; rubble darken 0.5→0.62, blob soot mix 0.6→0.85,
  fallen-tile soot floor 0.3.
- **wolf:** stalk tail deltas deepened (Tail1–8 −44…−8°) + deeper crouch; flank rust mix 0.5→0.62.

## Round 3 (after round-2 inspection)
- **house destroyed:** stubs cut 0.2–0.3 m lower (back-left +0.25, left 0.05/−0.35) so less clean
  plaster face survives; roof remnant drop −1.42→−1.62 to keep contact with the lowered stubs;
  left-wall interior face got 4 soot streaks + 6 exposed stone patches; chimney stump got 3 charred
  face streaks + a dedicated scorch centre (−1.15, 1.5, −1.6) r 1.35. Destroyed 12 508/15 000 tris.
- **wolf:** stalk tail-tip curl removed (Tail6–8 −24/−20/−16°) — tail now streams low behind.

## Validation
- `validate_gate.mjs` **190/190 PASS**; `verify-glb --profile vcol` **12/12 PASS** (house + wolf).
- Tris: uc 9753/3313, intact 13851/6460, damaged 14933/8092, destroyed 12508/2999; wolf 5048/2148.

## Per-asset result (final renders, all PNGs opened and inspected)

- **house_01 PASS** — intact / damaged / under_construction / destroyed quads+isos, intact LOD1 iso.
  Destroyed reads as a causal burned collapse (no sails, graded sooty rubble, dressed stubs);
  damaged hole/breach/hanging door read; intact roof weathered red-brown with framed side windows.
- **wolf_mutated PASS** — quad/iso/side, LOD1 (crystal signature kept), dismembered proof + limbs,
  all 9 clip strips. Stalk tail streams low; howl/knockdown/death read; mutations flush at extremes.

## Continuity audit (states as causal sequence)
- Same LAYOUT wall planes/panels in all states; destroyed stubs are the intact walls cut by `stubH`;
  scorch centres identical damaged→destroyed (breach 2.15,1.70,−2.0 r 2.0→2.2; roof hole
  1.25,5.52,−2.05 r 1.9→2.4); door closed → hanging 42° → flat at (0.72,0.34,3.55); roof hole debris
  falls to (1.3,−2.3) in destroyed; chimney intact 7.77 m → snapped stump 2.4 m at same (x,z).
- Bounds stay inside the intact footprint envelope; destroyed pivot check passes (190/190).

## Still weak (handed on)
- Studio key + tonemap lifts dark albedo strongly: destroyed stubs read lighter than their vertex
  colour (76,59,50 sRGB albedo). Dressing carries the ruin read; a future lighting-side pass could
  add per-state exposure, out of scope here.
- Wolf base body remains the pack's 1962-tri faceted mesh (contract: no remesh).
