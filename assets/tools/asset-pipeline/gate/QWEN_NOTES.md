# QWEN_NOTES — gate pair (Q4 visual pass, 2026-12-28)

Companion to `decision.md` (§5 edit map / forbidden symbols) and `LEAD_REVIEW.md` (rework order).
Everything here was rebuilt from the scripts; no hand-edited GLBs.

## What changed this pass

### house_01 (all 4 states)
- **Roof grade** (`kitColor` MI_RoundTiles): texture luminance mapped onto a weathered red-brown
  ramp `roofTileDark #4f2a1e → roofTile #7d452e`, ~16% grey-brown worn faces (`roofTileGrey #6b5648`),
  ~12% soot-darkened faces, per-face value noise 0.88–1.14. Green texture stripes → deep desaturated
  moss (`mossDeep #3d4a2b` mixed 45% into tile dark). Kills the bright-orange/salmon read.
- **Roof moss** (`buildRoofTrim`): cushions shrunk ~30%, tucked to +0.02 m above the tile surface,
  desaturated (`mossDeep/moss`), each with 2 satellite cushions → clustered growth, not flat decals.
- **Side windows** (`addWindowFrame`, new helper): thick bevelled timber lintel/sill/jambs on the
  right wide window and left thin window in intact + damaged (4 boxes each, 176 tris/window).
- **Damaged**: roof hole enlarged (ellipsoid 1.05/1.25/0.95 → 1.22/1.45/1.05), scorch ring widened
  (2.4 → 2.8 m), breach scorch 1.75/0.9 → 2.0/1.0, +2 splintered rafter tips at the hole's right rim,
  +9 fallen tiles under the hole +3 along the right wall; removed the duplicate small barrel to pay
  for the frames (14933/15000 tris).
- **Destroyed**: kit rafters/battens (`MI_WoodTrim`) filtered 0.5 m inside the tile remnant (kills the
  exposed fan); own charred fascia beam + 4 chunky batten ends + 2 rafter ends at the torn edges;
  remnant now a collapsed plane leaning on the left stub/rubble (sag 9°, lean 7°, drop −1.42 m) with
  soot-black underside (`MI_WoodTrim` mixed 65% soot); back-right plaster stub cut 0.45 m lower with
  exposed brick core (5 stones) + 2 charred stud ends + rubble at its foot; soot gradient strengthened
  (0.62+0.3n, mix 0.88) and scorch re-applied at the SAME centres as damaged; roof-tile debris pile
  added under the old roof hole (1.3, −2.3); right-front rubble pile pulled inside the footprint
  (cx 2.75→2.6, rx 0.75→0.6) to keep the bounds centre within the pivot tolerance.
- Continuity: all states derive from the same LAYOUT wall planes/panels; destroyed stubs are the
  intact walls cut by `stubH`; LOD1 of each state is authored from the same composition (LOD1 guards).

### wolf_mutated
- **Fur** (`bodyColour` + `W`): 4-tone gradient — dorsal `furDark #211d1b`, flank `furMid #544a41`
  with rust `furRust #6b4f3a` (mix 0.5), belly/throat `furLight #a89a86`/`furPale #cfc4ad`, dirty legs
  `paw #262220`; worn guard-hair sheen band on the spine (top>0.86); grain noise 0.16→0.22.
- **Hackles** (`buildHackles`): thick recurved tufts (r 0.062→0.088, swept back dir [x·0.7, 0.62, −0.79])
  each with a side flick + a second 6-tuft row along the neck sides → mane, not thorns.
- **Bone armor**: keeled scutes (base plate + raised keel + forward lip + 0.30·k spur), chunkier rib
  plates pulled 0.02 out of the ribcage so they read, tail scutes ×1.25; worn bright edges
  (`boneEdge #c4b291`, `boneTip #e8dcc0`).
- **Crystals**: deeper violet ramp `[#241c4e, #5b49b8, #9d86f2, #d9ccff]`, main shard 0.56→0.62,
  +2 base shards at the shoulder cluster. Emissive factor unchanged [0.28, 0.24, 0.70] (validator).
- **Fangs/claws**: sabres 0.28→0.36 (r 0.046), lower canines 0.14, claws 0.18/0.15 with lighter tips.
- **Caps** (`CAPS` + `buildCap`): shaped wound — clotted centre `goreDark #3c0d11` → gore `#7a1f24` →
  bright torn rim `goreRim #a8423a`, irregular jittered edge, crevice shading; 10-spike torn-fur ruff
  around each rim (masks the LBS collapse edge); back-leg caps enlarged 0.09/0.225/0.205 →
  0.115/0.27/0.25 (covers the 0.181 m collapse blob), front/head/tail +10–15%.
- **Clips**: `stalk` tail lowered (−20/−14/−10/−6° on Tail1–4, was −11/−7/−5) + deeper crouch;
  `knockdown` head-lift strengthened (Neck2 14°, Neck3 11°, Head 24° + yaw 8°, wider hold window).
- **LOD1** now keeps the emissive crystal primitive (body + crystals, 2148 tris) so the mutation
  signature reads at 38 m+; LOD switch distance/gltfpack flags untouched.

## Collapse story (for the runtime VFX pass)

- **Breach face:** right (+X) rear bay, centre z = −2.0. Damaged: ragged stub + splintered studs;
  destroyed: right wall gone except a scorched strip near the front corner (z > 1.2).
- **Roof hole / fall zone:** hole centre (1.25, 5.52, −2.05). Debris fell to (1.3, −2.3) tiles+splinters
  and (2.45, −1.7) stones+tiles; main collapse mound (0.95, 0.55); left-secondary mound (−1.15, 1.3).
- **Surviving corner:** back-LEFT. Tallest brick stub (`stubH` +0.55 at z=−3) + roof remnant clinging
  to it, leaning down onto the left wall stub; chimney stump at (−1.15, −1.6).
- **Scorch centres (identical in damaged & destroyed, intensifying):** breach (2.15, 1.70, −2.0)
  r 2.0→2.2; roof hole (1.25, 5.52, −2.05) r 1.9→2.4 (destroyed projects it to wallTop+0.6 so the
  surviving stubs carry the burn). Ember/soot emitters belong at these two points.
- **Door story:** closed → hanging open 42° on lower hinge → flat on the ground at (0.72, 0.34, 3.55).

## Final palette hexes (lead cross-check)

- house: timber #5e4128 / dark #3f2c1b / light #7c5c38 / grey #665c4e; char #221b17, charMid #3a2c22,
  soot #16130f; stone #8d8679 #7b756a #999184 #837c70 #6b665c, stoneDark #59544c, mortar #46413b;
  roofTile #7d452e, roofTileDark #4f2a1e, roofTileGrey #6b5648; moss #4e5a35, mossLight #5f6d40,
  mossDeep #3d4a2b; iron #33353b / #63666d; glass #22344a, glassGlow #f0b24a; clay #a5673f.
- wolf: fur #211d1b / #544a41 / #a89a86 / #cfc4ad, rust #6b4f3a, paw #262220, tailTip #231f1d;
  bone #57493c / #84745c / #c4b291 / #e8dcc0; ivory #c9bea3 / #efe7d2; claw #2b2725 / #8a8072;
  hackle #221f1e / #6e5c4c; gore #7a1f24 / #3c0d11 / #a8423a; crystal #241c4e #5b49b8 #9d86f2 #d9ccff;
  eyeGlow #8ff0ff; emissiveFactor [0.28, 0.24, 0.70].

## Checks

- `validate_gate.mjs` 190/190 PASS; `verify-glb --profile vcol` 12/12 PASS.
- Tris: uc 9753/3313, intact 13851/6460, damaged 14933/8092, destroyed 12508/2999; wolf 5048/2148.
- Renders: `renders/` re-rendered from the final GLBs (house with --vcol, wolf native emissive).

## Still weak (handed on)

- Wolf base body is the pack's 1962-tri faceted mesh (contract: no remesh); silhouette carries it.
- Destroyed remnant is one sagging plane; a second smaller fallen plane could sell the collapse more
  (budget headroom ~3.5k tris) — left for a later pass to keep this commit tight.
- d-creatures + e1-dwarves visual passes NOT started this run (see PICKUP.md at worktree root).

---

## Addendum — rounds 2–3 (same day, after full render inspection)

- The "second fallen plane" above is NOW BUILT: a right-slope roof patch tipped 28° onto the main
  mound, eave buried in rubble, upper edge propped on three charred stubs (causal contact, no sail).
- Destroyed chimney is a snapped 2.4 m stump (jagged cut + brick lips + charred face streaks +
  dedicated scorch), not the former full-height monolith; stubs cut lower and dressed (brick core,
  stud ends, soot streaks, exposed stone patches on the left wall); ash bed + deeper soot on rubble.
- Wolf stalk tail now streams low (Tail1–8 deltas −44…−16°); flank rust pushed 0.5→0.62.
- Checks after round 3: `validate_gate.mjs` 190/190, verify-glb vcol 12/12; destroyed 12 508 tris.
- Remaining weakness: studio tonemap lifts the destroyed stubs' dark albedo; dressing carries the
  read. d-creatures visual pass done in this run (see pairs/d-creatures/log.md); e1-dwarves next.

---

## Addendum 2 — DeepSeek takeover pass (2026-12-28, house_01 destroyed rebuild)

Lead review of the Qwen final renders still flagged the destroyed state fatals: a steep A-frame
roof remnant ("vertical/floating sails"), tall upright wall/gable triangles ("tombstone slabs"),
an upright lattice door leaf, tall pointed timber posts, and rubble that read bright cream/grey
with salmon tiles. Rebuilt from `build_house_01.mjs` only (no hand-edited GLBs):

- **Roof planes replaced**: the kit `Roof_RoundTiles_4x6` remnant is gone (the kit shingles are
  deep 3D petals and fall apart into spikes when isolated). New `addGroundedRoofPlane()` builds
  three grounded collapsed planes (A left-slope over back-left, B right-slope torn from the damage
  roof-hole side, C front-right eave patch), leaning 25–27° on the surviving stubs/rubble. Each is
  a thin charred deck with rows of rounded red-brown tile ridges (weathered `roofTileDark → roofTile`
  ramp + ~16% grey-brown worn faces + soot near the hole/breach, no orange), jagged row ends, a
  charred underside and attached charred rafters poking past the high edge. Every plane's lowest
  vertex is shifted to `groundY` 0.03–0.035; broken charred stub props carry high edges that are
  not against a wall.
- **Wall height-field frozen, geometry clipped**: `stubH(x,z)` is unchanged, but kit wall
  triangles are now clipped against the cut height (`cutWall`) instead of centroid-filtered —
  the old filter let big apex triangles reach 3.3 m (upright plaster slabs). Clipped panels are
  sliced into 0.42 m horizontal bands so the char/soot gradient climbs each stub. Cut tops get
  dark embedded brick-core stones, short charred stud ends and soot streaks on the wall face.
- **Door and posts**: `Door_4_Round` is rotated flat onto the ground in front of the threshold
  (yaw 64°, slight settle, min y 0.02, charred wood/metal grade); the three tall pointed upright
  posts were removed and replaced by grounded fallen charred timbers/rafters resting on the rubble
  and planes. Chimney shaft now starts at ground level (y 0.02), is clipped at 2.22 m + 0.2 noise
  (the old centroid filter also left it at 3.0 m), seated on a broken stone base course.
- **Rubble re-graded**: `addRubblePile(..., burn: 1)` uses a burnt stone palette (dark grey
  `#332d28`, umber `#2a211b`, black core `#191614`, ash-grey `#3d322a`) with power-law size
  gradation, deep red-brown tile chips (soot 30–70%, no salmon), and `buildPlinth(..., burn: 1)`
  recolours foundation stones + mortar core to the same char palette (front/right mortar core
  removed with the missing wall stones). Ash bed lifted to y 0.01 (no ground z-fight), tiles y
  offset 0.055+, extra small chip/dust scatter in the bare centre. Rear debris piles added behind
  the back wall so the ruin keeps the cottage's depth and the footprint centre stays in tolerance.
- **Continuity**: damaged state untouched; scorch centres identical (`scorchAt` at breach
  2.15,1.70,-2.0 / roof hole 1.25, wallTop+0.6, -2.05 / chimney -1.15,1.5,-1.6); tile debris pile
  under the damaged roof hole kept at (1.3, -2.3); colliders and `stubH` unchanged.

Checks after rebuild: `validate_gate.mjs` **190/190 PASS**; `verify-glb --profile vcol
aether/assets/models/pairs/gate/house_01` **9/9 PASS**. Tris: uc 9753/3313, intact 13851/6460,
damaged 14933/8092, **destroyed 14136/4542**. All 9 house renders re-rendered and inspected:
destroyed quad/iso PASS at peak bar (grounded tile planes, dark soot rubble/plinth, flat door,
no floating sails/slabs; back view is still a broad dark wall because the stub height field is
frozen). Added palette entries: `charStoneA/B/C/D`, `sootUmber`.
