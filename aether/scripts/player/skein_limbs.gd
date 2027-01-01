class_name SkeinLimbs
extends Node3D

## Loom Limbs: four articulated mechanical limbs that unfold from the harness plate on Skein's back.
## Pure presentation (no damage, no input): the combat code calls deploy / retract / strike / set_charge.
## Every limb is a two-bone-plus-blade IK chain solved in this node's space with a fixed pole per limb
## (upper pair elbows up and out, lower pair elbows down and out), so the knees never flip.

signal struck(index: int, at: Vector3)

const MODEL_DIR: String = "res://assets/models/web_slinger/"
const SHADER: String = "res://assets/shaders/hero_armor.gdshader"
const LIMB_COUNT: int = 4
const L1: float = 0.72
const L2: float = 0.78
const L3: float = 0.60
const REACH: float = L1 + L2 + L3

## Hip socket local positions (match back_mount_lod0.glb), idle reach directions and elbow poles.
const HIPS: Array[Vector3] = [
	Vector3(-0.130, 0.066, -0.060), Vector3(0.130, 0.066, -0.060),
	Vector3(-0.106, -0.074, -0.060), Vector3(0.106, -0.074, -0.060),
]
const IDLE_DIRS: Array[Vector3] = [
	Vector3(-0.74, 0.44, -0.51), Vector3(0.74, 0.44, -0.51),
	Vector3(-0.70, -0.26, -0.66), Vector3(0.70, -0.26, -0.66),
]
const POLES: Array[Vector3] = [
	Vector3(-0.72, 0.62, -0.30), Vector3(0.72, 0.62, -0.30),
	Vector3(-0.72, -0.62, -0.30), Vector3(0.72, -0.62, -0.30),
]
const SIDES: Array[float] = [-1.0, 1.0, -1.0, 1.0]
const YSIGNS: Array[float] = [1.0, 1.0, -1.0, -1.0]

const IDLE_WRIST: float = 1.00
const WINDUP_S: float = 0.06
const HIT_S: float = 0.07
const RECOVER_S: float = 0.16
const STRIKE_S: float = WINDUP_S + HIT_S + RECOVER_S
const DEPLOY_K: float = 16.0
const RETRACT_K: float = 14.0
const CHARGE_K: float = 9.0
const RECOVER_K: float = 30.0
const DEPLOY_OVER: float = 1.07
const PAIR_STAGGER_S: float = 0.06
const HIDE_BELOW: float = 0.015
const SEAM_BASE: float = 0.08
const SEAM_MAX: float = 0.75

enum State { OFF, DEPLOYING, OUT, RETRACTING }

var _kit: HeroKitResource
var _built: bool = false
var _state: int = State.OFF

var _limbs: Array[Node3D] = []
var _uppers: Array[Node3D] = []
var _fores: Array[Node3D] = []
var _blades: Array[Node3D] = []
var _mount: Node3D
var _mats: Array[ShaderMaterial] = []

# Per-limb animation state (packed to keep the frame loop allocation-free).
var _open: PackedFloat64Array = PackedFloat64Array([0.0, 0.0, 0.0, 0.0])
var _delay: PackedFloat64Array = PackedFloat64Array([0.0, 0.0, 0.0, 0.0])
var _strike_t: PackedFloat64Array = PackedFloat64Array([-1.0, -1.0, -1.0, -1.0])
var _strike_heavy: PackedFloat64Array = PackedFloat64Array([0.0, 0.0, 0.0, 0.0])
var _strike_fired: PackedInt32Array = PackedInt32Array([0, 0, 0, 0])
var _strike_world: PackedVector3Array = PackedVector3Array()
var _strike_w: PackedVector3Array = PackedVector3Array()
var _strike_b: PackedVector3Array = PackedVector3Array()
var _wind_w: PackedVector3Array = PackedVector3Array()
var _wind_b: PackedVector3Array = PackedVector3Array()
var _fold_w: PackedVector3Array = PackedVector3Array()
var _fold_b: PackedVector3Array = PackedVector3Array()
var _sway_a: PackedVector3Array = PackedVector3Array()
var _sway_b: PackedVector3Array = PackedVector3Array()
var _idle_w: PackedVector3Array = PackedVector3Array()
var _idle_b: PackedVector3Array = PackedVector3Array()

var _time: float = 0.0
var _charge: float = 0.0
var _charge_target: float = 0.0
var _charge_applied: float = -1.0
var _glow_scale: float = 1.0
var _grit_emit: float = 1.0


func _ready() -> void:
	if _built:
		_hide_limbs()


func setup(kit: HeroKitResource) -> void:
	_kit = kit
	if _built:
		return
	_built = true
	physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_OFF
	_strike_world.resize(LIMB_COUNT)
	_strike_w.resize(LIMB_COUNT)
	_strike_b.resize(LIMB_COUNT)
	_wind_w.resize(LIMB_COUNT)
	_wind_b.resize(LIMB_COUNT)
	_fold_w.resize(LIMB_COUNT)
	_fold_b.resize(LIMB_COUNT)
	_sway_a.resize(LIMB_COUNT)
	_sway_b.resize(LIMB_COUNT)
	_idle_w.resize(LIMB_COUNT)
	_idle_b.resize(LIMB_COUNT)
	for i: int in LIMB_COUNT:
		var dir: Vector3 = (IDLE_DIRS[i] as Vector3).normalized()
		var a: Vector3 = dir.cross(Vector3.UP)
		if a.length_squared() < 0.001:
			a = dir.cross(Vector3.BACK)
		a = a.normalized()
		_sway_a[i] = a
		_sway_b[i] = dir.cross(a).normalized()
		_fold_w[i] = (HIPS[i] as Vector3) + Vector3(SIDES[i] * 0.40, YSIGNS[i] * 0.10, -0.20)
		_fold_b[i] = Vector3(SIDES[i] * 0.22, YSIGNS[i] * 0.92, -0.32).normalized()
		_idle_w[i] = HIPS[i]
		_idle_b[i] = dir
	# Harness plate between the shoulder blades stays on the suit.
	_mount = Identity.model(MODEL_DIR + "back_mount_lod0.glb", Vector3(0.28, 0.30, 0.06), Color(0.2, 0.22, 0.26))
	_mount.name = "BackMount"
	add_child(_mount)
	for i: int in LIMB_COUNT:
		var limb: Node3D = Identity.model(MODEL_DIR + "loom_limb_lod0.glb", Vector3(0.12, REACH, 0.12), Color(0.2, 0.22, 0.26))
		limb.name = "Limb%d" % i
		limb.position = HIPS[i]
		add_child(limb)
		_limbs.append(limb)
		_uppers.append(limb.find_child("Upper", true, false) as Node3D)
		_fores.append(limb.find_child("Fore", true, false) as Node3D)
		_blades.append(limb.find_child("Blade", true, false) as Node3D)
	_adopt(_mount)
	for limb: Node3D in _limbs:
		_adopt(limb)
	_dress_materials()
	_hide_limbs()
	set_process(false)


func _adopt(root: Node3D) -> void:
	for part: Node in root.find_children("*", "GeometryInstance3D", true, false):
		(part as GeometryInstance3D).physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_OFF
	_mats.append_array(SurfaceKit.dress(root, SHADER))


func _dress_materials() -> void:
	var grit: bool = GritConfig.flag("grit_palette.enabled", false)
	var grit_val: float = 1.0 if grit else 0.0
	var rough: float = clampf(GritConfig.num("grit_palette.armor_roughness", 0.76), 0.68, 0.85)
	var emit_scale: float = GritConfig.num("grit_palette.emissive_scale", 0.65) if grit else 1.0
	_glow_scale = emit_scale
	_grit_emit = lerpf(1.0, 0.62, grit_val)
	for mat: ShaderMaterial in _mats:
		if _kit != null:
			mat.set_shader_parameter("paint_primary", _kit.primary_color)
			mat.set_shader_parameter("paint_accent", _kit.accent_color)
			mat.set_shader_parameter("emissive_core", _kit.emissive_color)
		mat.set_shader_parameter("grit_amount", grit_val)
		mat.set_shader_parameter("roughness_base", rough if grit else 0.72)
		mat.set_shader_parameter("damage_wear", 0.22 if grit else 0.0)
	_apply_charge()


func _hide_limbs() -> void:
	for limb: Node3D in _limbs:
		if limb != null:
			limb.visible = false


func _apply_charge() -> void:
	var v: float = clampf(_charge, 0.0, 1.0)
	if absf(v - _charge_applied) < 0.0005:
		return
	_charge_applied = v
	var eased: float = v * v * (3.0 - 2.0 * v)
	var boost: float = lerpf(SEAM_BASE, SEAM_MAX, eased) * _glow_scale
	for mat: ShaderMaterial in _mats:
		mat.set_shader_parameter("glow_boost", boost)


func deploy() -> void:
	if not _built:
		return
	if _state == State.DEPLOYING or _state == State.OUT:
		return
	var from_off: bool = _state == State.OFF
	_state = State.DEPLOYING
	for i: int in LIMB_COUNT:
		_delay[i] = 0.0 if i < 2 else PAIR_STAGGER_S
		if from_off:
			_open[i] = 0.0
		_strike_t[i] = -1.0
		_strike_fired[i] = 0
	if from_off:
		_time = 0.0
	for limb: Node3D in _limbs:
		limb.visible = true
	set_process(true)


func retract() -> void:
	if not _built:
		return
	if _state == State.RETRACTING or _state == State.OFF:
		return
	_state = State.RETRACTING
	for i: int in LIMB_COUNT:
		_strike_t[i] = -1.0
	set_process(true)


func is_out() -> bool:
	return _state == State.DEPLOYING or _state == State.OUT


func set_charge(v: float) -> void:
	var t: float = clampf(v, 0.0, 1.0)
	if absf(t - _charge_target) < 0.0005:
		return
	_charge_target = t
	if not is_processing():
		_charge = t
		_apply_charge()


func strike(index: int, at: Vector3, heavy: bool) -> void:
	if index < 0 or index >= LIMB_COUNT or not _built:
		return
	if _state == State.OFF or _state == State.RETRACTING:
		return
	_strike_t[index] = 0.0
	_strike_world[index] = at
	_strike_heavy[index] = 1.0 if heavy else 0.0
	_strike_fired[index] = 0
	if not is_processing():
		set_process(true)


func tip(index: int) -> Vector3:
	if index < 0 or index >= LIMB_COUNT or not _built:
		return global_position
	var blade_node: Node3D = _blades[index]
	if blade_node == null:
		return global_position
	return blade_node.to_global(Vector3(0.0, L3, 0.0))


func _process(delta: float) -> void:
	if not _built:
		return
	_time += delta
	# Charge easing.
	if absf(_charge - _charge_target) > 0.0005:
		var ce: float = 1.0 - exp(-CHARGE_K * delta)
		_charge += (_charge_target - _charge) * ce
		_apply_charge()
	# Deploy / retract presence per limb.
	var hiding: bool = true
	match _state:
		State.DEPLOYING:
			var de: float = 1.0 - exp(-DEPLOY_K * delta)
			var all_settled: bool = true
			for i: int in LIMB_COUNT:
				if _delay[i] > 0.0:
					_delay[i] = maxf(0.0, _delay[i] - delta)
					all_settled = false
					continue
				var goal: float = DEPLOY_OVER if _open[i] < 1.0 else 1.0
				_open[i] += (goal - _open[i]) * de
				if _open[i] > 1.0005 or _delay[i] > 0.0:
					all_settled = false
			if all_settled:
				for i: int in LIMB_COUNT:
					_open[i] = 1.0
				_state = State.OUT
			hiding = false
		State.OUT:
			hiding = false
		State.RETRACTING:
			var re: float = 1.0 - exp(-RETRACT_K * delta)
			var still: bool = false
			for i: int in LIMB_COUNT:
				_open[i] += (0.0 - _open[i]) * re
				if _open[i] > HIDE_BELOW:
					still = true
				else:
					_open[i] = 0.0
			if still:
				hiding = false
			else:
				_state = State.OFF
				_hide_limbs()
				set_process(false)
				return
		_:
			_hide_limbs()
			set_process(false)
			return
	if hiding:
		return
	for i: int in LIMB_COUNT:
		_update_limb(i, delta)


## Returns true while the limb has an active strike animation. Fills _idle_w/_idle_b for i.
func _update_limb(i: int, delta: float) -> bool:
	var hip: Vector3 = HIPS[i]
	var dir: Vector3 = (IDLE_DIRS[i] as Vector3).normalized()
	var sa: Vector3 = _sway_a[i]
	var sb: Vector3 = _sway_b[i]
	var s1: float = sin(_time * 1.7 + float(i) * 1.9)
	var s2: float = cos(_time * 1.3 + float(i) * 2.3)
	var sway_dir: Vector3 = (dir + sa * (0.045 * s1) + sb * (0.040 * s2)).normalized()
	var idle_w: Vector3 = hip + sway_dir * (IDLE_WRIST + 0.045 * s2)
	var idle_b: Vector3 = (sway_dir + sb * (0.07 * sin(_time * 2.1 + float(i) * 1.3))).normalized()
	_idle_w[i] = idle_w
	_idle_b[i] = idle_b
	# Folded pose → idle pose (open can overshoot past 1 briefly).
	var o: float = _open[i]
	var w: Vector3
	var b: Vector3
	if o >= 1.0:
		if o > 1.0:
			var over: float = o - 1.0
			w = idle_w + (idle_w - _fold_w[i]) * over
			b = idle_b
		else:
			w = idle_w
			b = idle_b
	else:
		w = (_fold_w[i] as Vector3).lerp(idle_w, o)
		b = ((_fold_b[i] as Vector3) * (1.0 - o) + idle_b * o).normalized()
	var active: bool = false
	var st: float = _strike_t[i]
	if st >= 0.0:
		active = true
		st += delta
		var heavy: float = _strike_heavy[i]
		var target: Vector3 = to_local(_strike_world[i])
		var to_t: Vector3 = target - hip
		var dist: float = to_t.length()
		var u: Vector3 = to_t / dist if dist > 0.001 else Vector3(0.0, 0.0, -1.0)
		var r: float = clampf(dist - L3, 0.20, L1 + L2 - 0.006)
		var sw: Vector3 = hip + u * r
		var sv: Vector3 = target - sw
		var sb_dir: Vector3 = sv.normalized() if sv.length_squared() > 1e-6 else u
		_strike_w[i] = sw
		_strike_b[i] = sb_dir
		var pole: Vector3 = (POLES[i] as Vector3).normalized()
		var wind_w: Vector3 = hip + (idle_w - hip) * 0.90 + pole * (0.05 + 0.07 * heavy)
		var wind_b: Vector3 = (idle_b * 0.45 + pole * (0.85 + 0.45 * heavy) - u * (0.25 + 0.30 * heavy)).normalized()
		_wind_w[i] = wind_w
		_wind_b[i] = wind_b
		var hit_t: float = WINDUP_S + HIT_S
		if st >= hit_t and _strike_fired[i] == 0:
			# The frame that lands on (or crosses) the hit moment stops exactly on it.
			st = hit_t
			_strike_fired[i] = 1
			struck.emit(i, _strike_world[i])
		if st < WINDUP_S:
			var s_in: float = st / WINDUP_S
			s_in = s_in * s_in * (3.0 - 2.0 * s_in)
			w = idle_w.lerp(wind_w, s_in)
			b = (idle_b * (1.0 - s_in) + wind_b * s_in).normalized()
			_strike_t[i] = st
		elif st <= hit_t:
			var s_hit: float = clampf((st - WINDUP_S) / HIT_S, 0.0, 1.0)
			if s_hit >= 1.0 - 1e-5:
				# Hit frame: exact target pose.
				w = sw
				b = sb_dir
				_strike_t[i] = hit_t
			else:
				var e_hit: float = 1.0 - (1.0 - s_hit) * (1.0 - s_hit)
				w = wind_w.lerp(sw, e_hit)
				b = (wind_b * (1.0 - e_hit) + sb_dir * e_hit).normalized()
				var arc_axis: Vector3 = u.cross(pole)
				if arc_axis.length_squared() < 0.01:
					arc_axis = u.cross(Vector3.UP)
				arc_axis = arc_axis.normalized()
				if arc_axis.x * SIDES[i] < 0.0:
					arc_axis = -arc_axis
				var bow: float = sin(PI * s_hit)
				w += arc_axis * (bow * (0.07 + 0.20 * heavy))
				b = (b + arc_axis * (bow * (0.18 + 0.35 * heavy))).normalized()
				_strike_t[i] = st
		elif st < STRIKE_S:
			var rt: float = (st - WINDUP_S - HIT_S)
			var q: float = 1.0 - exp(-RECOVER_K * rt)
			w = sw.lerp(idle_w, q)
			b = (sb_dir * (1.0 - q) + idle_b * q).normalized()
			_strike_t[i] = st
		else:
			_strike_t[i] = -1.0
			active = false
	_solve_limb(i, hip, w, b)
	return active


func _solve_limb(i: int, hip: Vector3, wrist: Vector3, blade_dir: Vector3) -> void:
	var to_w: Vector3 = wrist - hip
	var rv: float = to_w.length()
	var min_r: float = absf(L1 - L2) + 0.02
	var max_r: float = L1 + L2 - 0.004
	rv = clampf(rv, min_r, max_r)
	var u: Vector3 = to_w / to_w.length() if to_w.length_squared() > 1e-8 else Vector3(0.0, 0.0, -1.0)
	var w_clamped: Vector3 = hip + u * rv
	var pole: Vector3 = (POLES[i] as Vector3).normalized()
	var n: Vector3 = pole - u * pole.dot(u)
	if n.length_squared() < 0.001:
		n = Vector3.BACK - u * Vector3.BACK.dot(u)
		if n.length_squared() < 0.001:
			n = Vector3.RIGHT - u * Vector3.RIGHT.dot(u)
	n = n.normalized()
	var a: float = (L1 * L1 - L2 * L2 + rv * rv) / (2.0 * rv)
	var h: float = sqrt(maxf(0.0, L1 * L1 - a * a))
	var elbow: Vector3 = hip + u * a + n * h
	var e1: Vector3 = elbow - hip
	if e1.length_squared() < 1e-8:
		e1 = u
	e1 = e1.normalized()
	var e2: Vector3 = w_clamped - elbow
	if e2.length_squared() < 1e-8:
		e2 = u
	e2 = e2.normalized()
	var bdir: Vector3 = blade_dir.normalized() if blade_dir.length_squared() > 1e-8 else e2
	# Stable limb-plane normal shared by all three segments (keeps the plates and pistons untwisted).
	var z_ref: Vector3 = e1.cross(e2)
	if z_ref.length_squared() < 0.02:
		z_ref = pole.cross(u)
		if z_ref.length_squared() < 0.02:
			z_ref = Vector3.BACK
	var b1: Basis = _basis_for(e1, z_ref)
	var b2: Basis = _basis_for(e2, z_ref)
	var b3: Basis = _basis_for(bdir, z_ref)
	_uppers[i].quaternion = b1.get_rotation_quaternion()
	_fores[i].quaternion = (b1.transposed() * b2).get_rotation_quaternion()
	_blades[i].quaternion = (b2.transposed() * b3).get_rotation_quaternion()


func _basis_for(y_dir: Vector3, z_ref: Vector3) -> Basis:
	var y: Vector3 = y_dir.normalized()
	var z: Vector3 = z_ref - y * z_ref.dot(y)
	if z.length_squared() < 1e-6:
		z = Vector3.BACK - y * Vector3.BACK.dot(y)
		if z.length_squared() < 1e-6:
			z = Vector3.RIGHT - y * Vector3.RIGHT.dot(y)
	z = z.normalized()
	var x: Vector3 = y.cross(z)
	return Basis(x, y, z)
