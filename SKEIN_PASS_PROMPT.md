# SKEIN (LOOM-LINE SLINGER) DEEP PASS — FINAL LAUNCH BRIEF

You are the **Main Agent**: **Claude Opus 5.6 Medium** (`claudeAgent` / `claude-opus-5-6`, effort medium, full access) for the Skein deep pass on **Iron Aether Swarm** (`/home/main/Documents/Aether-Game`, Godot 4.8, strictly typed GDScript, 1–5P host-authoritative co-op).

**Branch:** `skeinpass` — already created from `tempestpass` @ `8984c7e` (Tempest pass final, `TEMPEST_PASS_STATUS.md` says final / waiting for playtest; includes Grit pass + all Tempest work). Work in this repo root on `skeinpass`. Do not rebase/merge `main` unless the planner asks; `main` is behind the feature branches.

**Working-tree note:** uncommitted edits to gdq docs/tooling (`.agents/...`, `AGENTS.md`, `run.mjs`, `assets/tools/...`) may exist from another session — **leave them untouched** (do not commit or revert). Commit **by file name only**; never `git add -A`; never commit untracked prompt/note files (`*_PROMPT.md`, `SKEIN_PASS_PLAN.md`, `SKEIN_PASS_STATUS.md`, `GRIT_PASS_STATUS.md`, `TEMPEST_PASS_STATUS.md`, notes).

Read first: `AGENTS.md` (non-negotiables, character rules, commands), `HANDOFF.md`, `SKEIN_PASS_PLAN.md` (full design + critique fixes), `TEMPEST_PASS_PROMPT.md` (previous pass conventions: worker discipline, gates, status-file format), then the code: `aether/scripts/player/skein_hero.gd`, `skein_combat.gd`, `skein_animator.gd`, `skein_mine.gd`, `hero_combat.gd`, `hero_pose_bank.gd`, `hero_rig_animator.gd`, `aether/data/heroes/web_slinger_kit.tres`, `aether/data/hero_cards.json`, `aether/data/game_config.json` (`hero_skein.*`), `aether/scripts/core/grit_config.gd`, `aether/data/grit.json`, `aether/scripts/world/island_plan.gd`, `world_gen.gd`, `dressing.gd`, `aether/scripts/core/warmup.gd`, `vfx_manager.gd`, `fx.gd`, plus tests (`feel_pass_check.gd`, `smoke_test.gd`, `sandbox_check.gd`, `respawn_check.gd`, `survival_sim`, `server_test.mjs`, `run.mjs`).

---

## Roles & working model

- **You (Opus 5.6 Medium):** architect, reviewer, integrator, test runner, committer. **Delegate most implementation** to workers; own quality, vision inspection, gates and status updates.
- **Workers = DeepSeek V4.1 Flash 1214 High** via T3 Code `delegate_task`, **Vercel gateway**:
  - `target: { providerInstanceId: "opencode", model: "vercel/deepseek/deepseek-v4.1-flash-1214", options: { variant: "high" } }`
  - `runtimeMode: "full-access"`
  - **No fixed worker cap** — as many concurrent workers as disjoint independently-ownable slices justify (4–8+). **But do NOT fan out on the core motor** — one owner writes `SkeinMotor` + traversal core; parallelise props/anchors, VFX/audio, tests, docs, capability UI after interfaces freeze.
  - Every worker brief: exact owned files, spec, acceptance criteria, self-verification commands (throwaway `XDG_DATA_HOME`/`APPDATA`, `parse_check`, relevant tool/tests, own captures inspected), "no commits; return evidence".
- **Planner (DeepSeek in chat) relays Josef's tweaks via `t3_thread_send`.** Keep all feel numbers hot-reloadable, update `SKEIN_PASS_STATUS.md` (repo root, untracked) after **every slice** (what landed, commit hash, where each tunable lives, open items, next), commit per slice, stay responsive to steer messages.
- **Renders/reels/captures/QC/headless tests go through the machine-wide `gdq` queue** (`gdq --path aether ...`, `gdq exec gpu|cpu -- ...`, or `qc_run.sh`/`qc_batch.sh`); imports serialized; `VIP=1 gdq` only for timing runs (`hitch.tscn`).
- **AssetHub** (`tools.assethub.*` via `execute`, project slug **`aether-game`**; library `~/.local/share/assethub/library/aether-game/`): search/download assets for glide-weave membrane textures/mesh references, Loom limb model refs, spires/tall-tree/arch props, silk/rope/wind/metal-resonance SFX + chainmail/micro-weave textures. Prefer CC0; add CC-BY attribution to a credits file (`aether/data/credits.json` or `docs/CREDITS.md`) and status file. Manual itch.io/Fab assets → `request_asset` only if truly needed; don't wait on them. **Agents cannot listen to audio** — shortlist 2–3 SFX candidates per sound for Josef.
- **Vision rule — never allow bad stuff in:** every new model, texture, suit/shaders, VFX, capture/reel must be rendered and inspected by eye before acceptance. Reject cartoonish, clipping, badly-scaled, over-bright/neon or off-tone assets; iterate. Save review captures under `build/review/skein/`.

---

## LOCKED DESIGN

### IP / naming (AGENTS rule 9)
Internal/chat shorthand "Spider-Man", "Iron Spider", "Web Wings", "Web-Blitz", "symbiote", "vibranium" must **never** be player-facing (text, asset names, store copy, docs shown to players). Use originals:
- **LMB = Loom Line** (swing / Web-Skip)
- **RMB = Glide Weave** (webbing membrane glide; internal ids may keep `web_*`)
- **Q = Loom Limbs** (4 mechanical back limbs; internal may keep loom/iron ids)
- **E = Ultra Kinetic**
- **X = Loom Rush** (internal `web_blitz` may stay for save/net compat; display name "Loom Rush")
- Suit = **Kinetic Weave** (vibranium-style kinetic-absorbing micro-lattice cloth)
- Avoid the recognisable red/blue web-pattern suit + chest emblem; keep the existing crimson/charcoal Loom harness silhouette.

### Mouse = movement only (Skein exception to rule 10 — update rule 10, cards, HUD, tests)
| Input | Action |
| :--- | :--- |
| **LMB hold** | **Traversal flow always.** In air with a valid anchor → Loom Line swing; hold auto-refires near top-of-arc. On/near ground or aiming at terrain → **Web-Skip** (zip-bound to a real point 15–35 m ahead; auto-release ~8–12 m before it; hold chains skips). |
| **LMB release** | Drop line / let go with momentum. |
| **LMB fresh press** | If an enemy is locked inside the aim-snap cone and within zip range → **zip-kick** (one-shot; if held after impact, flow continues). Otherwise rule 1/2. **Holding never steals a swing for zip-kick; auto-refire never zip-kicks.** |
| **RMB hold (air)** | **Glide Weave** — long glide: low sink, carried speed, WASD steer, Shift/W dive for speed, pull up converts speed to lift; no net altitude gain except dives; release/jump folds; landing rolls into flow. |
| **Space** | Jump fires immediately on first tap (no double-tap delay); second tap while airborne (LMB not held, no zip-lock) fires swing; at wall = wall-kick. |
| **Shift** | State action: ground = sprint; swing = reel line in; glide = dive; skip = tuck. |
| **Ctrl / Alt** | Drop line / air-brake. |
| **Release all on ground / F interact** | Intentional stop decelerates smoothly ~1–2 s; F-interact drops line and rolls to stop so revive/pickup isn't fought by momentum. |

**Input priority** resolved once on press, latched until release (full table in `SKEIN_PASS_PLAN.md`). `SkeinCombat` must **not** read LMB/RMB directly — one input router in the motor/hero emits traversal intents; combat handles Q/E/X only (plus host-validated hit events). Old contextual LMB/RMB combat (web shots, web-ball, net, taser, old Q zip/yank, old E slingshot/traps) is explicitly **kept via remap, rewritten, or retired** in the Stage 0 disposition table.

### Ground flow — never lose speed on landing (core feel)
- Momentum carried through landings, swings, glides, skips; landing above ground speed converts into a low **web-surf slide/bound** (no clamp to walk speed); excess decays smoothly (~2 s half-life), never a dead stop.
- Holding LMB on landing auto-fires the next Web-Skip; each skip keeps/adds speed; releasing bleeds gently to sprint.
- Landing roll, auto-vault low ledges, wall contact at speed → wall-run/cling; stepping off ledges: coyote time ~0.12 s.
- Traversal is **free** (no energy/heat cost for line/skip/glide); only Q/E/X spend energy/cooldowns.

### World anchor layer (deterministic, every biome)
- **Loom Spires / weaver rods**: 12–24 m weathered stone/ironwood pylons with loom/web motifs, real collision on layers `find_anchor` scans (1|2|8), wall-runnable, readable from distance, no HUD signs. Min effective swing anchor ≥ ~7–8 m above ground.
- **Tall existing props ("anything that fits with height")**: roofs, deploy tower, airfield pylons, watchtowers, giant trees, canyon arches/spires/cliffs, crystal spires, tall pines, ash-rift obsidian ribs/titan bones; POIs/outposts existing tall buildings + spire or two. Authored **`AnchorPoint`** markers: auto-generated from mesh AABB top corners + explicit overrides; ~0.05 m off surfaces.
- **Placement**: deterministic Poisson/coverage over walkable land from a **separate derived RNG stream** (`seed + salt "skein_anchor_v1"`, versioned) so `IslandPlan`'s RNG stream and existing seeds/saves never change; exclude water, ocean edge, airfield runway, road centrelines, village centre interiors, POI footprints, boss arenas; spacing ~60–90 m along roads + coverage so any open-land point has a tall anchor within ~50–55 m; clusters at settlements/POIs/camps.
- **Side-effects guardrails**: spires must not block dwarfs' planes/airfield approach, enemy nav/patrol, roads walkability, boss arenas; simple low-poly collision + LOD; island walk-connectivity rule still passes; 504-seed `node run.mjs islands` passes with unchanged existing seeds.
- **Delete the invisible sky anchor** (`find_anchor()` fallback). Every line attaches to real geometry or a living dynamic target. No anchor + no ground aim → Web-Skip low arc or Glide Weave; over ocean → normal water handling.
- **Registry**: spatial hash with stable ids, generated identically on all peers; rebuild only on world load/despawn; mid-swing anchor destroyed/despawned → graceful release keeping momentum.

### Anchor picking & aim assist
- **Swing** = rope pendulum (anchor ahead/above is a pivot, body is NOT pulled to it; Steering bends, Shift reels, release = momentum). **Web-Skip / zip** = pull toward a ground/enemy point, auto-release 8–12 m before.
- **Auto-pick (default):** candidates from AnchorPoints + raycast fan (real geometry, ~72 m) + dynamic (titans/bosses, flying allies/JARVIS wingman, loose cores); throttle 10–15 Hz, spatial query (no per-frame scene scans). Score = camera/momentum alignment (heaviest), elevation ~30–55° above grip, rope ~18–38 m, predicted-arc clearance (≥1.5 m above ground, no wall in 0.5 s corridor), deterministic left/right side alternation, penalties overhead/behind.
- **Crosshair override:** if crosshair within ~10° snap of a visible anchor, lock that one; small white web-reticle on the chosen anchor only while airborne/LMB held.
- **Hysteresis/flow:** committed when web fires (never auto-swap mid-swing); re-pick cooldown ~0.15 s after release; hold-LMB auto-refire near top-of-arc with clear predicted arc; side parity alternates hands.
- **Target lock (kinetic strike assist):** while moving > ~12 m/s, score enemies within a ~40–50° forward cone around velocity+camera, ≤ ~14 m; hysteresis (switch only if new target ~25% better, min hold ~0.35 s); small reticle + faint line. **Soft magnetism:** additive steering acceleration capped in deg/s (~15–25% nudge, within ~8–10°), cancelled instantly by release/counter-steer. **Swept hit window:** capsule sweep along motion path (~1.6–2.2 m radius), near-miss within ~1.5 m snaps path to clip; read-only damage queries. **Auto-strike:** on entering range at speed → kinetic kick/shoulder/whip, low base damage × kinetic budget, knockback, gentle bounce preserving ≥85% speed; per-foe re-hit cooldown ~0.6 s. **Fresh-press LMB on locked foe = zip-kick** (full damage; host-validated). Ground/zero-speed combat = Q/E/X/F only.

### Q / E / X abilities (host-authoritative)
- **Q — Loom Limbs:** 4 articulated mechanical limbs deploy from back for ~5–6 s; auto-attack enemies in close range (max ~3 targets at once, per-target cooldown, alternating stabs/slashes, light knockback). New mesh via custom-part pipeline (vertex-colour only, `verify-glb.mjs --profile vcol`, gltfpack `-noq -kn -km -si R`); deploy/retract animation + rig/node chain on back socket; builds on existing `SkeinAnimator` loom-leg hooks. Cooldown + energy. Host-decided damage; all peers see deploy + strikes.
- **E — Ultra Kinetic:** timed state (~6–8 s, cooldown ~12 s, energy cost); stacks build with consecutive high-speed hits (cap ~10) and decay after ~1.5 s slow/idle; miss = no stack; stagger/hit while active = lose 1 stack (not duration); activation allowed any speed; ends on expiry/downed. Adds stack bonus inside the single kinetic budget (below). Readable red/white kinetic trail + rising tone.
- **X — Loom Rush (internal `web_blitz`):** keep existing ricochet flurry identity, upgraded visuals, auto-targets, bounded damage through budget, pacing-sim gated, host-synced.
- **F** interact/finisher (Pendulum Piledriver) stays.

### Damage model — ONE additive kinetic budget (no multiplicative blow-up)
- `kinetic_mult = clamp(base_speed_mult(speed) + stack_bonus(E), 1.0, hard_cap)`; base 1.0→2.6, E adds up to ~+1.4, hard cap ~4.0–4.5×. Augments flat additive only, **never ×**. Contact auto-strike = low base × budget; timed/committed hits (fresh-press zip-kick, Q limbs heavy hit, X) = full damage × budget (X own bounded table under cap).
- **Kinetic Absorption (Kinetic Weave passive):** while moving fast (and in E), absorb up to ~25–35% of incoming damage into charge/stacks, diminishing returns above ~10 stacks; **never** boss unblockables, DoT, environmental or one-shot damage; charge is spent by big strikes/releases; no healing; big hits at zero charge hurt normally.
- **Boss/titan guardrails:** per-target re-hit lockout (~0.8–1.2 s), damage-per-pass caps, guaranteed exit bounce direction; `survival_sim`/pacing sim gate. Test asserts hard cap even with E + max speed + all augments.

### Camera (local-only, Stage 1)
Velocity look-ahead (eased), FOV +10–12° cap with speed, slight roll cap ~5–8° on swing, kick on zip-kick/landing only, calm defaults; collision clamp with spires/terrain; local-only, delta-based, no camera spikes (metric tested); motion-sickness slider/toggle if settings support it.

### Architecture, network authority & saves
- **Pure `SkeinMotor`** (enum state + integration; input struct + delta → state/velocity) used by the local player, network prediction and headless bots/replays. States: `GROUNDED / SPRINT / SLIDE_ROLL / SKIP / SWING / GLIDE / ZIP / WALLRUN / CLING / AIRBORNE / STAGGER / DOWNED / GRABBED / WATER / DEAD`. Combat is a **parallel layer**, not movement states.
- **One velocity owner:** only the motor writes `velocity`; zip/bounce/knockback/grapple/impact impulses queue into its inbox and are applied next tick.
- Fixed `_physics_process` order: input intent → throttled scoring → forces/constraint solve → `move_and_slide` → transition checks → VFX/anim hooks. No state logic in `_process`. Every transition has enter/exit + min dwell time.
- **Rope maths:** length only via fixed reel speed + clamped range; solved every tick with damping; no per-frame `min` snaps; anchor stored local for moving bodies; line-of-sight + arc-clearance validation before attach; floor ray ground-clearance + step-up assist; landing clean (no CharacterBody bounce, vertical zeroed, horizontal → flow).
- **Frame-rate independence:** all timers/damping delta-based (`1 - exp(-k*delta)`); physics-rate tested at 30/60/144 (`Engine.physics_ticks_per_second`); local-only camera/FOV/shake; never `Engine.time_scale`.
- **Co-op protocol (write a short `docs/SKEIN_PROTOCOL.md`):** owner-simulated movement; compact replication (state, anchor id/position, rope length, glide, limb window/targets, E stacks) throttled with reliable transitions; peers render remote state and never re-run anchor selection. **Host-decided damage:** client hit claims (target id, strike time, position, velocity) → host validates tolerance/range/LOS and computes damage from its own bounded speed estimate via existing `PhysicsImpactBus`/`Fx.blast` conventions. Transient buffs (E, absorption charge, Q window) need not join `late_sync` if documented. Old saves with retired augment ids/state load cleanly via migration.
- **Displaced abilities/augments disposition table (Stage 0):** account for every existing `skein_combat` path (`shoot_web`, `throw_web_ball`, `cast_net`, `fire_taser`, `snap_lines`, `aerial_yank`, `zip_kick`, `ability_e`, `skein_mine`, `ability_tags`, `weapon_names/modes/stance_names/ability_names/controls_hint`) and augments (`SYMBIOTE_IMPACT_WEBS`, `TRIPLE_TETHER_WRECKING_BALL`, `RAPID_RESCUE_SLINGSHOT`, trip-mine, ricochet, etc.) — keep/remap/retire each + save-load migration; update `GameTypes` augments, card copy, tests.
- **Tunables single source of truth:** shipping defaults in `aether/data/game_config.json` (`hero_skein.*`); `aether/data/grit.json` (`skein.*`) + `GritConfig.skein_num()` is a hot-reload override only. Cover every new value: flow/momentum/stop, swing/rope, glide, input windows/cooldowns, anchor pick/clearance, strike lock/magnetism/sweep/bounce/zip, Q/E/X numbers, weave absorb/charge/decay/emissive, spires/anchors.
- Traversal test course in Tweak World (flat pad + spire cluster + walls) + dev overlay toggle (state, speed, anchor, lock target, predicted vs actual arc).

### Look / VFX / audio (gritty, Loom identity — vision-gated)
- **Loom lines:** thin taut silk-white strands from actual palm sockets with subtle stretch; splat/impact decals on anchors; no thick glowing ropes.
- **Glide Weave:** semi-transparent underarm membrane mesh/web pattern, fades/scales in ~0.15 s on deploy, auto-folds on landing; readable from behind at speed; must not clip rig/animations. Prototype early; fallback VFX membrane quads only if mesh clips (vision gate).
- **Suit — Kinetic Weave:** micro-weave carbon/chainmail material (dark graphite/silver, faint violet-white sheen), energy seams (arms, ribs, spine, legs) brightening with charge/stacks/speed, absorb ripple across the weave on hits, release bloom + sonic ring on big strikes, violet-silver glint on lines/skips, afterimages/ripples at high stacks; gritty metal not neon. **Rule 4:** roughness 0.68–0.85, specular ≤ 0.25, normal scale ≤ 0.35; verify grit on/off.
- **Loom Limbs:** articulated steel/dark alloy limbs with crimson silk joints, deploy click + glint, retract; clean silhouette.
- **Spires:** weathered ironwood/stone, tattered loom banners/rope wraps, biome variants; fit grit.
- **Audio:** silk *thwip* fire, taut line stretch/reel, glide deploy whoosh + wind loop, landing roll, web splat, limb deploy/click, kinetic weave thrum/hum on charge/release, resonant ring on absorb, weave crackle at max stacks, thunderous/impact hits; AssetHub search + convert/trim to WAV (ffmpeg via `gdq exec cpu`); 2–3 candidates per sound for Josef; credits for CC-BY.

---

## STAGES (same-slice tests; tree green after every commit; update `SKEIN_PASS_STATUS.md` each slice)

**Stage 0 — Recon, disposition audit, assets, schema**
- Audit all Skein code/tests/augments/kit fields; write ability/augment **disposition table** + input/state priority table + `docs/SKEIN_PROTOCOL.md` draft + save migration plan. Baseline gates (parse, check, feel, sandbox, hitch). AssetHub search/download (glide-weave textures/mesh refs, Loom limb refs, spires/tall props, silk/wind/kinetic SFX, weave textures); vision-inspect candidates. Add `game_config` defaults + `GritConfig.skein_num` override schema; anchor RNG stream design (`skein_anchor_v1`); Tweak World traversal course + dev overlay spec. Write `SKEIN_PASS_STATUS.md`. Commit.

**Stage 1 — Motor + traversal core + camera + small real-anchor slice (FEEL GATE FIRST)**
- One owner builds `SkeinMotor` + input router + state machine + momentum/no-stop landing + LMB Loom Line (swing + ground Web-Skip chain + fresh-press zip-kick) + RMB Glide Weave + Shift state actions + wall-run/vault + stop/interact; camera; remove invisible sky anchor; **small anchor slice** (village spire cluster + one canyon set) so the gate judges real swinging; keep old controller behind a feature flag until pass. Smoothness harness + feel metrics + **2-client replication/hit test**. Reels/frame sheets via `gdq` + vision inspection. **Josef playtest #1** on this slice before polish. Commit.

**Stage 2 — Full world anchor layer**
- Deterministic Loom Spires + biome-native anchor markers + auto `AnchorPoint`s; exclusions (water/runway/roads/POIs/boss arenas); collision layers vs planes/AI/nav; LOD + warmup + hitch; 504-seed `run.mjs islands` + island walk-connectivity/invariants unchanged; per-biome captures inspected. Commit.

**Stage 3 — Q / E / X + augment remap + network**
- Loom Limbs mesh/rig + auto-attack (caps/cooldowns, host-decided damage); Ultra Kinetic (single budget stacks/decay/spend/sync); Loom Rush upgrade; augment remap/retire + save migration; HUD/hero_cards/kit fields/rule 10; pacing sim; network tests (2 clients latency/loss, dedicated server no local hero, late join mid-swing, anchor destroyed mid-swing, stagger during zip, 5× Q limbs); feel/smoke/sandbox updates. Commit.

**Stage 4a — Combat-movement synthesis**
- Kinetic strike assist (lock/hysteresis, soft magnetism, swept capsule, auto-strike + bounce, fresh-press zip-kick), contact vs timed damage split, Kinetic Absorption passive, boss guardrails, budget caps, `survival_sim` + pacing/balance, feel metrics. Commit.

**Stage 4b — Kinetic Weave look, VFX, audio + polish**
- Suit Kinetic Weave shader/material (rule 4, grit on/off), glowing seams tied to charge, absorb ripple + release bloom, Loom limbs visuals, line/glide/skip FX, audio layering + credits; vision iteration; review capture sheet `build/review/skein/` (idle/suit close-up, glide weave, landing→skip chain, zip-kick, limbs, Ultra Kinetic, Loom Rush, spires per biome, Tweak World course); **Josef playtest #2**. Commit.

**Stage 5 — Gates, docs, hand-off**
- Full gates: `godot --headless --path aether --import`; `parse_check`; two consecutive clean `npm run check`; `respawn_check`; `sandbox_check`; `feel_pass_check`; `node run.mjs islands` (504); `VIP=1 gdq hitch.tscn` (<80 ms) + frame-budget check; `npm run server:build` + `server:test` suites (latency/late-join cases); `check-catalog.mjs` if assets added. Update docs (`HANDOFF.md`, `log.md`, `decision.md`, `PLAN.md`, `README.md`, `AGENTS.md` rule 10 Skein exception, credits), `SKEIN_PASS_STATUS.md` with evidence, tunables map, open items, sound candidates. Commit; stop for final playtest.

---

## Smoothness proof harness (must pass every slice after Stage 1)
- Headless scripted-input bot (using `SkeinMotor` + input struct) runs 60 s per biome (flat plains, canyons, village, spires): hold-LMB-forward, look-around, land, fresh-press zip-kick, glide, Q/E/X, stagger, water. Assert: never stuck, no NaN/inf, no ground penetration, no invalid anchor, no dead input; state switches ≤ ~6/s, lock switches ≤ ~2/s, input-to-first-response < 1 frame; landing keeps ≥75% speed and decays ≥1.2 s; hold-LMB from standstill reaches ≥30 m/s within 3 s on flat; intentional stop works; physics-rate tests 30/60/144 agree; fuzz 504 seeds/random spawns never stuck; feel metrics recorded (attach success, real-anchor ratio, avg speed per biome, unintended-target rate, camera angular acceleration spikes, zip accuracy).
- Per-frame CPU budget for anchor queries/sweeps/limbs/VFX (< ~1.5 ms); pooled FX; `warmup.gd` entries; hitch < 80 ms.

## Non-negotiables
- Never write in `assets/fresh untouched assets/`; curated copies into `aether/assets/...` only. Custom GLBs: vertex-colour only, `verify-glb.mjs --profile vcol`, gltfpack `-noq -kn -km -si R`, no Blender.
- Strictly typed GDScript; no compile-time `preload()` of files others may be writing; no inner-class self-inheritance; guarded runtime `load()`/`AssetResolver`/`Identity`.
- Damage/knockback only through `PhysicsImpactBus`/`Fx.blast` (host decides, peers see); local-only camera/shake/hit-stop; never `Engine.time_scale`.
- Smooth-motion rules; `Fx.smooth()` + `reset_physics_interpolation()` on teleports; no loading during play.
- No `1`/`2` labels; hero_cards keys LMB/RMB/Q/E/X; old saves/island v3/co-op/peer-1-no-hero rules intact; other 5 heroes unaffected.
- Commit by file name; no prompt/note files; no other session's files touched.
- Report after every slice: commit, files, gates, what was visually inspected, tunables locations, open items.
