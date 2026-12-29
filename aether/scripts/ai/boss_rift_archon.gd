class_name BossRiftArchon
extends BossBase

## The Rift-Archon: a robed porcelain king behind four mirror prisms.
## Phase 1 Prism Sanctum: blinks between the shrines of the highlands and the rift; light bounces off his wards.
## Phase 2 Necro-Ragdoll Tide: whoever fell nearby gets up again and explodes.
## Phase 3 Rift Singularity: hangs over the compound between three portals until his crown is shattered.

const VIOLET: Color = Color(0.7, 0.3, 1.0)
const GOLD: Color = Color(1.0, 0.78, 0.35)
const PORTALS: int = 3
const BEAM_S: float = 5.0
const BEAM_WARM_S: float = 1.4
## Bone, offset in model space, tilt in degrees and size.
const WEAR: Array[Array] = [
	["pelvis", Vector3(0, 0.02, 0), Vector3.ZERO, 1.0, "archon_robe"],
	["spine_03", Vector3(0, 0.0, 0), Vector3.ZERO, 1.0, "archon_mantle"],
	["Head", Vector3(0, 0.15, 0.01), Vector3(-8, 0, 0), 1.0, "storm_crown"],
	["lowerarm_l", Vector3(0.06, 0, 0), Vector3(0, 0, 90), 1.0, "archon_sleeve"],
	["lowerarm_r", Vector3(-0.06, 0, 0), Vector3(0, 0, -90), 1.0, "archon_sleeve"],
]

var _rim: ShaderMaterial
var _prisms: Array[MirrorPrism] = []
var _regrow: Array[float] = []
var _orbit: float = 0.0
var _lift: float = 0.0
var _exposed_left: float = 0.0
var _crown: Node3D
var _crown_light: OmniLight3D
var _hit_mult: float = 1.0
var _graves: Array[Array] = []
var _lonely: float = 0.0
var _home: Vector3 = Vector3.INF
var _core_id: int = 0
var _orb_id: int = 0
var _portals: Array[Node3D] = []
var _portal_beams: Array[MeshInstance3D] = []
var _portal_clock: float = 0.0
var _orb_clock: float = 0.0


func _num(key: String, fallback: float) -> float:
	return GameConfig.num("boss_rift_archon." + key, fallback)


# --- Body ----------------------------------------------------------------------------------------

## White-gold porcelain: the pack body keeps its normal maps and loses its skin colours.
func _dress_model() -> Array[ShaderMaterial]:
	_rim = ShaderMaterial.new()
	_rim.shader = load("res://assets/shaders/biome_rim.gdshader") as Shader
	_rim.set_shader_parameter("rim_color", VIOLET)
	_rim.set_shader_parameter("rim_strength", 0.55)
	for found: Node in _model.find_children("*", "MeshInstance3D", true, false):
		var mi: MeshInstance3D = found as MeshInstance3D
		mi.material_overlay = _rim
		for s: int in mi.mesh.get_surface_count():
			var skin: StandardMaterial3D = Fx.matte(Color(0.9, 0.86, 0.8), 0.7)
			var source: StandardMaterial3D = mi.mesh.surface_get_material(s) as StandardMaterial3D
			if source != null and source.normal_enabled:
				skin.normal_enabled = true
				skin.normal_texture = source.normal_texture
				skin.normal_scale = 0.35
			skin.metallic_specular = 0.25
			if mi.name.contains("Eyes"):
				skin = Fx.glow(VIOLET, 5.0)
			elif mi.name.contains("Hair"):
				skin.albedo_color = Color(0.2, 0.1, 0.32)
			elif mi.name.contains("Horns"):
				skin.albedo_color = Color(0.72, 0.5, 0.18)
			mi.set_surface_override_material(s, skin)
	return [_rim]


func _set_heat(value: float) -> void:
	_rim.set_shader_parameter("rim_strength", 0.35 + value * 0.3)
	_rim.set_shader_parameter("charge", value * 0.1)


func _settle(_delta: float) -> void:
	global_position.y = _height_at(global_position)


func _build_extras() -> void:
	# The robe is all there is below the belt. Clips only turn bones, so the scale stays.
	for bone: String in ["thigh_l", "thigh_r"]:
		_skeleton.set_bone_pose_scale(_skeleton.find_bone(bone), Vector3.ONE * 0.01)
	add_to_group("necromancers")
	_cooldowns = {"orbs": 3.0, "lances": 6.0, "blink": 14.0, "raise": 2.0, "nova": 4.0, "missiles": 6.0, "swat": 4.5}
	for part: Array in WEAR:
		var worn: Node3D = _mount(part, part[4])
		if part[4] == "storm_crown":
			_crown = worn
	_crown_light = OmniLight3D.new()
	_crown_light.light_color = VIOLET
	_crown_light.omni_range = 26.0
	_crown_light.light_energy = 0.0
	_crown.add_child(_crown_light)
	var size: float = (kit.ascended_scale if _ascended else kit.base_scale) * 0.62
	for i: int in int(_num("prism_count", 4.0)):
		var prism: MirrorPrism = MirrorPrism.new()
		prism.setup(self, i, size, _num("prism_hp", 260.0))
		add_child(prism)
		prism.add_collision_exception_with(self)
		_prisms.append(prism)
		_regrow.append(0.0)


# --- Wards ---------------------------------------------------------------------------------------

func get_plates_remaining() -> int:
	return get_prisms_standing()


func get_prisms_standing() -> int:
	return _prisms.filter(func(p: MirrorPrism) -> bool: return p.is_standing()).size()


func get_prism(index: int) -> MirrorPrism:
	return _prisms[index]


func is_exposed() -> bool:
	return _exposed_left > 0.0


func is_crown_open() -> bool:
	return _phase == GameTypes.BossPhase.PHASE_3_CORE_MELTDOWN


func get_crown_position() -> Vector3:
	return _crown.global_position


func get_weak_points() -> Array[Vector3]:
	var out: Array[Vector3] = []
	if is_crown_open():
		out.append(get_crown_position())
	for prism: MirrorPrism in _prisms:
		if prism.is_standing():
			out.append(Fx.center(prism))
	if out.is_empty():
		out.append(Fx.center(self))
	return out


func break_next_plate() -> void:
	for prism: MirrorPrism in _prisms:
		if prism.is_standing():
			shatter_prism(prism.index)
			return


## Host only.
func shatter_prism(index: int) -> void:
	if _prisms[index].is_standing():
		_core_id += 1
		_rpc_shatter.rpc(index, _core_id)


@rpc("authority", "call_local", "reliable")
func _rpc_shatter(index: int, core_id: int) -> void:
	_core_id = core_id
	var prism: MirrorPrism = _prisms[index]
	var at: Vector3 = Fx.center(prism)
	prism.set_standing(false, 0.0)
	_regrow[index] = _num("prism_regrow_s", 24.0)
	Fx.pulse(get_parent(), at, 7.0, VIOLET, 0.4, true)
	VfxManager.spark(at, Vector3.UP, VIOLET, 40)
	VfxManager.sound("wall_splat", at)
	Fx.spike(get_tree(), "prism_shatter")
	var core: PrismCore = PrismCore.new()
	core.setup(core_id)
	get_parent().add_child(core)
	core.global_position = at
	core.linear_velocity = ((at - global_position) * Vector3(1, 0, 1)).normalized() * 7.0 + Vector3.UP * 5.0
	if get_prisms_standing() == 0 and not is_crown_open() and _phase != GameTypes.BossPhase.EARLY_RISING:
		_exposed_left = _num("exposed_s", 9.0)
		_busy = _exposed_left
		_action = ""
		_play("stagger", 0.5, true)
		VfxManager.shake_at(global_position, 0.8, 140.0)
		if NetProtocol.is_server_authority():
			Fx.ticker("%s has nothing left to hide behind for %d seconds." % [get_display_name(), int(_exposed_left)])
	_emit_hp()


func _damage_mult() -> float:
	if is_crown_open():
		return _hit_mult
	if is_exposed():
		return _num("exposed_mult", 2.2)
	return lerpf(1.0, _num("shielded_mult", 0.4), float(get_prisms_standing()) / maxf(1.0, _prisms.size()))


## In the last phase only the crown counts in full. The bar is what is left of it.
func apply_damage(payload: Dictionary) -> void:
	if is_crown_open():
		var at: Vector3 = payload.get("hit_position", Fx.center(self))
		var on_crown: bool = at.distance_to(get_crown_position()) < 0.42 * _scale * kit.model_factor
		_hit_mult = (0.3 * kit.base_hp / _num("crown_hp", 1500.0)) / 1.5 * (1.0 if on_crown else 0.3)
	super(payload)


## The Archon's crown takes the hit when a hurled core comes back.
func _on_interrupted() -> void:
	_exposed_left = maxf(_exposed_left, 3.0)


# --- Frame ---------------------------------------------------------------------------------------

func _footfall() -> void:
	pass


func _is_afloat() -> bool:
	return _phase in [GameTypes.BossPhase.PHASE_1_ARMORED_MARCH, GameTypes.BossPhase.PHASE_2_SKY_BREAKER, GameTypes.BossPhase.PHASE_3_CORE_MELTDOWN]


func _process(delta: float) -> void:
	super(delta)
	if _phase == GameTypes.BossPhase.EARLY_RISING or _phase == GameTypes.BossPhase.SKY_TEAR_INTRO:
		return
	var grow: float = _scale * kit.model_factor
	var height: float = _num("hover_height_m", 5.0) if not is_exposed() else 0.6
	_lift = move_toward(_lift, height if _is_afloat() else 0.0, delta * (4.0 if not is_exposed() else 22.0))
	_model.position.y = _lift + (sin(_clock * 1.3) * 0.5 if _is_afloat() and _lift > 1.0 else 0.0)
	_shape.position.y = 0.875 * grow + _lift
	set_meta("aim_height", 1.15 * grow + _lift)
	_crown_light.light_energy = 6.0 + 4.0 * sin(_clock * 8.0) if is_crown_open() else 0.0


func _tick_attacks(delta: float) -> void:
	if _home == Vector3.INF:
		_home = global_position
	if is_exposed():
		_exposed_left -= delta
		_busy = maxf(_busy, 0.1)
		if _exposed_left < _num("exposed_s", 9.0) - 1.2:
			_play("kneel", 0.6)
		if _exposed_left <= 0.0:
			_busy = 0.6
			Fx.pulse(get_parent(), Fx.center(self), 14.0, VIOLET, 0.6, true)
	_turn_prisms(delta)
	if is_crown_open():
		_run_portals(delta)


func _turn_prisms(delta: float) -> void:
	_orbit += delta * (0.55 if _phase != GameTypes.BossPhase.PHASE_2_SKY_BREAKER else 0.95)
	var grow: float = _scale * kit.model_factor
	for i: int in _prisms.size():
		if not _prisms[i].is_standing():
			_regrow[i] -= delta
			if _regrow[i] <= 0.0 and not is_exposed() and not is_crown_open():
				_prisms[i].set_standing(true, _num("prism_hp", 260.0))
				Fx.pulse(get_parent(), Fx.center(_prisms[i]), 6.0, VIOLET, 0.5, true)
				_emit_hp()
			else:
				continue
		var angle: float = _orbit + i * TAU / _prisms.size()
		var out: Vector3 = Vector3(sin(angle), 0, cos(angle))
		var spot: Vector3 = global_position + out * 0.68 * grow
		spot.y = _model.global_position.y + 0.32 * grow + sin(_clock * 1.7 + i * 1.6) * 0.8
		_prisms[i].global_transform = Transform3D(Basis(Vector3.UP, angle), spot)


## He floats: no gravity, no collisions, just a place he would rather be.
func _march(delta: float) -> void:
	var target: Node3D = Fx.nearest(get_tree(), &"heroes", global_position, 150.0)
	_lonely = 0.0 if target != null else _lonely + delta
	var goal: Vector3 = _home
	if is_crown_open():
		goal = Vector3(0, 0, 0)
	elif target != null and _phase == GameTypes.BossPhase.PHASE_2_SKY_BREAKER:
		var away: Vector3 = ((global_position - target.global_position) * Vector3(1, 0, 1)).normalized()
		goal = target.global_position + away * 24.0
	goal.y = _height_at(global_position) + (20.0 if is_crown_open() else 0.0)
	var step: Vector3 = goal - global_position
	var speed: float = 0.0 if is_exposed() else kit.march_speed
	var flat: Vector3 = Vector3(step.x, 0, step.z).limit_length(speed)
	global_position += Vector3(flat.x, clampf(step.y * 2.0, -14.0, 14.0), flat.z) * delta
	if target != null:
		var face: Vector3 = target.global_position - global_position
		_model.rotation.y = lerp_angle(_model.rotation.y, atan2(face.x, face.z), 1.0 - exp(-2.0 * delta))
	if _busy <= 0.0:
		_play("idle", 0.5)


# --- Attacks -------------------------------------------------------------------------------------

func _choose_attack() -> void:
	var hero: Node3D = Fx.nearest(get_tree(), &"heroes", global_position, 150.0)
	if hero == null:
		if _lonely > 45.0 and global_position.length() > 60.0:
			_lonely = 0.0
			_rpc_attack.rpc("blink", Vector3(34, _height_at(Vector3(34, 0, 0)), 0))
		elif global_position.length() < 60.0 and _ready_for("lances", 7.0):
			_rpc_attack.rpc("lances", Vector3.ZERO)
		return
	if is_crown_open():
		if _ready_for("lances", 8.0):
			_rpc_attack.rpc("lances", hero.global_position)
		return
	var near: bool = hero.global_position.distance_to(global_position) < 14.0
	var airborne: bool = is_target_airborne(hero)
	if has_nearby_melee_lunge() and _ready_for("swat", 5.5):
		_rpc_attack.rpc("swat", hero.global_position)
	elif airborne and _ready_for("missiles", 8.5):
		_rpc_attack.rpc("missiles", predict_target_pos(hero, 34.0))
	elif _phase == GameTypes.BossPhase.PHASE_2_SKY_BREAKER and _ready_for("raise", 11.0 if _ascended else 14.0):
		_rpc_attack.rpc("raise", global_position)
	elif near and _ready_for("nova", 9.0):
		_rpc_attack.rpc("nova", global_position)
	elif _phase == GameTypes.BossPhase.PHASE_1_ARMORED_MARCH and _ready_for("blink", 20.0):
		_rpc_attack.rpc("blink", _next_shrine(hero.global_position))
	elif _ready_for("lances", 10.0):
		_rpc_attack.rpc("lances", predict_target_pos(hero, 30.0))
	elif _ready_for("orbs", 5.0 if _ascended else 6.5):
		_rpc_attack.rpc("orbs", predict_target_pos(hero, 20.0))


## The next shrine of the highlands or the rift within reach, else the far side of the fight.
func _next_shrine(from: Vector3) -> Vector3:
	var best: Vector3 = Vector3.INF
	var best_d: float = 170.0
	var world: WorldGenerator = get_tree().get_first_node_in_group("world_generator") as WorldGenerator
	if world != null:
		for biome: int in [GameTypes.BiomeType.CRYSTAL_HIGHLANDS, GameTypes.BiomeType.ASH_RIFT]:
			for shrine: Vector3 in world.get_pois_in(biome):
				var d: float = shrine.distance_to(from)
				if shrine.distance_to(global_position) > 30.0 and d < best_d:
					best_d = d
					best = shrine
	if best == Vector3.INF:
		best = from + ((from - global_position) * Vector3(1, 0, 1)).normalized().rotated(Vector3.UP, randf_range(-0.9, 0.9)) * 30.0
	best.y = _height_at(best)
	return best


func _perform(kind: String, at: Vector3) -> void:
	match kind:
		"swat":
			perform_melee_swat(at, "swat")
		"missiles":
			_busy = 2.2
			_play("cast", 0.5, true)
			warn_ground(global_position, 9.0, 0.85)
			var target: Node3D = Fx.nearest(get_tree(), &"heroes", at, 150.0)
			if target != null:
				for i: int in (3 if _ascended else 2):
					_later(0.85 + i * 0.24, "missiles", func() -> void:
						if is_instance_valid(target):
							fire_homing_missile(Fx.center(self) + Vector3.UP * 2.0, target))
		"blink":
			_busy = 1.6
			_play("cast", 0.5, true)
			Fx.pulse(get_parent(), Fx.center(self), 12.0, VIOLET, 0.7, true)
			warn_ground(at, 9.0, 0.9)
			Fx.beam(get_parent(), at, at + Vector3.UP * 90.0, 0.8, VIOLET, 0.9)
			_later(0.9, kind, func() -> void: _appear(at))
		"orbs":
			_busy = 1.6
			_play("cast", 0.5, true)
			var count: int = 5 if _ascended else 3
			for i: int in count:
				_later(0.5 + i * 0.18, kind, func() -> void: launch_orb(Fx.center(self) + _side(i - (count - 1) * 0.5) * 3.0, _side(i - (count - 1) * 0.5) + Vector3.UP * 0.6))
		"lances":
			_busy = 1.8
			_play("channel", 0.6, true)
			for i: int in 7:
				var spot: Vector3 = at if i == 0 else at + Vector3(8.5, 0, 0).rotated(Vector3.UP, i * TAU / 6.0 + _clock)
				_drop_lance(spot, 1.1 + i * 0.12, kind)
		"nova":
			_busy = 2.0
			_play("roar", 0.8, true)
			warn_ground(global_position, 17.0, 1.0)
			_later(1.0, kind, func() -> void:
				Fx.pulse(get_parent(), Fx.center(self), 17.0, VIOLET, 0.4, true)
				VfxManager.shake_at(global_position, 0.7, 70.0)
				var near_h: Array[Node3D] = Fx.near(get_tree(), &"heroes", global_position, 24.0)
				var hit_any: bool = not Fx.near(get_tree(), &"heroes", global_position, 17.0).is_empty()
				_strike(global_position, 17.0, 60.0, 34.0, "archon_nova")
				if not hit_any and not near_h.is_empty():
					on_heavy_dodged())
		"raise":
			_busy = 2.4
			_play("roar", 0.5, true)
			Fx.pulse(get_parent(), global_position + Vector3.UP * 0.5, 40.0, VIOLET, 1.4)
			VfxManager.sound("boss_roar", Fx.center(self))
			_later(1.0, kind, _raise_the_fallen)


func _side(offset: float) -> Vector3:
	return _model.global_basis.x.normalized() * offset


func _appear(at: Vector3) -> void:
	global_position = at
	_home = at
	reset_physics_interpolation()
	Fx.pulse(get_parent(), Fx.center(self), 14.0, GOLD, 0.5, true)
	VfxManager.sound("sonic_boom", at)
	_strike(at, 9.0, 60.0, 30.0, "archon_blink")


func launch_orb(from: Vector3, way: Vector3) -> void:
	_orb_id += 1
	var orb: VoidOrb = VoidOrb.new()
	orb.setup(self, way, _orb_id)
	get_parent().add_child(orb)
	orb.global_position = from
	orb.reset_physics_interpolation()


func _drop_lance(at: Vector3, wait: float, kind: String) -> void:
	at.y = _height_at(at)
	Fx.pulse(get_parent(), at + Vector3.UP * 0.4, 3.6, WARN, wait)
	_later(wait, kind, func() -> void:
		Fx.beam(get_parent(), at, at + Vector3.UP * 80.0, 1.3, GOLD, 0.3)
		VfxManager.explosion(at, 3.0)
		_strike(at, 3.8, 62.0, 20.0, "crown_lance"))


# --- The tide ------------------------------------------------------------------------------------

## Called on the group "necromancers" whenever a raider dies.
func on_raider_fell(at: Vector3, biome: int) -> void:
	if at.distance_to(global_position) < 90.0:
		_graves.append([at, biome])
		if _graves.size() > 12:
			_graves.pop_front()


func get_grave_count() -> int:
	return _graves.size()


func _raise_the_fallen() -> void:
	var director: RunDirector = get_tree().get_first_node_in_group("run_director") as RunDirector
	if director == null or not NetProtocol.is_server_authority():
		return
	var room: int = int(_num("zombie_max", 8.0)) - get_tree().get_nodes_in_group("void_zombies").size()
	# The rift always holds a few bodies of its own, so the tide never runs dry.
	while _graves.size() < 3:
		_graves.append([global_position + Vector3(randf_range(-14, 14), 0, randf_range(-14, 14)), GameTypes.BiomeType.ASH_RIFT])
	for i: int in mini(room, mini(_graves.size(), 5)):
		var grave: Array = _graves.pop_back()
		var body: EnemyBase = director.spawn_enemy(grave[0], grave[1], GameTypes.EnemyGimmickType.STANDARD)
		body.raise_undead.rpc()


# --- Singularity ---------------------------------------------------------------------------------

@rpc("authority", "call_local", "reliable")
func _rpc_phase(phase: int) -> void:
	super(phase)
	_exposed_left = 0.0
	if phase != GameTypes.BossPhase.PHASE_3_CORE_MELTDOWN:
		return
	for prism: MirrorPrism in _prisms:
		if prism.is_standing():
			_rpc_shatter(prism.index, _core_id + 1)
	Fx.pulse(get_parent(), Fx.center(self), 16.0, VIOLET, 0.6, true)
	global_position = Vector3(0, _height_at(Vector3.ZERO) + 20.0, 0)
	reset_physics_interpolation()
	_open_portals()
	if NetProtocol.is_server_authority():
		Fx.ticker("%s hangs over the compound. Break the crown." % get_display_name())


func get_portal_count() -> int:
	return _portals.size()


func _open_portals() -> void:
	for i: int in PORTALS:
		var gate: Node3D = Node3D.new()
		gate.top_level = true
		var rim: MeshInstance3D = Fx.mesh(Fx.ring(5.0, 0.45), Fx.glow(VIOLET, 5.0))
		var inner: MeshInstance3D = Fx.mesh(Fx.ring(4.1, 0.2), Fx.glow(GOLD, 3.0))
		var hole: MeshInstance3D = Fx.mesh(Fx.tube(4.7, 0.1), Fx.matte(Color(0.03, 0.01, 0.06), 0.8))
		for part: MeshInstance3D in [rim, inner, hole]:
			part.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			gate.add_child(part)
		for c: int in 5:
			var shard: Node3D = Identity.model(SHARED + "rift_crystal_cluster_lod0.glb", Vector3.ONE, VIOLET)
			shard.position = Vector3(0, 0, 5.0).rotated(Vector3.UP, c * TAU / 5.0)
			shard.rotation = Vector3(PI * 0.5, c * TAU / 5.0, 0)
			shard.scale = Vector3.ONE * 1.8
			gate.add_child(shard)
		add_child(gate)
		var angle: float = i * TAU / PORTALS + 0.5
		var spot: Vector3 = Vector3(sin(angle) * 34.0, global_position.y + 9.0, cos(angle) * 34.0)
		# The disc lies in XZ, so its axis is turned towards the middle of the arena.
		var axis: Vector3 = (Vector3(0, global_position.y - 14.0, 0) - spot).normalized()
		var side: Vector3 = axis.cross(Vector3.UP).normalized()
		gate.global_transform = Transform3D(Basis(side, axis, side.cross(axis)), spot)
		gate.scale = Vector3.ONE * 0.05
		create_tween().tween_property(gate, "scale", Vector3.ONE, 1.2).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT).set_delay(0.3 * i)
		_portals.append(gate)
		var beam: MeshInstance3D = Fx.mesh(Fx.tube(1.0, 1.0), Fx.glow(VIOLET, 6.0, 0.8))
		beam.top_level = true
		beam.visible = false
		beam.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(beam)
		_portal_beams.append(beam)


## Orbs from the portals in turn, and every nine seconds beams that sweep right across the arena.
func _run_portals(delta: float) -> void:
	_portal_clock += delta
	_orb_clock += delta
	if _orb_clock > (1.5 if _ascended else 2.1):
		_orb_clock = 0.0
		var gate: Node3D = _portals[_orb_id % _portals.size()]
		launch_orb(gate.global_position + gate.global_basis.y.normalized() * 1.5, gate.global_basis.y)
	var t: float = fmod(_portal_clock, 9.0) - (9.0 - BEAM_S)
	for i: int in _portals.size():
		var on: bool = t > 0.0
		_portal_beams[i].visible = on
		if not on:
			continue
		var warm: bool = t < BEAM_WARM_S
		var from: Vector3 = _portals[i].global_position
		var base: float = atan2(-from.x, -from.z) + sin((t / BEAM_S - 0.5) * PI) * 0.7
		var to: Vector3 = from * Vector3(1, 0, 1) + Vector3(sin(base), 0, cos(base)) * 62.0
		to.y = _height_at(to)
		Fx.stretch(_portal_beams[i], from, to, 0.1 if warm else 0.7 + 0.1 * sin(_clock * 40.0))
		if not warm and NetProtocol.is_server_authority():
			_burn_line(from, to, 1.8, _num("portal_beam_dps", 95.0) * delta)


func _cancel_attacks() -> void:
	for beam: MeshInstance3D in _portal_beams:
		beam.visible = false
	if is_crown_open():
		_portal_clock = 0.0


# --- Collapse ------------------------------------------------------------------------------------

## The crown bursts, the portals shut and the king comes down out of the sky.
func _on_fallen(direction: Vector3) -> void:
	_exposed_left = 0.0
	_set_heat(0.0)
	for prism: MirrorPrism in _prisms:
		prism.set_standing(false, 0.0)
	for gate: Node3D in _portals:
		Fx.pulse(get_parent(), gate.global_position, 7.0, VIOLET, 0.5, true)
		gate.visible = false
	var spot: Vector3 = global_position + direction * 26.0 if global_position.length() < 20.0 else global_position
	spot.y = _height_at(spot)
	create_tween().tween_property(self, "global_position", spot, 1.5).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
	var loose: RigidBody3D = RigidBody3D.new()
	loose.collision_layer = 32
	loose.collision_mask = 1 | 2
	loose.mass = 300.0
	var grow: float = _scale * kit.model_factor
	loose.add_child(Fx.box_collider(Vector3(0.3, 0.2, 0.3) * grow, Vector3(0, 0.1, 0) * grow))
	get_parent().add_child(loose)
	loose.global_transform = Transform3D(Basis.IDENTITY, get_crown_position())
	_crown.reparent(loose)
	loose.linear_velocity = direction * 9.0 + Vector3.UP * 14.0
	loose.angular_velocity = Vector3(2.5, 1.0, 3.0)
	Fx.pulse(get_parent(), loose.global_position, 18.0, GOLD, 0.8, true)
