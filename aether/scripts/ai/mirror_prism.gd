class_name MirrorPrism
extends AnimatableBody3D

## One of the Rift-Archon's wards. Light thrown at its face comes straight back at the crew. It breaks to anything
## solid (steel, fists, lines, a returning hammer), and to light that comes from inside the ring.

const LIGHT: Array[String] = ["repulsor", "arc_laser", "micro_missile", "keel_beam", "chain_lightning", "storm_edge", "storm_crescent", "impact_web", "taser_web"]
const TALL: float = 2.4

var archon: BossRiftArchon
var index: int = 0

var _hp: float = 260.0
var _model: Node3D
var _shape: CollisionShape3D
var _bounce_ms: int = 0
var _size: float = 1.0


func setup(owner_boss: BossRiftArchon, i: int, size: float, hp: float) -> void:
	archon = owner_boss
	index = i
	_size = size
	_hp = hp
	name = "MirrorPrism_%d" % i


func _ready() -> void:
	add_to_group("mirror_prisms")
	add_to_group("damageable")
	collision_layer = 8
	collision_mask = 0
	sync_to_physics = false
	top_level = true
	set_meta("aim_height", TALL * 0.5 * _size)
	set_meta("reach", 0.4 * _size)
	_shape = Fx.box_collider(Vector3(0.95, TALL, 0.95) * _size, Vector3(0, TALL * 0.5, 0) * _size)
	add_child(_shape)
	_model = Identity.model(BossBase.SHARED + "prism_obelisk_shield_lod0.glb", Vector3(1, TALL, 1), archon.kit.glow_color)
	_model.scale = Vector3.ONE * _size
	add_child(_model)
	Fx.smooth(self)


func is_standing() -> bool:
	return visible


func get_hp() -> float:
	return _hp


func get_visual() -> Node3D:
	return _model


func set_standing(standing: bool, hp: float) -> void:
	visible = standing
	_hp = hp
	collision_layer = 8 if standing else 0
	if standing and not is_in_group("mirror_prisms"):
		add_to_group("mirror_prisms")
	elif not standing:
		remove_from_group("mirror_prisms")


## Host only, like every apply_damage.
func apply_damage(payload: Dictionary) -> void:
	var source: int = int(payload.get("source_peer_id", 0))
	if not NetProtocol.is_server_authority() or not is_standing() or source == 0:
		return
	var tag: String = str(payload.get("source_tag", ""))
	var amount: float = float(payload.get("amount", 0.0))
	if LIGHT.has(tag) and not _is_flanked(source):
		_reflect(source, amount, payload.get("hit_position", Fx.center(self)))
		return
	if tag == "hammer_recall":
		amount = _hp
	_hp -= amount
	VfxManager.spark(payload.get("hit_position", Fx.center(self)), Vector3.UP, archon.kit.glow_color, 14)
	if _hp <= 0.0:
		archon.shatter_prism(index)


func apply_knockback(_impulse: Vector3) -> void:
	pass


## True when the shooter has rolled past the ring and stands between prism and titan.
func _is_flanked(peer: int) -> bool:
	for hero: Node in get_tree().get_nodes_in_group("heroes"):
		if int(hero.call("get_peer_id")) == peer:
			var out: Vector3 = (global_position - archon.global_position) * Vector3(1, 0, 1)
			var to: Vector3 = ((hero as Node3D).global_position - global_position) * Vector3(1, 0, 1)
			return out.normalized().dot(to.normalized()) < -0.15
	return false


## Prefers a crewmate of whoever fired. Alone, it is always return to sender.
func _reflect(peer: int, amount: float, at: Vector3) -> void:
	var now: int = Time.get_ticks_msec()
	if now - _bounce_ms < 90:
		return
	_bounce_ms = now
	var best: Node3D = null
	var best_d: float = 90.0
	for hero: Node3D in Fx.near(get_tree(), &"heroes", at, 90.0):
		var d: float = hero.global_position.distance_to(at) + (60.0 if int(hero.call("get_peer_id")) == peer else 0.0)
		if best == null or d < best_d:
			best = hero
			best_d = d
	if best == null:
		return
	_rpc_bounce.rpc(at, Fx.center(best))
	PhysicsImpactBus.impact(best, 0, minf(amount * 0.35, 22.0), "prism_reflect", (Fx.center(best) - at).normalized() * 5.0, Fx.center(best))


@rpc("authority", "call_local", "unreliable")
func _rpc_bounce(from: Vector3, to: Vector3) -> void:
	Fx.beam(archon.get_parent(), from, to, 0.09, archon.kit.glow_color, 0.14)
	VfxManager.sound("shield_parry", from)


## Skein's line around it: one hard pull and it comes out of orbit.
@rpc("any_peer", "call_local", "reliable")
func on_yanked(_peer: int) -> void:
	if NetProtocol.is_server_authority() and is_standing():
		archon.shatter_prism(index)
