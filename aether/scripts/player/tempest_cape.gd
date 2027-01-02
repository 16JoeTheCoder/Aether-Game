class_name TempestCape
extends Node3D

## Tempest's heavy dark-crimson wool war cloak.
## 9x12 particle grid simulated on the CPU (fixed substeps, PBD constraint sweeps, heavy-wool damping, air drag
## from the body's real world velocity, capped fall lift, gusting wind, travelling waves, capsule
## collision against torso/head/arms/legs, behind-body barrier, ground plane). The 108 points are uploaded
## to a 9x12 RGBAF texture; a static 25x34 mesh does Catmull-Rom interpolation and normals in its vertex
## shader. The fur mantle roll is a static tube driven by a 15-point spline texture the same way.

const SHADER_PATH: String = "res://assets/shaders/tempest_cape.gdshader"

const COLS: int = 9
const ROWS: int = 12
const SUB: int = 3
const OUT_COLS: int = (COLS - 1) * SUB + 1
const OUT_ROWS: int = (ROWS - 1) * SUB + 1
const N_PART: int = COLS * ROWS
const N_VERT: int = OUT_COLS * OUT_ROWS

const ROLL_RINGS: int = 29
const ROLL_RADIAL: int = 10
const ROLL_CTRL: int = 15

const BONE_NAMES: Array[String] = [
	"spine_02", "spine_03", "neck_01", "Head", "pelvis",
	"thigh_l", "thigh_r", "calf_l", "calf_r", "foot_l", "foot_r",
	"upperarm_l", "upperarm_r", "lowerarm_l", "lowerarm_r", "hand_l", "hand_r",
	"clavicle_l", "clavicle_r",
]
const BONE_SPINE2: int = 0
const BONE_SPINE3: int = 1
const BONE_NECK: int = 2
const BONE_HEAD: int = 3
const BONE_PELVIS: int = 4
const BONE_THIGH_L: int = 5
const BONE_THIGH_R: int = 6
const BONE_CALF_L: int = 7
const BONE_CALF_R: int = 8
const BONE_FOOT_L: int = 9
const BONE_FOOT_R: int = 10
const BONE_UARM_L: int = 11
const BONE_UARM_R: int = 12
const BONE_LARM_L: int = 13
const BONE_LARM_R: int = 14
const BONE_HAND_L: int = 15
const BONE_HAND_R: int = 16
const BONE_COUNT: int = 19

const SUBSTEP: float = 1.0 / 50.0
const MAX_SUBSTEPS: int = 2
const MAX_STEP_M: float = 1.0
const TELEPORT_M: float = 4.0
const FAR_M: float = 90.0
const FAR_INTERVAL: float = 0.05
const GUST_LIFE: float = 0.45
const MAX_REL_SPEED: float = 16.0
const WAVE_TURN: float = 1.5707963 * 2.0  # 1.5 waves along the length

var _animator: Node3D
var _skeleton: Skeleton3D
var _active: bool = false
var _ready_done: bool = false
var _rig_ok: bool = false

# Tunables (GritConfig.tempest.*)
var _length: float = 1.05
var _hem_half: float = 0.575
var _gravity: float = 12.0
var _drag_lin: float = 2.2
var _drag_quad: float = 0.010
var _wind_strength: float = 0.70
var _wind_turb: float = 0.55
var _flutter: float = 8.0
var _flutter_freq: float = 11.0
var _spread: float = 10.0
var _wool_damp: float = 3.5
var _stiffness: float = 1.0
var _margin: float = 0.018
var _gust_radius: float = 3.6
var _shape_memory: float = 1.0

# Cloth state (positions are in the root-translating simulation frame: world = _sim_o + _pos)
var _pos: PackedVector3Array = PackedVector3Array()
var _prev: PackedVector3Array = PackedVector3Array()
var _vel: PackedVector3Array = PackedVector3Array()
var _far_pos: PackedVector3Array = PackedVector3Array()
var _rest_local: PackedVector3Array = PackedVector3Array()
var _row_frac: PackedFloat32Array = PackedFloat32Array()
var _lat_t: PackedFloat32Array = PackedFloat32Array()
var _wave_env: PackedFloat32Array = PackedFloat32Array()
var _hem_env: PackedFloat32Array = PackedFloat32Array()
var _lat_env: PackedFloat32Array = PackedFloat32Array()
var _cph: PackedFloat32Array = PackedFloat32Array()
var _phase: PackedFloat32Array = PackedFloat32Array()
var _col_phase: PackedFloat32Array = PackedFloat32Array()
var _shape_k: PackedFloat32Array = PackedFloat32Array()
var _pin_local: PackedVector3Array = PackedVector3Array()
## Bones in skeleton space as they were last drawn.
var _pose_at: PackedVector3Array = PackedVector3Array()
var _pose_chest: Transform3D = Transform3D.IDENTITY

# Constraints
var _con_a: PackedInt32Array = PackedInt32Array()
var _con_b: PackedInt32Array = PackedInt32Array()
var _con_rest: PackedFloat32Array = PackedFloat32Array()
var _con_ka: PackedFloat32Array = PackedFloat32Array()
var _con_kb: PackedFloat32Array = PackedFloat32Array()
var _con_stiff: PackedFloat32Array = PackedFloat32Array()
var _con_count: int = 0
var _con_vert_start: int = 0
var _con_horiz_start: int = 0
var _solver_order: PackedInt32Array = PackedInt32Array()
var _set_ground: Dictionary = {}
var _set_air: Dictionary = {}
var _cur_air: bool = false
var _air_mode_set: bool = false

# Rig cache
var _bone_idx: PackedInt32Array = PackedInt32Array()
var _bp: PackedVector3Array = PackedVector3Array()
var _rest_chest_basis: Basis = Basis.IDENTITY
var _chest_o: Vector3 = Vector3.ZERO
var _chest_rel: Vector3 = Vector3.ZERO
var _chest_b: Basis = Basis.IDENTITY
var _ax_l: Vector3 = Vector3.RIGHT
var _ax_u: Vector3 = Vector3.UP
var _ax_f: Vector3 = Vector3.BACK
var _captured: bool = false

# Collision capsules
var _cap_a: PackedVector3Array = PackedVector3Array()
var _cap_b: PackedVector3Array = PackedVector3Array()
var _cap_ab: PackedVector3Array = PackedVector3Array()
var _cap_inv: PackedFloat32Array = PackedFloat32Array()
var _cap_r: PackedFloat32Array = PackedFloat32Array()
var _cap_c: PackedVector3Array = PackedVector3Array()
var _cap_rr2: PackedFloat32Array = PackedFloat32Array()
var _cap_n: int = 0
var _cap_parts: Array[PackedInt32Array] = []
var _ground_y: float = -1.0e9

# Simulation clock, translating frame and gusts
var _accum: float = 0.0
var _time: float = 0.0
var _sim_o: Vector3 = Vector3.ZERO
var _last_anchor: Vector3 = Vector3.ZERO
var _frame_vel: Vector3 = Vector3.ZERO
var _phys_prev_o: Vector3 = Vector3.ZERO
var _frame_vel_prev: Vector3 = Vector3.ZERO
var _frame_accel: Vector3 = Vector3.ZERO
var _anchor_vy: float = 0.0
var _anchor_hspeed: float = 0.0
var _height_cap_y: float = 1.0e9
var _settle: float = 0.0
var _wind_now: Vector3 = Vector3.ZERO
var _turb_now: float = 0.55
var _need_reset: bool = true
var _lift_cap: bool = true
var _gusts_from: Array[Vector3] = []
var _gusts_strength: Array[float] = []
var _gusts_age: Array[float] = []

# Rendering
var _mi: MeshInstance3D
var _mesh: ArrayMesh
var _mat: ShaderMaterial
var _fur_mat: ShaderMaterial
var _bronze_mat: StandardMaterial3D
var _clasp_l: MeshInstance3D
var _clasp_r: MeshInstance3D
var _clasp_mesh: ArrayMesh
var _sim_tex: ImageTexture
var _sim_img: Image
var _roll_tex: ImageTexture
var _roll_img: Image
var _tex_floats: PackedFloat32Array = PackedFloat32Array()
var _roll_floats: PackedFloat32Array = PackedFloat32Array()
var _storm: float = 0.0
var _grit: float = 0.0

# Measurement
var _perf_ms: float = 0.0
var _perf_frames: int = 0
var _far_timer: float = 0.0
var _was_far: bool = false
var _sim_t: float = 0.0


func _ready() -> void:
	physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_OFF
	process_mode = Node.PROCESS_MODE_PAUSABLE
	process_priority = 100


## Wires the cloak to the rig. Safe on a dedicated server or headless (does nothing there).
func setup(animator: Node3D, skeleton: Skeleton3D) -> void:
	_ready_done = true
	_animator = animator
	_skeleton = skeleton
	if NetManager.is_dedicated() or DisplayServer.get_name() == "headless":
		_active = false
		return
	if skeleton == null or animator == null:
		_active = false
		return
	_resolve_bones()
	if _bone_idx.size() != BONE_COUNT:
		_active = false
		return
	_load_tunables()
	_build_cloth_arrays()
	_build_cap_parts()
	_build_mesh()
	_build_roll_mesh()
	_build_clasps()
	_apply_look()
	if not GameEvents.grit_config_reloaded.is_connected(_apply_look):
		GameEvents.grit_config_reloaded.connect(_apply_look)
	if not skeleton.skeleton_updated.is_connected(_on_skeleton_updated):
		skeleton.skeleton_updated.connect(_on_skeleton_updated)
	physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_OFF
	_active = true
	_capture_rig()
	_sim_o = _chest_o
	_phys_prev_o = _animator.global_position
	_need_reset = true
	_settle = 0.18
	_place_rest()


func is_active() -> bool:
	return _active


func set_storm(amount: float) -> void:
	_storm = clampf(amount, 0.0, 1.0)
	if _mat != null:
		_mat.set_shader_parameter("storm", _storm)


func gust(from: Vector3, strength: float) -> void:
	if not _active or strength <= 0.0:
		return
	_gusts_from.append(from)
	_gusts_strength.append(strength)
	_gusts_age.append(0.0)


func reset() -> void:
	if not _active:
		return
	_need_reset = true
	_settle = 0.18
	_capture_rig()
	_place_rest()


## Average cost of the last frames in milliseconds (simulation + texture upload + clasps).
func get_cost_ms() -> float:
	return _perf_ms


# ---------------------------------------------------------------- tunables & setup

func _load_tunables() -> void:
	_length = clampf(GritConfig.tempest_num("tempest_cape_length", 1.05), 0.6, 1.4)
	_hem_half = clampf(GritConfig.tempest_num("tempest_cape_hem_width", 1.15), 0.8, 1.5) * 0.5
	_gravity = clampf(GritConfig.tempest_num("tempest_cape_gravity", 12.0), 4.0, 20.0)
	_drag_lin = clampf(GritConfig.tempest_num("tempest_cape_drag_linear", 2.2), 0.0, 5.0)
	_drag_quad = clampf(GritConfig.tempest_num("tempest_cape_drag_quad", 0.010), 0.0, 0.12)
	_wind_strength = clampf(GritConfig.tempest_num("tempest_cape_wind", 0.70), 0.0, 3.0)
	_wind_turb = clampf(GritConfig.tempest_num("tempest_cape_wind_turbulence", 0.55), 0.0, 3.0)
	_flutter = clampf(GritConfig.tempest_num("tempest_cape_flutter", 8.0), 0.0, 40.0)
	_flutter_freq = clampf(GritConfig.tempest_num("tempest_cape_flutter_freq", 11.0), 2.0, 20.0)
	_spread = clampf(GritConfig.tempest_num("tempest_cape_spread", 10.0), 0.0, 24.0)
	_wool_damp = clampf(GritConfig.tempest_num("tempest_cape_wool_damping", 3.5), 0.0, 14.0)
	_stiffness = clampf(GritConfig.tempest_num("tempest_cape_stiffness", 1.0), 0.3, 1.5)
	_margin = clampf(GritConfig.tempest_num("tempest_cape_collision_margin", 0.018), 0.004, 0.06)
	_gust_radius = clampf(GritConfig.tempest_num("tempest_cape_gust_radius_m", 3.6), 1.0, 12.0)
	_shape_memory = clampf(GritConfig.tempest_num("tempest_cape_shape_memory", 1.0), 0.0, 2.0)


func _apply_look() -> void:
	_grit = 1.0 if GritConfig.flag("grit_palette.enabled", false) else 0.0
	if _mat != null:
		_mat.set_shader_parameter("grit_amount", _grit)
		_mat.set_shader_parameter("storm", _storm)
	if _fur_mat != null:
		_fur_mat.set_shader_parameter("grit_amount", _grit)
	if _ready_done:
		_load_tunables()


func _resolve_bones() -> void:
	_bone_idx = PackedInt32Array()
	for nm: String in BONE_NAMES:
		_bone_idx.append(_skeleton.find_bone(nm))
	_bp.resize(BONE_COUNT)
	for i: int in BONE_COUNT:
		_bp[i] = Vector3.ZERO
	var sp3: int = _bone_idx[BONE_SPINE3]
	_rig_ok = sp3 >= 0
	_rest_chest_basis = _skeleton.get_bone_global_rest(sp3).basis if _rig_ok else Basis.IDENTITY


func _build_cloth_arrays() -> void:
	_pos.resize(N_PART)
	_prev.resize(N_PART)
	_vel.resize(N_PART)
	_far_pos.resize(N_PART)
	_rest_local.resize(N_PART)
	_row_frac.resize(N_PART)
	_lat_t.resize(N_PART)
	_wave_env.resize(N_PART)
	_hem_env.resize(N_PART)
	_lat_env.resize(N_PART)
	_cph.resize(N_PART)
	_phase.resize(N_PART)
	_shape_k.resize(N_PART)
	_pin_local.resize(COLS)
	_pin_local.fill(Vector3.ZERO)
	_col_phase.resize(COLS)
	for c: int in COLS:
		_col_phase[c] = sin(float(c) * 1.9) * 0.35 + float(c) * 0.12
	var top_half: float = 0.205
	var top_up: float = 0.122
	for r: int in ROWS:
		var u: float = float(r) / float(ROWS - 1)
		var halfw: float = lerpf(top_half, _hem_half, pow(u, 1.08))
		var fold_env: float = smoothstep(0.0, 0.16, u) * (1.0 - 0.25 * u)
		for c: int in COLS:
			var i0: int = r * COLS + c
			_row_frac[i0] = u
			var t: float = (float(c) / float(COLS - 1)) * 2.0 - 1.0
			_lat_t[i0] = t
			_wave_env[i0] = u * u * (0.25 + 0.75 * u)
			_hem_env[i0] = u * u * u
			_lat_env[i0] = t * pow(u, 1.25)
			_cph[i0] = _col_phase[c]
			var x: float = t * halfw
			var y: float = top_up - u * _length - 0.022 * t * t * (1.0 - u)
			var z_back: float = 0.135 - 0.048 * t * t * (1.0 - u) + 0.055 * u + 0.035 * sin(u * PI)
			var fold: float = (0.022 + 0.014 * u) * fold_env * cos(t * PI * 4.0 + 0.6 + 1.6 * u)
			fold += 0.009 * sin(t * PI * 7.0 + 2.1 * u) * fold_env
			_rest_local[i0] = Vector3(x, y, -z_back + fold)
			_phase[i0] = float(i0) * 1.618 + sin(float(i0) * 0.77) * 2.0
			var sk: float = 0.0
			if r == 1:
				sk = 6.0
			elif r == 2:
				sk = 1.5
			_shape_k[i0] = sk * _shape_memory
	# Two solver sets: grounded/run keeps shear threads (stops the sheet rolling up behind the shoulders);
	# flight keeps light shear to prevent wrap/crumple while rooted vertical sweeps preserve exact length at boost.
	_set_ground = _build_set(0.32, false, 1)
	_set_air = _build_set(0.14, true, 2)
	_apply_solver_set(false)

func _set_add(a: Array[int], b: Array[int], rest: Array[float], ka: Array[float], kb: Array[float], st: Array[float], ia: int, ib: int, stiff: float, rooted: bool) -> void:
	var a_free: bool = ia >= COLS
	var b_free: bool = ib >= COLS
	if not a_free and not b_free:
		return
	var d: Vector3 = _rest_local[ib] - _rest_local[ia]
	a.append(ia)
	b.append(ib)
	rest.append(d.length())
	st.append(stiff)
	if rooted:
		ka.append(0.0)
		kb.append(1.0)
	elif a_free and b_free:
		ka.append(0.5)
		kb.append(0.5)
	elif a_free:
		ka.append(1.0)
		kb.append(0.0)
	else:
		ka.append(0.0)
		kb.append(1.0)


func _build_set(shear_stiff: float, rooted_vertical: bool, iterations: int) -> Dictionary:
	var a: Array[int] = []
	var b: Array[int] = []
	var rest: Array[float] = []
	var ka: Array[float] = []
	var kb: Array[float] = []
	var st: Array[float] = []
	if shear_stiff > 0.0:
		for r: int in ROWS - 1:
			for c: int in COLS - 1:
				var i: int = r * COLS + c
				_set_add(a, b, rest, ka, kb, st, i, i + COLS + 1, shear_stiff, false)
				_set_add(a, b, rest, ka, kb, st, i + 1, i + COLS, shear_stiff, false)
	var h_start: int = a.size()
	for r: int in ROWS:
		for c: int in COLS - 1:
			_set_add(a, b, rest, ka, kb, st, r * COLS + c, r * COLS + c + 1, 1.0, false)
	var v_start: int = a.size()
	for r: int in ROWS - 1:
		for c: int in COLS:
			_set_add(a, b, rest, ka, kb, st, r * COLS + c, (r + 1) * COLS + c, 1.0, rooted_vertical)
	var n: int = a.size()
	var order: Array[int] = []
	if rooted_vertical:
		for it: int in iterations:
			if it % 2 == 0:
				for k: int in range(h_start, v_start):
					order.append(k)
			else:
				for k: int in range(v_start - 1, h_start - 1, -1):
					order.append(k)
			for k: int in range(v_start, n):
				order.append(k)
		for k: int in range(v_start, n):
			order.append(k)
	else:
		for it: int in iterations:
			for k: int in range(0, h_start):
				order.append(k)
			for k: int in range(h_start, v_start):
				order.append(k)
			for k: int in range(v_start, n):
				order.append(k)
		for k: int in range(v_start, n):
			order.append(k)
	return {
		"a": PackedInt32Array(a), "b": PackedInt32Array(b), "rest": PackedFloat32Array(rest),
		"ka": PackedFloat32Array(ka), "kb": PackedFloat32Array(kb), "stiff": PackedFloat32Array(st),
		"order": PackedInt32Array(order), "h_start": h_start, "v_start": v_start, "count": n,
	}


func _apply_solver_set(air: bool) -> void:
	if _cur_air == air and _con_count > 0:
		return
	_cur_air = air
	var d: Dictionary = _set_air if air else _set_ground
	_con_a = d["a"] as PackedInt32Array
	_con_b = d["b"] as PackedInt32Array
	_con_rest = d["rest"] as PackedFloat32Array
	_con_ka = d["ka"] as PackedFloat32Array
	_con_kb = d["kb"] as PackedFloat32Array
	_con_stiff = d["stiff"] as PackedFloat32Array
	_solver_order = d["order"] as PackedInt32Array
	_con_horiz_start = int(d["h_start"])
	_con_vert_start = int(d["v_start"])
	_con_count = int(d["count"])

## Which particles each collision capsule is allowed to test (anatomy coarse phase, built once).
func _build_cap_parts() -> void:
	_cap_parts = []
	for ci: int in 12:
		var list: PackedInt32Array = PackedInt32Array()
		var rlo: int = 1
		var rhi: int = 11
		match ci:
			0: rlo = 1; rhi = 8
			1, 11: rlo = 1; rhi = 6
			2: rlo = 1; rhi = 3
			3, 4: rlo = 4; rhi = 11
			5, 6: rlo = 6; rhi = 11
			_: rlo = 1; rhi = 9
		for r: int in range(rlo, rhi + 1):
			for c: int in COLS:
				if ci >= 7 and ci <= 10 and r >= 4 and c > 1 and c < COLS - 2:
					continue
				list.append(r * COLS + c)
		_cap_parts.append(list)


# ---------------------------------------------------------------- mesh build

func _make_sim_texture() -> void:
	_tex_floats.resize(N_PART * 4)
	for i: int in N_PART:
		var r: int = i / COLS
		var c: int = i % COLS
		var v: Vector3 = Vector3(float(c) * 0.05, -float(r) * 0.1, -0.1)
		_tex_floats[i * 4] = v.x
		_tex_floats[i * 4 + 1] = v.y
		_tex_floats[i * 4 + 2] = v.z
		_tex_floats[i * 4 + 3] = 1.0
	_sim_img = Image.create_from_data(COLS, ROWS, false, Image.FORMAT_RGBAF, _tex_floats.to_byte_array())
	_sim_tex = ImageTexture.create_from_image(_sim_img)


func _make_roll_texture() -> void:
	_roll_floats.resize(16 * 4)
	for i: int in 16:
		_roll_floats[i * 4] = 0.0
		_roll_floats[i * 4 + 1] = 0.1
		_roll_floats[i * 4 + 2] = 0.0
		_roll_floats[i * 4 + 3] = 1.0
	_roll_img = Image.create_from_data(16, 1, false, Image.FORMAT_RGBAF, _roll_floats.to_byte_array())
	_roll_tex = ImageTexture.create_from_image(_roll_img)


func _build_mesh() -> void:
	_make_sim_texture()
	_mesh = ArrayMesh.new()
	var verts: PackedVector3Array = PackedVector3Array()
	verts.resize(N_VERT)
	var norms: PackedVector3Array = PackedVector3Array()
	norms.resize(N_VERT)
	norms.fill(Vector3(0, 0, -1))
	var uvs: PackedVector2Array = PackedVector2Array()
	uvs.resize(N_VERT)
	for orow: int in OUT_ROWS:
		for oc: int in OUT_COLS:
			uvs[orow * OUT_COLS + oc] = Vector2(float(oc) / float(OUT_COLS - 1), float(orow) / float(OUT_ROWS - 1))
	var indices: PackedInt32Array = PackedInt32Array()
	indices.resize((OUT_COLS - 1) * (OUT_ROWS - 1) * 6)
	var k: int = 0
	for orow: int in OUT_ROWS - 1:
		for oc: int in OUT_COLS - 1:
			var a: int = orow * OUT_COLS + oc
			var b: int = a + 1
			var c: int = a + OUT_COLS
			var d: int = c + 1
			indices[k] = a; indices[k + 1] = c; indices[k + 2] = b
			k += 3
			indices[k] = b; indices[k + 1] = c; indices[k + 2] = d
			k += 3
	var arr: Array = []
	arr.resize(Mesh.ARRAY_MAX)
	arr[Mesh.ARRAY_VERTEX] = verts
	arr[Mesh.ARRAY_NORMAL] = norms
	arr[Mesh.ARRAY_TEX_UV] = uvs
	arr[Mesh.ARRAY_INDEX] = indices
	_mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
	_mat = ShaderMaterial.new()
	if ResourceLoader.exists(SHADER_PATH):
		_mat.shader = load(SHADER_PATH) as Shader
	_mat.set_shader_parameter("mode", 0.0)
	_mat.set_shader_parameter("sim_tex", _sim_tex)
	_mat.set_shader_parameter("sim_size", Vector2(float(COLS), float(ROWS)))
	_mat.set_shader_parameter("storm", _storm)
	_mat.set_shader_parameter("grit_amount", _grit)
	_mesh.surface_set_material(0, _mat)

	_mi = MeshInstance3D.new()
	_mi.name = "TempestCapeMesh"
	_mi.mesh = _mesh
	_mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	_mi.top_level = true
	_mi.physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_OFF
	_mi.custom_aabb = AABB(Vector3(-2.6, -2.9, -2.9), Vector3(5.2, 5.2, 5.2))
	add_child(_mi)
	_mi.global_transform = Transform3D.IDENTITY
	_mi.visible = false


func _build_roll_mesh() -> void:
	_make_roll_texture()
	var rv: int = ROLL_RINGS * ROLL_RADIAL
	var verts: PackedVector3Array = PackedVector3Array()
	verts.resize(rv)
	var norms: PackedVector3Array = PackedVector3Array()
	norms.resize(rv)
	norms.fill(Vector3.UP)
	var uvs: PackedVector2Array = PackedVector2Array()
	uvs.resize(rv)
	var cols: PackedColorArray = PackedColorArray()
	cols.resize(rv)
	for i: int in ROLL_RINGS:
		for j: int in ROLL_RADIAL:
			var k: int = i * ROLL_RADIAL + j
			uvs[k] = Vector2(float(i) / float(ROLL_RINGS - 1), float(j) / float(ROLL_RADIAL))
			var n: float = 0.5 + 0.5 * sin(float(i) * 2.17 + float(j) * 1.9) * sin(float(i) * 0.73 - float(j) * 0.61 + 1.0)
			cols[k] = Color(0.72 + 0.42 * n, 0.66 + 0.38 * n, 0.60 + 0.34 * n)
	var indices: PackedInt32Array = PackedInt32Array()
	indices.resize((ROLL_RINGS - 1) * ROLL_RADIAL * 6)
	var k2: int = 0
	for i: int in ROLL_RINGS - 1:
		for j: int in ROLL_RADIAL:
			var a: int = i * ROLL_RADIAL + j
			var b: int = i * ROLL_RADIAL + (j + 1) % ROLL_RADIAL
			var c: int = (i + 1) * ROLL_RADIAL + j
			var d: int = (i + 1) * ROLL_RADIAL + (j + 1) % ROLL_RADIAL
			indices[k2] = a; indices[k2 + 1] = c; indices[k2 + 2] = b
			k2 += 3
			indices[k2] = b; indices[k2 + 1] = c; indices[k2 + 2] = d
			k2 += 3
	var arr: Array = []
	arr.resize(Mesh.ARRAY_MAX)
	arr[Mesh.ARRAY_VERTEX] = verts
	arr[Mesh.ARRAY_NORMAL] = norms
	arr[Mesh.ARRAY_TEX_UV] = uvs
	arr[Mesh.ARRAY_COLOR] = cols
	arr[Mesh.ARRAY_INDEX] = indices
	_mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
	_fur_mat = ShaderMaterial.new()
	if ResourceLoader.exists(SHADER_PATH):
		_fur_mat.shader = load(SHADER_PATH) as Shader
	_fur_mat.set_shader_parameter("mode", 1.0)
	_fur_mat.set_shader_parameter("roll_tex", _roll_tex)
	_fur_mat.set_shader_parameter("grit_amount", _grit)
	_fur_mat.set_shader_parameter("roll_up", Vector3.UP)
	_fur_mat.set_shader_parameter("roll_alt", Vector3.BACK)
	_mesh.surface_set_material(1, _fur_mat)


func _build_clasps() -> void:
	_clasp_mesh = _make_clasp_mesh()
	_bronze_mat = StandardMaterial3D.new()
	_bronze_mat.albedo_color = Color(0.29, 0.185, 0.082)
	_bronze_mat.metallic = 0.82
	_bronze_mat.roughness = 0.70
	_bronze_mat.metallic_specular = 0.25
	_clasp_mesh.surface_set_material(0, _bronze_mat)
	_clasp_l = MeshInstance3D.new()
	_clasp_l.name = "TempestCapeClaspL"
	_clasp_l.mesh = _clasp_mesh
	_clasp_l.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	_clasp_l.physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_OFF
	_clasp_r = _clasp_l.duplicate() as MeshInstance3D
	_clasp_r.name = "TempestCapeClaspR"
	_mi.add_child(_clasp_l)
	_mi.add_child(_clasp_r)


func _make_clasp_mesh() -> ArrayMesh:
	# Lathed dark-bronze shoulder brooch: domed boss, raised rim, shallow dish back.
	var profile: Array[Vector2] = [
		Vector2(0.0, 0.0140), Vector2(0.007, 0.0136), Vector2(0.015, 0.0122), Vector2(0.023, 0.0094),
		Vector2(0.029, 0.0064), Vector2(0.033, 0.0084), Vector2(0.038, 0.0078), Vector2(0.042, 0.0046),
		Vector2(0.042, 0.0006), Vector2(0.038, -0.0030), Vector2(0.028, -0.0040),
	]
	var radial: int = 20
	var verts: PackedVector3Array = PackedVector3Array()
	var norms: PackedVector3Array = PackedVector3Array()
	var uvs: PackedVector2Array = PackedVector2Array()
	var indices: PackedInt32Array = PackedInt32Array()
	var rings: int = profile.size()
	verts.append(Vector3(0.0, 0.0, profile[0].y))
	norms.append(Vector3(0.0, 0.0, 1.0))
	uvs.append(Vector2(0.5, 0.5))
	for ri: int in range(1, rings):
		var pr: Vector2 = profile[ri]
		var p0: Vector2 = profile[ri - 1]
		var p1: Vector2 = profile[mini(ri + 1, rings - 1)]
		var tang: Vector2 = p1 - p0
		var nx: float = -tang.y
		var nz: float = tang.x
		var nl: float = sqrt(nx * nx + nz * nz)
		if nl < 1e-6:
			nx = 1.0; nz = 0.0; nl = 1.0
		nx /= nl; nz /= nl
		for j: int in radial:
			var a: float = float(j) / float(radial) * TAU
			var ca: float = cos(a)
			var sa: float = sin(a)
			verts.append(Vector3(pr.x * ca, pr.x * sa, pr.y))
			norms.append(Vector3(nx * ca, nx * sa, nz).normalized())
			uvs.append(Vector2(0.5 + 0.5 * ca * pr.x / 0.042, 0.5 + 0.5 * sa * pr.x / 0.042))
	for j: int in radial:
		var a_i: int = 1 + j
		var b_i: int = 1 + (j + 1) % radial
		indices.append(0); indices.append(b_i); indices.append(a_i)
	for ri: int in range(1, rings - 1):
		var base: int = 1 + (ri - 1) * radial
		var nxt: int = base + radial
		for j: int in radial:
			var j2: int = (j + 1) % radial
			var a_i: int = base + j
			var b_i: int = base + j2
			var c_i: int = nxt + j
			var d_i: int = nxt + j2
			indices.append(a_i); indices.append(c_i); indices.append(b_i)
			indices.append(b_i); indices.append(c_i); indices.append(d_i)
	var arr: Array = []
	arr.resize(Mesh.ARRAY_MAX)
	arr[Mesh.ARRAY_VERTEX] = verts
	arr[Mesh.ARRAY_NORMAL] = norms
	arr[Mesh.ARRAY_TEX_UV] = uvs
	arr[Mesh.ARRAY_INDEX] = indices
	var mesh: ArrayMesh = ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
	return mesh


# ---------------------------------------------------------------- rig

## The final pose, with the lean of flight and leap in it, can only be read here: the skeleton takes its modifiers'
## work back right after this signal, so a later read shows a body that is not where it is drawn.
func _on_skeleton_updated() -> void:
	_read_pose()


func _read_pose() -> void:
	_pose_at.resize(BONE_COUNT)
	for i: int in BONE_COUNT:
		if _bone_idx[i] >= 0:
			_pose_at[i] = _skeleton.get_bone_global_pose(_bone_idx[i]).origin
	_pose_chest = _skeleton.get_bone_global_pose(_bone_idx[BONE_SPINE3])


func _capture_rig() -> void:
	if _skeleton == null or _skeleton.find_bone("spine_03") < 0:
		_rig_ok = false
		return
	# Where the body is DRAWN: between two physics ticks that is up to half a metre behind the raw position in a boost.
	var at: Transform3D = _skeleton.get_global_transform_interpolated()
	if _pose_at.is_empty():
		_read_pose()
	for i: int in BONE_COUNT:
		if _bone_idx[i] >= 0:
			_bp[i] = at * _pose_at[i]
	var pose: Transform3D = _pose_chest
	_chest_o = at * pose.origin
	var delta: Basis = pose.basis * _rest_chest_basis.inverse()
	_chest_b = at.basis * delta
	_ax_l = _chest_b.x.normalized()
	_ax_u = _chest_b.y.normalized()
	_ax_f = _chest_b.z.normalized()
	_chest_b = Basis(_ax_l, _ax_u, _ax_f)
	_update_capsules()
	_update_ground()
	_captured = true


func _update_capsules() -> void:
	# 0 lower torso, 1 chest, 2 head, 3/4 thighs, 5/6 calves, 7/8 upper arms, 9/10 forearms, 11 shoulder blades.
	_cap_n = 0
	_cap_a.resize(12); _cap_b.resize(12); _cap_ab.resize(12); _cap_inv.resize(12)
	_cap_r.resize(12); _cap_c.resize(12); _cap_rr2.resize(12)
	var pv: Vector3 = _bp[BONE_PELVIS]
	var s2: Vector3 = _bp[BONE_SPINE2]
	var s3: Vector3 = _bp[BONE_SPINE3]
	var nk: Vector3 = _bp[BONE_NECK]
	var hd: Vector3 = _bp[BONE_HEAD]
	_add_capsule(pv, s2, 0.178)
	_add_capsule(s2, s3 + _ax_u * 0.10, 0.198)
	_add_capsule(nk, hd + _ax_u * 0.08, 0.132)
	_add_capsule(_bp[BONE_THIGH_L], _bp[BONE_CALF_L], 0.092)
	_add_capsule(_bp[BONE_THIGH_R], _bp[BONE_CALF_R], 0.092)
	_add_capsule(_bp[BONE_CALF_L], _bp[BONE_FOOT_L], 0.072)
	_add_capsule(_bp[BONE_CALF_R], _bp[BONE_FOOT_R], 0.072)
	_add_capsule(_bp[BONE_UARM_L], _bp[BONE_LARM_L], 0.078)
	_add_capsule(_bp[BONE_UARM_R], _bp[BONE_LARM_R], 0.078)
	_add_capsule(_bp[BONE_LARM_L], _bp[BONE_HAND_L], 0.062)
	_add_capsule(_bp[BONE_LARM_R], _bp[BONE_HAND_R], 0.062)
	_add_capsule(_bp[BONE_UARM_R] + _ax_u * 0.06, _bp[BONE_UARM_L] + _ax_u * 0.06, 0.150)


func _add_capsule(a: Vector3, b: Vector3, r: float) -> void:
	var i: int = _cap_n
	_cap_n += 1
	var ab: Vector3 = b - a
	_cap_a[i] = a
	_cap_b[i] = b
	_cap_ab[i] = ab
	var l2: float = ab.length_squared()
	_cap_inv[i] = 1.0 / l2 if l2 > 1e-6 else 0.0
	var rr: float = r + _margin
	_cap_r[i] = rr
	_cap_c[i] = (a + b) * 0.5
	var half: float = ab.length() * 0.5 + rr
	_cap_rr2[i] = half * half


func _update_ground() -> void:
	_ground_y = -1.0e9
	if not _rig_ok or _bp[BONE_FOOT_L] == Vector3.ZERO:
		return
	var lowest: float = minf(_bp[BONE_FOOT_L].y, _bp[BONE_FOOT_R].y)
	var world: World3D = get_world_3d()
	if world != null:
		var space: PhysicsDirectSpaceState3D = world.direct_space_state
		if space != null:
			var from: Vector3 = Vector3((_bp[BONE_FOOT_L].x + _bp[BONE_FOOT_R].x) * 0.5, lowest + 0.25, (_bp[BONE_FOOT_L].z + _bp[BONE_FOOT_R].z) * 0.5)
			var q: PhysicsRayQueryParameters3D = PhysicsRayQueryParameters3D.create(from, from + Vector3(0.0, -2.2, 0.0), 1)
			q.collide_with_areas = false
			var hit: Dictionary = space.intersect_ray(q)
			if not hit.is_empty():
				_ground_y = (hit["position"] as Vector3).y + 0.005
				return
	if lowest < 0.30:
		_ground_y = 0.0


# ---------------------------------------------------------------- reset / rest

func _place_rest() -> void:
	if _animator != null and _animator.is_inside_tree():
		_sim_o = _animator.get_global_transform_interpolated().origin
	_phys_prev_o = _animator.global_position
	_chest_rel = _chest_o - _sim_o
	_sync_pins()
	# Hang the rest shape straight down in world gravity behind the pinned shoulder row (_rest_local.z < 0 = behind).
	var lat: Vector3 = _ax_l
	lat.y = 0.0
	if lat.length_squared() < 0.01:
		lat = Vector3(1.0, 0.0, 0.0)
	lat = lat.normalized()
	var fwd: Vector3 = _ax_f
	fwd.y = 0.0
	if fwd.length_squared() < 0.01:
		fwd = _ax_u
		fwd.y = 0.0
		if fwd.length_squared() < 0.01:
			fwd = Vector3(0.0, 0.0, 1.0)
	fwd = fwd.normalized()
	for r: int in ROWS:
		for c: int in COLS:
			var i: int = r * COLS + c
			var pin_c: int = c
			var rr: Vector3 = _rest_local[i]
			var rp: Vector3 = _rest_local[pin_c]
			var q: Vector3 = _pin_local[pin_c] + lat * (rr.x - rp.x) + fwd * (rr.z - rp.z) + Vector3(0.0, rr.y - rp.y, 0.0)
			_pos[i] = q
			_prev[i] = q
			_vel[i] = Vector3.ZERO
	for c: int in COLS:
		_pos[c] = _pin_local[c]
		_prev[c] = _pin_local[c]
		_vel[c] = Vector3.ZERO
	_accum = 0.0
	_need_reset = false
	for a: int in _gusts_strength.size():
		_gusts_strength[a] = 0.0


func _sync_pins() -> void:
	for c: int in COLS:
		_pin_local[c] = _chest_rel + _chest_b * _rest_local[c]


# ---------------------------------------------------------------- simulation

func _step(h: float) -> void:
	for c: int in COLS:
		var pin: Vector3 = _pin_local[c]
		_pos[c] = pin
		_prev[c] = pin
	var inv_h: float = 1.0 / h
	var wind: Vector3 = _wind_now
	var turb: float = _turb_now
	var t: float = _time
	var gy: float = -_gravity
	var drag_lin: float = _drag_lin
	var drag_quad: float = _drag_quad
	var max_step2: float = MAX_STEP_M * MAX_STEP_M
	var grav_cap: float = _gravity * 0.92
	var flutter: float = _flutter * (1.0 + _storm * 0.25)
	var flutter_w: float = _flutter_freq
	var wool_rel: float = 1.0 / (1.0 + h * _wool_damp)
	var fvx: float = _frame_vel.x
	var fvy: float = _frame_vel.y
	var fvz: float = _frame_vel.z
	var fax: float = -_frame_accel.x
	var fay: float = -_frame_accel.y
	var faz: float = -_frame_accel.z
	var axx: float = _ax_l.x
	var axy: float = _ax_l.y
	var axz: float = _ax_l.z
	var gust_n: int = _gusts_strength.size()
	var gr2: float = _gust_radius * _gust_radius
	for gi: int in range(gust_n - 1, -1, -1):
		_gusts_age[gi] += h
		if _gusts_age[gi] >= GUST_LIFE or _gusts_strength[gi] <= 0.0:
			_gusts_from.remove_at(gi)
			_gusts_strength.remove_at(gi)
			_gusts_age.remove_at(gi)
			gust_n -= 1

	for i: int in range(COLS, N_PART):
		var p: Vector3 = _pos[i]
		var pv0: Vector3 = _vel[i]
		var vx: float = pv0.x * wool_rel
		var vy: float = pv0.y * wool_rel
		var vz: float = pv0.z * wool_rel
		var ph: float = _phase[i]
		var row_f: float = _row_frac[i]
		var wx: float = wind.x + sin(t * 2.3 + ph) * turb * (0.4 + 0.6 * row_f)
		var wy: float = wind.y + sin(t * 1.9 + ph * 1.7) * turb * 0.55 * row_f
		var wz: float = wind.z + cos(t * 2.1 + ph * 0.7) * turb * (0.4 + 0.6 * row_f)
		var rvx: float = vx + fvx - wx
		var rvy: float = vy + fvy - wy
		var rvz: float = vz + fvz - wz
		var sp: float = sqrt(rvx * rvx + rvy * rvy + rvz * rvz)
		var dk: float = drag_lin + drag_quad * sp
		# Drag capped (linear in airspeed) so flight droops and the mesh cannot stretch at boost.
		if sp > 0.001:
			var cap_dk: float = (21.0 + 0.32 * sp) / sp
			if dk > cap_dk:
				dk = cap_dk
		var d_ay: float = -rvy * dk
		if d_ay > grav_cap:
			d_ay = grav_cap
		var ax: float = fax - rvx * dk
		var ay: float = gy + fay + d_ay
		var az: float = faz - rvz * dk
		# Flight spread and travelling waves (growing to the hem, ~1.5 waves, 1.75 Hz, hem flicker).
		var wsf: float = clampf(sp * 0.0556, 0.0, 1.5)
		var lat: float = _lat_env[i] * _spread * clampf(sp * 0.071, 0.0, 1.6)
		if wsf > 0.01:
			var cph: float = _cph[i]
			var wave: float = flutter * _wave_env[i] * wsf
			var flick: float = 0.82 + 0.18 * sin(t * 13.0 + cph * 2.1 + row_f * 3.0)
			var phase: float = t * flutter_w - row_f * WAVE_TURN + cph * 0.6
			ay += sin(phase) * wave * flick
			ay += sin(t * 17.0 + cph * 3.0 - row_f * 11.0) * flutter * 0.30 * _hem_env[i] * wsf
			lat += sin(phase * 0.83 + 1.1) * wave * flick * 0.35
		ax += axx * lat
		ay += axy * lat
		az += axz * lat
		var sk: float = _shape_k[i]
		if sk > 0.0:
			var tgt: Vector3 = _chest_rel + _chest_b * _rest_local[i]
			ax += (tgt.x - p.x) * sk
			ay += (tgt.y - p.y) * sk
			az += (tgt.z - p.z) * sk
		if gust_n > 0:
			var wp: Vector3 = p + _sim_o
			for gi: int in gust_n:
				var gf: Vector3 = _gusts_from[gi]
				var dx: float = wp.x - gf.x
				var dy: float = wp.y - gf.y
				var dz: float = wp.z - gf.z
				var d2: float = dx * dx + dy * dy + dz * dz
				var fall: float = 1.0 / (1.0 + d2 / gr2)
				var dl: float = sqrt(d2) + 0.15
				var rem: float = 1.0 - _gusts_age[gi] / GUST_LIFE
				var gs: float = _gusts_strength[gi] * fall * rem * rem / dl
				ax += dx * gs
				ay += dy * gs + 0.03 * absf(gs) * dl
				az += dz * gs
		var nx: float = p.x + (vx + ax * h) * h
		var ny: float = p.y + (vy + ay * h) * h
		var nz: float = p.z + (vz + az * h) * h
		var dx2: float = nx - p.x
		var dy2: float = ny - p.y
		var dz2: float = nz - p.z
		var l2: float = dx2 * dx2 + dy2 * dy2 + dz2 * dz2
		if l2 > max_step2:
			var sc: float = MAX_STEP_M / sqrt(l2)
			nx = p.x + dx2 * sc
			ny = p.y + dy2 * sc
			nz = p.z + dz2 * sc
		_prev[i] = p
		_pos[i] = Vector3(nx, ny, nz)

	# Collide first, then distance constraints: soft shear passes, then structural horizontal and
	# vertical sweeps, then a cheap barrier-only pass so the sheet never ends inside the torso/head.
	_collide(true)
	var ca: PackedInt32Array = _con_a
	var cb: PackedInt32Array = _con_b
	var crest: PackedFloat32Array = _con_rest
	var cka: PackedFloat32Array = _con_ka
	var ckb: PackedFloat32Array = _con_kb
	var order: PackedInt32Array = _solver_order
	var round: float = _stiffness
	for oi: int in order.size():
		var k: int = order[oi]
		var ia: int = ca[k]
		var ib: int = cb[k]
		var pa: Vector3 = _pos[ia]
		var pb: Vector3 = _pos[ib]
		var dx: float = pb.x - pa.x
		var dy: float = pb.y - pa.y
		var dz: float = pb.z - pa.z
		var l2: float = dx * dx + dy * dy + dz * dz
		if l2 < 1.0e-9:
			continue
		var inv: float = 1.0 / sqrt(l2)
		var f: float = (l2 * inv - crest[k]) * inv * round
		var fa: float = f * cka[k]
		var fb: float = f * ckb[k]
		if fa != 0.0:
			_pos[ia] = Vector3(pa.x + dx * fa, pa.y + dy * fa, pa.z + dz * fa)
		if fb != 0.0:
			_pos[ib] = Vector3(pb.x - dx * fb, pb.y - dy * fb, pb.z - dz * fb)
	_collide(false, false)
	var v_max2: float = MAX_REL_SPEED * MAX_REL_SPEED
	for i: int in range(COLS, N_PART):
		var vraw: Vector3 = (_pos[i] - _prev[i]) * inv_h
		var l2: float = vraw.length_squared()
		if l2 > v_max2:
			vraw *= sqrt(v_max2 / l2)
		_vel[i] = vraw

func _collide(with_capsules: bool, full: bool = true) -> void:
	var ox: float = _sim_o.x
	var oy: float = _sim_o.y
	var oz: float = _sim_o.z
	var ground: float = _ground_y + 0.012
	var afx: float = _ax_f.x
	var afy: float = _ax_f.y
	var afz: float = _ax_f.z
	# Capsules first; each capsule only visits the particle rows/columns that can reach it.
	for ci: int in (_cap_n if with_capsules else 0):
		var cc: Vector3 = _cap_c[ci]
		var rr2: float = _cap_rr2[ci]
		var rr: float = _cap_r[ci]
		var aa: Vector3 = _cap_a[ci]
		var ab: Vector3 = _cap_ab[ci]
		var inv_l2: float = _cap_inv[ci]
		var parts: PackedInt32Array = _cap_parts[ci]
		for pi: int in parts.size():
			var i: int = parts[pi]
			var qp: Vector3 = _pos[i]
			var px: float = ox + qp.x
			var py: float = oy + qp.y
			var pz: float = oz + qp.z
			var ex: float = px - cc.x
			var ey: float = py - cc.y
			var ez: float = pz - cc.z
			if ex * ex + ey * ey + ez * ez > rr2:
				continue
			var t: float = ((px - aa.x) * ab.x + (py - aa.y) * ab.y + (pz - aa.z) * ab.z) * inv_l2
			t = clampf(t, 0.0, 1.0)
			var qx: float = aa.x + ab.x * t
			var qy: float = aa.y + ab.y * t
			var qz: float = aa.z + ab.z * t
			var dx: float = px - qx
			var dy: float = py - qy
			var dz: float = pz - qz
			var d2: float = dx * dx + dy * dy + dz * dz
			if d2 < rr * rr:
				var dl: float = sqrt(d2)
				if dl < 1.0e-5:
					dx = afx
					dy = afy
					dz = afz
					dl = 1.0
				var sc: float = rr / dl
				_pos[i] = Vector3(qx + dx * sc - ox, qy + dy * sc - oy, qz + dz * sc - oz)
	# Behind-body barrier, lift cap and ground.
	var cox: float = _chest_o.x
	var coy: float = _chest_o.y
	var coz: float = _chest_o.z
	var lx: float = _ax_l.x
	var ly: float = _ax_l.y
	var lz: float = _ax_l.z
	var ux: float = _ax_u.x
	var uy: float = _ax_u.y
	var uz: float = _ax_u.z
	var fx: float = _ax_f.x
	var fy: float = _ax_f.y
	var fz: float = _ax_f.z
	for i: int in range(COLS, N_PART):
		var qp: Vector3 = _pos[i]
		var px: float = ox + qp.x
		var py: float = oy + qp.y
		var pz: float = oz + qp.z
		var rx: float = px - cox
		var ry: float = py - coy
		var rz: float = pz - coz
		var sl: float = rx * lx + ry * ly + rz * lz
		var su: float = rx * ux + ry * uy + rz * uz
		var sf: float = rx * fx + ry * fy + rz * fz
		# Behind-body barrier: cloak never crosses into torso, chest or head in upright, banked or diving poses.
		if su > -0.82 and su < 0.44:
			var lim: float = 0.315 if su < 0.12 else 0.225
			if absf(sl) < lim and sf > -0.082:
				var push: float = -0.082 - sf
				px += fx * push
				py += fy * push
				pz += fz * push
		if full:
			if py > _height_cap_y:
				py = _height_cap_y
			if py < ground:
				py = ground
				var pv: Vector3 = _prev[i]
				px = lerpf(px, ox + pv.x, 0.30)
				pz = lerpf(pz, oz + pv.z, 0.30)
		_pos[i] = Vector3(px - ox, py - oy, pz - oz)


# ---------------------------------------------------------------- frame

## World velocity/acceleration of the hero root, sampled at the fixed physics tick so high render
## frame rates never see phantom velocity spikes from stepped root motion.
func _physics_process(delta: float) -> void:
	if not _active or _animator == null or delta <= 0.0:
		return
	var root: Vector3 = _animator.global_position
	var step_v: Vector3 = (root - _phys_prev_o) / delta
	_phys_prev_o = root
	if step_v.length_squared() > 6400.0:
		_frame_vel = Vector3.ZERO
		_frame_vel_prev = Vector3.ZERO
		_frame_accel = Vector3.ZERO
		_anchor_vy = 0.0
		return
	_frame_vel = _frame_vel.lerp(step_v, 0.5)
	_anchor_vy = _frame_vel.y
	var acc: Vector3 = (_frame_vel - _frame_vel_prev) / delta
	# Teleport landings and idle settling must not shake the cloth: tiny speeds only get a gentle sway.
	if step_v.length_squared() < 36.0:
		acc = acc.limit_length(6.0)
	else:
		acc = acc.limit_length(40.0)
	if _animator.get_parent() is CharacterBody3D and (_animator.get_parent() as CharacterBody3D).is_on_floor():
		acc = Vector3.ZERO
	_frame_accel = _frame_accel.lerp(acc, 0.5)
	_frame_vel_prev = _frame_vel


func _process(delta: float) -> void:
	if not _active or _skeleton == null or not is_instance_valid(_skeleton):
		return
	if not is_visible_in_tree():
		if _mi != null and _mi.visible:
			_mi.visible = false
		return
	if _mi != null and not _mi.visible:
		_mi.visible = true
	_capture_rig()
	if not _captured:
		return
	# Translating simulation frame follows the hero root; velocity comes from the physics tick.
	var root: Vector3 = _animator.get_global_transform_interpolated().origin
	if root.distance_squared_to(_sim_o) > TELEPORT_M * TELEPORT_M:
		_frame_vel = Vector3.ZERO
		_frame_vel_prev = Vector3.ZERO
		_frame_accel = Vector3.ZERO
		_anchor_vy = 0.0
		_phys_prev_o = _animator.global_position
		_sim_o = root
		_settle = 0.18
		_place_rest()
	_lift_cap = _anchor_vy > -6.0
	_anchor_hspeed = Vector2(_frame_vel.x, _frame_vel.z).length()
	var in_air: bool = (_animator.get_parent() is PetrelHero and (_animator.get_parent() as PetrelHero).is_flying()) or _anchor_hspeed > 14.0
	_apply_solver_set(in_air)
	_height_cap_y = (root.y + _chest_rel.y + 0.17) if (_anchor_vy > -6.0 and _anchor_hspeed < 14.0) else 1.0e9
	_last_anchor = _chest_o
	_sim_o = root
	_chest_rel = _chest_o - _sim_o
	_sync_pins()
	if _settle > 0.0:
		_settle = maxf(0.0, _settle - delta)
		_frame_vel = Vector3.ZERO
		_frame_accel = Vector3.ZERO
		_phys_prev_o = _animator.global_position
		_place_rest()
		_upload_cloth(_pos)
		_upload_roll()
		_update_clasps()
		return

	var cam: Camera3D = get_viewport().get_camera_3d() if is_inside_tree() else null
	var far: bool = cam != null and cam.global_position.distance_squared_to(_chest_o) > FAR_M * FAR_M
	if far:
		_was_far = true
		_far_timer += delta
		if _far_timer >= FAR_INTERVAL:
			_far_timer = 0.0
			_render_far()
		return
	if _was_far:
		_was_far = false
		_place_rest()

	_sim_t += delta
	var ws: float = _wind_strength + _storm * 0.6
	_turb_now = _wind_turb + _storm * 0.35
	_wind_now = Vector3(
		0.55 + 0.45 * sin(_sim_t * 0.71 + 1.3),
		0.10 * sin(_sim_t * 1.13 + 0.4),
		0.40 * sin(_sim_t * 0.57 + 2.1)) * ws
	if _need_reset:
		_place_rest()

	var t0: int = Time.get_ticks_usec()
	_accum = minf(_accum + delta, SUBSTEP * MAX_SUBSTEPS)
	var steps: int = 0
	while _accum >= SUBSTEP and steps < MAX_SUBSTEPS:
		_time += SUBSTEP
		_step(SUBSTEP)
		_accum -= SUBSTEP
		steps += 1
	_upload_cloth(_pos)
	_upload_roll()
	_update_clasps()
	var total_us: int = Time.get_ticks_usec() - t0
	_perf_ms = _perf_ms + (float(total_us) * 0.001 - _perf_ms) * 0.05
	_perf_frames += 1


func _render_far() -> void:
	# Simple sway: rest shape in the local frame plus a slow breeze.
	var sway_l: float = sin(_sim_t * 1.7) * 0.035
	var sway_f: float = 0.06 + 0.04 * sin(_sim_t * 1.1 + 0.7)
	var bx: float = _ax_l.x * sway_l + _ax_f.x * sway_f
	var by: float = _ax_l.y * sway_l + _ax_f.y * sway_f
	var bz: float = _ax_l.z * sway_l + _ax_f.z * sway_f
	for i: int in N_PART:
		var q: Vector3 = _chest_rel + _chest_b * _rest_local[i]
		var u: float = _row_frac[i]
		var a: float = u * u * (0.5 + 0.5 * sin(_sim_t * 1.9 + _phase[i] * 0.3)) * 0.55
		_far_pos[i] = Vector3(q.x + bx * a, q.y, q.z + bz * a)
	_upload_cloth(_far_pos)
	_upload_roll()
	_update_clasps()


func _upload_cloth(src: PackedVector3Array) -> void:
	var tf: PackedFloat32Array = _tex_floats
	for i: int in N_PART:
		var p: Vector3 = src[i]
		var k: int = i * 4
		tf[k] = p.x
		tf[k + 1] = p.y
		tf[k + 2] = p.z
		tf[k + 3] = 1.0
	_sim_img.set_data(COLS, ROWS, false, Image.FORMAT_RGBAF, tf.to_byte_array())
	_sim_tex.update(_sim_img)
	_mi.global_transform = Transform3D(Basis.IDENTITY, _sim_o)


func _upload_roll() -> void:
	# 15 control points in local chest coordinates: right clasp -> shoulder -> 9 pinned top points -> left.
	var rf: PackedFloat32Array = _roll_floats
	var co: Vector3 = _chest_rel
	var cb: Basis = _chest_b
	_set_ctrl(rf, 0, co + cb * Vector3(-0.172, 0.092, 0.104))
	_set_ctrl(rf, 1, co + cb * Vector3(-0.214, 0.128, 0.060))
	_set_ctrl(rf, 2, co + cb * Vector3(-0.212, 0.150, -0.010))
	for c: int in COLS:
		_set_ctrl(rf, 3 + c, _pin_local[c])
	_set_ctrl(rf, 12, co + cb * Vector3(0.212, 0.150, -0.010))
	_set_ctrl(rf, 13, co + cb * Vector3(0.214, 0.128, 0.060))
	_set_ctrl(rf, 14, co + cb * Vector3(0.172, 0.092, 0.104))
	_roll_img.set_data(16, 1, false, Image.FORMAT_RGBAF, rf.to_byte_array())
	_roll_tex.update(_roll_img)
	_fur_mat.set_shader_parameter("roll_up", _ax_u)
	_fur_mat.set_shader_parameter("roll_alt", _ax_f)


func _set_ctrl(rf: PackedFloat32Array, idx: int, p: Vector3) -> void:
	var k: int = idx * 4
	rf[k] = p.x
	rf[k + 1] = p.y
	rf[k + 2] = p.z
	rf[k + 3] = 1.0


func _update_clasps() -> void:
	if _clasp_l == null:
		return
	for side: int in 2:
		var s: float = 1.0 if side == 0 else -1.0
		var origin: Vector3 = _chest_rel + _chest_b * Vector3(s * 0.168, 0.090, 0.094)
		var n: Vector3 = (_ax_f + _ax_l * (s * 0.52) + _ax_u * 0.16).normalized()
		var y: Vector3 = (_ax_u - n * _ax_u.dot(n)).normalized()
		var x: Vector3 = y.cross(n)
		var xf: Transform3D = Transform3D(Basis(x, y, n), origin)
		if side == 0:
			_clasp_l.transform = xf
		else:
			_clasp_r.transform = xf

