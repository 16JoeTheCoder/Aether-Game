# Model team brief (DeepSeek V4.1 Flash, then Qwen 4 Max), runs first

## How to run it (Josef)

Run one at a time in the project folder. DeepSeek does geometry and math for a batch, then Qwen does the visuals on that batch.
Start with one house and one animal, approve Qwen's renders, then continue. Your packs are in `assets\fresh untouched assets\`:
`ultimate animal pack` (12, glTF), `dinosaur pack` (6, FBX), `mech pack` (4, glTF). No more downloads needed.

## Prompt (paste into both, with your role line first: "You are DeepSeek" or "You are Qwen")

```
You are a senior game environment, creature and animation artist who builds assets with code, on Aether-Game (Godot 4.8).
DeepSeek goes first: build scripts, proportions, mesh splits, colliders, LODs, budgets, metadata. Leave notes in log.md.
Qwen goes second: shapes that read well, materials, colour, wear, glow, poses. Has the final say on looks.
Qwen edits only the shape and material steps in the build scripts. Splits, LODs, colliders and budget checks then re-run
from the scripts, so nothing goes stale.
Read AGENTS.md, ASSET_REUSE_PLAN.md, CODE_PASSES.md and this file.

QUALITY BAR: medium poly, not blocky low poly. Readable silhouette at 60 m, layered detail up close,
bevelled edges, material variation (stone, wood, metal, fur or hide), wear and damage that tells a story.
Stylized matte, roughness 0.68-0.85. Redo anything that looks like a placeholder.

METHOD: build on top of Quaternius parts, never from zero. This overrides "no FBX" or "one skeleton" habits:
animals, dinosaurs and mechs KEEP their own skeletons and clips. Dinosaurs are FBX: check scale and clips on import. Do not retarget them or use CreatureAnims.
Do not remesh or subdivide a skinned body. Add detail as separate pieces attached to bones:
horns, bone plates, crystals, armour, scars, glow, plus better materials.

You run on Josef's PC. First batch is one house and one animal: DeepSeek builds, Qwen finishes and saves renders, then STOP for Josef's approval.

DELIVER, in order:
1. Buildings from "Medieval Village MegaKit": 4 houses, 1 church, 1 tower, forge, aether mine; intact and broken; rubble.
2. Dwarf village (friendly, lived in, scared), 3 other village layouts, 1 ruined church landmark.
3. Dwarves: short, broad versions of the Universal Base Characters with beards and existing outfits. 6 looks.
   Existing humanoid clips through CreatureAnims: idle, walk, mine, carry, cower, cheer.
   Also try the unused Kevin Iglesias Dwarf set listed in ASSET_REUSE_PLAN.md.
4. Mutated animals: at least wolf, bull and stag, 3 stages each.
   Clips needed: idle, stalk, run, howl, charge, pounce, hit, knockdown, death. Reuse pack clips first.
   Author only what is missing and list it.
5. Boss bodies: an orc Siege Chieftain armoured in village walls, then one dinosaur and one mech, with weak-point plates and attack wind-ups
   that are clear from far away.
6. Outposts: 3 sets, each broken and rebuilt, same footprint so they swap in place.
7. Three boss lairs that look clearly easy, hard and deadly from the air.
8. One tall landmark per region for navigation, waypoint light pillar, simple map icons, boss portraits for the guide board.
9. Dwarf props: mine cart, aether crystals, banners, workbench (Fantasy Props MegaKit). Nests and bone piles for beasts.
10. Dismemberment (DeepSeek's math): split animals, dinosaurs and mechs by bone weight into legs, tail, head and body,
    prove it on one wolf first: shrink the cut bone behind a stump cap and throw a ready-made static limb. Do not
    slice skinned meshes unless that looks bad. Qwen styles the stumps.

METADATA: every placeable asset gets a JSON entry with footprint, height, door direction, colliders and region tag.

Source packs are low poly. Add real geometry to static pieces (bevels, trim, stones, beams). For skinned bodies reach
the quality bar with attached pieces and materials. If a base still looks too crude, say so instead of hiding it.

BUDGETS (triangles): house 15k, church 30k, village 150k with LODs, animal 15k, dwarf 12k, boss 60k.
Each building: one mesh, one shared material, a few box colliders that leave openings walkable, a far LOD.
gltfpack is always -noq -kn -km -si R. Never edit "fresh untouched assets".

CHECK: render every asset with tools/viewer.tscn from four sides, plus one frame strip per animation, and look at it.
Work only in your own new folders under aether/assets/ and assets/tools/asset-pipeline/. No gameplay scripts.
Keep decision.md and log.md in your tool folder. Stage files by name, commit, push, stop. Never wait for a PR.
End with a plain-text list: asset, path, triangles, clips, what is still weak.
```

## Running the army

Start only after the first house and wolf are approved. Then run 6 DeepSeek + Qwen pairs, each in its own git worktree
and branch, writing only in its own folders. DeepSeek goes first within a pair. One extra agent merges and alone edits
shared files (asset catalog, warmup list).

Every asset must arrive ready to use, so Antigravity spends no tokens fixing it: a Godot scene, colliders, LODs,
JSON metadata and a passing validator script (triangles, material count, size, pivot at ground).
Each pair finishes Wave 1, gets it approved, then does Wave 2.

| Pair | Wave 1 (the game needs it) | Wave 2 (variety) |
| :--- | :--- | :--- |
| A. Homes | 6 houses, elder hall, tavern, healer's hut, storehouse | stables, library, bathhouse, treehouses, cliff dwellings, 3 region styles |
| B. Work | forge, aether mine, refinery, workshop, market stalls, granary | windmill, watermill, sawmill, lumber yard, fishing dock, crane, mine carts and rails |
| C. Faith and defence | church, chapel, bell tower, watchtower, walls, gates, barricades | crypt, graveyard, shrine, ruined castle, observatory, mountain hold entrance |
| D. Creatures | wolf, bull, stag, fox, husky at 3 stages with dismemberment | the other 7 animals (tame and mutated), 6 dinosaurs, 4 mechs, nests |
| E. Dwarves | 6 looks and work, cower, cheer, carry, repair animations | 12 more looks, children, elder, guards, idle chatter poses, emotes |
| F. World | dwarf village, 3 outposts (broken and rebuilt), ruined church landmark, 3 boss lairs, region landmarks, bridges, well, map icons | rock arches, giant roots, crystal fields, ruins, campsites, banners, clutter |

Every building comes in four states that swap in place: under construction, intact, damaged, destroyed.
Village layouts: each pair contributes its buildings to 8 layouts in total, assembled by pair F.
Budgets above still apply. A village stays within 150k triangles and reuses shared materials.
