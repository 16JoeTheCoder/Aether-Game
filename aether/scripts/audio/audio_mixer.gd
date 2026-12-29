class_name AudioMixer
extends Node

## One-shot voices plus four synthesized music layers that follow the run. There are no music files, so the
## layers are short loops computed once on worker threads.

const RATE: int = 22050
const LOOP_S: float = 8.0
const VOICES: int = 14
const STRUCTURE_VOICES: int = 6
const LAYERS: Array[String] = ["calm", "drive", "wind", "dread"]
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

var _voices: Array[AudioStreamPlayer3D] = []
var _next_voice: int = 0
var _structure_voices: Array[AudioStreamPlayer3D] = []
var _next_structure_voice: int = 0
var _ui: Array[AudioStreamPlayer] = []
var _next_ui: int = 0
var _streams: Dictionary = {}
var _last_ms: Dictionary = {}
var _layers: Dictionary = {}
var _gain: Dictionary = {"calm": 0.0, "drive": 0.0, "wind": 0.0, "dread": 0.0}
var _tier: int = 0
var _phase: int = GameTypes.GamePhase.LOBBY_DANGER_ROOM
var _boosting: bool = false
var _hero_speed: float = 0.0
var _tasks: Array[int] = []
var _baked: Dictionary = {}
var _boss_up: bool = false


func _enter_tree() -> void:
	_instance = self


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
	for layer: String in LAYERS:
		var music: AudioStreamPlayer = AudioStreamPlayer.new()
		music.volume_db = -60.0
		add_child(music)
		_layers[layer] = music
		if DisplayServer.get_name() != "headless":
			_baked[layer] = PackedByteArray()
			_tasks.append(WorkerThreadPool.add_task(_bake.bind(layer)))
	GameEvents.stability_changed.connect(func(_p: float, tier: int) -> void: _tier = tier)
	GameEvents.game_phase_changed.connect(func(phase: int) -> void: _phase = phase)
	GameEvents.hero_telemetry_updated.connect(func(_p: int, _hp: float, _m: float, _e: float, _h: float, spd: float, _a: float, _sm: int, state: int) -> void:
		_boosting = state == GameTypes.MovementState.FLIGHT_BOOST
		_hero_speed = spd)
	GameEvents.boss_awakened.connect(func(_a: bool, _at: Vector3) -> void: _boss_up = true)
	GameEvents.boss_collapsed.connect(func(_at: Vector3, _a: bool) -> void: _boss_up = false)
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


func _stream(tag: String) -> AudioStream:
	if not _streams.has(tag):
		_streams[tag] = AssetResolver.load_audio(tag) if AssetResolver.has_role("audio." + tag) else null
		if _streams[tag] == null and tag == "boss_roar":
			_streams[tag] = AssetResolver.load_audio("unibeam_hiss")
	return _streams[tag] as AudioStream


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
	voice.pitch_scale = 0.32 if tag == "boss_roar" else randf_range(0.92, 1.09)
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
	player.pitch_scale = 0.35 if tag == "boss_roar" else 1.0
	player.play()


# --- Music ---------------------------------------------------------------------------------------

func _bake(layer: String) -> void:
	var count: int = int(RATE * LOOP_S)
	var data: PackedByteArray = PackedByteArray()
	data.resize(count * 2)
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.seed = hash(layer)
	var low: float = 0.0
	# Every frequency is a multiple of 1/8 Hz, so an eight second loop closes without a click.
	var chord: Array[float] = [110.0, 164.75, 220.0, 277.125, 329.625]
	for i: int in count:
		var t: float = float(i) / RATE
		var beat: float = fmod(t, 0.5)
		var v: float = 0.0
		match layer:
			"calm":
				for n: int in chord.size():
					v += sin(TAU * chord[n] * t) * (0.5 + 0.5 * sin(TAU * t * (1 + n) * 0.125 + n)) * 0.16
					v += sin(TAU * (chord[n] + 0.25) * t) * 0.07
			"drive":
				v = sin(TAU * (52.0 - 14.0 * minf(1.0, beat * 6.0)) * beat) * exp(-beat * 9.0) * 0.85
				var bass: float = [55.0, 55.0, 65.375, 49.0][int(t / 2.0) % 4]
				v += (fmod(t * bass, 1.0) * 2.0 - 1.0) * 0.13 * (0.4 + 0.6 * exp(-fmod(t, 0.25) * 8.0))
				v += rng.randf_range(-1.0, 1.0) * exp(-fmod(t + 0.25, 0.5) * 38.0) * 0.2
			"wind":
				low = lerpf(low, rng.randf_range(-1.0, 1.0), 0.09 + 0.05 * sin(TAU * t * 0.25))
				v = low * 1.7
			"dread":
				v = sin(TAU * 41.25 * t) * 0.35 + sin(TAU * 43.625 * t) * 0.3
				var pulse: float = fmod(t, 1.0)
				v += sin(TAU * 48.0 * pulse) * (exp(-pulse * 12.0) + exp(-absf(pulse - 0.28) * 16.0) * 0.7) * 0.6
				v += sin(TAU * (207.625 + 3.0 * sin(TAU * t * 0.25)) * t) * 0.05
		data.encode_s16(i * 2, int(clampf(v * 0.6, -1.0, 1.0) * 32000.0))
	_baked[layer] = data


func _collect_loops() -> void:
	for i: int in range(_tasks.size() - 1, -1, -1):
		if WorkerThreadPool.is_task_completed(_tasks[i]):
			WorkerThreadPool.wait_for_task_completion(_tasks[i])
			_tasks.remove_at(i)
	if not _tasks.is_empty() or _baked.is_empty():
		return
	for layer: String in _baked:
		var wav: AudioStreamWAV = AudioStreamWAV.new()
		wav.format = AudioStreamWAV.FORMAT_16_BITS
		wav.mix_rate = RATE
		wav.data = _baked[layer]
		wav.loop_mode = AudioStreamWAV.LOOP_FORWARD
		wav.loop_end = int(RATE * LOOP_S)
		(_layers[layer] as AudioStreamPlayer).stream = wav
		(_layers[layer] as AudioStreamPlayer).play()
	_baked.clear()


func _process(delta: float) -> void:
	_collect_loops()
	var run: bool = _phase == GameTypes.GamePhase.ACTIVE_RUN or _phase == GameTypes.GamePhase.DESPERATE_LAST_STAND
	var goal: Dictionary = {
		"calm": (0.5 if not run else [0.45, 0.3, 0.12, 0.0][_tier]),
		"drive": ([0.14, 0.32, 0.5, 0.55][_tier] if run else 0.0),
		"wind": clampf(0.03 + smoothstep(12.0, 62.0, _hero_speed) * 0.58 + (0.14 if _boosting else 0.0), 0.03, 0.72),
		"dread": 0.55 if run and (_boss_up or _phase == GameTypes.GamePhase.DESPERATE_LAST_STAND) else 0.0,
	}
	for layer: String in LAYERS:
		var duck: float = 0.6 if _boosting and layer != "wind" else 1.0
		_gain[layer] = lerpf(_gain[layer], float(goal[layer]) * duck, 1.0 - exp(-(5.0 if layer == "wind" else 1.0) * delta))
		(_layers[layer] as AudioStreamPlayer).volume_db = linear_to_db(maxf(0.0005, float(_gain[layer]) * 0.5))
