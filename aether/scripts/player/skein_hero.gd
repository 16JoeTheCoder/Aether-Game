class_name SkeinHero
extends PetrelHero

## Skein, the Loom-Line Slinger. No jets: a real pendulum on a line, walls to run up and momentum that is never thrown
## away. Double-tap jump (or hold boost in the air) fires a line; a held boost lets go and re-fires by itself.

const AIR_DELAY_S: float = 0.16
const REFIRE_S: float = 0.22
const LINE_COLOR: Color = Color(0.92, 0.96, 1.0)
const RELEASE_TRICKS: Array[String] = ["trick_frontflip", "trick_twist", "trick_dive"]

var _anchor: Vector3 = Vector3.INF
var _anchor_body: Node3D
var _anchor_local: Vector3 = Vector3.ZERO
var _length: float = 20.0
var _by_boost: bool = false
var _refire: float = 0.0
var _air: float = 0.0
var _side: float = 1.0
var _swing_right: bool = true
var _trick_index: int = 0
var _wall_left: float = 0.0
var _on_wall: bool = false
var _wall_side: int = 0
var _line: MeshInstance3D


func _ready() -> void:
	super()
	_line = Fx.mesh(Fx.tube(0.025, 1.0), Fx.glow(LINE_COLOR, 1.4))
	_line.top_level = true
	_line.visible = false
	_line.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	_line.physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_OFF
	add_child(_line)


func _kit_path() -> String:
	return "res://data/heroes/web_slinger_kit.tres"


func _make_animator() -> HeroRigAnimator:
	return SkeinAnimator.new()


func _make_combat() -> HeroCombat:
	return SkeinCombat.new()


func _suit_hp() -> float:
	return _num("max_hp", 170.0)


func _air_state() -> int:
	return GameTypes.MovementState.GROUNDED


func _num(key: String, fallback: float) -> float:
	return GameConfig.num("hero_skein." + key, fallback)


func is_swinging() -> bool:
	return _anchor != Vector3.INF


func is_on_wall_run() -> bool:
	return _on_wall


func is_swinging_right_hand() -> bool:
	return _swing_right


func get_wall_side() -> int:
	return _wall_side


func get_anchor() -> Vector3:
	if is_instance_valid(_anchor_body) and _anchor_body.is_inside_tree():
		return _anchor_body.to_global(_anchor_local)
	return _anchor


func _physics_process(delta: float) -> void:
	if is_local() and is_swinging():
		var flat_v: Vector3 = Vector3(velocity.x, 0.0, velocity.z)
		if flat_v.length() > 3.0 and _face_aim_left <= 0.0:
			_facing = atan2(flat_v.x, flat_v.z)
	(_animator as SkeinAnimator).set_wall_side(_wall_side if _on_wall else 0)
	super(delta)
	if not is_local():
		return
	_refire -= delta
	_air = 0.0 if is_on_floor() else _air + delta
	if is_on_floor():
		_wall_left = _num("wall_run_s", 3.5)
		_wall_side = 0
	if is_swinging() and (_state != GameTypes.MovementState.FLIGHT_CRUISE or _combat.is_slamming()):
		_drop_line()


func _process(_delta: float) -> void:
	_line.visible = is_swinging() and is_armored()
	(_animator as SkeinAnimator).set_grip(get_anchor() if _line.visible else Vector3.INF, _swing_right)
	if _line.visible:
		var palm: String = "palm_r" if _swing_right else "palm_l"
		Fx.stretch(_line, _animator.get_socket(palm).global_position, get_anchor())


# --- Input ---------------------------------------------------------------------------------------

func _update_throttle() -> void:
	pass


func _handle_jump(_delta: float) -> void:
	var tapped: bool = Input.is_action_just_pressed("jump_ascend")
	if is_swinging():
		if tapped or Input.is_action_just_pressed("descend_crouch") or (_by_boost and not Input.is_action_pressed("jet_boost")):
			release_line()
		elif _by_boost and _past_the_top():
			release_line()
			_refire = REFIRE_S
		return
	if tapped and is_on_floor():
		_double_tapped()
		velocity.y = GameConfig.num("hero_iron_man.jump_velocity", 11.5)
		broadcast_anim("leap_launch", 0.25, false)
	elif tapped and _on_wall:
		_kick_off()
	elif tapped and (_double_tapped() or _air > 0.1):
		start_swing(false)
	elif Input.is_action_pressed("jet_boost") and _air > AIR_DELAY_S and _refire <= 0.0 and not _on_wall and velocity.y < 8.0:
		start_swing(true)


## The useful half of the arc is over: rising, and well ahead of the anchor.
func _past_the_top() -> bool:
	var rope: Vector3 = global_position - get_anchor()
	var flat: Vector3 = velocity * Vector3(1, 0, 1)
	return velocity.y > 2.0 and rope.dot(flat.normalized()) > absf(rope.y) * 1.1


# --- The line ------------------------------------------------------------------------------------

func start_swing(by_boost: bool) -> void:
	_by_boost = by_boost
	var hold: Dictionary = find_anchor()
	var body: Node3D = hold.get("body") as Node3D
	var at: Vector3 = hold["at"]
	_side = -_side
	_swing_right = not _swing_right
	_rpc_line.rpc(at, body.get_path() if body != null else NodePath(), _swing_right)
	_length = clampf((at - _grip()).length() * 0.9, 7.0, 48.0)
	if is_on_floor():
		velocity.y = maxf(velocity.y, 11.0)
	set_state(GameTypes.MovementState.FLIGHT_CRUISE)
	var fwd: Vector3 = (get_aim_direction() * Vector3(1, 0, 1)).normalized()
	var flat_speed: float = Vector2(velocity.x, velocity.z).length()
	if flat_speed < 22.0:
		velocity += fwd * (22.0 - flat_speed)
	VfxManager.sound("harpoon_fire", global_position)


func release_line() -> void:
	var fwd: Vector3 = Vector3(velocity.x, 0.0, velocity.z).normalized()
	velocity = velocity * 1.12 + Vector3.UP * 7.5 + fwd * 3.5
	set_state(GameTypes.MovementState.GROUNDED)
	_drop_line()
	var clip: String = "swing_release"
	if velocity.length() > 20.0 or velocity.y > 7.0:
		clip = RELEASE_TRICKS[_trick_index % RELEASE_TRICKS.size()]
		_trick_index += 1
	broadcast_anim(clip, 0.54, false)


func _drop_line() -> void:
	_rpc_line.rpc(Vector3.INF, NodePath(), _swing_right)


@rpc("any_peer", "call_local", "reliable")
func _rpc_line(at: Vector3, body: NodePath, right_hand: bool = true) -> void:
	_anchor = at
	_swing_right = right_hand
	_anchor_body = get_node_or_null(body) as Node3D if not body.is_empty() else null
	if _anchor_body != null:
		_anchor_local = _anchor_body.to_local(at)


func _grip() -> Vector3:
	return global_position + Vector3.UP * 1.4


## Something real to hang from: pylons, rock, trees, compound, titan hide, flying friend. Smooth high forward arc if open sky.
func find_anchor() -> Dictionary:
	var from: Vector3 = _grip()
	var yaw: Basis = _camera.get_yaw_basis()
	var reach: float = maxf(72.0, _num("line_max_m", 62.0))
	var space: PhysicsDirectSpaceState3D = get_world_3d().direct_space_state
	var best: Dictionary = {}
	var best_score: float = 0.0
	for pitch: float in [0.38, 0.62, 0.88, 1.15]:
		for turn: float in [0.0, 0.25, -0.25, 0.55, -0.55]:
			var ray: Vector3 = yaw * Vector3(0, 0, -1).rotated(Vector3.RIGHT, pitch).rotated(Vector3.UP, turn)
			var hit: Dictionary = space.intersect_ray(PhysicsRayQueryParameters3D.create(from, from + ray * reach, 1 | 2 | 8, [get_rid()]))
			if hit.is_empty() or (hit["collider"] as Node).is_in_group("enemies"):
				continue
			var at: Vector3 = hit["position"]
			var score: float = minf(at.y - from.y, 34.0) - absf(turn) * 7.0
			if at.y - from.y > 5.0 and score > best_score:
				best_score = score
				var solid: Node3D = hit["collider"] as Node3D
				best = {"at": at, "body": solid if solid is AnimatableBody3D or solid is CharacterBody3D else null}
	if not best.is_empty():
		return best
	for group: StringName in [&"heroes", &"jarvis_wingman"]:
		for friend: Node3D in Fx.near(get_tree(), group, from, reach):
			var to: Vector3 = friend.global_position - from
			if friend != self and to.y > 5.0 and to.normalized().dot(-yaw.z) > -0.2:
				return {"at": friend.global_position, "body": friend}
	return {"at": from - yaw.z * 26.0 + yaw.x * _side * 4.5 + Vector3.UP * 28.0, "body": null}


## Pendulum: gravity pulls, the line only ever pulls back. Steering bends the arc, jump releases with momentum.
func _fly(stick: Vector2, lift: float, delta: float) -> void:
	var yaw: Basis = _camera.get_yaw_basis()
	var top: float = _speed(maxf(50.0, _num("swing_speed", 46.0)))
	velocity.y -= GRAVITY * 1.18 * _gravity_mult() * delta
	var push: Vector3 = yaw.x * stick.x * 20.0
	if velocity.length() < top:
		push += yaw * Vector3(0, 0, -1) * (20.0 if stick.y < -0.1 or _by_boost else 9.0)
	velocity += push * delta
	_length = maxf(6.0, _length - (lift * 1.0 + 0.25) * _num("reel_mps", 7.0) * delta)
	var rope: Vector3 = _grip() - get_anchor()
	var out: Vector3 = rope.normalized()
	if rope.length() > _length:
		var before: float = velocity.length()
		var away: float = velocity.dot(out)
		if away > 0.0:
			velocity -= out * away
			# Preserve and amplify swing momentum through the arc.
			velocity = velocity.normalized() * lerpf(velocity.length(), before, 0.85)
		velocity -= out * minf(18.0, rope.length() - _length) * 2.6 * delta * 10.0
	velocity = velocity.limit_length(top * 1.35)
	if global_position.y > get_anchor().y - 1.0:
		release_line()


# --- Walls and momentum --------------------------------------------------------------------------

func _walk(wish: Vector3, can_act: bool, delta: float) -> void:
	_on_wall = can_act and not _mortal and not is_on_floor() and is_on_wall() and _wall_left > 0.0 and wish.dot(-get_wall_normal()) > 0.2
	if _on_wall:
		_run_on_wall(wish, delta)
		return
	var flat: Vector3 = Vector3(velocity.x, 0, velocity.z)
	if is_on_floor() or _mortal or flat.length() < _kit.ground_speed * 1.3:
		super(wish, can_act, delta)
		return
	flat = flat.move_toward(wish * flat.length() if wish.length() > 0.1 else flat * 0.8, 20.0 * delta)
	velocity = Vector3(flat.x, velocity.y - GRAVITY * _gravity_mult() * delta, flat.z)


func _run_on_wall(wish: Vector3, delta: float) -> void:
	_wall_left -= delta
	var normal: Vector3 = get_wall_normal()
	var along: Vector3 = wish - normal * wish.dot(normal)
	var into: float = -wish.dot(normal)
	var speed: float = _num("wall_run_speed", 15.0)
	var wanted: Vector3 = along * speed + Vector3.UP * into * speed * (0.9 if along.length() < 0.6 else 0.35)
	velocity = velocity.move_toward(wanted, 90.0 * delta) - normal * 1.5
	if along.length() > 0.15:
		_facing = atan2(along.x, along.z)
		var right_of_run: Vector3 = along.normalized().cross(Vector3.UP)
		_wall_side = 1 if (-normal).dot(right_of_run) >= 0.0 else -1
	else:
		_facing = atan2(-normal.x, -normal.z)
		_wall_side = 1
	(_animator as SkeinAnimator).set_wall_side(_wall_side)


func _kick_off() -> void:
	velocity = get_wall_normal() * 11.0 + Vector3.UP * 12.0 + get_aim_direction() * 6.0
	_on_wall = false
	_wall_left = maxf(0.0, _wall_left - 0.5)
	broadcast_anim("air_brake_flip", 0.4, false)
	VfxManager.dust(global_position, 1.5)


# --- Reflexes ------------------------------------------------------------------------------------

## In Reflex Overdrive nothing lands: she is already somewhere else.
func apply_damage(payload: Dictionary) -> void:
	if is_local() and (_combat as SkeinCombat).is_sensing():
		if Time.get_ticks_msec() - _last_hit_ms > 350:
			_last_hit_ms = Time.get_ticks_msec()
			_side = -_side
			velocity += _camera.get_yaw_basis().x * _side * 13.0
			broadcast_anim("air_brake_flip", 0.35, false)
			Fx.pulse(get_parent(), global_position + Vector3.UP, 1.8, _kit.emissive_color, 0.25)
		return
	super(payload)
