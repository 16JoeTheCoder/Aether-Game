class_name CreatureAnims
extends RefCounted

## Bakes Universal Animation Library clips onto creatures that share its bone names but not its proportions.
## Works in skeleton space from both rest poses, so a hunched goblin and a tall elf both move correctly.

const BAKE_FPS: float = 20.0
const SOURCES: Array[String] = ["res://assets/packs/anims/ual1_standard.glb", "res://assets/packs/anims/ual2_standard.glb"]
const LOOPS: Array[String] = ["Idle", "Walk", "Sprint", "Jog_Fwd", "Zombie_Walk_Fwd", "Zombie_Idle", "Swim_Idle", "Swim_Fwd", "NinjaJump_Idle", "Spell_Simple_Idle", "Walk_Carry", "Crouch_Idle"]

static var _source_clips: Dictionary = {}
static var _source_skeleton: Skeleton3D
static var _cache: Dictionary = {}


## Adds a player with the requested clips to `model`. Returns null when the model has no compatible skeleton.
static func attach(model: Node3D, species: String, clips: Array[String]) -> AnimationPlayer:
	var skeleton: Skeleton3D = model.find_child("Skeleton3D", true, false) as Skeleton3D
	if skeleton == null or skeleton.find_bone("pelvis") < 0:
		return null
	_load_sources()
	if _source_skeleton == null:
		return null
	var library: AnimationLibrary = AnimationLibrary.new()
	var path: String = str(model.get_path_to(skeleton))
	for clip: String in clips:
		if not _source_clips.has(clip):
			continue
		var key: String = species + "/" + clip
		if not _cache.has(key):
			_cache[key] = _bake(_source_clips[clip] as Animation, skeleton, path, LOOPS.has(clip))
		library.add_animation(clip, _cache[key] as Animation)
	var player: AnimationPlayer = AnimationPlayer.new()
	player.name = "CreaturePlayer"
	model.add_child(player)
	player.add_animation_library("", library)
	player.playback_default_blend_time = 0.18
	return player


static func _load_sources() -> void:
	if not _source_clips.is_empty():
		return
	for path: String in SOURCES:
		if not ResourceLoader.exists(path):
			continue
		var root: Node = (load(path) as PackedScene).instantiate()
		var player: AnimationPlayer = root.find_child("AnimationPlayer", true, false) as AnimationPlayer
		for clip: String in player.get_animation_list():
			_source_clips[clip] = player.get_animation(clip)
		if _source_skeleton == null:
			_source_skeleton = root.find_child("Skeleton3D", true, false) as Skeleton3D
			_source_skeleton.get_parent().remove_child(_source_skeleton)
			_source_skeleton.owner = null
		root.free()


## Frees the detached source skeleton. Main calls this when the game closes.
static func release() -> void:
	if _source_skeleton != null:
		_source_skeleton.free()
		_source_skeleton = null
	_source_clips.clear()
	_cache.clear()


static func _bake(source: Animation, skeleton: Skeleton3D, path: String, loops: bool) -> Animation:
	var frames: Array[Array] = []
	var count: int = maxi(2, int(ceilf(source.length * BAKE_FPS)) + 1)
	for f: int in count:
		var time: float = minf(source.length, f * source.length / (count - 1))
		frames.append([source, time, time])
	return bake(frames, skeleton, path, loops)


## A library clip by name, or null.
static func source_clip(clip: String) -> Animation:
	_load_sources()
	return _source_clips.get(clip) as Animation


## Bone name -> rotation track, and the hip's position track under "".
static func _tracks_of(source: Animation) -> Dictionary:
	if not source.has_meta("bone_tracks"):
		var found: Dictionary = {}
		for t: int in source.get_track_count():
			var bone: String = str(source.track_get_path(t)).get_slice(":", 1)
			if source.track_get_type(t) == Animation.TYPE_ROTATION_3D:
				found[bone] = t
			elif source.track_get_type(t) == Animation.TYPE_POSITION_3D and bone == "pelvis":
				found[""] = t
		source.set_meta("bone_tracks", found)
	return source.get_meta("bone_tracks")


## Every frame is [library clip, time in it, time in the result], so a move can be cut, retimed and joined from
## several clips. `mirror` swaps left and right. `in_place` takes out how far the hips travel over the ground.
static func bake(frames: Array[Array], skeleton: Skeleton3D, path: String, loops: bool, mirror: bool = false, in_place: bool = false) -> Animation:
	_load_sources()
	var out: Animation = Animation.new()
	out.length = frames[-1][2]
	out.loop_mode = Animation.LOOP_LINEAR if loops else Animation.LOOP_NONE
	var count: int = skeleton.get_bone_count()
	var src_bone: PackedInt32Array = PackedInt32Array()
	var out_track: PackedInt32Array = PackedInt32Array()
	var fix: Array[Quaternion] = []
	for b: int in count:
		var bone: String = skeleton.get_bone_name(b)
		var from: String = bone
		if mirror and (bone.ends_with("_l") or bone.ends_with("_r")):
			from = bone.left(-1) + ("r" if bone.ends_with("_l") else "l")
		var s: int = _source_skeleton.find_bone(from)
		src_bone.append(s)
		var rest: Quaternion = skeleton.get_bone_global_rest(b).basis.get_rotation_quaternion()
		var src_rest: Quaternion = _source_skeleton.get_bone_global_rest(s).basis.get_rotation_quaternion() if s >= 0 else Quaternion.IDENTITY
		# Mirrored, the turn away from rest is reflected first and then laid on this side's own rest.
		fix.append(rest if mirror else src_rest.inverse() * rest)
		var t: int = out.add_track(Animation.TYPE_ROTATION_3D)
		out.track_set_path(t, NodePath("%s:%s" % [path, bone]))
		out_track.append(t)
	var hip: Vector3 = skeleton.get_bone_rest(skeleton.find_bone("pelvis")).origin
	var src_hip: Vector3 = _source_skeleton.get_bone_rest(_source_skeleton.find_bone("pelvis")).origin
	var hip_track: int = out.add_track(Animation.TYPE_POSITION_3D)
	out.track_set_path(hip_track, NodePath("%s:pelvis" % path))
	var ratio: float = hip.length() / maxf(0.01, src_hip.length())
	var up: Vector3 = Vector3.ZERO
	up[src_hip.abs().max_axis_index()] = 1.0
	var src_count: int = _source_skeleton.get_bone_count()
	var src_global: Array[Quaternion] = []
	src_global.resize(src_count)
	var global: Array[Quaternion] = []
	global.resize(count)
	for frame: Array in frames:
		var source: Animation = frame[0]
		var time: float = frame[1]
		var tracks: Dictionary = _tracks_of(source)
		for s: int in src_count:
			var track: int = int(tracks.get(_source_skeleton.get_bone_name(s), -1))
			var local: Quaternion = source.rotation_track_interpolate(track, time) if track >= 0 else _source_skeleton.get_bone_rest(s).basis.get_rotation_quaternion()
			var parent: int = _source_skeleton.get_bone_parent(s)
			src_global[s] = src_global[parent] * local if parent >= 0 else local
		for b: int in count:
			var parent: int = skeleton.get_bone_parent(b)
			var above: Quaternion = global[parent] if parent >= 0 else Quaternion.IDENTITY
			var s: int = src_bone[b]
			if s < 0:
				global[b] = above * skeleton.get_bone_rest(b).basis.get_rotation_quaternion()
			elif mirror:
				var turn: Quaternion = src_global[s] * _source_skeleton.get_bone_global_rest(s).basis.get_rotation_quaternion().inverse()
				global[b] = (Quaternion(turn.x, -turn.y, -turn.z, turn.w) * fix[b]).normalized()
			else:
				global[b] = (src_global[s] * fix[b]).normalized()
			out.rotation_track_insert_key(out_track[b], float(frame[2]), (above.inverse() * global[b]).normalized())
		var shift: Vector3 = source.position_track_interpolate(int(tracks[""]), time) - src_hip if tracks.has("") else Vector3.ZERO
		if in_place:
			shift = shift.project(up)
		if mirror:
			shift.x = -shift.x
		out.position_track_insert_key(hip_track, float(frame[2]), hip + shift * ratio)
	return out
