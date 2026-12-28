# QWEN_NOTES — e1-dwarves (Qwen 4 Max visual pass, 2026-12-28)

Companion to `PICKUP.md` / `decision.md`. Backbone was DeepSeek's (522/522). This pass: full visual
inspection (quad + LOD2 + 12 clip strips per look, `--vcol`), then shape/material/pose-delta fixes.

## Done before first inspection (numeric fatals)

1. **Mirror bug (stray slivers):** `BOLTS.miner` ended with `m.mirror(0)` and `BOLTS.guard` likewise —
   `Model.mirror(from)` duplicates every face since `from`, so `0` duplicated the ENTIRE bolt set
   (cap, lamp, helm, crest, pauldrons, breastplate…) mirrored on top of itself → coincident-face
   slivers behind head/shoulder and ~2× hidden bolt tris. Now scoped: miner mirrors only the knee
   patches (`kf`), guard only the tassets/knee cops (`tf`). Raw tris dropped ~1.5–2k per affected
   look, so the 11.3k simplification keeps more real detail.
2. **Ground-contact pose deltas (`CLIP_LIFT` in build_dwarves.mjs, applied in
   lib_dwarves.writeDwarfCharacter):** the warped leg reach no longer matches the stock UAL pelvis
   drops, so feet sank below ground: idle −5 cm, walk −15, run −21, carry −16, attack −19,
   cower −35, repair −32, death −32 (measured with `probe_pose.mjs`, which evaluates the skinned
   mesh at clip samples; note normalized-short rotation/weight accessors). Added per-clip pelvis
   lift deltas expressed through the parent rest rotation (root carries −90° X): constant lifts
   for loops, smooth envelopes for repair kneel / death lie-down. After: idle −0.4 cm, cower −2,
   walk/run/carry/attack ≤ −8 cm worst stride frame (foot-roll centred), repair/death ≤ −7.
   Validator translation-proportionality still 522/522 (deltas are constants/envelopes on top of
   the remapped tracks; deviation-from-rest stays in limits).
3. `probe_pose.mjs` + `render_dwarves.mjs` added as pair tools (diagnostic + render/strip composer).

## Pending (after baseline render inspection)

- Weak list from PICKUP: beard cones / shawls / circlet / aprons / hats / pauldrons must read
  authored, not bolted-on; verify every palette on screen; distinct silhouette per look at 60 m
  (LOD2 quads); recover pack-texture softening (21k→11k) with shape/colour grading.
- Numeric palette pre-check (vertex-colour histograms): miner warm browns + brass, smith very dark
  (watch mudiness — may lift apron base/k), elder blue robe + silver beard, guard blue/steel/brass,
  farmer green/straw/cream, matron wine/gold/cream. Distinct ✓; smith/elder need on-screen check.
- ≤3 rounds per look; commit per look (scripts, GLBs, scenes, metadata, .import, renders, notes).
