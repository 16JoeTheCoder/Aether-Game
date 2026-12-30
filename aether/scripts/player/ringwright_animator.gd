class_name RingwrightAnimator
extends HeroRigAnimator

## Ringwright's visual extras: 3 orbiting golden/teal chakram rings on the back socket
## plus wrist chakrams on both hands (right chakram hides while Ring Saw is thrown).

var _orbit_root: Node3D
var _orbit_rings: Array[MeshInstance3D] = []
var _wrist_l: MeshInstance3D
var _wrist_r: MeshInstance3D
var _ring_held: bool = true
## Generated gear; the primitives above stay only where a file is missing.
const GEAR: String = "generated.hero_ringwright.ringwright_"
var _halo_pivot: Node3D
var _sun_glow: Node3D
var _gear_wrist_l: Node3D
var _gear_wrist_r: Node3D
var _chakram: Node3D
var _chakram_large: Node3D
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

	var halo: Node3D = HeroGear.wear(self, "generated.hero_alt_gear.ringwright_alt_halo", "spine_03", Vector3(0.0, 0.12, -0.20), Vector3.ZERO, "back")
	if halo != null:
		_orbit_root.visible = false
		_halo_pivot = HeroGear.part(halo, "spin_pivot")
	var sun: Node3D = HeroGear.wear(self, GEAR + "chest_sun", "spine_03", Vector3(0.0, 0.03, 0.11), Vector3.ZERO, "chest", false, 0.55)
	_sun_glow = HeroGear.part(sun, "emissive_slot")
	HeroGear.wear(self, GEAR + "pauldron_l", "upperarm_l", Vector3(0.03, 0.03, 0.0), Vector3(0, 180, 0), "pauldron_l", false, 0.6)
	_chakram = HeroGear.wear(self, GEAR + "chakram", "hand_r", Vector3(0.0, 0.08, 0.0), Vector3.ZERO, "", true)
	_chakram_large = HeroGear.wear(self, GEAR + "chakram_large", "hand_r", Vector3(0.0, 0.08, 0.0), Vector3.ZERO, "", true)
	if _chakram_large != null:
		_chakram_large.visible = false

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

	_gear_wrist_l = HeroGear.wear(self, GEAR + "wrist_ring_l", "lowerarm_l", Vector3(0.0, 0.2, 0.0), Vector3.ZERO, "gauntlet_l", true)
	if _gear_wrist_l != null:
		_wrist_l.visible = false
	_gear_wrist_r = HeroGear.wear(self, GEAR + "wrist_ring_r", "lowerarm_r", Vector3(0.0, 0.2, 0.0), Vector3.ZERO, "gauntlet_r", true)
	if _gear_wrist_r != null:
		_wrist_r.queue_free()
		_wrist_r = null


func set_ring_held(held: bool) -> void:
	_ring_held = held
	if _wrist_r != null:
		_wrist_r.visible = held
	if _gear_wrist_r != null:
		_gear_wrist_r.visible = held
	if not held:
		_show_blades(false)


## The great crescent only comes out for a heavy swing; neither is in the hand while the ring flies.
func _show_blades(heavy: bool) -> void:
	if _chakram != null:
		_chakram.visible = _ring_held and not heavy
	if _chakram_large != null:
		_chakram_large.visible = _ring_held and heavy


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
	if _gear_wrist_l != null:
		_gear_wrist_l.rotation.y = _spin * 2.5
	if _gear_wrist_r != null:
		_gear_wrist_r.rotation.y = -_spin * 2.8
	if _halo_pivot != null:
		_halo_pivot.rotation.z += delta * (4.2 if PetrelHero.AIR_STATES.has(state) else 1.8)
	if _sun_glow != null:
		_sun_glow.scale = Vector3.ONE * (1.0 + 0.08 * sin(_spin * 1.7))
	_show_blades(get_upper_blend() > 0.05 and get_upper_clip().contains("heavy"))
