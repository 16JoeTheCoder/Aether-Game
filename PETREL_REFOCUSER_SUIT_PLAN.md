# PETREL HARDER PASS — PART B: ARC REFOCUSER + SUIT TOUCH-UP

Separate, harder pass after Part A (`PETREL_FINAL_PASS_PLAN.md` quick fixes) and after the Tempest pass. Baseline = post-Part-A `main`. Petrel only (do not regress Part A, Petrel contract, 6 cooked plates, clean hands/back rules except the new refocuser attachment). Tunables `grit.json` → `petrel.*`; copy `hero_cards.json`, `petrel_kit.tres`/`iron_man_kit.tres`; asset pipelines `assets/tools/asset-pipeline/build_petrel.mjs` / `build_petrel_gear.mjs`; tests `petrel_pass_check.gd`, `feel_pass_check.gd`, `smoke_test.gd`, `sandbox_check.gd`, `petrel_reel.gd`; renders via `gdq`; hands-on testing in **`npm run dev`** (Test World), numeric tuning in `npm run sandbox`.

This pass combines **two things Josef asked to combine**:
1. **Q rework — Arc Refocuser** (radial knockback burst + deploy back-blade lightning-refocuser turret mode).
2. **Suit touch-up** — remove the beak (Petrel looks like a bird), make him read more Iron Man; quick base paint + add-on armor plates that can also fall off.

---

## 1. Q — **Arc Refocuser** (display name original per AGENTS rule 9; confirm "Arc Refocuser"/"Refocuser Array" with Josef; internal `refocuser`)

Reference images: Iron Man Mark LXXXV back array — silver hub on spine with 6–8 red/gold blades fanning like wings, blue-white edge emitters. Build our own original model/silhouette (do not copy Marvel geometry/textures 1:1).

### Behavior
- **Cast (Q):**
  - 0.25–0.3 s charge → **radial repulsor burst at Petrel's position** (keep current Nova defense): 12 m radius, knockback impulse ~40, damage ~90–100 × weapon_mult, 0.9 s stun, projectile deflection ~8 m, `cut_tether`, prop damage; flying keeps momentum (remove the current `velocity *= exp(-2.5*delta)` damping during charge/cast so it works at 30/55 m/s and at altitude).
  - Immediately **deploys the Refocuser** from his back: blades fan out ~0.25 s with spring overshoot, hub/core glows, emitters light; enters **Refocuser mode** for `refocuser_duration_s` ~8 s.
  - Ends: Q again (retract early), energy below `refocuser_min_energy` (~20), stun/ragdoll/knockout, X Unibeam starts (fold), E Unibooster folds it. Cooldown on mode end (~8 s; tune; maybe shorter if cancelled early).
- **Mode effects ("light turret, can still move but slower, higher energy drain per shot, more damage and more attacks, sick to look at"):**
  - Movement × `refocuser_move_mult` (~0.55) on ground and flight; boost disabled/capped very low; no E super-flight while deployed; can still reposition/dodge — a slow floating/braced gun platform. Flight uses upright turret hover pose; ground uses braced stance.
  - **Overcharged LMB:** pulse cost × ~1.8 (`refocuser_pulse_cost` ~10 energy vs 5.5), damage × ~1.6 (~50 vs 32), faster cadence × ~0.75 (~0.15 s), **more attacks** — each trigger fires main alternating palm ray (full damage) **plus two back-blade emitter rays** (±5–7° spread, ~50% damage each, same range or shorter; tune total ~2.5× base DPS at ~1.8× cost). Optional RMB salvo bonus while deployed: +1–2 missiles or ~25% faster lock (keep small/tunable, default off or +0).
  - Optional upkeep drain `refocuser_drain_per_s` (~2–3/s) on the one energy bar so it's a real leash vs E/X.
  - Numbers tunables: `petrel_refocuser_duration_s` 8.0, `petrel_refocuser_cooldown_s` 8.0, `petrel_refocuser_move_mult` 0.55, `petrel_refocuser_pulse_cost` 10.0, `petrel_refocuser_pulse_damage_mult` 1.6, `petrel_refocuser_pulse_interval_mult` 0.75, `petrel_refocuser_blade_rays` 2, `petrel_refocuser_blade_damage_mult` 0.5, `petrel_refocuser_blade_spread_deg` 6.0, `petrel_refocuser_drain_per_s` 2.0, `petrel_refocuser_min_energy` 20.0, `petrel_refocuser_salvo_bonus` 0. Keep existing `petrel_nova_*` for cast burst.

### Look / assets / animation / VFX / audio
- **New vcol GLB** via `assets/tools/asset-pipeline/build_petrel_gear.mjs` (pattern: `petrel_unibooster`, `petrel_hatch`): `aether/assets/models/petrel/petrel_refocuser_lod0.glb` (and lods as pipeline produces) — silver hub + core, 6–8 blades (3–4 per side fanned like wings; red/gold plate paint, blue-white edge emitters, dark mechanical hinge/struts), using `Part` prop utilities/vertex colours per repo asset rules (`gltfpack -noq -kn -km -si R`, no quantization; `verify-glb --profile vcol`; no Blender MCP). Attach to `spine_03`/back mount **outside HeroGear slots** so the 6 cooked plates and `back_ports == 0` stay intact (it is a refocuser, not a jetpack; update tests that assert back pieces). Register in `warmup.gd`, `asset_catalog.json` via check-catalog/import.
- **Poses** (`petrel_poses.gd`/`PetrelAnimator`): `petrel_refocuser_deploy` (blades fan + arms spread/recoil), `petrel_refocuser_loop` (ground braced / flight upright turret hover, weapons-ready; additive aim/bank layers), `petrel_refocuser_out` (snap retract), overcharged pulse poses (alternating palm mainly from blades/hand, stronger recoil, blade tip muzzle flashes), cast burst pose matching radial knockback; retune `petrel_nova_air/ground` or replace with refocuser cast.
- **VFX:** blade edge glow + core pulse, arcs between blades, deploy shimmer, per-pulse blade emitter zaps (fan rays same path as pulse impact), bigger overcharged muzzle flash, mode particles; radial burst at cast reused/upgraded `nova_burst`; warm all new FX (`PetrelFx.warm`, `Warmup`).
- **HUD:** visor already shows energy/reticle/waits — add refocuser mode indicator/timer + per-shot energy burn readability (kit flags stay `tactical_visor`/`energy_ring_hud`; no Petrel hardcode leaks).
- **Audio:** deploy whir/clunk, mode hum loop, overcharged pulse zaps (higher/pitched), blade ray fire, retract; reuse/layer existing `petrel_*` bank or synth via `build_petrel_sfx.mjs`; update Windows regen note.
- **Co-op/sync:** mode start/end + cast burst via reliable RPC visual stages (`_rpc_refocuser` or extend `_rpc_nova`), host-authoritative damage via `Fx.blast`/`PhysicsImpactBus`, blade rays follow pulse damage path (host damage authority as pulses today), sync active mode for late join/remote (`sync_peer` or short-buff sync); tests `server_test`/`smoke`.
- **Balance:** sandbox benchmark vs Part A pulses/E/X; mode should feel strong but cost energy + speed; verify no boss trivialization (E/X interplay) and energy-empty auto-retract.
- **Drone alternative (rejected for now):** would overlap RMB salvo homing missiles and lower agency; keep as possible future augment, not Q.

### Verification/captures
- `petrel_pass_check`: cast radial burst knocks close enemies back; mode deploy/retract duration/cancel/energy-empty; movement mult ground+air; overcharged cost/damage/cadence + blade ray count/damage/spread; E/X folds; `back_ports == 0`/cooked plates intact; host sync; reel: cast ground/air, deploy/loop/out, overcharged pulse + blade rays, mode HUD, refocuser close-ups front/back/side, flight turret.

---

## 2. Suit touch-up (combined into this pass)

Josef: **"remove the beak man that sucks, Petrel has a beak he kinda looks like a bird"**; make him **more like Iron Man**; **quick base paint jobs and some plates add-on that can also fall off**.

### Current state (facts)
- `assets/tools/asset-pipeline/build_petrel.mjs`: original "storm-seabird flight suit" on 65-joint UAL skeleton; head is a streamlined seabird skull with **hooked beak**, continuous wrap-around lantern visor and **swept crest quills/cheek feathers** (~lines 81, 122–160). Generates `Petrel_Body`, `MkI_ScrapPlates`, `MkII_ShoulderPods`, `Omega_WingFlaps_ChestAperture`, lods `petrel_lod0/1/2.glb`.
- `HeroPlates` currently gives Petrel `_flat_plate` for back/forearm slots (plain bevel slabs) plus generic cooked plate pieces (`hero_shoulder_plate`, `hero_chest_plate`, etc.) mounted per slot; plate loss/cracking/flight-off handled by `CookedLedger`/`PlateDebris`/`_on_lost()` (6 plates: HELMET, CHEST, SHOULDER, GAUNTLET, BACK, BOOTS — do not change slot indices).
- `HeroKitResource` livery colours: `primary_color` navy, `accent_color` bone, `emissive_color` orange (recoloured via `hero_armor.gdshader` / paint classes in `build_petrel.mjs`); `iron_man_kit.tres` uses red/gold/cyan.

### Plan
- **Remove the beak / bird look → Iron-Man-style helmet & face:**
  - Rebuild the head in `build_petrel.mjs`: smooth rounded armored helmet dome, clean gold faceplate with narrow angular eye slits/visor arc, jaw/cheek plates, no beak, no hooked mandible, no crest quills/feather sweep; keep 65-joint UAL skeleton/bone names/skin weights/clip compatibility and existing socket names (`head_visor`, etc.). Original hero design (not a literal Marvel copy) but reads as sleek red/gold armored knight/Iron Man mask.
  - Optional subtle neck/collar clean-up where crest/feathers met shoulders so helmet meets torso cleanly; no clipping with visor/HUD attachments, eye-glow overlays and plates.
- **Quick base paint jobs:**
  - Classic red/gold armored livery: `petrel_kit.tres`/`iron_man_kit.tres` primary red (~`#b32024`), accent gold (~`#e2b43c`), emissive white-cyan arc reactor/eyes (~`#9fe8ff` or keep orange? classic arc reactor cyan/white); adjust `build_petrel.mjs` vertex-colour palette classes (red paint primary plates, gold faceplate/accents/thigh/shin/forearm panels, dark steel joints, glow reactor/eyes) and ensure `hero_armor.gdshader`/`SurfaceKit` matches; keep grit palette off/on readable (darker weathered red, not toy bright) within rule-4 material ranges.
  - Paint all 3 Mark assets coherently (MkI scrap still worn/plain with red base paint, MkII shoulder pods, Omega flaps/aperture + refocuser blades matching).
- **Add-on plates that can also fall off (use existing cooked armour system):**
  - Add visible chunky add-on plate meshes modeled/attached to the 6 existing cooked slots (and replacing the plain `_flat_plate` slabs for Petrel):
    - HELMET: faceplate/brow cap plate (falls with helmet crack → head under-layer exposed/soot),
    - CHEST: arc-reactor breastplate over chest,
    - SHOULDER: pauldron caps L/R visible on suit (while MkII/Omega shoulder pods still work),
    - GAUNTLET: chunky forearm gauntlets L/R (clean hands; replaces flat plates),
    - BACK: sculpted back plate under/around refocuser hub/hatches (hatches/refocuser still mount outside slots),
    - BOOTS: armored greave/boot caps (keep thruster FX sockets).
  - Wire them through `HeroPlates` (+ `FITTINGS`/`SLOTS` Petrel branch) so `PlateDebris.prepare_cracks`/wear/soot applies and on plate loss the add-on piece **flies off with clang** via existing `_on_lost`/`PlateDebris` path; no new plate slots/indices; `back_ports == 0` stays (no jetpack); tests update (`sandbox_check`, `petrel_pass_check`, smoke) while keeping 6 cooked plates behaving.
  - Model as skinned pieces on the body mesh (like Mark submeshes) or attached vcol/add-on GLBs via gear pipeline — choose the cleanest that supports per-plate hide/fall-off; plates must move with skeleton (skinned or bone-attached), no gaps/clipping in flight/hover/boost poses.
- **Assets/pipeline:** rerun `build_petrel.mjs` and `build_petrel_gear.mjs` (node asset pipeline; `gltfpack -noq -kn -km -si R`, no quantization; `verify-glb` per profile; `sync-to-godot.mjs --file ... --out-dir ...`; no Blender MCP); reimport serialized; update `asset_catalog.json`/check-catalog; update `Docs/GENERATED_ASSETS.md` if tracked; make sure `lods` and `asset_catalog` roles match.

### Verification/captures
- Visual: front/right/top and back/side close-ups of idle, hover, cruise, boost, LMB/throw/refocuser deployed, all 3 Marks and grit on/off day/dusk; **plate-loss test sequence** (each plate cracked → flies off → visible gap/soot) inspected by eye; no beak/crest remains; face reads armored hero, not bird; no clipping with hatches/refocuser/helmet overlay.
- Tests/gates: `petrel_pass_check` (plates/cooked/back_ports/refocuser), `sandbox_check`, `feel_pass_check`, `smoke_test`, `hitch` (<80 ms after warmup), `npm run check` ×2, `server_test` relevant; catalog check; final day/dusk reels inspected.

---

## 3. Finishers — slower, smoother, no lag (paired with this lead-agent pass per Josef)

Josef: finishers are sick, **but laggy and too fast — slow them down a little**.

### Current state
- `HeroCombat.finish()` (`hero_combat.gd:990-1014`): teleports hero beside victim (`step… 1.6 m`), `NetProtocol.execute_aerial_finisher` host kill, `GameEvents.aerial_execution_triggered`, `black_box_highlight_triggered` (hit-stop `hit_stop_black_box_ms` 120 ms), `Fx.spike("aerial_execution")`, `energy=cap`, heal 25%, `_hero.begin_execution(execution_duration_s)` = **0.8 s** (`game_config.hero_iron_man.combat.execution_duration_s`), `camera.splat(0.8)` (shake 0.5 for full duration), `_tag_team`.
- `HeroCamera.splat(seconds)` = just `add_shake(0.5)` for the duration; controller `AERIAL_EXECUTION` state drags velocity (`move_toward(DOWN*40, 60)`), animator clip `aerial_exec_grab`, `feel.json` finisher tier (`hit_stop_s 0.11`, `camera_kick 0.92`, shake 0.62, flash 0.2, sparks 28, debris 14, sfx_db 3.0).
- Lag sources likely: first-use load of `Fx.spike("aerial_execution")` pool/effect shaders/audio/`big_impact_02` pack (`VfxManager._on_execution` uses `_pack("big_impact_02", …)` + `Fx.pulse` + `shake_at`), `NetProtocol.execute_aerial_finisher` kill gore/dismember burst, `black_box_highlight`/comic overlay creation, camera splat shake over long duration, execution animation clip first play, and the sudden 1.6 m teleport (physics interpolation/camera snap).

### Plan
- **Slow it down a little (target total ~1.15–1.35 s, tunable `execution_duration_s` / `petrel_*`? use `hero_iron_man.combat.execution_duration_s` shared for all heroes or per-kit; default ~1.2 s):** staged timing beat (tunables): close-in/wind-up ~0.25 s (hero slides/dashes to victim instead of instant teleport — short lunge with `reset_physics_interpolation()` / smooth step, no snapped frame) → strike/impact ~0.15 s with local-only hit-stop (never `Engine.time_scale`) + camera kick/shake pulse → hold/follow-through ~0.45 s (finisher pose, victim gore/ragdoll, `Fx.pulse`, black-box highlight) → settle/recover ~0.25–0.3 s (camera eases back, hero returns to control/movement). Keep i-frames/heal/tag-team timing aligned; all tunables in `game_config.json`/`grit.json` (e.g. `finisher_windup_s`, `finisher_impact_s`, `finisher_hold_s`, `finisher_settle_s` derived or explicit `execution_duration_s` 0.8 → 1.2).
- **Camera/feel:** replace flat full-duration `splat` shake with a smoother choreographed beat — zoom-in/close-up push (FOV tighten + slight orbit/look-at victim), impact punch/shake localized at the strike moment, slow pull-back during hold, ease-out recovery; respect `HudPrefs.reduce_motion()`; no constant rattle for 1.2 s. Extend `HeroCamera.splat` or add `finisher_cam(victim, phases)`; keep camera collision safe (no wall clipping).
- **Animation:** ensure finisher clip matches new 1.2 s beat for all six heroes (Petrel `aerial_exec_grab`/execution poses in `PetrelPoses`/`hero_pose_bank`/`hero_moves`), wind-up/strike/hold/settle; victim animation matches (hit/ragdoll/gore at impact frame not before); no T-pose/frozen mid-clip.
- **Remove the lag spike:** pre-warm at `Warmup`/startup: `aerial_execution` spike pack/pool/shaders, `big_impact_02` pack, finisher sounds, black-box highlight/comic text, gore/dismember bursts for finisher, execution clips; replace one-shot heavy allocations with pooled/capped effects; ensure kill/gore via existing pooled paths; add `hitch.tscn` event `finisher (first)` (and a second use) to general + `--petrel`; measure and iterate until worst frame is under budget (aim <25 ms on RTX 3060) and no visible hitch in `npm run dev` repeated finishers.
- **Tests/captures:** `feel_pass_check`/`smoke_test` execution-duration and finisher checks updated; `hitch` new finisher event passes; capture reel frames at wind-up/strike/hold/settle and video in `npm run dev`; verify all 6 heroes finishers still work (shared `finish()`), co-op host-authoritative kill unchanged, heal/tag-team/black-box still fire, no `Engine.time_scale`.

---

## Order for Part B
1. Baseline post-Part-A; branch `petrelrefocuser`.
2. **Suit head/helmet + paint** (`build_petrel.mjs`, livery colours, rebuild/import, vision-gate helmet/body all Marks + flight poses) — biggest visual risk, do first so refocuser/plates are built on final body.
3. **Add-on plates that fall off** (`hero_plates.gd` + models, plate-loss sequence captures/tests).
4. **Refocuser asset** (`build_petrel_gear.mjs` GLB, mount on back over new plate, warmup/catalog, close-up vision gate).
5. **Finishers** — slower staged beat (~1.2 s), smooth camera choreography, pre-warm/pool to remove the lag spike, hitch finisher case, all-6-hero pose/timing + captures.
6. **Arc Refocuser Q mode** (combat/poses/VFX/audio/HUD/RPC/tests/captures/balance) with Part A pulse/energy integration.
7. Final copy/cards/kit (`hero_cards.json` Q description, controls hints, ability names), tests updated in-slice, full gates, captures, status file (`PETREL_PASS_STATUS.md` untracked).

Workers: lead owns model/anim/VFX/feel/Q mode + vision; delegate copy/tests/catalog/audio synth/capture runs if useful.
