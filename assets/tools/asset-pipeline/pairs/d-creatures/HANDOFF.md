# Worker D — Creatures, Wave 1: HANDOFF

**Status: all 12 assets built + numerically validated (748/748 checks). Committed locally on
`gate/house-wolf` (4 commits: bull, stag, fox, husky). Push to `origin` was attempted 2× and failed at
the time of writing with `Could not resolve host: github.com` (DNS/network down on the PC) — re-run
`& 'C:\Program Files\Git\cmd\git.exe' push` when the network is back.**

No viewer renders and no `godot --import` were run in this pass (per instruction: numeric validation
only, Qwen does visuals + renders later). `.import` files for the 12 folders will be generated on the
next `godot --headless --path aether --import`.

## What is done (12 assets)

| Asset id | Source | LOD0 tris (body / glow / growth+caps) | LOD1 tris | Bones | Size W×H×L (m) |
| :--- | :--- | :--- | ---: | ---: | :--- |
| `bull_mutated_s1/s2/s3` | `Bull.gltf` | 3348 / 3866 / 4400 (s3: 4070 / 330 / 1982) | 2412 | 42 | 1.01–1.18 × 1.95–2.25 × 3.25–3.28 |
| `stag_mutated_s1/s2/s3` | `Stag.gltf` | 2984 / 3502 / 3984 (s3: 3654 / 330 / 1930) | 2048 | 38 | 0.78–0.97 × 2.23–2.44 × 2.58–2.60 |
| `fox_mutated_s1/s2/s3` | `Fox.gltf` | 2874 / 3416 / 3974 (s3: 3680 / 294 / 2126) | 1845 | 51 | 0.42–0.50 × 1.05–1.13 × 2.31 |
| `husky_mutated_s1/s2/s3` | `Husky.gltf` | 2946 / 3488 / 4046 (s3: 3736 / 310 / 2126) | 1913 | 49 | 0.45–0.64 × 1.45–1.49 × 1.77 |

Per asset, in `aether/assets/models/pairs/d-creatures/<asset_id>/` (mirrors in
`assets/models/pairs/d-creatures/<asset_id>/`):
`<id>.tscn` (LOD0 + LOD1 `visibility_range_begin = 38.0` + StaticBody3D with 7 box colliders),
`<id>_lod0.glb` (skinned, 2 primitives: vcol body + emissive crystals/eyes), `<id>_lod1.glb` (body
only via `gltfpack -noq -kn -km -si 0.72`, same joints + 9 clips), `<id>_limbs.glb` (6 static limbs,
pivots at cut sockets), `<id>_dismembered.glb` (LBS proof: collapsed body + limbs laid on the ground),
`<id>.json` (metadata: footprint, bounds, colliders, clips, stage scheme, dismemberment cut table,
budgets), `<id>_validation.json`.

- **Skeleton / skin / clips:** each animal keeps its own pack skeleton (joint names + order identical to
  the source), its skin weights, and its pack clips — no retarget, no remesh, no subdivision. Scale is
  baked (bull ×0.403, stag ×0.533, fox ×0.392, husky ×0.455) into node translations, vertices, IBMs and
  animation translation tracks.
- **Material path:** custom vertex-colour GLB (`verify-glb --profile vcol`) + one emissive accent
  material for crystals + eyes (emissiveFactor: bull ember `[.55,.20,.05]`, stag jade `[.08,.44,.36]`,
  fox violet `[.26,.22,.66]`, husky ice `[.10,.38,.70]`, scaled ×0.75/1.0/1.25 by stage, capped at 1).
- **Stage scheme** (`STAGE_GROW` 0.72 / 1.0 / 1.32 + piece counts):
  - **s1 touched:** 3 dorsal bone scutes + back-swept spurs, 3-shard shoulder crystal cluster, 1 tail
    scute, 1 flank scar, small fangs (canines), eye glow.
  - **s2 marked:** 5 scutes, 5-shard shoulder cluster + 2-shard rump cluster + 1-shard head crown,
    1 rib plate per side, 2 tail scutes, foreleg bone spurs, bigger fangs + claws (canines),
    2 scars, hackle mane 7 tufts (canines).
  - **s3 ascendant:** 7 larger scutes, 7-shard shoulder cluster (longer) + 3-shard rump + 3-shard head
    crown, 2 rib plates per side, 3 tail scutes, foreleg + hock spurs, biggest fangs/claws, 3 scars,
    hackle mane 10 tufts (canines), strongest glow.
- **Clips (all 9 required names in every asset):**

| Clip | Bull / Stag | Fox / Husky |
| :--- | :--- | :--- |
| `idle` | reused `Idle` | reused `Idle` |
| `stalk` | derived `Walk` (head/neck lowered ×0.72 / ×0.8, crouch, tail low) | derived `Walk` (prowl deltas) |
| `run` | reused `Gallop` | reused `Gallop` |
| `howl` | **authored** on `Idle` (skyward neck/head curve ×0.74 / ×0.86, tremor hold, settle, 3.2 s) | **authored** (×1.12 / ×1.08, 3.2 s) |
| `charge` | reused `Attack_Headbutt` (head-down rush) | derived `Gallop` (head low/forward, tail streaming) |
| `pounce` | reused `Gallop_Jump` | reused `Gallop_Jump` |
| `hit` | reused `Idle_HitReact1` | reused `Idle_HitReact1` |
| `knockdown` | **authored** from `Death` (×1.45 collapse + downed-alive head lift, 1.6 s) | same |
| `death` | reused `Death` | reused `Death` |

  (Pack clips not mapped — `Attack`, `Attack_Kick`, `Eating`, `Idle_2`, `Idle_Headlow`/`Idle_2_HeadLow`,
  `Idle_HitReact2`, `Jump_ToIdle` — are dropped to keep the files lean.)
- **Dismemberment (per asset, same method as the gate wolf):** regions by dominant bone weight →
  `head` (Neck3 + Head + Ears), `tail` (all Tail bones present), `leg_front_l/r`, `leg_back_l/r`,
  `body`. Cut bones: head `Neck3` (cap on Neck2), tail `Tail1` (cap on Back), front legs
  `FrontShoulder.L/R + IKFrontLeg.L/R` (caps on Torso2), back legs `BackShoulder.L/R + IKBackLeg.L/R`
  (caps on Back); shrink scale 0.02. Caps are ellipsoids welded to the parent bone, sized from the
  source body height and flattened along the collapse axis. Static limbs in `<id>_limbs.glb`; proof in
  `<id>_dismembered.glb`. Cut table, socket positions, collapse offsets and IK-paw speck data are in
  each `<id>.json → dismemberment.limbs`.

## What is left / weak (Qwen: visuals + renders)

- **No renders exist yet for these 12 assets** — build scripts place mutation pieces from *automatic
  bone-box anchors* (mesh bounds per bone), not from hand-tuned coordinates. First Qwen job: render
  four sides + clip strips (`aether/tools/viewer.tscn`, native materials so the glow shows; the house
  in `gate/` used `--vcol`) and check that scutes sit on the spine, crystals emerge from the shoulder/
  rump/skull (not floating), tail scutes sit on each species' tail, fangs sit at the muzzle, claws at
  the paws, scars touch the flank.
- Likely hot spots: **stag** antlers and **bull** horns (Head box includes them; head-crown crystals
  anchor on the back of the skull — bull horn tips should get bone sheaths/crystal tines for s2/s3),
  **fox/husky** tails (long/bushy tails: tail scutes + hackles may need moving/thickening), **bull**
  massive neck/shoulder (crystal cluster may be small relative to the body), cap sizes on the stag's
  slender neck.
- Clip motion is generic (same delta curves as the wolf scaled by species factors): bull/stag `howl`
  is a bellow curve on a heavy neck — verify the head clears the horns/antlers; `stalk` for bull/stag
  may read too much like plain Walk. `knockdown` head-lift is subtle.
- Fur palettes are set per species in `SPECIES` (bull rust-brown, stag tawny umber, fox red-orange
  with pale tail tip, husky grey/white with dark mask); contrast is modest — Qwen should push it.
- Eyes glow only where the pack material was classified `eye` (all four species have one such
  material); stag/bull eye-white/horn materials are painted pale/ivory.
- LOD1 is the body only (mutations dropped) and is identical for all 3 stages of a species — fine for
  38 m+, but if a stage must be recognisable far away, keep crystals in LOD1.

## Where to edit (Qwen)

`assets/tools/asset-pipeline/pairs/d-creatures/build_creature.mjs` (one generic builder for all 12):
- `SPECIES` — fur palette (`fur.dark/mid/light/pale/paw/tailTip/accent`), `bone` palette, `crystal`
  [dark, mid, light, tip], `emissive`, `glowCol`, `hackles/claws/fangs/hooves`, `heavy`, `howl`,
  `prowl`, `chargeFrom`, `targetH`.
- `bodyColour(matName, p)` — fur gradient / masks / grime / tail tip.
- Growth block inside `buildAsset` (`// MUTATION GROWTH`): dorsal scutes, hackles, rib plates, tail
  scutes, crystal clusters (shoulder/rump/head), fangs/claws/spurs, scars. Coordinates are **pre-scale
  source units** (+Z forward, +Y up, +X = animal's left), scaled by `S` on emit; `U = Hs / 2.68` is the
  size unit, `G = STAGE_GROW[stage]`.
- `CAPS` (computed from joints) and `makeCap()` colours.
- `buildClips` delta curves in `makeClip(...)` calls.
- Do NOT touch: `REGIONS/CUTS`, `SKIN_JOINTS` handling, `makePrimitive/writeSkinned`, dismemberment
  proof/LBS, `colliders`/`tscn`/metadata writers, `gltfpack` call.

## Rebuild + validate (from worktree root `C:\Users\Josef\Documents\Aether-Game-worktrees\gate`)

```powershell
node assets\tools\asset-pipeline\pairs\d-creatures\build_creature.mjs --species bull --stage all   # or species,stag,fox,husky / --species all
node assets\tools\asset-pipeline\pairs\d-creatures\validate_creatures.mjs                            # 748/748 checks, exit 0
godot --headless --path aether --import                                                              # only when Qwen imports for renders
& 'C:\Program Files\Git\cmd\git.exe' push                                                             # if the earlier DNS failure persists
```

Renders (Qwen, same viewer as the gate): e.g.
`godot --path aether res://tools/viewer.tscn -- --model res://assets/models/pairs/d-creatures/bull_mutated_s3/bull_mutated_s3.tscn --clip idle --time 0.5 --camera quad --out <abs>.png`
(native materials, no `--vcol`, so the emissive crystals/eyes show; re-use the strip composer from
`assets/tools/asset-pipeline/gate/render_gate.mjs` if useful).
