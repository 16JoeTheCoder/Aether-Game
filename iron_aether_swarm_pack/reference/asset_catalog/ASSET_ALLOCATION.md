# ASSET_ALLOCATION — what to use for every part of Iron Aether Swarm (audited, visually verified)

Every pick below was verified on disk **and** in the rendered contact sheets (`../asset_previews/sheets/sheet_01..09.png`, tile number shown as `S#:idx`, lookup table `../asset_previews/sheets/TILE_INDEX.md`). Source paths are relative to `SRC` (`assets\fresh untouched assets`, read-only).

**Machine-readable version — use this one when building:** `catalog_recommended.json` in this folder: a `sync[]` copy manifest (411 files, ~232 MB, 0 unresolved references) + the ready `catalog` block for `aether/data/asset_catalog.json`. Everything below is the human explanation of that file.

| Where to look | For what |
| :--- | :--- |
| `README.md` (this folder) | navigation hub — start here |
| `ASSET_ALLOCATION.md` (this file) | game part → exact assets + visual notes |
| `catalog_recommended.json` | copy manifest (`sync`) + catalog keys → `res://` paths |
| `INVENTORY.md` / `MODELS_*.md` / `ANIMATIONS.md` / `TEXTURES.md` / `LICENSES.md` | full catalogs of every pack (incl. what is NOT picked and why) |
| `../AUDIO_ALLOCATION.md` | 400 WAVs: every file, tag→file map, 55-file copy list, synth list |
| `../VFX_ALLOCATION.md` | 15 VFX folders: scenes, reference roots, game-effect map, drop-in advice |
| `../ASSET_AUDIT.md` | audit summary (rig facts, gotchas) |

---

## 1. Copy plan (slice A executes `catalog_recommended.json → sync[]`)

| Category | Dest under `aether/` | Files | Size | What |
| :--- | :--- | ---: | ---: | :--- |
| mobs | `assets/packs/mobs/` | 6 | 59.5 MB | `imp.glb`, `puglin.glb`, `elf_female.glb`, `elf_male.glb`, `orc_female.glb`, `orc_male.glb` (textures embedded, as-is) |
| anims | `assets/packs/anims/` | 2 | 15.0 MB | `ual1_standard.glb`, `ual2_standard.glb` (65-joint rig + 43 clips each) |
| hero_base | `assets/packs/hero_base/` | 9 | 14.2 MB | `Superhero_Male_FullBody.gltf` + `.bin` + textures + **2 rename fix-ups** (see §8) |
| nature | `assets/packs/nature/` | 101 | 42.9 MB | 43 glTF (flat .gltf+.bin+textures in the same folder) |
| props | `assets/packs/props/` | 109 | 39.5 MB | 48 glTF (flat) |
| village | `assets/packs/village/` | 129 | 51.1 MB | 54 glTF (flat) |
| audio | `assets/packs/audio/` | 55 | 9.8 MB | WAVs renamed to game tags (see `AUDIO_ALLOCATION.md` §5) |
| **total** | | **411** | **232 MB** | within hard budget 320 files / 260 MB |

Custom GLBs (`aether/assets/models/iron_man_lod0.glb`, `jarvis_companion_lod0.glb`) are **not** in `sync` — slice A builds them itself (A10/A11).

---

## 2. Hero (Iron Man) & JARVIS

| Part | Asset | Tile | Notes |
| :--- | :--- | :--- | :--- |
| Hero mesh | **custom** `models/iron_man/iron_man_lod0.glb` (slice A) | — | 65-joint UAL skeleton, vcol, 14 clips, 9 sockets, 3 Mark sub-meshes |
| Proportions / base reference | `Universal Base Characters/…/Superhero_Male_FullBody.gltf` → `packs/hero_base/` | S1:9 | athletic male, blue shorts, 65 joints, 7 embedded textures; useful as mortal/"normal guy" look and body reference |
| Alternative female base | `Superhero_Female_FullBody.gltf` (not synced; copy if wanted) | S1:10 | 65 joints |
| Rig + clips | `packs/anims/ual1_standard.glb`, `ual2_standard.glb` | S1:6, S1:7 | 43 + 43 CC0 clips; 14-clip mapping in `../ASSET_AUDIT.md` §2 |
| Hair / face add-ons (optional) | `Hair_Beard` (S1:13), `Hair_Buns` (S1:14), `Hair_Buzzed` (S1:15), `Hair_BuzzedFemale` (S1:16), `Hair_Long` (S1:17), `Hair_SimpleParted` (S1:18), `Eyebrows_*` (S1:11–12) | — | **platinum-white albedo** (real asset look) — tint in shader if a darker mortal is wanted; not synced by default |
| Raider outfits (optional) | `Male_Ranger` (S1:22), `Female_Ranger` (S1:20), `Male_Peasant` (S1:21), `Female_Peasant` (S1:19) + 26 parts S1:23–S2:48 | — | not synced by default (~30 MB + textures). Mix-and-match gear for future heroes/NPCs |
| JARVIS | **custom** `models/jarvis_companion/jarvis_companion_lod0.glb` (slice A) | — | non-humanoid hover-chassis, 8 sockets, 6 clips |
| Armor look | `hero_armor.gdshader` (slice E) | — | 5 lobby palettes, damage wear, blood splatter |

The sheets confirm there is **no** sci-fi/robot/mech model in the downloads — Iron Man and JARVIS must be the custom slice-A GLBs (as planned).

---

## 3. Mobs, gimmicks, heralds, boss (all 65-joint except Imp/Puglin = 55-joint, no clips)

Visual read of the renders (sheet 1, row 1):
- **Imp** (S1:0, `imp.glb`) — small **red-brown horned goblin/imp**, hunched, grinning. 55-joint rig, textured, **no animation clips** → animate procedurally.
- **Puglin** (S1:1, `puglin.glb`) — big **bloated green toad-beast** with yellow eyes, wide mouth, tiny arms. 55-joint, no clips.
- **Elf_Female** (S1:2) / **Elf_Male** (S1:3) — slim, light-skinned humanoids in light underclothes; 65 joints, UAL clips work directly.
- **Orc_Female** (S1:4) / **Orc_Male** (S1:5) — green-skinned muscular humanoids; 65 joints, UAL clips work directly.
- **UAL1/UAL2 mannequins** (S1:6, S1:7) — yellow articulated robot look; `Mannequin_F` (S1:8) pink/purple.

| Game role | Biome / trigger | Base asset | Tile | Scale | Animation / dressing |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Wilds swarmer | SUNLIT_WILDS | `imp.glb` | S1:0 | 1.5–2.0x | procedural hop/lunge; green-warm rim |
| Wilds skirmisher | SUNLIT_WILDS | `elf_female.glb`, `elf_male.glb` | S1:2, S1:3 | 1.5–2.0x | UAL `Walk_Loop`/`Sprint_Loop`/`Sword_Attack` |
| Basalt raider | BASALT_CANYONS | `orc_male.glb`, `orc_female.glb` | S1:5, S1:4 | 2.0–2.5x | UAL `Sprint_Loop`/`Punch_Cross`/`Hit_Knockback` |
| Basalt brute | BASALT_CANYONS | `puglin.glb` | S1:1 | 2.0–2.5x | procedural lunge/slam |
| Crystal elite | CRYSTAL_HIGHLANDS | `elf_male.glb`, `elf_female.glb` | S1:3, S1:2 | 2.5–3.0x | UAL `Idle_Shield_Loop`, `Spell_Simple_Shoot` |
| Crystal heavy | CRYSTAL_HIGHLANDS | `orc_female.glb` | S1:4 | 2.5–3.0x | UAL |
| Ash Rift heavy | ASH_RIFT | `puglin.glb`, `orc_male.glb` | S1:1, S1:5 | 3.0–3.5x | mixed |
| Ash Rift swarm | ASH_RIFT | `imp.glb` | S1:0 | 3.0–3.5x | crimson rim |
| **BILE_TICK** gimmick | SUNLIT_WILDS | `imp.glb` at ~0.9–1.1x + procedural glowing belly sphere | S1:0 | ~1x | inflates, chain-detonates; puntable ragdoll |
| **HOOK_HARPY** gimmick | BASALT_CANYONS | `elf_female.glb` (or `imp.glb`) + procedural wings + harpoon | S1:2 | ~2.3x | `OverhandThrow` for harpoon |
| **MIRROR_SENTINEL** gimmick | CRYSTAL_HIGHLANDS | `elf_male.glb` + procedural shield disc | S1:3 | ~2.8x | `Idle_Shield_Loop`, `Spell_Simple_Shoot` |
| **RIFT_LEECH_JUGGERNAUT** gimmick | ASH_RIFT | `puglin.glb` at 3.5x + procedural siphon ring | S1:1 | 3.5x | bloated toad = perfect leech brute |
| **SIEGE_BREACHER** gimmick | raids (wall-turtlers) | `orc_male.glb` + procedural shoulder plates | S1:5 | ~4x | UAL `Push_Loop`/`Punch_Cross` |
| **VOID_HUNTER** gimmick | boss adds | `imp.glb` dark violet tint + hover | S1:0 | ~2.5x | procedural dive |
| **Herald** (50% / 25% stability) | next biome POI | `orc_male.glb` (alt `elf_male.glb`) + crimson/gold tint + crown/fins | S1:5 | ~4x | UAL `Idle_FoldArms_Loop`/`Sword_Heavy_Combo` |
| **The Ashen Colossus** (4.5x) / **Ascended** (5.5x) | 0% stability | `orc_male.glb` as body (alt `puglin.glb` for bulk) + procedural 4 armor plates, chest core, ash/ember emissive | S1:5 | 4.5x / 5.5x | UAL `Zombie_Walk_Fwd_Loop`-style march or procedural lumber; plates as separate slab meshes |

Texture variations available (not synced; copy → `packs/mobs/tex/` if you want palette swaps): `Characters - Fantasy Races Kit/Textures/Variations/T_{Elf,Orc}_{Male,Female}_BaseColor_{2,3}.png`, `T_FantasyHair_BaseColor_{2,3}.png`.

---

## 4. World props by biome (nature kit, tiles S2:49–S3:116)

What the renders show: `CommonTree_*` = bright-green round/leafy trees; `Pine_*` = layered conifers (green, some with orange trunk); `DeadTree_*` = bare grey dead trees; `TwistedTree_*` = **red-foliage** trees (not bare — use them for the Ash Rift / crimson accents); `Rock_Medium_*` = mossy light-grey boulders; `Pebble_*`/`RockPath_*` = white cobble clusters / flat cobble patches; `Grass_Common_*` green tufts, `Grass_Wispy_*` = **dry yellow** tufts; `Petal_*` = flat purple/pink petals; `Mushroom_Common` white, `Mushroom_Laetiporus` orange bracket fungus; `Flower_3_*` pink lilies, `Flower_4_*` yellow spikes; `Fern_1`, `Plant_1(_Big)`, `Plant_7(_Big)`, `Clover_1/2`, `Bush_Common(_Flowers)`.

| Biome | Picks (all in `world_props.<BIOME>` of `catalog_recommended.json`) | Look / intent |
| :--- | :--- | :--- |
| **SUNLIT_WILDS** | CommonTree_1–5, Pine_1–3, Bush_Common, Bush_Common_Flowers, Fern_1, Plant_1_Big, Plant_7_Big, Flower_3_Group/Single, Flower_4_Group/Single, Grass_Common_Short/Tall, Clover_1, Mushroom_Common, Rock_Medium_1/2, RockPath_Round_Wide, Pebble_Round_1 | lush green mythic forest — the Nature preview art |
| **BASALT_CANYONS** | DeadTree_1–5, Rock_Medium_1/2/3 (scale 3–6x = canyon pillars/outcrops), RockPath_Square_Wide, RockPath_Square_Small_1, Pebble_Square_1, Grass_Wispy_Short/Tall | grey dead trunks + mossy boulders + dry grass; tint rocks darker basalt in C |
| **CRYSTAL_HIGHLANDS** | Pine_2/4/5, CommonTree_2/4, TwistedTree_1/2/3 (red accent), Rock_Medium_1/2, RockPath_Round_Wide, Pebble_Round_2, Grass_Common_Short | floating mesas: pines + crimson trees + boulders; **crystals are procedural** (emissive cones) — none exist in downloads |
| **ASH_RIFT** | DeadTree_1/2/3/5, TwistedTree_1/3, Mushroom_Laetiporus, Rock_Medium_3, RockPath_Square_Wide, Grass_Wispy_Tall, Pebble_Square_1 | dead + red trees, orange fungus, dry grass; ash = particles/weather (E) |

Hazards/landmarks have **no** dedicated art (thermal updraft columns, ley-streams, siphon spires, magma vents, volatile crystals, skyline beacons) → procedural emissive meshes + particles in slice C/E, optionally dressed with the village `Corner_Exterior_Brick` pillar / `Prop_Chimney` plinth.

---

## 5. POIs, compound & lobby dressing

### 5.1 POI kits (`poi.<BIOME>` in the catalog)
| POI | Formula | Picks (tile) |
| :--- | :--- | :--- |
| Ancient Ruin Arches (Sunlit) | leaning plaster walls + arch + vines + banners | `Wall_Arch` S5:353, `Wall_Plaster_Straight` S8:358, `Overhang_Plaster_Corner` S6:252, `Stairs_Exterior_SingleSide` S8:347, `Prop_Vine1` S6:285, `Prop_Vine4` S6:287, `Banner_1` S3:121 (red), `Torch_Metal` S5:203 |
| Aether Siphon Shrine | stone arch frame + plinth + banners, glowing crystal in C | `DoorFrame_Round_Brick` S5:233, `Stairs_Exterior_Platform45` S8:340, `Wall_UnevenBrick_Straight` S8:369, `Prop_Support` S6:284, `Prop_Chimney` S6:276, `Barrel` S3:125, `Crate_Wooden` S4:165, `Cage_Small` S4:148 |
| Fallen Titan / Highland sanctum (Crystal) | arch + balcony rail + tall column + long wall + vines | `Wall_Arch` S5:353, `Balcony_Cross_Straight` S5:212, `Corner_Exterior_Brick` S5:215, `Overhang_Plaster_Long` S6:254, `Floor_UnevenBrick` S5:237, `Prop_Vine2` S6:286, `Banner_2` S3:123 (blue) |
| Ash Rift gauntlet / Sunken Citadel (Ash) | stone arch, broken brick walls, cage, torches | `DoorFrame_Round_Brick` S5:233, `Wall_UnevenBrick_Straight` S8:369, `Overhang_UnevenBrick_Long` S6:270, `Prop_Vine2` S6:286, `Cage_Small` S4:148, `Torch_Metal` S5:203, `Stairs_Exterior_SingleSide` S8:347 |

Note: `DoorFrame_Round_Brick` (white stone arch), `Corner_Exterior_Brick` (tall white stone column, S5:215), `Prop_Chimney` (stone chimney/obelisk, S6:276) scale up well as monumental ruin pieces.

### 5.2 Starter Compound — "Danger Room" Armory Bay (`compound[]` in the catalog)
| Element | Picks (tile) |
| :--- | :--- |
| Shell walls / corners | `Wall_Plaster_Straight_Base` S8:359, `Wall_Plaster_Door_Round` S8:356 (bay opening), `Corner_Exterior_Wood` S5:218, `Overhang_Plaster_Corner` S6:252, `Overhang_Roof_Plaster` S6:256 |
| Floor / blast doors | `Floor_Brick` S5:235, `Door_2_Round` S5:226 and `Door_4_Round` S5:228 (double-leaf doors — scale ×2 as blast doors, or procedural slabs with these as skins) |
| Launch Ring | procedural emissive ring + `Prop_ExteriorBorder_Straight1` S6:280 as white stone inlay trim |
| Armory Pad / forge | `Workbench` S5:209, `Anvil` S3:117, `Whetstone` S5:208 (grindstone), `WeaponStand` S5:207, `Chest_Wood` S4:160, `Torch_Metal` S5:203 |
| Lobby briefing / colour coding | `Banner_1` S3:121 + `Banner_1_Cloth` S3:122 (red = hero bay), `Banner_2` S3:123 + `Banner_2_Cloth` S3:124 (blue = JARVIS), `Table_Large` S5:200, `Bench` S3:130, `Chandelier` S4:159, `CandleStick_Triple` S4:153 |
| JARVIS archive corner | `Bookcase_2` S3:136, `BookGroup_Medium_1` S3:137, `BookGroup_Small_1` S3:140, `BookStand` S3:143, `Cauldron` S4:155, `Potion_1/2/4` S4:179–181 |
| Outside dressing | `Prop_Wagon` S7:291, `Stall_Empty` S5:195, `Stall_Cart_Empty` S5:194, `Prop_Vine*` S6:285–290, `Prop_MetalFence_Simple/Ornament` S6:283/282 |

Village kit pieces are roughly 2.5–3 m modules → scale ≈0.7–0.8 for the 2 m building grid, or keep the bay at kit scale and only the built modules on the 2 m grid.

### 5.3 Building modules (8) — colliders stay primitive `BoxShape3D`; visuals are kit-bashed or procedural
| Module | Catalog visual (`building.<KEY>`) | Tile | Reality check |
| :--- | :--- | :--- | :--- |
| REINFORCED_WALL | `Wall_UnevenBrick_Straight` (village) | S8:369 | scale to 2×2 m; add steel trim if desired |
| CATWALK_FLOOR | `Floor_WoodDark` (village) | S5:238 | 2×2×~0.15 m plank slab; add procedural underside beams |
| RAMP_45 | `Stairs_Exterior_SingleSide` (village) | S8:347 | white stone steps; collider = stepped boxes (not the mesh) |
| KINETIC_JUMP_PAD | `Floor_Brick` base + procedural glowing pad | S5:235 | **no pad asset exists** — procedural emissive pad |
| ARC_AUTO_TURRET | `Corner_Exterior_Brick` plinth + procedural turret | S5:215 | **no turret/robot asset exists** — procedural |
| AETHER_CAPACITOR | `Prop_Chimney` stone plinth + procedural crystal/capacitor | S6:276 | procedural glow + ring |
| REPULSOR_BUMPER | `Shield_Wooden` emblem (props) on procedural frame | S5:191 | round wooden shield with dark metal boss — reads well as bumper plate |
| TARGETING_PYLON | `Corner_Exterior_Brick` mast + `Banner_2` + procedural beacon orb | S5:215, S3:123 | vertical mast |

### 5.4 Sky-drop pod / protocol gadgets
No pod or gadget model exists → procedural pods/beams/flares in D/E. Optional skin: `Crate_Metal` (S4:164, dark metal cage-crate) scaled up as the pod body.

---

## 6. VFX & audio
- **VFX:** procedural primary; Binbun CC0 scenes optional (whole-pack copy only). Full mapping → `../VFX_ALLOCATION.md`.
- **Audio:** 55 WAVs synced (tags: repulsor, missile, unibeam, slam, sonic_boom, gore bank, wall_splat, build_snap, alarm, UI set, JARVIS chime, badge unlock, pickups, footsteps, wind, steam loop, etc.); 4 adaptive music layers + boss roar + shock fence + hit-stop bass are **synthesized** in `AudioMixer`. Full tables → `../AUDIO_ALLOCATION.md`; catalog `audio` block already merged into `catalog_recommended.json`.

## 7. Animations
- UAL1 + UAL2 (86 clips) → hero 14-clip mapping (`../ASSET_AUDIT.md` §2), mob locomotion/attacks (see §3 table), `Stairs`/`Walk_Carry_Loop` for NPCs. Full list + durations → `ANIMATIONS.md`.
- Imp/Puglin (55-joint, no clips) → procedural transforms.
- Kevin Iglesias FBX packs & Rokoko mocap: FBX-only, different rigs → **not synced**; stems catalogued in `ANIMATIONS.md` if ever needed.

## 8. Gotchas verified during the audit (tell slice A / C)
1. **Flat glTF layout required:** every MegaKit/outfit glTF references its `.bin` and textures by **bare filename** (same folder). `sync` copies each `.gltf` + `.bin` + referenced textures flat into `packs/<category>/` (shared textures deduplicated). Do not nest textures in a subfolder for these picks.
2. **Superhero base typo (fix-ups in `catalog_recommended.json → fixups`):** `Superhero_Male_FullBody.gltf` references `T_Hair_1_Normal_png.png` and `T_Eye_Normal_png.png`, which do not exist in the pack. The sync aliases them from `Base Characters/Textures/T_Hair_1_Normal.png` and `T_Eye_Normal.png` (copied under the referenced names). Only normal maps were affected; albedo intact.
3. **Village `Floor_*` pieces are 2×2×~0.02 m slabs** and `*_Overhang*` pieces are wall/roof trims (not full buildings). Build the bay by combining `Wall_*` + `Corner_*` + `Overhang_*`.
4. **Wall kit scale** ≈2.5–3 m, not 2 m — scale down for modules / the 2 m grid.
5. **Hair textures are platinum white** (asset's real albedo, not missing textures).
6. **`TwistedTree_*` are red-foliage trees**, `DeadTree_*` are grey/bare, `Grass_Wispy_*` are yellow/dry, `Petal_*` are flat purple/pink decals — pick by look, not by name assumptions.
7. **Imp = red horned goblin; Puglin = green bloated toad-beast** (the Bestiary sales art shows 7+ monsters; the free kit only ships these two GLBs).
8. **No flips needed:** temp renders use `GLTFDocument` directly (native import via `--import` in the game project will follow the same materials).
9. License: Quaternius QAL (no resale/redistribution of assets themselves; ship only inside the game), UAL CC0, Binbun CC0; the `400 Sounds Pack` has **no license file in the folder** (flagged in `LICENSES.md`).


---

## 9. v2.1 note — GDD archetype names → audited rigs (no new assets appeared)

The POST_ZIP_DELTA GDD gives biome rosters richer names. Nothing new exists in `SRC`; these are **roles** played by the synced rigs (scale + tint + procedural dressing), exactly as in §3:

| GDD archetype | Rig from `packs/mobs/` | Dressing |
| :--- | :--- | :--- |
| Timber Golem / Obsidian Brute / Colossus Lieutenant / Bone Titan | `orc_male.glb` (heavy) or `puglin.glb` (bloated) | scale 2.0–4x, bark/obsidian/ash tint via `biome_rim.gdshader`, optional rock shoulder plates |
| Horned Charger | `imp.glb` at ~2x | forward lunge, horns already on Imp |
| Pack swarmer / Aether-Charged variant | `imp.glb` / `elf_female.glb` | emissive tint for Aether-Charged (Tier 2) |
| Boulder Hurler / Wyvern-Harpy pack | `orc_female.glb` / `elf_female.glb` (+ procedural wings) | `OverhandThrow` clip |
| Arcane Stalker / Beam Sentinel | `elf_male.glb` / `elf_female.glb` | `Spell_Simple_Shoot`, crystal trim |
| Void Hunter | `imp.glb` dark violet tint + hover | anti-air dive |
| Basalt Colossus Herald (50%) / Void Stalker Herald (25%) | `orc_male.glb` 4x / `puglin.glb` 3.5x dark | crown/fin dressing, guaranteed augment + Omega catalyst |
| Bile-Tick / Hook-Harpy / Mirror-Sentinel / Rift-Leech Juggernaut | as §3 | as §3 |
| Ashen / Ascended Colossus | `orc_male.glb` 4.5x / 5.5x | 4 procedural plates, core, climbable anchor boxes |

No new audio, VFX, weapons, sci-fi models, crystals or UI art exist — all remain procedural/synth as catalogued above.
