class_name PrismRelayInterface
extends RefCounted

## Hero-agnostic Prism Relay contract (v2.1) — anchored to JARVIS Socket_PrismCore.
## Any hero's beam / projectile / ultimate can ask "is a JARVIS prism relay active near this ray?"
## without knowing JARVIS internals. JARVIS (JarvisWingman, group "jarvis_wingman") exposes:
##     is_prism_relay_active() -> bool
##     get_prism_relay_position() -> Vector3   (or falls back to its global_position)
## Iron Man's Crossed Unibeams use this exactly like any future hero ult will.

const RELAY_GROUP: StringName = &"jarvis_wingman"


static func get_active_relay(tree: SceneTree) -> Node3D:
	if tree == null:
		return null
	for n: Node in tree.get_nodes_in_group(RELAY_GROUP):
		if n is Node3D and n.has_method("is_prism_relay_active") and bool(n.call("is_prism_relay_active")):
			return n as Node3D
	return null


static func is_relay_active(tree: SceneTree) -> bool:
	return get_active_relay(tree) != null


static func get_relay_position(tree: SceneTree) -> Vector3:
	var relay: Node3D = get_active_relay(tree)
	if relay == null:
		return Vector3.ZERO
	if relay.has_method("get_prism_relay_position"):
		var p: Variant = relay.call("get_prism_relay_position")
		if p is Vector3:
			return p as Vector3
	return relay.global_position


## GENERIC refraction hook (POST_ZIP_DELTA): ask the active JARVIS relay to refract/amplify any hero ability.
## `ability_tag` examples: &"unibeam" (Crossed Unibeam -> 3x resonance), &"lightning" (360° chain-lightning cage),
## &"portal" (mobile aerial portal-turret). JARVIS (group "jarvis_wingman") implements
##     refract_ability(ability_tag: StringName, origin: Vector3, dir: Vector3, power: float) -> Dictionary
## returning {"accepted": bool, "multiplier": float, "impact_position": Vector3, "kind": StringName}.
## Returns {"accepted": false, ...} when no relay is active or JARVIS does not implement the hook.
static func refract_ability(tree: SceneTree, ability_tag: StringName, origin: Vector3, dir: Vector3, power: float) -> Dictionary:
	var relay: Node3D = get_active_relay(tree)
	if relay == null or not relay.has_method("refract_ability"):
		return {"accepted": false, "multiplier": 1.0, "impact_position": Vector3.ZERO, "kind": &"none"}
	var out: Variant = relay.call("refract_ability", ability_tag, origin, dir, power)
	if out is Dictionary:
		return out as Dictionary
	return {"accepted": false, "multiplier": 1.0, "impact_position": Vector3.ZERO, "kind": &"none"}


## True when the ray (origin, direction) passes within tolerance_m of the active relay's position
## at a distance <= max_distance (and in front of the origin).
static func ray_hits_active_relay(tree: SceneTree, origin: Vector3, direction: Vector3, max_distance: float = 60.0, tolerance_m: float = 3.0) -> Dictionary:
	var relay: Node3D = get_active_relay(tree)
	if relay == null or direction.length_squared() < 0.0001:
		return {"hit": false, "position": Vector3.ZERO, "relay": null}
	var pos: Vector3 = get_relay_position(tree)
	var dir_n: Vector3 = direction.normalized()
	var to_relay: Vector3 = pos - origin
	var along: float = to_relay.dot(dir_n)
	if along < 0.0 or along > max_distance:
		return {"hit": false, "position": Vector3.ZERO, "relay": null}
	var closest: Vector3 = origin + dir_n * along
	var miss: float = closest.distance_to(pos)
	if miss <= tolerance_m:
		return {"hit": true, "position": closest, "relay": relay}
	return {"hit": false, "position": Vector3.ZERO, "relay": relay}
