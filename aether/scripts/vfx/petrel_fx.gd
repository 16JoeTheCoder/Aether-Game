class_name PetrelFx
extends Node3D

## Petrel's light: pulses, muzzle rings, the nova and the Unibeam. Every mesh is made once and used again, so nothing is
## built in the middle of a fight. Shows only, decides nothing.

# Refocuser mode: 7 triggers/s x 3 rays (pulse + 2 blade rays) with bolt life <= 95/620 = 0.153 s leaves at most
# 2 overlapping triggers = 6 live bolts, 6 live balls, 6 live rings; 16 keeps that plus bursts, pops and nova.
const BOLTS: int = 16
const RINGS: int = 16
const BALLS: int = 16
const WAVES: int = 4
const BOLT_SPEED: float = 620.0
const BLUE: Color = Color(0.32, 0.72, 1.0)
const WHITE: Color = Color(0.94, 0.98, 1.0)
const AMBER: Color = Color(1.0, 0.66, 0.3)
const BEAM_TURNS: int = 3
## His sounds (audio.petrel_*), for the warm-up.
const CUES: Array[String] = ["pulse", "dry", "hatch", "pop", "nova_charge", "nova_boom", "ram_arm", "ram_go", "ram_boom", "unibeam_charge", "unibeam_fire", "unibeam_end", "hit", "ringing", "refocuser_deploy", "refocuser_retract", "refocuser_pulse"]


## One mesh of a pool on its way from one place and size to another.
class Spark:
	var body: MeshInstance3D
	var mat: ShaderMaterial
	var age: float = 0.0
	var life: float = 0.0
	var from: Vector3
	var to: Vector3
	var turn: Basis = Basis.IDENTITY
	var small: Vector3 = Vector3.ONE
	var big: Vector3 = Vector3.ONE
	var strength: float = 1.0


var _pools: Dictionary[String, Array] = {}
var _next: Dictionary[String, int] = {}
var _flash: OmniLight3D
var _flash_left: float = 0.0
var _flash_life: float = 0.1
var _flash_power: float = 0.0

var _beam: Node3D
var _beam_layers: Array[MeshInstance3D] = []
var _beam_rings: Array[MeshInstance3D] = []
var _beam_hit: MeshInstance3D
var _beam_light: OmniLight3D
var _aperture: Node3D
var _aperture_rings: Array[MeshInstance3D] = []
var _core: MeshInstance3D
var _pebbles: GPUParticles3D
var _beam_width: float = 1.0
var _beam_fade: float = 0.0
var _last_from: Vector3 = Vector3.ZERO
var _last_to: Vector3 = Vector3.ZERO


func _ready() -> void:
	top_level = true
	global_transform = Transform3D.IDENTITY
	physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_OFF
	_pool("bolt", BOLTS, _rod(0.5), PetrelAnimator.light(BLUE, 6.0, 1.1, {"fade_low": 0.9, "rod": true}))
	_pool("ring", RINGS, _hoop(0.5, 0.05), PetrelAnimator.light(BLUE, 4.5, 0.5))
	_pool("ball", BALLS, Fx.ball(0.5), PetrelAnimator.light(BLUE, 5.0, 1.7))
	_pool("shell", WAVES, Fx.ball(0.5), PetrelAnimator.light(BLUE, 2.4, -2.2, {"streak": 0.5, "flow": 2.5}))
	_pool("wall", WAVES, _skirt(), PetrelAnimator.light(BLUE, 3.4, 0.4, {"fade_high": 1.0, "streak": 0.8, "flow": -5.0}))
	_flash = _lamp(9.0)
	_build_beam()


static func _rod(radius: float) -> CylinderMesh:
	var rod: CylinderMesh = CylinderMesh.new()
	rod.top_radius = radius
	rod.bottom_radius = radius
	rod.height = 1.0
	rod.radial_segments = 16
	rod.rings = 1
	rod.cap_top = false
	rod.cap_bottom = false
	return rod


static func _hoop(radius: float, thick: float) -> TorusMesh:
	var hoop: TorusMesh = TorusMesh.new()
	hoop.inner_radius = radius - thick
	hoop.outer_radius = radius
	hoop.rings = 40
	hoop.ring_segments = 6
	return hoop


static func _skirt() -> CylinderMesh:
	var skirt: CylinderMesh = _rod(0.5)
	skirt.radial_segments = 40
	return skirt


func _pool(kind: String, count: int, shape: Mesh, mat: ShaderMaterial) -> void:
	var list: Array = []
	for i: int in count:
		var spark: Spark = Spark.new()
		spark.mat = mat.duplicate() as ShaderMaterial
		spark.body = PetrelAnimator.glowing(shape, spark.mat)
		spark.body.visible = false
		add_child(spark.body)
		list.append(spark)
	_pools[kind] = list
	_next[kind] = 0


func _lamp(reach: float) -> OmniLight3D:
	var lamp: OmniLight3D = OmniLight3D.new()
	lamp.omni_range = reach
	lamp.light_color = BLUE
	lamp.light_energy = 0.0
	lamp.shadow_enabled = false
	lamp.visible = false
	add_child(lamp)
	return lamp


func _play(kind: String, from: Vector3, to: Vector3, turn: Basis, small: Vector3, big: Vector3, life: float, tint: Color = BLUE, strength: float = 1.0) -> void:
	var list: Array = _pools[kind]
	var spark: Spark = list[_next[kind]]
	_next[kind] = (_next[kind] + 1) % list.size()
	spark.age = 0.0
	spark.life = maxf(0.02, life)
	spark.from = from
	spark.to = to
	spark.turn = turn
	spark.small = small
	spark.big = big
	spark.strength = strength
	spark.mat.set_shader_parameter("tint", tint)
	_place(spark)
	spark.body.visible = true


func _place(spark: Spark) -> void:
	var t: float = clampf(spark.age / spark.life, 0.0, 1.0)
	var eased: float = 1.0 - (1.0 - t) * (1.0 - t)
	spark.body.global_transform = Transform3D(spark.turn * Basis.from_scale(spark.small.lerp(spark.big, eased)), spark.from.lerp(spark.to, t))
	spark.mat.set_shader_parameter("alpha", clampf((1.0 - t * t) * spark.strength, 0.0, 1.0))


func flash(at: Vector3, power: float, seconds: float, tint: Color = BLUE) -> void:
	_flash.global_position = at
	_flash.light_color = tint
	_flash_power = power
	_flash_life = seconds
	_flash_left = seconds
	_flash.visible = true


func _process(delta: float) -> void:
	for kind: String in _pools:
		for spark: Spark in _pools[kind]:
			if not spark.body.visible:
				continue
			spark.age += delta
			if spark.age >= spark.life:
				spark.body.visible = false
			else:
				_place(spark)
	if _flash_left > 0.0:
		_flash_left -= delta
		_flash.light_energy = _flash_power * clampf(_flash_left / _flash_life, 0.0, 1.0)
		_flash.visible = _flash_left > 0.0
	if _beam_fade > 0.0 and _beam_fade < 1.0:
		_beam_fade = move_toward(_beam_fade, 0.0, delta * 3.2)
		_draw_beam(_last_from, _last_to, _beam_width * _beam_fade)


## A frame whose Y points along `way`.
static func along(way: Vector3) -> Basis:
	var y: Vector3 = way.normalized()
	var x: Vector3 = y.cross(Vector3.RIGHT if absf(y.x) < 0.9 else Vector3.FORWARD).normalized()
	return Basis(x, y, x.cross(y))


# --- Pulse ---------------------------------------------------------------------------------------

func pulse_shot(from: Vector3, to: Vector3, struck: bool) -> void:
	var way: Vector3 = to - from
	var far: float = way.length()
	if far < 0.3:
		return
	way /= far
	var turn: Basis = along(way)
	var long: float = clampf(far * 0.35, 1.2, 6.5)
	# Only the shot itself lives in the world; the palm flash/ring rides the hand sockets in PetrelAnimator.
	_play("bolt", from + way * minf(long * 0.5, far * 0.5), to - way * long * 0.4, turn, Vector3(0.28, long, 0.28), Vector3(0.16, long, 0.16), maxf(0.045, far / BOLT_SPEED), Color(0.5, 0.86, 1.0))
	if struck:
		_play("ball", to, to, turn, Vector3.ONE * 1.35, Vector3.ONE * 0.36, 0.13, Color(0.68, 0.92, 1.0))
		_play("ring", to, to - way * 0.3, turn, Vector3.ONE * 0.24, Vector3.ONE * 2.1, 0.22, Color(0.6, 0.88, 1.0))
		flash(to, 4.6, 0.12)


## One of the Refocuser's back-blade rays: a thinner, brighter fan ray off the same bolt pool, with a tight impact flash.
func blade_ray(from: Vector3, to: Vector3, struck: bool) -> void:
	var way: Vector3 = to - from
	var far: float = way.length()
	if far < 0.3:
		return
	way /= far
	var turn: Basis = along(way)
	var long: float = clampf(far * 0.3, 1.0, 5.5)
	var bright: Color = Color(0.74, 0.95, 1.0)
	_play("bolt", from + way * minf(long * 0.5, far * 0.5), to - way * long * 0.4, turn, Vector3(0.16, long, 0.16), Vector3(0.085, long, 0.085), maxf(0.045, far / BOLT_SPEED), bright)
	if struck:
		_play("ball", to, to, turn, Vector3.ONE * 0.85, Vector3.ONE * 0.22, 0.1, Color(0.82, 0.97, 1.0))
		_play("ring", to, to - way * 0.22, turn, Vector3.ONE * 0.16, Vector3.ONE * 1.35, 0.16, bright)
		# The palm ray of the same shot owns the one lamp; a blade only lights it when it is free.
		if _flash_left <= 0.0:
			flash(to, 2.8, 0.09, bright)


## The shimmer ring when the Refocuser deploys or retracts.
func refocuser_burst(at: Vector3) -> void:
	var bright: Color = Color(0.62, 0.92, 1.0)
	_play("ball", at, at, Basis.IDENTITY, Vector3.ONE * 0.5, Vector3.ONE * 1.4, 0.14, WHITE, 0.8)
	_play("ring", at, at, Basis.IDENTITY, Vector3.ONE * 0.3, Vector3.ONE * 2.6, 0.26, bright, 0.85)
	_play("ring", at, at, Basis.from_euler(Vector3(1.3, 0.4, 0.2)), Vector3.ONE * 0.45, Vector3.ONE * 2.0, 0.22, BLUE, 0.65)
	_play("shell", at, at, Basis.IDENTITY, Vector3.ONE * 0.5, Vector3.ONE * 2.0, 0.24, bright, 0.45)
	flash(at, 3.8, 0.14, bright)


## The pop of a missile leaving its tube.
func pop(at: Vector3, way: Vector3) -> void:
	var turn: Basis = along(way)
	_play("ring", at, at + way * 0.35, turn, Vector3.ONE * 0.06, Vector3.ONE * 0.42, 0.16, AMBER)
	_play("ball", at, at + way * 0.2, turn, Vector3.ONE * 0.32, Vector3.ONE * 0.1, 0.1, AMBER)


func burst(at: Vector3, size: float, scale_by: float = 1.0) -> void:
	var s: float = size * scale_by
	_play("ball", at, at, Basis.IDENTITY, Vector3.ONE * s * 0.5, Vector3.ONE * s * 1.1, 0.16, AMBER)
	_play("shell", at, at, Basis.IDENTITY, Vector3.ONE * s * 0.4, Vector3.ONE * s * 2.3, 0.28, AMBER, 0.85)
	_play("shell", at, at, Basis.IDENTITY, Vector3.ONE * s * 0.2, Vector3.ONE * s * 1.5, 0.2, WHITE, 0.5)
	_play("ring", at, at, Basis.IDENTITY, Vector3.ONE * s * 0.3, Vector3.ONE * s * 2.4, 0.24, AMBER, 0.7)
	_play("ball", at + Vector3.UP * 0.15, at + Vector3.UP * 0.4, Basis.IDENTITY, Vector3.ONE * s * 0.7, Vector3.ONE * s * 0.4, 0.22, BLUE, 0.45)
	flash(at, 5.5 * scale_by, 0.15, AMBER)


# --- Nova ----------------------------------------------------------------------------------------

## Light runs in from all sides while he coils.
func nova_charge(at: Vector3, seconds: float) -> void:
	_play("shell", at, at, Basis.IDENTITY, Vector3.ONE * 4.2, Vector3.ONE * 0.9, seconds, BLUE, 0.3)
	_play("ball", at, at, Basis.IDENTITY, Vector3.ONE * 0.1, Vector3.ONE * 0.7, seconds + 0.05, BLUE, 0.8)
	for i: int in 3:
		_play("ring", at, at, Basis.from_euler(Vector3(0.6 * i, 1.1 * i, 0.9)), Vector3.ONE * (2.4 + 0.7 * i), Vector3.ONE * 0.4, seconds * (0.7 + 0.15 * i), BLUE, 0.55)
	flash(at, 3.0, seconds)


func nova_burst(at: Vector3, radius: float, floor_y: float) -> void:
	_play("ball", at, at, Basis.IDENTITY, Vector3.ONE * 1.2, Vector3.ONE * 3.0, 0.1, BLUE, 0.6)
	_play("shell", at, at, Basis.IDENTITY, Vector3.ONE, Vector3.ONE * radius * 2.0, 0.42, BLUE, 0.5)
	_play("shell", at, at, Basis.IDENTITY, Vector3.ONE, Vector3.ONE * radius * 1.5, 0.5, BLUE, 0.22)
	var low: bool = at.y - floor_y < 5.0
	var base: Vector3 = Vector3(at.x, floor_y + 0.1, at.z) if low else at
	_play("ring", base, base, Basis.IDENTITY, Vector3.ONE, Vector3(radius * 2.0, 6.0, radius * 2.0), 0.45, WHITE)
	if low:
		_play("wall", base + Vector3.UP * 1.2, base + Vector3.UP * 0.5, Basis.IDENTITY, Vector3(1.0, 3.2, 1.0), Vector3(radius * 2.0, 1.1, radius * 2.0), 0.5)
	flash(at, 7.0, 0.3)


## The end of a ram: everything he was goes into one blast.
func ram_burst(at: Vector3, way: Vector3, radius: float) -> void:
	_play("ball", at, at, Basis.IDENTITY, Vector3.ONE * 1.6, Vector3.ONE * 3.8, 0.14, AMBER, 0.7)
	_play("shell", at, at, Basis.IDENTITY, Vector3.ONE, Vector3.ONE * radius * 2.0, 0.45, AMBER, 0.55)
	_play("shell", at, at, Basis.IDENTITY, Vector3.ONE, Vector3.ONE * radius * 1.4, 0.3, BLUE, 0.35)
	_play("ring", at, at + way * 2.0, along(way), Vector3.ONE, Vector3.ONE * radius * 2.4, 0.4, WHITE)
	flash(at, 9.0, 0.35, AMBER)


## A speed ring left behind in the air.
func hoop(at: Vector3, way: Vector3, size: float, seconds: float = 0.3, strength: float = 0.6) -> void:
	_play("ring", at, at - way * 0.6, along(way), Vector3.ONE * size * 0.5, Vector3.ONE * size, seconds, BLUE, strength)


# --- Unibeam -------------------------------------------------------------------------------------

func _build_beam() -> void:
	_beam = Node3D.new()
	_beam.visible = false
	add_child(_beam)
	# From the outside in: haze, a sleeve with streaks, the white heart.
	for layer: Array in [[2.1, Color(0.2, 0.5, 1.0), 0.55, 2.4, 0.5, 5.0], [1.25, BLUE, 1.7, 1.2, 0.9, 16.0], [0.62, WHITE, 3.6, 0.7, 0.35, 24.0]]:
		var mesh: MeshInstance3D = PetrelAnimator.glowing(_rod(0.5), PetrelAnimator.light(layer[1], layer[2], layer[3], {"streak": layer[4], "flow": -float(layer[5]), "rod": true}))
		mesh.set_meta("wide", layer[0])
		_beam.add_child(mesh)
		_beam_layers.append(mesh)
	for i: int in BEAM_TURNS:
		var ring: MeshInstance3D = PetrelAnimator.glowing(_hoop(0.5, 0.035), PetrelAnimator.light(WHITE, 2.6, 0.5))
		_beam.add_child(ring)
		_beam_rings.append(ring)
	_beam_hit = PetrelAnimator.glowing(Fx.ball(0.5), PetrelAnimator.light(WHITE, 4.0, 1.5))
	_beam.add_child(_beam_hit)
	_beam_light = _lamp(16.0)
	_aperture = Node3D.new()
	_aperture.visible = false
	add_child(_aperture)
	for i: int in 3:
		var ring: MeshInstance3D = PetrelAnimator.glowing(_hoop(0.5, 0.045 - 0.008 * i), PetrelAnimator.light(BLUE if i != 1 else AMBER, 4.0, 0.5))
		_aperture.add_child(ring)
		_aperture_rings.append(ring)
	_core = PetrelAnimator.glowing(Fx.ball(0.5), PetrelAnimator.light(WHITE, 5.0, 1.5))
	_aperture.add_child(_core)
	_pebbles = GPUParticles3D.new()
	_pebbles.amount = 46
	_pebbles.lifetime = 1.1
	_pebbles.local_coords = false
	var rise: ParticleProcessMaterial = ParticleProcessMaterial.new()
	rise.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_RING
	rise.emission_ring_axis = Vector3.UP
	rise.emission_ring_radius = 3.4
	rise.emission_ring_inner_radius = 0.8
	rise.emission_ring_height = 0.1
	rise.direction = Vector3.UP
	rise.spread = 12.0
	rise.initial_velocity_min = 0.6
	rise.initial_velocity_max = 2.6
	rise.gravity = Vector3(0.0, 1.6, 0.0)
	rise.angular_velocity_min = -220.0
	rise.angular_velocity_max = 220.0
	rise.scale_min = 0.4
	rise.scale_max = 1.6
	_pebbles.process_material = rise
	var stone: BoxMesh = Fx.box(Vector3(0.07, 0.05, 0.06))
	stone.material = Fx.matte(Color(0.24, 0.22, 0.2))
	_pebbles.draw_pass_1 = stone
	_pebbles.visibility_aabb = AABB(Vector3(-6, -1, -6), Vector3(12, 8, 12))
	_pebbles.emitting = false
	add_child(_pebbles)


## `t` runs from 0 to 1 while the chest opens; 1 stays open for the beam.
func aperture(at: Vector3, way: Vector3, t: float, floor_y: float) -> void:
	_aperture.visible = true
	_aperture.global_transform = Transform3D(along(way), at + way * 0.06)
	var now: float = Time.get_ticks_msec() * 0.001
	for i: int in _aperture_rings.size():
		var size: float = (0.34 + 0.24 * i) * ease(t, 0.5)
		var tilt: float = (1.0 - t) * 1.3 + 0.12 * sin(now * (9.0 + 3.0 * i))
		_aperture_rings[i].transform = Transform3D(Basis.from_euler(Vector3(tilt * (1.0 if i % 2 == 0 else -1.0), now * (7.0 + 3.0 * i), tilt)) * Basis.from_scale(Vector3.ONE * maxf(0.02, size)), Vector3(0.0, 0.10 * i * t, 0.0))
	_core.scale = Vector3.ONE * (0.12 + 0.42 * t * (0.9 + 0.2 * sin(now * 47.0)))
	_beam_light.visible = true
	_beam_light.global_position = at + way * 0.5
	_beam_light.light_energy = 5.0 * t
	var low: bool = at.y - floor_y < 4.5
	_pebbles.emitting = low
	if low:
		_pebbles.global_position = Vector3(at.x, floor_y + 0.05, at.z)


func beam(from: Vector3, to: Vector3, width: float) -> void:
	_beam_fade = 1.0
	_beam_width = width
	_draw_beam(from, to, width)


func _draw_beam(from: Vector3, to: Vector3, width: float) -> void:
	_last_from = from
	_last_to = to
	_beam.visible = width > 0.02
	if not _beam.visible:
		return
	var now: float = Time.get_ticks_msec() * 0.001
	var way: Vector3 = (to - from).normalized()
	for i: int in _beam_layers.size():
		var layer: MeshInstance3D = _beam_layers[i]
		Fx.stretch(layer, from, to, width * float(layer.get_meta("wide")) * (1.0 + 0.07 * sin(now * (61.0 + 17.0 * i))))
	var far: float = from.distance_to(to)
	for i: int in _beam_rings.size():
		# Rings race along the first stretch, where he and the camera are.
		var t: float = fposmod(now * 3.4 + float(i) / BEAM_TURNS, 1.0)
		_beam_rings[i].global_transform = Transform3D(along(way) * Basis.from_scale(Vector3.ONE * width * (1.0 + 1.5 * t)), from + way * minf(far, 1.0 + 16.0 * t))
	_beam_hit.global_position = to
	_beam_hit.scale = Vector3.ONE * width * (2.6 + 0.5 * sin(now * 53.0))
	_beam_light.visible = true
	_beam_light.global_position = from + way * 1.2
	_beam_light.light_energy = 7.0 * minf(1.0, width)


## Lets the beam die away and shuts the chest.
func beam_off() -> void:
	if _beam_fade >= 1.0:
		_beam_fade = 0.99
		_play("ring", _last_from, _last_from + (_last_to - _last_from).normalized() * 1.5, along(_last_to - _last_from), Vector3.ONE * 0.6, Vector3.ONE * 3.2, 0.35)
	_aperture.visible = false
	_beam_light.visible = false
	_pebbles.emitting = false


## Draws every mesh and material once, for the warm-up.
func show_all(at: Vector3) -> void:
	pulse_shot(at, at + Vector3(0.0, 0.0, -6.0), true)
	blade_ray(at + Vector3(0.3, 0.1, 0.0), at + Vector3(0.3, 0.1, -6.0), true)
	refocuser_burst(at + Vector3(0.0, 0.2, 0.0))
	nova_burst(at, 4.0, at.y - 1.0)
	ram_burst(at, Vector3.UP, 3.0)
	aperture(at, Vector3.FORWARD, 1.0, at.y - 1.0)
	beam(at, at + Vector3(0.0, 0.0, -8.0), 1.0)
