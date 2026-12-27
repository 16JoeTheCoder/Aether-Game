# Asset reuse plan: bosses, heroes, creatures and their animation types

Audit of 2026-12-27 (read-only). Rules are in `AGENTS.md`, section "Character rules".

## What we really have

| Source body | Joints | Height | Textured | Used by now | Free for |
| :--- | ---: | ---: | :--- | :--- | :--- |
| `packs/mobs/imp.glb` (demon, chains, mace, spiked collar) | 55 | 1.68 m | yes | mob, **Boss #2 Hive-Lord** (built) | swarm elites |
| `packs/mobs/elf_male.glb` (has a horns mesh) | 65 | 1.89 m | yes | mob, **Boss #3 Rift-Archon** (built) | - |
| `packs/mobs/puglin.glb` (tusks, stick) | 55 | 0.93 m | yes | mob, herald | swarm captain |
| `packs/mobs/orc_male.glb` / `orc_female.glb` | 65 | 1.85 m | yes | mob, herald | Boss #4, Hero #5 |
| `packs/mobs/elf_female.glb` | 65 | 1.81 m | yes | mob | Hero #4 |
| `packs/hero_base/Superhero_Male_FullBody.gltf` | 65 | 1.81 m | yes | unarmoured pilot, **Hero #2 Tempest** (built) | - |
| `Universal Base Characters/.../Superhero_Female_FullBody.gltf` (geometry only, its texture is missing) | 65 | 1.8 m | vertex colour | **Hero #3 Skein** (built) | - |
| `Modular Character Outfits/.../Male_Ranger_*`, `Male_Peasant_*` and female parts | 65 | fits base body | yes | Skein: female ranger hood, boots, kneepads, bracers | armour under-layers for every hero |
| `Universal Base Characters/Hairstyles` (beard, long, buns, buzzed, parted) | 65 | fits base body | yes | nothing | hero heads |
| `models/petrel_*`, `models/colossus_*`, `models/jarvis_companion_*` | 65 / 65 / 20 | custom | vertex colour | leads, Boss #1 | variants through palette |

**No winged boss exists.** There is no dragon, wyvern, gargoyle, lich or necromancer rig in any pack. The
"Sky-Reaver Leviathan" would need a full body from scratch, which rule 1 forbids, so Bosses #2 and #3 are robed or chained casters that float.

## Animation types we can use

| Type | Clips on the shared rig (already in `packs/anims`) | Extra FBX still unused |
| :--- | :--- | :--- |
| Heavy melee | `Sword_Heavy_Combo`, `Sword_Regular_A/B/C`, `Sword_Regular_Combo`, `Sword_Dash`, `TreeChopping` | Kevin Iglesias Human Melee: `Attack2H01`, `AttackPolearm01`; Dwarf Melee set |
| Unarmed | `Punch_Cross`, `Punch_Jab`, `Melee_Hook`, `Zombie_Scratch` | Rokoko Combat: `BigFrontKick`, `RoundHouseKick` |
| Overhead slam | end of `Sword_Heavy_Combo`, `TreeChopping`, `NinjaJump_Land` | Rokoko `SuperHeroLanding_Takeoff` |
| Throw and catch | `OverhandThrow`, `Interact` | Kevin Iglesias Human Throwing set |
| Casting | `Spell_Simple_Enter/Idle/Shoot/Exit` | Kevin Iglesias Spellcasting (9 directional), Rokoko Magic (8) |
| Hover and glide | `NinjaJump_Idle`, `Jump`, `Swim_Idle`, `Swim_Fwd` | Rokoko `SuperHeroFlying`, `Telekenisis` |
| Brace and guard | `Shield_Dash`, `Idle_Shield`, `Sword_Block` | Human Melee `AttackShield01` |
| Shamble | `Zombie_Walk_Fwd`, `Zombie_Idle`, `Zombie_Scratch` | Rokoko Zombie (8) |
| Hurt and fall | `Hit_Chest`, `Hit_Head`, `Hit_Knockback`, `Death01`, `LayToIdle` | Kevin Iglesias `CombatDamage01`, `Death01` |

The library clips already cover every move below, so no FBX is converted in this pass. When one is needed: copy the FBX into
`aether/assets/packs/anims/`, import it with `humanoid_bonemap.tres`, and add the file to `CreatureAnims.SOURCES`.

## Who gets what, in build order

| # | Character | Body | Reskin and bolt-ons | Animation types |
| ---: | :--- | :--- | :--- | :--- |
| 1 | **Hero #2 Tempest**, Thunderhead Brawler (`STORM_BREAKER`) | `Superhero_Male_FullBody` + `Hair_Beard` | cobalt and gunmetal plates, storm maul, mantle halo | heavy melee, throw and catch, hover, slam |
| 2 | **Boss #2 Hive-Lord** (`HIVE_LORD`), built | `imp.glb` | violet rim, crown, obelisk shields, 4 weakpoint plates, rift crystals | casting, hover, slam, hurt |
| 3 | **Boss #3 Rift-Archon** (`RIFT_ARCHON`), built | `elf_male.glb` | storm crown, robe, mantle, sleeves, 4 mirror prisms | casting, hover, kneel |
| 3b | **Hero #3 Skein**, Loom-Line Slinger (`WEB_SLINGER`), built | `Superhero_Female` + ranger parts | wrist spinnerets, chest emblem, four loom legs | swing, unarmed, throw, wall cling |
| 4 | Boss #4 Siege Chieftain (rides nothing, throws houses) | `orc_male.glb` | village walls as armour, storm maul at 3x | heavy melee, throw, shield dash |
| 5 | Hero #4 Rift-Weaver | `elf_female.glb` + ranger hood | mantle halo in violet, prism shards | casting, hover |
| 6 | Hero #5 Mach-Blink | ranger outfit, buzzed hair | runner plates, `Trail3D` | sprint, slide, unarmed |
| 7 | Later: Aegis Titan | `orc_male.glb` | obelisk shield, glowing plates | brace, shield dash, slam |
| 8 | Elite: Imp Swarm Captain | `puglin.glb` at 3x | crystal back, mace from `imp.glb` | shamble, unarmed |

## Shared parts (`assets/models/shared_attachments/`)

`storm_hammer`, `storm_mantle_halo`, `prism_obelisk_shield`, `glowing_armor_plate`, `rift_crystal_cluster`, `storm_axe`, `storm_crown`, `archon_robe`, `archon_mantle`, `archon_sleeve`. Every later character reuses
these with another colour before anything new is made.
