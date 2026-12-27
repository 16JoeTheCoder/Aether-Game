# ANIMATIONS — UAL clips (primary) + FBX-only packs (optional)

## Universal Animation Library 1 & 2 (PRIMARY — CC0, 65-joint rig, GLB)

Files: `Character Animations + Rig/Universal Animation Library/Unreal-Godot/UAL1_Standard.glb` and `.../Universal Animation Library 2/Unreal-Godot/UAL2_Standard.glb` (each carries the 65-joint mannequin + 43 clips; `*_RM.glb` = root-motion variants). Any 65-joint character (Elf/Orc/Superhero) can play these clips directly by joint name.

### UAL1 — 43 clips
| Clip | Length (s) |
| :--- | ---: |
| `A_TPose` | 2.5 |
| `Crouch_Fwd_Loop` | 2 |
| `Crouch_Idle_Loop` | 2.93 |
| `Dance_Loop` | 1 |
| `Death01` | 2.4 |
| `Driving_Loop` | 1.67 |
| `Fixing_Kneeling` | 5.2 |
| `Hit_Chest` | 0.33 |
| `Hit_Head` | 0.43 |
| `Idle_Loop` | 2.5 |
| `Idle_Talking_Loop` | 2.93 |
| `Idle_Torch_Loop` | 1.27 |
| `Interact` | 2 |
| `Jog_Fwd_Loop` | 0.93 |
| `Jump_Land` | 1.27 |
| `Jump_Loop` | 2.5 |
| `Jump_Start` | 1.33 |
| `PickUp_Table` | 0.83 |
| `Pistol_Aim_Down` | 0.17 |
| `Pistol_Aim_Neutral` | 0.17 |
| `Pistol_Aim_Up` | 0.17 |
| `Pistol_Idle_Loop` | 1.67 |
| `Pistol_Reload` | 1.67 |
| `Pistol_Shoot` | 0.63 |
| `Punch_Cross` | 1 |
| `Punch_Jab` | 0.87 |
| `Push_Loop` | 2.67 |
| `Roll` | 1.47 |
| `Sitting_Enter` | 1.3 |
| `Sitting_Exit` | 1.03 |
| `Sitting_Idle_Loop` | 1.67 |
| `Sitting_Talking_Loop` | 2.93 |
| `Spell_Simple_Enter` | 0.53 |
| `Spell_Simple_Exit` | 0.43 |
| `Spell_Simple_Idle_Loop` | 2.1 |
| `Spell_Simple_Shoot` | 0.5 |
| `Sprint_Loop` | 0.67 |
| `Swim_Fwd_Loop` | 1.33 |
| `Swim_Idle_Loop` | 3.33 |
| `Sword_Attack` | 1.53 |
| `Sword_Idle` | 1.67 |
| `Walk_Formal_Loop` | 1.33 |
| `Walk_Loop` | 1.33 |

### UAL2 — 43 clips
| Clip | Length (s) |
| :--- | ---: |
| `A_TPose` | 2.5 |
| `Chest_Open` | 1.37 |
| `ClimbUp_1m` | 0.67 |
| `Consume` | 1.33 |
| `Farm_Harvest` | 2.5 |
| `Farm_PlantSeed` | 2.77 |
| `Farm_Watering` | 3.8 |
| `Hit_Knockback` | 0.83 |
| `Idle_FoldArms_Loop` | 2.5 |
| `Idle_Lantern_Loop` | 2.5 |
| `Idle_No_Loop` | 2.5 |
| `Idle_Rail_Call` | 2.5 |
| `Idle_Rail_Loop` | 2.5 |
| `Idle_Shield_Break` | 1.07 |
| `Idle_Shield_Loop` | 2.5 |
| `Idle_TalkingPhone_Loop` | 2.93 |
| `LayToIdle` | 1.53 |
| `Melee_Hook` | 0.47 |
| `Melee_Hook_Rec` | 0.6 |
| `NinjaJump_Idle_Loop` | 2 |
| `NinjaJump_Land` | 1.27 |
| `NinjaJump_Start` | 0.97 |
| `OverhandThrow` | 1.33 |
| `Shield_Dash` | 1.1 |
| `Shield_OneShot` | 0.83 |
| `Slide_Exit` | 0.5 |
| `Slide_Loop` | 2 |
| `Slide_Start` | 0.83 |
| `Sword_Block` | 1.23 |
| `Sword_Dash` | 1.57 |
| `Sword_Heavy_Combo` | 4.33 |
| `Sword_Regular_A` | 0.43 |
| `Sword_Regular_A_Rec` | 0.97 |
| `Sword_Regular_B` | 0.53 |
| `Sword_Regular_B_Rec` | 1.03 |
| `Sword_Regular_C` | 2 |
| `Sword_Regular_Combo` | 3 |
| `TreeChopping_Loop` | 0.97 |
| `Walk_Carry_Loop` | 2 |
| `Yes` | 2.5 |
| `Zombie_Idle_Loop` | 1.33 |
| `Zombie_Scratch` | 1.8 |
| `Zombie_Walk_Fwd_Loop` | 1.33 |

### Suggested game-clip usage
- Hero Iron Man 14 clip names + source mapping: `../ASSET_AUDIT.md` §2 (idle_grounded←Idle_Loop, run_sprint←Sprint_Loop, mortal_sprint←Jog_Fwd_Loop, hover_idle←Idle_Shield_Loop, flight_cruise←NinjaJump_Idle_Loop, flight_boost←Shield_Dash, repulsor_aim_r←Pistol_Aim_Neutral, repulsor_dual_fire←Pistol_Shoot, unibeam_brace←Spell_Simple_Shoot, slam_dive←NinjaJump_Start, slam_impact_pose←NinjaJump_Land, air_brake_flip←Roll, stall_tumble←Hit_Knockback, aerial_exec_grab←Melee_Hook).
- Elf/Orc mobs: `Walk_Loop`, `Jog_Fwd_Loop`, `Sprint_Loop` (chase), `Sword_Attack` / `Sword_Regular_A` / `Punch_Cross` (attacks), `Hit_Chest` / `Hit_Knockback` (hit), `Death01` (death), `Idle_Shield_Loop` / `Idle_FoldArms_Loop` (idle), `Roll` / `Slide_Loop` (dodge), `Spell_Simple_Shoot` (Mirror Sentinel cast), `OverhandThrow` (harpoon throw), `Zombie_Idle_Loop`/`Zombie_Walk_Fwd_Loop` (Ash Rift shamblers).
- Imp/Puglin (55-joint rig) have NO clips → drive with procedural bob/lunge/squash in C1/enemy_base.

## Kevin Iglesias FBX animation packs (OPTIONAL — different rigs, FBX only; not needed if UAL covers you)

### Dwarf Basic Motions FREE — 120 FBX, 35 unique clips
```text
Fall01, HandsClosed01, Idle01, Idle01-Idle02, Idle02, Idle02-Idle01, Jump01, Jump01 - Begin
Jump01 - Land, Model, ObjectGripHands01, Run01_Backward, Run01_BackwardLeft, Run01_BackwardRight, Run01_Forward, Run01_ForwardLeft
Run01_ForwardRight, Run01_Left, Run01_Right, Sprint01_Forward, Sprint01_ForwardLeft, Sprint01_ForwardRight, Sprint01_Left, Sprint01_Right
Talk01, Turn01_Left, Turn01_Right, Walk01_Backward, Walk01_BackwardLeft, Walk01_BackwardRight, Walk01_Forward, Walk01_ForwardLeft
Walk01_ForwardRight, Walk01_Left, Walk01_Right
```

### Dwarf Character Dummy — 6 FBX, 3 unique clips
```text
Dummy, Idle01, Run01_Forward
```

### Dwarf Melee Animations FREE — 98 FBX, 36 unique clips
```text
Attack1H01_L, Attack1H01_R, Attack1H02_R, Attack2H01, AttackPolearm01, AttackShield01, CombatDamage01, CombatIdle01
CombatIdle1H01, CombatIdle2H01, CombatIdlePolearm01, Death01, HandsClosed01, Idle01, Model, ObjectGripHands01
ObjectGripShoulder01_L, ObjectGripShoulder01_R, ObjectGripShoulder02_L, ObjectGripShoulder02_R, Run01_Backward, Run01_BackwardLeft, Run01_BackwardRight, Run01_Forward
Run01_ForwardLeft, Run01_ForwardRight, Run01_Left, Run01_Right, StrafeRun01_BackwardLeft, StrafeRun01_BackwardRight, StrafeRun01_ForwardLeft, StrafeRun01_ForwardRight
StrafeRun01_Left, StrafeRun01_Right, WeaponHold2H01, WeaponHoldPolearm01
```

### Human Archer Animations FREE — 142 FBX, 52 unique clips
```text
Arrow, Bow, BowIdle01, BowIdle02, BowShot01 - Hold, BowShot01 - Load, BowShot01 - Release, BycocketHat
HandsClosed01, Idle01, Idle01-Idle02, Idle01-Idle03, Idle01-Idle04, Idle02, Idle02-Idle01, Idle03
Idle03-Idle01, Idle04, Idle04-Idle01, Model, ObjectGripHands01, Quiver, Run01_Backward, Run01_BackwardLeft
Run01_BackwardRight, Run01_Forward, Run01_ForwardLeft, Run01_ForwardRight, Run01_Left, Run01_Right, SheatheBack01_L, SheatheBack01_R
SheatheBack02_L, SheatheBack02_R, StrafeRun01_BackwardLeft, StrafeRun01_BackwardRight, StrafeRun01_ForwardLeft, StrafeRun01_ForwardRight, StrafeRun01_Left, StrafeRun01_Right
UnsheatheBack01_L, UnsheatheBack01_R, UnsheatheBack02_L, UnsheatheBack02_R, Walk01_Backward, Walk01_BackwardLeft, Walk01_BackwardRight, Walk01_Forward
Walk01_ForwardLeft, Walk01_ForwardRight, Walk01_Left, Walk01_Right
```

### Human Basic Motions FREE — 120 FBX, 35 unique clips
```text
Fall01, HandsClosed01, Idle01, Idle01-Idle02, Idle02, Idle02-Idle01, Jump01, Jump01 - Begin
Jump01 - Land, Model, ObjectGripHands01, Run01_Backward, Run01_BackwardLeft, Run01_BackwardRight, Run01_Forward, Run01_ForwardLeft
Run01_ForwardRight, Run01_Left, Run01_Right, Sprint01_Forward, Sprint01_ForwardLeft, Sprint01_ForwardRight, Sprint01_Left, Sprint01_Right
Talk01, Turn01_Left, Turn01_Right, Walk01_Backward, Walk01_BackwardLeft, Walk01_BackwardRight, Walk01_Forward, Walk01_ForwardLeft
Walk01_ForwardRight, Walk01_Left, Walk01_Right
```

### Human Character Dummy — 2 FBX, 2 unique clips
```text
F, M
```

### Human Crafting Animations FREE — 84 FBX, 53 unique clips
```text
AnimalSkin, Anvil, Axe, Basket, BerryBushes, Bucket, BuildingCamp, FallenTree
Farm, FarmingWithPlow01_R - Begin, FarmingWithPlow01_R - Loop, FarmingWithPlow01_R - Stop, Fishing01 - Begin, Fishing01 - Loop, Fishing01 - Stop, FishingFighting01
FishingPole, FishingPullOut01, FishingPullOut02 - Begin, FishingPullOut02 - Loop, FishingPullOut02 - Stop, FishingThrow01, Gathering01, Gathering02
Gathering03, GoldOre, Hammer, HammeringGround01_L - Begin, HammeringGround01_L - Loop, HammeringGround01_L - Stop, HammeringGround01_R - Begin, HammeringGround01_R - Loop
HammeringGround01_R - Stop, HandsClosed01, Idle01, Knife, MiningOneHand01_L - Ground, MiningOneHand01_L - Wall, MiningOneHand01_R - Ground, MiningOneHand01_R - Wall
Model, ObjectGripHands01, ObjectGripShoulder01_L, ObjectGripShoulder01_R, ObjectGripShoulder02_L, ObjectGripShoulder02_R, Pickaxe, Plow
ResourceCamp, Sword, Table, Tree, WateringCan
```

### Human Melee Animations FREE — 102 FBX, 41 unique clips
```text
Attack1H01_L, Attack1H01_R, Attack2H01, AttackPolearm01, AttackShield01, CombatDamage01, CombatIdle01, CombatIdle1H01
CombatIdle2H01, CombatIdlePolearm01, Dagger, Death01, Greatsword, HandsClosed01, Idle01, Model
ObjectGripHands01, ObjectGripShoulder01_L, ObjectGripShoulder01_R, ObjectGripShoulder02_L, ObjectGripShoulder02_R, Polearm, Run01_Backward, Run01_BackwardLeft
Run01_BackwardRight, Run01_Forward, Run01_ForwardLeft, Run01_ForwardRight, Run01_Left, Run01_Right, Shield, StrafeRun01_BackwardLeft
StrafeRun01_BackwardRight, StrafeRun01_ForwardLeft, StrafeRun01_ForwardRight, StrafeRun01_Left, StrafeRun01_Right, Sword, Warhammer, WeaponHold2H01
WeaponHoldPolearm01
```

### Human Soldier Animations FREE — 135 FBX, 55 unique clips
```text
AssaultRifle, AssaultRifle_Aim01, AssaultRifle_Aim01_Shoot01, AssaultRifle_Reload01, Bazooka, Bazooka_Aim01, Bazooka_Aim01_Shoot01, Bazooka_Reload01
Damage01, Damage02, Death01, Death02, Death03, DualGun_Aim01, DualGun_Aim01_Shoot01, DualGun_Reload01
Gun, Gun_Aim01, Gun_Aim01_Shoot01, Gun_Aim02, Gun_Aim02_Shoot01, Gun_Reload01, Gun_Reload02, HandsClosed01
Idle01, Idle01-MilitaryIdle01, MilitaryIdle01, MilitaryIdle01-Idle01, Model, ObjectGripHands01, Rifle, Rifle_Aim01
Rifle_Aim01_Shoot01, Rifle_Reload01, Run01_Backward, Run01_BackwardLeft, Run01_BackwardRight, Run01_Forward, Run01_ForwardLeft, Run01_ForwardRight
Run01_Left, Run01_Right, SoldierHelmet, ThrowGrenade01_L, Walk01_Backward, Walk01_BackwardLeft, Walk01_BackwardRight, Walk01_Forward
Walk01_ForwardLeft, Walk01_ForwardRight, Walk01_Left, Walk01_Right, WeaponHold_AssaultRifle01, WeaponHold_Bazooka01, WeaponHold_Rifle01
```

### Human Spellcasting Animations FREE — 102 FBX, 49 unique clips
```text
CastingDamage01, CastingEnter01, CastingExit01, CastingIdle01, HandsClosed01, Idle01, Idle01-Idle02, Idle01-Idle03
Idle02, Idle02-Idle01, Idle03, Idle03-Idle01, MageBook, MageHat, MagicAttackCall1H01_L, MagicAttackCall1H01_L - Cast
MagicAttackCall1H01_L - Load, MagicAttackDirect1H01_L, MagicAttackDirect1H01_L - Cast, MagicAttackDirect1H01_L - Load, MagicAttackDirect1H01_R, MagicAttackDirect1H01_R - Cast, MagicAttackDirect1H01_R - Load, MagicAttackDirect2H01
MagicAttackDirect2H01 - Cast, MagicAttackDirect2H01 - Load, MagicAttackOmni01, MagicAttackOmni01 - Cast, MagicAttackOmni01 - Load, Model, ObjectBook01_L, ObjectBook01_R
ObjectGripHands01, Run01_Backward, Run01_BackwardLeft, Run01_BackwardRight, Run01_Forward, Run01_ForwardLeft, Run01_ForwardRight, Run01_Left
Run01_Right, Spell_Ice, Spell_Lightning_Ground, Spell_Lightning_Strike, Spell_Shield, Spell_Shockwave_Cone, Spell_Shockwave_Ground, Spell_Shockwave_Sphere
Spell_Spark
```

### Human Throwing Animations FREE — 110 FBX, 43 unique clips
```text
Baseball, BigRock, CombatDamage01, CombatDeath01, CombatIdle01, HandsClosed01, Idle01, Javelin
Knife, Model, ObjectGripHands01, ObjectGripHands02, Run01_Backward, Run01_BackwardLeft, Run01_BackwardRight, Run01_Forward
Run01_ForwardLeft, Run01_ForwardRight, Run01_Left, Run01_Right, SheatheBack01_R, SheatheHips01_R, ThrowBall01_R, ThrowBall01_R - Hold
ThrowBoomerang01_R, ThrowBoomerang01_R - Catch, ThrowBoomerang01_R - Hold, ThrowBoomerang01_R - Wait, ThrowSpear01_R, ThrowSpear01_R - Hold, ThrowWeapon01_R, ThrowWeapon01_R - Hold
ThrowingAxe, UnsheatheBack01_R, UnsheatheHips01_R, Walk01_Backward, Walk01_BackwardLeft, Walk01_BackwardRight, Walk01_Forward, Walk01_ForwardLeft
Walk01_ForwardRight, Walk01_Left, Walk01_Right
```

## Rokoko Free Mocap FBX 263 (SKIP by default — 582 FBX, 1.9 GB, Mixamo-suffixed mocap)

Unique motion names (0), stripped of engine suffixes:  …

Engine variants per motion: `_mixamo`, `_ue`, `_hik` (three FBX each) — import cost is huge, rigs are Mixamo, not the 65-joint UAL rig.
