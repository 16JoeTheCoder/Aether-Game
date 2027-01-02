# SKEIN (SPIDER-MAN) PASS — DRAFT PLAN (not launched)

Status: **PLANNED ONLY — do not launch until Tempest pass is playtested/tuned and Josef gives the go.**
Branch when launched: `skeinpass` (off the latest green branch at that time).
Run model: **Claude Opus 5.6 Medium** lead (`claudeAgent` / `claude-opus-5-6`, effort medium) + **DeepSeek V4.1 Flash 1214 High** workers (`opencode` / `opencode-go/deepseek-v4.1-flash`, `variant: high`), no fixed worker cap, AssetHub assets, `gdq` renders, vision-gated captures.

Hero: **Skein, Loom-Line Slinger** (`skein_hero.gd`, `skein_combat.gd`, `skein_animator.gd`, `skein_mine.gd`, web_slinger_kit.tres).

---

## The problem

Classic Spider-Man traversal needs tall buildings. Aether is mostly open terrain: flat village/airfield, wilds, basalt canyons, crystal highlands, ash rift. Today `find_anchor()` raycasts up/ahead for terrain/props/trees/titans/flying friends and, when nothing is found, uses an **invisible sky anchor 26 m ahead + 28 m up** — functional but fake, and speed dies the moment he touches flat ground.

## Locked direction (from Josef)

1. **Add a world anchor layer** across every biome (deterministic; no save breakage).
2. **Ground web-skip** exists, but must feel natural and **must not lose speed when he lands** — momentum flow is the core feel.
3. **Web wings** with long glides.
4. **Mouse = movement only** (LMB + RMB + Shift/Space movement verbs). **Q and E = special abilities.** X = ultimate.
5. Keep the **Loom** identity (silk/line webs, not generic spider); gritty tone (fits grit pass); vision-gated visuals.
6. **IP naming (rule 9):** "Spider-Man", "Iron Spider", "Web Wings", "Web-Blitz", "symbiote", "vibranium" are internal/chat shorthand only — never player-facing text, asset names or store copy. Use originals: **Loom Limbs** (Q), **Glide Weave** (RMB), **Kinetic Weave** (suit/passive), **Loom Line / Skip**, **Loom Rush / Blitz** etc. Avoid the recognisable red/blue web-pattern suit + chest emblem; stay with the existing crimson/charcoal Loom harness silhouette.

---

## Traversal design — "the whole island is the web"

### Mouse / movement verbs (no hidden combat dependence)
| Input | Verb | Behaviour |
| :--- | :--- | :--- |
| **LMB** (hold/tap) | **Web Line** | **Hold = traversal flow, always.** In air near a real anchor → fire line + pendulum swing; hold auto-refires near the top of the arc. On/near ground or aiming at terrain → **Web-Skip** (zip-bound to a real point 15–35 m ahead; auto-release ~8–12 m before the point so he never slams into the ground); holding chains skips. **Release LMB** = let go/drop line with momentum. **Fresh LMB press** while an enemy is locked inside the aim-snap cone and within zip range → **zip-kick** (host-validated impact; still the movement line). Holding never steals a swing for a zip-kick; auto-refire never triggers zip-kick. |
| **RMB** (hold in air) | **Glide Weave** (web wings) | Deploy underarm membranes → long glide: low sink rate, carried speed, WASD steer, Shift/W dive for speed, pull up to convert speed back into lift; no net altitude gain except from dives. Release or jump folds. Landing rolls into flow. |
| **Space** | Jump / double-tap swing / wall-kick | Jump fires **immediately** on the first tap (no double-tap delay). Second tap while airborne (no LMB held) fires a Web Line swing; against a wall = wall-kick. |
| **Shift** | State action | Ground: sprint. Swing: reel line in (faster). Glide: dive (build speed). Skip: tuck (hold speed). Never ambiguous — resolved by current state. |
| **Ctrl / Alt** | Drop line / air-brake | Drop off line (keep momentum); air-brake/tuck. |
| **All inputs released on ground** | Natural decel | Brakes smoothly to normal sprint/walk over ~1–2 s; **F interact** auto-drops the line and rolls to a stop when something is in reach (so revive/pickup is never fought by momentum). |

**Input priority (resolved once on press, latched until release — no mid-hold stealing):**
1. Fresh LMB press + enemy in aim-snap cone + within zip range → **zip-kick** (one-shot; if held after impact, flow continues to next anchor/skip).
2. Fresh LMB press otherwise: anchor candidate above threshold in front cone → **swing**; else valid ground/aim point → **Web-Skip**; else air-brake/wings hint.
3. RMB always = glide weave in air (ignored on ground).
4. Q/E/X/F are ability/interact buttons, never movement.
5. Double-tap Space swing only when LMB is not held and no zip-lock is active (LMB wins).
6. Old contextual combat (web shots/web-ball/net/old Q zip-yank/old E slingshot) is **retired or remapped** via the Stage 0 disposition table — no hidden overlap with the new verbs. Grounded zero-speed combat = Q limbs / E kinetic run-through / X / F; auto-strike only above the min-speed threshold.

Existing **wall-run** stays (works on any steep wall, incl. new spires/cliffs/trees).

### Ground flow — never lose speed on landing (critical)
- **Momentum model**: a `momentum`/flow state in `SkeinHero`: horizontal speed carried through landings, swings, glides and skips. Landing with > ground speed converts into a **low web-surf slide/bound** (no hard clamp to `ground_speed`); excess speed decays smoothly (~2 s half-life) instead of stopping.
- **Auto-chain**: holding LMB on landing fires the next Web-Skip automatically; each skip adds/keeps speed. No mandatory re-press, no lock-out animation. Release → gently bleeds to normal sprint (~10 m/s).
- **Roll/vault**: landing roll if fast; auto-vault low ledges at speed; wall contact at speed → wall-run/cling.
- **Speed as damage**: existing `speed_damage_mult` (1.0× at rest → 2.6×+) applies to movement impacts (skip-through, zip-kicks, dive-glide tackles, slingshot ram) — traversal IS his combat.
- **Never stuck**: from a standstill, sprint → jump → LMB skip/line gets him moving; open flat plain needs zero geometry thanks to Web-Skip.

### World anchor layer (deterministic, every biome)
- **Loom Spires / weaver rods**: tall (12–24 m; min effective swing anchor ≥ ~7–8 m above local ground) weathered stone/ironwood pylons with web/loom motifs, real collision on layers `find_anchor` scans (1|2|8), climbable/wall-runnable, visible from distance (no HUD signs).
- **Tall existing props ("anything that fits with height")**: Wilds = giant trees, wooden watchtowers; Canyons = rock arches/spires/cliff walls; Highlands = crystal spires, tall pines, ridges; Ash Rift = obsidian ribs/spires, broken titan bones; Village/Airfield = roofs, deploy tower, pylons, watchtowers; POIs/outposts = towers/buildings + spires. Add a small **authored `AnchorPoint` set** per prop family (auto-generated from mesh AABB top corners + explicit overrides for important assets; anchors sit ~0.05 m off surfaces, validated by raycast).
- **Placement**: deterministic Poisson/coverage pass over walkable land **from a separate derived RNG stream** (`salt "skein_anchor_v1"`, versioned — never consumes `IslandPlan`'s stream, so existing seeds/saves are unchanged); exclude water, beaches/ocean edge, airfield runway, roads' centreline, village centre buildings, POI footprints/boss arenas; spacing ~60–90 m along roads + coverage rule so any open-land point has a tall anchor within ~50–55 m; clusters around settlements/POIs/camps. Anchor decoration is pure dressing (no plan validation change if possible); if IslandPlan must change, v4 + v3 load migration. Validate `node run.mjs islands` (504 seeds) and island invariants.
- **Collision/gameplay side-effects:** spires must not block dwarfs' planes/airfield approach, enemy nav/patrol lanes, roads' walkability, or boss arenas; set collision layers/masks accordingly; give them simple low-poly collision (capsule/box) + LOD meshes; verify island walk-connectivity rule still passes.
- **Remove the invisible sky anchor.** Every web attaches to real geometry (or a living thing/flying ally). No anchor + no ground under aim → Web-Skip low arc / glide weave still works; over ocean/water → normal water handling (no swing needed).
- **Perf**: shared scene/MultiMesh-style instancing + low-poly LOD collision, pooled; add to `warmup.gd`; anchor registry is a spatial hash (stable ids), rebuilt only on world load/despawn, with a per-frame CPU budget; `hitch.tscn` < 80 ms.

---

## Q / E / X — special abilities (mouse stays pure movement)

**Locked by Josef:**
- **Q — Loom Limbs** (internal "iron loom"; display **Loom Limbs**): 4 articulated mechanical limbs deploy from Skein's back for a short duration (~5–6 s) and **auto-attack enemies in close range** (target cap ~3 at once, per-target cooldown, alternating stabs/slashes, light knockback; host-authoritative via `PhysicsImpactBus`). New articulated mesh needed (follow custom-part pipeline: vertex-colour only + `verify-glb.mjs --profile vcol`, gltfpack `-noq -kn -km -si R`), with deploy/retract animation + rig or node chain attached at back. Existing `SkeinAnimator` has cosmetic loom-leg hooks (`loom_flurry`, `LoomMount` mark) to build on/replace. Cooldown + energy.
- **E — Ultra Kinetic:** a **timed state** (~6–8 s, cooldown ~12 s, energy cost) where a **single kinetic budget** ramps damage additively with current speed AND consecutive high-speed hits (stacks, cap, decay after ~1.5 s slow/idle); applies to Skip impacts, zip-kicks, dive tackles, LMB/Q contacts. **Not a second multiplier**: E raises the additive stack bonus / cap inside the one damage model (see "Damage model" below). Readable red/white kinetic trail + rising tone. Explicit rules: miss = no stack; stagger/hit while active = lose 1 stack (not the window); activation allowed at any speed; ends cleanly on expiry/downed; host-authoritative, synced.
- **X — ultimate: Loom Rush (internal Web-Blitz)** (keep existing ricochet flurry + speed-scaled, host-synced, upgraded VFX; pacing-sim gated).**
- **F** interact finisher stays (Pendulum Piledriver etc.).
- **HUD/contract**: update `AGENTS.md` rule 10 with a Skein-specific exception: mouse = movement, Q/E = specials, X = ultimate; update `hero_cards.json` keys & copy; no `1/2` strings; HUD minimal.
- **Movement-combat glue**: LMB web line hitting an enemy at speed = zip-kick impact; Web-Skip passing through foes = speed-scaled hit; glide dive onto a foe = tackle; Q/E/X are the deliberate buttons.

---

## Anchor picking & aim assist (how the swing chooses a target)

**Clarify the two verbs:**
- **Swing (LMB in air):** the web attaches to an **anchor** ahead/above, the body does NOT get pulled to the anchor — it swings on a rope of length `L` (pendulum: gravity + rope constraint, steering bends the arc, Shift reels `L` shorter, release gives momentum boost). The anchor is a pivot, not a destination.
- **Web-Skip / Zip (LMB at ground/point, or at an enemy):** here the body *is* pulled toward the chosen point along the line, auto-releasing 8–12 m short so it becomes a fast bound (never slams to a stop).

**Auto-pick + aim assist (default, no precise aiming required):**
1. **Candidate sources:** authored **AnchorPoint** markers on top corners of tall props (Loom Spire tops, watchtowers, roofs, arches, crystal spires, ribs, big trees) + physics raycast fan over real geometry (layers 1|2|8, 72 m) + dynamic anchors (titans/bosses, flying allies/JARVIS wingman, loose cores, snow/rock surfaces). Anchors are stored in a spatial query (cached per island / group, not scanned 200 nodes every frame).
2. **Scoring:** forward-align with camera + current momentum (weighted heavily), preferred elevation angle (anchor ~30–55° above grip), preferred rope length (~18–38 m), clearance check (predicted arc stays ≥ 1.5 m above ground, no wall in the swing corridor), side-alternation bonus (left/right of heading flips each swing so he zig-zags forward instead of pinging between two points), small penalty for near-overhead or behind. Dynamic enemy/friend anchors score higher only when aimed at.
3. **Manual override:** camera/aim wins — if the crosshair is within a **~10° snap** of a visible anchor, it locks that anchor (override auto-pick); small white web-reticle highlights the chosen anchor only while airborne/LMB held (minimal, no HUD clutter). So you can deliberately web a spire, a boss, or a wingman, or simply look forward and let auto-pick do it.
4. **Hysteresis / flow:** once attached, never auto-swap mid-swing; after release, ~0.15 s re-pick cooldown; while LMB held in the air, auto-re-fire near the top of the arc (existing `_past_the_top` idea) so chain-swinging is hold-to-flow. Side bias alternates hands (existing `_swing_right` parity).
5. **No anchor in cone:** fall back to **Web-Skip** at a ground point 15–35 m ahead along camera/velocity (always available, never the old invisible sky hook). No valid ground point → short air-brake/wings deploy prompt-free (or RMB glide).
6. **Tunables:** `skein_anchor_cone_deg`, `skein_anchor_max_range_m`, `skein_anchor_min_height_m`, `skein_anchor_ideal_range_m`, `skein_anchor_aim_snap_deg`, `skein_anchor_side_swap`, `skein_anchor_clearance_m`, `skein_anchor_refire_s`, `skein_anchor_arc_ground_margin_m`.

---

## Damage model — one kinetic budget (no multiplicative blow-up)

Old speed multiplier (1.0–2.6×), E stacks, absorption release, augments and X must **never multiply together**. One additive budget:
- `kinetic_mult = clamp(base_speed_mult(speed) + stack_bonus(E), 1.0, hard_cap)` — e.g. base 1.0→2.6, E adds up to +1.4 (cap ~4.0–4.5×); augments add flat additive bonuses only, never ×.
- **Contact auto-strike** = low base damage × kinetic budget; **timed/committed hits** (fresh-press zip-kick, Q limb finisher, X) = full damage × budget. Auto stuff plays itself only at low DPS.
- **Kinetic Absorption:** while moving fast (and in E), absorbs up to ~25–35% of incoming damage into charge/stacks, with diminishing returns above ~10 stacks; **never applies to bosses' unblockable hits, DoT/environmental damage, or one-shots**; release/next big strike spends the charge; no healing. Big hits at zero charge hurt normally.
- **Boss/titan guardrails:** per-target re-hit lockout (~0.8–1.2 s), damage-per-pass cap vs bosses, guaranteed exit bounce direction (never trapped in a contact loop), and the whole thing gated by `survival_sim` / pacing sim. X uses its own bounded table (still through the budget cap).
- Every key in tunables; tests assert hard cap even with E + max speed + all augments.

---

## Camera (Stage 1, local-only)

- Look-ahead toward velocity (mild, eased); FOV widens with speed (cap ~+10–12°, eased), slight roll on swing (cap ~5–8°), kick on zip-kick/landing only; light cursor-aim assist when locked. No snap-camera, no excessive shake. Collision clamp with new spires/terrain so it never pops through; motion-sickness toggle/slider if settings support it (otherwise small defaults). All camera changes local-only, delta-based, tested for angular acceleration spikes.

---

## Movement authority, co-op sync & saves

- **Owner-simulated movement** (as existing heroes): the owning peer runs the motor/rope/camera; peers receive compact replication (`state, anchor id or position, rope length, glide flag, limb state/targets`) and render — **never rerun anchor selection on remote peers**. RPC throttled (state ~15–20 Hz + reliable transitions), interpolated visuals.
- **Host-decided damage:** client sends hit validation (target id, strike time, position, velocity at strike); host checks tolerance/range/LOS and computes damage from its **own bounded speed estimate**; host applies via `PhysicsImpactBus`/`Fx.blast`. Shared convention: no client-claimed damage.
- **Synced state:** Q limb window + target ids; E active window + stack count (or host-derived); absorption charge if visible; X as existing ultimate. **Transient by design** (short-lived buffs need not join `late_sync`; document). Late join mid-swing renders from the last replicated state.
- **Retired augments/saves:** old saves may hold augment ids/state for retired abilities (trip mine, slingshot, web-ball). Stage 0 produces a disposition table (keep/remap/retire) and a save-load migration so old runs load cleanly.
- **Anchor determinism:** anchor layer generated from a **separate derived RNG stream** (seed + salt, versioned) so existing `IslandPlan` RNG stream and saved islands/seeds are untouched; stable anchor ids; clients generate identical anchors; mid-swing anchor destroyed/despawned → graceful release keeping momentum.

---

## Kinetic strike aim assist (how he actually hits enemies while swinging)

Mouse stays movement-only, so combat at speed is **assisted freeflow** — you steer the arc, the game handles connecting:

1. **Enemy lock (auto, no button):** while moving above ~12 m/s (swing, Web-Skip, glide dive, slingshot, kinetic state), score enemies in a forward cone around **velocity + camera** (~40–50° wide, ≤ 14 m); best target gets a small kinetic reticle + faint line. Score favors: alignment with the arc, distance (nearest in reach), snared/stunned targets, bosses' weak anchors; swaps targets smoothly with hysteresis.
2. **Soft magnetism:** when the locked foe is within ~8–10°, the body's steering is nudged ~15–25% toward an intercept point on the arc (never hijacking control; release/steer always wins). This turns a near-miss into a hit.
3. **Swept hit window:** damage/knockback is resolved with a **capsule sweep along the motion path** (hit radius ~1.6–2.2 m instead of a point), so passing through or close to a foe at speed always connects — no pixel-perfect aim. Near-miss within ~1.5 m snaps the path to clip the target.
4. **Auto-strike on contact:** entering strike range while fast triggers a **kinetic strike** (kick, shoulder, web-line whip) with speed-scaled damage, small knockback; the body **bounces off/redirects** to preserve momentum (pinball flow). Per-foe re-hit cooldown (~0.6 s) so one pass hits once.
5. **LMB on a locked foe = zip-kick (movement + hit):** pressing LMB while a kinetic lock is active fires the web line at that foe and flings Skein into them (still a movement verb; the impact is damage). If no foe is locked, LMB behaves as normal Web Line/swing/skip. Holding LMB through a crowd = chain zip-kicks.
6. **Q / E / X / F cover everything deliberate:** Q limbs auto-attack nearby, E Ultra Kinetic multiplies speed hits, X Web-Blitz auto-ricochets through targets, F finisher.
7. **Miss/ground handling:** if the arc carries him past a target, the camera/lock simply moves to the next one; landing converts to roll/skip (see ground flow) so whiffing never punishes with a stop.
8. **Tunables:** `skein_strike_cone_deg`, `skein_strike_range_m`, `skein_strike_magnet_deg`, `skein_strike_magnet_strength`, `skein_strike_sweep_radius_m`, `skein_strike_near_miss_m`, `skein_strike_min_speed`, `skein_strike_foe_cooldown_s`, `skein_strike_bounce_mult`, `skein_zip_lock_range_m`.

---

## Kinetic weave suit (vibranium-style — internal shorthand only; display name **Kinetic Weave**)

**Fantasy:** Skein's suit is a **kinetic weave** — cloth woven from a micro-lattice metal that absorbs vibration and kinetic energy, stores it, and releases it through strikes. That's the fiction for his speed-scaled damage. ("Vibranium" stays internal; never show it in game text.)

- **Look:** micro-weave carbon/chainmail pattern on the suit (dark graphite/silver, faint violet-white energy sheen), **energy seams** (arms, ribs, spine, legs) that glow brighter with stored charge / Ultra Kinetic stacks / speed; on hit, a visible **ripple/shockwave passes through the weave** (absorb pulse) and releases as a bloom + sonic ring on the next strike. Loom lines and skip arcs carry a brief violet-silver charge glint. Afterimages/ripple rings at high stacks; no cartoon neon — reads as humming metal, gritty.
- **Rule 4 compliance:** shader/material changes stay in range (roughness 0.68–0.85, specular ≤ 0.25, normal scale ≤ 0.35); colour driven through kit emissive colours + GritConfig; verify with grit on/off. Custom mesh parts (limbs) follow the vcol/gltfpack rules.
- **Mechanic tie-ins:** **Kinetic Absorption** passive — see "Damage model": capped %, diminishing returns, no boss unblockables/DoT/env; absorbed hits trigger weave ripple VFX + low metallic resonance; feeds charge/stacks, which big strikes/releases spend; stacks decay when idle.
- **Audio:** deep metallic *thrum/hum* on charge/release, resonant ring on absorb, weave crackle at max stacks; AssetHub search for metal resonance/energy hum/sonar-like SFX + weave/chainmail textures; give Josef 2–3 candidates (agents cannot listen).
- **Tunables:** `skein_weave_absorb_pct`, `skein_weave_charge_per_damage`, `skein_weave_decay_s`, `skein_weave_emissive_min/max`, `skein_weave_ripple_strength`, plus Ultra Kinetic keys.
- **HUD:** tiny kinetic charge pip/arc near ultimate/energy area only when charged (minimal), never a paragraph.

---

## Look / VFX / audio (gritty, Loom identity — vision-gated)
- **Web lines**: thin, taut, real silk-white strands with subtle sag/stretch from the actual palm sockets; splat/impact web decals on anchors; web trail during swing; no thick glowing ropes.
- **Web wings**: semi-transparent underarm web-membrane meshes (between arms/ribs), web-pattern material, appears with a quick ripple on deploy; readable from behind and at speed; must not clip the rig/animations.
- **Spires**: weathered ironwood/stone, tattered loom banners/rope wraps; fits grit palette; distinct per biome.
- **Suit**: vibranium kinetic-weave look (see section above) — micro-weave material, glowing energy seams tied to charge/stacks, absorb ripple + release bloom; keep existing Loom harness tiers layered over it; no new cape.
- **Audio**: silk *thwip* fire, taut line stretch/reel, wing deploy whoosh, landing roll, web splat; AssetHub search for web/silk/rope/wind whoosh SFX + wind loop for gliding; agents can't listen → give Josef 2–3 candidates per sound.
- **AssetHub**: search web/wing/spire/rope/giant-tree assets + textures; vision-check every model/sprite; CC0 preferred; credits file for CC-BY.

---

## Tunables — one source of truth
Shipping defaults live in `aether/data/game_config.json` (`hero_skein.*`); `GritConfig` / `aether/data/grit.json` (`skein.*`) is a **hot-reload override layer** only for live tuning (avoids two drifting defaults). Add `GritConfig.skein_num`.
- Traversal energy: **movement is free** (no energy/heat cost for line/skip/glide) so movement never gets gated; only Q/E/X spend energy/cooldowns. Glide has sink/no net lift.
- Flow: `skein_ground_speed`, `skein_momentum_decay_s`, `skein_landing_speed_keep`, `skein_skip_speed`, `skein_skip_distance_m`, `skein_skip_release_margin_m`, `skein_skip_cooldown_s`, `skein_auto_chain`, `skein_stop_decel_s`.
- Swing: `skein_line_max_m`, `skein_min_anchor_height_m`, `skein_swing_speed`, `skein_reel_mps`, `skein_release_boost`.
- Wings: `skein_wing_sink_mps`, `skein_wing_speed`, `skein_wing_dive_speed`, `skein_wing_lift`, `skein_wing_energy_per_s` (if any), `skein_wing_deploy_time`.
- Q (Iron Loom limbs): `skein_limbs_duration_s`, `skein_limbs_count`, `skein_limbs_range_m`, `skein_limbs_damage`, `skein_limbs_interval_s`, `skein_limbs_knockback`, `skein_limbs_cooldown_s`, `skein_limbs_energy_cost`.
- E (Ultra Kinetic): `skein_kinetic_duration_s`, `skein_kinetic_max_mult`, `skein_kinetic_stacks_cap`, `skein_kinetic_stack_gain`, `skein_kinetic_decay_s`, `skein_kinetic_cooldown_s`, `skein_kinetic_energy_cost`.
- X: `skein_blitz_*`.
- Anchor picking: see list in "Anchor picking & aim assist".
- Kinetic strike assist: see list in "Kinetic strike aim assist".
- Vibranium weave: see list in "Vibranium kinetic weave".
- World: anchor spacing, coverage radius, spire height range, per-biome counts, `AnchorPoint` marker density.
- Keep old `game_config.json` `hero_skein.*` as fallback.

## Smoothness engineering (no glitches — how we get the "real smooth" feel)

The traversal only ships if it is buttery; this is a first-class requirement, not polish.

**1. One explicit state machine, one movement authority**
- Split pure logic from nodes: **`SkeinMotor`** (state + integration, takes an input struct + delta, returns state/velocity) ← driven identically by the local player, network replication and headless bots/replays. Presentation (`SkeinHero`/animator/VFX/camera) reads motor state; combat (Q/E/X, hit windows) is a **parallel layer**, not movement states.
- Motor enum: `GROUNDED / SPRINT / SLIDE_ROLL / SKIP / SWING / GLIDE / ZIP / WALLRUN / CLING / AIRBORNE / STAGGER / DOWNED / GRABBED / WATER / DEAD` (external/combo states included; no missing fall/water cases).
- **One velocity owner:** only the motor writes `velocity`. Zip, bounce, knockback, grapple/impact impulses and `PhysicsImpactBus`-driven forces queue requests into the motor's inbox, applied in its next tick — no other script sets `velocity` directly.
- Fixed `_physics_process` order each tick: input intent → candidate/target scoring (throttled 10–15 Hz) → forces/constraint solve → `move_and_slide` → transition checks → VFX/anim hooks. No state logic in `_process`.
- Every transition has explicit enter/exit (cooldowns, vector carries, line drop, wing close, animation) and a minimum dwell time so states can't flap.
- Keep the current controller behind a feature flag until the Stage 1 feel gate passes; keep shared movement/`HeroCombat` edits behind Skein overrides (regression-test all six heroes).

**2. Commit, hysteresis and input buffering (no flicker)**
- Anchor: picked when the web fires, **committed until release** (never auto-swaps mid-swing). Re-pick cooldown ~0.15 s after release; hold-LMB auto-refire only near top-of-arc with a clear predicted arc.
- Target lock: score smoothing + hysteresis — switch only if the new target scores ~25% better and after min-hold ~0.35 s; reticle fades/smooths, never blinks between two foes.
- Input buffering: LMB press buffered ~0.15 s (pressed slightly before leaving ground still swings); coyote time ~0.12 s for swing after walking off a ledge; jump/release buffered ~0.12 s. Double-tap detection window tight and unambiguous.
- Side-alternation deterministic (never random), so arcs are predictable.

**3. Aim assist that never fights the player**
- Soft magnetism is an **additive steering acceleration capped in deg/s**, not a velocity override; releasing/braking/counter-steer cancels it immediately.
- Only explicit Zip/Skip sets velocity directly toward the point; it auto-releases 8–12 m early and hands over to momentum.
- Bounce-off-target is a gentle redirect that preserves ≥85% speed, with per-foe cooldown; **damage sweeps are read-only queries** (they never push the body around except the controlled bounce).
- Ground/Skip picks are validated before firing (walkable surface, no wall between, arc clearance ≥1.5 m); invalid → next candidate or normal swing.

**4. Rope/constraint maths that stay stable**
- Rope length only ever changes via fixed reel speed and clamped range; constraint solved every physics tick; damping on rope tension; no per-frame `min` snaps or repeated length rescales.
- Anchor hit points pushed 0.05 m off the surface along the normal; never attach inside geometry; multi-ray validate line-of-sight from grip + predicted arc clearance (no wall/floor in the 0.5 s corridor).
- Moving/dynamic anchors (enemies, titans, flying allies): anchor stored in the target's local space, line length clamped smoothly; if the anchor dies/despawns → graceful release keeping momentum.
- Min ground clearance during swing/skip (floor ray + soft push-up); step-up assist on small ledges; landing snaps cleanly to the floor with no CharacterBody bounce; zero vertical velocity on land, horizontal converted to flow.

**5. Frame-rate independence & visual smoothness**
- Every timer/damping uses delta and `1 - exp(-k*delta)` (30/60/144 fps behave the same); no `Engine.time_scale`, local-only camera FOV/roll/shake eased.
- Visual anchors/lines smoothed with a light second-order filter from palm socket to anchor (no 1-frame stretch pops); web-wings fade/scale in ~0.15 s and auto-fold on landing; suit emissive lerped, never stepped; afterimages pooled.
- No loading during play: web wings mesh, line meshes, ripples, spires in `warmup.gd`; pooled FX; `hitch.tscn` < 80 ms.

**6. Proof harness — automated smoothness/regression tests + feel metrics (must pass every slice)**
- Headless scripted-input bot runs 60 s per biome (flat plains, canyons, village, spires): hold-LMB-forward, look-around, land, fresh-press zip-kick, glide, wings, Q/E/X, stagger, water. Assert:
  - no stuck state (speed above threshold while input held), no NaN/inf, no ground penetration, no invalid anchor, no dead input;
  - state switches ≤ ~6/s, target lock switches ≤ ~2/s, input-to-first-response < 1 frame;
  - landing keeps ≥ 75% horizontal speed (contract: "never dead stop", not zero decay) and decays over ≥ 1.2 s; hold-LMB from a standstill reaches ≥ 30 m/s within 3 s on flat ground; intentional stop works;
  - **feel metrics** tracked per build: swing/attach success rate, real-anchor vs skip ratio, average speed per biome, unintended-target rate, camera angular acceleration spikes, zip-kick accuracy;
  - **physics-rate tests** at `Engine.physics_ticks_per_second` 30/60/144 (render vs physics separated) agree within tolerance;
  - fuzz 504 seeds / random spawns: auto-traverse 20 s always makes progress, never stuck; island walk-connectivity and existing seeds unchanged;
  - **network/latency tests:** 2 clients with 100–200 ms latency + packet loss (movement replication, hit validation), dedicated server with no local hero, late-join mid-swing, anchor destroyed mid-swing, stagger during zip, five heroes with Q limbs active.
- **Frame budgets:** per-frame CPU budget for anchor queries, swept hits, limb ticks and VFX (< ~1.5 ms total); pooled FX; hitch < 80 ms is a ceiling, not the goal.
- Frame-stepped reels via `gdq` (start/stop, landing→skip chain, zip-kick, wings, spires, new spires) inspected by eye; slow-mo frame sheets for jitter/clipping. Tweak World gets a **traversal test course** (flat pad + spire cluster + walls) and a dev overlay toggle (state, speed, anchor, lock target, predicted vs actual arc).
- Tunables hot-reload so feel tweaks cost ~1 s; feel-tune pass with Josef early (Stage 1 playtest) before visual polish.

## Stages (when launched)
0. **Recon + disposition audit + assets + schema**: audit Skein files (`skein_*`, `HeroCombat`, tests, augments, `skein_mine.gd`, old Q/E/LMB/RMB paths) and write an **ability/augment disposition table** (keep/remap/retire + save migration) + the input/state priority table + movement-authority/hit-validation protocol note; baseline gates; AssetHub search/download (glide weave textures/mesh, Loom limbs model reference, spires/tall props, silk/kinetic SFX); `game_config` defaults + hot-override schema; anchor RNG stream design; Tweak World traversal test course spec; `SKEIN_PASS_STATUS.md`. Commit.
1. **Motor + traversal core + camera + small real-anchor slice (feel gate first):** pure `SkeinMotor` state machine, momentum/no-stop landing, LMB Web Line (swing + ground Web-Skip chain; fresh-press zip-kick), RMB Glide Weave, Shift state action, wall-run/vault, stop/interact; camera (look-ahead, FOV, roll, collision); remove invisible sky anchor; **small anchor slice** (village spire cluster + one canyon set) so the gate judges real swinging; smoothness harness + feel metrics + **2-client replication/hit test**; reels + vision; **playtest #1 by Josef** before polishing (old controller behind flag until pass). Commit.
2. **Full world anchor layer**: deterministic Loom Spires + biome anchors + authored AnchorPoints + collision/AI/plane exclusions + 504-seed validation + island invariants; warmup/hitch; per-biome captures. Commit.
3. **Q / E / X kit + augment remap**: Loom Limbs (new mesh/rig, auto-attack, target caps), Ultra Kinetic (single kinetic budget, stacks/decay/sync), Loom Rush (X) upgrade; save migration; host-authoritative damage + network tests (latency/late-join/dedicated/limbs); HUD/cards/contract updates; pacing sim; tests. Commit.
4. **Combat-movement synthesis (Stage 4a):** kinetic strike assist (lock/hysteresis, soft magnetism, swept capsule, auto-strike + bounce, fresh-press zip-kick), contact vs timed damage split, Kinetic Absorption passive, boss guardrails, pacing/balance sim, feel metrics pass. Commit.
5. **Kinetic weave look/VFX/audio + polish (Stage 4b):** suit weave shader/material (rule 4 ranges, grit on/off), glowing seams tied to charge, absorb ripple + release bloom, Loom limbs visuals, web/glide/skip line FX, SFX layering, credits; vision iteration; review captures (`build/review/skein/`); **playtest #2 by Josef**. Commit.
6. **Gates/docs/hand-off**: full gate suite (parse, 2× `npm run check`, respawn, sandbox, feel, islands 504, hitch, server build+test if net, catalog), docs/credits/`SKEIN_PASS_STATUS.md`, stop for final playtest. Commit.

## Resolved decisions
- **Q = Iron Spider / Iron Loom limbs** (4 mechanical back limbs, short duration, auto-attack nearby enemies).
- **E = Ultra Kinetic** (timed state, progressively higher damage on higher-speed / consecutive fast attacks, stacks + decay).
- **X = Web-Blitz** ultimate.
- **Mouse = movement only:** LMB Web Line (swing / ground Web-Skip), RMB Web Wings (long glide), Shift reel/dive, Space jump/double-tap swing/wall-kick.
- **Web Wings available from Act 1.**
- **World anchors:** any tall prop that fits the style ("anything that can fit that has a height") — Loom Spires + roofs/towers/giant trees/canyon arches/crystal spires/ash ribs/etc.; authored `AnchorPoint` markers for clean picking + raycast fallback.
- **Aim assist:** anchor auto-pick in front cone + crosshair-snap manual override + hysteresis/alternation; kinetic target auto-lock, soft magnetism, swept hit windows, auto-strike + bounce, LMB zip-kick on locked foe (details above).
- **Vibranium suit:** kinetic-weave material/seams, absorb ripple + release bloom, Kinetic Absorption passive feeding the damage stacks.

## Critique pass — fixes folded in (Opus 5.6 + planner)
- Input priority table latched on press; hold LMB never stolen by zip-kick; Space jump has no double-tap delay; Shift per-state; intentional stop + F-interact stops cleanly.
- IP-safe player-facing names (Loom Limbs / Glide Weave / Kinetic Weave / Loom Rush); avoid red-blue Spidey suit lookalike.
- Single additive kinetic budget with hard cap; absorption capped/diminishing, no boss-unblockable/DoT/env, spends charge; contact auto-strike low, timed hits full; boss re-hit lockout + exit bounce; X bounded; pacing sim.
- Pure `SkeinMotor` + parallel combat layer + queued impulses (single velocity owner); explicit missing states; old controller behind flag; other 5 heroes regression-tested.
- Owner-simulated movement protocol, host-validated hit protocol, compact replication, latency/2-client/late-join tests in early stages.
- Anchor registry on separate versioned RNG stream + stable ids; mid-swing loss handling; collision/AI/plane exclusions; auto AnchorPoints from AABB + overrides.
- Tunables single source of truth (`game_config.json` defaults, GritConfig override); per-frame CPU budgets; feel metrics; physics-rate tests; camera in Stage 1; small real-anchor slice + 2-client test moved into Stage 1; Stage 4 split into 4a/4b with playtests 1 & 2; traversal test course + dev overlay in Tweak World.
- Displaced abilities/augments disposition table + old-save migration in Stage 0.

## Open decisions
1. None blocking — ready to draft the launch brief after Tempest is playtested. Optional display names: Q "Loom Limbs", E "Ultra Kinetic", RMB "Glide Weave", suit "Kinetic Weave".
