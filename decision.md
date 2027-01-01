# Decision Log — Aether-Game Code Passes (Pass 1–12 + Wiring)

## Pass 1 (Animation Spine) + Wiring Phase A
- **AnimationTree architecture:** Built a programmatic `AnimationNodeBlendTree` (`base_trans` -> `upper_blend` <- `upper_trans`) inside `HeroRigAnimator` with `filter_enabled = true` on `upper_blend` targeting ONLY the 65-joint Quaternius upper-body bones (`spine_01..Head`, `clavicle_*`, `upperarm_*`, `lowerarm_*`, `hand_*`, fingers). Shooting mid-flight plays on `upper_trans` while `base_trans` stays on `flight_boost_hero` / `flight_cruise_hero` / `hover_hero`, so legs never break flight posture.
- **Pose authoring (`HeroPoseBank`):** Authored superhero keyframed poses at runtime using skeleton-space bone deltas (`local_rest * global_rest.inv * world_delta * global_rest`) so every 65-joint humanoid hero (Petrel, Tempest, Skein, and future Heroes 4–6) shares consistent character-space axes regardless of glTF bone roll.
- **Rokoko FBX flight spike:** Checked `assets/fresh untouched assets/Character Animations + Rig/Rokoko Free Mocap FBX 263/`. No shippable license file exists on disk (marked "Check terms — Skipped by default" in `LICENSES.md`), and Mixamo/HumanIK bone naming diverges from Quaternius 65-joint. Per `CODE_PASSES.md`, we author clean CC0/original superhero flight poses in `HeroPoseBank` instead.
- **Network parity:** Upgraded `PetrelHero.get_motion_snapshot()` to an 8-element array packing exact `on_floor`, `upper_active`, and quantized aim pitch in index 7 (backward-compatible with >=7 check in `NetManager._rpc_motion`), and added `broadcast_anim()` / `_rpc_anim_event` so Petrel's attacks, takeoffs, air-brakes, and slams replicate to remote peers.
- **Petrel back feathers:** Removed back feathers, forked tail, and dorsal mount box in `build_petrel.mjs` (`buildOmega`), keeping the 4 chest lantern slats; rebuilt & verified 3/3 vcol with all 9 sockets & 14 clips intact.
- **Wiring Phase A:** Wired `sfx_structure_manifest.json`, `structure_collapse.json` (34 buildings), `StructureController` (zero-allocation state swapping, LOD0 end = LOD1 begin, layer 2 colliders), `CollapseFx` (pooled GPUParticles3D, deterministic seeds), `AudioMixer` structure pool, and expanded `asset_catalog.json` to 435 roles / 539 paths.

## Passes 2–4 (Flight, Swing & Wall Run, Superhero Hits) + Pooled Ragdoll & Dismemberment Foundation
- **Pass 2 (Flight):** Added 3 variants each for takeoff (`takeoff`, `takeoff_b`, `takeoff_c`), landing (`landing`, `landing_heavy`, `landing_roll`), and idle (`idle_grounded`, `idle_var_a`, `idle_var_b`); acceleration-driven lean/bank; velocity-reactive `HeroCamera` lag (`<= 0.85 m`) and continuous speed-scaled FOV; low-altitude ground dust wash; speed-scaled procedural wind loop in `AudioMixer`; subtle radial speed lines on `VisorOverlay` at >34 m/s.
- **Pass 3 (Swing & Wall Run):** `SkeinHero` + `SkeinAnimator` now align body tilt to the swing line vector, alternate left/right hands (`palm_l`/`palm_r` + `HeroFlightModifier.grip`/`grip_l`, synced via `_rpc_line`), transition between `swing_back` / `swing_bottom`, cycle 3 broadcast release tricks (`trick_frontflip`, `trick_twist`, `trick_dive`), fall into authored `freefall` (no longer `NinjaJump_Idle`), and detect wall side (`-1/+1`) to play tilted `wall_run_l`/`wall_run_r`.
- **Pass 4 (Superhero Hits):** Replaced raw impulse threshold with data-driven `hit_tags` (`launch`/`stagger`/`chip`) in `game_config.json` (preserving `DamagePayload.to_dict().size() == 8`). Added 4-phase animation-driven capsule tumble (`HitPhase.LAUNCH` back-first -> `IMPACT` slamming against large solids while smashing small destructible props -> `DOWN` 1.5–2.5 s -> `GET_UP` 0.65 s -> 2.5 s anti-stunlock recovery immunity), synced via `_rpc_hit_phase` and motion snapshot bits 16–18.
- **Optimization & Dismemberment Foundation:** Pre-allocated zero-allocation `RagdollPool` (max 16, scaled by `Quality.ragdoll_budget()`), created pooled `DismemberPool` (max 32, auto-freeze settled limbs, respects `Quality.limb_budget()` & `GorePool.get_gore_level()`), standalone `DismemberModifier` (`SkeletonModifier3D`), and `beast_dismember.json` covering all 5 mutated species (60 verified paths, including IK paw cut bones).
- **Bug fix:** `NetManager._spawn_hero()` now propagates `_phase` via `hero.set_phase(_phase)` so swapped/late-joining heroes inherit active run phase instead of sticking in `LOBBY_DANGER_ROOM`.

## Passes 5–6 (Clean Screen, Simplified Controls, Survival Rules & 2-Hour Sim)
- **Pass 5 (Clean screen):** Banner reduced from 58 pt -> 30 pt and raised to `y = 92`; companion toasts capped at 2 lines (13 pt) and ticker capped at 2 lines (12 pt); ticker hides during boss fights; key hints auto-hide after 45 s; `VisorOverlay` fades idle/full vitals to 34% alpha; `EnvironmentController` dims exposure, desaturates surroundings, thins fog/motes and halves bloom during active boss fights; `BossBase` adds inverted-hull silhouette outline + `warn_ground()` high-contrast ground warning rings/discs.
- **Pass 5 (Controls):** Removed `V`, `G`, `B`, `T`, `U`, `H`, and `C` from `project.godot` (`finisher_v`, `tractor_grab`, `build_mode_toggle`, `protocol_orbital_barrage`, `call_sky_drop`, `recall_beacon`, and C-alias on crouch). Unified `F` handles drop, revive, throw, finisher, pickup, grab, interact, and shove. `Hold Z + 1 2 3` drives the 2-level command menu (Build / Support: Drop Pod, Barrage, Recall / Team Orders: Shock Fence, Prism, Ping). Added `map_toggle` (`M`). Updated `AGENTS.md` key contract.
- **Pass 6 (Survival rules & 2h sim):** `run_duration_s` raised to `7200` (2 hours). Implemented piecewise stability drain (`-0.5/-1.0/-1.5` per min), death penalties (`-6` solo / `-3` 5p, 15% stash max 150, 60 s team cooldown, 2x under Brutality), pack-kill stability cap (`+0.25/min` avg), `<25%` `1.5x` restore bonus, 15-pt recovery stage hysteresis, 50%/25% Alpha Beast heralds, and additive contract multipliers capped at `2.5x` (displayed as one big `REWARD xN.NN` badge in lobby). Removed Power-Core run & Mark loss in `MortalRespawn` in favor of 5 s respawn + 5 s protection (and 20 s crawlable co-op bleed-out with free `F` revive). Disabled timed early rise and auto-boss spawn at 0% (Cataclysm raids instead; bosses appear only when challenged). Verified via `aether/tools/survival_sim.tscn` (0-kill hits 0% at min 106.67; good=VICTORY, avg=CLOSE_VICTORY, poor=DEFEAT_VILLAGE_FALL).

## Passes 7–8 (Beasts, Animal Dismemberment, World, Dwarves, Outposts, Map & Culling)
- **Pass 7 (Beasts & Animal Dismemberment — Top Priority):**
  - Integrated all 5 mutated quadruped species (`wolf_mutated`, `bull_mutated`, `fox_mutated`, `husky_mutated`, `stag_mutated`) from `beast_dismember.json` into `EnemyBase` with 3 evolutionary stages (Stage 1: 1.0x stalk & howl; Stage 2: 1.25x bone/crystal s2 swap, charge & pounce; Stage 3: 1.5x heavy s3 swap, crimson rift aura & knockdown launch).
  - Wired host-authoritative limb dismemberment: maps hit position to nearest intact severable part (`leg_fl/fr/bl/br`, `tail`, `head`), broadcasts `_rpc_sever_part`, shrinks cut bones + IK paw bones to `0.001` via `DismemberModifier`, attaches stump caps, launches real pre-built severed limbs from `*_limbs.glb` via zero-allocation 32-cap `DismemberPool` (respecting `GorePool` level & `Quality.limb_budget()`), and drives living crippled states (limp 55% speed + 5%/s bleed, crawl 24% speed + 10%/s bleed, tail bleed, fatal decapitation).
  - Distance-LOD AI & animation optimization: far enemies (>65 m) throttle AI ticks to `Quality.ai_far_tick_s()` and skip separation; far `AnimationPlayer`s (>120 m) pause automatically.
- **Pass 8 (World, Dwarves, Outposts, Raids, Map & Culling):**
  - Added `DwarfAlly` (6 `e1-dwarves` roles, 12 embedded clips, mine/repair/cower/cheer + distance LOD), `OutpostController` (3 broken->rebuilt `f1-world-a` outposts with zero-alloc state toggle, layer 2 colliders, respawn/fast-travel unlock, overrun), and `WorldMapOverlay` (`M` toggle, biome rings, live icons, click-to-fast-travel on reclaimed outposts, click-to-drop `waypoint_light_pillar`, Dwarf Elder's Guide Board with 3 boss portraits in 1/2/3 skull order).
  - Placed Home Dwarf Village (`StructureController` cottages + 6 allied dwarves), 3 Outposts, 3 Skull-Ordered Boss Lairs (`lair_easy` Hive-Lord @ 235 m, `lair_hard` Rift-Archon @ 455 m, `lair_deadly` Ashen Colossus @ 645 m), `f3-water` shoreline props at `WATER_Y`, and `f3-sky` celestial props (shadows off) in `EnvironmentController`.
  - Host dwarf mining (passive aether scaled by reclaimed outposts, slowed <50% stability, halted during raids) + 5-min no-kill / 90-s warning outpost-first raids.
  - Tightened scatter culling cells (`PROP_CELL_M` 400->160 m, `DECOR_CELL_M` 130->90 m) scaled by `Quality.scatter_distance_scale()`, and expanded `Warmup` with beasts, dwarves, structures, and structure SFX streams.

## Pass 9 — Combat, Boss Brains, Lairs, Marching Bosses & 5 Optional Bosses
- **Aim assist & curving throws:** `HeroCombat.assist_aim()` bends ranged fire gently toward the locked/aimed enemy center (capped at `5.5 deg`, so fast targets can slip and boss weak points still require manual aim). `StormHammer` curves gently (`2.6 rad/s`) toward nearby ahead targets before returning.
- **Melee without bug-prone climbing:** `BossBase.get_melee_anchors()` provides bone-following anchor targets; `HeroCombat.try_boss_melee_lunge()` locks on, lunges in, invokes host-validated `BossBase.request_melee_lunge` (~2x melee damage & 2.5x armor-plate break), and ejects the hero safely clear (`_rpc_lunge_eject`). Ranged fire, thrown weapons, Skein lines, and dodged heavy attacks build team-scaled boss stagger until the boss drops to a knee (`6.5 s` punish window, `1.6x` damage).
- **Boss brains & homing missiles:** `BossBase.predict_target_pos()` leads heroes in 3D with bounded error; `BossMissile` has a limited turn rate (`2.1 rad/s`), loses lock when LoS breaks (>0.65 s), can be shot down (layer 8 `HitProxy`), or reflected via parry/flares. All bosses choose missiles for flyers, shockwaves for ground heroes, and a telegraphed `perform_melee_swat` against melee lungers.
- **Lairs, marching bosses & boss tools:** Bosses awaken at their lair via `F` (`RunDirector.challenge_lair`). Abandoned bosses march toward the nearest standing outpost (or home village only when no outpost stands and >= min 30) taking >= 4 minutes, visible on `WorldMapOverlay`, and retreat to their lair if dealt 15% HP while marching. Beating core bosses unlocks run tools (`storm_grapple`, `prism_lens`, `titan_core`).
- **5 new optional bosses:** Appended `SIEGE_CHIEFTAIN` (`orc_male`), `IMP_SWARM_CAPTAIN` (`puglin` 3x), `AEGIS_TITAN` (`orc_male` reskin + shield), `DINO_TYRANT` (`trex_boss.fbx`), and `MECH_OVERLORD` (`mech_george.gltf` PBR override) to `Roster.BOSS_KITS`. Core 3 bosses remain the win condition; optional bosses grant +20 stability & aether.
- **Simple hitboxes + debug draw:** `F7` (`BossBase.set_debug_hitboxes`) renders capsule + bone-anchor wireframes; `BossBase.audit_boss_size()` verifies bounded capsule sizing and zero mesh colliders across all 8 bosses.

## Pass 10 — Animation Variety & Heroes 4–6 (Ringwright, Rootcaller, Hexhand)
- **Combo cycling & hit reactions:** `HeroPoseBank` authors 3 upper-body combo clips (`attack_combo_a/b/c`) and 3 hit-reaction clips (`hit_react_l/r/back`). `HeroRigAnimator.next_combo_clip()` and `play_hit_reaction()` guarantee sequential variety across attacks and hits; `EnemyBase._play_varied_hit_react()` cycles 3 distinct flinch/knockback reactions.
- **Skein speed-scaled damage:** `SkeinCombat.speed_damage_mult()` scales kinetic damage from `1.0x` at rest up to `2.4x` at high swing/zip speeds across zip-kick, slingshot ram, and shockwaves.
- **3 new playable original heroes (6 total in `Roster.HERO_KITS`, append-only):**
  - **Ringwright** (`elf_female.glb` + orbiting gold/teal rings): Ring Volley / curving Returning Ring Saw / Ring Cage, Q Ring Guard, E Ring Step blink, X Grand Ring Barrage.
  - **Rootcaller** (`orc_female.glb` + stone/emerald bolt-ons): Lift & Throw (raises rocks from bare ground, host-synced & capped at 6) / Root Snare / Thorn Burst, Q Rock Wall (capped at 3), E Earth Launch, X Titan Rootquake.
  - **Hexhand** (`web_slinger_lod0.glb` reskin + arcane staff & orbiting cards): Charged Talisman Cards / 3-hit Explosive Staff Melee (with boss anchor lunge) / Card Mines, Q Arcane Vault, E Scatter Burst, X Wild-Card Storm.
- **Pack-skeleton hero rig support:** `HeroRigAnimator` automatically attaches `CreatureAnims` clips + clip aliases + fallback `BoneAttachment3D` sockets + `biome_rim` overlay for pack-body heroes (`elf_female.glb`, `orc_female.glb`), and `LobbyController` renders all 6 interactive armory bays.

## Pass 11 — Co-op Leave, Rejoin, Sub-in & Post-Village-Fall Rules
- **Persistent player token:** `ProfileStore.ensure_player_token()` generates and persists a per-PC token in `user://iron_aether_profile.json`.
- **Leaver persistence & downed-leave death penalty:** `NetManager.handle_peer_leave()` saves `{hero_pick, origin_tier, position, hp, augments, dead_after_fall, slot_taken}` against the leaver's token. Leaving while `DOWNED` calls `RunDirector.report_hero_death()` so quitting while downed cannot dodge death penalties.
- **Rejoin & sub-in:** `NetManager.register_peer_token()` restores returning players' hero, Mark level, position, HP, and augments when their place is open. New sub-ins pick an unused hero (`pick_available_hero`, duplicates allowed only when all 6 are in use) and start at the team's average Mark level (`get_team_average_tier()`). If a sub-in takes a leaver's slot/hero, the leaver returns as a new player when room (`< 5`) exists.
- **Post-village-fall & host disconnect:** After `DESPERATE_LAST_STAND`, dead leavers stay dead on rejoin (entering Overlord mode), new players are rejected (`village_fallen`), and host disconnect emits `run_completed(false, {"reason": "host_disconnected"})` to end the run cleanly.

## Pass 12 — Balance Check & Final Polish
- **2-hour cap verified:** `survival_sim.tscn` confirms the 120-minute cap (`run_duration_s = 7200`) produces clean separation across team profiles without altering starting tuning: `idle_zero_kills` drains to 0% at `106.7 min` (timeout at 120 min), `good_team` finishes all 3 core bosses at `65.0 min` (`VICTORY`), `average_team` scrapes through all 3 core bosses at `114.2 min` (`CLOSE_VICTORY`), and `poor_team` falls at `75.0 min` (`DEFEAT_VILLAGE_FALL`). Keep `run_duration_s = 7200` as the baseline until Josef's hands-on playtest.
- **Benchmarking & docs:** Extended `aether/tools/hitch.gd` with `beast dismember` and `house collapse` first-time hitch checks; updated `PLAN.md` and `HANDOFF.md` with complete Pass 1–12 evidence and Josef's hands-on playtest checklist.

# Superpass (2026-12-29)

## Stage 1 — Run rules
- **One place for the rules.** `scripts/world/run_rules.gd` holds clock, stability, beast stage, beaten bosses and neglect. The director, the simulator, late join and the save all use it.
- **The last boss wakes when challenged, not by itself.** When the seventh boss falls its lair opens and everyone is told. It is always ascended.
- **Abandoned fights end.** A boss with no hero within 150 m for 25 s marches on a reclaimed outpost (or the village after minute 30), or walks home. Home and alone, it goes back to sleep at full health, so missions and the neglect clock start again.
- **Neglect counts quiet time:** 15 minutes in which no boss is awake, never before minute 20. A boss on its way resets the clock.
- **Sieges run on their own clock** (one blow every 4 s, 120 damage), so a village falls with nobody watching: about half a minute per building, under a minute for the beacon.
- **Raids** last 75 s; raiders go for buildings unless a hero is within 9 m.
- **Fallen bosses vanish after 60 s** (not the Colossus), so late joiners and early players see the same world.
- **Drain:** bands doubled, rates halved, pack cap halved. With no kills at all, stability reaches 0 after 213 minutes.
- **The early-rising Colossus is gone.** Nothing but a smoke test used it since Pass 6.
- **Test world keys:** F1–F6 heroes, SHIFT+F1–F8 bosses, H hitboxes.

## Stage 3 — Islands, settlements, map
- **One plan per run.** `scripts/world/island_plan.gd` turns a random seed into biome regions, coast, lakes, sites, roads and heights. The host sends the plan, so late joiners build the same island. The save keeps the whole plan, so a later generator can still open an old run.
- **Wild shapes, fixed ground rules.** Outline, bays, lakes, relief and biome mix differ a lot per seed. Always true: village in the middle, all eight lairs, five settlements, every site joined by a walkable road, harder lairs further out, every one of the 34 buildings present.
- **Two assets are not placed,** with the reason in `IslandPlan.NOT_PLACED`: the village dwarf (spawned by the dwarf system) and the waypoint pillar (stands at the foot of a ping).
- **Buildings hold one state in memory.** The next damage state loads when the first hit lands.
- **M map is minimal** (asked for on 2026-12-29): the island, home, dots for settlements, coins for bosses. Names on hover, roads only when zoomed in. **An unmet boss is a question mark** until one of the crew comes within 110 m of its lair or it wakes; the whole crew shares the discovery and the save keeps it.
- **One ping per player**, in the colour of their hero: on the map, on the compass and as a beam in the sky. It ends when its owner removes it, comes within 9 m, or leaves.
- **Boss arrival shockwave cut from 750 m to 180 m:** it tinted the whole screen red for seconds.

## Stage 2 — Boss movement
- **No boss teleports.** Wind-up, travel, hit, recover: the host moves the boss, clients follow. Charges, leaps, dashes and blinks are real travel.
- **Every heavy attack is signalled for at least 0.8 s.** Hive well pulls and orbs went from 0.5–0.6 s to 0.8 s.
- **Canyon Tyrant and Mech Overlord shrank** to fit their hit capsules (they were 8x and 2.5x too large). Their pink plates are smaller too.

## Stages 4 and 5 — Saved run and server
- **One save, held by the host.** Hosting from your own game saves too. Quick test runs are never saved.
- **Your character follows you, not your seat.** Same player id: same hero, Mark, refits, health, place. Hero taken meanwhile: another hero, same Mark, only refits that fit it.
- **The clock stops only on the dedicated server** when it is empty. In your own game you are always there.
- **Beasts, weather and missions are not saved**; they come back by themselves. A titan that was awake is back in its lair at full health.
- **"Start a new run" keeps a save it cannot read** (renamed `.old`) and removes one it can.
- **A sixth player is told "room full"**, a wrong password, another version or a fallen village likewise.
- **Password goes over the wire as a hash, not encrypted.** Good enough for a room of friends, so `SERVER.md` says: no reused password.
- **Host leaves their own game:** the friends are sent to their lobby with a message. Handing the run to a friend was not asked for.

## Next pass: animation, impact, style, sky
- **Day clock is a function of run time and seed**, not a synced value: late joiners and old saves get the right hour for free.
- **One house shader instead of tuned materials** (`house_style.gdshaderinc`): lifts near-black paint, caps saturation, cools shadows, one roughness, one rim, no outlines. Source materials are shared, so draw calls stay the same.
- **Lit windows are found by paint colour** (`lamps` in `world_body.gdshaderinc`): the builders used one glass blue and one lantern amber, so no model had to be rebuilt.
- **Kits can name a `gear` set**: Ringwright, Rootcaller and the Siege Chieftain were bare pack bodies; they now wear the raider outfits, dyed. The armour shader skips textured skin, which it used to turn white.
- **Moon models retired** (`rift_moon`, `moon_eclipse`): the sky shader draws the moon.

## Next pass: plane and cooked armour
- **The plane is simulated by the host, riders by themselves** in the plane's own space, so a bad line shakes nobody off.
- **Plates break only on heavy hits**, one at most every three seconds, first cracked, then gone. Swarms alone never undress anybody.
- **The tally is never a handicap.** Losing plates is for one life, looking burnt is for the session.
- **A player reports their own tumbles, the host counts everything else.** Reports are limited to a list and a maximum each, so a broken client can only make its own card silly.
- **`F` on a downed friend still revives**; the punt needs `SHIFT` there. A rescue must not turn into a joke by accident.
- **A punt is never deadly**, not even without armour.
- **A friend's small splash no longer throws a hero in a suit** (below 20 m/s it only nudges).
- **No kick in the animation packs:** the punt uses the start of the slide until there is one.

# Feel Pass + Addenda 1–3 (2026-12-30, branch `feelpass`)

## Unified Feel Spec (`aether/data/feel.json`)
- **One weight grammar across all 6 heroes, enemies, bosses, and props:** five data-driven tiers (`light`, `medium`, `heavy`, `titan`, `finisher`) in `aether/data/feel.json`, read by `HitFeel` and `PhysicsImpactBus`. Each tier defines attacker+target hit-stop (never global `Engine.time_scale`), camera kick, camera shake, flash, hit-react length, spark/debris counts, ragdoll/gore eligibility, and layered SFX gain. Telegraph minimum stays `>= 0.8 s`.
- **Effects variety (Stage 4):** routine small hits stay crisp/restrained; launches, boss slams, finishers, executions and `heavy`/`titan`/`finisher` hits fire full ragdoll/dismemberment/gore with per-target cooldowns (`gore_cooldown_ms = 380`, `ragdoll_cooldown_ms = 450`) keeping `RagdollPool` (16) and `DismemberPool` (32) zero-alloc.

## Unified Six-Hero Contract (`1 / 2 + X`) & Mechanics
- **No legacy `Q/E/R/Z/3` holdout:** all six heroes (Petrel, Tempest, Skein, Ringwright, Rootcaller, Hexhand) share one simplified contract: `1 / LMB` (precision/primary or Web Line), `2 / RMB` (AOE/control or Web Strike), `X` (ultimate tap only + visual/audio ready alert via `GameEvents.hero_ultimate_ready_changed`), `F` (interact/revive/grab/finisher), `M` (map), `Esc` (pause in singleplayer + Field Commands for build/support/orders).
- **Hero identity:** Petrel double-Space in flight cuts thrusters into a three-point `superhero_landing` dive; Tempest uses clean forward hammer drives (`tempest_drive_a/b/heavy`, zero flourish) and upright storm-god flight (`tempest_hover/cruise/boost`, steady forward hammer); Skein single-tap mid-air `Space` swings on a 72 m pendulum with balanced Web Line / speed-scaled Web Strike (`1.0x–2.6x`) and no global `Engine.time_scale`; Ringwright (`Alt` Ring Step Blink), Rootcaller (Double-Space Stone Hover + Earth Launch), Hexhand (`Alt` Arcane Vault + non-clipping `hex_staff_*` / `card_flick_*`). Real `punt_kick` replaces the slide stand-in; stronger `hit_react_*` clips; upright humanoid titan stagger.

## Sandbox Arena, Scaling, World, Airfield & Plane
- **Respawn / load-in fix (Stage 0):** synchronous collider re-enable, `safe_ground_y()` terrain+floor resolution, respawning early-return in `_physics_process`, real-time terrain floor clamp, and plane exclusion in `ground_point()`.
- **Sandbox (`npm run sandbox` / `--sandbox`):** flat 520 m layer-1 arena (`WorldGenerator.generate_sandbox_flat`) so terrain attacks work natively, perimeter swing pylons, instant 6-hero switch, Mark/auto-level, targets/Colossus, tuning-lab training dummy with live DPS & damage numbers, cooldown reset, sky cycle; never writes saves.
- **Enemies & "helplessness that scales" (Stage 3):** `MOB_CAP` 34 → 12, packs 1–3 with wider spacing, higher individual HP, small-enemy damage roughly halved; `match.player_scaling` keeps `mob_density` flat/down (`1.0 → 0.8`) while scaling `hero_damage_mult` down (`1.0 → 0.45`), `boss_hp` up (`1.0 → 4.2x`), and `hero_damage_taken_mult` up (`1.0 → 1.52x`).
- **World, Home Village, Airfield & Plane (Addendum 2):** cleared stray 420 m monolith columns and 700 m ping sky beams; added exactly one red active-boss sky beacon (`RunDirector.get_active_boss_beacon_pos()`) mirrored on HUD compass, edge markers, and cohesive parchment `WorldMapOverlay`; replaced walled sci-fi compound with open-air Living Village Square + Dwarf Smithy repair bench; bumped `IslandPlan.VERSION` to `3` (v1/v2 loaders preserved) with wider village flat radius (62 m), +12 village dwarves, and level paved runway airfield + 4 ground crew directly in front of home (`z = 114`); upgraded `DwarfPlane` with persistent throttle, energy coupling, bank-to-turn, stall warning, and pilot instruments.

## Front-End Lobby, Loading, HUD, Pause & 10 Local Saves (Stages 5–7 & Addendum 3)
- **HUD:** run timer removed; keeps health, shield/energy, map, stability, aether, compass + red boss marker, and pulsing `ULTIMATE READY [X]` alert. Smooth damped `HeroCamera`.
- **Lobby & Loading:** Fortnite/CoD-style 3D hero-stage lobby (`title_screen.gd`) reading `hero_cards.json` + 42 procedural `IconKit` icons, party occupancy strip, Continue / New Run / Load Game / Sandbox / Walk Village / Stats / Settings / Quit (no forced continue modal), plus designed `LoadingScreen` with progress & tips.
- **Singleplayer Pause & 10 Local Saves:** `Esc` pauses solo (`NetManager.set_singleplayer_paused`, never pauses co-op/server) with Field Commands and 10 local `user://sp_slot_NN` cards (`RunSave` + `SaveSlotPanel`), independent of host `run_save` and preserving `run_save_v1.dat` compatibility.

## Feel Pass Cleanup (2026-12-30, branch `feelpass`)
- **Author hero pose overrides *after* `HeroMotion.fill()`:** calling `HeroPoseBank.author_overrides()` after `data/hero_moves/*.json` loads ensures UAL stand-ins never silently replace authored superhero poses (`punt_kick`, `hit_react_*`, Tempest drives/calls, Rootcaller flight/casts, Ringwright cage/dives, Hexhand staff/cards, Skein swing release/knockdown).
- **Procedural `BeastPoseBank` for FBX/glTF creature fixes:** Z-up dinosaur rigs (`Apatosaurus`, `Stegosaurus`, `Triceratops`, `Velociraptor`, `Parasaurolophus`, `trex_boss`) and IK-footed grazers (`Alpaca.gltf`, etc.) are patched deterministically at load time via `BeastPoseBank` rather than editing third-party source assets under `assets/fresh untouched assets/`.
- **Deterministic `npm run check` scheduling (not raised budgets):** `run.mjs` now runs `parse_check` fail-fast, runs timing-sensitive `smoke lobby` solo, and caps the remaining `rules` + 5 smoke parts to a 2-worker pool so CPU contention no longer causes spurious world-generation or villager-sleep timeouts while keeping all budgets intact.
- **Zero-alloc `GorePool` pre-warm + burst cap:** pre-allocating gib/mist pools on client `_ready()` and capping per-frame bursts (`4` bursts / `10` gibs per frame) keeps worst-case `mass death` frames well under 40 ms on `hitch.tscn` (31.4 ms vs 97.8 ms before).
- **Single red boss marker & unobstructed cutscenes:** `WorldMapOverlay` mirrors `RunDirector.get_active_boss_beacon_pos()` as the sole red active-boss marker, `_boss_beacon` hides while `CutsceneDirector.is_playing()`, and cutscene title/subtitle sit strictly inside `BAR = 0.12` letterbox bands.

## Host Concurrency & Render Queue (2026-12-30)
- **No fixed worker/render caps; use the machine-wide `gdq` queue.** Host: RTX 3060 12 GB, i5-10400F 6c/12t, 32 GB RAM. Worker teams may be as large as independent owned-file slices justify (DeepSeek V4.1 Flash 1214 High on `opencode-go/deepseek-v4.1-flash` or `vercel/deepseek/deepseek-v4.1-flash-1214`, `variant: high`), each self-verifying; renders/reels/QC go through `gdq` (`qc_run.sh`/`qc_batch.sh`, `gdq --path aether ...`) with no project slot locks. `gdq`: no fixed job-count/burst caps (0 = unlimited), **GPU ceiling 90 %**, 800 MB VRAM / 3 GB RAM safety reserves, shared busy sample, CPU % gating for CPU jobs only, 1500 MB cold estimates; `VIP=1` only for timing runs; imports stay serialized. QC wrappers set `GDQ_FPS=0` for frame-stepped batches (12 final sheets: 3.7 s one-process batch vs 5.3 s at 60 fps vs ~41 s serial).


## Tempest Deep Pass (2027-01-01, branch `tempestpass`)
- **The host owns the Odinforce.** A client only asks (`_rpc_request_odinforce`); the host starts it, deals the shockwave, counts kills and damage towards more time (hard cap) and ends it. `late_sync` shows it to whoever joins in the middle. Camera and hit-stop stay local; `Engine.time_scale` is never touched.
- **One effects library, `StormFx`.** All of Tempest's lightning goes through it, and `VfxManager.lightning()` now uses it too, so other lightning in the game looks the same. Nothing is drawn on a dedicated server or headless.
- **The helm is an event.** He goes bareheaded with a circlet; HeroPlates' generic cap and rocket pack are replaced for him only, and both still count as plates that can be lost.
- **Sounds are committed only when their sources allow it.** The old audio pack has no licence file, so the storm bank uses none of it.
- **`storm_boulder.gd` stays:** Rootcaller throws it.
- **Left alone:** the thick white boost ring is shared by all six heroes.
