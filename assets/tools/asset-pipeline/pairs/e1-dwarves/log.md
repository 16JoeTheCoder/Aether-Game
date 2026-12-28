# Pair E (Dwarves) Wave 1 — log

| Step | Result | Numbers |
| :--- | :--- | :--- |
| Source audit (`probe.mjs`, `probe2.mjs`) | PASS | UAL rig 65 joints, T-pose 1.78–1.80 m, facing +Z; male body 12566 tris (head 2896, hands 3356, arms 1566, torso 1464, legs 1972, feet 1312) + eyes 768 + hair 984; outfit parts 968–7056 tris (Ranger boots 7056, Peasant feet 2588, Peasant body 3292, Ranger body 2998, Ranger arms 2416…); beard 1034, Hair_Long 2906, Hair_Buzzed 830; Dwarf FBX = Kevin Iglesias rig, not UAL |
| First rig attempt (joints only, no mesh warp) | FAIL → fixed | feet sank 0.10 m below ground (rigid joint translation); replaced by pointwise warp `loadWarped` + warped rig |
| First full miner | PASS build / spot render found bugs | 21314 raw → 11297 lod0; render 1: shoulder-guard wraps floated at x ±1.0 m (ARM surface `reach` 0.22 hit the hand; also `t` on ARM is offset from shoulder, not world y) |
| Translation remap fix | PASS | constant channels → new rest; varying channels remap `(row − oldRest)` via warp Jacobian; idle viewer AABB y-min −0.07 (pose crouch) instead of inconsistent offsets |
| ARM wraps fix (`t` relative, reach 0.16) | PASS | spot renders (`dwarf_miner`, `dwarf_guard`, idle 0.5 s, quad, vcol) show clean silhouettes; only small stray slivers behind head/shoulder remain (handed to Qwen) |
| Build all six looks (`build_dwarves.mjs`) | PASS | raw → lod0 / lod1 / lod2: miner 21314→11288/6994/5652 (r 0.530); smith 16990→11296/7002/4065 (0.665); elder 20542→11295/7001/4180 (0.550); guard 21513→11298/7004/6570 (0.525); farmer 19080→11299/7005/3198 (0.592); matron 17072→11299/7004/3867 (0.662). Heights 1.351–1.468 m. 12 clips, 65 joints, 1 material, roughness 0.8, 0.5–1.0 MB per LOD0 |
| LOD ratio adjustment | PASS | initial 1.0/0.5/0.25 gave guard lod2 5652 > lod1 5651 (simplifier floor); switched to 1.0/0.62/0.25 → lod1 ≈ 7.0k, lod2 3.2–6.6k, strict order for all six |
| `godot --headless --path aether --import` | PASS | `.import` written for all 18 GLBs; ran twice (no errors) |
| `validate_dwarves.mjs` | PASS | 522/522 checks across 6 looks; `validation_report.json` + 6 × `<id>_validation.json` |
| Spot renders (not saved as deliverables) | PASS with notes | 2 quad renders in temp dir only (`dwarf_miner_quad3.png`, `dwarf_guard_quad.png`), vcol material, clip idle 0.5 s |
| Git | PASS | commits: `e17c292` (lib + miner v1), `2cb965e` (six looks + validator, 522/522 pending cower threshold), final commit (ARM fix, LOD ratios, docs) on `pass1/e1-dwarves` |
