# MODELS — Characters, Mobs & Starter Bodies (GLB/glTF, 65-joint compatible)

All files below are `glTF/GLB` with embedded textures and are the **candidate rigs for mobs, heralds, boss body, mortal body and cosmetics**. Paths are relative to `SRC`. Contact-sheet tiles: see `../asset_previews/sheets/index.tsv` (label prefix `char:`, `hair:`, `outfit:`, `part:`).

| File | Joints | Anims | Textures | Size | Source path |
| :--- | ---: | ---: | ---: | ---: | :--- |
| Imp | 55 | 0 | 4 | 9192.3 KB | `3D Models/Bestiary - Dungeon Monsters Kit/Exports/GLB (Godot-Unreal)/Imp.glb` |
| Puglin | 55 | 0 | 4 | 7667.8 KB | `3D Models/Bestiary - Dungeon Monsters Kit/Exports/GLB (Godot-Unreal)/Puglin.glb` |
| Elf_Female | 65 | 0 | 8 | 11207.8 KB | `3D Models/Characters - Fantasy Races Kit/Exports/GLB (Godot-Unreal)/Elf_Female.glb` |
| Elf_Male | 65 | 0 | 8 | 10161.9 KB | `3D Models/Characters - Fantasy Races Kit/Exports/GLB (Godot-Unreal)/Elf_Male.glb` |
| Orc_Female | 65 | 0 | 7 | 11720.4 KB | `3D Models/Characters - Fantasy Races Kit/Exports/GLB (Godot-Unreal)/Orc_Female.glb` |
| Orc_Male | 65 | 0 | 7 | 10971.2 KB | `3D Models/Characters - Fantasy Races Kit/Exports/GLB (Godot-Unreal)/Orc_Male.glb` |
| UAL1_Standard | 65 | 43 | 0 | 7439.9 KB | `Character Animations + Rig/Universal Animation Library/Unreal-Godot/UAL1_Standard.glb` |
| UAL1_Standard_RM | 65 | 43 | 0 | 7441.9 KB | `Character Animations + Rig/Universal Animation Library/Unreal-Godot/UAL1_Standard_RM.glb` |
| UAL2_Standard | 65 | 43 | 0 | 7901.8 KB | `Character Animations + Rig/Universal Animation Library 2/Unreal-Godot/UAL2_Standard.glb` |
| UAL2_Standard_RM | 65 | 43 | 0 | 7906.2 KB | `Character Animations + Rig/Universal Animation Library 2/Unreal-Godot/UAL2_Standard_RM.glb` |
| Mannequin_F | 65 | 0 | 0 | 1409.0 KB | `Character Animations + Rig/Universal Animation Library 2/Female Mannequin/Unreal-Godot/Mannequin_F.glb` |
| Superhero_Male_FullBody | 65 | 0 | 7 | 30.3 KB | `3D Models/Universal Base Characters/Base Characters/Godot - UE/Superhero_Male_FullBody.gltf` |
| Superhero_Female_FullBody | 65 | 0 | 7 | 30.9 KB | `3D Models/Universal Base Characters/Base Characters/Godot - UE/Superhero_Female_FullBody.gltf` |

- `*_RM` variants bake root motion; use the non-RM `UAL*_Standard.glb` for in-place playback. `UAL*_Standard.glb` contain the 65-joint rig **and** 43 clips each (see `ANIMATIONS.md`).
- `Superhero_Male_FullBody.gltf` / `Superhero_Female_FullBody.gltf` are un-rigged-to-clip 65-joint bodies with 7 embedded textures — ideal mortal/"normal guy" body and armor base reference. They live beside external `T_*.png` textures; copy the whole `Godot - UE` folder in slice A.
- All 65-joint files share the exact joint names of `UAL1_Standard.glb` (see `../ASSET_AUDIT.md` §2). `Imp.glb`/`Puglin.glb` are a 55-joint rig (no pinky / ball_leaf joints) with **no animation clips** — animate procedurally or drive via node transforms.

## Modular Character Outfits — Fantasy (current `Exports/glTF (Godot-Unreal)`, skip `Legacy/`)

**Full outfits (4)** — their own `.bin`/textures live in sibling folders; check URIs before copying:
| Asset | Size | Joints / anims / textures | Source path (relative to `SRC`) |
| :--- | ---: | :--- | :--- |
| Female_Peasant | 31.5 KB | 65j, 3 tex, 4 mesh, 70 nodes | `3D Models/Modular Character Outfits - Fantasy/Exports/glTF (Godot-Unreal)/Outfits/Female_Peasant.gltf` |
| Female_Ranger | 46.3 KB | 65j, 3 tex, 9 mesh, 75 nodes | `3D Models/Modular Character Outfits - Fantasy/Exports/glTF (Godot-Unreal)/Outfits/Female_Ranger.gltf` |
| Male_Peasant | 33.5 KB | 65j, 3 tex, 4 mesh, 70 nodes | `3D Models/Modular Character Outfits - Fantasy/Exports/glTF (Godot-Unreal)/Outfits/Male_Peasant.gltf` |
| Male_Ranger | 45.3 KB | 65j, 3 tex, 9 mesh, 75 nodes | `3D Models/Modular Character Outfits - Fantasy/Exports/glTF (Godot-Unreal)/Outfits/Male_Ranger.gltf` |

**Modular parts (29)** — mix-and-match raider gear (look at sheet labels `part:`):
| Asset | Size | Joints / anims / textures | Source path (relative to `SRC`) |
| :--- | ---: | :--- | :--- |
| Female_Peasant_Arms | 23.8 KB | 65j, 3 tex, 1 mesh, 67 nodes | `3D Models/Modular Character Outfits - Fantasy/Exports/glTF (Godot-Unreal)/Modular Parts/Female_Peasant_Arms.gltf` |
| Female_Peasant_Body | 24.1 KB | 65j, 3 tex, 1 mesh, 67 nodes | `3D Models/Modular Character Outfits - Fantasy/Exports/glTF (Godot-Unreal)/Modular Parts/Female_Peasant_Body.gltf` |
| Female_Peasant_Feet | 24.2 KB | 65j, 3 tex, 1 mesh, 67 nodes | `3D Models/Modular Character Outfits - Fantasy/Exports/glTF (Godot-Unreal)/Modular Parts/Female_Peasant_Feet.gltf` |
| Female_Peasant_Legs | 23.6 KB | 65j, 3 tex, 1 mesh, 67 nodes | `3D Models/Modular Character Outfits - Fantasy/Exports/glTF (Godot-Unreal)/Modular Parts/Female_Peasant_Legs.gltf` |
| Female_Ranger_Acc_Pauldrons | 24.5 KB | 65j, 3 tex, 1 mesh, 67 nodes | `3D Models/Modular Character Outfits - Fantasy/Exports/glTF (Godot-Unreal)/Modular Parts/Female_Ranger_Acc_Pauldrons.gltf` |
| Female_Ranger_Arms | 23.6 KB | 65j, 3 tex, 1 mesh, 67 nodes | `3D Models/Modular Character Outfits - Fantasy/Exports/glTF (Godot-Unreal)/Modular Parts/Female_Ranger_Arms.gltf` |
| Female_Ranger_Arms_Bracer | 24.3 KB | 65j, 3 tex, 1 mesh, 67 nodes | `3D Models/Modular Character Outfits - Fantasy/Exports/glTF (Godot-Unreal)/Modular Parts/Female_Ranger_Arms_Bracer.gltf` |
| Female_Ranger_Body | 24.3 KB | 65j, 3 tex, 1 mesh, 67 nodes | `3D Models/Modular Character Outfits - Fantasy/Exports/glTF (Godot-Unreal)/Modular Parts/Female_Ranger_Body.gltf` |
| Female_Ranger_Body_Belts | 24.5 KB | 65j, 3 tex, 1 mesh, 67 nodes | `3D Models/Modular Character Outfits - Fantasy/Exports/glTF (Godot-Unreal)/Modular Parts/Female_Ranger_Body_Belts.gltf` |
| Female_Ranger_Feet_Boots | 24.3 KB | 65j, 3 tex, 1 mesh, 67 nodes | `3D Models/Modular Character Outfits - Fantasy/Exports/glTF (Godot-Unreal)/Modular Parts/Female_Ranger_Feet_Boots.gltf` |
| Female_Ranger_Feet_Kneepads | 24.3 KB | 65j, 3 tex, 1 mesh, 67 nodes | `3D Models/Modular Character Outfits - Fantasy/Exports/glTF (Godot-Unreal)/Modular Parts/Female_Ranger_Feet_Kneepads.gltf` |
| Female_Ranger_Head_Hood | 23.6 KB | 65j, 3 tex, 1 mesh, 67 nodes | `3D Models/Modular Character Outfits - Fantasy/Exports/glTF (Godot-Unreal)/Modular Parts/Female_Ranger_Head_Hood.gltf` |
| Female_Ranger_Legs | 24.2 KB | 65j, 3 tex, 1 mesh, 67 nodes | `3D Models/Modular Character Outfits - Fantasy/Exports/glTF (Godot-Unreal)/Modular Parts/Female_Ranger_Legs.gltf` |
| Male_Peasant_Arms | 25.3 KB | 65j, 3 tex, 1 mesh, 67 nodes | `3D Models/Modular Character Outfits - Fantasy/Exports/glTF (Godot-Unreal)/Modular Parts/Male_Peasant_Arms.gltf` |
| Male_Peasant_Body | 25.1 KB | 65j, 3 tex, 1 mesh, 67 nodes | `3D Models/Modular Character Outfits - Fantasy/Exports/glTF (Godot-Unreal)/Modular Parts/Male_Peasant_Body.gltf` |
| Male_Peasant_Feet | 25.4 KB | 65j, 3 tex, 1 mesh, 67 nodes | `3D Models/Modular Character Outfits - Fantasy/Exports/glTF (Godot-Unreal)/Modular Parts/Male_Peasant_Feet.gltf` |
| Male_Peasant_Legs | 25.1 KB | 65j, 3 tex, 1 mesh, 67 nodes | `3D Models/Modular Character Outfits - Fantasy/Exports/glTF (Godot-Unreal)/Modular Parts/Male_Peasant_Legs.gltf` |
| Male_Ranger_Acc_Pauldron | 24.7 KB | 65j, 3 tex, 1 mesh, 67 nodes | `3D Models/Modular Character Outfits - Fantasy/Exports/glTF (Godot-Unreal)/Modular Parts/Male_Ranger_Acc_Pauldron.gltf` |
| Male_Ranger_Arms | 25.3 KB | 65j, 3 tex, 1 mesh, 67 nodes | `3D Models/Modular Character Outfits - Fantasy/Exports/glTF (Godot-Unreal)/Modular Parts/Male_Ranger_Arms.gltf` |
| Male_Ranger_Arms_Bracer | 25.3 KB | 65j, 3 tex, 1 mesh, 67 nodes | `3D Models/Modular Character Outfits - Fantasy/Exports/glTF (Godot-Unreal)/Modular Parts/Male_Ranger_Arms_Bracer.gltf` |
| Male_Ranger_Body | 25.1 KB | 65j, 3 tex, 1 mesh, 67 nodes | `3D Models/Modular Character Outfits - Fantasy/Exports/glTF (Godot-Unreal)/Modular Parts/Male_Ranger_Body.gltf` |
| Male_Ranger_Body_Belts | 24.7 KB | 65j, 3 tex, 1 mesh, 67 nodes | `3D Models/Modular Character Outfits - Fantasy/Exports/glTF (Godot-Unreal)/Modular Parts/Male_Ranger_Body_Belts.gltf` |
| Male_Ranger_Feet_Boots | 25.3 KB | 65j, 3 tex, 1 mesh, 67 nodes | `3D Models/Modular Character Outfits - Fantasy/Exports/glTF (Godot-Unreal)/Modular Parts/Male_Ranger_Feet_Boots.gltf` |
| Male_Ranger_Feet_KneePads | 25.1 KB | 65j, 3 tex, 1 mesh, 67 nodes | `3D Models/Modular Character Outfits - Fantasy/Exports/glTF (Godot-Unreal)/Modular Parts/Male_Ranger_Feet_KneePads.gltf` |
| Male_Ranger_Head_Hood | 24.4 KB | 65j, 3 tex, 1 mesh, 67 nodes | `3D Models/Modular Character Outfits - Fantasy/Exports/glTF (Godot-Unreal)/Modular Parts/Male_Ranger_Head_Hood.gltf` |
| Male_Ranger_Legs | 25.1 KB | 65j, 3 tex, 1 mesh, 67 nodes | `3D Models/Modular Character Outfits - Fantasy/Exports/glTF (Godot-Unreal)/Modular Parts/Male_Ranger_Legs.gltf` |

Legacy duplicates exist under `3D Models/Modular Character Outfits - Fantasy/Legacy/` (73 files) — ignore.

## Universal Base Characters — Hairstyles (`Hairstyles/Origin at 0/glTF (Godot)`)

| Asset | Size | Joints / anims / textures | Source path (relative to `SRC`) |
| :--- | ---: | :--- | :--- |
| Eyebrows_Female | 2.8 KB | 2 tex, 1 mesh, 1 nodes | `3D Models/Universal Base Characters/Hairstyles/Origin at 0/glTF (Godot)/Eyebrows_Female.gltf` |
| Eyebrows_Regular | 2.0 KB | 2 tex, 1 mesh, 1 nodes | `3D Models/Universal Base Characters/Hairstyles/Origin at 0/glTF (Godot)/Eyebrows_Regular.gltf` |
| Hair_Beard | 2.0 KB | 2 tex, 1 mesh, 1 nodes | `3D Models/Universal Base Characters/Hairstyles/Origin at 0/glTF (Godot)/Hair_Beard.gltf` |
| Hair_Buns | 2.2 KB | 2 tex, 1 mesh, 1 nodes | `3D Models/Universal Base Characters/Hairstyles/Origin at 0/glTF (Godot)/Hair_Buns.gltf` |
| Hair_Buzzed | 2.0 KB | 2 tex, 1 mesh, 1 nodes | `3D Models/Universal Base Characters/Hairstyles/Origin at 0/glTF (Godot)/Hair_Buzzed.gltf` |
| Hair_BuzzedFemale | 2.1 KB | 2 tex, 1 mesh, 1 nodes | `3D Models/Universal Base Characters/Hairstyles/Origin at 0/glTF (Godot)/Hair_BuzzedFemale.gltf` |
| Hair_Long | 2.0 KB | 2 tex, 1 mesh, 1 nodes | `3D Models/Universal Base Characters/Hairstyles/Origin at 0/glTF (Godot)/Hair_Long.gltf` |
| Hair_SimpleParted | 2.0 KB | 2 tex, 1 mesh, 1 nodes | `3D Models/Universal Base Characters/Hairstyles/Origin at 0/glTF (Godot)/Hair_SimpleParted.gltf` |

A `Rigged to Head Bone/glTF (Godot -Unreal)/` variant of each exists for attaching hair to the 65-joint `Head` bone.

## Character texture variations (not embedded in GLBs)

- `3D Models/Bestiary - Dungeon Monsters Kit/Textures/T_Imp_BaseColor_1.png` (1300.6 KB)
- `3D Models/Bestiary - Dungeon Monsters Kit/Textures/T_Imp_BaseColor_2.png` (1371.0 KB)
- `3D Models/Bestiary - Dungeon Monsters Kit/Textures/T_Imp_BaseColor_3.png` (1239.8 KB)
- `3D Models/Bestiary - Dungeon Monsters Kit/Textures/T_Imp_Emissive.png` (13.5 KB)
- `3D Models/Bestiary - Dungeon Monsters Kit/Textures/T_Imp_Normal.png` (4167.3 KB)
- `3D Models/Bestiary - Dungeon Monsters Kit/Textures/T_Imp_ORM.png` (2664.9 KB)
- `3D Models/Bestiary - Dungeon Monsters Kit/Textures/T_Puglin_BaseColor_1.png` (1032.7 KB)
- `3D Models/Bestiary - Dungeon Monsters Kit/Textures/T_Puglin_BaseColor_2.png` (1055.5 KB)
- `3D Models/Bestiary - Dungeon Monsters Kit/Textures/T_Puglin_BaseColor_3.png` (1301.5 KB)
- `3D Models/Bestiary - Dungeon Monsters Kit/Textures/T_Puglin_Emissive.png` (19.4 KB)
- `3D Models/Bestiary - Dungeon Monsters Kit/Textures/T_Puglin_Normal.png` (3637.1 KB)
- `3D Models/Bestiary - Dungeon Monsters Kit/Textures/T_Puglin_ORM.png` (2631.0 KB)
- `3D Models/Bestiary - Dungeon Monsters Kit/Textures/Unreal Normals/T_Imp_Normal_Unreal.png` (4165.9 KB)
- `3D Models/Bestiary - Dungeon Monsters Kit/Textures/Unreal Normals/T_Puglin_Normal_Unreal.png` (3637.3 KB)
- `3D Models/Characters - Fantasy Races Kit/Textures/Variations/T_Elf_Female_BaseColor_2.png` (731.1 KB)
- `3D Models/Characters - Fantasy Races Kit/Textures/Variations/T_Elf_Female_BaseColor_3.png` (590.6 KB)
- `3D Models/Characters - Fantasy Races Kit/Textures/Variations/T_Elf_Male_BaseColor_2.png` (764.1 KB)
- `3D Models/Characters - Fantasy Races Kit/Textures/Variations/T_Elf_Male_BaseColor_3.png` (638.3 KB)
- `3D Models/Characters - Fantasy Races Kit/Textures/Variations/T_FantasyHair_BaseColor_2.png` (731.9 KB)
- `3D Models/Characters - Fantasy Races Kit/Textures/Variations/T_FantasyHair_BaseColor_3.png` (1004.8 KB)
- `3D Models/Characters - Fantasy Races Kit/Textures/Variations/T_Orc_Female_BaseColor_2.png` (480.7 KB)
- `3D Models/Characters - Fantasy Races Kit/Textures/Variations/T_Orc_Female_BaseColor_3.png` (576.0 KB)
- `3D Models/Characters - Fantasy Races Kit/Textures/Variations/T_Orc_Male_BaseColor_2.png` (590.7 KB)
- `3D Models/Characters - Fantasy Races Kit/Textures/Variations/T_Orc_Male_BaseColor_3.png` (713.3 KB)
