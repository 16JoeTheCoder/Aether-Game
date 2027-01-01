class_name SkeinProbe
extends RefCounted

## Everything Skein's motor asks the world: what to hang from, where to skip to, where the ground is, who is in her
## sights. Only reads; never moves anything. Every anchor is a real surface, a marked point or a living body.

const SOLID: int = 1 | 2
const HOLDS: int = 1 | 2 | 8
const SKIN_M: float = 0.05

var hero: PetrelHero
## The foe a fresh press would fly at. Chosen by the hero a few times a second.
var lock: Node3D
var casts: int = 0

var _ray: PhysicsRayQueryParameters3D = PhysicsRayQueryParameters3D.new()
var _ground_at: Vector3 = Vector3.INF
var _ground_y: float = 0.0


func _init(who: PetrelHero = null) -> void:
	hero = who


static func num(key: String) -> float:
	return GritConfig.skein_num(key)


func _cast(from: Vector3, to: Vector3, mask: int) -> Dictionary:
	casts += 1
	_ray.from = from
	_ray.to = to
	_ray.collision_mask = mask
	if _ray.exclude.is_empty():
		_ray.exclude = [hero.get_rid()]
	return hero.get_world_3d().direct_space_state.intersect_ray(_ray)


func _world() -> WorldGenerator:
	return hero.get_tree().get_first_node_in_group("world_generator") as WorldGenerator


# --- Ground and water ----------------------------------------------------------------------------

## Height of the ground below a point, -INF over nothing.
func ground(at: Vector3) -> float:
	if _ground_at.distance_squared_to(at) < 0.04:
		return _ground_y
	var hit: Dictionary = _cast(at + Vector3.UP * 1.2, at + Vector3.DOWN * 90.0, SOLID)
	_ground_at = at
	_ground_y = (hit["position"] as Vector3).y if not hit.is_empty() else -INF
	return _ground_y


func in_water(at: Vector3) -> bool:
	var world: WorldGenerator = _world()
	return world != null and world.is_in_water(at)


## Dry, walkable ground ahead to be pulled at, or INF.
func pick_skip(at: Vector3, velocity: Vector3, want: SkeinMotor.Intent) -> Vector3:
	var speed: float = SkeinMotor.flat(velocity).length()
	var ahead: Vector3 = SkeinMotor.flat(want.aim).normalized()
	if want.wish.length() > 0.1:
		ahead = (ahead * 0.35 + want.wish.normalized() * 0.65).normalized()
	elif speed > 12.0:
		ahead = (ahead * 0.8 + velocity.normalized() * 0.2).normalized()
	var reach: float = clampf(num("skip_near_m") + speed * 0.45, num("skip_near_m"), num("skip_far_m"))
	for turn: float in [0.0, 0.4, -0.4, 0.85, -0.85]:
		for share: float in [1.0, 0.65]:
			var spot: Vector3 = at + ahead.rotated(Vector3.UP, turn) * reach * share
			var hit: Dictionary = _cast(spot + Vector3.UP * 22.0, spot + Vector3.DOWN * 40.0, SOLID)
			if hit.is_empty() or (hit["normal"] as Vector3).y < 0.4:
				continue
			var p: Vector3 = hit["position"]
			if not in_water(p + Vector3.DOWN * 0.3):
				return p
	return Vector3.INF


# --- Anchors -------------------------------------------------------------------------------------

## Where a hold is now; INF when what it was fixed to is gone.
func where(hold: Dictionary) -> Vector3:
	if hold.has("body"):
		var body: Node3D = hold["body"] as Node3D if is_instance_valid(hold["body"]) else null
		return body.to_global(hold["local"]) if body != null and body.is_inside_tree() else Vector3.INF
	if hold.has("id"):
		var marks: SkeinAnchors = _marks()
		if marks != null and not marks.is_alive(hold["id"]):
			return Vector3.INF
	return hold.get("at", Vector3.INF)


func _marks() -> SkeinAnchors:
	return hero.get_tree().get_first_node_in_group("skein_anchors") as SkeinAnchors


static func _pin(at: Vector3, body: Node3D = null) -> Dictionary:
	return {"at": at, "body": body, "local": body.to_local(at)} if body != null else {"at": at}


## The best thing to swing from: the one under the crosshair if there is one, else the one that carries her on.
## `side` alternates from swing to swing, so she weaves forward and the hands take turns.
func pick_anchor(from: Vector3, velocity: Vector3, want: SkeinMotor.Intent, side: float) -> Dictionary:
	var reach: float = num("anchor_range_m")
	var camera: Vector3 = hero.get_camera_rig().get_camera().global_position
	var aim: Vector3 = want.aim
	var heading: Vector3 = SkeinMotor.flat(aim).normalized()
	if SkeinMotor.flat(velocity).length() > 10.0:
		heading = (heading * 0.65 + SkeinMotor.flat(velocity).normalized() * 0.35).normalized()
	var found: Array[Dictionary] = []
	var aimed: Dictionary = _cast(camera + aim * maxf(0.0, (from - camera).dot(aim)), camera + aim * reach, HOLDS)
	if not aimed.is_empty():
		_offer(found, aimed, from)
	for pitch: float in [0.45, 0.7, 0.95]:
		for turn: float in [0.0, 0.3, -0.3, 0.65, -0.65]:
			var ray: Vector3 = heading.rotated(heading.cross(Vector3.UP), pitch).rotated(Vector3.UP, turn)
			var hit: Dictionary = _cast(from, from + ray * reach, HOLDS)
			if not hit.is_empty():
				_offer(found, hit, from)
	var marks: SkeinAnchors = _marks()
	if marks != null:
		for id: int in marks.near(from, reach):
			var at: Vector3 = marks.get_point(id)
			if at != Vector3.INF and at.y - from.y > num("anchor_min_height_m"):
				found.append({"at": at, "id": id})
	for group: StringName in [&"heroes", &"jarvis_wingman"]:
		for friend: Node3D in Fx.near(hero.get_tree(), group, from, reach):
			if friend != hero and friend.global_position.y - from.y > num("anchor_min_height_m"):
				found.append(_pin(friend.global_position + Vector3.UP, friend))
	var snap: float = cos(deg_to_rad(num("anchor_snap_deg")))
	for hold: Dictionary in found:
		hold["score"] = _score(hold["at"], from, heading, side)
		var sight: float = ((hold["at"] as Vector3) - camera).normalized().dot(aim)
		if sight > snap and hold["score"] > -1.0:
			hold["score"] = 2.0 + sight
	found.sort_custom(func(a: Dictionary, b: Dictionary) -> bool: return a["score"] > b["score"])
	for i: int in mini(6, found.size()):
		if found[i]["score"] < num("anchor_min_score"):
			break
		if _is_clear(found[i], from):
			return found[i]
	return {}


func _offer(into: Array[Dictionary], hit: Dictionary, from: Vector3) -> void:
	var at: Vector3 = (hit["position"] as Vector3) + (hit["normal"] as Vector3) * SKIN_M
	var solid: Node3D = hit["collider"] as Node3D
	if solid == null or solid.is_in_group("enemies") or at.y - from.y < num("anchor_min_height_m"):
		return
	into.append(_pin(at, solid if solid is AnimatableBody3D or solid is CharacterBody3D or solid is RigidBody3D else null))


## 0 to about 1.3; below -1 when it is out of the question.
func _score(at: Vector3, from: Vector3, heading: Vector3, side: float) -> float:
	var to: Vector3 = at - from
	var dist: float = to.length()
	var level: Vector3 = SkeinMotor.flat(to)
	if dist > num("anchor_range_m") or to.y < num("anchor_min_height_m"):
		return -2.0
	var bearing: float = heading.signed_angle_to(level.normalized(), Vector3.UP) if level.length() > 1.0 else 0.0
	if absf(bearing) > deg_to_rad(num("anchor_cone_deg")):
		return -2.0
	var climb: float = rad_to_deg(asin(clampf(to.y / dist, -1.0, 1.0)))
	var score: float = cos(bearing)
	score -= _outside(climb, num("anchor_ideal_low_deg"), num("anchor_ideal_high_deg")) / 45.0
	score -= _outside(dist, num("anchor_ideal_near_m"), num("anchor_ideal_far_m")) / 60.0
	# A positive bearing lies to the left.
	if absf(bearing) > 0.06:
		score += 0.18 if signf(-bearing) == side else -0.05
	return score


static func _outside(value: float, low: float, high: float) -> float:
	return maxf(0.0, maxf(low - value, value - high))


## The line has nothing in its way, and the arc stays off the ground.
func _is_clear(hold: Dictionary, from: Vector3) -> bool:
	var at: Vector3 = where(hold)
	var hit: Dictionary = _cast(from, at, SOLID)
	if not hit.is_empty() and (hit["position"] as Vector3).distance_to(at) > 1.6:
		return false
	var below: float = ground(SkeinMotor.flat(at) + Vector3.UP * from.y)
	return at.y - below > num("line_min_m") + num("anchor_arc_margin_m")


# --- Sights --------------------------------------------------------------------------------------

func sees(at: Vector3) -> bool:
	var hit: Dictionary = _cast(hero.global_position + SkeinMotor.GRIP, at, SOLID)
	return hit.is_empty() or (hit["position"] as Vector3).distance_to(at) < 2.0


func lock_point() -> Vector3:
	return Fx.center(lock) if is_instance_valid(lock) and lock.is_inside_tree() else Vector3.INF


## How far its skin is from its middle.
func lock_radius() -> float:
	if not is_instance_valid(lock):
		return 0.0
	return maxf(0.4, float(lock.get_meta("reach", 0.0)))
