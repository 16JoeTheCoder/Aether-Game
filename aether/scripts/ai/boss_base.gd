class_name BossBase
extends CharacterBody3D

## Shared body of every titan: kit data, vitals, breakable plates, climbable hide, march, network sync and collapse.
## A boss is a BossKitResource plus a subclass that overrides _build_extras, _choose_attack and _perform.

const KEY_LAYER: int = 16
const HOT: Color = Color(1.0, 0.32, 0.06)
const SHARED: String = "res://assets/models/shared_attachments/"
const WARN: Color = Color(1.0, 0.2, 0.05)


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

## Place in the bounty (0 or 1). Keeps salvage ids of two titans apart.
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


func setup(ascended: bool = false, _world: WorldGenerator = null) -> void:
	_ascended = ascended


func _ready() -> void:
	add_to_group("boss")
	add_to_group("damageable")
	collision_layer = 8
	collision_mask = 1
	floor_max_angle = deg_to_rad(70.0)
	floor_snap_length = 4.0
	_model = Identity.model(kit.model_path, Vector3(1.0, 1.9, 0.6), Color(0.35, 0.3, 0.3))
	add_child(_model)
	_materials = _dress_model()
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
	_play("idle", 0.4)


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


# --- For subclasses ------------------------------------------------------------------------------

func _dress_model() -> Array[ShaderMaterial]:
	return SurfaceKit.dress(_model, SurfaceKit.TITAN)


## Adds sockets, plates and effects before the shared setup looks for them.
func _build_extras() -> void:
	pass


## Hangs a shared attachment on a real bone. Offsets and tilts are written in the upright model's own axes.
func _mount(spec: Array, part: String) -> Node3D:
	var model: Node3D = Identity.model("%s%s_lod0.glb" % [SHARED, part], Vector3.ONE, kit.glow_color)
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
		var groups: Array[StringName] = [&"enemies", &"built_module"]
		Fx.blast(get_tree(), groups, global_position, 5.0, 60.0, 16.0, 0, "boss_step")


## Ends whatever is being channelled: called on interrupts and on the collapse.
func _cancel_attacks() -> void:
	pass


func get_kit() -> BossKitResource:
	return kit


# --- API -----------------------------------------------------------------------------------------

func is_ascended() -> bool:
	return _ascended


func get_boss_phase() -> int:
	return _phase


func get_hp() -> float:
	return _hp


func get_max_hp() -> float:
	return _max_hp


func is_down() -> bool:
	return _phase == GameTypes.BossPhase.COLLAPSE_MONUMENT


## True when a loose object is up against the body, whatever its height.
func touches(at: Vector3, margin: float) -> bool:
	var base: Vector3 = _shape.global_position
	var capsule: CapsuleShape3D = _shape.shape as CapsuleShape3D
	return Vector2(at.x - base.x, at.z - base.z).length() < capsule.radius + margin and absf(at.y - base.y) < capsule.height * 0.5 + margin


func get_visual_scale() -> float:
	return _scale


func get_meltdown_left() -> float:
	return _meltdown_left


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


func get_socket_position(socket: String) -> Vector3:
	var found: Node3D = _model.find_child(socket, true, false) as Node3D
	return found.global_position if found != null else Fx.center(self)


# --- Awakening -----------------------------------------------------------------------------------

## Rises on the horizon long before the fight. Plates can already be sabotaged.
func begin_early_rise() -> void:
	_phase = GameTypes.BossPhase.EARLY_RISING
	_climb_out(GameConfig.num("colossus_early_rise.rise_duration_s", 8.0), true)


func awaken(ascended: bool) -> void:
	var was_risen: bool = _phase == GameTypes.BossPhase.EARLY_RISING
	if _ascended != ascended or not was_risen:
		_ascended = ascended
		_apply_size()
	_phase = GameTypes.BossPhase.SKY_TEAR_INTRO
	var seconds: float = GameConfig.num("boss_colossus.sky_tear_intro_duration_s", 4.0)
	if not was_risen:
		_climb_out(seconds * 0.8, false)
	_play("roar", 0.4, true)
	_set_heat(1.6)
	GameEvents.boss_awakened.emit(_ascended, global_position)
	_emit_hp()
	get_tree().create_timer(seconds).timeout.connect(_begin_march)


func _climb_out(seconds: float, announce: bool) -> void:
	var depth: float = 1.8 * _scale * kit.model_factor
	_model.position.y = -depth
	if announce:
		GameEvents.colossus_rising_started.emit(global_position, seconds)
	var tw: Tween = create_tween()
	tw.tween_property(_model, "position:y", 0.0, seconds).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)
	if announce:
		tw.tween_callback(func() -> void: GameEvents.colossus_early_risen.emit(global_position))


func _begin_march() -> void:
	if _phase == GameTypes.BossPhase.SKY_TEAR_INTRO:
		_phase = GameTypes.BossPhase.PHASE_1_ARMORED_MARCH
		_emit_hp()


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
	var at: Vector3 = payload.get("hit_position", global_position)
	var plate: int = _plate_near(at)
	if plate >= 0:
		_plate_hp[plate] -= amount
		if _plate_hp[plate] <= 0.0:
			_rpc_break_plate.rpc(plate)
	elif _phase != GameTypes.BossPhase.EARLY_RISING:
		if _phase == GameTypes.BossPhase.PHASE_3_CORE_MELTDOWN:
			amount *= 1.5
		amount *= _damage_mult()
		_hp = maxf(0.0, _hp - amount)
	_rpc_vitals.rpc(_hp, _plate_hp)
	if _phase == GameTypes.BossPhase.EARLY_RISING:
		return
	if _hp <= 0.0:
		_rpc_collapse.rpc(Vector3(global_position.x, 0, global_position.z).normalized())
	elif _hp < _max_hp * GameConfig.num("boss_colossus.phase_3_hp_ratio", 0.3) and _phase != GameTypes.BossPhase.PHASE_3_CORE_MELTDOWN:
		_rpc_phase.rpc(GameTypes.BossPhase.PHASE_3_CORE_MELTDOWN)
	elif _hp < _max_hp * GameConfig.num("boss_colossus.phase_2_hp_ratio", 0.65) and _phase == GameTypes.BossPhase.PHASE_1_ARMORED_MARCH:
		_rpc_phase.rpc(GameTypes.BossPhase.PHASE_2_SKY_BREAKER)


func apply_knockback(_impulse: Vector3) -> void:
	pass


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
	_flash = 1.0
	_emit_hp()


@rpc("authority", "call_local", "reliable")
func _rpc_phase(phase: int) -> void:
	_phase = phase
	_set_heat(1.5 if phase == GameTypes.BossPhase.PHASE_2_SKY_BREAKER else 2.4)
	_play("stagger", 0.35, true)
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
	if _phase != GameTypes.BossPhase.EARLY_RISING:
		_play("stagger", 0.5, true)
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
	_play("stagger", 0.3, true)
	Fx.pulse(get_parent(), Fx.center(self), 14.0, Color(1.0, 0.85, 0.4), 0.6, true)
	_on_interrupted()
	GameEvents.boss_roar_interrupted.emit(global_position)


# --- Frame ---------------------------------------------------------------------------------------

func _process(delta: float) -> void:
	_flash = maxf(0.0, _flash - delta * 5.0)
	for mat: ShaderMaterial in _materials:
		mat.set_shader_parameter("hit_flash", _flash)
	_aim_contrast()
	_light.light_energy = 4.0 + sin(Time.get_ticks_msec() * 0.003) * 1.5


func _physics_process(delta: float) -> void:
	_place_hides()
	if _phase == GameTypes.BossPhase.COLLAPSE_MONUMENT or _phase == GameTypes.BossPhase.DORMANT or _halted:
		return
	_clock += delta
	_busy = maxf(0.0, _busy - delta)
	_tick_attacks(delta)
	if _phase == GameTypes.BossPhase.EARLY_RISING or _phase == GameTypes.BossPhase.SKY_TEAR_INTRO:
		_settle(delta)
		return
	if _phase == GameTypes.BossPhase.PHASE_3_CORE_MELTDOWN:
		_meltdown_left -= delta
	if not NetProtocol.is_server_authority():
		_follow_host(delta)
		return
	for key: String in _cooldowns:
		_cooldowns[key] = float(_cooldowns[key]) - delta
	if _phase == GameTypes.BossPhase.PHASE_3_CORE_MELTDOWN and _meltdown_left <= 0.0:
		_halted = true
		GameEvents.run_completed.emit(false, {"reason": "cataclysm_countdown"})
		return
	if _ascended and get_plates_remaining() > 0 and _hp < _max_hp:
		_hp = minf(_max_hp, _hp + _max_hp * GameConfig.num("boss_colossus.ascended_regen_plates_pct_per_s", 0.8) * 0.01 * delta)
	if _busy <= 0.0:
		_choose_attack()
	_march(delta)
	_sync_clock += delta
	if _sync_clock > 0.1:
		_sync_clock = 0.0
		_rpc_motion.rpc(Transform3D(Basis(Vector3.UP, _model.rotation.y), global_position), velocity.length() > 0.5)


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
	var goal: Vector3 = Vector3.ZERO
	var target: Node3D = Fx.nearest(get_tree(), &"heroes", global_position, 60.0)
	var to: Vector3 = goal - global_position
	to.y = 0.0
	var walking: bool = _busy <= 0.0 and to.length() > 15.0
	var face: Vector3 = to
	if not walking and target != null:
		face = target.global_position - global_position
	if Vector2(face.x, face.z).length() > 1.0:
		_model.rotation.y = lerp_angle(_model.rotation.y, atan2(face.x, face.z), 1.0 - exp(-1.6 * delta))
	var flat: Vector3 = to.normalized() * kit.march_speed if walking else Vector3.ZERO
	velocity.x = move_toward(velocity.x, flat.x, 8.0 * delta)
	velocity.z = move_toward(velocity.z, flat.z, 8.0 * delta)
	velocity.y = -4.0 if is_on_floor() else velocity.y - 30.0 * delta
	move_and_slide()
	if is_on_wall() and walking:
		global_position.y += 6.0 * delta
	_animate_walk(walking, delta)


func _animate_walk(walking: bool, delta: float) -> void:
	if _busy > 0.0:
		return
	_play("march" if walking else "idle", 0.55 if walking else 0.4)
	if not walking:
		return
	_step_clock += delta
	if _step_clock < 1.2:
		return
	_step_clock = 0.0
	_footfall()


@rpc("authority", "call_remote", "unreliable_ordered")
func _rpc_motion(at: Transform3D, walking: bool) -> void:
	_remote = at
	_has_remote = true
	_animate_walk(walking, 0.1)


func _follow_host(delta: float) -> void:
	if not _has_remote:
		return
	var ease_in: float = 1.0 - exp(-6.0 * delta)
	global_position = global_position.lerp(_remote.origin, ease_in)
	_model.rotation.y = lerp_angle(_model.rotation.y, _remote.basis.get_euler().y, ease_in)


func _play(clip: String, speed: float, restart: bool = false) -> void:
	clip = str(kit.clip_map.get(clip, clip))
	if _player == null or not _player.has_animation(clip):
		return
	if restart:
		_player.stop(true)
	if restart or _player.current_animation != clip:
		_player.play(clip, -1.0, speed)


# --- Attack helpers -------------------------------------------------------------------------------

@rpc("authority", "call_local", "reliable")
func _rpc_attack(kind: String, at: Vector3) -> void:
	_action = kind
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
	var groups: Array[StringName] = [&"heroes", &"built_module", &"compound_core", &"enemies"]
	Fx.blast(get_tree(), groups, at, radius, damage, push, 0, tag)


## Runs an attack beat unless the titan was interrupted or has fallen in the meantime.
func _later(seconds: float, kind: String, beat: Callable) -> void:
	get_tree().create_timer(maxf(0.01, seconds)).timeout.connect(func() -> void:
		if is_inside_tree() and _action == kind and _phase != GameTypes.BossPhase.COLLAPSE_MONUMENT and not _halted:
			beat.call())


func _burn_line(from: Vector3, to: Vector3, width: float, damage: float) -> void:
	for group: StringName in [&"heroes", &"built_module"]:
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
	collision_layer = 0
	if direction.length() < 0.5:
		direction = Vector3.BACK
	_model.rotation.y = atan2(direction.x, direction.z)
	_play("topple", 0.75, true)
	VfxManager.sound("boss_roar", Fx.center(self))
	Fx.spike(get_tree(), "colossus_collapse")
	_on_fallen(direction)
	_emit_hp()
	var tw: Tween = create_tween()
	tw.tween_method(func(v: float) -> void:
		for mat: ShaderMaterial in _materials:
			mat.set_shader_parameter("cooled", v), 0.0, 0.8, 6.0)
	get_tree().create_timer(2.5).timeout.connect(_land.bind(direction))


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
