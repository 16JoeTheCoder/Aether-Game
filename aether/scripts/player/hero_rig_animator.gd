class_name HeroRigAnimator
extends Node3D

## Hero visuals & AnimationTree spine: model, sockets, authored superhero poses,
## upper-body attack blending (shooting mid-flight keeps the legs flying), takeoff/freefall/landing
## locomotion transitions, armor shader, jet trails and the unarmoured stand-in.

const SHADER: String = "res://assets/shaders/hero_armor.gdshader"
## Ground speed a guided fall has to end with for the landing to become a roll, in m/s.
const ROLL_OUT_SPEED: float = 4.0
const LOOPING: Array[String] = [
	"idle_grounded", "idle_var_a", "idle_var_b", "slope_stance", "one_foot_hop", "heavy_titan_walk", "run_sprint", "mortal_sprint",
	"hover_idle", "hover_hero", "flight_cruise", "flight_cruise_hero", "flight_boost", "flight_boost_hero",
	"tempest_hover", "tempest_flight_cruise", "tempest_flight_boost",
	"rootcaller_hover", "rootcaller_flight_cruise", "rootcaller_flight_boost",
	"freefall", "long_fall_flail", "carry_ally", "stall_tumble", "tumble_back", "down_ground", "keelbeam_brace", "slam_dive",
	"leap_charge", "wall_run_l", "wall_run_r", "swing_back", "swing_bottom",
]
## Clips that route to the upper-body blend layer so legs stay in flight/run/swing posture.
const UPPER_ATTACK_CLIPS: Array[String] = [
	"repulsor_aim_r", "repulsor_dual_fire", "repulsor_guard", "keelbeam_brace", "two_palm_blast", "overhead_raise",
	"swing_a", "swing_b", "swing_heavy", "tempest_drive_a", "tempest_drive_b", "tempest_drive_heavy",
	"hex_staff_a", "hex_staff_b", "hex_staff_heavy", "card_flick_a", "card_flick_b", "ring_cage",
	"hammer_throw", "call_storm", "call_strike", "call_bolt", "block", "catch_ally", "rope_pull", "wing_attack",
	"web_shot", "web_throw", "web_yank", "jab", "cross", "sense", "body_check", "shoulder_charge",
	"attack_combo_a", "attack_combo_b", "attack_combo_c",
	"hit_react_l", "hit_react_r", "hit_react_back", "standing_stagger",
]
const PACK_SOCKET_BONES: Dictionary = {
	"palm_l": "hand_l", "palm_r": "hand_r", "hand_r": "hand_r",
	"wrist_l": "lowerarm_l", "wrist_r": "lowerarm_r",
	"chest_core": "spine_03", "head_visor": "Head",
	"shoulder_l": "clavicle_l", "shoulder_r": "clavicle_r",
	"boot_l": "foot_l", "boot_r": "foot_r", "back_flaps": "spine_02",
}
const HIT_REACTIONS: Array[String] = ["hit_react_l", "hit_react_r", "hit_react_back"]
const WAIST: float = 0.95
## How fast the feet of each running clip cover the ground (tools/clip_probe.gd). Playback follows the real speed.
const STRIDES: Dictionary = {"walk": 1.05, "jog": 5.3, "run_sprint": 8.1}
const RUN_SLOT: String = "c_run"

var _kit: HeroKitResource
var _pivot: Node3D
var _model: Node3D
var _mortal_body: Node3D
var _player: AnimationPlayer
var _tree: AnimationTree
var _mortal_player: AnimationPlayer
var _modifier: HeroFlightModifier
var _sockets: Dictionary = {}
var _marks: Dictionary = {}
var _materials: Array[ShaderMaterial] = []
var _trails: Array[Trail3D] = []
var _visor_trail: Trail3D
var _sparks: GPUParticles3D
var _boot_flames: Array[Node3D] = []
var _palm_flames: Array[Node3D] = []
var _palm_glows: Array[MeshInstance3D] = []
var _guard_shield: Node3D
var _dash_fx_active: bool = false
var _repulsor_fx_hand: int = 0
var _repulsor_fx_state: String = "off"
var _tier: int = GameTypes.OriginTier.MK1_SCRAP
# This life's wear and glow, under the floor the suit's doneness sets (HeroPlates).
var _wear_damage: float = 0.0
var _wear_splatter: float = 0.0
var _wear_floor: float = 0.0
var _glow: float = 1.0
var _glow_scale: float = 1.0

# AnimationTree state
var _clip_slots: Dictionary = {}
var _base_trans: AnimationNodeTransition
var _upper_trans: AnimationNodeTransition
var _base_clip: String = ""
var _upper_clip: String = ""
var _upper_blend: float = 0.0
var _upper_until_ms: int = 0
var _upper_filter_count: int = 0
var _override: String = ""
## An override that lets go as soon as the hero starts to move: the legs run on under the same swing.
var _override_standing: bool = false
var _guided_fall: bool = false
## The landing that comes next ends a guided fall.
var _rolls_out: bool = false
var _restart: bool = false
var _moves: Dictionary = {}
var _feet: HeroFeet
var _moving: bool = false
var _override_until_ms: int = 0

# Locomotion state tracking (takeoff, freefall, landing, idle variants)
var _was_on_floor: bool = true
var _air_time: float = 0.0
var _peak_fall_speed: float = 0.0
var _loco_clip: String = ""
var _loco_until_ms: int = 0
var _idle_time: float = 0.0
var _idle_variant: int = 0
var _takeoff_count: int = 0

# Dynamic orientation & aim-while-flying
var _bank: float = 0.0
var _last_yaw: float = 0.0
var _last_velocity: Vector3 = Vector3.ZERO
var _aim_dir: Vector3 = Vector3.ZERO
var _aim_until_ms: int = 0
var _aim_hand: int = 0
var _extra_pitch: float = 0.0
var _extra_roll: float = 0.0
var _hit_phase: int = GameTypes.HitPhase.NONE
var _hit_dir: Vector3 = Vector3.BACK
var _tumble_spin: float = 0.0
var _hit_react_idx: int = 0
var _last_combo_clip: String = ""
var _combo_history: Array[String] = []


func configure(kit: HeroKitResource) -> void:
	_kit = kit


func _ready() -> void:
	_pivot = Node3D.new()
	_pivot.name = "ModelPivot"
	_pivot.position.y = WAIST
	add_child(_pivot)
	_model = Identity.model(_kit.model_path, Vector3(0.9, 1.8, 0.6), Color(0.1, 0.24, 0.4))
	_model.position.y = -WAIST
	if not _kit.gear.is_empty():
		SurfaceKit.wear(_model, _kit.gear, SurfaceKit.dye_of(_kit.primary_color))
	_pivot.add_child(_model)
	_player = _model.find_child("AnimationPlayer", true, false) as AnimationPlayer
	var skeleton: Skeleton3D = _model.find_child("Skeleton3D", true, false) as Skeleton3D
	if _player == null and skeleton != null:
		_attach_pack_clips(skeleton)
	if _player != null and skeleton != null:
		HeroPoseBank.author_clips(_player, skeleton, _kit.hero_id)
		_moves = HeroMotion.table(_kit.hero_id)
		HeroMotion.fill(_player, skeleton, _kit.hero_id)
		HeroPoseBank.author_overrides(_player, skeleton, _kit.hero_id)
	if _player != null:
		_player.playback_default_blend_time = 0.15
		for clip: String in LOOPING:
			if _player.has_animation(clip):
				_player.get_animation(clip).loop_mode = Animation.LOOP_LINEAR
		_build_animation_tree(skeleton)
	for key: String in _kit.socket_map.keys():
		_sockets[key] = _model.find_child(String(_kit.socket_map[key]), true, false)
	if skeleton != null:
		_ensure_fallback_sockets(skeleton)
	for tier: String in _kit.mark_submeshes.keys():
		_marks[int(GameTypes.OriginTier[tier])] = _model.find_child(String(_kit.mark_submeshes[tier]), true, false)
	if skeleton != null:
		_modifier = HeroFlightModifier.new()
		skeleton.add_child(_modifier)
		if get_parent() is CharacterBody3D:
			_feet = HeroFeet.new()
			_feet.body = get_parent() as CharacterBody3D
			skeleton.add_child(_feet)
	_bind_shader()
	_wear_alt_gear()
	_build_mortal_body()
	_build_effects()
	_apply_grit_look()
	GameEvents.grit_config_reloaded.connect(_apply_grit_look)
	set_origin_tier(_tier)
	for body: Node in [_model, _mortal_body]:
		body.physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_OFF
	# It builds a frame later, after the subclasses have put their own gear on.
	if not NetManager.is_dedicated():
		var plates: HeroPlates = HeroPlates.new()
		plates.name = "HeroPlates"
		add_child(plates)


func _wear_alt_gear() -> void:
	var alt: String = "generated.hero_alt_gear."
	match String(_kit.hero_id):
		"WEB_SLINGER":
			HeroGear.wear(self, alt + "skein_alt_web_shooter", "lowerarm_r", Vector3(-0.06, 0.18, 0.0), Vector3.ZERO, "web_shooter", false)
	if not ["WEB_SLINGER", "RINGWRIGHT", "ROOTCALLER", "HEXHAND"].has(String(_kit.hero_id)):
		return
	HeroGear.wear(self, alt + "hero_alt_battle_skirt", "pelvis", Vector3.ZERO, Vector3.ZERO, "skirt_alt", false)


func get_kit() -> HeroKitResource:
	return _kit


func _build_animation_tree(skeleton: Skeleton3D) -> void:
	if _player == null:
		return
	var clips: PackedStringArray = _player.get_animation_list()
	if clips.is_empty():
		return
	var blend_tree: AnimationNodeBlendTree = AnimationNodeBlendTree.new()
	var base_trans: AnimationNodeTransition = AnimationNodeTransition.new()
	base_trans.xfade_time = 0.16
	base_trans.xfade_curve = _ease_curve()
	base_trans.allow_transition_to_self = true
	base_trans.input_count = clips.size() + 1

	var upper_trans: AnimationNodeTransition = AnimationNodeTransition.new()
	upper_trans.xfade_time = 0.08
	upper_trans.xfade_curve = _ease_curve()
	upper_trans.allow_transition_to_self = true
	upper_trans.input_count = clips.size()

	blend_tree.add_node(&"base_trans", base_trans, Vector2(0, 0))
	blend_tree.add_node(&"upper_trans", upper_trans, Vector2(0, 260))

	for i: int in clips.size():
		var clip_name: String = String(clips[i])
		var slot: StringName = StringName("c_%d" % i)
		_clip_slots[clip_name] = slot
		base_trans.set_input_name(i, String(slot))
		upper_trans.set_input_name(i, String(slot))

		var b_node: AnimationNodeAnimation = AnimationNodeAnimation.new()
		b_node.animation = StringName(clip_name)
		var b_name: StringName = StringName("b_%d" % i)
		blend_tree.add_node(b_name, b_node, Vector2(-320, i * 24))
		blend_tree.connect_node(&"base_trans", i, b_name)

		var u_node: AnimationNodeAnimation = AnimationNodeAnimation.new()
		u_node.animation = StringName(clip_name)
		var u_name: StringName = StringName("u_%d" % i)
		blend_tree.add_node(u_name, u_node, Vector2(-320, 400 + i * 24))
		blend_tree.connect_node(&"upper_trans", i, u_name)

	_base_trans = base_trans
	_upper_trans = upper_trans
	_add_run(blend_tree, base_trans, clips.size())

	var upper_blend: AnimationNodeBlend2 = AnimationNodeBlend2.new()
	upper_blend.filter_enabled = true
	var upper_paths: Array[NodePath] = HeroPoseBank.upper_body_filter_paths(_player, skeleton)
	_upper_filter_count = upper_paths.size()
	for p: NodePath in upper_paths:
		upper_blend.set_filter_path(p, true)
	blend_tree.add_node(&"upper_blend", upper_blend, Vector2(260, 80))
	blend_tree.connect_node(&"upper_blend", 0, &"base_trans")
	blend_tree.connect_node(&"upper_blend", 1, &"upper_trans")
	blend_tree.connect_node(&"output", 0, &"upper_blend")

	_tree = AnimationTree.new()
	_tree.name = "HeroAnimationTree"
	_tree.tree_root = blend_tree
	_model.add_child(_tree)
	_tree.anim_player = _tree.get_path_to(_player)
	_tree.active = true
	_tree.set(&"parameters/upper_blend/blend_amount", 0.0)
	_set_base_clip("idle_grounded")


## Walk, jog and sprint in step with each other. update_pose sets the mix and the pace from the speed over the ground.
func _add_run(tree: AnimationNodeBlendTree, into: AnimationNodeTransition, input: int) -> void:
	if not (_has_clip("walk") and _has_clip("jog")):
		return
	var space: AnimationNodeBlendSpace1D = AnimationNodeBlendSpace1D.new()
	space.min_space = 0.0
	space.max_space = float(STRIDES["run_sprint"])
	space.sync = true
	for clip: String in STRIDES:
		var node: AnimationNodeAnimation = AnimationNodeAnimation.new()
		node.animation = StringName(clip)
		space.add_blend_point(node, float(STRIDES[clip]), -1, StringName(clip))
	tree.add_node(&"run", space, Vector2(-520, -160))
	tree.add_node(&"run_pace", AnimationNodeTimeScale.new(), Vector2(-320, -160))
	tree.connect_node(&"run_pace", 0, &"run")
	into.set_input_name(input, RUN_SLOT)
	tree.connect_node(&"base_trans", input, &"run_pace")
	_clip_slots["run_sprint"] = StringName(RUN_SLOT)


func _set_run(speed: float) -> void:
	if _tree == null or _clip_slots.get("run_sprint") != StringName(RUN_SLOT):
		return
	var mix: float = clampf(speed, float(STRIDES["walk"]), float(STRIDES["run_sprint"]))
	_tree.set(&"parameters/run/blend_position", mix)
	_tree.set(&"parameters/run_pace/scale", clampf(speed / mix, 0.6, 1.9))


static func _ease_curve() -> Curve:
	var curve: Curve = Curve.new()
	curve.add_point(Vector2.ZERO, 0.0, 0.0)
	curve.add_point(Vector2.ONE, 0.0, 0.0)
	return curve


func _attach_pack_clips(skeleton: Skeleton3D) -> void:
	var wanted: Array[String] = ["Idle", "Sprint", "Jump", "Hit_Knockback", "Sword_Attack", "Spell_Simple_Shoot", "Punch_Jab", "Punch_Cross"]
	_player = CreatureAnims.attach(_model, String(_kit.hero_id).to_lower(), wanted)
	if _player == null:
		return
	var lib: AnimationLibrary = _player.get_animation_library("")
	if lib == null:
		return
	var aliases: Dictionary = {
		"idle_grounded": "Idle", "run_sprint": "Sprint", "hover_idle": "Jump",
		"flight_cruise": "Jump", "flight_boost": "Sprint",
		"repulsor_aim_r": "Spell_Simple_Shoot", "repulsor_dual_fire": "Spell_Simple_Shoot",
		"hammer_throw": "Sword_Attack", "web_shot": "Punch_Jab", "web_throw": "Spell_Simple_Shoot",
		"swing_a": "Sword_Attack", "swing_b": "Punch_Jab", "swing_heavy": "Sword_Attack",
		"call_storm": "Spell_Simple_Shoot", "block": "Idle", "air_brake_flip": "Jump",
		"slam_impact_pose": "Sword_Attack", "slam_dive": "Jump",
		"aerial_exec_grab": "Punch_Cross", "stall_tumble": "Hit_Knockback",
		"keelbeam_brace": "Spell_Simple_Shoot", "jab": "Punch_Jab", "cross": "Punch_Cross",
	}
	for dst: String in aliases.keys():
		var src: String = str(aliases[dst])
		if not lib.has_animation(dst) and lib.has_animation(src):
			lib.add_animation(dst, lib.get_animation(src).duplicate())
	if skeleton == null:
		return


func _ensure_fallback_sockets(skeleton: Skeleton3D) -> void:
	for key: String in PACK_SOCKET_BONES.keys():
		if _sockets.get(key) is Node3D:
			continue
		var bone_name: String = str(PACK_SOCKET_BONES[key])
		if skeleton.find_bone(bone_name) < 0:
			continue
		var ba: BoneAttachment3D = BoneAttachment3D.new()
		ba.name = "AutoSocket_%s" % key
		ba.bone_name = bone_name
		skeleton.add_child(ba)
		_sockets[key] = ba


func _bind_shader() -> void:
	_materials = SurfaceKit.dress(_model, SHADER)
	if _materials.is_empty() and ResourceLoader.exists("res://assets/shaders/biome_rim.gdshader"):
		var rim: ShaderMaterial = ShaderMaterial.new()
		rim.shader = load("res://assets/shaders/biome_rim.gdshader") as Shader
		rim.set_shader_parameter("rim_color", _kit.emissive_color)
		rim.set_shader_parameter("rim_strength", 0.55)
		for found: Node in _model.find_children("*", "MeshInstance3D", true, false):
			var mi: MeshInstance3D = found as MeshInstance3D
			if mi.material_overlay == null:
				mi.material_overlay = rim


## Pass 10 combo cycling: returns the next distinct clip so no move repeats consecutively.
func next_combo_clip(pool: Array[String]) -> String:
	if pool.is_empty():
		return ""
	var valid: Array[String] = []
	for c: String in pool:
		if _has_clip(c):
			valid.append(c)
	if valid.is_empty():
		return pool[0]
	var pick: String = valid[0]
	if valid.size() > 1:
		var idx: int = valid.find(_last_combo_clip)
		pick = valid[(idx + 1) % valid.size()]
	_last_combo_clip = pick
	_combo_history.append(pick)
	if _combo_history.size() > 12:
		_combo_history.pop_front()
	return pick


## Pass 10 hit reaction variety: cycles left/right/back upper-body hit reactions cleanly.
func play_hit_reaction() -> String:
	_hit_react_idx = (_hit_react_idx + 1) % HIT_REACTIONS.size()
	var clip: String = HIT_REACTIONS[_hit_react_idx]
	play_upper(clip, 0.32)
	return clip


func get_combo_history() -> Array[String]:
	return _combo_history.duplicate()


## The pilot without the suit: the shared base body with borrowed library clips.
func _build_mortal_body() -> void:
	_mortal_body = Identity.model("res://assets/packs/hero_base/Superhero_Male_FullBody.gltf", Vector3(0.6, 1.7, 0.4), Color(0.3, 0.33, 0.38))
	_mortal_body.position.y = -WAIST
	_mortal_body.visible = false
	_pivot.add_child(_mortal_body)
	_mortal_player = CreatureAnims.attach(_mortal_body, "pilot", ["Idle", "Sprint", "Jump", "Hit_Knockback"])


func _is_petrel_suit() -> bool:
	return _kit != null and (_kit.hero_id == &"PETREL" or _kit.hero_id == &"IRON_MAN")


func _make_thruster_cone(node_name: String, inner_col: Color, outer_col: Color, radius: float, length: float) -> Node3D:
	var holder: Node3D = Node3D.new()
	holder.name = node_name
	var outer_mesh: CylinderMesh = CylinderMesh.new()
	outer_mesh.top_radius = radius
	outer_mesh.bottom_radius = 0.008
	outer_mesh.height = length
	outer_mesh.radial_segments = 10
	var outer: MeshInstance3D = Fx.mesh(outer_mesh, Fx.glow(outer_col, 3.2, 0.68))
	outer.position.y = -length * 0.5
	outer.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	holder.add_child(outer)
	var inner_mesh: CylinderMesh = CylinderMesh.new()
	inner_mesh.top_radius = radius * 0.52
	inner_mesh.bottom_radius = 0.004
	inner_mesh.height = length * 0.68
	inner_mesh.radial_segments = 8
	var inner: MeshInstance3D = Fx.mesh(inner_mesh, Fx.glow(inner_col, 5.2, 0.9))
	inner.position.y = -length * 0.34
	inner.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	holder.add_child(inner)
	holder.visible = false
	return holder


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
	if _is_petrel_suit():
		# Boot main lift thrusters
		for key: String in ["boot_l", "boot_r"]:
			var boot_cone: Node3D = _make_thruster_cone("Thruster_" + key, Color(0.85, 0.96, 1.0), Color(0.32, 0.74, 1.0), 0.085, 0.78)
			_mount_boot_jet(boot_cone, key.right(1), get_socket(key))
			_boot_flames.append(boot_cone)
		# Palm repulsor stabilizer jets + muzzle charge bloom
		for key: String in ["palm_l", "palm_r"]:
			var palm_cone: Node3D = _make_thruster_cone("Thruster_" + key, Color(0.95, 0.98, 1.0), Color(0.38, 0.82, 1.0), 0.048, 0.42)
			palm_cone.position = Vector3(0.0, -0.03, 0.0)
			get_socket(key).add_child(palm_cone)
			_palm_flames.append(palm_cone)
			var muzzle: MeshInstance3D = Fx.mesh(Fx.ball(0.095), Fx.glow(Color(0.85, 0.95, 1.0), 5.0, 0.85))
			muzzle.name = "RepulsorMuzzle_" + key
			muzzle.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			muzzle.visible = false
			get_socket(key).add_child(muzzle)
			_palm_glows.append(muzzle)
		# Compact upright Repulsor Guard energy shield positioned in front of the braced chest/forearms
		_guard_shield = Node3D.new()
		_guard_shield.name = "RepulsorGuardShield"
		var arc_outer: MeshInstance3D = Fx.mesh(Fx.ring(0.78, 0.045), Fx.glow(Color(0.36, 0.82, 1.0), 4.0, 0.82))
		arc_outer.rotation_degrees.x = 90.0
		arc_outer.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		_guard_shield.add_child(arc_outer)
		var arc_inner: MeshInstance3D = Fx.mesh(Fx.ring(0.46, 0.03), Fx.glow(Color(1.0, 0.72, 0.34), 3.6, 0.72))
		arc_inner.rotation_degrees.x = 90.0
		arc_inner.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		_guard_shield.add_child(arc_inner)
		var disk_mesh: CylinderMesh = CylinderMesh.new()
		disk_mesh.top_radius = 0.76
		disk_mesh.bottom_radius = 0.76
		disk_mesh.height = 0.03
		disk_mesh.radial_segments = 24
		var disk: MeshInstance3D = Fx.mesh(disk_mesh, Fx.glow(Color(0.28, 0.72, 0.96), 2.2, 0.28))
		disk.rotation_degrees.x = 90.0
		disk.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		_guard_shield.add_child(disk)
		_guard_shield.position = Vector3(0.0, 0.25, 0.72)
		_guard_shield.rotation_degrees = Vector3(-8.0, 0.0, 0.0)
		_guard_shield.visible = false
		_pivot.add_child(_guard_shield)


## The jet burns on along the shin. Hung on the foot it followed the sole, which faces the sky once he flies with
## pointed toes.
func _mount_boot_jet(cone: Node3D, side: String, socket: Node3D) -> void:
	var skeleton: Skeleton3D = _model.find_child("Skeleton3D", true, false) as Skeleton3D
	var calf: int = skeleton.find_bone("calf_" + side) if skeleton != null else -1
	var foot: int = skeleton.find_bone("foot_" + side) if skeleton != null else -1
	if calf < 0 or foot < 0:
		cone.position = Vector3(0.0, -0.06, 0.0)
		socket.add_child(cone)
		return
	var mount: BoneAttachment3D = BoneAttachment3D.new()
	mount.name = "BootJet_" + side
	mount.bone_name = "calf_" + side
	skeleton.add_child(mount)
	mount.add_child(cone)
	var ankle: Vector3 = (skeleton.get_bone_global_rest(calf).affine_inverse() * skeleton.get_bone_global_rest(foot)).origin
	var along: Vector3 = ankle.normalized()
	cone.transform = Transform3D(Basis(Quaternion(Vector3.DOWN, along)), ankle + along * 0.1)


func has_jetpack_attachment() -> bool:
	for part: String in ["*jetpack_alt*", "*rocket_pack*"]:
		if find_child(part, true, false) != null:
			return true
	return false


func get_thruster_nodes() -> Dictionary:
	return {
		"boots": _boot_flames.size(),
		"palms": _palm_flames.size(),
		"back_ports": find_children("BackPortThruster*", "", true, false).size(),
		"guard_shield": _guard_shield != null,
	}


func set_guard_shield(active: bool) -> void:
	if _guard_shield != null:
		_guard_shield.visible = active


## Petrel's throttled fall: upright on low jets, and a roll at the end of it.
func set_guided_fall(active: bool) -> void:
	_guided_fall = active


func set_repulsor_muzzle(hand: int, state: String) -> void:
	_repulsor_fx_hand = hand
	_repulsor_fx_state = state


func set_dash_thrusters(active: bool) -> void:
	_dash_fx_active = active


func get_socket(key: String) -> Node3D:
	var found: Variant = _sockets.get(key)
	return found as Node3D if found is Node3D else _pivot


func has_all_sockets() -> bool:
	return not _sockets.values().has(null)


func get_animation_player() -> AnimationPlayer:
	return _player


func get_animation_tree() -> AnimationTree:
	return _tree


func get_base_clip() -> String:
	return _base_clip


func get_upper_clip() -> String:
	return _upper_clip


func get_upper_blend() -> float:
	return _upper_blend


func is_upper_layer_active() -> bool:
	return Time.get_ticks_msec() < _upper_until_ms or _upper_blend > 0.05


func get_upper_filter_count() -> int:
	return _upper_filter_count


func get_loco_clip() -> String:
	return _loco_clip if Time.get_ticks_msec() < _loco_until_ms else _base_clip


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
	_wear_damage = damage
	_wear_splatter = splatter
	for mat: ShaderMaterial in _materials:
		mat.set_shader_parameter("damage_wear", maxf(damage, _wear_floor))
		mat.set_shader_parameter("blood_splatter", splatter)


func set_wear_floor(damage: float) -> void:
	_wear_floor = damage
	set_wear(_wear_damage, _wear_splatter)


func _apply_grit_look() -> void:
	var grit: bool = GritConfig.flag("grit_palette.enabled", false)
	var grit_val: float = 1.0 if grit else 0.0
	var rough: float = clampf(GritConfig.num("grit_palette.armor_roughness", 0.76), 0.68, 0.85)
	var emit_scale: float = GritConfig.num("grit_palette.emissive_scale", 0.65) if grit else 1.0
	for mat: ShaderMaterial in _materials:
		mat.set_shader_parameter("grit_amount", grit_val)
		mat.set_shader_parameter("roughness_base", rough if grit else 0.72)
	set_wear_floor(0.22 if grit else 0.0)
	set_glow_scale(emit_scale)


func set_glow(boost: float) -> void:
	_glow = boost
	for mat: ShaderMaterial in _materials:
		mat.set_shader_parameter("glow_boost", boost * _glow_scale)


## Below one for a suit with nothing left on it.
func set_glow_scale(scale_by: float) -> void:
	_glow_scale = scale_by
	set_glow(_glow)


func set_critical(critical: bool) -> void:
	_sparks.emitting = critical


func set_last_stand(active: bool) -> void:
	_visor_trail.emitting = active


func set_mortal(mortal: bool) -> void:
	_model.visible = not mortal
	_mortal_body.visible = mortal


## How long a clip plays: a move from the tables knows its own length, anything else lasts as long as the caller says.
func _length_of(clip: String, seconds: float) -> float:
	var spec: Dictionary = _moves.get(clip, {})
	if spec.is_empty() or bool(spec.get("loop", false)) or bool(spec.get("hold", false)):
		return seconds
	return _player.get_animation(clip).length


## Plays a clip on the upper-body layer, so legs and pelvis keep flying, sprinting or swinging. A move marked "auto"
## takes the whole body while the hero stands: nobody throws a punch with resting legs.
func play_upper(clip: String, seconds: float) -> void:
	if seconds <= 0.0:
		_upper_until_ms = 0
		return
	if not _has_clip(clip):
		return
	var body: String = str((_moves.get(clip, {}) as Dictionary).get("body", "upper"))
	if body == "full":
		_play_full(clip, seconds)
		return
	if body == "auto" and _was_on_floor and not _moving:
		_play_full(clip, seconds)
		_override_standing = true
	_upper_clip = clip
	_upper_until_ms = Time.get_ticks_msec() + int(maxf(0.05, _length_of(clip, seconds) - _blend(clip, "out", 0.14)) * 1000.0)
	if _tree != null and _clip_slots.has(clip):
		_upper_trans.xfade_time = _blend(clip, "in", 0.08)
		_tree.set(&"parameters/upper_trans/transition_request", _clip_slots[clip] if clip != "run_sprint" else &"")


## Plays a clip. Upper-body attack clips automatically use the upper-body blend layer so shooting
## mid-flight never cancels the flight pose; full-body actions play on the base layer.
func play_once(clip: String, seconds: float, force_full_body: bool = false) -> void:
	if seconds <= 0.0:
		_override = ""
		_override_until_ms = 0
		return
	var body: String = str((_moves.get(clip, {}) as Dictionary).get("body", ""))
	if not force_full_body and _tree != null and body != "full" and (UPPER_ATTACK_CLIPS.has(clip) or not body.is_empty()):
		play_upper(clip, seconds)
		return
	_play_full(clip, seconds)


func _play_full(clip: String, seconds: float) -> void:
	_override = clip
	_override_standing = false
	_restart = true
	_override_until_ms = Time.get_ticks_msec() + int(maxf(0.05, _length_of(clip, seconds) - (_blend(clip, "out", 0.16) if _moves.has(clip) else 0.0)) * 1000.0)


func _blend(clip: String, side: String, fallback: float) -> float:
	return float((_moves.get(clip, {}) as Dictionary).get(side, fallback))


## Sets the aim vector for upper-body tracking while firing/aiming mid-flight.
func set_aim_target(world_dir: Vector3, seconds: float, hand: int = 0) -> void:
	if world_dir.length_squared() < 0.001:
		return
	_aim_dir = world_dir.normalized()
	_aim_until_ms = maxi(_aim_until_ms, Time.get_ticks_msec() + int(seconds * 1000.0))
	_aim_hand = hand


## Optional extra pivot pitch/roll used by subclasses (e.g. swing alignment, wall-run tilt, hit tumble).
func set_extra_tilt(pitch: float, roll: float) -> void:
	_extra_pitch = pitch
	_extra_roll = roll


func trigger_takeoff() -> void:
	_takeoff_count += 1
	var picks: Array[String] = ["takeoff", "takeoff_b", "takeoff_c"]
	var clip: String = picks[_takeoff_count % picks.size()]
	if _has_clip(clip):
		_loco_clip = clip
		_loco_until_ms = Time.get_ticks_msec() + int((_length_of(clip, 0.38) - _blend(clip, "out", 0.0)) * 1000.0)


func trigger_landing(heavy: bool, horizontal_speed: float = 0.0) -> void:
	var clip: String = "landing"
	var ms: int = 320
	if heavy and _has_clip("landing_heavy"):
		clip = "landing_heavy"
		ms = 540
	elif horizontal_speed >= 10.5 and _has_clip("landing_roll"):
		clip = "landing_roll"
		ms = 460
	if _has_clip(clip):
		_loco_clip = clip
		_loco_until_ms = Time.get_ticks_msec() + int((_length_of(clip, ms / 1000.0) - _blend(clip, "out", 0.0)) * 1000.0)


## Pass 4: drives back-first tumble, impact, ground-down and get-up visually on local & remote peers.
func set_hit_phase(phase: int, hit_dir: Vector3 = Vector3.BACK) -> void:
	if phase != _hit_phase:
		_hit_phase = phase
		if phase == GameTypes.HitPhase.LAUNCH:
			_tumble_spin = 0.0
		elif phase == GameTypes.HitPhase.GET_UP and _has_clip("get_up"):
			_loco_clip = "get_up"
			_loco_until_ms = Time.get_ticks_msec() + 650
	if hit_dir.length_squared() > 0.01:
		_hit_dir = hit_dir.normalized()


func get_hit_phase() -> int:
	return _hit_phase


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


## Heroes with jet/superhero flight use the authored superhero flight poses. Override per hero as needed.
func _uses_authored_flight() -> bool:
	return _kit == null or _kit.hero_id != &"STORM_BREAKER"


## Hero-aware flight clip selector so each flying hero can own its own silhouette and posture.
func _flight_clip_for(state: int, velocity: Vector3) -> String:
	if _kit != null and _kit.hero_id == &"ROOTCALLER":
		match state:
			GameTypes.MovementState.FLIGHT_BOOST:
				return _prefer("rootcaller_flight_boost", "rootcaller_flight_cruise")
			GameTypes.MovementState.FLIGHT_CRUISE:
				return _prefer("rootcaller_flight_cruise", "rootcaller_hover") if velocity.length() > 5.0 else _prefer("rootcaller_hover", "hover_idle")
			_:
				return _prefer("rootcaller_hover", "hover_idle")
	match state:
		GameTypes.MovementState.HOVER:
			return _prefer("hover_hero", "hover_idle") if _uses_authored_flight() else "hover_idle"
		GameTypes.MovementState.FLIGHT_CRUISE:
			if velocity.length() > 6.0:
				return _prefer("flight_cruise_hero", "flight_cruise") if _uses_authored_flight() else "flight_cruise"
			return _prefer("hover_hero", "hover_idle") if _uses_authored_flight() else "hover_idle"
		GameTypes.MovementState.FLIGHT_BOOST:
			return _prefer("flight_boost_hero", "flight_boost") if _uses_authored_flight() else "flight_boost"
	return "hover_idle"


## How strongly velocity climb pitches the whole hero pivot during flight.
func _flight_pitch_scale(state: int) -> float:
	return 0.65 if state == GameTypes.MovementState.FLIGHT_BOOST else (0.75 if state == GameTypes.MovementState.FLIGHT_CRUISE else 0.22)


## Called every physics frame by the controller with the facing yaw, velocity and movement state.
func update_pose(state: int, velocity: Vector3, yaw: float, on_floor: bool, max_bank: float, delta: float) -> void:
	var flying: bool = state == GameTypes.MovementState.HOVER or state == GameTypes.MovementState.FLIGHT_CRUISE or state == GameTypes.MovementState.FLIGHT_BOOST
	var speed: float = velocity.length()
	var turn: float = angle_difference(_last_yaw, yaw) / maxf(delta, 0.001)
	_last_yaw = yaw

	# Detect floor <-> air transitions for takeoff & landing states (local & remote alike!).
	if _was_on_floor and not on_floor and state != GameTypes.MovementState.RAGDOLL and state != GameTypes.MovementState.DOWNED:
		if velocity.y > 1.5 or flying:
			trigger_takeoff()
		_air_time = 0.0
		_peak_fall_speed = 0.0
	elif not on_floor:
		_air_time += delta
		_peak_fall_speed = maxf(_peak_fall_speed, -velocity.y)
		_rolls_out = _guided_fall
		if _guided_fall:
			_peak_fall_speed = -velocity.y
	elif not _was_on_floor and on_floor:
		if (_air_time >= 0.22 or _peak_fall_speed >= 5.5) and state != GameTypes.MovementState.RAGDOLL and state != GameTypes.MovementState.DOWNED:
			var horiz_speed: float = Vector2(velocity.x, velocity.z).length()
			if _rolls_out and horiz_speed > ROLL_OUT_SPEED:
				trigger_landing(false, maxf(horiz_speed, 10.5))
			else:
				trigger_landing(_peak_fall_speed >= 15.0, horiz_speed)
			if _feet != null:
				_feet.land(_peak_fall_speed)
			if _peak_fall_speed >= 8.0:
				VfxManager.dust(global_position, clampf(_peak_fall_speed * 0.14, 1.4, 3.8))
		_air_time = 0.0
		_peak_fall_speed = 0.0
	_was_on_floor = on_floor

	# Acceleration-aware lean and banking.
	var accel: Vector3 = (velocity - _last_velocity) / maxf(delta, 0.001)
	_last_velocity = velocity
	var fwd: Vector3 = Vector3(sin(yaw), 0.0, cos(yaw))
	var right_vec: Vector3 = Vector3(cos(yaw), 0.0, -sin(yaw))
	var lat_accel: float = accel.dot(right_vec)
	var fwd_accel: float = accel.dot(fwd)
	var bank_target: float = 0.0
	if flying:
		var turn_bank: float = clampf(-turn * 0.35, -1.0, 1.0) * clampf(speed / 26.0, 0.0, 1.0)
		var accel_bank: float = clampf(-lat_accel / 48.0, -0.75, 0.75)
		bank_target = clampf(turn_bank + accel_bank, -1.0, 1.0) * max_bank
	_bank = lerpf(_bank, bank_target, 1.0 - exp(-7.5 * delta))

	var pitch: float = 0.0
	var roll_goal: float = _bank * 0.7 + _extra_roll
	if _hit_phase == GameTypes.HitPhase.LAUNCH:
		# Back-first superhero tumble driven purely by animation & pivot rotation (no physics ragdoll).
		_tumble_spin = minf(PI * 1.1, _tumble_spin + delta * 4.2)
		pitch = -0.55 - sin(_tumble_spin) * 0.45
		roll_goal = sin(_tumble_spin * 1.7) * 0.35
	elif _hit_phase == GameTypes.HitPhase.IMPACT or _hit_phase == GameTypes.HitPhase.DOWN:
		pitch = 0.0
		roll_goal = 0.0
	elif flying and speed > 4.0:
		var climb: float = -asin(clampf(velocity.y / speed, -1.0, 1.0))
		var base_scale: float = _flight_pitch_scale(state)
		var accel_tilt: float = clampf(fwd_accel / 65.0, -0.22, 0.26)
		pitch = climb * base_scale + accel_tilt
	rotation.y = lerp_angle(rotation.y, yaw, 1.0 - exp(-14.0 * delta))
	_pivot.rotation.x = lerp_angle(_pivot.rotation.x, pitch + _extra_pitch, 1.0 - exp(-9.0 * delta))
	_pivot.rotation.z = lerp_angle(_pivot.rotation.z, roll_goal, 1.0 - exp(-9.0 * delta))

	if _modifier != null:
		_modifier.bank = _bank
		_modifier.lean = clampf(speed / 62.0, 0.0, 1.0) * 0.2 if state == GameTypes.MovementState.HOVER else 0.0
		_modifier.accel_pitch = clampf(fwd_accel / 70.0, -0.35, 0.4) if flying else 0.0
		var aim_active: bool = Time.get_ticks_msec() < _aim_until_ms or is_upper_layer_active()
		var target_w: float = 1.0 if (aim_active and _aim_dir.length_squared() > 0.1) else 0.0
		_modifier.aim_weight = move_toward(_modifier.aim_weight, target_w, delta * 9.0)
		if target_w > 0.0:
			var aim_yaw_world: float = atan2(_aim_dir.x, _aim_dir.z)
			_modifier.aim_yaw = clampf(angle_difference(rotation.y, aim_yaw_world), -1.1, 1.1)
			_modifier.aim_pitch = clampf(-asin(clampf(_aim_dir.y, -0.95, 0.95)) - _pivot.rotation.x * 0.6, -0.9, 0.9)
			_modifier.aim_hand = _aim_hand

	for trail: Trail3D in _trails:
		trail.emitting = (flying and speed > 8.0 and _has_jets()) or _dash_fx_active
	if _is_petrel_suit():
		_update_petrel_thrusters(state, flying or (_guided_fall and not on_floor))
		if _modifier != null:
			var firing: bool = _repulsor_fx_state == "fire" and _repulsor_fx_hand != 0
			_modifier.point_hand = _repulsor_fx_hand if firing else 0
			_modifier.point_way = _aim_dir

	var ground_speed: float = Vector2(velocity.x, velocity.z).length()
	_moving = ground_speed > 1.5
	_set_run(ground_speed)
	if _feet != null:
		_feet.stepping = on_floor and _moving
		var planted: bool = on_floor and not flying and state != GameTypes.MovementState.RAGDOLL and state != GameTypes.MovementState.DOWNED
		_feet.weight = move_toward(_feet.weight, clampf(1.0 - ground_speed / 7.0, 0.0, 1.0) if planted else 0.0, delta * 6.0)

	# Smoothly blend upper-body attack layer in/out without interrupting base locomotion.
	var want_upper: float = 1.0 if Time.get_ticks_msec() < _upper_until_ms else 0.0
	_upper_blend = move_toward(_upper_blend, want_upper, delta / maxf(0.02, _blend(_upper_clip, "in", 0.07) if want_upper > 0.5 else _blend(_upper_clip, "out", 0.14)))
	if _tree != null:
		_tree.set(&"parameters/upper_blend/blend_amount", _upper_blend)

	# Idle variant cycling when standing still on the ground.
	if on_floor and state == GameTypes.MovementState.GROUNDED and Vector2(velocity.x, velocity.z).length() <= 1.0:
		_idle_time += delta
		if _idle_time > 4.5:
			_idle_time = 0.0
			_idle_variant = (_idle_variant + 1) % 3
	else:
		_idle_time = 0.0

	if _mortal_body.visible:
		_play_mortal(velocity, on_floor)
	else:
		_set_base_clip(_clip_for(state, velocity, on_floor))


func _clip_for(state: int, velocity: Vector3, on_floor: bool) -> String:
	var now: int = Time.get_ticks_msec()
	if now < _override_until_ms and not _override.is_empty() and not (_override_standing and (_moving or not on_floor)):
		return _override
	match state:
		GameTypes.MovementState.HOVER, GameTypes.MovementState.FLIGHT_CRUISE:
			if now < _loco_until_ms and _loco_clip.begins_with("takeoff"):
				return _loco_clip
			return _flight_clip_for(state, velocity)
		GameTypes.MovementState.FLIGHT_BOOST:
			return _flight_clip_for(state, velocity)
		GameTypes.MovementState.ICING_STALL:
			return "stall_tumble"
		GameTypes.MovementState.RAGDOLL:
			if _hit_phase == GameTypes.HitPhase.DOWN or _hit_phase == GameTypes.HitPhase.IMPACT:
				return _prefer("down_ground", "stall_tumble")
			if _hit_phase == GameTypes.HitPhase.GET_UP:
				return _prefer("get_up", "landing")
			return _prefer("tumble_back", "stall_tumble")
		GameTypes.MovementState.DOWNED:
			return _prefer("down_ground", "stall_tumble")
		GameTypes.MovementState.AERIAL_EXECUTION:
			return "aerial_exec_grab"
	if now < _loco_until_ms and not _loco_clip.is_empty():
		return _loco_clip
	if not on_floor and _guided_fall:
		return _prefer("hover_hero", "hover_idle")
	if not on_floor:
		return _prefer("freefall", "hover_idle")
	if Vector2(velocity.x, velocity.z).length() > 1.0:
		return "run_sprint"
	if _feet != null and _feet.get_slope_angle_deg() >= 10.0 and _has_clip("slope_stance"):
		return "slope_stance"
	if _idle_variant == 1 and _has_clip("idle_var_a"):
		return "idle_var_a"
	if _idle_variant == 2 and _has_clip("idle_var_b"):
		return "idle_var_b"
	return "idle_grounded"


func _prefer(primary: String, fallback: String) -> String:
	return primary if _has_clip(primary) else fallback


func _has_clip(clip: String) -> bool:
	return _player != null and _player.has_animation(clip)


func _play_mortal(velocity: Vector3, on_floor: bool) -> void:
	if _mortal_player == null:
		return
	var clip: String = "Jump" if not on_floor else ("Sprint" if Vector2(velocity.x, velocity.z).length() > 1.0 else "Idle")
	if _mortal_player.has_animation(clip) and _mortal_player.current_animation != clip:
		_mortal_player.play(clip)


func _update_petrel_thrusters(state: int, flying: bool) -> void:
	var flicker: float = 0.88 + 0.24 * sin(Time.get_ticks_msec() * 0.06)
	var boost: bool = state == GameTypes.MovementState.FLIGHT_BOOST or _dash_fx_active
	var cruise: bool = state == GameTypes.MovementState.FLIGHT_CRUISE
	var boots_on: bool = (flying or _dash_fx_active) and not _mortal_body.visible
	var boot_scale: float = (1.65 if boost else (1.15 if cruise else 0.72)) * flicker
	for cone: Node3D in _boot_flames:
		cone.visible = boots_on
		if boots_on:
			cone.scale = Vector3(1.0 + (0.2 if boost else 0.0), boot_scale, 1.0 + (0.2 if boost else 0.0))
	var palms_on: bool = (flying or _dash_fx_active) and not _mortal_body.visible
	var palm_scale: float = (1.25 if boost else (0.95 if cruise else 0.65)) * flicker
	for i: int in _palm_flames.size():
		var cone: Node3D = _palm_flames[i]
		# The palm that shoots is no jet.
		cone.visible = palms_on and not (_repulsor_fx_state == "fire" and _repulsor_fx_hand == (-1 if i == 0 else 1))
		if cone.visible:
			cone.scale = Vector3(1.0, palm_scale, 1.0)
	for i: int in _palm_glows.size():
		var active_hand: bool = (i == 0 and _repulsor_fx_hand < 0) or (i == 1 and _repulsor_fx_hand > 0) or _repulsor_fx_hand == 0
		var show_muzzle: bool = _repulsor_fx_state == "fire" and active_hand and not _mortal_body.visible
		_palm_glows[i].visible = show_muzzle
		if show_muzzle:
			_palm_glows[i].scale = Vector3.ONE * (1.25 * flicker)
	if _guard_shield != null and _guard_shield.visible:
		_guard_shield.scale = Vector3.ONE * (0.96 + 0.06 * sin(Time.get_ticks_msec() * 0.025))


func _set_base_clip(clip: String) -> void:
	var again: bool = _restart and clip == _override
	if clip.is_empty() or (clip == _base_clip and not again) or not _has_clip(clip):
		return
	_restart = false
	# Leaving a move takes its "out", entering the next one its "in"; the longer of the two wins.
	var leaving: float = float((_moves.get(_base_clip, {}) as Dictionary).get("out", 0.0))
	_base_clip = clip
	if _tree != null and _clip_slots.has(clip):
		_base_trans.xfade_time = maxf(_blend(clip, "in", 0.16), leaving if clip != _override else 0.0)
		_tree.set(&"parameters/base_trans/transition_request", _clip_slots[clip])
	elif _player != null:
		_player.play(clip)
