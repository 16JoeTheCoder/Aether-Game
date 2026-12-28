# Pair E — Dwarves, Wave 1 hand-off (DeepSeek → Qwen)

**Status: 6 looks built, synced, validated (522/522 checks), committed on `pass1/e1-dwarves`.**

## What exists

| Look | Godot folder (`res://assets/models/pairs/e1-dwarves/<id>/`) | LOD0 / LOD1 / LOD2 tris | Height | Raw tris | Source body / outfit | Accent |
| :--- | :--- | :--- | ---: | ---: | :--- | :--- |
| Dwarf Miner | `dwarf_miner/` | 11288 / 6994 / 5652 | 1.424 m | 21314 | M body, Peasant body/legs/feet, Beard + Buzzed | ochre tunic, hard cap + headlamp, copper beard |
| Dwarf Smith | `dwarf_smith/` | 11296 / 7002 / 4065 | 1.379 m | 16990 | M body (head only), Ranger body/arms, Peasant legs/feet, Beard + Buzzed | leather apron, goggles, iron pauldron, ember accents |
| Dwarf Elder | `dwarf_elder/` | 11295 / 7001 / 4180 | 1.351 m | 20542 | M body, Ranger hood/body/legs, Peasant feet, Beard | slate robe, shawl mantle, silver beard + long beard cone w/ brass rings, gem clasp |
| Dwarf Guard | `dwarf_guard/` | 11298 / 7004 / 6570 | 1.468 m | 21513 | M body (head only), Ranger body/arms/legs, Peasant feet, Beard + SimpleParted | steel-blue tunic, skull helm + nasal, twin pauldrons, breastplate, tassets |
| Dwarf Farmer | `dwarf_farmer/` | 11299 / 7005 / 3198 | 1.410 m | 19080 | F body, Female Peasant body/legs/feet, Beard + BuzzedFemale | olive tunic, wide straw hat, apron, ribbon kerchief, auburn beard |
| Dwarf Matron | `dwarf_matron/` | 11299 / 7004 / 3867 | 1.440 m | 17072 | F body (head only), Female Ranger body/arms/legs, Female Peasant feet, Beard + BuzzedFemale | plum robe, gold circlet + gem, shawl collar, cream apron, silver beard |

Each folder has `_lod0/1/2.glb` (+ `.import`), `<id>.tscn` (LOD1 22 m, LOD2 45 m), `<id>.json` (metadata),
`<id>_validation.json`. Layer-1 intermediates: `assets/models/pairs/e1-dwarves/<id>/` (`raw.glb`, `opt.glb`,
`dwarf_rig.glb`, LODs, JSON). Tool folder: `assets/tools/asset-pipeline/pairs/e1-dwarves/`.

## Rebuild / validate (from `assets/`)

```powershell
node tools/asset-pipeline/pairs/e1-dwarves/build_dwarves.mjs                 # all six looks (also: --only miner|smith|elder|guard|farmer|matron)
node tools/asset-pipeline/pairs/e1-dwarves/validate_dwarves.mjs              # 522 checks, exits non-zero on failure
# Godot refresh after a build (once, headless):
godot --headless --path ../aether --import
```
`build_dwarves.mjs` does: warp rig → pack parts → bolt-ons → `raw.glb` → `gltfpack -noq -kn -km -si r` to 11300 tris →
`lod.mjs --ratios 1.0,0.62,0.25` → `sync-to-godot.mjs --file … --out-dir …` → `.tscn` + JSON.

## Clips (embedded in every LOD, all reused from UAL, none authored)

`idle`=UAL1 Idle_Loop (loop) · `walk`=UAL1 Walk_Loop (loop) · `run`=UAL1 Jog_Fwd_Loop (loop) · `mine`=UAL2 TreeChopping_Loop (loop) ·
`carry`=UAL2 Walk_Carry_Loop (loop) · `cower`=UAL1 Crouch_Idle_Loop (loop) · `cheer`=UAL2 Yes (one-shot) · `repair`=UAL1 Fixing_Kneeling (one-shot) ·
`talk`=UAL1 Idle_Talking_Loop (loop) · `attack`=UAL2 Sword_Regular_A (one-shot) · `hit`=UAL1 Hit_Chest (one-shot) · `death`=UAL1 Death01 (one-shot).
Metadata also lists `creature_anims_fallback` UAL clip names if the game prefers `CreatureAnims.attach` (skeleton keeps all 65 stock joint names).

## Kevin Iglesias Dwarf set (audited, NOT used)

`Dwarf Basic Motions FREE`, `Dwarf Melee Animations FREE`, `Dwarf Character Dummy` are FBX 7.7 binary (v7700), Kevin Iglesias
proprietary rig: `root, spineProxy, spine, upperArm.L, forearm.L, hand.L, neck, head, thigh.L, thigh.R, foot.L, foot.R, handProp.L/R`
(~16 bones + helpers), no Quaternius names, no UAL bone map, no FBX importer on this host (no Blender/FBX2glTF allowed).
Their content (idle, walk, run, sprint, jump, talk; melee attack 1H/2H/polearm/shield, combat idle, damage, death) also does not
cover `mine / carry / cower / cheer / repair`, which UAL already does. Kept untouched; mapping them would need a real FBX→glTF
retarget pass with a custom BoneMap. Clips `attack`, `hit`, `death` therefore use UAL equivalents.

## What Qwen should do (full visual pass — no renders were saved for delivery, only 2 spot-checks)

Named things to edit in `build_dwarves.mjs`: `PROFILES` (warp per look), `PALETTES` (linear colours per look),
`LOOKS` outfits/hair/wear parameters (`k`, `base`), `BOLTS.miner / smith / elder / guard / farmer / matron`
(bolt-on shapes; helpers `ring`, `panel`, `pouch`, `boss`). `lib_dwarves.mjs` `makeWarp` owns the warp stations.

**Do NOT touch:** `lib_dwarves.mjs` rig/clip writer (joint names, rest rotations, translation remap), the 65-joint rig,
clip table `CLIPS`, LOD ratios, budget target, metadata schema, `validate_dwarves.mjs`.

**Known weak points / focus areas:**
1. **Stray fragments near head/shoulders on `dwarf_miner` and `dwarf_guard`** — small wrap slivers float behind the head/shoulder
   in the idle pose (visible in the two spot-check quads, on the character's left/right upper back). Likely `ARM`/`HEAD` wrap
   u-range or lift edges + shoulder-guard second layer; trim u ranges / lift or replace with lathe plates.
2. **Simplification is heavy** (raw 17–21.5k → 11.3k via `gltfpack -si`): faces, fingers and pack textures soften a little; vertex
   colours are flat-interpolated per source vertex. If a piece looks mushy, trim source parts in `LOOKS` or lower raw tris
   rather than raising the 12k budget (validator enforces ≤ 12000).
3. **Colours** were chosen blind: skin tone, tunic/cloth tones (`clothPaint` `k/base`), beard/hair, metals and glow need a look.
   `skinPaint` multiplies the pack texture; `clothPaint` lifts very dark pack textures.
4. **Elder / matron custom pieces** (beard cone, shawl panel, circlet, gem, buckles, aprons, hats) are placed from the measured
   surface but never rendered — check placement/fit, especially the brim/crown rings and the apron/bib edges.
5. **Guard pauldrons and breastplate** may intersect the Ranger body's collar; adjust `lift` / `t` ranges.
6. LOD2 for guard is 6570 tris (simplifier floor), only 6% under LOD1 — acceptable but not a big saving.
7. `gltfpack` stores `WEIGHTS_0` as normalised bytes (weights sum 255); validator handles both float and normalised.
8. Pivot is on the ground (raw T-pose min y = 0); the idle clip crouches slightly, so viewer AABB dips ~7 cm — feet render grounded.

Sources untouched; CC0 Quaternius base bodies/hairstyles/outfits + UAL1/UAL2 only.
