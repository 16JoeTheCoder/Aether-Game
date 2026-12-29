# COOKED ARMOR — Design Note (ragdoll comedy, doneness meter, report cards)

Working title. This is a design note only — no gameplay code decided here yet.

Tone: Bright Saturday-Morning Super-Earth. Armor is not a resource to manage. It is a costume that gets wrecked in funny ways, and a scoreboard for how cooked the session has left you.

---

## 1. Rules at a glance

1. **Armor is per-life and comes back on death/respawn.** No permanent armor loss, no armor economy, no worrying about armor. Every respawn hands you a clean suit (reuse the existing `rearm()` / `reappear()` path).
2. **Dying costs world stability.** Respawning is the way to get your suit back, but it pushes world stability down, so players do not want to die just to clean up. Friendly fire stays on; knocking friends around is allowed and only costs world stability if it leads to a death.
3. **Within a life, plates break off and give comedic malfunctions.** Heavy hits knock off individual plates (helmet/visor, chest, pauldrons, gauntlet, thruster, greaves/boots). Each lost plate has one silly physical side-effect plus a real stat hit. Bare ("cooked") hero keeps core movement and attacks, but a super ragdoll impact is lethal.
4. **Doneness meter is whole-session stats, shown on the armor.** Raw → Medium → Well Done → Charred → Crispy. It is cosmetic and social: it shows your friends how cooked the session has left you. It never changes damage or survival stats.
5. **"Turn armor into it."** The doneness meter is literally drawn on the armor, reusing existing wear shader parameters and separable armor parts. No new armor system is needed for the look.
6. **Report card is unique per player.** Every player gets their own report card built from their own session stats — not a shared card.
7. **Everything else from the ragdoll/comedy pass is in:** super ragdoll hits, splat cam, stick-the-landing, air catch, ragdoll bowling, Fastball Special, punt your friends, plate physics debris, environmental slapstick, presentation beats.

### What resets vs what persists

| Thing | Scope | Resets on respawn? | Notes |
| :--- | :--- | :--- | :--- |
| Armor plates (functional) | Per life | **Yes** — clean suit on respawn | Existing rearm/reappear path |
| Plate malfunctions | Per life | **Yes** | Only while that plate is missing |
| Super-ragdoll lethality | Per life, while cooked (no plates) | **Yes** | Not tied to session doneness |
| Doneness tier | Whole session, per player | No | Cosmetic only, drawn on armor |
| Report card stats | Whole session, per player | No | One unique card per player |
| World stability | Session / world | No | Existing system; deaths cost it |

---

## 2. Functional plates and comedic "negative powers"

Separate plates, hit-location based. Big hit cracks a plate (shader `damage_wear`), next big hit breaks it off as a pooled physics debris prop. Every lost plate gets one silly physical side-effect and a stat hit — never just "-10%".

| Plate lost | Look | Side-effect |
| :--- | :--- | :--- |
| Helmet / visor | cracked lens, bare face | HUD glitches, JARVIS goes muffled/staticy, reticle wobble |
| Chest | exposed grimy undersuit (World's Okayest Superhero tee) | Biggest damage multiplier loss; hits go straight to HP |
| Thruster | sputtering jet, smoke trail, limp nozzle | Short hops only; trying to fly spins and flops you |
| Gauntlet | bare arm, one-hand repulsor | Equal-and-opposite recoil spins or flings you backward on shots |
| Pauldrons | lopsided shoulders | Melee weaker; own launches send you farther |
| Greaves / boots | bare feet/socks | Ice-like traction; landings slide you into ragdolls |

`is_armored()` keeps its current meaning ("in suit and able to act") so flight and abilities do not break. Add a separate per-life `cooked` flag / missing-plate set.

---

## 3. Cooked state and super ragdoll hits

- Cooked = no functional plates left this life. Core movement and attacks still work; any super ragdoll impact is lethal.
- Super ragdoll hit: cooked hero + heavy launch → full ragdoll; terrain or monster impact above threshold = SPLAT (downed/dead). Local slow-mo beat, record scratch, plates rain. Death is a bit, not a gray screen.
- Respawn (costs world stability) restores the clean suit.
- Dying is the escape hatch from a cooked life. That is intended — it is why armor never needs a repair economy.

---

## 4. Doneness meter (whole-session, cosmetic, drawn on the armor)

- Built from whole-session player stats: ragdolls taken, super-ragdoll hits, wall splats, plates knocked off, friendly launches taken/given, airtime, damage taken, times downed, times air-caught, times punted.
- Tiers: **Raw → Medium → Well Done → Charred → Crispy**. Shown on the nameplate/scoreboard so friends can read at a glance who is having a rough session.
- Visuals on the armor reuse existing systems:
  - `hero_armor.gdshader` `damage_wear` / `blood_splatter` + `HeroRigAnimator.set_wear()`
  - separable armor pieces / plate assets hidden or swapped for cracked versions
  - escalating soot, dents, cracked visor, smoke wisps, taped-on bits, slightly crooked helmet
- Cosmetic only. No stat coupling. Doneness does not make ragdoll hits lethal — that is the per-life cooked state.
- Optional flavor: trophy wall at home village showing each hero's worst/worn helmet after a run.

---

## 5. Report card (unique per player)

- Shown after boss fights / victory, one unique card per player from their own session stats.
- Example lines: plates lost, ragdoll airtime, top ragdoll speed, wall splats, teammate catches, times fired like a missile, times punted, friendly-fire knockdowns, "Most Cooked" crown for the worst session, plus a JARVIS roast line.
- Per-player identity: stats + tier + title + roast from that hero's kit/JARVIS voice. No two players share the same card content.
- Pairs with victory lineup poses showing real battle damage.

---

## 6. Ragdoll and combat comedy toys

- **Stick the landing:** tiny air-flail control. Landing on feet → stylish knee-down recovery; faceplant → dust cloud + slow mashing-to-stand animation.
- **Air catch:** flying teammate catches a tumbling friend midair (catch radius already exists). Hero moment + callout; miss = splat.
- **Ragdoll bowling:** launched bodies knock over enemies/props/ragdolls; pool already tracks bowled IDs. Pop-ups "STRIKE!", "SPLIT!", "7-10 SPLIT!", bonus damage per pin.
- **Fastball Special:** big hero throws a willing/ragdolled small hero at a boss; damage scales with speed; thrower gets a style callout.
- **Punt your friends:** contextual `F` on a ragdolled/downed teammate launches them toward safety or the fight. Practical rescue + endless comedy.
- **Plate physics:** broken plates are pooled debris — clang down stairs, spin like coins, can be picked up and thrown for a tiny bonk. Plates hitting a boss for 1 damage is worth it for the insult.
- **Environmental slapstick** (uses Wave 2 breakables/super-nature): bouncy awnings/trampoline mushrooms, mud pits where you sink and get pulled out like a carrot, hay bales that puff, anvils that clang, chicken coops that explode in feathers, shallow water that leaves you dripping.
- **Presentation:** hit-stop on impact frame before launch, one-bar music drop on ragdoll, layered clang/boing/slide-whistle SFX, optional in-world comic words (BONK, PUNT, WELL DONE) with toggle, JARVIS and boss lines escalating with doneness.

---

## 7. Reuse map (existing hooks)

| Need | Existing thing to reuse |
| :--- | :--- |
| Clean suit on respawn | `petrel_controller.gd` `rearm()` / `reappear()` / `repair_full()` |
| Wear / cracks / grime visuals | `hero_armor.gdshader` `damage_wear`, `blood_splatter`; `hero_rig_animator.gd` `set_wear()` |
| Bare-hero stand-in | `hero_rig_animator.gd` `_build_mortal_body()` / `set_mortal()` (visual reference, not the mortal mode itself) |
| Downed/death flow | `mortal_respawn.gd` |
| Death penalty | world stability system (existing) |
| Ragdoll impulses / authority | `physics_impact_bus.gd` `impact()` / `request_ragdoll()` |
| Ragdoll bodies | `ragdoll_pool.gd` (16-body cap is tight — add a separate preallocated debris pool for plates) |
| Torn-off plate meshes | Wave 1 separable armor plates / generated hero gear |
| Session doneness / report stats | new per-player session stats dict, saved with host save; synced via late_sync + `get_save()`/`load_save()` |
| Slapstick props | Wave 2 breakables / super-nature assets |

---

## 8. Guardrails

- `is_armored()` semantics unchanged; cooked is a separate flag.
- Host authority: host decides plate breaks; seeded debris scatter; preallocated pools (no mid-combat allocations).
- Late joiners: per-player session stats + doneness sync via `late_sync` and save/load.
- No softlock: bare hero can always move and fight; respawn always restores the suit.
- No griefing: friendly launches only ragdoll a non-cooked teammate above a threshold; super-ragdoll lethality only while cooked (or opt-in full slapstick).
- 4-hour pacing: plate breaks should be dramatic and boss/danger-driven, not every trash mob; doneness is a badge, not a debuff.
- Readability: missing plates change silhouette; doneness badge on nameplate; distinct clangier footsteps and smoke trails.

---

## 9. Smallest first slice

1. Per-life missing-plate slots + `cooked` flag + respawn clean-suit reset + doneness meter fed by session stats + nameplate badge + wear shader layers.
2. Two removable visuals (helmet, pauldron) + debris ring pool + clang SFX.
3. Cooked = lethal super ragdoll + splat cam + air catch / punt.
4. Unique per-player report cards + victory lineup + Most Cooked.
5. Bowling, Fastball Special, per-plate malfunctions, slapstick props, JARVIS roast bank, trophy wall.
