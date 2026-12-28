# SKY_OBJECTS — usage, placement and mood guide (pair f3-sky)

Nine free-floating sky / celestial props that read against the game's eight sky moods (`environment_controller.gd
→ MOODS`: `golden, fractured, storm, cataclysm, blood, lowg, arcane, ash`). All are vertex-colour, untextured, Y-up,
+Z = front, **collider-free**, and **shadow-casting off** in their scenes. Nothing is wired into gameplay, the lobby,
the director or `aether/data/asset_catalog.json` yet — this file is the integrator's spec.

## 1. How to place them

- **Instance the scene** `res://assets/models/pairs/f3-sky/<id>/<id>.tscn` (LOD0 + LOD1 with automatic
  `visibility_range_begin`, shadows off) or the raw GLB `_lod0.glb` if you handle LODs yourself.
- **Face +Z toward the play area** (the fissure, eclipse flare, torn lips, waterfall and shrine are authored on +Z).
  Rotate about Y for variety; roll about Z is free for the rift tear, aurora and constellation.
- **Sky anchor:** for far-sky props (moon, eclipse, rift tear, aurora, constellation) parent them to a node that
  follows the camera on XZ only (or a fixed far marker) so they do not slide out of the sky dome; clouds can be
  world-placed or camera-following with slow drift. The isle is meant to be a *place in the world* (fixed position,
  reachable by flight) — the others are backdrop / event objects.
- **Transforms:** each asset is authored at its real model-space size (see table). Suggested `scale`, height and
  distance are metadata fields (`placement`), repeated below. Scale is uniform; nothing relies on non-uniform scale.
- **Lighting in engine:** the GLBs carry `sky_vcol` (roughness 0.8, metallic 0) and optionally `sky_glow`
  (roughness 0.72 + `emissiveFactor`). Keep them lit by the scene sun/ambient — the vertex colours already carry
  baked 3-tone grading, so even flat ambient reads. The environment's glow/bloom picks up `sky_glow` automatically
  (it needs no extra material setup); `sky_glow` colours are per-asset (table below) and are **not** multiplied by
  `COLOR_0`, so all glow geometry in one asset shares that hue.
- **No shadows:** `cast_shadow = 0` is set on both LOD instances in the `.tscn`. Keep `shadow_casting` off if you
  instance raw GLBs, otherwise the moon and clouds will throw giant shadows across the terrain.
- **No collision / no interaction:** sky props are decorative. The floating isle is not walkable (no colliders);
  if a walkable sky island is ever wanted, add a ground-reachable variant with a proper collider island on the
  plateau (grass top is a gently domed 10–11 m disc around y ≈ 0..0.3).

## 2. Mood reference (read-only source: `aether/scripts/vfx/environment_controller.gd`)

| Mood | Sun colour / energy | Zenith | Horizon | Cloud lit | Cloud dark | Rift | Stars |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `golden` | warm white 1.0,0.86,0.66 / 2.1 | blue 0.06,0.30,0.80 | pale blue 0.72,0.82,0.92 | ivory 1.0,0.97,0.92 | blue-grey 0.52,0.60,0.76 | 0.0 | 0.0 |
| `fractured` | warm orange 1.0,0.68,0.42 / 1.9 | indigo 0.12,0.16,0.50 | orange 0.95,0.56,0.34 | peach 1.0,0.74,0.55 | plum 0.32,0.24,0.42 | 0.28 | 0.1 |
| `storm` | cool blue-grey 0.6,0.68,0.9 / 0.85 | near-black 0.035,0.05,0.10 | grey-violet 0.24,0.24,0.34 | slate 0.46,0.48,0.60 | ink 0.07,0.08,0.13 | 0.55 | 0.0 |
| `cataclysm` | ember 1.0,0.55,0.36 / 1.6 | black-plum 0.05,0.012,0.035 | dark ember 0.55,0.15,0.08 | 0.70,0.30,0.20 | 0.09,0.03,0.05 | 1.0 | 0.25 |
| `blood` | red 1.0,0.18,0.12 / 1.2 | blood black 0.10,0.0,0.012 | crimson 0.50,0.05,0.04 | 0.70,0.13,0.10 | 0.10,0.01,0.02 | 0.35 | 0.5 |
| `lowg` | cool white 0.75,0.9,1.0 / 1.4 | deep teal-blue 0.08,0.2,0.34 | aqua 0.5,0.75,0.78 | 0.85,0.96,1.0 | 0.3,0.42,0.55 | 0.3 | 0.8 |
| `arcane` | pale violet 0.55,0.6,1.0 / 0.65 | navy 0.02,0.02,0.09 | indigo 0.16,0.15,0.36 | 0.36,0.36,0.66 | 0.04,0.04,0.12 | 0.4 | 0.0 |
| `ash` | pale ash 0.85,0.72,0.6 / 0.55 | dark ash 0.20,0.18,0.17 | 0.36,0.32,0.29 | 0.5,0.45,0.42 | 0.2,0.18,0.17 | 0.0 | 0.0 |

Because every prop is lit by the scene sun, the same asset re-tints per mood: the warm ivory moon turns orange in
`fractured`, crimson in `blood`, cold lavender in `lowg`/`arcane`; clouds inherit `cloud_lit`/`cloud_dark`
tones; the turquoise water and amber lantern of the isle stay legible in every mood.

## 3. Master table

| Asset (`sky_role`) | Model size W×H×D | Pivot | Suggested distance / height / scale | LOD switch | Tris LOD0 / LOD1 | Materials | Render mode |
| :--- | :--- | :--- | :--- | ---: | :--- | :--- | :--- |
| `rift_moon` (moon) | 13.4 × 12.4 × 13.3 m (globe ⌀ 10 m + shards/halo) | visual centre | 150–420 m / 120–260 m / ×0.8–2.6 | 200 m | 9 202 / 2 286 | vcol + glow `[0.55, 0.90, 1.00]` cyan | native |
| `moon_eclipse` (eclipse) | 13.4 × 12.8 × 2.9 m (disc ⌀ 8 m + corona) | visual centre | 180–460 m / 140–300 m / ×0.9–2.4 | 220 m | 4 774 / 1 184 | vcol + glow `[1.00, 0.74, 0.36]` amber | native |
| `sky_rift_tear` (rift) | 14.5 × 11.1 × 3.3 m (slit ≈ 14.8 m long) | visual centre | 100–320 m / 70–220 m / ×0.7–2.2 | 170 m | 3 596 / 1 178 | vcol + glow `[0.60, 0.92, 1.00]` cyan | native |
| `sky_cloud_bank` (cloud) | 28.0 × 7.6 × 7.8 m | visual centre | 80–300 m / 45–160 m / ×0.8–2.8 | 260 m | 3 366 / 504 | vcol only | `--vcol` |
| `sky_cloud_storm` (cloud) | 33.8 × 18.1 × 9.6 m | visual centre | 90–340 m / 55–190 m / ×0.8–2.8 | 280 m | 4 794 / 726 | vcol only | `--vcol` |
| `sky_cloud_lenticular` (cloud) | 15.3 × 7.5 × 8.3 m | visual centre | 120–380 m / 90–240 m / ×0.8–2.6 | 260 m | 1 608 / 134 | vcol only | `--vcol` |
| `sky_floating_isle` (island) | 14.6 × 17.6 × 15.9 m (plateau ⌀ ≈ 10.5 m; keel to −13 m) | plateau top centre y = 0 | 35–160 m / 18–90 m / ×0.7–2.4 | 130 m | 6 550 / 1 122 | vcol only | `--vcol` |
| `sky_aurora_arc` (aurora) | 26.1 × 21.5 × 6.6 m | visual centre | 110–340 m / 110–260 m / ×0.8–2.6 | 240 m | 3 014 / 656 | vcol + glow `[0.42, 0.95, 0.88]` mint | native |
| `sky_constellation_shards` (star) | 15.4 × 9.5 × 2.6 m | visual centre | 140–420 m / 130–280 m / ×0.9–2.8 | 240 m | 2 340 / 510 | vcol + glow `[0.66, 0.88, 1.00]` ice | native |

Apparent size at the middle of each distance range: `rift_moon` ×1.6 → ⌀ 16 m at 285 m ≈ 3.2° (about 1/12 of the
40° viewer FOV — a prominent but plausible moon); `moon_eclipse` ×1.6 → 13.4 m at 320 m ≈ 2.4°; `sky_rift_tear`
×1.4 → 20 m at 210 m ≈ 5.5°; `aurora` ×1.6 → 42 m at 225 m ≈ 10.5°; `cloud_storm` ×1.8 → 61 m at 215 m ≈ 16°;
`sky_floating_isle` ×1.4 → 20.5 m at 95 m ≈ 12°.

## 4. Asset cards

### `rift_moon` — hero shattered moon
- **Reads as:** pale ivory/lavender faceted moon with three big crater basins (raised rims + central peaks + dark
  floors), dark maria plains, a jagged white-cyan → violet → ember fissure with raised lips, pulsing emissive cyan
  core, drifting rock/crystal shards and a broken halo ring of glints. Far side is a cool cratered indigo hemisphere.
- **Placement:** far sky behind the play space, upper-left or upper-right of the default camera. Face +Z at the play
  area. Do not spin so far the fissure leaves the front hemisphere (a ±25° yaw wobble is safe).
- **Mood fit:** best — `golden` (ivory moon on blue + glowing cyan rift), `fractured`, `storm`, `lowg`, `arcane`;
  ok — `cataclysm`, `blood`, `ash` (rock turns ember/crimson/dim, fissure still cyan). In `blood`/`cataclysm` the
  ember flecks on the rift lips and the moon's warm bake blend into the sky while the cyan core pops.
- **Emissive:** `sky_glow` cyan `[0.55, 0.9, 1.0]` — zigzag fissure core + 12 drifting motes. Pure vcol carries the
  cyan/violet/ember spill so the object still reads if the glow material is stripped.
- **LOD:** 200 m switch; LOD1 (2 286) keeps the 40×22 lumpy sphere, the fissure ribbon/core, craters via the same
  radius field, 3 shards, 2 crystals, 13 halo glints. Good to 450 m+ (subtitle: at 600 m the halo glints become
  2-pixel dust; acceptable).
- **Weaknesses:** front-lit region is still bright pale lavender (crater floor contrast carries the relief); the
  outer halo is a ring of separate crystal glints, not a continuous ring; the back of the rift has no geometry
  (back lid colour only), so avoid viewing the fissure from behind.

### `moon_eclipse` — solar eclipse event object
- **Reads as:** near-black relief moon disc (visible crater rims, maria, warm ember-lit right/lower limb) eclipsing a
  blazing layered corona: thin hot inner ring, gold→ember collar, 64 wind-blown rays (long side toward upper-left),
  pale-gold diamond-ring flare at −38° plus 3 small flares, 15 Baily's-bead beads and a tilted orbit of 10 ember
  shards (2 molten).
- **Placement:** sky-event replacement/addition for the moon in escalation moods; face +Z, flare lower-right
  (matches the viewer key light; re-roll it with a Y rotation if your sun is elsewhere). At 320 m ×1.6 it dominates
  but leaves room for clouds to silhouette against it.
- **Mood fit:** best — `cataclysm`, `blood`, `fractured`, `storm`; ok — `ash`, `golden`, `lowg`, `arcane` (in
  `golden` it reads as a gold eclipse on blue; in `arcane`/`lowg` it becomes a violet-ringed eclipse, still legible
  because the disc is near-black).
- **Emissive:** `sky_glow` amber `[1.0, 0.74, 0.36]` — inner ring, 15 beads, 4 flares, 2 molten embers + 5 slivers.
- **LOD:** 220 m switch; LOD1 (1 184) keeps a coarse 20-seg relief disc, 26 rays, 28-seg ring, 6 beads, 1 flare,
  5 shards.
- **Weaknesses:** side-on it is a thin 3 m slab (intended for sky-dome viewing; do not place it edge-on to the
  play area); the inner emissive ring is bright enough to read pale cream in a bright studio/test light — under the
  dark moods its bloom dominates; ember shards look like floating gems rather than burning rock.

### `sky_rift_tear` — "the sky is breaking" anomaly
- **Reads as:** a 15 m torn eye canted −24° (roll it vertical for a seam): deep-indigo back, white-hot zigzag core
  inside a cyan→violet lens, dark violet/indigo peeled-back lips with jagged tooth edges, 8 branching cracks, 16
  orbiting torn shards (plates, crystal slivers, emissive splinters), 6 filament arcs and 9 drifting motes.
- **Placement:** directly above / behind the objective in `storm`, `cataclysm`, `arcane`, `fractured` phases or as a
  permanent tear in the sky over the Ash Rift. Face +Z toward the play area; scale 0.7–2.2, 70–220 m up.
- **Mood fit:** best — `storm`, `cataclysm`, `arcane`, `fractured`, `blood`; ok — `golden`, `lowg`, `ash` (still
  reads as a cold blue-violet wound against a calm sky).
- **Emissive:** `sky_glow` cyan `[0.6, 0.92, 1.0]` — zigzag core ribbon, 2 branch cracks, 1 arc, 3 shard slivers,
  3 motes.
- **LOD:** 170 m switch; LOD1 (1 178) keeps a 15-station lens with lips + core, 2 branches, 5 shards, 2 arcs.
- **Weaknesses:** from directly behind it is a mostly-dark indigo lid with glow slashes (fine for a backdrop, not
  meant to be viewed from behind); the vcol arc ribbons are 0.1 m thick and can shimmer at far distance; the bright
  interior has no animation hook (all motion would be shader/transform driven).

### `sky_cloud_bank` — fair-weather cumulus bank
- **Reads as:** 28 m wide, 3-tower cumulus on a flat shadowed base; scalloped billow clusters (left tower, tall
  centre-right tower, low right shoulder), trailing wisps both ends, rim tufts. Lit crowns pale lavender/white with
  warm rims, mid body periwinkle, cool blue-violet undersides + peach bounce.
- **Placement:** 80–300 m out, 45–160 m up; turn it so the lit crowns face the sun (+X/+Y/+Z is its baked sun).
  Cluster 2–3 at different yaw/scale for a ceiling; mirror by rotating 180° for the shaded side if needed.
- **Mood fit:** best — `golden`, `lowg`, `fractured`, `blood`; ok — `cataclysm`, `ash`, `arcane`, `storm` (takes
  the scene sun colour and darkens naturally; in `storm` pair with `sky_cloud_storm` as the bright break).
- **Material:** pure vcol, 1 material. No emissive.
- **LOD:** 260 m switch; LOD1 (504) 14 coarse lobes + 1 wisp cluster — visibly chunky, intended for 250 m+.
- **Weaknesses:** the lit front face clips to near-white under a 2.2-energy key (crowns read white; mid tones show
  on the flanks and back); lobes are still round-ish at close range (<40 m); the flat base is a single clamped
  underside (no sculpted base).

### `sky_cloud_storm` — cumulonimbus storm front
- **Reads as:** towering cumulonimbus, 34 m wide × 18 m tall: sheared two-tier anvil (swept toward −X), billowing
  tower, dark ragged shelf base, 7 scud puffs, 7 wide hanging rain curtains, and a branching pale-cyan lightning
  bolt striking down the front. Body slate-indigo, top surfaces rimmed warm gold/peach.
- **Placement:** 90–340 m out, 55–190 m up, scaled up for a distant horizon wall. The bolt is on the +Z front at
  x ≈ +2 (so the tower / shelf / anvil face it); keep +Z toward the play area. Rotate 180° for the dark unlit back
  (a moody backdrop on its own).
- **Mood fit:** best — `storm`, `cataclysm`, `blood`, `ash`, `arcane`, `fractured`; ok — `golden`, `lowg` (a
  sunlit thunderhead on the horizon; lightning is the only bright vcol accent, no emissive).
- **Material:** pure vcol, 1 material (the lightning is near-white vertex colour, not emissive — if you want it to
  bloom, add a tiny emissive strip on an override material or promote those faces to `sky_glow` in a fork).
- **LOD:** 280 m switch; LOD1 (726) keeps 15 lobes (coarse anvil/tower/shelf), 4 rain curtains and a 1-branch coarse
  bolt.
- **Weaknesses:** anvil top surfaces read peach/cream under bright studio light (dark slate only shows on flanks,
  undersides and the whole back); rain curtains are chunky faceted wedges (no alpha/streaks, intentionally solid);
  bolt is 0.2 m thick and best seen from the front hemisphere.

### `sky_cloud_lenticular` — stacked lens (saucer) cloud
- **Reads as:** five faceted saucer lenses stacked and leaning slightly toward +X (widest 14 m), gold/peach rim
  band on each saucer, cream-lavender tops, cool blue-violet bellies, four small side eddies. Clean, UFO-like.
- **Placement:** 120–380 m out, 90–240 m up, often above a peak or behind the storm; rotate about Y freely (it is
  near-symmetric), tilt reads best from the side.
- **Mood fit:** best — `golden`, `fractured`, `lowg`, `arcane`; ok — `storm`, `ash`, `blood`, `cataclysm` (the
  top crowns pick up the red/violet sun; in `storm` it goes dark and mysterious).
- **Material:** pure vcol, 1 material. No emissive.
- **LOD:** 260 m switch; LOD1 (134 tris!) 3 saucers + 1 eddy — very lean, only for far horizon.
- **Weaknesses:** LOD1 is extremely reduced (3 flat-ish saucers, no rim band detail); top surfaces go near-white in
  bright light; 1 608 tris leaves plenty of headroom for more tiers or rim curls in a later polish pass.

### `sky_floating_isle` — small floating sky island
- **Reads as:** 10–11 m grassy plateau (moss/grass patches, dirt trail, turquoise pond + stream), ragged turf lip,
  three stratified cliff bands (sandstone → warm grey → slate purple), jagged inverted keel with 8 hanging spires
  and two dangling debris chains (to −13 m), wind-bent tree on the left-back, ruined octagonal shrine with pillars,
  lintel, broken wall, rubble and a bright bronze/amber lantern on the right-back, a solid turquoise waterfall
  pouring off the front-right flank into a mist puff, cyan/violet crystal vein on the back-left flank, hanging
  vines, 12 orbiting stone chips and 2 mini islets (one with a tiny tree, one with crystals).
- **Placement:** a *place*, not only a backdrop: 35–160 m out, plateau plane 18–90 m up, scale 0.7–2.4. Front (+Z)
  shows the waterfall and shrine; tree leans toward +X. Because the pivot is the plateau plane (y = 0), set
  `position.y` to the desired walkable-looking altitude; everything below belongs to the keel.
- **Mood fit:** best — `golden`, `lowg`, `fractured`, `arcane`; ok — `storm`, `cataclysm`, `blood`, `ash` (green
  grass desaturates and the water/lantern/crystals carry the read).
- **Material:** pure vcol, 1 material. The lantern gem is near-white warm yellow, `water` palette is saturated
  turquoise so it never relies on emissive. No emissive material.
- **LOD:** 130 m switch; LOD1 (1 122) coarse 14-seg plateau + rim + keel, 3 spires, 3 debris, 4 tree clumps, 4
  pillars + lintel + lantern, 2-station waterfall, 4 chips, 2 mini islets (static rock + cap + tree/crystal).
- **Weaknesses:** not walkable (no colliders) — the grass top is sculpted at ±0.15 m and would need a collision
  island; the waterfall/mist is solid geometry with no animation (a shader or UV scroll would be an engine-side
  upgrade); tiny flowers/leaf blades vanish in LOD1 (expected); the shrine is a ruin, not an enterable interior.

### `sky_aurora_arc` — faceted aurora curtain arch
- **Reads as:** a 26 m wide arch of five pleated light curtains (mint hems → cyan/teal → violet crowns), serrated
  hem drips, vertical ray fin striations, emissive mint hem ribbon, star glints. Strong rainbow-arch silhouette
  from the front, layered folded curtain from the side.
- **Placement:** high behind the horizon/skyline: 110–340 m out, 110–260 m up, scale 0.8–2.6. Arch plane faces +Z;
  roll ±15° or mirror with a 180° yaw for variety. Pair with `sky_constellation_shards` and `rift_moon`.
- **Mood fit:** best — `arcane`, `storm`, `lowg`, `cataclysm`; ok — `golden`, `fractured`, `blood`, `ash` (reads as
  a bright high banner; in `golden` it is the strongest colour accent in the sky, use sparingly).
- **Emissive:** `sky_glow` mint `[0.42, 0.95, 0.88]` — 3 hem ribbons (hero curtain, side curtain, inner arc) +
  6 glints.
- **LOD:** 240 m switch; LOD1 (656) keeps 3 curtains at 14 stations × 3 tiers, 1 glow hem, 4 glints.
- **Weaknesses:** the fins are flat 2-sided blades (no thickness) and can look thin edge-on; the arch is planar
  (no volumetric wrap); straight from behind the colour order dims (0.58×) but remains readable.

### `sky_constellation_shards` — star-crystal constellation
- **Reads as:** a winged sky-serpent / phoenix-like constellation: 12 faceted star-crystals (gold, cyan, ivory,
  violet) as elongated double-pointed gems with bright emissive cores, linked by 10 bowed ice-cyan filament ribbons
  with bead gems, two dashed orbit arcs around the large hero star, hero sparkle crosses, distant glints and dust.
- **Placement:** 140–420 m out, 130–280 m up, scale 0.9–2.8; figure plane faces +Z; mirror/roll freely. Best where
  the mood draws stars (`lowg` 0.8, `blood` 0.5, `cataclysm` 0.25, `fractured` 0.1) or against a dark zenith.
- **Mood fit:** best — `arcane`, `storm`, `blood`, `lowg`, `fractured`; ok — `golden`, `cataclysm`, `ash` (in
  `golden` the filaments are subtle; star crystals still read as floating gold/gems).
- **Emissive:** `sky_glow` ice-cyan `[0.66, 0.88, 1.0]` — all 10 filaments, 12 core gems, hero sparkle cross,
  3 arc dashes, 3 glints.
- **LOD:** 240 m switch; LOD1 (510) keeps 10 crystals (no back gems), 5 filaments, 8 arc dashes, 2 glints.
- **Weaknesses:** filaments are straight-ish 9-station ribbons (no twinkle); LOD1 drops back-gems so the crystals
  read as single arrowheads at distance; the figure is planar (readable only from the front hemisphere).

## 5. Suggested sky sets per mood (mix & match)

| Mood | Moon | Anomaly / light | Clouds | Extras |
| :--- | :--- | :--- | :--- | :--- |
| `golden` | `rift_moon` (high, ×1.4) | — | `sky_cloud_bank` ×2 + `sky_cloud_lenticular` | `sky_floating_isle` at 60–90 m |
| `fractured` | `rift_moon` ×1.6 | `sky_rift_tear` small, behind | `sky_cloud_bank` + `sky_cloud_lenticular` | — |
| `storm` | `moon_eclipse` peeking behind clouds | `sky_rift_tear` ×1.6 | `sky_cloud_storm` ×2 + `sky_cloud_bank` (bright break) | `sky_constellation_shards` in gaps |
| `cataclysm` | `moon_eclipse` ×2.0 | `sky_rift_tear` ×2.0 near the rift colour | `sky_cloud_storm` ×1.5 dark flanks | — |
| `blood` | `moon_eclipse` ×1.8 | — | `sky_cloud_storm` + `sky_cloud_bank` | `sky_constellation_shards` |
| `lowg` | `rift_moon` ×1.2 | — | `sky_cloud_bank` + `sky_cloud_lenticular` | `sky_floating_isle` flotilla, `sky_constellation_shards` |
| `arcane` | `rift_moon` ×1.5 | `sky_aurora_arc` ×1.4 | `sky_cloud_lenticular` | `sky_constellation_shards`, isle |
| `ash` | `rift_moon` dim | — | `sky_cloud_storm` (grey) + `sky_cloud_bank` | `sky_floating_isle` near horizon |

## 6. Remaining weaknesses (also in `log.md`)

1. **Clouds under a 2.2-energy key light:** crowns clip near-white on the lit side; the lavender/slate 3-tone
   grading reads strongest on flanks, undersides and the back. Tuned so in-game `golden` matches; a re-light or
   darker palette pass would be the next step if golden-sky clouds look too bright.
2. **Planar sky objects:** eclipse, rift tear, aurora and constellation are built in an XY slab facing +Z; viewing
   them from directly behind is supported (double-sided lips/lids/curtains) but much less interesting.
3. **No animation:** all motion (flicker, drift, shatter) is static geometry; shaders/VFX could add glow pulse,
   waterfall scroll, slow halo spin.
4. **LOD1 extremes:** `sky_cloud_lenticular` (134 tris) and `sky_cloud_bank` (504 tris) are very lean; isle LOD1
   simplifies the tree to 4 pyramids and the waterfall to 2 strips.
5. **Solid water / lightning / lantern:** no alpha, no particle sprites (vcol contract); mist puffs are faceted
   blobs.
6. **No gameplay wiring / catalog / warmup changes** (out of scope for this pair) — add scenes to the sky system and
   `warmup.gd` when integrating.
