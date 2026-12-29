class_name HitFeel
extends RefCounted

## What a hit feels like to the one who lands it: attacker and target freeze for a blink (never the world), the camera
## is knocked along the blow, and the surface answers with its own debris and layers of sound. Shows only, decides nothing.
## Every number is in game_config.json under hit_feel.

const SURFACE_COLORS: Dictionary = {"flesh": Color(0.45, 0.05, 0.05), "stone": Color(0.5, 0.46, 0.42), "metal": Color(1.0, 0.72, 0.35), "wood": Color(0.45, 0.3, 0.17), "crystal": Color(0.6, 0.85, 1.0)}

static var _last_ms: Dictionary = {}


## PhysicsImpactBus calls this for every impact this machine sends out.
static func strike(target: Node, payload: Dictionary) -> void:
	var body: Node3D = target as Node3D
	if body == null or float(payload.get("amount", 0.0)) <= 0.0 or DisplayServer.get_name() == "headless" or not body.is_inside_tree():
		return
	var tag: String = str(payload.get("source_tag", ""))
	var kind: String = str(GameConfig.value("hit_feel.tags." + tag, GameConfig.value("hit_feel.default_class", "shot")))
	if kind == "none":
		return
	var attacker: PetrelHero = _local_hero(body.get_tree())
	if attacker == null or int(payload.get("source_peer_id", 0)) != attacker.get_peer_id():
		return
	var now: int = Time.get_ticks_msec()
	var gap: String = "%s/%d" % [tag, target.get_instance_id()]
	if now - int(_last_ms.get(gap, -1000)) < int(GameConfig.num("hit_feel.min_gap_ms", 45)):
		return
	if _last_ms.size() > 200:
		_last_ms.clear()
	_last_ms[gap] = now
	var spec: Dictionary = GameConfig.value("hit_feel.classes." + kind, {}) as Dictionary
	var at: Vector3 = payload.get("hit_position", Vector3.ZERO)
	if at == Vector3.ZERO:
		at = Fx.center(body)
	var way: Vector3 = (at - Fx.center(attacker)).normalized()
	var surface: String = surface_of(target)
	var first: bool = now != int(_last_ms.get("kick", 0))
	_last_ms["kick"] = now
	var stop: float = float(spec.get("stop_ms", 0)) * 0.001
	if stop > 0.0:
		freeze(target, stop)
		if first:
			freeze(attacker.get_animator(), stop)
			attacker.get_camera_rig().kick(way, float(spec.get("kick", 0.0)))
	VfxManager.debris(at, -way, surface, int(spec.get("sparks", 0)), int(spec.get("chips", 0)))
	AudioMixer.play_at("hit_" + surface, at)
	if surface == "flesh" and kind in ["medium", "heavy"]:
		AudioMixer.play_at_tuned("hit_flesh_wet", at, -7.0, randf_range(0.8, 1.0))
	var thump: float = float(spec.get("thump_db", -60.0))
	if first and thump > -40.0:
		AudioMixer.play_at_tuned("thump", at, thump, randf_range(0.9, 1.1), 0.0, 24.0)


static func _local_hero(tree: SceneTree) -> PetrelHero:
	for hero: Node in tree.get_nodes_in_group("heroes"):
		if hero is PetrelHero and (hero as PetrelHero).is_local():
			return hero as PetrelHero
	return null


## What a thing is made of, for debris and sound.
static func surface_of(target: Node) -> String:
	if target.has_method("get_surface"):
		return str(target.call("get_surface"))
	var owner_boss: Node = target.get("boss") as Node if "boss" in target else target
	if owner_boss is BossBase:
		return str(GameConfig.value("hit_feel.boss_surfaces." + String((owner_boss as BossBase).kit.boss_id), "flesh"))
	if target.is_in_group("enemies"):
		return "flesh"
	if target is VolatileCrystal:
		return "crystal"
	if target.is_in_group("built_module"):
		return "metal"
	return "wood" if target.is_in_group("destructible_props") else "stone"


## Holds every animation under a node still. Movement and the world go on.
static func freeze(node: Node, seconds: float) -> void:
	if node == null or seconds <= 0.0:
		return
	var until: int = Time.get_ticks_msec() + int(seconds * 1000.0)
	node.set_meta("frozen_until", maxi(until, int(node.get_meta("frozen_until", 0))))
	var players: Array[Node] = node.find_children("*", "AnimationMixer", true, false)
	for player: Node in players:
		player.process_mode = Node.PROCESS_MODE_DISABLED
	# Real seconds: a slowed world must not stretch the freeze.
	node.get_tree().create_timer(seconds, true, false, true).timeout.connect(_thaw.bind(node.get_instance_id()))


static func _thaw(id: int) -> void:
	var node: Node = instance_from_id(id) as Node
	if node == null or Time.get_ticks_msec() < int(node.get_meta("frozen_until", 0)) - 8:
		return
	for player: Node in node.find_children("*", "AnimationMixer", true, false):
		player.process_mode = Node.PROCESS_MODE_INHERIT
