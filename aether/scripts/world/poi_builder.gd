class_name PoiBuilder
extends RefCounted

## Landmarks assembled from pack pieces and primitives on the flattened ground of each point of interest.

const KINDS: Array[String] = ["siphon_shrine", "ruin_arches", "titan_ribcage", "sunken_citadel", "basalt_bridge"]
const VILLAGE: String = "res://assets/packs/village/"
const STONE: Array[Color] = [Color(0.62, 0.58, 0.48), Color(0.33, 0.29, 0.29), Color(0.6, 0.62, 0.74), Color(0.27, 0.21, 0.21)]


static var _moss: float = 0.0


static func build(parent: Node3D, at: Vector3, kind: String, ring: int, rng: RandomNumberGenerator) -> Node3D:
	var root: Node3D = Node3D.new()
	root.name = "Poi_%s_%d" % [kind, parent.get_child_count()]
	root.position = at
	root.rotation.y = rng.randf() * TAU
	root.set_meta("poi_kind", kind)
	parent.add_child(root)
	var stone: Color = STONE[clampi(ring, 0, 3)]
	_moss = [0.9, 0.0, 0.35, 0.0][clampi(ring, 0, 3)]
	match kind:
		"siphon_shrine":
			_shrine(root, stone)
		"ruin_arches":
			_arches(root, rng)
		"titan_ribcage":
			_ribcage(root)
		"sunken_citadel":
			_citadel(root, stone, rng)
		_:
			_bridge(root, stone)
	return root


static func _solid(root: Node3D, size: Vector3, xform: Transform3D, color: Color) -> void:
	var body: StaticBody3D = StaticBody3D.new()
	body.collision_layer = 1
	body.collision_mask = 0
	body.transform = xform
	body.add_child(Fx.mesh(Fx.box(size), Fx.stone(color, _moss)))
	body.add_child(Fx.box_collider(size))
	root.add_child(body)


## Pack piece scaled up to landmark size with one box collider.
static func _piece(root: Node3D, file: String, size: Vector3, xform: Transform3D, stretch: float) -> void:
	var body: StaticBody3D = StaticBody3D.new()
	body.collision_layer = 1
	body.collision_mask = 0
	body.transform = xform
	var model: Node3D = Identity.model(VILLAGE + file, size, Color(0.5, 0.45, 0.4))
	model.scale = Vector3.ONE * stretch
	body.add_child(model)
	if file != "Wall_Arch.gltf":
		body.add_child(Fx.box_collider(size * stretch, Vector3(0, size.y * stretch * 0.5, 0)))
	root.add_child(body)


## Round drum: visual cylinder with a matching collider. `top` below 1 tapers it.
static func _drum(root: Node3D, radius: float, height: float, at: Vector3, color: Color, sides: int = 10, top: float = 1.0, tilt: Basis = Basis.IDENTITY) -> void:
	var body: StaticBody3D = StaticBody3D.new()
	body.collision_layer = 1
	body.collision_mask = 0
	body.transform = Transform3D(tilt, at)
	var shape: CylinderMesh = Fx.tube(radius, height, radius * top)
	shape.radial_segments = sides
	body.add_child(Fx.mesh(shape, Fx.stone(color, _moss)))
	var hull: CylinderShape3D = CylinderShape3D.new()
	hull.radius = radius * (0.5 + 0.5 * top)
	hull.height = height
	body.add_child(Fx.collider(hull))
	root.add_child(body)


static func _shrine(root: Node3D, stone: Color) -> void:
	for step: int in 3:
		_drum(root, 9.0 - step * 1.7, 0.45, Vector3(0, 0.05 + step * 0.42, 0), stone.lightened(0.06 * step), 16)
	var spire: Node3D = Identity.model("res://assets/models/custom/siphon_spire_lod0.glb", Vector3(1.8, 2.7, 1.8), Color(0.4, 0.7, 0.9))
	spire.scale = Vector3.ONE * 3.4
	spire.position.y = 1.0
	root.add_child(spire)
	var light: OmniLight3D = OmniLight3D.new()
	light.light_color = Color(0.4, 0.95, 1.0)
	light.light_energy = 4.0
	light.omni_range = 18.0
	light.position.y = 6.0
	root.add_child(light)
	# A broken colonnade: some pillars whole and capped, some snapped.
	for i: int in 8:
		var turn: Basis = Basis(Vector3.UP, i * TAU / 8.0)
		var tall: float = [8.0, 5.2, 8.0, 2.4, 8.0, 6.4, 8.0, 3.4][i]
		var foot: Vector3 = turn * Vector3(0, 0, 9.6)
		_drum(root, 1.15, 0.7, foot + Vector3(0, 0.25, 0), stone.darkened(0.1), 8)
		_drum(root, 0.78, tall, foot + Vector3(0, tall * 0.5 + 0.5, 0), stone, 9, 0.84)
		if tall == 8.0:
			_drum(root, 0.85, 0.7, foot + Vector3(0, tall + 0.8, 0), stone.lightened(0.08), 8, 1.45)
			var ember: MeshInstance3D = Fx.mesh(Fx.ball(0.32), Fx.glow(Color(0.4, 0.95, 1.0), 3.5))
			ember.position = foot + Vector3(0, tall + 1.7, 0)
			root.add_child(ember)
		else:
			_drum(root, 0.74, 3.0, foot + turn * Vector3(2.3, 0.75, 1.6), stone, 9, 0.9, turn * Basis(Vector3.BACK, PI * 0.5))


static func _arches(root: Node3D, rng: RandomNumberGenerator) -> void:
	for i: int in 8:
		if rng.randf() < 0.2:
			continue
		var basis: Basis = Basis(Vector3.UP, i * TAU / 8.0)
		var file: String = "Wall_Arch.gltf" if i % 2 == 0 else "Wall_UnevenBrick_Straight.gltf"
		_piece(root, file, Vector3(2.0, 3.0, 0.4), Transform3D(basis, basis * Vector3(0, -0.2, 11.0)), 2.6)


static func _ribcage(root: Node3D) -> void:
	var bone: Color = Color(0.82, 0.78, 0.66)
	for i: int in 9:
		_drum(root, 0.95, 2.5, Vector3(0, 0.45, i * 3.0 - 12.0), bone, 8, 0.72, Basis(Vector3.RIGHT, PI * 0.5))
	_drum(root, 2.4, 3.2, Vector3(0, 1.7, 16.0), bone, 7, 0.55, Basis(Vector3.RIGHT, PI * 0.42))
	for side: float in [-1.0, 1.0]:
		_drum(root, 0.5, 5.0, Vector3(side * 2.3, 3.6, 16.5), bone, 7, 0.15, Basis(Vector3.BACK, side * -0.7))
	for i: int in 7:
		var reach: float = 6.5 - absf(i - 3.0) * 0.8
		for side: float in [-1.0, 1.0]:
			for s: int in 4:
				var a0: float = s * 0.6 - 0.1
				var a1: float = a0 + 0.62
				var from: Vector3 = Vector3(side * sin(a0) * reach, (1.0 - cos(a0)) * reach, 0)
				var to: Vector3 = Vector3(side * sin(a1) * reach, (1.0 - cos(a1)) * reach, 0)
				var tilt: Basis = Basis(Vector3.BACK, atan2(to.y - from.y, to.x - from.x) - PI * 0.5)
				_drum(root, 0.58 - s * 0.12, from.distance_to(to) + 0.35, (from + to) * 0.5 + Vector3(0, 0.5, i * 3.6 - 10.8), bone, 9, 0.8, tilt)


static func _citadel(root: Node3D, stone: Color, rng: RandomNumberGenerator) -> void:
	for level: int in 3:
		for i: int in 4:
			if level > 0 and rng.randf() < 0.3:
				continue
			var basis: Basis = Basis(Vector3.UP, i * PI * 0.5)
			var file: String = "Wall_Arch.gltf" if level == 0 and i % 2 == 0 else "Wall_UnevenBrick_Straight.gltf"
			_piece(root, file, Vector3(2.0, 3.0, 0.4), Transform3D(basis, basis * Vector3(0, level * 9.0 - 1.0, 3.2)), 3.1)
		_solid(root, Vector3(7.4, 0.5, 7.4), Transform3D(Basis.IDENTITY, Vector3(0, level * 9.0 + 8.2, 0)), stone)


static func _bridge(root: Node3D, stone: Color) -> void:
	_solid(root, Vector3(5.0, 0.9, 30.0), Transform3D(Basis.IDENTITY, Vector3(0, 8.0, 0)), stone)
	for z: float in [-11.0, 0.0, 11.0]:
		_solid(root, Vector3(3.4, 8.0, 2.4), Transform3D(Basis.IDENTITY, Vector3(0, 3.8, z)), stone.darkened(0.15))
	for side: float in [-1.0, 1.0]:
		var ramp: Basis = Basis(Vector3.RIGHT, side * deg_to_rad(32.0))
		_solid(root, Vector3(5.0, 0.8, 15.6), Transform3D(ramp, Vector3(0, 4.0, side * 21.2)), stone)
