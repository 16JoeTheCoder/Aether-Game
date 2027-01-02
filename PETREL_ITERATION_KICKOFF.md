Continue the Petrel pass in this same thread/repo (`/home/main/Documents/Aether-Game`, branch `petrelpass` @ `1a198ac`). You already know the codebase from the first Petrel pass — **no cold start, no repo tour, no re-reading docs beyond what you need**. Read `PETREL_ITERATION_PLAN.md` for the full combined plan; that is the spec.

Josef approved all 10 Gemini 4 Neon High decisions, including:
- one energy bar (Petrel-only via `is_petrel()`/kit flags; remove heat/Icing Stall/repulsor channel-recharge for Petrel; Shift boost drains ~8–10 energy/s);
- E guardrails (~40% damage reduction not full i-frames, 35 energy, 10–12 s CD, boss drill cap ~260–320, shared ≤30% armor shred cap across E/X, pierce mobs once + exit explosion);
- E ring-thruster GLB on pelvis + legs posed locked inside (no leg bone deformation; keep cooked plates/greaves intact);
- no `Engine.time_scale` hitstop — recoil/camera/muzzle/sound/target flash only;
- HUD kit-driven (`tactical_visor`/`energy_ring_hud` flags), original labels only (`ARC`/`SALVO`/`NOVA`/`UNIBOOSTER`/`UNIBEAM`), no Marvel/JARVIS text, intensity + reduce-motion toggles;
- keep `REPULSOR_GRAVITY_WELL` enum slot, repurpose it; unify `Keel Beam` → `Unibeam`;
- deferred cuts: HUD boot-sweep, Unibeam ground-scorch decals, extra LMB recoil variants;
- animations prioritized: flight/hover overhaul before Unibeam/HUD, HUD last;
- optional balance: may trim other heroes' top/flight speeds slightly (~5–10%, tunable) so Petrel feels fastest while fair and all six stay green.

Deliver the full plan in order: Stage 0 baseline/audit → single energy → flight/hover animation overhaul → LMB pulses → RMB shoulder hatch/homing salvo (remove Gravity Well/purple) → Q Repulsor Nova → E Unibooster → X Unibeam WOW → Petrel tactical HUD → tests/copy/docs/captures. Keep all first-pass wins (clean suit, guided fall/roll, Ctrl smash, Alt nothing for Petrel, crash ragdoll, Space relight, crosshair aim fix, `tools/petrel_pass_check.tscn`).

Autonomy: you own implementation details; deviate where simpler/better and note why. Update `petrel_pass_check` first, use fast targeted checks (`parse_check`, petrel/smoke/hitch), full `npm run check` once at end, gdq for captures/headless tests, commit by file name only, leave other-session files/notes untouched, update cards/kit/AGENTS rule 10/tunables. Report commits, evidence, tunables, deviations and open items.
