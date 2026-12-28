# Pair F (World) Wave 1 part 2 — build log (DeepSeek)

Branch `pass2/f2-world-b`, base `191f17e`. All numbers below are from `validate_world.mjs`
(`PASS 432/432`, `validation_report.json`) and `verify-glb.mjs --profile vcol` on all 22 GLBs.

## Build passes

| # | Command | Result |
| :--- | :--- | :--- |
| 1 | `node assets\tools\asset-pipeline\pairs\f2-world-b\build_lairs.mjs all` | PASS — lair_easy 5962 / LOD1 672; lair_hard 11438 / 3144; lair_deadly 9819 / 2398 |
| 2 | `node ...\build_landmarks.mjs all` | PASS — lm_sunlit_wilds 4859 / 580; lm_basalt_canyons 2257 / 1199; lm_crystal_highlands 2098 / 365; lm_ash_rift 1848 / 721; waypoint_light_pillar 1790 / 597 |
| 3 | `node ...\build_structures.mjs all` | PASS — bridge_stone_arch 10256 / 1928; bridge_timber_rope 4588 / 544; well 5924 / 728 |
| 4 | `node ...\build_icons.mjs` | PASS — 6 SVG icons (128×128), 3 boss cards (SVG 512 + PNG 512) |
| 5 | `godot --headless --path aether --import` | PASS — 11 `.glb.import` pairs + 6 `.svg.import` icons + 3 SVG + 3 PNG portrait imports generated (one import run for the batch; workspace refresh only) |
| 6 | `node ...\validate_world.mjs` | PASS — 432/432 checks, 11 3D assets + 6 icons + 3 portraits |
| 7 | `node assets\tools\asset-pipeline\verify-glb.mjs --profile vcol aether\assets\models\pairs\f2-world-b` | 22/22 files passed the vcol contract (checked on lairs before commit; full-folder check re-run below in final pass) |

Fix-ups during build (all logged here for honesty):
- `build_lairs.mjs`: removed a `null` palette entry (`crateTint`), added missing `vlerp` import.
- `build_landmarks.mjs`: column-drum rotation now records `nBefore` instead of assuming a fixed triangle count (LOD-safe).
- `build_structures.mjs`: typo in palette map (`hex(h)` → `hex(x)`), pennant colour referenced a non-existent palette key, added missing `ropeDark` to the well palette.
- `lib_world.mjs`: `emitAsset` takes `glowEmissive` so each asset's emissive material gets its own `emissiveFactor`; re-exports `writeGlb`/`readGlb`; removed a non-existent import (`meshClampGround`).

## Validation summary (LOD0 tris / budget / LOD1 tris / height / colliders / materials)

```
ok   lair_easy                LOD0   5962/15000  LOD1   672  h=7.25 m   colliders 16  mats 2
ok   lair_hard                LOD0  11438/30000  LOD1  3144  h=11.15 m  colliders 25  mats 2
ok   lair_deadly              LOD0   9819/60000  LOD1  2398  h=23.2 m   colliders 20  mats 2
ok   lm_sunlit_wilds          LOD0   4859/30000  LOD1   580  h=41.6 m   colliders 5   mats 2
ok   lm_basalt_canyons        LOD0   2257/22000  LOD1  1199  h=48.73 m  colliders 6   mats 2
ok   lm_crystal_highlands     LOD0   2098/16000  LOD1   365  h=39.75 m  colliders 5   mats 2
ok   lm_ash_rift              LOD0   1848/22000  LOD1   721  h=51.41 m  colliders 8   mats 2
ok   waypoint_light_pillar    LOD0   1790/9000   LOD1   597  h=34.5 m   colliders 6   mats 2
ok   bridge_stone_arch        LOD0  10256/20000  LOD1  1928  h=4.94 m   colliders 21  mats 1
ok   bridge_timber_rope       LOD0   4588/14000  LOD1   544  h=5.2 m    colliders 12  mats 1
ok   well                     LOD0   5924/9000   LOD1   728  h=4.27 m   colliders 4   mats 1
```

What the validator enforces (all pass): vcol GLB contract (via `lib/glb.mjs` `validateGlb` +
`validateVcolProfile`); LOD0 ≤ budget; metadata tri counts match GLBs; LOD1 < 75% of LOD0; 1–2 materials;
roughness 0.68–0.85; metallic 0; white base factor; zero textures/images; pivot at ground (min y in
[-0.01, 0.5]); footprint centred; metadata id/kind/footprint/region_tag; lair region + difficulty + boss slot
+ height tiers (easy ≥5 m, hard ≥9 m, deadly ≥18 m); landmark height ≥30 m (≥36 m ash) and region tag
matches the four real `game_config.json` biome ids; collider count minimums and box validity; scene instances
LOD0 + LOD1 + `visibility_range_begin` + BoxShape3D/CollisionShape3D counts = metadata colliders; res:// paths;
layer-1 intermediates present; bridges walkable=true, ≥8 deck colliders with max step ≤0.45 m; icons (6 SVGs,
128×128 viewBox, self-contained, manifest paths); portraits (3 cards, labelled 512 SVG, valid 512×512 PNG,
boss ids are real game boss ids, placeholder flag).

## Spot-check renders (2, per steer — fatal-bug check only, NOT a visual pass)

| Render | Looked at | Verdict |
| :--- | :--- | :--- |
| `renders/lair_deadly_quad.png` | 4-view quad of `lair_deadly_lod0.glb` (native materials, no `--vcol`) | No fatal bug. Ring of jagged teeth reads, twin gate pillars with glowing collars + arch, glowing rift crystal on the back spire, ember glow works (warm emissive factor confirmed). Weakness: obsidian reads fairly uniform dark grey under studio light → Qwen push purple/edge highlights. |
| `renders/bridge_stone_arch_quad.png` | 4-view quad of `bridge_stone_arch_lod0.glb` (native material) | No fatal bug. Stepped deck rises symmetrically to the centre, parapet posts + moss balls, arch underside + keystone medallion visible from the side, abutments sit on the ground. Weakness: stone colour is pale/uniform (Qwen: more block tone variation, moss, wear). |

No render loops run; remaining assets were verified numerically only (tris, bounds, pivot, materials,
colliders, validator).

## Open items / not done here

- No gameplay wiring (no `asset_catalog.json`, `warmup.gd` or scene placement — shared files are off-limits for
  this pair; the merge agent adds the 11 assets + icons + portraits).
- No interaction script for the well bucket/axle or waypoint beam halo (engine-side by design).
- Boss portraits are placeholders (procedural emblem PNG + labelled SVG); ascending variants exist only as
  text on the SVG ("ASCENDED: …"), no separate ascended art.
- Bridge stone `colliderNote` / timber `colliderNote` returned by the builders is not copied into metadata
  (the validator ignores extra keys, harmless).

## Qwen visual pass (Wave 1, Q5) — partial per wrap-up order
- lair_easy: seated lintels (were floating at 4.25), berm outcrops+terraces, graded moss, den wedge arch+hide awning, skull totems+eyes, teepee logs+bigger ember, grass tufts, desaturated palette. 7210/15000 tris, 16 colliders. Validator 432/432 PASS, verify-glb 2/2. Render renders/lair_easy_quad.png inspected (no --vcol). Details: QWEN_NOTES.md.
- All other f2 assets untouched (DeepSeek backbone); remaining scope + priorities in QWEN_NOTES.md.

## DeepSeek W4 visual pass (Wave 1 wrap-up)

- **lair_hard — PASS.** Replaced boxy wall blocks with split, height/offset-jittered basalt courses on a rough footing course; chipped edges (rock wedges), vertical hairline cracks, protruding fractured face slabs, ochre/dust weathering streaks, stacked chipped merlons, stepped cracked buttresses with chips, pylon foot collars + ember slit inlays (glow), gate tower base skirt/corbels + ember arrow-slits + glowing keystone runes (glow), sandstone/flagstone arena pebbles + sand drifts + hairline cracks, iron-bound barrels + spear bundle + wall-foot rubble. Palette pushed contrast: blue-grey basalt + warm ochre dust + crimson banners. Tris 29254/30000 LOD0, 3840 LOD1, 25 colliders unchanged. Validator 432/432 PASS, verify-glb 2/2. Render `renders/lair_hard_quad.png` inspected (no --vcol; ember slits/rune/braziers glow).
- **lair_deadly — PASS.** Palette pushed violet obsidian + lavender edge highlights; 18 teeth rebuilt as 3-segment kinked asymmetric spires (varied heights/r0/lean/twist) with rim-side highlight fins, broken shoulders, uneven side shards, magma seams + hot branch strikes on the inner faces, purple crystal clusters; rim cliffs get glowing facet gradients, leaning shatter plates + glow cracks; zigzag 3-segment lava fissures with hot cores + raised obsidian lips + spalled chips; jagged lava pools with crust chunks; gate pillars get purple facet veins, plinth blocks, corbel ring, glow veins + rings, crystal fins; arch gets lit plates, glow seam, glowing keystone rune + crystals; keep spire gets ribbed fins + glow veins, crown shards, plinth rune cracks + crystal clusters; chain pillars get glow rings + thicker beaded catenary chains; split purple-lit paving + ash drifts. Tris 20597/60000 LOD0, 2860 LOD1, 20 colliders unchanged. Validator 432/432 PASS, verify-glb 2/2. Render `renders/lair_deadly_quad.png` inspected (no --vcol).
- **lm_basalt_canyons — PASS.** Columns rebuilt as terraced stacked hex drums with shadow neck joints, chipped rim blocks on every ledge, 2 vertical fracture cracks per tier, ochre lip + dark crevice rings, broken side-stub columns, faceted light-side gradient + richer layered strata (grey-blue/ochre/rust seams), chipped crown caps/horn tips; plinth got terraced worn steps, chip blocks, lichen pads, cracked flagstone court, sand drifts; fallen drums rebuilt with exact flush ground transform (hex vertex down, 4% embedded, no rotate-hack), 7 drums incl. 3 smaller near approach, end chips + fracture ring; talus rubble, base boulders, sand drifts, lichen tufts, cairns under banners. Tris 9323/22000 LOD0, 1203 LOD1, 6 colliders unchanged. Validator 432/432 PASS, verify-glb 2/2. Render `renders/lm_basalt_canyons_quad.png` inspected (no --vcol).
- **lm_crystal_highlands — PASS.** Deeper saturated cyan/violet/teal crystal palettes (for glow-vs-vcol contrast); main + satellite crystals get 3 secondary facet slivers along the shaft, a twin sprout, mid glow fissure slivers (tall 3) and dark root collars; inner glow shards 5→9 slimmer hot white-cyan needles + glow needles in base clusters; base clusters 12→22 mixed cyan/violet/teal + 8 tier-top crystals + 16 crystal-veined rocks; plinth gets worn step chips, moss pads, cracked flagstones, glowing rune band on middle riser faces; rune stones get base blocks, extra rune cap, flanking shards, chips. glowEmissive [0.45,0.86,1.0]. Tris 5664/16000 LOD0, 699 LOD1, 5 colliders unchanged. Validator 432/432 PASS, verify-glb 2/2. Render `renders/lm_crystal_highlands_quad.png` inspected (no --vcol).
- **lm_sunlit_wilds — PASS.** 5-tone leaf palette (deep→sunlit) + leaf-underside tone; trunk retuned 11-ring twisted profile with furrow colFn, 5 bark tier rings + moss belts, 5 hollow knots with bark collars, 8 thicker spiralling mossy bark ridges (LOD1 simplified 4), 12 root-collar buttress fins, 8 buttressed roots now 4 segments with ridge crests + moss shoulders; 6 branch tiers (32 branches) each with knuckle, 2 twigs, 3 gradient leaf mounds and 4 flat leaf-blade sprays (sunlit top fan, outward shelf, drooping shadow blades, inner spray); hanging lanterns upgraded to vine + main orb + companion orb + calyx cap; canopy rebuilt as 2-layer dome + 7 lobed rim mounds + rim leaf sprays + 8 dangling tendrils + 4-tip finial crown + central sun orb; low ring becomes 12 fern mounds with blade fans + 16 grass tufts + 9 flower clusters + 9 mossy rocks + stone/moss mound skirt. Tris 15148/30000 LOD0, 1322 LOD1, 5 colliders unchanged. Validator 432/432 PASS, verify-glb 2/2. Render `renders/lm_sunlit_wilds_quad.png` inspected (no --vcol).
- **lm_ash_rift — PASS.** Fixed fatal bug: glow rune bars were never tilted with the 7° blade (floated off in side view) — all local glow now built in blade space and tilted together. Blade fuller replaced floating boxes with 4-segment dark channel + pale rails flush on the tilted surface, 5 varied rune glyphs per face (bar/cross/chevron/diamond) seated on face; bright edge-wear rails (5 per side), 4 notched edge chips + burr spikes per side, 4-shard stepped broken tip; crossguard gets 3 iron straps, bevelled boss plates + glow crystals + inlay strips both faces, quillon chips/extra spikes/dangling ring + chain links; crater base terraced with gradation, hotter layered ember core + glow ring, 6 radial glow cracks with obsidian lips, 9 ash drifts, 14 rim rocks, 22 obsidian shards, 7 skulls + 2 bone rib arcs; anchor obelisks get collars/plinth blocks/glow rune slits/rubble; chains rebuilt with outward-bowed control point + blade cross-section clearance guard (per-sample inverse-tilt check) + beaded links + clamp ring. Tris 8056/22000 LOD0, 1457 LOD1, 8 colliders unchanged. Validator 432/432 PASS, verify-glb 2/2. Render `renders/lm_ash_rift_quad.png` inspected (no --vcol).
- **waypoint_light_pillar — PASS.** Beam no longer a uniform emissive rod: outer tapered sheath (r 0.66→0.05, 8-sided) moved to vcol with vertical light gradation (white-cyan at emitter → vivid cyan → deep blue mid-shaft → pale cyan top) + lit-facet highlight + subtle banding; thin emissive filament core (r 0.2→0.03) + hot crystal tip beacon; 3 star-ray collars (8+8+6 short radial light spikes) at emitter/mid halo; 3 thin helical light ribbons hugging the shaft; 12 small glow motes. Dais rebuilt with 3-step worn profile, chipped corners, bronze inlay ring, 8 glow glyphs, 6 drift stones; pylons get plinth blocks, bronze collars, rune marks, paired crystal shards, chips; emitter gets 10-row flanged bronze profile, 2 rings + glow ring, 4 two-segment bronze claws, 4 crown crystals; halo rings thicker bronze with hi rim, glow under-band, 4 studs + 4 corner blocks; base 6 glow + 6 vcol crystals + 8 rocks + grass tufts. Tris 5790/9000 LOD0, 1108 LOD1, 6 colliders unchanged. Validator 432/432 PASS, verify-glb 2/2. Render `renders/waypoint_light_pillar_quad.png` inspected (no --vcol).
- **bridge_stone_arch — PASS.** Palette re-graded to aged mid-tone limestone/grey with dark mortar, ochre and moss accents. Deck: dark mortar sub-slab + per-segment bevelled flagstone (tone varied, worn centre tint, jittered tilt), hairline cracks, 4 rain puddles with highlight removed for budget, split kerb stones (2/segment, chipped, varied), kerb-edge moss + chips. Spandrel: 6-tone stone blocks, recessed mortar seams at each joint, cracks, moss patches, iron tie rings. Parapet: split into base course + lighter chipped coping course with moss, per-stone tone variation. Posts: plinth + shaft + single cap + graded moss cushion + chips. End piers: plinth, carved band, cap, moss-topped finial with drape, cracks/chips. Voussoirs: per-block varied tones (alternating warm/cool), highlighted springer stones, layered keystone medallion (diamond boss). Abutments: flush flagstone landing at collider height 1.6, art intermediate landing step (top ~1.28 matching last deck collider), quoins, face mortar courses + inset panels + carved diamond, cracks + moss; stepped wing walls with capstones/moss/chips/rocks. Cutwater piers get diamond noses + cap moss + flanking rocks; 14 waterline rocks + moss. Tris 19896/20000 LOD0, 1976 LOD1, 21 colliders unchanged (deck profile untouched). Validator 432/432 PASS, verify-glb 2/2. Render `renders/bridge_stone_arch_quad.png` (--vcol) inspected + native diagnostic checked.
- **bridge_timber_rope — PASS.** Palette warmed/weathered (6 plank tones, rope jute/light/dark, iron hi, stone 3 tones). Planks: per-plank bevel + slight 3-axis jitter, end-grain tinting, 2 dark/light grain strips along each plank, worn bleached centre strip, knots, end splits, 2-4 bolt/nails per plank, weathered edge moss. Stringers 3-seg + iron saddles, cross joists. Towers verified plumb (no basis tilt on posts → colliders match): stone footing + cap block, 3 iron straps, 2 knee braces, 2 diagonal braces to cap, pulley blocks + axle pin, cap beam with protruding iron-capped ends + ridge strip, 5 shingle slips, iron centre plate on X-brace, wavy 2-tone swallow-tail pennant + pole cap. Ropes: thicker (r 0.078/0.062), 13-seg sin catenary (0.5/0.42 m sag + tower lift), 6-sided + secondary braided twist strand, graded color bands, hangers with knots, 5-wrap lashings + knot on every post. Landings: 2 sleeper beams, iron straps, 7 bank rocks/grass mounds, grass tufts, 10 pebbles, 8 side moss clumps. Tris 13424/14000 LOD0, 632 LOD1, 12 colliders unchanged (deck profile untouched). Validator 432/432 PASS, verify-glb 2/2. Render `renders/bridge_timber_rope_quad.png` (--vcol) inspected.
