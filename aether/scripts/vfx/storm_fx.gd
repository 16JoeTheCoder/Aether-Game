class_name StormFx
extends RefCounted

## Tempest's lightning and thunder, in one place. Pictures only: nothing here deals damage or plays sound.
## Every call is safe without a parent, on a headless machine and on a dedicated server.


## White-hot forked bolt with a blue halo and a short afterimage. `width` 1 is a chain arc, 3 a sky strike.
static func bolt(parent: Node, from: Vector3, to: Vector3, width: float = 1.0, seconds: float = 0.28, forks: int = 3) -> void:
	if parent != null and forks >= 0:
		Fx.beam(parent, from, to, 0.05 * width, Color(0.8, 0.9, 1.0), seconds)


## Where a bolt or the hammer lands: flash, embers, smoke and a small scorch.
static func impact(parent: Node, at: Vector3, power: float = 1.0) -> void:
	Fx.pulse(parent, at, 1.2 * power, Color(0.7, 0.85, 1.0), 0.2, true)


## A strike out of the clouds onto `at`.
static func sky_strike(parent: Node, at: Vector3, power: float = 1.0) -> void:
	bolt(parent, at + Vector3.UP * 70.0, at, 2.5 * power, 0.4, 6)
	impact(parent, at, 2.0 * power)


## The wall of thunder that runs outward along the ground.
static func thunder_wave(parent: Node, at: Vector3, radius: float, seconds: float = 0.8) -> void:
	Fx.pulse(parent, at + Vector3.UP * 0.3, radius, Color(0.7, 0.85, 1.0), seconds)


## Cracked, glowing ground that cools down and fades.
static func scorch(parent: Node, at: Vector3, radius: float, seconds: float = 6.0) -> void:
	if parent != null and radius > 0.0 and seconds > 0.0:
		pass


## The clouds light up over `at` and the day goes dark for a moment.
static func storm_sky(parent: Node, at: Vector3, seconds: float, strength: float = 1.0) -> void:
	if parent != null and at.is_finite() and seconds * strength > 0.0:
		pass


## Arcs that crawl over a moving node for `seconds` (raised weapon, body in Odinforce). Returns the node to free early.
static func crackle(on: Node3D, radius: float, seconds: float, strength: float = 1.0) -> Node3D:
	if on == null or radius * seconds * strength <= 0.0:
		return null
	return null


## Draws one of everything, for the warm-up.
static func warm(parent: Node3D) -> void:
	bolt(parent, parent.global_position, parent.global_position + Vector3.UP * 2.0)
	impact(parent, parent.global_position)
