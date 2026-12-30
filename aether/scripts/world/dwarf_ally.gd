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
const GUARD_PATROL_MULT: float = 0.72
const REPAIR_RANGE_M: float = 14.0
const REPAIR_HP_PER_S: float = 12.0
const COWER_STABILITY_PCT: float = 40.0
const CHEER_DURATION_S: float = 4.0
const COLLISION_MASK_WORLD: int = 1 | 2
## Ground speed of the dwarf clips themselves; above RUN_FROM_M_S a walk would be a blur, so they trot.
const WALK_STRIDE: float = 1.65
const RUN_STRIDE: float = 2.6
const RUN_FROM_M_S: float = 2.25
## Lift applied to pelvis in LayToIdle sleep pose so dwarves rest on top of the floor instead of sinking in.
const SLEEP_FLOOR_LIFT_M: float = 0.16
## Standing about, borrowed from the animation library and added to the dwarf's own clips.
const IDLES: Array[String] = ["Idle_FoldArms", "Idle_Talking", "Idle_No", "Yes"]
## Its first frame is lying down: held all night.
const SLEEP_CLIP: String = "LayToIdle"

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
var _pace: float = 1.0
var _idle_left: float = 0.0
var _idle_pick: String = "idle"
var _yaw: float = INF

static var _library: Dictionary = {}


## Call before or after add_child(). `p_role_id` is one of:
## dwarf_elder, dwarf_miner, dwarf_smith, dwarf_guard, dwarf_farmer, dwarf_matron.
func setup(p_role_id: String, p_home_pos: Vector3) -> void:
	role_id = p_role_id
	home_pos = p_home_pos
	_patrol_target = p_home_pos
	_rng.seed = hash(p_role_id) ^ int(p_home_pos.x * 13.0 + p_home_pos.z * 31.0)
	if is_inside_tree():
		global_position = p_home_pos
	else:
		position = p_home_pos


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
	# The scene's distance ranges sit on plain Node3Ds and do nothing, so the two far bodies would stand in their
	# T-pose on top of the animated near one.
	for far_body: String in ["LOD1", "LOD2"]:
		var extra: Node3D = _visual.get_node_or_null(far_body) as Node3D
		if extra != null:
			extra.visible = false
	var anim_node: Node = _visual.find_child("AnimationPlayer", true, false)
	if anim_node is AnimationPlayer:
		_anim = anim_node as AnimationPlayer
		# The visual's own random numbers: the patrol's stay as they were.
		var mix: float = fposmod(home_pos.x * 0.73 + home_pos.z * 0.41, 1.0)
		_pace = 0.9 + 0.2 * mix
		_add_idles()
		_play_clip(_default_clip())
		if _anim.current_animation != "":
			_anim.seek(mix * _anim.current_animation_length, false)


static func warmup_library(model: Node3D) -> void:
	if model == null:
		return
	var anim_node: AnimationPlayer = model.find_child("AnimationPlayer", true, false) as AnimationPlayer
	if anim_node == null:
		return
	_ensure_ual_library(anim_node)


static func _ensure_ual_library(anim: AnimationPlayer) -> void:
	if anim == null or anim.has_animation_library("ual"):
		return
	var skeleton: Skeleton3D = anim.get_parent().find_child("Skeleton3D", true, false) as Skeleton3D
	if skeleton == null:
		return
	var key: String = str(anim.get_parent().get_path_to(skeleton))
	if not _library.has(key):
		var library: AnimationLibrary = AnimationLibrary.new()
		var root: Node = anim.get_node(anim.root_node)
		var skel_path: String = str(root.get_path_to(skeleton))
		for clip: String in IDLES + [SLEEP_CLIP]:
			var source: Animation = CreatureAnims.source_clip(clip)
			if source == null:
				continue
			var frames: Array[Array] = []
			var count: int = int(ceilf(source.length * CreatureAnims.BAKE_FPS)) + 1
			for f: int in count:
				var at: float = minf(source.length, f * source.length / (count - 1))
				frames.append([source, at, at])
			var baked: Animation = CreatureAnims.bake(frames, skeleton, skel_path, true)
			if clip == SLEEP_CLIP and baked != null:
				_lift_sleep_pose(baked, skeleton)
			library.add_animation(clip, baked)
		_library[key] = library
	anim.add_animation_library("ual", _library[key] as AnimationLibrary)


static func _lift_sleep_pose(anim: Animation, skeleton: Skeleton3D) -> void:
	var pelvis_idx: int = skeleton.find_bone("pelvis")
	if pelvis_idx < 0:
		return
	var parent_idx: int = skeleton.get_bone_parent(pelvis_idx)
	var parent_inv: Basis = skeleton.get_bone_global_rest(parent_idx).basis.inverse() if parent_idx >= 0 else Basis.IDENTITY
	var lift_local: Vector3 = (parent_inv * Vector3(0.0, SLEEP_FLOOR_LIFT_M, 0.0)) / maxf(0.001, skeleton.motion_scale)
	for t: int in anim.get_track_count():
		if anim.track_get_type(t) == Animation.TYPE_POSITION_3D and String(anim.track_get_path(t)).ends_with(":pelvis"):
			for k: int in anim.track_get_key_count(t):
				anim.track_set_key_value(t, k, (anim.track_get_key_value(t, k) as Vector3) + lift_local)


func _add_idles() -> void:
	_ensure_ual_library(_anim)


## Now and then a dwarf with nothing to do shifts to another way of standing.
func _idle_variant(dt: float) -> String:
	_idle_left -= dt
	if _idle_left <= 0.0:
		_idle_left = 4.0 + fposmod(_idle_left * 7.3 + _pace * 31.0, 4.0)
		var options: Array[String] = ["idle"]
		for clip: String in IDLES:
			if _anim != null and _anim.has_animation("ual/" + clip):
				options.append("ual/" + clip)
		var next: int = (options.find(_idle_pick) + 1 + int(_pace * 97.0) % 2) % options.size()
		_idle_pick = options[next]
	return _idle_pick


func set_raid_alert(active: bool) -> void:
	_raid_active = active
	if active:
		VoicePlayer.dwarf(self, "raid")
		VoicePlayer.any_hero("village")


func _on_stability_changed(current_pct: float, _tier: int) -> void:
	_stability_pct = current_pct


func _on_boss_collapsed(_world_pos: Vector3, _is_ascended: bool) -> void:
	_cheer_left = CHEER_DURATION_S
	VoicePlayer.dwarf(self, "cheer")


func _is_night() -> bool:
	var director: Node = get_tree().get_first_node_in_group("run_director")
	if director == null:
		return false
	var at_hour: float = DayClock.hour(float(director.call("get_elapsed_s")))
	return at_hour >= 21.5 or at_hour < 6.0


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
	if _anim == null or clip_name.is_empty():
		return
	var speed: float = Vector2(velocity.x, velocity.z).length()
	var rate: float = _pace
	if clip_name == "walk" and speed > 0.0:
		if speed > RUN_FROM_M_S:
			clip_name = "run"
			rate = clampf(speed / RUN_STRIDE, 0.6, 1.4)
		else:
			rate = clampf(speed / WALK_STRIDE, 0.6, 1.8)
	_anim.speed_scale = rate
	if clip_name == _current_clip:
		return
	if not _anim.has_animation(clip_name):
		clip_name = "idle"
	if not _anim.has_animation(clip_name):
		return
	var still: bool = clip_name == "idle" or clip_name.begins_with("ual/")
	# Sleep is a held frame: a blend would never finish at speed 0.
	var blend: float = 0.0 if clip_name.ends_with(SLEEP_CLIP) else (0.3 if still else 0.15)
	_anim.play(clip_name, blend)
	_current_clip = clip_name


func _camera_distance() -> float:
	var cam: Camera3D = get_viewport().get_camera_3d() if get_viewport() != null else null
	if cam == null:
		return 0.0
	return global_position.distance_to(cam.global_position)


func _physics_process(delta: float) -> void:
	if _cheer_left > 0.0:
		_cheer_left = maxf(0.0, _cheer_left - delta)

	if _yaw != INF:
		rotation.y = lerp_angle(rotation.y, _yaw, 1.0 - exp(-7.0 * delta))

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

	# Bed at night, at home; the guard keeps watch.
	if role_id != "dwarf_guard" and _is_night():
		var to_bed: Vector3 = home_pos - global_position
		to_bed.y = 0.0
		if to_bed.length() > 1.0:
			var way: Vector3 = to_bed.normalized()
			velocity.x = way.x * PATROL_SPEED * 0.6
			velocity.z = way.z * PATROL_SPEED * 0.6
			_yaw = atan2(way.x, way.z)
			_play_clip("walk")
		else:
			_play_clip("ual/" + SLEEP_CLIP)
			if _anim != null and _current_clip == "ual/" + SLEEP_CLIP:
				_anim.speed_scale = 0.0
				_anim.seek(0.0, true)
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
				_yaw = atan2(dir.x, dir.z)
				_play_clip("walk")
			else:
				_yaw = atan2(to_s.x, to_s.z) if to_s.length_squared() > 0.01 else _yaw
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
			_play_clip(_idle_variant(dt))
			if _patrol_wait <= 0.0:
				_patrol_wait = _rng.randf_range(1.5, 3.5)
				var ang: float = _rng.randf() * TAU
				var rad: float = _rng.randf_range(2.0, PATROL_RADIUS_M)
				_patrol_target = home_pos + Vector3(cos(ang) * rad, 0.0, sin(ang) * rad)
		else:
			var pdir: Vector3 = to_p.normalized()
			velocity.x = pdir.x * (PATROL_SPEED * GUARD_PATROL_MULT)
			velocity.z = pdir.z * (PATROL_SPEED * GUARD_PATROL_MULT)
			_yaw = atan2(pdir.x, pdir.z)
			_play_clip("walk")
		return

	# 5. Those whose work is standing about vary how they stand; the elder mostly talks.
	var work: String = _default_clip()
	if work == "idle" or work == "talk":
		var pick: String = _idle_variant(dt)
		_play_clip("talk" if work == "talk" and pick == "idle" else pick)
		return

	_play_clip(work)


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
