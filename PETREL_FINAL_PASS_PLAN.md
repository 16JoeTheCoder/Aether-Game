# PETREL FINAL PASS — PART A: QUICK FIXES (easy pass, planning agent does directly)

Baseline: latest `main` after Tempest pass hands the tree back (includes Petrel pass `1a198ac`, iteration `55de469`/`2b8e023`). Cut `petrelfixes` from post-Tempest main. Do not touch Tempest files/notes. Tunables in `aether/data/grit.json` → `petrel.*` (`GritConfig.petrel_num`); copy in `hero_cards.json`, `petrel_kit.tres`/`iron_man_kit.tres`; tests `tools/petrel_pass_check.gd`, `feel_pass_check.gd`, `smoke_test.gd`, `petrel_reel.gd`. Render/headless via `gdq`; tune in `npm run sandbox`; verify by eye on reel frames.

**Scope of Part A (this file):** braking & reverse flight, LMB pulse buff + hit confirmation + arm-following pulse FX, Unibeam true ultimate (charge + 1 s windup + power), Sidewinder salvo missiles (fan-out + delayed lock + more explosions), speed balance (slower cruise/WASD combat speed; E fastest, Petrel fastest base; Skein later), Petrel fall/wall/ragdoll impact damage + knocked-out camera/tinnitus feedback. **Part B (separate harder pass, `PETREL_REFOCUSER_SUIT_PLAN.md`):** Q = Arc Refocuser mode + back-blade model + suit touch-up (remove beak, Iron-Man-like helmet/paint, add-on plates that fall off). Q stays untouched in Part A.

**Testing surface (Josef):** use **`npm run dev`** (Test World — grey grid floor, ramps, poles, breakable props, hero pick, Esc cards, 1-9 waves/bosses) for all hands-on gameplay/feel checks — it is better than spawning into the whole island. `npm run sandbox` only for numeric tuning; automated checks via `gdq`.

---

## 1. Braking & reverse flight (movement + animation + FX)

### Diagnosis (as of `main` @ `10e9d9f`)
- `petrel_animator.gd:_read_flight()` (~233): `petrel_brake` only fires when `state != FLIGHT_BOOST and speed < 16.0 and _peak > 21.0 and accel.dot(velocity) < -30.0 * speed` — after speed already fell below 16 (late), plus 1 s lockout. `_pace()` plays it as a fixed 0.62 s one-shot; it can still play when stopped/reversing.
- `petrel_controller.gd:_fly()` (~896): CRUISE decelerates at 70 m/s² but S immediately drives backward along `-aim` up to 30 m/s while still facing aim; HOVER S up to 16 m/s; BOOST ignores `stick.y` (always along aim) and S does not brake. Moving backward uses lean-back `drift_b`/brake pose → reads weird.

### Plan
- **Early brake:** detect braking as soon as forward momentum is shed while fast: flying + forward speed > `brake_min_speed` (~14 m/s) + any of (a) forward decel > `brake_decel_threshold` (~25 m/s²), (b) S pressed while forward speed > `brake_reverse_floor` (~2 m/s), (c) boost ended while speed > cruise, (d) S pressed during boost (always pure brake). Feed continuous `brake` intensity (0–1 from decel/speed) into `PetrelAnimator`; blend in ~0.08–0.1 s; **hold/loop** `petrel_brake` while decelerating (no fixed 0.62 s override); exit fast (~0.15–0.25 s) to hover when stopped; **cancel instantly** when velocity flips to reverse.
- **S = brake first, then slow reverse:** CRUISE/HOVER: S brakes forward velocity at `brake_decel` (~65 m/s²) and only starts reverse when forward speed < ~2 m/s; sustained reverse capped `reverse_speed_mps` ~10 (hover) / ~12 (cruise); no 30 m/s backward flight; facing stays camera aim. BOOST: S = pure hard brake (`boost_brake_decel` ~55 m/s²), never reverse; release S resumes boost if Shift held. Releasing W decelerates smoothly into early brake.
- **Animation/FX:**
  - Rework `petrel_brake` as a held/loopable braced pose (lean back against momentum, palms forward, knees tucked/boots flared, counter-thrusters); intensity layer so 62 m/s brake domes heavier than cruise; optional `petrel_brake_boost` variant.
  - Add `petrel_reverse` loop (controlled backward flight: facing aim, chest open, palms pushing forward, legs trailing, mild lean); select when backward speed > ~2.5 m/s (`course < -0.35`); `drift_b` only for low drift. Brake pose never shown while reversing.
  - Jet FX: boot/palm jets counter-fire during brake; `_jet_kick` on brake start; palm flare on reverse; drag/sway tuned. Optional synthesized `petrel_brake.wav` (build_petrel_sfx.mjs) or reuse pitched cue.
- **Tunables:** `petrel_brake_min_speed` 14, `petrel_brake_decel_threshold` 25, `petrel_brake_decel` 65, `petrel_boost_brake_decel` 55, `petrel_reverse_speed_mps` 10, `petrel_reverse_cruise_speed_mps` 12, `petrel_brake_blend_s` 0.1.
- **Tests/captures:** petrel checks: cruise→release W triggers brake within ~0.1 s while speed > 20; boost→release Shift / S triggers early; S never accelerates backwards while forward speed > floor; reverse capped; brake pose off during reverse. Reel sequences: cruise→brake (0.06/0.16/0.3/0.5 s), boost→brake, brake→reverse, hover→reverse.

---

## 2. LMB pulses — stronger + hit confirmation

### Diagnosis
- `petrel_combat.gd:fire_pulse/_pulse_ray` (~295–331): `pulse_damage` 17 × weapon_mult, 0.2 s cadence (~85 DPS), knockback 9; hit feedback only 2-frame target freeze + 5-spark burst; no HUD hit marker, no hit sound; hard to tell hits land.
- `tactical_visor.gd` has reticle kick/energy ring/waits — add hit marker there.

### Plan
- **Buff:** `petrel_pulse_damage` 17 → **32** (tune 28–36 sandbox; ~160 DPS), `petrel_pulse_knockback` 9 → **14**; keep cadence 0.2 s, cost 5.5 (or 5.0 if needed), range 95.
- **Hit confirmation:**
  - Visor: hit marker at reticle (4 short corner ticks/cross) 0.1–0.15 s flash + tiny scale pop; blue-white normal, amber boss/armored; respect `HudPrefs.reduce_motion()`; emit only for local player on confirmed enemy damage via `PhysicsImpactBus`/`GameEvents.hero_hit_confirmed(peer, kind)` (new signal); no marker on miss.
  - World: richer `petrel_fx.pulse_shot(..., struck=true)` — bigger flash (~1.6×), impact ring, 8–10 spark cone + shock puff; enemy flash/hit-react already from impact (freeze target-only ~0.033–0.045 s; never `Engine.time_scale`).
  - Audio: confirmed-hit tick (new synth `petrel_hitmarker.wav` via `build_petrel_sfx.mjs`, pitch climbs up to 3 steps on combo; no tick on miss).
  - Muzzle: slightly stronger palm recoil/camera kick (0.1→0.16), brighter/tighter tracer + palm flash.
- **Pulse effects must live on the arm and follow it (Josef):** today `_rpc_pulse` computes `from = _seen(palm(right))` once and spawns `fx.pulse_shot`'s ring/ball/flash as **static world-space** meshes at that spot — at speed (and in flight) the launch glow/ring hangs in space where the palm was instead of riding the arm. Fix:
  - Palm-attached launch FX: muzzle flash, palm charge glow, launch ring and any lingering palm light are children/mounted on the `palm_l`/`palm_r` sockets (or bone attachments) so they move, rotate and lag with the hand/arm pose; `_muzzles`/palm jets already socket-parented — add the launch ring/glow there and drive scale/alpha from `_shot_ms`/`_fire_until_ms` each frame.
  - World-space only for the actual shot: the fast bolt/tracer still travels palm→target; any ring/ball at the muzzle that must exist world-space (e.g. impact flash) is either parented to the palm or follows `palm(right)` every frame until it expires (no stale origin). Impact FX stays at hit point.
  - Ensure the arm-pose recoil (`petrel_pulse_l/r` upper clips + `HeroFlightModifier` point arm) plays on the same palm that fires and that `_rpc_pulse` remote from uses interpolated palm each time; verify while strafing/running/flying fast in `npm run dev` (no effect left standing in space).
- **Tests/captures:** petrel checks: damage/knockback keys, hit-confirm fires on enemy hit and not miss, visor flash decays, pulse origin follows palm while moving (start/end distance check); reel frames pulse fire→impact→hit marker (normal/amber/reduce-motion); `npm run dev` strafing/flying pulse check; sandbox DPS check.

---

## 3. Unibeam — true ultimate (stronger, 1 s windup, 3+ min charge)

- **Charge-to-earn (host-authoritative):** replace energy cost + 10 s cooldown gating in `is_ultimate_ready()` with charge meter 0..1 filled by **damage dealt** (`GameEvents.hero_damage_dealt` path, peer match) + **passive time**; X no longer spends energy; charge resets on activation; host owns meter/grant, peers + HUD mirror; `sync_peer`/late join ready state; `hero_ultimate_ready_changed` alert + visor ultimate charge arc/slot.
  - Tunables: `petrel_unibeam_charge_passive_s = 450.0` (pure passive 7.5 min), `petrel_unibeam_charge_damage_full = 90000.0`, **hard floor** `petrel_unibeam_charge_min_s = 180.0` (rate capped at 1/180 per s — never ready sooner than 3 min); target ~3–4 min active play. Retire/ignore `petrel_unibeam_base_cost`/`omega_cost`/`cooldown_s` in gating (keep keys or update tests). `_supercharged` no longer bypasses charge unless trivially redefined.
- **Power + 1 s dramatic windup:**
  - `petrel_unibeam_charge_s` 0.65 → **1.0 s** — hold pose, aperture opens, rings spin, rise in sound, FOV/shake build, particles converge; charged pause before release.
  - `petrel_unibeam_dps` 380 → **650** (tune 600–700), `duration_s` 3.4 → **4.0**, `width_mult` 2.0 → **2.6**, `knockback` 18 → **26**, `move_mult` 0.45 → **0.55**, `fov_kick` 7.5 → **10**, stronger shake/recoil; armor shred stays `0.28` (shared cap ≤0.30 with E). Total ≈ 2600 dmg/cast (~2× old).
  - Visual/audio amp: thick layered beam hot core/outer glow/edge distortion, bigger bloom/aperture, sustained recoil/shake, stronger impact flash/scorch; heavier charge/fire/end layers; pre-warm new FX (`Warmup`/`PetrelFx.warm`), hitch <80 ms.
- **Tests/captures:** petrel checks: passive fill, damage fill, 180 s hard floor, reset on use, ready ignores energy, host sync/late join; reel: charging 1 s, beam full duration, HUD ult-charge; server checks if net touched.

---

## 4. Sidewinder salvo missiles (RMB) — fan-out branch + delayed lock + more explosions

### Diagnosis
- `petrel_combat.gd:_fire_salvo` (~449–475): `toss = port.basis.y * MUZZLE_SPEED * factor + side*(2.5 + 0.9*number) + UP*2 + aim*7`; `PetrelMissile` (`petrel_missile.gd`) `pop_s` 0.18 ballistic fall, `_ignite()` leans 0.35–0.9 toward target, turn `missile_turn_rad_s` 5.2, speed 72, splash 3.0; explosion is a small `fx.burst`.
- Wanted: **Sidewinder vibe** — missiles launch out from the shoulder hatches, **branch further outward/sideways** before igniting/locking, then snap-curve in; **more explosions** on launch/impact.

### Plan
- **Branch-out launch:** increase lateral/outward toss + per-missile index fan so the salvo visibly peels wide from both shoulders (alternating left/right, slight upward arc), lengthen unlit ballistic phase `petrel_missile_pop_s` 0.18 → **0.30–0.34 s** (travels further before lighting), strengthen ignite lean (hard snap toward target from the wide branch; keep limited turn so dodges/terrain still beat it), turn rate `petrel_missile_turn_rad_s` 5.2 → **6.5–7.0**, speed 72 → **78**; add tunables `petrel_missile_fan_side_mps` (~8.0), `petrel_missile_fan_up_mps` (~4.0), `petrel_missile_fan_spread_deg` (~10–14°), `petrel_missile_ignite_lean` (~0.5–0.95). Locking/aim/lock brackets unchanged; missiles still can miss/overshoot/terrain. Launch FX: bigger hatch pop/flash/recoil, smoke starts at ignition; raw salvo launch visuals per-shell roll.
- **More explosions:** upgrade `PetrelMissile._explode` (in `petrel_missile.gd` + `PetrelFx`): bigger double flash + ring + shock shell + smoke puff + sparks/debris, delayed secondary pop, heavier boom audio & slight shake; `petrel_missile_splash_m` 3.0 → **3.6**; optionally `petrel_missile_damage` 42 → 46 (tune sandbox; don't blow balance). Pre-warm FX in `Warmup`/`PetrelFx.warm`; hitch <80 ms.
- **Tests/captures:** petrel checks: launch lateral velocity > old threshold, pop timer, splash radius, explode always triggers on timeout too; reel top/side salvo sequence: branch-out → ignite/curve → impacts/explosion bloom; sandbox feel.

---

## 5. Speed balance — slower cruise/WASD combat feel, E fastest, Petrel fastest base; others untouched

### Measured cause (why 43 / 89 / 81)
- `petrel_controller.gd:_speed()` multiplies flight speed by `TIER_SPEED[origin]` (`[0.72, 1.0, 1.15]`) and `HeroCombat.get_speed_mult()` (THRUSTERS suit-mode = **1.25**) → Omega THRUSTERS = ×1.4375: cruise base 30 → **43.1 m/s**, boost base 62 → **89.1 m/s**. E Unibooster uses flat `petrel_ram_speed` 82 / `strike_speed` 104 (no multiplier) → **82 m/s**, so boost beats E. Other heroes kit boosts: Tempest 42, Skein 46, Ringwright 48, Rootcaller 38, Hexhand 46 (×0.94 non-Petrel) — Petrel base 62 already far above them even before multipliers. Ground combat speed: `ground_speed` 8.5 walk / `ground_sprint_speed` 14.5 Shift-sprint (fast strafing/combat).

### Targets (Josef)
- **Cruise / WASD combat feels too fast** — drop it noticeably: slower walk/sprint strafe game and slower cruise/hover so combat has weight; keep the fast-flight vibe.
- **E Unibooster strictly fastest** (ram cruise > max boost; strike burst highest).
- **Boost** second; **cruise (W)** third; **hover** slowest. Petrel fastest base flyer (above other heroes' 38–48 boost) but not absurd; Skein later pass may exceed with skilled kinetic play (not this pass — leave Skein alone).
- Remove excessive flight multiplier stacking (cap total flight speed multiplier; suit-mode/tier shouldn't turn 30→43).

### Proposed numbers — balanced compromise (tune ±10% in `npm run dev`/sandbox)
Josef: E stays **82**; don't gut boost/cruise so hard they feel slow — trim the excess/multiplier stack instead.
- **E Unibooster: unchanged** — `petrel_ram_speed` **82**, `petrel_ram_slow_speed` 42, `petrel_ram_strike_speed` 104, `petrel_ram_strafe` 20 (flat, no multipliers). **82 > every other speed**; nothing wrong with it.
- `petrel_kit.tres` + `iron_man_kit.tres`: `ground_speed` 8.5 → **7.5**, `hover_speed` 16 → **13.0**, `boost_speed` 62 → **58.0**; `game_config.hero_iron_man`: `flight_cruise_speed` 30 → **27.0**, `ground_sprint_speed` 14.5 → **11.5**.
- `petrel_controller.gd`: `TIER_SPEED` → `[0.85, 1.0, 1.10]`; add `flight_speed_mult_cap` (**1.15**) applied in `_speed()` when flying over the combined tier × suit-mode result (THRUSTERS 1.25 no longer stacks to ×1.4375; ground uses existing multipliers on lower bases).
- Resulting worst-case (Omega + THRUSTERS) caps: hover **15.0**, cruise **31.1**, boost **66.7**, **E 82** → **E 82 > boost 67 > cruise 31 > hover 15** (vs old 43 cruise / 89 boost / 82 E). Trims: cruise −28%, boost −25%, ground walk ~7.5→9.4 max (was 10.6), sprint ~11.5→14.4 max (was 18.1) — weightier WASD combat without losing speed vibe; boost still fast and Petrel still fastest base (67 > Ringwright 48, others unchanged; MK1 lower). No `grit.json` E changes needed.
- **Tests:** `petrel_pass_check` assert speed ordering under worst-case multipliers (Omega+THRUSTERS): **E 82 > boost cap 66.7 > cruise cap 31.1 > hover cap 15.0**; other-hero boost caps < Petrel boost cap; telemetry/readout; update any hardcoded expectations (tests, copy/menus, `grit_compare`); measure strafe/combat feel in `npm run dev`.

---

## 6. Impact damage + knocked-out camera & ringing (depth, not overdone)

### Current state
- `petrel_controller.gd:_check_crash` (~709) triggers crash ragdolls above `crash_wall_speed` 20 / `crash_floor_speed` 25 but comment says *"Nothing here hurts him; the tumble is the price."* `_check_launch_impact` (~1313) handles ragdoll wall/floor impacts with sparks/dust/shake but **no damage**; `_check_sky_drop`/`land_from_sky` is safe; `apply_damage(payload)` on the hero exists (armor absorb/cooked reductions, host-authoritative scaling in `NetManager._on_damage_received` + `_rpc_hero_damage`) but nothing routes self-impact damage into it. Ragdoll enemies got fall damage in `ragdoll_pool.gd` (pattern exists).
- `HeroCamera` has trauma shake/roll/FOV; `VisorOverlay` has `hit_flash`; no knock-out/tinnitus treatment.

### Plan
- **Self-impact damage (host-authoritative through existing hero damage path):**
  - Hard landing (flying/boost/guided-fall landing above safe speed, not E/Ctrl slam/controlled exits): damage = `(impact_speed - fall_damage_min_speed) × fall_damage_per_mps`, capped; tunables `petrel_fall_damage_min_speed` ~24 m/s, `petrel_fall_damage_per_mps` ~2.2, `petrel_fall_damage_max` ~55 (tune).
  - Wall crash (flying/boost/ragdoll impact above `wall_damage_min_speed` ~16 m/s; existing `_crash` and `_check_launch_impact` wall branch): damage = `(hit - wall_damage_min_speed) × petrel_wall_damage_per_mps` (~1.8), capped.
  - Ragdoll from the sky / enemy launch floor impact (`_check_launch_impact` floor branch, LAUNCH/DOWN landing): falling-speed damage = `(down_speed - ragdoll_floor_min_speed ~16) × ragdoll_floor_damage_per_mps` (~2.0), capped; wall branch same as wall damage.
  - Route via host: add a small helper/RPC (e.g. `NetProtocol`/`NetManager.request_impact_damage(hero_peer, amount, tag, at)` or reuse `_on_damage_received` payload with `source_peer_id = 0`, `source_tag = "fall"/"wall_crash"/"ragdoll_impact"`) so **host applies** scaling/armor absorb/cooked reductions and sends `_rpc_hero_damage` to the owner (singleplayer applies immediately). Existing `_hit_immunity`/invulnerable windows still respected for combat grace, but own crash clears it as today; own crashes floor HP at 1 (don't finish a bare hero) while enemy-launched ragdoll impacts can kill. Lobby/safe zones no damage. Once per crash (flag/cooldown) to avoid multi-tick double hits. HUD hp/telemetry updates automatically; add `feel.json`/hit tags if needed (`fall_impact`, `wall_crash`) with hit-react/camera shake but never `Engine.time_scale`.
  - Tunables in `grit.json` petrel.* (+ `game_config.hero_iron_man.flight_rules.*` fallbacks).
- **Knocked-out camera + ringing noise (local-only, not overdone):**
  - On wall crash / ragdoll wall impact / hard floor landing / ragdoll-from-sky floor impact (and on downed hp=0 crash to ground): trigger a local `HeroCamera.knocked(strength, seconds)` effect — brief roll/tilt, heavy damped wobble + drop, slow recovery over ~0.6–0.9 s, slight FOV dip; scale by impact speed; respect `HudPrefs.reduce_motion()` (keep tiny flash only). Also dim/desaturate the visor edge briefly via `VisorOverlay`/`tactical_visor` (`knocked` timer) so the screen feels concussed without blocking gameplay.
  - Ringing/tinnitus: synthesized `petrel_ringing.wav` (high sine ring + soft hiss, 2.5–3.5 s decay, layered quieter second tone) via `build_petrel_sfx.mjs`/AudioMixer; plays local-only on the same events, volume/intensity scaled by hit speed (not too loud), fades out automatically, stops on respawn/downed recovery; optional ducking of other SFX slightly; no hearing-damage harshness. Respect reduce-motion (still can ring, maybe quieter).
  - Keep it depth not punishment: short (~0.7 s camera, ~2.5–3 s ringing), only on real hard impacts, not every bump/knockback.
- **Tests/captures:** petrel checks simulate hard landing/wall crash/ragdoll floor in Test World and assert HP drop amount within tunable range, once per crash, host applies in co-op path, flooring at 1 hp for self-crash, HUD hp updates; camera knocked state triggers/decays & reduce-motion respected; `npm run dev` manual checks (jump off height, fly into wall, get launched by boss, verify camera/ringing); reel/video capture frames of knock effect.

---

## Part A order & gates
1. Baseline on `petrelfixes` (post-Tempest main): `petrel_pass_check`, `feel_pass_check`, `sandbox_check`, `smoke_test --part=fight`, `petrel_reel` baseline.
2. Braking/reverse flight → parse, petrel checks, reel frames, `npm run dev` feel.
3. Pulse buff + hit confirmation + arm-following pulse FX → parse, petrel checks, reel hit/miss, `npm run dev` strafing/flying fire check, audio cue built (git-ignored WAV note for Windows).
4. Unibeam charge + 1 s windup + power → parse, petrel checks, server checks if sync touched, reel, hitch.
5. Sidewinder salvo + more explosions → parse, petrel checks, reel salvo sequence, `npm run dev`, hitch.
6. Speed balance → parse, petrel checks speed-order, `npm run dev` combat feel, measurements, any copy/tests.
7. Impact damage + knocked-out camera/ringing → parse, petrel checks, `npm run dev` manual (high fall / wall / boss knock / ragdoll), hitch, audio cue built.
8. Final: `hero_cards.json`/kit copy (LMB/X/RMB text), `petrel_pass_check`/`feel_pass_check`/`smoke_test`/`petrel_reel`, full `npm run check` ×2, `sandbox_check`, `respawn_check`, `hitch` (general/tempest), `server_test` relevant, captures inspected by eye. Keep `PETREL_PASS_STATUS.md` (untracked) current each slice; commit by file name.

## 7. Frame spikes / smoothness (Josef has specifics — awaiting his list)

Josef will list the exact frame-spike scenarios he is seeing; plan to fix them as a dedicated perf slice (Part A if quick, otherwise fold into Part B/perf pass):
- Reproduce every spike in **`npm run dev`** (Test World) and measure with `gdq` `tools/hitch.tscn` (general + `--petrel`/`--tempest`/`--skein` modes) + `perf.gd`; record worst frame, where, and frames dropped; target <80 ms budget but aim for no visible hitch (<~16–25 ms on RTX 3060).
- Known suspect classes to audit once scenarios are listed: first-time VFX/audio/model/shader loads during combat (pre-warm in `Warmup`/`PetrelFx.warm`/audio warm), per-frame allocations/HUD `_draw` work (tactical visor, visor overlay, reticle/floating text), pooled FX/spark/ragdoll/gore burst caps (per-frame bursts), particle/trail creation, `create_timer`/lambda churn, physics queries during flight/ram, cape/sash simulation, sync/physics interpolation snaps, and `Engine.time_scale` never used.
- Add a hitch case for each reported spike (e.g. finisher first use, salvo burst, ram, nova, unibeam, knock-out camera, picking up/entering combat) and fix at source (pool/prewarm/cap/cache), not by hiding.
- Gate: `hitch` general + `--petrel` all events under budget, `npm run dev` smooth in real play; re-run after Part B too.

## Part B (separate harder pass — see `PETREL_REFOCUSER_SUIT_PLAN.md`)
Q = **Arc Refocuser** (radial knockback burst → deploy back-blade turret mode: slower, energy-hungry overcharged pulses + blade rays) **plus suit touch-up** (remove beak/crest, Iron-Man-like helmet/face, quick red/gold paint, add-on armor plates that can fall off via cooked plates). Do Part B after Part A/after Tempest.
