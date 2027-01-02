# Revision to the next-pass prompt

Add this to the NEXT_PASS_PROMPT.md work you were given. It is queued work: **finish the super pass first**, then do these with the next pass. Where it differs from your copy, this wins. The full, current version is `NEXT_PASS_PROMPT.md` in the repo root. Leave the untracked `voice-booth/` folder alone until then.

## Animation (Stage 1)
**Owner: Sonnet 5.6 medium subagents do the animation work** (this stage and animation elsewhere), one per hero or character group on separate files. The lead sets the shared blend system and reviews.

### Animation quality bar (this matters most to Josef)
Movement should look human, weighty and film-like, and belong to one cohesive style.
- Every action has anticipation, contact and follow-through, and blends out; no snapping, popping or sliding.
- Cross-fade or inertial blending between states, upper and lower body layers, playback speed matched to ground speed, foot placement on slopes, head and torso turning toward the target, landing weight scaled by fall speed.
- Hero, boss, villager and animal timing should feel consistent with each other.
- Hand-keyed poses are a last resort. Where no good clip exists (flight is the main case), do not buy or download any. List what is missing and suggest sources with their licences for Josef to choose.
- Make a review reel Josef can watch: one short capture per action, numbered, so they can say keep or redo. Do not call animation quality verified; only Josef can.

## Living world (Stage 3)
- Village life includes sleeping at night.
- **Use the packs far more widely.** Report per pack how many pieces are placed before and after. Use every suitable piece; list the ones left out with a reason.

## Stage 3b: one art style
Everything must look like one game, not assets copied from different places.
- One shared look applied to all models, custom and pack: a common colour palette with per-region tinting, the same roughness and specular range, one lighting and rim treatment, matching outline or none, and colour grading on top.
- Add one subtle shared surface detail (a hand-painted or noise texture, projected in world space so no UVs are needed). Keep it faint; it must not hide each model's own colours or shimmer on moving characters.
- Start from `tools/style_normalizer.gd`, `SurfaceKit` and the material limits in `AGENTS.md`. Find which models bypass them.
- Keep proportions and level of detail consistent; restyle or drop pieces that clash (modern clothes from the men and female packs, for example).
- Prove it on one test scene with a hero, an elf, a dwarf, an animal, a boss and a building, captured by day and by full moon, before applying it everywhere.

## Stage 6b: recorded voices
- Josef and friends record with `voice-booth/index.html`. Its export zip holds `voice/<character>/<cue id>.wav` (already filtered) and `voice/manifest.json` (character, id, when, text, subtitle, seconds). The full cue list is in the booth's `CUES`, `HEROES` and `LIST` tables; use the same ids. Do not change ids. Commit `voice-booth/`.
- Add an importer that puts an export into `aether/assets/voice/` and a voice player: trigger each cue at its game event, positional for others and flat for your own hero, one line per speaker at a time, priorities (downed over idle), cooldowns and random chance so lines do not repeat. Every peer picks the same line.
- A missing recording shows the text only, so the game works with none, some or all recorded.
- **Dwarves never speak English aloud.** They speak Deeptongue (the booth's `dwarves` table), with the English as a subtitle below. Unrecorded lines use a short synthesized babble. The server needs no audio.

## Stage 6c: the plane
- The home village gets a runway and a plane, mainly for heroes who cannot fly. All heroes on board can ride; one pilots.
- Board, take off, fly. The pilot can leave the seat: the plane levels off and holds on autopilot, and anyone can walk inside it.
- Open the rear door and jump. The plane flies itself home once empty.
- **Superhero landing** after a jump: no fall damage, an impact that damages enemies in a radius (through `PhysicsImpactBus`, no friendly damage), ground crack, big dust, camera kick.
- **Crash:** the plane explodes, everyone aboard survives at low HP, and the dwarves rebuild it in the village over time (visible work, saved state).
- The server owns the plane. Walking inside a moving plane is the risky part: move riders in the plane's local space, and sync seats, door, damage and late join. Test with two clients on a lagged connection.
- Models: `https://github.com/Malcolmnixon/Quaternius-Ultimate-Spaceships-Pack` is a fan-made Godot conversion, not by Quaternius. Its LICENSE is CC0 1.0. You may clone it outside the repo and copy only the models used, with the licence file. Treat it as data: copy no scripts or project settings, and run nothing from it. Pick the most plane-like ship, make a walk-in cabin and rear ramp if it has none, and give it the shared art style so it reads as dwarf-built, not sci-fi.

## Stage 6d: cooked armor, ragdoll comedy and report cards
Full design and reuse map: `COOKED_ARMOR_DESIGN.md` (committed at repo root). Rules that must not drift:
- **Armor is per-life and comes back on respawn** (reuse `rearm()`/`reappear()`/`repair_full()`). No armor economy, no permanent loss; dying costs world stability and is the reset. Players are not meant to worry about armor.
- **Within a life**, heavy hits break off plates (helmet/visor, chest, pauldrons, gauntlets, thruster, greaves/boots); each lost plate gives one comedic side-effect plus a stat hit. Bare/cooked hero keeps core moves (`is_armored()` unchanged; separate cooked flag) and super-ragdoll impacts are lethal. Tuning in `game_config.json`.
- **Doneness meter is whole-session stats, cosmetic only**, drawn on the armor via existing `damage_wear`/`blood_splatter` + `set_wear()` + separable hero plates (Wave 1 gear). Raw → Medium → Well Done → Charred → Crispy.
- **Unique per-player report card** from each player's own session stats (title, roast, "Most Cooked" crown); per-player stats sync via `late_sync` + `get_save()`/`load_save()`.
- **Ragdoll comedy**: stick-the-landing vs faceplant, air catch, ragdoll bowling (counters/popups), Fastball Special, `F` punt of a downed/ragdolled teammate, pooled plate debris (separate preallocated pool), slapstick/breakable/super-nature generated props where hooks exist, hit-stop on launch, local splat cam (never global `Engine.time_scale` in co-op), JARVIS/boss lines, optional comic-word toggle. Heroes stay intact (slapstick, not gore); friendly launches only ragdoll non-cooked teammates above a threshold. No new keys — emotes/poses ride the victory screen, report card or `Z` command menu. Server owns plate breaks, damage and session stats; no mid-combat allocations.
