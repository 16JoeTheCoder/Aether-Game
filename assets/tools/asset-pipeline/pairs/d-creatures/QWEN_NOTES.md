# QWEN_NOTES — d-creatures (Qwen 4 Max visual pass, 2026-12-28)

Companion to `log.md` (rounds/findings) and `../../gate/decision.md` §5 edit rules. Renders are
native-material (NO `--vcol`): the emissive crystal accent is the pair's documented look.

## Stage continuity audit (s1 → s2 → s3 = same individual)

Same source body, same scale S, same skeleton/weights/clips in all three stages; only the mutation
growth escalates (3→5→7 dorsal scutes, shoulder cluster 3→5→7 shards + rump 0→2→3 + head crown
0→1→3, rib plates 0→2→4, tail scutes 1→2→3, spurs 0→2→4(+hocks), scars 1→2→3). Numeric proof
(lod0 tris / lod1 / footprint w×h×d m, bind min-y):

| species | s1 | s2 | s3 |
| :--- | :--- | :--- | :--- |
| bull | 3348 / 2478 / 1.01×1.95×3.25 | 3866 / 2588 / 1.12×2.03×3.27 | 4400 / 2698 / 1.18×2.25×3.28 |
| stag | 4600 / 3730 / 0.95×2.64×2.58 | 5118 / 3840 / 0.95×2.64×2.58 | 5600 / 3950 / 1.00×2.64×2.60 |
| fox | 2874 / 1906 / 0.42×1.05×2.31 | 3416 / 2016 / 0.44×1.05×2.31 | 3974 / 2126 / 0.50×1.13×2.31 |
| husky | 2946 / 1978 / 0.45×1.45×1.77 | 3488 / 2088 / 0.55×1.46×1.77 | 4046 / 2198 / 0.64×1.49×1.77 |

Depth constant per species (body length unchanged), width/height grow only with the growths;
min-y identical across stages (same feet). LOD1 keeps body + emissive crystals + stag antlers, so
the mutation signature survives the 38 m switch; scutes/caps/spurs drop (wolf precedent).

## Mutation story (for runtime VFX / progression)

- Growth anchors are body-surface derived (`topYIn`/`boxOf` per bone), so pieces sit flush at rest
  AND at clip extremes (howl neck extension, knockdown collapse, charge thrust verified in strips):
  scutes on the spine ridge, hackles crown→shoulders (canines), shoulder cluster on Torso3's left
  crest, rump cluster on Back, crown on the skull between ears/antler bases.
- Crystal colour = species aether identity: bull ember-orange, stag teal, fox violet, husky ice-blue;
  emissive trimmed in round 3 so the studio key doesn't bleach the tips to white.
- Stump caps: graded wound (clotted centre → gore → torn rim), ≈4 cm discs nudged into the body mass
  above each cut socket (cap v3) so they stay hidden inside the intact body yet cover the collapse
  speck; on the throwable limb the cap rides at the stump top. Root cause of the original floating
  caps: `CAPS.at` mixed scaled joint anchors with pre-scale offsets and was scaled again on emit
  (double-scale, worst on bull S=0.403); anchors now pre-scale. Dismember stretch threads from
  partially-blended limb verts (bull chain_max 0.37–0.50 m) are LBS-inherent (weights frozen) —
  caps mask the socket speck; runtime should spawn the static limb immediately on cut.
- Stag antlers: pack `Stag_Horns` rigid node welded to Head at 70% scale (full rack exceeds the
  3.2 m size envelope); graded horn colour, travels with the head limb, survives LOD1.

## Palette hexes (final)

- bull fur #2b1d16/#4c3324/#7d5b40/#a98d70, accent #6b2c1c; crystal #3a1408/#7a2c0c/#a84410/#c85a18,
  emissive [0.4,0.06,0.02]; bone #463c34/#6e604d/#b5a386/#ddcfb2.
- stag fur #2f2219/#573e2c/#8f7152/#c4ad8b, accent #6e4a2a; crystal #0c342e/#1b8672/#3fbfa4/#63dcc0,
  emissive [0.08,0.44,0.36].
- fox fur #3a1f14/#9c461b/#db883c/#efdcc0, accent #c85a1e; crystal #221a4a/#3a2c86/#4636a0/#5b49b8,
  emissive [0.12,0.08,0.45].
- husky fur #262b31/#565e67/#b4bcc3/#e4e5e4, accent #3a424c; crystal #0f3348/#16608a/#1c78a2/#2a90c0,
  emissive [0.04,0.18,0.42].
- gore #8a2228 / #4a1114 / rim #a8423a (all species).

## Still weak (handed on)

- Dismember stretch threads (weights frozen by contract) — see above.
- Bull coat stays fairly uniform at distance despite the 3-tone grade (pack mesh is faceted and
  the dark umber palette compresses under the studio key); silhouette + crystals carry it.
