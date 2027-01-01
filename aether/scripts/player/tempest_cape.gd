class_name TempestCape
extends Node3D

## Tempest's heavy dark-crimson wool war cloak.
## A 9x12 particle grid simulated with fixed substeps (PBD distance constraints, heavy-wool damping,
## air drag from the body's real world velocity, gusting wind, fall-lift cap, capsule collisions
## against torso, head, arms and legs, behind-body barrier, ground plane). The cloth mesh is
## Catmull-Rom smoothed (3x per cell) and written straight into the vertex regions of an ArrayMesh.
## A fur mantle roll and two dark-bronze shoulder clasps attach it at the top.

const SHADER_PATH: String = "res://assets/shaders/tempest_cape.gdshader"

const COLS: int = 9
const ROWS: int = 12
const SUB: int = 3
const OUT_COLS: int = (COLS - 1) * SUB + 1
const OUT_ROWS: int = (ROWS - 1) * SUB + 1
const N_PART: int = COLS * ROWS
const N_VERT: int = OUT_COLS * OUT_ROWS

const ROLL_SEG_SUB: int = 2
const ROLL_RADIAL: int = 10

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

const SUBSTEP: float = 1.0 / 55.0
const MAX_SUBSTEPS: int = 2
const MAX_STEP_M: float = 1.0
const TELEPORT_M: float = 4.0
const FAR_M: float = 90.0
const FAR_INTERVAL: float = 0.05
const GUST_LIFE: float = 0.45
const MAX_REL_SPEED: float = 16.0

var _animator: Node3D
var _skeleton: Skeleton3D
var _active: bool = false
var _ready_done: bool = false
var _rig_dirty: bool = true
var _rig_ok: bool = false

# Tunables (GritConfig.tempest.*)
var _length: float = 1.05
var _hem_half: float = 0.575
var _gravity: float = 12.0
var _drag_lin: float = 2.2
var _drag_quad: float = 0.010
var _wind_strength: float = 0.70
var _wind_turb: float = 0.55
var _flutter: float = 4.0
var _flutter_freq: float = 8.5
var _wool_damp: float = 3.5
var _stiffness: float = 1.0
var _iterations: int = 2
var _margin: float = 0.018
var _gust_radius: float = 3.6
var _shape_memory: float = 1.0

# Cloth state (positions are in the body-translating simulation frame: world = _sim_o + _pos)
var _pos: PackedVector3Array = PackedVector3Array()
var _prev: PackedVector3Array = PackedVector3Array()
var _vel: PackedVector3Array = PackedVector3Array()
var _far_pos: PackedVector3Array = PackedVector3Array()
var _rest_local: PackedVector3Array = PackedVector3Array()
var _row_frac: PackedFloat32Array = PackedFloat32Array()
var _phase: PackedFloat32Array = PackedFloat32Array()
var _col_phase: PackedFloat32Array = PackedFloat32Array()
var _shape_k: PackedFloat32Array = PackedFloat32Array()
var _pin_local: PackedVector3Array = PackedVector3Array()

# Constraints
var _con_a: PackedInt32Array = PackedInt32Array()
var _con_b: PackedInt32Array = PackedInt32Array()
var _con_rest: PackedFloat32Array = PackedFloat32Array()
var _con_ka: PackedFloat32Array = PackedFloat32Array()
var _con_kb: PackedFloat32Array = PackedFloat32Array()
var _con_stiff: PackedFloat32Array = PackedFloat32Array()
var _con_count: int = 0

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
var _cap_type: PackedInt32Array = PackedInt32Array()
var _cap_n: int = 0
var _ground_y: float = -1.0e9

# Simulation clock, translating frame and gusts
var _accum: float = 0.0
var _time: float = 0.0
var _sim_o: Vector3 = Vector3.ZERO
var _last_anchor: Vector3 = Vector3.ZERO
var _frame_vel: Vector3 = Vector3.ZERO
var _frame_vel_prev: Vector3 = Vector3.ZERO
var _frame_accel: Vector3 = Vector3.ZERO
var _anchor_vy: float = 0.0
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
var _fur_mat: StandardMaterial3D
var _bronze_mat: StandardMaterial3D
var _clasp_l: MeshInstance3D
var _clasp_r: MeshInstance3D
var _clasp_mesh: ArrayMesh
var _storm: float = 0.0
var _grit: float = 0.0

# Cloth render precompute
var _cx0: PackedInt32Array = PackedInt32Array()
var _cx1: PackedInt32Array = PackedInt32Array()
var _cx2: PackedInt32Array = PackedInt32Array()
var _cx3: PackedInt32Array = PackedInt32Array()
var _cw0: PackedFloat32Array = PackedFloat32Array()
var _cw1: PackedFloat32Array = PackedFloat32Array()
var _cw2: PackedFloat32Array = PackedFloat32Array()
var _cw3: PackedFloat32Array = PackedFloat32Array()
var _ry0: PackedInt32Array = PackedInt32Array()
var _ry1: PackedInt32Array = PackedInt32Array()
var _ry2: PackedInt32Array = PackedInt32Array()
var _ry3: PackedInt32Array = PackedInt32Array()
var _rw0: PackedFloat32Array = PackedFloat32Array()
var _rw1: PackedFloat32Array = PackedFloat32Array()
var _rw2: PackedFloat32Array = PackedFloat32Array()
var _rw3: PackedFloat32Array = PackedFloat32Array()
var _nl: PackedInt32Array = PackedInt32Array()
var _nr: PackedInt32Array = PackedInt32Array()
var _nu: PackedInt32Array = PackedInt32Array()
var _nd: PackedInt32Array = PackedInt32Array()
var _row_buf: PackedVector3Array = PackedVector3Array()
var _verts: PackedVector3Array = PackedVector3Array()
var _norm_words: PackedInt32Array = PackedInt32Array()
var _norm_off: int = 0
var _cloth_vertices: PackedVector3Array = PackedVector3Array()
var _cloth_normals: PackedVector3Array = PackedVector3Array()

# Mantle roll mesh
var _roll_norm_off: int = 0
var _roll_rings: int = 0
var _roll_rings_n: int = 0
var _roll_verts: PackedVector3Array = PackedVector3Array()
var _roll_words: PackedInt32Array = PackedInt32Array()
var _roll_ctrl: PackedVector3Array = PackedVector3Array()
var _roll_i0: PackedInt32Array = PackedInt32Array()
var _roll_i1: PackedInt32Array = PackedInt32Array()
var _roll_i2: PackedInt32Array = PackedInt32Array()
var _roll_i3: PackedInt32Array = PackedInt32Array()
var _roll_w0: PackedFloat32Array = PackedFloat32Array()
var _roll_w1: PackedFloat32Array = PackedFloat32Array()
var _roll_w2: PackedFloat32Array = PackedFloat32Array()
var _roll_w3: PackedFloat32Array = PackedFloat32Array()
var _roll_cos: PackedFloat32Array = PackedFloat32Array()
var _roll_sin: PackedFloat32Array = PackedFloat32Array()
var _roll_mod: PackedFloat32Array = PackedFloat32Array()
var _roll_rad: PackedFloat32Array = PackedFloat32Array()
var _roll_centers: PackedVector3Array = PackedVector3Array()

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
	_build_tables()
	_build_cloth_arrays()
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
	_need_reset = true
	_rig_dirty = true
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
	_rig_dirty = true
	_capture_rig()
	_place_rest()


## Average cost of the last frames in milliseconds (simulation + mesh update).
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
	_flutter = clampf(GritConfig.tempest_num("tempest_cape_flutter", 4.0), 0.0, 12.0)
	_flutter_freq = clampf(GritConfig.tempest_num("tempest_cape_flutter_freq", 8.5), 2.0, 16.0)
	_wool_damp = clampf(GritConfig.tempest_num("tempest_cape_wool_damping", 3.5), 0.0, 14.0)
	_stiffness = clampf(GritConfig.tempest_num("tempest_cape_stiffness", 1.0), 0.3, 1.5)
	_iterations = clampi(int(round(GritConfig.tempest_num("tempest_cape_iterations", 2.0))), 2, 4)
	_margin = clampf(GritConfig.tempest_num("tempest_cape_collision_margin", 0.018), 0.004, 0.06)
	_gust_radius = clampf(GritConfig.tempest_num("tempest_cape_gust_radius_m", 3.6), 1.0, 12.0)
	_shape_memory = clampf(GritConfig.tempest_num("tempest_cape_shape_memory", 1.0), 0.0, 2.0)


func _apply_look() -> void:
	_grit = 1.0 if GritConfig.flag("grit_palette.enabled", false) else 0.0
	if _mat != null:
		_mat.set_shader_parameter("grit_amount", _grit)
		_mat.set_shader_parameter("storm", _storm)
	if _ready_done:
		_load_tunables()


func _resolve_bones() -> void:
	_bone_idx = PackedInt32Array()
	for nm: String in BONE_NAMES:
		_bone_idx.append(_skeleton.find_bone(nm))
	_bp.resize(BONE_COUNT)
	for i: int in BONE_COUNT:
		_bp[i] = Vector3.ZERO


func _catmull(t: float, out: PackedFloat32Array, at: int) -> void:
	var t2: float = t * t
	var t3: float = t2 * t
	out[at] = -0.5 * t + t2 - 0.5 * t3
	out[at + 1] = 1.0 - 2.5 * t2 + 1.5 * t3
	out[at + 2] = 0.5 * t + 2.0 * t2 - 1.5 * t3
	out[at + 3] = -0.5 * t2 + 0.5 * t3


func _build_axis(n_ctrl: int, sub: int, out_n: int, i0: PackedInt32Array, i1: PackedInt32Array, i2: PackedInt32Array, i3: PackedInt32Array, w0: PackedFloat32Array, w1: PackedFloat32Array, w2: PackedFloat32Array, w3: PackedFloat32Array) -> void:
	var tmp: PackedFloat32Array = PackedFloat32Array()
	tmp.resize(4)
	for o: int in out_n:
		var cell: int = mini(o / sub, n_ctrl - 2)
		var s: int = o - cell * sub
		_catmull(float(s) / float(sub), tmp, 0)
		i0[o] = maxi(cell - 1, 0)
		i1[o] = cell
		i2[o] = cell + 1
		i3[o] = mini(cell + 2, n_ctrl - 1)
		w0[o] = tmp[0]
		w1[o] = tmp[1]
		w2[o] = tmp[2]
		w3[o] = tmp[3]


func _build_tables() -> void:
	# Cloth render axes (9 columns -> 25, 12 rows -> 34).
	_cx0.resize(OUT_COLS); _cx1.resize(OUT_COLS); _cx2.resize(OUT_COLS); _cx3.resize(OUT_COLS)
	_cw0.resize(OUT_COLS); _cw1.resize(OUT_COLS); _cw2.resize(OUT_COLS); _cw3.resize(OUT_COLS)
	_build_axis(COLS, SUB, OUT_COLS, _cx0, _cx1, _cx2, _cx3, _cw0, _cw1, _cw2, _cw3)
	_ry0.resize(OUT_ROWS); _ry1.resize(OUT_ROWS); _ry2.resize(OUT_ROWS); _ry3.resize(OUT_ROWS)
	_rw0.resize(OUT_ROWS); _rw1.resize(OUT_ROWS); _rw2.resize(OUT_ROWS); _rw3.resize(OUT_ROWS)
	_build_axis(ROWS, SUB, OUT_ROWS, _ry0, _ry1, _ry2, _ry3, _rw0, _rw1, _rw2, _rw3)
	# Neighbour tables for smooth normals.
	_nl.resize(N_VERT); _nr.resize(N_VERT); _nu.resize(N_VERT); _nd.resize(N_VERT)
	for orow: int in OUT_ROWS:
		for oc: int in OUT_COLS:
			var idx: int = orow * OUT_COLS + oc
			_nl[idx] = orow * OUT_COLS + maxi(oc - 1, 0)
			_nr[idx] = orow * OUT_COLS + mini(oc + 1, OUT_COLS - 1)
			_nu[idx] = maxi(orow - 1, 0) * OUT_COLS + oc
			_nd[idx] = mini(orow + 1, OUT_ROWS - 1) * OUT_COLS + oc
	_row_buf.resize(ROWS * OUT_COLS)
	_verts.resize(N_VERT)
	_norm_words.resize(N_VERT * 2)
	_cloth_vertices.resize(N_VERT)
	_cloth_normals.resize(N_VERT)


func _build_cloth_arrays() -> void:
	_pos.resize(N_PART)
	_prev.resize(N_PART)
	_vel.resize(N_PART)
	_far_pos.resize(N_PART)
	_rest_local.resize(N_PART)
	_row_frac.resize(N_PART)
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
			var x: float = t * halfw
			var y: float = top_up - u * _length - 0.022 * t * t * (1.0 - u)
			var z_back: float = 0.135 - 0.048 * t * t * (1.0 - u) + 0.055 * u + 0.035 * sin(u * PI)
			var fold: float = (0.022 + 0.014 * u) * fold_env * cos(t * PI * 4.0 + 0.6 + 1.6 * u)
			fold += 0.009 * sin(t * PI * 7.0 + 2.1 * u) * fold_env
			var z: float = -z_back + fold
			_rest_local[i0] = Vector3(x, y, z)
			_phase[i0] = float(i0) * 1.618 + sin(float(i0) * 0.77) * 2.0
			var sk: float = 0.0
			if r == 1:
				sk = 6.0
			elif r == 2:
				sk = 1.5
			_shape_k[i0] = sk * _shape_memory
	# Constraints from rest distances. Order: soft shear/bend, then horizontal, then vertical structural
	# last so the top-down sweep ends with exact row-to-row lengths.
	_con_a = PackedInt32Array(); _con_b = PackedInt32Array()
	_con_rest = PackedFloat32Array(); _con_ka = PackedFloat32Array()
	_con_kb = PackedFloat32Array(); _con_stiff = PackedFloat32Array()
	for r: int in ROWS - 2:
		for c: int in range(0, COLS, 2):
			_add_constraint(r * COLS + c, (r + 2) * COLS + c, 0.15)
	for r: int in ROWS - 1:
		for c: int in COLS - 1:
			var i: int = r * COLS + c
			_add_constraint(i, i + COLS + 1, 0.32)
			_add_constraint(i + 1, i + COLS, 0.32)
	for r: int in ROWS:
		for c: int in COLS - 1:
			_add_constraint(r * COLS + c, r * COLS + c + 1, 0.9)
	for r: int in ROWS - 1:
		for c: int in COLS:
			_add_constraint(r * COLS + c, (r + 1) * COLS + c, 1.0)
	_con_count = _con_a.size()


## Pinned particles (row 0) carry no inverse mass; free pairs share the correction evenly.
func _add_constraint(a: int, b: int, stiff: float) -> void:
	var a_free: bool = a >= COLS
	var b_free: bool = b >= COLS
	if not a_free and not b_free:
		return
	var d: Vector3 = _rest_local[b] - _rest_local[a]
	_con_a.append(a)
	_con_b.append(b)
	_con_rest.append(d.length())
	if a_free and b_free:
		_con_ka.append(0.5)
		_con_kb.append(0.5)
	elif a_free:
		_con_ka.append(1.0)
		_con_kb.append(0.0)
	else:
		_con_ka.append(0.0)
		_con_kb.append(1.0)
	_con_stiff.append(stiff)


# ---------------------------------------------------------------- mesh build

func _build_mesh() -> void:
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
			# Clockwise from behind the hero: the outer wool face is the front face.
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
	var fmt: int = _mesh.surface_get_format(0)
	_norm_off = RenderingServer.mesh_surface_get_format_offset(fmt, N_VERT, Mesh.ARRAY_NORMAL)
	_mat = ShaderMaterial.new()
	if ResourceLoader.exists(SHADER_PATH):
		_mat.shader = load(SHADER_PATH) as Shader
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
	_cloth_vertices = verts
	_cloth_normals = norms


func _build_roll_mesh() -> void:
	# 15 control points (right clasp -> over right shoulder -> 9 pinned top points -> left shoulder -> left clasp).
	var ctrl_n: int = 15
	_roll_rings = (ctrl_n - 1) * ROLL_SEG_SUB + 1
	_roll_rings_n = _roll_rings - 1
	_roll_ctrl.resize(ctrl_n)
	_roll_centers.resize(_roll_rings)
	_roll_i0.resize(_roll_rings); _roll_i1.resize(_roll_rings)
	_roll_i2.resize(_roll_rings); _roll_i3.resize(_roll_rings)
	_roll_w0.resize(_roll_rings); _roll_w1.resize(_roll_rings)
	_roll_w2.resize(_roll_rings); _roll_w3.resize(_roll_rings)
	_build_axis(ctrl_n, ROLL_SEG_SUB, _roll_rings, _roll_i0, _roll_i1, _roll_i2, _roll_i3, _roll_w0, _roll_w1, _roll_w2, _roll_w3)
	_roll_cos.resize(ROLL_RADIAL); _roll_sin.resize(ROLL_RADIAL)
	for j: int in ROLL_RADIAL:
		var a: float = float(j) / float(ROLL_RADIAL) * TAU
		_roll_cos[j] = cos(a)
		_roll_sin[j] = sin(a)
	var rv: int = _roll_rings * ROLL_RADIAL
	_roll_verts.resize(rv)
	_roll_words.resize(rv * 2)
	_roll_mod.resize(rv)
	_roll_rad.resize(_roll_rings)
	for i: int in _roll_rings:
		var s: float = float(i) / float(_roll_rings - 1)
		_roll_rad[i] = 0.022 + 0.016 * pow(sin(s * PI), 0.6) + 0.003 * sin(s * PI * 6.0 + 1.0) * sin(s * PI * 6.0 + 1.0)
		for j: int in ROLL_RADIAL:
			var a: float = float(j) / float(ROLL_RADIAL) * TAU
			_roll_mod[i * ROLL_RADIAL + j] = 1.0 + 0.10 * sin(a * 3.0 + float(i) * 1.31) * sin(a * 5.0 - float(i) * 0.77 + 1.0) + 0.05 * sin(a * 2.0 + 2.0)
	var uvs: PackedVector2Array = PackedVector2Array()
	uvs.resize(rv)
	var cols: PackedColorArray = PackedColorArray()
	cols.resize(rv)
	for i: int in _roll_rings:
		for j: int in ROLL_RADIAL:
			var k: int = i * ROLL_RADIAL + j
			uvs[k] = Vector2(float(i) / float(_roll_rings - 1), float(j) / float(ROLL_RADIAL))
			var n: float = 0.5 + 0.5 * sin(float(i) * 2.17 + float(j) * 1.9) * sin(float(i) * 0.73 - float(j) * 0.61 + 1.0)
			cols[k] = Color(0.72 + 0.42 * n, 0.66 + 0.38 * n, 0.60 + 0.34 * n)
	var indices: PackedInt32Array = PackedInt32Array()
	indices.resize(_roll_rings_n * ROLL_RADIAL * 6)
	var k2: int = 0
	for i: int in _roll_rings_n:
		for j: int in ROLL_RADIAL:
			var a: int = i * ROLL_RADIAL + j
			var b: int = i * ROLL_RADIAL + (j + 1) % ROLL_RADIAL
			var c: int = (i + 1) * ROLL_RADIAL + j
			var d: int = (i + 1) * ROLL_RADIAL + (j + 1) % ROLL_RADIAL
			indices[k2] = a; indices[k2 + 1] = c; indices[k2 + 2] = b
			k2 += 3
			indices[k2] = b; indices[k2 + 1] = c; indices[k2 + 2] = d
			k2 += 3
	var norms: PackedVector3Array = PackedVector3Array()
	norms.resize(rv)
	var arr: Array = []
	arr.resize(Mesh.ARRAY_MAX)
	arr[Mesh.ARRAY_VERTEX] = _roll_verts.duplicate()
	arr[Mesh.ARRAY_NORMAL] = norms
	arr[Mesh.ARRAY_TEX_UV] = uvs
	arr[Mesh.ARRAY_COLOR] = cols
	arr[Mesh.ARRAY_INDEX] = indices
	_mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
	var fmt1: int = _mesh.surface_get_format(1)
	_roll_norm_off = RenderingServer.mesh_surface_get_format_offset(fmt1, rv, Mesh.ARRAY_NORMAL)
	_fur_mat = StandardMaterial3D.new()
	_fur_mat.albedo_color = Color(0.115, 0.088, 0.075)
	_fur_mat.vertex_color_use_as_albedo = true
	_fur_mat.roughness = 0.85
	_fur_mat.metallic = 0.0
	_fur_mat.metallic_specular = 0.12
	_fur_mat.cull_mode = BaseMaterial3D.CULL_DISABLED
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

func _on_skeleton_updated() -> void:
	_rig_dirty = true


func _world_bone(idx: int) -> Vector3:
	if idx < 0:
		return Vector3.ZERO
	return _skeleton.global_transform * _skeleton.get_bone_global_pose(idx).origin


func _capture_rig() -> void:
	if _skeleton == null or _skeleton.find_bone("spine_03") < 0:
		_rig_ok = false
		return
	var sk: Skeleton3D = _skeleton
	for i: int in BONE_COUNT:
		var bi: int = _bone_idx[i]
		if bi >= 0:
			_bp[i] = sk.global_transform * sk.get_bone_global_pose(bi).origin
	# Chest frame: spine_03 rest orientation rotated into the animated pose.
	var sp3: int = _bone_idx[BONE_SPINE3]
	var pose: Transform3D = sk.get_bone_global_pose(sp3)
	_chest_o = sk.global_transform * pose.origin
	var delta: Basis = pose.basis * _rest_chest_basis.inverse()
	_chest_b = sk.global_basis * delta
	_ax_l = _chest_b.x.normalized()
	_ax_u = _chest_b.y.normalized()
	_ax_f = _chest_b.z.normalized()
	_chest_b = Basis(_ax_l, _ax_u, _ax_f)
	_update_capsules()
	_update_ground()
	_captured = true
	_rig_dirty = false


func _update_capsules() -> void:
	# 0 lower torso, 1 chest, 2 head, 3/4 thighs, 5/6 calves, 7/8 upper arms, 9/10 forearms, 11 shoulder blades.
	_cap_n = 0
	_cap_a.resize(12); _cap_b.resize(12); _cap_ab.resize(12); _cap_inv.resize(12)
	_cap_r.resize(12); _cap_c.resize(12); _cap_rr2.resize(12); _cap_type.resize(12)
	var pv: Vector3 = _bp[BONE_PELVIS]
	var s2: Vector3 = _bp[BONE_SPINE2]
	var s3: Vector3 = _bp[BONE_SPINE3]
	var nk: Vector3 = _bp[BONE_NECK]
	var hd: Vector3 = _bp[BONE_HEAD]
	_add_capsule(pv, s2, 0.178, 0)
	_add_capsule(s2, s3 + _ax_u * 0.10, 0.198, 0)
	_add_capsule(nk, hd + _ax_u * 0.08, 0.132, 1)
	_add_capsule(_bp[BONE_THIGH_L], _bp[BONE_CALF_L], 0.092, 2)
	_add_capsule(_bp[BONE_THIGH_R], _bp[BONE_CALF_R], 0.092, 2)
	_add_capsule(_bp[BONE_CALF_L], _bp[BONE_FOOT_L], 0.072, 2)
	_add_capsule(_bp[BONE_CALF_R], _bp[BONE_FOOT_R], 0.072, 2)
	_add_capsule(_bp[BONE_UARM_L], _bp[BONE_LARM_L], 0.078, 2)
	_add_capsule(_bp[BONE_UARM_R], _bp[BONE_LARM_R], 0.078, 2)
	_add_capsule(_bp[BONE_LARM_L], _bp[BONE_HAND_L], 0.062, 2)
	_add_capsule(_bp[BONE_LARM_R], _bp[BONE_HAND_R], 0.062, 2)
	# Across the upper back / shoulder blades so the sheet cannot dip between the rods.
	_add_capsule(_bp[BONE_UARM_R] + _ax_u * 0.06, _bp[BONE_UARM_L] + _ax_u * 0.06, 0.150, 0)


func _add_capsule(a: Vector3, b: Vector3, r: float, kind: int) -> void:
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
	_cap_type[i] = kind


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
	# No floor found under the feet: only clamp when the feet are clearly at ground level.
	if lowest < 0.30:
		_ground_y = 0.0


# ---------------------------------------------------------------- reset / rest

func _place_rest() -> void:
	if _animator != null and _animator.is_inside_tree():
		_sim_o = _animator.global_position
	_chest_rel = _chest_o - _sim_o
	_sync_pins()
	for i: int in N_PART:
		var q: Vector3 = _chest_rel + _chest_b * _rest_local[i]
		_pos[i] = q
		_prev[i] = q
		_vel[i] = Vector3.ZERO
	for c: int in COLS:
		_pos[c] = _pin_local[c]
		_prev[c] = _pin_local[c]
		_vel[c] = Vector3.ZERO
	_last_anchor = _chest_o
	_accum = 0.0
	_need_reset = false
	for a: int in _gusts_strength.size():
		_gusts_strength[a] = 0.0


func _sync_pins() -> void:
	for c: int in COLS:
		_pin_local[c] = _chest_rel + _chest_b * _rest_local[c]


# ---------------------------------------------------------------- simulation

func _step(h: float) -> void:
	# Pinned row follows the shoulders/upper back.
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
	var flutter: float = _flutter * (1.0 + _storm * 0.5)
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
		# Heavy wool internal friction: relative motion against the body dies quickly.
		var vx: float = pv0.x * wool_rel
		var vy: float = pv0.y * wool_rel
		var vz: float = pv0.z * wool_rel
		var ph: float = _phase[i]
		var row_f: float = _row_frac[i]
		var wx: float = wind.x + sin(t * 2.3 + ph) * turb * (0.4 + 0.6 * row_f)
		var wy: float = wind.y + sin(t * 1.9 + ph * 1.7) * turb * 0.55 * row_f
		var wz: float = wind.z + cos(t * 2.1 + ph * 0.7) * turb * (0.4 + 0.6 * row_f)
		# Air drag on the cloth's true world velocity. Upward drag is capped so a fall billows
		# instead of rocketing over the head.
		var rvx: float = vx + fvx - wx
		var rvy: float = vy + fvy - wy
		var rvz: float = vz + fvz - wz
		var sp: float = sqrt(rvx * rvx + rvy * rvy + rvz * rvz)
		var dk: float = drag_lin + drag_quad * sp
		# Drag magnitude is capped (linear in airspeed) so the mesh cannot stretch at boost speed.
		if sp > 0.001:
			var cap_dk: float = (30.0 + 0.7 * sp) / sp
			if dk > cap_dk:
				dk = cap_dk
		var d_ay: float = -rvy * dk
		# Upward air drag is capped below gravity, so a fall billows and flutters without inverting.
		if d_ay > grav_cap:
			d_ay = grav_cap
		var ax: float = fax - rvx * dk
		var ay: float = gy + fay + d_ay
		var az: float = faz - rvz * dk
		# Travelling waves from shoulder to hem, growing with row and airspeed.
		var wave: float = flutter * row_f * row_f * clampf(sp * 0.085, 0.0, 2.2)
		if wave > 0.001:
			var cph: float = _col_phase[i % COLS]
			var lat: float = sin(t * flutter_w * 0.73 - row_f * 4.8 + cph * 1.7) * wave * 0.55
			ay += sin(t * flutter_w - row_f * 6.2 + cph) * wave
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

	# Distance constraints (2-4 iterations).
	var ca: PackedInt32Array = _con_a
	var cb: PackedInt32Array = _con_b
	var crest: PackedFloat32Array = _con_rest
	var cka: PackedFloat32Array = _con_ka
	var ckb: PackedFloat32Array = _con_kb
	var cst: PackedFloat32Array = _con_stiff
	var count: int = _con_count
	var stiff: float = _stiffness
	for it: int in _iterations:
		for k: int in count:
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
			var f: float = (l2 * inv - crest[k]) * inv * cst[k] * stiff
			var fa: float = f * cka[k]
			var fb: float = f * ckb[k]
			if fa != 0.0:
				_pos[ia] = Vector3(pa.x + dx * fa, pa.y + dy * fa, pa.z + dz * fa)
			if fb != 0.0:
				_pos[ib] = Vector3(pb.x - dx * fb, pb.y - dy * fb, pb.z - dz * fb)

	_collide()
	# Velocity from the solved positions, limited relative to the body.
	var v_max2: float = MAX_REL_SPEED * MAX_REL_SPEED
	for i: int in range(COLS, N_PART):
		var vraw: Vector3 = (_pos[i] - _prev[i]) * inv_h
		var l2: float = vraw.length_squared()
		if l2 > v_max2:
			vraw *= sqrt(v_max2 / l2)
		_vel[i] = vraw


func _collide() -> void:
	var ox: float = _sim_o.x
	var oy: float = _sim_o.y
	var oz: float = _sim_o.z
	var ground: float = _ground_y + 0.012
	# Capsules first (capsule outer, particle inner: cheap bounding-sphere early-out).
	for ci: int in _cap_n:
		var cc: Vector3 = _cap_c[ci]
		var rr2: float = _cap_rr2[ci]
		var rr: float = _cap_r[ci]
		var aa: Vector3 = _cap_a[ci]
		var ab: Vector3 = _cap_ab[ci]
		var inv_l2: float = _cap_inv[ci]
		for i: int in range(COLS, N_PART):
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
					dx = _ax_f.x
					dy = _ax_f.y
					dz = _ax_f.z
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
		# The cloak never crosses the torso or the head.
		if su > -0.78 and su < 0.44:
			var lim: float = 0.305 if su < 0.12 else 0.215
			if absf(sl) < lim and sf > -0.078:
				var push: float = -0.078 - sf
				px += fx * push
				py += fy * push
				pz += fz * push
				su += uy * push * 0.0
		# Lift cap outside falls: the cloth can trail back but not rise above the shoulders.
		if _lift_cap and su > 0.17:
			var drop: float = su - 0.17
			px -= ux * drop
			py -= uy * drop
			pz -= uz * drop
		# Floor with a little friction.
		if py < ground:
			py = ground
			var pv: Vector3 = _prev[i]
			px = lerpf(px, ox + pv.x, 0.30)
			pz = lerpf(pz, oz + pv.z, 0.30)
		_pos[i] = Vector3(px - ox, py - oy, pz - oz)


# ---------------------------------------------------------------- frame

func _process(delta: float) -> void:
	if not _active or _skeleton == null or not is_instance_valid(_skeleton):
		return
	if not is_visible_in_tree():
		if _mi != null and _mi.visible:
			_mi.visible = false
		return
	if _mi != null and not _mi.visible:
		_mi.visible = true
	if _rig_dirty or not _captured:
		_capture_rig()
	if not _captured:
		return
	# Translating simulation frame follows the hero root (smooth world velocity, no animation bob).
	var root: Vector3 = _animator.global_position
	if root.distance_squared_to(_sim_o) > TELEPORT_M * TELEPORT_M:
		_frame_vel = Vector3.ZERO
		_frame_vel_prev = Vector3.ZERO
		_frame_accel = Vector3.ZERO
		_anchor_vy = 0.0
		_sim_o = root
		_place_rest()
	if delta > 0.0001:
		var step_v: Vector3 = (root - _sim_o) / delta
		_frame_vel = _frame_vel.lerp(step_v, 0.35)
		_anchor_vy = _frame_vel.y
		var acc: Vector3 = (_frame_vel - _frame_vel_prev) / delta
		acc = acc.limit_length(90.0)
		_frame_accel = _frame_accel.lerp(acc, 0.35)
		_frame_vel_prev = _frame_vel
	_lift_cap = _anchor_vy > -6.0
	_last_anchor = _chest_o
	_sim_o = root
	_chest_rel = _chest_o - _sim_o
	_sync_pins()

	var cam: Camera3D = get_viewport().get_camera_3d() if is_inside_tree() else null
	var far: bool = cam != null and cam.global_position.distance_squared_to(_chest_o) > FAR_M * FAR_M
	if far:
		# Far away: skip the cloth solver and just sway the rest shape, throttled.
		_was_far = true
		_far_timer += delta
		if _far_timer >= FAR_INTERVAL:
			_far_timer = 0.0
			_render_far()
		return
	if _was_far:
		_was_far = false
		_place_rest()

	# Wind slowly gusts (stronger when storm-charged).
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
	_render_mesh(_pos)
	_update_roll()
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
	_render_mesh(_far_pos)
	_update_roll()
	_update_clasps()


func _render_mesh(src: PackedVector3Array) -> void:
	# Pass 1: Catmull-Rom across each particle row.
	var rb: PackedVector3Array = _row_buf
	for r: int in ROWS:
		var base: int = r * COLS
		var ob: int = r * OUT_COLS
		for oc: int in OUT_COLS:
			var w0: float = _cw0[oc]
			var w1: float = _cw1[oc]
			var w2: float = _cw2[oc]
			var w3: float = _cw3[oc]
			var p0: Vector3 = src[base + _cx0[oc]]
			var p1: Vector3 = src[base + _cx1[oc]]
			var p2: Vector3 = src[base + _cx2[oc]]
			var p3: Vector3 = src[base + _cx3[oc]]
			rb[ob + oc] = p0 * w0 + p1 * w1 + p2 * w2 + p3 * w3
	# Pass 2: Catmull-Rom down the interpolated rows, then smooth normals.
	var verts: PackedVector3Array = _verts
	for orow: int in OUT_ROWS:
		var b0: int = _ry0[orow] * OUT_COLS
		var b1: int = _ry1[orow] * OUT_COLS
		var b2: int = _ry2[orow] * OUT_COLS
		var b3: int = _ry3[orow] * OUT_COLS
		var w0: float = _rw0[orow]
		var w1: float = _rw1[orow]
		var w2: float = _rw2[orow]
		var w3: float = _rw3[orow]
		var ob: int = orow * OUT_COLS
		for oc: int in OUT_COLS:
			verts[ob + oc] = rb[b0 + oc] * w0 + rb[b1 + oc] * w1 + rb[b2 + oc] * w2 + rb[b3 + oc] * w3
	var words: PackedInt32Array = _norm_words
	for i: int in N_VERT:
		var pl: Vector3 = verts[_nl[i]]
		var pr: Vector3 = verts[_nr[i]]
		var pu: Vector3 = verts[_nu[i]]
		var pd: Vector3 = verts[_nd[i]]
		var tx: float = pr.x - pl.x
		var ty: float = pr.y - pl.y
		var tz: float = pr.z - pl.z
		var bx: float = pd.x - pu.x
		var by: float = pd.y - pu.y
		var bz: float = pd.z - pu.z
		var nx: float = ty * bz - tz * by
		var ny: float = tz * bx - tx * bz
		var nz: float = tx * by - ty * bx
		var nl: float = sqrt(nx * nx + ny * ny + nz * nz)
		if nl > 1.0e-8:
			nx /= nl; ny /= nl; nz /= nl
		else:
			nx = _ax_f.x; ny = _ax_f.y; nz = _ax_f.z
		var oct: Vector2 = Vector3(nx, ny, nz).octahedron_encode()
		var ux: int = int(clampf(oct.x, 0.0, 1.0) * 65535.0 + 0.5)
		var uy: int = int(clampf(oct.y, 0.0, 1.0) * 65535.0 + 0.5)
		var w: int = i * 2
		words[w] = ux | (uy << 16)
		words[w + 1] = -2147418113
	_cloth_vertices = verts
	_mi.global_transform = Transform3D(Basis.IDENTITY, _sim_o)
	_mesh.surface_update_vertex_region(0, 0, verts.to_byte_array())
	_mesh.surface_update_vertex_region(0, _norm_off, words.to_byte_array())


func _update_roll() -> void:
	# Control path in local chest coordinates: right clasp -> over shoulder -> pinned top row -> left clasp.
	var ctrl: PackedVector3Array = _roll_ctrl
	var co: Vector3 = _chest_rel
	ctrl[0] = co + _chest_b * Vector3(-0.172, 0.092, 0.104)
	ctrl[1] = co + _chest_b * Vector3(-0.214, 0.128, 0.060)
	ctrl[2] = co + _chest_b * Vector3(-0.212, 0.150, -0.010)
	for c: int in COLS:
		ctrl[3 + c] = _pin_local[c]
	ctrl[12] = co + _chest_b * Vector3(0.212, 0.150, -0.010)
	ctrl[13] = co + _chest_b * Vector3(0.214, 0.128, 0.060)
	ctrl[14] = co + _chest_b * Vector3(0.172, 0.092, 0.104)
	var centers: PackedVector3Array = _roll_centers
	for i: int in _roll_rings:
		var i0: int = _roll_i0[i]
		var i1: int = _roll_i1[i]
		var i2: int = _roll_i2[i]
		var i3: int = _roll_i3[i]
		var w0: float = _roll_w0[i]
		var w1: float = _roll_w1[i]
		var w2: float = _roll_w2[i]
		var w3: float = _roll_w3[i]
		centers[i] = ctrl[i0] * w0 + ctrl[i1] * w1 + ctrl[i2] * w2 + ctrl[i3] * w3
	var up: Vector3 = _ax_u
	var rv: int = _roll_rings * ROLL_RADIAL
	var verts: PackedVector3Array = _roll_verts
	var words: PackedInt32Array = _roll_words
	for i: int in _roll_rings:
		var cen: Vector3 = centers[i]
		var prev_c: Vector3 = centers[maxi(i - 1, 0)]
		var next_c: Vector3 = centers[mini(i + 1, _roll_rings - 1)]
		var tng: Vector3 = next_c - prev_c
		if tng.length_squared() < 1.0e-10:
			tng = Vector3.RIGHT
		tng = tng.normalized()
		var e1: Vector3 = up - tng * up.dot(tng)
		if e1.length_squared() < 1.0e-6:
			e1 = _ax_f - tng * _ax_f.dot(tng)
		e1 = e1.normalized()
		var e2: Vector3 = tng.cross(e1)
		var rad: float = _roll_rad[i]
		var ob: int = i * ROLL_RADIAL
		for j: int in ROLL_RADIAL:
			var k: int = ob + j
			var cr: float = _roll_cos[j]
			var sr: float = _roll_sin[j]
			var rx: float = e1.x * cr + e2.x * sr
			var ry: float = e1.y * cr + e2.y * sr
			var rz: float = e1.z * cr + e2.z * sr
			var r: float = rad * _roll_mod[k]
			verts[k] = Vector3(cen.x + rx * r, cen.y + ry * r, cen.z + rz * r)
			var oct: Vector2 = Vector3(rx, ry, rz).octahedron_encode()
			var ux: int = int(clampf(oct.x, 0.0, 1.0) * 65535.0 + 0.5)
			var uy: int = int(clampf(oct.y, 0.0, 1.0) * 65535.0 + 0.5)
			words[k * 2] = ux | (uy << 16)
			words[k * 2 + 1] = -2147418113
	_mesh.surface_update_vertex_region(1, 0, verts.to_byte_array())
	_mesh.surface_update_vertex_region(1, _roll_norm_off, words.to_byte_array())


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
