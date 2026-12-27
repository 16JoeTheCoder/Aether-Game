class_name EnemyBase
extends CharacterBody3D

## Every regular monster. The host runs the AI and damage; other peers replay positions and clips.

enum Mode { SPAWN, CHASE, WINDUP, RECOVER, STAGGER, RAGDOLL, DEAD }

const GRAVITY: float = 26.0
const CLIPS: Array[String] = ["Idle", "Walk", "Sprint", "Zombie_Walk_Fwd", "Zombie_Scratch", "Sword_Attack", "Sword_Heavy_Combo", "Hit_Chest", "Death01", "Swim_Idle", "NinjaJump_Idle", "Hit_Knockback", "Idle_Shield", "Spell_Simple_Shoot"]
const BIOME_KEYS: Array[String] = ["SUNLIT_WILDS", "SUNLIT_WILDS", "BASALT_CANYONS", "CRYSTAL_HIGHLANDS", "ASH_RIFT"]
const RIM: Array[Color] = [Color(1, 0.8, 0.4), Color(1.0, 0.8, 0.35), Color(1.0, 0.45, 0.15), Color(0.45, 0.7, 1.0), Color(1.0, 0.2, 0.1)]
## gimmick -> [hp, speed, melee damage, model scale, aggro, display name]
const STATS: Array[Array] = [
	[110.0, 7.0, 16.0, 1.0, 55.0, "Riftling"],
	[25.0, 9.5, 45.0, 0.62, 60.0, "Bile Tick"],
	[140.0, 12.0, 14.0, 0.9, 70.0, "Hook Harpy"],
	[260.0, 5.5, 22.0, 1.0, 60.0, "Mirror Sentinel"],
	[900.0, 4.5, 48.0, 1.7, 50.0, "Rift Leech"],
	[1200.0, 5.0, 40.0, 1.35, 300.0, "Siege Breacher"],
	[300.0, 17.0, 26.0, 0.8, 140.0, "Void Hunter"],
]
const HIT_REACH: Array[String] = ["Sword_Attack", "Zombie_Scratch", "Sword_Heavy_Combo"]

var net_id: int = 0

var _biome: int = GameTypes.BiomeType.SUNLIT_WILDS
var _gimmick: int = GameTypes.EnemyGimmickType.STANDARD
var _elite: bool = false
var _scale_mult: float = 1.0
var _size: float = 1.5
var _hp: float = 100.0
var _max_hp: float = 100.0
var _mode: int = Mode.SPAWN
var _mode_left: float = 0.6
var _target: Node3D
var _attack_cd: float = 1.0
var _special_cd: float = 3.0
var _think: float = 0.0
var _stasis_until_ms: int = 0
var _snare_until_ms: int = 0
var _conduct_until_ms: int = 0
var _snares: int = 0
var _wrap: Node3D
var _charged: bool = false
var _damage_mult: float = 1.0
var _speed_mult: float = 1.0
var _aggro_mult: float = 1.0
var _tether_victim: Node3D
var _tether_damage: float = 0.0
var _last_source: int = 0
var _last_tag: String = ""
var _strafe: float = 1.0
var _remote_pos: Vector3 = Vector3.INF
var _remote_yaw: float = 0.0

var _visual: Node3D
var _player: AnimationPlayer
var _rim: ShaderMaterial
var _flash: float = 0.0
var _shape: CollisionShape3D
var _shield: Node3D
var _tether_mesh: MeshInstance3D
var _wings: Array[Node3D] = []
var _swell: float = 0.0
## Raised by the Rift-Archon: shambles up and explodes.
var _undead: bool = false


func setup(biome: int, gimmick: int, elite: bool, scale_mult: float) -> void:
	_biome = biome
	_gimmick = gimmick
	_elite = elite
	_scale_mult = scale_mult


func _ready() -> void:
	add_to_group("enemies")
	add_to_group("damageable")
	collision_layer = 8
	collision_mask = 1 | 2
	var stats: Array = STATS[_gimmick]
	var ring: Dictionary = GameConfig.list("world.biome_rings")[clampi(_biome - 1, 0, 3)]
	_size = lerpf(float(ring["monster_scale_min"]), float(ring["monster_scale_max"]), fmod(net_id * 0.37, 1.0)) * float(stats[3]) * _scale_mult
	if _scale_mult >= 2.0:
		_size = _scale_mult * float(stats[3])
	_max_hp = float(stats[0]) * (3.0 if _elite else 1.0) * _player_scaling("mob_hp")
	_hp = _max_hp
	_strafe = 1.0 if net_id % 2 == 0 else -1.0
	set_meta("aim_height", 0.95 * _size)
	set_meta("reach", 0.45 * _size)
	var capsule: CapsuleShape3D = CapsuleShape3D.new()
	capsule.radius = 0.34 * _size
	capsule.height = 1.75 * _size
	_shape = Fx.collider(capsule, Vector3(0, 0.875 * _size, 0))
	add_child(_shape)
	_build_visual()
	Fx.smooth(self, [_visual.get_child(0), _tether_mesh])
	_clip("Idle")
	if _gimmick == GameTypes.EnemyGimmickType.BILE_TICK:
		add_to_group("tractorable")
	Fx.pulse(get_parent(), global_position + Vector3.UP * 0.2, 1.6 * _size, RIM[_biome], 0.6)


static func _player_scaling(key: String) -> float:
	var tree: SceneTree = Engine.get_main_loop() as SceneTree
	var net: NetManager = tree.get_first_node_in_group("net_manager") as NetManager
	return GameConfig.num("match.player_scaling.%d.%s" % [clampi(net.get_peer_count() if net != null else 1, 1, 5), key], 1.0)


func _build_visual() -> void:
	_visual = Node3D.new()
	_visual.scale = Vector3.ONE * _size
	add_child(_visual)
	var role: String = "mobs.gimmicks." + String(GameTypes.EnemyGimmickType.keys()[_gimmick])
	var paths: Array[String] = AssetResolver.get_paths_for_role(role) if _gimmick != GameTypes.EnemyGimmickType.STANDARD else AssetResolver.get_paths_for_role("mobs." + BIOME_KEYS[_biome])
	var path: String = paths[net_id % paths.size()] if not paths.is_empty() else ""
	var model: Node3D = Identity.model(path, Vector3(0.8, 1.8, 0.6), RIM[_biome].darkened(0.5))
	_visual.add_child(model)
	_player = CreatureAnims.attach(model, path.get_file(), CLIPS)
	_rim = ShaderMaterial.new()
	if ResourceLoader.exists("res://assets/shaders/biome_rim.gdshader"):
		_rim.shader = load("res://assets/shaders/biome_rim.gdshader") as Shader
		_rim.set_shader_parameter("rim_color", RIM[_biome] * (1.8 if _elite or _charged else 0.7))
		for found: Node in model.find_children("*", "MeshInstance3D", true, false):
			(found as MeshInstance3D).material_overlay = _rim
	_wear_gear(model, path.get_file().get_basename())
	match _gimmick:
		GameTypes.EnemyGimmickType.HOOK_HARPY:
			_add_wings(model)
			_tether_mesh = Fx.mesh(Fx.tube(0.06, 1.0), Fx.glow(Color(1.0, 0.5, 0.2), 2.5))
			_tether_mesh.top_level = true
			_tether_mesh.visible = false
			add_child(_tether_mesh)
		GameTypes.EnemyGimmickType.VOID_HUNTER:
			_add_wings(model)
		GameTypes.EnemyGimmickType.MIRROR_SENTINEL:
			_shield = Identity.model("res://assets/models/custom/mirror_shield_disc_lod0.glb", Vector3(1.1, 1.1, 0.1), Color(0.7, 0.85, 1.0))
			_shield.position = Vector3(0, 1.05, 0.62)
			_shield.rotation.y = PI
			_shield.scale = Vector3.ONE * 1.35
			_visual.add_child(_shield)
		GameTypes.EnemyGimmickType.RIFT_LEECH_JUGGERNAUT, GameTypes.EnemyGimmickType.SIEGE_BREACHER:
			for side: float in [-1.0, 1.0]:
				_strap(model, "clavicle_l" if side > 0.0 else "clavicle_r", Vector3(side * 0.12, 0.08, 0), 0.32)


## Clothes the elves and orcs: outfit meshes fitted to each body, moved onto the creature's own skeleton.
func _wear_gear(model: Node3D, species: String) -> void:
	var path: String = "res://assets/models/raider_gear/%s_gear_lod0.glb" % species
	var skeleton: Skeleton3D = model.find_child("Skeleton3D", true, false) as Skeleton3D
	if skeleton == null or not ResourceLoader.exists(path):
		return
	var set_of_gear: Node3D = (load(path) as PackedScene).instantiate() as Node3D
	var dye: StandardMaterial3D = Fx.matte(Color.WHITE.lerp(RIM[_biome], 0.35), 0.8)
	dye.vertex_color_use_as_albedo = true
	for found: Node in set_of_gear.find_children("*", "MeshInstance3D", true, false):
		var piece: MeshInstance3D = found as MeshInstance3D
		piece.owner = null
		piece.reparent(skeleton, false)
		piece.skeleton = NodePath("..")
		piece.material_override = dye
		piece.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	set_of_gear.free()


## Hangs a scaled armour plate on a bone, so the big brutes read as armoured from far away.
func _strap(model: Node3D, bone: String, offset: Vector3, plate_scale: float) -> void:
	var skeleton: Skeleton3D = model.find_child("Skeleton3D", true, false) as Skeleton3D
	if skeleton == null:
		return
	var mount: BoneAttachment3D = BoneAttachment3D.new()
	mount.bone_name = bone
	skeleton.add_child(mount)
	var plate: Node3D = Identity.model("res://assets/models/custom/colossus_armor_plate_lod0.glb", Vector3(2.4, 1.8, 0.35), Color(0.3, 0.25, 0.25))
	plate.scale = Vector3.ONE * plate_scale
	mount.add_child(plate)
	var rest: Transform3D = skeleton.get_bone_global_rest(skeleton.find_bone(bone))
	var wanted: Transform3D = Transform3D(Basis(Vector3.RIGHT, -PI * 0.5).scaled(Vector3.ONE * plate_scale), rest.origin + offset)
	plate.transform = rest.affine_inverse() * wanted


func _add_wings(model: Node3D) -> void:
	for side: float in [-1.0, 1.0]:
		var wing: Node3D = Identity.model("res://assets/models/custom/harpy_wing_lod0.glb", Vector3(1.5, 1.4, 0.1), RIM[_biome])
		var hinge: Node3D = Node3D.new()
		hinge.position = Vector3(side * 0.08, 1.3, -0.14)
		hinge.scale = Vector3(-side, 1, 1)
		hinge.add_child(wing)
		model.add_child(hinge)
		_wings.append(hinge)


# --- Accessors -----------------------------------------------------------------------------------

func get_hp() -> float:
	return _hp


func get_max_hp() -> float:
	return _max_hp


func set_max_hp(value: float) -> void:
	_max_hp = value
	_hp = value


func get_biome() -> int:
	return _biome


func get_gimmick() -> int:
	return _gimmick


func is_elite() -> bool:
	return _elite


func is_dead() -> bool:
	return _mode == Mode.DEAD


func get_display_name() -> String:
	if _undead:
		return "Void-Zombie"
	return ("Herald " if _elite and _scale_mult >= 3.0 else "") + String(STATS[_gimmick][5])


func get_visual() -> Node3D:
	return _visual


func is_staggered_executable() -> bool:
	return _elite and _mode != Mode.DEAD and _hp / maxf(1.0, _max_hp) < GameConfig.num("hero_iron_man.combat.execution_hp_threshold", 0.15)


## Weak enough for a finisher.
func is_finishable() -> bool:
	return _mode != Mode.DEAD and _hp / maxf(1.0, _max_hp) < GameConfig.num("hero_iron_man.combat.execution_hp_threshold", 0.15)


## Conditions put on by heroes, host only. A third snare in a row wraps the creature up completely.
func afflict(kind: String, seconds: float) -> void:
	if _mode == Mode.DEAD:
		return
	var until: int = Time.get_ticks_msec() + int(seconds * 1000.0)
	match kind:
		"stun":
			_stasis_until_ms = maxi(_stasis_until_ms, until)
		"snare":
			_snares = _snares + 1 if is_snared() else 1
			_snare_until_ms = maxi(_snare_until_ms, until)
			if _snares >= 3:
				_stasis_until_ms = maxi(_stasis_until_ms, until)
		"release":
			_snares = 0
			_snare_until_ms = 0
	_rpc_condition.rpc(kind, seconds)


@rpc("authority", "call_local", "reliable")
func _rpc_condition(kind: String, seconds: float) -> void:
	var until: int = Time.get_ticks_msec() + int(seconds * 1000.0)
	match kind:
		"conduct":
			_conduct_until_ms = until
		"snare":
			_snare_until_ms = maxi(_snare_until_ms, until)
			if _wrap == null:
				_wrap = _spin_wrap()
		"release":
			_snare_until_ms = 0


func is_snared() -> bool:
	return Time.get_ticks_msec() < _snare_until_ms


func is_conducting() -> bool:
	return Time.get_ticks_msec() < _conduct_until_ms


func is_held() -> bool:
	return Time.get_ticks_msec() < _stasis_until_ms


## Bands of line around the body, shown while it is snared.
func _spin_wrap() -> Node3D:
	var wrap: Node3D = Node3D.new()
	var line: StandardMaterial3D = Fx.matte(Color(0.9, 0.94, 0.97), 0.7)
	for i: int in 5:
		var band: MeshInstance3D = Fx.mesh(Fx.ring(0.42 - absf(i - 2) * 0.04, 0.05), line)
		band.position.y = 0.55 + i * 0.22
		band.rotation = Vector3(0.35 if i % 2 == 0 else -0.4, i * 1.1, 0.2)
		band.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		wrap.add_child(band)
	_visual.add_child(wrap)
	return wrap


## A fallen raider gets up again as a Void-Zombie: slow, violet and full of rift.
@rpc("authority", "call_local", "reliable")
func raise_undead() -> void:
	_undead = true
	_hp = minf(_hp, 70.0)
	_mode = Mode.SPAWN
	_mode_left = 1.3
	add_to_group("tractorable")
	add_to_group("void_zombies")
	_rim.set_shader_parameter("rim_color", Color(0.75, 0.3, 1.0) * 2.2)
	_rim.set_shader_parameter("charge", 0.1)
	_visual.position.y = -1.6 * _size
	create_tween().tween_property(_visual, "position:y", 0.0, 1.2).set_trans(Tween.TRANS_SINE)
	_clip("Zombie_Walk_Fwd")


func is_undead() -> bool:
	return _undead


func _explodes() -> bool:
	return _undead or _gimmick == GameTypes.EnemyGimmickType.BILE_TICK


func cut_tether() -> void:
	if is_instance_valid(_tether_victim):
		_rpc_cut.rpc()


@rpc("any_peer", "call_local", "reliable")
func _rpc_cut() -> void:
	_release_tether()


## Weather and stability modifiers, pushed by the RunDirector.
func set_modifiers(damage: float, speed: float, aggro: float) -> void:
	_damage_mult = damage * (GameConfig.num("stability_and_director.tier_effects.FRACTURED_SKY.aether_charged_damage_mult", 1.25) if _charged else 1.0)
	_speed_mult = speed
	_aggro_mult = aggro


func set_charged() -> void:
	_charged = true


func is_charged() -> bool:
	return _charged


func _is_flyer() -> bool:
	return _gimmick == GameTypes.EnemyGimmickType.HOOK_HARPY or _gimmick == GameTypes.EnemyGimmickType.VOID_HUNTER


# --- Frame ---------------------------------------------------------------------------------------

func _process(delta: float) -> void:
	_flash = maxf(0.0, _flash - delta * 6.0)
	if _rim.shader != null:
		_rim.set_shader_parameter("hit_flash", _flash)
	if not _wings.is_empty():
		var flap: float = sin(Time.get_ticks_msec() * 0.011 + net_id) * 0.55
		for i: int in _wings.size():
			_wings[i].rotation.y = (0.35 + flap) * (1.0 if i == 0 else -1.0)
	if _tether_mesh != null:
		_tether_mesh.visible = is_instance_valid(_tether_victim)
		if _tether_mesh.visible:
			Fx.stretch(_tether_mesh, Fx.center(self), Fx.center(_tether_victim))
	if _wrap != null:
		_wrap.visible = is_snared()
	if _swell > 0.0:
		_visual.scale = Vector3.ONE * _size * (1.0 + _swell * 0.7)


func _physics_process(delta: float) -> void:
	if _mode == Mode.RAGDOLL or _mode == Mode.DEAD:
		return
	if not NetProtocol.is_server_authority():
		_follow_host(delta)
		return
	if Time.get_ticks_msec() < _stasis_until_ms:
		velocity = velocity.move_toward(Vector3.UP * 0.4, 30.0 * delta)
		move_and_slide()
		_clip("Swim_Idle")
		return
	_mode_left -= delta
	_attack_cd -= delta
	_special_cd -= delta
	_think -= delta
	if _think <= 0.0:
		_think = 0.35
		_pick_target()
	match _mode:
		Mode.SPAWN, Mode.STAGGER, Mode.RECOVER:
			_brake(delta)
			if _mode_left <= 0.0:
				_mode = Mode.CHASE
		Mode.WINDUP:
			_brake(delta)
			_face(_target, delta)
			if _explodes():
				_swell = 1.0 - maxf(0.0, _mode_left) / 0.6
			if _mode_left <= 0.0:
				_strike()
		Mode.CHASE:
			_chase(delta)
	if not _is_flyer() and not is_on_floor():
		velocity.y -= GRAVITY * delta
	move_and_slide()
	if global_position.y < -14.0:
		_perish(false)


func _brake(delta: float) -> void:
	velocity.x = move_toward(velocity.x, 0.0, 40.0 * delta)
	velocity.z = move_toward(velocity.z, 0.0, 40.0 * delta)
	if _is_flyer():
		velocity.y = move_toward(velocity.y, 0.0, 40.0 * delta)


func _pick_target() -> void:
	var reach: float = float(STATS[_gimmick][4]) * _aggro_mult
	_target = null
	if _gimmick == GameTypes.EnemyGimmickType.SIEGE_BREACHER:
		var core: CompoundCore = get_tree().get_first_node_in_group("compound_core") as CompoundCore
		_target = Fx.nearest(get_tree(), &"built_module", global_position, 26.0)
		if _target == null and core != null and not core.is_destroyed():
			_target = core
		if _target != null:
			return
	var best: float = INF
	for hero: Node in get_tree().get_nodes_in_group("heroes"):
		if not bool(hero.call("is_targetable")):
			continue
		var d: float = (hero as Node3D).global_position.distance_to(global_position)
		if d < reach and d < best:
			best = d
			_target = hero as Node3D


func _face(at: Node3D, delta: float) -> void:
	if is_instance_valid(at):
		var to: Vector3 = at.global_position - global_position
		if Vector2(to.x, to.z).length() > 0.2:
			_visual.rotation.y = lerp_angle(_visual.rotation.y, atan2(to.x, to.z), 1.0 - exp(-8.0 * delta))


func _chase(delta: float) -> void:
	var speed: float = float(STATS[_gimmick][1]) * _speed_mult * (0.3 if is_snared() else 1.0)
	if not is_instance_valid(_target):
		_brake(delta)
		_clip("Swim_Idle" if _is_flyer() else "Idle")
		return
	_face(_target, delta)
	_run_special()
	var to: Vector3 = _target.global_position - global_position
	var flat: Vector3 = Vector3(to.x, 0, to.z)
	if _is_flyer():
		_fly(to, speed, delta)
		return
	var melee: float = 1.5 * _size + float(_target.get_meta("reach", 0.8))
	if flat.length() < melee and absf(to.y) < 2.6 * _size:
		if _attack_cd <= 0.0:
			_wind_up()
		_brake(delta)
		return
	var heading: Vector3 = flat.normalized()
	if is_on_wall():
		var wall: Object = get_last_slide_collision().get_collider() if get_slide_collision_count() > 0 else null
		if wall is BuildModule or wall is CompoundCore:
			_target = wall as Node3D
			if _attack_cd <= 0.0:
				_wind_up()
			return
		heading = (heading + heading.cross(Vector3.UP) * _strafe * 1.6).normalized()
	for other: Node3D in Fx.near(get_tree(), &"enemies", global_position, 1.0 * _size):
		if other != self:
			heading += (global_position - other.global_position).normalized() * 0.4
	velocity.x = move_toward(velocity.x, heading.x * speed, 45.0 * delta)
	velocity.z = move_toward(velocity.z, heading.z * speed, 45.0 * delta)
	_clip("Zombie_Walk_Fwd" if _undead or _gimmick == GameTypes.EnemyGimmickType.RIFT_LEECH_JUGGERNAUT else ("Sprint" if speed > 6.5 else "Walk"))


func _fly(to: Vector3, speed: float, delta: float) -> void:
	_clip("Swim_Idle")
	var flat: Vector3 = Vector3(to.x, 0, to.z)
	var wanted: Vector3
	if _gimmick == GameTypes.EnemyGimmickType.VOID_HUNTER and _attack_cd <= 0.0:
		wanted = to.normalized() * speed * 1.7
		if to.length() < 2.4 * _size:
			_strike()
			velocity = Vector3.UP * 12.0 - to.normalized() * 8.0
			return
	else:
		var orbit: Vector3 = flat.normalized().cross(Vector3.UP) * _strafe
		var height: float = to.y + 11.0 + sin(Time.get_ticks_msec() * 0.001 + net_id) * 2.0
		wanted = (flat.normalized() * clampf((flat.length() - 15.0) * 0.2, -1.0, 1.0) + orbit * 0.6) * speed + Vector3.UP * clampf(height, -8.0, 8.0)
	velocity = velocity.move_toward(wanted, 34.0 * delta)


func _wind_up() -> void:
	_mode = Mode.WINDUP
	_mode_left = 0.6 if _explodes() else 0.42
	_clip(HIT_REACH[net_id % 2] if _size < 2.8 else "Sword_Heavy_Combo", true)


func _strike() -> void:
	_mode = Mode.RECOVER
	_mode_left = 0.45
	_attack_cd = 1.5
	if _explodes():
		_detonate()
		return
	if not is_instance_valid(_target):
		return
	var to: Vector3 = _target.global_position - global_position
	if to.length() > 2.6 * _size + float(_target.get_meta("reach", 0.8)):
		return
	var damage: float = float(STATS[_gimmick][2]) * _damage_mult * (1.6 if _elite else 1.0)
	var structure: bool = _target is BuildModule or _target is CompoundCore
	if structure and _gimmick == GameTypes.EnemyGimmickType.SIEGE_BREACHER:
		damage *= 4.0
	PhysicsImpactBus.impact(_target, 0, damage, "siege_breacher" if structure else "enemy_melee", to.normalized() * 6.0 * _size + Vector3.UP * 3.0, Fx.center(_target))


func _detonate() -> void:
	if _mode == Mode.DEAD:
		return
	var at: Vector3 = global_position
	_perish(true)
	var groups: Array[StringName] = [&"heroes", &"enemies"]
	if not _undead:
		Fx.blast(get_tree(), groups, at, 5.0, float(STATS[_gimmick][2]) * _damage_mult, 20.0, 0, "bile_burst", false, true)
		return
	var damage: float = GameConfig.num("boss_rift_archon.zombie_damage", 70.0)
	VfxManager.explosion(at, 5.0)
	Fx.blast(get_tree(), groups, at, 5.5, damage, 24.0, 0, "void_burst", false, true)
	# Thrown at its maker it hurts the maker.
	var titans: Array[StringName] = [&"boss", &"mirror_prisms"]
	Fx.blast(get_tree(), titans, at, 6.0, damage * 5.0, 0.0, int(get_meta("hurled_by", _last_source)), "void_burst")


func _run_special() -> void:
	if _special_cd > 0.0 or not is_instance_valid(_target):
		return
	match _gimmick:
		GameTypes.EnemyGimmickType.HOOK_HARPY:
			if _target.is_in_group("heroes") and _target.global_position.distance_to(global_position) < 30.0:
				_special_cd = 6.0
				_rpc_tether.rpc(_target.get_path(), 2.2)
		GameTypes.EnemyGimmickType.RIFT_LEECH_JUGGERNAUT:
			_special_cd = GameConfig.num("stability_and_director.rift_leech_tick_s", 4.0)
			var director: Node = get_tree().get_first_node_in_group("run_director")
			if director != null:
				director.call("drain_stability", GameConfig.num("stability_and_director.rift_leech_drain_per_tick", 1.0))
				Fx.beam(get_parent(), Fx.center(self), Fx.center(self) + Vector3.UP * 60.0, 0.4, Color(1.0, 0.2, 0.1), 0.6)


@rpc("authority", "call_local", "reliable")
func _rpc_tether(path: NodePath, seconds: float) -> void:
	var victim: Node3D = get_node_or_null(path) as Node3D
	if victim == null:
		return
	_tether_victim = victim
	_tether_damage = 0.0
	victim.call("apply_harpoon_tether", global_position, seconds)
	VfxManager.sound("harpoon_hit", victim.global_position)
	get_tree().create_timer(seconds).timeout.connect(_release_tether)


func _release_tether() -> void:
	if is_instance_valid(_tether_victim):
		_tether_victim.call("release_harpoon")
	_tether_victim = null


# --- Damage --------------------------------------------------------------------------------------

## Mirror Sentinels bounce repulsor fire that lands inside their frontal 120 degrees.
func on_repulsor_hit(payload: Dictionary) -> bool:
	if _shield == null or _mode == Mode.STAGGER or _mode == Mode.RAGDOLL:
		return false
	var shooter: Node3D = Fx.nearest(get_tree(), &"heroes", (payload["hit_position"] as Vector3) - (payload["impulse"] as Vector3).normalized() * 8.0, 200.0)
	if shooter == null:
		return false
	var to: Vector3 = (shooter.global_position - global_position).normalized()
	if to.dot(_visual.global_basis.z.normalized()) < 0.5:
		return false
	Fx.beam(get_parent(), payload["hit_position"], Fx.center(shooter), 0.05, Color(0.6, 0.85, 1.0), 0.15)
	VfxManager.sound("shield_parry", global_position)
	PhysicsImpactBus.impact(shooter, 0, float(payload["amount"]) * 0.5, "mirror_reflect", to * -4.0, Fx.center(shooter))
	return true


func apply_damage(payload: Dictionary) -> void:
	if _mode == Mode.DEAD:
		return
	var amount: float = float(payload.get("amount", 0.0))
	var impulse: Vector3 = payload.get("impulse", Vector3.ZERO)
	_last_source = int(payload.get("source_peer_id", 0))
	_last_tag = str(payload.get("source_tag", ""))
	_hp -= amount
	_rpc_hurt.rpc(_hp, amount >= 1.0)
	if is_instance_valid(_tether_victim):
		_tether_damage += amount
		if _tether_damage >= 30.0:
			_release_tether()
	if _hp <= 0.0:
		if _explodes():
			_detonate()
		else:
			_perish(bool(payload.get("is_overkill_gore", false)) or -_hp > _max_hp * 0.4, impulse)
		return
	apply_knockback(impulse)


@rpc("authority", "call_local", "unreliable")
func _rpc_hurt(hp: float, flash: bool) -> void:
	_hp = hp
	if flash:
		_flash = 1.0


func apply_knockback(impulse: Vector3) -> void:
	if _mode == Mode.DEAD:
		return
	var resist: float = 0.25 if _gimmick == GameTypes.EnemyGimmickType.SIEGE_BREACHER else 1.0
	resist /= maxf(1.0, _size * 0.55)
	var push: Vector3 = impulse * resist
	if push.length() > 14.0 and _mode != Mode.RAGDOLL:
		if PhysicsImpactBus.request_ragdoll(self, push / PhysicsImpactBus.get_impulse_multiplier(), Fx.center(self)):
			return
	velocity += push
	if push.length() > 5.0 and _mode != Mode.WINDUP:
		_mode = Mode.STAGGER
		_mode_left = 0.35
		_clip("Hit_Chest", true)


func apply_stasis(duration_s: float) -> void:
	_stasis_until_ms = Time.get_ticks_msec() + int(duration_s * 1000.0)


func _perish(gore: bool, impulse: Vector3 = Vector3.ZERO) -> void:
	if _mode != Mode.DEAD:
		_rpc_perish.rpc(gore, impulse, _last_source, _last_tag)


@rpc("authority", "call_local", "reliable")
func _rpc_perish(gore: bool, impulse: Vector3, source: int, tag: String) -> void:
	_release_tether()
	var was_ragdoll: bool = _mode == Mode.RAGDOLL
	_mode = Mode.DEAD
	collision_layer = 0
	remove_from_group("enemies")
	remove_from_group("tractorable")
	var splash: GameTypes.GorePayload = GameTypes.GorePayload.new()
	splash.position = Fx.center(self)
	splash.direction = impulse.normalized() if impulse.length() > 0.5 else Vector3.UP
	splash.intensity = clampf(_size * 0.5, 0.6, 2.5)
	splash.is_arcane_ichor = _biome == GameTypes.BiomeType.CRYSTAL_HIGHLANDS
	splash.spawn_gibs = gore
	splash.gib_count = 8 if gore else 0
	PhysicsImpactBus.request_gore(splash)
	if NetProtocol.is_server_authority():
		var director: RunDirector = get_tree().get_first_node_in_group("run_director") as RunDirector
		if director != null:
			director.on_enemy_died(self, source, tag)
		if not _undead:
			get_tree().call_group("necromancers", "on_raider_fell", global_position, _biome)
	if gore:
		queue_free()
		return
	if not was_ragdoll:
		_clip("Death01", true)
	var tw: Tween = create_tween()
	tw.tween_interval(2.2)
	tw.tween_property(_visual, "position:y", -2.0 * _size, 1.0)
	tw.tween_callback(queue_free)


# --- Ragdoll hand-off ----------------------------------------------------------------------------

func on_ragdoll_started() -> void:
	_release_tether()
	_mode = Mode.RAGDOLL
	collision_layer = 0
	_clip("Hit_Knockback", true)


func on_ragdoll_finished() -> void:
	_visual.basis = Basis(Vector3.UP, _visual.global_rotation.y).scaled(Vector3.ONE * _size)
	_visual.position = Vector3.ZERO
	if _mode == Mode.DEAD:
		return
	collision_layer = 8
	velocity = Vector3.ZERO
	_mode = Mode.STAGGER
	_mode_left = 0.5


func on_hard_impact() -> void:
	if _explodes():
		_detonate()


# --- Replication ---------------------------------------------------------------------------------

func get_yaw() -> float:
	return _visual.rotation.y


func apply_remote(at: Vector3, yaw: float) -> void:
	_remote_pos = at
	_remote_yaw = yaw


func _follow_host(delta: float) -> void:
	if _remote_pos == Vector3.INF:
		return
	var step: Vector3 = _remote_pos - global_position
	global_position += step * (1.0 - exp(-10.0 * delta))
	_visual.rotation.y = lerp_angle(_visual.rotation.y, _remote_yaw, 1.0 - exp(-10.0 * delta))
	if _is_flyer():
		_clip("Swim_Idle")
	else:
		_clip("Sprint" if step.length() > 0.5 else ("Walk" if step.length() > 0.1 else "Idle"))


func _clip(clip: String, restart: bool = false) -> void:
	if _player == null or not _player.has_animation(clip):
		return
	if restart:
		_player.stop(true)
	if restart or _player.current_animation != clip:
		_player.play(clip)
