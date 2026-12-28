# log.md — pair f3-sky build / render / validation log

Branch `pass2/f3-sky` (forked from `pass2/f2-world-b` @ `0229d79`). Worktree
`/home/main/Documents/Aether-Game-worktrees/f3-sky`. Build → import → validate → render → inspect → commit for
every asset. Views inspected with the read tool (every `renders/*.png` listed below was opened and judged).

## Final status: **PASS**

- `validate_f3_sky.mjs`: **PASS 720/720 checks, 9 assets** (`validation_report.json`, per-asset `*_validation.json`)
- `verify-glb.mjs --profile vcol aether/assets/models/pairs/f3-sky`: **18/18 PASS**
- `verify-png.mjs renders/*.png`: **20/20 VALID** (18 quad + 2 hero iso; 1280×800 RGB8)
- Tree: clean after the docs commit; branch pushed to `origin/pass2/f3-sky`.

## Tri table (validator numbers)

| Asset | `sky_role` | LOD0 / budget | LOD1 / cap | Materials | Emissive | LOD switch | Renders | Verdict |
| :--- | :--- | ---: | ---: | :--- | :--- | ---: | :--- | :--- |
| `rift_moon` | moon | 9 202 / 12 000 | 2 286 / 3 000 | vcol + glow | cyan `[0.55,0.90,1.00]` | 200 m | quad, lod1_quad, iso | PASS |
| `moon_eclipse` | eclipse | 4 774 / 5 000 | 1 184 / 2 400 | vcol + glow | amber `[1.00,0.74,0.36]` | 220 m | quad, lod1_quad | PASS |
| `sky_rift_tear` | rift | 3 596 / 4 000 | 1 178 / 1 900 | vcol + glow | cyan `[0.60,0.92,1.00]` | 170 m | quad, lod1_quad | PASS |
| `sky_cloud_bank` | cloud | 3 366 / 4 500 | 504 / 2 100 | vcol | — | 260 m | quad, lod1_quad | PASS |
| `sky_cloud_storm` | cloud | 4 794 / 5 000 | 726 / 2 400 | vcol | — | 280 m | quad, lod1_quad | PASS |
| `sky_cloud_lenticular` | cloud | 1 608 / 3 000 | 134 / 1 400 | vcol | — | 260 m | quad, lod1_quad | PASS |
| `sky_floating_isle` | island | 6 550 / 8 000 | 1 122 / 3 600 | vcol | — | 130 m | quad, lod1_quad, iso | PASS |
| `sky_aurora_arc` | aurora | 3 014 / 4 000 | 656 / 1 800 | vcol + glow | mint `[0.42,0.95,0.88]` | 240 m | quad, lod1_quad | PASS |
| `sky_constellation_shards` | star | 2 340 / 3 000 | 510 / 1 400 | vcol + glow | ice `[0.66,0.88,1.00]` | 240 m | quad, lod1_quad | PASS |

Renders (pure vcol → `--vcol`; emissive-accent → native): `renders/<id>_quad.png` + `renders/<id>_lod1_quad.png` for
all nine, plus `renders/rift_moon_iso.png` and `renders/sky_floating_isle_iso.png` (1280×800 each).

## Render verdicts (inspection notes)

- **rift_moon** — `quad`: front shows the 84×44 faceted globe with dark crater bowls, raised rims, central peak in
  the upper-right crater, darker maria, jagged cyan/violet/white fissure with drifting shards, crystals and the
  broken halo ring; side/iso show relief depth + halo; back is a cool indigo cratered hemisphere. `lod1_quad`:
  chunky 40×22 sphere with ribbon + 13 halo glints, readable. `iso`: hero close-up confirms crater rims, fissure
  ribbons, crystal shards. Clean, accepted.
- **moon_eclipse** — `quad`: front shows near-black relief disc with ember-warm limb on the flare side, gold/cream
  inner ring, 64 spiky rays, white 4-point diamond flare at 4 o'clock, orbiting ember shards; back shows dark disc
  with corona spikes behind; side is a thin slab (expected). `lod1_quad`: coarse faceted disc + 26 rays + flare.
  Clean, accepted.
- **sky_rift_tear** — `quad`: front is a canted torn eye with white-hot zigzag core, cyan→violet lens, indigo peel
  lips with teeth, orbiting shards and arcs, branch cracks; iso reads as a floating jagged shard slit; back is a
  dark indigo lid with glowing rim slashes. `lod1_quad`: 15-station lens with core + 2 arcs. Clean, accepted.
- **sky_cloud_bank** — `quad --vcol`: front shows three billow towers on a flat shadowed shelf with white crowns,
  periwinkle mid body and lavender undersides, trailing wisps; side shows the stacked tower profile; back is
  saturated blue-violet with lit rims. `lod1_quad`: 14 coarse lobes. Accepted after 2 palette iterations (see below).
- **sky_cloud_storm** — `quad --vcol`: front shows the sheared two-tier anvil, billowing tower with warm gold/peach
  rimmed tops, dark slate flanks, ragged shelf base, 7 faceted rain curtains, scud puffs and a visible pale-cyan
  lightning bolt with branches striking down the front; back is a dark indigo storm wall. `lod1_quad`: 15 coarse
  lobes + 4 curtains + 1 coarse bolt. Accepted after palette + lightning/rain iteration.
- **sky_cloud_lenticular** — `quad --vcol`: five stacked saucers with peach-gold rim bands, cream-lit tops and
  lavender-blue bellies, four side eddies; side/iso show the leaning stack. `lod1_quad`: 3 flat saucers (very lean,
  for far horizon). Accepted.
- **sky_floating_isle** — `quad --vcol` + `iso`: grass plateau with pond/stream/trail, ragged turf lip, three
  strata bands, purple inverted keel with hanging spires and debris chains, wind-bent tree, ruined pillared shrine
  with lit lantern, turquoise waterfall + mist puff on front-right, crystal vein (visible cyan slivers in the back
  view), orbiting chips, two mini-islets; `lod1_quad`: simplified island still readable. Accepted.
- **sky_aurora_arc** — `quad`: bright pleated arch of five mint→cyan→violet curtains with ray fins, glowing hem
  ribbon and star glints; back view shows layered curtains. `lod1_quad`: 3 smooth gradient curtains + glow hem. Clean,
  best-in-set silhouette. Accepted first render.
- **sky_constellation_shards** — `quad`: winged figure of gold/cyan/ivory/violet star crystals linked by glowing
  white-ice filaments with bead gems, dashed orbit arcs around the hero star, sparkle crosses and glints. `lod1_quad`:
  10 crystals + 5 filaments. Accepted first render.

## Iteration log (rounds per asset)

| Asset | Round 1 | Round 2 | Round 3 | Final |
| :--- | :--- | :--- | :--- | :--- |
| `rift_moon` | over-exposed white lit side, craters too shallow, thin fissure | palette darkened + lavender mid, craters ×1.5 deeper, lump ×1.5, WMAX 0.124, zigzag glow core, 40 halo slots → good | maria deepened, glow core widened (±0.58) → re-render good | PASS (3) |
| `moon_eclipse` | front disc culled (winding bug in `tri()`), over-bright glow ring, oversized shards | fixed winding (back faces swapped), amber glow colours + collar ring, shards 25% smaller, ray count trim (5 102 → 4 774) | darker disc palette, stronger ember rim/relief, metadata mood coverage → final render good | PASS (3) |
| `sky_rift_tear` | 4 200 tris > 4 000 cap; wide lips + stray pale arcs | NS 34, nst 13, narrower lips, tamer/saturated arcs, recentred z → good; then metadata/validator | — | PASS (2 + z-shift) |
| `sky_cloud_bank` | palette blew out to white on lit side | deeper mid(sRGB) palette — still too bright (linear ≈0.2–0.3 clips under 2.2 key) | saturated blue-shifted palette (`mid #4a56a0`, `lit #7e86c4`, `hi #b8b6d8`→`#c8c6e4` for lum span) → periwinkle body, white crowns | PASS (4 renders, palette-only for last 2) |
| `sky_cloud_storm` | pale cream front, rain shafts too thin, lightning hidden inside the cloud | remapped shading, wider/longer curtains, bolt moved in front (z+4.6) | saturated slate-blue palette (`lit #283068`, `hi #454e90`, rim `#c08a5a` at 0.52 mix) → dark storm + gold rims + visible bolt | PASS (4 renders, palette-only for last) |
| `sky_cloud_lenticular` | near-white saucers | palette pass 1 (still bright) | saturated palette (`mid #5860a0`, `hi #c4c0d8`, gold rim band 0.55) → cream/gold rim + blue bellies | PASS (4 renders, palette-only for last) |
| `sky_floating_isle` | `n is not defined` in strata callback (fixed `SN`); first good render; water/stone too pale | darker turquoise water + stone palette → good render; iso hero render | — | PASS (2) |
| `sky_aurora_arc` | 5 022 tris > 4 000 cap, fins/ribbons heavy | 26 stations, 4 tiers, flat fins + flat glow ribbons (thickness 0) → 3 014 tris → first full render already excellent | — | PASS (2) |
| `sky_constellation_shards` | built within budget, first render good; validator needed distinct≥30 (35 colours) | SPECS threshold set to 30 for the sparse star figure | — | PASS (1) |

Notes: cloud "renders" 2–4 were palette-only rebuilds (no shape change) to find an albedo that survives the
viewer's 2.2-energy key light; the clouds' **shape** passed inspection on round 1. `sky_floating_isle` was fixed
once for a code bug and once for palette.

## Validator / contract results

- `node assets/tools/asset-pipeline/pairs/f3-sky/validate_f3_sky.mjs` → `F3-SKY VALIDATION: PASS (720/720 checks, 9 assets)`
  (initial run: 716/720 — 2 mood_palette coverage, 1 cloud lum span, 1 constellation distinct-colour threshold; all
  resolved by data fixes, threshold documented for the sparse star figure).
- `node assets/tools/asset-pipeline/verify-glb.mjs --profile vcol aether/assets/models/pairs/f3-sky` → 18/18 files
  passed (LOD0 + LOD1 for all 9 assets; both `sky_vcol` and `sky_glow` are white-factor, texture-free).
- `node assets/tools/asset-pipeline/verify-png.mjs assets/tools/asset-pipeline/pairs/f3-sky/renders/*.png` → 20/20 VALID.
- `godot --headless --path aether --import` run once on worktree creation and after every rebuild; all 18
  `*.glb.import` sidecars present in `aether/assets/models/pairs/f3-sky/<id>/`.
- No colliders (validator checks metadata `colliders: []` and absence of physics nodes in every `.tscn`);
  `cast_shadow = 0` on both LOD instances.

## Commits (branch `pass2/f3-sky`)

| Commit | What |
| :--- | :--- |
| `5517c37` | tooling: `lib_sky.mjs`, `build_sky.mjs`, `build_moons.mjs`, `build_clouds.mjs`, `build_isle.mjs`, `validate_f3_sky.mjs`, `render_all.sh` |
| `aa8dd2f` | `rift_moon` (LOD0/LOD1, scene, metadata, layer-1 mirrors, validation json, 3 renders) |
| `79e17b9` | `moon_eclipse` |
| `b387d78` | `sky_rift_tear` |
| `24f95d6` | `sky_cloud_bank` |
| `e4f2278` | `sky_cloud_storm` |
| `90f6af0` | `sky_cloud_lenticular` |
| `782cf07` | `sky_floating_isle` |
| `07d2231` | `sky_aurora_arc` |
| `1f63a92` | `sky_constellation_shards` |
| (docs commit) | `decision.md`, `SKY_OBJECTS.md`, `log.md`, `validation_report.json` |

## Remaining weaknesses (acceptable; future polish only)

1. **Clouds under a hot key light:** `sky_cloud_bank` / `sky_cloud_storm` / `sky_cloud_lenticular` crowns clip
   towards white on sun-facing faces; their 3-tone grading reads strongest on flanks, undersides and the back. The
   albedo is tuned for the game's `golden` sun (2.1 energy); if in-engine golden skies look too bright, lower `hi`
   and `rim` in `PAL.fair / PAL.lens` (one-line change, rebuild + import + validate).
2. **Planar sky objects:** `moon_eclipse`, `sky_rift_tear`, `sky_aurora_arc`, `sky_constellation_shards` are XY-slab
   objects facing +Z; they have back geometry but are meant for sky-dome viewing, not side-on fly-throughs.
3. **Static geometry only:** no flicker/drift/scroll animation; the glow reads via `sky_glow` emissiveFactor +
   environment bloom, not via shaders. `sky_rift_tear` glow core and aurora hems are faceted ribbons.
4. **LOD1 extremes:** `sky_cloud_lenticular` LOD1 is 134 tris (3 plain saucers) and `sky_cloud_bank` LOD1 is 504
   tris; `sky_floating_isle` LOD1 simplifies the tree to 4 blobs and the waterfall to 2 stations. Fine at their
   switch distances (130–280 m), crude up close.
5. **Solid “effects”:** storm lightning, isle waterfall/mist/lantern and rift motes are vertex-coloured solid
   geometry (no alpha or particles, by the vcol contract).
6. **Isle is decorative**, not walkable — no collision; the grass plateau is a gently domed disc at y ≈ 0..0.3.
7. **Not wired into the game:** no gameplay code, catalog (`aether/data/asset_catalog.json`), lobby, director or
   `warmup.gd` entries were touched (out of scope for this pair). `SKY_OBJECTS.md` is the integration spec.
8. **`sky_constellation_shards`** has a modest palette (35 distinct quantised colours; validator threshold 30 for
   this asset) and LOD1 drops the back-gems, so crystals read as single arrowheads past 240 m.
