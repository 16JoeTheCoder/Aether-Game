class_name MortalRespawn
extends Node3D

## Death rules: downed -> unarmoured run back to the Power Core -> armoured again. The Last Stand removes the middle step.

const DOWNED_S: float = 20.0
const REVIVE_S: float = 3.0
const REVIVE_RANGE_M: float = 2.5
const CORE_THROW_M: float = 16.0

var _hero: PetrelHero
var _enabled: bool = true
var _last_stand: bool = false
var _eliminated: bool = false
var _core: PowerCore
var _downed_left: float = 0.0
var _revive: float = 0.0
var _smoke_left: float = 0.0


func setup(hero: PetrelHero) -> void:
	_hero = hero
	GameEvents.desperate_last_stand_triggered.connect(_on_last_stand)


func is_enabled() -> bool:
	return _enabled


func is_eliminated() -> bool:
	return _eliminated


func is_last_stand() -> bool:
	return _last_stand


func is_smoked() -> bool:
	return _smoke_left > 0.0


func get_core() -> PowerCore:
	return _core if is_instance_valid(_core) else null


func _on_last_stand() -> void:
	_enabled = false
	_last_stand = true
	_hero.get_animator().set_last_stand(true)


func on_hp_depleted() -> void:
	if _hero.get_movement_state() == GameTypes.MovementState.MORTAL_DEPOWERED:
		_lose_mortal()
	elif _ally_can_help():
		_downed_left = DOWNED_S
		_revive = 0.0
		_hero.set_state(GameTypes.MovementState.DOWNED)
	else:
		_die()


func _ally_can_help() -> bool:
	for other: Node in get_tree().get_nodes_in_group("heroes"):
		if other != _hero and not (other as PetrelHero).is_eliminated() and (other as PetrelHero).is_armored():
			return true
	return false


func _die() -> void:
	if not _enabled:
		eliminate()
		return
	var crater: Vector3 = _hero.global_position
	var away: Vector3 = Vector3(crater.x, 0, crater.z).normalized() if Vector2(crater.x, crater.z).length() > 1.0 else Vector3.BACK
	var spot: Vector3 = _hero.ground_point(crater + away * CORE_THROW_M)
	if is_instance_valid(_core):
		_core.queue_free()
	_core = PowerCore.new()
	_core.setup(_hero.get_peer_id())
	_hero.get_parent().add_child(_core)
	_core.global_position = spot
	_hero.become_mortal(_hero.ground_point(crater))
	_smoke_left = GameConfig.num("hero_iron_man.solo_mortal_smoke_duration_s", 5.0)
	GameEvents.hero_mortal_respawned.emit(_hero.get_peer_id(), crater)


## Dying without the suit costs one Mark and sends the hero back to the compound.
func _lose_mortal() -> void:
	if not _enabled:
		eliminate()
		return
	if is_instance_valid(_core):
		_core.queue_free()
	_hero.set_origin_tier(maxi(0, _hero.get_origin_tier() - 1))
	_hero.rearm()
	_hero.recall_to(Vector3(5, 0.3, 3))
	GameEvents.chaos_ticker_logged.emit("Suit rebuilt at the compound, one Mark poorer.")


func reclaim(core: PowerCore) -> void:
	if _hero.get_movement_state() != GameTypes.MovementState.MORTAL_DEPOWERED:
		return
	core.queue_free()
	_core = null
	_hero.rearm()
	GameEvents.hero_power_core_reclaimed.emit(_hero.get_peer_id())


## Speeds up a revive in progress.
func help(seconds: float) -> void:
	_revive += seconds


func eliminate() -> void:
	_eliminated = true
	_hero.set_state(GameTypes.MovementState.DOWNED)
	_hero.vanish()


func tick(delta: float) -> void:
	_smoke_left = maxf(0.0, _smoke_left - delta)
	if _eliminated or _hero.get_movement_state() != GameTypes.MovementState.DOWNED:
		return
	_downed_left -= delta
	var helped: bool = false
	for other: Node in get_tree().get_nodes_in_group("heroes"):
		if other != _hero and (other as PetrelHero).is_armored() and (other as PetrelHero).global_position.distance_to(_hero.global_position) < REVIVE_RANGE_M:
			helped = true
	_revive = _revive + delta if helped else maxf(0.0, _revive - delta)
	if _revive >= REVIVE_S:
		_hero.revive(0.4)
	elif _downed_left <= 0.0:
		_die()
