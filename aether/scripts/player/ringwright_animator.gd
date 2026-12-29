class_name RingwrightAnimator
extends HeroRigAnimator

## Ringwright's visual extras: 3 orbiting golden/teal chakram rings on the back socket
## plus wrist chakrams on both hands (right chakram hides while Ring Saw is thrown).

var _orbit_root: Node3D
var _orbit_rings: Array[MeshInstance3D] = []
var _wrist_l: MeshInstance3D
var _wrist_r: MeshInstance3D
var _ring_held: bool = true
var _spin: float = 0.0


func _has_jets() -> bool:
	return false


func _ready() -> void:
	super()
	var gold_mat: StandardMaterial3D = Fx.glow(Color(0.95, 0.78, 0.28), 2.4)
	var teal_mat: StandardMaterial3D = Fx.glow(Color(0.28, 0.92, 0.85), 3.0)

	_orbit_root = Node3D.new()
	_orbit_root.name = "OrbitRings"
	var back_sock: Node3D = get_socket("back_flaps")
	if back_sock != null:
		back_sock.add_child(_orbit_root)
		_orbit_root.position = Vector3(0.0, 0.05, -0.18)
	else:
		add_child(_orbit_root)
		_orbit_root.position = Vector3(0.0, 1.35, -0.25)

	var radii: Array[float] = [0.46, 0.62, 0.78]
	for i: int in radii.size():
		var r_mesh: MeshInstance3D = Fx.mesh(Fx.ring(radii[i], 0.032), gold_mat if i % 2 == 0 else teal_mat)
		r_mesh.name = "OrbitRing_%d" % i
		r_mesh.rotation = Vector3(deg_to_rad(90.0 + i * 24.0), deg_to_rad(i * 35.0), 0.0)
		r_mesh.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		_orbit_root.add_child(r_mesh)
		_orbit_rings.append(r_mesh)

	_wrist_l = Fx.mesh(Fx.ring(0.22, 0.025), teal_mat)
	_wrist_l.name = "WristChakramL"
	_wrist_l.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var sock_l: Node3D = get_socket("wrist_l")
	if sock_l == null:
		sock_l = get_socket("palm_l")
	if sock_l != null:
		sock_l.add_child(_wrist_l)
	else:
		add_child(_wrist_l)

	_wrist_r = Fx.mesh(Fx.ring(0.24, 0.028), gold_mat)
	_wrist_r.name = "WristChakramR"
	_wrist_r.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var sock_r: Node3D = get_socket("wrist_r")
	if sock_r == null:
		sock_r = get_socket("hand_r")
	if sock_r == null:
		sock_r = get_socket("palm_r")
	if sock_r != null:
		sock_r.add_child(_wrist_r)
	else:
		add_child(_wrist_r)


func set_ring_held(held: bool) -> void:
	_ring_held = held
	if _wrist_r != null:
		_wrist_r.visible = held


func is_ring_held() -> bool:
	return _ring_held


func update_pose(state: int, velocity: Vector3, yaw: float, on_floor: bool, max_bank: float, delta: float) -> void:
	super(state, velocity, yaw, on_floor, max_bank, delta)
	_spin += delta * (4.2 if PetrelHero.AIR_STATES.has(state) else 1.8)
	for i: int in _orbit_rings.size():
		var ring_node: MeshInstance3D = _orbit_rings[i]
		var dir: float = 1.0 if i % 2 == 0 else -1.0
		ring_node.rotation.y += delta * dir * (1.2 + float(i) * 0.45)
		ring_node.rotation.z = sin(_spin + float(i) * 1.4) * 0.25
	if _wrist_l != null:
		_wrist_l.rotation.y = _spin * 2.5
	if _wrist_r != null and _wrist_r.visible:
		_wrist_r.rotation.y = -_spin * 2.8
