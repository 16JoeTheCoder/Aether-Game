class_name HeroRigAnimator
extends Node3D

## Hero visuals: model, sockets, clips, mark meshes, armor shader, jet trails and the unarmoured stand-in.

const SHADER: String = "res://assets/shaders/hero_armor.gdshader"
const LOOPING: Array[String] = ["idle_grounded", "run_sprint", "mortal_sprint", "hover_idle", "flight_cruise", "flight_boost", "stall_tumble", "keelbeam_brace", "slam_dive", "leap_charge"]
const WAIST: float = 0.95

var _kit: HeroKitResource
var _pivot: Node3D
var _model: Node3D
var _mortal_body: Node3D
var _player: AnimationPlayer
var _mortal_player: AnimationPlayer
var _modifier: HeroFlightModifier
var _sockets: Dictionary = {}
var _marks: Dictionary = {}
var _materials: Array[ShaderMaterial] = []
var _trails: Array[Trail3D] = []
var _visor_trail: Trail3D
var _sparks: GPUParticles3D
var _tier: int = GameTypes.OriginTier.MK1_SCRAP
var _override: String = ""
var _override_until_ms: int = 0
var _bank: float = 0.0
var _last_yaw: float = 0.0


func configure(kit: HeroKitResource) -> void:
	_kit = kit


func _ready() -> void:
	_pivot = Node3D.new()
	_pivot.name = "ModelPivot"
	_pivot.position.y = WAIST
	add_child(_pivot)
	_model = Identity.model(_kit.model_path, Vector3(0.9, 1.8, 0.6), Color(0.1, 0.24, 0.4))
	_model.position.y = -WAIST
	_pivot.add_child(_model)
	_player = _model.find_child("AnimationPlayer", true, false) as AnimationPlayer
	if _player != null:
		_player.playback_default_blend_time = 0.15
		for clip: String in LOOPING:
			if _player.has_animation(clip):
				_player.get_animation(clip).loop_mode = Animation.LOOP_LINEAR
	for key: String in _kit.socket_map.keys():
		_sockets[key] = _model.find_child(String(_kit.socket_map[key]), true, false)
	for tier: String in _kit.mark_submeshes.keys():
		_marks[int(GameTypes.OriginTier[tier])] = _model.find_child(String(_kit.mark_submeshes[tier]), true, false)
	var skeleton: Skeleton3D = _model.find_child("Skeleton3D", true, false) as Skeleton3D
	if skeleton != null:
		_modifier = HeroFlightModifier.new()
		skeleton.add_child(_modifier)
	_bind_shader()
	_build_mortal_body()
	_build_effects()
	set_origin_tier(_tier)
	for body: Node in [_model, _mortal_body]:
		body.physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_OFF


func _bind_shader() -> void:
	_materials = SurfaceKit.dress(_model, SHADER)


## The pilot without the suit: the shared base body with borrowed library clips.
func _build_mortal_body() -> void:
	_mortal_body = Identity.model("res://assets/packs/hero_base/Superhero_Male_FullBody.gltf", Vector3(0.6, 1.7, 0.4), Color(0.3, 0.33, 0.38))
	_mortal_body.position.y = -WAIST
	_mortal_body.visible = false
	_pivot.add_child(_mortal_body)
	_mortal_player = CreatureAnims.attach(_mortal_body, "pilot", ["Idle", "Sprint", "Jump", "Hit_Knockback"])


func _build_effects() -> void:
	for key: String in ["boot_l", "boot_r"]:
		var trail: Trail3D = Fx.trail(Color(_kit.emissive_color, 0.75), 0.16, 0.45)
		trail.emitting = false
		get_socket(key).add_child(trail)
		_trails.append(trail)
	_visor_trail = Fx.trail(Color(1.0, 0.8, 0.5, 0.6), 0.09, 0.6)
	_visor_trail.emitting = false
	get_socket("head_visor").add_child(_visor_trail)
	_sparks = Fx.burst(Color(1.0, 0.7, 0.3), 14, 4.0, 0.5, 0.05)
	_sparks.one_shot = false
	_sparks.explosiveness = 0.3
	get_socket("chest_core").add_child(_sparks)


func get_socket(key: String) -> Node3D:
	var found: Variant = _sockets.get(key)
	return found as Node3D if found is Node3D else _pivot


func has_all_sockets() -> bool:
	return not _sockets.values().has(null)


func get_animation_player() -> AnimationPlayer:
	return _player


func set_origin_tier(tier: int) -> void:
	_tier = tier
	for key: int in _marks.keys():
		if _marks[key] is Node3D:
			(_marks[key] as Node3D).visible = key == tier


func get_origin_tier() -> int:
	return _tier


func apply_palette(preset: int) -> void:
	var colors: Dictionary = Identity.palette(preset) if preset > 0 else {"primary": _kit.primary_color, "accent": _kit.accent_color, "emissive": _kit.emissive_color}
	var own: PackedColorArray = PackedColorArray(_kit.liveries.get(preset, []))
	if own.size() == 3:
		colors = {"primary": own[0], "accent": own[1], "emissive": own[2]}
	for mat: ShaderMaterial in _materials:
		mat.set_shader_parameter("paint_primary", colors["primary"])
		mat.set_shader_parameter("paint_accent", colors["accent"])
		mat.set_shader_parameter("emissive_core", colors["emissive"])


func set_wear(damage: float, splatter: float) -> void:
	for mat: ShaderMaterial in _materials:
		mat.set_shader_parameter("damage_wear", damage)
		mat.set_shader_parameter("blood_splatter", splatter)


func set_glow(boost: float) -> void:
	for mat: ShaderMaterial in _materials:
		mat.set_shader_parameter("glow_boost", boost)


func set_critical(critical: bool) -> void:
	_sparks.emitting = critical


func set_last_stand(active: bool) -> void:
	_visor_trail.emitting = active


func set_mortal(mortal: bool) -> void:
	_model.visible = not mortal
	_mortal_body.visible = mortal


## Plays a clip over the state-driven one for a moment.
func play_once(clip: String, seconds: float) -> void:
	_override = clip
	_override_until_ms = Time.get_ticks_msec() + int(seconds * 1000.0)


func kick(right: bool) -> void:
	if _modifier == null:
		return
	if right:
		_modifier.recoil_r = 1.0
	else:
		_modifier.recoil_l = 1.0


func get_bank() -> float:
	return _bank


## Jet trails under the boots. Heroes who fly some other way return false.
func _has_jets() -> bool:
	return true


## Called every physics frame by the controller with the facing yaw, velocity and movement state.
func update_pose(state: int, velocity: Vector3, yaw: float, on_floor: bool, max_bank: float, delta: float) -> void:
	var flying: bool = state == GameTypes.MovementState.HOVER or state == GameTypes.MovementState.FLIGHT_CRUISE or state == GameTypes.MovementState.FLIGHT_BOOST
	var speed: float = velocity.length()
	var turn: float = angle_difference(_last_yaw, yaw) / maxf(delta, 0.001)
	_last_yaw = yaw
	var bank_target: float = clampf(-turn * 0.35, -1.0, 1.0) * max_bank * clampf(speed / 30.0, 0.0, 1.0) if flying else 0.0
	_bank = lerpf(_bank, bank_target, 1.0 - exp(-7.0 * delta))
	var pitch: float = 0.0
	if flying and speed > 6.0:
		var climb: float = -asin(clampf(velocity.y / speed, -1.0, 1.0))
		pitch = climb * (0.85 if state != GameTypes.MovementState.HOVER else 0.25)
	rotation.y = lerp_angle(rotation.y, yaw, 1.0 - exp(-14.0 * delta))
	_pivot.rotation.x = lerp_angle(_pivot.rotation.x, pitch, 1.0 - exp(-8.0 * delta))
	_pivot.rotation.z = _bank * 0.7
	if _modifier != null:
		_modifier.bank = _bank
		_modifier.lean = clampf(speed / 62.0, 0.0, 1.0) * 0.2 if state == GameTypes.MovementState.HOVER else 0.0
	for trail: Trail3D in _trails:
		trail.emitting = flying and speed > 8.0 and _has_jets()
	if _mortal_body.visible:
		_play_mortal(velocity, on_floor)
	else:
		_play(_clip_for(state, velocity, on_floor))


func _clip_for(state: int, velocity: Vector3, on_floor: bool) -> String:
	if Time.get_ticks_msec() < _override_until_ms:
		return _override
	match state:
		GameTypes.MovementState.HOVER:
			return "hover_idle"
		GameTypes.MovementState.FLIGHT_CRUISE:
			return "flight_cruise" if velocity.length() > 8.0 else "hover_idle"
		GameTypes.MovementState.FLIGHT_BOOST:
			return "flight_boost"
		GameTypes.MovementState.ICING_STALL, GameTypes.MovementState.RAGDOLL, GameTypes.MovementState.DOWNED:
			return "stall_tumble"
		GameTypes.MovementState.AERIAL_EXECUTION:
			return "aerial_exec_grab"
	if not on_floor:
		return "hover_idle"
	return "run_sprint" if Vector2(velocity.x, velocity.z).length() > 1.0 else "idle_grounded"


func _play_mortal(velocity: Vector3, on_floor: bool) -> void:
	if _mortal_player == null:
		return
	var clip: String = "Jump" if not on_floor else ("Sprint" if Vector2(velocity.x, velocity.z).length() > 1.0 else "Idle")
	if _mortal_player.has_animation(clip) and _mortal_player.current_animation != clip:
		_mortal_player.play(clip)


func _play(clip: String) -> void:
	if _player != null and _player.has_animation(clip) and _player.current_animation != clip:
		_player.play(clip)
