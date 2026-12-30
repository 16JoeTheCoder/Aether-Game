class_name Villager
extends CharacterBody3D

## An elf, orc or human of the settlements: a pack body in its own clothes (data/people.json) living by the clock.
## The routine comes from the time of day and a seed, so every machine agrees without messages. Only being knocked down
## is the host's word. Villagers never die.

const PEOPLE_PATH: String = "res://data/people.json"
const GEAR: String = "res://assets/models/villagers/%s_%s_lod0.glb"
const GRAVITY: float = 22.0
## Ground speed the Walk and Sprint clips look right at.
const WALK_STRIDE: float = 1.3
const RUN_STRIDE: float = 3.6
const ONCE: Array[String] = ["Death01", "LayToIdle", "Hit_Chest", "Hit_Head", "Hit_Knockback"]
const FLINCH_S: float = 0.35
const KNOCKBACK_S: float = 0.75

## Set in the role's .tscn, or by setup().
@export var role_id: String = ""

var home_pos: Vector3 = Vector3.ZERO
## Tools and checks set the time of day; the game leaves it to the run clock.
var hour_override: float = -1.0

static var _people: Dictionary = {}
## Body + skeleton path -> clips baked so far, shared by everyone with that body.
static var _libraries: Dictionary = {}

var _role: Dictionary = {}
var _visual: Node3D
var _anim: AnimationPlayer
var _skeleton: Skeleton3D
var _library: AnimationLibrary
var _tool: Array[MeshInstance3D] = []
var _stool: Node3D
var _bed: Node3D
var _seed: int = 0
var _activity: String = ""
var _clip: String = ""
var _target: Vector3 = Vector3.ZERO
var _speed: float = 0.0
var _yaw: float = INF
var _tick_left: float = 0.0
var _down_left: float = 0.0
var _flinch_left: float = 0.0
var _threat_seen: bool = false
var _cheer_left: float = 0.0
var _strike_left: float = 0.0
var _raid_alert: bool = false
var _placed: bool = false
var _far: bool = false


static func people() -> Dictionary:
	if _people.is_empty():
		_people = JSON.parse_string(FileAccess.get_file_as_string(PEOPLE_PATH)) as Dictionary
	return _people


static func ids() -> Array:
	return (people()["roles"] as Dictionary).keys()


func setup(id: String, position_at: Vector3) -> void:
	var changed: bool = id != role_id or _role.is_empty()
	role_id = id
	home_pos = position_at
	global_position = position_at
	_target = position_at
	_placed = false
	if changed and is_inside_tree():
		_build()


func _ready() -> void:
	add_to_group("villagers")
	add_to_group("damageable")
	add_to_group("late_sync")
	collision_layer = 0
	collision_mask = 1 | 2
	GameEvents.boss_collapsed.connect(_on_boss_collapsed)
	if home_pos == Vector3.ZERO:
		home_pos = global_position
		_target = home_pos
	if not role_id.is_empty():
		_build()


func _build() -> void:
	_role = (people()["roles"] as Dictionary).get(role_id, {})
	_seed = hash("%s/%d/%d" % [role_id, roundi(home_pos.x * 4.0), roundi(home_pos.z * 4.0)])
	_tick_left = float(_seed % 100) * 0.002
	for old: Node in get_children():
		old.free()
	_tool.clear()
	_clip = ""
	_anim = null
	var shape: CollisionShape3D = CollisionShape3D.new()
	var capsule: CapsuleShape3D = CapsuleShape3D.new()
	capsule.radius = 0.32
	capsule.height = 1.7
	shape.shape = capsule
	shape.position.y = 0.85
	add_child(shape)
	if NetManager.is_dedicated() or _role.is_empty():
		return
	var body: String = str((people()["bodies"] as Dictionary)[_role["body"]])
	_visual = Identity.model(body, Vector3(0.6, 1.8, 0.4), Color(0.5, 0.45, 0.35))
	_visual.name = "Model"
	add_child(_visual)
	_skeleton = _visual.find_child("Skeleton3D", true, false) as Skeleton3D
	if _skeleton == null:
		return
	_wear("gear")
	_tool = _wear("tool")
	var key: String = "%s/%s" % [_role["body"], _visual.get_path_to(_skeleton)]
	if not _libraries.has(key):
		_libraries[key] = AnimationLibrary.new()
	_library = _libraries[key]
	_anim = AnimationPlayer.new()
	_anim.name = "VillagerPlayer"
	_visual.add_child(_anim)
	_anim.add_animation_library("", _library)
	_stool = _furniture(Vector3(0.42, 0.42, 0.36), Vector3(0.0, 0.21, -0.22), Color(0.36, 0.23, 0.12))
	_bed = _furniture(Vector3(0.95, 0.07, 2.1), Vector3(0.0, 0.035, -0.25), Color(0.5, 0.3, 0.2))
	_play("Idle", 1.0)


## Clothes and tool were fitted to this body's own skeleton by build_villagers.mjs.
func _wear(kind: String) -> Array[MeshInstance3D]:
	var out: Array[MeshInstance3D] = []
	var path: String = GEAR % [role_id, kind]
	if not ResourceLoader.exists(path):
		return out
	var parts: Node3D = Identity.model(path, Vector3.ONE, Color.WHITE)
	for found: Node in parts.find_children("*", "MeshInstance3D", true, false):
		var piece: MeshInstance3D = found as MeshInstance3D
		piece.owner = null
		piece.reparent(_skeleton, false)
		piece.skeleton = NodePath("..")
		out.append(piece)
	parts.free()
	return out


func _furniture(size: Vector3, at: Vector3, colour: Color) -> Node3D:
	var box: MeshInstance3D = Fx.mesh(Fx.box(size), Fx.matte(colour))
	box.position = at
	box.visible = false
	add_child(box)
	return box


func is_targetable() -> bool:
	return _down_left <= 0.0 and _activity != "sleep"


func is_down() -> bool:
	return _down_left > 0.0


## What this villager is doing: the routine's word, or "down", "cheer", "ready", "cower", "flee".
func get_activity() -> String:
	return _activity


## The routine alone, with no raid or fall taken into account.
func planned(at_hour: float) -> String:
	var day: Array = (people()["days"] as Dictionary)[_role["day"]]
	var out: String = str(day[day.size() - 1][1])
	# A few minutes apart, so a village does not move as one.
	var h: float = fposmod(at_hour - float(_seed % 21) * 0.012, 24.0)
	for entry: Array in day:
		if h >= float(entry[0]):
			out = str(entry[1])
	return out


func apply_damage(payload: Dictionary) -> void:
	if not NetProtocol.is_server_authority() or _down_left > 0.0 or float(payload.get("amount", 0.0)) <= 0.0:
		return
	var for_s: float = GameConfig.num("villagers.knockdown_s", 8.0)
	if multiplayer.has_multiplayer_peer():
		_rpc_down.rpc(for_s)
	else:
		_rpc_down(for_s)
	VoicePlayer.dwarf(self, "help")


@rpc("authority", "call_local", "reliable")
func _rpc_down(left: float) -> void:
	_down_left = left
	_flinch_left = minf(KNOCKBACK_S, left)
	_tick_left = 0.0
	_play("Hit_Knockback", 1.0)


func sync_peer(peer: int) -> void:
	if _down_left > 0.0:
		_rpc_down.rpc_id(peer, _down_left)


func get_save() -> Dictionary:
	return {"down": _down_left} if _down_left > 0.0 else {}


func load_save(data: Dictionary) -> void:
	_down_left = float(data.get("down", 0.0))
	_flinch_left = 0.0
	_tick_left = 0.0


func set_raid_alert(active: bool) -> void:
	if active and not _raid_alert:
		_tick_left = 0.0
	_raid_alert = active


func _on_boss_collapsed(_at: Vector3, _ascended: bool) -> void:
	_cheer_left = GameConfig.num("villagers.cheer_s", 6.0)
	_tick_left = 0.0


func _physics_process(delta: float) -> void:
	if _role.is_empty():
		return
	if _down_left > 0.0 and _down_left <= delta:
		VoicePlayer.dwarf(self, "thanks")
	_down_left = maxf(0.0, _down_left - delta)
	_cheer_left = maxf(0.0, _cheer_left - delta)
	_strike_left -= delta
	_tick_left -= delta
	var was_flinching: bool = _flinch_left > 0.0
	_flinch_left = maxf(0.0, _flinch_left - delta)
	if was_flinching and _flinch_left <= 0.0:
		_tick_left = 0.0
	if _tick_left <= 0.0:
		_think()
	var to: Vector3 = _target - global_position
	to.y = 0.0
	var walking: bool = _speed > 0.0 and to.length() > 0.25
	velocity.x = 0.0
	velocity.z = 0.0
	if walking:
		var way: Vector3 = to.normalized()
		velocity.x = way.x * _speed
		velocity.z = way.z * _speed
		_yaw = atan2(way.x, way.z)
	elif _speed > 0.0:
		_speed = 0.0
		_tick_left = 0.0
	if _yaw != INF:
		global_rotation.y = lerp_angle(global_rotation.y, _yaw, 1.0 - exp(-7.0 * delta))
	if _far:
		return
	velocity.y = 0.0 if is_on_floor() else velocity.y - GRAVITY * delta
	if walking or not is_on_floor():
		move_and_slide()
		if global_position.y < home_pos.y - 12.0:
			global_position = home_pos
			velocity = Vector3.ZERO


## A place of this villager's own, the same on every machine.
func _spot(slot: int, near: float, far: float) -> Vector3:
	var h: int = hash("%d/%d" % [_seed, slot])
	var angle: float = float(h % 628) * 0.01
	return home_pos + Vector3(cos(angle), 0.0, sin(angle)) * lerpf(near, far, float((h >> 10) % 100) * 0.01)


func _think() -> void:
	var cam: Camera3D = get_viewport().get_camera_3d()
	var dist: float = global_position.distance_to(cam.global_position) if cam != null else 0.0
	_far = dist > GameConfig.num("villagers.far_m", 60.0)
	_tick_left = GameConfig.num("villagers.tick_far_s", 0.8) if _far else GameConfig.num("villagers.tick_near_s", 0.2)
	if _anim != null:
		_anim.active = dist <= GameConfig.num("villagers.anim_m", 90.0)
	var director: Node = get_tree().get_first_node_in_group("run_director")
	var elapsed: float = float(director.call("get_elapsed_s")) if director != null else 0.0
	var at_hour: float = hour_override if hour_override >= 0.0 else (DayClock.hour(elapsed) if director != null else 10.0)
	var foe: Node3D = EnemyBase.nearest_foe(get_tree(), global_position, GameConfig.num("villagers.threat_radius_m", 14.0))
	var threatened: bool = foe != null or _raid_alert
	if not threatened:
		_threat_seen = false
	elif not _threat_seen:
		_threat_seen = true
		_startle()
	var stands: bool = bool(_role.get("stands", false))
	if _down_left > 0.0:
		_still("down")
		if _flinch_left > 0.0:
			_play("Hit_Knockback", 1.0)
		elif _down_left < GameConfig.num("villagers.get_up_s", 1.5):
			_play("LayToIdle", 1.0)
		else:
			_play("LayToIdle", 0.0)
	elif _flinch_left > 0.0:
		_still("ready" if stands else "cower")
		if stands and foe != null:
			var to_foe: Vector3 = foe.global_position - global_position
			_yaw = atan2(to_foe.x, to_foe.z)
	elif threatened:
		_threatened(foe, stands)
	elif _cheer_left > 0.0:
		_still("cheer")
		_play("Dance" if _seed % 2 == 0 else "Yes", 1.0)
	else:
		_routine(planned(at_hour), elapsed)
	_show_props()


## A sudden threat snaps the villager into a visible flinch before they cower, brace or flee.
func _startle() -> void:
	if _down_left > 0.0:
		return
	_flinch_left = FLINCH_S
	_speed = 0.0
	_play("Hit_Chest", 1.0)


func _threatened(foe: Node3D, stands: bool) -> void:
	var away: Vector3 = foe.global_position - global_position if foe != null else Vector3.ZERO
	if foe != null and NetProtocol.is_server_authority() and _down_left <= 0.0 and _strike_left <= 0.0 \
			and Vector2(away.x, away.z).length() < GameConfig.num("villagers.strike_reach_m", 2.6) and absf(away.y) < 2.5:
		_strike_left = GameConfig.num("villagers.strike_every_s", 5.0) + GameConfig.num("villagers.knockdown_s", 8.0)
		PhysicsImpactBus.apply_impact(self, PhysicsImpactBus.make_payload(0, 5.0, "beast", Vector3.ZERO, global_position + Vector3.UP))
	if stands:
		_still("ready")
		if foe != null:
			_yaw = atan2(away.x, away.z)
		_play("Sword_Idle", 1.0)
	elif Vector2(home_pos.x - global_position.x, home_pos.z - global_position.z).length() > 1.2:
		if _activity != "flee":
			VoicePlayer.dwarf(self, "flee")
		_activity = "flee"
		_go(home_pos, GameConfig.num("villagers.run_m_s", 3.6), "Sprint")
	else:
		_still("cower")
		_play("Crouch_Idle", 1.0)


func _still(activity: String) -> void:
	_activity = activity
	_speed = 0.0


func _routine(plan: String, elapsed: float) -> void:
	var was: String = _activity
	_activity = plan
	var spot: Vector3 = home_pos
	var clip: String = "Idle"
	var on_the_way: String = "Walk"
	var turn: int = int(elapsed / 11.0 + float(_seed % 11))
	match plan:
		"work":
			spot = _spot(1, 1.6, 3.2)
			clip = str(_role["work"])
		"carry":
			spot = _spot(1, 1.6, 3.2) if turn % 2 == 0 else _spot(2, 3.0, 6.0)
			on_the_way = "Walk_Carry"
			clip = "Walk_Carry"
		"eat":
			spot = _spot(3, 0.8, 2.0)
			clip = "Consume"
		"talk":
			spot = _spot(4, 1.0, 2.2)
			clip = "Idle_Talking"
		"sit":
			spot = _spot(5, 1.0, 2.6)
			clip = "Sitting_Idle"
		"wander":
			spot = _spot(10 + turn % 7, 1.5, 6.5)
			clip = "Idle" if bool(_role.get("stands", false)) else "Idle_FoldArms"
		"sleep":
			clip = "LayToIdle"
		"wake":
			clip = "Idle_FoldArms"
	var gap: float = Vector2(spot.x - global_position.x, spot.z - global_position.z).length()
	# Far away or just arrived in the world: already there, so late joiners and returning players agree.
	if not _placed or (_far and gap > 0.3):
		_placed = true
		global_position = Vector3(spot.x, home_pos.y + 0.1, spot.z)
		gap = 0.0
	if gap > 0.4:
		_go(spot, GameConfig.num("villagers.walk_m_s", 1.4), on_the_way)
		return
	_speed = 0.0
	if was != plan:
		var face: Vector3 = home_pos - global_position
		_yaw = atan2(face.x, face.z) if Vector2(face.x, face.z).length() > 0.3 else float(_seed % 628) * 0.01
	# Getting up: once through the rising clip, then stretch.
	if plan == "wake" and (was == "sleep" or (_clip == "LayToIdle" and _anim != null and _anim.is_playing())):
		_play("LayToIdle", 1.0)
		return
	_play(clip, 0.0 if plan == "sleep" else 1.0)


func _go(spot: Vector3, speed: float, clip: String) -> void:
	_target = spot
	_speed = speed
	var gait: String = clip
	var stride: float = RUN_STRIDE if gait == "Sprint" else WALK_STRIDE
	# A collapsed jog is a walk: stay on the walk cycle when the ground speed is below a run stride.
	if gait == "Sprint" and speed < RUN_STRIDE * 0.65:
		gait = "Walk"
		stride = WALK_STRIDE
	_play(gait, clampf(speed / stride, 0.6, 1.6))


## Rate 0 holds the clip's first frame (LayToIdle's is lying asleep).
func _play(clip: String, rate: float) -> void:
	if _anim == null:
		return
	if not _library.has_animation(clip):
		var source: Animation = CreatureAnims.source_clip(clip)
		if source == null:
			return
		var root: Node = _anim.get_node(_anim.root_node)
		var frames: Array[Array] = []
		var count: int = maxi(2, int(ceilf(source.length * CreatureAnims.BAKE_FPS)) + 1)
		for f: int in count:
			var at: float = minf(source.length, f * source.length / (count - 1))
			frames.append([source, at, at])
		_library.add_animation(clip, CreatureAnims.bake(frames, _skeleton, str(root.get_path_to(_skeleton)), not ONCE.has(clip)))
	_anim.speed_scale = rate
	if clip == _clip:
		# Lying down again after getting up with the same clip: back to its first frame.
		if rate == 0.0 and (not _anim.is_playing() or _anim.current_animation_position > 0.0):
			_anim.play(clip, 0.0)
			_anim.seek(0.0, true)
		return
	_clip = clip
	_anim.play(clip, 0.0 if rate == 0.0 else 0.25)
	if rate == 0.0:
		_anim.seek(0.0, true)
	elif _library.get_animation(clip).loop_mode != Animation.LOOP_NONE:
		_anim.seek(float(_seed % 100) * 0.01 * _library.get_animation(clip).length, false)


func _show_props() -> void:
	if _stool == null:
		return
	_stool.visible = _activity == "sit" and _speed == 0.0
	_bed.visible = _activity == "sleep" and _speed == 0.0
	var armed: bool = _activity == "ready" or (_activity == "work" and _speed == 0.0) or (bool(_role.get("stands", false)) and _activity == "wander")
	for piece: MeshInstance3D in _tool:
		piece.visible = armed
