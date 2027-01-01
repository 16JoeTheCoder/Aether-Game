class_name SkeinAudio
extends RefCounted

## Skein silk-line / glide-weave / loom-limb / kinetic-weave sound cues. Every one-shot routes
## through AudioMixer.play_at_tuned (catalog roles audio.skein_*), so mixing stays in one place,
## a random variant is chosen per call, and nothing plays headless or on a dedicated server.
## Tunables live under grit.json -> skein.* / game_config.json -> hero_skein.* as audio_<cue>_db
## plus audio_master_db; FALLBACK_DB below applies while a key is not configured yet.

const ROLE_PREFIX: String = "skein_"
const MASTER_KEY: String = "audio_master_db"

## Per-cue gain (dB) used when GritConfig has no audio_<cue>_db key yet.
const FALLBACK_DB: Dictionary = {
	"line_fire": -4.0, "line_hit": -5.0, "line_taut": -6.0, "line_release": -5.0,
	"skip": -4.0, "glide_open": -4.0, "glide_close": -5.0, "glide_loop": -10.0,
	"land_roll": -4.0, "zip_hit": -2.0, "strike": -3.0,
	"limb_out": -4.0, "limb_in": -4.0, "limb_stab": -2.0,
	"weave_absorb": -4.0, "weave_release": -1.0, "weave_hum": -12.0, "weave_crackle": -5.0,
	"kinetic_on": -3.0, "kinetic_off": -4.0,
	"rush_start": -2.0, "rush_hit": -1.0,
}

## Per-cue 3D unit size (metres) for AudioMixer's voice pool.
const CUE_UNIT: Dictionary = {
	"line_fire": 18.0, "line_hit": 12.0, "line_taut": 12.0, "line_release": 10.0,
	"skip": 16.0, "glide_open": 14.0, "glide_close": 12.0,
	"land_roll": 12.0, "zip_hit": 20.0, "strike": 12.0,
	"limb_out": 10.0, "limb_in": 10.0, "limb_stab": 12.0,
	"weave_absorb": 18.0, "weave_release": 28.0, "weave_crackle": 12.0,
	"kinetic_on": 12.0, "kinetic_off": 10.0,
	"rush_start": 20.0, "rush_hit": 22.0,
}


static func _audible() -> bool:
	if DisplayServer.get_name() == "headless":
		return false
	if NetManager.is_dedicated():
		return false
	return true


static func _configured(key: String) -> bool:
	if GritConfig.value("skein." + key, null) != null:
		return true
	return GameConfig.value("hero_skein." + key, null) != null


static func _master_db() -> float:
	if not _configured(MASTER_KEY):
		return 0.0
	return GritConfig.skein_num(MASTER_KEY)


static func _level_db(cue: String) -> float:
	var key: String = "audio_" + cue + "_db"
	var level: float = float(FALLBACK_DB.get(cue, -3.0))
	if _configured(key):
		level = GritConfig.skein_num(key)
	return level + _master_db()


## Plays one one-shot cue at `at`. `cue` is the catalog role without the "skein_" prefix
## (for example "line_fire", "zip_hit", "limb_stab"). Silent on a dedicated server, no-op if
## the role is missing, and allocates nothing beyond AudioMixer's pooled 3D voice.
static func play(cue: String, at: Vector3, volume_db: float = 0.0, pitch: float = 1.0) -> void:
	if not _audible():
		return
	var db: float = _level_db(cue) + volume_db
	var unit: float = float(CUE_UNIT.get(cue, 14.0))
	var varied_pitch: float = maxf(0.25, pitch * randf_range(0.96, 1.04))
	AudioMixer.play_at_tuned(ROLE_PREFIX + cue, at, db, varied_pitch, 0.0, unit)


## Creates a stopped looping player under `owner` for "glide_loop" or "weave_hum" (any loop role).
## Returns the player even when silent / missing stream, so callers can play() and fade it themselves.
static func loop(owner: Node3D, cue: String) -> AudioStreamPlayer3D:
	var player: AudioStreamPlayer3D = AudioStreamPlayer3D.new()
	player.name = "SkeinLoop_" + cue
	player.unit_size = 12.0
	player.max_distance = 180.0
	player.attenuation_filter_cutoff_hz = 6500.0
	player.volume_db = _level_db(cue)
	if owner != null and is_instance_valid(owner):
		owner.add_child(player)
	var path: String = ""
	for candidate: String in AssetResolver.get_paths_for_role("audio." + ROLE_PREFIX + cue):
		if ResourceLoader.exists(candidate):
			path = candidate
			break
	if path.is_empty():
		return player
	var stream: AudioStream = load(path) as AudioStream
	if stream == null:
		return player
	if stream is AudioStreamWAV:
		var wav: AudioStreamWAV = stream as AudioStreamWAV
		wav.loop_mode = AudioStreamWAV.LOOP_FORWARD
		wav.loop_begin = 0
		wav.loop_end = int(round(wav.get_length() * float(wav.mix_rate)))
	player.stream = stream
	return player


## Fades a loop out over `seconds` and frees it. Safe on null, freed or stopped players.
static func stop_loop(player: AudioStreamPlayer3D, seconds: float = 0.25) -> void:
	if player == null or not is_instance_valid(player):
		return
	if not player.playing or not player.is_inside_tree():
		if player.is_inside_tree():
			player.queue_free()
		else:
			player.free()
		return
	var fade: float = maxf(0.02, seconds)
	var tween: Tween = player.create_tween()
	tween.tween_property(player, "volume_db", -60.0, fade)
	tween.tween_callback(func() -> void:
		if not is_instance_valid(player):
			return
		player.stop()
		if player.is_inside_tree():
			player.queue_free()
		else:
			player.free())
