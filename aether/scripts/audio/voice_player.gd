class_name VoicePlayer
extends Node

## Spoken lines (autoload "Voice"). One machine decides a line (a hero's owner, else the host), rolls its chance and
## cooldown, and tells everyone; each machine then plays the recording if it has one and shows the words.
## A dedicated server only lets the calls pass: Godot's server relay carries them between peers.

const CUES_PATH: String = "res://data/voice_cues.json"
const FOLDER: String = "res://assets/voice"
const DWARVES: String = "dwarves"
const COMPANION: String = "halyard"
const BABBLES: int = 4

static var _me: VoicePlayer

var _cues: Dictionary = {}
var _heard: Dictionary = {}
var _recorded_text: Dictionary = {}
var _streams: Dictionary = {}
var _pending: Array[Dictionary] = []
## speaker key -> {player: Node, priority: int, until: int, speaker: Node3D}
var _lines: Dictionary = {}
var _flat: Array[AudioStreamPlayer] = []
var _spatial: Array[AudioStreamPlayer3D] = []
var _subs: Array[Label] = []
var _sub_until: PackedInt64Array = PackedInt64Array()
var _babble: Array[AudioStreamWAV] = []

# What the local hero and the island did last tick: cues are the changes.
var _hero: PetrelHero
var _was: Dictionary = {}
var _idle_s: float = 0.0
var _ambient_left: float = 2.0
var _was_night: bool = false


func _ready() -> void:
	_me = self
	process_mode = Node.PROCESS_MODE_ALWAYS
	var data: Variant = JSON.parse_string(FileAccess.get_file_as_string(CUES_PATH))
	if data is Dictionary:
		for c: Dictionary in (data as Dictionary).get("cues", []):
			_cues["%s/%s" % [c["character"], c["id"]]] = c
	if NetManager.is_dedicated():
		set_process(false)
		return
	if FileAccess.file_exists(FOLDER + "/manifest.json"):
		var made: Variant = JSON.parse_string(FileAccess.get_file_as_string(FOLDER + "/manifest.json"))
		if made is Array:
			for e: Dictionary in made:
				_recorded_text["%s/%s" % [e.get("character"), e.get("id")]] = str(e.get("subtitle", ""))
	_build_players()
	_build_subtitles()
	for i: int in BABBLES:
		_babble.append(_make_babble(i))
	_connect_events.call_deferred()


# --- Saying ----------------------------------------------------------------------------------------

## Call on one machine only. `seed` makes the chance roll repeatable.
static func say(speaker: Node3D, character: String, cue: String, seed: int = 0) -> void:
	if _me != null:
		_me._say(speaker, character, cue, seed)


static func hero(peer_id: int, cue: String) -> void:
	if _me == null:
		return
	for found: Node in _me.get_tree().get_nodes_in_group("heroes"):
		var h: PetrelHero = found as PetrelHero
		if h.get_peer_id() == peer_id:
			say(h, _name_of(h), cue)


## Host: one standing hero speaks for the crew.
static func any_hero(cue: String) -> void:
	if _me == null or not NetProtocol.is_server_authority():
		return
	var up: Array[PetrelHero] = []
	for found: Node in _me.get_tree().get_nodes_in_group("heroes"):
		var h: PetrelHero = found as PetrelHero
		if not h.is_eliminated() and h.get_movement_state() != GameTypes.MovementState.DOWNED:
			up.append(h)
	if not up.is_empty():
		var h: PetrelHero = up[randi() % up.size()]
		say(h, _name_of(h), cue)


static func dwarf(speaker: Node3D, cue: String) -> void:
	if NetProtocol.is_server_authority():
		say(speaker, DWARVES, cue)


static func _name_of(h: PetrelHero) -> String:
	return h.get_kit().display_name.to_lower()


func _say(speaker: Node3D, character: String, cue: String, seed: int) -> void:
	var key: String = "%s/%s" % [character, cue]
	var line: Dictionary = _cues.get(key, {})
	if line.is_empty():
		return
	var now: int = Time.get_ticks_msec()
	if now < int(_heard.get(key, 0)):
		return
	var roll: float = randf() if seed == 0 else float(posmod(hash([seed, key]), 1000)) / 1000.0
	# A lost roll also waits, or a held button would roll until it won.
	_heard[key] = now + int(float(line["cooldown"]) * 1000.0)
	if roll >= float(line["chance"]):
		return
	var path: NodePath = speaker.get_path() if speaker != null and speaker.is_inside_tree() else NodePath()
	if _online():
		_rpc_line.rpc(path, character, cue)
	_play(path, character, cue)


func _online() -> bool:
	var peer: MultiplayerPeer = multiplayer.multiplayer_peer
	return peer != null and not peer is OfflineMultiplayerPeer and peer.get_connection_status() == MultiplayerPeer.CONNECTION_CONNECTED


@rpc("any_peer", "call_remote", "reliable")
func _rpc_line(path: NodePath, character: String, cue: String) -> void:
	_play(path, character, cue)


## Every machine: one line per speaker, and only a weightier one cuts in.
func _play(path: NodePath, character: String, cue: String, words: bool = true) -> bool:
	var key: String = "%s/%s" % [character, cue]
	var line: Dictionary = _cues.get(key, {})
	if line.is_empty() or NetManager.is_dedicated():
		return false
	var who: String = String(path) if not path.is_empty() else character
	var now: int = Time.get_ticks_msec()
	var priority: int = int(line["priority"])
	var old: Dictionary = _lines.get(who, {})
	if not old.is_empty() and now < int(old["until"]):
		if priority <= int(old["priority"]):
			return false
		_stop(old)
	var speaker: Node3D = get_node_or_null(path) as Node3D if not path.is_empty() else null
	var file: String = "%s/%s/%s.wav" % [FOLDER, character, cue]
	var said: String = str(_recorded_text.get(key, ""))
	if said.is_empty() or character == DWARVES:
		said = str(line["subtitle"])
	var entry: Dictionary = {"player": null, "priority": priority, "speaker": speaker, "until": now + int(clampf(said.length() * 65.0, 1500.0, 6000.0)), "file": "", "asked": now}
	_lines[who] = entry
	if words:
		_subtitle(character, said, speaker, int(entry["until"]))
	if ResourceLoader.exists(file):
		entry["file"] = file
		if _streams.has(file):
			_sound(entry, _streams[file] as AudioStream)
		else:
			ResourceLoader.load_threaded_request(file)
			_pending.append(entry)
	elif character == DWARVES:
		_sound(entry, _babble[posmod(hash(cue), BABBLES)])
	return true


func _sound(entry: Dictionary, stream: AudioStream) -> void:
	var speaker: Node3D = entry["speaker"] as Node3D if is_instance_valid(entry["speaker"]) else null
	var own: bool = speaker == null or (speaker is PetrelHero and (speaker as PetrelHero).is_local())
	var pool: Array = _flat if own else _spatial
	var player: Node = null
	for p: Node in pool:
		if not bool(p.get("playing")):
			player = p
			break
	if player == null:
		return
	player.set("stream", stream)
	player.set("volume_db", GameConfig.num("voice.volume_db", 0.0))
	if not own:
		(player as AudioStreamPlayer3D).global_position = speaker.global_position + Vector3.UP * 1.6
	player.call("play")
	entry["player"] = player
	entry["until"] = Time.get_ticks_msec() + int(stream.get_length() * 1000.0)


func _stop(entry: Dictionary) -> void:
	if entry["player"] != null:
		(entry["player"] as Node).call("stop")
	_pending.erase(entry)


# --- Players and words ------------------------------------------------------------------------------

func _build_players() -> void:
	for i: int in 3:
		var p: AudioStreamPlayer = AudioStreamPlayer.new()
		add_child(p)
		_flat.append(p)
	for i: int in 6:
		var p: AudioStreamPlayer3D = AudioStreamPlayer3D.new()
		p.unit_size = GameConfig.num("voice.unit_size", 8.0)
		p.max_distance = GameConfig.num("voice.max_distance_m", 70.0)
		add_child(p)
		_spatial.append(p)


func _build_subtitles() -> void:
	var layer: CanvasLayer = CanvasLayer.new()
	layer.layer = 8
	add_child(layer)
	var box: VBoxContainer = VBoxContainer.new()
	box.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_WIDE)
	box.grow_vertical = Control.GROW_DIRECTION_BEGIN
	box.offset_top = -190.0
	box.offset_bottom = -110.0
	box.alignment = BoxContainer.ALIGNMENT_END
	box.mouse_filter = Control.MOUSE_FILTER_IGNORE
	layer.add_child(box)
	for i: int in 3:
		var label: Label = Label.new()
		label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		label.add_theme_font_size_override("font_size", int(GameConfig.num("voice.subtitle_size", 18.0)))
		label.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.9))
		label.add_theme_constant_override("outline_size", 6)
		label.visible = false
		box.add_child(label)
		_subs.append(label)
		_sub_until.append(0)


func _subtitle(character: String, said: String, speaker: Node3D, until: int) -> void:
	var cam: Camera3D = get_viewport().get_camera_3d()
	if speaker != null and cam != null and speaker.global_position.distance_to(cam.global_position) > GameConfig.num("voice.subtitle_range_m", 35.0):
		return
	var name: String = "Dwarf" if character == DWARVES else (Identity.COMPANION_NAME if character == COMPANION else character.capitalize())
	var slot: int = 0
	for i: int in _subs.size():
		if _sub_until[i] < _sub_until[slot]:
			slot = i
	_subs[slot].text = "%s: %s" % [name, said]
	_subs[slot].visible = true
	_subs[slot].move_to_front()
	_sub_until[slot] = until


## A dwarf with no recording mutters: a few low, rounded syllables.
static func _make_babble(variant: int) -> AudioStreamWAV:
	var rate: int = SynthBank.RATE
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.seed = 7001 + variant
	var data: PackedByteArray = PackedByteArray()
	for syllable: int in 3 + variant % 3:
		var count: int = int(rate * rng.randf_range(0.09, 0.17))
		var pitch: float = rng.randf_range(85.0, 140.0)
		var open: float = rng.randf_range(3.0, 6.0)
		var from: int = data.size()
		data.resize(from + count * 2)
		for i: int in count:
			var t: float = float(i) / rate
			var v: float = sin(TAU * pitch * t + open * 0.3 * sin(TAU * pitch * 2.0 * t)) + 0.4 * sin(TAU * pitch * open * t)
			data.encode_s16(from + i * 2, int(v * sin(PI * i / count) * 6500.0))
		data.resize(data.size() + int(rate * 0.04) * 2)
	var wav: AudioStreamWAV = AudioStreamWAV.new()
	wav.format = AudioStreamWAV.FORMAT_16_BITS
	wav.mix_rate = rate
	wav.data = data
	return wav


# --- Events -----------------------------------------------------------------------------------------

func _connect_events() -> void:
	GameEvents.game_phase_changed.connect(func(phase: int) -> void:
		if phase == GameTypes.GamePhase.ACTIVE_RUN:
			any_hero("start"))
	GameEvents.boss_awakened.connect(func(_a: bool, _at: Vector3) -> void: any_hero("boss_wake"))
	GameEvents.boss_collapsed.connect(func(_at: Vector3, _a: bool) -> void: any_hero("boss_down"))
	GameEvents.colossus_rising_started.connect(func(_at: Vector3, _s: float) -> void: any_hero("finale"))
	GameEvents.hero_mortal_respawned.connect(func(peer: int, _at: Vector3) -> void:
		if peer == multiplayer.get_unique_id():
			hero(peer, "respawn"))
	GameEvents.friendly_launch_recorded.connect(func(culprit: int, victim: int, _d: float, _s: float) -> void:
		if NetProtocol.is_server_authority() and culprit != victim:
			hero(victim, "punted")
			hero(culprit, "punt"))
	GameEvents.run_completed.connect(func(_v: bool, _s: Dictionary) -> void:
		if NetProtocol.is_server_authority():
			say(null, COMPANION, "report_roast"))
	# Every machine gets its own toast, so each plays it for itself; the words are already on screen.
	GameEvents.jarvis_toast_emitted.connect(func(_line: String, category: String) -> void: _play(NodePath(), COMPANION, category, false))


func _process(delta: float) -> void:
	var now: int = Time.get_ticks_msec()
	for i: int in _subs.size():
		if _subs[i].visible and now >= _sub_until[i]:
			_subs[i].visible = false
	for entry: Dictionary in _pending.duplicate():
		var file: String = entry["file"]
		var status: int = ResourceLoader.load_threaded_get_status(file)
		if status == ResourceLoader.THREAD_LOAD_IN_PROGRESS:
			continue
		_pending.erase(entry)
		if status == ResourceLoader.THREAD_LOAD_LOADED:
			_streams[file] = ResourceLoader.load_threaded_get(file)
		# A second entry for the same file finds it already taken.
		if _streams.has(file) and now - int(entry["asked"]) < 1500:
			_sound(entry, _streams[file] as AudioStream)
	_watch_hero(delta)
	_watch_island(delta)


## The local hero's own lines, read from what changed since the last frame.
func _watch_hero(delta: float) -> void:
	if _hero == null or not is_instance_valid(_hero):
		_hero = null
		_was = {}
		for found: Node in get_tree().get_nodes_in_group("heroes"):
			if (found as PetrelHero).is_local():
				_hero = found as PetrelHero
		if _hero == null:
			return
	var combat: Object = _hero.get("_combat")
	if combat == null or _hero.get_kit() == null:
		return
	var now_is: Dictionary = {
		"name": _name_of(_hero), "state": _hero.get_movement_state(), "hp": _hero.get_hp(), "phase": _hero.get_hit_phase(),
		"flying": _hero.is_flying(), "q": float(combat.call("get_cooldown", "q")), "e": float(combat.call("get_cooldown", "e")),
		"energy": float(combat.get("energy")), "fall": -_hero.velocity.y, "mortal": bool(_hero.get("_mortal")),
		"carry": _hero.is_carrying_ally(), "low": _hero.get_hp() < float(_hero.get("_max_hp")) * GameConfig.num("voice.low_hp", 0.25),
	}
	var old: Dictionary = _was
	_was = now_is
	if old.is_empty() or str(old["name"]) != str(now_is["name"]):
		if _hero.is_in_lobby():
			_mine("pick")
		return
	var down: int = GameTypes.MovementState.DOWNED
	if now_is["state"] == down and old["state"] != down:
		_mine("downed")
	elif old["state"] == down and now_is["state"] != down and not now_is["mortal"] and not old["mortal"]:
		_mine("revived")
	elif now_is["phase"] != old["phase"] and now_is["phase"] == GameTypes.HitPhase.LAUNCH:
		_mine("hit_big")
	elif now_is["phase"] != old["phase"] and now_is["phase"] == GameTypes.HitPhase.IMPACT:
		_mine("faceplant")
	elif now_is["low"] and not old["low"] and now_is["state"] != down:
		_mine("low")
	elif float(old["hp"]) - float(now_is["hp"]) >= 5.0:
		_mine("hit")
	if now_is["flying"] and not old["flying"]:
		_mine("move")
	elif old["flying"] and now_is["state"] == GameTypes.MovementState.GROUNDED and float(old["fall"]) > GameConfig.num("voice.landing_fall_m_s", 18.0):
		_mine("landing")
	if (float(old["q"]) <= 0.0 and float(now_is["q"]) > 0.0) or _attack1_just_pressed():
		_mine("ability_q")
	if (float(old["e"]) <= 0.0 and float(now_is["e"]) > 0.0) or _attack2_just_pressed():
		_mine("ability_e")
	# Ultimates are the only thing that takes this much energy at once.
	if float(old["energy"]) - float(now_is["energy"]) >= 40.0:
		_mine("ultimate")
	if now_is["carry"] and not old["carry"]:
		_mine("air_catch")
	if _attack1_just_pressed() and now_is["state"] != down:
		_mine("attack")
	if Input.is_action_just_pressed("interact_f") and _hero.call("_nearest_downed") != null:
		_mine("revive")
	_idle_s = _idle_s + delta if _hero.velocity.length_squared() < 0.04 and now_is["state"] == GameTypes.MovementState.GROUNDED else 0.0
	if _idle_s > GameConfig.num("voice.idle_after_s", 25.0):
		_idle_s = 0.0
		_mine("idle")


## Unified contract Attack 1: 1 or LMB.
func _attack1_just_pressed() -> bool:
	return Input.is_action_just_pressed("weapon_slot_1") or Input.is_action_just_pressed("fire_repulsor")


## Unified contract Attack 2: 2 or RMB.
func _attack2_just_pressed() -> bool:
	return Input.is_action_just_pressed("weapon_slot_2") or Input.is_action_just_pressed("fire_missiles")


func _mine(cue: String) -> void:
	say(_hero, _name_of(_hero), cue)


## Host: nightfall and what the dwarves near a hero mutter.
func _watch_island(delta: float) -> void:
	_ambient_left -= delta
	if _ambient_left > 0.0:
		return
	_ambient_left = 2.0
	if not NetProtocol.is_server_authority():
		return
	var director: Node = get_tree().get_first_node_in_group("run_director")
	if director == null:
		return
	var night: bool = DayClock.is_night(float(director.call("get_elapsed_s")))
	var fell: bool = night and not _was_night
	_was_night = night
	if fell and _hero != null:
		any_hero("moon")
	for found: Node in get_tree().get_nodes_in_group("dwarves"):
		var d: Node3D = found as Node3D
		var near: Node3D = Fx.nearest(get_tree(), &"heroes", d.global_position, GameConfig.num("voice.dwarf_earshot_m", 14.0))
		if near == null:
			continue
		var ally: DwarfAlly = d as DwarfAlly
		if fell:
			dwarf(d, "moon")
		elif ally != null and bool(ally.get("_raid_active")):
			dwarf(d, "raid" if ally.role_id == "dwarf_guard" else "flee")
		elif Fx.nearest(get_tree(), &"boss", d.global_position, GameConfig.num("voice.dwarf_sees_boss_m", 120.0)) != null:
			dwarf(d, "boss")
		elif ally != null and float(ally.get("_stability_pct")) < GameConfig.num("voice.dwarf_sad_below_pct", 35.0):
			dwarf(d, "sad")
		elif ally != null and ally.role_id == "dwarf_elder":
			dwarf(d, "elder")
		elif near.global_position.distance_to(d.global_position) < 6.0:
			dwarf(d, "greet")
		elif str(d.get("_current_clip")).contains("repair"):
			dwarf(d, "work")
		else:
			dwarf(d, "rest" if night else "happy")
		return
