# ART_STYLE — Bright Saturday-Morning Super-Earth

The single style contract for every generated Aether asset (super-waves 1–3). Workers read this file
with their lane brief and `assets/tools/generated-pipeline/WAVE_CONTEXT.md`; nothing else.

## Thesis

**Bright Saturday-Morning Super-Earth.** Loud, heroic, comedic, chunky, readable at speed. Aether's
tone — not the calm analog Open World tone. Every asset should read as a toy you want to pick up:
bold silhouette, clear primary mass, a little swagger, a little joke. Bright but not neon, saturated
but not garish, grounded in real-world scale.

## Palette tokens and limits

Shared material tokens (use these as the base of every asset, then tint family accents):

| Token | Hex |
| --- | --- |
| timber | `#6B4A32` |
| weathered stone | `#8A8172` |
| teal-gray metal | `#395463` |
| aged brass | `#B68B46` |
| linen | `#D9C9A8` |
| moss | `#5D744A` |

Hero / Aether accents (one accent per asset unless the lane brief says otherwise):

| Accent | Hex |
| --- | --- |
| Petrel orange | `#E8782E` |
| storm cyan | `#6FD3FF` |
| web red | `#D94B3D` |
| ring teal | `#47C9B8` |
| root green | `#6FA347` |
| hex magenta | `#D94AA8` |

Limits (enforced by `check_asset.mjs` + gate):
- Darks no lower than `#222630` (no channel below `0x22`); no pure black or pure white
  (max channel ≤ `0xF2`); no neon.
- Vertex-colour HSV saturation **≤ 0.62** for world props, **≤ 0.75** for hero/boss energy slots and
  glow accents inside hero/boss/lair families. No more than **3 value zones plus one accent** per
  asset. `props.mjs` / `meshkit` hex colours are sRGB; `writeProp` converts to linear `COLOR_0`.
- Brass is aged (`#B68B46`), never bright gold; teal-gray metal is `#395463`, not silver.
- Emissive / glow is only a named node (`emissive_slot`) using the family accent; geometry stays
  vertex-coloured, the game lights it later.

## Shape language

- Chunky primary mass, one readable secondary feature at 40 m, deliberate asymmetry (2–5° lean /
  uneven planks / uneven rivets), overlaps at every join (no floating parts, no hairline gaps),
  closed solids everywhere (every primitive watertight — `Part.solid()` checks it).
- Hero gear: athletic, asymmetric, one strong gesture (crescent, halo, crown, antler wrap); designed
  to sit on the 65-joint UAL body without swallowing the silhouette.
- Bosses/lairs: top-heavy, one giant readable feature (giant bell, pylon, gate, trophy), worn and
  dangerous — chipped edges, shackles, claw gouges, banners with pictograms.
- World props: grounded, hand-built, often **10–20% oversized** for comedy and readability at 40 m;
  crooked posts, sagging lines, patched panels, obvious fasteners.
- Signage is **pictograms, runes or abstract marks only — never letters/words**.

## Scale

Real-world metres. Doors ≈ 2.2 m, market stalls ≈ 2.8–3 m, arches/banners 4–6 m, lair centrepieces
4–10 m. No tiny clutter below 0.25 m except critters. Match the size in the lane brief within
±10% (check `size_m` vs GLB bounds with `check_asset.mjs`).

## Material & budgets

- Vertex colour only, zero textures. Roughness 0.68–0.85, specular ≤ 0.25 (applied at runtime by
  `ArtStyle.dress` / `SurfaceKit`; meshes carry white material).
- World props: **LOD0 800–3,000 tris**, big centrepiece up to **3,800**; hero/boss attachments
  **500–1,800 tris**. Authored LOD1 at **35–60% of LOD0** with the same node names and silhouette
  (small details dropped, primary mass kept).
- Each asset's raw LOD0/LOD1 are packed with `lod.mjs` (`gltfpack -noq -kn -km -si 1.0`); never
  `-c`, `-cc`, `-cz`.

## Origin and facing rules

- Grounded props: `min_y = 0`, centred on X/Z, front faces **-Z**.
- Wall pieces: back at `z = 0`, faces **+Z**, origin at floor-centre of the wall span.
- Hanging pieces: origin at the hook/rail `y = 0`, hang toward **-Y**.
- Wearables: origin at the socket/attachment point, front toward **-Z**, Y up; sidecar carries
  `attach_bone` (exact 65-joint UAL name from `assets/rig-ref/rig-manifest.json`) and
  `attach_offset_m` (offset from the bone bind position to the asset origin in rest-pose world axes).
- No gameplay collisions in mesh files; `solid: true` in the sidecar tells the game to add a box.

## Do not make

- Modern / analog items: trams, turbines, modern clothing, printed signs, cars, power tools.
- Generic crates / barrels / pots (already covered except the Wave 2/3 breakable pairs).
- New animals, new building shells, or interiors (the imported set exists).
- Text, letters, numbers (use pictograms/runes), alpha cards, billboard planes, textures, neon.

## Quality bar

Readable silhouette from all four QC views, closed solid, no misplaced/floating parts, clean palette
within limits, size within ±10% of the brief, LOD ratio in range, sidecar complete. If a sheet shows
a defect, fix the generator and rebuild — stills and turnarounds are our proof; Josef judges the look
in motion at the end.
