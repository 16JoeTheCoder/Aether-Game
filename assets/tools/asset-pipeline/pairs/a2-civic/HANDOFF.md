# HANDOFF - a2-civic (Pair A Homes, Wave 1 second half)

Time-boxed DeepSeek pass ended 12:54 (hard stop 13:00). Branch `pass2/a2-civic`, base `191f17e`.

## 1. State of the branch

Built, validated, committed and pushed (each its own commit):
- `elder_hall` - 4 states (12619 / 17851 / 17714 / 9507 tris; LOD1 3334 / 4687 / 4598 / 2061), budget 18000, 5-6 colliders.
- `tavern` - 4 states (10602 / 17604 / 17745 / 8511 tris; LOD1 2944 / 5633 / 5425 / 1811), budget 18000, 5-6 colliders.
- `healer_hut` - 4 states (9015 / 14798 / 11997 / 6897 tris; LOD1 2392 / 3644 / 3115 / 1497), budget 15000, 5-7 colliders.

Validation: `node assets/tools/asset-pipeline/pairs/a2-civic/validate_civic.mjs` -> PASS 3 assets, 426/426 checks.
`verify-glb.mjs --profile vcol` -> 24/24 GLBs PASS. No renders were run (numbers only) - Qwen spot-checks visually first.

NOT built: **`storehouse`** (not started before the stop). Everything else in scope is done.

## 2. For the afternoon pass: `storehouse` (squat fortified, big double doors, budget 15000)

All helpers exist in `lib_civic_parts.mjs` (`addQuoins` untested, `addPlankDoor`, `addSack`, `addBlockStack`,
`addTimberStack`, `addHangingSign` emblem `keys`, `addWallShield`, `addLodRoof`, `addKitLod`, `emitAsset`).
Copy `build_elder_hall.mjs` as the template (same skeleton: LAYOUT, `layWalls`, `dressWindows`, 4 `build*` fns,
collider tables, `meta`, `emitAsset`).

Proposed `L` (fits `Roof_RoundTiles_6x8` 3796 tris + `Roof_Front_Brick6` 656 tris):
`halfW 3, halfD 4, floorY 0.35, storey 3.12, wallTop 3.47, ridgeRise 4.89, ridgeTop 8.36, roofOverX 4.12,
roofOverZ 4.85, gableRise 4.38, roofKit 'Roof_RoundTiles_6x8', gableKit 'Roof_Front_Brick6', plinthH 0.175, budget 15000`.
Bays: front/back x = -2, 0, 2; sides z = -3, -1, 1, 3. Material all stone-brick: `Wall_UnevenBrick_Straight` /
`Wall_UnevenBrick_Window_Thin_Round` / `Wall_UnevenBrick_Window_Wide_Round` (70-160 tris each), centre front bay
`Wall_Plaster_Door_Round` + pack `DoorFrame_Round_WoodDark` (320).
Signature: **double doors** two `addPlankDoor` leaves w 0.92 h 2.3 (hinge x = -0.92 rotY 0, hinge x = +0.92 rotY 180,
`planks: 5, strapRows: 2, studs: false` -> ~880 tris both), stone jamb stacks + heavy lintel stone (`addStone`),
threshold slab; **corner buttresses** (`addQuoins`/stacked blocks at 4 corners, 3-4 courses), coarse 2-course plinth
(`stoneMin 1.0, stoneMax 1.6`), 4 corner posts + belt beams + braces, ridge caps + finials + bargeboards, moss 4.
Clutter: 4-5 `addSack` (stack of 3 + 2 loose), 1 pack `Prop_Crate` (230), 1 barrel, lantern, `keys` hanging sign on
the right of the door, small barred gable window + hoist beam with rope hook on the front gable. Target 12.5-14.5k
intact. Door clearance x -0.9..0.9, 5-6 colliders (back, left, right, front-left x -3.25..-0.92, front-right
x 0.92..3.25; optional sack/crate blocker outside). Same four states pattern as the hall (damaged: roof hole
back-left + right bay breach + one leaf hanging 55 deg; destroyed: stubs, remnant, fallen ridge, rubble, broken
quoin stacks; under_construction: plinth, joists, posts, 2-3 stone wall bays, roof skeleton, scaffold, block stacks).
After writing: run builder, `verify-glb`, `validate_civic.mjs storehouse` (checks auto-pick it up), commit, and add
it to `decision.md`/`log.md`.

## 3. Rebuild commands (for Qwen and the afternoon pass)

Run from `assets/` (i.e. `C:\Users\Josef\Documents\Aether-Game-worktrees\a2-civic\assets`):

```
node tools/asset-pipeline/pairs/a2-civic/build_elder_hall.mjs            # [--stats] [--no-lod]
node tools/asset-pipeline/pairs/a2-civic/build_tavern.mjs
node tools/asset-pipeline/pairs/a2-civic/build_healer_hut.mjs
node tools/asset-pipeline/verify-glb.mjs --profile vcol models/pairs/a2-civic/elder_hall models/pairs/a2-civic/tavern models/pairs/a2-civic/healer_hut
node tools/asset-pipeline/pairs/a2-civic/validate_civic.mjs              # exits non-zero on any failure
# Godot .import for new/changed GLBs (headless, once):
godot --headless --path ../aether --import
```

Qwen edits ONLY shape/material steps: `P` palette + `kitColor()` + shape helpers in `lib_civic_parts.mjs`, and
the composition calls inside the `build*` functions of `build_<id>.mjs` (see `decision.md` §4 for the exact list
of "do NOT touch" items: LAYOUT numbers, collider arrays, `emitAsset`/`tscn`/metadata, budgets, gltfpack call).
Headroom before over budget: elder_hall intact 149 / damaged 286; tavern intact 396 / damaged 255; healer_hut
intact 202 (remove low-value pieces if adding).

## 4. Known risks Qwen should check visually first (no renders were run)

1. Custom door leaves sit at z = halfD + 0.06..0.16 (hinge at z = halfD, local +0.1 outward); right leaves use
   rotY 180 at hinge x = +edge. Check hall double door seam, hut/tavern single door fit in the pack frame opening.
2. Tavern: balcony (x -0.25..2.25, z 4.12..4.88, floor y 3.53, roof edge at wallTop 6.59) + posts to the roof eave;
   awning attaches at y 3.23, projects 1.3 m + poles; sign on right wall at z 1.9 facing +X. Check interpenetration
   with the 4x8 eave (roof eave at x +-2.76 hangs above the balcony posts at x 2.19 - posts top at wallTop-0.1=6.49,
   roof underside at x 2.19 is ~6.35 -> posts likely poke ~0.15 m into the eave: acceptable, shorten to 6.3 if ugly).
3. Healer hut: kiln at (-2.92, -0.55) r 0.70 touches the left wall at x -2.0? kiln max x = -2.22, wall outer face
   -2.09 -> 0.13 m gap, OK; doorway faces rotY 38 (front-left). Herb beds at (-1.75, 3.15) and (2.95, 0.85) outside
   the footprint. Check bundles under the front eave (y = wallTop + 0.02 = 3.44, z = halfD + 0.32) are not inside
   the roof overhang (4x4 roof eave at z 2.82, y ~2.9-3.1 -> bundles hang forward of the eave edge, fine).
4. Destroyed roof remnants are filtered pack-roof slices dropped by sag functions; validate once that they read
   as resting, not floating (elder_hall remnant cut to lower slope `c[1] <= 2.9`; tavern remnant uses up to
   `c[1] <= 2.1` from wallTop 6.59 -> top ~8.58; may still float above the 2.5 m stubs).
5. `addQuoins` (storehouse) is written but never exercised - test before relying on it.
