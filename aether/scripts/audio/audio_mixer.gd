class_name AudioMixer
extends Node

## One-shot voices, footsteps, the ambience of each region, and music that follows the run. Music has named slots
## (MUSIC_SLOTS): a file res://assets/music/<slot>.ogg, .mp3 or .wav plays there; without one the synthesized stems do.

const VOICES: int = 20
const MUSIC_FOLDER: String = "res://assets/music/"
## boss_<id> (for example boss_ashen_colossus) goes before "boss". A slot without its file falls back along this chain.
const MUSIC_SLOTS: Dictionary = {"menu": "explore", "explore": "", "night": "explore", "raid": "", "boss": "raid", "finale": "boss", "victory": "", "loss": ""}
const STRUCTURE_VOICES: int = 6
const LAYERS: Array[String] = ["pad", "arp", "bass", "drums", "dread", "horns", "wind"]
const AMBIENCE: Array[String] = ["amb_birds", "amb_night", "amb_embers", "amb_crystal", "amb_rain"]
## How loud each stem is in each musical state.
const MIX: Dictionary = {
	"menu": {"pad": 0.5}, "explore": {"pad": 0.42, "arp": 0.1}, "night": {"pad": 0.32, "dread": 0.05},
	"uneasy": {"pad": 0.3, "bass": 0.14, "dread": 0.12}, "raid": {"bass": 0.34, "drums": 0.42, "arp": 0.14, "pad": 0.12},
	"boss": {"drums": 0.5, "bass": 0.36, "dread": 0.34, "horns": 0.2}, "finale": {"drums": 0.55, "bass": 0.4, "horns": 0.42, "dread": 0.25, "arp": 0.12},
	"victory": {"horns": 0.4, "pad": 0.4, "arp": 0.2}, "loss": {"dread": 0.4},
}
const SYNTH_FOR: Dictionary = {"boss_roar": "roar", "shock_fence": "zap", "hitstop_bass": "thump"}
const SFX_MANIFEST_PATH: String = "res://data/sfx_structure_manifest.json"
const COLLAPSE_DATA_PATH: String = "res://data/structure_collapse.json"
const STRUCTURE_BURSTS: Array[String] = ["structure_collapse_burst_01", "structure_collapse_burst_02", "structure_collapse_burst_03"]
const STRUCTURE_RUMBLES: Array[String] = ["structure_collapse_rumble_01", "structure_collapse_rumble_02"]
const STRUCTURE_DEBRIS: Array[String] = ["structure_debris_01", "structure_debris_02"]
const STRUCTURE_DAMAGE: Array[String] = ["structure_damage_01", "structure_damage_02"]

static var _instance: AudioMixer
static var _sfx_mix_guide: Dictionary = {}
static var _sfx_manifest_loaded: bool = false
static var _suggested_bursts: Dictionary = {}

static var _hush_left: float = 0.0
var _voices: Array[AudioStreamPlayer3D] = []
var _next_voice: int = 0
var _structure_voices: Array[AudioStreamPlayer3D] = []
var _next_structure_voice: int = 0
var _ui: Array[AudioStreamPlayer] = []
var _next_ui: int = 0
var _streams: Dictionary = {}
var _last_ms: Dictionary = {}
var _layers: Dictionary = {}
var _gain: Dictionary = {}
var _tier: int = 0
var _phase: int = GameTypes.GamePhase.LOBBY_DANGER_ROOM
var _boosting: bool = false
var _hero_speed: float = 0.0
var _tasks: Array[int] = []
var _baked: Dictionary = {}
var _boss_up: bool = false
var _boss_id: String = ""
var _ending: String = ""
var _file_player: AudioStreamPlayer
var _file_old: AudioStreamPlayer
var _file_slot: String = ""
var _biome: int = -1
var _scene_left: float = 0.0
## 0 day to 1 deep night, and 0 dry to 1 pouring. The sky sets both.
static var night: float = 0.0
static var rain: float = 0.0
static var raid: bool = false


func _enter_tree() -> void:
	_instance = self
	night = 0.0
	rain = 0.0
	raid = false


func _exit_tree() -> void:
	for task: int in _tasks:
		WorkerThreadPool.wait_for_task_completion(task)
	_tasks.clear()
	if _instance == self:
		_instance = null


func _ready() -> void:
	for i: int in VOICES:
		var voice: AudioStreamPlayer3D = AudioStreamPlayer3D.new()
		voice.unit_size = 14.0
		voice.max_distance = 260.0
		voice.attenuation_filter_cutoff_hz = 9000.0
		add_child(voice)
		_voices.append(voice)
	for i: int in STRUCTURE_VOICES:
		var svoice: AudioStreamPlayer3D = AudioStreamPlayer3D.new()
		svoice.unit_size = 20.0
		svoice.max_distance = 360.0
		svoice.attenuation_filter_cutoff_hz = 9000.0
		add_child(svoice)
		_structure_voices.append(svoice)
	_load_structure_manifest()
	for i: int in 5:
		var player: AudioStreamPlayer = AudioStreamPlayer.new()
		player.volume_db = -8.0
		add_child(player)
		_ui.append(player)
	for layer: String in LAYERS + AMBIENCE:
		var music: AudioStreamPlayer = AudioStreamPlayer.new()
		music.volume_db = -60.0
		add_child(music)
		_layers[layer] = music
		_gain[layer] = 0.0
	_file_player = AudioStreamPlayer.new()
	_file_old = AudioStreamPlayer.new()
	add_child(_file_player)
	add_child(_file_old)
	if DisplayServer.get_name() != "headless":
		for sound: String in SynthBank.SOUNDS:
			_baked[sound] = PackedByteArray()
		for sound: String in SynthBank.SOUNDS:
			_tasks.append(WorkerThreadPool.add_task(_bake.bind(sound)))
	GameEvents.stability_changed.connect(func(_p: float, tier: int) -> void: _tier = tier)
	GameEvents.game_phase_changed.connect(func(phase: int) -> void: _phase = phase)
	GameEvents.hero_telemetry_updated.connect(func(_p: int, _hp: float, _m: float, _e: float, _h: float, spd: float, _a: float, _sm: int, state: int) -> void:
		_boosting = state == GameTypes.MovementState.FLIGHT_BOOST
		_hero_speed = spd)
	GameEvents.boss_awakened.connect(func(_a: bool, _at: Vector3) -> void: _boss_up = true)
	GameEvents.boss_collapsed.connect(func(_at: Vector3, _a: bool) -> void: _boss_up = false)
	GameEvents.victory_cutscene_started.connect(func(_at: Vector3, _squad: Array) -> void: _ending = "victory")
	GameEvents.run_completed.connect(func(victory: bool, _summary: Dictionary) -> void: _ending = "victory" if victory else "loss")
	GameEvents.build_module_placed.connect(func(_id: int, _t: int, at: Vector3, _y: float) -> void: play_at("build_snap", at))
	GameEvents.sky_drop_pod_called.connect(func(_p: int, at: Vector3, _t: int) -> void: play_at("pod_incoming", at))
	GameEvents.emergency_protocol_triggered.connect(func(_p: int, _at: Vector3) -> void: play_ui("alarm_klaxon"))
	GameEvents.desperate_last_stand_triggered.connect(func() -> void: play_ui("alarm_klaxon"))
	GameEvents.jarvis_toast_emitted.connect(func(_l: String, _c: String) -> void: play_ui("jarvis_chime"))
	GameEvents.mission_completed.connect(func(_t: int, _s: float, _a: int) -> void: play_ui("badge_unlock"))
	GameEvents.profile_badge_unlocked.connect(func(_p: int, _b: int) -> void: play_ui("badge_unlock"))
	GameEvents.hero_missile_locks_updated.connect(func(locks: Array[Node3D]) -> void: if not locks.is_empty(): play_ui("missile_lock"))
	GameEvents.shared_aether_changed.connect(_on_aether)
	GameEvents.overlord_mode_entered.connect(func(_p: int) -> void: play_ui("alarm_klaxon"))


func _on_aether(_total: int, delta: int) -> void:
	if delta != 0:
		play_ui("aether_pickup" if delta > 0 else "aether_spend")


static func play_at(tag: String, at: Vector3) -> void:
	if is_instance_valid(_instance):
		_instance._voice(tag, at)


static func play_ui(tag: String) -> void:
	if is_instance_valid(_instance):
		_instance._ui_voice(tag)


## Plays a positional SFX with explicit gain, pitch, optional delay, and unit size on a dedicated
## structure voice pool when tuned structure cues are used (so collapses don't starve combat voices).
static func play_at_tuned(key: String, world_pos: Vector3, volume_db: float, pitch_scale: float, delay_s: float = 0.0, unit_size: float = 14.0) -> void:
	if not is_instance_valid(_instance):
		return
	if delay_s > 0.0:
		var inst: AudioMixer = _instance
		inst.get_tree().create_timer(delay_s).timeout.connect(func() -> void:
			if is_instance_valid(inst):
				inst._voice_tuned(key, world_pos, volume_db, pitch_scale, unit_size)
		)
		return
	_instance._voice_tuned(key, world_pos, volume_db, pitch_scale, unit_size)


## Plays a deterministic multi-layer structure transition recipe read from sfx_structure_manifest.json.
## `kind` accepts: "destroyed" / "to_destroyed", "damaged" / "to_damaged", "build" / "build_complete" / "intact", "repair".
static func play_structure_transition(asset_id: String, kind: String, world_pos: Vector3, seed_val: int) -> void:
	if not is_instance_valid(_instance):
		return
	_load_structure_manifest()
	var k: String = kind.to_lower()
	if k == "under_construction" or k == "to_under_construction":
		return
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.seed = seed_val
	if k == "destroyed" or k == "to_destroyed":
		var burst_key: String = _pick_burst_for_asset(asset_id, rng)
		var large: bool = burst_key == "structure_collapse_burst_02"
		var rumble_key: String = STRUCTURE_RUMBLES[1 if large else 0]
		var debris_key: String = STRUCTURE_DEBRIS[0 if rng.randf() < 0.5 else 1]
		var burst_gain: float = _guide_float("burst", "gain_db", 0.0)
		var burst_pitch_pct: float = _guide_float("burst", "pitch_randomise_pct", 6.0) / 100.0
		var rumble_gain: float = _guide_float("rumble", "gain_db", -8.0)
		var rumble_pitch_pct: float = _guide_float("rumble", "pitch_randomise_pct", 5.0) / 100.0
		var debris_gain: float = _guide_float("debris", "gain_db", -4.0)
		var debris_pitch_pct: float = _guide_float("debris", "pitch_randomise_pct", 7.0) / 100.0
		var debris_offset: float = _guide_float("debris", "offset_s", 0.12)
		play_at_tuned(burst_key, world_pos, burst_gain, 1.0 + rng.randf_range(-burst_pitch_pct, burst_pitch_pct), 0.0, 24.0)
		play_at_tuned(rumble_key, world_pos, rumble_gain, 1.0 + rng.randf_range(-rumble_pitch_pct, rumble_pitch_pct), 0.0, 30.0)
		play_at_tuned(debris_key, world_pos, debris_gain, 1.0 + rng.randf_range(-debris_pitch_pct, debris_pitch_pct), debris_offset, 20.0)
		return
	if k == "damaged" or k == "to_damaged":
		var dmg_key: String = STRUCTURE_DAMAGE[0 if rng.randf() < 0.5 else 1]
		var dmg_gain: float = _guide_float("damage", "gain_db", 0.0)
		var dmg_pitch_pct: float = _guide_float("damage", "pitch_randomise_pct", 7.0) / 100.0
		play_at_tuned(dmg_key, world_pos, dmg_gain, 1.0 + rng.randf_range(-dmg_pitch_pct, dmg_pitch_pct), 0.0, 18.0)
		return
	if k == "repair":
		var rep_gain: float = _guide_float("repair", "gain_db", -2.0)
		var rep_pitch_pct: float = _guide_float("repair", "pitch_randomise_pct", 4.0) / 100.0
		play_at_tuned("structure_repair", world_pos, rep_gain, 1.0 + rng.randf_range(-rep_pitch_pct, rep_pitch_pct), 0.0, 16.0)
		return
	if k == "build" or k == "build_complete" or k == "intact" or k == "to_intact" or k == "to_intact_build":
		var bld_gain: float = _guide_float("build_complete", "gain_db", -1.0)
		var bld_pitch_pct: float = _guide_float("build_complete", "pitch_randomise_pct", 4.0) / 100.0
		play_at_tuned("structure_build_complete", world_pos, bld_gain, 1.0 + rng.randf_range(-bld_pitch_pct, bld_pitch_pct), 0.0, 18.0)


static func _load_structure_manifest() -> void:
	if _sfx_manifest_loaded:
		return
	_sfx_manifest_loaded = true
	if FileAccess.file_exists(SFX_MANIFEST_PATH):
		var parsed: Variant = JSON.parse_string(FileAccess.get_file_as_string(SFX_MANIFEST_PATH))
		if parsed is Dictionary:
			var guide: Variant = (parsed as Dictionary).get("transition_mix_guide", {})
			if guide is Dictionary:
				_sfx_mix_guide = guide as Dictionary
	if FileAccess.file_exists(COLLAPSE_DATA_PATH):
		var cparsed: Variant = JSON.parse_string(FileAccess.get_file_as_string(COLLAPSE_DATA_PATH))
		if cparsed is Dictionary:
			var assets: Variant = (cparsed as Dictionary).get("assets", {})
			if assets is Dictionary:
				var assets_dict: Dictionary = assets as Dictionary
				for aid: Variant in assets_dict.keys():
					var entry: Variant = assets_dict[aid]
					if entry is Dictionary:
						var sb: String = str((entry as Dictionary).get("suggested_burst", ""))
						if not sb.is_empty():
							_suggested_bursts[str(aid)] = sb


static func _guide_float(group: String, field: String, fallback: float) -> float:
	var grp: Variant = _sfx_mix_guide.get(group, null)
	if grp is Dictionary:
		return float((grp as Dictionary).get(field, fallback))
	return fallback


static func _pick_burst_for_asset(asset_id: String, rng: RandomNumberGenerator) -> String:
	var sb: String = str(_suggested_bursts.get(asset_id, ""))
	if sb == "burst_01":
		return STRUCTURE_BURSTS[0]
	if sb == "burst_02":
		return STRUCTURE_BURSTS[1]
	if sb == "burst_03":
		return STRUCTURE_BURSTS[2]
	var roll: int = rng.randi_range(0, 2)
	return STRUCTURE_BURSTS[roll]


func _voice_tuned(tag: String, at: Vector3, gain_db: float, pitch: float, unit: float) -> void:
	var stream: AudioStream = _stream(tag)
	if stream == null or _throttled("tuned_" + tag, 30):
		return
	var use_structure_pool: bool = tag.begins_with("structure_") and not _structure_voices.is_empty()
	var voice: AudioStreamPlayer3D
	if use_structure_pool:
		voice = _structure_voices[_next_structure_voice]
		_next_structure_voice = (_next_structure_voice + 1) % _structure_voices.size()
	else:
		voice = _voices[_next_voice]
		_next_voice = (_next_voice + 1) % VOICES
	voice.stream = stream
	voice.pitch_scale = maxf(0.1, pitch)
	voice.volume_db = gain_db
	voice.unit_size = unit
	voice.max_distance = maxf(260.0, unit * 18.0)
	voice.global_position = at
	voice.play()


## One of the recordings of a sound, at random; the synthesized one where there is none.
func _stream(tag: String) -> AudioStream:
	if not _streams.has(tag):
		var found: Array[AudioStream] = []
		for path: String in AssetResolver.get_paths_for_role("audio." + tag):
			if ResourceLoader.exists(path):
				found.append(load(path) as AudioStream)
		_streams[tag] = found
	var choice: Array = _streams[tag]
	if choice.is_empty():
		return _streams.get("synth_" + str(SYNTH_FOR.get(tag, tag))) as AudioStream
	return choice.pick_random() as AudioStream


func _throttled(tag: String, gap_ms: int) -> bool:
	var now: int = Time.get_ticks_msec()
	if now - int(_last_ms.get(tag, -10000)) < gap_ms:
		return true
	_last_ms[tag] = now
	return false


func _voice(tag: String, at: Vector3) -> void:
	var stream: AudioStream = _stream(tag)
	if stream == null or _throttled(tag, 45):
		return
	var voice: AudioStreamPlayer3D = _voices[_next_voice]
	_next_voice = (_next_voice + 1) % VOICES
	voice.stream = stream
	voice.pitch_scale = randf_range(0.6, 0.72) if tag == "boss_roar" else randf_range(0.92, 1.09)
	voice.volume_db = 6.0 if tag.begins_with("boss") else -3.0
	voice.unit_size = 60.0 if tag.begins_with("boss") else 14.0
	voice.global_position = at
	voice.play()


func _ui_voice(tag: String) -> void:
	var stream: AudioStream = _stream(tag)
	if stream == null or _throttled("ui_" + tag, 90):
		return
	var player: AudioStreamPlayer = _ui[_next_ui]
	_next_ui = (_next_ui + 1) % _ui.size()
	player.stream = stream
	player.pitch_scale = 0.62 if tag == "boss_roar" else 1.0
	player.play()


## A creature's voice, deeper and louder the bigger it is. `metres` is its height.
static func creature_call(kind: String, at: Vector3, metres: float) -> void:
	play_at_tuned(kind, at, clampf(-6.0 + metres * 1.1, -6.0, 5.0), clampf(1.55 / sqrt(maxf(0.6, metres)), 0.45, 1.6) * randf_range(0.93, 1.07), 0.0, clampf(8.0 + metres * 7.0, 10.0, 60.0))


static func footstep(at: Vector3, surface: String, weight: float, db: float = 0.0) -> void:
	play_at_tuned("step_" + surface, at, GameConfig.num("sound.footstep_db", -13.0) + db, clampf(1.12 - weight * 0.22, 0.5, 1.2) * randf_range(0.94, 1.06), 0.0, 5.0 + weight * 4.0)


# --- Music and ambience --------------------------------------------------------------------------

func _bake(sound: String) -> void:
	_baked[sound] = SynthBank.bake(sound)


func _collect_loops() -> void:
	for i: int in range(_tasks.size() - 1, -1, -1):
		if WorkerThreadPool.is_task_completed(_tasks[i]):
			WorkerThreadPool.wait_for_task_completion(_tasks[i])
			_tasks.remove_at(i)
	if not _tasks.is_empty() or _baked.is_empty():
		return
	for sound: String in _baked:
		var wav: AudioStreamWAV = SynthBank.stream(sound, _baked[sound])
		_streams["synth_" + sound] = wav
		if _layers.has(sound):
			(_layers[sound] as AudioStreamPlayer).stream = wav
	# All in one go, so the stems share their bars.
	for layer: String in _layers:
		(_layers[layer] as AudioStreamPlayer).play()
	_baked.clear()


## Which music slot the run asks for right now.
func get_music_state() -> String:
	if not _ending.is_empty():
		return _ending
	if _phase == GameTypes.GamePhase.LOBBY_DANGER_ROOM:
		return "menu"
	if _phase == GameTypes.GamePhase.DESPERATE_LAST_STAND or (_boss_up and _boss_id == "ashen_colossus"):
		return "finale"
	if _boss_up:
		return "boss"
	if raid:
		return "raid"
	if _tier >= 2:
		return "uneasy"
	return "night" if night > 0.6 else "explore"


## The file for a state: its own, or the nearest along the fallback chain. "" = play the stems.
func _file_for(state: String) -> String:
	if state in ["boss", "finale"] and not _boss_id.is_empty():
		var own: String = _music_file("boss_" + _boss_id)
		if not own.is_empty():
			return own
	var slot: String = "explore" if state == "uneasy" else state
	while not slot.is_empty():
		var path: String = _music_file(slot)
		if not path.is_empty():
			return path
		slot = str(MUSIC_SLOTS.get(slot, ""))
	return ""


static func _music_file(slot: String) -> String:
	for ending: String in [".ogg", ".mp3", ".wav"]:
		if ResourceLoader.exists(MUSIC_FOLDER + slot + ending):
			return MUSIC_FOLDER + slot + ending
	return ""


func _read_scene() -> void:
	var tree: SceneTree = get_tree()
	var boss: Node = tree.get_first_node_in_group("boss")
	_boss_id = String(boss.get("kit").get("boss_id")).to_lower() if boss != null and boss.get("kit") != null else ""
	var camera: Camera3D = get_viewport().get_camera_3d()
	var world: Node = tree.get_first_node_in_group("world_generator")
	_biome = int(world.call("get_biome_at", camera.global_position)) if camera != null and world != null else -1
	var path: String = _file_for(get_music_state())
	if path == _file_slot:
		return
	_file_slot = path
	var fading: AudioStreamPlayer = _file_old
	_file_old = _file_player
	_file_player = fading
	_file_player.stop()
	if not path.is_empty():
		_file_player.stream = load(path) as AudioStream
		if _file_player.stream is AudioStreamOggVorbis or _file_player.stream is AudioStreamMP3:
			_file_player.stream.set("loop", true)
		_file_player.volume_db = -60.0
		_file_player.play()


## The band stops for one bar. Heard only by the one who just got launched or splatted.
static func hush(seconds: float) -> void:
	_hush_left = maxf(_hush_left, seconds)


func _process(delta: float) -> void:
	_hush_left = maxf(0.0, _hush_left - delta)
	_collect_loops()
	_scene_left -= delta
	if _scene_left <= 0.0:
		_scene_left = 0.7
		_read_scene()
	var fade: float = delta / maxf(0.2, GameConfig.num("sound.crossfade_s", 3.5))
	var file_db: float = GameConfig.num("sound.music_file_volume_db", -9.0)
	_fade_file(_file_player, (file_db if _hush_left <= 0.0 else -34.0) if not _file_slot.is_empty() else -60.0, fade if _hush_left <= 0.0 else fade * 20.0)
	_fade_file(_file_old, -60.0, fade)
	var mix: Dictionary = MIX[get_music_state()] if _file_slot.is_empty() else {}
	var music: float = GameConfig.num("sound.music_volume", 0.5) if _hush_left <= 0.0 else 0.0
	var around: float = GameConfig.num("sound.ambience_volume", 0.4)
	var day: float = 1.0 - night
	var dry: float = 1.0 - rain
	var ambience: Dictionary = {
		"wind": clampf(0.03 + smoothstep(12.0, 62.0, _hero_speed) * 0.58 + (0.14 if _boosting else 0.0), 0.03, 0.72) + (0.07 if _biome == GameTypes.BiomeType.CRYSTAL_HIGHLANDS or _biome == GameTypes.BiomeType.ASH_RIFT else 0.0),
		"amb_birds": day * dry * (around if _biome in [GameTypes.BiomeType.COMPOUND_PLATEAU, GameTypes.BiomeType.SUNLIT_WILDS] else 0.0),
		"amb_night": night * dry * around * (0.0 if _biome == GameTypes.BiomeType.ASH_RIFT else 0.5),
		"amb_embers": around * (1.0 if _biome == GameTypes.BiomeType.ASH_RIFT else (0.6 if _biome == GameTypes.BiomeType.BASALT_CANYONS else 0.0)),
		"amb_crystal": around * (0.7 if _biome == GameTypes.BiomeType.CRYSTAL_HIGHLANDS else 0.0),
		"amb_rain": rain * around * 1.3,
	}
	for layer: String in _layers:
		var player: AudioStreamPlayer = _layers[layer]
		var goal: float = float(ambience[layer]) if ambience.has(layer) else float(mix.get(layer, 0.0)) * music * (0.6 if _boosting else 1.0)
		# Steady ramps on the gain, heard as equal power: no stem ever jumps in or out.
		_gain[layer] = move_toward(_gain[layer], goal, delta * 1.2 if layer == "wind" else fade * (0.5 if _hush_left <= 0.0 or not mix.has(layer) else 12.0))
		player.volume_db = linear_to_db(maxf(0.0005, float(_gain[layer])))


static func _fade_file(player: AudioStreamPlayer, goal_db: float, fade: float) -> void:
	if not player.playing:
		return
	var level: float = move_toward(db_to_linear(player.volume_db), db_to_linear(goal_db), fade * db_to_linear(GameConfig.num("sound.music_file_volume_db", -9.0)))
	player.volume_db = linear_to_db(maxf(0.001, level))
	if goal_db <= -60.0 and level <= 0.0011:
		player.stop()
