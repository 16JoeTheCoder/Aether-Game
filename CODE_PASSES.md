# Aether-Game: next code passes

**Goal:** movement and hits that feel like a superhero game, a clean screen, then a living world. Run one team at a time, model team first (`MODEL_TEAM.md`).

**Team:** Gemini 4 Neon (High) leads. Gemini 4 Helium (High) helps. Gemini 4 Helium (Medium) tests.

## Why it looks cheap (from the code)

| Hero | Hover | Cruise | Boost |
| :--- | :--- | :--- | :--- |
| Petrel | UAL2 shield idle | UAL1 jump loop, pitched 32° | slice of UAL1 swim loop |
| Tempest | jump loop | jump loop | jump loop |
| Skein | no hover | swinging: ninja jump idle | never boosts |

- Skein's fall after letting go uses that same ninja jump idle.

- `HeroRigAnimator` plays one full-body clip per state with a 0.15 s blend. There is no AnimationTree.
- Attacks use `play_once`, so shooting in the air replaces the whole flight pose.
- Swinging never turns the body toward the line. Only the right arm reaches for it.
- Wall running plays the upright ground sprint.
- Flight lean comes from turn rate and climb angle, not acceleration.
- Petrel's attack, takeoff and release animations are not sent to other players, who also only guess whether you are on the ground.

## Ragdoll today: not good enough

- A hero only ragdolls at an impulse of 24 or more. Colossus strikes push 24, 34 and 26 and fade with distance, so most hits do not qualify.
- When it does trigger, the body stays upright and loops a hit clip for 1.1 s, then pops back to hover.
- Heroes get no back-first tumble, no slam into rock or tree, and no time down.

## Design changes (they replace the original brief)

- **Bosses appear only when challenged**, at their lair. No timed early rise, no automatic spawn at 0% stability.
- Stability keeps draining while bosses are unbeaten. Kills restore it (table below).
- At 0%: Cataclysm, strongest beasts, and raids head for the home village. A run lasts 2 hours at most (`run_duration_s` 7200): unless the three bosses are dead by then, it is lost.
- Win by beating the three built bosses (Colossus, Hive-Lord, Rift-Archon). New bosses are optional challenges that restore stability.
- The 50% and 25% heralds become alpha beasts.
- **Dwarves are allies.** The run starts in their village. They mine aether (passive income), help build and upgrade the base, and fear the falling stability. Bosses oppress them.

## What ties the game together

One cause explains everything: the bosses leak corrupted aether. It mutates animals, wakes dinosaurs and hijacks old mechs. Dwarves mine clean aether, so protecting them is how you grow strong. Each region has one main threat: animals in the Wilds, dinosaurs in the Canyons, mechs in the Highlands, all of them mutated in the Rift.

**The loop:** leave the dwarf village, pick anything on the map, kill threats to restore stability, reclaim broken outposts, challenge a boss when ready.

**Outposts:** a broken village held by beasts. Clear it and dwarves rebuild it (broken model swaps to intact), mine more aether there, and give you a respawn and fast-travel point. Both get lost if a raid overruns it.

**Map and guide (little text):** `M` opens a map with icons for village, outposts, lairs, beast danger and meteors. Click to drop a waypoint shown as a light pillar. The dwarf elder's board shows three boss portraits with 1, 2 and 3 skulls: Hive-Lord, then Rift-Archon, then Colossus. Nothing is locked. Fighting out of order is harder and pays more. Lairs sit at distances that match this order. No tutorial pages; show one short prompt the first time something happens.

**Each boss kill gives a tool** that helps with the next fight, so the suggested order feels natural.

## Death, stability and contracts

Starting numbers, all in `game_config.json`, to be tuned by play.

| Event | Stability | Aether |
| :--- | :--- | :--- |
| Time passing | -0.5 a minute to minute 40, -1 to minute 80, then -1.5 (120 total) | none |
| Death | -6 solo, -3 in a full team | lose 15% of shared stash, at most 150 |
| Beast pack killed | +1, at most +0.25 per minute on average | drop |
| Alpha beast | +5 | large drop |
| Outpost reclaimed, first time only | +10 | raises mining |
| Boss | +20 | largest |

- **Respawn is just respawn:** at the village or nearest outpost after 5 s, with 5 s protection. The power-core run and Mark loss are removed.
- **Bleed out (co-op):** at 0 HP you are downed for 20 s and can crawl. A teammate revives you free. Bleeding out counts as a death. Solo dies at once.
- **The home village replaces the compound core.** If it falls, nobody respawns again: permadeath. Downed teammates can still be revived. Everyone dead loses the run.
- **Anti-spiral (main risk):** dying makes beasts stronger, which causes more deaths. A team pays the death cost at most once per 60 s, below 25% all restores are 1.5x, and beasts drop a stage once stability climbs 15 points above that stage's line.
- With no kills, stability hits 0 around minute 107.
- **Contracts:** multiply boss rewards, outpost rewards and score, never pack drops. Pinball +10%, Low-G +10%, Rapid Collapse (start at 50) +30%, Glass Cannon +30%, Brutality (half core HP, double death cost) +40%, Double Feature +40%. Bonuses add up, capped at 2.5x. The lobby shows one big multiplier.

## Raids

- No threat beaten for 5 minutes: beasts raid the nearest outpost, with a 90 s warning on the map.
- A woken boss that is left alive (team wiped or fled) marches to the nearest village. It walks at least 4 minutes, shows on the map and can be intercepted; hurt it enough and it retreats to its lair.
- Outposts fall first. Raids and marching bosses reach the home village only when no outpost stands, and no boss targets it before minute 30.

## Joining and leaving

- A leaver's character, level and place are saved against a player token kept on their PC, so they get them back on rejoining. Leaving while downed counts as a death.
- A new player may take an empty place: they pick any hero nobody is using and start at the team's average Mark level. If all are in use, duplicates are allowed until six heroes exist.
- If the leaver's place was taken, they return as a new player when there is room (5 max).
- After the home village falls, a dead player stays dead on rejoin and nobody new can join.
- The host must stay. If the host leaves, the run ends.

## Combat

**Aim assist:** ranged shots bend slightly to the locked target. Axe, hammer and shield throws curve to it and return. Turn rate is limited, so fast targets can still slip. Weak points need real aim.

**Melee without bug-prone climbing:** melee heroes lock on and lunge to fixed anchor points on the boss, strike, and are thrown clear. No free standing on a moving body. They also throw their weapon. Melee does about double damage and breaks armour far faster; ranged fire, thrown weapons, Skein's lines and dodged heavy attacks all build stagger (scaled to team size) until the boss drops to a knee, opening the melee window. The host checks each lunge against the anchor.

**Boss brains:**
- Aim ahead of the hero in all three directions, with some error (today only along the ground).
- Homing missiles with a limited turn: dodge by boosting and turning hard, breaking line of sight, or shooting them down.
- Pick attacks by what heroes do: missiles for flyers, shockwaves for ground fighters, a swat timed against melee lunges.
- Every heavy attack is signalled at least 0.8 s ahead and leaves a punish window after. Nothing is unavoidable.

**Dismemberment:** enemies only. Beasts lose legs, tails, heads and horns, then limp or crawl and bleed out. Mechs drop parts. Boss armour and limbs break off as weak points. Heroes keep their limbs. Keep it on the host, cap flying pieces at 32 and respect the gore setting. Prove it on one wolf first: shrink the cut bone behind a stump cap and throw a ready-made limb.

**Random maps (later):** keep the seed-based world. Every asset now ships with size, door direction, colliders and region tag, so a generator can place villages, lairs and outposts later. Build it after Pass 12.

## Order (each gate must pass before the next)

| Pass | Work | Gate |
| :--- | :--- | :--- |
| 0. Models, first slice | One house and one animal. The rest of the model list can run any time before Pass 7 | Josef approves renders |
| 1. Animation spine | AnimationTree, upper-body attack layer that aims while boosting, takeoff, freefall and landing states, pose-authoring step, sync animation events and on-floor state | Shooting mid-flight keeps the legs flying |
| 2. Flight | Real flight poses, acceleration tilt, camera lag, speed FOV, whoosh, dust, 2–3 variants of idle, takeoff and landing | **Josef plays 5 minutes** |
| 3. Swing and wall run | Body aligns to line, alternating hands, backswing/bottom/release poses, 3 release tricks, freefall, wall tilt | **Josef plays 15 minutes** |
| 4. Superhero hits | Back-first tumble, slam, down 1.5–2.5 s, get-up | **Josef judges a test-world Colossus hit** |
| 5. Clean screen | Smaller HUD, calmer effects, bosses stand out | A screenshot mid-fight reads at a glance |
| 6. Survival rules | Bleed out, death costs, stability and aether numbers, contract multipliers, a headless 2-hour simulation | Simulated good, average and poor teams get different endings |
| 7. Beasts | Model team's animals, stalk/charge/pounce, 3 stages, dismemberment | Stage 1 scary and beatable, stage 3 clearly worse; limbs come off cleanly |
| 8. World and dwarves | Villages, dwarf start, mining, base help, outposts, new respawn points, raids, map and waypoints, distance culling | 60 fps on RTX 3060 at 1600x900, no hitch over 80 ms |
| 9. Combat and bosses | Aim assist, melee anchors and lunge, boss brains, lairs, marching bosses, guide board, boss tool rewards, unused boss rigs | **Josef judges one boss fight as a flyer and as a melee hero** |
| 10. Animation polish and heroes 4–6 | Combo cycling, hit reactions, Ringwright, Rootcaller, Hexhand, Skein speed damage | No move looks identical three times running |
| 11. Co-op | Leave, rejoin and sub-in; two-PC session with launches, beasts, lairs, revives | A full run on two PCs, including one leave and rejoin |
| 12. Fun check | Balance, run length | 2-hour cap feels right, or shorten |

**Clean screen (Pass 5):** banner from 58 pt to about 30 pt and higher up; at most 2 companion lines and 2 ticker lines, smaller; hide key hints after the first minutes; fade HUD parts that are full or idle. During a boss fight dim and desaturate the surroundings, thin weather and bloom, hide the ticker, add an outline on the boss and clear ground warnings for its attacks. Bosses already have a rim, halo and light, so adding more glow is not the fix.

**Dwarves (Pass 8):** mining runs on the host with rates in `game_config.json`; upgrades raise the rate. Raids can halt mining until defended. Low stability slows them. No escorting or micromanaging.

**Bosses (Pass 9):** add one at a time: Siege Chieftain (`orc_male`), Imp Swarm Captain elite (`puglin` at 3x), Aegis Titan (`orc_male` reskin), then one dinosaur and one mech. Use the unused clips and FBX sets listed in `ASSET_REUSE_PLAN.md` (melee, throwing, spellcasting) so no two bosses move alike.

**Hit rules (Pass 4):** every boss hit is tagged `launch`, `stagger` or `chip` in data. Do not rely on the impulse threshold. Keep the capsule controller and drive the tumble with animation and body rotation; no physics-bone ragdoll on players. Only small props break; large ones stop you. Send hit direction and launch, impact, down and get-up phases to other players. Recovery and immunity prevent stun-locks.

**Beast stages (Pass 7):**

Stage rises as stability falls and drops only after a 15-point recovery. Send it to other and late-joining players.

| Stage | Stability | Look and behaviour |
| :--- | :--- | :--- |
| 1 | above 50% | 1.0x size, glowing eyes, stalks in small packs, howls before attacking |
| 2 | 25–50% | 1.25x, bone or crystal growths, charges and pounces |
| 3 | below 25% | 1.5x, heavy growths, aura, knocks you down |

**Not empty, not laggy:** keep a cap on live enemies (now 34 before player scaling), update far ones less often, instance repeated props, merge each building into one mesh, shrink the 400 m scatter cells so off-screen parts are skipped.

## Heroes (six for this plan)

Original characters: own names, looks and personalities, never copies of film or comic costumes. New heroes use existing bodies with bolt-on parts and reuse existing code. This replaces the hero 4–5 list in `ASSET_REUSE_PLAN.md` and `AGENTS.md`.

| Hero | Type | 1 / 2 / 3 | Q / E | Reuses |
| :--- | :--- | :--- | :--- | :--- |
| Petrel | ranged flyer | as built | as built | |
| Tempest | mixed | as built | as built | |
| Skein | kinetic melee | weak webs and body strikes; damage grows with speed | zip / slingshot | |
| Ringwright | ranged | ring volley / ring saw that returns / ring cage | ring guard / ring step | hammer throw and return |
| Rootcaller | ranged, nature | lift and throw / root snare / thorn burst | rock wall / launch foes up | tractor grab, destructible rocks and trees |
| Hexhand | mixed | charged talisman cards / explosive staff melee / card mines | vault / scatter burst | missiles and melee combo |

Skein change: damage scales with impact speed (capped), so a long swing into a kick is the big hit.
Rootcaller can raise a rock from bare ground, so it is never out of ammunition. Cap flying objects and sync them from the host.

**Later, after Pass 12:**

| Hero | Role | 1 / 2 / 3 |
| :--- | :--- | :--- |
| Waystone | sorcerer: portals, team buffs that combine with each hero | arcane bolts / portal pair / team ward |
| Lumen | beam specialist | steady beam that overheats / charged lance that breaks armour / beam that bounces off terrain |
| Rivet | armoured engineer | rivet gun / turret that takes 4 s to build and bosses can destroy / shock mines |

## Controls (Pass 5)

Keep only movement, mouse, `1 2 3`, `Q`, `E`, `R`, `X`, `F` and `Z`.
- `F` does whatever is in front of you: use, revive, grab or throw, finisher.
- Hold `Z` for the command menu and pick with `1 2 3`: team orders, then build, drop pod, barrage, recall. Tapping `Z` keeps the stance.
- Remove `V`, `G`, `B`, `T`, `U`, `H` and `C`. Update the key contract in `AGENTS.md` and the smoke test.

## Small fixes to include

- Pass 2: remove Petrel's back feathers in `build_petrel.mjs` (`buildOmega`, keep the chest lantern), then rebuild. No other redesign of current heroes.
- Pass 9: hitboxes stay simple. Heroes keep one capsule. Bosses keep one capsule plus a few boxes that follow bones, never mesh collision. Add a debug key that draws them, and size-check every boss.

## Who does what

Neon leads and owns shared scripts. Helium High takes only separate files (capture tools, build-script poses, effects, profiling). Helium Medium runs gates and frame captures after each pass. Rebuilding hero models needs the source assets, so run those steps on Josef's PC.

**Flight clip spike (Pass 2, one attempt):** try retargeting the unused Rokoko `IronMan_Flying`, `Superman_Flying` and `SuperHeroFlying_mixamo` FBX files. Check their licence before shipping them. If they do not come through cleanly, author key poses in the build scripts.

## Kickoff prompt for Neon

```
You are the lead gameplay animator and Godot 4.8 engineer on Aether-Game.
Read AGENTS.md, HANDOFF.md and CODE_PASSES.md. Do Pass <N> only.
You own the shared files. Give helpers only the separate files listed for this pass.
Make movement look weighty: anticipation, follow-through, landing, variety.
Derive poses from state, velocity and line anchor so remote players look the same.
Lean code, strict GDScript, tuning in game_config.json. Skip anything costly that barely changes what the player sees.
Keep decision.md (what you decided, for Josef) and log.md (state, for the next agent).
Finish when the pass gate is met and `npm run check` passes. Stage files by name (never git add -A), commit, pull --rebase, push, stop. Never wait for a PR or merge.
End with a short plain-text summary: what changed, what to play-test, what is still weak.
```

## Frozen until after Pass 9

Bosses beyond those listed in Pass 9, new biomes, new modes, Wall of Shame and cutscene polish, removing old Iron Man and JARVIS assets.
