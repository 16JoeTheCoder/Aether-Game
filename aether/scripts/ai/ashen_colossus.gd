class_name AshenColossus
extends BossBase

## The Ashen Colossus: a twenty-metre basalt titan that sleeps in the Ash Rift, and wakes only when the other seven have fallen.

const ROAR_RADIUS_M: float = 45.0

var _beam_left: float = 0.0
var _beam_warm: float = 0.0
var _beam_end: Vector3 = Vector3.ZERO
var _twin_left: float = 0.0
var _twin_angle: float = 0.0
var _beam: MeshInstance3D
var _twins: Array[MeshInstance3D] = []


func _build_extras() -> void:
	_cooldowns = {"sweep": 3.0, "barrage": 6.0, "roar": 5.0, "beam": 9.0, "hunters": 12.0, "fissures": 4.0, "invert": 14.0, "missiles": 5.0, "swat": 4.0}
	_beam = Fx.mesh(Fx.tube(1.0, 1.0), Fx.glow(HOT, 6.0, 0.8))
	_beam.top_level = true
	_beam.visible = false
	add_child(_beam)


func _cancel_attacks() -> void:
	_beam_warm = 0.0
	_beam_left = 0.0
	_twin_left = 0.0
	_beam.visible = false


func _perform_siege(at: Vector3) -> void:
	super(at)
	swing("slam", 0.4, 1.0)


# --- Attacks -------------------------------------------------------------------------------------

func _choose_attack() -> void:
	var sky: bool = _phase != GameTypes.BossPhase.PHASE_1_ARMORED_MARCH
	var hero: Node3D = Fx.nearest(get_tree(), &"heroes", global_position, 130.0)
	var airborne: bool = is_target_airborne(hero)
	if sky and _ready_for("hunters", 30.0):
		_summon_hunters()
	if hero != null and has_nearby_melee_lunge() and _ready_for("swat", 5.5):
		_rpc_attack.rpc("swat", hero.global_position)
	elif hero != null and airborne and _ready_for("missiles", 8.5):
		_rpc_attack.rpc("missiles", predict_target_pos(hero, 34.0))
	elif _ascended and _ready_for("invert", 22.0):
		_rpc_attack.rpc("invert", global_position)
	elif hero != null and not airborne and hero.global_position.distance_to(global_position) < 16.0 and _ready_for("sweep", 6.0):
		_rpc_attack.rpc("sweep", predict_target_pos(hero, 24.0))
	elif sky and hero != null and airborne and _ready_for("roar", 18.0):
		_rpc_attack.rpc("roar", global_position)
	elif sky and hero != null and _ready_for("beam", 14.0):
		_rpc_attack.rpc("twin" if _ascended and randf() < 0.5 else "beam", predict_target_pos(hero, 40.0))
	elif _phase == GameTypes.BossPhase.PHASE_3_CORE_MELTDOWN and _ready_for("fissures", 7.0):
		_rpc_attack.rpc("fissures", global_position)
	elif hero != null and _ready_for("barrage", 9.0):
		_barrage()


func _summon_hunters() -> void:
	var director: RunDirector = get_tree().get_first_node_in_group("run_director") as RunDirector
	if director == null:
		return
	for i: int in 4:
		var angle: float = i * TAU / 4.0
		director.spawn_enemy(Fx.center(self) + Vector3(cos(angle), 0.6, sin(angle)) * 12.0, GameTypes.BiomeType.ASH_RIFT, GameTypes.EnemyGimmickType.VOID_HUNTER)


func _barrage() -> void:
	var spots: PackedVector3Array = PackedVector3Array()
	var heroes: Array[Node3D] = Fx.near(get_tree(), &"heroes", global_position, 130.0)
	for i: int in randi_range(3, 5):
		var hero: Node3D = heroes[randi() % heroes.size()]
		var pred: Vector3 = predict_target_pos(hero, 30.0, 2.5)
		spots.append(pred + Vector3(randf_range(-5, 5), 0.0, randf_range(-5, 5)))
	_rpc_barrage.rpc(spots)


@rpc("authority", "call_local", "reliable")
func _rpc_barrage(spots: PackedVector3Array) -> void:
	_busy = 2.2
	swing("hurl", 0.38, 0.7, 1.0)
	for i: int in spots.size():
		_lob(spots[i], 0.7 + i * 0.16)


func _lob(spot: Vector3, wait: float) -> void:
	var ground: Vector3 = Vector3(spot.x, _height_at(spot), spot.z)
	var bomb: Node3D = Node3D.new()
	bomb.add_child(Fx.mesh(Fx.ball(1.3), Fx.glow(HOT, 5.0)))
	bomb.add_child(Fx.trail(Color(1.0, 0.4, 0.1, 0.8), 2.2, 0.8))
	bomb.visible = false
	get_parent().add_child(bomb)
	Fx.pulse(get_parent(), ground + Vector3.UP * 0.5, 5.0, WARN, wait + 1.5)
	var tw: Tween = bomb.create_tween()
	tw.tween_interval(wait)
	tw.tween_callback(func() -> void:
		bomb.global_position = get_socket_position("Socket_FistR")
		bomb.visible = true)
	var progress: Callable = func(t: float) -> void:
		var from: Vector3 = get_socket_position("Socket_FistR") if t <= 0.0 else bomb.get_meta("from", ground)
		if t <= 0.0:
			bomb.set_meta("from", from)
		bomb.global_position = from.lerp(ground, t) + Vector3.UP * sin(t * PI) * 26.0
	tw.tween_method(progress, 0.0, 1.0, 1.5)
	tw.tween_callback(func() -> void:
		VfxManager.explosion(ground, 5.0)
		_strike(ground, 5.0, 90.0, 24.0, "magma_barrage")
		bomb.queue_free())


func _perform(kind: String, at: Vector3) -> void:
	match kind:
		"swat":
			perform_melee_swat(at, "swat")
			swing("sweep", 0.64, 0.9)
		"missiles":
			_busy = 2.4
			_play("roar", 0.7, true)
			for i: int in (4 if _ascended else 3):
				_later(0.85 + i * 0.22 - 0.2, "missiles", swing.bind("hurl", 0.38, 0.2))
			warn_ground(global_position, 10.0, 0.85)
			var target: Node3D = Fx.nearest(get_tree(), &"heroes", at, 140.0)
			if target != null:
				for i: int in (4 if _ascended else 3):
					_later(0.85 + i * 0.22, "missiles", func() -> void:
						if is_instance_valid(target):
							fire_homing_missile(get_socket_position("Socket_FistR") + Vector3.UP * 2.5, target))
		"sweep":
			_busy = 2.8
			swing("sweep", 0.64, 1.0)
			var forward: Vector3 = (at - global_position)
			forward.y = 0.0
			var hit_at: Vector3 = global_position + forward.normalized() * minf(9.0, forward.length())
			warn_ground(hit_at, 8.5, 1.0)
			_later(1.0, "sweep", func() -> void:
				VfxManager.explosion(hit_at, 7.0)
				VfxManager.shake_at(hit_at, 0.9, 70.0)
				var near_heroes: Array[Node3D] = Fx.near(get_tree(), &"heroes", hit_at, 15.0)
				var struck_any: bool = not Fx.near(get_tree(), &"heroes", hit_at, 8.5).is_empty()
				_strike(hit_at, 8.5, 180.0, 34.0, "tectonic_sweep")
				if not struck_any and not near_heroes.is_empty():
					on_heavy_dodged())
		"roar":
			_busy = 3.4
			swing("roar", 0.7, 2.5, 0.8)
			for i: int in 5:
				_later(i * 0.5, "roar", func() -> void: Fx.pulse(get_parent(), get_socket_position("Socket_Mouth"), 7.0 + i * 1.5, WARN, 0.5, true))
			_later(2.5, "roar", _roar)
		"beam":
			_busy = 4.4
			_play("beam", 0.6, true)
			_beam_warm = 1.8
			_beam_left = 2.2
			_beam_end = at
		"twin":
			_busy = 4.8
			_play("beam", 0.6, true)
			_twin_left = 4.6
			_twin_angle = 0.0
		"fissures":
			_busy = 2.0
			swing("slam", 0.4, 1.4, 0.5)
			for i: int in 8:
				var angle: float = i * TAU / 8.0 + _clock
				for ring: int in 2:
					var spot: Vector3 = global_position + Vector3(cos(angle + ring * 0.4), 0, sin(angle + ring * 0.4)) * (12.0 + ring * 13.0)
					spot.y = _height_at(spot)
					Fx.pulse(get_parent(), spot + Vector3.UP * 0.5, 4.5, WARN, 1.4)
					_later(1.4 + ring * 0.3, "fissures", func() -> void:
						Fx.beam(get_parent(), spot, spot + Vector3.UP * 14.0, 1.6, HOT, 0.5)
						VfxManager.explosion(spot, 4.0)
						_strike(spot, 4.8, 100.0, 26.0, "fissure"))
		"invert":
			_busy = 1.6
			swing("roar", 0.7, 0.9)
			Fx.pulse(get_parent(), global_position + Vector3.UP, 25.0, Color(0.7, 0.4, 1.0), 1.4, true)
			_later(0.9, "invert", _invert)


func _roar() -> void:
	VfxManager.sound("boss_roar", Fx.center(self))
	VfxManager.shake_at(global_position, 1.0, 160.0)
	Fx.pulse(get_parent(), Fx.center(self), ROAR_RADIUS_M, HOT, 0.7)
	if not NetProtocol.is_server_authority():
		return
	for hero: Node3D in Fx.near(get_tree(), &"heroes", global_position, ROAR_RADIUS_M):
		if hero.global_position.y > _height_at(hero.global_position) + 2.5:
			PhysicsImpactBus.impact(hero, 0, 120.0, "anti_air_roar", Vector3.DOWN * 40.0, Fx.center(hero))


func _invert() -> void:
	if not NetProtocol.is_server_authority():
		return
	for group: StringName in [&"heroes", &"enemies"]:
		for body: Node3D in Fx.near(get_tree(), group, global_position, 25.0):
			PhysicsImpactBus.impact(body, 0, 10.0, "gravity_inversion", Vector3.UP * 20.0, Fx.center(body))


func _tick_attacks(delta: float) -> void:
	hold_kneel(0.75)
	_beam.visible = false
	if _beam_warm > 0.0 or _beam_left > 0.0:
		_run_tracking_beam(delta)
	if _twin_left > 0.0:
		_run_twin_beams(delta)
	elif not _twins.is_empty():
		for twin: MeshInstance3D in _twins:
			twin.queue_free()
		_twins.clear()


func _run_tracking_beam(delta: float) -> void:
	var hero: Node3D = Fx.nearest(get_tree(), &"heroes", _beam_end, 200.0)
	var warming: bool = _beam_warm > 0.0
	if hero != null:
		_beam_end = _beam_end.move_toward(Fx.center(hero), (60.0 if warming else 17.0) * delta)
	var from: Vector3 = get_socket_position("Socket_Mouth")
	_beam.visible = true
	Fx.stretch(_beam, from, _beam_end, 0.08 if warming else 0.9 + 0.15 * sin(_clock * 40.0))
	if warming:
		_beam_warm -= delta
		return
	_beam_left -= delta
	if NetProtocol.is_server_authority():
		_burn_line(from, _beam_end, 1.8, 160.0 * delta)


func _run_twin_beams(delta: float) -> void:
	if _twins.is_empty():
		for i: int in 2:
			var twin: MeshInstance3D = Fx.mesh(Fx.tube(1.4, 1.0), Fx.glow(Color(0.8, 0.35, 1.0), 6.0, 0.75))
			twin.top_level = true
			add_child(twin)
			_twins.append(twin)
	_twin_left -= delta
	_twin_angle += delta * 0.95
	for i: int in 2:
		var angle: float = _twin_angle + i * PI
		var spot: Vector3 = global_position + Vector3(cos(angle), 0, sin(angle)) * (12.0 + 5.0 * (4.6 - _twin_left))
		spot.y = _height_at(spot)
		Fx.stretch(_twins[i], spot, spot + Vector3.UP * 220.0, 0.15 if _twin_left > 3.8 else 1.0)
		if NetProtocol.is_server_authority() and _twin_left < 3.8:
			_burn_line(spot, spot + Vector3.UP * 200.0, 2.6, 140.0 * delta)
