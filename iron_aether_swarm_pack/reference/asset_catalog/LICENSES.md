# LICENSES — what each source pack allows (checked in the pack folders on 2026-12-27)

| Source pack(s) | License found in folder | Commercial game use | Notes |
| :--- | :--- | :--- | :--- |
| Bestiary – Dungeon Monsters Kit, Characters – Fantasy Races Kit, Fantasy Props MegaKit, Medieval Village MegaKit, Modular Character Outfits – Fantasy, Stylized Nature MegaKit, Universal Base Characters | **Quaternius Asset License (QAL) v1.0** (`License_Standard.txt` in each pack) | Yes, no credit required | You may use/modify them in a product and sell the product. You may **not** resell/redistribute the assets themselves as an asset pack (so never publish `fresh untouched assets/` or a raw pack folder as a standalone asset drop). Keep `License_Standard.txt` next to copied files. |
| Universal Animation Library 1 & 2 (UAL1, UAL2, Mannequin_F) | **CC0 1.0** (`License.txt`, README) | Yes, no credit required | Public domain dedication. |
| BinbunVFX Vol2 packs: BattleFX, DarkMagicFX, ElectricFX, ElementalMagicFX, ExplosionFX, FlameFX, HitFX, StatusFX (+ Beam / Loot / Projectiles / Portal from the same Binbun family) | **CC0 1.0** (`license.txt` inside each `BinbunVFX_Vol2/<Pack>/`) | Yes, no credit required | Keep `license.txt` when copying. |
| `400 Sounds Pack` | No license file inside the folder | Verify before a commercial release | Treat as project-internal until the source license is confirmed. |
| `GENERIC Particle FX`, `fire_rain`, `CloudSourceCode` | No license file inside the folder | Verify before a commercial release | Same as above. |
| Kevin Iglesias Free animation packs (Human/Dwarf …) + dummies | Free packs (PDF readme inside each) | Check PDF terms before commercial release | Not needed for the core build (UAL covers the rig). |
| Rokoko Free Mocap FBX 263 | `READ_ME_FIRST_.txt` | Check terms | Skipped by default. |
| Synty POLYGON packs (Generic, Starter, Holiday/Pride Weapons, BowAndCrossbow, QuadBike, Wheelchair), SIDEKICK Starter Unreal | Synty license / Unreal-only | **Not used** (skipped) | Do not copy; SIDEKICK is `.uasset` anyway. |

Rule of thumb: copy the license/readme file of every pack you sync into `aether/assets/packs/…` (slice A does this: `packs/mobs/LICENSE_quaternius.txt`, `packs/anims/LICENSE_ual_cc0.txt`, `packs/audio/LICENSE_400_sounds.txt` (note: none shipped — write a README stating the source), etc.).
