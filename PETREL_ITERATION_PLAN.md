# PETREL ITERATION PLAN (combined) — after Gemini 4 Neon High review

Baseline: `petrelpass` @ `1a198ac` (first Petrel pass already landed: clean suit — no forearm barrel/rocket pack/back jets, flat back/forearm plates keeping 6 cooked plates; guided fall + roll; Ctrl air smash; Alt nothing for Petrel; wall/fast-ground crash ragdolls; Space relights jets; shots to crosshair; `tools/petrel_pass_check.tscn`). This iteration builds on that commit; do not regress those wins. Petrel only (Roster slot 0, PETREL / legacy IRON_MAN); other five heroes unaffected.

Josef reviewed and approved all 10 Gemini points (1 Oct 2027).

## Gemini 4 Neon High decisions folded in (it has authority)
1. **Single energy bar is Petrel-scoped**, via `is_petrel()` / kit flags — `HeroCombat` and `PetrelHero` are shared base classes. Retire heat/Icing Stall + repulsor channel/recharge for Petrel only; other heroes/hazards/mutators untouched.
2. **Shift boost costs energy** with one bar: drain ~8–10 energy/s while boosting (Josef confirmed).
2b. **Point 8 option approved:** may slow the other heroes slightly (e.g. 5–10% top/flight speed trim, tunable) so Petrel feels relatively faster while remaining fair and regression-safe; evaluate during balance, keep all six heroes tests green.
3. **No `Engine.time_scale` hitstop.** Pulse punch = camera/arm recoil, muzzle ring/flash, crisp audio, target-only 1–2-frame visual flash/pose freeze.
4. **Never remove `GameTypes.AugmentType` entries** (network/save indices). Repurpose `REPULSOR_GRAVITY_WELL` (e.g. +2 salvo missiles or Nova radius); update kit/cards; unify kit `"Keel Beam"` with card `"Unibeam"`.
5. **HUD must not hardcode Petrel** (AGENTS rule 6; existing visor has two `is_petrel()` leaks). Drive tactical visor from new `HeroKitResource` flags (`tactical_visor`, `energy_ring_hud`).
6. **E Unibooster collision fix:** during E suppress `_check_crash()`, drop enemy/boss bits from `collision_mask` (keep terrain/walls `1|2`), run non-allocating `intersect_shape` sweep with per-cast `hit_ids`: mobs pierce once (lethal/heavy gore), bosses take capped drill tick (stagger + `apply_armor_shred`) then one exit detonation. Owner drives velocity + `_rpc_unibooster_fx(active)`; host validates hits/explosions through `PhysicsImpactBus`/`Fx.blast`.
7. **E model:** do not deform leg bones. Attach vcol ring-thruster GLB to `pelvis` (hidden until E), pose legs straight/locked inside the ring; keep `greave_l/r` untouched so `hero_plates.gd` plate-stale logic never trips. Pool hard-light lance mesh on `chest_core`; register assets in `warmup.gd`.
8. **Shoulder hatches:** mount two flush hinged trap hatches on `spine_03` outside `HeroGear` slots (pop open 35° on salvo, auto-close ~0.4 s); keeps `back_ports == 0`, no jetpack, 6 cooked plates.
9. **Missiles:** fix timeout `queue_free()` -> explode; add ~0.18 s pop-out ballistic delay + capped angular turn rate (rad/s); add lightweight fire RPC so remote peers see missiles; unlock RMB hold-lock from MK1; expiry explodes (liked). Homing can miss/overshoot/terrain.
10. **HUD:** draw cheaply in `VisorOverlay._draw()` with zero per-frame allocations; world lock brackets max 4; original labels `ARC` / `SALVO` / `NOVA` / `UNIBOOSTER` / `UNIBEAM` (no Marvel/JARVIS text); replace heat arc with contextual Q/E pips; add `hud_intensity` + `reduce_motion`.
11. **Balance guardrails:** one shared non-stacking armor-shred cap (≤30%) across E and X; E gets ~40% damage reduction instead of full i-frames, 35 energy + 10–12 s CD, boss drill cap ~260–320; Q Nova 28 energy + 8 s CD, no shield gain; LMB pulse 5–6 energy @ ~0.2 s cadence; RMB 4 energy/missile (4 tap / 6 hold, 3 s CD). Keep `release_harpoon()` on Q and E.
12. **Reorder:** flight/hover animations before Unibeam/HUD; HUD last. **Defer/cut for speed:** HUD boot-sweep flourish, Unibeam ground-scorch decals (80 ms hitch cap), extra LMB recoil clip variants (2 crisp L/R clips + procedural kick suffice).
13. **Tests first:** update `petrel_pass_check.gd` (currently asserts `_end_repulsor_channel`, `REPULSOR_READY`, `_repulsor_beam_outer`, `ICING_STALL` escape); then gates: `--import` → `parse_check` → updated `petrel_pass_check` (Nova/Unibooster/salvo/pulse) → `smoke_test` → `VIP=1 gdq hitch.tscn` (<80 ms) → `npm run server:test` + gdq flight/combat/HUD captures. Full `npm run check` once at end.

## Final combined plan (order)

### Stage 0 — Baseline & audit
- Work on `petrelpass` (1a198ac) or rebase on latest Petrel branch; keep first-pass wins and tests.
- Audit/update cards, `petrel_kit.tres`, `AGENTS.md` rule 10 (Petrel no icing stall), tunables (`grit.json petrel.*` via `GritConfig.petrel_num`, `game_config.json hero_iron_man.*`), visuals, tests.
- Add tunables for pulse cadence/cost, salvo/homing/hatch, Nova, Unibooster, energy drain, HUD intensity/reduce motion.

### Stage 1 — Single energy bar (Petrel only)
- Remove repulsor `CHANNEL/RECHARGE` states/lockout, `heat`, Icing Stall path for Petrel (scope by `is_petrel()` so shared base code keeps other heroes intact); Shift boost drains ~8–10 energy/s (approved).
- One energy bar powers LMB pulses, RMB missiles, Q, E, X; regen when not spending; HUD energy arc ring; update rule 10/tests/cards.

### Stage 2 — Flight & hover animation overhaul (make-or-break)
- Petrel-specific full-body clips instead of generic reused poses: hover (3 idle variants: scan, weight shift, palm stabilizer corrections), strafe L/R, climb/sink, backward drift; cruise (forward line, banked turns L/R, climb/dive, speed lean, strafe look); boost (throttle silhouette, hard-turn lean, surge kick, brake/hover-catch); takeoff, hover↔cruise↔boost blends, guided-fall entry/roll, crash/recover.
- Additive velocity/accel/bank/aim layers; no T-pose/head clipping; vision-gated reel/frame sheets early.

### Stage 3 — LMB Repulsor Pulses
- Replace channel beam with alternating-palm pulse system: tap crisp pulse, hold auto-repeat at cadence (~0.2 s); 5–6 energy per pulse.
- Punch: palm thrust/recoil, body+camera kick, muzzle ring/flash, heavy crisp SFX, target-only flash/pose freeze; no `Engine.time_scale`.
- 2 crisp L/R recoil clips + procedural kick (defer extra variants). Keep aim-to-crosshair point fix. X Unibeam only sustained beam.

### Stage 4 — RMB Shoulder Salvo + remove Gravity Well
- Remove purple Gravity Well (`cast_gravity_well`, `_gravity_well`, purple VFX, `cooldowns["alt"]` path) and repurpose `REPULSOR_GRAVITY_WELL` augment (e.g. +2 salvo missiles / Nova radius).
- Flush hinged shoulder/trap hatches on `spine_03` outside HeroGear slots; open 35° on salvo, glow tubes, recoil, auto-close.
- Missiles from back/trap ports: 0.18 s pop-out ballistic arc + inherit suit velocity + capped turn rate/accel; target loss/overshoot/terrain miss; small splash; timeout explodes; lightweight fire RPC; RMB hold-lock unlocked from MK1.
- Tap = salvo at aim-cone targets (4), hold = more locks/follow-up volley (6); 4 energy/missile, 3 s CD; fun homing, not instant boom.

### Stage 5 — Q Repulsor Nova (replaces Guard)
- Charge ~0.3 s: grounded wide brace or airborne compact hover-brace knees tucked, palms pulled to chest/reactor, coil; release arms snap wide/forward-down, chest thrust, blue-white radial AoE ~10–14 m shockwave, knockback/stagger, deflect projectiles during charge/peak, camera kick/FOV punch; 28 energy, 8 s CD; no shield gain; keep `release_harpoon()`; new animation/VFX/SFX; update cards/tests.

### Stage 6 — E Unibooster ram drive (replaces Dash)
- New vcol ring-thruster GLB via Node asset pipeline (`gltfpack -noq -kn -km -si R`, `verify-glb --profile vcol`, no Blender MCP), attached to `pelvis` hidden until E; legs lock straight inside ring (greaves untouched); pooled hard-light point/shield hologram on `chest_core`, hands forward; body horizontal missile posture; transform/launch/ram/explosion/recover animations; asset in `warmup.gd`.
- Fastest hero speed, high forward speed limited steering; 35 energy + 10–12 s CD; ~40% damage reduction not full i-frames; terrain/walls 1|2 stay collidable; suppress crash ragdoll during E; sweep hit detection per cast: mobs pierce once lethal/heavy gore, bosses capped drill damage (~260–320) + stagger + shared ≤30% armor shred, then one big exit explosion; terrain impact detonates; ends hover/fall/roll; host-validated damage; keep `release_harpoon()`.
- Vision/balance/perf/network tests; no boss trivialization.

### Stage 7 — X Unibeam WOW pass
- Charge: chest aperture opens, arc reactor flare, spinning rings, rising sound. Release: thick layered beam, bloom/edge distortion, bass, sustained camera shake/recoil, dust/pebbles lifted, big wind-down; keep ≥360 DPS + armor shred, local-only hit-stop/time_scale 1; defer ground-scorch decals if hitch risk; sync shared armor-shred cap ≤30%.

### Stage 8 — Petrel tactical HUD (last)
- Driven by HeroKitResource flags (`tactical_visor`, `energy_ring_hud`), not hero-name checks; clean existing visor is_petrel leaks.
- World-space lock-on brackets (max 4, snap/fade, missile pips), minimal dynamic reticle, energy arc-reactor ring, contextual Q/E/missile hatch/charge panels, directional damage arcs, visor-edge vignette; original labels only (`ARC`/`SALVO`/`NOVA`/`UNIBOOSTER`/`UNIBEAM`); `hud_intensity` + `reduce_motion` toggles; zero per-frame allocations; defer boot-sweep flourish.

### Stage 9 — Tests, copy, docs, captures
- Update `petrel_pass_check` + `smoke_test`/`feel_pass_check`/`sandbox_check`/`server_test` for new pulse/Nova/Unibooster/salvo/no-heat rules; cards/kit copy unified (`Unibeam`); AGENTS rule 10; docs/status.
- Gates: `--import` → `parse_check` failed=0 → updated `petrel_pass_check` → `smoke_test` → `VIP=1 gdq hitch.tscn` (<80 ms) → `npm run server:test` → `npm run check` once → gdq captures (pulse, salvo hatch/homing/miss, Nova, Unibooster transform/ram/explosion, Unibeam, HUD, flight/hover animation sheet) inspected by eye.
- Report commits, tunables, evidence, deviations, open items.
