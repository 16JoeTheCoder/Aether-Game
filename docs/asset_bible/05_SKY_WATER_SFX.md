# 05 — Sky (`f3-sky`), Water (`f3-water`, WIP) and Structure-Transition SFX (`structure_*`)

Part of the **Aether-Game Asset Bible**. Companion volumes: earlier docs cover buildings / characters / creatures (01–04). This volume is the integration reference for three Pass 2 additions, all **not yet merged to `main`** and **not wired into gameplay, `asset_catalog.json` or `warmup.gd`**:

| Subsystem | Worktree | Branch | HEAD | Status (snapshot 2026-12-28 ~20:57 WIB) | Validator | verify-glb (`--profile vcol`) | verify-png | Wiring |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Sky props** (`f3-sky`) | `/home/main/Documents/Aether-Game-worktrees/f3-sky` | `pass2/f3-sky` (tracks `origin/pass2/f3-sky`, forked `pass2/f2-world-b` @ `0229d79`) | `b33af83` | **DONE** — 9 assets, committed, pushed, tree clean | `validate_f3_sky.mjs`: **720/720 PASS** | **18/18 PASS** | **20/20 VALID** | none (spec: `SKY_OBJECTS.md`) |
| **Water props** (`f3-water`) | `/home/main/Documents/Aether-Game-worktrees/f3-water` | `pass2/f3-water` (forked `pass2/f2-world-b` @ `0229d79`) | `3f4bd8c` (tracks `origin/pass2/f3-water`; 11 commits since `0229d79`) | **WIP during audit → committed + pushed at 20:58–21:01 WIB** (see §2.1); still **visually unaudited**, not wired | `validate_f3_water.mjs`: **524/524 PASS** | **20/20 PASS** | **31/31 VALID** | none |
| **Structure SFX** (`structure_*`) | `/home/main/Documents/Aether-Game-worktrees/transition-audio` | `pass2/transition-audio` (off `main` @ `b152340`) | `9ddb733` | **DONE** — 11 WAVs + generator + manifest + README + previews, tracked, clean | `--verify-only`: **SFX QC PASS 11/11** | n/a | previews only | none (wiring steps in §3.7) |

Reference source files used for this doc: `pairs/f3-sky/{SKY_OBJECTS.md,decision.md,log.md,validation_report.json,validate_f3_sky.mjs,lib_sky.mjs,build_*.mjs,render_all.sh}`; per-asset `aether/assets/models/pairs/f3-sky/<id>/{<id>.json,<id>_validation.json,<id>.tscn}`; `pairs/f3-water/*` and per-asset `aether/assets/models/pairs/f3-water/<id>/*`; `assets/tools/asset-pipeline/sfx/*` and `aether/assets/packs/audio/structure_*.wav`; `aether/scripts/audio/audio_mixer.gd`, `aether/scripts/vfx/vfx_manager.gd`, `aether/scripts/world/world_gen.gd`, `aether/scripts/vfx/environment_controller.gd` (main checkout `asset-bible`).

---

## 1. `f3-sky` — Sky / celestial prop set (9 assets)

### 1.1 Source, status and commits

- 9 free-floating sky/celestial props, vertex-colour, untextured, Y-up, **+Z = front**, **collider-free**, **shadow-casting off**. They read against the game's 8 sky moods in `environment_controller.gd → MOODS`: `golden, fractured, storm, cataclysm, blood, lowg, arcane, ash`.
- `validate_f3_sky.mjs` → `F3-SKY VALIDATION: PASS (720/720 checks, 9 assets)` (`summary {assets: 9, checks: 720, passed: 720, failed: 0}`; per-asset `assets` block = 82 checks each for the 5 glow assets + 77 each for the 4 pure-vcol assets = 718, plus 2 global checks = 720). Each `<id>_validation.json` has `asset_id`, `ok: true`, `checks[]`.
- `node assets/tools/asset-pipeline/verify-glb.mjs --profile vcol aether/assets/models/pairs/f3-sky` → **18/18 files passed** (LOD0 + LOD1 for all 9; both `sky_vcol` and `sky_glow` white-factor, texture-free).
- `node assets/tools/asset-pipeline/verify-png.mjs assets/tools/asset-pipeline/pairs/f3-sky/renders/*.png` → **20/20 VALID** (1280×800 8-bit RGB).
- All 18 `*.glb.import` sidecars exist (2 per asset). Tree clean; nothing in `pairs/f2-world-b`, gameplay scripts, `aether/data/asset_catalog.json` or the build pack was touched (grep `f3-sky` in `asset_catalog.json` → 0 hits).

Commits on `pass2/f3-sky` (since fork `0229d79`; 11 commits):

| Commit | Content |
| :--- | :--- |
| `5517c37` | tooling: `lib_sky.mjs`, `build_sky.mjs`, `build_moons.mjs`, `build_clouds.mjs`, `build_isle.mjs`, `validate_f3_sky.mjs`, `render_all.sh` |
| `aa8dd2f` | `rift_moon` |
| `79e17b9` | `moon_eclipse` |
| `b387d78` | `sky_rift_tear` |
| `24f95d6` | `sky_cloud_bank` |
| `e4f2278` | `sky_cloud_storm` |
| `90f6af0` | `sky_cloud_lenticular` |
| `782cf07` | `sky_floating_isle` |
| `07d2231` | `sky_aurora_arc` |
| `1f63a92` | `sky_constellation_shards` |
| `b33af83` | docs: `decision.md`, `SKY_OBJECTS.md`, `log.md`, `validation_report.json` |

### 1.2 File map

| What | Path (relative to worktree root) |
| :--- | :--- |
| Helper/emit library | `assets/tools/asset-pipeline/pairs/f3-sky/lib_sky.mjs` (487 lines; `writeGlbEx`, `MAT_VCOL`, `MAT_GLOW`, `tscnSky`, primitives, `emitSkyAsset`) |
| Builder CLI + `DEFS` metadata | `assets/tools/asset-pipeline/pairs/f3-sky/build_sky.mjs` (146 lines; `node …/build_sky.mjs all` or a single id) |
| Moon/rift/aurora/constellation builders | `assets/tools/asset-pipeline/pairs/f3-sky/build_moons.mjs` (1027 lines) — `rift_moon`, `moon_eclipse`, `sky_rift_tear`, `sky_aurora_arc`, `sky_constellation_shards` |
| Cloud builders | `assets/tools/asset-pipeline/pairs/f3-sky/build_clouds.mjs` (357 lines) — `sky_cloud_bank`, `sky_cloud_storm`, `sky_cloud_lenticular` |
| Isle builder | `assets/tools/asset-pipeline/pairs/f3-sky/build_isle.mjs` (712 lines) — `sky_floating_isle` |
| Validator | `assets/tools/asset-pipeline/pairs/f3-sky/validate_f3_sky.mjs` (255 lines) → `validation_report.json` + per-asset `<id>_validation.json` |
| Render driver | `assets/tools/asset-pipeline/pairs/f3-sky/render_all.sh` (33 lines; sequential Godot viewer, 3 retries; `bash …/render_all.sh [id …]`) |
| Docs | `assets/tools/asset-pipeline/pairs/f3-sky/decision.md` (176 lines), `SKY_OBJECTS.md` (238 lines — **the integrator spec**), `log.md` (132 lines — PASS log, renders, tri table, weaknesses) |
| Layer-1 intermediates | `assets/models/pairs/f3-sky/<id>/` → `<id>_lod0.glb`, `<id>_lod1_raw.glb`, `<id>_lod1.glb`, `<id>.tscn`, `<id>.json` |
| Godot deliverables | `aether/assets/models/pairs/f3-sky/<id>/` → `<id>_lod0.glb`, `<id>_lod1.glb`, `<id>_lod0.glb.import`, `<id>_lod1.glb.import`, `<id>.tscn`, `<id>.json`, `<id>_validation.json` |
| Renders (20) | `assets/tools/asset-pipeline/pairs/f3-sky/renders/` — `<id>_quad.png` + `<id>_lod1_quad.png` × 9, plus `rift_moon_iso.png`, `sky_floating_isle_iso.png` (1280×800 RGB8) |

### 1.3 Build / validate / render (from worktree root)

```bash
node assets/tools/asset-pipeline/pairs/f3-sky/build_sky.mjs all            # or a single id
godot --headless --path aether --import                                   # creates *.glb.import; never delete aether/.godot
node assets/tools/asset-pipeline/pairs/f3-sky/validate_f3_sky.mjs         # PASS 720/720
node assets/tools/asset-pipeline/verify-glb.mjs --profile vcol aether/assets/models/pairs/f3-sky   # 18/18
bash assets/tools/asset-pipeline/pairs/f3-sky/render_all.sh [id ...]       # 18 quad renders (2 hero iso rendered manually)
node assets/tools/asset-pipeline/verify-png.mjs assets/tools/asset-pipeline/pairs/f3-sky/renders/*.png  # 20/20
```

Render modes (same convention as f2 landmarks): **pure-vcol** assets (`sky_cloud_bank`, `sky_cloud_storm`, `sky_cloud_lenticular`, `sky_floating_isle`) are rendered **with `--vcol`**; **emissive-accent** assets (`rift_moon`, `moon_eclipse`, `sky_rift_tear`, `sky_aurora_arc`, `sky_constellation_shards`) are rendered **without `--vcol`** so the `sky_glow` material shows.

### 1.4 Master asset table (validator numbers)

| Asset | `sky_role` | LOD0 tris / budget | LOD1 tris / cap (switch m) | Model size W×H×D (m) | Pivot | Materials (glow emissiveFactor; glow tris LOD0) | Render mode | Moods: best / ok |
| :--- | :--- | ---: | ---: | :--- | :--- | :--- | :--- | :--- |
| `rift_moon` | moon | 9 202 / 12 000 | 2 286 / 3 000 (200 m) | 13.39 × 12.36 × 13.32 | visual centre | `sky_vcol` + `sky_glow` `[0.55, 0.90, 1.00]` cyan; 608 | native | best: golden, fractured, lowg, arcane, storm / ok: cataclysm, blood, ash |
| `moon_eclipse` | eclipse | 4 774 / 5 000 | 1 184 / 2 400 (220 m) | 13.38 × 12.79 × 2.94 | visual centre | `sky_vcol` + `sky_glow` `[1.00, 0.74, 0.36]` amber; 726 | native | best: cataclysm, blood, fractured, storm / ok: ash, golden, lowg, arcane |
| `sky_rift_tear` | rift | 3 596 / 4 000 | 1 178 / 1 900 (170 m) | 14.54 × 11.09 × 3.25 | visual centre | `sky_vcol` + `sky_glow` `[0.60, 0.92, 1.00]` cyan; 864 | native | best: storm, cataclysm, arcane, fractured, blood / ok: golden, lowg, ash |
| `sky_cloud_bank` | cloud | 3 366 / 4 500 | 504 / 2 100 (260 m) | 27.95 × 7.60 × 7.84 | visual centre | `sky_vcol` only | `--vcol` | best: golden, lowg, fractured, blood / ok: cataclysm, ash, arcane, storm |
| `sky_cloud_storm` | cloud | 4 794 / 5 000 | 726 / 2 400 (280 m) | 33.83 × 18.09 × 9.59 | visual centre | `sky_vcol` only | `--vcol` | best: storm, cataclysm, blood, ash, arcane, fractured / ok: golden, lowg |
| `sky_cloud_lenticular` | cloud | 1 608 / 3 000 | 134 / 1 400 (260 m) | 15.34 × 7.54 × 8.29 | visual centre | `sky_vcol` only | `--vcol` | best: golden, fractured, lowg, arcane / ok: storm, ash, blood, cataclysm |
| `sky_floating_isle` | island | 6 550 / 8 000 | 1 122 / 3 600 (130 m) | 14.60 × 17.55 × 15.87 | **plateau top centre y = 0** | `sky_vcol` only | `--vcol` | best: golden, lowg, fractured, arcane / ok: storm, cataclysm, blood, ash |
| `sky_aurora_arc` | aurora | 3 014 / 4 000 | 656 / 1 800 (240 m) | 26.08 × 21.54 × 6.64 | visual centre | `sky_vcol` + `sky_glow` `[0.42, 0.95, 0.88]` mint; 380 | native | best: arcane, storm, lowg, cataclysm / ok: golden, fractured, blood, ash |
| `sky_constellation_shards` | star | 2 340 / 3 000 | 510 / 1 400 (240 m) | 15.39 × 9.47 × 2.59 | visual centre | `sky_vcol` + `sky_glow` `[0.66, 0.88, 1.00]` ice; 1 010 | native | best: arcane, storm, blood, lowg, fractured / ok: golden, cataclysm, ash |

Every asset is inside budget, has an authored lighter LOD1, and **zero colliders**. LOD1 switch order: isle 130 · rift_tear 170 · rift_moon 200 · moon_eclipse 220 · aurora / constellation 240 · cloud bank / lenticular 260 · storm 280.

### 1.5 Bounds, placement & orientation

| Asset | `bounds_min` → `bounds_max` (m) | Placement: distance m / height m / scale | Orientation & rotation note (front = +Z) |
| :--- | :--- | :--- | :--- |
| `rift_moon` | `[-6.720, -6.202, -5.403]` → `[6.671, 6.158, 7.917]` | 150–420 / 120–260 / ×0.8–2.6 | Face +Z at play area; slow Y spin optional, keep fissure on visible hemisphere (±25° yaw wobble safe) |
| `moon_eclipse` | `[-6.844, -5.951, -1.247]` → `[6.537, 6.836, 1.689]` | 180–460 / 140–300 / ×0.9–2.4 | Face +Z; diamond-ring flare authored at −38° (lower-right), matches studio key; re-roll with Y rotation if sun is elsewhere |
| `sky_rift_tear` | `[-7.389, -5.510, -1.571]` → `[7.152, 5.577, 1.680]` | 100–320 / 70–220 / ×0.7–2.2 | Default tilt −24° in XY facing +Z; roll about Z freely for a vertical seam |
| `sky_cloud_bank` | `[-13.935, -3.672, -4.216]` → `[14.018, 3.933, 3.624]` | 80–300 / 45–160 / ×0.8–2.8 | Lit side authored toward +X/+Y/+Z; rotate so lit crowns face the sun; 180° for shaded side |
| `sky_cloud_storm` | `[-16.452, -9.543, -4.490]` → `[17.381, 8.547, 5.100]` | 90–340 / 55–190 / ×0.8–2.8 | Lit rim on +X/+Y, anvil shears toward −X, bolt on +Z front (x ≈ +2); keep +Z toward play area; 180° for dark back |
| `sky_cloud_lenticular` | `[-7.728, -3.544, -4.000]` → `[7.616, 3.992, 4.291]` | 120–380 / 90–240 / ×0.8–2.6 | Stack rises +Y, leans +X; near-symmetric, rotate Y freely |
| `sky_floating_isle` | `[-7.326, -12.995, -7.991]` → `[7.271, 4.551, 7.879]` | 35–160 / 18–90 / ×0.7–2.4 | Front (+Z) shows waterfall + shrine; tree leans +X; pivot on plateau plane → set `position.y` = plateau altitude (everything below is keel to −13.0 m; tree/shrine to +4.55 m) |
| `sky_aurora_arc` | `[-12.727, -11.706, -3.603]` → `[13.355, 9.834, 3.040]` | 110–340 / 110–260 / ×0.8–2.6 | Arch plane XY facing +Z; roll ±15° or mirror with 180° yaw for variety; pair with constellation + moon |
| `sky_constellation_shards` | `[-7.482, -4.454, -1.577]` → `[7.908, 5.018, 1.012]` | 140–420 / 130–280 / ×0.9–2.8 | Figure plane XY facing +Z; mirror/roll freely; best where mood draws stars (`lowg` 0.8, `blood` 0.5, `cataclysm` 0.25, `fractured` 0.1) or dark zenith |

Apparent size at mid-range (from `SKY_OBJECTS.md`): `rift_moon` ×1.6 → ⌀16 m at 285 m ≈ 3.2° (1/12 of 40° FOV); `moon_eclipse` ×1.6 → 13.4 m at 320 m ≈ 2.4°; `sky_rift_tear` ×1.4 → 20 m at 210 m ≈ 5.5°; `aurora` ×1.6 → 42 m at 225 m ≈ 10.5°; `cloud_storm` ×1.8 → 61 m at 215 m ≈ 16°; `sky_floating_isle` ×1.4 → 20.5 m at 95 m ≈ 12°.

### 1.6 Asset cards (visual read, emissive use, LOD1, weaknesses)

| Asset | Reads as (geometry + palette) | `sky_glow` geometry | LOD1 keeps | Weaknesses (accepted) |
| :--- | :--- | :--- | :--- | :--- |
| `rift_moon` | Pale ivory/lavender 84×44 faceted moon (globe ⌀ 10 m) with 3 big crater basins (raised rims, central peaks, dark floors; 16 craters total), dark maria, jagged white-cyan → violet → ember fissure with raised lips, broken halo ring of glints, drifting rock/crystal shards; far side cool cratered indigo (`#1c1a38`→`#8d88ae`→`#cfc6d6`) | Zigzag fissure core + 12 motes | 40×22 sphere, fissure ribbon/core, craters, 3 shards, 2 crystals, 13 halo glints (ok to 450 m+; at 600 m glints are 2-px dust) | Front-lit rock still bright pale lavender; halo is separate glints not a continuous ring; back of rift has no geometry (avoid viewing fissure from behind) |
| `moon_eclipse` | Near-black relief moon disc (⌀ 8 m, 10 relief craters + 4 maria, aubergine `#0a0712`→`#241a36`→`#48345e`, ember-lit limb) eclipsing layered corona: inner ring, gold→ember collar, 64 wind-blown kite rays, pale-gold diamond flare at −38° + 3 small flares, 15 Baily beads, orbit of 10 ember shards (2 molten) | Inner ring, 15 beads, 4 flares, 2 molten embers, 5 slivers | Coarse 20-seg relief disc, 26 rays, 28-seg ring, 6 beads, 1 flare, 5 shards | Thin 2.94 m side-on slab (sky-dome viewing only); inner ring reads pale cream in bright test light; ember shards read as floating gems |
| `sky_rift_tear` | 14.8 m torn eye canted −24°: deep-indigo double-sided back lid, white-hot zigzag core inside cyan→violet lens, peeled-back violet/indigo lips with jagged teeth, 8 branch cracks, 16 orbiting torn shards, 6 filament arcs, 9 motes | Zigzag core ribbon, 2 branch cracks, 1 arc, 3 shard slivers, 3 motes | 15-station lens + lips/core, 2 branches, 5 shards, 2 arcs (also 3 motes per log) | Mostly dark indigo lid from behind; vcol arc ribbons 0.1 m thick can shimmer far; interior has no animation hook |
| `sky_cloud_bank` | 28 m wide 3-tower cumulus on flat shadowed shelf (41 billow lobes): pale lavender/white lit crowns with warm rims, periwinkle mid body (palette `mid #4a56a0`, `lit #7e86c4`, `hi #c8c6e4`, `rim #d8a470`, bounce `#98687c`), blue-violet undersides + peach bounce, 8 trailing wisps, 8 rim tufts | none (1 material) | 14 coarse lobes (6×4) + 1 wisp cluster | Lit front clips near-white under 2.2-energy key; lobes round-ish < 40 m; flat base is a single clamped underside |
| `sky_cloud_storm` | 33.8 m × 18.1 m cumulonimbus: two-tier sheared anvil, billowing tower, dark ragged shelf base, 7 scud puffs, 7 faceted rain curtains, branching pale-cyan lightning bolt on +Z front (x ≈ +2); slate-indigo `#0a0c20`→`#454e90`, warm gold rims `#c08a5a` | none (lightning is near-white vertex colour, **not** emissive) | 15 lobes, 4 rain curtains, 1-branch coarse bolt | Anvil tops read peach/cream in bright light; rain curtains are chunky solid wedges (no alpha); bolt 0.2 m thick, best from front hemisphere |
| `sky_cloud_lenticular` | 5 stacked faceted saucer lenses leaning +X (widest 14 m), gold/peach rim bands, cream-lavender tops, blue-violet bellies, 4 side eddies; palette `mid #5860a0`, `hi #c4c0d8` | none (1 material) | 3 lenses (10×3) + 1 eddy = **134 tris** | LOD1 extremely reduced (no rim detail); tops near-white in bright light; 1 608 tris leaves headroom for polish |
| `sky_floating_isle` | 10–11 m grassy plateau (pond + stream, dirt trail, 12 grass tufts, 9 flowers) with ragged turf lip, 3 stratified cliff bands (sandstone / warm grey / slate purple), inverted keel + 8 hanging spires + 2 debris chains to −13 m, wind-bent tree (left-back), ruined octagonal shrine + bronze/amber lantern (right-back), solid turquoise waterfall + mist puff (front-right), cyan/violet crystal vein (back-left), 12 orbiting chips, 2 mini islets | none (lantern gem, water, crystals are bright vcol) | 14-seg plateau/strata, coarse keel, 3 spires, 3 debris, 4 tree clumps, simplified shrine, 2-station fall, 4 chips, 2 static mini islets | **Not walkable** (no colliders; grass top ±0.15 m domed disc around y ≈ 0..0.3 would need a collision island); waterfall/mist solid static geometry; tiny flowers vanish in LOD1; shrine is a ruin not an interior |
| `sky_aurora_arc` | 26 m arch of 5 pleated light curtains (mint hems → cyan/teal → sky → violet crowns), serrated hem drips, 17 vertical ray fins, 12 star glints; "best-in-set silhouette" per log | 3 hem ribbons + 6 glints (mint `[0.42, 0.95, 0.88]`) | 3 curtains (14 stations × 3 tiers), 1 glow ribbon, 4 glints | Flat 2-sided fin blades (thin edge-on); planar arch (no volumetric wrap); dims 0.58× from straight behind but readable |
| `sky_constellation_shards` | Winged sky-serpent/phoenix of 12 faceted double-pointed star-crystals (gold/cyan/ivory/violet) with bright cores, 10 bowed ice-cyan filament ribbons with bead gems, 2 dashed orbit arcs (16 + 14 dashes) around hero star, sparkle crosses, 7 glints, 14 dust gems | all 10 filaments, 12 core gems, hero sparkle cross, 3 arc dashes, 3 glints (ice `[0.66, 0.88, 1.00]`) | 10 crystals (no back gems), 5 filaments, 8 arc dashes, 2 glints | Straight-ish 9-station filaments (no twinkle); LOD1 drops back-gems → arrowheads past 240 m; planar, front-hemisphere read; modest palette (35 distinct quantised colours; validator threshold 30) |

### 1.7 Material / vcol contract

| Item | Rule |
| :--- | :--- |
| `sky_vcol` (always, primitive 1 / node `<Root>`) | White `baseColorFactor [1,1,1,1]`, metallic **0**, roughness **0.80**, untextured. All albedo comes from `COLOR_0` (linear RGBA float; sRGB hex → linear via `hex()`) |
| `sky_glow` (optional, primitive 2 / node `<Root>_glow`) | White factor, metallic 0, roughness **0.72**, `emissiveFactor` per asset (table §1.4). glTF `emissiveFactor` is **not** multiplied by `COLOR_0`; glow geometry still carries lit vertex colour. All glow geometry in one asset shares that hue |
| Pure-vcol assets (1 material) | `sky_cloud_bank`, `sky_cloud_storm`, `sky_cloud_lenticular`, `sky_floating_isle` — bright accents are near-white vcol |
| Counts | 1 or 2 materials per asset (validator-enforced); **zero** textures / images / samplers; forbidden: baseColorFactor tint, `-c/-cc/-cz` meshopt/quantization (verify-glb enforces FLOAT POSITION/NORMAL/TANGENT), colliders |
| Packing | LOD0 written directly by `writeGlbEx`; LOD1 authored (`LOD.simple`), then `gltfpack -noq -kn -km -si 1.0` |
| Palette tuning | Viewer key light 2.2 + ambient 0.55 clips linear ≳ 0.2–0.3 on sun-facing faces; cloud palettes authored as saturated mid-albedo tones so lit crowns read pale while bodies keep lavender/blue hue; tuned to game `golden` sun energy 2.1. Validator guards via vertex-colour audit |
| Validator vcol audit (LOD0) | distinct colours (min 30–60 per SPECS) / luminance span (min 0.45–0.55) / mean luminance window / near-white fraction cap. Measured: `rift_moon` 292 / 0.988 / 0.309 / 0.008 · `moon_eclipse` 137 / 0.998 / 0.288 / 0.001 · `sky_rift_tear` 184 / 0.997 / 0.314 / 0.028 · `sky_cloud_bank` 164 / 0.491 / 0.154 / 0 · `sky_cloud_storm` 75 / 0.963 / 0.060 / 0 · `sky_cloud_lenticular` 133 / 0.466 / 0.230 / 0 · `sky_floating_isle` 234 / 0.992 / 0.268 / 0.012 · `sky_aurora_arc` 329 / 0.994 / 0.312 / 0.005 · `sky_constellation_shards` 35 / 0.972 / 0.531 / 0.126 |

### 1.8 Pivot / bounds / scene / LOD rules

- **Pivot:** every asset except `sky_floating_isle` pivots at **visual centre (0,0,0)**; bounds centre within `0.12 × axis extent + 0.15 m` per axis. `sky_floating_isle` pivots at **plateau top centre** (y = 0 = grass plateau plane; turf edge ±0.15 m; keel/debris to −13.0 m; tree/shrine to +4.55 m).
- **Front:** **+Z** (fissure, eclipse flare, torn lips, waterfall, shrine, aurora plane, constellation figure).
- **Scene (`<id>.tscn`, `load_steps=3`)**: `Node3D` root → `LOD0` (instanced GLB, `cast_shadow = 0`) + `LOD1` (instanced GLB, `cast_shadow = 0`, `visibility_range_begin = <lodDist>`). **No `StaticBody3D` / `CollisionShape3D`**; metadata `colliders: []`; validator greps scene text for `cast_shadow = 0` ×2, visibility range, res:// paths, and absence of physics nodes.
- **Metadata `<id>.json` keys:** `asset_id, name, kind:"sky_prop", sky_role, units, pivot, scene, glb_lod0, glb_lod1, lod1_begin_distance_m, lod0_triangles, lod1_triangles, triangle_budget_lod0/1, bounds_min/max, size, footprint, materials, [glow_emissive_factor, glow_material, glow_triangles_lod0], usage_note, silhouette_note, lod_note, palette_note, placement {distance_m, scale, height_m, rotation_note}, mood_palette {best, ok, note}, colliders: []`.

### 1.9 Integration: attaching sky props to the camera / sky dome

No gameplay code exists for these yet — `SKY_OBJECTS.md` is the integrator's spec. Recommended wiring:

1. **Instance the scene** `res://assets/models/pairs/f3-sky/<id>/<id>.tscn` (gives LOD0 + LOD1 switch with `visibility_range_begin`, `cast_shadow = 0` on both). If instancing raw `_lod0.glb` / `_lod1.glb`, set `cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF` yourself (otherwise the moon and clouds throw giant shadows across the terrain) and manage LOD distance manually.
2. **Sky anchor:** the 8 backdrop assets (`rift_moon`, `moon_eclipse`, `sky_rift_tear`, `sky_cloud_bank`, `sky_cloud_storm`, `sky_cloud_lenticular`, `sky_aurora_arc`, `sky_constellation_shards`) belong on a node that **follows the camera on XZ only** at a fixed altitude (or at fixed far markers), so they do not slide out of the sky as the hero flies. Clouds can be world-placed or camera-following with slow drift. `sky_floating_isle` is a **place in the world** (fixed position, reachable by flight), not a camera-follow node.
3. **Orientation/scale:** rotate about Y so `+Z` faces the play area (roll about Z is free for rift tear / aurora / constellation; mirroring is free for aurora/constellation). Uniform scale only, ranges in §1.5; authored sizes are real metres so a 1× `rift_moon` is ⌀10 m.
4. **Lighting:** keep them **lit by the scene sun + ambient** (not unshaded) — the vertex colours carry baked 3-tone grading and the same asset re-tints per mood (e.g. ivory moon turns orange in `fractured`, crimson in `blood`, cold lavender in `lowg`/`arcane`). Environment **glow/bloom picks up `sky_glow` automatically** (no extra material setup); at standard distances the emissive accents bloom without override. If the glow material is ever stripped, pure vcol still carries the cyan/violet/ember spill on `rift_moon`.
5. **No shadow / no collision / no interaction:** sky props are decorative; the floating isle is **not walkable** (no colliders). A walkable sky-island variant would need a separate collision island on the plateau (grass top is a gently domed 10–11 m disc at y ≈ 0..0.3).
6. **Preload / warmup:** because the pair touched no gameplay scripts, scenes are not in `scripts/core/warmup.gd`; add the mood-set scenes to a prewarm path when wiring to avoid first-use hitches (consistent with the "no loading during play" rule).
7. **Mood switching:** `environment_controller.gd` has `MOODS` (golden, fractured, storm, cataclysm, blood, lowg, arcane, ash), `TIER_MOODS = ["golden","fractured","storm","cataclysm"]`, `WEATHER_MOODS = ["", "blood", "lowg", "arcane", "ash"]`. Pick the per-mood set from §1.10 and toggle the camera-follow children on mood change; `moon_eclipse` can replace/add to the moon in escalation moods (`cataclysm`, `blood`), `sky_rift_tear` scales with the `rift` mood value (`environment_controller` mood column 8: fract 0.28, storm 0.55, cataclysm 1.0, blood 0.35, lowg 0.3, arcane 0.4).
8. **Catalog:** nothing registered in `aether/data/asset_catalog.json`; if wiring via roles, add e.g. `sky.<mood>.<name>` arrays pointing at the `.tscn` files (AssetResolver resolves only `String`/`Array[String]` paths) and load through `AssetResolver.load_scene`.

### 1.10 Suggested sky sets per mood (from `SKY_OBJECTS.md` §5)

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

Mood reference (sun colour/energy → zenith/horizon/cloud-lit/cloud-dark, rift, stars) is tabulated in `SKY_OBJECTS.md` §2 and read-only source `aether/scripts/vfx/environment_controller.gd` (`MOODS` lines 9–17): golden sun 2.1, fractured 1.9, storm 0.85, cataclysm 1.6, blood 1.2, lowg 1.4, arcane 0.65, ash 0.55.

### 1.11 Renders (20) and inspection verdicts

`renders/` (1280×800 RGB8, all `verify-png` VALID):

| Asset | Renders | Inspect note (log) |
| :--- | :--- | :--- |
| `rift_moon` | `rift_moon_quad.png`, `rift_moon_lod1_quad.png`, `rift_moon_iso.png` | 84×44 faceted globe, dark crater bowls, raised rims, cyan/violet/white fissure, shards, crystals, broken halo; LOD1 chunky sphere + ribbon + 13 glints; iso confirms relief. Accepted (3 rounds) |
| `moon_eclipse` | `moon_eclipse_quad.png`, `moon_eclipse_lod1_quad.png` | near-black relief disc, ember-lit limb, gold/cream inner ring, 64 spiky rays, 4-point diamond flare at 4 o'clock, orbiting ember shards; LOD1 coarse disc + 26 rays + flare. Accepted (3 rounds) |
| `sky_rift_tear` | `sky_rift_tear_quad.png`, `sky_rift_tear_lod1_quad.png` | canted torn eye, white-hot zigzag core, cyan→violet lens, indigo peel lips with teeth, shards + arcs, branch cracks; LOD1 15-station lens. Accepted (2 + z-shift) |
| `sky_cloud_bank` | `sky_cloud_bank_quad.png` (`--vcol`), `sky_cloud_bank_lod1_quad.png` | 3 billow towers on flat shelf, white crowns, periwinkle body, lavender undersides, wisps; LOD1 14 coarse lobes. Accepted after 2 palette iterations (4 renders) |
| `sky_cloud_storm` | `sky_cloud_storm_quad.png` (`--vcol`), `sky_cloud_storm_lod1_quad.png` | sheared two-tier anvil, gold/peach rimmed tower, dark slate flanks, shelf, 7 rain curtains, scud, pale-cyan lightning bolt; LOD1 15 lobes + 4 curtains + bolt. Accepted (4 renders) |
| `sky_cloud_lenticular` | `sky_cloud_lenticular_quad.png` (`--vcol`), `sky_cloud_lenticular_lod1_quad.png` | 5 stacked saucers with peach-gold rim bands, cream tops, lavender bellies, 4 eddies; LOD1 3 flat saucers. Accepted (4 renders) |
| `sky_floating_isle` | `sky_floating_isle_quad.png` (`--vcol`), `sky_floating_isle_lod1_quad.png`, `sky_floating_isle_iso.png` | grass plateau + pond/stream/trail, turf lip, 3 strata bands, purple keel + spires + debris chains, wind-bent tree, pillared shrine + lit lantern, turquoise waterfall + mist, crystal vein, chips, 2 mini-islets; LOD1 readable. Accepted (2 rounds) |
| `sky_aurora_arc` | `sky_aurora_arc_quad.png`, `sky_aurora_arc_lod1_quad.png` | pleated 5-curtain arch, ray fins, glowing hem ribbon, star glints; LOD1 3 gradient curtains + glow hem. Accepted first render (2) |
| `sky_constellation_shards` | `sky_constellation_shards_quad.png`, `sky_constellation_shards_lod1_quad.png` | winged gold/cyan/ivory/violet star crystals, glowing white-ice filaments + bead gems, dashed orbit arcs, sparkle crosses; LOD1 10 crystals + 5 filaments. Accepted first render (1) |

Iteration rounds (log): rift_moon 3, moon_eclipse 3, sky_rift_tear 2(+z), cloud_bank 4 (last 2 palette-only), cloud_storm 4 (last palette-only), cloud_lenticular 4 (last palette-only), isle 2 (1 code bug + 1 palette), aurora 2, constellation 1.

### 1.12 Consolidated weaknesses / future polish (audit confirms no FATAL findings)

1. **Clouds under a hot key light:** `sky_cloud_bank` / `sky_cloud_storm` / `sky_cloud_lenticular` crowns clip toward white on sun-facing faces; 3-tone grading reads strongest on flanks, undersides, back. Tuned for game `golden` sun (2.1 energy); if golden skies look too bright in engine, lower `hi` and `rim` in `PAL.fair / PAL.lens` (one-line rebuild + import + validate).
2. **Planar objects:** `moon_eclipse`, `sky_rift_tear`, `sky_aurora_arc`, `sky_constellation_shards` are XY-slab objects facing +Z; backed but meant for sky-dome viewing, not fly-throughs or edge-on placement.
3. **Static geometry only:** no flicker/drift/scroll; glow reads via `sky_glow` `emissiveFactor` + environment bloom, not shaders; rift core and aurora hems are faceted ribbons. Engine-side shader pulse/scroll is the upgrade path.
4. **LOD1 extremes:** `sky_cloud_lenticular` LOD1 = 134 tris (3 plain saucers); `sky_cloud_bank` LOD1 = 504 tris; `sky_floating_isle` LOD1 simplifies tree to 4 pyramids/blobs and waterfall to 2 stations. Fine at 130–280 m switch, crude up close.
5. **Solid effects:** storm lightning, isle waterfall/mist/lantern, rift motes are vertex-coloured solid geometry (no alpha/particles, by vcol contract).
6. **Isle not walkable** (no colliders; would need collision island).
7. **Not wired:** no gameplay, lobby, director, catalog or `warmup.gd` entries; add scenes to the sky system + prewarm at integration.
8. **`sky_constellation_shards`** has the smallest palette (35 distinct quantised colours; validator threshold lowered to 30 for it) and LOD1 drops back gems.

---

## 2. `f3-water` — Water / sea prop set (**WIP — active worker**)

> **WIP WARNING (state changed during production).** At the snapshot instant (20:56–20:57 WIB) the `f3-water` branch had **no commits** (`HEAD = 0229d79`, the `pass2/f2-world-b` fork point) and all three output trees were **untracked**; a worker was actively writing files (`decision.md` 20:55:23, `WATER_OBJECTS.md` 20:55:56, `log.md` 20:56:31 WIB) and `log.md` already claimed per-asset commits + a push that did not exist yet. **Post-snapshot update (20:58–21:01 WIB):** the worker then landed **11 commits** on `pass2/f3-water` (`71a9432` infra+shipwreck → `064ccc1` arch → `af72081` sea_stack → `3a34a42` dock → `a7f3667` lily → `db83e0c` statue → `d837473` driftwood → `aa9a0e8` buoy → `e9ad50a` obelisk → `510a11a` coral → `3f4bd8c` docs + validation report), pushed to `origin/pass2/f3-water`, tree clean. It remains **unaudited** and **unwired**; re-verify the checklist in §2.6 against the committed HEAD (`3f4bd8c`) before intake.

### 2.1 Snapshot (2026-12-28 20:56–20:57 WIB)

| Item | Observed now |
| :--- | :--- |
| Worktree / branch | `/home/main/Documents/Aether-Game-worktrees/f3-water`, `pass2/f3-water`, forked from `pass2/f2-world-b` @ `0229d79` |
| `git log -1` at snapshot | `0229d79` (f2 PICKUP + QWEN_NOTES) — **0 f3-water commits** at 20:56 WIB; **now `3f4bd8c`** with 11 commits since `0229d79`, pushed to `origin/pass2/f3-water`, tree clean (20:58–21:01 WIB) |
| `git status --porcelain` at snapshot | 3 untracked dirs only: `?? aether/assets/models/pairs/f3-water/`, `?? assets/models/pairs/f3-water/`, `?? assets/tools/asset-pipeline/pairs/f3-water/` (now committed) |
| Assets on disk | **10 / 10** = 6 core (`shipwreck_boat`, `sunken_arch_ruin`, `sea_stack_cluster`, `dock_ruin`, `lily_reed_cluster`, `drowned_statue_head`) + 4 optional extras (`driftwood_debris`, `tide_lantern_buoy`, `sunken_obelisk`, `coral_crystal_garden`) |
| Scripts on disk | `pairs/f3-water/lib_water.mjs` (483 lines), `build_water.mjs` (52), `validate_f3_water.mjs` (175), `assets/*.mjs` ×10 (3 448 lines total incl. lib/builder/validator) |
| Docs on disk | `pairs/f3-water/decision.md` (15 169 B), `WATER_OBJECTS.md` (11 368 B, usage/placement), `log.md` (11 423 B, PASS table + honest fix-ups) |
| Renders on disk | **31 PNGs** in `pairs/f3-water/renders/` = `<id>_quad.png` + `<id>_lod1_quad.png` + `<id>_iso.png` for all 10, plus `coral_crystal_garden_iso_b.png` (1280×800 RGB8) |
| Layer-1 | `assets/models/pairs/f3-water/<id>/` ×10 → `_lod0.glb`, `_lod1_raw.glb`, `_lod1.glb`, `.tscn`, `.json` |
| Godot deliverables | `aether/assets/models/pairs/f3-water/<id>/` ×10 → `_lod0.glb`, `_lod1.glb`, both `.glb.import`, `.tscn`, `<id>.json`, `<id>_validation.json` (20 `.glb.import` sidecars) |
| Validator | `validation_report.json`: `summary {checks: 524, passed: 524, failed: 0}`, `ok: true`, `renders {count: 31, missing_required: []}`. Per-asset: shipwreck 52/52, arch 51/51, sea_stack 51/51, dock 52/52, lily 51/51, statue 51/51, debris 51/51, buoy 57/57, obelisk 57/57, coral 51/51 |
| `verify-glb --profile vcol aether/assets/models/pairs/f3-water` | **20/20 file(s) passed** |
| `verify-png renders/*.png` | **31/31 VALID** |
| Gameplay wiring | none — grep `f3-water` in `aether/data/asset_catalog.json` = 0; no script touched; no warmup entry |

Files written during the snapshot (for re-check): `validation_report.json` last rewritten 20:54:10; `renders/` last changed 20:47; docs 20:55–20:56; `probe`/other dirs unchanged.

### 2.2 Waterline convention (core contract of this pair)

| Rule | Detail |
| :--- | :--- |
| Surface plane | **`y = 0` is the water surface** for every asset (`units: "metres, +Y up, y = 0 is the water surface (waterline)"`); pivot = waterline plane (y = 0) at footprint centre; `+Z` = front / approach side (exceptions: shipwreck bow is `+X`, yawed 20°; dock shore end `−Z`, broken sea end `+Z`) |
| Game world match | `WorldGenerator.WATER_Y: float = -2.0` (`aether/scripts/world/world_gen.gd` line 9). Sea `PlaneMesh` (6000×6000, `res://assets/shaders/water.gdshader`) is placed at `sea.position.y = WATER_Y` (line 486); world floor collider at y = −18; `is_over_sea()` tests `world_pos.y < WATER_Y` (line 154). **Place each scene root at `position.y = WorldGenerator.WATER_Y` (−2.0)** and its `x/z` at the chosen spot (optional Y yaw); do **not** ground-snap (local y = 0 → world y = −2.0) |
| Metadata fields | `waterline_y: 0.0`, `submerged_depth_m`, `height_above_water_m`, `bounds_min/max`, `size`, `footprint {width, depth, note}`, `region_tag`, `silhouette_note`, `waterline_story`, `placement` (must mention `WATER_Y`), `colliders_note`, `swim_through[]`, `lod_note`, `materials`, optional `glow_emissive_factor` / `materials_note` / `emissive_note`, `orientation`, `colliders[]` |
| Build-time guards (`emitAsset`) | Throws if nothing is submerged (`minY > -0.3`), if depth exceeds the **4.4 m seabed guard**, or if nothing rises above water (`maxY < 0.5`). Never snaps to ground (unlike f2) |
| Measured ranges | Submerged depth **0.47 m** (lily pads) → **2.41 m** (dock piles); height above water **0.78 m** (driftwood) → **10.98 m** (sea stack). World sea is at −2.0 so submerged parts float above the y = −18 floor unless placed on a rising shore shelf — decorative / **swim-through** below the waterline |
| Waterline styling (`addPatina` in `lib_water.mjs`, vcol meshes only) | Algae/slime green-teal band with noisy top edge `y = 0 .. bandTop` (0.32–0.46 m); soaked darkening + deep teal blend below 0 to `deepY` (0.6–1.2 m); patchy pale barnacle crust islands in the splash zone; authored kelp (`seaweedStrand`), barnacle clusters, moss, coral, crystals. Surfaces that must keep own colour (shipwreck flooded interior, tide pool, lily pads/flowers) are built after patina |
| Validator enforcement | Geometry must straddle y = 0; per-asset min submerged/max depth; colliders reach above water and stay inside footprint & above −4.5 m; `waterline_y === 0`; `submerged_depth_m` / `height_above_water_m` within 0.06 m of GLB; LOD1 still spans y = 0 |

### 2.3 Asset inventory (all 10 present on disk; validator numbers)

| Asset | Group / region tag | LOD0 tris / budget | LOD1 tris (switch m) | Height above water / submerged | Footprint X × Z (m) | Colliders | Materials (glow) | Placement (metadata `placement`) |
| :--- | :--- | ---: | ---: | :--- | :--- | ---: | :--- | :--- |
| `shipwreck_boat` | core · `SUNLIT_WILDS` | 7 777 / 8 000 | 1 266 (≤2 500) @ 75 m | +3.34 / 1.79 m | 9.61 × 5.35 | 6 | `world_vcol` | Half-sunk fishing boat near shore / `sunken_citadel` POI outskirts; sits at `WATER_Y = -2.0`. Bow `+X` (prow +2.7 m), starboard gunwale awash, flooded interior plane at local y = 0 |
| `sunken_arch_ruin` | core · `SUNLIT_WILDS` | 6 655 / 8 000 | 764 @ 90 m | +7.94 / 1.64 m | 10.26 × 7.34 | 8 | `world_vcol` | Coastal shallows / flooded ruin near `sunken_citadel` & `ruin_arches` POIs; `+Z` colonnade front; plinth top walkable (+0.55 m local) |
| `sea_stack_cluster` | core · `BASALT_CANYONS` | 4 582 / 7 000 | 1 180 @ 140 m | +10.98 / 2.40 m | 11.53 × 10.05 | 5 | `world_vcol` | Region sea landmark, open water / coastal shelf in `BASALT_CANYONS`; 4 strata stacks (A 10.98 m, B 6.4 m, D 3.35 m, islet C 2.0 m with tide pool), wave-cut waist at y = 0 |
| `dock_ruin` | core · `SUNLIT_WILDS` | 4 775 / 5 000 | 597 @ 70 m | +3.53 / 2.41 m | 3.40 × 9.05 | 6 | `world_vcol` (lantern bright vcol amber, `emissive_note`) | Shoreline shallows / harbour ruin; shore end −Z on bank, broken sea end +Z; walkable deck `deck_0..2` top +1.39 m local, lantern post 3.5 m |
| `lily_reed_cluster` | core · `SUNLIT_WILDS` | 3 474 / 3 500 | 672 @ 45 m | +1.51 / 0.47 m | 4.87 × 3.56 | 1 | `world_vcol` | Shallow ponds, inlets, calm shoreline water; 10 pads, 3 blossoms + bud, 4 reed/cattail clumps; one step-over collider (top +0.28) |
| `drowned_statue_head` | core · `SUNLIT_WILDS` | 4 600 / 5 000 | 560 @ 90 m | +2.34 / 1.39 m | 5.35 × 4.69 | 4 | `world_vcol` | Coastal shallows / `sunken_citadel` POI: toppled colossal statue head half under water; face looks up toward +Z; tipped 54° (pitch −24°, yaw 22°) |
| `driftwood_debris` | extra · `any` | 2 098 / 3 000 | 520 @ 45 m | +0.78 / 0.69 m | 5.26 × 4.32 | 3 | `world_vcol` | Open water / shoreline drift anywhere; floating barrels, crate, spar, 6 planks, rope tangles, kelp |
| `tide_lantern_buoy` | extra · `CRYSTAL_HIGHLANDS` | 2 402 / 2 500 | 651 @ 120 m | +3.00 / 1.91 m | 3.52 × 2.15 | 1 | `world_vcol` + `world_glow` `[0.45, 0.86, 1.0]` | Floating beacon in coastal shallows / channels `CRYSTAL_HIGHLANDS` (or any night water); lantern gem ~+2.75 m local (≈ 4.75 m above sea plane); chain + anchor stone |
| `sunken_obelisk` | extra · `CRYSTAL_HIGHLANDS` | 2 804 / 4 500 | 422 @ 130 m | +4.52 / 1.60 m | 5.39 × 3.73 | 4 | `world_vcol` + `world_glow` `[0.35, 0.85, 1.0]` | Flooded ruin / coastal shelf in `CRYSTAL_HIGHLANDS` near `sunken_citadel`; 27° leaning shaft, glowing runes on ±Z faces; pedestal top walkable (+0.42 m local) |
| `coral_crystal_garden` | extra · `CRYSTAL_HIGHLANDS` | 3 052 / 4 000 | 318 @ 70 m | +1.82 / 0.60 m | 4.41 × 3.89 | 3 | `world_vcol` | Shallow reef / tidal shelf in `CRYSTAL_HIGHLANDS`; half-submerged reef rocks, staghorn/brain/tube corals, sea fans, anemone, starfish, 3 aether crystal clusters, kelp |

**Materials:** 8 assets are single-material pure vcol (`world_vcol`, white factor, metallic 0, roughness **0.80**, no textures); `tide_lantern_buoy` and `sunken_obelisk` add a documented second `world_glow` material (white factor, metallic 0, roughness **0.72**, per-asset `emissiveFactor`, separate `*_glow` node, 2 materials kept in LOD1, `materials_note` in JSON). `dock_ruin`'s lantern is pure-vcol amber glass. Preview pure-vcol with `--vcol`; preview the buoy/obelisk **without `--vcol`** (viewer reports `color0_check=SKIPPED (native materials)`).

**Colliders / swim-through:** unlike `f3-sky`, every `f3-water` scene ships a plain `StaticBody3D` with axis-aligned `BoxShape3D` colliders (`load_steps = colliders + 3`, translation-only transforms, same format as f2). Colliders wrap only solid above-water parts (1–8 per asset, total 41 boxes across the 10 assets); metadata lists `colliders[].label` and `swim_through[]` (submerged bases/bilges/keels, ropes, rigging, kelp, coral, crystals, loose planks, rubble, chains, anchors). Walkable ledges: `dock_ruin` decks (top +1.39), `sunken_arch_ruin` plinth (+0.55), `sunken_obelisk` pedestal (+0.42). Physics layer/mask are left to the spawning code.

**LODs:** LOD1 authored, not decimated (builder runs twice with `LOD.simple = true`; raw LOD1 packed with `gltfpack -noq -kn -km -si 1.0`); keeps silhouette + waterline story (validator `LOD1.minY <= 0.05`), keeps `world_glow` on both emissive assets, drops bevels, halves lathe/blob/tube sides, drops fine dressing (kelp, barnacles, moss, splinters, sail strips/some planks).

### 2.4 Planned vs actual scope

- **Required core six (all built):** `shipwreck_boat`, `sunken_arch_ruin`, `sea_stack_cluster`, `dock_ruin`, `lily_reed_cluster`, `drowned_statue_head`.
- **Optional extras (all four built):** `driftwood_debris`, `tide_lantern_buoy`, `sunken_obelisk`, `coral_crystal_garden`.
- **Builder keys** (`build_water.mjs`): `all | shipwreck | arch | seastack | dock | lily | statue | debris | buoy | obelisk | coral` (or full asset id). Per-asset modules under `pairs/f3-water/assets/`: `shipwreck.mjs` (570 lines), `arch_ruin.mjs` (316), `sea_stack.mjs` (316), `dock_ruin.mjs` (288), `lily_cluster.mjs` (275), `statue_head.mjs` (267), `driftwood.mjs` (146), `buoy.mjs` (149), `obelisk.mjs` (224), `coral.mjs` (187).
- **Docs:** `decision.md` = file map / waterline contract / material strategy / asset table / per-asset design / rebuild commands; `WATER_OBJECTS.md` = integrator usage (placement spots, colliders, materials, LODs, weaknesses); `log.md` = build passes, fix-ups, validation summary, render-inspection verdicts (all 10 "OK"), weaknesses, claimed commit sequence.

### 2.5 Build / validate / render commands (from worktree root)

```bash
node assets/tools/asset-pipeline/pairs/f3-water/build_water.mjs all
godot --headless --path aether --import
node assets/tools/asset-pipeline/pairs/f3-water/validate_f3_water.mjs        # expect PASS 524/524
node assets/tools/asset-pipeline/verify-glb.mjs --profile vcol aether/assets/models/pairs/f3-water   # 20/20
node assets/tools/asset-pipeline/verify-png.mjs assets/tools/asset-pipeline/pairs/f3-water/renders/*.png  # 31/31
# render: godot --path aether res://tools/viewer.tscn -- --model res://assets/models/pairs/f3-water/<id>/<id>_lod0.glb --camera quad [--vcol] --out <abs>/renders/<id>_quad.png
```

Render protocol: `--vcol` for the 8 pure-vcol assets; **no `--vcol`** for `tide_lantern_buoy` and `sunken_obelisk`.

### 2.6 What the integration agent MUST re-check after the f3-water worker finishes

| # | Check | Why / expected |
| :--- | :--- | :--- |
| 1 | `git log --oneline 0229d79..HEAD` and `git status` in `f3-water` | At snapshot: **0 commits**, 3 untracked dirs. **Post-snapshot:** 11 commits landed, HEAD `3f4bd8c`, pushed, tree clean. Confirm nothing else changed after `3f4bd8c` and that layer-1, Godot deliverables and docs are all in the commit series |
| 2 | Final validator run: `node …/validate_f3_water.mjs` | Expect `PASS 524/524`; re-read `validation_report.json` `summary`, `renders.count` (31), `missing_required: []` |
| 3 | `verify-glb --profile vcol aether/assets/models/pairs/f3-water` → 20/20; `verify-png renders/*.png` → 31/31 | Confirm the final render set on disk matches the report (files were being rewritten at 20:41–20:47) |
| 4 | Re-read `decision.md`, `WATER_OBJECTS.md`, `log.md` mtimes/content | Worker may append final notes/weaknesses after this snapshot; `log.md` claims a commit list that did not exist yet |
| 5 | Confirm all 10 `<id>.tscn` / `_lod0.glb` / `_lod1.glb` / `.glb.import` / `.json` / `_validation.json` are committed (incl. the 4 optional extras) | Extras were optional in the brief; decide intake includes all 10 |
| 6 | Confirm the 2 glow renders omit `--vcol` and 8 pure-vcol renders use it | `tide_lantern_buoy_quad.png`, `sunken_obelisk_quad.png` (+ lod1/iso) must show cyan emissive |
| 7 | Spot-check final renders in engine at `WATER_Y = -2.0` with the water shader | Viewer floor sits at y = 0, so dry renders show submerged parts; `WATER_OBJECTS.md` §7 explicitly says judge final look in engine |
| 8 | Re-check `region_tag` values against world-gen biome/POI placement when wiring | SUNLIT_WILDS ×6 (+any ×1), BASALT_CANYONS ×1, CRYSTAL_HIGHLANDS ×3 |
| 9 | Verify no catalog / warmup / world-gen edits were smuggled in by the worker | Pair scope says none; grep `f3-water` in `aether/data/asset_catalog.json` and `aether/scripts/` = 0 at snapshot |
| 10 | Verify `git push` state of `pass2/f3-water` and then merge/rebase onto `main` before wiring | At snapshot branch was at fork point `0229d79`; post-snapshot it is pushed at `3f4bd8c` (`origin/pass2/f3-water`) — confirm remote has the docs commit and merge |

### 2.7 Runtime wiring notes (from `WATER_OBJECTS.md` / `log.md`)

- Place each scene root at `y = WorldGenerator.WATER_Y` (−2.0); optional Y yaw; no ground snapping. Spawn in shoreline band where terrain crosses `WATER_Y` (dock −Z on bank, shipwreck 6–14 m offshore, arch/statue 5–15 m off shore, lily in calm coves, sea stack open water), CRYSTAL_HIGHLANDS channels for buoy/obelisk/coral reef; driftwood anywhere open water.
- Colliders: scene `StaticBody3D` boxes; set physics layer/mask in spawning code (f2 scenes ship a plain `StaticBody3D`). Submerged parts are intentionally non-colliding/swim-through.
- Add an `OmniLight3D` at the buoy gem / obelisk runes if you want glow to light nearby water (not included, same as f2).
- Preload the `.tscn` through the existing world asset warmup / `AssetResolver` when wiring to avoid a first-use hitch; register ids in `aether/data/asset_catalog.json` (none added by the pair).
- Weaknesses to expect (from `WATER_OBJECTS.md` §7): statue head stylised blocky features + smooth LOD1; arch stone still light under studio key; shipwreck/dock/lily/buoy tight to budget (7 777/8 000, 4 775/5 000, 3 474/3 500, 2 402/2 500); opaque flooded water / tide pool (no water shader in asset); static vegetation; coral sea fan dark from lit-behind side; no engine lighting for glow.

---

## 3. Transition SFX bank (`structure_*`)

### 3.1 Source & status

- Worktree `/home/main/Documents/Aether-Game-worktrees/transition-audio`, branch `pass2/transition-audio` (off `main` @ `b152340`), HEAD `9ddb733` "Pass 2 transition-audio: procedural structure state-transition SFX bank + generator". Clean tree.
- 11 WAVs in `aether/assets/packs/audio/structure_*.wav` are **tracked in git** (11 files, `git ls-files` confirms) via a `.gitignore` exception (`aether/assets/packs/audio/*.wav` is ignored because the third-party "400 Sounds Pack" ships without a license; `!aether/assets/packs/audio/structure_*.wav` un-ignores this project-owned bank).
- **100 % procedural synthesis** from noise, sine oscillators and RBJ biquad filters; project-owned **CC0**; no external samples, no ffmpeg needed for WAV generation (only optional previews call ffmpeg). DSP template rewritten from `Deadweight/tools/assets/sfx.mjs` (pure-JS RBJ biquad, envelopes, seeded-noise helpers; no code or audio reused beyond standard formulas).
- Not wired: no `asset_catalog.json` audio tags for `structure_*` (grep = 0), no `AudioMixer` / transition code references, no `warmup` preload. The bank lives on branch `pass2/transition-audio`; not merged into main checkout's `aether/assets/packs/audio/` (main only has the 55 `.wav.import` sidecars, WAVs gitignored locally).

### 3.2 Files (commit `9ddb733`)

| Path (worktree `transition-audio`) | What |
| :--- | :--- |
| `aether/assets/packs/audio/structure_collapse_burst_01.wav` … `_03.wav` (3) | `→ destroyed` primary dust-mask bursts (variants) |
| `aether/assets/packs/audio/structure_collapse_rumble_01.wav` … `_02.wav` (2) | Collapse low sub-rumble bed |
| `aether/assets/packs/audio/structure_debris_01.wav` … `_02.wav` (2) | Delayed rubble clatter tails |
| `aether/assets/packs/audio/structure_damage_01.wav` … `_02.wav` (2) | `intact → damaged` short impact masks |
| `aether/assets/packs/audio/structure_build_complete.wav` (1) | `under_construction → intact` reveal cue (3 hammer hits + ratchet ticks + latch + finish tone) |
| `aether/assets/packs/audio/structure_repair.wav` (1) | Optional `damaged → intact` repair cue (8 accelerating ratchet teeth + clack + warm fifth chime) |
| `assets/tools/asset-pipeline/sfx/build_structure_sfx.mjs` (51 855 B) | Generator + built-in WAV validator + manifest writer + optional ffmpeg waveform previews |
| `assets/tools/asset-pipeline/sfx/sfx_structure_manifest.json` (14 407 B) | Machine-readable entries: seed, measured duration/peak/RMS/crest/size, purpose, layer recipe, transition offsets/gains/pitch ranges, mask RMS |
| `assets/tools/asset-pipeline/sfx/README.md` (11 060 B) | Source template audit, files, regenerate, determinism, license, output format + QC gates, QC results table, preview verdicts, transition mapping |
| `assets/tools/asset-pipeline/sfx/previews/structure_*.png` (11) | Waveform previews (`showwavespic`, 1200×240) for visual QC — all tracked |
| `assets/tools/asset-pipeline/package.json` → `scripts["sfx:structure"]` | `"sfx:structure": "node sfx/build_structure_sfx.mjs"` (run from `assets/tools/asset-pipeline`) |
| `.gitignore` | adds `!aether/assets/packs/audio/structure_*.wav` exception with comment |

### 3.3 Format & QC gates

- **Format:** mono, **48 kHz, 16-bit PCM**, canonical 44-byte RIFF/WAVE header (`fmt ` size 16, format 1, blockAlign 2, byteRate 96000, `data` at offset 36).
- **Generator CLI:** `node assets/tools/asset-pipeline/sfx/build_structure_sfx.mjs` (generate + QC + manifest + previews) · `--no-previews` (skip ffmpeg PNGs) · `--verify-only` (QC existing WAVs only) · or `npm run sfx:structure` from `assets/tools/asset-pipeline`. No arguments needed; resolves paths relative to itself; re-running overwrites WAVs/manifest/previews byte-for-byte; exit non-zero on any QC failure.
- **Determinism:** each track has an explicit integer `seed` (table below); every random draw from a per-track `mulberry32` PRNG; no `Math.random()`, wall-clock or environment input; two consecutive full runs produce identical SHA-256 for all 11 WAVs + manifest. Only `previews/*.png` depends on local ffmpeg.
- **QC gates (script reads every written file back):** header (RIFF/WAVE/fmt/data, PCM=1, mono, 48 kHz, 16-bit, 44-byte header); duration inside per-family range; peak ≤ −1.0 dBFS and within ±0.3 dB of target (−1.5 dBFS; rumble −3.0 dBFS); zero samples at ±32767; DC offset ≤ 5e-4 FS; onset first sample ≥ 5 % of peak within 5 ms; ending last sample within ±1 LSB of zero and last 5 ms peak ≤ −30 dBFS; RMS between −30 and −5 dBFS, crest 5–28 dB; bursts: global peak within 50 ms (actual 0.007–0.010 s) and dust-mask RMS over 0.10–0.50 s ≥ −14 dBFS; rumble peak in slow-build window; impact/debris/build global peak within 80 ms.
- **Result:** `SFX QC PASS: 11/11 tracks` (`--verify-only` re-run during this audit = 11/11 PASS, zero clipped samples, zero DC issues, all headers canonical).

Duration bounds (`duration_bounds_s`): burst 1.8–2.4 s · rumble 2.6–3.0 s · debris 1.2–1.8 s · damage 0.55–0.8 s · build_complete 1.2–1.6 s · repair 0.9–1.2 s.

### 3.4 Track table (measured QC values + manifest role/recipe)

| File (`res://assets/packs/audio/…`) | Group | Seed | Dur (s) | Peak dBFS | RMS dBFS | Crest dB | DC dBFS | Onset ms | Size (B) | Peak time / mask RMS 0.10–0.35 / 0.10–0.50 (dBFS) | Role |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | :--- | :--- |
| `structure_collapse_burst_01.wav` | burst | 1101 | 2.100 | −1.50 | −16.75 | 15.3 | −107.5 | 0.21 | 201 644 | 0.007 s / −11.76 / −12.50 | primary mask (baseline): boom(72 Hz, 85 ms) + stoneCrack + woodCrack, secondary boom 62 Hz @ 0.065 s, crunches 0.035/0.12/0.21 s, 5 wood cracks, dust swell peak 0.16 s τ 0.68 s, 14 ticks from 0.42 s |
| `structure_collapse_burst_02.wav` | burst | 1207 | 2.350 | −1.50 | −16.05 | 14.6 | −100.2 | 0.17 | 225 644 | 0.010 s / −11.05 / −11.58 | primary mask (heavy, longer): boom(58 Hz, 90 ms), 7 lower wood cracks, dust peak 0.185 s τ 0.80 s, 16 ticks; large/multi-tile collapses; mask coverage ~0.10–0.60 s |
| `structure_collapse_burst_03.wav` | burst | 1319 | 1.920 | −1.50 | −16.87 | 15.4 | −119.6 | 0.19 | 184 364 | 0.010 s / −12.01 / −12.76 | primary mask (sharper/shorter): boom(86 Hz, 78 ms), brighter 1.15, dust peak 0.135 s τ 0.55 s, 18 ticks; small outbuildings/fast swaps |
| `structure_collapse_rumble_01.wav` | rumble | 2101 | 2.800 | −3.00 | −15.87 | 12.9 | −88.2 | 1.08 | 268 844 | build-to-0.68 s swell (τ 0.78 s) | collapse bed: 3 detuned sub sines 36→29 Hz, LP noise <62 Hz, 70–210 Hz body, gated 160–700 Hz grit, 10 crackles |
| `structure_collapse_rumble_02.wav` | rumble | 2203 | 2.950 | −3.00 | −14.15 | 11.2 | −81.6 | 1.10 | 283 244 | build 0.88 s | collapse bed (deep variant): pair with burst_02 or long collapses |
| `structure_debris_01.wav` | debris | 3101 | 1.550 | −1.50 | −23.16 | 21.7 | −134.1 | 0.21 | 148 844 | sparse, crest ~22 dB by design | debris tail: staggered clatter clumps with Schroeder reverb smear |
| `structure_debris_02.wav` | debris | 3207 | 1.340 | −1.50 | −23.49 | 22.0 | −113.2 | 0.27 | 128 684 | sparse | debris tail (variant) |
| `structure_damage_01.wav` | damage | 4101 | 0.680 | −1.50 | −18.76 | 17.3 | −94.8 | 0.19 | 65 324 | dust puff peaks ~0.03–0.035 s | damaged swap mask (`intact → damaged`) |
| `structure_damage_02.wav` | damage | 4203 | 0.600 | −1.50 | −17.62 | 16.1 | −94.8 | 0.17 | 57 644 | — | damaged swap mask (variant) |
| `structure_build_complete.wav` | build_complete | 5101 | 1.450 | −1.50 | −22.54 | 21.0 | −108.9 | 0.17 | 139 244 | 3 hammer hits @ 0 / 0.235 / 0.455 s, 6 ratchet ticks, latch ~0.89 s | construction-complete cue (`under_construction → intact`), last hammer lands at reveal |
| `structure_repair.wav` | repair | 5203 | 1.060 | −1.50 | −20.69 | 19.2 | −117.9 | 0.17 | 101 804 | 8 accelerating ratchet teeth, clack, warm fifth chime | repair cue (`damaged → intact`) |

Peak targets (`peak_targets_dbfs`): burst −1.5, rumble −3.0, debris −1.5, damage −1.5, build_complete −1.5, repair −1.5.

### 3.5 Layer recipe / mix guide (`sfx_structure_manifest.json → transition_mix_guide`)

Staged state swap timing: **mesh swap happens at ~0.10–0.20 s** into the transition (`swap_window_s: [0.1, 0.2]`), while the dust/debris VFX bursts at the breach point. The burst's transient lands inside the first 50 ms so the swap start is not dry; the 2.1× soft-saturated dust swell peaks at 0.135–0.185 s and holds **−11 to −13 dBFS RMS across 0.10–0.50 s**, burying mesh/material pop at 0.10–0.20 s.

| Transition | Bank file(s) | Role | Offset | Gain | Pitch randomise | Peak target | Notes |
| :--- | :--- | :--- | ---: | ---: | ---: | ---: | :--- |
| `→ destroyed` | `structure_collapse_burst_01..03.wav` (pick one of 3 at random per swap) | primary mask | **0 s** (on swap start) | **0 dB** | **±6 %** | −1.5 dBFS | `burst_02` heavy/long, `burst_03` short/bright small outbuildings; burst dust swell peaks 0.135–0.185 s |
| `→ destroyed` (bed) | `structure_collapse_rumble_01..02.wav` | collapse / camera-shake low bed | **0 s** (with burst) | **−8 dB** | **±5 %** | −3.0 dBFS | Low bed, slow build 0.68–0.88 s extends weight past burst peak |
| `→ destroyed` (tail) | `structure_debris_01..02.wav` | rubble clatter tail layer | **0.12 s** (`offset_range_s [0.10, 0.15]`) | **−4 dB** | **±7 %** | −1.5 dBFS | Delayed so clatter starts as dust swells; layer on burst tail |
| `intact → damaged` | `structure_damage_01..02.wav` | short impact mask | **0 s** | **0 dB** | **±7 %** | −1.5 dBFS | Dust puff peaks ~0.03–0.035 s; swap at ~0.03–0.08 s |
| `under_construction → intact` | `structure_build_complete.wav` | reveal cue | **0 s** | **−1 dB** | **±4 %** | −1.5 dBFS | Last hammer lands at reveal, latch ~0.89 s |
| `damaged → intact` (optional) | `structure_repair.wav` | repair cue | **0 s** | **−2 dB** | **±4 %** | −1.5 dBFS | Keep pitch randomisation small so the fifth stays in tune |

Preview verdicts (`previews/*.png` inspected): bursts = sharp full-height transient in first ~2 % of width, dense broadband dust hump peaking ~7–10 % of width, smooth exponential tail with faint ticks, no flat-tops; rumbles = small onset, slow swell to max at ~24–30 % of width, long decay; debris = staggered clumps with reverb smear; damage = immediate cluster with short dust hump decaying in first ~30–40 %; build_complete = 3 hammer hits + 6 ratchet ticks + latch + low finish tone; repair = 8 accelerating ratchet teeth + clack + warm fifth chime.

### 3.6 Wiring steps required (runtime transition pass — NOT done yet)

1. **Import.** Merge branch / copy the 11 WAVs into the main checkout's `aether/assets/packs/audio/`, then `godot --headless --path aether --import` so 11 `structure_*.wav.import` sidecars are generated (they do not exist in main yet; only the 55 base `.wav.import` sidecars do). Keep the `.gitignore` exception (`!aether/assets/packs/audio/structure_*.wav`) or the WAVs vanish from the repo.
2. **Catalog tags.** Add `audio.structure_*` entries to `aether/data/asset_catalog.json → "audio"` (dict of key → `res://assets/packs/audio/<file>.wav`), same shape as existing 56 tags. Recommended keys (11): `structure_collapse_burst_01`, `_02`, `_03`; `structure_collapse_rumble_01`, `_02`; `structure_debris_01`, `_02`; `structure_damage_01`, `_02`; `structure_build_complete`; `structure_repair`. (Or 6 group keys whose values are `String` arrays of the variant paths; `AssetResolver.get_paths_for_role("audio.structure_collapse_burst")` returns all variants, `get_path_for_role` returns the first.)
   - **Naming caution:** `audio.repair` already exists on main and maps to `res://assets/packs/audio/power_up_2.wav`. Do **not** overwrite it; use `audio.structure_repair` (and `audio.structure_damage_*`, etc.) and retarget callers if the old tag is meant to be replaced.
3. **AudioMixer / AssetResolver bridge.** `AssetResolver.load_audio(sfx_key)` resolves role `"audio." + sfx_key` → first usable path → `ResourceLoader.load` as `AudioStream`. `AudioMixer._stream(tag)` already does `AssetResolver.load_audio(tag) if AssetResolver.has_role("audio." + tag)` and caches in `_streams`. For variants, either (a) call `AudioMixer.play_at("structure_collapse_burst_0%d" % randi_range(1,3), at)` choosing the tag per collapse, or (b) add a small `play_at_variant(tag_array, at, pitch_pct, gain_db)` API on `AudioMixer` that picks a random tag, sets `pitch_scale = 1.0 + randf_range(-p, p)` and `volume_db += gain_db`. Note the current hard-coded `_voice()` pitch is `randf_range(0.92, 1.09)` (±8 %) and volume −3 dB, throttle 45 ms/tag — the manifest asks for tighter **±4–7 %** and explicit gains (−8 / −4 / −1 / −2 dB), so pass explicit pitch/gain or extend the API rather than relying on the default jitter. Same for `_throttled(tag, 45)` if multi-tile collapses can fire in quick succession (choose different tags or bypass throttle for structure cues).
4. **Warmup / prewarm.** `AudioMixer._streams` loads lazily on first `play_at`, which can hitch the first collapse. Add the 11 tags to a boot/prewarm path (e.g. a `prewarm_audio(tags)` helper called from `Warmup._ready()` / start of run that calls `AssetResolver.load_audio` for each tag and stores them), consistent with the "no loading during play" rule and `aether/tools/hitch.tscn` check (no event > ~80 ms).
5. **Event mapping (call sites to add in the staged building transition / `build_manager` / `BuildModule`):**

   | Event | When | Audio (structure_*) | VFX to pair (existing helpers) |
   | :--- | :--- | :--- | :--- |
   | Collapse burst | `→ destroyed` swap start (t = 0), per building at breach point | `structure_collapse_burst_01..03` at 0 dB, ±6 % pitch, random variant (`burst_02` large, `burst_03` small) | Dust/debris burst at breach (`VfxManager.dust(at, r)` / `_puffs` + `destructible_scatter._throw_debris` / `_explode`), camera `shake_at` |
   | Rumble bed | same frame as burst | `structure_collapse_rumble_01..02` at −8 dB, ±5 % pitch | camera shake weight |
   | Debris tail | delayed **0.12 s** (0.10–0.15) after burst | `structure_debris_01..02` at −4 dB, ±7 % pitch | optional sparks/secondary dust |
   | Damage crack | `intact → damaged` swap (t = 0) | `structure_damage_01..02` at 0 dB, ±7 % pitch | dust puff at breach (~0.03–0.035 s peak) |
   | Build complete | `under_construction → intact` reveal | `structure_build_complete` at −1 dB, ±4 % pitch | light dust at reveal |
   | Repair | `damaged → intact` completion (optional) | `structure_repair` at −2 dB, ±4 % pitch | small dust/spark |
   | State swap timing | mesh/material/LOD state swap at **0.10–0.20 s** after burst start | (burst dust swell masks the pop) | swap visuals while dust swell peaks 0.135–0.185 s |

   Current code (main) has no staged state-swap audio yet: `GameEvents.build_module_placed` → `AudioMixer.play_at("build_snap")` + `VfxManager._dust_at(at, 1.4)`; `GameEvents.build_module_destroyed` → `VfxManager._explode(at, 2.5)` (which plays `"slam"` or `"sonic_boom"`); `GameEvents.prop_destroyed` → `_dust_at(at, 2.2)`. The building asset pairs (a1/a2/b1/b2/c1/c2/f1/f2) ship 4-state GLB scenes (under_construction / intact / damaged / destroyed) whose staged swap logic belongs to the runtime transition pass; layer these SFX there (host authority decides the event, every peer hears it — rule 7/`PhysicsImpactBus` pattern).

---

## 4. Existing base audio / VFX context (bridge for the wiring agent)

### 4.1 `AudioMixer` (`aether/scripts/audio/audio_mixer.gd`, main)

| Item | Value |
| :--- | :--- |
| Class / role | `class_name AudioMixer extends Node` autoload-style singleton (`static var _instance`) |
| One-shot voices | `VOICES = 14` `AudioStreamPlayer3D`s (`unit_size 14.0`, `max_distance 260.0`, `attenuation_filter_cutoff_hz 9000.0`), round-robin `_next_voice` |
| UI voices | 5 non-positional `AudioStreamPlayer`s (`volume_db = -8.0`), `play_ui(tag)` |
| Music | No music files; 4 synthesized layers `LAYERS = ["calm","drive","wind","dread"]` baked once on `WorkerThreadPool` at `RATE = 22050`, `LOOP_S = 8.0` s, 16-bit `AudioStreamWAV` loops; gains follow stability tier / phase / flight boost / boss state |
| Tags | `aether/data/asset_catalog.json → "audio"` has **56 tags**; **49** map to one of the 55 base WAVs; **7** map to `null`: `boss_roar`, `embers_loop`, `hitstop_bass`, `shock_fence`, `stem_calm`, `stem_cataclysm`, `stem_combat` (`_stream("boss_roar")` falls back to `load_audio("unibeam_hiss")`; stems are synthesized/left unused) |
| Stream lookup | `_stream(tag)`: cached in `_streams`; `AssetResolver.load_audio(tag) if AssetResolver.has_role("audio." + tag)`; `has_role` / `get_paths_for_role` accept String or Array |
| Playback rules | `_voice`: throttle 45 ms per tag (`_last_ms`), `pitch_scale = 0.32 if boss_roar else randf_range(0.92, 1.09)`, `volume_db = 6.0 if tag.begins_with("boss") else -3.0`, `unit_size = 60.0` boss / 14.0 normal, plays at `at` |
| Existing event hooks | `build_module_placed` → `play_at("build_snap", at)`; `sky_drop_pod_called` → `"pod_incoming"`; `emergency_protocol_triggered` / `desperate_last_stand_triggered` / `overlord_mode_entered` → `play_ui("alarm_klaxon")`; `jarvis_toast_emitted` → `"jarvis_chime"`; `mission_completed` / `profile_badge_unlocked` → `"badge_unlock"`; `hero_missile_locks_updated` → `"missile_lock"`; `shared_aether_changed` → `"aether_pickup"` / `"aether_spend"` |
| Existing tags relevant to buildings | `build_snap` → `hydraulic_up.wav`, `build_place` → `hydraulic_down.wav`, `build_destroy` → `explosion_small.wav`, `repair` → `power_up_2.wav`, `slam` → `explosion_medium.wav`, `sonic_boom` → `explosion_large.wav` |
| Synthetic writing helper | `_bake()` shows how to build 16-bit `AudioStreamWAV` in memory if ever needed; structure SFX are plain files loaded through the catalog |

**Base audio pack** — `aether/assets/packs/audio/` on main contains 55 WAVs (third-party "400 Sounds Pack", WAV subset renamed by `sync-packs.mjs`; shipped **without a license file** — `README_source.txt`: treat as project-internal, confirm license before release; `*.wav` is git-ignored, recreate via `cd assets && node tools/asset-pipeline/sync-packs.mjs --apply`; only `.wav.import` sidecars + `README_source.txt` are tracked). Files: `air_burst, ambient_wind, bone_snap, brass_level_complete, clock_tick, clothing_thud, coins_gather_quick, cork_stabbed, crunch, crunch_splat_2, elastic_twang, explosion_large, explosion_medium, explosion_small, fall_quick, fire_lighting, footstep_concrete_1, footstep_concrete_2, footstep_gravel_1, footstep_gravel_2, gem_collect, grow_big, harsh_thud, heart_collect, hydraulic_down, hydraulic_up, ice_in_water, menu_blip, metal_clang, missile_whoosh, power_down_2, power_up_2, repulsor, repulsor_charge, retro_hurt, retro_jump, retro_punch, splat_double_quick, splat_quick, squelching_1, squelching_2, squelching_3, squelching_4, sword_clash, ui_click_double_on, ui_sci_fi_cancel, ui_sci_fi_confirm, ui_sci_fi_hover, ui_synth_confirmation, ui_synth_warning, unibeam_hiss, unibeam_whine, water_boiling_loop, whoosh_1, wobble` (55 WAVs, 55 `.wav.import`). In `transition-audio` the folder has those 55 `.wav.import` + the 11 tracked `structure_*.wav` (67 entries incl. `README_source.txt`); the 55 base WAVs themselves are not present there.

### 4.2 VFX / debris helpers used by current buildings

| Helper | Location | Behaviour |
| :--- | :--- | :--- |
| `VfxManager.dust(at, radius)` → `_dust_at(at, radius)` | `aether/scripts/vfx/vfx_manager.gd` lines 63, 189–190 | `_puffs(Color(0.46, 0.41, 0.35), 18, radius*1.8, 1.8)` dropped at `at + UP*0.2`, lifetime 2.0 s. `_puffs`: `GPUParticles3D` ring emission (ring radius `r*0.4`, height 0.2, direction up, spread 70°, radial velocity 0.7–1.6×r, gravity +0.6, soft radial alpha-gradient billboard `_dust_mesh`), `explosiveness 0.95`, `one_shot`; `MAX_LIVE = 48` live effect cap (`_drop` frees after `seconds`) |
| `VfxManager.explosion(at, radius)` → `_explode(at, radius)` | lines 68, 193–200 | `_pack("explosion_ground", at, radius*0.32, 2.5)` + `_flash(FIRE, 9, radius*4, 0.45)` + `Fx.pulse(..., FIRE, 0.35)` + dark puffs `(0.2,0.18,0.17), 16, radius*0.9, 2.4` + 26 GOLD sparks + `AudioMixer.play_at("slam" if radius < 8 else "sonic_boom", at)` |
| Event VFX hooks (`VfxManager._ready`, lines 47–50) | same | `build_module_placed` → `_dust_at(at, 1.4)`; `build_module_destroyed` → `_explode(at, 2.5)`; `prop_destroyed` → `_dust_at(at, 2.2)`; `sky_drop_pod_called` → gold beam; `wall_splat_occurred` → `_on_wall_splat` |
| `VfxManager.sound(tag, at)` | line 59 | Thin wrapper `AudioMixer.play_at(tag, at)` |
| `VfxManager.shake_at(at, strength, reach)` | lines 77–89 | Distance-attenuated `HeroCamera.add_shake` — pair with the `structure_collapse_rumble` bed |
| Debris chunks | `aether/scripts/world/destructible_scatter.gd` `_throw_debris(at, impulse)` lines 104–123 | 3 `RigidBody3D` box chunks (`Vector3(0.5,0.35,0.6) * (1 + 0.3*i)`, mass 4, collision layer 32, mask 1\|2, `Fx.matte(Color(0.4,0.32,0.24))`, added via `Fx.smooth`), cap `MAX_DEBRIS = 24`; `shatter()` calls it on breakable scatter props |
| `BuildManager` destruction emit | `aether/scripts/building/build_manager.gd` `_rpc_remove(id)` line 112 | Host-authoritative remove → `GameEvents.build_module_destroyed.emit(id, module.global_position)` + orange `Fx.pulse` + `queue_free()` |
| `BuildModule` | `aether/scripts/building/build_module.gd` (232 lines) | Player-built 2 m base modules (8 types: wall / catwalk / ramp / jump pad / turret / capacitor / bumper / pylon) built from primitives + `res://assets/models/custom/*.glb`; `apply_damage` (line 137), `repair(amount)` (line 133), auto-repair pulse; **no** AudioMixer calls inside (build_snap comes from the `build_module_placed` event on `AudioMixer`) — the named building assets with 4 states (under_construction/intact/damaged/destroyed) are a separate system awaiting the runtime transition pass |

Bridge summary: the existing base gives you **`AudioMixer.play_at(tag, at)` + `AssetResolver.load_audio` + catalog `audio.*` tags** for one-shot 3D sound, **`VfxManager.dust/explosion/shake_at`** for dust/debris/shake, and **`GameEvents.build_module_*` / `prop_destroyed`** as host-authoritative events. The transition SFX bank slots in as 11 new catalog tags (with variant selection, explicit pitch/gain) and `warmup` preloading; the water/sky prop sets need catalog entries, placement and preload only (sky: camera-follow + `cast_shadow=0`; water: root at `WATER_Y = -2.0`).

---

## 5. Uncertainties, live-state caveats & re-check notes

- **`f3-water` moved while writing:** §2 was captured at 2026-12-28 20:56–20:57 WIB when the branch had 0 commits and 3 untracked dirs (docs written 20:55–20:56). Immediately after (20:58–21:01 WIB) the worker committed 11 commits, HEAD `3f4bd8c`, pushed to `origin/pass2/f3-water`, tree clean. The asset numbers, validator 524/524, verify-glb 20/20 and verify-png 31/31 were verified on the same on-disk files that were committed; still re-run checks 1–10 in §2.6 against the final HEAD before intake.
- **`f3-sky` 720/720 breakdown:** per-asset JSON checks sum to 718 (82×5 glow + 77×4 pure-vcol) and the report has 720 global `checks` (2 global + 718 per-asset). The `assets` block in `validation_report.json` stores 82/82 or 77/77 per asset.
- **`sky_constellation_shards` palette tolerance:** 35 distinct quantised colours, validator `minDistinct` threshold explicitly lowered to 30 for this asset (documented in `log.md`/`decision.md`).
- **`f3-sky` raw GLB shadow flag** is a `.tscn`-level `cast_shadow = 0`; raw GLB has no such flag, so instancing raw GLBs requires setting it in code.
- **`f3-water` `verify-glb` 20/20** and `verify-png` 31/31 were run during this audit on the files on disk (they agree with `log.md`); `validate_f3_water.mjs` was not re-run (read-only audit) — its `validation_report.json` says 524/524, timestamps 20:54.
- **`f3-water` colliders differ from sky:** 41 box colliders across 10 `.tscn` files; "swim-through" is metadata-documented, not enforced by the scene (no colliders placed below water).
- **Transition SFX tags not yet imported in main:** the 11 `structure_*.wav.import` sidecars do not exist on `main`; the generator's WAVs live on branch `pass2/transition-audio` (tracked there) and the base 55 WAVs are git-ignored and absent from that worktree.
- **`AudioMixer` default pitch/volume** (±8 % / −3 dB) does not match the manifest's per-layer ±4–7 % / explicit gain; the wiring agent needs an explicit-pitch/gain path or variant API (see §3.6 step 3).
- **Event names for the staged building transition do not exist yet** in main (`under_construction → intact → damaged → destroyed` swap code for the named pairs assets is the runtime transition pass). The mapping table in §3.6 step 5 is a recommended design, not an existing API.
- **VfxManager `_pack("explosion_ground", …)`** requires that flipbook/pack asset to exist in the catalog; it is the existing `_explode` path, unchanged by this bank.
- **Branch snapshot only:** this doc describes worktree branches, not merged `main`. `asset-bible` checkout is at `main` `b152340`; none of `f3-sky`, `f3-water`, `transition-audio` content was merged or wired at snapshot time.
