# Pair E (Dwarves) Wave 1 — decisions

## Rig & proportions: spatial warp of the stock 65-joint UAL rig (`lib_dwarves.mjs`)

- **Kept:** all 65 Quaternius UAL joint names, hierarchy and rest *rotations*; skin weights of every pack part unchanged.
  Existing humanoid clips work directly (embedded) and through `CreatureAnims` (bone names match the UAL source).
- **Warp W(p):** monotone-cubic vertical map (`legY` below hip 0.93, `torsoY` to neck 1.50, `headY` above), cloth-depth/width
  stations `sx(y)`/`sz(y)` (broad chest/shoulders, bigger head), belly forward bump, hunch shift, and an arm branch beyond
  |x|=0.21 that shortens arms (`armX` 0.86–0.92) and thickens them (`armThick` 1.13–1.27) while shoulders widen.
- **Two-rig trick:** `makeDwarfRig()` writes `dwarf_rig.glb` (joint rest positions = W(joint), IBM = inverse of warped bind world
  transform). Pack parts are loaded onto the stock UAL pose (`lib/bodykit.loadBody`) and warped **pointwise** (positions + normals)
  by `loadWarped(rig, file)`, so mesh and skeleton agree exactly. (Moving joints only, without warping the mesh, translates limbs
  rigidly and pushes feet under ground — first attempt, fixed.)
- **Clips:** copied from UAL1/UAL2 like `lib/skinned.writeCharacter`. Rotation channels verbatim; **translation channels** are
  re-based: constant channels = new dwarf rest translation; varying channels (pelvis/root) = new rest + `R_parent⁻¹ · J_W(joint) · R_parent · (old − oldRest)`,
  where `J_W` is the numeric Jacobian of W. That scales hip bob/lean/crouch/death travel to dwarf size (e.g. Death01 pelvis peak 0.98 m,
  stock 1.008 m, scaled vertical drop; cower 0.47–0.50 m; walking clips < 0.2 m). Scale channels equal to 1 are dropped.
- **Why our own writer:** shared `lib/skinned.mjs` was left untouched (other pairs / heroes use it); `writeDwarfCharacter` is a
  clone with the warped-rig + translation-remap additions.
- **T-pose rest, pivot at ground between feet, facing +Z** (same as UAL / heroes).

## Parts, budget, LODs

- Sources: `Universal Base Characters` (M/F body, eyes, `Hair_Beard`, `Hair_Buzzed(Female)`, `Hair_SimpleParted`),
  `Modular Character Outfits - Fantasy` (Peasant M/F body/legs/feet; Ranger M/F body/arms/legs; Ranger hood), read-only, CC0.
- Outfit/rng texture is sampled per vertex in `loadBody` and lifted into linear vertex colour by `clothPaint` / `hairPaint`;
  `skinPaint` multiplies the pack's own skin texture; `eyePaint` splits sclera/iris by luminance.
- Base body is cropped by bone groups (`bodyKeep`): torso/legs/feet are dropped where the outfit replaces them; hands/arms are
  dropped only when the outfit part includes gloves (Ranger_Arms / Female_Ranger_Arms).
- Raw characters are 17.0–21.5k tris (pack parts are dense). Budget 12k is hit by one `gltfpack -noq -kn -km -si r` pass
  (r = 11300 / raw) on the raw GLB, then `lod.mjs --ratios 1.0,0.62,0.25` packs LOD0/1/2 (all keep 12 clips, 65 joints,
  COLOR_0, 1 material, roughness 0.8, metallic 0). LOD1/2 were also simplified by gltfpack (ratio 0.62/0.25).
- One material (`*_VertexColor`, white baseColorFactor, metallic 0, roughness 0.8) — passes `verify-glb.mjs --profile vcol`.
- Ground-contact pose deltas: `CLIP_LIFT` (per-clip pelvis-Y lift tables, plus per-look scale for the repair kneel
  plateau and death lying height) keep the planted foot on the floor without touching skinning/LBS math; sampled
  from the unlifted lowest-vertex height with the corrected `probe_pose.mjs` rotation matrix (`qToM3` used to hold
  a sign typo in the pair diagnostics — fixed in round 3). Shoulder guards are clavicle-skinned compact caps seated
  on the shoulder balls; `probe_shards.mjs` (also fixed) reports no high/lateral shards at idle.

## Per-look breakdown

| Look | Warp profile highlights (legY/torsoY/headY, sxShoulder, arm) | Worn parts | Bolt-ons (`BOLTS.*`) |
| :--- | :--- | :--- | :--- |
| `dwarf_miner` (M) | 0.68/0.78/1.05, sxSh 1.25, armX 0.88, arm 1.18, belly 0.018 | Peasant body slate tunic, legs, feet; Beard + Buzzed | hard cap crown+brim+brow band, larger iron/brass forehead headlamp with glow lens, authored leather apron/vest (front bib, back panel, hanging pelvis panel, shoulder straps + brass rivets, chest pocket), belt+buckle+2 hip pouches, leather/iron shoulder guards (clavicle-skinned, mirrored), leather glove-painted hands + forearm cuffs, knee patches |
| `dwarf_smith` (M) | 0.66/0.78/1.03, sxSh 1.32, armX 0.92, arm 1.27 (widest) | Ranger body (charcoal shirt), Ranger arms (charcoal gloves), Peasant legs (charcoal), Peasant feet; Beard + Buzzed | two-piece buff-tan apron bib + chest pouch + shoulder straps, belt+buckle+pouch, forehead strap + two brass goggles, layered iron/steel left+right pauldrons, lathe glove cuffs on both forearms |
| `dwarf_elder` (M) | 0.66/0.76/1.02, hunch 0.03, sxSh 1.21 | Ranger hood, Ranger body, Ranger legs, Peasant feet; Beard | lathe long beard cone (0.34 m) with 2 brass rings + braid grooves, shawl mantle drape + front panel, gem clasp (brass + cyan gem), head trim ring, belt+buckle+pouch, left/right capelets |
| `dwarf_guard` (M) | 0.72/0.80/1.04, sxSh 1.28, arm 1.20 | Ranger body (navy tunic), Ranger arms, Ranger legs, Peasant feet; Beard + SimpleParted (auburn) | open-face steel skull helm raised above the eyes with side/back skirt, brass brow band, nasal bar, red crest; 3-layer pauldrons (mirrored); two-tone warm-grey/cream breastplate with raised ridge + darker lower third + brass crest, back plate, belt+buckle, thigh tassets + knee cops (mirrored) |
| `dwarf_farmer` (F) | 0.70/0.78/1.05, belly 0.03 (roundest) | Female Peasant body, legs, feet; Beard + BuzzedFemale | wide-brim straw hat with ribbon, neck kerchief, apron front (waist + chest panels + halter straps + hem band), belt + seed pouch, straw back shawl |
| `dwarf_matron` (F) | 0.72/0.80/1.05, hips 1.18/1.19 | Female Ranger body, arms, legs, Female Peasant feet; Beard + BuzzedFemale | gold circlet + brow gem, two compact gold beard rings flush inside the beard tip, gold shawl collar + two-tone bodice (warm off-white upper, darker lower third), gold brooch with gem, cream apron panels with gold trim + dark hem, wide gold belt + gem buckle + satchel |

## Validator (`validate_dwarves.mjs`)

Per look: files exist (GLB, `.import`, `.tscn`, JSON), vcol contract (`validateGlb` + `validateVcolProfile`), LOD0 ≤ 12000 tris,
1 material, roughness 0.68–0.85, metallic 0, 1 skin, exactly the 65 stock UAL joint names, LOD0 weights valid (float or
normalised), warped rig facts (pelvis y 0.52–0.76, Head y 1.05–1.32, upperarm_x > 0.215, arm length < 0.52 vs stock 0.547),
ground pivot (|min y| ≤ 0.04), height 1.25–1.52 m, 12 clips each with rotation tracks & duration, 7 required clips, translation
proportionality (non-death ≤ 0.55 m — cower crouch peak 0.47–0.50; death ≤ 1.20 m), LOD order lod0 > lod1 ≥ lod2, tscn refs +
visibility ranges + root name, metadata fields + measured consistency. Output: `validation_report.json` + per-asset
`<id>_validation.json`. Result: **522/522 PASS**.

## Kevin Iglesias Dwarf animations — outcome

Audited only (binary strings + sizes): FBX 7.7 (`v7700`), Kevin Iglesias rig (`root/spineProxy/spine/upperArm.L/...`), not UAL
bone names, mixed male/female, no FBX converter on this host (no Blender/`FBX2glTF`), and the free sets lack mine/carry/cower/
cheer/repair. Not imported; UAL clips cover all required Wave-1 motions. See HANDOFF.md.
