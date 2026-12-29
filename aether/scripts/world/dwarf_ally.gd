class_name DwarfAlly
extends CharacterBody3D

## Allied Dwarf NPC living in the home village and reclaimed outposts (Pass 8).
## Loads its 65-joint model (12 embedded clips) through AssetResolver + Identity.model so scenes stay cached.
## Reacts to stability drops (cower), boss kills (cheer), and nearby damaged StructureControllers (repair).
## Uses distance-LOD ticking (0.25 s near / 0.6 s >80 m; pauses AnimationPlayer >110 m).

const GRAVITY: float = 22.0
const TICK_NEAR_S: float = 0.25
const TICK_FAR_S: float = 0.60
const FAR_DIST_M: float = 80.0
const PAUSE_ANIM_DIST_M: float = 110.0
const PATROL_RADIUS_M: float = 6.5
const PATROL_SPEED: float = 2.4
const REPAIR_RANGE_M: float = 14.0
const REPAIR_HP_PER_S: float = 12.0
const COWER_STABILITY_PCT: float = 40.0
const CHEER_DURATION_S: float = 4.0
const COLLISION_MASK_WORLD: int = 1 | 2

var role_id: String = "dwarf_miner"
var home_pos: Vector3 = Vector3.ZERO

var _visual: Node3D
var _anim: AnimationPlayer
var _current_clip: String = ""
var _tick_left: float = 0.0
var _behavior_dt: float = 0.0
var _stability_pct: float = 100.0
var _cheer_left: float = 0.0
var _raid_active: bool = false
var _patrol_target: Vector3 = Vector3.ZERO
var _patrol_wait: float = 1.5
var _rng: RandomNumberGenerator = RandomNumberGenerator.new()


## Call before or after add_child(). `p_role_id` is one of:
## dwarf_elder, dwarf_miner, dwarf_smith, dwarf_guard, dwarf_farmer, dwarf_matron.
func setup(p_role_id: String, p_home_pos: Vector3) -> void:
	role_id = p_role_id
	home_pos = p_home_pos
	_patrol_target = p_home_pos
	_rng.seed = hash(p_role_id) ^ int(p_home_pos.x * 13.0 + p_home_pos.z * 31.0)
	global_position = p_home_pos


func _ready() -> void:
	add_to_group("dwarves")
	collision_layer = 0
	collision_mask = COLLISION_MASK_WORLD
	if home_pos == Vector3.ZERO:
		home_pos = global_position
		_patrol_target = home_pos
	_build_visual()
	GameEvents.stability_changed.connect(_on_stability_changed)
	GameEvents.boss_collapsed.connect(_on_boss_collapsed)
	_tick_left = _rng.randf_range(0.0, TICK_NEAR_S)


func _build_visual() -> void:
	var model_path: String = AssetResolver.get_path_for_role("dwarves." + role_id, "")
	if model_path.is_empty():
		model_path = "res://assets/models/pairs/e1-dwarves/%s/%s.tscn" % [role_id, role_id]
	_visual = Identity.model(model_path, Vector3(0.7, 1.32, 0.7), Color(0.55, 0.42, 0.3))
	_visual.name = "Model"
	add_child(_visual)
	var anim_node: Node = _visual.find_child("AnimationPlayer", true, false)
	if anim_node is AnimationPlayer:
		_anim = anim_node as AnimationPlayer
		_play_clip(_default_clip())


func set_raid_alert(active: bool) -> void:
	_raid_active = active


func _on_stability_changed(current_pct: float, _tier: int) -> void:
	_stability_pct = current_pct


func _on_boss_collapsed(_world_pos: Vector3, _is_ascended: bool) -> void:
	_cheer_left = CHEER_DURATION_S


func _default_clip() -> String:
	match role_id:
		"dwarf_miner":
			return "mine"
		"dwarf_smith":
			return "repair"
		"dwarf_elder":
			return "talk"
		"dwarf_guard":
			return "idle"
		"dwarf_farmer":
			return "carry"
		"dwarf_matron":
			return "idle"
	return "idle"


func _play_clip(clip_name: String) -> void:
	if _anim == null or clip_name == _current_clip or clip_name.is_empty():
		return
	if _anim.has_animation(clip_name):
		_anim.play(clip_name, 0.2)
		_current_clip = clip_name
	elif _anim.has_animation("idle"):
		_anim.play("idle", 0.2)
		_current_clip = "idle"


func _camera_distance() -> float:
	var cam: Camera3D = get_viewport().get_camera_3d() if get_viewport() != null else null
	if cam == null:
		return 0.0
	return global_position.distance_to(cam.global_position)


func _physics_process(delta: float) -> void:
	if _cheer_left > 0.0:
		_cheer_left = maxf(0.0, _cheer_left - delta)

	_behavior_dt += delta
	_tick_left -= delta
	if _tick_left <= 0.0:
		var dist: float = _camera_distance()
		_tick_left = TICK_FAR_S if dist > FAR_DIST_M else TICK_NEAR_S
		if _anim != null:
			if dist > PAUSE_ANIM_DIST_M:
				if _anim.is_playing():
					_anim.pause()
			elif not _anim.is_playing():
				_anim.play()
		if dist <= PAUSE_ANIM_DIST_M:
			_run_behavior(_behavior_dt)
		_behavior_dt = 0.0

	if not is_on_floor():
		velocity.y -= GRAVITY * delta
	else:
		velocity.y = 0.0
	if velocity.length_squared() > 0.001 or not is_on_floor():
		move_and_slide()


func _run_behavior(dt: float) -> void:
	velocity.x = 0.0
	velocity.z = 0.0

	# 1. Celebrate boss kills
	if _cheer_left > 0.0:
		_play_clip("cheer")
		return

	# 2. Cower when stability is low or during raids (guards stand ready instead)
	if _stability_pct < COWER_STABILITY_PCT or _raid_active:
		if role_id == "dwarf_guard":
			_play_clip("attack" if _raid_active else "idle")
		else:
			_play_clip("cower")
		return

	# 3. Miners and smiths repair nearby damaged StructureControllers (host-authoritative)
	if role_id == "dwarf_smith" or role_id == "dwarf_miner":
		var damaged: Node3D = _find_damaged_structure()
		if damaged != null:
			var to_s: Vector3 = damaged.global_position - global_position
			to_s.y = 0.0
			if to_s.length() > 3.5:
				var dir: Vector3 = to_s.normalized()
				velocity.x = dir.x * PATROL_SPEED
				velocity.z = dir.z * PATROL_SPEED
				rotation.y = atan2(dir.x, dir.z)
				_play_clip("walk")
			else:
				rotation.y = atan2(to_s.x, to_s.z) if to_s.length_squared() > 0.01 else rotation.y
				_play_clip("repair")
				if NetProtocol.is_server_authority() and damaged.has_method("repair"):
					damaged.call("repair", REPAIR_HP_PER_S * dt)
			return
		_play_clip(_default_clip())
		return

	# 4. Guards patrol a short radius around home_pos
	if role_id == "dwarf_guard":
		var to_p: Vector3 = _patrol_target - global_position
		to_p.y = 0.0
		if to_p.length() < 1.0:
			_patrol_wait -= dt
			_play_clip("idle")
			if _patrol_wait <= 0.0:
				_patrol_wait = _rng.randf_range(1.5, 3.5)
				var ang: float = _rng.randf() * TAU
				var rad: float = _rng.randf_range(2.0, PATROL_RADIUS_M)
				_patrol_target = home_pos + Vector3(cos(ang) * rad, 0.0, sin(ang) * rad)
		else:
			var pdir: Vector3 = to_p.normalized()
			velocity.x = pdir.x * (PATROL_SPEED * 0.85)
			velocity.z = pdir.z * (PATROL_SPEED * 0.85)
			rotation.y = atan2(pdir.x, pdir.z)
			_play_clip("walk")
		return

	# 5. Elder alternates idle / talk near the guide board; others use their role loop
	if role_id == "dwarf_elder":
		_patrol_wait -= dt
		if _patrol_wait <= 0.0:
			_patrol_wait = _rng.randf_range(2.5, 5.0)
			_play_clip("talk" if _current_clip != "talk" else "idle")
		return

	_play_clip(_default_clip())


func _find_damaged_structure() -> Node3D:
	if not is_inside_tree():
		return null
	var best: Node3D = null
	var best_d2: float = REPAIR_RANGE_M * REPAIR_RANGE_M
	for node: Node in get_tree().get_nodes_in_group("built_structure"):
		var s: Node3D = node as Node3D
		if s == null or not s.has_method("get_state_index"):
			continue
		if int(s.call("get_state_index")) != 2:
			continue
		var d2: float = global_position.distance_squared_to(s.global_position)
		if d2 < best_d2:
			best_d2 = d2
			best = s
	return best
