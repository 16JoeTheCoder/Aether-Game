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
	var out: Animation = Animation.new()
	out.length = source.length
	out.loop_mode = Animation.LOOP_LINEAR if loops else Animation.LOOP_NONE
	var count: int = skeleton.get_bone_count()
	var src_bone: PackedInt32Array = PackedInt32Array()
	var rot_track: PackedInt32Array = PackedInt32Array()
	var out_track: PackedInt32Array = PackedInt32Array()
	var fix: Array[Quaternion] = []
	var src_tracks: Dictionary = {}
	var pelvis_track: int = -1
	for t: int in source.get_track_count():
		var bone: String = str(source.track_get_path(t)).get_slice(":", 1)
		if source.track_get_type(t) == Animation.TYPE_ROTATION_3D:
			src_tracks[bone] = t
		elif source.track_get_type(t) == Animation.TYPE_POSITION_3D and bone == "pelvis":
			pelvis_track = t
	for b: int in count:
		var bone: String = skeleton.get_bone_name(b)
		var s: int = _source_skeleton.find_bone(bone)
		src_bone.append(s)
		rot_track.append(int(src_tracks.get(bone, -1)))
		var rest: Quaternion = skeleton.get_bone_global_rest(b).basis.get_rotation_quaternion()
		fix.append(_source_skeleton.get_bone_global_rest(s).basis.get_rotation_quaternion().inverse() * rest if s >= 0 else Quaternion.IDENTITY)
		var t: int = out.add_track(Animation.TYPE_ROTATION_3D)
		out.track_set_path(t, NodePath("%s:%s" % [path, bone]))
		out_track.append(t)
	var pelvis: int = skeleton.find_bone("pelvis")
	var hip: Vector3 = skeleton.get_bone_rest(pelvis).origin
	var src_hip: Vector3 = _source_skeleton.get_bone_rest(_source_skeleton.find_bone("pelvis")).origin
	var hip_track: int = out.add_track(Animation.TYPE_POSITION_3D)
	out.track_set_path(hip_track, NodePath("%s:pelvis" % path))
	var ratio: float = hip.length() / maxf(0.01, src_hip.length())
	var frames: int = maxi(2, int(ceilf(source.length * BAKE_FPS)) + 1)
	var src_count: int = _source_skeleton.get_bone_count()
	var src_track: PackedInt32Array = PackedInt32Array()
	for s: int in src_count:
		src_track.append(int(src_tracks.get(_source_skeleton.get_bone_name(s), -1)))
	var src_global: Array[Quaternion] = []
	src_global.resize(src_count)
	var global: Array[Quaternion] = []
	global.resize(count)
	for f: int in frames:
		var time: float = minf(source.length, f * source.length / (frames - 1))
		for s: int in src_count:
			var local: Quaternion = source.rotation_track_interpolate(src_track[s], time) if src_track[s] >= 0 else _source_skeleton.get_bone_rest(s).basis.get_rotation_quaternion()
			var parent: int = _source_skeleton.get_bone_parent(s)
			src_global[s] = src_global[parent] * local if parent >= 0 else local
		for b: int in count:
			var parent: int = skeleton.get_bone_parent(b)
			var above: Quaternion = global[parent] if parent >= 0 else Quaternion.IDENTITY
			if src_bone[b] >= 0:
				global[b] = (src_global[src_bone[b]] * fix[b]).normalized()
			else:
				global[b] = above * skeleton.get_bone_rest(b).basis.get_rotation_quaternion()
			out.rotation_track_insert_key(out_track[b], time, (above.inverse() * global[b]).normalized())
		var shift: Vector3 = source.position_track_interpolate(pelvis_track, time) - src_hip if pelvis_track >= 0 else Vector3.ZERO
		out.position_track_insert_key(hip_track, time, hip + shift * ratio)
	return out
