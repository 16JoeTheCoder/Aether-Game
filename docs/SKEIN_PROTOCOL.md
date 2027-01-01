# Skein protocol

How the Loom-Line Slinger moves, hits and travels over the network. Design numbers live in
`aether/data/game_config.json` -> `hero_skein` (the only defaults); `aether/data/grit.json` -> `skein` may override any
of them live. Read them with `GritConfig.skein_num("key")`.

## 1. Who owns what

| Part | File | Rule |
| :--- | :--- | :--- |
| Motor | `scripts/player/skein_motor.gd` | Pure state machine: intent + delta -> state + velocity. No nodes, no `Input`. The only writer of velocity. |
| Probe | `scripts/player/skein_probe.gd` | Everything the motor asks the world: anchors, skip points, ground, clearance. Tests replace it. |
| Hero | `scripts/player/skein_hero.gd` | The only reader of LMB / RMB / Space / Shift / Ctrl / Alt. Builds the intent, moves the body, shows the result. |
| Combat | `scripts/player/skein_combat.gd` | Q, E, X, F and host-side hit checks. Never reads the mouse, never writes velocity. |
| Anchors | `scripts/world/skein_anchors.gd` | Registry of anchor points, and the seeded plan of Loom Spires. |

Anything that wants to push Skein (`apply_external_impulse`, bounces, tethers) calls `motor.push()`; it is applied at the
start of the next tick. Ragdoll, downed, grabbed, execution and mortal states stay with `PetrelHero`; the motor is
suspended for them and picks up the body's velocity afterwards.

## 2. Input priority (decided on press, latched until release)

| # | Input | Condition | Result |
| :-- | :--- | :--- | :--- |
| 1 | LMB fresh press | foe locked in the aim cone and in zip range | ZIP (one shot). Held on: flow continues afterwards |
| 2 | LMB fresh or held | airborne, valid anchor | SWING |
| 3 | LMB fresh or held | on or near the ground, or no anchor | SKIP to a real ground point |
| 4 | RMB held | airborne, no line | GLIDE |
| 5 | Space | on ground or within coyote time | jump at once |
| 6 | Space | touching a wall | wall kick |
| 7 | Space | airborne, LMB up, no zip | SWING (held by Space toggle) |
| 8 | Shift | by state | sprint / reel / dive / tuck |
| 9 | Ctrl, Alt | any | drop the line / air-brake |
| 10 | F with something in reach | any | drop the line, roll to a stop |

A hold never becomes a zip-kick. Automatic re-fire never becomes a zip-kick. LMB presses are buffered 0.15 s, jumps
0.12 s, coyote time is 0.12 s.

## 3. Motor states

`GROUNDED SPRINT SLIDE_ROLL SKIP SWING GLIDE ZIP WALLRUN CLING AIRBORNE STAGGER DOWNED GRABBED WATER DEAD`.
For the rest of the game SKIP, SWING, GLIDE and ZIP are `FLIGHT_CRUISE`, all others `GROUNDED`.

## 4. Movement over the network

- The owner simulates. Peers never pick anchors.
- Motion snapshot flags (slot 7): bits 19-22 carry the motor state.
- A line is a reliable message `_rpc_line(at, body, right_hand)`; while it holds, it is repeated twice a second so that a
  late joiner sees it. An anchor on a moving body is kept in that body's space.
- Anchor gone: the owner lets go and keeps the momentum.

## 5. Damage: the host decides

1. The owner sends a claim: target path, kind, own position, own velocity.
2. The host checks: kind known, target alive, distance within tolerance of where the host sees the hero, line of sight,
   per-target lockout.
3. The host works out speed itself: the smaller of the claimed speed and what it observed plus a tolerance.
4. `amount = base(kind) x kinetic_mult`, sent through `PhysicsImpactBus`.

`kinetic_mult = clamp(speed part + Ultra Kinetic stacks + weave charge + refits, 1.0, hard cap)`. Everything is added,
nothing is multiplied twice.

| Kind | Base | Budget |
| :--- | :--- | :--- |
| contact strike | low | full |
| zip-kick, heavy limb blow | full | full |
| Loom Rush | own table | capped separately |

Short-lived by design, never saved and not in `late_sync`: Ultra Kinetic stacks, weave charge, the Loom Limbs window.

## 6. What happened to the old kit

| Old path | Fate | Now |
| :--- | :--- | :--- |
| `shoot_web` (snare shots) | retired | no mouse attacks |
| `throw_web_ball`, `cast_net`, `fire_taser`, `wire_up` | retired | Loom Limbs cover close crowds |
| `zip_kick` | rewritten | fresh LMB on a locked foe |
| `aerial_yank` | retired for foes | F grab (shared) covers loose things |
| `ability_e` slingshot | retired | speed itself is the ram; E is Ultra Kinetic |
| `set_mine`, `spring_mine` | retired for Skein | `skein_mine.gd` stays: Hexhand uses it |
| `snap_lines`, Reflex Overdrive (`is_sensing`) | retired | were already unreachable |
| `web_blitz`, `_loom_flurry` | kept, upgraded | Loom Rush (internal id `web_blitz`) |
| `speed_damage_mult` | kept as the speed part | `kinetic_mult` |
| finisher "Pendulum Piledriver" | kept | F |
| `ability_tags`, `weapon_*`, `stance_names`, `ability_names`, `controls_hint` | rewritten | kit resource |

Refits keep their ids (9, 10, 11), so old saves load without a migration step and nobody loses a refit:

| Id | Was | Is | Effect |
| :-- | :--- | :--- | :--- |
| 9 | Symbiote Webs | Thirsty Weave | the weave takes in more charge per hit |
| 10 | Triple Tether | Heavy Loom | Loom Limbs: one more target, heavier blows |
| 11 | Rescue Slingshot | Rescue Line | zip to a downed friend and help them up |
| 5 | Drone Swarm | unchanged | |

## 7. Anchors

- `SkeinAnchors.plan_spires(plan)` is a pure function of the island. Its dice are seeded with
  `hash([seed, salt, "skein_anchor_v1"])`, so the island's own random stream, old seeds and saves do not change.
- Every peer builds the same list; the index is the id.
- Kept clear: water and shore, roads, airfield and its approach, village centre, every site's radius, lairs.
- There is no invisible anchor. Nothing to hang from means a skip or a glide.
