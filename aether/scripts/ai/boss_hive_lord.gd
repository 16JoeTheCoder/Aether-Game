class_name BossHiveLord
extends BossBase

## The Hive-Lord: a floating brood warlock behind three prism obelisks. Shatter a seal, throw the storm-core
## it drops back at him, and he crashes to the ground for ten seconds of open season.
## Phase 1 Hive Court: brood, mace and shard rain. Phase 2 Prism Court: blinks and a turning beam lattice.
## Phase 3 Broken Crown: rift wells and ground rings that have to be jumped.

const VIOLET: Color = Color(0.85, 0.3, 1.0)
const ICE: Color = Color(0.4, 0.9, 1.0)
const OBELISKS: int = 3
const LATTICE_WARM_S: float = 1.4
## Bone, offset from the bone in model space, tilt in degrees and size of each seal.
const SEALS: Array[Array] = [
	["spine_03", Vector3(0, 0.02, 0.19), Vector3(0, 180, 0), 0.42],
	["upperarm_l", Vector3(0.02, 0.09, 0.0), Vector3(90, 0, 0), 0.36],
	["upperarm_r", Vector3(-0.02, 0.09, 0.0), Vector3(90, 0, 0), 0.36],
	["spine_02", Vector3(0, 0.04, -0.2), Vector3.ZERO, 0.42],
]
## Bone, offset, tilt and size of the crystal growth.
const GROWTHS: Array[Array] = [
	["Head", Vector3(0, 0.17, -0.05), Vector3(-18, 0, 0), 0.34], ["clavicle_l", Vector3(0.12, 0.06, -0.09), Vector3(-25, 0, -35), 0.36],
	["clavicle_r", Vector3(-0.12, 0.06, -0.09), Vector3(-25, 0, 35), 0.36], ["lowerarm_l", Vector3(0.08, 0.05, 0), Vector3(0, 0, -30), 0.2],
	["spine_01", Vector3(0, 0.05, -0.12), Vector3(-70, 0, 0), 0.26],
]

var _rim: ShaderMaterial
var _obelisks: Array[Node3D] = []
var _orbit: float = 0.0
var _lift: float = 0.0
var _crash_left: float = 0.0
var _lattice_left: float = 0.0
var _lattice_beams: Array[MeshInstance3D] = []


func _num(key: String, fallback: float) -> float:
	return GameConfig.num("boss_hive_lord." + key, fallback)


# --- Body ----------------------------------------------------------------------------------------

## The pack body keeps its own textures, tinted cold, under the shared creature rim shader.
func _dress_model() -> Array[ShaderMaterial]:
	_rim = ShaderMaterial.new()
	_rim.shader = load("res://assets/shaders/biome_rim.gdshader") as Shader
	_rim.set_shader_parameter("rim_color", VIOLET)
	_rim.set_shader_parameter("rim_strength", 0.7)
	for found: Node in _model.find_children("*", "MeshInstance3D", true, false):
		var mi: MeshInstance3D = found as MeshInstance3D
		mi.material_overlay = _rim
		for s: int in mi.mesh.get_surface_count():
			var source: StandardMaterial3D = mi.mesh.surface_get_material(s) as StandardMaterial3D
			if source != null:
				var skin: StandardMaterial3D = source.duplicate() as StandardMaterial3D
				skin.albedo_color = Color(0.9, 1.3, 2.2)
				mi.set_surface_override_material(s, skin)
	return [_rim]


func _set_heat(value: float) -> void:
	_rim.set_shader_parameter("rim_strength", 0.4 + value * 0.35)
	_rim.set_shader_parameter("charge", value * 0.07)


func _build_extras() -> void:
	collision_mask = 0
	_cooldowns = {"brood": 6.0, "sweep": 3.0, "shards": 4.0, "rush": 8.0, "lattice": 6.0, "wells": 5.0, "rings": 8.0, "missiles": 5.5, "swat": 4.5}
	for i: int in SEALS.size():
		var seal: Node3D = _mount(SEALS[i], "glowing_armor_plate")
		seal.name = "Plate_%d" % i
		var socket: Node3D = Node3D.new()
		socket.name = "Socket_Plate%d" % i
		seal.get_parent().add_child(socket)
		socket.transform = seal.transform
	for growth: Array in GROWTHS:
		_mount(growth, "rift_crystal_cluster")
	for i: int in OBELISKS:
		var obelisk: Node3D = Identity.model(SHARED + "prism_obelisk_shield_lod0.glb", Vector3(1, 2.4, 1), VIOLET)
		obelisk.top_level = true
		add_child(obelisk)
		_obelisks.append(obelisk)
		var beam: MeshInstance3D = Fx.mesh(Fx.tube(1.0, 1.0), Fx.glow(VIOLET, 5.0, 0.75))
		beam.top_level = true
		beam.visible = false
		add_child(beam)
		_lattice_beams.append(beam)


func is_crashed() -> bool:
	return _crash_left > 0.0


func get_crash_left() -> float:
	return _crash_left


func _damage_mult() -> float:
	return _num("crash_damage_mult", 2.0) if is_crashed() else _num("ward_damage_mult", 0.6)


## He floats, so nothing shakes when he moves.
func _footfall() -> void:
	pass


## The hitbox floats with the body, so gravity must not pull the feet to the ground: the terrain height does that.
func _walk(flat: Vector3, delta: float) -> void:
	super(flat, delta)
	_stand()


func _settle(_delta: float) -> void:
	_stand()


func _stand() -> void:
	velocity.y = 0.0
	global_position.y = _height_at(global_position)


func _process(delta: float) -> void:
	super(delta)
	var grow: float = _scale * kit.model_factor
	var afloat: bool = not is_crashed() and _phase != GameTypes.BossPhase.COLLAPSE_MONUMENT and _phase != GameTypes.BossPhase.SKY_TEAR_INTRO and _phase != GameTypes.BossPhase.DORMANT
	if _phase != GameTypes.BossPhase.SKY_TEAR_INTRO:
		_lift = move_toward(_lift, _num("hover_height_m", 3.5) if afloat else 0.0, delta * (4.0 if afloat else 26.0))
		_model.position.y = _lift + (sin(_clock * 1.6) * 0.5 if afloat and _lift > 1.0 else 0.0)
		_shape.position.y = 0.875 * grow + _lift
		set_meta("aim_height", 1.1 * grow + _lift)
	if _phase == GameTypes.BossPhase.COLLAPSE_MONUMENT:
		return
	_orbit += delta * (0.9 if _lattice_left <= 0.0 else 0.55)
	for i: int in _obelisks.size():
		_place_obelisk(i, grow, delta)


func _place_obelisk(i: int, grow: float, delta: float) -> void:
	var angle: float = _orbit + i * TAU / OBELISKS
	var spread: float = 17.0 if _lattice_left > 0.0 else 0.85 * grow
	var spot: Vector3 = global_position + Vector3(cos(angle), 0, sin(angle)) * spread
	spot.y = _model.global_position.y + 0.45 * grow + sin(_clock * 2.0 + i * 2.0) * 0.6
	if _lattice_left > 0.0 or is_crashed():
		spot.y = _height_at(spot) + (0.4 if _lattice_left > 0.0 else -0.4)
	var tilt: Basis = Basis.from_euler(Vector3(1.2 if is_crashed() else 0.0, -angle, 0))
	var target: Transform3D = Transform3D(tilt.scaled(Vector3.ONE * _scale * 0.55), spot)
	_obelisks[i].global_transform = _obelisks[i].global_transform.interpolate_with(target, 1.0 - exp(-5.0 * delta))


# --- Crash window --------------------------------------------------------------------------------

func _on_interrupted() -> void:
	_crash_left = _num("crash_window_s", 10.0)
	_busy = _crash_left
	_play("stagger", 0.6, true)
	Fx.spike(get_tree(), "hive_lord_crash")
	VfxManager.explosion(global_position, 8.0)
	VfxManager.shake_at(global_position, 0.9, 160.0)
	if NetProtocol.is_server_authority():
		Fx.ticker("%s is grounded for %d seconds. Hit it with everything." % [get_display_name(), int(_crash_left)])


func _tick_attacks(delta: float) -> void:
	if is_crashed():
		_crash_left -= delta
		_busy = maxf(_busy, 0.1)
		if _crash_left < _num("crash_window_s", 10.0) - 0.9:
			_play("kneel", 0.7)
		if _crash_left <= 0.0:
			Fx.pulse(get_parent(), Fx.center(self), 12.0, VIOLET, 0.6, true)
			_busy = 0.6
	_run_lattice(delta)


func _cancel_attacks() -> void:
	_lattice_left = 0.0
	for beam: MeshInstance3D in _lattice_beams:
		beam.visible = false


# --- Attacks -------------------------------------------------------------------------------------

func _choose_attack() -> void:
	var hero: Node3D = Fx.nearest(get_tree(), &"heroes", global_position, 130.0)
	var prism: bool = _phase != GameTypes.BossPhase.PHASE_1_ARMORED_MARCH
	var crown: bool = _phase == GameTypes.BossPhase.PHASE_3_CORE_MELTDOWN
	var airborne: bool = is_target_airborne(hero)
	if _ready_for("brood", 26.0):
		_rpc_attack.rpc("brood", global_position)
	elif hero == null:
		pass
	elif has_nearby_melee_lunge() and _ready_for("swat", 5.5):
		_rpc_attack.rpc("swat", hero.global_position)
	elif airborne and _ready_for("missiles", 8.5):
		_rpc_attack.rpc("missiles", predict_target_pos(hero, 34.0))
	elif crown and not airborne and _ready_for("rings", 11.0):
		_rpc_attack.rpc("rings", global_position)
	elif crown and _ready_for("wells", 9.0):
		_rpc_attack.rpc("wells", predict_target_pos(hero, 22.0))
	elif prism and hero.global_position.distance_to(global_position) < 40.0 and _ready_for("lattice", 17.0):
		_rpc_attack.rpc("lattice", global_position)
	elif prism and hero.global_position.distance_to(global_position) > 26.0 and _ready_for("rush", 12.0):
		var side: Vector3 = (global_position - hero.global_position) * Vector3(1, 0, 1)
		var spot: Vector3 = hero.global_position + side.normalized().rotated(Vector3.UP, randf_range(-0.8, 0.8)) * 14.0
		_rpc_attack.rpc("rush", _reachable(spot, 70.0, true))
	elif hero.global_position.distance_to(global_position) < 15.0 and _ready_for("sweep", 5.5):
		_rpc_attack.rpc("sweep", predict_target_pos(hero, 22.0))
	elif _ready_for("shards", 6.0 if _ascended else 8.0):
		_rpc_attack.rpc("shards", predict_target_pos(hero, 28.0))


func _perform(kind: String, at: Vector3) -> void:
	match kind:
		"swat":
			perform_melee_swat(at, "swat")
			swing("sweep", 0.4, 0.9)
		"missiles":
			_busy = 2.2
			_cast(0.85)
			warn_ground(global_position, 8.0, 0.85)
			var target: Node3D = Fx.nearest(get_tree(), &"heroes", at, 140.0)
			if target != null:
				for i: int in (3 if _ascended else 2):
					_later(0.85 + i * 0.24, "missiles", func() -> void:
						if is_instance_valid(target):
							fire_homing_missile(Fx.center(self) + Vector3.UP * 2.0, target))
		"brood":
			_busy = 2.2
			_cast(0.9)
			VfxManager.sound("boss_roar", Fx.center(self))
			_later(0.9, kind, _hatch)
		"sweep":
			_busy = 2.6
			swing("sweep", 0.4, 0.9)
			var forward: Vector3 = (at - global_position) * Vector3(1, 0, 1)
			var hit_at: Vector3 = global_position + forward.normalized() * minf(8.0, forward.length())
			hit_at.y = _height_at(hit_at)
			warn_ground(hit_at, 7.5, 0.9)
			_later(0.9, kind, func() -> void:
				VfxManager.explosion(hit_at, 6.0)
				VfxManager.shake_at(hit_at, 0.8, 70.0)
				var near_h: Array[Node3D] = Fx.near(get_tree(), &"heroes", hit_at, 14.0)
				var hit_any: bool = not Fx.near(get_tree(), &"heroes", hit_at, 7.5).is_empty()
				_strike(hit_at, 7.5, 150.0, 34.0, "hive_mace")
				if not hit_any and not near_h.is_empty():
					on_heavy_dodged())
		"shards":
			_busy = 1.8
			_cast(0.9)
			var line: Vector3 = ((at - global_position) * Vector3(1, 0, 1)).normalized()
			for i: int in 9:
				var along: float = (i - 3) * 4.2
				var side: float = 0.0 if i % 2 == 0 else (3.6 if i % 4 == 1 else -3.6)
				_drop_shard(at + line * along + line.cross(Vector3.UP) * side, 0.9 + i * 0.09, kind)
		"rush":
			var seconds: float = maxf(0.45, _flat_distance(at) / 48.0)
			_busy = 1.6 + seconds
			_play("roar", 0.6, true)
			Fx.pulse(get_parent(), Fx.center(self), 10.0, VIOLET, 0.6, true)
			warn_ground(at, 8.0, 0.9 + seconds)
			_later(0.9, kind, func() -> void:
				_play("rush", 1.4, true)
				VfxManager.sound("sonic_boom", global_position)
				_travel(kind, at, seconds, 6.0, func() -> void:
					Fx.pulse(get_parent(), Fx.center(self), 12.0, ICE, 0.5, true)
					_strike(at, 8.0, 80.0, 30.0, "hive_blink")))
			_later(0.9 + seconds - 0.22, kind, swing.bind("sweep", 0.4, 0.22, 0.6))
		"lattice":
			_busy = 6.4
			_play("channel", 0.6, true)
			_lattice_left = 6.0
		"wells":
			_busy = 1.6
			_cast(0.8)
			for i: int in 3:
				var spot: Vector3 = at + Vector3(11, 0, 0).rotated(Vector3.UP, i * TAU / 3.0 + _clock)
				spot.y = _height_at(spot)
				for beat: int in 6:
					_later(0.8 + beat * 0.45, kind, _pull_well.bind(spot, beat == 5))
		"rings":
			_busy = 3.6
			for i: int in 3:
				_later(maxf(0.0, i * 0.85), kind, swing.bind("sweep", 0.4, 0.9 if i == 0 else 0.85, 2.0))
				_later(0.9 + i * 0.85, kind, _launch_ring.bind(global_position))


func _perform_siege(at: Vector3) -> void:
	super(at)
	swing("sweep", 0.4, 1.0)


func _hatch() -> void:
	VfxManager.dust(global_position, 9.0)
	var director: RunDirector = get_tree().get_first_node_in_group("run_director") as RunDirector
	if director == null or not NetProtocol.is_server_authority() or director.get_enemy_count() > 40:
		return
	for i: int in 6 if _ascended else 4:
		var spot: Vector3 = global_position + Vector3(9, 0.5, 0).rotated(Vector3.UP, i * TAU / 6.0)
		director.spawn_enemy(spot, GameTypes.BiomeType.CRYSTAL_HIGHLANDS, GameTypes.EnemyGimmickType.BILE_TICK if i == 0 else GameTypes.EnemyGimmickType.STANDARD)


func _drop_shard(at: Vector3, wait: float, kind: String) -> void:
	at.y = _height_at(at)
	Fx.pulse(get_parent(), at + Vector3.UP * 0.4, 3.0, WARN, wait)
	_later(wait - 0.2, kind, func() -> void: Fx.beam(get_parent(), at, at + Vector3.UP * 60.0, 0.35, VIOLET, 0.35))
	_later(wait, kind, func() -> void:
		var shard: Node3D = Identity.model(SHARED + "rift_crystal_cluster_lod0.glb", Vector3.ONE, VIOLET)
		shard.scale = Vector3.ONE * 2.6
		get_parent().add_child(shard)
		shard.global_position = at
		shard.rotation.y = at.x
		var tw: Tween = shard.create_tween()
		tw.tween_interval(2.0)
		tw.tween_property(shard, "scale", Vector3.ONE * 0.05, 0.4)
		tw.tween_callback(shard.queue_free)
		VfxManager.spark(at + Vector3.UP, Vector3.UP, VIOLET, 18)
		_strike(at, 3.4, 70.0, 18.0, "rift_shard"))


## The obelisks land in a triangle and join up with beams that turn with them.
func _run_lattice(delta: float) -> void:
	if _lattice_left <= 0.0:
		return
	_lattice_left -= delta
	var warm: bool = _lattice_left > 6.0 - LATTICE_WARM_S
	for i: int in _obelisks.size():
		var from: Vector3 = _obelisks[i].global_position + Vector3.UP * 1.6
		var to: Vector3 = _obelisks[(i + 1) % _obelisks.size()].global_position + Vector3.UP * 1.6
		_lattice_beams[i].visible = _lattice_left > 0.0
		Fx.stretch(_lattice_beams[i], from, to, 0.08 if warm else 0.5 + 0.08 * sin(_clock * 40.0))
		if not warm and NetProtocol.is_server_authority():
			_burn_line(from, to, 1.5, 120.0 * delta)


func _pull_well(at: Vector3, bursts: bool) -> void:
	Fx.pulse(get_parent(), at + Vector3.UP, 7.0 if bursts else 2.5, VIOLET, 0.45, true)
	if bursts:
		VfxManager.explosion(at, 5.0)
		_strike(at, 6.0, 110.0, 28.0, "rift_well")
	elif NetProtocol.is_server_authority():
		for hero: Node3D in Fx.near(get_tree(), &"heroes", at, 13.0):
			PhysicsImpactBus.impact(hero, 0, 4.0, "rift_well", (at - hero.global_position).limit_length(7.0), Fx.center(hero))


## A ring that hugs the ground: be in the air when it passes.
func _launch_ring(at: Vector3) -> void:
	Fx.pulse(get_parent(), at + Vector3.UP * 0.6, 34.0, ICE, 1.6)
	VfxManager.sound("slam", at)
	VfxManager.shake_at(at, 0.5, 80.0)
	if not NetProtocol.is_server_authority():
		return
	for hero: Node3D in Fx.near(get_tree(), &"heroes", at, 34.0):
		# Matches the cubic ease-out of the ring's visual.
		var reach: float = clampf(hero.global_position.distance_to(at) / 34.0, 0.0, 0.98)
		var arrives: float = 1.6 * (1.0 - pow(1.0 - reach, 1.0 / 3.0))
		get_tree().create_timer(arrives).timeout.connect(_ring_hits.bind(hero.get_path(), at))


func _ring_hits(path: NodePath, at: Vector3) -> void:
	var hero: Node3D = get_node_or_null(path) as Node3D
	if hero != null and _phase != GameTypes.BossPhase.COLLAPSE_MONUMENT and hero.global_position.y < _height_at(hero.global_position) + 1.6:
		PhysicsImpactBus.impact(hero, 0, 65.0, "crown_ring", ((hero.global_position - at) * Vector3(1, 0, 1)).normalized() * 14.0 + Vector3.UP * 12.0, Fx.center(hero))


# --- Collapse ------------------------------------------------------------------------------------

## The obelisks go dead and topple as real rigid bodies around the body.
func _on_fallen(direction: Vector3) -> void:
	_crash_left = 0.0
	_set_heat(0.0)
	for i: int in _obelisks.size():
		var slab: RigidBody3D = RigidBody3D.new()
		slab.collision_layer = 32
		slab.collision_mask = 1 | 2
		slab.mass = 400.0
		var size: float = _scale * 0.55
		slab.add_child(Fx.box_collider(Vector3(0.8, 2.3, 0.8) * size, Vector3(0, 1.2, 0) * size))
		get_parent().add_child(slab)
		slab.global_transform = Transform3D(_obelisks[i].global_basis.orthonormalized(), _obelisks[i].global_position + Vector3.UP * 0.5)
		_obelisks[i].top_level = false
		_obelisks[i].reparent(slab)
		slab.linear_velocity = direction * 5.0 + Vector3(randf_range(-7, 7), 9.0, randf_range(-7, 7))
		slab.angular_velocity = Vector3(randf_range(-3, 3), randf_range(-3, 3), randf_range(-3, 3))
	_obelisks.clear()
