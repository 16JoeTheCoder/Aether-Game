# Review prompt — Tempest plan (for Gemini 4 Neon High)

You are a senior combat designer and Godot 4.8 engineer. Review a pass plan **before** a lead agent implements it. Be decisive: where you can settle a design or engineering question, settle it with a concrete recommendation (your decisions will be treated as authority, the way the Petrel iteration plan folded in its review). Only leave a question open where the answer is genuinely Josef's taste or playtest feedback.

## Repo

`Iron Aether Swarm` — Godot 4.8-stable (Forward+, Jolt Physics, strictly typed GDScript), stylized superhero open-world survival game. 6 original heroes (Petrel, Tempest, Skein, Ringwright, Rootcaller, Hexhand — Roster slots 0–5, order = network id), 1–5P host-authoritative co-op, 4 biomes, 8 bosses, 2-hour run cap. `main` now includes the Petrel iteration (commits `55de469`, `2b8e023`) and its first pass (`1a198ac`).

## What we are reviewing

`TEMPEST_PASS_PLAN.md` — the **next** Tempest pass (look + flight-axe pass), after the earlier Tempest deep pass (`TEMPEST_PASS_STATUS.md`, branch `tempestpass` @ `8984c7e`). The plan was drafted after an Opus 5.5 Medium critique and then patched by the planning agent. **It has not had a Gemini review yet — you are that review.**

Josef's direction for Tempest:
- **Thor from Infinity War.** Heavy, catastrophic, storm-god power fantasy — OP-feeling and very fun.
- **But not so strong he is the only hero people pick.** Top bruiser, not a roster-defining auto-pick; the other five must stay fun/viable and co-op bosses must not melt.
- **He needs a lot of new flight animations** — a real flight/hover set on par with what the Petrel iteration just got (`PetrelPoses`/`PetrelAnimator`, Stage 2 of `PETREL_ITERATION_PLAN.md`), not a couple of placeholder poses.
- The other issues already in `TEMPEST_PASS_PLAN.md` are real user-visible bugs/requests: T-pose in flight/locomotion, landing legs freezing while sliding, maul must be gone (always an axe from MK1), axe cutting-edge-first, straight crosshair throw + embed/recall, enemy ragdolls returning to walking mid-air (global fix), Q storm bolt replacing Stormcall, E sky-jump → axe-down ground lightning replacing Sky-Leap, subtle lightning aura, tests/copy/captures.

## Read first

- `TEMPEST_PASS_PLAN.md` — **the plan under review**.
- `PETREL_ITERATION_PLAN.md` — the immediately preceding pass that just landed on the same codebase; use it as the benchmark for depth, specificity and stage ordering, and note what its review caught that this plan may repeat or miss.
- `TEMPEST_PASS_STATUS.md` — what the previous Tempest deep pass actually built (kit, cape, helm, Odinforce, `StormFx`, tunables, open items).
- `AGENTS.md` — non-negotiables, character rules (especially rule 10, as amended for Petrel), commands/gates.

## Code to verify against (do not trust the plan's claims; check them)

- `aether/scripts/player/tempest_animator.gd` (`_flight_clip_for`, `_flight_pitch_scale`, `update_pose`, weapon/cape/regalia, `_has_jets`), `tempest_combat.gd`, `tempest_hero.gd`, `tempest_cape.gd`, `tempest_regalia.gd`, `storm_hammer.gd`.
- `aether/scripts/player/hero_rig_animator.gd` (`_uses_authored_flight`, `_flight_clip_for`, `_clip_for` landing override, pitch/bank/aim, `_build_effects`, thruster/gear code), `hero_pose_bank.gd` (`tempest_*` clips, `is_brawler` arm hacks, `author_overrides`), `hero_motion.gd`, `hero_flight_modifier.gd`, `hero_combat.gd`, `hero_camera.gd`, `hero_plates.gd`.
- Petrel reference implementation from the just-landed iteration: `petrel_poses.gd`, `petrel_animator.gd`, `petrel_controller.gd`, `petrel_combat.gd`, `petrel_missile.gd` — what a full flight-pose set and hero-scoped combat rewrite looks like now.
- Shared systems to be touched: `enemy_base.gd`, `ragdoll_pool.gd` / `PhysicsImpactBus` / `Fx` (ragdoll path), `aether/scripts/net/net_manager.gd` (host-authoritative damage/RPC patterns), `scripts/core/warmup.gd`.
- Data/tests/tools: `aether/data/grit.json` (`tempest.*`, `petrel.*`), `aether/data/game_config.json` (`hero_tempest.*`, `hero_iron_man.*`), `aether/data/hero_cards.json`, `aether/data/heroes/storm_breaker_kit.tres`, `aether/tools/tempest_reel.gd`, `aether/tools/feel_pass_check.gd`, `aether/tools/smoke_test.gd`, `aether/tools/petrel_pass_check.gd`, `aether/tools/hitch.gd`.
- Note: a combat-only testing map launched with `npm run combat` is used for combat tuning; check whether it exists on `main` (it may live in another session's branch/tooling). If missing, say whether the plan should depend on it or fall back to Test World/sandbox.

## What to produce

1. **Verdict** — is the plan ready to execute, needs revision, or wrong on key points?
2. **Factual audit** — verify every claimed bug, file/line site, and current behaviour against the code. Flag anything stale, misdiagnosed, or missing (e.g. what `TempestAnimator._flight_clip_for` and `_uses_authored_flight` actually do today; what `storm_hammer.gd` already supports for throw/embed/recall; whether the ragdoll bug path really returns to AI mid-air; what Petrel's iteration changed in shared files that Tempest must rebase over; whether `hero_rig_animator.gd`'s landing override is the real cause of frozen legs).
3. **Gaps vs Josef's goals** — specifically:
   - Does it actually deliver **Infinity War Thor** (power fantasy, spectacle, fun) rather than just bug-fixing Tempest? Is Odinforce left too plain ("unchanged")? Is the axe/lightning/throw/catch fantasy complete?
   - Does it protect **"not the only hero pick"** with concrete balance guardrails and a cross-hero check, without nerfing the other heroes or melting co-op bosses?
   - Is the **flight animation overhaul** specified to Petrel-iteration depth (hover variants, cruise/bank/turn/climb/dive/strafe, boost silhouette/turn/surge/brake, transitions, additive layers, dedicated `TempestPoses`/`TempestAnimator`, clip-to-state wiring, vision-gated reel/frame sheets, axe/cape clear of head/cape volume, pitch/bank conventions)? If not, expand it into an exact clip/state list.
   - Any missing work the plan forgot: sounds, warmup/hitch, net sync for embedded axe/ragdoll kills, late-join, co-op rules, save compatibility, HUD/card copy, existing hero tests, `AGENTS.md` rule 10, credits/licences, capture/review set, Windows audio regen.
4. **Feasibility & risk** — call out over-scoped items, hidden coupling to Petrel's fresh code, things that should be cut/deferred for speed (give a concrete **defer/cut list**), and anything that risks regressing the other five heroes or the just-landed Petrel iteration.
5. **Binding decisions** — a numbered list of concrete decisions the executor must follow (like the Petrel review's 10 points): per-area design specifics, numbers/tunable names and ranges, architecture choice for Tempest animation clips and additive layers, ragdoll fix design (owner until grounded — kill, keep ragdolling, or stagger; pool cap behaviour; wall/fall kills credit), throw/embed/recall and LMB-RMB rules, Q/E mechanics, names, casts, hitstop vs no `Engine.time_scale`, VFX/audio approach, HUD/copy, tests to update first, and gate order.
6. **Revised stage order** — exact execution order (rebased on the latest Petrel commits), with a small test/vision gate after each stage and full gates once at the end.
7. **Open questions for Josef only** — taste/playtest items, kept short.

Be concrete and code-grounded: cite files/lines. Do not write implementation code; return the critique and revised plan.
