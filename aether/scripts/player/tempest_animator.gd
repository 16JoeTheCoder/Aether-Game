class_name TempestAnimator
extends HeroRigAnimator

## Tempest's extras on the shared rig: the weapon in the right fist (salvaged maul, then the Stormcrown axe, which
## grows its crown in Act 3), the cape and the Odinforce regalia.

const HAMMER: String = "res://assets/models/shared_attachments/storm_hammer_lod0.glb"
const AXE: String = "res://assets/models/shared_attachments/storm_axe_lod0.glb"
const MOVES: Dictionary = {
	"idle_grounded": {"loop": true, "in": 0.25},
	"idle_var_a": {"loop": true, "in": 0.45},
	"idle_var_b": {"loop": true, "in": 0.45},
	"tempest_hover": {"loop": true, "in": 0.35},
	"tempest_flight_cruise": {"loop": true, "in": 0.28},
	"tempest_flight_boost": {"loop": true, "in": 0.20},
}

var _hammer: Node3D
var _held: bool = true
var _cape: TempestCape
var _regalia: TempestRegalia


func _author_own(skeleton: Skeleton3D) -> void:
	TempestPoses.fill(_player, skeleton)
	_moves = _moves.duplicate()
	_moves.merge(MOVES, true)


func _ready() -> void:
	super()
	var skeleton: Skeleton3D = find_child("Skeleton3D", true, false) as Skeleton3D
	_regalia = TempestRegalia.new()
	add_child(_regalia)
	_regalia.setup(self, skeleton)
	_cape = TempestCape.new()
	add_child(_cape)
	_cape.setup(self, skeleton)
	_arm()


func weapon_path() -> String:
	return HAMMER if get_origin_tier() == GameTypes.OriginTier.MK1_SCRAP else AXE


static func crown(weapon: Node3D, crowned: bool) -> void:
	for part: Node in weapon.find_children("Crown*", "Node3D", true, false):
		(part as Node3D).visible = crowned


func _arm() -> void:
	if _hammer != null:
		_hammer.queue_free()
	_hammer = Identity.model(weapon_path(), Vector3(0.6, 0.4, 0.4), Color(0.3, 0.34, 0.4))
	_hammer.scale = Vector3.ONE * (1.12 if get_origin_tier() == GameTypes.OriginTier.OMEGA_SUIT else 1.0)
	_hammer.visible = _held
	crown(_hammer, get_origin_tier() == GameTypes.OriginTier.OMEGA_SUIT)
	get_socket("hand_r").add_child(_hammer)
	dress_weapon(_hammer)


## A new Mark reforges the weapon in a flash of lightning.
func set_origin_tier(tier: int) -> void:
	var changed: bool = tier != get_origin_tier()
	super(tier)
	if not changed or _hammer == null:
		return
	_arm()
	# The lobby's display stand changes quietly.
	if get_parent() is PetrelHero and get_parent().is_node_ready():
		var at: Vector3 = get_socket("hand_r").global_position
		VfxManager.lightning(at + Vector3.UP * 50.0, at)
		Fx.pulse(get_parent().get_parent(), at, 2.4, _kit.emissive_color, 0.5, true)


func set_hammer_in_hand(held: bool) -> void:
	_held = held
	_hammer.visible = held


func is_hammer_in_hand() -> bool:
	return _hammer.visible


func get_weapon() -> Node3D:
	return _hammer


func get_cape() -> TempestCape:
	return _cape


func get_regalia() -> TempestRegalia:
	return _regalia


## Forged steel, worn edges and lit runes, for the weapon in the fist and the one in the air.
func dress_weapon(weapon: Node3D) -> void:
	crown(weapon, get_origin_tier() == GameTypes.OriginTier.OMEGA_SUIT)
	_regalia.dress_weapon(weapon, get_origin_tier())


## Odin's helmet, burning eyes and a live weapon, for as long as the Odinforce lasts.
func set_odinforce(active: bool) -> void:
	_regalia.show_helmet(active)
	_regalia.set_blaze(1.0 if active else 0.0)
	_regalia.set_weapon_charge(1.0 if active else 0.0)
	_cape.set_storm(1.0 if active else 0.0)
	_cape.gust(global_position + global_basis.z * 2.0, 1.0)


func _has_jets() -> bool:
	return false


func _flight_clip_for(state: int, velocity: Vector3) -> String:
	match state:
		GameTypes.MovementState.FLIGHT_BOOST:
			return _prefer("tempest_flight_boost", "tempest_flight_cruise")
		GameTypes.MovementState.FLIGHT_CRUISE:
			return _prefer("tempest_flight_cruise", "tempest_hover") if velocity.length() > 5.0 else _prefer("tempest_hover", "hover_idle")
		_:
			return _prefer("tempest_hover", "hover_idle")


func _flight_pitch_scale(state: int) -> float:
	return 0.24 if state == GameTypes.MovementState.FLIGHT_BOOST else 0.14


func update_pose(state: int, velocity: Vector3, yaw: float, on_floor: bool, max_bank: float, delta: float) -> void:
	super(state, velocity, yaw, on_floor, max_bank, delta)
	var gliding: bool = PetrelHero.AIR_STATES.has(state)
	# Hold the hammer pointed cleanly forward in flight (no helicopter spinning or awkward flourish).
	var target_rot: Vector3 = Vector3(-0.34, 0.0, 0.0) if gliding else Vector3.ZERO
	_hammer.rotation = _hammer.rotation.lerp(target_rot, 1.0 - exp(-12.0 * delta))
