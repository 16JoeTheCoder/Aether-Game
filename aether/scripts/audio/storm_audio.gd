class_name StormAudio
extends RefCounted

## Tempest thunder-god sound cues. Every voice routes through AudioMixer.play_at_tuned
## (catalog roles audio.tempest_*), so mixing stays in one place and nothing plays headless
## or on a dedicated server. Tunables live under grit.json -> tempest.* with fallbacks here.

const CRACK_ROLE: String = "tempest_thunder_crack"
const RUMBLE_ROLE: String = "tempest_thunder_rumble"
const ARC_ROLE: String = "tempest_arc"
const HIT_ROLE: String = "tempest_hammer_hit"
const WHOOSH_ROLE: String = "tempest_hammer_whoosh"
const THROW_ROLE: String = "tempest_hammer_throw"
const CATCH_ROLE: String = "tempest_hammer_catch"
const STONE_ROLE: String = "tempest_stone_crumble"
const ODIN_CHARGE_ROLE: String = "tempest_odin_charge"
const ODIN_BOOM_ROLE: String = "tempest_odin_boom"
const HELMET_ON_ROLE: String = "tempest_helmet_on"
const HELMET_OFF_ROLE: String = "tempest_helmet_off"
const LOOP_PATH: String = "res://assets/packs/audio/tempest_odin_loop.wav"


static func _audible() -> bool:
	if DisplayServer.get_name() == "headless":
		return false
	if NetManager.is_dedicated():
		return false
	return true


static func _tune(key: String, fallback: float) -> float:
	return GritConfig.tempest_num(key, fallback)


static func _play(key: String, at: Vector3, db: float, pitch: float = 1.0, delay: float = 0.0, unit: float = 14.0) -> void:
	if not _audible():
		return
	AudioMixer.play_at_tuned(key, at, db + _tune("tempest_audio_master_db", 0.0), pitch, delay, unit)


## 0.12 s crack close to the camera, up to 0.45 s when it lands far away.
static func _rumble_delay(at: Vector3) -> float:
	var low: float = _tune("tempest_audio_rumble_delay_min_s", 0.12)
	var high: float = _tune("tempest_audio_rumble_delay_max_s", 0.45)
	var span: float = maxf(8.0, _tune("tempest_audio_rumble_delay_distance_m", 140.0))
	var tree: SceneTree = Engine.get_main_loop() as SceneTree
	var camera: Camera3D = tree.root.get_camera_3d() if tree != null and tree.root != null else null
	if camera == null:
		return lerpf(low, high, 0.35)
	var distance: float = camera.global_position.distance_to(at)
	return lerpf(low, high, clampf(distance / span, 0.0, 1.0))


## Thunder strike at `at`. `power` 1 is a normal strike, 2 is Odin-scale.
static func thunder(at: Vector3, power: float) -> void:
	if not _audible():
		return
	var p: float = clampf(power, 0.25, 2.5)
	var loud: float = linear_to_db(p)
	var crack_db: float = _tune("tempest_audio_thunder_db", -3.0) + loud
	var crack_pitch: float = randf_range(0.93, 1.05) * clampf(1.05 - p * 0.04, 0.9, 1.06)
	_play(CRACK_ROLE, at, crack_db, crack_pitch, 0.0, 22.0 + p * 6.0)
	var rumble_db: float = _tune("tempest_audio_rumble_db", -4.0) + loud - 1.0
	_play(RUMBLE_ROLE, at, rumble_db, randf_range(0.88, 0.98), _rumble_delay(at), 30.0 + p * 8.0)


## One electric snap on a chain hop.
static func arc(at: Vector3) -> void:
	var db: float = _tune("tempest_audio_arc_db", -7.0) + randf_range(-1.0, 1.0)
	_play(ARC_ROLE, at, db, randf_range(0.9, 1.15), 0.0, 10.0)


## Hammer blow. `heavy` is the finisher / slam, otherwise the normal swing.
static func hammer_hit(at: Vector3, heavy: bool) -> void:
	var db: float = _tune("tempest_audio_hammer_db", -3.0) + (-1.0 if heavy else 1.5) + randf_range(-0.6, 0.6)
	var pitch: float = randf_range(0.86, 0.96) if heavy else randf_range(0.98, 1.08)
	_play(HIT_ROLE, at, db, pitch, 0.0, 20.0 if heavy else 14.0)


## Heavy swing air. `heavy` is the slower finisher whoosh.
static func whoosh(at: Vector3, heavy: bool) -> void:
	var db: float = _tune("tempest_audio_whoosh_db", -5.0) + (-2.0 if heavy else 1.0) + randf_range(-0.8, 0.8)
	var pitch: float = randf_range(0.82, 0.92) if heavy else randf_range(0.95, 1.05)
	_play(WHOOSH_ROLE, at, db, pitch, 0.0, 16.0 if heavy else 12.0)


static func throw_hammer(at: Vector3, speed_ratio: float = 0.0) -> void:
	var sr: float = clampf(speed_ratio, 0.0, 1.0)
	var db: float = _tune("tempest_audio_throw_db", -4.0) + lerpf(-0.5, 2.0, sr) + randf_range(-0.6, 0.6)
	_play(THROW_ROLE, at, db, lerpf(0.94, 1.16, sr) + randf_range(-0.03, 0.03), 0.0, 15.0 + 6.0 * sr)


static func catch_hammer(at: Vector3, heavy: bool = false) -> void:
	var db: float = _tune("tempest_audio_catch_db", -2.5) + (1.5 if heavy else 0.0) + randf_range(-0.5, 0.5)
	_play(CATCH_ROLE, at, db, randf_range(0.90, 0.98) if heavy else randf_range(0.95, 1.05), 0.0, 14.0)
	if heavy:
		_play(CRACK_ROLE, at, _tune("tempest_audio_thunder_db", -3.0) - 5.0, randf_range(1.06, 1.16), 0.0, 18.0)


## Heavy embed crunch scaled by jam depth (0 = shallow skim, 1 = buried deep).
static func embed(at: Vector3, jam: float) -> void:
	var j: float = clampf(jam, 0.0, 1.0)
	var hit_db: float = _tune("tempest_audio_hammer_db", -3.0) + lerpf(-2.0, 2.5, j)
	_play(HIT_ROLE, at, hit_db, lerpf(1.04, 0.78, j), 0.0, 22.0 + 10.0 * j)
	var stone_db: float = _tune("tempest_audio_stone_db", -4.0) + lerpf(-3.0, 2.0, j)
	_play(STONE_ROLE, at, stone_db, lerpf(1.06, 0.82, j), 0.02, 20.0)


## Straining metal/stone creak pulse while wrenching a jammed axe free.
static func creak(at: Vector3, progress: float) -> void:
	var p: float = clampf(progress, 0.0, 1.0)
	var db: float = _tune("tempest_audio_stone_db", -4.0) - 5.0 + 3.0 * p
	_play(STONE_ROLE, at, db, lerpf(0.68, 1.12, p), 0.0, 16.0)
	_play(ARC_ROLE, at, _tune("tempest_audio_arc_db", -7.0) - 3.0 + 2.5 * p, lerpf(0.82, 1.24, p), 0.0, 14.0)


## Meaty rip/pop when the axe breaks free of stone or boss hide.
static func rip_out(at: Vector3, jam: float) -> void:
	var j: float = clampf(jam, 0.0, 1.0)
	_play(CATCH_ROLE, at, _tune("tempest_audio_catch_db", -2.5) + lerpf(-1.0, 2.5, j), lerpf(1.10, 0.86, j), 0.0, 22.0)
	_play(STONE_ROLE, at, _tune("tempest_audio_stone_db", -4.0) + lerpf(-2.0, 1.5, j), lerpf(1.02, 0.88, j), 0.0, 20.0)
	_play(CRACK_ROLE, at, _tune("tempest_audio_thunder_db", -3.0) - 4.0 + 3.0 * j, randf_range(1.02, 1.14), 0.0, 26.0)


static func stone(at: Vector3, power: float) -> void:
	var p: float = clampf(power, 0.25, 2.5)
	var db: float = _tune("tempest_audio_stone_db", -4.0) + linear_to_db(p)
	_play(STONE_ROLE, at, db, randf_range(0.9, 1.05), 0.0, 18.0)


static func odin_charge(at: Vector3) -> void:
	_play(ODIN_CHARGE_ROLE, at, _tune("tempest_audio_odin_charge_db", -2.0), 1.0, 0.0, 34.0)


static func odin_boom(at: Vector3) -> void:
	_play(ODIN_BOOM_ROLE, at, _tune("tempest_audio_odin_boom_db", 0.0), randf_range(0.95, 1.03), 0.0, 60.0)


## Q "Storm Lance" frontal thunder beam discharge; Odinforce adds a heavier golden sub-boom layer.
static func storm_lance(at: Vector3, empowered: bool = false) -> void:
	if not _audible():
		return
	var pw: float = 1.65 if empowered else 1.15
	thunder(at, pw)
	_play(ARC_ROLE, at, _tune("tempest_audio_arc_db", -7.0) + (3.5 if empowered else 1.0), 0.82 if empowered else 0.96, 0.0, 28.0)
	if empowered:
		_play(ODIN_BOOM_ROLE, at, _tune("tempest_audio_odin_boom_db", 0.0) - 2.5, randf_range(0.90, 0.98), 0.02, 52.0)


## E "Stormfall" axe-down ground eruption; Odinforce layers deep earth shatter + Odin thunder boom.
static func stormfall(at: Vector3, empowered: bool = false) -> void:
	if not _audible():
		return
	thunder(at, 1.8 if empowered else 1.25)
	stone(at, 1.5 if empowered else 1.1)
	_play(HIT_ROLE, at, _tune("tempest_audio_hammer_db", -3.0) + (2.5 if empowered else 0.5), 0.78 if empowered else 0.88, 0.0, 32.0)
	if empowered:
		_play(ODIN_BOOM_ROLE, at, _tune("tempest_audio_odin_boom_db", 0.0) - 1.5, randf_range(0.86, 0.94), 0.01, 60.0)


static func helmet(at: Vector3, on: bool) -> void:
	var db: float = _tune("tempest_audio_helmet_db", -3.0) + randf_range(-0.5, 0.5)
	_play(HELMET_ON_ROLE if on else HELMET_OFF_ROLE, at, db, randf_range(0.98, 1.04), 0.0, 10.0)


## Starts the 6 s Odin Force drone under `on` with a fade-in. Returns the player even when silent
## (headless / server / missing stream) so stop_loop stays safe.
static func start_loop(on: Node3D) -> AudioStreamPlayer3D:
	var player: AudioStreamPlayer3D = AudioStreamPlayer3D.new()
	player.name = "TempestOdinLoop"
	player.unit_size = 26.0
	player.max_distance = 220.0
	player.attenuation_filter_cutoff_hz = 6500.0
	player.volume_db = -60.0
	if on == null or not is_instance_valid(on):
		return player
	on.add_child(player)
	if not _audible() or not player.is_inside_tree() or not ResourceLoader.exists(LOOP_PATH):
		return player
	var stream: AudioStream = load(LOOP_PATH) as AudioStream
	if stream == null:
		return player
	if stream is AudioStreamWAV:
		var wav: AudioStreamWAV = stream as AudioStreamWAV
		wav.loop_mode = AudioStreamWAV.LOOP_FORWARD
		wav.loop_begin = 0
		wav.loop_end = int(round(wav.get_length() * float(wav.mix_rate)))
	player.stream = stream
	var target_db: float = _tune("tempest_audio_loop_db", -8.0) + _tune("tempest_audio_master_db", 0.0)
	player.volume_db = target_db - 24.0
	player.play()
	var tween: Tween = player.create_tween()
	tween.tween_property(player, "volume_db", target_db, maxf(0.05, _tune("tempest_audio_loop_fade_in_s", 0.8)))
	return player


## Fades the loop out over `seconds` and frees it. Safe on null, freed or silent players.
static func stop_loop(player: AudioStreamPlayer3D, seconds: float) -> void:
	if player == null or not is_instance_valid(player):
		return
	if not player.playing or not player.is_inside_tree():
		_dispose(player)
		return
	var fade: float = maxf(0.02, seconds)
	var tween: Tween = player.create_tween()
	tween.tween_property(player, "volume_db", -60.0, fade)
	tween.tween_callback(func() -> void:
		if not is_instance_valid(player):
			return
		player.stop()
		_dispose(player))


static func _dispose(player: AudioStreamPlayer3D) -> void:
	if not is_instance_valid(player) or player.is_queued_for_deletion():
		return
	if player.is_inside_tree():
		player.queue_free()
