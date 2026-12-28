# HANDOFF — Pair B (Work) Wave 1 first half · DeepSeek pass

**Status: `forge` DONE and validated. `aether_mine` and `refinery` NOT BUILT** (DeepSeek discount window closed
at ~13:00 before they could be written). Everything is committed and pushed on branch `pass1/b1-work-a`.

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
