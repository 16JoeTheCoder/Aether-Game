class_name HexhandAnimator
extends HeroRigAnimator

## Hexhand's visual extras: glowing arcane bo-staff mounted in the right hand
## plus 4 orbiting talisman card quads circling the chest core.

## Middle of the right fist in the hand bone, and how far the staff's middle sits above it.
const GRIP_AT: Vector3 = Vector3(-0.035, 0.085, 0.0)
const GRIP_BASIS: Basis = Basis(Vector3(1, 0, 0), Vector3(0, 0, 1), Vector3(0, -1, 0))
const GRIP_SLIDE: float = 0.22
## Standing still the staff is set upright beside her, its foot on the ground.
const PLANT_SLIDE: float = 0.06
const PLANTED: Array[String] = ["idle_grounded", "idle_var_a", "idle_var_b"]

var _staff: Node3D
var _card_root: Node3D
var _cards: Array[Node3D] = []
var _orbit: float = 0.0
var _plant: float = 0.0
const GEAR: String = "generated.hero_hexhand.hexhand_"
var _glows: Array[Node3D] = []


func _has_jets() -> bool:
	return false


func _ready() -> void:
	super()
	var shaft_mat: StandardMaterial3D = Fx.matte(Color(0.22, 0.1, 0.34), 0.7)
	var tip_mat: StandardMaterial3D = Fx.glow(Color(0.98, 0.26, 0.78), 3.6)
	var card_gold: StandardMaterial3D = Fx.glow(Color(0.92, 0.72, 0.25), 2.4)

	# Arcane bo-staff in hand_r (or palm_r fallback)
	var alt_staff: Node3D = HeroGear.load_piece("generated.hero_alt_gear.hexhand_alt_staff")
	if alt_staff != null:
		_staff = alt_staff
		_staff.name = "ArcaneBoStaff"
	else:
		_staff = Node3D.new()
		_staff.name = "ArcaneBoStaff"
		var shaft: MeshInstance3D = Fx.mesh(Fx.tube(0.035, 1.85), shaft_mat)
		_staff.add_child(shaft)
		var head: Node3D = HeroGear.load_piece(GEAR + "staff_head")
		if head != null:
			head.position = Vector3(0.0, 0.86, 0.0)
			_staff.add_child(head)
			_add_glow(head)
		for end_y: float in ([-0.94] if head != null else [-0.94, 0.94]):
			var tip: MeshInstance3D = Fx.mesh(Fx.ball(0.068), tip_mat)
			tip.position = Vector3(0.0, end_y, 0.0)
			tip.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			_staff.add_child(tip)
	var hand_sock: Node3D = get_socket("hand_r")
	if hand_sock == null:
		hand_sock = get_socket("palm_r")
	if hand_sock != null:
		hand_sock.add_child(_staff)
		# Across the fist, thumb side up: the line a sword lies on in the library clips.
		_staff.transform = Transform3D(GRIP_BASIS, GRIP_AT + GRIP_BASIS.y * GRIP_SLIDE)
	else:
		add_child(_staff)
		_staff.position = Vector3(-0.35, 1.1, 0.15)

	# 4 orbiting glowing talisman card quads around chest_core
	_card_root = Node3D.new()
	_card_root.name = "TalismanCards"
	var chest_sock: Node3D = get_socket("chest_core")
	if chest_sock != null:
		chest_sock.add_child(_card_root)
	else:
		add_child(_card_root)
		_card_root.position = Vector3(0.0, 1.25, 0.0)
	for i: int in 4:
		var card: Node3D = HeroGear.load_piece(GEAR + "card")
		if card == null:
			var box: MeshInstance3D = Fx.mesh(Fx.box(Vector3(0.08, 0.13, 0.01)), tip_mat if i % 2 == 0 else card_gold)
			box.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			card = box
		card.name = "Card_%d" % i
		_card_root.add_child(card)
		_cards.append(card)

	HeroGear.wear(self, GEAR + "card_fan", "hand_l", Vector3(0.0, 0.07, 0.0), Vector3.ZERO, "", true, 0.55)
	_add_glow(HeroGear.wear(self, GEAR + "arcane_orb", "hand_l", Vector3(0.02, 0.12, 0.2), Vector3.ZERO, "", true, 0.8))
	HeroGear.wear(self, GEAR + "half_cape", "spine_03", Vector3(0.0, 0.14, -0.22), Vector3(14.0, 0.0, 0.0), "back", false, 0.78)
	HeroGear.wear(self, GEAR + "collar", "neck_01", Vector3(0.0, 0.0, 0.0), Vector3.ZERO, "chest", false, 0.65)
	HeroGear.wear(self, GEAR + "card_holster", "pelvis", Vector3.ZERO, Vector3.ZERO, "belt", false, 0.8)


func _add_glow(piece: Node3D) -> void:
	var glow: Node3D = HeroGear.part(piece, "emissive_slot")
	if glow != null:
		_glows.append(glow)


func update_pose(state: int, velocity: Vector3, yaw: float, on_floor: bool, max_bank: float, delta: float) -> void:
	super(state, velocity, yaw, on_floor, max_bank, delta)
	_hold_staff(on_floor, delta)
	_orbit += delta * (3.2 if PetrelHero.AIR_STATES.has(state) else 1.5)
	for i: int in _cards.size():
		var ang: float = _orbit + float(i) * (TAU / 4.0)
		var card: Node3D = _cards[i]
		card.position = Vector3(cos(ang) * 0.42, sin(_orbit * 1.4 + float(i)) * 0.08, sin(ang) * 0.42)
		card.rotation = Vector3(0.0, -ang + PI * 0.5, sin(_orbit * 2.0 + float(i)) * 0.18)
	for glow: Node3D in _glows:
		glow.scale = Vector3.ONE * (1.0 + 0.08 * sin(_orbit * 2.0))


## Between upright at rest, flat-cleared when knocked down, and across the fist in a fight or on the move.
func _hold_staff(on_floor: bool, delta: float) -> void:
	var socket: Node3D = _staff.get_parent() as Node3D
	if socket == null or socket == self or not socket.is_inside_tree():
		return
	var downed: bool = get_hit_phase() != GameTypes.HitPhase.NONE or get_base_clip() in ["down_ground", "get_up", "tumble_back", "slip_back"]
	if downed:
		# Keep the 1.85 m bo-staff angled strictly outward away from the torso during knockdown/get-up.
		var clear_basis: Basis = GRIP_BASIS * Basis.from_euler(Vector3(deg_to_rad(-18.0), 0.0, deg_to_rad(-58.0)))
		_staff.transform = Transform3D(clear_basis, GRIP_AT + Vector3(-0.14, 0.08, 0.10) + clear_basis.y * 0.34)
		return
	var resting: bool = on_floor and not _moving and PLANTED.has(get_base_clip()) and get_upper_blend() < 0.05
	_plant = move_toward(_plant, 1.0 if resting else 0.0, delta * (4.0 if resting else 16.0))
	var upright: Basis = socket.global_basis.orthonormalized().inverse() * global_basis.orthonormalized()
	var held: Basis = Basis(GRIP_BASIS.get_rotation_quaternion().slerp(upright.get_rotation_quaternion(), _plant))
	_staff.transform = Transform3D(held, GRIP_AT + held.y * lerpf(GRIP_SLIDE, PLANT_SLIDE, _plant))
