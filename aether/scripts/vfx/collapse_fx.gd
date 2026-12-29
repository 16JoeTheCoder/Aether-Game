class_name CollapseFx
extends Node3D

## Pooled dust/debris emitters for structure state transitions. Everything is created once in prewarm();
## play_collapse() only moves, re-seeds and restarts existing GPUParticles3D nodes. No RigidBody3D spawns.

const DUST_POOL: int = 6
const DEBRIS_POOL: int = 6
const DUST_LIFETIME_S: float = 2.4
const DEBRIS_LIFETIME_S: float = 1.8

static var _dust_mesh: QuadMesh
static var _debris_mesh: BoxMesh

var _dust: Array[GPUParticles3D] = []
var _debris: Array[GPUParticles3D] = []
var _next_dust: int = 0
var _next_debris: int = 0
var _warmed: bool = false


func _ready() -> void:
	add_to_group("collapse_fx")
	prewarm()


func prewarm() -> void:
	if _warmed:
		return
	_warmed = true
	if _dust_mesh == null:
		_dust_mesh = _make_soft_quad()
	if _debris_mesh == null:
		_debris_mesh = _make_debris_box()
	for i: int in DUST_POOL:
		var p: GPUParticles3D = _make_dust()
		p.name = "Dust%d" % i
		add_child(p)
		_dust.append(p)
	for i: int in DEBRIS_POOL:
		var d: GPUParticles3D = _make_debris()
		d.name = "Debris%d" % i
		add_child(d)
		_debris.append(d)


func _make_soft_quad() -> QuadMesh:
	var q: QuadMesh = QuadMesh.new()
	q.size = Vector2(1.6, 1.6)
	var m: StandardMaterial3D = StandardMaterial3D.new()
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES
	m.vertex_color_use_as_albedo = true
	m.albedo_color = Color(0.62, 0.56, 0.48, 0.75)
	m.roughness = 1.0
	var gradient: Gradient = Gradient.new()
	gradient.set_color(0, Color(1.0, 1.0, 1.0, 1.0))
	gradient.set_color(1, Color(1.0, 1.0, 1.0, 0.0))
	var tex: GradientTexture2D = GradientTexture2D.new()
	tex.gradient = gradient
	tex.fill = GradientTexture2D.FILL_RADIAL
	tex.fill_from = Vector2(0.5, 0.5)
	tex.fill_to = Vector2(0.5, 0.0)
	tex.width = 64
	tex.height = 64
	m.albedo_texture = tex
	q.material = m
	return q


func _make_debris_box() -> BoxMesh:
	var chunk: BoxMesh = BoxMesh.new()
	chunk.size = Vector3(1.0, 1.0, 1.0)
	var mat: StandardMaterial3D = StandardMaterial3D.new()
	mat.albedo_color = Color(0.42, 0.36, 0.3)
	mat.roughness = 0.85
	mat.metallic_specular = 0.15
	chunk.material = mat
	return chunk


func _make_dust() -> GPUParticles3D:
	var p: GPUParticles3D = GPUParticles3D.new()
	var pm: ParticleProcessMaterial = ParticleProcessMaterial.new()
	pm.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_SPHERE
	pm.emission_sphere_radius = 1.2
	pm.direction = Vector3.UP
	pm.spread = 85.0
	pm.initial_velocity_min = 2.0
	pm.initial_velocity_max = 7.5
	pm.damping_min = 2.0
	pm.damping_max = 4.0
	pm.gravity = Vector3(0.0, 0.8, 0.0)
	pm.scale_min = 1.0
	pm.scale_max = 3.2
	pm.angle_max = 360.0
	var fade: Gradient = Gradient.new()
	fade.set_color(0, Color(1.0, 1.0, 1.0, 0.0))
	fade.add_point(0.12, Color(1.0, 1.0, 1.0, 0.85))
	fade.add_point(0.55, Color(1.0, 1.0, 1.0, 0.45))
	fade.set_color(1, Color(1.0, 1.0, 1.0, 0.0))
	var ramp: GradientTexture1D = GradientTexture1D.new()
	ramp.gradient = fade
	pm.color_ramp = ramp
	p.process_material = pm
	p.draw_pass_1 = _dust_mesh
	p.amount = 28
	p.lifetime = DUST_LIFETIME_S
	p.one_shot = true
	p.explosiveness = 0.92
	p.emitting = false
	p.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	p.visibility_aabb = AABB(Vector3(-14.0, -4.0, -14.0), Vector3(28.0, 20.0, 28.0))
	if "use_fixed_seed" in p:
		p.set("use_fixed_seed", true)
	return p


func _make_debris() -> GPUParticles3D:
	var p: GPUParticles3D = GPUParticles3D.new()
	var pm: ParticleProcessMaterial = ParticleProcessMaterial.new()
	pm.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_BOX
	pm.emission_box_extents = Vector3(1.4, 0.6, 1.4)
	pm.direction = Vector3.UP
	pm.spread = 65.0
	pm.initial_velocity_min = 3.0
	pm.initial_velocity_max = 9.0
	pm.gravity = Vector3(0.0, -18.0, 0.0)
	pm.scale_min = 0.06
	pm.scale_max = 0.22
	pm.angular_velocity_min = -360.0
	pm.angular_velocity_max = 360.0
	pm.angle_max = 360.0
	p.process_material = pm
	p.draw_pass_1 = _debris_mesh
	p.amount = 40
	p.lifetime = DEBRIS_LIFETIME_S
	p.one_shot = true
	p.explosiveness = 1.0
	p.emitting = false
	p.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	p.visibility_aabb = AABB(Vector3(-16.0, -2.0, -16.0), Vector3(32.0, 16.0, 32.0))
	if "use_fixed_seed" in p:
		p.set("use_fixed_seed", true)
	return p


## Plays the pooled burst for one transition. `origin` is the breach/roof-hole point in world space.
func play_collapse(base: Vector3, origin: Vector3, fx_seed: int, target: String, kind: String, scale_hint: float = 1.0) -> void:
	prewarm()
	if target == "under_construction" or kind == "repair":
		return
	var dust: GPUParticles3D = _dust[_next_dust % _dust.size()]
	_next_dust += 1
	dust.global_position = origin
	if "seed" in dust:
		dust.set("seed", fx_seed)
	dust.amount = 28 if target == "damaged" else (18 if target == "intact" else 44)
	dust.lifetime = 0.9 if target == "damaged" else (0.7 if target == "intact" else DUST_LIFETIME_S)
	dust.scale = Vector3.ONE * clampf(scale_hint, 0.7, 2.2)
	dust.restart()
	dust.emitting = true
	if target != "destroyed":
		return
	var debris: GPUParticles3D = _debris[_next_debris % _debris.size()]
	_next_debris += 1
	debris.global_position = origin + Vector3(0.0, 0.4, 0.0)
	if "seed" in debris:
		debris.set("seed", fx_seed ^ 0x5f3759df)
	debris.amount = 40
	debris.scale = Vector3.ONE * clampf(scale_hint, 0.7, 2.2)
	debris.restart()
	debris.emitting = true
	if is_inside_tree():
		var vfx_mgr: Node = get_tree().root.find_child("VfxManager", true, false)
		if vfx_mgr != null and vfx_mgr.has_method("shake_at"):
			vfx_mgr.call("shake_at", base + Vector3.UP * 1.5, 0.55 * clampf(scale_hint, 0.8, 2.0), 90.0)
