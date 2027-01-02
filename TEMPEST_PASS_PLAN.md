# TEMPEST (THOR) PASS — REVISED PLAN (after Gemini 4 Neon High review, 2027-01-02)

Baseline: `main` @ `0ab5e4c` — **already includes the full Petrel iteration** (`1a198ac` pass, `55de469` / `2b8e023` iteration) and its shared-file changes (`hero_rig_animator.gd`, `hero_combat.gd`, `hero_flight_modifier.gd`, `hero_camera.gd`, `hero_kit_resource.gd`, HUD/visor, `PetrelCombat`/`PetrelPoses`/`PetrelAnimator`/`PetrelMissile`). No rebase pending; do not regress any Petrel win. **Petrel iteration was not fully gate-tested** (full `npm run check` / `server:test` / general hitch / two-player stopped early; wildlife smoke check can flake on a stasis-frozen test wolf) — run a clean baseline first to tell pre-existing flakes from regressions.

Scope: Tempest / `STORM_BREAKER` (Roster slot 1) only, plus the shared enemy-ragdoll fix. `AGENTS.md` rule 10 for Tempest's keys is unchanged (WASD/Space/double-tap flight/Shift/LMB/RMB/Q/E/X/F; only Q/E behaviour/copy changes). Roster slot order unchanged (network ids safe). `GameTypes.AugmentType` entries are never removed (network/save indices).

**Test surface:** `npm run sandbox` (flat arena tuning lab) + Test World (`npm run dev`) + `tools/tempest_reel.tscn` + headless checks via `gdq`. **`npm run combat` does not exist on `main` @ `0ab5e4c` — do not depend on it** (if it appears from another session, it is optional). Renders/reels/QC/headless tests go through the machine-wide `gdq` queue.

Josef's direction: **Thor from Infinity War** — heavy, catastrophic, storm-god power fantasy, OP-feeling and very fun — but **not so strong he is the only hero picked**; keep the boss/elite single-target bruiser fantasy, control crowd-clear with pierce falloff + capped multi-target knockback, and keep the other five fun/viable and co-op bosses a threat. He needs **a lot of new flight animations** on par with the Petrel iteration (`PetrelPoses`/`PetrelAnimator`), not three placeholder clips.

---

## Gemini 4 Neon High review — folded in (it has authority)

Verdict was **needs revision**: right creative target, but the first draft had 7 code/architecture traps and stale assumptions. All 12 binding decisions, the defer/cut list and the revised stage order below are Gemini's and are binding; deviations only where simpler/better, noted with reason. **Josef's answers at the bottom override Gemini on four points** (axe-flight/jump rule, Q/E names, Odinforce charge/duration/Q-E amp, audio picks) — those are already folded into the sections.

### Factual traps confirmed against code (fix or account for in the stages)

1. **`StormFx.storm_sky()` darkens every peer's screen globally** (`storm_fx.gd:340-360`, called from `_rpc_storm("call")` at `tempest_combat.gd:260`): it spawns a fullscreen `CanvasLayer` `ColorRect` (`PRESET_FULL_RECT`) on every client. Reusing it for Q dims every co-op player island-wide and stacks with Odinforce → must become **local-camera-radius-scoped** (`local_camera_radius_m = 35 m`); never a global co-op screen dim.
2. **`TempestAnimator.update_pose()` overwrites axe grip every frame** (`tempest_animator.gd:114-120`): lerps `_hammer.rotation` to `Vector3(-0.34, 0, 0)` gliding / `Vector3.ZERO` grounded. Edge-first grip must live on a child/pivot (`AxeGripPivot`) or compose with a `const GRIP_BASIS`, not on the node rotation `update_pose` owns.
3. **`StormHammer` has three undocumented blockers for piercing & indefinite embed** (`storm_hammer.gd:21, 94-112, 166-178`): `LIFE_S = 8.0` auto-catches/frees at 8 s regardless of embed; `intersect_ray(..., 1 | 2 | 8)` hits layer-8 enemies and truncates `to = hit["position"]` on the first mob (breaks piercing), while `&"boss"` is absent from the enemy sweep loop; `_model.rotate_object_local(Vector3.BACK, ...)` spins unaligned with `_course` (flat/sideways flight look).
4. **Plan is stale on Petrel merge, `npm run combat`, and `hero_rig_animator.gd` lines**: Petrel iteration is already merged on `main` (`0ab5e4c`, un-gated); `npm run combat` does not exist; landing-freeze check is `_clip_for()` lines `817-842` (line **840**), not `~924`.
5. **Unmentioned hold-Space `sky_leap()` & auto-recall on flight takeoff** (`tempest_hero.gd:48-85`): `_handle_jump()` still charges hold-Space `sky_leap` (44 m/s) separate from `E`, duplicating the old Sky-Leap identity; `_toggle_flight()` takeoff unconditionally calls `recall_hammer(true)`, which will rip an intentionally embedded axe out of a boss/wall. Also `_toggle_flight()` while flying calls `start_superhero_landing()` — keep double-tap flight behaviour unchanged unless it conflicts with embed/recover (confirm in playtest).
6. **Unchecked multiplicative Omega DPS bomb** (`tempest_combat.gd:68-72, 319-426, 446-454, 650-675`): `forge_mult [1.0, 1.5, 2.2]` × `_send_crescent` (6 × 95 = 570 overlapping boss hits) × `storm_edge` chains × Odinforce (1.35× dmg, 1.25× atk speed, up to 28 s) ≈ ~1,350 sustained DPS vs Petrel ~85-150. Crowd pierce falloff alone won't stop boss melting.
7. **LMB hit-frame desync, interrupt leak & stale fallback reads** (`tempest_combat.gd:366, 431-443, 582-584`, `storm_breaker_kit.tres`): `SWING_HITS [0.17, 0.19, 0.38]` are fixed-second timers unscaled by Odinforce attack speed and never cancelled if Tempest casts Q/E/X mid-swing; `storm_fist()` / `catch_hammer()` read `game_config.json` instead of `grit.json`; `storm_breaker_kit.tres` has stale `ultimate_id = &"orbital_strike"`, old tags and old `controls_hint`.
8. **`TempestCape` dead air solver & missing behind-body barrier** (`tempest_cape.gd:147, 513-528`): line 147 sets `_set_air = _set_ground` (disables rooted flight solver); `_collide()` computes chest/axis vectors without clamping particles behind the torso — new banked/diving poses will clip cape through chest.
9. **Confirmed real bugs** (diagnosed correctly): landing legs freeze (`hero_rig_animator.gd:840` returns `_loco_clip` before velocity check), MK1 maul switch (`tempest_animator.gd:29-30`), `pins` gated to MK2 (`tempest_combat.gd:506`), ragdoll stagger-fly / mid-air AI release (`enemy_base.gd:1139-1151, 1253-1264`; `ragdoll_pool.gd:105-167, 225-235`).

### Defer / cut list (do NOT spend time on this pass)

1. **Cut hold-Space `sky_leap()` on Tempest** (`tempest_hero.gd`): keep normal jump + double-tap flight only; `E` owns the leap-slam. Removes duplicate input confusion.
2. **Defer custom Omega axe geometry**: try `tempest_alt_axe_head` once; if it doesn't drop in cleanly in <15 minutes, ship MK1/MK2/Omega via `storm_axe_lod0.glb` + `storm_crown` + `tempest_weapon.gdshader`.
3. **Defer single-energy-bar reactor conversion**: keep Tempest on base `HeroCombat` energy/heat (do not port Petrel's no-heat reactor or visor HUD).
4. **Cut dependency on `npm run combat`**: use `npm run sandbox` + `--test-world` for all tuning and captures.
5. **Defer shared white boost ring & hand-authored rune textures**: leave shared boost ring and procedural shader runes untouched.
6. **Odinforce scope:** do Josef's approved changes only — charge-to-earn (passive + damage dealt, ~4-5 min between sessions), longer duration/cap, massive Q/E amp with color shift + damage boost — and no other Odinforce mechanic rewrites; the host-authoritative damage/extension loop stays intact.

---

## Locked outcomes

- **Vibe: Infinity War Thor.** Storm-god power fantasy — heavy, catastrophic, OP-feeling, very fun — but **not the only pick**: balance numbers in §10 keep solo/2P boss time near Petrel and pack clear ~10-15% faster at melee risk, not 4-8×.
- **Weapon: always an axe** from MK1. Remove the maul from Tempest (`weapon_path()` always returns `AXE`); leave `storm_hammer_lod0.glb` in `shared_attachments/` untouched for a future hammer unit/boss.
- **LMB edge-first:** cutting edge leads every swing; axe never clips head/cape. 2 crisp recoil variants max (no extra LMB clips beyond `drive_a/b/heavy`).
- **Animation overhaul (incl. full flight set):** no T-pose in flight, movement or sprint; real walk/jog/sprint + full Tempest flight/hover set (§1b) in a dedicated `TempestPoses` + expanded `TempestAnimator`, using `PetrelPoses`/`PetrelAnimator` as the pattern; landing legs unfreeze; subtle attack lightning aura.
- **Throw:** straight crosshair aim + tiny soft assist (~11.5°), heavy throw/hit/catch weight, **realistic accelerating flight** — leaves the hand at launch speed (inheriting hero velocity), accelerates up to a capped max speed (Mjolnir-style: heavy start, pulls away, hits like a max-speed hammer), return also accelerates from a dead stop to its cap; pierces light mobs with falloff, embeds in bosses/walls/floor/structures until **LMB or RMB** recall; no auto-return; one axe; co-op synced. **Jammed embed weight:** impact velocity × surface hardness sets a jam depth (0–1); tap recall takes `base + jam × max` (~0.18–1.5 s) with visible wrench/tug, hold RMB speeds it up, Odinforce rips it out ~4× faster; deeper jam = longer without flight (see §3).
- **Ragdolls actually work (global, behind config flag):** launched/flung mobs ragdoll, never return to walking mid-air; wall and fall impacts damage/kill and credit `hurled_by`.
- **Q (new): "Storm Lance"** (name confirmed by Josef) — frontal storm bolt replacing Stormcall (windup + localized darkening + forward cone/lance + branching arcs + stun/knockback + scorch + shock).
- **E (new): "Stormfall"** (name confirmed by Josef) — short sky jump then axe driven straight down into ground lightning (radial AoE + forward ground waves/arcs, stun/knock-up), replacing Sky-Leap charge/crater. Hold-Space `sky_leap()` cut.
- **X Odinforce — Josef's revision (overrides Gemini's Odinforce numbers):**
  - **Harder to earn:** X is no longer energy-cost + 24 s cooldown. A host-authoritative **charge meter** fills from **damage dealt** plus **passive time**, targeting **~4-5 minutes between Odinforce sessions** in active play (pure passive ~10 min). Charge resets on activation. Existing ultimate-ready alert/HUD reflects charged state. Damage dealt also still feeds the existing in-state kill/damage extension loop.
  - **Lasts longer:** base duration up (`odinforce_duration_s` 11 → **16 s**), hard cap up (`odinforce_max_duration_s` 28 → **36 s**); kills/damage extend as before.
  - **Q & E become massive in Odinforce:** while active, Storm Lance and Stormfall get dramatically bigger/brighter VFX, a **color shift** (blue-white → gold/white-hot storm palette) and a **damage boost** (`odinforce_qe_damage_mult`, e.g. 1.5×). Odinforce global damage mult stays 1.35 (uptime is now much lower); attack speed/speed/defense/regen unchanged.
  - Host-authoritative state, late_sync, not saved — same isolation as today. No single-energy-bar or Petrel visor port.
  - **Axe requirement:** Tempest cannot fly without his axe. If the axe is embedded/away, a double-tap Space does a **normal jump only** (no flight, no auto-recall); takeoff no longer rips the axe home.

---

## 1. Animation — diagnose before authoring (FIRST)

1. **T-pose diagnosis (check in this order):**
   - On the live Tempest instance print `_player.has_animation()` for `tempest_hover`, `tempest_flight_cruise`, `tempest_flight_boost`, `walk`, `jog`, `run_sprint`.
   - Check AnimationTree node/clip names match what `_flight_clip_for()` / `HeroMotion` returns; missing clip silently falls back to rest pose/T-pose.
   - Check `HeroPoseBank` bone track paths resolve on Tempest's skeleton path/root prefix.
   - Check `HeroPoseBank.author_overrides()` running after `HeroMotion.fill()` isn't replacing with a partial/arm-only clip.
   - Movement/sprint/flight all showing the same T-pose points to one clip/library/path failure, not stiff art. Fix plumbing first, then author.
2. **Landing legs freeze:** `hero_rig_animator.gd:_clip_for()` line `840` returns `_loco_clip` while `now < _loco_until_ms` before checking ground velocity, so landing clips lock legs while the body slides; `storm_breaker.json` overrides `landing`. Fix with **one guarded branch**: cancel `_loco_clip` (`landing`, `landing_heavy`, `landing_roll`) when `on_floor` and horizontal speed > `1.5 m/s` (or only hold when standing still). Preserve Petrel's guided-fall/superhero-landing contract and re-run `petrel_pass_check` immediately.
3. **Author ground/combat clips only after plumbing works:** full-body Tempest locomotion (idle, walk, jog, sprint with axe held clear of head/cape), replace `is_brawler` arm tweaks (`hero_pose_bank.gd:74, 124, 130`) with proper Tempest-specific clips, retune `tempest_drive_a/b/heavy` edge-first, `throw_windup_release`, `recall_catch`, `q_windup`, `q_blast`, `e_jump`, `e_slam`.

### 1b. Flight & hover animation overhaul (Petrel-parity; `TempestPoses` + `TempestAnimator`)

**Current state:** `TempestAnimator._flight_clip_for()` only selects `tempest_hover` / `tempest_flight_cruise` / `tempest_flight_boost` built as 3-key sway loops in `HeroPoseBank` (`317-333`); `_uses_authored_flight()` is already false for `STORM_BREAKER`; `TempestHero._fly()` (`tempest_hero.gd:88-94`) forces flight through `FLIGHT_CRUISE`/`FLIGHT_BOOST` with no `HOVER` state, no `S`-brake in boost, and no strafe/climb/dive telemetry for the animator.

**Decisions:**
- Create `aether/scripts/player/tempest_poses.gd` mirroring `petrel_poses.gd`; strip `is_brawler` hacks from `hero_pose_bank.gd`; expand `TempestAnimator` to select by state + velocity decomposition; drive banking, lean, accel-pitch, limb drag and head-look via existing `HeroFlightModifier` (`bank`, `lean`, `accel_pitch`, `drag`, `look_way`).
- Add `S`-brake support in `TempestHero._fly()`, expose velocity decomposition (forward/strafe/vertical/turn-rate) to `TempestAnimator`; keep double-tap flight inputs/behaviour unchanged.
- Restore behind-body torso barrier in `tempest_cape.gd:_collide()` and re-enable/repair the rooted air solver (line 147 currently aliases ground solver); verify no cape flip/crumple/wrap in bank/dive/cruise/boost (previous GPU cape round was rejected for that).

**Exact clip set (author + wire + vision-gate; `tempest_*`):**

| Group | Required clips | Silhouette / axe & cape rule |
| :--- | :--- | :--- |
| **Hover (loop)** | `hover_a` (commanding scan), `hover_b` (weight shift), `hover_c` (axe-guard stabilize), `hover_strafe_l`, `hover_strafe_r`, `hover_back` | Upright storm-god stance, slight torso counter-lean, axe held high-guard clear of head/cape |
| **Cruise (loop)** | `cruise_fwd`, `cruise_bank_l`, `cruise_bank_r`, `cruise_climb`, `cruise_dive`, `cruise_strafe_l`, `cruise_strafe_r` | Pitch scale `0.22` (upright/heroic, not Petrel's horizontal dart); axe angled forward-right |
| **Boost (loop/one-shot)** | `boost_charge` (axe-forward thrust), `boost_bank_l`, `boost_bank_r`, `boost_surge` (entry kick), `boost_brake` (hover-catch flare) | Full storm-god lance silhouette, left fist back, axe cutting edge forward, cape streaming |
| **Transitions** | `takeoff_launch`, `hover_to_cruise`, `cruise_to_boost`, `land_recover`, `crash_recover` | Clean blend windows (0.12-0.22 s); `land_recover` exits immediately at `horiz_speed > 1.5 m/s` |
| **Ground & combat** | `idle`, `walk`, `jog`, `sprint`, `drive_a` (cleave), `drive_b` (backhand), `drive_heavy` (overhead), `throw_windup_release`, `recall_tug`, `recall_catch`, `q_windup`, `q_blast`, `e_jump`, `e_slam` | Edge-first axe arc on all 3 LMB hits; `recall_tug` = arm out, torso braced, foot slide toward embedded axe (hold = stronger pull); zero head/cape clipping verified on front/right/top sheets |

- Additive velocity/accel/bank/aim layers; no T-pose/head/cape clipping; vision-gated reel/frame sheets inspected before acceptance.

---

## 2. Axe look, grip and progression

- **Drop maul:** `TempestAnimator.weapon_path()` always returns `AXE` (`storm_axe_lod0.glb`); thrown copy also axe; `storm_fist` still used while axe is away; remove hammer model references for Tempest; keep `storm_hammer_lod0.glb` asset unused in `shared_attachments/`.
- **Grip/edge fix:** mount weapon under an `AxeGripPivot` (or compose with `const GRIP_BASIS`) so `update_pose()` (`tempest_animator.gd:114-120`) never clobbers cutting-edge orientation; retune `tempest_drive_a/b/heavy` (edge-first cleave/backhand/overhead) and bench `SWING_HITS`/reach; check throw/recall/call/leap poses for head/cape clipping; verify with front/right/top captures.
- **Progressive coolness:**
  - **MK1** — weathered scrap axe: plain chipped steel, leather/rope grip, **zero rune emission** (fix `tempest_weapon.gdshader` so tier 0 is plain iron — today it lights runes on all tiers); lightning only on hit.
  - **MK2** — storm axe: forged steel, glowing rune inlay, brass/iron bands, edge arc, spinning lightning wake when thrown.
  - **Omega** — crowned storm axe: `storm_crown` + blazing rune/edge layers, sparks, stronger wake, bright in Odinforce. Try `tempest_alt_axe_head` once; fall back to shader/crown layers if not clean.
  - Rule-4 material ranges, grit on/off; vision-gate every Mark.
- **Odinforce visual amp (no damage change):** passive crackling arcs on cape/weapon and amplified Q/E bolt thickness/glow while Odinforce is active; default yes (confirm with Josef Q3).

---

## 3. Throw, embed and recall

- **Straight throw:** replace ~37° `throw_target` hunting (`throw_target_cone_cos` 0.8) + `_steer()` sideways curve with **crosshair ray + tiny soft assist cone `cos >= 0.98` (~11.5°)**; no sideways `_steer` once released. Orient thrown axe **edge-first along `_course`**: align `StormHammer` basis to `_course` each tick and spin end-over-end around local right axis.
- **Weight:** throw windup/body twist/recoil, stronger camera kick, whoosh/thunder, charged trail; impact hitstop/shake/dust/shock ring, heavy wall/floor crack (embed crunch + bone-track + sparks on boss); catch/recall hand snap + camera pull + small thunderclap; recall from boss/wall gets a **rip-out burst + brief stagger impulse**. Tune in `grit.json` `tempest.*`.
- **Thrown axe motion — realistic Thor hammer (Josef's bar):** it should **accelerate through the air and then hit a max speed**, never teleport or travel at a flat constant speed.
  - **Launch:** leaves the throw point at `throw_launch_speed_mps = 24` along aim + **inherits hero velocity** (`throw_inherit_velocity`, 1.0 — running/flight momentum carries into the throw). Short release lag (`throw_release_lag_s` ~0.08 s) as the arm follows through before thrust takes over.
  - **Acceleration:** after the ramp (`throw_accel_ramp_s` ~0.08 s), speed climbs linearly with `throw_accel_mps2 = 42` toward `throw_max_speed_mps = 72` (`move_toward` cap, no overshoot). Long throws (~55 m) hit max speed; medium throws are still accelerating; short throws arrive slower. No gravity while powered; no homing after release (soft assist only at launch). End-over-end spin ramps with speed (`throw_spin_rad_s` base + speed factor), cutting edge leading.
  - **Feedback scales with speed:** wake length/width/brightness, whoosh/wind pitch & volume, subtle motion blur/FOV trail, impact shake/crack/dust and **jam depth** all read from the actual impact speed — so a full-power long throw hits and jams visibly harder than a quick flick.
  - **Return:** wrench pop-out starts slow (`return_start_speed_mps` ~6) and accelerates at `recall_accel` (150 normal / 420 hauled) up to `return_speed_mps` (62) / `recall_speed_mps` (105 hauled), homing to the hand, hauling cuts through enemies. Short returns feel snappy; long ones wind up to a visible max-speed comet.
  - **Wrench & catch:** during wrench the axe shudders in the surface against the pull line; pop-out → rip burst → accelerating return → hand catch snap with camera pull/thunderclap.
  - New tunables: `tempest_throw_launch_speed_mps 24`, `tempest_throw_accel_mps2 42`, `tempest_throw_accel_ramp_s 0.08`, `tempest_throw_max_speed_mps 72`, `tempest_throw_release_lag_s 0.08`, `tempest_throw_inherit_velocity 1.0`, `tempest_throw_spin_rad_s`, `tempest_return_start_speed_mps 6` (existing `throw_speed_mps` becomes the launch fallback; `return_speed_mps`/`recall_speed_mps`/`recall_accel` stay caps/accel).
- **Physics/piercing/embed rewrite (`storm_hammer.gd` + `tempest_combat.gd`):**
  - Remove `LIFE_S = 8.0` auto-catch, `throw_pin_s`, `throw_auto_return_s`, and the MK2 `pins` gate (`tempest_combat.gd:506`).
  - Raycast static world/structures on mask **`1 | 2` only**; sweep `&"enemies"` separately (light/normal enemies **pierced through** once each, diminishing damage `0.8^i`, max `6` targets, capped knockback) and `&"boss"` separately (stop + embed, bone track + local offset, detach on boss death/despawn).
  - Embed in bosses, walls, floor and structures; stays embedded until **LMB or RMB** recall. Failsafe auto-return only at `age > 20.0 s` or distance `> 80.0 m`.
  - LMB while away fires `storm_fist()` (tuned via `grit.json`, not `game_config`) **and** triggers `recall_hammer(false)`; RMB recalls (hold = haul). Keep hold-RMB haul.
  - Co-op: reliable `_rpc_embed` / `_rpc_catch`; embedded state in `TempestCombat.sync_peer()` (`late_sync`; no save needed or clean save handling). Only thrower copy deals damage as today.
  - **Josef Q1 (answered):** Tempest cannot fly without his axe. Remove the takeoff auto-recall (`tempest_hero.gd:78`); while the axe is embedded/away, **the first Space press is a normal jump and the second tap does nothing special** (no flight state, no air-jump, no recall; mid-air taps do nothing) — axe stays embedded until LMB/RMB. With axe in hand, double-tap flight is unchanged.
- **Jammed embed & recall weight (player-felt):**
  - On impact compute `jam = clamp((impact_speed - embed_jam_min_speed) / (embed_jam_max_speed - embed_jam_min_speed), 0, 1) × surface_mult` (boss 1.0, stone/structure 1.1–1.2, wood/soft 0.8, floor 1.0). Store it with the embedded axe (synced).
  - Wrench time = `embed_tug_base_s (0.18) + jam × embed_tug_max_s (1.35)` (~0.18–1.53 s) before the axe pops free and returns. Holding RMB braces and speeds extraction (~`embed_hold_speedup` 1.6×) and makes the return the existing haul that cuts through enemies. In Odinforce, wrench time × `embed_odinforce_tug_mult` (0.25).
  - Feel: `recall_tug` pose (extended arm, torso braced/leaning away, small foot slide toward the embedded point), axe visibly shudders/rocks in the surface, dust/rocks/sparks at the embed point, tension lightning arc hand→axe, metal-creak/grind loop → meaty rip/pop + thunderclap on catch, camera pulls toward the axe during the strain then kicks on pop, `embed_pop_impulse` burst/stagger around the axe point.
  - Mechanical weight: deep jam = longer grounded with only `storm_fist`; a max-speed throw into a boss/wall is a real commitment, a slow/skim throw embeds shallow and recovers fast. Axe embedded in a boss returns automatically when the boss dies/despawns; 20 s / 80 m failsafe stays.
  - Tunables: `tempest_embed_jam_min_speed`, `tempest_embed_jam_max_speed`, `tempest_embed_surface_*` (boss/stone/wood/floor), `tempest_embed_tug_base_s` 0.18, `tempest_embed_tug_max_s` 1.35, `tempest_embed_hold_speedup` 1.6, `tempest_embed_odinforce_tug_mult` 0.25, `tempest_embed_pop_impulse`.
- **Balance:** keep single-target/boss throw weight; validate `survival_sim`/pacing and sandbox benchmarks before/after.

---

## 4. Ragdoll fix (global, behind config flag; audit all heroes)

- **Bug:** `EnemyBase.apply_knockback()` (`enemy_base.gd:1139-1151`) falls back to `velocity += push; Mode.STAGGER` when `PhysicsImpactBus.request_ragdoll()` returns false (cooldown/pool cap), producing stagger-fly; `RagdollPool._physics_process()` (`ragdoll_pool.gd:155-167`) releases at age/`still` even mid-air and `_release()` (`225-235`) + `on_ragdoll_finished()` (`enemy_base.gd:1253-1264`) zero velocity and return AI → mobs float/walk mid-air.
- **Fix (flag `physics_and_gore.grounded_ragdoll_release: true`):**
  - Ragdoll owns the victim until **grounded/still**; never hand back to AI airborne. Release only when grounded (down raycast <= 0.6 m) AND speed < 1.2 m/s; on hard age cap `max_air_ragdoll_s = 6.0` while still airborne/stuck, **kill/despawn cleanly** (death puff/gore) — never release to STAGGER mid-air.
  - In `apply_knockback()`, remove the airborne stagger-fly fallback above threshold; if pool cap (8/12/16 by quality) is full and target is non-boss, execute/gore-kill the oldest grounded ragdoll or the overflow light mob instead of releasing an airborne body. Grounded stagger only for small hits.
  - `_on_contact` wall-splat path stays; add **fall-impact damage** above `16 m/s` vertical impact; credit kills to `hurled_by` (Tempest).
  - Gate behind tunable/flag; audit all 6 heroes; run `npm run check`, `server:test`, hero smoke across all six, plus survival_sim balance.
- **Tempest too OP?** Yes in crowds currently; fix ragdolls and apply the pierce falloff + capped multi-target knockback; keep boss/elite single-target fantasy; re-run pacing sim.

---

## 5. Q — "Storm Lance" (frontal storm bolt, replaces chain Stormcall)

- **Name:** **Storm Lance** (confirmed by Josef; use on card/kit/HUD).
- **Windup (~0.50 s):** face aim, axe raised/planted forward (`q_windup`), **localized** storm darkening around the caster using `StormFx.storm_sky()` fixed with a `local_camera_radius_m = 35.0` check (never a global co-op screen dim, never fights Odinforce); dark cloud/storm volume flash, axe runes + eyes glow, thunder charge. Aimable during windup. Blocks re-entry mid-windup, E, X, and is blocked during Odinforce windup.
- **Release (`q_blast`):** forward lightning blast/cone from axe/chest — host-authoritative capsule/cone cast **26 m range, 7 m width**, primary lance damage `145 × forge`; secondary branching arcs to up to `4` nearby foes at `0.5×`; `1.2 s` stun + knockback; ground scorch/cracks, dust/debris, hitstop + camera kick + thunder/arc SFX; reliable `_rpc_storm`. Keep Halyard `PrismRelayInterface` refraction hook and update/extend its test or explicitly drop with test update.
- Replace `release_storm()` chain-hop logic; new tunables (range, width/angle, damage, branch count/damage, stun, cooldown `9.5 s`, energy `30`, windup `0.50 s`) in `grit.json` / `game_config.json`; update card/kit copy.
- **In Odinforce (Josef Q3):** Storm Lance becomes massive — much larger/brighter bolt & branches, gold/white-hot color shift, plus `odinforce_qe_damage_mult` (e.g. 1.5×) damage boost and camera/shake punch; zero change when not in Odinforce.

---

## 6. E — "Stormfall" (short sky-jump → axe-down ground lightning, replaces Sky-Leap)

- **Name:** **Stormfall** (confirmed by Josef).
- **Behavior:** tap `E` (no hold-charge) launches **5.5 m up (0.32 s apex)** (`e_jump`), then drives the axe straight down at `58 m/s` (`e_slam`). On ground impact lightning erupts from the ground: host-authoritative **radial AoE 10 m, 115 × forge dmg, knock-up**, plus **3 forward ground-lightning waves (16 m length, 65 × forge dmg, 0.9 s stun)**, scorch fissures, dust/debris, camera kick; reliable `_rpc_storm`.
- Reuse/simplify the current leap-slam state machine (low risk) with new tuning/VFX; remove old crater/charge leap; **cut hold-Space `sky_leap()`** so this is the only leap-slam. "Stormfall" original name.
- Tunables: cooldown `7.0 s`, energy `24`, jump height/apex, slam speed, AoE/wave damage/radius/length/stun; card/kit copy. Blocked during Odinforce windup and Q windup; allowed during active Odinforce; prevent Q/E/X queuing mid-windup. Prism/co-op same rules as Q.
- **In Odinforce (Josef Q3):** Stormfall gets the massive gold/white-hot VFX variant, larger ground waves/arcs, color shift, extra camera shake, and `odinforce_qe_damage_mult` (e.g. 1.5×) damage boost; normal blue-white when not in Odinforce.

---

## 7. LMB hit-frame fix, aura, copy, tests

- **LMB hit timing:** replace uncancelled `create_timer(SWING_HITS[_beat])` with a swing-state timer in `tick()` **scaled by `odinforce_attack_speed_mult`** and **cancelled on interrupt / Q / E / X / death**. Check `SWING_HITS` against retuned `drive_a/b/heavy` clips.
- **Stale reads:** make `storm_fist()` and `catch_hammer()` read `grit.json` (`tempest_*`), not `game_config.json`; sync `game_config.json` fallbacks with `grit.json`.
- **Attack aura (subtle):** light crackling arcs/edge glow on axe/forearms during LMB/Q/E/throw hits; quality-aware, pooled FX, folded into Q/E VFX work; zero constant screen spam.
- **Feel tags:** add `"storm_bolt": "heavy"` and `"stormfall": "titan"` to `feel.json` (`tag_tiers`); never touch `Engine.time_scale`.
- **Old-name/behavior tests updated in the same commits:** Tempest cards/kit (`Hammer Throw` → axe, `Stormcall` → Storm Lance, `Sky-Leap` → Stormfall); `smoke_test` Tempest kit/Odin test; `feel_pass_check` Tempest checks + grit keys/hot-reload; `server_test` `tempest`/`odin`; `tempest_reel` (replace `q_chain`/`e_leap`/`rmb_return` with `q_lance`/`e_stormfall`/`rmb_embed`/`rmb_recall`, add flight/locomotion sheets); any test referencing hammer model, throw auto-return 1.35 s, chain hops, leap crater. `AGENTS.md` rule 10 unchanged (Tempest keys same; only Q/E copy changes; kit copy updates).
- **Kit/config copy:** `storm_breaker_kit.tres` fix `ultimate_id = &"odinforce"`, clean `ability_tags` (drop stale `orbital_strike`/`tractor_grab`/`assemble`), `controls_hint`, `ability_names`; `hero_cards.json`; `game_config.json` fallbacks; preserve `AugmentType` enum indices.

---

## 8. Audio, warmup & performance

- **Audio (`storm_audio.gd`, `grit.json` `tempest_audio_*`):** add cue wrappers for `embed`, `creak_loop` (wrenching strain), `rip_out`, `storm_lance`, `stormfall` — reuse/layer existing `tempest_*` roles with pitch/db offsets unless new WAVs are synthesized; update `assets/tools/asset-pipeline/sfx/build_tempest_sfx.mjs` if new files; verify Windows SFX regen path and preserve `docs/CREDITS.md` (CC-BY-3.0 thunder attribution). **Josef has picked the audio candidates** — check `build/review/tempest/audio/candidates.md` / ask Josef which picks are wired before finalising cue wiring; do not silently default to `A` if picks differ. Odinforce Q/E amp can add a heavier/golden thunder layer.
- **Warmup & hitch (`warmup.gd`, `StormFx.warm()`):** pre-warm Q beam/scorch, E ground waves, embed sparks, and `TempestPoses` clips so `VIP=1 gdq hitch.tscn` (general) and `-- --tempest` stay well under `80 ms`.

---

## 9. Infinity War fantasy & Fair-OP balance numbers (`grit.json` → `tempest.*`)

Apply guardrails so Tempest is top-tier fun without being the only pick or melting bosses:
- `forge_mult`: `[1.0, 1.25, 1.5]` (down from `[1.0, 1.5, 2.2]`).
- `_send_crescent` (Omega LMB 3): track per-crescent hit IDs so a boss takes at most **1** crescent hit (`95` dmg), not 6 overlapping hits.
- **Odinforce — Josef's revised design (supersedes Gemini's Odinforce numbers):**
  - **Readiness = charge, not energy/cooldown.** Add a host-authoritative charge meter (0..1) on `TempestCombat`, replacing `_odin_cost()` / energy spend / `odinforce_cooldown_s` gating in `is_ultimate_ready()`. Charge builds from:
    - **Passive time:** `odinforce_charge_passive_s = 600.0` (fills in 10 min with no combat);
    - **Damage dealt:** `odinforce_charge_damage_full = 120000.0` (damage dealt by Tempest; reuse the existing `hero_damage_dealt` accounting path, host-owned); initial numbers target **~4-5 min between sessions in active play**, ~10 min purely passive — retune in sandbox to hit that 4-5 min band.
  - **On activation:** charge resets to 0; `odinforce_cooldown_s` is 0/removed from gating; X no longer spends energy. Keep `_supercharged`/Omega hooks if trivial, otherwise drop cost entirely. Sync charge/ready state like the existing ultimate/`is_ultimate_ready` (peers/HUD see ready alert; host still owns the grant).
  - **Longer state:** `odinforce_duration_s = 16.0` (up from 11.0), `odinforce_max_duration_s = 36.0` (up from 28.0); kill/damage extension unchanged (`kill_extend_s 1.1`, damage extension capped).
  - **Q/E amp while active:** `odinforce_qe_damage_mult = 1.5` (Q & E only), massive VFX + gold/white-hot color shift (`odinforce_qe_vfx_mult` ~1.6), extra shake; `odinforce_damage_mult` stays `1.35`, `attack_speed_mult 1.25`, `speed_mult 1.2`, `damage_taken_mult 0.6`, `regen_mult 1.8`; `odinforce_boss_damage` stays `900.0` unless the sandbox benchmark shows boss melting (if so, trim toward 700-800, not Gemini's 650 by default).
  - Because uptime is now ~4-5 min apart, the Odinforce moments can afford to feel huge — that is the Infinity War beat.
- **Benchmark target in `npm run sandbox`:** Petrel vs Tempest vs Skein at MK1/MK2/Omega — Tempest clears a 6-mob pack ~10-15% faster than Petrel at melee risk; solo/2P boss phase time stays within ±15% of Petrel (no boss melting), counting Odinforce as used roughly once per 4-5 min. Keep co-op "helplessness that scales" intact. Do not nerf the other heroes to compensate.
- **Josef fantasy extras:** embed/rip-out payoff, hand-catch snap + thunderclap, Odinforce ambient arcs + massive Q/E visuals/color, MK1 plain → MK2 rune → Omega crown progression.

---

## Defer / cut list (summary)

1. Hold-Space `sky_leap()` on Tempest — cut.
2. Custom Omega axe geometry — one try at `tempest_alt_axe_head`, else defer.
3. Single-energy-bar / visor HUD port to Tempest — defer (stays on base energy/heat).
4. `npm run combat` dependency — cut; use sandbox / Test World / reels.
5. Shared white boost ring & hand-authored rune textures — leave.
6. Odinforce mechanic rewrites — cut (visual/audio punch only).

---

## Revised stage order & gates (Gemini, rebased on `main` @ `0ab5e4c`)

**Stage 0 — Rebase audit & clean baseline**
- Verify `main` @ `0ab5e4c`; run `parse_check`, `petrel_pass_check` (84), `feel_pass_check` (53), and 1× `npm run check` to record any pre-existing wolf-stasis flake before editing. Record tunables map and status file (`TEMPEST_PASS_STATUS.md`, untracked).

**Stage 1 — T-pose diagnosis, landing-freeze fix & `TempestPoses` ground/combat plumbing**
- Diagnose T-pose root cause; patch `hero_rig_animator.gd:840` landing exit; scaffold `tempest_poses.gd` + ground locomotion (`idle`/`walk`/`jog`/`sprint`) and LMB swing-state timer fix.
- Gate: `parse_check` + `petrel_pass_check` + `feel_pass_check` + `tempest_reel` (`run_back`, `gear_idle_front/back`).

**Stage 2 — Full Tempest flight & hover animation overhaul + cape barrier**
- Author full hover/cruise/boost/transition clip matrix (§1b) in `tempest_poses.gd`; wire `TempestAnimator` + `HeroFlightModifier` + `TempestHero._fly()` (cut hold-Space `sky_leap`); restore `tempest_cape.gd` behind-body barrier/air solver.
- Gate: `parse_check` + `petrel_pass_check` + `tempest_reel` full flight contact sheets (hover/strafe/bank/climb/dive/boost/brake) inspected by eye.

**Stage 3 — Axe-only switch, grip pivot & Mark progression**
- Drop maul in `tempest_animator.gd`; add grip pivot so `update_pose()` doesn't clobber edge orientation; update `tempest_weapon.gdshader` MK1/MK2/Omega tiers; retune `drive_a/b/heavy` edge-first arcs.
- Gate: `parse_check` + `tempest_reel` (`lmb_1/2/3` front/right/top + tiers 0/1/2 grit on/off) inspected by eye.

**Stage 4 — Straight throw, piercing, indefinite embed & co-op recall**
- Refactor `storm_hammer.gd` + `tempest_combat.gd` (§3): remove `LIFE_S=8`, layer-8 truncation, sideways `_steer`, MK2 `pins` gate; add **realistic accelerating flight (launch 24 m/s + inherited hero velocity → ramp → 42 m/s² → max 72 m/s; speed-scaled wake/whoosh/shake/impact)**, straight soft-assist, end-over-end edge-first spin, light-mob pierce falloff, boss bone embed, **jam-by-velocity/surface wrench time + `recall_tug` pose/VFX/audio + hold speedup + Odinforce instant rip**, accelerating return (rips out ~6 m/s → 62/105 caps), LMB/RMB recall, reliable `_rpc_embed`/`_rpc_catch`, `sync_peer`; no takeoff auto-recall (double-tap while axe away = normal jump only, second tap does nothing).
- Gate: `parse_check` + `smoke_test --part=fight` + `server_test.mjs` (`odin` suite) + `tempest_reel` (`rmb_out/hit/embed/tug/recall` + speed curve capture).

**Stage 5 — Global ragdoll grounding & fall/wall kill credit**
- Implement flag-gated grounded-release + overflow-kill + fall-damage/kill-credit in `enemy_base.gd` and `ragdoll_pool.gd`; audit all 6 heroes.
- Gate: `parse_check` + `petrel_pass_check` + `feel_pass_check` + `sandbox_check` + `smoke_test --part=fight` across all 6 heroes.

**Stage 6 — New Q (Storm Lance), new E (Stormfall), Odinforce charge/amp, localized darkening & attack aura**
- Fix `StormFx.storm_sky()` local camera radius; build Q and E (reliable RPCs, host-authoritative casts, ground waves, crackle aura, `feel.json` tags, `StormAudio` cues, `StormFx.warm()`); implement Josef's Odinforce changes (§9): host-authoritative charge meter (passive + damage dealt, ~4-5 min between sessions), longer duration/cap, massive gold/white-hot Q/E amp with color shift + damage boost.
- Gate: `parse_check` + `hitch.tscn -- --tempest` (<80 ms) + `tempest_reel` (`q_windup/lance`, `e_jump/stormfall`, Odinforce on vs off Q/E) + `server_test.mjs` (`odin` late-join/charge/grant).

**Stage 7 — Fair-OP sandbox balance, copy/cards & final full gates**
- Apply balance guardrails (§9) and benchmark Petrel vs Tempest vs Skein in `npm run sandbox` (including Odinforce cadence ~4-5 min and boss phase times); update `storm_breaker_kit.tres`, `hero_cards.json`, `game_config.json`, `feel_pass_check.gd`, `smoke_test.gd`, `tempest_reel.gd`; update `TEMPEST_PASS_STATUS.md`.
- Final gates (once): `parse_check`, `npm run check` ×2, `feel_pass_check`, `petrel_pass_check`, `sandbox_check`, `respawn_check`, `hitch.tscn` (general + `--tempest`), `server_test.mjs` (`odin` + `crew`, max 2 at once), final day/dusk `tempest_reel` sheets inspected by eye; report commits, tunables, evidence, deviations, open items.

---

## Josef's answers to the open questions (2027-01-02 — binding, folded in above)

1. **Double-tap Space while axe embedded/away:** Tempest cannot fly without the axe — double-tap does a **normal jump only**; no auto-recall; axe stays embedded until LMB/RMB.
2. **Names:** **Storm Lance** (Q) and **Stormfall** (E) confirmed.
3. **Odinforce:** Q and E get **massive** in Odinforce and **change color**, with a **damage boost**. Odinforce **lasts longer** but is **harder to get**: charged by damage dealt + passive time, targeting **~4-5 minutes between Odinforce sessions** (it is kind of OP).
4. **Audio:** Josef has picked audio candidates — confirm the specific picks before finalising cue wiring rather than defaulting to `A`.
