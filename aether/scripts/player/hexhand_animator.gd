class_name HexhandAnimator
extends HeroRigAnimator

## Hexhand's visual extras: glowing arcane bo-staff mounted in the right hand
## plus 4 orbiting talisman card quads circling the chest core.

var _staff: Node3D
var _card_root: Node3D
var _cards: Array[MeshInstance3D] = []
var _orbit: float = 0.0


func _has_jets() -> bool:
	return false


func _ready() -> void:
	super()
	var shaft_mat: StandardMaterial3D = Fx.matte(Color(0.22, 0.1, 0.34), 0.7)
	var tip_mat: StandardMaterial3D = Fx.glow(Color(0.98, 0.26, 0.78), 3.6)
	var card_gold: StandardMaterial3D = Fx.glow(Color(0.92, 0.72, 0.25), 2.4)

	# Arcane bo-staff in hand_r (or palm_r fallback)
	_staff = Node3D.new()
	_staff.name = "ArcaneBoStaff"
	var shaft: MeshInstance3D = Fx.mesh(Fx.tube(0.035, 1.85), shaft_mat)
	_staff.add_child(shaft)
	for end_y: float in [-0.94, 0.94]:
		var tip: MeshInstance3D = Fx.mesh(Fx.ball(0.068), tip_mat)
		tip.position = Vector3(0.0, end_y, 0.0)
		tip.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		_staff.add_child(tip)
	var hand_sock: Node3D = get_socket("hand_r")
	if hand_sock == null:
		hand_sock = get_socket("palm_r")
	if hand_sock != null:
		hand_sock.add_child(_staff)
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
		var card: MeshInstance3D = Fx.mesh(Fx.box(Vector3(0.08, 0.13, 0.01)), tip_mat if i % 2 == 0 else card_gold)
		card.name = "Card_%d" % i
		card.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		_card_root.add_child(card)
		_cards.append(card)


func update_pose(state: int, velocity: Vector3, yaw: float, on_floor: bool, max_bank: float, delta: float) -> void:
	super(state, velocity, yaw, on_floor, max_bank, delta)
	_orbit += delta * (3.2 if PetrelHero.AIR_STATES.has(state) else 1.5)
	for i: int in _cards.size():
		var ang: float = _orbit + float(i) * (TAU / 4.0)
		var card: MeshInstance3D = _cards[i]
		card.position = Vector3(cos(ang) * 0.42, sin(_orbit * 1.4 + float(i)) * 0.08, sin(ang) * 0.42)
		card.rotation = Vector3(0.0, -ang + PI * 0.5, sin(_orbit * 2.0 + float(i)) * 0.18)
