extends SceneTree

## Dev tool: when library clips make contact, and how fast their feet run. Numbers for data/hero_moves and the running blend.
## godot --headless --path aether -s res://tools/clip_probe.gd -- [Clip,Clip]

const STEP: float = 1.0 / 60.0


func _initialize() -> void:
	_go.call_deferred()


func _go() -> void:
	var args: PackedStringArray = OS.get_cmdline_user_args()
	for file: String in ["ual1_standard", "ual2_standard"]:
		var root: Node = (load("res://assets/packs/anims/%s.glb" % file) as PackedScene).instantiate()
		var player: AnimationPlayer = root.find_child("AnimationPlayer", true, false) as AnimationPlayer
		var skeleton: Skeleton3D = root.find_child("Skeleton3D", true, false) as Skeleton3D
		get_root().add_child(root)
		for clip: String in player.get_animation_list():
			if args.is_empty() or args[0].split(",").has(clip):
				_probe(player.get_animation(clip), clip, skeleton)
		root.free()
	quit()


func _pose(anim: Animation, skeleton: Skeleton3D, time: float) -> void:
	for t: int in anim.get_track_count():
		var bone: int = skeleton.find_bone(str(anim.track_get_path(t)).get_slice(":", 1))
		if bone < 0:
			continue
		if anim.track_get_type(t) == Animation.TYPE_ROTATION_3D:
			skeleton.set_bone_pose_rotation(bone, anim.rotation_track_interpolate(t, time))
		elif anim.track_get_type(t) == Animation.TYPE_POSITION_3D:
			skeleton.set_bone_pose_position(bone, anim.position_track_interpolate(t, time))


func _probe(anim: Animation, clip: String, skeleton: Skeleton3D) -> void:
	var frame: Transform3D = skeleton.global_transform
	var line: String = "%-22s %.2fs" % [clip, anim.length]
	var last: Dictionary = {}
	var top: Dictionary = {}
	var stride: PackedFloat32Array = PackedFloat32Array()
	var hips: PackedVector3Array = PackedVector3Array()
	var steps: int = int(anim.length / STEP)
	for f: int in steps + 1:
		_pose(anim, skeleton, f * STEP)
		skeleton.force_update_all_bone_transforms()
		for bone: String in ["hand_r", "hand_l", "foot_r", "foot_l", "Head", "pelvis"]:
			var at: Vector3 = frame * skeleton.get_bone_global_pose(skeleton.find_bone(bone)).origin
			if bone == "pelvis":
				hips.append(at)
			if last.has(bone):
				var v: Vector3 = (at - (last[bone] as Vector3)) / STEP
				if v.length() > float((top.get(bone, [0.0, 0.0]) as Array)[0]):
					top[bone] = [v.length(), f * STEP]
				if bone.begins_with("foot") and at.y < 0.16 and v.z < 0.0:
					stride.append(-v.z)
			last[bone] = at
	for bone: String in ["hand_r", "hand_l", "foot_r", "foot_l"]:
		line += "  %s %.1fm/s@%.2f" % [bone, top.get(bone, [0.0, 0.0])[0], top.get(bone, [0.0, 0.0])[1]]
	stride.sort()
	line += "  stride %.1fm/s" % (stride[int(stride.size() * 0.7)] if not stride.is_empty() else 0.0)
	line += "  hips %s" % str((hips[-1] - hips[0]).snappedf(0.01))
	var low: int = 0
	for i: int in hips.size():
		if hips[i].y < hips[low].y:
			low = i
	print("%s lowest %.2f@%.2f" % [line, hips[low].y, low * STEP])
