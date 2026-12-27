class_name SkeinAnimator
extends HeroRigAnimator

## Skein's attachments: spinnerets on both wrists, the knot on the chest and, from Act 3 or in Reflex Overdrive, four
## jointed loom legs that unfold from the back.

const PARTS: String = "res://assets/models/web_slinger/"
## Hip position, tilt outwards and knee bend of each leg.
const LEGS: Array[Array] = [
	[Vector3(-0.08, 0.1, -0.05), 0.75, 1.35], [Vector3(0.08, 0.1, -0.05), -0.75, 1.35],
	[Vector3(-0.08, -0.04, -0.05), 1.75, 1.0], [Vector3(0.08, -0.04, -0.05), -1.75, 1.0],
]

var _legs: Array[Node3D] = []
var _shins: Array[Node3D] = []
var _open: float = 0.0
var _flurry_until_ms: int = 0
var _sense: bool = false


func _ready() -> void:
	super()
	for side: String in ["l", "r"]:
		get_socket("wrist_" + side).add_child(Identity.model(PARTS + "wrist_spinneret_lod0.glb", Vector3(0.1, 0.1, 0.1), _kit.accent_color))
	get_socket("chest_core").add_child(Identity.model(PARTS + "chest_emblem_lod0.glb", Vector3(0.15, 0.15, 0.03), _kit.accent_color))
	for spec: Array in LEGS:
		var leg: Node3D = Identity.model(PARTS + "loom_leg_lod0.glb", Vector3(0.05, 1.2, 0.05), _kit.accent_color)
		leg.position = spec[0]
		get_socket("back_flaps").add_child(leg)
		var shin: Node3D = leg.find_child("Shin", true, false) as Node3D
		var claw: Node3D = leg.find_child("Claw", true, false) as Node3D
		if shin != null and claw != null:
			claw.reparent(shin)
		_legs.append(leg)
		_shins.append(shin)
	for part: Node in _model.find_children("*", "GeometryInstance3D", true, false):
		(part as GeometryInstance3D).physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_OFF
	for key: String in ["wrist_l", "wrist_r", "chest_core", "back_flaps"]:
		_materials.append_array(SurfaceKit.dress(get_socket(key), SHADER))
	_pose_legs(0.0)


func set_grip(at: Vector3) -> void:
	if _modifier != null:
		_modifier.grip = at


func set_sense(active: bool) -> void:
	_sense = active


## The legs stab in turns for a moment.
func flurry(seconds: float) -> void:
	_flurry_until_ms = Time.get_ticks_msec() + int(seconds * 1000.0)


func _has_jets() -> bool:
	return false


func get_leg_count() -> int:
	return _legs.size() if _open > 0.02 else 0


func update_pose(state: int, velocity: Vector3, yaw: float, on_floor: bool, max_bank: float, delta: float) -> void:
	super(state, velocity, yaw, on_floor, max_bank, delta)
	var wanted: bool = _sense or get_origin_tier() == GameTypes.OriginTier.OMEGA_SUIT
	_open = move_toward(_open, 1.0 if wanted else 0.0, delta * 2.6)
	_pose_legs(Time.get_ticks_msec() * 0.001)


func _pose_legs(t: float) -> void:
	var stabbing: bool = Time.get_ticks_msec() < _flurry_until_ms
	for i: int in _legs.size():
		_legs[i].visible = _open > 0.02
		var sway: float = sin(t * 1.7 + i * 1.9) * 0.07
		var stab: float = maxf(0.0, sin(t * 26.0 + i * 1.6)) if stabbing else 0.0
		var tilt: float = float(LEGS[i][1]) * lerpf(0.15, 1.0, _open) * (1.0 - 0.35 * stab) + sway
		_legs[i].basis = Basis(Vector3.BACK, tilt) * Basis(Vector3.RIGHT, 0.7 * stab) * Basis(Vector3.UP, PI)
		_legs[i].scale = Vector3.ONE * lerpf(0.4, 1.0, _open)
		if _shins[i] != null:
			_shins[i].rotation.x = -lerpf(2.7, float(LEGS[i][2]) * (1.0 - 0.7 * stab), _open) + sway
