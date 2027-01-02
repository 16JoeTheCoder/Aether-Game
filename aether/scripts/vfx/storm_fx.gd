class_name StormFx
extends RefCounted

## Tempest's lightning and thunder, in one place. Pictures only: nothing here deals damage or plays sound.
## Every call is safe without a parent, on a headless machine and on a dedicated server.

const MAX_LIVE_BOLTS: int = 40
const MAX_LIVE_SCORCHES: int = 18
## Ribbon half-width in metres for `width` 1: a 5 cm core with a soft halo either side.
const BOLT_HALF_WIDTH_M: float = 0.22

static var _rng_state: RandomNumberGenerator
static var _blocked: int = -1
static var _warm_mode: bool = false
static var _live_bolts: Array[MeshInstance3D] = []
static var _live_scorches: Array[MeshInstance3D] = []
static var _bolt_mat: ShaderMaterial
static var _scorch_mat: ShaderMaterial
static var _billow_mat: ShaderMaterial
static var _wake_mat: ShaderMaterial
static var _sky_mat: ShaderMaterial
static var _glow_tex: Texture2D
static var _puff_tex: ImageTexture
static var _spark_quad: QuadMesh
static var _puff_quad: QuadMesh
static var _billow_quad: QuadMesh
static var _sky_plane: PlaneMesh
static var _spark_ramp: GradientTexture1D
static var _smoke_ramp: GradientTexture1D


## White-hot forked bolt with a blue halo (or gold/white-hot when `gold > 0`) and a short afterimage.
static func bolt(parent: Node, from: Vector3, to: Vector3, width: float = 1.0, seconds: float = 0.28, forks: int = 3, gold: float = 0.0) -> void:
	if not _can_draw(parent) or not from.is_finite() or not to.is_finite():
		return
	if width <= 0.0 or seconds <= 0.0 or from.distance_squared_to(to) < 0.0004:
		return
	_make_bolt(parent, from, to, clampf(width, 0.2, 6.0), _life(seconds), clampi(forks, 0, 9), 1.0, _rng(), 1.0, 1.0, gold)


## Where a bolt or the hammer lands: flash, embers, smoke and a small scorch.
static func impact(parent: Node, at: Vector3, power: float = 1.0, gold: float = 0.0) -> void:
	if not _can_draw(parent) or not at.is_finite() or power <= 0.0:
		return
	var pw: float = clampf(power, 0.15, 4.0)
	_impact_impl(parent, at, pw, _life(0.14 + 0.03 * pw), gold)


static func _impact_impl(parent: Node, at: Vector3, power: float, light_seconds: float, gold: float = 0.0) -> void:
	var pw: float = clampf(power, 0.15, 4.0)
	var flash_col: Color = Color(0.74, 0.85, 1.0).lerp(Color(1.0, 0.84, 0.42), clampf(gold, 0.0, 1.0))
	_light_flash(parent, at + Vector3.UP * 0.7, flash_col, 1.5 * pw, 5.0 + 2.5 * pw, light_seconds, false)
	_add_particles(parent, _spark_burst(pw), at + Vector3.UP * 0.12, _particle_life(0.85))
	_add_particles(parent, _smoke_burst(pw), at + Vector3.UP * 0.22, _particle_life(1.6 + 0.25 * pw))
	scorch(parent, at, minf(1.3, 0.5 + 0.42 * sqrt(pw)), 3.2 + 0.8 * pw)


## A strike out of the clouds onto `at`.
static func sky_strike(parent: Node, at: Vector3, power: float = 1.0, gold: float = 0.0) -> void:
	if not _can_draw(parent) or not at.is_finite() or power <= 0.0:
		return
	var rng: RandomNumberGenerator = _rng()
	var pw: float = clampf(power, 0.2, 4.0)
	var away: Vector3 = _away_from_camera(parent)
	var lean: float = 70.0 * tan(deg_to_rad(12.5))
	if pw >= 2.0:
		_sky_strike_big(parent, at, pw, rng, away, lean, gold)
		return
	var width: float = 3.0 * clampf(pw, 0.5, 1.2)
	var top: Vector3 = at + Vector3.UP * 70.0 + away * lean + Vector3(rng.randf_range(-5.0, 5.0), rng.randf_range(-4.0, 4.0), rng.randf_range(-5.0, 5.0))
	_make_bolt(parent, top, at, width, _life(0.44), 7, 0.9, rng, 1.15, 1.6, gold)
	# thinner return stroke off to one side, landing beside the main channel
	var angle: float = rng.randf() * TAU
	var top2: Vector3 = at + Vector3.UP * 58.0 + away * (lean * 0.8) + _flat(angle) * rng.randf_range(5.0, 11.0)
	var side_angle: float = angle + rng.randf_range(0.5, 1.2)
	var ground2: Vector3 = at + _flat(side_angle) * rng.randf_range(0.8, 2.4 * sqrt(pw))
	_make_bolt(parent, top2, ground2, width * 0.55, _life(0.36), 4, 0.65, rng, 1.0, 1.3, gold)
	impact(parent, at, 1.2 * pw, gold)
	scorch(parent, at, 2.0 + 1.2 * sqrt(pw), 7.5)
	var col: Color = Color(0.74, 0.84, 1.0).lerp(Color(1.0, 0.82, 0.36), clampf(gold, 0.0, 1.0))
	_light_flash(parent, at + Vector3.UP * 3.0, col, 2.2 * pw, 20.0 + 8.0 * pw, _life(0.22), true)


## The ultimate's answer: a huge trunk that re-strikes three times along slightly different paths,
## with secondary strikes all around, all leaning away from the camera so the bolt stays in frame.
static func _sky_strike_big(parent: Node, at: Vector3, pw: float, rng: RandomNumberGenerator, away: Vector3, lean: float, gold: float = 0.0) -> void:
	var rig: Node3D = _holder(parent, at, "SkyStrike")
	var width: float = 3.0 * clampf(pw, 1.2, 2.0)
	# one impact and a hard ground flash in the first 0.1 s, then only dim light near the hero
	_impact_impl(rig, at, 0.9 * pw, _life(0.10), gold)
	scorch(parent, at, 2.0 + 1.2 * sqrt(pw), 7.5)
	var col: Color = Color(0.74, 0.84, 1.0).lerp(Color(1.0, 0.82, 0.36), clampf(gold, 0.0, 1.0))
	_ground_flash(rig, at + Vector3.UP * 2.5, col, 6.5 * pw, 28.0 + 8.0 * pw, _life(0.20))
	# three trunk strikes on slightly different paths over ~0.45 s
	var main_times: Array[float] = [0.0, 0.115, 0.225]
	var main_gains: Array[float] = [1.25, 0.95, 0.85]
	var main_widths: Array[float] = [width, width * 0.90, width * 0.84]
	var main_forks: Array[int] = [7, 6, 6]
	for i: int in 3:
		var top: Vector3 = at + Vector3.UP * (68.0 + rng.randf_range(-2.0, 2.5)) + away * lean
		top += _flat(rng.randf() * TAU) * rng.randf_range(2.0, 5.0)
		var end_at: Vector3 = at + _flat(rng.randf() * TAU) * rng.randf_range(0.0, 0.5)
		var life_s: float = 0.30
		_schedule_bolt(rig, main_times[i], top, end_at, main_widths[i], life_s, main_forks[i], main_gains[i], 1.5, 2.2, rng, gold)
	# 4 secondary strikes 6-14 m around the point, staggered through the same window
	var start_ang: float = rng.randf() * TAU
	for s: int in 4:
		var sa: float = start_ang + float(s) * TAU / 4.0 + rng.randf_range(-0.25, 0.25)
		var dist: float = rng.randf_range(6.0, 14.0)
		var spot: Vector3 = at + _flat(sa) * dist
		var st: float = 0.05 + float(s) * 0.055 + rng.randf_range(0.0, 0.015)
		var stop: Vector3 = spot + Vector3.UP * rng.randf_range(54.0, 66.0) + away * (lean * rng.randf_range(0.78, 0.98))
		stop += _flat(rng.randf() * TAU) * rng.randf_range(2.0, 4.5)
		_schedule_bolt(rig, st, stop, spot, width * rng.randf_range(0.30, 0.42), 0.25, 4, 0.85, 1.1, 1.7, rng, gold)
		_schedule_hit(rig, st, spot, 0.45 * pw)
	var free_tw: Tween = rig.create_tween()
	free_tw.tween_interval(1.2)
	free_tw.tween_callback(rig.queue_free)


static func _schedule_bolt(rig: Node3D, delay: float, from: Vector3, to: Vector3, width: float, seconds: float, forks: int, gain: float, fork_boost: float, halo_scale: float, rng: RandomNumberGenerator, gold: float = 0.0) -> void:
	var tw: Tween = rig.create_tween()
	if delay > 0.0:
		tw.tween_interval(delay)
	tw.tween_callback(_make_bolt.bind(rig, from, to, width, seconds, forks, gain, rng, fork_boost, halo_scale, gold))


static func _schedule_hit(rig: Node3D, delay: float, at: Vector3, power: float) -> void:
	var tw: Tween = rig.create_tween()
	if delay > 0.0:
		tw.tween_interval(delay)
	tw.tween_callback(_secondary_hit.bind(rig, at, power))


static func _secondary_hit(parent: Node, at: Vector3, power: float) -> void:
	var pw: float = clampf(power, 0.2, 2.0)
	_light_flash(parent, at + Vector3.UP * 0.7, Color(0.74, 0.85, 1.0), 1.2 * pw, 5.5 + 2.0 * pw, _life(0.12), false)
	_add_particles(parent, _spark_burst(0.7 * pw), at + Vector3.UP * 0.12, _particle_life(0.8))
	scorch(parent, at, 0.7 + 0.25 * sqrt(pw), 2.8)


static func _away_from_camera(parent: Node) -> Vector3:
	if is_instance_valid(parent) and parent.is_inside_tree():
		var cam: Camera3D = parent.get_viewport().get_camera_3d()
		if cam != null:
			var fwd: Vector3 = -cam.global_transform.basis.z
			fwd.y = 0.0
			if fwd.length_squared() > 0.0001:
				return fwd.normalized()
	return Vector3.FORWARD


static func _flat(angle: float) -> Vector3:
	return Vector3(cos(angle), 0.0, sin(angle))


## The wall of thunder that runs outward along the ground.
static func thunder_wave(parent: Node, at: Vector3, radius: float, seconds: float = 0.8) -> void:
	if not _can_draw(parent) or not at.is_finite() or radius <= 0.15 or seconds <= 0.0:
		return
	var secs: float = _life(seconds)
	var r: float = clampf(radius, 0.5, 70.0)
	var rng: RandomNumberGenerator = _rng()
	var variant: float = rng.randf() * 10.0
	var rig: Node3D = _holder(parent, at, "StormWave")
	# low rolling pressure front: one MultiMesh of camera-facing stretched dust smears that ride the front
	var count: int = 8 if _warm_mode else clampi(int(round(r * 12.0 * _density())), 72, 240)
	var space: PhysicsDirectSpaceState3D = null
	if rig.is_inside_tree():
		var world: World3D = rig.get_world_3d()
		if world != null:
			space = world.direct_space_state
	var mm: MultiMesh = MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.use_custom_data = true
	mm.mesh = _billow_quad_mesh()
	mm.instance_count = count
	for i: int in count:
		var ang01: float = fposmod(float(i) * 0.61803398875 + rng.randf_range(-0.035, 0.035), 1.0)
		var rf: float = 1.0 - 0.15 * pow(rng.randf(), 1.8)
		var phase: float = rng.randf()
		var size01: float = rng.randf()
		var lift: float = 0.02
		if space != null and not _warm_mode:
			var ang: float = ang01 * TAU
			var dist: float = r * rf
			var gx: float = at.x + cos(ang) * dist
			var gz: float = at.z + sin(ang) * dist
			var h1: float = _ground_at(space, gx, gz, at.y, 4.0)
			var h2: float = _ground_at(space, at.x + cos(ang) * dist * 0.55, at.z + sin(ang) * dist * 0.55, at.y, 4.0)
			lift = clampf(maxf(h1, h2) - at.y + 0.02, -1.5, 6.0)
		mm.set_instance_transform(i, Transform3D(Basis.IDENTITY, Vector3(0.0, lift, 0.0)))
		mm.set_instance_custom_data(i, Color(ang01, rf, phase, size01))
	var mmi: MultiMeshInstance3D = MultiMeshInstance3D.new()
	mmi.name = "Billows"
	mmi.multimesh = mm
	mmi.material_override = _billow_material()
	mmi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	mmi.gi_mode = GeometryInstance3D.GI_MODE_DISABLED
	mmi.set_instance_shader_parameter("radius", r)
	mmi.set_instance_shader_parameter("seed", variant)
	mmi.set_instance_shader_parameter("wave_t", 0.0)
	mmi.set_instance_shader_parameter("env", 0.0)
	mmi.custom_aabb = AABB(Vector3(-(r + 8.0), -2.0, -(r + 8.0)), Vector3((r + 8.0) * 2.0, 10.0, (r + 8.0) * 2.0))
	rig.add_child(mmi)
	# faint darkened, streaked wake pressed into the ground behind the front (conformed to the terrain)
	var wake: MeshInstance3D = MeshInstance3D.new()
	wake.name = "Wake"
	wake.material_override = _wake_material()
	wake.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	wake.gi_mode = GeometryInstance3D.GI_MODE_DISABLED
	wake.top_level = true
	rig.add_child(wake)
	wake.transform = Transform3D.IDENTITY
	wake.mesh = _build_wake_mesh(wake, at, r)
	wake.set_instance_shader_parameter("radius", r)
	wake.set_instance_shader_parameter("seed", variant)
	wake.set_instance_shader_parameter("wave_t", 0.0)
	wake.set_instance_shader_parameter("env", 0.0)
	# low light riding the front so the arcs seem to light the ground from inside the dust
	var front_light: OmniLight3D = OmniLight3D.new()
	front_light.name = "FrontLight"
	front_light.light_color = Color(0.55, 0.68, 1.0)
	front_light.light_energy = 0.0
	front_light.omni_range = clampf(4.0 + r * 0.22, 5.0, 11.0)
	front_light.omni_attenuation = 1.5
	front_light.light_specular = 0.15
	front_light.shadow_enabled = false
	rig.add_child(front_light)
	front_light.position = Vector3(0.8, 0.7, 0.0)
	rig.set_meta("t", 0.0)
	# thin arcs running along the front, only while the cold light is alive
	if not _warm_mode and secs > 0.08:
		var tick_rate: float = 15.0
		var ticks: int = maxi(2, int(round(secs * tick_rate)))
		var arc_tw: Tween = rig.create_tween()
		arc_tw.set_loops(ticks)
		arc_tw.tween_callback(_wave_arcs.bind(rig, at, r))
		arc_tw.tween_interval(1.0 / tick_rate)
	# everything moves from one tween: dust front, wake, cold front light
	var tw: Tween = rig.create_tween()
	var step: Callable = func(v: float) -> void:
		var env: float = clampf(v / 0.04, 0.0, 1.0) * (1.0 - smoothstep(0.56, 1.0, v))
		var light_env: float = clampf(v / 0.04, 0.0, 1.0) * (1.0 - smoothstep(0.28, 0.40, v))
		var front: float = 0.8 + (r - 0.8) * (1.0 - pow(1.0 - v, 3.0))
		if is_instance_valid(mmi):
			mmi.set_instance_shader_parameter("wave_t", v)
			mmi.set_instance_shader_parameter("env", env)
		if is_instance_valid(wake):
			wake.set_instance_shader_parameter("wave_t", v)
			wake.set_instance_shader_parameter("env", env)
		if is_instance_valid(front_light):
			var a: float = variant * 1.9 + v * 2.4
			front_light.position = Vector3(cos(a) * front * 0.84, 0.7, sin(a) * front * 0.84)
			front_light.light_energy = (1.2 + 1.1 * pow(maxf(0.0, sin(v * 120.0 + variant)), 3.0)) * light_env
		if is_instance_valid(rig):
			rig.set_meta("t", v)
	tw.tween_method(step, 0.0, 1.0, secs)
	var done: Callable = func() -> void:
		if is_instance_valid(rig):
			rig.queue_free()
	tw.tween_callback(done)


## Cracked, glowing ground that cools down and fades.
static func scorch(parent: Node, at: Vector3, radius: float, seconds: float = 6.0) -> void:
	if not _can_draw(parent) or not at.is_finite() or radius <= 0.02 or seconds <= 0.0:
		return
	# Struck on a giant's back or in the air: the mark belongs on the ground below, or nowhere.
	if parent.is_inside_tree():
		var down: PhysicsRayQueryParameters3D = PhysicsRayQueryParameters3D.create(at + Vector3.UP * 1.5, at + Vector3.DOWN * 7.0, 1)
		var below: Dictionary = parent.get_viewport().find_world_3d().direct_space_state.intersect_ray(down)
		if not below.is_empty():
			at = below["position"]
		elif not _warm_mode:
			return
	var secs: float = _life(seconds)
	var r: float = clampf(radius, 0.2, 18.0)
	_prune_live(_live_scorches)
	var cap: int = clampi(Quality.vfx_budget() / 2, 8, MAX_LIVE_SCORCHES)
	while _live_scorches.size() >= cap:
		var old: MeshInstance3D = _live_scorches.pop_front()
		if is_instance_valid(old):
			old.queue_free()
	var mi: MeshInstance3D = MeshInstance3D.new()
	mi.name = "StormScorch"
	mi.material_override = _scorch_material()
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	mi.gi_mode = GeometryInstance3D.GI_MODE_DISABLED
	mi.top_level = true
	parent.add_child(mi)
	mi.transform = Transform3D.IDENTITY
	mi.mesh = _build_scorch_mesh(mi, at, r)
	mi.set_instance_shader_parameter("variant", _rng().randf() * 10.0)
	mi.set_instance_shader_parameter("life", secs)
	mi.set_instance_shader_parameter("age", 0.0)
	mi.set_instance_shader_parameter("detail", clampf(r / 2.4, 1.0, 2.6))
	_live_scorches.append(mi)
	var tw: Tween = mi.create_tween()
	var cool: Callable = func(v: float) -> void:
		if is_instance_valid(mi):
			mi.set_instance_shader_parameter("age", v)
	tw.tween_method(cool, 0.0, secs, secs)
	var done: Callable = func() -> void:
		if is_instance_valid(mi):
			mi.queue_free()
	tw.tween_callback(done)


## The clouds light up over `at` and the day goes dark ONLY for local cameras within `local_radius_m` (never a global co-op dim).
static func storm_sky(parent: Node, at: Vector3, seconds: float, strength: float = 1.0, local_radius_m: float = -1.0, gold: float = 0.0) -> void:
	if not _can_draw(parent) or not at.is_finite() or seconds <= 0.0 or strength <= 0.0:
		return
	var secs: float = _life(maxf(seconds, 0.05))
	var pw: float = clampf(strength, 0.25, 2.5)
	var radius: float = local_radius_m if local_radius_m > 0.0 else GritConfig.tempest_num("tempest_storm_sky_radius_m", 35.0)
	var rig: Node3D = _holder(parent, at, "StormSky")
	var cloud: MeshInstance3D = MeshInstance3D.new()
	cloud.name = "CloudDisc"
	cloud.mesh = _sky_plane_mesh()
	cloud.material_override = _sky_material()
	cloud.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	cloud.gi_mode = GeometryInstance3D.GI_MODE_DISABLED
	rig.add_child(cloud)
	var span: float = 120.0 + 40.0 * minf(pw, 1.6)
	cloud.position = Vector3(0.0, 52.0, 0.0)
	cloud.scale = Vector3(span * 0.5, 1.0, span * 0.5)
	cloud.set_instance_shader_parameter("power", pw)
	cloud.set_instance_shader_parameter("variant", _rng().randf() * 10.0)
	cloud.set_instance_shader_parameter("t", 0.0)
	# Localized subtle darkening under the HUD — gated strictly by distance from local camera to `at`.
	var layer: CanvasLayer = CanvasLayer.new()
	layer.name = "StormDark"
	layer.layer = 1
	rig.add_child(layer)
	var rect: ColorRect = ColorRect.new()
	rect.mouse_filter = Control.MOUSE_FILTER_IGNORE
	rect.color = Color(0.01, 0.012, 0.02, 0.0)
	layer.add_child(rect)
	rect.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	# soft light from inside the cloud
	var light: OmniLight3D = OmniLight3D.new()
	light.light_color = Color(0.68, 0.78, 1.0).lerp(Color(1.0, 0.84, 0.42), clampf(gold, 0.0, 1.0))
	light.light_energy = 0.0
	light.omni_range = 80.0 + 20.0 * minf(pw, 1.5)
	light.omni_attenuation = 1.1
	light.shadow_enabled = false
	rig.add_child(light)
	light.position = Vector3(0.0, 16.0, 0.0)
	var dark_alpha: float = 0.085 * clampf(pw, 0.3, 1.5)
	var tint_col: Color = Color(0.01, 0.012, 0.02, 1.0).lerp(Color(0.04, 0.025, 0.008, 1.0), clampf(gold, 0.0, 1.0))
	var tw: Tween = rig.create_tween()
	var step: Callable = func(v: float) -> void:
		if is_instance_valid(cloud):
			cloud.set_instance_shader_parameter("t", v)
		if is_instance_valid(rect):
			var cam_k: float = 0.0
			if is_instance_valid(rig) and rig.is_inside_tree():
				var cam: Camera3D = rig.get_viewport().get_camera_3d()
				if cam != null:
					var dist: float = cam.global_position.distance_to(at)
					cam_k = 1.0 - smoothstep(radius * 0.45, radius, dist)
			var fade_in: float = clampf(v / 0.1, 0.0, 1.0)
			var fade_out: float = clampf((1.0 - v) / 0.35, 0.0, 1.0)
			rect.color = Color(tint_col.r, tint_col.g, tint_col.b, dark_alpha * fade_in * fade_out * cam_k)
		if is_instance_valid(light):
			light.light_energy = _sky_flash(v) * 1.8 * pw
	tw.tween_method(step, 0.0, 1.0, secs)
	var done: Callable = func() -> void:
		if is_instance_valid(rig):
			rig.queue_free()
	tw.tween_callback(done)


## Q "Storm Lance": colossal frontal lightning beam/cone from axe to target end point.
## In Odinforce (`empowered = true`), scales dramatically larger and shifts to blinding gold/white-hot.
static func storm_lance(parent: Node, from: Vector3, to: Vector3, empowered: bool = false, branch_targets: Array = []) -> void:
	if not _can_draw(parent) or not from.is_finite() or not to.is_finite():
		return
	var span: float = from.distance_to(to)
	if span < 0.25:
		return
	var rng: RandomNumberGenerator = _rng()
	var vfx_mult: float = GritConfig.tempest_num("tempest_odinforce_qe_vfx_mult", 1.6) if empowered else 1.0
	var gold: float = 1.0 if empowered else 0.0
	var dir: Vector3 = (to - from) / span
	var ref: Vector3 = Vector3.UP if absf(dir.y) < 0.92 else Vector3.RIGHT
	var side: Vector3 = dir.cross(ref).normalized()
	var up: Vector3 = side.cross(dir).normalized()
	var rig: Node3D = _holder(parent, from, "StormLance")
	# Primary blinding trunk + two braided outer arcs that scream forward.
	var core_w: float = clampf(2.2 * vfx_mult, 1.2, 5.2)
	_make_bolt(rig, from, to, core_w, _life(0.46 if empowered else 0.36), 8 if empowered else 6, 1.35 if empowered else 1.15, rng, 1.45 * vfx_mult, 2.2 if empowered else 1.6, gold)
	var braid_count: int = 3 if empowered else 2
	for b: int in braid_count:
		var ang: float = float(b) * TAU / float(braid_count) + rng.randf_range(-0.3, 0.3)
		var spread: float = (0.85 if empowered else 0.55) * vfx_mult
		var b_start: Vector3 = from + (side * cos(ang) + up * sin(ang)) * (0.28 * vfx_mult)
		var b_end: Vector3 = to + (side * cos(ang + 1.2) + up * sin(ang + 1.2)) * spread
		_schedule_bolt(rig, 0.025 * float(b), b_start, b_end, core_w * 0.48, _life(0.32 if empowered else 0.26), 5, 1.05, 1.2, 1.6, rng, gold)
	# Second restrike pulse for extra weight.
	if not _warm_mode:
		_schedule_bolt(rig, 0.09, from, to, core_w * 0.85, _life(0.28), 6, 1.1, 1.3, 1.8, rng, gold)
	# Branching arcs jumping off the lance into nearby targets.
	for bt: Variant in branch_targets:
		if bt is Vector3:
			var pt: Vector3 = bt as Vector3
			var closest: Vector3 = Geometry3D.get_closest_point_to_segment(pt, from, to)
			_make_bolt(rig, closest, pt, clampf(1.35 * vfx_mult, 0.8, 3.2), _life(0.32), 4, 1.1, rng, 1.1, 1.5, gold)
			impact(parent, pt, 1.0 * vfx_mult, gold)
	# Muzzle flash + ground scorch ribbon along the lance path.
	var flash_col: Color = Color(0.74, 0.88, 1.0).lerp(Color(1.0, 0.82, 0.34), gold)
	_light_flash(rig, from + dir * 2.5, flash_col, 3.8 * vfx_mult, 18.0 * vfx_mult, _life(0.24), true)
	impact(parent, to, 1.5 * vfx_mult, gold)
	if not _warm_mode:
		var scorch_steps: int = 4 if empowered else 3
		for s: int in scorch_steps:
			var f: float = (float(s) + 0.6) / float(scorch_steps)
			scorch(parent, from + dir * (span * f), (1.4 + 0.6 * f) * vfx_mult, 5.5)
	var free_tw: Tween = rig.create_tween()
	free_tw.tween_interval(0.9)
	free_tw.tween_callback(rig.queue_free)


## E "Stormfall": axe-down ground eruption — radial thunder crater + 3 forward ground-lightning fissures/waves.
## In Odinforce (`empowered = true`), erupts massively in gold/white-hot lightning with extra sky strikes.
static func stormfall(parent: Node, at: Vector3, forward: Vector3, radius: float, wave_len: float, empowered: bool = false) -> void:
	if not _can_draw(parent) or not at.is_finite():
		return
	var rng: RandomNumberGenerator = _rng()
	var vfx_mult: float = GritConfig.tempest_num("tempest_odinforce_qe_vfx_mult", 1.6) if empowered else 1.0
	var gold: float = 1.0 if empowered else 0.0
	var fwd: Vector3 = Vector3(forward.x, 0.0, forward.z)
	fwd = fwd.normalized() if fwd.length_squared() > 0.001 else Vector3.FORWARD
	var rig: Node3D = _holder(parent, at, "Stormfall")
	sky_strike(parent, at, 2.1 if empowered else 1.35, gold)
	thunder_wave(parent, at, radius * (1.25 if empowered else 1.0), 0.55 if empowered else 0.45)
	scorch(parent, at, clampf(radius * 0.48 * (1.2 if empowered else 1.0), 2.5, 9.0), 7.5)
	# 3 forward ground-lightning waves fanning out at -24, 0, +24 degrees.
	var angles: Array[float] = [-0.42, 0.0, 0.42]
	var steps: int = 1 if _warm_mode else (4 if empowered else 3)
	for ang: float in angles:
		var wdir: Vector3 = fwd.rotated(Vector3.UP, ang)
		for st: int in steps:
			var t0: float = float(st) / float(steps)
			var t1: float = float(st + 1) / float(steps)
			var p0: Vector3 = at + wdir * (1.2 + (wave_len - 1.2) * t0) + Vector3.UP * 0.45
			var p1: Vector3 = at + wdir * (1.2 + (wave_len - 1.2) * t1) + Vector3.UP * 0.35
			var delay: float = 0.0 if _warm_mode else (0.045 * float(st))
			var bw: float = clampf((1.85 if is_zero_approx(ang) else 1.45) * vfx_mult, 1.0, 4.2)
			_schedule_bolt(rig, delay, p0, p1, bw, _life(0.38 if empowered else 0.30), 5 if empowered else 4, 1.25 if empowered else 1.0, 1.25, 1.75 if empowered else 1.35, rng, gold)
			# Upward erupting ground spire at each wave step.
			var spire_top: Vector3 = p1 + Vector3.UP * (rng.randf_range(3.5, 6.5) * vfx_mult)
			_schedule_bolt(rig, delay + 0.015, p1, spire_top, bw * 0.55, _life(0.24), 3, 0.95, 1.0, 1.4, rng, gold)
			if not _warm_mode and (st == steps - 1 or (empowered and st == 1)):
				var sc_tw: Tween = rig.create_tween()
				sc_tw.tween_interval(delay)
				sc_tw.tween_callback(scorch.bind(parent, p1, 1.8 * vfx_mult, 6.0))
	var free_tw: Tween = rig.create_tween()
	free_tw.tween_interval(1.1)
	free_tw.tween_callback(rig.queue_free)


## Subtle crackling edge aura on Tempest's axe/forearms during LMB/Q/E/throw hits (quality-aware, pooled, zero screen spam).
static func attack_aura(on: Node3D, seconds: float = 0.28, empowered: bool = false) -> Node3D:
	if on == null or not is_instance_valid(on) or not on.is_inside_tree() or not _world_ok():
		return null
	if Quality.vfx_budget() < 16:
		return null
	return crackle(on, 0.55 if empowered else 0.42, seconds, 0.85 if empowered else 0.45, 1.0 if empowered else 0.0)


## Arcs that crawl over a moving node for `seconds` (raised weapon, body in Odinforce). Returns the node to free early.
static func crackle(on: Node3D, radius: float, seconds: float, strength: float = 1.0, gold: float = 0.0) -> Node3D:
	if on == null or not is_instance_valid(on) or not on.is_inside_tree() or not _world_ok():
		return null
	if radius <= 0.0 or seconds <= 0.0 or strength <= 0.0:
		return null
	var secs: float = _life(seconds)
	var holder: Node3D = Node3D.new()
	holder.name = "StormCrackle"
	on.add_child(holder)
	holder.position = Vector3.ZERO
	var r: float = clampf(radius, 0.15, 12.0)
	var st: float = clampf(strength, 0.1, 4.0)
	_tick_crackle(holder, on, r, st, gold)
	if not _warm_mode and secs > 0.08:
		var interval: float = 1.0 / 13.0
		var ticks: int = maxi(1, int(round(secs / interval)) - 1)
		var tw: Tween = holder.create_tween()
		tw.set_loops(ticks)
		tw.tween_interval(interval)
		tw.tween_callback(_tick_crackle.bind(holder, on, r, st, gold))
	var free_tw: Tween = holder.create_tween()
	free_tw.tween_interval(secs)
	free_tw.tween_callback(holder.queue_free)
	return holder


## Draws one of everything (including Storm Lance, Stormfall, and gold Odinforce shaders), for the warm-up.
static func warm(parent: Node3D) -> void:
	if parent == null or not is_instance_valid(parent) or not parent.is_inside_tree() or not _world_ok():
		return
	_warm_mode = true
	var at: Vector3 = parent.global_position
	bolt(parent, at, at + Vector3.UP * 2.0, 0.7, 0.05, 1, 0.0)
	bolt(parent, at, at + Vector3.UP * 2.0, 1.2, 0.05, 2, 1.0)
	impact(parent, at, 0.15, 0.0)
	var side: Vector3 = at + Vector3.RIGHT * 2.5
	sky_strike(parent, side, 0.2, 0.0)
	thunder_wave(parent, side, 1.5, 0.05)
	scorch(parent, side, 0.5, 0.05)
	storm_sky(parent, side, 0.05, 0.2, 35.0, 0.0)
	crackle(parent, 0.5, 0.05, 0.2, 0.0)
	storm_lance(parent, at, at + Vector3.FORWARD * 4.0, false)
	storm_lance(parent, at, at + Vector3.FORWARD * 4.0, true)
	stormfall(parent, side, Vector3.FORWARD, 2.0, 4.0, false)
	stormfall(parent, side, Vector3.FORWARD, 2.0, 4.0, true)
	attack_aura(parent, 0.05, true)
	_warm_mode = false


# --- Internals -----------------------------------------------------------------------------------

static func _world_ok() -> bool:
	if _blocked < 0:
		_blocked = 1 if (DisplayServer.get_name() == "headless" or NetManager.is_dedicated()) else 0
	return _blocked == 0


static func _can_draw(parent: Node) -> bool:
	return is_instance_valid(parent) and parent.is_inside_tree() and _world_ok()


static func _life(seconds: float) -> float:
	return minf(seconds, 0.06) if _warm_mode else maxf(seconds, 0.01)


static func _particle_life(seconds: float) -> float:
	return 0.05 if _warm_mode else seconds


static func _density() -> float:
	return clampf(float(Quality.vfx_budget()) / 48.0, 0.5, 1.0)


static func _rng() -> RandomNumberGenerator:
	if _rng_state == null:
		_rng_state = RandomNumberGenerator.new()
		_rng_state.seed = (Time.get_ticks_usec() ^ 0x9E3779B9) | 1
	return _rng_state


static func _hash2(x: float, y: float) -> float:
	var v: float = sin(x * 127.1 + y * 311.7) * 43758.5453
	return v - floor(v)


static func _value_noise(x: float, y: float) -> float:
	var ix: float = floor(x)
	var iy: float = floor(y)
	var fx: float = x - ix
	var fy: float = y - iy
	fx = fx * fx * (3.0 - 2.0 * fx)
	fy = fy * fy * (3.0 - 2.0 * fy)
	var a: float = _hash2(ix, iy)
	var b: float = _hash2(ix + 1.0, iy)
	var c: float = _hash2(ix, iy + 1.0)
	var d: float = _hash2(ix + 1.0, iy + 1.0)
	return lerpf(lerpf(a, b, fx), lerpf(c, d, fx), fy)


static func _prune_live(list: Array[MeshInstance3D]) -> void:
	var i: int = list.size() - 1
	while i >= 0:
		if not is_instance_valid(list[i]) or list[i].is_queued_for_deletion():
			list.remove_at(i)
		i -= 1


static func _ground_at(space: PhysicsDirectSpaceState3D, x: float, z: float, ref_y: float, reach: float) -> float:
	var query: PhysicsRayQueryParameters3D = PhysicsRayQueryParameters3D.create(Vector3(x, ref_y + reach, z), Vector3(x, ref_y - reach, z), 1)
	var hit: Dictionary = space.intersect_ray(query)
	if hit.is_empty():
		return ref_y
	return (hit["position"] as Vector3).y


static func _holder(parent: Node, at: Vector3, node_name: String) -> Node3D:
	var n: Node3D = Node3D.new()
	n.name = node_name
	parent.add_child(n)
	if at.is_finite():
		n.global_position = at
	return n


# --- Bolt ----------------------------------------------------------------------------------------

static func _make_bolt(parent: Node, from: Vector3, to: Vector3, width: float, seconds: float, forks: int, gain: float, rng: RandomNumberGenerator, fork_boost: float = 1.0, halo_scale: float = 1.0, gold: float = 0.0) -> void:
	var cap: int = clampi(Quality.vfx_budget(), 16, MAX_LIVE_BOLTS)
	_prune_live(_live_bolts)
	while _live_bolts.size() >= cap:
		var old: MeshInstance3D = _live_bolts.pop_front()
		if is_instance_valid(old):
			old.queue_free()
	var mesh: ArrayMesh = _build_bolt_mesh(from, to, width, forks, rng, fork_boost)
	var span: float = from.distance_to(to)
	var pad: float = span * 0.45 + BOLT_HALF_WIDTH_M * width * 3.0 + 0.5
	mesh.custom_aabb = AABB(from, Vector3.ZERO).expand(to).grow(pad)
	var mi: MeshInstance3D = MeshInstance3D.new()
	mi.name = "StormBolt"
	mi.mesh = mesh
	mi.material_override = _bolt_material()
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	mi.gi_mode = GeometryInstance3D.GI_MODE_DISABLED
	mi.top_level = true
	parent.add_child(mi)
	mi.transform = Transform3D.IDENTITY
	mi.set_instance_shader_parameter("life", seconds)
	mi.set_instance_shader_parameter("variant", rng.randf() * 10.0)
	mi.set_instance_shader_parameter("gain", gain * clampf(1.0 / (1.0 + 0.34 * maxf(width - 1.0, 0.0)), 0.42, 1.0))
	mi.set_instance_shader_parameter("halo_scale", halo_scale)
	mi.set_instance_shader_parameter("gold_mix", clampf(gold, 0.0, 1.0))
	mi.set_instance_shader_parameter("age", 0.0)
	_live_bolts.append(mi)
	var tw: Tween = mi.create_tween()
	var age_cb: Callable = func(v: float) -> void:
		if is_instance_valid(mi):
			mi.set_instance_shader_parameter("age", v)
	tw.tween_method(age_cb, 0.0, seconds, seconds)
	var done: Callable = func() -> void:
		if is_instance_valid(mi):
			mi.queue_free()
	tw.tween_callback(done)


static func _build_bolt_mesh(from: Vector3, to: Vector3, width: float, forks: int, rng: RandomNumberGenerator, fork_boost: float = 1.0) -> ArrayMesh:
	var verts: PackedVector3Array = PackedVector3Array()
	var norms: PackedVector3Array = PackedVector3Array()
	var cols: PackedColorArray = PackedColorArray()
	var uvs: PackedVector2Array = PackedVector2Array()
	var uv2s: PackedVector2Array = PackedVector2Array()
	var indices: PackedInt32Array = PackedInt32Array()
	var span: float = from.distance_to(to)
	var base_half: float = BOLT_HALF_WIDTH_M * width
	var rough: float = clampf(0.045 + 0.34 / sqrt(span + 1.0), 0.045, 0.22)
	var levels: int = 3
	if span > 35.0:
		levels = 6
	elif span > 9.0:
		levels = 5
	elif span > 4.0:
		levels = 4
	var trunk: PackedVector3Array = _jagged_path(from, to, rough, levels, rng)
	# the trunk keeps full width from `from` to `to`; only forks taper away
	_append_ribbon(verts, norms, cols, uvs, uv2s, indices, trunk, base_half, 1.0, 1.0, 1.0, 1.0, rng.randf())
	for f: int in forks:
		var idx: int = rng.randi_range(1, maxi(1, trunk.size() - 2))
		var start: Vector3 = trunk[idx]
		var prev: Vector3 = trunk[maxi(0, idx - 1)]
		var next: Vector3 = trunk[mini(trunk.size() - 1, idx + 1)]
		var dir: Vector3 = next - prev
		if dir.length_squared() < 0.0001:
			dir = to - from
		dir = dir.normalized()
		var axis: Vector3 = _perp(dir, rng)
		var turn: float = rng.randf_range(0.45, 1.15) * (1.0 if rng.randf() < 0.5 else -1.0)
		var fdir: Vector3 = dir.rotated(axis, turn)
		var flen: float = clampf(span * rng.randf_range(0.10, 0.26) * fork_boost, 0.35, maxf(1.0, span * minf(0.55, 0.42 * fork_boost)))
		var flevels: int = 3 if flen < 6.0 else 4
		var fpath: PackedVector3Array = _jagged_path(start, start + fdir * flen, rough * 1.25, flevels, rng)
		var root_factor: float = rng.randf_range(0.48, 0.76)
		var f_bright: float = rng.randf_range(0.5, 0.78)
		_append_ribbon(verts, norms, cols, uvs, uv2s, indices, fpath, base_half, f_bright, root_factor, 0.03, 0.84, rng.randf())
		# small twig off larger forks
		if forks >= 2 and fpath.size() > 6 and rng.randf() < 0.5:
			var si: int = rng.randi_range(2, fpath.size() - 3)
			var sdir: Vector3 = fpath[si + 1] - fpath[si - 1]
			if sdir.length_squared() > 0.0001:
				sdir = sdir.normalized()
				var saxis: Vector3 = _perp(sdir, rng)
				var sturn: float = rng.randf_range(0.45, 1.0) * (1.0 if rng.randf() < 0.5 else -1.0)
				var slen: float = flen * rng.randf_range(0.35, 0.6)
				var spath: PackedVector3Array = _jagged_path(fpath[si], fpath[si] + sdir.rotated(saxis, sturn) * slen, rough * 1.4, 3, rng)
				_append_ribbon(verts, norms, cols, uvs, uv2s, indices, spath, base_half, f_bright * 0.72, root_factor * 0.72, 0.02, 0.78, rng.randf())
	var arrays: Array = []
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX] = verts
	arrays[Mesh.ARRAY_NORMAL] = norms
	arrays[Mesh.ARRAY_COLOR] = cols
	arrays[Mesh.ARRAY_TEX_UV] = uvs
	arrays[Mesh.ARRAY_TEX_UV2] = uv2s
	arrays[Mesh.ARRAY_INDEX] = indices
	var mesh: ArrayMesh = ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
	return mesh


static func _jagged_path(from: Vector3, to: Vector3, roughness: float, levels: int, rng: RandomNumberGenerator) -> PackedVector3Array:
	var pts: PackedVector3Array = PackedVector3Array()
	pts.append(from)
	pts.append(to)
	var amp: float = from.distance_to(to) * roughness
	for l: int in levels:
		var out: PackedVector3Array = PackedVector3Array()
		out.resize((pts.size() - 1) * 2 + 1)
		var w: int = 0
		out[w] = pts[0]
		w += 1
		for i: int in range(0, pts.size() - 1):
			var a: Vector3 = pts[i]
			var b: Vector3 = pts[i + 1]
			var mid: Vector3 = (a + b) * 0.5
			var dir: Vector3 = b - a
			if dir.length_squared() < 1e-8:
				dir = Vector3.UP
			dir = dir.normalized()
			var ref: Vector3 = Vector3.UP if absf(dir.y) < 0.9 else Vector3.RIGHT
			var u: Vector3 = dir.cross(ref).normalized()
			var v: Vector3 = dir.cross(u).normalized()
			var off: Vector3 = (u * rng.randf_range(-1.0, 1.0) + v * rng.randf_range(-1.0, 1.0)) * amp
			out[w] = mid + off
			w += 1
			out[w] = b
			w += 1
		pts = out
		amp *= 0.58
	return pts


static func _perp(dir: Vector3, rng: RandomNumberGenerator) -> Vector3:
	var ref: Vector3 = Vector3.UP if absf(dir.y) < 0.9 else Vector3.RIGHT
	var u: Vector3 = dir.cross(ref).normalized()
	var v: Vector3 = dir.cross(u).normalized()
	var ang: float = rng.randf() * TAU
	return (u * cos(ang) + v * sin(ang)).normalized()


static func _append_ribbon(verts: PackedVector3Array, norms: PackedVector3Array, cols: PackedColorArray, uvs: PackedVector2Array, uv2s: PackedVector2Array, indices: PackedInt32Array, pts: PackedVector3Array, base_half: float, brightness: float, taper_root: float, taper_tip: float, core_scale: float, variant: float) -> void:
	var n: int = pts.size()
	if n < 2:
		return
	var lens: PackedFloat32Array = PackedFloat32Array()
	lens.resize(n)
	lens[0] = 0.0
	for i: int in range(1, n):
		lens[i] = lens[i - 1] + pts[i].distance_to(pts[i - 1])
	var total: float = lens[n - 1]
	if total <= 0.0001:
		return
	var base_index: int = verts.size()
	var wobble: float = 1.0
	var col: Color = Color(variant, core_scale, 0.0, 1.0)
	for i: int in n:
		var t: float = lens[i] / total
		var tangent: Vector3
		if i == 0:
			tangent = pts[1] - pts[0]
		elif i == n - 1:
			tangent = pts[n - 1] - pts[n - 2]
		else:
			tangent = pts[i + 1] - pts[i - 1]
		if tangent.length_squared() < 1e-8:
			tangent = Vector3.UP
		tangent = tangent.normalized()
		wobble = lerpf(wobble, 0.9 + 0.2 * _hash2(float(i) * 1.7, variant * 9.0), 0.55)
		var taper: float = lerpf(taper_root, taper_tip, pow(t, 1.25))
		var half: float = maxf(base_half * taper * wobble, base_half * 0.035 + 0.003)
		var uv2: Vector2 = Vector2(half, brightness)
		verts.append(pts[i])
		norms.append(tangent)
		cols.append(col)
		uvs.append(Vector2(t, -1.0))
		uv2s.append(uv2)
		verts.append(pts[i])
		norms.append(tangent)
		cols.append(col)
		uvs.append(Vector2(t, 1.0))
		uv2s.append(uv2)
	for i: int in range(0, n - 1):
		var a_l: int = base_index + i * 2
		var a_r: int = a_l + 1
		var b_l: int = a_l + 2
		var b_r: int = a_l + 3
		indices.append(a_l)
		indices.append(a_r)
		indices.append(b_l)
		indices.append(a_r)
		indices.append(b_r)
		indices.append(b_l)


# --- Impact --------------------------------------------------------------------------------------

static func _light_flash(parent: Node, at: Vector3, color: Color, energy: float, reach: float, seconds: float, double_flash: bool) -> void:
	if seconds <= 0.0 or energy <= 0.0:
		return
	var light: OmniLight3D = OmniLight3D.new()
	light.name = "StormFlash"
	light.light_color = color
	light.light_energy = energy
	light.omni_range = reach
	light.omni_attenuation = 1.35
	light.light_specular = 0.25
	light.shadow_enabled = false
	parent.add_child(light)
	light.global_position = at
	var tw: Tween = light.create_tween()
	if double_flash and seconds > 0.14:
		tw.tween_property(light, "light_energy", energy * 0.22, 0.03).set_ease(Tween.EASE_IN)
		tw.tween_property(light, "light_energy", energy * 0.9, 0.025)
		tw.tween_property(light, "light_energy", 0.0, maxf(seconds - 0.055, 0.05)).set_ease(Tween.EASE_OUT).set_trans(Tween.TRANS_QUAD)
	else:
		tw.tween_property(light, "light_energy", 0.0, seconds).set_ease(Tween.EASE_OUT).set_trans(Tween.TRANS_QUAD)
	var done: Callable = func() -> void:
		if is_instance_valid(light):
			light.queue_free()
	tw.tween_callback(done)


static func _ground_flash(parent: Node, at: Vector3, color: Color, energy: float, reach: float, seconds: float) -> void:
	if seconds <= 0.0 or energy <= 0.0:
		return
	var light: OmniLight3D = OmniLight3D.new()
	light.name = "StormStrikeFlash"
	light.light_color = color
	light.light_energy = energy
	light.omni_range = reach
	light.omni_attenuation = 1.35
	light.light_specular = 0.25
	light.shadow_enabled = false
	parent.add_child(light)
	light.global_position = at
	var tw: Tween = light.create_tween()
	# hard ground flash in the first ~0.1 s, then a quick tail
	tw.tween_property(light, "light_energy", energy * 0.26, 0.05).set_ease(Tween.EASE_IN)
	tw.tween_property(light, "light_energy", 0.0, maxf(seconds - 0.05, 0.06)).set_ease(Tween.EASE_OUT).set_trans(Tween.TRANS_QUAD)
	var done: Callable = func() -> void:
		if is_instance_valid(light):
			light.queue_free()
	tw.tween_callback(done)


static func _add_particles(parent: Node, p: GPUParticles3D, at: Vector3, life: float) -> void:
	parent.add_child(p)
	p.global_position = at
	p.emitting = true
	var tw: Tween = p.create_tween()
	var done: Callable = func() -> void:
		if is_instance_valid(p):
			p.queue_free()
	tw.tween_interval(life + 0.25)
	tw.tween_callback(done)


static func _spark_burst(pw: float) -> GPUParticles3D:
	var p: GPUParticles3D = GPUParticles3D.new()
	p.name = "StormSparks"
	var pm: ParticleProcessMaterial = ParticleProcessMaterial.new()
	pm.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_SPHERE
	pm.emission_sphere_radius = 0.10 + 0.16 * pw
	pm.direction = Vector3.UP
	pm.spread = 78.0
	pm.initial_velocity_min = 2.2 + 1.8 * pw
	pm.initial_velocity_max = 5.5 + 4.5 * pw
	pm.gravity = Vector3(0.0, -17.0, 0.0)
	pm.damping_min = 1.2
	pm.damping_max = 3.5
	pm.scale_min = 0.045
	pm.scale_max = 0.115
	pm.angle_min = 0.0
	pm.angle_max = 360.0
	pm.color_ramp = _spark_ramp_tex()
	p.process_material = pm
	p.draw_pass_1 = _spark_quad_mesh()
	p.amount = clampi(int(round((14.0 + 10.0 * sqrt(pw)) * _density())), 6, 60)
	p.lifetime = _particle_life(0.85)
	p.one_shot = true
	p.explosiveness = 0.96
	p.emitting = false
	p.visibility_aabb = AABB(Vector3.ONE * -12.0, Vector3.ONE * 24.0)
	return p


static func _smoke_burst(pw: float) -> GPUParticles3D:
	var p: GPUParticles3D = GPUParticles3D.new()
	p.name = "StormSmoke"
	var pm: ParticleProcessMaterial = ParticleProcessMaterial.new()
	pm.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_SPHERE
	pm.emission_sphere_radius = 0.22 + 0.28 * pw
	pm.direction = Vector3.UP
	pm.spread = 62.0
	pm.initial_velocity_min = 0.8 + 0.45 * pw
	pm.initial_velocity_max = 2.0 + 1.2 * pw
	pm.gravity = Vector3(0.0, 0.6, 0.0)
	pm.damping_min = 0.6
	pm.damping_max = 1.4
	pm.scale_min = 0.45 + 0.16 * pw
	pm.scale_max = 0.95 + 0.35 * pw
	pm.angle_min = 0.0
	pm.angle_max = 360.0
	pm.color_ramp = _smoke_ramp_tex()
	p.process_material = pm
	p.draw_pass_1 = _puff_quad_mesh()
	p.amount = clampi(int(round((8.0 + 5.0 * sqrt(pw)) * _density())), 4, 28)
	p.lifetime = _particle_life(1.6 + 0.25 * pw)
	p.one_shot = true
	p.explosiveness = 0.88
	p.emitting = false
	p.visibility_aabb = AABB(Vector3.ONE * -12.0, Vector3.ONE * 24.0)
	return p


static func _wave_arcs(rig: Node3D, at: Vector3, radius: float) -> void:
	if not is_instance_valid(rig) or not rig.is_inside_tree():
		return
	var p: float = clampf(float(rig.get_meta("t", 0.0)), 0.0, 1.0)
	if p > 0.78:
		return
	var front: float = 0.8 + (radius - 0.8) * (1.0 - pow(1.0 - p, 3.0))
	if front < 1.0:
		return
	var rng: RandomNumberGenerator = _rng()
	var count: int = 2 if (_density() > 0.85 and p < 0.45) else 1
	for i: int in count:
		var ang: float = rng.randf() * TAU
		var dir: Vector3 = Vector3(cos(ang), 0.0, sin(ang))
		var tang: Vector3 = Vector3(-sin(ang), 0.0, cos(ang))
		var base: Vector3 = at + dir * maxf(0.6, front * rng.randf_range(0.93, 1.0))
		var a: Vector3 = base + Vector3.UP * rng.randf_range(0.05, 0.18)
		# thin arc running along the front rather than jumping across it
		var sweep: float = rng.randf_range(1.4, 3.4) * (1.0 if rng.randf() < 0.5 else -1.0)
		var b: Vector3 = a + tang * sweep + dir * rng.randf_range(-0.25, 0.35) + Vector3.UP * rng.randf_range(0.04, 0.28)
		_make_bolt(rig, a, b, rng.randf_range(0.24, 0.36), rng.randf_range(0.06, 0.11), 1 if rng.randf() < 0.35 else 0, 0.85, rng)
		if p < 0.40:
			_light_flash(rig, base + Vector3.UP * 0.5, Color(0.55, 0.68, 1.0), 1.2, 5.5, 0.1, false)


# --- Scorch --------------------------------------------------------------------------------------

static func _build_wake_mesh(node: Node3D, at: Vector3, radius: float) -> ArrayMesh:
	var cells: int = 4 if _warm_mode else 10
	var space: PhysicsDirectSpaceState3D = null
	if node.is_inside_tree():
		var world: World3D = node.get_world_3d()
		if world != null:
			space = world.direct_space_state
	var half: float = radius * 1.06
	var step: float = (half * 2.0) / float(cells)
	var verts: PackedVector3Array = PackedVector3Array()
	var norms: PackedVector3Array = PackedVector3Array()
	var tex_uv: PackedVector2Array = PackedVector2Array()
	var indices: PackedInt32Array = PackedInt32Array()
	for iz: int in cells + 1:
		for ix: int in cells + 1:
			var fx: float = -half + step * float(ix)
			var fz: float = -half + step * float(iz)
			var wx: float = at.x + fx
			var wz: float = at.z + fz
			var gy: float = at.y
			if space != null:
				var query: PhysicsRayQueryParameters3D = PhysicsRayQueryParameters3D.create(Vector3(wx, at.y + 2.5, wz), Vector3(wx, at.y - 2.5, wz), 1)
				var hit: Dictionary = space.intersect_ray(query)
				if not hit.is_empty():
					gy = (hit["position"] as Vector3).y
			verts.append(Vector3(wx, gy + 0.045, wz))
			norms.append(Vector3.UP)
			tex_uv.append(Vector2(fx / half, fz / half))
	for iz: int in cells:
		for ix: int in cells:
			var a: int = iz * (cells + 1) + ix
			var b: int = a + 1
			var c: int = a + (cells + 1)
			var d: int = c + 1
			indices.append(a)
			indices.append(c)
			indices.append(b)
			indices.append(b)
			indices.append(c)
			indices.append(d)
	var arrays: Array = []
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX] = verts
	arrays[Mesh.ARRAY_NORMAL] = norms
	arrays[Mesh.ARRAY_TEX_UV] = tex_uv
	arrays[Mesh.ARRAY_INDEX] = indices
	var mesh: ArrayMesh = ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
	return mesh


static func _build_scorch_mesh(node: Node3D, at: Vector3, radius: float) -> ArrayMesh:
	var cells: int = 6 if radius <= 2.0 else (10 if radius <= 4.0 else 14)
	var space: PhysicsDirectSpaceState3D = null
	if node.is_inside_tree():
		var world: World3D = node.get_world_3d()
		if world != null:
			space = world.direct_space_state
	var half: float = radius * 1.18
	var step: float = (half * 2.0) / float(cells)
	var verts: PackedVector3Array = PackedVector3Array()
	var norms: PackedVector3Array = PackedVector3Array()
	var tex_uv: PackedVector2Array = PackedVector2Array()
	var indices: PackedInt32Array = PackedInt32Array()
	for iz: int in cells + 1:
		for ix: int in cells + 1:
			var fx: float = -half + step * float(ix)
			var fz: float = -half + step * float(iz)
			var wx: float = at.x + fx
			var wz: float = at.z + fz
			var gy: float = at.y
			if space != null:
				var query: PhysicsRayQueryParameters3D = PhysicsRayQueryParameters3D.create(Vector3(wx, at.y + 2.5, wz), Vector3(wx, at.y - 2.5, wz), 1)
				var hit: Dictionary = space.intersect_ray(query)
				if not hit.is_empty():
					gy = (hit["position"] as Vector3).y
			verts.append(Vector3(wx, gy + 0.04, wz))
			norms.append(Vector3.UP)
			tex_uv.append(Vector2(fx / half, fz / half))
	for iz: int in cells:
		for ix: int in cells:
			var a: int = iz * (cells + 1) + ix
			var b: int = a + 1
			var c: int = a + (cells + 1)
			var d: int = c + 1
			indices.append(a)
			indices.append(c)
			indices.append(b)
			indices.append(b)
			indices.append(c)
			indices.append(d)
	var arrays: Array = []
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX] = verts
	arrays[Mesh.ARRAY_NORMAL] = norms
	arrays[Mesh.ARRAY_TEX_UV] = tex_uv
	arrays[Mesh.ARRAY_INDEX] = indices
	var mesh: ArrayMesh = ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
	return mesh


# --- Crackle -------------------------------------------------------------------------------------

static func _tick_crackle(holder: Node3D, on: Node3D, radius: float, strength: float, gold: float = 0.0) -> void:
	if not is_instance_valid(holder) or not is_instance_valid(on) or not holder.is_inside_tree() or not on.is_inside_tree():
		return
	var center: Vector3 = on.global_position
	var rng: RandomNumberGenerator = _rng()
	var count: int = 1 if _warm_mode else clampi(int(round(1.0 + 2.0 * strength)), 2, 6)
	var width: float = 0.18 + 0.16 * clampf(strength, 0.15, 3.0)
	var gain: float = clampf(0.38 + 0.34 * strength, 0.3, 1.3)
	for i: int in count:
		# surface-hugging arc: two points on the shell around `on`, longer and sparser
		var dir_a: Vector3 = _random_dir(rng)
		var axis: Vector3 = _perp(dir_a, rng)
		var sweep: float = rng.randf_range(0.7, 1.6) * (0.75 + 0.25 * clampf(strength, 0.5, 2.5))
		var dir_b: Vector3 = dir_a.rotated(axis, sweep)
		var a: Vector3 = center + dir_a * radius * rng.randf_range(0.80, 1.02)
		var b: Vector3 = center + dir_b * radius * rng.randf_range(0.78, 1.02)
		var life: float = rng.randf_range(0.065, 0.115) * (0.85 + 0.2 * clampf(strength, 0.5, 2.0))
		var forks: int = 0
		if rng.randf() < 0.55:
			forks = 1
		elif rng.randf() < 0.25:
			forks = 2
		_make_bolt(holder, a, b, width * rng.randf_range(0.85, 1.15), life, forks, gain * rng.randf_range(0.85, 1.15), rng, 1.0, 1.0, gold)


static func _random_dir(rng: RandomNumberGenerator) -> Vector3:
	var y: float = rng.randf_range(-1.0, 1.0)
	var a: float = rng.randf() * TAU
	var r: float = sqrt(maxf(0.0, 1.0 - y * y))
	return Vector3(cos(a) * r, y, sin(a) * r)


static func _sky_flash(v: float) -> float:
	var f: float = 0.0
	f += exp(-pow((v - 0.045) / 0.028, 2.0))
	f += 0.9 * exp(-pow((v - 0.125) / 0.022, 2.0))
	f += 0.75 * exp(-pow((v - 0.24) / 0.03, 2.0))
	f += 0.55 * exp(-pow((v - 0.40) / 0.045, 2.0))
	return clampf(f, 0.0, 1.6)


# --- Cached resources ----------------------------------------------------------------------------

static func _bolt_material() -> ShaderMaterial:
	if _bolt_mat == null:
		_bolt_mat = ShaderMaterial.new()
		_bolt_mat.shader = load("res://assets/shaders/storm_bolt.gdshader") as Shader
		_bolt_mat.render_priority = 3
	return _bolt_mat


static func _scorch_material() -> ShaderMaterial:
	if _scorch_mat == null:
		_scorch_mat = ShaderMaterial.new()
		_scorch_mat.shader = load("res://assets/shaders/storm_scorch.gdshader") as Shader
		_scorch_mat.render_priority = 1
	return _scorch_mat


static func _billow_material() -> ShaderMaterial:
	if _billow_mat == null:
		_billow_mat = ShaderMaterial.new()
		_billow_mat.shader = load("res://assets/shaders/storm_billow.gdshader") as Shader
		_billow_mat.render_priority = 2
	return _billow_mat


static func _wake_material() -> ShaderMaterial:
	if _wake_mat == null:
		_wake_mat = ShaderMaterial.new()
		_wake_mat.shader = load("res://assets/shaders/storm_wake.gdshader") as Shader
		_wake_mat.render_priority = 0
	return _wake_mat


static func _sky_material() -> ShaderMaterial:
	if _sky_mat == null:
		_sky_mat = ShaderMaterial.new()
		_sky_mat.shader = load("res://assets/shaders/storm_sky.gdshader") as Shader
		_sky_mat.render_priority = 0
	return _sky_mat


static func _glow_texture() -> Texture2D:
	if _glow_tex == null:
		var g: Gradient = Gradient.new()
		g.offsets = PackedFloat32Array([0.0, 0.28, 1.0])
		g.colors = PackedColorArray([Color(1.0, 1.0, 1.0, 1.0), Color(1.0, 1.0, 1.0, 0.55), Color(1.0, 1.0, 1.0, 0.0)])
		var tex: GradientTexture2D = GradientTexture2D.new()
		tex.gradient = g
		tex.fill = GradientTexture2D.FILL_RADIAL
		tex.fill_from = Vector2(0.5, 0.5)
		tex.fill_to = Vector2(0.5, 0.0)
		tex.width = 64
		tex.height = 64
		_glow_tex = tex
	return _glow_tex


static func _puff_texture() -> ImageTexture:
	if _puff_tex == null:
		var size: int = 64
		var img: Image = Image.create_empty(size, size, false, Image.FORMAT_RGBA8)
		for y: int in size:
			for x: int in size:
				var dx: float = (float(x) + 0.5) / float(size) * 2.0 - 1.0
				var dy: float = (float(y) + 0.5) / float(size) * 2.0 - 1.0
				var r: float = sqrt(dx * dx + dy * dy)
				var fall: float = pow(clampf(1.0 - r, 0.0, 1.0), 0.85)
				var n: float = _value_noise(dx * 2.4 + 3.0, dy * 2.4 + 7.0) * 0.55 + _value_noise(dx * 5.1 + 9.0, dy * 5.1 + 2.0) * 0.30 + _value_noise(dx * 10.7 + 5.0, dy * 10.7 + 8.0) * 0.15
				var n2: float = _value_noise(dx * 3.4 + 1.0, dy * 3.4 + 4.0)
				var shape: float = fall * (0.30 + 1.25 * n)
				var alpha: float = clampf(smoothstep(0.10, 0.62, shape) * (0.55 + 0.45 * smoothstep(0.25, 0.75, n2)), 0.0, 1.0)
				img.set_pixel(x, y, Color(1.0, 1.0, 1.0, alpha))
		_puff_tex = ImageTexture.create_from_image(img)
	return _puff_tex


static func _spark_quad_mesh() -> QuadMesh:
	if _spark_quad == null:
		var mat: StandardMaterial3D = StandardMaterial3D.new()
		mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		mat.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
		mat.albedo_texture = _glow_texture()
		mat.vertex_color_use_as_albedo = true
		mat.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES
		mat.billboard_keep_scale = true
		mat.cull_mode = BaseMaterial3D.CULL_DISABLED
		mat.disable_receive_shadows = true
		mat.roughness = 0.85
		mat.metallic_specular = 0.1
		var quad: QuadMesh = QuadMesh.new()
		quad.size = Vector2(1.0, 1.0)
		quad.material = mat
		_spark_quad = quad
	return _spark_quad


static func _puff_quad_mesh() -> QuadMesh:
	if _puff_quad == null:
		var mat: StandardMaterial3D = StandardMaterial3D.new()
		mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		mat.blend_mode = BaseMaterial3D.BLEND_MODE_MIX
		mat.albedo_texture = _puff_texture()
		mat.vertex_color_use_as_albedo = true
		mat.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES
		mat.billboard_keep_scale = true
		mat.cull_mode = BaseMaterial3D.CULL_DISABLED
		mat.proximity_fade_enabled = true
		mat.proximity_fade_distance = 0.6
		mat.disable_receive_shadows = true
		mat.roughness = 0.9
		mat.metallic_specular = 0.08
		var quad: QuadMesh = QuadMesh.new()
		quad.size = Vector2(1.0, 1.0)
		quad.material = mat
		_puff_quad = quad
	return _puff_quad


static func _billow_quad_mesh() -> QuadMesh:
	if _billow_quad == null:
		var quad: QuadMesh = QuadMesh.new()
		quad.size = Vector2(1.0, 1.0)
		_billow_quad = quad
	return _billow_quad


static func _spark_ramp_tex() -> GradientTexture1D:
	if _spark_ramp == null:
		var g: Gradient = Gradient.new()
		g.offsets = PackedFloat32Array([0.0, 0.25, 0.7, 1.0])
		g.colors = PackedColorArray([
			Color(0.95, 0.97, 1.0, 1.0), Color(1.0, 0.85, 0.6, 1.0),
			Color(1.0, 0.45, 0.14, 0.9), Color(0.5, 0.16, 0.04, 0.0),
		])
		var tex: GradientTexture1D = GradientTexture1D.new()
		tex.gradient = g
		_spark_ramp = tex
	return _spark_ramp


static func _smoke_ramp_tex() -> GradientTexture1D:
	if _smoke_ramp == null:
		var g: Gradient = Gradient.new()
		g.offsets = PackedFloat32Array([0.0, 0.1, 0.55, 1.0])
		g.colors = PackedColorArray([
			Color(0.31, 0.32, 0.34, 0.0), Color(0.31, 0.32, 0.34, 0.46),
			Color(0.23, 0.24, 0.26, 0.3), Color(0.18, 0.19, 0.21, 0.0),
		])
		var tex: GradientTexture1D = GradientTexture1D.new()
		tex.gradient = g
		_smoke_ramp = tex
	return _smoke_ramp


static func _sky_plane_mesh() -> PlaneMesh:
	if _sky_plane == null:
		var plane: PlaneMesh = PlaneMesh.new()
		plane.size = Vector2(2.0, 2.0)
		plane.subdivide_width = 1
		plane.subdivide_depth = 1
		_sky_plane = plane
	return _sky_plane
