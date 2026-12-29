class_name LobbyController
extends Node3D

## Starter compound: Danger Room before launch, home base during the run. Everything is built from code.

const HALF: float = 13.0
const WALL_H: float = 5.0
const DOOR_W: float = 5.0
const DOME_H: float = 16.0
const RING_CENTER: Vector3 = Vector3(0, 0, 1)
const RING_RADIUS: float = 2.6
const PAD_CENTER: Vector3 = Vector3(8, 0, 3)
const BEACON_CENTER: Vector3 = Vector3(-8, 0, 3)
const CORE_CENTER: Vector3 = Vector3(0, 0, -6)
const DWELL_S: float = 1.5
const RECALL_S: float = 3.0
const BAY_DWELL_S: float = 1.2
const HULL: Color = Color(0.22, 0.27, 0.34)
const TRIM: Color = Color(1.0, 0.58, 0.22)

var _core: CompoundCore
var _hologram: WallOfShameHologram
var _doors: Array[StaticBody3D] = []
var _dome: StaticBody3D
var _pad_glow: StandardMaterial3D
var _beacon_glow: StandardMaterial3D
var _bay_positions: Array[Vector3] = []
var _stands: Array[HeroRigAnimator] = []
var _bay_dwell: float = 0.0
var _bay: int = -1
var _phase: int = GameTypes.GamePhase.LOBBY_DANGER_ROOM
var _launched: bool = false
var _offline: bool = false
var _dwell: float = 0.0
var _poll: float = 0.0
var _recall_left: float = 0.0


func _ready() -> void:
	add_to_group("lobby_controller")
	_build_hull()
	_build_ring()
	_build_pad_and_beacon()
	_build_bays()
	_build_yard()
	_core = CompoundCore.new()
	_core.name = "CompoundCore"
	_core.position = CORE_CENTER
	add_child(_core)
	_hologram = WallOfShameHologram.new()
	_hologram.name = "WallOfShameHologram"
	_hologram.position = Vector3(-8.5, 1.2, -4)
	add_child(_hologram)
	GameEvents.game_phase_changed.connect(func(phase: int) -> void: _phase = phase)
	GameEvents.desperate_last_stand_triggered.connect(_go_offline)
	GameEvents.wall_of_shame_recorded.connect(refresh_wall_of_shame)
	refresh_wall_of_shame.call_deferred({})


# --- Construction --------------------------------------------------------------------------------

func _block(size: Vector3, at: Vector3, color: Color, layer: int = 2) -> StaticBody3D:
	var body: StaticBody3D = StaticBody3D.new()
	body.collision_layer = layer
	body.collision_mask = 0
	body.position = at
	body.add_child(Fx.mesh(Fx.box(size), Fx.hull(color)))
	body.add_child(Fx.box_collider(size))
	add_child(body)
	return body


func _strip(size: Vector3, at: Vector3, color: Color = TRIM) -> void:
	var mi: MeshInstance3D = Fx.mesh(Fx.box(size), Fx.glow(color, 1.8))
	mi.position = at
	add_child(mi)


func _build_hull() -> void:
	# Plaza under everything, a little below the generated plateau so the two never z-fight.
	_block(Vector3(96, 1, 96), Vector3(0, -0.56, 0), Color(0.3, 0.32, 0.3), 1)
	var span: float = HALF * 2.0
	_block(Vector3(span, 0.4, span), Vector3(0, -0.15, 0), Color(0.27, 0.3, 0.35))
	_block(Vector3(span, WALL_H, 0.6), Vector3(0, WALL_H * 0.5, -HALF), HULL)
	_strip(Vector3(span, 0.12, 0.1), Vector3(0, 3.9, -HALF + 0.35))
	for side: float in [-1.0, 1.0]:
		_block(Vector3(0.6, WALL_H, span), Vector3(side * HALF, WALL_H * 0.5, 0), HULL)
		_strip(Vector3(0.1, 0.12, span), Vector3(side * (HALF - 0.35), 3.9, 0))
		var wing: float = HALF - DOOR_W
		_block(Vector3(wing, WALL_H, 0.6), Vector3(side * (DOOR_W + wing * 0.5), WALL_H * 0.5, HALF), HULL)
		var door: StaticBody3D = _block(Vector3(DOOR_W, WALL_H - 0.4, 0.4), Vector3(side * DOOR_W * 0.5, WALL_H * 0.5 - 0.1, HALF), Color(0.42, 0.3, 0.2))
		door.name = "BlastDoor%s" % ("R" if side > 0.0 else "L")
		door.set_meta("closed_x", door.position.x)
		_doors.append(door)
	# Invisible lid while the doors are shut, so nobody flies out before there is an island.
	_dome = StaticBody3D.new()
	_dome.collision_layer = 2
	_dome.collision_mask = 0
	_dome.add_child(Fx.box_collider(Vector3(span, 0.5, span), Vector3(0, DOME_H, 0)))
	for side: float in [-1.0, 1.0]:
		_dome.add_child(Fx.box_collider(Vector3(0.5, DOME_H, span), Vector3(side * HALF, DOME_H * 0.5 + WALL_H * 0.5, 0)))
		_dome.add_child(Fx.box_collider(Vector3(span, DOME_H, 0.5), Vector3(0, DOME_H * 0.5 + WALL_H * 0.5, side * HALF)))
	add_child(_dome)


## Everything that makes the compound look lived in: buttresses, cornice, lamps, stores and banners.
func _build_yard() -> void:
	for side: float in [-1.0, 1.0]:
		for i: int in 4:
			var z: float = -HALF + 3.2 + i * 6.6
			_block(Vector3(1.0, WALL_H + 0.7, 1.3), Vector3(side * (HALF - 0.3), (WALL_H + 0.7) * 0.5, z), HULL.lightened(0.08))
			_strip(Vector3(0.12, 2.2, 0.18), Vector3(side * (HALF - 0.84), 2.6, z))
		_block(Vector3(1.2, 0.4, HALF * 2.0 + 0.8), Vector3(side * HALF, WALL_H + 0.1, 0), HULL.darkened(0.25))
		_block(Vector3(1.8, WALL_H + 3.0, 1.8), Vector3(side * HALF, (WALL_H + 3.0) * 0.5, HALF), HULL.lightened(0.05))
		_block(Vector3(1.6, WALL_H + 1.6, 1.6), Vector3(side * HALF, (WALL_H + 1.6) * 0.5, -HALF), HULL.lightened(0.05))
		var lamp: OmniLight3D = OmniLight3D.new()
		lamp.light_color = TRIM
		lamp.light_energy = 3.0
		lamp.omni_range = 13.0
		lamp.position = Vector3(side * (HALF - 2.0), 3.8, -HALF + 3.0)
		add_child(lamp)
	_block(Vector3(HALF * 2.0 + 0.8, 0.4, 1.2), Vector3(0, WALL_H + 0.1, -HALF), HULL.darkened(0.25))
	for i: int in 6:
		_block(Vector3(0.35, WALL_H - 0.6, 0.5), Vector3((i - 2.5) * 4.6, (WALL_H - 0.6) * 0.5, -HALF + 0.5), HULL.darkened(0.2))
	var stores: Array[Array] = [
		["Crate_Metal", Vector3(10.6, 0, 8.6), 0.3, 1.5], ["Crate_Wooden", Vector3(11.0, 0, 6.9), 1.1, 1.4], ["Crate_Metal", Vector3(10.7, 0.95, 8.4), 0.8, 1.1],
		["Barrel", Vector3(9.4, 0, 9.4), 0.0, 1.4], ["Barrel", Vector3(-10.9, 0, 9.4), 0.4, 1.4], ["Workbench_Drawers", Vector3(10.9, 0, -1.6), -1.57, 1.3],
		["WeaponStand", Vector3(10.8, 0, -4.8), -1.57, 1.3], ["Anvil", Vector3(9.4, 0, -3.0), 0.5, 1.4], ["Dummy", Vector3(-10.4, 0, 6.6), 1.3, 1.3],
		["Crate_Wooden", Vector3(-10.9, 0, 0.2), 0.2, 1.5], ["Cage_Small", Vector3(-10.6, 0, -1.8), 0.7, 1.5], ["Whetstone", Vector3(10.7, 0, 1.6), -1.2, 1.4],
	]
	for item: Array in stores:
		_dress_with("res://assets/packs/props/%s.gltf" % item[0], item[1], item[2], item[3])
	for side: float in [-1.0, 1.0]:
		_dress_with("res://assets/packs/props/Banner_1.gltf", Vector3(side * 7.6, 1.2, HALF + 0.4), 0.0, 1.8)


func _dress_with(path: String, at: Vector3, yaw: float, size: float) -> void:
	if not ResourceLoader.exists(path):
		return
	var prop: Node3D = Identity.model(path, Vector3.ONE, HULL)
	prop.position = at + Vector3.UP * 0.05
	prop.rotation.y = yaw
	prop.scale = Vector3.ONE * size
	add_child(prop)


func _zone(kind: String, at: Vector3, radius: float) -> Area3D:
	var area: Area3D = Area3D.new()
	area.collision_layer = 64
	area.collision_mask = 4
	area.position = at
	area.add_to_group("pickups")
	area.set_meta("zone_kind", kind)
	var shape: CylinderShape3D = CylinderShape3D.new()
	shape.radius = radius
	shape.height = 3.0
	area.add_child(Fx.collider(shape, Vector3(0, 1.5, 0)))
	add_child(area)
	return area


func _disc(parent: Node3D, radius: float, color: Color) -> StandardMaterial3D:
	var mat: StandardMaterial3D = Fx.glow(color, 2.5)
	var mi: MeshInstance3D = Fx.mesh(Fx.ring(radius, 0.14), mat)
	mi.position.y = 0.1
	parent.add_child(mi)
	return mat


func _build_ring() -> void:
	var ring: Area3D = _zone("launch_ring", RING_CENTER, 2.5)
	_disc(ring, 2.5, TRIM)
	_disc(ring, 1.7, Color(1.0, 0.85, 0.5))
	var sign_label: Label3D = Fx.sign3d("LAUNCH RING", TRIM, 40)
	sign_label.position.y = 3.2
	ring.add_child(sign_label)


func _build_pad_and_beacon() -> void:
	var pad: Area3D = _zone("armory_pad", PAD_CENTER, 1.8)
	_pad_glow = _disc(pad, 1.8, Color(0.4, 1.0, 0.75))
	pad.body_entered.connect(_on_pad_entered)
	var pad_sign: Label3D = Fx.sign3d("ARMORY PAD", Color(0.4, 1.0, 0.75), 36)
	pad_sign.position.y = 2.6
	pad.add_child(pad_sign)
	_block(Vector3(0.7, 3.6, 0.7), BEACON_CENTER + Vector3(0, 1.8, 0), HULL)
	_beacon_glow = Fx.glow(Color(0.45, 0.8, 1.0), 3.0)
	var lamp: MeshInstance3D = Fx.mesh(Fx.ball(0.45), _beacon_glow)
	lamp.position = BEACON_CENTER + Vector3(0, 4.0, 0)
	add_child(lamp)
	var beacon_sign: Label3D = Fx.sign3d("RECALL BEACON [H]", Color(0.45, 0.8, 1.0), 36)
	beacon_sign.position = BEACON_CENTER + Vector3(0, 4.9, 0)
	add_child(beacon_sign)


func _build_bays() -> void:
	var count: int = int(GameConfig.num("lobby.armory_bay_count", float(Roster.hero_count())))
	var spacing: float = 3.8 if count >= 6 else 4.6
	for i: int in count:
		var at: Vector3 = Vector3((i - (count - 1) * 0.5) * spacing, 0.05, -HALF + 1.8)
		_bay_positions.append(at)
		var info: Array = Identity.ROSTER[i % Identity.ROSTER.size()]
		var color: Color = info[2]
		_block(Vector3(2.4, 0.3, 2.0), at + Vector3(0, 0.15, 0), Color(0.16, 0.19, 0.24))
		_strip(Vector3(2.4, 0.06, 0.06), at + Vector3(0, 0.3, 1.0), color)
		if Roster.is_hero_ready(i):
			_hero_stand(i, at)
		else:
			_silhouette(at + Vector3(0, 0.3, 0), color, 0.85 + 0.12 * i)
		var plaque: Label3D = Fx.sign3d("%s\n%s%s" % [info[0], info[1], "\nSTAND HERE OR PRESS F" if Roster.is_hero_ready(i) else "\nCOMING SOON"], color, 30)
		plaque.position = at + Vector3(0, 3.1, 0)
		add_child(plaque)


## A finished hero stands in the bay in full kit; standing in front of it swaps the player over.
func _hero_stand(index: int, at: Vector3) -> void:
	var kit: HeroKitResource = Roster.hero_kit(index)
	var stand: HeroRigAnimator = _make_stand_animator(index)
	stand.configure(kit)
	stand.position = at + Vector3(0, 0.3, 0)
	add_child(stand)
	stand.set_origin_tier(GameTypes.OriginTier.OMEGA_SUIT)
	stand.apply_palette(0)
	_stands.append(stand)
	var zone: Area3D = _zone("armory_bay", at + Vector3(0, 0, 2.1), 1.1)
	_disc(zone, 1.1, kit.emissive_color)


func _make_stand_animator(index: int) -> HeroRigAnimator:
	match index:
		1:
			return TempestAnimator.new()
		2:
			return SkeinAnimator.new()
		3:
			var s3: Script = load("res://scripts/player/ringwright_animator.gd") as Script
			return s3.new() as HeroRigAnimator if s3 != null else HeroRigAnimator.new()
		4:
			var s4: Script = load("res://scripts/player/rootcaller_animator.gd") as Script
			return s4.new() as HeroRigAnimator if s4 != null else HeroRigAnimator.new()
		5:
			var s5: Script = load("res://scripts/player/hexhand_animator.gd") as Script
			return s5.new() as HeroRigAnimator if s5 != null else HeroRigAnimator.new()
	return HeroRigAnimator.new()


func _silhouette(at: Vector3, color: Color, bulk: float) -> void:
	var mat: StandardMaterial3D = Fx.glow(color, 1.2, 0.35)
	var parts: Array[Array] = [[0.17, 0.34, Vector3(0, 1.72, 0)], [0.27 * bulk, 0.8, Vector3(0, 1.2, 0)], [0.1 * bulk, 0.75, Vector3(0.38 * bulk, 1.15, 0)], [0.1 * bulk, 0.75, Vector3(-0.38 * bulk, 1.15, 0)], [0.13 * bulk, 0.85, Vector3(0.15, 0.43, 0)], [0.13 * bulk, 0.85, Vector3(-0.15, 0.43, 0)]]
	for part: Array in parts:
		var capsule: CapsuleMesh = CapsuleMesh.new()
		capsule.radius = part[0]
		capsule.height = maxf(part[1], float(part[0]) * 2.0)
		var mi: MeshInstance3D = Fx.mesh(capsule, mat)
		mi.position = at + (part[2] as Vector3)
		add_child(mi)


# --- API -----------------------------------------------------------------------------------------

func open_blast_doors() -> void:
	_dome.collision_layer = 0
	_slide_doors(DOOR_W * 0.98, 0)


func close_blast_doors() -> void:
	_dome.collision_layer = 2
	_slide_doors(0.0, 2)


func _slide_doors(offset: float, layer: int) -> void:
	for door: StaticBody3D in _doors:
		var closed_x: float = door.get_meta("closed_x")
		door.collision_layer = layer
		create_tween().tween_property(door, "position:x", closed_x + signf(closed_x) * offset, 1.2).set_trans(Tween.TRANS_CUBIC)


func get_launch_ring_center() -> Vector3:
	return to_global(RING_CENTER)


func get_compound_core() -> CompoundCore:
	return _core


func get_armory_bay_count() -> int:
	return _bay_positions.size()


func get_armory_bay_position(idx: int) -> Vector3:
	return to_global(_bay_positions[idx])


func get_wall_of_shame_record() -> Dictionary:
	return _hologram.get_record()


func refresh_wall_of_shame(record: Dictionary = {}) -> void:
	if record.is_empty():
		_hologram.refresh_from_profile()
	else:
		_hologram.set_record(record)


# --- Behaviour -----------------------------------------------------------------------------------

func _go_offline() -> void:
	_offline = true
	_recall_left = 0.0
	for mat: StandardMaterial3D in [_pad_glow, _beacon_glow]:
		mat.emission_energy_multiplier = 0.05
		mat.albedo_color = Color(0.12, 0.12, 0.14)


func _on_pad_entered(body: Node3D) -> void:
	if _offline or not body.is_in_group("heroes"):
		return
	body.call("repair_full")
	if _phase == GameTypes.GamePhase.LOBBY_DANGER_ROOM:
		body.call("set_origin_tier", (int(body.call("get_origin_tier")) + 1) % 3)


## Which finished hero's bay the player stands in, or -1.
func get_bay_at(at: Vector3) -> int:
	for i: int in _bay_positions.size():
		var spot: Vector3 = to_global(_bay_positions[i] + Vector3(0, 0, 2.1))
		if Roster.is_hero_ready(i) and Vector2(at.x - spot.x, at.z - spot.z).length() < 1.2:
			return i
	return -1


func _update_bays(delta: float) -> void:
	for stand: HeroRigAnimator in _stands:
		stand.update_pose(GameTypes.MovementState.GROUNDED, Vector3.ZERO, 0.0, true, 0.0, delta)
	var net: NetManager = get_tree().get_first_node_in_group("net_manager") as NetManager
	var hero: Node3D = net.get_local_hero() if net != null else null
	var bay: int = get_bay_at(hero.global_position) if hero != null else -1
	_bay_dwell = _bay_dwell + delta if bay == _bay and bay >= 0 else 0.0
	_bay = bay
	if _bay_dwell > BAY_DWELL_S:
		_bay_dwell = 0.0
		net.choose_hero(bay)


func _process(delta: float) -> void:
	_update_recall(delta)
	if _phase == GameTypes.GamePhase.LOBBY_DANGER_ROOM:
		_update_bays(delta)
	if _phase != GameTypes.GamePhase.LOBBY_DANGER_ROOM:
		return
	_poll += delta
	if _poll < 0.2:
		return
	_dwell = _dwell + _poll if _everyone_in_ring() else 0.0
	_poll = 0.0
	if _dwell == 0.0:
		_launched = false
	if _dwell >= DWELL_S and not _launched and NetProtocol.is_server_authority():
		_launched = true
		(get_tree().get_first_node_in_group("net_manager") as NetManager).request_launch()


func _everyone_in_ring() -> bool:
	var heroes: Array[Node] = get_tree().get_nodes_in_group("heroes")
	for hero: Node in heroes:
		var offset: Vector3 = (hero as Node3D).global_position - get_launch_ring_center()
		if Vector2(offset.x, offset.z).length() > RING_RADIUS or absf(offset.y) > 3.0:
			return false
	return not heroes.is_empty()


func start_recall() -> void:
	if _offline or _recall_left > 0.0:
		return
	var net: NetManager = get_tree().get_first_node_in_group("net_manager") as NetManager
	var hero: Node3D = net.get_local_hero() if net != null else null
	if hero == null or bool(hero.call("is_eliminated")):
		return
	_recall_left = RECALL_S
	GameEvents.chaos_ticker_logged.emit("Recall locked. Returning to village in %d s." % int(RECALL_S))


func _update_recall(delta: float) -> void:
	if _offline or _recall_left <= 0.0:
		return
	var net: NetManager = get_tree().get_first_node_in_group("net_manager") as NetManager
	var hero: Node3D = net.get_local_hero() if net != null else null
	if hero == null:
		return
	_recall_left -= delta
	if _recall_left <= 0.0:
		hero.call("recall_to", to_global(PAD_CENTER + Vector3(-3, 0.3, 0)))
