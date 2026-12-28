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

## Round 6 — DeepSeek takeover pass (2026-12-28, lead dismemberment audit)

Lead audit of the Qwen final renders: dismembered chunks read as crude upright ovoids, bull cut
face as a grey radial wheel + red cherry, bull coat compressed to one umber, stag/fox crystal tips
bleached, s1 shards faint. Fixed from `build_creature.mjs` (no hand-edited GLBs; no edits to
CUTS/REGIONS/split tables, skinning/LBS math, validator thresholds or budgets):

- Cut faces: seam loop measured from the untouched region split (position-keyed edge adjacency);
  head/tail caps are loop-conformal projected membranes, leg-socket caps flat ellipse discs sized
  to the stump radius; smooth per-vertex wound gradient clotted dark-red centre → gore → muted
  torn rim → fur/skin rim (sampled from seam colours), angular clump noise + 2 tiny clot lumps.
  No radial spokes, no grey fan, no red cherry; body-side caps seat slightly inside so all 12
  intact/native renders stay clean (checked all species).
- Proof layout: trunk grounded (min y 0.02, rests on belly/chest), limbs laid flat using the
  standard rotation basis (old transpose stood leg chunks on their cut faces) and fanned around
  the trunk; proof rotated 90° about Y so front/back quads show the profile and side quads face
  the neck/tail cut discs. LBS stretch threads remain texture-inherent (weights frozen).
- Bull: flank/belly light band raised (bellyTop 0.36 / bellyBand 0.52 / bellyPale 0.28; fur mid
  #4f3626, light #8a6749, pale #b89b7c), eye glow darkened (#d9862e), 4 shoulder/haunch facet
  plates added on Torso3/Back.
- Crystals: stag ramp #05241f/#0a6554/#10937b/#1bb898, emissive [0.05, 0.30, 0.24]; fox ramp
  #1a143d/#241a6e/#30208a/#3e2aa8, emissive [0.085, 0.05, 0.30]; s1 growth enlarged
  (mainLen 0.47/0.56/0.70, shard radius 0.152); LOD1 glow unchanged.
- Rebuild → import → `validate_creatures.mjs` **748/748 PASS**, `verify-glb --profile vcol`
  **48/48 PASS**. Tris (LOD0/LOD1): bull 4036/2478, 4554/2588, 5088/2698; stag 5261/3730,
  5779/3840, 6261/3950; fox 3744/1906, 4286/2016, 4844/2126; husky 3728/1978, 4270/2088,
  4828/2198. All <= 15 000.
- Final renders: `render_creatures.mjs all` (all 12 stages × quad/LOD1/dismembered + 9 clip
  strips, native materials, no --vcol) re-rendered sequentially; inspected all 12 dismembered
  quads, all 12 quads, LOD1 quads and key clip strips — PASS at peak bar.

Per-asset final verdict (round 6):
- **bull s1/s2/s3 PASS** — 4036/4554/5088 tris; 2-tone flank/belly band reads, dark amber eye,
  subtle shoulder/haunch facets, conformal gore cut faces (no wheel), grounded proof layout.
- **stag s1/s2/s3 PASS** — 5261/5779/6261 tris; deeper saturated teal crystals, larger s1 shards,
  antlers present in LOD1/head limb, conformal cut faces.
- **fox s1/s2/s3 PASS** — 3744/4286/4844 tris; deeper violet crystals, s1 growth enlarged,
  conformal cut faces.
- **husky s1/s2/s3 PASS** — 3728/4270/4828 tris; ice-blue glow kept, conformal cut faces.

Remaining weaknesses: LBS stretch threads at shoulder seams (skin weights frozen); proof layout
is a static dismemberment display; stag/fox crystal tips still brighten under the ~3× studio key
(emissive trimmed, vertex ramps deepened, glow contract kept); bull coat remains faceted (pack
mesh, no remesh).
