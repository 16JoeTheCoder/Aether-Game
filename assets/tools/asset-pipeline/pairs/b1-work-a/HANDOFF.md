# HANDOFF — Pair B (Work) Wave 1 first half · DeepSeek pass

**Status: `forge` and `aether_mine` DONE and validated (185/185 checks). `refinery` NOT BUILT** (DeepSeek
discount window closed at 13:00). Everything is committed and pushed on branch `pass1/b1-work-a` (commits
`d4b5d87`, `e16cd1d`, `e6cf011` + this docs commit).

## aether_mine (added after the first hand-off — build_aether_mine.mjs, same rebuild/validate commands)
- 6 × 4 m rock-face + tunnel module, mouth on +Z: dark walkable tunnel (x ±1.28, 2.9 m high, back z −2.3)
  with 2 timber sets and 5 aether crystal clusters (blue + violet), timber portal at z 1.5 (posts x ±1.62,
  3.5 m, lintel at 3.82, knee braces, king post + cap beam, 5-plank tilted awning, crystal sign board, iron
  lantern, iron straps, stone pads), 20 jittered rock blobs forming the mound (crown to ~7.0 m) + back fill,
  two MegaKit `Wall_UnevenBrick_Straight` wing walls at x ±2.65, z 1.25 with plinths/caps/iron rings,
  flank crystals, narrow-gauge track (gauge 0.62) from z 0.9 to 5.6 with sleepers + buffer stop, loaded mine
  cart at (0, 0.15, 3.15), crates/barrels/ore heap/timber stack.
- Numbers (LOD0/LOD1 tris, colliders, bounds min→max, height):
  under_construction 5976/1372, 6 col, [−5.20,0,−3.42]→[5.21,6.92,5.70], 6.92 m (portal frame + king post,
  wings: left built + right stud frame, sparse rock boulders, sleepers only to z 3.5 + rails 3.5→5.6, rail
  stack, scaffold right, ladder left, no cart, no awning); intact 7694/1748, 6 col, [−5.01,0,−3.53]→[5.12,
  7.04,5.71], 7.04 m; damaged 6918/1250, 7 col, [−5.22,0,−3.39]→[5.10,7.00,5.71], 7.00 m (left post leaning
  7.5°, lintel tilted/dropped, awning 3 planks, left wing breached, cart tipped 7° + shifted, fallen planks,
  rubble, extra crystals, scorch); destroyed 7511/1179, 5 col, [−5.48,0,−3.55]→[5.39,3.69,5.90], 3.69 m
  (mound slumped, wings stubs, left post snapped low, right post toppled, lintel fallen diagonally across the
  mouth, cave-in rocks block the tunnel, bent/broken track, twisted rail, smashed cart on its side with ore,
  spilled crystals, rubble).
- Cheeks: `verify-glb --profile vcol aether_mine` 8/8 PASS; `validate_pair.mjs` 185/185 PASS; one spot
  render `renders/aether_mine_intact_spot_quad.png` inspected — reads as a timber-framed mine adit in a rock
  mound with a dark crystal-lit tunnel, track + cart, brick wings, crates. Weak points for Qwen:
  1. rock blobs are spiky and quite blue/violet (jitter 0.74–1.22 + strong aether bounce in `addRock`) —
     calm the jitter, grade more grey-slate with a subtler violet under-light; 2. back view shows the flat dark
     blue back wall of the tunnel box poking through the rock at z ≈ −2.3 — add 2–3 rear rocks or lower tone;
  3. brick wing walls read pale/cream next to the dark rock (`kitTint matGrade`), 4. tunnel interior is very
     dark blue except the crystals — check it reads at 60 m; 5. under_construction/damaged/destroyed unrendered.
- Validator note: `aether_mine` centre tolerance is 1.35 m (track exit to z 5.7 + tunnel back z −3.5 make the
  bounds centre sit at z ≈ 1.1–1.25; pivot is still the footprint centre x=0, z=0).

## refinery — NOT BUILT
See `decision.md` §6 + the spec at the bottom of this file (unchanged). Helpers `addVat`, `addPipe`,
`addCrystalCluster` are ready in `lib_pair.mjs`; `validate_pair.mjs` already lists `refinery` (6 × 6).

## Delivered
- `assets/tools/asset-pipeline/pairs/b1-work-a/`: `lib_gate.mjs`, `lib_megakit.mjs` (copies, paths fixed),
  `lib_pair.mjs` (shared part kit + Fantasy Props sampler + emitter), `build_forge.mjs`, `validate_pair.mjs`,
  `decision.md`, `log.md`, `HANDOFF.md`, `validation_report.json`, `validation/`, `renders/forge_intact_spot_quad.png`.
- `assets/models/pairs/b1-work-a/forge/`: layer-1 intermediates (lod0, lod1, lod1_raw, tscn, forge.json).
- `aether/assets/models/pairs/b1-work-a/forge/`: 8 GLBs + 8 `.import`, 4 `.tscn`, `forge.json`,
  `forge_validation.json`. Re-imported with `godot --headless --path aether --import`.
- Numbers (LOD0/LOD1 tris, colliders): under_construction 9552/3628 (6), intact 14978/6212 (6), damaged
  14795/5340 (7), destroyed 8887/2941 (5). Heights 8.37 / 11.05 / 9.59 / 6.70 m. `verify-glb --profile vcol`
  8/8; `validate_pair.mjs` 93/93 PASS exit 0. 15k budget respected on every state (no exception used).

## Rebuild (from worktree root `C:\Users\Josef\Documents\Aether-Game-worktrees\b1-work-a`)
```powershell
node assets\tools\asset-pipeline\pairs\b1-work-a\build_forge.mjs
godot --headless --path aether --import
node assets\tools\asset-pipeline\pairs\b1-work-a\validate_pair.mjs
node assets\tools\asset-pipeline\verify-glb.mjs --profile vcol aether\assets\models\pairs\b1-work-a\forge
```
Qwen: edit `build_forge.mjs` (palette `P`, `buildForgeStack`, `buildFurnaceMouth`, `buildRoofTrim`,
`addAnvilSign`, `addQuenchTrough`, `addSmithBench`, `addShell`, the four `build*` state builders) and re-run
the three commands above. Do not edit `emitAsset`, collider arrays, `LAYOUT`, metadata, or `lib_pair.mjs`
signatures. Visual weak points: `decision.md` §4.

## To finish the slice (next worker or Qwen)
`lib_pair.mjs` already provides: `addRailTrack`, `addMineCart`, `addVat`, `addPipe`, `addCrystalCluster`,
`addAnvilLog`, `addRubblePile`, `addPlinth`, `addPostsAndBeams`, `addGlassPane`, `addVat` (broken/soot options),
`PAL.aether` / `PAL.aetherViolet` / crystal glow colours, `emitAsset`, `kitTint`, `scorchAt`, `charTint`.
`validate_pair.mjs` already lists `aether_mine` (wall rect 6 × 4) and `refinery` (6 × 6) and validates them
automatically once `aether/assets/models/pairs/b1-work-a/<id>/<id>.json` exists.

1. **`build_aether_mine.mjs`** (6 × 4 m wall rect, portal + track exit on +Z, footprint spill allowed to ±0.8
   centre): timber mine portal (two heavy posts, lintel, king-post truss, plank awning), rock face/mound of
   jittered `addBlob` dark rock with a walkable mouth (opening ≈ x −1.3..1.3, 3.0 m high) and a dark tunnel
   interior box + `addCrystalCluster` in `PAL.aether`; `addRailTrack` on +Z from the mouth out to ~z +5.5;
   `addMineCart` (load `'crystal'`) on the rails; flanking MegaKit `Wall_UnevenBrick_*` retaining wings +
   props (`Pickaxe_Bronze`, `Lantern_Wall`, `Crate_Wooden`); states: under_construction (posts + lintel frame,
   rock pile, partial rails, scaffold), intact, damaged (leaning post, tipped cart, exposed crystals, rubble),
   destroyed (collapsed lintel blocking mouth, bent rails, smashed cart, scattered crystals, cave-in mound;
   colliders block the mouth). Colliders: left/right wings, posts, back rock, cart; intact/damaged mouth walkable.
2. **`build_refinery.mjs`** (6 × 6 m wall rect, roof `Roof_RoundTiles_6x6` + `Roof_Front_Brick6` gables at
   z = ±3, wallTop 3.42, ridge 8.31): brick MegaKit walls with door on +Z; two `addVat` copper/iron stills
   (r ≈ 1.05, h ≈ 6.0) at x ±3.6, z ≈ −1.2 rising to ~8.6 m, `addPipe` lines from the vat domes to a central
   roof-ridge crystal converter (`addCrystalCluster`, `PAL.aether` + violet) at ~9.8 m; front crystal hopper,
   crates of raw ore, barrels; states: under_construction (foundation, one vat half-height, roof skeleton +
   tiled patch, partial pipes, scaffold), intact, damaged (roof hole, one vat cracked/broken leaning, snapped
   pipe, crystal spill, smoke scorch), destroyed (vat stumps with broken shards, collapsed roof, stubs, rubble,
   pipes on ground, scattered crystals). Same `emitAsset` flow.
3. After each: run `validate_pair.mjs`, commit by name, push. Then merge `aether_mine`/`refinery` entries in
   `decision.md`/`log.md` and hand to Qwen for the visual pass + renders.

Note: `assets/models/pairs/b1-work-a/forge/forge_under_construction_lod1_raw.glb` etc. are raw pre-gltfpack
LOD1 intermediates (layer-1 only). Nothing outside `pairs/b1-work-a/`, `models/pairs/b1-work-a/`,
`aether/assets/models/pairs/b1-work-a/` was modified (plus the Godot import cache for the new GLBs).
