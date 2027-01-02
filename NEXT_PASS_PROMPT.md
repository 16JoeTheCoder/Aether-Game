# Next pass: richer, fuller, better-looking world

**Start this only after the super pass (`SUPERPASS_PROMPT.md`) is finished.** Then read `decision.md`, `log.md` and `HANDOFF.md` to see what it really delivered, and check the code before trusting any note.

You are the lead engineer. Lead: **Opus 5.6, medium**. Easier building work: **Sonnet 5.6 medium** subagents on separate files. Gates and playtests: **Haiku 5.5 medium**. Do not spawn extra Opus agents. The working rules in `SUPERPASS_PROMPT.md` still apply, but ignore its branch, tag and baseline instructions (lean code, stage commits, gates, never weaken a test, never write in `assets/fresh untouched assets/`, never deploy). Work on branch `nextpass`, from `main` if the super pass reached it, otherwise from `superpass`. Merge to `main` only when every gate passes.

Keep these working in every stage: saves, late join, the dedicated server (no art, peak RSS within the 2 GB box) and no hitch over about 80 ms. Effects, sound and cinematics run on clients only. The server decides AI and damage. The server has no art, so hit times, hitbox sizes and scene lengths are data in config, never read from models or clips there.

Saves made after the super pass must still load: keep the old generator for them, default new fields, and test with a saved fixture.

The GitHub repo is public. Before copying any third-party file, check `iron_aether_swarm_pack/reference/asset_catalog/LICENSES.md`. Gitignore new third-party copies unless it shows redistribution is allowed (packs it does not list count as not allowed), and list how to recreate them in `CLONE_SETUP.md`.

## Stage 1: real animation
**Owner: Sonnet 5.6 medium subagents do the animation work** (this stage and animation elsewhere), one per hero or character group on separate files. The lead sets the shared blend system and reviews.
- The hero combos are hand-keyed in `hero_pose_bank.gd`. Replace melee, hit reactions, rolls, slides and throws with the unused Universal Animation Library clips (`Sword_Regular_*`, `Sword_Dash`, `Sword_Block`, `Melee_Hook`, `Shield_*`, `Slide_*`, `Roll`, `OverhandThrow`, `NinjaJump_*`). Godot may drop the `_Loop` suffix on import. Match each hit to its contact frame.
- The libraries have no flying clips. Leave flight poses alone unless clearly broken.

### Animation quality bar (this matters most to Josef)
Movement should look human, weighty and film-like, and belong to one cohesive style.
- Every action has anticipation, contact and follow-through, and blends out; no snapping, popping or sliding.
- Cross-fade or inertial blending between states, upper and lower body layers, playback speed matched to ground speed, foot placement on slopes, head and torso turning toward the target, landing weight scaled by fall speed.
- Hero, boss, villager and animal timing should feel consistent with each other.
- Hand-keyed poses are a last resort. Where no good clip exists (flight is the main case), do not buy or download any. List what is missing and suggest sources with their licences for Josef to choose.
- Make a review reel Josef can watch: one short capture per action, numbered, so they can say keep or redo. Do not call animation quality verified; only Josef can.

## Stage 2: impact and sound
- Every hit: short hit-stop on the attacker and target only (never global time scale in co-op; also remove the existing `Engine.time_scale` slow motion in `hud_root.gd` when more than one player is connected), camera kick, enemy flash, sparks and debris by surface, layered sound.
- Footsteps by surface, wind that rises with speed, distant beast calls, an ambience per region.
- Music: do not download any. Keep the synthesized layers, improve their transitions, and add named slots per situation (explore, raid, each boss, finale) that play a file from `aether/assets/music/` when one exists. List the slots so Josef can supply licensed tracks.

## Stage 3: a living, oversized world
- **Scale:** this is a mutated super-earth. Animals are big and easy to hit: no creature smaller than about waist height to a hero, most chest height or above, stage 3 clearly towering. Hitboxes scale with the model. Sizes in `game_config.json`.
- **Roaming animals** that wander and attack: all of the ultimate animal pack (Alpaca, Bull, Cow, Deer, Donkey, Fox, Horse, Husky, Shiba, Stag, Wolf) and the dinosaur pack (mainly in the canyons). Predators hunt; grazers fight back when approached or hit. Reuse the existing beast code, cap live creatures, thin AI far away. This is more work than it looks: these animals have their own rigs and clip names (the Universal Library clips do not apply), the dinosaurs are FBX, and beast code expects a manifest entry per species. Give each a manifest entry with a clip map; dismemberment is optional for new species.
- **More peoples beside the dwarves:** elves, orcs and humans, each with their own settlement, look and daily routine. Use the Fantasy Races bodies, base characters and textured modular outfits. They are allies that animals and raids can threaten. The elf and orc bodies also serve some heroes and bosses, so keep villagers easy to tell apart.
- **Village life:** people work, farm, chop, sit, talk, carry, sleep at night, cheer and flee, using the library clips. Villages grow with each boss beaten and get repaired visibly.
- **Dressing:** use the Fantasy Props, Medieval Village and unused Nature pieces in villages, camps, lairs and regions.
- Imp and Puglin (the only two in the free Bestiary) get elite variants from their spare textures.

- **Use the packs far more widely.** Report per pack how many pieces are placed before and after. Use every suitable piece; list the ones left out with a reason.

## Stage 3b: one art style
Everything must look like one game, not assets copied from different places.
- One shared look applied to all models, custom and pack: a common colour palette with per-region tinting, the same roughness and specular range, one lighting and rim treatment, matching outline or none, and colour grading on top.
- Add one subtle shared surface detail (a hand-painted or noise texture, projected in world space so no UVs are needed). Keep it faint; it must not hide each model's own colours or shimmer on moving characters.
- Start from `tools/style_normalizer.gd`, `SurfaceKit` and the material limits in `AGENTS.md`. Find which models bypass them.
- Keep proportions and level of detail consistent; restyle or drop pieces that clash (modern clothes from the men and female packs, for example).
- Prove it on one test scene with a hero, an elf, a dwarf, an animal, a boss and a building, captured by day and by full moon, before applying it everywhere.

## Stage 4: dreamy sky, day and night
- A full day-night cycle, with time set by the host and saved. Fantasy, dreamy weather: soft layered clouds, coloured dawns and dusks, aurora, drifting light, storms as stability falls.
- **Night stays readable.** A huge, close, very bright full moon lights the world; this is not Earth. Set a minimum ambient level in config and check that a dark creature is visible against dark ground in every region.
- Extend the existing `rift_sky.gdshader`. Josef supplied a BinbunVFX sky shader for inspiration (two scrolling noise cloud layers, day/sunset/night colour blends driven by sun height, stars, moon opposite the sun). Write our own; the archive has no licence file, so do not copy its code.
- Colour grading per region.

## Stage 5: cutscene engine
- Data-driven: a cutscene is a resource listing shots (camera move, look target, actor animation, caption, sound, effect, duration). One player runs them all. Build on `victory_cutscene_controller.gd`.
- Plays on every client, host-triggered, skippable by each player, never pauses the server. While it plays, the server makes heroes invulnerable (capped in time, ended on skip) and holds boss attacks, raid damage and loss timers. A late joiner skips it.
- First scenes: run opening with a fly-over of the new map, each boss entrance with a name card, boss death in slow motion (slow the cutscene's own animation, never the engine) with its trophy appearing in the village, the Colossus unlocking, village falling, victory.

## Stage 6: presentation and feel extras
- Boss armour that visibly cracks and falls off.
- Sonic boom at top speed, water spray when skimming, cracked ground on hard landings, a humming web line.
- Voices: see Stage 6b.
- Animated menus, a title screen, a map drawn like a dwarven chart, a recap after each sitting, a finisher camera on the last blow.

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
Full design and reuse map: `COOKED_ARMOR_DESIGN.md` (repo root, committed). Do it alongside or after Stage 6/6c so plate breaking and landing code can be shared. Rules that must not drift:
- **Armor is per-life and comes back on respawn.** Reuse the existing clean-suit reset (`rearm()`/`reappear()`/`repair_full()`). Never add an armor economy or permanent loss; dying costs world stability, so respawning is the reset and players are not meant to worry about armor.
- **Within a life**, heavy hits break off individual plates (helmet/visor, chest, pauldrons, gauntlets, thruster, greaves/boots). Each lost plate gives one comedic side-effect plus a stat hit. A bare (cooked) hero keeps core movement and attacks (`is_armored()` keeps its meaning; add a separate cooked flag), but super-ragdoll impacts are lethal. Tuning in `game_config.json`.
- **Doneness meter is whole-session stats and cosmetic only**, drawn on the armor by reusing `hero_armor.gdshader` (`damage_wear`, `blood_splatter`), `HeroRigAnimator.set_wear()` and the separable hero plates (Wave 1 `hero_wearables`/`hero_cores_plates`/hero gear). Raw → Medium → Well Done → Charred → Crispy. It never changes damage or survival.
- **Unique report card per player**: each player's own session stats, title, roast and "Most Cooked" crown. Per-player session stats sync to late joiners and saves (`late_sync`, `get_save()`/`load_save()`).
- **Ragdoll comedy**: stick-the-landing vs faceplant, air catch, ragdoll bowling (extend `RagdollPool` bowl tracking with counters/popups), Fastball Special, punt a downed/ragdolled teammate with `F`, pooled plate debris (separate preallocated debris pool; the 16-body `RagdollPool` cap is tight), slapstick/breakable/super-nature generated props wired where hooks allow (Wave 2 `breakables_pairs`, `slapstick_toys`; Wave 3 queue has `slapstick_more_*`, `festival_*`), hit-stop on launch, local splat cam (never global `Engine.time_scale` in co-op), JARVIS/boss lines, optional comic-word toggle.
- **Heroes stay intact** (slapstick, not gore); beast dismemberment stays as it is. Friendly launches only ragdoll a non-cooked teammate above a threshold. No new keys — poses/emotes ride the victory screen, report card or `Z` command menu. Stage 3 villagers and animals react to launches where the ragdoll/bowling systems already exist. Server owns plate breaks, damage and session stats; clients own visuals; no mid-combat allocations.

## Finish
Verify with gates, bot playtests and captures (day, night, each region, each cutscene). Push and stop. End with a short plain-text summary, what is not verified, a play checklist, and a ready-to-paste prompt for Josef's deployment agent to update the Tencent Lighthouse server per `SERVER.md`.
