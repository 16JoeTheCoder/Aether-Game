class_name BossBase
extends CharacterBody3D

## Shared body of every titan: kit data, vitals, breakable plates, climbable hide, march, network sync and collapse.
## A boss is a BossKitResource plus a subclass that overrides _build_extras, _choose_attack and _perform.

const KEY_LAYER: int = 16
const HOT: Color = Color(1.0, 0.32, 0.06)
const SHARED: String = "res://assets/models/shared_attachments/"
const WARN: Color = Color(1.0, 0.2, 0.05)

## Things a boss breaks: whatever stands in a settlement, and whatever the crew built.
const SIEGE_GROUPS: Array[StringName] = [&"built_structure", &"outposts", &"compound_core", &"built_module"]
const SIEGE_CLIPS: Array[String] = ["slam", "smash", "sweep", "bite", "flurry", "punch", "roar"]
const SIEGE_RANGE_M: float = 70.0
## Ground speed of each gait clip at model scale 1: library clips on hips UAL_HIP_M high, own rigs as dressed.
const STRIDES: Dictionary = {"Walk": 1.0, "Jog_Fwd": 5.3, "Sprint": 8.1, "march": 1.0,
	"Armature|TRex_Walk": 2.0, "Armature|TRex_Run": 4.5, "Walk_Tall": 3.8, "Run_Tall": 7.2}
const UAL_HIP_M: float = 0.92

## Debug hitbox wireframe toggle (H in the test world). Shared so heroes & bosses draw simple capsule/box shapes.
static var debug_hitboxes: bool = false
static var _boss_missile_script: Script = null


## A patch of the titan that heroes can stand on. Hits pass through to the boss.
class Hide:
	extends AnimatableBody3D

	var boss: BossBase

	func apply_damage(payload: Dictionary) -> void:
		boss.apply_damage(payload)

	func get_hp() -> float:
		return boss.get_hp()

	func has_plate_at(at: Vector3) -> bool:
		return boss.has_plate_at(at)


@export var kit: BossKitResource

## Place in the roster. Keeps salvage ids of two titans apart.
var slot: int = 0
var hp_mult: float = 1.0
var _halo: MeshInstance3D
var _key: OmniLight3D

var _ascended: bool = false
var _phase: int = GameTypes.BossPhase.DORMANT
var _scale: float = 4.5
var _max_hp: float = 8500.0
var _hp: float = 8500.0
var _plate_hp: Array[float] = []
var _clock: float = 0.0
var _busy: float = 0.0
var _cooldowns: Dictionary = {}
var _action: String = ""
var _meltdown_left: float = 90.0
var _halted: bool = false
var _step_clock: float = 0.0
var _sync_clock: float = 0.0
var _remote: Transform3D
var _has_remote: bool = false

var _model: Node3D
var _player: AnimationPlayer
var _skeleton: Skeleton3D
var _materials: Array[ShaderMaterial] = []
var _plates: Array[Node3D] = []
var _hides: Array[Hide] = []
var _shape: CollisionShape3D
var _light: OmniLight3D
var _flash: float = 0.0
var _stagger: float = 0.0
var _kneel_left: float = 0.0
var _shred_mult: float = 0.0
var _shred_left: float = 0.0
var _home_lair: Vector3 = Vector3.INF
var _marching_to_settlement: bool = false
var _retreating_to_lair: bool = false
var _march_target: Vector3 = Vector3.ZERO
var _idle_no_hero_s: float = 0.0
var _march_damage_taken: float = 0.0
var _debug_mesh: MeshInstance3D
var _missile_seq: int = 0
var _siege_cd: float = 0.0
var _walk_speed: float = 0.0
var _hip_ratio: float = 1.0
var _travel_left: float = 0.0
var _travel_s: float = 1.0
var _travel_arc: float = 0.0
var _travel_from: Vector3 = Vector3.ZERO
var _travel_to: Vector3 = Vector3.ZERO
var _travel_kind: String = ""
var _travel_done: Callable
var _travel_sweep: Dictionary = {}
var _recent_lunge_ms: int = 0


func setup(ascended: bool = false, _world: WorldGenerator = null) -> void:
	_ascended = ascended


func _ready() -> void:
	add_to_group("boss")
	add_to_group("damageable")
	add_to_group("late_sync")
	collision_layer = 8
	collision_mask = 1
	floor_max_angle = deg_to_rad(70.0)
	floor_snap_length = 4.0
	_model = Identity.model(kit.model_path, Vector3(1.0, 1.9, 0.6), Color(0.35, 0.3, 0.3))
	add_child(_model)
	_materials = _dress_model()
	ArtStyle.dress(_model)
	if kit.clip_species.is_empty():
		_player = _model.find_child("AnimationPlayer", true, false) as AnimationPlayer
	else:
		var wanted: Array[String] = []
		for clip: String in kit.clip_map.values():
			if not wanted.has(clip):
				wanted.append(clip)
		_player = CreatureAnims.attach(_model, kit.clip_species, wanted)
	_skeleton = _model.find_child("Skeleton3D", true, false) as Skeleton3D
	if _player != null:
		_player.playback_default_blend_time = 0.5
		for clip: String in kit.looping_clips:
			if _player.has_animation(clip):
				_player.get_animation(clip).loop_mode = Animation.LOOP_LINEAR
	_build_extras()
	_build_contrast()
	Fx.smooth(self, get_children())
	for i: int in kit.plate_count:
		_plates.append(_model.find_child("Plate_%d" % i, true, false) as Node3D)
		_plate_hp.append(kit.plate_hp)
		PlateDebris.prepare_cracks(_plates[i])
	_shape = Fx.collider(CapsuleShape3D.new())
	add_child(_shape)
	for bone: String in kit.surface_bones:
		var hide: Hide = Hide.new()
		hide.boss = self
		hide.collision_layer = int(GameConfig.num("colossus_early_rise.climbable_anchor_layer", 2.0))
		hide.collision_mask = 0
		hide.sync_to_physics = false
		hide.top_level = true
		hide.add_to_group("boss_surface")
		hide.add_child(Fx.box_collider(Vector3.ONE))
		add_child(hide)
		add_collision_exception_with(hide)
		_hides.append(hide)
	_light = OmniLight3D.new()
	_light.light_color = kit.glow_color
	_light.omni_range = 42.0
	_light.light_energy = 5.0
	add_child(_light)
	_apply_size()
	if _skeleton != null and not kit.clip_species.is_empty():
		var hip: Vector3 = _skeleton.global_transform * _skeleton.get_bone_global_rest(_skeleton.find_bone("pelvis")).origin
		_hip_ratio = maxf(0.2, (hip.y - global_position.y) / UAL_HIP_M / (_scale * kit.model_factor))
	_build_debug_wireframe()
	_play("idle", 0.4)


static func set_debug_hitboxes(enabled: bool) -> void:
	debug_hitboxes = enabled
	Fx.ticker("Hitbox debug draw: %s" % ("ON" if enabled else "OFF"))


func _build_debug_wireframe() -> void:
	_debug_mesh = MeshInstance3D.new()
	_debug_mesh.name = "DebugHitboxWire"
	_debug_mesh.top_level = true
	_debug_mesh.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var mat: StandardMaterial3D = StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.albedo_color = Color(0.2, 1.0, 0.45)
	mat.no_depth_test = true
	_debug_mesh.material_override = mat
	_debug_mesh.visible = false
	add_child(_debug_mesh)


func _update_debug_wireframe() -> void:
	if _debug_mesh == null:
		return
	_debug_mesh.visible = debug_hitboxes and _phase != GameTypes.BossPhase.DORMANT
	if not _debug_mesh.visible:
		return
	var im: ImmediateMesh = _debug_mesh.mesh as ImmediateMesh
	if im == null:
		im = ImmediateMesh.new()
		_debug_mesh.mesh = im
	im.clear_surfaces()
	im.surface_begin(Mesh.PRIMITIVE_LINES)
	var cap: CapsuleShape3D = _shape.shape as CapsuleShape3D
	if cap != null:
		var c: Vector3 = _shape.global_position
		var r: float = cap.radius
		var hh: float = cap.height * 0.5
		for y_off: float in [-hh, 0.0, hh]:
			for s: int in 12:
				var a0: float = float(s) * TAU / 12.0
				var a1: float = float(s + 1) * TAU / 12.0
				im.surface_add_vertex(c + Vector3(cos(a0) * r, y_off, sin(a0) * r))
				im.surface_add_vertex(c + Vector3(cos(a1) * r, y_off, sin(a1) * r))
		for s: int in 4:
			var a: float = float(s) * TAU / 4.0
			im.surface_add_vertex(c + Vector3(cos(a) * r, -hh, sin(a) * r))
			im.surface_add_vertex(c + Vector3(cos(a) * r, hh, sin(a) * r))
	for anc: Vector3 in get_melee_anchors():
		var e: float = 0.85
		im.surface_add_vertex(anc - Vector3(e, 0, 0))
		im.surface_add_vertex(anc + Vector3(e, 0, 0))
		im.surface_add_vertex(anc - Vector3(0, e, 0))
		im.surface_add_vertex(anc + Vector3(0, e, 0))
		im.surface_add_vertex(anc - Vector3(0, 0, e))
		im.surface_add_vertex(anc + Vector3(0, 0, e))
	im.surface_end()


## Size-check audit verifying every boss has a simple capsule + bounded height/proportions (never mesh collision).
func audit_boss_size() -> Dictionary:
	var cap: CapsuleShape3D = _shape.shape as CapsuleShape3D if _shape != null else null
	var mesh_colliders: int = 0
	for found: Node in find_children("*", "CollisionShape3D", true, false):
		var cs: CollisionShape3D = found as CollisionShape3D
		if cs != null and (cs.shape is ConcavePolygonShape3D or cs.shape is ConvexPolygonShape3D):
			mesh_colliders += 1
	return {
		"boss_id": String(kit.boss_id),
		"capsule_radius": cap.radius if cap != null else 0.0,
		"capsule_height": cap.height if cap != null else 0.0,
		"bone_boxes": _hides.size(),
		"melee_anchors": get_melee_anchors().size(),
		"mesh_colliders": mesh_colliders,
		"valid": cap != null and cap.height >= 4.0 and cap.height <= 42.0 and cap.radius >= 0.8 and mesh_colliders == 0,
	}


func _apply_size() -> void:
	_scale = kit.ascended_scale if _ascended else kit.base_scale
	_max_hp = (kit.ascended_hp if _ascended else kit.base_hp) * EnemyBase._player_scaling("boss_hp") * hp_mult
	_hp = _max_hp
	var grow: float = _scale * kit.model_factor
	_model.scale = Vector3.ONE * grow
	var capsule: CapsuleShape3D = _shape.shape as CapsuleShape3D
	capsule.radius = 0.3 * grow
	capsule.height = 1.75 * grow
	_shape.position.y = 0.875 * grow
	set_meta("aim_height", 1.25 * grow)
	set_meta("reach", 0.42 * grow)
	_light.position = Vector3(0, 1.3, 0.6) * grow


## A backlight disc and a private key light keep the titan readable in every weather. Both stay on the camera's axis.
func _build_contrast() -> void:
	var glow: ShaderMaterial = ShaderMaterial.new()
	glow.shader = load("res://assets/shaders/boss_halo.gdshader") as Shader
	glow.set_shader_parameter("halo_color", kit.halo_color)
	var disc: QuadMesh = QuadMesh.new()
	disc.size = Vector2.ONE
	_halo = Fx.mesh(disc, glow)
	_halo.top_level = true
	_halo.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(_halo)
	for found: Node in _model.find_children("*", "VisualInstance3D", true, false):
		(found as VisualInstance3D).layers |= KEY_LAYER
	# Crisp dark silhouette outline so titans read cleanly against dimmed backgrounds without adding bloom.
	var outline: StandardMaterial3D = StandardMaterial3D.new()
	outline.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	outline.cull_mode = BaseMaterial3D.CULL_FRONT
	outline.grow = true
	outline.grow_amount = 0.035
	outline.albedo_color = Color(0.04, 0.02, 0.04, 1.0)
	for found: Node in _model.find_children("*", "MeshInstance3D", true, false):
		var mi: MeshInstance3D = found as MeshInstance3D
		if mi.material_overlay == null:
			mi.material_overlay = outline
	_key = OmniLight3D.new()
	_key.top_level = true
	_key.light_cull_mask = KEY_LAYER
	_key.light_color = Color(1.0, 0.95, 0.88)
	_key.light_energy = 3.2
	_key.light_specular = 0.2
	_key.omni_attenuation = 0.6
	_key.omni_range = 70.0
	add_child(_key)


func _aim_contrast() -> void:
	var camera: Camera3D = get_viewport().get_camera_3d()
	var tall: float = 1.8 * _scale * kit.model_factor
	var up: bool = _phase != GameTypes.BossPhase.DORMANT and _phase != GameTypes.BossPhase.COLLAPSE_MONUMENT
	_halo.visible = up and camera != null
	_key.visible = up
	if camera == null:
		return
	var middle: Vector3 = _model.global_position + Vector3.UP * tall * 0.55
	var away: Vector3 = (middle - camera.global_position).normalized()
	if absf(away.y) < 0.98:
		_halo.global_transform = Transform3D(Basis.looking_at(away).scaled(Vector3.ONE * tall * 2.3), middle + away * tall * 0.2)
	_key.global_position = middle - away * tall * 0.9 + Vector3.UP * tall * 0.45


# --- Shared titan moves --------------------------------------------------------------------------

## Plays `clip` so that its strike frame (`strike_s` into the clip) lands `delay` seconds from now: a slow wind-up,
## a quick swing, and `follow_s` later back to idle. Used by every titan.
func swing(clip: String, strike_s: float, delay: float, follow_s: float = 0.7) -> void:
	if not _has_clip(clip):
		return
	var kind: String = _action
	var named: String = str(kit.clip_map.get(clip, clip))
	var lead: float = minf(0.22, delay)
	var split: float = strike_s * 0.5 if delay > lead else 0.0
	var rate: Callable = func(value: float) -> void:
		if _player.current_animation == named:
			_player.play(named, -1.0, value)
	_play(clip, maxf(0.02, split / (delay - lead)) if delay > lead else strike_s / delay, true)
	if delay > lead:
		_later(delay - lead, kind, rate.bind((strike_s - split) / lead))
	_later(delay, kind, rate.bind(1.0))
	_later(delay + follow_s, kind, func() -> void:
		if _player.current_animation == named:
			_play("idle", 0.6))


## Freezes the kneel clip at `at_s` while the titan is down, for models without a real kneel.
func hold_kneel(at_s: float) -> void:
	if is_staggered() and _has_clip("kneel") and _player.current_animation == str(kit.clip_map.get("kneel", "kneel")) and _player.current_animation_position >= at_s:
		_player.speed_scale = 0.0


## True for titans on the shared humanoid rig, whose raw Hit_Knockback / Death clips lay them flat on the floor.
func _is_humanoid_titan() -> bool:
	return kit != null and not kit.clip_species.is_empty()


static func _is_flat_clip(clip: String) -> bool:
	var lower: String = clip.to_lower()
	return lower.contains("death") or lower.contains("knockback") or lower.contains("topple")


## Picks an upright knee-drop or braced idle whenever the requested clip would drop a humanoid titan flat.
func _upright_clip(preferred: String) -> String:
	if _is_humanoid_titan() and _is_flat_clip(str(kit.clip_map.get(preferred, preferred))):
		if _has_clip("kneel") and not _is_flat_clip(str(kit.clip_map.get("kneel", "kneel"))):
			return "kneel"
		if _has_clip("idle"):
			return "idle"
	return preferred


## Keeps a staggered humanoid titan braced forward in its knee-drop instead of looking like it is lying down.
func _update_stagger_lean(delta: float) -> void:
	if _model == null:
		return
	var lean: float = deg_to_rad(10.0) if _is_humanoid_titan() and is_staggered() and not is_down() else 0.0
	_model.rotation.x = lerp_angle(_model.rotation.x, lean, 1.0 - exp(-6.0 * delta))


## What a charge breaks where it ends. Heroes were already hit once by the sweep on the way.
func trample(radius: float, damage: float, push: float, tag: String) -> void:
	VfxManager.explosion(global_position, radius * 0.7)
	VfxManager.shake_at(global_position, 0.85, radius * 9.0)
	if NetProtocol.is_server_authority():
		var groups: Array[StringName] = [&"built_module", &"built_structure", &"outposts", &"compound_core", &"enemies"]
		Fx.blast(get_tree(), groups, global_position, radius, damage, push, 0, tag)


## A hand goes up, and the spell leaves it `release` seconds later.
func _cast(release: float) -> void:
	_play("roar", 0.53 / release, true)
	_later(release, _action, _play.bind("cast", 0.7, true))
	_later(release + 0.7, _action, _play.bind("idle", 0.6))


# --- For subclasses ------------------------------------------------------------------------------

func _dress_model() -> Array[ShaderMaterial]:
	return SurfaceKit.dress(_model, SurfaceKit.TITAN)


## Adds sockets, plates and effects before the shared setup looks for them.
func _build_extras() -> void:
	pass


## Hangs a shared attachment on a real bone. Offsets and tilts are written in the upright model's own axes.
func _mount(spec: Array, part: String) -> Node3D:
	var model: Node3D = Identity.model(part if part.begins_with("res://") else "%s%s_lod0.glb" % [SHARED, part], Vector3.ONE, kit.glow_color)
	var tilt: Vector3 = spec[2]
	var wanted: Transform3D = Transform3D(Basis.from_euler(tilt * (PI / 180.0)).scaled(Vector3.ONE * float(spec[3])), spec[1])
	var bone: int = _skeleton.find_bone(spec[0]) if _skeleton != null else -1
	if bone < 0:
		_model.add_child(model)
		model.transform = wanted.translated(Vector3.UP * 1.2)
		return model
	var mount: BoneAttachment3D = BoneAttachment3D.new()
	mount.bone_name = spec[0]
	_skeleton.add_child(mount)
	mount.add_child(model)
	var rest: Transform3D = _skeleton.get_bone_global_rest(bone)
	model.transform = rest.affine_inverse() * wanted.translated(rest.origin)
	return model


## Host only: picks the next move by calling _rpc_attack.
func _choose_attack() -> void:
	pass


## Plays a move on every peer. Damage goes through _strike and _burn_line, which only act on the host.
func _perform(_kind: String, _at: Vector3) -> void:
	pass


func _tick_attacks(_delta: float) -> void:
	pass


## Extra damage the open hide takes, or less while a ward is up.
func _damage_mult() -> float:
	return 1.0


## A hurled salvage core has just hit, on every peer.
func _on_interrupted() -> void:
	pass


func _on_fallen(_direction: Vector3) -> void:
	pass


func _footfall() -> void:
	VfxManager.sound("boss_step", global_position)
	VfxManager.dust(global_position, 6.0)
	VfxManager.shake_at(global_position, 0.5, 90.0)
	if NetProtocol.is_server_authority():
		var groups: Array[StringName] = [&"enemies", &"built_module", &"built_structure", &"outposts"]
		Fx.blast(get_tree(), groups, global_position, 5.0, 60.0, 16.0, 0, "boss_step")


## Ends whatever is being channelled: called on interrupts and on the collapse.
func _cancel_attacks() -> void:
	pass


func get_kit() -> BossKitResource:
	return kit


func _director() -> RunDirector:
	return get_tree().get_first_node_in_group("run_director") as RunDirector


# --- API -----------------------------------------------------------------------------------------

func is_ascended() -> bool:
	return _ascended


func get_boss_phase() -> int:
	return _phase


func get_hp() -> float:
	return _hp


func get_max_hp() -> float:
	return _max_hp


## Sandbox difficulty knob: scales the titan's health pool after it spawns.
func scale_sandbox_hp(mult: float) -> void:
	if mult <= 0.0:
		return
	_max_hp = maxf(1.0, _max_hp * mult)
	_hp = _max_hp
	_emit_hp()


func is_down() -> bool:
	return _phase == GameTypes.BossPhase.COLLAPSE_MONUMENT


func is_fighting() -> bool:
	return _phase != GameTypes.BossPhase.DORMANT and not is_down()


## True when a loose object is up against the body, whatever its height.
func touches(at: Vector3, margin: float) -> bool:
	var base: Vector3 = _shape.global_position
	var capsule: CapsuleShape3D = _shape.shape as CapsuleShape3D
	return Vector2(at.x - base.x, at.z - base.z).length() < capsule.radius + margin and absf(at.y - base.y) < capsule.height * 0.5 + margin


## Where the model looks, for a camera.
func get_facing() -> float:
	return _model.global_rotation.y


## A clip for a scene. Picture only, and never over an attack or a fall.
func act(clip: String) -> void:
	if _phase == GameTypes.BossPhase.SKY_TEAR_INTRO:
		_play(clip, 0.6, true)


func get_visual_scale() -> float:
	return _scale


## How much room the body takes in a picture: its height, or most of its length for one on four legs.
func get_body_size() -> float:
	var tall: float = 1.75 * _scale * kit.model_factor
	if _skeleton == null:
		return tall
	var span: AABB = AABB()
	for bone: int in _skeleton.get_bone_count():
		var at: Vector3 = _model.global_transform.affine_inverse() * (_skeleton.global_transform * _skeleton.get_bone_global_rest(bone).origin)
		span = AABB(at, Vector3.ZERO) if bone == 0 else span.expand(at)
	span.size *= _model.global_basis.get_scale()
	return maxf(tall, maxf(span.size.y * 1.1, maxf(span.size.x, span.size.z) * 0.6))


## Seconds until the finale takes the island with it. Only the last boss carries that clock.
func get_meltdown_left() -> float:
	return _meltdown_left if _has_meltdown() else 0.0


func _has_meltdown() -> bool:
	return kit.boss_id == RunRules.FINAL_BOSS and _phase == GameTypes.BossPhase.PHASE_3_CORE_MELTDOWN


func get_display_name() -> String:
	return kit.ascended_name if _ascended else kit.display_name


func get_plates_remaining() -> int:
	return _plate_hp.filter(func(hp: float) -> bool: return hp > 0.0).size()


func has_plate_at(at: Vector3) -> bool:
	return _plate_near(at) >= 0


## Seals that still hold, or the heart once they are gone.
func get_weak_points() -> Array[Vector3]:
	var out: Array[Vector3] = []
	for i: int in _plate_hp.size():
		if _plate_hp[i] > 0.0:
			out.append(get_socket_position("Socket_Plate%d" % i))
	if out.is_empty():
		out.append(Fx.center(self))
	return out


## Fixed melee anchor points on the titan so melee heroes lock on, lunge, strike and get thrown clear.
func get_melee_anchors() -> Array[Vector3]:
	var out: Array[Vector3] = []
	var grow: float = _scale * kit.model_factor
	if _skeleton != null:
		for bone_name: String in ["spine_03", "upperarm_l", "upperarm_r", "Head"]:
			var b: int = _skeleton.find_bone(bone_name)
			if b >= 0:
				var p: Vector3 = (_skeleton.global_transform * _skeleton.get_bone_global_pose(b)).origin
				out.append(p)
	if out.is_empty():
		var base: Vector3 = _model.global_position
		var fwd: Vector3 = Vector3(sin(_model.rotation.y), 0.0, cos(_model.rotation.y))
		var side: Vector3 = fwd.cross(Vector3.UP).normalized()
		out.append(base + Vector3.UP * (1.05 * grow) + fwd * (0.35 * grow))
		out.append(base + Vector3.UP * (1.25 * grow) + side * (0.45 * grow))
		out.append(base + Vector3.UP * (1.25 * grow) - side * (0.45 * grow))
		out.append(base + Vector3.UP * (1.55 * grow))
	return out


func get_nearest_melee_anchor(from: Vector3) -> Dictionary:
	var anchors: Array[Vector3] = get_melee_anchors()
	var best_idx: int = -1
	var best_pos: Vector3 = Fx.center(self)
	var best_d: float = INF
	for i: int in anchors.size():
		var d: float = anchors[i].distance_to(from)
		if d < best_d:
			best_d = d
			best_idx = i
			best_pos = anchors[i]
	return {"index": best_idx, "pos": best_pos, "dist": best_d}


## Host-validated melee lunge strike against a fixed anchor point: ~2x damage, fast armor break, throws hero clear.
@rpc("any_peer", "call_local", "reliable")
func request_melee_lunge(peer_id: int, anchor_idx: int, base_damage: float, tag: String = "melee_anchor_strike") -> void:
	if not NetProtocol.is_server_authority() or is_down():
		return
	var anchors: Array[Vector3] = get_melee_anchors()
	if anchors.is_empty():
		return
	var idx: int = clampi(anchor_idx, 0, anchors.size() - 1)
	var anchor_pos: Vector3 = anchors[idx]
	var max_reach: float = GameConfig.num("combat_pass9.melee_lunge_kneel_range_m", 34.0) if is_staggered() else GameConfig.num("combat_pass9.melee_lunge_range_m", 24.0)
	var net: NetManager = get_tree().get_first_node_in_group("net_manager") as NetManager
	var hero: Node3D = net.get_hero(peer_id) if net != null else null
	if hero != null and hero.global_position.distance_to(anchor_pos) > max_reach + 14.0:
		return
	_recent_lunge_ms = Time.get_ticks_msec()
	var dmg_mult: float = GameConfig.num("combat_pass9.melee_boss_damage_mult", 2.0)
	var armor_mult: float = GameConfig.num("combat_pass9.melee_boss_armor_mult", 2.5)
	if hero != null and hero.has_method("get_combat"):
		var combat: Node = hero.call("get_combat") as Node
		if combat != null and combat.has_method("has_boss_tool") and bool(combat.call("has_boss_tool", "prism_lens")):
			armor_mult *= 1.35
	var hit_pos: Vector3 = anchor_pos
	var plate_idx: int = _plate_near(anchor_pos)
	if plate_idx < 0:
		# Melee anchor lunges break the nearest intact plate rapidly!
		var best_p: int = -1
		var best_d: float = INF
		for i: int in _plate_hp.size():
			if _plate_hp[i] > 0.0:
				var d: float = get_socket_position("Socket_Plate%d" % i).distance_to(anchor_pos)
				if d < best_d:
					best_d = d
					best_p = i
		if best_p >= 0 and best_d < kit.plate_reach_m * 2.4:
			plate_idx = best_p
			hit_pos = get_socket_position("Socket_Plate%d" % best_p)
	var final_damage: float = base_damage * (armor_mult if plate_idx >= 0 else dmg_mult)
	apply_damage({
		"amount": final_damage,
		"source_peer_id": peer_id,
		"hit_position": hit_pos,
		"source_tag": tag,
		"impulse": Vector3.ZERO,
	})
	add_stagger(base_damage * 0.45)
	var away: Vector3 = (hero.global_position - global_position) if hero != null else Vector3.BACK
	away.y = 0.0
	away = away.normalized() if away.length_squared() > 0.01 else Vector3.BACK
	var eject_vel: Vector3 = away * GameConfig.num("combat_pass9.melee_eject_speed", 22.0) + Vector3.UP * 11.0
	_rpc_lunge_eject.rpc(peer_id, anchor_pos, eject_vel)


@rpc("authority", "call_local", "reliable")
func _rpc_lunge_eject(peer_id: int, hit_pos: Vector3, eject_vel: Vector3) -> void:
	Fx.pulse(get_parent(), hit_pos, 4.2, kit.glow_color, 0.32, true)
	VfxManager.spark(hit_pos, eject_vel.normalized(), Color(1.0, 0.85, 0.4), 18)
	VfxManager.sound("slam", hit_pos)
	var net: NetManager = get_tree().get_first_node_in_group("net_manager") as NetManager
	var hero: Node3D = net.get_hero(peer_id) if net != null else null
	if hero != null and hero.has_method("is_local") and bool(hero.call("is_local")) and hero is CharacterBody3D:
		(hero as CharacterBody3D).velocity = eject_vel


# --- Stagger & Boss Brains (Pass 9) --------------------------------------------------------------

func is_staggered() -> bool:
	return _kneel_left > 0.0


func get_stagger_ratio() -> float:
	return clampf(_stagger / maxf(1.0, _stagger_threshold()), 0.0, 1.0)


func _stagger_threshold() -> float:
	var base: float = GameConfig.num("combat_pass9.stagger_base_threshold", 420.0)
	return base * EnemyBase._player_scaling("boss_hp")


func add_stagger(amount: float) -> void:
	if not NetProtocol.is_server_authority() or is_down() or is_staggered() or amount <= 0.0:
		return
	_stagger += amount
	if _stagger >= _stagger_threshold():
		_stagger = 0.0
		_rpc_stagger_kneel.rpc(GameConfig.num("combat_pass9.stagger_kneel_s", 6.5))


## Dodging a boss heavy attack rewards stagger build-up so skilful play opens the melee window.
func on_heavy_dodged() -> void:
	add_stagger(GameConfig.num("combat_pass9.stagger_dodge_bonus", 85.0))


@rpc("authority", "call_local", "reliable")
func _rpc_stagger_kneel(duration_s: float) -> void:
	_kneel_left = duration_s
	_busy = maxf(_busy, duration_s)
	_action = ""
	_cancel_attacks()
	_play(_upright_clip("kneel"), 0.65, true)
	Fx.pulse(get_parent(), Fx.center(self), 16.0, Color(1.0, 0.85, 0.35), 0.7, true)
	VfxManager.sound("boss_roar", Fx.center(self))
	if NetProtocol.is_server_authority():
		Fx.ticker("%s staggered to a knee! Lunge in for heavy melee damage!" % get_display_name())


## 3D aim-ahead prediction (leads X, Y and Z with bounded slight error so flyers can dodge by turning).
func predict_target_pos(target: Node3D, proj_speed: float, error_m: float = -1.0) -> Vector3:
	if target == null:
		return global_position
	var pos: Vector3 = Fx.center(target)
	var vel: Vector3 = (target as CharacterBody3D).velocity if target is CharacterBody3D else Vector3.ZERO
	var dist: float = pos.distance_to(Fx.center(self))
	var tof: float = clampf(dist / maxf(8.0, proj_speed), 0.1, 1.65)
	var err: float = error_m if error_m >= 0.0 else GameConfig.num("combat_pass9.boss_lead_error_m", 1.5)
	var jitter: Vector3 = Vector3(randf_range(-err, err), randf_range(-err * 0.5, err * 0.5), randf_range(-err, err))
	return pos + vel * tof + jitter


func is_target_airborne(target: Node3D) -> bool:
	if target == null:
		return false
	if target.has_method("is_flying") and bool(target.call("is_flying")):
		return true
	return target.global_position.y > _height_at(target.global_position) + 3.0


func has_nearby_melee_lunge() -> bool:
	return Time.get_ticks_msec() - _recent_lunge_ms < 2200


## Fires a limited-turn homing missile (can be out-turned by boosting, LOS-broken, shot down, or parried).
func fire_homing_missile(from: Vector3, target: Node3D, speed: float = -1.0, turn_rate: float = -1.0, damage: float = -1.0) -> void:
	if target == null or get_parent() == null:
		return
	if _boss_missile_script == null and ResourceLoader.exists("res://scripts/ai/boss_missile.gd"):
		_boss_missile_script = load("res://scripts/ai/boss_missile.gd") as Script
	if _boss_missile_script == null:
		return
	var spd: float = speed if speed > 0.0 else GameConfig.num("combat_pass9.boss_missile_speed", 34.0)
	var turn: float = turn_rate if turn_rate > 0.0 else GameConfig.num("combat_pass9.boss_missile_turn_rad_s", 2.1)
	var dmg: float = damage if damage > 0.0 else GameConfig.num("combat_pass9.boss_missile_damage", 48.0)
	var aim_pos: Vector3 = predict_target_pos(target, spd, 0.8)
	var launch: Vector3 = ((aim_pos - from).normalized() + Vector3.UP * 0.25).normalized() * spd
	_missile_seq += 1
	var missile: Node3D = _boss_missile_script.new() as Node3D
	missile.name = "%s_Missile_%d" % [name, _missile_seq]
	missile.call("setup", self, target, launch, spd, turn, dmg)
	get_parent().add_child(missile)
	missile.global_position = from
	missile.reset_physics_interpolation()
	VfxManager.sound("missile", from)


## Timed swat against melee lungers: telegraphed >= 0.85 s ahead with punish window after.
func perform_melee_swat(target_pos: Vector3, kind: String = "swat") -> void:
	_busy = 2.4
	_play("sweep", 1.15, true)
	var dir: Vector3 = (target_pos - global_position)
	dir.y = 0.0
	var hit_at: Vector3 = global_position + (dir.normalized() if dir.length_squared() > 0.01 else Vector3.FORWARD) * minf(9.0, maxf(4.0, dir.length()))
	hit_at.y = _height_at(hit_at)
	warn_ground(hit_at, 8.5, 0.9)
	_later(0.9, kind, func() -> void:
		VfxManager.explosion(hit_at, 6.0)
		VfxManager.shake_at(hit_at, 0.75, 70.0)
		var heroes_before: Array[Node3D] = Fx.near(get_tree(), &"heroes", hit_at, 15.0)
		var hit_any: bool = not Fx.near(get_tree(), &"heroes", hit_at, 8.5).is_empty()
		_strike(hit_at, 8.5, 110.0, 32.0, "boss_swat")
		if not hit_any and not heroes_before.is_empty():
			on_heavy_dodged())


# --- Errands: marching on a settlement, laying siege, walking home --------------------------------

func is_marching_on_settlement() -> bool:
	return _marching_to_settlement and not is_down()


func get_march_target() -> Vector3:
	return _march_target


func get_home_lair() -> Vector3:
	return _home_lair


func set_home_lair(pos: Vector3) -> void:
	_home_lair = pos


## Host: walk to a settlement and take it apart. Without a target the nearest one that may fall is picked.
func begin_settlement_march(to: Vector3 = Vector3.INF) -> void:
	if not NetProtocol.is_server_authority() or is_down():
		return
	var target: Vector3 = to if to != Vector3.INF else _pick_settlement_target()
	if target == Vector3.INF:
		return
	_march_damage_taken = 0.0
	_rpc_errand.rpc(true, false, target)
	if to == Vector3.INF:
		Fx.ticker("%s is marching on a settlement! Intercept it on the map!" % get_display_name())


@rpc("authority", "call_local", "reliable")
func _rpc_errand(marching: bool, retreating: bool, target: Vector3) -> void:
	_marching_to_settlement = marching
	_retreating_to_lair = retreating
	_march_target = target


## Outposts fall first. The village is only picked once none stands and the run is half an hour old.
func _pick_settlement_target() -> Vector3:
	var best: Vector3 = Vector3.INF
	var best_d: float = INF
	for node: Node in get_tree().get_nodes_in_group("outposts"):
		var op: OutpostController = node as OutpostController
		if op != null and op.is_reclaimed() and op.global_position.distance_squared_to(global_position) < best_d:
			best_d = op.global_position.distance_squared_to(global_position)
			best = op.global_position
	if best != Vector3.INF:
		return best
	var director: RunDirector = _director()
	return Vector3.ZERO if director != null and director.get_elapsed_s() >= GameConfig.num("combat_pass9.boss_village_min_elapsed_s", 1800.0) else Vector3.INF


func _retreat_to_lair() -> void:
	_march_damage_taken = 0.0
	_rpc_errand.rpc(false, true, _home_lair)
	Fx.ticker("%s turns back toward its lair." % get_display_name())


func _feel_march_damage(amount: float) -> void:
	if not _marching_to_settlement:
		return
	_march_damage_taken += amount
	if _march_damage_taken >= _max_hp * GameConfig.num("combat_pass9.boss_march_retreat_hp_ratio", 0.15):
		_retreat_to_lair()


func _run_errand(target: Node3D, delta: float) -> void:
	if _retreating_to_lair:
		if _flat_distance(_home_lair) < 18.0:
			_rpc_errand.rpc(false, false, _home_lair)
			_idle_no_hero_s = 0.0
			if target == null and _director() != null and not _director().is_sandbox():
				_director().put_boss_to_sleep(self)
	elif _marching_to_settlement:
		if _flat_distance(_march_target) < 20.0 and _siege_prey() == null:
			var next: Vector3 = _pick_settlement_target()
			if next == Vector3.INF or next == _march_target:
				_retreat_to_lair()
			else:
				_rpc_errand.rpc(true, false, next)
	else:
		_idle_no_hero_s = 0.0 if target != null else _idle_no_hero_s + delta
		if _idle_no_hero_s >= GameConfig.num("combat_pass9.boss_march_idle_s", 25.0):
			_idle_no_hero_s = 0.0
			begin_settlement_march()
			if not _marching_to_settlement:
				_retreat_to_lair()


## The nearest thing still standing in the settlement this boss came for.
func _siege_prey() -> Node3D:
	if not _marching_to_settlement or _flat_distance(_march_target) > SIEGE_RANGE_M:
		return null
	var best: Node3D = null
	var best_d: float = INF
	for group: StringName in SIEGE_GROUPS:
		for prey: Node3D in Fx.near(get_tree(), group, _march_target, SIEGE_RANGE_M):
			var d: float = _flat_distance(prey.global_position) - float(prey.get_meta("reach", 0.0))
			if d < best_d and is_standing(prey):
				best = prey
				best_d = d
	return best


## True while a building, outpost, core or module can still be broken.
static func is_standing(prey: Node3D) -> bool:
	if prey is StructureController:
		return (prey as StructureController).current_state in ["intact", "damaged"]
	if prey is OutpostController:
		return (prey as OutpostController).is_reclaimed()
	if prey is CompoundCore:
		return not (prey as CompoundCore).is_destroyed()
	return true


## Buildings are attacked on their own clock, so a settlement burns whether or not a hero is there to see it.
func _try_siege() -> bool:
	if _siege_cd > 0.0 or is_staggered():
		return false
	var prey: Node3D = _siege_prey()
	if prey == null or _flat_distance(prey.global_position) > 16.0 + float(prey.get_meta("reach", 0.0)):
		return false
	_siege_cd = GameConfig.num("survival.siege_interval_s", 4.0)
	_rpc_attack.rpc("siege", prey.global_position)
	return true


func _perform_siege(at: Vector3) -> void:
	_busy = 2.4
	for clip: String in SIEGE_CLIPS:
		if _has_clip(clip):
			_play(clip, 1.0, true)
			break
	warn_ground(at, 8.0, 1.0)
	_later(1.0, "siege", func() -> void:
		VfxManager.explosion(at, 6.0)
		VfxManager.shake_at(at, 0.8, 90.0)
		if NetProtocol.is_server_authority():
			Fx.blast(get_tree(), SIEGE_GROUPS, at, 8.0, GameConfig.num("survival.siege_damage", 220.0), 0.0, 0, "boss_siege")
			var crew: Array[StringName] = [&"heroes", &"enemies"]
			Fx.blast(get_tree(), crew, at, 8.0, 90.0, 26.0, 0, "boss_siege"))


func _flat_distance(to: Vector3) -> float:
	return Vector2(to.x - global_position.x, to.z - global_position.z).length()


func get_socket_position(socket: String) -> Vector3:
	var found: Node3D = _model.find_child(socket, true, false) as Node3D
	return found.global_position if found != null else Fx.center(self)


# --- Awakening -----------------------------------------------------------------------------------

func awaken(ascended: bool) -> void:
	_ascended = ascended
	_apply_size()
	_phase = GameTypes.BossPhase.SKY_TEAR_INTRO
	var seconds: float = GameConfig.num("boss_colossus.sky_tear_intro_duration_s", 4.0)
	_model.position.y = -1.8 * _scale * kit.model_factor
	create_tween().tween_property(_model, "position:y", 0.0, seconds * 0.8).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)
	_play("roar", 0.4, true)
	_set_heat(1.6)
	GameEvents.boss_awakened.emit(_ascended, global_position)
	_emit_hp()
	get_tree().create_timer(seconds).timeout.connect(_begin_march)


## What a peer that joins mid-fight has to know about this boss.
func get_join_state() -> Dictionary:
	return {"phase": _phase, "hp": _hp, "plates": _plate_hp, "meltdown": _meltdown_left, "home": _home_lair, "marching": _marching_to_settlement, "retreating": _retreating_to_lair, "target": _march_target}


func join_in_progress(ascended: bool, state: Dictionary) -> void:
	_ascended = ascended
	_apply_size()
	_phase = int(state["phase"])
	_hp = float(state["hp"])
	_plate_hp.assign(state["plates"])
	for i: int in _plate_hp.size():
		if _plates[i] != null:
			_plates[i].visible = _plate_hp[i] > 0.0
	_meltdown_left = float(state["meltdown"])
	_home_lair = state["home"]
	_rpc_errand(bool(state["marching"]), bool(state["retreating"]), state["target"])
	if _phase == GameTypes.BossPhase.SKY_TEAR_INTRO:
		_begin_march()
	GameEvents.boss_awakened.emit(_ascended, global_position)
	_emit_hp()


func _begin_march() -> void:
	if _phase == GameTypes.BossPhase.SKY_TEAR_INTRO:
		_phase = GameTypes.BossPhase.PHASE_1_ARMORED_MARCH
		_emit_hp()


## Allows tests or instant-engage lairs to end the intro roar and enter Phase 1 immediately.
func begin_fight_now() -> void:
	_begin_march()


func _emit_hp() -> void:
	GameEvents.boss_hp_changed.emit(_hp, _max_hp, _phase, get_plates_remaining())


func _set_heat(value: float) -> void:
	for mat: ShaderMaterial in _materials:
		mat.set_shader_parameter("heat", value)


# --- Damage --------------------------------------------------------------------------------------

func apply_damage(payload: Dictionary) -> void:
	if not NetProtocol.is_server_authority() or _phase == GameTypes.BossPhase.COLLAPSE_MONUMENT or _phase == GameTypes.BossPhase.SKY_TEAR_INTRO:
		return
	var amount: float = float(payload.get("amount", 0.0))
	if amount <= 0.0 or int(payload.get("source_peer_id", 0)) == 0:
		return
	var source_tag: String = str(payload.get("source_tag", ""))
	if _shred_left > 0.0 and _shred_mult > 0.0:
		amount *= (1.0 + _shred_mult)
	var at: Vector3 = payload.get("hit_position", global_position)
	var plate: int = _plate_near(at)
	if plate >= 0:
		var plate_dmg: float = amount * (1.45 if source_tag == "keel_beam" else 1.0)
		_plate_hp[plate] -= plate_dmg
		_feel_march_damage(plate_dmg)
		if _plate_hp[plate] <= 0.0:
			_rpc_break_plate.rpc(plate)
	else:
		if _phase == GameTypes.BossPhase.PHASE_3_CORE_MELTDOWN:
			amount *= 1.5
		amount *= _damage_mult()
		if is_staggered():
			amount *= GameConfig.num("combat_pass9.stagger_kneel_damage_mult", 1.6)
		_hp = maxf(0.0, _hp - amount)
		_feel_march_damage(amount)
		var stag_mult: float = 0.45 if source_tag in ["storm_hammer", "hammer_recall", "impact_web", "taser_web", "web_ball", "zip_kick", "double_tether", "melee_anchor_strike", "ring_saw", "keel_beam", "unibooster_drill"] else 0.22
		add_stagger(amount * stag_mult)
	_rpc_vitals.rpc(_hp, _plate_hp)
	if _hp <= 0.0:
		_rpc_collapse.rpc(Vector3(global_position.x, 0, global_position.z).normalized())
	elif _hp < _max_hp * GameConfig.num("boss_colossus.phase_3_hp_ratio", 0.3) and _phase != GameTypes.BossPhase.PHASE_3_CORE_MELTDOWN:
		_rpc_phase.rpc(GameTypes.BossPhase.PHASE_3_CORE_MELTDOWN)
	elif _hp < _max_hp * GameConfig.num("boss_colossus.phase_2_hp_ratio", 0.65) and _phase == GameTypes.BossPhase.PHASE_1_ARMORED_MARCH:
		_rpc_phase.rpc(GameTypes.BossPhase.PHASE_2_SKY_BREAKER)


func apply_knockback(_impulse: Vector3) -> void:
	pass


## Host-authoritative armor shred (Unibeam); synced to late joiners and persisted in saves.
func apply_armor_shred(pct: float, duration_s: float) -> void:
	if pct <= 0.0 or duration_s <= 0.0 or not is_inside_tree():
		return
	if NetProtocol.is_server_authority():
		_rpc_set_shred.rpc(clampf(pct, 0.0, 0.75), clampf(duration_s, 0.5, 20.0))
	else:
		_rpc_request_shred.rpc_id(1, pct, duration_s)


@rpc("any_peer", "call_local", "reliable")
func _rpc_request_shred(pct: float, duration_s: float) -> void:
	if NetProtocol.is_server_authority():
		_rpc_set_shred.rpc(clampf(pct, 0.0, 0.75), clampf(duration_s, 0.5, 20.0))


@rpc("authority", "call_local", "reliable")
func _rpc_set_shred(pct: float, duration_s: float) -> void:
	_shred_mult = maxf(_shred_mult, pct)
	_shred_left = maxf(_shred_left, duration_s)


func get_armor_shred() -> float:
	return _shred_mult if _shred_left > 0.0 else 0.0


func sync_peer(peer_id: int) -> void:
	if NetProtocol.is_server_authority() and _shred_left > 0.0:
		_rpc_set_shred.rpc_id(peer_id, _shred_mult, _shred_left)


func get_save() -> Dictionary:
	if _shred_left <= 0.0:
		return {}
	return {"shred_mult": _shred_mult, "shred_left": _shred_left}


func load_save(data: Dictionary) -> void:
	if data.has("shred_mult") and data.has("shred_left"):
		_shred_mult = clampf(float(data["shred_mult"]), 0.0, 0.75)
		_shred_left = clampf(float(data["shred_left"]), 0.0, 20.0)


func _plate_near(at: Vector3) -> int:
	var best: int = -1
	var best_d: float = kit.plate_reach_m
	for i: int in _plate_hp.size():
		if _plate_hp[i] <= 0.0:
			continue
		var d: float = get_socket_position("Socket_Plate%d" % i).distance_to(at)
		if d < best_d:
			best = i
			best_d = d
	return best


@rpc("authority", "call_local", "unreliable_ordered")
func _rpc_vitals(hp: float, plate_hp: Array[float]) -> void:
	_hp = hp
	_plate_hp = plate_hp.duplicate()
	for i: int in mini(_plates.size(), _plate_hp.size()):
		PlateDebris.show_damage(_plates[i], 1.0 - _plate_hp[i] / kit.plate_hp)
	_flash = 1.0
	_emit_hp()


@rpc("authority", "call_local", "reliable")
func _rpc_phase(phase: int) -> void:
	_phase = phase
	_set_heat(1.5 if phase == GameTypes.BossPhase.PHASE_2_SKY_BREAKER else 2.4)
	_play(_upright_clip("stagger"), 0.35, true)
	_busy = 1.2
	Fx.pulse(get_parent(), Fx.center(self), 30.0, kit.glow_color, 0.9, true)
	VfxManager.sound("boss_roar", Fx.center(self))
	if phase == GameTypes.BossPhase.PHASE_3_CORE_MELTDOWN:
		_meltdown_left = GameConfig.num("boss_colossus.phase_3_meltdown_countdown_s", 90.0)
	_emit_hp()


@rpc("authority", "call_local", "reliable")
func _rpc_break_plate(index: int) -> void:
	_plate_hp[index] = 0.0
	var at: Vector3 = get_socket_position("Socket_Plate%d" % index)
	var out: Vector3 = (at - Fx.center(self)).normalized()
	var wide: float = kit.plate_reach_m * 0.6
	PlateDebris.drop(null, Transform3D(Basis.looking_at(out if absf(out.y) < 0.99 else Vector3.FORWARD), at + out * 0.6),
		out * 9.0 + Vector3.UP * 5.0, out.cross(Vector3.UP) * 2.0, Vector3(wide, wide * 0.3, wide * 0.8))
	if _plates[index] != null:
		_plates[index].visible = false
	var gore: GameTypes.GorePayload = GameTypes.GorePayload.new()
	gore.position = at
	gore.direction = (at - Fx.center(self)).normalized() + Vector3.UP * 0.5
	gore.intensity = 3.0
	gore.is_boss_magma = true
	gore.gib_count = 10
	PhysicsImpactBus.request_gore(gore)
	GameEvents.boss_armor_plate_dropped.emit(index, at)
	Fx.spike(get_tree(), "plate_break")
	var core: SuperChargeCore = SuperChargeCore.new()
	core.setup(slot * 10 + index)
	get_parent().add_child(core)
	core.global_position = at + (at - Fx.center(self)).normalized() * 2.0
	core.linear_velocity = (at - Fx.center(self)).normalized() * 9.0 + Vector3.UP * 6.0
	_play(_upright_clip("stagger"), 0.5, true)
	_emit_hp()


## Test world: knocks off the first seal that still holds.
func break_next_plate() -> void:
	for i: int in _plate_hp.size():
		if _plate_hp[i] > 0.0:
			_rpc_break_plate.rpc(i)
			return


## Test world and smoke test: straight to the next phase, or to the collapse from the last one.
func skip_phase() -> void:
	var left: float = {GameTypes.BossPhase.PHASE_1_ARMORED_MARCH: 0.64, GameTypes.BossPhase.PHASE_2_SKY_BREAKER: 0.29, GameTypes.BossPhase.PHASE_3_CORE_MELTDOWN: 0.0}.get(_phase, 1.0)
	if left < 1.0:
		_hp = minf(_hp, _max_hp * left + 0.01)
		apply_damage({"amount": 1.0, "source_peer_id": 1, "hit_position": global_position + Vector3.UP * 500.0, "source_tag": "test"})


## A Super-Charge Core thrown back at the titan stops whatever it was doing.
func receive_hurled_core(core: Node3D) -> void:
	if core.is_queued_for_deletion():
		return
	var source: int = int(core.get_meta("hurled_by", 1))
	core.remove_meta("hurled_at")
	core.queue_free()
	_rpc_interrupt.rpc()
	var payload: Dictionary = PhysicsImpactBus.make_payload(source, 600.0, "hurled_core", Vector3.ZERO, global_position).to_dict()
	apply_damage(payload)
	Fx.ticker("Return to sender: %s choked on its own %s." % [get_display_name(), kit.salvage_name])


@rpc("authority", "call_local", "reliable")
func _rpc_interrupt() -> void:
	_action = ""
	_busy = 2.0
	_cancel_attacks()
	_play(_upright_clip("stagger"), 0.3, true)
	Fx.pulse(get_parent(), Fx.center(self), 14.0, Color(1.0, 0.85, 0.4), 0.6, true)
	_on_interrupted()
	GameEvents.boss_roar_interrupted.emit(global_position)


# --- Frame ---------------------------------------------------------------------------------------

func _process(delta: float) -> void:
	_flash = maxf(0.0, _flash - delta * 5.0)
	for mat: ShaderMaterial in _materials:
		mat.set_shader_parameter("hit_flash", _flash)
	_aim_contrast()
	_update_debug_wireframe()
	_update_stagger_lean(delta)
	_light.light_energy = 4.0 + sin(Time.get_ticks_msec() * 0.003) * 1.5


func _physics_process(delta: float) -> void:
	_place_hides()
	if _phase == GameTypes.BossPhase.COLLAPSE_MONUMENT or _phase == GameTypes.BossPhase.DORMANT or _halted:
		return
	_clock += delta
	_busy = maxf(0.0, _busy - delta)
	if _shred_left > 0.0:
		_shred_left = maxf(0.0, _shred_left - delta)
		if _shred_left <= 0.0:
			_shred_mult = 0.0
	if _kneel_left > 0.0:
		_kneel_left = maxf(0.0, _kneel_left - delta)
		_busy = maxf(_busy, 0.05)
	if _home_lair == Vector3.INF:
		_home_lair = global_position
	_tick_attacks(delta)
	if _phase == GameTypes.BossPhase.SKY_TEAR_INTRO:
		_settle(delta)
		return
	if _phase == GameTypes.BossPhase.PHASE_3_CORE_MELTDOWN:
		_meltdown_left -= 0.0 if CutsceneDirector.is_holding() else delta
	if _travel_left > 0.0:
		_run_travel(delta)
	if not NetProtocol.is_server_authority():
		if _travel_left <= 0.0:
			_follow_host(delta)
		return
	_siege_cd -= delta
	for key: String in _cooldowns:
		_cooldowns[key] = float(_cooldowns[key]) - delta
	var held: bool = CutsceneDirector.is_holding()
	if _has_meltdown() and not held and _meltdown_left <= 0.0 and not (_director() != null and _director().is_sandbox()):
		_halted = true
		NetProtocol.end_run.rpc("cataclysm_countdown")
		return
	if _ascended and get_plates_remaining() > 0 and _hp < _max_hp:
		_hp = minf(_max_hp, _hp + _max_hp * GameConfig.num("boss_colossus.ascended_regen_plates_pct_per_s", 0.8) * 0.01 * delta)
	if held:
		_walk_speed = 0.0
		return
	if _busy <= 0.0 and not _try_siege():
		_choose_attack()
	if _travel_left <= 0.0:
		_march(delta)
	_sync_clock += delta
	if _sync_clock > 0.1:
		_sync_clock = 0.0
		_rpc_motion.rpc(Transform3D(Basis(Vector3.UP, _model.rotation.y), global_position), _walk_speed)


## Hides follow the bones, so heroes can ride the titan while it walks.
func _place_hides() -> void:
	if _skeleton == null:
		return
	var grow: float = _scale * kit.model_factor
	for i: int in _hides.size():
		var bone: int = _skeleton.find_bone(kit.surface_bones[i])
		if bone < 0:
			continue
		var pose: Transform3D = _skeleton.global_transform * _skeleton.get_bone_global_pose(bone)
		_hides[i].global_transform = Transform3D(pose.basis.orthonormalized().scaled_local(kit.surface_sizes[i] * grow), pose * kit.surface_offsets[i])


func _settle(delta: float) -> void:
	velocity = Vector3(0, velocity.y - 30.0 * delta, 0)
	move_and_slide()


func _march(delta: float) -> void:
	var target: Node3D = Fx.nearest(get_tree(), &"heroes", global_position, 150.0)
	_run_errand(target, delta)
	var goal: Vector3 = _fight_goal(target)
	var speed: float = kit.march_speed
	var stop: float = 13.0 if target != null else 10.0
	if _marching_to_settlement:
		var prey: Node3D = _siege_prey()
		goal = prey.global_position if prey != null else _march_target
		stop = 11.0 + float(prey.get_meta("reach", 0.0)) if prey != null else 4.0
		# Four minutes at the very least, so the crew can always cut it off.
		speed = minf(speed, maxf(180.0, _home_lair.distance_to(_march_target)) / GameConfig.num("combat_pass9.boss_march_min_duration_s", 240.0))
	elif _retreating_to_lair:
		goal = _home_lair
	var to: Vector3 = (goal - global_position) * Vector3(1, 0, 1)
	var walking: bool = _busy <= 0.0 and not is_staggered() and to.length() > stop
	var face: Vector3 = to
	if not walking and target != null:
		face = target.global_position - global_position
	if Vector2(face.x, face.z).length() > 1.0:
		_model.rotation.y = lerp_angle(_model.rotation.y, atan2(face.x, face.z), 1.0 - exp(-1.6 * delta))
	_walk(to.normalized() * speed if walking else Vector3.ZERO, delta)
	_walk_speed = Vector2(velocity.x, velocity.z).length()
	_animate_walk(_walk_speed, delta)


## Where this boss wants to stand in a fight. Without a hero in reach it goes home.
func _fight_goal(target: Node3D) -> Vector3:
	return target.global_position if target != null else _home_lair


## Moves the body one tick toward a flat velocity. Floating bosses override this.
func _walk(flat: Vector3, delta: float) -> void:
	var grip: float = 8.0 if flat != Vector3.ZERO else 24.0
	velocity.x = move_toward(velocity.x, flat.x, grip * delta)
	velocity.z = move_toward(velocity.z, flat.z, grip * delta)
	velocity.y = -4.0 if is_on_floor() else velocity.y - 30.0 * delta
	move_and_slide()
	if is_on_wall() and flat != Vector3.ZERO:
		global_position.y += 6.0 * delta


## The walk clip runs as fast as the feet really move, so nothing slides.
func _animate_walk(speed: float, delta: float) -> void:
	if _busy > 0.0:
		return
	var walking: bool = speed > 0.4
	_play("march" if walking else "idle", 1.0 if walking else 0.4)
	if not walking:
		return
	_pace_feet("march", speed)
	_step_clock += delta * speed / kit.march_speed
	if _step_clock < 1.2:
		return
	_step_clock = 0.0
	_footfall()


## Runs a gait clip at the pace of the ground, so the feet of a titan do not skate. Floaters have no stride.
func _pace_feet(clip: String, speed: float) -> void:
	var named: String = str(kit.clip_map.get(clip, clip))
	if _player == null or _player.current_animation != named or not STRIDES.has(named):
		return
	var stride: float = float(STRIDES[named]) * _hip_ratio * _scale * kit.model_factor
	_player.speed_scale = clampf(speed / stride, 0.2, 1.8)


# --- Travel --------------------------------------------------------------------------------------

## The far end of a charge or leap: on the island, dry, and (without an arc) reachable over ground a body can climb.
func _reachable(to: Vector3, max_m: float, leaps: bool = false) -> Vector3:
	var way: Vector3 = (to - global_position) * Vector3(1, 0, 1)
	var length: float = minf(max_m, way.length())
	way = way.normalized()
	var best: Vector3 = global_position
	var height: float = _height_at(global_position)
	var along: float = 0.0
	while along < length:
		along = minf(length, along + 1.5)
		var spot: Vector3 = global_position + way * along
		spot.y = _height_at(spot)
		if spot.y < 0.5 or (not leaps and spot.y - height > 2.0):
			if not leaps:
				break
			continue
		height = spot.y
		best = spot
	return best


## Carries the body to `to` in `seconds`, the same on every peer. `arc` is the height of a leap, 0 hugs the ground.
## Call it from a _later beat after the wind-up; `on_arrive` runs when the body is there. `sweep` = {radius, damage,
## push, tag} also hits each hero once on the way.
func _travel(kind: String, to: Vector3, seconds: float, arc: float, on_arrive: Callable, sweep: Dictionary = {}) -> void:
	_travel_kind = kind
	_travel_from = global_position
	_travel_to = to
	_travel_s = maxf(0.1, seconds)
	_travel_left = _travel_s
	_travel_arc = arc
	_travel_done = on_arrive
	_travel_sweep = sweep.duplicate()
	_travel_sweep["hit"] = {}
	_busy = maxf(_busy, seconds + 0.2)


func is_travelling() -> bool:
	return _travel_left > 0.0


func _run_travel(delta: float) -> void:
	if _travel_kind != "" and _action != _travel_kind:
		# Knocked out of the move: drop to the ground right here.
		_travel("", Vector3(global_position.x, _height_at(global_position), global_position.z), 0.35, 0.0, Callable())
	_travel_left = maxf(0.0, _travel_left - delta)
	var t: float = 1.0 - _travel_left / _travel_s
	var at: Vector3 = _travel_from.lerp(_travel_to, t)
	var ground: float = _height_at(at)
	if _travel_kind == "":
		at.y = maxf(ground, at.y)
	else:
		at.y = ground if _travel_arc <= 0.0 else maxf(ground, at.y + _travel_arc * 4.0 * t * (1.0 - t))
	var way: Vector3 = _travel_to - _travel_from
	if Vector2(way.x, way.z).length() > 1.0:
		_model.rotation.y = lerp_angle(_model.rotation.y, atan2(way.x, way.z), 1.0 - exp(-14.0 * delta))
	if _travel_kind == "charge":
		# The run clip was started at its own speed; only its pace follows the ground.
		var named: String = str(kit.clip_map.get("charge", "charge"))
		if _player != null and _player.current_animation == named and STRIDES.has(named):
			_player.play(named, -1.0, 1.0)
			_pace_feet("charge", Vector2(at.x - global_position.x, at.z - global_position.z).length() / delta)
	velocity = Vector3.ZERO
	global_position = at
	_remote.origin = at
	if _travel_sweep.has("tag") and NetProtocol.is_server_authority():
		for hero: Node3D in Fx.near(get_tree(), &"heroes", at, float(_travel_sweep["radius"])):
			if not _travel_sweep["hit"].has(hero):
				_travel_sweep["hit"][hero] = true
				PhysicsImpactBus.impact(hero, 0, float(_travel_sweep["damage"]), str(_travel_sweep["tag"]), way.normalized() * float(_travel_sweep["push"]) + Vector3.UP * 8.0, Fx.center(hero))
	if _travel_left <= 0.0 and _travel_kind != "" and _travel_done.is_valid():
		_travel_done.call()


@rpc("authority", "call_remote", "unreliable_ordered")
func _rpc_motion(at: Transform3D, speed: float) -> void:
	_remote = at
	_has_remote = true
	_animate_walk(speed, 0.1)


func _follow_host(delta: float) -> void:
	if not _has_remote:
		return
	var ease_in: float = 1.0 - exp(-6.0 * delta)
	global_position = global_position.lerp(_remote.origin, ease_in)
	_model.rotation.y = lerp_angle(_model.rotation.y, _remote.basis.get_euler().y, ease_in)


func _has_clip(clip: String) -> bool:
	return _player != null and _player.has_animation(str(kit.clip_map.get(clip, clip)))


func _play(clip: String, speed: float, restart: bool = false) -> void:
	if not _has_clip(clip):
		return
	clip = str(kit.clip_map.get(clip, clip))
	if restart or _player.current_animation != clip:
		_player.speed_scale = 1.0
		# Short into a blow, long back to rest, and slower the bigger the body.
		var blend: float = 0.1
		if clip == str(kit.clip_map.get("idle", "idle")):
			blend = 0.25
		elif clip == str(kit.clip_map.get("march", "march")):
			blend = 0.3
		if restart and _player.current_animation == clip:
			_player.stop(true)
		_player.play(clip, blend * clampf(sqrt(_scale * kit.model_factor / 3.0), 1.0, 1.8), speed)


# --- Attack helpers -------------------------------------------------------------------------------

@rpc("authority", "call_local", "reliable")
func _rpc_attack(kind: String, at: Vector3) -> void:
	_action = kind
	if kind == "siege":
		_perform_siege(at)
	else:
		_perform(kind, at)


func _ready_for(key: String, cooldown: float) -> bool:
	if float(_cooldowns[key]) > 0.0:
		return false
	_cooldowns[key] = cooldown
	return true


## High-contrast ground warning ring + fill disc for boss telegraphs (>= 0.8 s ahead).
func warn_ground(at: Vector3, radius: float, duration_s: float) -> void:
	var parent: Node = get_parent()
	if parent == null:
		return
	var spot: Vector3 = Vector3(at.x, _height_at(at) + 0.18, at.z)
	var disc_mesh: CylinderMesh = Fx.tube(radius, 0.08, radius)
	disc_mesh.radial_segments = 24
	var fill_mat: StandardMaterial3D = StandardMaterial3D.new()
	fill_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	fill_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	fill_mat.albedo_color = Color(WARN.r, WARN.g, WARN.b, 0.22)
	fill_mat.no_depth_test = false
	var disc: MeshInstance3D = Fx.mesh(disc_mesh, fill_mat)
	disc.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	parent.add_child(disc)
	disc.global_position = spot
	Fx.pulse(parent, spot + Vector3.UP * 0.15, radius, WARN, duration_s)
	var tw: Tween = disc.create_tween()
	tw.tween_property(fill_mat, "albedo_color:a", 0.48, maxf(0.1, duration_s * 0.85))
	tw.tween_property(fill_mat, "albedo_color:a", 0.0, maxf(0.05, duration_s * 0.15))
	tw.tween_callback(disc.queue_free)


## Host-side area damage against everything the titan hates.
func _strike(at: Vector3, radius: float, damage: float, push: float, tag: String) -> void:
	if not NetProtocol.is_server_authority():
		return
	var groups: Array[StringName] = [&"heroes", &"built_module", &"built_structure", &"outposts", &"compound_core", &"enemies"]
	Fx.blast(get_tree(), groups, at, radius, damage, push, 0, tag)


## Runs an attack beat unless the titan was interrupted or has fallen in the meantime.
func _later(seconds: float, kind: String, beat: Callable) -> void:
	get_tree().create_timer(maxf(0.01, seconds)).timeout.connect(func() -> void:
		if is_inside_tree() and _action == kind and _phase != GameTypes.BossPhase.COLLAPSE_MONUMENT and not _halted:
			beat.call())


func _burn_line(from: Vector3, to: Vector3, width: float, damage: float) -> void:
	for group: StringName in [&"heroes", &"built_module", &"built_structure", &"outposts"]:
		for body: Node3D in Fx.near(get_tree(), group, global_position, 160.0):
			var at: Vector3 = Fx.center(body)
			if Geometry3D.get_closest_point_to_segment(at, from, to).distance_to(at) < width:
				PhysicsImpactBus.impact(body, 0, damage, "rift_beam", Vector3.ZERO, at)


func _height_at(at: Vector3) -> float:
	var world: WorldGenerator = get_tree().get_first_node_in_group("world_generator") as WorldGenerator
	return world.get_terrain_height_at(at) if world != null else global_position.y


# --- Collapse ------------------------------------------------------------------------------------

@rpc("authority", "call_local", "reliable")
func _rpc_collapse(direction: Vector3) -> void:
	if _phase == GameTypes.BossPhase.COLLAPSE_MONUMENT:
		return
	_phase = GameTypes.BossPhase.COLLAPSE_MONUMENT
	_action = ""
	_cancel_attacks()
	if NetProtocol.is_server_authority() and _director() != null:
		_director().on_boss_beaten(self)
	collision_layer = 0
	if direction.length() < 0.5:
		direction = Vector3.BACK
	_model.rotation.y = atan2(direction.x, direction.z)
	# Slow motion is the fall itself: no clock is touched, so the fight around it runs on.
	var fall_s: float = 2.5 if _director() != null and _director().is_sandbox() else CutsceneDirector.boss_fall_s()
	_play("topple", 0.75 * 2.5 / fall_s, true)
	VfxManager.sound("boss_roar", Fx.center(self))
	Fx.spike(get_tree(), "colossus_collapse")
	for plate: Node3D in _plates:
		if plate != null and (_skeleton == null or not _skeleton.is_ancestor_of(plate)):
			plate.visible = false
	_on_fallen(direction)
	_emit_hp()
	var tw: Tween = create_tween()
	tw.tween_method(func(v: float) -> void:
		for mat: ShaderMaterial in _materials:
			mat.set_shader_parameter("cooled", v), 0.0, 0.8, 6.0)
	get_tree().create_timer(fall_s).timeout.connect(_land.bind(direction))


func _land(direction: Vector3) -> void:
	for i: int in 4:
		var spot: Vector3 = global_position + direction * i * 5.0
		VfxManager.dust(spot, 9.0)
		if NetProtocol.is_server_authority():
			var foes: Array[StringName] = [&"enemies"]
			Fx.blast(get_tree(), foes, spot, 7.0, 5000.0, 30.0, 1, "colossus_collapse", false, true)
			var friends: Array[StringName] = [&"heroes"]
			Fx.blast(get_tree(), friends, spot, 6.0, 150.0, 20.0, 0, "colossus_collapse")
	VfxManager.explosion(global_position + direction * 8.0, 14.0)
	VfxManager.shake_at(global_position, 1.0, 250.0)
	for hide: Hide in _hides:
		hide.collision_layer = 1
	GameEvents.boss_collapsed.emit(global_position + direction * 6.0, _ascended)
	if kit.boss_id != RunRules.FINAL_BOSS:
		get_tree().create_timer(GameConfig.num("survival.boss_corpse_s", 60.0)).timeout.connect(queue_free)
