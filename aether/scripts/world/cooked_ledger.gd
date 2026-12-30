class_name CookedLedger
extends Node

## Who is how cooked. The host keeps two things about every player:
## plates, which break off in this life and are all back after a respawn, and the tally of the whole session, which only
## decides how burnt the suit looks and what the report card says. The tally never changes damage or survival.

signal plates_changed(peer_id: int, missing: int, cracked: int)
signal plate_lost(peer_id: int, plate: int, impulse: Vector3)
signal word_shouted(word: String, at: Vector3, size: float)
signal tier_changed(peer_id: int, tier: int)
## Everybody's cards, after a titan falls and at the end of a run.
signal cards_ready(cards: Array)

enum Plate { HELMET, CHEST, PAULDRON, GAUNTLET, THRUSTER, GREAVES }

const PLATES: int = 6
const ALL: int = 63
const TIERS: Array[String] = ["Raw", "Medium", "Well Done", "Charred", "Crispy"]
const TIER_CUES: Array[String] = ["", "cooked_medium", "cooked_welldone", "cooked_charred", "cooked_crispy"]
## Sums, and bests (kept as a maximum). Players report their own tumbles; the rest the host sees by itself.
const SUMS: Array[String] = ["plates", "hits", "damage", "launched", "launches", "downed", "deaths", "ragdolls", "splats", "supers", "faceplants", "landings", "airtime", "catches", "caught", "punts", "punted", "pins", "strikes", "fastballs", "missile"]
const BESTS: Array[String] = ["top_speed", "farthest"]
const REPORTED: Dictionary = {"ragdolls": 1.0, "splats": 1.0, "supers": 1.0, "faceplants": 1.0, "landings": 1.0, "airtime": 15.0, "downed": 1.0, "top_speed": 140.0}

static var _me: CookedLedger

var _missing: Dictionary = {}
var _cracked: Dictionary = {}
var _tally: Dictionary = {}
var _next_break_ms: Dictionary = {}
var _rng: RandomNumberGenerator = RandomNumberGenerator.new()


func _enter_tree() -> void:
	_me = self
	add_to_group("cooked_ledger")


func _exit_tree() -> void:
	if _me == self:
		_me = null


func _ready() -> void:
	GameEvents.friendly_launch_recorded.connect(_on_friendly_launch)
	GameEvents.boss_collapsed.connect(func(_at: Vector3, _ascended: bool) -> void: show_cards())
	GameEvents.run_completed.connect(func(_victory: bool, _s: Dictionary) -> void: show_cards())


static func me() -> CookedLedger:
	return _me


# --- What anybody may ask ------------------------------------------------------------------------

static func lacks(peer_id: int, plate: int) -> bool:
	return _me != null and (int(_me._missing.get(peer_id, 0)) & (1 << plate)) != 0


static func is_cooked(peer_id: int) -> bool:
	return _me != null and int(_me._missing.get(peer_id, 0)) == ALL


static func missing(peer_id: int) -> int:
	return int(_me._missing.get(peer_id, 0)) if _me != null else 0


static func cracked(peer_id: int) -> int:
	return int(_me._cracked.get(peer_id, 0)) if _me != null else 0


static func tally(peer_id: int) -> Dictionary:
	return (_me._tally.get(peer_id, {}) as Dictionary) if _me != null else {}


static func score(peer_id: int) -> float:
	var sum: float = 0.0
	var worth: Dictionary = GameConfig.section("cooked.worth")
	var mine: Dictionary = tally(peer_id)
	for stat: String in worth:
		sum += float(worth[stat]) * float(mine.get(stat, 0.0))
	return sum


static func tier(peer_id: int) -> int:
	return tier_of(score(peer_id))


static func tier_of(points: float) -> int:
	var steps: Array = GameConfig.list("cooked.tiers")
	var out: int = 0
	for i: int in steps.size():
		if points >= float(steps[i]):
			out = i + 1
	return mini(out, TIERS.size() - 1)


# --- The host sees every hit ---------------------------------------------------------------------

## Before the hit goes to its hero. Heavy hits only: the first one cracks a plate, the next one takes it off.
func host_hit(hero: PetrelHero, payload: Dictionary) -> void:
	if not NetProtocol.is_server_authority() or hero.is_in_lobby() or hero.is_eliminated() or not hero.is_armored():
		return
	var peer: int = hero.get_peer_id()
	var amount: float = float(payload.get("amount", 0.0))
	var impulse: Vector3 = payload.get("impulse", Vector3.ZERO)
	if amount > 0.0:
		_add(peer, "hits", 1.0)
		_add(peer, "damage", amount)
	if amount < GameConfig.num("cooked.heavy_damage", 38.0) and impulse.length() < GameConfig.num("cooked.heavy_impulse", 26.0):
		return
	if hero.is_hit_immune() or Time.get_ticks_msec() < int(_next_break_ms.get(peer, 0)):
		return
	_next_break_ms[peer] = Time.get_ticks_msec() + int(GameConfig.num("cooked.break_pause_s", 3.0) * 1000.0)
	var plate: int = _pick(hero, payload.get("hit_position", hero.global_position + Vector3.UP), impulse)
	if plate < 0:
		return
	var bit: int = 1 << plate
	if int(_cracked.get(peer, 0)) & bit == 0:
		_cracked[peer] = int(_cracked.get(peer, 0)) | bit
	else:
		_missing[peer] = int(_missing.get(peer, 0)) | bit
		_add(peer, "plates", 1.0)
		_rpc_lost.rpc(peer, plate, impulse)
		VoicePlayer.hero(peer, "plate_lost")
	_rpc_plates.rpc(peer, int(_missing.get(peer, 0)), int(_cracked[peer]))


## The plate that was hit, or the nearest one still on. Cracked plates go first.
func _pick(hero: PetrelHero, at: Vector3, impulse: Vector3) -> int:
	var gone: int = int(_missing.get(hero.get_peer_id(), 0))
	var weak: int = int(_cracked.get(hero.get_peer_id(), 0)) & ~gone
	var height: float = at.y - hero.global_position.y
	var from_behind: bool = impulse.length() > 1.0 and impulse.normalized().dot(Vector3(sin(hero.get_facing()), 0, cos(hero.get_facing()))) > 0.5
	var order: Array[int] = [Plate.CHEST, Plate.PAULDRON, Plate.GAUNTLET, Plate.HELMET, Plate.THRUSTER, Plate.GREAVES]
	if from_behind:
		order = [Plate.THRUSTER, Plate.PAULDRON, Plate.HELMET, Plate.GREAVES, Plate.GAUNTLET, Plate.CHEST]
	elif height > 1.5:
		order = [Plate.HELMET, Plate.PAULDRON, Plate.CHEST, Plate.GAUNTLET, Plate.THRUSTER, Plate.GREAVES]
	elif height < 0.6:
		order = [Plate.GREAVES, Plate.GAUNTLET, Plate.THRUSTER, Plate.CHEST, Plate.PAULDRON, Plate.HELMET]
	elif _rng.randf() < 0.55:
		order.shuffle()
	for plate: int in order:
		if weak & (1 << plate) != 0:
			return plate
	for plate: int in order:
		if gone & (1 << plate) == 0:
			return plate
	return -1


@rpc("authority", "call_local", "reliable")
func _rpc_plates(peer_id: int, gone: int, weak: int) -> void:
	_missing[peer_id] = gone
	_cracked[peer_id] = weak
	plates_changed.emit(peer_id, gone, weak)


@rpc("authority", "call_local", "reliable")
func _rpc_lost(peer_id: int, plate: int, impulse: Vector3) -> void:
	plate_lost.emit(peer_id, plate, impulse)


## A new life, a new suit.
static func clean(peer_id: int) -> void:
	if _me != null and _me.is_inside_tree() and _me.multiplayer.has_multiplayer_peer():
		_me._rpc_clean.rpc_id(1, peer_id)


@rpc("any_peer", "call_local", "reliable")
func _rpc_clean(peer_id: int) -> void:
	if NetProtocol.is_server_authority() and _is_from(peer_id) and (missing(peer_id) != 0 or cracked(peer_id) != 0):
		_next_break_ms[peer_id] = Time.get_ticks_msec() + 4000
		_rpc_plates.rpc(peer_id, 0, 0)


func _is_from(peer_id: int) -> bool:
	var from: int = multiplayer.get_remote_sender_id()
	return from == 0 or from == peer_id or from == multiplayer.get_unique_id()


# --- The tally -----------------------------------------------------------------------------------

## A player's own tumbles, reported by that player.
static func note(peer_id: int, stat: String, value: float = 1.0) -> void:
	if _me != null and _me.is_inside_tree() and _me.multiplayer.has_multiplayer_peer():
		_me._rpc_note.rpc_id(1, peer_id, stat, value)


@rpc("any_peer", "call_local", "reliable")
func _rpc_note(peer_id: int, stat: String, value: float) -> void:
	if NetProtocol.is_server_authority() and _is_from(peer_id) and REPORTED.has(stat) and is_finite(value):
		_add(peer_id, stat, clampf(value, 0.0, float(REPORTED[stat])))


## Two players in one act: told by the one it happened to.
static func caught_by(victim: int, catcher: int) -> void:
	_tell("catch", victim, catcher, 1, Vector3.ZERO)


static func punted_by(victim: int, kicker: int) -> void:
	_tell("punt", victim, kicker, 1, Vector3.ZERO)


## One more enemy bowled over by a flying hero. `culprit` threw them, 0 when nobody did.
static func pin(victim: int, culprit: int, pins: int, at: Vector3) -> void:
	_tell("pin", victim, culprit, pins, at)


static func _tell(act: String, victim: int, other: int, number: int, at: Vector3) -> void:
	if _me != null and _me.is_inside_tree() and _me.multiplayer.has_multiplayer_peer():
		_me._rpc_act.rpc_id(1, act, victim, other, number, at)


@rpc("any_peer", "call_local", "reliable")
func _rpc_act(act: String, victim: int, other: int, number: int, at: Vector3) -> void:
	var hero: PetrelHero = _hero(victim)
	if not NetProtocol.is_server_authority() or not _is_from(victim) or hero == null or (other != 0 and _hero(other) == null):
		return
	match act:
		"catch":
			_add(victim, "caught", 1.0)
			_add(other, "catches", 1.0)
			VoicePlayer.hero(other, "air_catch")
		"punt":
			_add(victim, "punted", 1.0)
			_add(other, "punts", 1.0)
			_rpc_shout.rpc("PUNT!", hero.global_position + Vector3.UP * 2.0, 1.3)
			VoicePlayer.hero(other, "punt")
			VoicePlayer.hero(victim, "punted")
		"pin":
			host_pin(other if other != 0 else victim, number, at)


## Host: one enemy knocked over by a thrown body, whoever the ball was.
func host_pin(bowler: int, pins: int, at: Vector3) -> void:
	_add(bowler, "pins", 1.0)
	if pins == 3:
		_add(bowler, "strikes", 1.0)
		VoicePlayer.hero(bowler, "bowling_strike")
	_rpc_shout.rpc(["BONK", "SPLIT!", "STRIKE!", "TURKEY!"][clampi(pins - 1, 0, 3)], at, 1.0 + minf(pins, 4.0) * 0.15)


## A word in the air, for everybody.
static func shout(word: String, at: Vector3, size: float = 1.0) -> void:
	if _me != null and _me.is_inside_tree() and _me.multiplayer.has_multiplayer_peer():
		_me._rpc_shout.rpc(word, at, size)


@rpc("any_peer", "call_local", "unreliable")
func _rpc_shout(word: String, at: Vector3, size: float) -> void:
	word_shouted.emit(word.left(12), at, clampf(size, 0.4, 2.0))


## Picking a broken plate off the ground and throwing it.
static func toss_plate(peer_id: int, at: Vector3, velocity: Vector3) -> void:
	if _me != null and _me.is_inside_tree() and _me.multiplayer.has_multiplayer_peer():
		_me._rpc_toss.rpc(peer_id, at, velocity)


@rpc("any_peer", "call_local", "unreliable")
func _rpc_toss(peer_id: int, at: Vector3, velocity: Vector3) -> void:
	if at.is_finite() and velocity.is_finite():
		PlateDebris.toss(at, velocity.limit_length(60.0), peer_id, peer_id == multiplayer.get_unique_id())


## Host only.
static func count(peer_id: int, stat: String, value: float = 1.0) -> void:
	if _me != null and NetProtocol.is_server_authority():
		_me._add(peer_id, stat, value)


func _add(peer_id: int, stat: String, value: float) -> void:
	var hero: PetrelHero = _hero(peer_id)
	if hero == null or hero.is_in_lobby():
		return
	var before: int = tier(peer_id)
	if not _tally.has(peer_id):
		_tally[peer_id] = {}
	var mine: Dictionary = _tally[peer_id]
	mine[stat] = maxf(float(mine.get(stat, 0.0)), value) if BESTS.has(stat) else float(mine.get(stat, 0.0)) + value
	var now: int = tier(peer_id)
	if now != before:
		_rpc_tally.rpc(peer_id, mine)
		VoicePlayer.hero(peer_id, TIER_CUES[now])


@rpc("authority", "call_local", "reliable")
func _rpc_tally(peer_id: int, mine: Dictionary) -> void:
	_tally[peer_id] = mine
	tier_changed.emit(peer_id, tier(peer_id))


func _on_friendly_launch(culprit: int, victim: int, distance_m: float, speed: float) -> void:
	if NetProtocol.is_server_authority():
		_add(culprit, "launches", 1.0)
		_add(victim, "launched", 1.0)
		_add(victim, "farthest", distance_m)
		_add(victim, "top_speed", minf(speed, 140.0))


func _hero(peer_id: int) -> PetrelHero:
	for node: Node in get_tree().get_nodes_in_group("heroes"):
		if (node as PetrelHero).get_peer_id() == peer_id:
			return node as PetrelHero
	return null


## With the rest of what the host knows about a character: into the save, and to whoever joins.
static func describe(peer_id: int) -> Dictionary:
	return {"tally": tally(peer_id).duplicate(), "missing": missing(peer_id), "cracked": cracked(peer_id)}


static func restore(peer_id: int, data: Dictionary) -> void:
	if _me == null:
		return
	_me._tally[peer_id] = (data.get("tally", {}) as Dictionary).duplicate()
	_me._missing[peer_id] = int(data.get("missing", 0)) & ALL
	_me._cracked[peer_id] = int(data.get("cracked", 0)) & ALL
	_me.plates_changed.emit(peer_id, _me._missing[peer_id], _me._cracked[peer_id])
	_me.tier_changed.emit(peer_id, tier(peer_id))


# --- Report cards --------------------------------------------------------------------------------

## Host: one card for each player, no two with the same title or the same roast.
func show_cards() -> void:
	if not NetProtocol.is_server_authority():
		return
	var cards: Array[Dictionary] = []
	for node: Node in get_tree().get_nodes_in_group("heroes"):
		var hero: PetrelHero = node as PetrelHero
		if not hero.is_in_lobby():
			cards.append(CookedCards.make(hero, tally(hero.get_peer_id()), score(hero.get_peer_id())))
	if cards.is_empty():
		return
	CookedCards.tell_apart(cards)
	_rpc_cards.rpc(cards)


@rpc("authority", "call_local", "reliable")
func _rpc_cards(cards: Array) -> void:
	for card: Dictionary in cards:
		_tally[int(card["peer"])] = card["tally"]
	cards_ready.emit(cards)
