# TEMPEST (THOR) LOOK + FLIGHT-AXE PASS — REVISED PLAN (after Opus 5.5 Medium critique)

Scope: Tempest / STORM_BREAKER (Roster slot 1) only, plus the shared enemy-ragdoll fix. **Petrel iteration is running right now on `petrelpass`** — rebase on its final commits before touching shared files (`hero_rig_animator.gd`, `hero_motion.gd`, `hero_combat.gd`, `hero_flight_modifier.gd`, `hero_camera.gd`, `hero_kit_resource.gd`, HUD/visor, `rage`-related shared code). Petrel now has its own `PetrelCombat`/`PetrelPoses`/`PetrelAnimator`/`PetrelMissile`, one energy bar (`petrel_*` in `grit.json`) and kit flags (`tactical_visor`, `energy_ring_hud`) — do not regress any of it. No change to AGENTS rule 10 for Tempest's keys (WASD/Space/double-tap flight/Shift/LMB/RMB/Q/E/X/F; only Q/E behavior/copy changes). Roster slot order unchanged (network ids safe).

**Test surface:** use the combat testing map (`npm run combat`, combat only — not the open world) for all Tempest tuning/verification; Test World/reels/shot tools for visual captures. If `npm run combat` is missing from this working tree, coordinate with the Petrel session that owns it (do not duplicate or break it).

## Locked outcomes
- **Vibe: Infinity War Thor.** Storm-god power fantasy — heavy, catastrophic, OP-feeling and very fun — but **not so strong he becomes the only hero people pick**. Keep the boss/elite single-target bruiser fantasy; control crowd-clear with pierce falloff + capped multi-target knockback rather than deleting whole packs; check the other five heroes stay fun/viable (no gutting them to make Tempest look good). Cross-hero balance target, tuned in the combat map.
- **Weapon: always an axe** from MK1. Remove the maul model from Tempest entirely; keep `storm_hammer_lod0.glb` in `shared_attachments/` untouched for a future hammer unit/boss.
- **LMB edge-first:** axe cutting edge leads every swing; no more flat-side hits; axe never clips head/cape.
- **Animation overhaul (incl. full flight set):** no T-pose in flight, movement, or sprint; real walk/jog/sprint + a full Petrel-iteration-style Tempest flight/hover set (several hover/strafe/climb/back-drift variants, cruise straight/bank/turn/climb/dive/lean, boost throttle/turn-lean/surge/brake, takeoff/landing, blends) with axe and cape, not just the current three thin procedural clips; landing legs unfreeze; subtle attack lightning aura.
- **Throw:** straight crosshair aim (no sideways hunting), heavy/epic throw + hit + catch weight; pierces light mobs; embeds in bosses/walls/floor/structures until LMB or RMB recall; no auto-return; one axe.
- **Ragdolls actually work:** launched/flung mobs ragdoll, never return to walking mid-air; die/damage from wall and fall impacts. Tempest rebalanced so he remains a top bruiser without deleting crowds instantly.
- **Q (new):** frontal storm bolt — windup with axe raised/planted + localized storm-darkening, then forward lightning blast/cone with AoE, branches, stun/knockback, scorch, hitstop/shake.
- **E (new):** minor sky jump then axe driven straight down into the ground, unleashing lightning from the ground (radial/forward ground waves + arcs). Replaces Sky-Leap charge/crater.
- **X Odinforce** and double-tap flight unchanged.

## 1. Animation — diagnose before authoring (FIRST)
1. **T-pose diagnosis (check in this order):**
   - On the live Tempest instance print `_player.has_animation()` for `tempest_hover`, `tempest_flight_cruise`, `tempest_flight_boost`, `walk`, `jog`, `run_sprint`.
   - Check AnimationTree node/clip names match what `_clip_for()` returns; missing clip silently falls back to rest pose/T-pose.
   - Check HeroPoseBank bone track paths resolve on Tempest's skeleton path/root prefix (Petrel works, Tempest tracks may silently hit nothing).
   - Check `HeroPoseBank.author_overrides()` running after `HeroMotion.fill()` isn't replacing with a partial/arm-only clip.
   - Movement/sprint/flight all showing the same T-pose points to one clip/library/path failure, not stiff art. Fix the plumbing first, then author.
2. **Landing legs freeze (cause identified):** `hero_rig_animator.gd` `_clip_for()` (~924) returns `_loco_clip` while `now < _loco_until_ms` before checking ground velocity, so landing clips lock legs while the body slides; `storm_breaker.json` overrides `landing`. Fix: cut/exit landing override as soon as horizontal speed > ~1.5 m/s (or only hold when standing still); keep change a single guarded branch because Petrel pass edited this file too.
3. **Author animations only after plumbing works:** full-body Tempest locomotion (idle, walk, jog, sprint with axe held clear of head/cape), hover/cruise/boost, takeoff/landing, subtle weight in movement. Replace the `is_brawler` arm-only tweaks with proper Tempest-specific clips where needed; keep axe out of head/cape volume.

### 1b. Flight & hover animation overhaul (same ambition as Petrel iteration Stage 2)
Current state: `TempestAnimator._flight_clip_for()` returns the three `HeroPoseBank` clips `tempest_hover` / `tempest_flight_cruise` / `tempest_flight_boost` (~3 keys each, 0.9–1.8 s sway); `_uses_authored_flight()` is already hero-aware. That is a placeholder, not the full set.
- Move/author a dedicated Tempest flight set (follow the Petrel iteration pattern: `TempestPoses`/`TempestAnimator` or equivalent, reusable clip registry — do not bloat `HeroPoseBank`'s shared clips or let Petrel's clips bleed across).
- **Hover (looping):** 3 idle variants (scan, weight shift, axe/palm stabilizer), gentle cape/leg sway, axe held forward/at guard — clearly upright/commanding Thor silhouette, distinct from Petrel's Iron Man hover.
- **Cruise:** forward line, banked turns L/R, climb/dive, speed lean, strafe look; axe forward/thrown-ready; cape streaming.
- **Boost:** throttle silhouette (axe/hammer-forward storm-god charge), hard-turn lean, surge kick, brake/hover-catch.
- **Transitions:** takeoff, hover↔cruise↔boost blends, landing/recover, crash/recover, guided double-tap flight entry (if Tempest's double-tap flight differs from Petrel's).
- Additive velocity/accel/bank/aim layers; no T-pose, no head/cape clipping (axe clear of head and cape volume); vision-gated reel/frame sheets inspected before acceptance.
- Keep double-tap flight behavior unchanged (X Odinforce and double-tap flight unchanged per locked outcomes); only the animation/pose set is rebuilt.

## 2. Axe look, grip and progression
- **Drop maul:** `TempestAnimator.weapon_path()` always returns axe (MK1 included); thrown copy also axe; `storm_fist` still used while axe is away; remove hammer model references/copy; keep hammer asset unused.
- **Grip/edge fix:** correct hand_r attach orientation so cutting edge leads; retune `tempest_drive_a/b/heavy` (edge-first cleave/backhand/overhead) and bench `SWING_HITS`/reach; check throw/recall/call_bolt/leap poses for head/cape clipping; verify with front/right/top captures.
- **Progressive coolness (inc. Opus advice — no heavy new geometry unless clean):**
  - MK1 — weathered scrap axe: plain chipped steel, leather/rope grip, no rune glow; lightning only on hit.
  - MK2 — storm axe: forged steel, glowing rune inlay along blade, brass/iron bands, edge arc, spinning lightning wake when thrown (existing `TempestRegalia` shader tiers + rune/edge overlay).
  - Omega — crowned storm axe: existing `storm_crown` + blazing rune/edge layers, sparks, stronger wake, bright in Odinforce. **Defer new Omega geometry unless `tempest_alt_axe_head` drops in cleanly** (try it; fall back to shader/crown layers).
  - Rule-4 material ranges, grit on/off; vision-gate every Mark.

## 3. Throw, embed and recall
- **Straight throw:** replace ~37° `throw_target` cone/`_steer` hunting with crosshair direction + tiny soft assist (~10–12°); orient thrown axe edge-first along flight (no flat sideways spin); remove sideways curve.
- **Weight:** throw windup/body twist/recoil, stronger camera kick, whoosh/thunder, charged trail; impact hitstop/shake/dust/shock ring, heavy wall/floor crack; catch/recall hand snap + camera pull + small thunderclap.
- **Embed rules:** light/normal enemies are **pierced through** (damage + knockback each once; diminishing damage per target, e.g. ×0.8 up to 6, so a thrown axe doesn't nuke a crowd); **bosses, walls, floor, structures** stop it and it embeds. No auto-return timer (`throw_pin_s`/auto-return 1.35 s removed for embed). Axe stays embedded until **LMB or RMB** recalls it; embedded in boss follows a bone, detaches on boss death/despawn; failsafe auto-return only after ~20 s or hero >80 m away (prevents soft-lock). Co-op: embedded axe state needs `late_sync`/`sync_peer` (no save needed, or clean save handling).
- **Recall input (locked default from user):** LMB or RMB both call the embedded/away axe back. While away, LMB retains the quick lightning fist (`storm_fist`) against a nearby foe and recalls; RMB recalls/hauls. Keep hold-RMB haul behavior.
- **Balance:** keep single-target/boss throw weight; compensate multi-target piercing with damage falloff + east/west knockback caps; validate `survival_sim`/pacing before/after.

## 4. Ragdoll fix (global, behind config flag; audit all heroes)
- **Bug:** `EnemyBase.apply_knockback()` falls back to `velocity += push; Mode.STAGGER` when `PhysicsImpactBus.request_ragdoll()` returns false (cooldown/pool cap), producing stagger-fly; `RagdollPool._release()` releases at age/`still` even mid-air, and `on_ragdoll_finished()` zeroes velocity and returns AI → mobs float/walk mid-air.
- **Fix:**
  - Ragdoll owns the victim until **grounded/still**; never hand back to AI airborne. On hard age cap, kill/despawn (death puff) or keep ragdolling until landing — never release to STAGGER mid-air.
  - Knockback above threshold reliably ragdolls; no stagger-fly fallback. When pool cap (8/12/16 by quality) is full, kill the extra mob (gore/death) or grounded stagger only — never airborne AI.
  - Hard wall/floor impacts on a ragdolled body deal damage/kill (existing `_on_contact` wall_splat path + fall damage); credit kills to Tempest (`hurled_by`).
  - Gate new behavior/config behind tunable/flag; run `npm run check`, `server:test` and hero smoke across all six heroes (this shared change affects everyone), plus survival_sim balance.
- **Tempest too OP?** Yes in crowds currently; fix ragdolls and apply the pierce falloff + capped multi-target knockback; keep boss/elite single-target fantasy; re-run pacing sim.
- **Fair-op across the roster (Infinity War Thor, not the only pick):** tune in `npm run combat` — target ~top-tier fun/power without making the other five feel pointless. Check time-to-clear a pack, boss DPS windows, survivability, Odinforce uptime and general "does picking Tempest skip the fight?"; keep co-op "helplessness that scales" intact (bosses must not melt with a Tempest in the squad). Do not nerf the other heroes to compensate; do not buff Tempest's crowd clear without the falloff/cap guardrails. Optional Odinforce WOW (visual/audio presence of the existing X state) is a Josef call — mechanics stay unchanged per locked outcomes.

## 5. Q — frontal storm bolt (replace chain Stormcall)
- **Windup (~0.45–0.6 s):** face aim, axe raised/planted forward (use existing `call_bolt` forward-lunge clip or new pose); **localized** storm darkening around the caster (dimmed sky/storm volume/decal local VFX, flash, axe runes + eyes glow, thunder charge) — **not** a global Environment change (would fight Odinforce/co-op). Can aim during windup.
- **Release:** forward lightning blast/cone (or line+cone) from axe/chest ~22–30 m, ~6–10 m wide; server-side shape cast/host-authoritative damage; AoE + branching arcs to nearby foes, stun/knockback, ground scorch/cracks, dust/debris, hitstop + camera kick + thunder/arc SFX; prism relay refraction kept (update/extend its test) or explicitly dropped with test update.
- Replace `release_storm()` chain-hop logic; new tunables (range, width/angle, damage, stun, cooldown, energy, windup) in `game_config.json`/`grit.json`; blocks re-entry mid-windup and during Odinforce; update card/kit copy ("Storm Lance" style original name).

## 6. E — sky jump → axe-down ground lightning (replace Sky-Leap)
- **Reuse current leap/slam state machine** (low risk) with new tuning/VFX: short upward jump (~4–6 m, brief windup), axe driven straight down; on ground impact lightning erupts from the ground — radial + forward ground waves/arcs (crackling fissures, scorch, stun/knock-up, AoE damage), host-authoritative; no old crater/charge leap.
- Block E during Odinforce (or define interaction; default block); prevent Q/E/X queuing mid-windup; new tunables + card/kit copy (e.g. "Stormfall" original name); prism/co-op same rules as Q.

## 7. Aura, copy, tests, order
- **Attack aura (subtle):** light crackling arcs/edge glow on axe/forearms during LMB/Q/E/throw hits; quality-aware, pooled FX, no constant screen spam; folded into Q/E VFX work, not a separate track.
- **Old-name/behavior tests to update in same commits:** Tempest cards/kit (`Hammer Throw`→axe, `Stormcall`→Q new, `Sky-Leap`→E new); `smoke_test` Tempest kit/Odin test; `feel_pass_check` Tempest checks; `server_test` `tempest`/`odin`; `tempest_reel`; any test referencing hammer model, throw auto-return 1.35 s, chain hops, leap crater; `AGENTS.md` rule 10 unchanged.
- **Order (Opus):** 1) rebase on final Petrel iteration commits; diagnose/fix animation T-pose + landing freeze; 2) axe-only switch + grip/edge orientation; 3) straight throw aim/orientation; 4) full Tempest flight/hover animation overhaul (section 1b); 5) global ragdoll grounding/fall damage behind flag, check all heroes; 6) embed/recall + sync; 7) Q then E; 8) aura, `npm run combat` fair-op balance pass + pacing sim, cards/kit copy, captures once at end.
- Fast loop: parse check early; targeted tests; headless via `gdq`; `npm run combat` for combat tuning; Test World/reels for captures; full gates once at end; no cold start (exact sites listed in prompt); investigate then fix.
