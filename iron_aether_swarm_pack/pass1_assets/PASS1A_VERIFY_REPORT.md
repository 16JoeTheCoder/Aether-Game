# PASS1A Verify Report (Testing Agent)

Status: PARTIAL. Part 1 = ledger batches 0, 5, 6 only. Batches 2-3 (verify-kit-extras), the GLB/PNG/import/parse/catalog gates and `asset-ledger.mjs verify` are NOT run yet; the lead will message when their inputs exist.

## Ledger burn-down (real `status` output)

| Step | UNTOUCHED | Notes |
| :--- | ---: | :--- |
| Start | 9,393 | |
| After batch 0/5/6 flips | 1,522 | 30 (b0) + 5 (b5) + 1,487 (b1-b4, untouched by design) |

Final `status`: `done=7871 UNTOUCHED=1522`; `COMPATIBLE_OPTIONAL=345 RETIRED=7479 REFERENCE=47 SYNCED=0`. Per batch: b0 30/1495, b1 411/411, b2 469/469, b3 208/208, b4 399/399, b5 5/1989, b6 0/4422.

## Method

- Selectors were checked before each flip with a read-only script over `asset_ledger.json`: the regex must match exactly the intended group's UNTOUCHED files across the whole ledger, cumulatively in order. Mismatches found at first (folder-level selectors also caught batch 1-3 glTF, batch 0 junk, and batch 0 docs) were fixed with sub-folder/extension selectors. `--batch` was never passed to `set`.
- Each `set` was run with `--dry-run` first; the dry-run count had to equal the expected group size before the real call. All counts matched.

## Batch 0 (Z-junk 1,423; Z-docs 72)

- Z-junk -> RETIRED "source-pack editor cache / VCS noise": 1,423 files. All 1,423 have junk extensions only (`.import` 805, `.unwrap_cache` 531, `.uid` 59, `.bak`, `.depren`, `.editorconfig`, `.gitattributes`, `.gitignore`, `.godot`, `.failed_import`). 25 evenly spaced samples checked (spanning Holiday Weapons, Starter, Wheelchair, VFX), plus 7 random ones.
- Z-docs -> REFERENCE: 37 files (txt 22, pdf 9, jpg 2, Importing_Godot.png, Godot_Setup.png, plus the 2 Importing_UnrealUnity.png, 2 Preview.png and 1 VFX preview.png flipped in the follow-up pass, and b5 docs below). Reason: license, readme, preview or import-guide documentation.
- HELD UNTOUCHED (30): 19 PNG textures under `Textures/` folders (e.g. `HumanAnimations_ColorPalette.png`, `Human_Spell_*.png`), 6 Unity `.meta` files in QuadBike, 5 `.ini` (4 SIDEKICK `Config/Default*.ini`, `desktop.ini`). The proposed "docs" disposition is wrong for these; they need a lead decision (e.g. a texture/config-specific RETIRED reason, or sync if a synced GLB needs them).

## Batch 5 (1,989)

- F-audio-bank 345 WAV -> COMPATIBLE_OPTIONAL. Scratch parser `_p1a_tmp/wavparse.mjs` checked ALL 345: RIFF/WAVE header, `fmt ` and non-empty `data` chunks present, audio format PCM/float, 1-2 channels, 44.1 kHz, data chunk within file bounds. Result: 345 passed, 0 failed, 75.4 MB, 456.2 s of audio. The 55 batch-1 WAVs in the same folder were excluded by name.
- D-fi-anims FBX/blend (1,046) -> RETIRED "rig mismatch / FBX-only". About 10 random FBX samples confirmed (Human/Dwarf animation clips, weapons, props).
- F-rokoko FBX (582) -> RETIRED "rig mismatch / size". 8 random samples confirmed.
- D-ual-extras FBX/blend (6) -> RETIRED "redundant format".
- Docs -> REFERENCE (5): `Rokoko .../READ_ME_FIRST_.txt`, `Universal Animation Library(/2)/Unity_Setup.png` and `Unreal_Setup.png` (4).
- HELD UNTOUCHED (5): `Human_Spell_*_Texture.tga` under D-fi-anims `Textures/Spells/`. Texture files, not FBX, so the "FBX-only" reason does not fit. Lead decision needed.
- Optional FBX import test: skipped per brief.

## Batch 6 (4,422) -> RETIRED, all 4,422 flipped

Grouped by folder with each group's own reason (all sample-checked; 30 random samples from b6 spanning most folders):

| Group | Count | Reason |
| :--- | ---: | :--- |
| SIDEKICK Starter Unreal (.uasset/.umap/.uproject) | 914 | .uasset only (Unreal) - Godot cannot import |
| POLYGON Holiday Weapons (Godot) | 1,348 | holiday-themed weapon pack with its own Godot project + broken import; not needed |
| POLYGON Generic SourceFiles v3 | 584 | Synty greybox, FBX-only; redundant with the Quaternius kits |
| Medieval Village MegaKit (FBX/OBJ) | 528 | redundant format |
| Fantasy Props MegaKit (Exports FBX/OBJ) | 295 | redundant format |
| Stylized Nature MegaKit (FBX/OBJ) | 272 | redundant format |
| POLYGON Starter (Godot) | 189 | self-contained Godot demo project; not cherry-pickable |
| POLYGON Wheelchair (Godot) | 84 | unrelated FBX source pack; not needed |
| POLYGON Pride Weapons (Godot) | 47 | themed weapon pack; not needed |
| Modular Outfits Legacy (FBX/glTF) | 72 | legacy duplicate |
| Modular Outfits FBX (Unity, non-legacy) | 30 | redundant format |
| Universal Base Characters (FBX) | 26 | redundant format |
| POLYGON QuadBike SourceFiles v2 | 11 | unrelated FBX source pack; not needed |
| Fantasy Races Kit (FBX 4, Unreal normals 6) | 10 | redundant format / unused variant |
| Bestiary Kit (FBX 2, Unreal normals 2) | 4 | redundant format / unused variant |
| POLYGON BowAndCrossbow SourceFiles v3 | 8 | unrelated FBX source pack; not needed |

Note: the Modular Outfits Legacy glTF files and the Fantasy Races/Bestiary Unreal normal maps are valid assets that were retired as "legacy duplicate" / "unused variant" per the ledger proposal. Their synced counterparts are in batch 1 and 2. Not a contradiction, but recorded for the lead.

## Open items (for the lead)

1. Held UNTOUCHED: 30 in b0 (textures/meta/ini) and 5 in b5 (TGA textures). Need a disposition decision; I did not change them.
2. Batches 2-3 (verify-kit-extras.mjs closure sweep) and the rest of verification are not run yet.
3. `ROOT\PLAN.md` does not exist yet. The Testing Agent Report section has NOT been appended. Lead should create PLAN.md or tell me where to append.
4. Batches 1-4 were not touched by this pass. The Combat and Gore / Musical Effects WAVs in batch 1 were excluded from the audio flip by name.

## Scratch files

`ASSETS\tools\asset-pipeline\_p1a_tmp\` contains: `groups.mjs`, `samp.mjs`, `ext.mjs`, `list.mjs`, `list2.mjs`, `pref.mjs`, `b6reason.mjs`, `rnd.mjs`, `dirs.mjs`, `wavparse.mjs` (+ `wav_fails.json`, empty), `plan.mjs`, `plan2.mjs`, `ops.json`, `apply.mjs`, `docs2.mjs`.
