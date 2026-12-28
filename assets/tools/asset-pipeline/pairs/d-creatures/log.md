# d-creatures log — Qwen visual pass (2026-12-28)

Worktree `gate` (branch `gate/house-wolf`), pair `pairs/d-creatures`. Baseline GLBs were DeepSeek's
(`87c653e`, validator 748/748). This pass: full render inspection (quad + LOD1 + dismembered + 9 clip
strips per stage, native materials, NO --vcol), then shape/material fixes, rebuild, re-validate,
re-render, re-inspect.

## Baseline inspection (round 1) — findings

- **FATAL, all 12 stages:** stump caps poke out of the intact body as floating red blobs under the
  belly/chest/rump (auto-derived CAPS radii were sized for the wolf's mass, not the pack bodies':
  bull leg sockets sit at the belly line, cap radii 0.13–0.16 m exceeded the leg-top cross-section).
- **FATAL, stag all stages:** antlers missing entirely — `Stag_Horns` is a second, rigid mesh node
  (child of Head) and the builder only loaded `meshes[0]`. Stag silhouette at any distance was a
  hornless deer.
- **Weak, bull/fox s2–s3:** crystal tips near-white (`#ffe2b0`, `#ece6ff`) + emissive factor blow out
  to cream fans under the studio key; the aether colour identity (orange bull / violet fox) lost.
- **Weak, bull:** pack `Main_Light` dorsal stripe reads as a pale ribbon on the back; coat otherwise
  single-tone grey-brown (belly/dorsal contrast missing).
- **Weak, all:** LOD1 dropped even the emissive crystals (body-only), so at 38 m+ a mutated animal
  read as a plain pack animal (gate wolf precedent keeps the glow signature).
- **OK:** mutation flush-placement at clip extremes (howl neck extension, knockdown collapse, charge
  thrust) — scutes/hackles/crystals stay welded, no floating pieces; stage escalation s1→s2→s3 reads
  (3→5→7 scutes, cluster growth, crown, rib plates, spurs); species palettes distinct (bull umber,
  stag tan/gray, fox orange, husky slate); dismember proof grounded with caps at sockets.
- **Known limit (not fixable in scope):** partially-blended limb verts stretch up to 0.37–0.50 m from
  the cut socket on dismember (bull chain_max). Skin weights are contract-frozen; caps mask the socket
  speck only. Documented, not "fixed".

## Fixes applied (shape/material steps only, `build_creature.mjs`)

1. CAPS radii shrunk to fit each body's leg-top/neck/rump cross-section (head 0.075/0.055/0.03·Hs,
   tail 0.06/0.05/0.025, front legs 0.026/0.042/0.042, back legs 0.03/0.048/0.048) — caps stay centred
   on the cut sockets so dismember coverage is unchanged at the socket.
2. `makeCap` restyled to the wolf's graded wound: jittered irregular rim, clotted centre → gore →
   bright torn rim (`goreRim` #3a1c18 → #a8423a), crevice shading.
3. Rigid extra mesh nodes (Stag_Horns) welded to their parent joint as head-region verts with rigid
   single-joint weights: graded 3-tone horn colour (base bone/umber → horn → pale edge by height),
   excluded from body-box anchors, travel with the head limb, survive LOD1.
4. Crystal ramps re-saturated (tip = saturated light, not near-white) for all four species; emissive
   factors untouched.
5. `bodyColour`: belly/flank light band + darker dorsal saddle on `main`; `light` class dorsal stripe
   pulled toward mid above top 0.7 (kills the bull's pale back ribbon, keeps muzzle/tail-tip pale).
6. LOD1 keeps the emissive glow primitive (wolf precedent) + rigid head verts; scutes/caps drop.
7. Round 3: leg cap radii v2 (front 0.024/0.034/0.03·Hs, back 0.028/0.038/0.034·Hs) — round-2 caps
   still peeked fore/aft of the leg columns; crystal ramps v2 deeper-saturated (bull
   #3a1408/#8a3410/#c85a18/#e07020, fox #221a4a/#4636a0/#6a58d0/#8470e8, husky
   #0f3348/#1c78a2/#3fa8d8/#58bce8) with trimmed emissive (bull 0.4/0.12/0.03, fox 0.16/0.12/0.5,
   husky 0.06/0.24/0.5); stag teal kept (read correctly). Antler rack at 70% about its socket.

## Rounds

- Round 1: baseline renders inspected (all 12 quads, LOD1, dismembered, 9 strips each) → findings above.
- Round 2: fixes A (cap shrink v1, antler weld, crystal ramp v1, fur contrast, LOD1 glow, dorsal
  stripe) → rebuild → validate caught the antler weld in parent-local space (min y −0.718) → fixed
  to bind-world through the parent rest matrix, rack scaled 70% to stay under the 3.2 m envelope →
  748/748 → re-render → inspection: caps still poke fore/aft of the leg columns; bull/fox crystal
  tips still blow out under the studio key.
- Round 3: fixes B (cap radii v2 ≈ 6 cm discs at the sockets; deeper saturated crystal ramps +
  trimmed emissive factors for bull/fox/husky, stag kept) → rebuild → import → validate → verify →
  re-render → inspection: caps still peek fore/aft of the leg columns at the belly line; bull/fox/
  husky tips still bleach under the ~3× studio key.
- Round 4 (fix iteration 3, final): caps v3 — radii ≈ 4 cm AND centres nudged +0.02·Hs up / ±0.015·Hs
  into the body mass; crystal ramps v3 one notch deeper (bull #3a1408/#7a2c0c/#a84410/#c85a18 em
  0.4/0.06/0.02; fox #221a4a/#3a2c86/#4636a0/#5b49b8 em 0.12/0.08/0.45; husky
  #0f3348/#16608a/#1c78a2/#2a90c0 em 0.04/0.18/0.42). Render inspection still showed red blobs:
  **root cause** — `CAPS.at` mixed SCALED `jointPos()` anchors with pre-scale offsets while
  `addAttachment` scales by S again, double-scaling every cap to mid-leg height (bull S=0.403).
  Fixed: anchors converted to pre-scale (`jointPos/S`) before offsets; verified numerically (cap
  verts now at socket height 1.02–1.10 / 1.26–1.35, head/tail at neck/rump). Rebuild → import →
  748/748 + 48/48 vcol → re-render → inspect → PASS/FAIL below.
  Fix iterations used: 3 (A, B, C) — within the ≤3-rounds bar.

## Per-asset result (round 4 / final renders — every PNG opened and inspected)

- **bull s1/s2/s3 PASS** — 3348/3866/4400 tris (lod1 2478/2588/2698). Caps hidden in all views and
  all 9 clips; ember crystals read orange at every stage incl. LOD1; dismember wounds at sockets.
- **stag s1/s2/s3 PASS** — 4600/5118/5600 tris (lod1 3730/3840/3950). Antlers present at every stage
  and in LOD1 + head limb; crown clears the antler bases; teal identity; caps hidden.
- **fox s1/s2/s3 PASS** — 2874/3416/3974 tris (lod1 1906/2016/2126). Violet identity saturated;
  hackles flush through howl/charge; caps hidden.
- **husky s1/s2/s3 PASS** — 2946/3488/4046 tris (lod1 1978/2088/2198). Ice-blue identity; slate/white
  mask coat; caps hidden; all clips clean.
- Validators: `validate_creatures.mjs` **748/748**, `verify-glb --profile vcol` **48/48**.
- Residual weaknesses (documented, not fixable in scope): LBS stretch threads on dismember (weights
  frozen); canine `stalk` retains the pack Walk tail carriage (raised tail) — head/crouch deltas
  applied, tail left as pack-authored for fox/husky; bull coat compresses at distance under the
  studio key.
