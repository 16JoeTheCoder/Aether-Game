# TEMPEST (THOR) DEEP PASS — "GOD OF THUNDER"

You are the **Main Agent**: **Claude Opus 5.6 Medium** (`claudeAgent` / `claude-opus-5-6`, effort medium, full access) for the Tempest deep pass on **Iron Aether Swarm** (`/home/main/Documents/Aether-Game`, Godot 4.8, strictly typed GDScript).

**Branch:** `tempestpass` (created from `gritpass` @ `554a160`, which already contains Grit Pass Stages 0–4 and Stage 5 preview: LMB/RMB/Q/E/X contract, Home hub + Squad screen, Tweak World, HUD declutter, Petrel deep pass, GritConfig hot-reload).

**Working tree note:** `git status` currently shows uncommitted edits to gdq docs/tooling (`.agents/...`, `AGENTS.md`, `run.mjs`, `assets/tools/...`) made by another session. **Leave those alone** — do not commit or revert them. Commit **by file name only**; never `git add -A`; never commit untracked prompt/note files (`*_PROMPT.md`, `TEMPEST_PASS_STATUS.md`, `GRIT_PASS_STATUS.md`, `JOSEF-PLAYTEST-NOTE.md`, etc.).

Read first: `HANDOFF.md`, `AGENTS.md` (non-negotiables + character rules + commands), `GRIT_PASS_PROMPT.md` (the previous pass' brief — conventions, test/gate discipline, `GRIT_PASS_STATUS.md` format), `aether/scripts/player/tempest_combat.gd`, `tempest_hero.gd`, `tempest_animator.gd`, `storm_hammer.gd`, `storm_boulder.gd`, `hero_combat.gd`, `hero_pose_bank.gd`, `aether/data/grit.json`, `grit_config.gd`, `hero_cards.json`, `game_config.json` (`hero_tempest.*`).

---

## Roles & working model (IMPORTANT)

- **You (Opus 5.6 Medium):** architect, reviewer, integrator, test runner, committer. You own final quality, vision inspection, gates and status updates. **Delegate most implementation work** to workers.
- **Workers = DeepSeek V4.1 Flash 1214 High** via T3 Code `delegate_task`:
  - `target: { providerInstanceId: "opencode", model: "opencode-go/deepseek-v4.1-flash", options: { variant: "high" } }`
  - `runtimeMode: "full-access"`
  - **No fixed worker cap** — as many concurrent workers as there are disjoint, independently-ownable slices (fan out 4–8+ if useful).
  - Every worker brief must list: exact owned files, the spec, acceptance criteria, self-verification commands (throwaway `XDG_DATA_HOME`/`APPDATA`, `parse_check`, relevant tool/tests, own captures inspected), and "no commits; return evidence".
  - Workers never edit another worker's files; you audit their diffs, run integration, fix anything below bar, and commit.
- **Planner (DeepSeek in chat) relays Josef's tweaks via `t3_thread_send`.** Keep tunables in JSON, update `TEMPEST_PASS_STATUS.md` (repo root, untracked) after **every slice** (what landed, commit hash, where each tunable lives, open items, next slice), and stay responsive to steer messages. Commit per slice; leave the tree green after each commit.
- **Renders/reels/captures/QC/headless tests go through the machine-wide `gdq` queue** (`gdq --path aether ...`, `gdq exec gpu|cpu -- ...`, or `qc_run.sh`/`qc_batch.sh`). Start independent jobs together; never launch `godot`/`ffmpeg`/`blender` directly for heavy jobs. `--import` serialized; `VIP=1 gdq` only for timing runs (`hitch.tscn`). Current gdq: 95 % GPU target, `GDQ_CLASS=gpu-light` for renders, `GDQ_CLASS=cpu` for headless tests/imports.

---

## AssetHub (use it; new system)

AssetHub MCP is available (`tools.assethub.*` through `execute`, project slug **`aether-game`**). Use `search_assets`, `get_asset`, `download_asset`, `request_asset` (manual sites), `get_request`. Library path: `/home/main/.local/share/assethub/library/aether-game/`. Copy curated files into the repo only where they belong (`aether/assets/...`), never into `assets/fresh untouched assets/`.

**Already downloaded / found (verify by eye before accepting):**

| Use | Asset | Licence / credit | Local path |
| :--- | :--- | :--- | :--- |
| **Cape** | Mint.gg "Red Superhero Cape" (glb, 19,906 tris, tall standing collar, draped folds) — `mint:red-superhero-cape` | **CC0**, no attribution | `/home/main/.local/share/assethub/library/aether-game/mint-red-superhero-cape-czjh9rn6/red-superhero-cape.glb` |
| **Helmet A (stylized)** | Mint.gg "Viking Horned Helmet" (glb, 19,958 tris, dark polished steel dome, riveted bands, nose guard, cheek pieces, pale horns) — `mint:viking-horned-helmet` | **CC0**, no attribution | `/home/main/.local/share/assethub/library/aether-game/mint-viking-horned-helmet-wbm1036h/viking-horned-helmet.glb` |
| **Helmet B (realistic)** | BlenderKit "Spangenhelm helmet PL" (glb, 104,552 tris — needs decimation; dark aged steel viking helmet, no horns; `_gltf_godot.glb` is 16 MB) | Royalty Free, no attribution | `/home/main/.local/share/assethub/library/aether-game/blenderkit-769c42a1-301b-454d-81c8-35cb98ecb60d-dn0577rk/spangenhelm-helmet-pl_gltf_godot.glb` |
| **Thunder SFX (long)** | OpenGameArt "Thunder" — `thunderclap_0.ogg` | **CC-BY-3.0** — `"Thunder" by Jerimee (https://opengameart.org/content/thunder)` | `/home/main/.local/share/assethub/library/aether-game/opengameart-thunder-j5hnyc5k/thunderclap_0.ogg` |
| **Thunder SFX (close)** | OpenGameArt "Thunder, Very Close, Rain, 01" — wav | **CC-BY-3.0** — `"Thunder, Very Close, Rain, 01" by InspectorJ (https://opengameart.org/content/thunder-very-close-rain-01)` | `/home/main/.local/share/assethub/library/aether-game/opengameart-thunder-very-close-rain-01-rr8a44kx/Thunder, Very Close, Rain, 01.wav` |
| **Thunder SFX (in progress)** | OpenGameArt "Thunder Lightning Hi" (33 MB) and "Thunderous Fall" (42 MB) — downloads were still running at hand-off | check via `get_download` (`job_1mb7weacxz9s0fkbdqv`, `job_1mb7wg605htmfy16qjt`) / `list_project_assets` | under `~/.local/share/assethub/library/aether-game/` |

- Rejected already: `polypizza:apPuLbVJ4N5` "Viking Helmet" (cartoonish light-grey low-poly).
- Manual itch.io packs (need owner request via `request_asset`; do not wait on them): "Stormcaller – Lightning & Thunder Spell SFX", "Storm Circuit – 5 lightning effects with sound for Godot 4", "Lightning & Wind – 16 Battle VFX", "107 VFX Lightning Spells", "Thunder Oneshots". If needed, file a Want and proceed with procedural VFX + downloaded audio.
- AssetHub "lightning effect" mostly returns BlenderKit `.blend` materials (not directly usable in Godot). Prefer procedural `VfxManager.lightning` / `Fx.beam` / new shader+mesh VFX built on the existing pipe; pull lightning **textures/sprites** or poly.pizza lightning meshes (`polypizza:1r7dFgxf8ti`, `poly.pizza:7IBFbOFdkcp`, `polypizza:Nl8qWErOw2`) only if they pass the vision check.
- **Licences/credits:** add any CC-BY attribution lines to a credits file (`aether/data/credits.json` or `docs/CREDITS.md`, whichever fits) and note them in `TEMPEST_PASS_STATUS.md`. Report licences in hand-off.
- Convert audio to the project's working format (WAV 16-bit via `ffmpeg` through `gdq exec cpu`), trim to sensible one-shot lengths; check the existing audio folder/registry (`aether/assets/packs/audio`, `VfxManager` / audio lookup) before adding.

**VISION RULE — never allow bad stuff in:** every new model, texture, VFX, outfit piece and capture/reel must be rendered and **visually inspected** by you (and by workers on their own captures) before acceptance. Reject cartoonish, low-poly, clashing, clipping, over-bright/neon, badly-scaled or off-tone assets. Iterate until it reads as an epic, gritty armored thunder god. Save before/after review captures under `build/review/tempest/` and list them in the status file. **Agents cannot listen to audio** — pick 2–3 sound candidates, document them for Josef to approve by ear rather than silently finalising a subjective sound.

---

## LOCKED DESIGN — Tempest "God of Thunder"

Tempest is the opposite of Petrel: **heavy, deliberate, physical, catastrophic**. Lightning is punctuation on massive physical/impact hits, not a rapid-fire beam. Read current kit first (`tempest_combat.gd` lines 78–106, 127–200, 310–383, 437–486, 520–599; `tempest_hero.gd`). Old internal ids may stay for save/net compat; display names change where specified.

### 1) Controls & core kit
- **LMB — Stormcrown hammer combo:** 3-step, heavier, more deliberate melee combo (keep `tempest_drive_a/b/heavy` / adapt timings & damage in tunables). Final hit launches with strong knockback + **local-only** hit-stop, camera kick/shake, dust/debris/branching electric arc. **Remove the old LMB auto-throw at distant targets** — the throw now lives on RMB. Keep forged weapon tiers (maul → Stormcrown axe → crowned axe) and make the tier look/feel more distinct (rune glow, size, arcs).
- **RMB — autonomous hammer throw + hold recall:** **no manual aim-throw required.** Tap RMB: the hammer hurls itself at the best target in the aim cone (nearest/aimed enemy; if none, straight ahead), ricochets/pins as it travels and **returns to Tempest automatically** after a short flight/time. **Hold RMB: pulls/recalls the hammer straight back to hand** (accelerated return; returning hammer hits hard + staggers). Must feel smooth, not clunky: tune throw cooldown, auto-target range/cone, auto-return time, return speed, damage, pin/ricochet behaviour, hold-recall grace. While the hammer is away, LMB recalls/uses the brief fist/lightning strike (keep simple) — no dead inputs. Existing `StormHammer` (`storm_hammer.gd`) has throw/pin/hop/return logic — extend it rather than rewriting from scratch if possible. Old RMB contextual behaviours (air dive slam / ground fissure+chain) are replaced on RMB; if any are worth keeping, move to a sensible contextual LMB air attack or augment, not a hidden key.
- **Q — Stormcall (chain lightning storm):** replaces the weak static-dome pull. Hammer raised to the sky → storm cloud flash → chain lightning storm leaps through up to **6–8 targets** in a generous radius/range from the aimed/nearest foe, chains with visible branching arcs, heavy damage, **stuns ~1.4 s**, plus a ground thunder pulse at the hero. Big readable windup (~0.4–0.6 s), local camera shake, storm-darkened sky flash, layered SFX. Cooldown ~8–10 s, energy cost; all tuning in `tempest.*`. Host-authoritative damage/stun via `PhysicsImpactBus` (existing `afflict(foe,"stun",s)` pattern), VFX via `_show("lightning")` + new storm VFX.
- **E — Sky-Leap:** keep hold-to-charge Sky-Leap → crater slam, air slam, storm-god flight (double-tap Space, hammer leads), body-check. Polish landing impact, crater/debris, wind/storm VFX, audio; keep movement feel intact.
- **X — ODINFORCE (ultimate, replaces orbital Storm Strike):**
  - **Activation:** X when ready (energy/supercharge/OMEGA — reuse `is_ultimate_ready` conventions & tune thresholds) → short dramatic windup (hammer/axe raised, sky darkens, crackling charge) → **axe smashes the ground**.
  - **The shockwave:** a massive radial thunder shockwave erupts from Tempest at ground level (radius large ~30–40 m, tune): **instantly kills small/weak enemies** (grunts/small units), **throws medium units back hard** with stagger/ragdoll, deals heavy damage + stagger to bosses/titans (damage falls off with distance; all host-authoritative via `Fx.blast`/`PhysicsImpactBus`). Massive local-only camera shake/FOV punch/hit-stop, ground scorch/crack ring, expanding storm wall, branching arcs off Tempest's body, dust/debris, delayed thunder rumble SFX. Never `Engine.time_scale`.
  - **Odinforce state ("spawns a helmet that improves all stats"):** after the slam, Tempest enters **Odinforce** for a base duration (~10–12 s, tune): a **helmet materialises on his head** (with storm flash), **all stats improve** — e.g. damage multiplier, movement/flight speed, attack/swing speed, damage resistance, energy/heat regen (tune each via `tempest_odinforce_*`), plus stronger lightning visuals/eye glow. **Kept alive by kills and damage dealt:** each kill adds +seconds, damage dealt adds +seconds (with internal cooldown/scale caps), extending the state; **hard duration cap**; when the timer runs out the helmet shatters/dematerialises in a lightning burst and stats return. Show a clean, minimal Odinforce timer cue on the HUD (not clutter). The state must be host-authoritative and synced: every peer sees the helmet + eye glow + slam VFX; stats/damage remain host-decided via the existing impact bus; local camera/hit-stop only on the owner's machine. If any part of Odinforce state must survive late-join, either sync it or document why it is session-local (short-lived buff).
  - Pacing: run `survival_sim` as a gate. Old `call_strike`/`_rpc_strike`/cage code may be deleted or kept dormant as an augment — do not leave dead inputs or broken tests.

### 2) Look, gear & VFX (gritty, epic — vision-gated)
- **Cape — epic and flowey:** a long, flowing, weathered crimson/dark-red cape attached at the shoulders/upper spine. Must look dynamic in gameplay (cloth flow via vertex shader wind + sway, or spring-bone chain / skinned bones if the mesh supports it; test in flight/swing/run and in the lobby). No rigid board look, no ugly clipping through torso/arms; scale and orient to the 65-joint Quaternius rig. Prefer the downloaded Mint cape if it cleans up well; otherwise build a better cape mesh procedurally/from the asset. Respect rule 4 material ranges (roughness .68–.85, spec ≤ .25, normal scale ≤ .35) and the grit tone (not bright toy red). It should be part of Tempest's gear at all times (not only Odinforce), and visible on lobby/hero cards if gear shows there.
- **Helmet — during Odinforce:** materialises at the head socket on X activation, fades/shatters on end. Choose between downloaded candidates by eye — Mint horned helmet (CC0, stylized, dark steel, pale horns — repaint horns to dark steel/bronze, maybe add storm glow) vs BlenderKit Spangenhelm (realistic aged steel, heavy decimation needed). Whichever is used: clean mesh, correct scale/offset on the 65-joint rig head, weathered steel material matching the hero (rule 4), no cartoon look. It must read clearly as **Odin's helmet** in the capture.
- **Glowing eyes:** emissive eye glow on Tempest's face/head (white-hot blue-white, subtle at rest, blazing in Odinforce). Implement as small overlay meshes/shader on the head socket — check from gameplay camera + close-up renders; must not look like floating balls.
- **Hammer/axe:** per-tier rune/edge glow, arcs along the weapon in flight/throw, impact shock pulses.
- **Lightning VFX:** upgrade realism/tone — white-hot thin core, outer blue glow, branching forked arcs, ground scorch/embers/smoke, brief afterimage; avoid thick cartoon cyan tubes. Use existing `VfxManager.lightning`, `Fx.pulse`, `Fx.beam`, `_show` plus new meshes/shaders/textures. Keep readability (red boss beacon/telegraphs stay clear).
- **Audio:** layer thunder cracks/rumble (AssetHub OGG/WAV converted/trimmed), weapon whooshes, stone crumble, Odinforce wind + deep boom + helmet materialise + heartbeat/drone loop while active; reuse existing `VfxManager.sound` names where sensible. Delay low rumble slightly after flash for realism; local-only stereo/volume where possible. List 2–3 candidates for Josef.
- **Warmup & performance:** new scenes/meshes/effects/audio used in combat must be added to `scripts/core/warmup.gd`; run `VIP=1 gdq hitch.tscn` in the same slice (every event < ~80 ms).

### 3) Tunables & data
- Add a **`tempest`** section to `aether/data/grit.json` (hot-reload already via `GritConfig`), plus `GritConfig.tempest_num(key, fallback)` analogous to `petrel_num`. Cover at least: LMB combo damage/gap/reach/finisher, RMB throw (damage, return damage, speed, auto-return time, auto-target range/cone, cooldown, hold-recall accel, pin time/ricochets), Q Stormcall (damage, chains, range, radius, chain radius, stun_s, cooldown_s, energy_cost, windup_s, tick?), E leap/slam (existing + new crater radius/damage), X Odinforce (shockwave radius/damage/small-kill threshold, medium knockback impulse, odinforce base duration, max duration, kill extension s, damage extension s per X dmg, stat multipliers: damage/speed/attack speed/defense/regen, cooldown_s, energy costs, helmet vfx timing, camera shake/fov). Keep old `game_config.json` `hero_tempest.*` values as fallback; update `hero_cards.json` Tempest card LMB/RMB/Q/E/X names+descriptions+icons.
- Tweak World: ensure hot-reload covers new tempest keys; optionally show current values in Tweak Console (not required).

### 4) Non-negotiables (same as project rules)
- Never write in `assets/fresh untouched assets/`; copy curated assets into `aether/assets/...` only.
- Strictly typed GDScript; no compile-time `preload()` of files others are writing (guarded runtime `load()` / `AssetResolver` / `Identity`); never inherit an inner class of own script.
- Damage/knockback only through `PhysicsImpactBus` or `Fx.blast`; host decides, peers see. Local-only camera/shake/hit-stop; never `Engine.time_scale`.
- Smooth motion: physics interpolation off at `Main`, `Fx.smooth()` + `reset_physics_interpolation()` on teleports.
- No loading during play; warmup + hitch.
- `hero_cards.json` keys remain LMB/RMB/Q/E/X; no `1`/`2` labels anywhere.
- Old saves/island v3/co-op/peer-1-no-hero rules intact. Grit palette flag (`grit_palette.enabled`) is currently `false` awaiting approval — Tempest must look good with it off and on.
- Commit by file name; no prompt/note files committed; no other session's files reverted.

---

## Stages (same-slice tests; leave tree green after every commit)

**Stage 0 — Recon, assets, schema (Opus + workers):**
- Audit `tempest_*`, `storm_hammer`, `hero_combat` base, VFX/audio pipelines, existing tests (`feel_pass_check.gd`, `smoke_test.gd`, `sandbox_check.gd`, `survival_sim`); record baseline gate output. Inspect downloaded asset GLBs (render turntables through `gdq`; use vision) and decide cape/helmet candidates/cleanup. Add `tempest` section skeleton + `GritConfig.tempest_num`; write `TEMPEST_PASS_STATUS.md`. Commit.

**Stage 1 — Core kit: LMB combo weight, RMB auto-throw + hold recall, Q Stormcall:**
- Delegate mechanics/VFX-audio pieces to workers on disjoint files (e.g., worker A `tempest_combat.gd` Q + tunables; worker B `storm_hammer.gd` throw/recall + RMB; worker C VFX/audio assets; worker D tests). Lead integrates. Tests updated same slice. Captures/reel for throw/recall + Stormcall; inspect with vision; iterate. Commit.

**Stage 2 — X Odinforce:**
- Slam shockwave (small kills, medium knockback, boss damage/stagger), Odinforce buff window with kill/damage extension + cap + expiry, host-authoritative RPC/sync, helmet/eye state hooks, HUD cue, tuning keys, pacing sim gate, tests (feel/smoke). Commit.

**Stage 3 — Hero fantasy visuals/audio:**
- Cape (flowing, no clipping), helmet asset on Odinforce, glowing eyes, forge-tier weapon glow, lightning VFX realism, layered thunder/impact/Odinforce audio, warmup.gd + hitch check. Workers on disjoint files (cape/shaders, helmet+eyes, VFX, audio). Lead renders turntables/reels, inspects with vision, rejects anything bad and iterates. Commit.

**Stage 4 — Polish, tune, grit-flavour, review captures:**
- Tune all `tempest.*` values for feel; full Petrel-style capture sheet (`build/review/tempest/`): idle/gear close-up, cape in motion/flight, LMB combo, RMB throw+return, Q Stormcall, E leap slam, X windup + shockwave + helmet/eyes active + expiry, Tweak World hot-reload; check grit on/off. Inspect every capture with vision, fix flaws. Commit.

**Stage 5 — Gates, docs, hand-off:**
- Update `hero_cards.json`, `AGENTS.md` if needed (rule 10 already LMB/RMB/Q/E/X; character notes), `HANDOFF.md`, `log.md`, `decision.md`, `PLAN.md`, `README.md`, credits. Run full gates: `godot --headless --path aether --import`; `parse_check`; two consecutive clean `npm run check`; `respawn_check`; `sandbox_check`; `feel_pass_check`; `node run.mjs islands` (504); `VIP=1 gdq hitch.tscn` (<80 ms); `npm run server:build` + `server:test` suites (if net changed); catalog check; windowed `--test-world` smoke if relevant. Update `TEMPEST_PASS_STATUS.md` with final evidence, tunables map, open items, sound candidates for Josef. Stop for playtest.

---

## Reporting
After every slice: commit hash, files, gates, what was visually inspected, where tunables live, open items. Keep `TEMPEST_PASS_STATUS.md` current. Expect `t3_thread_send` tweaks from the planner/Josef mid-run — apply small config/code tweaks quickly, re-run the relevant check, and do not derail.
