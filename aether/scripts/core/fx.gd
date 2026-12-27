class_name Fx
extends RefCounted

## Small procedural building blocks shared by gameplay telegraphs, props and effects.


## Moves `body` smoothly between physics ticks. Everything else in the game is drawn exactly where it is put, so list
## the children that are moved per drawn frame or by an AnimationPlayer in `still`.
static func smooth(body: Node3D, still: Array[Node] = []) -> void:
	body.physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_ON
	for child: Node in still:
		if child != null:
			child.physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_OFF


static func matte(color: Color, roughness: float = 0.75) -> StandardMaterial3D:
	var m: StandardMaterial3D = StandardMaterial3D.new()
	m.albedo_color = color
	m.roughness = roughness
	m.metallic_specular = 0.2
	return m


## Procedural hull panels, for anything the crew built.
static func hull(color: Color, cell: Vector2 = Vector2(2.6, 1.7)) -> ShaderMaterial:
	return _structure(color, 0, cell, 0.0)


## Procedural masonry, for anything older than the crew.
static func stone(color: Color, moss: float = 0.0, cell: Vector2 = Vector2(1.5, 0.8)) -> ShaderMaterial:
	return _structure(color, 1, cell, moss)


static func _structure(color: Color, style: int, cell: Vector2, moss: float) -> ShaderMaterial:
	var m: ShaderMaterial = ShaderMaterial.new()
	m.shader = load("res://assets/shaders/structure.gdshader") as Shader
	m.set_shader_parameter("tint", color)
	m.set_shader_parameter("style", style)
	m.set_shader_parameter("cell", cell)
	m.set_shader_parameter("moss", moss)
	return m


static func glow(color: Color, energy: float = 2.5, alpha: float = 1.0) -> StandardMaterial3D:
	var m: StandardMaterial3D = StandardMaterial3D.new()
	m.albedo_color = Color(color, alpha)
	m.emission_enabled = true
	m.emission = color
	m.emission_energy_multiplier = energy
	if alpha < 1.0:
		m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		m.cull_mode = BaseMaterial3D.CULL_DISABLED
	return m


static func box(size: Vector3) -> BoxMesh:
	var b: BoxMesh = BoxMesh.new()
	b.size = size
	return b


static func ball(radius: float) -> SphereMesh:
	var s: SphereMesh = SphereMesh.new()
	s.radius = radius
	s.height = radius * 2.0
	s.radial_segments = 20
	s.rings = 10
	return s


static func tube(radius: float, height: float, top: float = -1.0) -> CylinderMesh:
	var c: CylinderMesh = CylinderMesh.new()
	c.bottom_radius = radius
	c.top_radius = radius if top < 0.0 else top
	c.height = height
	c.radial_segments = 24
	return c


static func ring(radius: float, thickness: float) -> TorusMesh:
	var t: TorusMesh = TorusMesh.new()
	t.inner_radius = maxf(0.01, radius - thickness)
	t.outer_radius = radius
	t.rings = 48
	t.ring_segments = 8
	return t


static func mesh(shape: Mesh, material: Material) -> MeshInstance3D:
	var mi: MeshInstance3D = MeshInstance3D.new()
	mi.mesh = shape
	mi.material_override = material
	return mi


static func collider(shape: Shape3D, at: Vector3 = Vector3.ZERO) -> CollisionShape3D:
	var c: CollisionShape3D = CollisionShape3D.new()
	c.shape = shape
	c.position = at
	return c


static func box_collider(size: Vector3, at: Vector3 = Vector3.ZERO) -> CollisionShape3D:
	var b: BoxShape3D = BoxShape3D.new()
	b.size = size
	return collider(b, at)


static func sphere_collider(radius: float, at: Vector3 = Vector3.ZERO) -> CollisionShape3D:
	var s: SphereShape3D = SphereShape3D.new()
	s.radius = radius
	return collider(s, at)


## Expanding ring (or ball) that fades and frees itself.
static func pulse(parent: Node, at: Vector3, radius: float, color: Color, seconds: float = 0.5, solid: bool = false) -> void:
	if parent == null or not parent.is_inside_tree():
		return
	var mat: StandardMaterial3D = glow(color, 3.0, 0.7)
	var mi: MeshInstance3D = mesh(ball(1.0) if solid else ring(1.0, 0.12), mat)
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	parent.add_child(mi)
	mi.global_position = at
	mi.scale = Vector3.ONE * 0.2
	var tw: Tween = mi.create_tween()
	tw.tween_property(mi, "scale", Vector3.ONE * maxf(0.3, radius), seconds).set_ease(Tween.EASE_OUT).set_trans(Tween.TRANS_CUBIC)
	tw.parallel().tween_property(mat, "albedo_color:a", 0.0, seconds)
	tw.tween_callback(mi.queue_free)


## Straight beam between two points that fades and frees itself.
static func beam(parent: Node, from: Vector3, to: Vector3, width: float, color: Color, seconds: float = 0.12) -> void:
	if parent == null or not parent.is_inside_tree() or from.distance_squared_to(to) < 0.01:
		return
	var mat: StandardMaterial3D = glow(color, 4.0, 0.9)
	var mi: MeshInstance3D = mesh(tube(width, 1.0), mat)
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	parent.add_child(mi)
	stretch(mi, from, to)
	var tw: Tween = mi.create_tween()
	tw.tween_property(mat, "albedo_color:a", 0.0, seconds)
	tw.tween_callback(mi.queue_free)


## Places a unit-height, Y-aligned mesh so that it spans from -> to.
static func stretch(mi: Node3D, from: Vector3, to: Vector3, width: float = 1.0) -> void:
	var span: Vector3 = to - from
	var length: float = maxf(0.01, span.length())
	var y: Vector3 = span / length
	var x: Vector3 = y.cross(Vector3.RIGHT if absf(y.dot(Vector3.RIGHT)) < 0.9 else Vector3.FORWARD).normalized()
	mi.global_transform = Transform3D(Basis(x * width, y * length, x.cross(y) * width), (from + to) * 0.5)


static func trail(color: Color, width: float, lifetime: float) -> Trail3D:
	var t: Trail3D = Trail3D.new()
	t.width = width
	t.lifetime = lifetime
	t.color = color
	t.mesh_alignment = 1
	t.material_mode = 1
	return t


static func burst(color: Color, amount: int, speed: float, seconds: float, size: float = 0.12) -> GPUParticles3D:
	var p: GPUParticles3D = GPUParticles3D.new()
	var pm: ParticleProcessMaterial = ParticleProcessMaterial.new()
	pm.direction = Vector3.UP
	pm.spread = 80.0
	pm.initial_velocity_min = speed * 0.4
	pm.initial_velocity_max = speed
	pm.gravity = Vector3(0, -9.0, 0)
	pm.scale_min = 0.5
	pm.scale_max = 1.3
	p.process_material = pm
	var quad: QuadMesh = QuadMesh.new()
	quad.size = Vector2.ONE * size
	var mat: StandardMaterial3D = glow(color, 2.0, 0.85)
	mat.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
	quad.material = mat
	p.draw_pass_1 = quad
	p.amount = amount
	p.lifetime = seconds
	p.one_shot = true
	p.explosiveness = 0.95
	p.emitting = false
	return p


static var _font: SystemFont


static func sign_font() -> SystemFont:
	if _font == null:
		_font = SystemFont.new()
		_font.font_names = PackedStringArray(["Bahnschrift", "DIN Alternate", "Barlow", "Segoe UI", "sans-serif"])
	return _font


static func sign3d(text: String, color: Color, size: int = 48) -> Label3D:
	var l: Label3D = Label3D.new()
	l.text = text
	l.modulate = color
	l.font = sign_font()
	l.font_size = size
	l.outline_size = 10
	l.billboard = BaseMaterial3D.BILLBOARD_FIXED_Y
	l.pixel_size = 0.006
	return l


## Point to aim at: big bodies carry an `aim_height` meta.
static func center(n: Node3D) -> Vector3:
	return n.global_position + Vector3.UP * float(n.get_meta("aim_height", 1.0))


## Every node of `group` within `radius` of `at`. Big bodies carry a `reach` meta that widens the test.
static func near(tree: SceneTree, group: StringName, at: Vector3, radius: float) -> Array[Node3D]:
	var out: Array[Node3D] = []
	for n: Node in tree.get_nodes_in_group(group):
		if n is Node3D and not n.is_queued_for_deletion():
			var limit: float = radius + float(n.get_meta("reach", 0.0))
			if (n as Node3D).global_position.distance_squared_to(at) <= limit * limit:
				out.append(n as Node3D)
	return out


static func nearest(tree: SceneTree, group: StringName, at: Vector3, radius: float) -> Node3D:
	var best: Node3D = null
	var best_d: float = INF
	for n: Node3D in near(tree, group, at, radius):
		var d: float = n.global_position.distance_squared_to(at)
		if d <= best_d:
			best = n
			best_d = d
	return best


## Area damage through the impact bus. Falls off to half at the rim; impulse points away from the centre.
static func blast(tree: SceneTree, groups: Array[StringName], at: Vector3, radius: float, damage: float, impulse: float, source: int, tag: String, friendly: bool = false, gore: bool = false) -> int:
	var hits: int = 0
	for group: StringName in groups:
		for n: Node3D in near(tree, group, at, radius):
			var away: Vector3 = n.global_position - at
			var falloff: float = 1.0 - 0.5 * clampf(away.length() / radius, 0.0, 1.0)
			away.y = maxf(away.y, 0.0) + 0.5 * radius * 0.2
			var push: Vector3 = away.normalized() * impulse * falloff
			var payload: GameTypes.DamagePayload = PhysicsImpactBus.make_payload(source, damage * falloff, tag, push, center(n), Vector3.UP, friendly, gore)
			if PhysicsImpactBus.apply_impact(n, payload):
				hits += 1
	return hits


static func spike(tree: SceneTree, tag: String) -> void:
	var director: Node = tree.get_first_node_in_group("run_director")
	if director != null:
		director.call("record_spike", tag)


static func ticker(message: String) -> void:
	if NetProtocol.is_server_authority():
		NetProtocol.broadcast_chaos_ticker.rpc(message)
