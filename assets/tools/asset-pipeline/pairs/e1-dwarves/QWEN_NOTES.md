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

---

# DeepSeek round-3 final pass (2026-12-28, after Qwen quota wall)

## Root causes found
- **Stale renders + probe typo:** the on-disk round-2 renders (20:19–20:30) predated the 20:45 GLBs, and
  `probe_pose.mjs`/`probe_shards.mjs` had a `qToM3` typo (`1 - 2*(x*x - z*z)` instead of `+`), so the
  "floating pauldrons" probe and the round-2 `CLIP_LIFT` numbers were computed from invalid poses.
  With the matrix fixed, the clavicle-bound shoulder guards were already seated on the shoulder caps,
  but the old lift values hovered (idle +4 cm, cower +20 cm, walk/carry up to +11 cm) and repair
  started 23 cm below the floor.
- **Ground contact:** replaced `CLIP_LIFT` with per-clip tables sampled from the unlifted lowest-vertex
  height across all 6 looks (40 samples/clip) + per-look scale for repair plateau and death lying height.
  Loops now keep the planted foot on the floor (probe minY 0.000–0.018 m), run keeps a natural
  0.03 m stance / 0.11 m flight, repair/death rest at ±0.005 m.

## Look fixes
- **miner:** slate-blue tunic sleeves + authored leather apron/vest front/back panels with straps,
  chest pocket and brass rivets; base-body hands painted as dark leather gloves with lathed forearm
  cuffs; larger iron/brass headlamp with bright lens; leather+iron shoulder guards (no brass blocks).
  Torso no longer reads as bare orange skin; 3-tone slate/leather/brass at 60 m.
- **guard:** helm raised above the eye line (brow ring at stock 1.73, eyes 1.32–1.36 warped), added
  side/back helm skirt + stronger red crest, shortened nasal bar; beard darkened to auburn so eyes,
  brows, mouth and beard read; breastplate two-tone warm grey/cream with raised ridge + darker lower
  third + brass crest; warm-steel pauldrons/tassets (no clipped white).
- **smith:** Male_Ranger_Body switched to a charcoal `shirt` key, trousers/gloves charcoal, apron bib
  + straps buff-tan (pixel 231,198,134), brass buckle/rivets, gunmetal pauldrons; no collar chevron.
- **matron:** bodice split into warm off-white upper drape + darker beige lower third; apron toned
  from white to warm cream; gold beard rings shrunk and moved down to the beard tip (front z 0.133–0.136,
  flush inside the beard silhouette, no profile bar).
- **farmer / elder:** geometry and palettes untouched (PASS preserved); only the shared lift tables
  changed (ground contact improved).

## Final state
- Validator `522/522 PASS`, `verify-glb --profile vcol` `18/18 PASS`; 84 renders regenerated and
  all `verify-png.mjs` VALID. Every quad/LOD2/strip inspected: **all 6 looks PASS**, no floating
  pieces in any view or clip, no ground dips/hover, distinct palettes and silhouettes on LOD2.
- Tris (lod0/lod1/lod2): miner 11300/7005/4503, smith 11296/7003/3842, elder 11295/7002/4033,
  guard 11297/7004/4730, farmer 11298/7003/3312, matron 11298/7003/4017.
- Remaining weaknesses (minor, non-blocking): miner back apron panel is a fairly flat rectangle in
  rear view; guard/smith pauldrons are compact layered boxes rather than sculpted plates; matron
  shawl collar has slightly jagged wrap corners; elder shoulder capelets still read boxy up close.

