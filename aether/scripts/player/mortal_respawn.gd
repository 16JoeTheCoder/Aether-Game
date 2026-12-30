class_name MortalRespawn
extends Node3D

## Pass 6 survival death & respawn rules:
## - Solo dies immediately -> respawns at home village or nearest standing outpost after 5 s with 5 s protection.
## - Co-op: at 0 HP downed for 20 s (can crawl); teammate revives free via F or proximity; bleeding out counts as a death.
## - No Power-Core run and no Mark loss.
## - When the home village falls (DESPERATE_LAST_STAND), respawns disable (permadeath); downed teammates can still be revived.

const REVIVE_S: float = 2.5
const REVIVE_RANGE_M: float = 3.2

var _hero: PetrelHero
var _enabled: bool = true
var _last_stand: bool = false
var _eliminated: bool = false
var _respawning: bool = false
var _respawn_left: float = 0.0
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


func is_respawning() -> bool:
	return _respawning


func get_respawn_left() -> float:
	return _respawn_left


func get_downed_left() -> float:
	return _downed_left


func is_last_stand() -> bool:
	return _last_stand


func is_smoked() -> bool:
	return _smoke_left > 0.0


func get_core() -> PowerCore:
	return null


func _on_last_stand() -> void:
	_enabled = false
	_last_stand = true
	_hero.get_animator().set_last_stand(true)


func on_hp_depleted() -> void:
	if _eliminated or _respawning:
		return
	if _ally_can_help():
		_downed_left = GameConfig.num("survival.bleedout_s", 20.0)
		_revive = 0.0
		_hero.set_state(GameTypes.MovementState.DOWNED)
		CookedLedger.note(_hero.get_peer_id(), "downed")
		GameEvents.chaos_ticker_logged.emit("%s is downed! Revive within %d s." % [_hero.get_kit().display_name, int(_downed_left)])
	else:
		_commit_death()


func _ally_can_help() -> bool:
	for other: Node in get_tree().get_nodes_in_group("heroes"):
		var mate: PetrelHero = other as PetrelHero
		if mate != _hero and not mate.is_eliminated() and mate.get_movement_state() != GameTypes.MovementState.DOWNED:
			return true
	return false


func _commit_death() -> void:
	var director: RunDirector = get_tree().get_first_node_in_group("run_director") as RunDirector
	if director != null:
		director.report_hero_death(_hero.get_peer_id())
	GameEvents.hero_mortal_respawned.emit(_hero.get_peer_id(), _hero.global_position)
	if not _enabled:
		eliminate()
		return
	_respawning = true
	_respawn_left = GameConfig.num("survival.respawn_delay_s", 5.0)
	_hero.set_state(GameTypes.MovementState.DOWNED)
	_hero.vanish()


func _finish_respawn() -> void:
	_respawning = false
	_respawn_left = 0.0
	var protect: float = GameConfig.num("survival.respawn_protection_s", 5.0)
	_smoke_left = protect
	var spot: Vector3 = Vector3(5.0, 0.3, 3.0)
	var director: RunDirector = get_tree().get_first_node_in_group("run_director") as RunDirector
	if director != null and director.has_method("get_nearest_respawn_point"):
		spot = director.call("get_nearest_respawn_point", _hero.global_position)
	_hero.reappear(spot, protect)
	GameEvents.hero_power_core_reclaimed.emit(_hero.get_peer_id())


func reclaim(_core: PowerCore) -> void:
	pass


## Speeds up a free teammate revive in progress (pressing F).
func help(seconds: float) -> void:
	_revive += seconds


func eliminate() -> void:
	_eliminated = true
	_respawning = false
	_hero.set_state(GameTypes.MovementState.DOWNED)
	_hero.vanish()


func tick(delta: float) -> void:
	_smoke_left = maxf(0.0, _smoke_left - delta)
	if _respawning:
		_respawn_left -= delta
		if _respawn_left <= 0.0:
			_finish_respawn()
		return
	if _eliminated or _hero.get_movement_state() != GameTypes.MovementState.DOWNED:
		return
	_downed_left -= delta
	var helped: bool = false
	for other: Node in get_tree().get_nodes_in_group("heroes"):
		var mate: PetrelHero = other as PetrelHero
		if mate != _hero and not mate.is_eliminated() and mate.is_armored() and mate.global_position.distance_to(_hero.global_position) < REVIVE_RANGE_M:
			helped = true
	_revive = _revive + delta if helped else maxf(0.0, _revive - delta * 0.5)
	if _revive >= REVIVE_S:
		_downed_left = 0.0
		_revive = 0.0
		_smoke_left = 2.0
		_hero.revive(0.5)
	elif _downed_left <= 0.0:
		_commit_death()
