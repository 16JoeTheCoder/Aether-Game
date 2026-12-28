# QWEN_NOTES — Pair C (c1-faith-a), Wave 2 additions

Wave 1 notes live in `decision.md` §6–§9 and `log.md` §7. This file records Wave 2 for any later looks pass.

## New assets
- `crypt` — 4-state stone mausoleum (5.2 × 5.6 m walls, ~6.1 × 7.6 m base footprint, 5.97 m to cross tip). Budget 15 000: UC 8 928 / intact 13 046 / damaged 14 010 / destroyed 12 132; LOD1 1 176 / 1 170 / 1 382 / 336. Emitted with `runBuilding` → per state `<state>_lod0/1.glb`, `<crypt>_<state>.tscn`, metadata, validator, `.import`.
- `graveyard` — single-state (`ruined`) prop set, 9.98 × 7.65 m, 5.17 m tall, 5 992 tris, LOD1 546, 3 colliders. Emitted with `emitSingle` (f1/f2 prop convention): `graveyard.tscn`, `graveyard_lod0/1.glb`, metadata with `states.ruined`.
- `ruined_castle` — single-state (`ruined`) landmark ruin (~20 × 20 m, 12.30 m tall, 29 722 tris, LOD1 396, 8 colliders; scene `ruined_castle_ruined.tscn`). Built with `emitSingle`; see `log.md` §8.3 and `COLLAPSE_STORY.md` §7.

## Where to edit (looks pass)
- Palette/helpers: `lib_faith.mjs` palette `P` (shared with Wave 1 — re-run Wave 1 builders if touched), geometry helpers in `lib_wave2.mjs` (`addSlateGableRoof` tile grading/stagger, `addGateLeaf`, `addUrn`, `addIronLantern`, `addDeadTree`, `addLowStoneWall`, `addGableBlocks`).
- Builders: `build_crypt.mjs`, `build_graveyard.mjs`, `build_ruined_castle.mjs`.

## Known weak spots (fix these first)
1. Crypt stone still reads pale warm-grey under the key light; palette is shared with Wave 1.
2. Crypt damaged right-wall crack is narrow; roof-hole read is strongest from side/iso.
3. Crypt destroyed broken arch = jamb + 4 voussoirs cantilevered; slate heaps are tile boxes.
4. Graveyard is at 5 992 / 6 000 tris and ruined_castle at 29 722 / 30 000 — no headroom; free tris before adding. Markers are simple bevelled prisms; stone could be darker/cooler.
5. LOD1 crypt walls = slabs + mortar bands; LOD1 markers = boxes; LOD1 ruined_castle = coarse slabs/blocks (396 tris).
6. Ruined castle courtyard centre is fairly bare; walls pale cream-grey like the rest of the pair; ragged tops/breaches are the strongest read from 60 m.

## Do not break
Colliders/door clearance (crypt intact+damaged corridor x −0.75..0.75 at z 2.8 is checked by validator), pivots/grounding, `validate_faith.mjs` thresholds, `gltfpack -noq -kn -km -si 1.0`, one vcol material roughness 0.8 metallic 0. `lib_faith.mjs` was not modified in Wave 2.
