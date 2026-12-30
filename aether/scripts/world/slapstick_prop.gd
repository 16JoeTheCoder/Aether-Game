class_name SlapstickProp
extends StaticBody3D

## A dressing prop that answers back: bounce pads and caps, a spring glove, breakables, hay, anvils and coops.
## It is the prop's own solid body (child "Body" of the dressed node), so names are the same on every machine.
## The host decides breaks and punches and every peer shows them. Each hero bounces on their own machine.
## Which ids react is in data/dressing.json ("slapstick"), the numbers in game_config.json ("slapstick").

const GROUP: StringName = &"slapstick"
const AWAKE_M: float = 32.0

static var _chips: Dictionary = {}

var kind: String = ""
var prop_id: String = ""
var size: Vector3 = Vector3.ONE
var broken: bool = false

var _art: Array[Node3D] = []
var _art_scale: Array[Vector3] = []
var _broken_art: Node3D
var _puff: GPUParticles3D
var _hens: Array[Node3D] = []
var _tween: Tween
var _sleep: float = 0.0
var _cool: float = 0.0
var _villager_clock: float = 0.0
## Instance id to the time, in ms, until which that actor is left alone.
var _done: Dictionary = {}


static func num(key: String, fallback: float) -> float:
	return GameConfig.num("slapstick." + key, fallback)


func setup(prop_kind: String, id: String, prop_size: Vector3) -> void:
	kind = prop_kind
	prop_id = id
	size = prop_size


func _ready() -> void:
	add_to_group(GROUP)
	for child: Node in get_parent().get_children():
		if child != self and child is Node3D:
			_art.append(child as Node3D)
			_art_scale.append((child as Node3D).scale)
	_cool = 0.5
	_sleep = float(absi(hash(get_parent().name)) % 30) * 0.01
	set_meta("reach", maxf(size.x, size.z) * 0.3)
	if breakable() or kind == "hay" or kind == "anvil":
		add_to_group("destructible_props")
		add_to_group("damageable")
	if breakable():
		add_to_group("late_sync")
	if NetManager.is_dedicated():
		return
	match kind:
		"break":
			_broken_art = Dressing.make_prop(prop_id.replace("_intact", "_broken"), false)
			_puff = _emitter(Color(0.55, 0.36, 0.2) if prop_id != "break_pot_intact" else Color(0.7, 0.36, 0.22), 18, 6.0, 19.0)
		"coop":
			_puff = _emitter(Color(0.95, 0.93, 0.86), 36, 4.5, 2.5)
			for i: int in 3:
				var hen: Node3D = Dressing.make_prop("hen", false)
				if hen != null:
					hen.visible = false
					add_child(hen)
					_hens.append(hen)
		"hay":
			_puff = _emitter(Color(0.86, 0.68, 0.24), 30, 4.0, 5.0)
		"anvil":
			_puff = _emitter(Color(1.0, 0.82, 0.4), 14, 8.0, 14.0)
		"bounce":
			_puff = _emitter(Color(0.93, 0.88, 0.76), 14, 3.5, 6.0)
		"glove":
			_puff = _emitter(Color(1.0, 0.85, 0.35), 16, 6.0, 8.0)
	if _broken_art != null:
		_broken_art.name = "Broken"
		_broken_art.visible = false
		add_child(_broken_art)


func breakable() -> bool:
	return kind == "break" or kind == "coop"


## Height of the solid top above the ground, the same as the collision box made by Dressing.
func top() -> float:
	return maxf(size.y, 0.35) * 0.88


func _emitter(color: Color, amount: int, speed: float, fall: float) -> GPUParticles3D:
	var p: GPUParticles3D = Fx.burst(color, amount, speed, 0.9)
	if not _chips.has(color):
		var chip: BoxMesh = Fx.box(Vector3(0.14, 0.035, 0.07))
		chip.material = Fx.matte(color, 0.8)
		_chips[color] = chip
	p.draw_pass_1 = _chips[color]
	var pm: ParticleProcessMaterial = p.process_material as ParticleProcessMaterial
	pm.gravity = Vector3(0.0, -fall, 0.0)
	pm.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_SPHERE
	pm.emission_sphere_radius = maxf(size.x, size.z) * 0.3
	pm.angle_max = 360.0
	pm.particle_flag_rotate_y = true
	pm.angular_velocity_min = -500.0
	pm.angular_velocity_max = 500.0
	p.visibility_range_end = 120.0
	p.position.y = size.y * (0.9 if kind == "bounce" else 0.55)
	add_child(p)
	return p


func _burst() -> void:
	if _puff != null:
		_puff.restart()


# --- Watching ------------------------------------------------------------------------------------

func _physics_process(delta: float) -> void:
	_cool = maxf(0.0, _cool - delta)
	if broken:
		set_physics_process(false)
		return
	_sleep -= delta
	if _sleep > 0.0:
		return
	var at: Vector3 = global_position
	var heroes: Array[Node] = get_tree().get_nodes_in_group("heroes")
	var pool: RagdollPool = get_tree().get_first_node_in_group("ragdoll_pool") as RagdollPool
	var flying: bool = pool != null and pool.get_active_count() > 0
	if not flying and not heroes.any(func(h: Node) -> bool: return (h as Node3D).global_position.distance_squared_to(at) < AWAKE_M * AWAKE_M):
		_sleep = 0.3
		return
	if kind == "glove":
		_watch_glove(heroes)
		return
	for node: Node in heroes:
		var hero: PetrelHero = node as PetrelHero
		if hero != null:
			_meet_hero(hero)
	if flying:
		for child: Node in pool.get_children():
			var body: RigidBody3D = child as RigidBody3D
			if body != null and body.visible and not body.freeze:
				_meet_tumbling(body)
	if kind == "bounce":
		_villager_clock -= delta
		if _villager_clock <= 0.0:
			_villager_clock = 0.2
			for node: Node in get_tree().get_nodes_in_group("villagers"):
				_meet_villager(node as Villager)


## Over the footprint, `margin` wider than the prop.
func _over(at: Vector3, margin: float) -> bool:
	var local: Vector3 = to_local(at)
	return absf(local.x) <= size.x * 0.42 + margin and absf(local.z) <= size.z * 0.42 + margin


func _resting(actor: Object, seconds: float) -> bool:
	var now: int = Time.get_ticks_msec()
	if int(_done.get(actor.get_instance_id(), 0)) > now:
		return true
	_done[actor.get_instance_id()] = now + int(seconds * 1000.0)
	return false


func _launch_speed() -> float:
	return float((GameConfig.section("slapstick").get("bounce_m_s", {}) as Dictionary).get(prop_id, 12.0))


func _meet_hero(hero: PetrelHero) -> void:
	var rise: float = hero.global_position.y - global_position.y
	match kind:
		"bounce":
			if hero.is_local() and hero.velocity.y <= 0.5 and absf(rise - top()) < 0.6 and _over(hero.global_position, 0.3) and not _resting(hero, 0.35):
				hero.apply_external_impulse(Vector3.UP * (_launch_speed() - hero.velocity.y), "bounce")
				_boing()
		"hay":
			if hero.velocity.length() > 3.5 and rise > -0.5 and rise < top() + 0.6 and _over(hero.global_position, 0.6) and not _resting(hero, 1.0):
				_boing()


func _meet_tumbling(body: RigidBody3D) -> void:
	var half: float = 0.75
	var shape: CollisionShape3D = body.get_child(0) as CollisionShape3D
	if shape != null and shape.shape is CapsuleShape3D:
		half = (shape.shape as CapsuleShape3D).height * 0.5
	var rise: float = body.global_position.y - half - global_position.y
	match kind:
		"bounce":
			if body.linear_velocity.y <= 1.0 and absf(rise - top()) < 0.8 and _over(body.global_position, 0.5) and not _resting(body, 0.5):
				body.linear_velocity.y = _launch_speed()
				body.set("age", 0.0)
				body.set("still", 0.0)
				_boing()
		"hay":
			if body.linear_velocity.length() > 3.0 and rise < top() + 0.6 and _over(body.global_position, 0.8) and not _resting(body, 1.0):
				_boing()
		"break", "coop":
			if NetProtocol.is_server_authority() and body.linear_velocity.length() > num("crash_speed_m_s", 7.0) and rise < top() + 0.8 and _over(body.global_position, 0.9):
				_break(body.linear_velocity)


## Villagers have no physics to be thrown by, so they are walked through a hop.
func _meet_villager(who: Villager) -> void:
	if who == null or who.is_down() or absf(who.global_position.y - global_position.y) > top() + 0.6 or not _over(who.global_position, 0.55) or _resting(who, 6.0):
		return
	var from: Vector3 = who.global_position
	var out: Vector3 = ((from - global_position) * Vector3(1, 0, 1)).normalized() * 0.9
	var hop: Callable = func(t: float) -> void:
		who.global_position = from + out * t + Vector3.UP * sin(PI * t) * (top() + 1.4)
	var tween: Tween = who.create_tween()
	tween.set_process_mode(Tween.TWEEN_PROCESS_PHYSICS)
	tween.tween_method(hop, 0.0, 1.0, 0.8)
	_boing()


func _boing() -> void:
	_burst()
	VfxManager.sound("hit_wood" if kind == "bounce" else "step_wood", global_position)
	if kind == "anvil":
		return
	_stop_tween()
	_tween = create_tween()
	var from: Vector3 = Vector3.ONE
	for step: Array in [[Vector3(1.22, 0.68, 1.22), 0.07], [Vector3(0.88, 1.18, 0.88), 0.11], [Vector3(1.07, 0.93, 1.07), 0.1], [Vector3.ONE, 0.12]]:
		_tween.tween_method(_squash, from, step[0] as Vector3, float(step[1]))
		from = step[0]


func _squash(by: Vector3) -> void:
	for i: int in _art.size():
		_art[i].scale = _art_scale[i] * by


func _stop_tween() -> void:
	if _tween != null:
		_tween.kill()


# --- Spring glove --------------------------------------------------------------------------------

func _watch_glove(heroes: Array[Node]) -> void:
	if _cool > 0.0 or not NetProtocol.is_server_authority():
		return
	var reach: float = num("glove_reach_m", 2.6)
	var foes: Array[Node3D] = Fx.near(get_tree(), &"enemies", global_position, reach)
	for node: Node in heroes + foes:
		var who: Node3D = node as Node3D
		if _reaches(who.global_position, reach):
			_cool = num("glove_reset_s", 6.0)
			var way: Vector3 = ((who.global_position - global_position) * Vector3(1, 0, 1)).normalized()
			if way == Vector3.ZERO:
				way = global_basis.z
			if multiplayer.has_multiplayer_peer():
				_rpc_punch.rpc(way)
			else:
				_rpc_punch(way)
			return


func _reaches(at: Vector3, reach: float) -> bool:
	var to: Vector3 = at - global_position
	return to.y > -1.0 and to.y < size.y + 0.6 and Vector2(to.x, to.z).length() <= reach


@rpc("authority", "call_local", "reliable")
func _rpc_punch(way: Vector3) -> void:
	_cool = num("glove_reset_s", 6.0)
	_sleep = 0.0
	var windup: float = num("glove_windup_s", 0.45)
	var local: Vector3 = (global_basis.inverse() * way).normalized()
	VfxManager.sound("step_wood", global_position)
	_stop_tween()
	_tween = create_tween()
	# x is how far the head leans towards the target per metre of height, y the stretch of the spring.
	_tween.tween_method(_pose.bind(local), Vector2(0.0, 1.0), Vector2(-0.3, 0.5), windup).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	_tween.tween_method(_pose.bind(local), Vector2(-0.3, 0.5), Vector2(1.25, 0.8), 0.09)
	_tween.tween_callback(_strike.bind(way))
	_tween.tween_interval(0.3)
	_tween.tween_method(_pose.bind(local), Vector2(1.25, 0.8), Vector2(0.0, 1.0), 0.9).set_trans(Tween.TRANS_ELASTIC).set_ease(Tween.EASE_OUT)


## A shear, not a tilt: the base plate stays flat on the ground while the head swings out.
func _pose(pose: Vector2, way: Vector3) -> void:
	var shear: Basis = Basis(Vector3.RIGHT, Vector3(way.x * pose.x, pose.y, way.z * pose.x), Vector3.BACK)
	for i: int in _art.size():
		_art[i].basis = shear * Basis.from_scale(_art_scale[i])


func _strike(way: Vector3) -> void:
	var reach: float = num("glove_reach_m", 2.6) + 0.8
	VfxManager.sound("harpoon_hit", global_position)
	if _puff != null:
		_puff.position = global_basis.inverse() * way * reach * 0.6 + Vector3.UP * size.y * 0.5
		_burst()
	for node: Node in get_tree().get_nodes_in_group("heroes"):
		var hero: PetrelHero = node as PetrelHero
		if hero != null and hero.is_local() and _in_swing(hero.global_position, way, reach):
			hero.apply_external_impulse(way * num("glove_hero_speed", 11.0) + Vector3.UP * num("glove_hero_lift", 7.0), "bounce")
	if not NetProtocol.is_server_authority():
		return
	for foe: Node3D in Fx.near(get_tree(), &"enemies", global_position, reach):
		if _in_swing(foe.global_position, way, reach):
			PhysicsImpactBus.impact(foe, 0, num("glove_damage", 12.0), "slapstick_glove", way * num("glove_enemy_impulse", 24.0) + Vector3.UP * 9.0, Fx.center(foe))


func _in_swing(at: Vector3, way: Vector3, reach: float) -> bool:
	return _reaches(at, reach) and ((at - global_position) * Vector3(1, 0, 1)).normalized().dot(way) > 0.3


# --- Breaking ------------------------------------------------------------------------------------

func get_hp() -> float:
	if broken:
		return 0.0
	match kind:
		"break":
			return num("break_hp", 40.0)
		"coop":
			return num("coop_hp", 60.0)
	return 100000.0


func apply_damage(payload: Dictionary) -> void:
	if broken or not NetProtocol.is_server_authority():
		return
	if breakable():
		_break(payload.get("impulse", Vector3.ZERO))
	elif _cool <= 0.0:
		_cool = 0.15
		if multiplayer.has_multiplayer_peer():
			_rpc_ring.rpc()
		else:
			_rpc_ring()


## Hay puffs and anvils ring; neither goes anywhere.
@rpc("authority", "call_local", "unreliable")
func _rpc_ring() -> void:
	if kind == "anvil":
		_burst()
		VfxManager.sound("hit_metal", global_position)
		VfxManager.spark(global_position + Vector3.UP * top(), Vector3.UP, Color(1.0, 0.82, 0.4), 10)
	else:
		_boing()


func _break(impulse: Vector3) -> void:
	if broken:
		return
	if multiplayer.has_multiplayer_peer():
		_rpc_break.rpc(impulse)
	else:
		_rpc_break(impulse)
	if kind == "break" and prop_id in ["break_pot_intact", "break_crate_intact"]:
		var net: NetManager = get_tree().get_first_node_in_group("net_manager") as NetManager
		var low: int = int(num("aether_min", 2.0))
		if net != null:
			net.add_aether(low + absi(hash(str(get_path()))) % maxi(1, int(num("aether_max", 5.0)) - low + 1))


@rpc("authority", "call_local", "reliable")
func _rpc_break(impulse: Vector3) -> void:
	if broken:
		return
	_wreck()
	_burst()
	VfxManager.sound("hit_wood", global_position)
	VfxManager.dust(global_position, 1.4)
	var away: Vector3 = (impulse * Vector3(1, 0, 1)).normalized()
	for i: int in _hens.size():
		_flee(_hens[i], away.rotated(Vector3.UP, (i - 1) * 1.9) if away != Vector3.ZERO else Vector3.RIGHT.rotated(Vector3.UP, i * TAU / 3.0))


func _wreck() -> void:
	broken = true
	collision_layer = 0
	remove_from_group("destructible_props")
	remove_from_group("damageable")
	_stop_tween()
	for i: int in _art.size():
		if _broken_art != null:
			_art[i].visible = false
		else:
			# No broken model: what is left lies flat.
			_art[i].scale = _art_scale[i] * Vector3(1.15, 0.16, 1.15)
	if _broken_art != null:
		_broken_art.visible = true


## A hen runs off in little hops and is gone.
func _flee(hen: Node3D, way: Vector3) -> void:
	var from: Vector3 = global_position
	hen.visible = true
	hen.top_level = true
	hen.global_position = from
	hen.rotation.y = atan2(way.x, way.z)
	var run: Callable = func(t: float) -> void:
		hen.global_position = from + way * (1.0 + t * 7.0) + Vector3.UP * absf(sin(t * PI * 8.0)) * 0.35
	var tween: Tween = hen.create_tween()
	tween.tween_method(run, 0.0, 1.0, 2.4)
	tween.tween_callback(hen.hide)


func sync_peer(peer: int) -> void:
	if broken:
		_rpc_gone.rpc_id(peer)


## Broken before this peer was here, without the show.
@rpc("authority", "call_remote", "reliable")
func _rpc_gone() -> void:
	if not broken:
		_wreck()


func get_save() -> Dictionary:
	return {"broken": true} if broken else {}


func load_save(data: Dictionary) -> void:
	if bool(data.get("broken", false)) and not broken:
		_wreck()
