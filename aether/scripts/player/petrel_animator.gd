class_name PetrelAnimator
extends HeroRigAnimator

## Petrel in the air and under arms: his own flight clips (PetrelPoses), jets that answer to what he does, the arm that
## shoots, the two missile hatches on his shoulders and the ring drive of the Unibooster.

const LIGHT: String = "res://assets/shaders/petrel_light.gdshader"
const PARTS: String = "res://assets/models/petrel/"
const BLUE: Color = Color(0.32, 0.72, 1.0)
const WHITE: Color = Color(0.93, 0.98, 1.0)
const AMBER: Color = Color(1.0, 0.62, 0.26)
const HATCH_OPEN: float = 0.61
const HATCH_HOLD_S: float = 0.4
const HOVER_IDLES: Array[String] = ["petrel_hover_a", "petrel_hover_b", "petrel_hover_c"]
## Blending in and out of a clip, in seconds, and which part of the body it takes.
const MOVES: Dictionary = {
	"petrel_hover_a": {"loop": true, "in": 0.55}, "petrel_hover_b": {"loop": true, "in": 0.55}, "petrel_hover_c": {"loop": true, "in": 0.55},
	"petrel_drift": {"loop": true, "in": 0.3}, "petrel_rise": {"loop": true, "in": 0.3}, "petrel_sink": {"loop": true, "in": 0.35},
	"petrel_cruise": {"loop": true, "in": 0.34}, "petrel_boost": {"loop": true, "in": 0.2}, "petrel_super": {"loop": true, "in": 0.22},
	"petrel_surge": {"in": 0.07, "out": 0.12}, "petrel_brake": {"in": 0.12, "out": 0.25}, "petrel_brake_loop": {"loop": true, "in": 0.09, "out": 0.22},
	"petrel_reverse": {"loop": true, "in": 0.14, "out": 0.22}, "petrel_takeoff": {"in": 0.05, "out": 0.2},
	"petrel_glide": {"loop": true, "in": 0.25}, "petrel_glide_in": {"in": 0.1, "out": 0.15},
	"petrel_pulse_r": {"in": 0.04, "out": 0.18, "body": "upper"}, "petrel_pulse_l": {"in": 0.04, "out": 0.18, "body": "upper"},
	"petrel_salvo": {"in": 0.07, "out": 0.2, "body": "upper"},
	"petrel_nova_air": {"in": 0.07, "out": 0.25, "body": "full"}, "petrel_nova_ground": {"in": 0.07, "out": 0.25, "body": "full"},
	"petrel_ram_in": {"in": 0.08, "out": 0.12, "body": "full"}, "petrel_ram": {"loop": true, "in": 0.14, "out": 0.2, "body": "full"}, "petrel_ram_out": {"in": 0.05, "out": 0.25, "body": "full"},
	"petrel_unibeam_charge": {"in": 0.1, "out": 0.05, "body": "full"}, "petrel_unibeam": {"loop": true, "in": 0.08, "out": 0.3, "body": "full"},
	"petrel_unibeam_charge_ground": {"in": 0.1, "out": 0.05, "body": "auto"}, "petrel_unibeam_ground": {"loop": true, "in": 0.08, "out": 0.3, "body": "auto"},
}

enum Lane { HANG, DRIFT, CRUISE, BOOST }

static var _light: Shader

var _lane: int = Lane.HANG
var _lane_state: int = GameTypes.MovementState.GROUNDED
var _steer: Vector2 = Vector2.ZERO
var _hover_pick: int = 0
var _hover_time: float = 0.0
var _peak: float = 0.0
var _pace_clip: String = ""
var _pace_until_ms: int = 0
var _brake_ready_ms: int = 0
var _brake: float = 0.0
var _reversing: bool = false
var _was_guided: bool = false
var _past: Vector3 = Vector3.ZERO
var _sway: Vector3 = Vector3.ZERO
var _sway_speed: Vector3 = Vector3.ZERO
var _look: Vector3 = Vector3.ZERO
var _still: bool = false

var _boot_jets: Array[Node3D] = []
var _palm_jets: Array[Node3D] = []
var _muzzles: Array[MeshInstance3D] = []
var _pulse_rings: Array[MeshInstance3D] = []
var _jet: float = 0.0
var _jet_kick: float = 0.0
## Until when the left and the right arm lie along the line of fire, and when they last shot.
var _fire_until_ms: Array[int] = [0, 0]
var _shot_ms: Array[int] = [-10000, -10000]

var _hatches: Array[Node3D] = []
var _lids: Array[Node3D] = []
var _hatch: float = 0.0
var _hatch_until_ms: int = 0

var _ring: Node3D
var _ring_halves: Array[Node3D] = []
var _ring_jets: Array[MeshInstance3D] = []
var _lance: Node3D
var _ram: bool = false
var _ram_in: float = 0.0
## The point of hard light ahead of his fists: wanted, and how far out it is.
var _sharp: bool = false
var _sharp_in: float = 0.0


static func light(tint: Color, power: float, edge: float, more: Dictionary = {}) -> ShaderMaterial:
	if _light == null:
		_light = load(LIGHT) as Shader
	var mat: ShaderMaterial = ShaderMaterial.new()
	mat.shader = _light
	mat.set_shader_parameter("tint", tint)
	mat.set_shader_parameter("power", power)
	mat.set_shader_parameter("edge", edge)
	for key: String in more:
		mat.set_shader_parameter(key, more[key])
	return mat


static func glowing(shape: Mesh, mat: Material) -> MeshInstance3D:
	var mi: MeshInstance3D = Fx.mesh(shape, mat)
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	return mi


static func release() -> void:
	_light = null


# --- Clips ---------------------------------------------------------------------------------------

func _author_own(skeleton: Skeleton3D) -> void:
	PetrelPoses.fill(_player, skeleton)
	_moves = _moves.duplicate()
	_moves.merge(MOVES, true)


func _space_count() -> int:
	return 4


func _add_spaces(tree: AnimationNodeBlendTree, into: AnimationNodeTransition, first: int) -> void:
	# Drifting: x to his left, y ahead. Flying: x into a left turn, y into a climb.
	var spaces: Dictionary = {
		"petrel_drift": {"_l": Vector2.RIGHT, "_r": Vector2.LEFT, "_f": Vector2.DOWN, "_b": Vector2.UP},
		"petrel_cruise": {"_l": Vector2.RIGHT, "_r": Vector2.LEFT, "_up": Vector2.DOWN, "_down": Vector2.UP},
		"petrel_boost": {"_l": Vector2.RIGHT, "_r": Vector2.LEFT, "_up": Vector2.DOWN, "_down": Vector2.UP},
		"petrel_super": {"_l": Vector2.RIGHT, "_r": Vector2.LEFT, "_up": Vector2.DOWN, "_down": Vector2.UP},
	}
	var input: int = first
	for clip: String in spaces:
		var space: AnimationNodeBlendSpace2D = AnimationNodeBlendSpace2D.new()
		space.sync = true
		_add_point(space, clip, Vector2.ZERO)
		for side: String in spaces[clip]:
			_add_point(space, clip + side, spaces[clip][side])
		tree.add_node(StringName(clip), space, Vector2(-520, 120 * input))
		into.set_input_name(input, "s_" + clip)
		tree.connect_node(&"base_trans", input, StringName(clip))
		_clip_slots[clip] = StringName("s_" + clip)
		input += 1


func _add_point(space: AnimationNodeBlendSpace2D, clip: String, at: Vector2) -> void:
	var node: AnimationNodeAnimation = AnimationNodeAnimation.new()
	node.animation = StringName(clip)
	space.add_blend_point(node, at, -1, StringName(clip))


func set_look(way: Vector3) -> void:
	_look = way


func trigger_takeoff() -> void:
	_takeoff_count += 1
	_pace("petrel_takeoff")
	_jet_kick = 1.0


func play_once(clip: String, seconds: float, force_full_body: bool = false) -> void:
	super.play_once("petrel_takeoff" if clip == "takeoff_b" else clip, seconds, force_full_body)


## A change of pace: shown once over whatever flight is doing, and dropped as soon as he leaves the air.
func _pace(clip: String) -> void:
	if not _has_clip(clip):
		return
	_pace_clip = clip
	_pace_until_ms = Time.get_ticks_msec() + int(maxf(0.05, _player.get_animation(clip).length - _blend(clip, "out", 0.1)) * 1000.0)


func update_pose(state: int, velocity: Vector3, yaw: float, on_floor: bool, max_bank: float, delta: float) -> void:
	var flying: bool = PetrelHero.AIR_STATES.has(state)
	_read_flight(state, velocity, yaw, flying, delta)
	super.update_pose(state, velocity, yaw, on_floor, max_bank, delta)
	if _modifier != null:
		var now: int = Time.get_ticks_msec()
		_modifier.point_left = now < _fire_until_ms[0]
		_modifier.point_right = now < _fire_until_ms[1]
		if _modifier.point_left or _modifier.point_right:
			_modifier.point_way = _aim_dir
		_modifier.drag = _sway if (flying or _guided_fall) and not _ring_on() else Vector3.ZERO
		_modifier.look_way = _aim_dir if _modifier.point_left or _modifier.point_right else _look
		var watch: float = 0.0
		if (flying or _guided_fall) and not _sharp:
			watch = 0.85 if _modifier.point_left or _modifier.point_right else (0.6 if _lane != Lane.BOOST else 0.4)
		_modifier.look_weight = move_toward(_modifier.look_weight, watch, delta * 5.0)
	_burn(flying, on_floor, delta)
	_move_hatches(delta)
	_move_ring(delta)


## What kind of flying this is, from the motion alone: every machine sees the same without being told.
func _read_flight(state: int, velocity: Vector3, yaw: float, flying: bool, delta: float) -> void:
	var step: float = maxf(delta, 0.001)
	var speed: float = velocity.length()
	var ahead: Vector3 = Vector3(sin(yaw), 0.0, cos(yaw))
	var left: Vector3 = Vector3(cos(yaw), 0.0, -sin(yaw))
	var accel: Vector3 = ((velocity - _past) / step).limit_length(90.0)
	_past = velocity
	# The loose ends follow on a soft spring, so a stop swings them through once.
	_sway_speed += ((-accel / 130.0).limit_length(0.6) - _sway) * 110.0 * step - _sway_speed * 12.0 * step
	_sway = (_sway + _sway_speed * step).limit_length(0.8)
	_peak = maxf(speed, _peak - 50.0 * step)
	if not flying:
		_lane = Lane.HANG
		_brake = 0.0
		_reversing = false
		if _guided_fall and not _was_guided:
			_pace("petrel_glide_in")
		elif not _guided_fall and _pace_clip != "petrel_takeoff":
			_pace_until_ms = 0
		_was_guided = _guided_fall
		_lane_state = state
		return
	if state == GameTypes.MovementState.FLIGHT_BOOST and _lane_state != state and _ram:
		_jet_kick = 1.0
	elif state == GameTypes.MovementState.FLIGHT_BOOST and _lane_state != state:
		_pace("petrel_surge")
		_jet_kick = 1.0
	_was_guided = false
	_lane_state = state
	var turn: float = angle_difference(_last_yaw, yaw) / step
	var course: float = velocity.dot(ahead) / maxf(speed, 0.1)
	var climb: float = velocity.y / maxf(speed, 0.1)
	var goal: Vector2 = Vector2.ZERO
	if state == GameTypes.MovementState.FLIGHT_BOOST:
		_lane = Lane.BOOST
	elif speed > (7.0 if _lane == Lane.CRUISE else 9.5) and course > (0.35 if _lane == Lane.CRUISE else 0.5):
		_lane = Lane.CRUISE
	elif speed > (1.6 if _lane == Lane.DRIFT else 2.6):
		_lane = Lane.DRIFT
	else:
		_lane = Lane.HANG
	if _lane == Lane.DRIFT or _lane == Lane.HANG:
		goal = Vector2(velocity.dot(left), velocity.dot(ahead)) / 11.0
	else:
		goal = Vector2(turn / 1.7 + velocity.dot(left) / maxf(speed, 1.0) * 0.9, climb * 1.3)
	_steer = _steer.lerp(goal.limit_length(1.0), 1.0 - exp(-7.0 * step))
	if _tree != null:
		_tree.set(&"parameters/petrel_drift/blend_position", _steer)
		_tree.set(&"parameters/petrel_cruise/blend_position", _steer)
		_tree.set(&"parameters/petrel_boost/blend_position", _steer)
		_tree.set(&"parameters/petrel_super/blend_position", _steer)
	# Braking begins as soon as forward momentum is being shed while still fast (W released, S pressed, boost ended).
	var fwd_speed: float = velocity.dot(ahead)
	var decel: float = -accel.dot(ahead) if fwd_speed > 1.2 else 0.0
	var threshold: float = GritConfig.petrel_num("petrel_brake_decel_threshold", 25.0)
	var braking: bool = false
	if fwd_speed > 1.5 and decel > threshold:
		braking = true
	elif fwd_speed < -1.2 and speed > 2.0:
		braking = false
	else:
		braking = false
	_reversing = fwd_speed < -1.2 and speed > 2.0
	var blend: float = maxf(0.04, GritConfig.petrel_num("petrel_brake_blend_s", 0.1))
	_brake = move_toward(_brake, 1.0 if braking else 0.0, delta / blend)
	if _brake > 0.05 and not _reversing:
		_jet_kick = maxf(_jet_kick, 0.65 * _brake)
	_hover_time += delta
	if _hover_time > _player.get_animation(HOVER_IDLES[_hover_pick]).length:
		_hover_time = 0.0
		_hover_pick = (_hover_pick + 1) % HOVER_IDLES.size()


func _flight_clip_for(_state: int, velocity: Vector3) -> String:
	if _reversing and velocity.length() > 1.6:
		return "petrel_reverse"
	if _brake > 0.2:
		return "petrel_brake_loop"
	match _lane:
		Lane.BOOST:
			return "petrel_super" if _ram else "petrel_boost"
		Lane.CRUISE:
			return "petrel_cruise"
		Lane.DRIFT:
			if absf(velocity.y) > 0.75 * velocity.length():
				return "petrel_rise" if velocity.y > 0.0 else "petrel_sink"
			return "petrel_drift"
	return HOVER_IDLES[_hover_pick]


func _glide_clip() -> String:
	return "petrel_glide"


func _clip_for(state: int, velocity: Vector3, on_floor: bool) -> String:
	var now: int = Time.get_ticks_msec()
	if now < _pace_until_ms and (now >= _override_until_ms or _override.is_empty()) and (PetrelHero.AIR_STATES.has(state) or (not on_floor and _guided_fall)):
		return _pace_clip
	return super._clip_for(state, velocity, on_floor)


func _flight_pitch_scale(_state: int) -> float:
	if _ram:
		return 1.0
	return 0.8 if _lane == Lane.CRUISE or _lane == Lane.BOOST else 0.08


# --- Jets and the shooting arm -------------------------------------------------------------------

func _build_effects() -> void:
	super._build_effects()
	for trail: Trail3D in _trails:
		trail.color = Color(BLUE, 0.3)
		trail.width = 0.1
	for side: String in ["l", "r"]:
		var boot: Node3D = _jet_of("Thruster_boot_" + side, 0.088, 0.8)
		_mount_boot_jet(boot, side)
		_boot_jets.append(boot)
	for side: String in ["l", "r"]:
		var socket: Node3D = get_socket("palm_" + side)
		var palm: Node3D = _jet_of("Thruster_palm_" + side, 0.046, 0.4)
		palm.position = Vector3(0.0, -0.03, 0.0)
		socket.add_child(palm)
		_palm_jets.append(palm)
		var muzzle: MeshInstance3D = glowing(Fx.ball(0.5), light(BLUE, 5.0, 1.6))
		muzzle.name = "Muzzle_" + side
		muzzle.visible = false
		socket.add_child(muzzle)
		_muzzles.append(muzzle)
		var ring_mesh: TorusMesh = TorusMesh.new()
		ring_mesh.inner_radius = 0.032
		ring_mesh.outer_radius = 0.05
		ring_mesh.rings = 24
		ring_mesh.ring_segments = 5
		var ring: MeshInstance3D = glowing(ring_mesh, light(WHITE, 4.2, 0.8))
		ring.name = "PulseRing_" + side
		ring.rotation = Vector3(PI * 0.5, 0.0, 0.0)
		ring.visible = false
		socket.add_child(ring)
		_pulse_rings.append(ring)
	_build_hatches()
	_build_ring()


## A flame inside a flame, both running out along -Y.
func _jet_of(named: String, radius: float, length: float) -> Node3D:
	var holder: Node3D = Node3D.new()
	holder.name = named
	for layer: Array in [[1.0, 1.0, BLUE, 2.6, 1.3], [0.5, 0.62, WHITE, 4.0, 0.8]]:
		var cone: CylinderMesh = CylinderMesh.new()
		cone.top_radius = radius * float(layer[0])
		cone.bottom_radius = radius * 0.16
		cone.height = 1.0
		cone.radial_segments = 14
		cone.rings = 1
		cone.cap_top = false
		cone.cap_bottom = false
		var flame: MeshInstance3D = glowing(cone, light(layer[2], layer[3], layer[4], {"fade_low": 1.0, "streak": 0.6, "flow": 9.0, "rod": true}))
		flame.scale.y = length * float(layer[1])
		flame.position.y = -0.5 * flame.scale.y
		holder.add_child(flame)
	holder.visible = false
	return holder


## The jet burns on along the shin. Hung on the foot it followed the sole, which faces the sky once he flies with
## pointed toes.
func _mount_boot_jet(jet: Node3D, side: String) -> void:
	var skeleton: Skeleton3D = _model.find_child("Skeleton3D", true, false) as Skeleton3D
	var calf: int = skeleton.find_bone("calf_" + side) if skeleton != null else -1
	var foot: int = skeleton.find_bone("foot_" + side) if skeleton != null else -1
	if calf < 0 or foot < 0:
		jet.position = Vector3(0.0, -0.06, 0.0)
		get_socket("boot_" + side).add_child(jet)
		return
	var ankle: Vector3 = (skeleton.get_bone_global_rest(calf).affine_inverse() * skeleton.get_bone_global_rest(foot)).origin
	var along: Vector3 = ankle.normalized()
	_hang("BootJet_" + side, "calf_" + side, skeleton).add_child(jet)
	jet.transform = Transform3D(Basis(Quaternion(Vector3.DOWN, along)), ankle + along * 0.1)


func _hang(named: String, bone: String, skeleton: Skeleton3D) -> BoneAttachment3D:
	var mount: BoneAttachment3D = BoneAttachment3D.new()
	mount.name = named
	mount.bone_name = bone
	skeleton.add_child(mount)
	return mount


func get_thruster_nodes() -> Dictionary:
	return {"boots": _boot_jets.size(), "palms": _palm_jets.size(), "back_ports": find_children("BackPortThruster*", "", true, false).size()}


## One shot out of one palm: the arm snaps onto the line of fire, throws light and is knocked back.
func pulse(right: bool, way: Vector3) -> void:
	var now: int = Time.get_ticks_msec()
	var hand: int = 1 if right else 0
	set_aim_target(way, 0.34, 1 if right else -1)
	_fire_until_ms[hand] = now + 300
	_shot_ms[hand] = now
	play_upper("petrel_pulse_r" if right else "petrel_pulse_l", 0.44)
	if _modifier != null:
		_modifier.point_way = _aim_dir
		_modifier.snap_point(right)
	kick(right)


func is_pointing(right: bool) -> bool:
	return Time.get_ticks_msec() < _fire_until_ms[1 if right else 0]


## All jets flare for a moment.
func flare(strength: float = 1.0) -> void:
	_jet_kick = maxf(_jet_kick, strength)


func _burn(flying: bool, on_floor: bool, delta: float) -> void:
	var now: int = Time.get_ticks_msec()
	var goal: float = 0.0
	if flying:
		goal = [0.72, 0.85, 1.15, 1.75][_lane]
	elif _guided_fall and not on_floor:
		goal = 0.42
	_jet_kick = move_toward(_jet_kick, 0.0, delta * 2.6)
	_jet = lerpf(_jet, goal, 1.0 - exp(-10.0 * delta))
	var lit: bool = _jet > 0.06 and goal > 0.0 and not _mortal_body.visible and not _ram
	var reach: float = (_jet + 0.9 * _jet_kick) * (0.92 + 0.16 * sin(now * 0.061) * sin(now * 0.023))
	for jet: Node3D in _boot_jets:
		jet.visible = lit
		if lit:
			jet.scale = Vector3(1.0 + 0.25 * _jet_kick, maxf(0.05, reach), 1.0 + 0.25 * _jet_kick)
	for i: int in _palm_jets.size():
		# The palm that shoots is no jet.
		_palm_jets[i].visible = lit and now >= _fire_until_ms[i]
		if _palm_jets[i].visible:
			_palm_jets[i].scale = Vector3(1.0, maxf(0.05, reach * 0.8), 1.0)
		var since: float = (now - _shot_ms[i]) / 1000.0
		_muzzles[i].visible = since < 0.13
		if _muzzles[i].visible:
			_muzzles[i].scale = Vector3.ONE * lerpf(0.62, 0.14, since / 0.13)
		if i < _pulse_rings.size():
			var ring: MeshInstance3D = _pulse_rings[i]
			ring.visible = since < 0.17
			if ring.visible:
				ring.scale = Vector3.ONE * lerpf(0.35, 1.35, since / 0.17)


# --- Shoulder hatches ----------------------------------------------------------------------------

func _build_hatches() -> void:
	var skeleton: Skeleton3D = _model.find_child("Skeleton3D", true, false) as Skeleton3D
	if skeleton == null or skeleton.find_bone("spine_03") < 0 or not ResourceLoader.exists(PARTS + "petrel_hatch_lod0.glb"):
		return
	var rest: Transform3D = skeleton.get_bone_global_rest(skeleton.find_bone("spine_03"))
	var mount: BoneAttachment3D = _hang("ShoulderHatches", "spine_03", skeleton)
	for side: float in [1.0, -1.0]:
		var hatch: Node3D = Identity.model(PARTS + "petrel_hatch_lod0.glb", Vector3(0.12, 0.02, 0.15), BLUE)
		hatch.name = "Hatch_l" if side > 0.0 else "Hatch_r"
		_paint(hatch)
		mount.add_child(hatch)
		# On the slope behind the collar, looking up and back.
		hatch.transform = rest.affine_inverse() * Transform3D(Basis.from_euler(Vector3(deg_to_rad(-52.0), 0.0, deg_to_rad(-9.0 * side))), Vector3(0.118 * side, 1.497, -0.142))
		_hatches.append(hatch)
		_lids.append(hatch.find_child("Lid", true, false) as Node3D)


func _paint(part: Node3D) -> void:
	for mat: ShaderMaterial in SurfaceKit.dress(part, SHADER):
		mat.set_shader_parameter("paint_primary", _kit.primary_color)
		mat.set_shader_parameter("paint_accent", _kit.accent_color)
		mat.set_shader_parameter("emissive_core", _kit.emissive_color)
		_materials.append(mat)


func open_hatches(seconds: float = HATCH_HOLD_S) -> void:
	_hatch_until_ms = maxi(_hatch_until_ms, Time.get_ticks_msec() + int(seconds * 1000.0))


func get_hatches() -> Array[Node3D]:
	return _hatches


func hatch_openness() -> float:
	return _hatch


## Where the next missile leaves, and which way the tube looks.
func hatch_port(left: bool) -> Transform3D:
	if _hatches.size() < 2:
		return get_socket("shoulder_l" if left else "shoulder_r").global_transform
	return _hatches[0 if left else 1].global_transform.orthonormalized()


func _move_hatches(delta: float) -> void:
	var wanted: float = 1.0 if Time.get_ticks_msec() < _hatch_until_ms else 0.0
	if _hatch == wanted:
		return
	_hatch = move_toward(_hatch, wanted, delta * (14.0 if wanted > 0.0 else 6.0))
	for lid: Node3D in _lids:
		if lid != null:
			lid.rotation.x = HATCH_OPEN * ease(_hatch, 0.5)


# --- Unibooster ----------------------------------------------------------------------------------

func _build_ring() -> void:
	var skeleton: Skeleton3D = _model.find_child("Skeleton3D", true, false) as Skeleton3D
	if skeleton == null or skeleton.find_bone("pelvis") < 0:
		return
	var mount: BoneAttachment3D = _hang("UniboosterMount", "pelvis", skeleton)
	_ring = Identity.model(PARTS + "petrel_unibooster_lod0.glb", Vector3(0.6, 0.2, 0.6), BLUE)
	_ring.name = "Unibooster"
	_paint(_ring)
	mount.add_child(_ring)
	_ring.transform = skeleton.get_bone_global_rest(skeleton.find_bone("pelvis")).affine_inverse() * Transform3D(Basis.IDENTITY, Vector3(0.0, 0.53, 0.0))
	for half: String in ["HalfL", "HalfR"]:
		_ring_halves.append(_ring.find_child(half, true, false) as Node3D)
	var wide: CylinderMesh = CylinderMesh.new()
	wide.top_radius = 0.5
	wide.bottom_radius = 0.16
	wide.height = 1.0
	wide.radial_segments = 24
	wide.cap_top = false
	wide.cap_bottom = false
	for layer: Array in [[0.62, 2.9, BLUE, 2.0, 1.2], [0.34, 1.9, WHITE, 3.0, 0.8]]:
		var flame: MeshInstance3D = glowing(wide, light(layer[2], layer[3], layer[4], {"fade_low": 1.0, "streak": 0.85, "flow": 14.0, "rod": true}))
		flame.scale = Vector3(layer[0], layer[1], layer[0])
		flame.position.y = -0.5 * float(layer[1]) - 0.05
		_ring.add_child(flame)
		_ring_jets.append(flame)
	_ring.visible = false
	# Hard light ahead of his fists: a lance with a collar of two rings.
	_lance = Node3D.new()
	_lance.name = "HardLightLance"
	var point: CylinderMesh = CylinderMesh.new()
	point.top_radius = 0.0
	point.bottom_radius = 0.5
	point.height = 1.0
	point.radial_segments = 8
	point.rings = 1
	point.cap_bottom = false
	var shell: MeshInstance3D = glowing(point, light(BLUE, 1.9, -1.4, {"cells": 3.0, "streak": 0.35, "flow": -7.0}))
	shell.scale = Vector3(1.15, 1.9, 1.15)
	_lance.add_child(shell)
	var heart: MeshInstance3D = glowing(point, light(WHITE, 2.2, 1.0, {"fade_low": 0.9, "streak": 0.5, "flow": -9.0, "rod": true}))
	heart.scale = Vector3(0.34, 1.7, 0.34)
	_lance.add_child(heart)
	for at: Array in [[-0.95, 0.62], [-0.55, 0.47]]:
		var collar: MeshInstance3D = glowing(Fx.ring(float(at[1]), 0.022), light(AMBER, 2.4, 0.6))
		collar.position.y = float(at[0])
		_lance.add_child(collar)
	_lance.visible = false
	_pivot.add_child(_lance)


## Closes the ring round his legs, or opens it.
func set_ram(active: bool) -> void:
	_ram = active
	if active:
		_ram_in = 0.0
		if _ring != null:
			_ring.visible = true


## The point only comes out for a titan, right before he strikes, and stays a moment after.
func set_lance(active: bool) -> void:
	_sharp = active


func is_lance_out() -> bool:
	return _sharp_in > 0.05


func _ring_on() -> bool:
	return _ram


func is_ramming() -> bool:
	return _ram


func get_ring() -> Node3D:
	return _ring


func _move_ring(delta: float) -> void:
	if _ring == null or (not _ram and not _ring.visible):
		return
	_ram_in = move_toward(_ram_in, 1.0 if _ram else 0.0, delta * (5.0 if _ram else 7.0))
	var shut: float = ease(_ram_in, 0.35)
	for i: int in _ring_halves.size():
		if _ring_halves[i] != null:
			var side: float = 1.0 if i == 0 else -1.0
			_ring_halves[i].position = Vector3(side * 0.34 * (1.0 - shut), 0.16 * (1.0 - shut), 0.0)
			_ring_halves[i].scale = Vector3.ONE * lerpf(0.35, 1.0, shut)
	var now: int = Time.get_ticks_msec()
	var roar: float = smoothstep(0.55, 1.0, _ram_in) * (0.92 + 0.12 * sin(now * 0.07))
	for i: int in _ring_jets.size():
		_ring_jets[i].visible = roar > 0.02
		if roar > 0.02:
			var long: float = (2.1 if i == 0 else 1.4) * roar
			_ring_jets[i].scale.y = long
			_ring_jets[i].position.y = -0.5 * long - 0.05
	_sharp_in = move_toward(_sharp_in, 1.0 if _sharp else 0.0, delta * (8.0 if _sharp else 2.6))
	_lance.visible = _sharp_in > 0.02 and not _mortal_body.visible
	if _lance.visible:
		var out: float = ease(_sharp_in, 0.4)
		# The pivot turns with his course; +Z is ahead of him.
		_lance.transform = Transform3D(Basis(Vector3.RIGHT, PI * 0.5) * Basis(Vector3.UP, now * 0.004) * Basis.from_scale(Vector3(out, out, out)), Vector3(0.0, 0.1, 1.15))
	if not _ram and _ram_in <= 0.0 and _sharp_in <= 0.0:
		_ring.visible = false
		_lance.visible = false
