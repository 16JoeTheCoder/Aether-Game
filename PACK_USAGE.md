# Pack usage (props, village, nature)

Written by `node assets/tools/asset-pipeline/pack-report.mjs`. "Before" is git HEAD, "after" the working tree.

| Pack | Pieces | Used before | Used after |
| :--- | ---: | ---: | ---: |
| props | 48 | 10 | 24 |
| village | 54 | 2 | 9 |
| nature | 43 | 37 | 43 |

## props

Used before: Anvil, Banner_1, Barrel, Cage_Small, Crate_Metal, Crate_Wooden, Dummy, WeaponStand, Whetstone, Workbench_Drawers

Newly used: Barrel_Apples, Bench, Cauldron, Chair_1, Chest_Wood, Pouch_Large, Rope_1, Stall_Cart_Empty, Stall_Empty, Stool, Table_Large, Vase_2, Vase_4, Workbench

Left out:

- Axe_Bronze: single hand tool that would stand on its tip; the weapon stands and piles cover it
- Banner_1_Cloth: cloth layer of a banner, not a piece of its own
- Banner_2: hangs on a wall; on open ground it would float
- Banner_2_Cloth: cloth layer of a banner, not a piece of its own
- Bed_Twin1: indoor furnishing or tabletop item; unreadable or odd outdoors
- BookGroup_Medium_1: indoor furnishing or tabletop item; unreadable or odd outdoors
- BookGroup_Small_1: indoor furnishing or tabletop item; unreadable or odd outdoors
- BookStand: indoor furnishing or tabletop item; unreadable or odd outdoors
- Bookcase_2: indoor furnishing or tabletop item; unreadable or odd outdoors
- Cabinet: indoor furnishing or tabletop item; unreadable or odd outdoors
- CandleStick_Triple: indoor furnishing or tabletop item; unreadable or odd outdoors
- Candle_1: indoor furnishing or tabletop item; unreadable or odd outdoors
- Chalice: indoor furnishing or tabletop item; unreadable or odd outdoors
- Chandelier: indoor furnishing or tabletop item; unreadable or odd outdoors
- Coin_Pile: indoor furnishing or tabletop item; unreadable or odd outdoors
- Lantern_Wall: hangs on a wall; on open ground it would float
- Pickaxe_Bronze: single hand tool that would stand on its tip; the weapon stands and piles cover it
- Potion_1: indoor furnishing or tabletop item; unreadable or odd outdoors
- Potion_2: indoor furnishing or tabletop item; unreadable or odd outdoors
- Potion_4: indoor furnishing or tabletop item; unreadable or odd outdoors
- Scroll_1: indoor furnishing or tabletop item; unreadable or odd outdoors
- Shield_Wooden: hangs on a wall; on open ground it would float
- Sword_Bronze: single hand tool that would stand on its tip; the weapon stands and piles cover it
- Torch_Metal: hangs on a wall; on open ground it would float

## village

Used before: Wall_Arch, Wall_UnevenBrick_Straight

Newly used: Prop_Brick1, Prop_Crate, Prop_MetalFence_Ornament, Prop_MetalFence_Simple, Prop_Wagon, Prop_WoodenFence_Extension1, Prop_WoodenFence_Single

Left out:

- Balcony_Cross_Straight: hangs on a wall; on open ground it would float
- Balcony_Simple_Straight: hangs on a wall; on open ground it would float
- Corner_ExteriorWide_Brick: modular building part; needs a building around it
- Corner_Exterior_Brick: modular building part; needs a building around it
- Corner_Exterior_Wood: modular building part; needs a building around it
- DoorFrame_Flat_Brick: modular building part; needs a building around it
- DoorFrame_Round_Brick: modular building part; needs a building around it
- DoorFrame_Round_WoodDark: modular building part; needs a building around it
- Door_1_Round: modular building part; needs a building around it
- Door_2_Round: modular building part; needs a building around it
- Door_4_Round: modular building part; needs a building around it
- Floor_Brick: modular building part; needs a building around it
- Floor_UnevenBrick: modular building part; needs a building around it
- Floor_WoodDark: modular building part; needs a building around it
- Floor_WoodLight: modular building part; needs a building around it
- HoleCover_90Stairs: modular building part; needs a building around it
- Overhang_Plaster_Corner: modular building part; needs a building around it
- Overhang_Plaster_Long: modular building part; needs a building around it
- Overhang_Roof_Plaster: hangs on a wall; on open ground it would float
- Overhang_UnevenBrick_Corner: modular building part; needs a building around it
- Overhang_UnevenBrick_Long: modular building part; needs a building around it
- Prop_Chimney: modular building part; needs a building around it
- Prop_Chimney2: modular building part; needs a building around it
- Prop_ExteriorBorder_Straight1: modular building part; needs a building around it
- Prop_Support: modular building part; needs a building around it
- Prop_Vine1: hangs on a wall; on open ground it would float
- Prop_Vine2: hangs on a wall; on open ground it would float
- Prop_Vine4: hangs on a wall; on open ground it would float
- Roof_Dormer_RoundTile: modular building part; needs a building around it
- Roof_Log: modular building part; needs a building around it
- Roof_RoundTiles_4x4: modular building part; needs a building around it
- Roof_RoundTiles_4x6: modular building part; needs a building around it
- Roof_Tower_RoundTiles: modular building part; needs a building around it
- Stair_Interior_Simple: modular building part; needs a building around it
- Stairs_Exterior_Platform45: modular building part; needs a building around it
- Stairs_Exterior_SingleSide: modular building part; needs a building around it
- Wall_Plaster_Door_Flat: modular building part; needs a building around it
- Wall_Plaster_Door_Round: modular building part; needs a building around it
- Wall_Plaster_Straight: modular building part; needs a building around it
- Wall_Plaster_Straight_Base: modular building part; needs a building around it
- Wall_Plaster_Window_Wide_Flat: modular building part; needs a building around it
- Wall_UnevenBrick_Door_Round: modular building part; needs a building around it
- WindowShutters_Wide_Round_Open: hangs on a wall; on open ground it would float
- Window_Thin_Flat1: hangs on a wall; on open ground it would float
- Window_Wide_Round1: hangs on a wall; on open ground it would float

## nature

Used before: Bush_Common, Bush_Common_Flowers, Clover_1, CommonTree_1, CommonTree_2, CommonTree_3, CommonTree_4, CommonTree_5, DeadTree_1, DeadTree_2, DeadTree_3, DeadTree_4, DeadTree_5, Fern_1, Flower_3_Group, Flower_3_Single, Flower_4_Group, Flower_4_Single, Grass_Common_Short, Grass_Common_Tall, Grass_Wispy_Short, Grass_Wispy_Tall, Mushroom_Common, Mushroom_Laetiporus, Pine_1, Pine_2, Pine_3, Pine_4, Pine_5, Plant_1_Big, Plant_7_Big, Rock_Medium_1, Rock_Medium_2, Rock_Medium_3, TwistedTree_1, TwistedTree_2, TwistedTree_3

Newly used: Pebble_Round_1, Pebble_Round_2, Pebble_Square_1, RockPath_Round_Wide, RockPath_Square_Small_1, RockPath_Square_Wide

Left out:

none
