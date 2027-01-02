# GRIT PASS — Front-End, Tweak World, HUD Declutter, Petrel Deep Pass & Grit Tone

You are the **Main Agent (Neon 4 High)** for the Grit Pass on **Iron Aether Swarm** (`/home/main/Documents/Aether-Game`, Godot 4.8, strictly typed GDScript).

**Branch:** `gritpass` (created from `main` @ `8acf1ad`, which now contains all of `feelpass`). Work in this repo root. Never commit untracked prompt/note files (`*_PROMPT.md`, `JOSEF-PLAYTEST-NOTE.md`, `CONTINUE_NEXT_PASS.md`, `GRIT_PASS_STATUS.md` etc.).

Read first: `HANDOFF.md`, `AGENTS.md` (non-negotiables, character rules, commands), `README.md`. This brief supersedes the old `1/2/X` contract where stated.

---

## Roles & working model

- **Main = Neon 4 High (you):** all hard code — input contract, front-end flow/networking, HUD, Petrel mechanics/VFX, tone shaders, integration, audits, commits, gates. Audit every worker diff; finish anything below bar.
- **Workers = DeepSeek V4.1 Flash 1214 High via T3 Code `delegate_task`**, use the **Vercel gateway**:
  `{ providerInstanceId: "opencode", model: "vercel/deepseek/deepseek-v4.1-flash-1214", options: { variant: "high" } }`,
  `runtimeMode: "full-access"`. **No fixed worker cap** — as many concurrent workers as independent owned-file slices justify (e.g. 6–8).
- Every worker brief: exact owned files, observable acceptance criteria, self-verification commands (own throwaway `XDG_DATA_HOME`/`APPDATA`, `parse_check`, relevant tool/reel, inspect own captures + diff), must fix red checks before hand-back, returns evidence only, **no commits**. Workers never touch another's files.
- **Renders/reels/QC/captures/headless tests go through the machine-wide `gdq` queue** (`gdq --path aether ...`, `gdq exec gpu|cpu -- ...`, or `qc_run.sh`/`qc_batch.sh`). Start independent jobs together; let `gdq` fill the RTX 3060 (90% ceiling config); no project slot locks. Imports stay serialized (one `--import` at a time). `VIP=1 gdq` only for timing runs.
- **Iteration loop (critical):** the planner (DeepSeek) and Josef watch this thread from chat and will send tweak requests via `t3_thread_send`. Keep tunables in JSON so tweaks are fast; expect mid-run steer messages and apply small fixes + re-verify without derailing. After **every slice**, commit by file name, update `GRIT_PASS_STATUS.md` (in repo root, untracked: what landed, commit, where each tunable lives, open items, next), and post a brief progress note. Do not stop until Stages 0–6 are done or you hit a true blocker; checkpoint reports matter more than long silences.

**Host:** Linux, RTX 3060 12 GB, i5-10400F 6c/12t, 32 GB RAM. Old Python `gdq` is live; Rust `gdq` may land later — use `gdq` as-is.

---

## Locked decisions

### Controls (ALL six heroes)
- **LMB** = primary attack
- **RMB** = heavy / contextual attack
- **Q** = signature special (hero identity)
- **E** = utility / mobility special
- **X** = ultimate (tap; ready cue)
- **F** interact · **M** map · **Esc** pause · Space/Shift/Ctrl/Alt movement
- **Remove `1` and `2` entirely**: input map actions/bindings, every `1 / LMB` / `2 / RMB` label in HUD, hero cards, menus, prompts, docs.
- **Stage 0 wires real working Q/E for ALL six heroes** (no no-ops, no vacuous checks): map each hero's existing working special/mobility functions onto Q/E. Petrel's dedicated new Q/E are Stage 4.
- **Saved-profile migration:** load old profiles/remaps safely (old keybind/settings keys ignored or migrated); add a test loading an old profile fixture.

### Petrel (Iron Man suit) — Stage 4 spec
- **No jetpack anywhere.** Remove the `hero_alt_jetpack` attachment (`hero_rig_animator.gd` wears it on `spine_03`) and any jetpack silhouette from Petrel/alt gear. More Iron Man suit in general.
- **Thruster VFX from the suit itself:** palms emit repulsor stabilizer flames in flight/brake; boots/legs fire main lift thrusters; two small blue/red thruster cones from the suit's back ports (no mesh, no backpack). Classic powered-suit look.
- **Repulsor (LMB) = one heavy continuous blast, then recharge** (not rapid fire; remove the 0.2 s interval behaviour for Petrel):
  - one sustained palm blast channel ~0.6–0.8 s (high damage, strong impulse/knockback, alternating hands each cycle), then a visible recharge lockout ~1.2–1.5 s where the emitter dims/vents steam and cannot fire;
  - accurate origin at the firing palm socket (`palm_l`/`palm_r`), aim from camera ray, charge glow at palm, continuous layered beam/muzzle bloom, impact sparks/flash/decals, recoil pose, heavier layered SFX, subtle camera kick on release (local only).
- **RMB:** micro-missiles (context: close ground crowd >=2 → Gravity Well), as today.
- **Q = Repulsor Guard / brace — the unique "cover" animation:** staggered brace pose (shoulder forward, off-arm forearm gauntlet raised across the body, palm emitter flaring into a compact energy shield arc). Absorbs/deflects incoming projectiles, parry window, pushback release. **Author the clip** in `HeroPoseBank` (pose blend / procedural keyframes on the UAL rig — no external source needed) + shield mesh/VFX + sound. Deflect/absorb damage and any state change go through host-authoritative `PhysicsImpactBus` / existing net paths; clients see it via broadcast_anim/VFX.
- **E = Thruster Dash:** short directional burst-dodge (air + ground), afterimage/heat trail, cooldown.
- **X = Unibeam** (display name changes from "Keel Beam" to "Unibeam"; **keep internal ids `keel_beam` / `keelbeam_*` for saves/net compatibility**):
  - power: ~220 dps → ~360+ dps, wider beam (~2× width), range ≥ 150 m, armor/titan shred, pierce + knockback/stagger, energy threshold sensible (~45 OMEGA / 90 otherwise — tune); **run the pacing sim (`survival_sim`) as a gate**.
  - feel: core charge-up flash (~0.3 s), layered beam mesh (hot core + outer glow + particles/heat distortion), camera FOV punch/shake **local-only** (never `Engine.time_scale`), hit-stop ticks local, heat/steam vents, heavy layered charge/fire/impact SFX.
  - if shred is stateful, join `late_sync` / save appropriately.
- **Keep** double-Space superhero landing.
- Put all Petrel numbers in tunables JSON, loadable/hot-reloadable in Tweak World: `petrel_repulsor_damage`, `petrel_repulsor_channel_s`, `petrel_repulsor_recharge_s`, `petrel_repulsor_range_m`, `petrel_repulsor_knockback`, `petrel_repulsor_energy_cost`, `petrel_guard_cooldown_s`, `petrel_guard_duration_s`, `petrel_guard_absorb`, `petrel_dash_cooldown_s`, `petrel_dash_distance_m`, `petrel_unibeam_dps`, `petrel_unibeam_duration_s`, `petrel_unibeam_width_mult`, etc.

### Player-facing tone
- Less cartoony / less childish, more gritty & realistic: muted palette, filmic tonemap/lighting, less bloom and neon emissive, worn darker steel armor, grounded VFX (smoke, heat haze, sparks) over bright cartoon pops, comic-word popups **off by default**, mute/replace silly copy, darker steel/amber UI styling. Stay inside AGENTS rule 4 material ranges. Keep gameplay readability (red boss beacon, telegraphs, enemy silhouettes).

---

## Stages (each slice must stay green; update the tests it breaks in the SAME slice)

### Stage 0 — Contract + foundations + quick fixes (Neon)
1. Rewrite `AGENTS.md` rule 10 for LMB/RMB/Q/E/X; update `project.godot` input map (add `special_q`, `special_e` bound to Q/E; remove `weapon_slot_1/2` bindings/actions and all 1/2 handling in `hero_combat` and subclasses); update `hero_cards.json` keys (`LMB`, `RMB`, `Q`, `E`, `X`); update HUD/lobby/sandbox copy; profile migration + old-profile test.
2. Wire working Q/E for all six heroes (Petrel's existing parry/flare → Q placeholder-to-be-upgraded, slam/dash → E; Tempest/Skein/Ringwright/Rootcaller/Hexhand map their existing working special/mobility functions). No dead inputs.
3. Tunables schema: new JSON (e.g. `aether/data/grit.json` or extend `feel.json`/`game_config.json`) holding `petrel` tuning, `ui_theme`, `grit_palette`, Tweak World defaults; a loader with hot-reload hook (reload on file change or via dev action) used by Tweak World.
4. **Windowed crash fix:** `npm run dev` (`--test-world`) logs `SCRIPT ERROR: Invalid access to property or key 'radius' ... WorldGenerator._spot_in` (line ~301) in windowed mode because `TestWorld._start()` calls `get_spawn_points()` immediately after emitting `world_seed_ready`, while `Main._on_world_seed_ready` awaits a frame for the loading screen (windowed only; headless hides it). **Reproduce windowed via `gdq` before and after**; fix by awaiting world generation/`is_generated()` in `TestWorld` (and guard any other caller).
5. Remove dead `ability_q`/`ability_e`/`refresh`/stance leftovers that no longer apply; update `smoke_test`, `feel_pass_check`, `sandbox_check` for the new keys in this slice.

### Stage 1 — Tweak World (Sandbox evolution) — Neon + workers
- Accessible from Home hub and `npm run sandbox`; **starts at Home unless a direct-entry flag is used** (or keeps direct entry but Home is the real front door).
- **Clean flat arena**, grid/floor markings, panel **collapsed by default** (small edge button or key to open; no `[TAB] Sandbox Controls` clutter, **no F-key commands**).
- **MVP first:** visual **spawn cards** (portrait/icon grid, click to spawn at aim/front, no dropdowns/F-keys) for every enemy type, packs, training dummy; hero switch cards (6 heroes with names/icons); Clear All; Reset Position.
- **Then extras slice:** all 8 bosses (+ Colossus) as cards, Mark / auto-level, all augments, difficulty/HP slider, god mode, damage numbers, sky/time cycle, Return to Home. No saves.
- Update `sandbox_check` / `sandbox_mode.gd` / `sandbox_panel.gd`; keep `LobbyController.set_sandbox_hidden` behaviour.

### Stage 2 — Home hub + Squad screen (networking milestone) — Neon + worker UI
- **Home hub** (real main menu, replaces the old straight-into-cards title): Play Solo · Squad Co-op · Tweak World · Load Game · Stats · Settings · Quit, with live hero render/lobby background; loading screen wired into world-gen.
- **Squad screen (COD/Fortnite-style):** 5 party slots with player name / colour / host badge / ready state; hero picker cards with portrait/icon, role, stats, Taken/Available states; mode/contract; Host / Join by address + password with live slot/pick/ready sync; big **DEPLOY** button. Solo uses the same screen as hero select/loadout. Village stays the in-run home.
- Networking work is real: write a short protocol note, cover dedicated-server peer-1-has-no-hero, late join, password, old-server-build compatibility; add a **bot-driven e2e** test (host → join → pick → ready → deploy) and `server:test` coverage. Keep existing host-authoritative flows intact.

### Stage 3 — HUD declutter — Neon (one owner)
- Remove world-space signs: `VILLAGE DEPLOY BELL`, `SMITHY REPAIR & WARDROBE [F]`, `VILLAGE HEARTH`, six hero bay plaques (`STAND HERE OR PRESS F`), `WALL OF SHAME` signage; hide glowing zone rings unless the player is near.
- Remove controls paragraph (`CONTROLS`/`KEYS` line), key hints, 1/2 labels, ability bar, toasts/ticker noise unless important.
- Minimal persistent HUD: health, energy/shield, ultimate-ready cue, compass; interaction `[F]` prompt **only when something is in reach**; world markers only for the active boss (single red beacon), pings and teammates. Update `visor_overlay.gd` / `hud_root.gd`; update smoke asserts on signs/prompts; add a playtest checklist line for readability.

### Stage 4 — Petrel deep pass — Neon + workers
Implement the full Petrel spec above. Author the Guard clip and thruster VFX; upgrade Repulsor to continuous blast + recharge; Unibeam overhaul; remove jetpack; reels of repulsor cycle, guard deflect, dash, unibeam, flight thrusters; inspect them. Add new meshes/effects/Home UI to `Warmup` and run `hitch.tscn` in the SAME slice. Pacing sim gate for Unibeam. Update `hero_cards.json`, `smoke_test`, `feel_pass_check`, `sandbox_check` (Petrel checks). Keep it host-authoritative + synced.

### Stage 5 — Grit / tone pass (after Petrel; approval gate) — Neon + workers
- First produce **before/after reference captures** (Home, Squad, Tweak World, HUD, Petrel in flight/combat, village, night) and pause in `GRIT_PASS_STATUS.md` for Josef's approval on the direction (planner will relay). Apply the approved look: filmic palette/materials/lighting, less bloom/neon, worn steel, grounded VFX/SFX, comic words default off, muted UI, copy pass. Stay inside rule 4. Keep red boss beacon/telegraph readability.

### Stage 6 — Hand-off — Neon
- Refresh review captures (`build/review/`), docs (`HANDOFF.md`, `README.md`, `log.md`, `decision.md`, `PLAN.md`, `AGENTS.md`), `GRIT_PASS_STATUS.md`; run the full gate suite below; stop for Josef's playtest (Tempest/Skein/etc. are next rounds).
- Gates (run relevant ones every slice, full set at each milestone/final): `parse_check`; two consecutive clean `npm run check`; `respawn_check`; `sandbox_check`; `feel_pass_check`; `node run.mjs islands` (504); `hitch.tscn -- --quality 0` solo (<80 ms); `npm run server:build` + `server:test` all suites; `check-catalog.mjs`; new squad e2e + Petrel checks. Windowed `npm run dev` verified through `gdq`.

---

## Non-negotiables
- Never write in `assets/fresh untouched assets/`. Curated copies only.
- Strictly typed GDScript; no compile-time `preload()` of assets/scripts another agent may be writing; no Blender; no `Engine.time_scale` global slow-mo; host-authoritative damage/knockback via `PhysicsImpactBus`; smooth motion rules; no loading during play (warmup + hitch <80 ms).
- Commit **by file name** only; never `git add -A`; never commit untracked prompt/note files; never revert another session's files.
- Old saves and IslandPlan v3 must stay compatible; co-op/peer-1-no-hero rules apply.
- Report to the planner/ Josef: branch/commit, gates table, what was visually inspected, open items, exact tunables locations. Leave the thread responsive to `t3_thread_send` tweaks.
