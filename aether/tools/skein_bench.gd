extends Node

## Proof that Skein moves well: a bot holds the real keys in the real game and every tick is measured. Run it with
## --fixed-fps equal to --hz, so a minute of play takes seconds and never depends on this machine.
##   gdq --path aether --headless --fixed-fps 60 res://tools/skein_bench.tscn -- --suite=flat,stop,land,swing,glide,zip,wall
##   ... -- --suite=island --seed=3 --biome=2 --seconds=60        one biome of one island
##   ... -- --suite=fuzz --from=0 --count=8 --seconds=20          many islands, a short run on each
## Prints SKEIN BENCH lines and exits 1 if a rule is broken.

const HOME: Vector3 = Vector3(190.0, 0.2, 250.0)
const KEYS: Array[String] = ["move_forward", "move_back", "move_left", "move_right", "jump_ascend", "jet_boost", "descend_crouch", "air_brake_roll", "fire_repulsor", "fire_missiles", "special_q", "special_e", "ultimate_x", "interact_f"]

var _hz: int = 60
var _failed: int = 0
var _passed: int = 0
var _hero: SkeinHero
var _world: WorldGenerator
var _net: NetManager
var _log: bool = false

# What the watch has seen since _watch().
var _ticks: int = 0
var _switches: int = 0
var _last_mode: int = -1
var _counts: Dictionary = {}
var _events: Dictionary = {}
var _top: float = 0.0
var _sum: float = 0.0
var _deepest: float = 0.0
var _bad: int = 0
var _jolt: float = 0.0
var _last_v: Vector3 = Vector3.ZERO
var _script_us: int = 0


func _ready() -> void:
	_hz = int(NetManager.option("--hz", "60"))
	_log = OS.get_cmdline_user_args().has("--log")
	Engine.physics_ticks_per_second = _hz
	_run.call_deferred()


func _check(ok: bool, what: String, detail: String) -> void:
	_passed += int(ok)
	_failed += int(not ok)
	print("SKEIN BENCH %s %s  [%s]" % ["ok  " if ok else "FAIL", what, detail])


func _run() -> void:
	CutsceneDirector.auto_skip = true
	var main: Node = (load("res://scenes/main.tscn") as PackedScene).instantiate()
	add_child(main)
	await _s(0.6)
	main.call("enter_sandbox")
	await _s(1.0)
	_net = get_tree().get_first_node_in_group("net_manager") as NetManager
	_world = get_tree().get_first_node_in_group("world_generator") as WorldGenerator
	var sandbox: Node = get_tree().get_first_node_in_group("sandbox_mode")
	sandbox.call("switch_hero", 2)
	await _s(0.5)
	_hero = _net.get_local_hero() as SkeinHero
	if _hero == null:
		_check(false, "boot", "no Skein")
	else:
		for suite: String in NetManager.option("--suite", "flat,stop,land,swing,glide,zip,wall").split(","):
			await call("_suite_" + suite)
	_keys_up()
	print("SKEIN BENCH DONE hz=%d passed=%d failed=%d" % [_hz, _passed, _failed])
	get_tree().quit(1 if _failed > 0 else 0)


# --- Hands and eyes ------------------------------------------------------------------------------

func _s(seconds: float) -> void:
	for i: int in maxi(1, roundi(seconds * _hz)):
		await get_tree().physics_frame


func _down(key: String) -> void:
	Input.action_press(key)


func _up(key: String) -> void:
	Input.action_release(key)


func _keys_up() -> void:
	for key: String in KEYS:
		Input.action_release(key)


func _look(at: Vector3, pitch: float = 0.0) -> void:
	var to: Vector3 = at - _hero.global_position
	_hero.get_camera_rig().set_yaw(atan2(-to.x, -to.z))
	_hero.get_camera_rig().set("_pitch", pitch)


func _place(at: Vector3, toward: Vector3, speed: Vector3 = Vector3.ZERO) -> void:
	_keys_up()
	_hero.recall_to(at)
	_look(toward)
	await _s(0.3)
	_keys_up()
	if speed != Vector3.ZERO:
		_hero.velocity = speed


func _flat() -> float:
	return Vector2(_hero.velocity.x, _hero.velocity.z).length()


func _watch() -> void:
	_ticks = 0
	_switches = 0
	_last_mode = _hero.get_mode()
	_counts = {}
	_events = {}
	_top = 0.0
	_sum = 0.0
	_deepest = 0.0
	_bad = 0
	_jolt = 0.0
	_last_v = _hero.velocity


## One tick of play, looked at.
func _tick() -> void:
	await get_tree().physics_frame
	_ticks += 1
	var mode: int = _hero.get_mode()
	if mode != _last_mode:
		_switches += 1
		_last_mode = mode
	_counts[mode] = int(_counts.get(mode, 0)) + 1
	var v: Vector3 = _hero.velocity
	if not v.is_finite() or not _hero.global_position.is_finite():
		_bad += 1
	_top = maxf(_top, v.length())
	_sum += _flat()
	_jolt = maxf(_jolt, v.distance_to(_last_v))
	_last_v = v
	_deepest = minf(_deepest, _hero.global_position.y - _world.get_terrain_height_at(_hero.global_position))
	if _log and _ticks % maxi(1, _hz / 10) == 0:
		print("  t=%.1f %s v=%.1f vy=%.1f h=%.1f at=%s anchor=%s" % [float(_ticks) / _hz, SkeinMotor.State.keys()[mode], _flat(), v.y, _hero.global_position.y - _world.get_terrain_height_at(_hero.global_position), _hero.global_position.snapped(Vector3.ONE), str(_hero.get_anchor().snapped(Vector3.ONE)) if _hero.is_on_line() else "-"])


func _seconds(s: float) -> void:
	for i: int in roundi(s * _hz):
		await _tick()


func _share(modes: Array[int]) -> float:
	var n: int = 0
	for m: int in modes:
		n += int(_counts.get(m, 0))
	return float(n) / maxf(1.0, _ticks)


func _mix() -> String:
	var out: PackedStringArray = PackedStringArray()
	for m: int in _counts:
		out.append("%s %d%%" % [SkeinMotor.State.keys()[m], roundi(100.0 * _counts[m] / maxf(1.0, _ticks))])
	return ", ".join(out)


# --- Suites --------------------------------------------------------------------------------------

func _suite_flat() -> void:
	await _place(HOME, HOME + Vector3.FORWARD * 400.0)
	_watch()
	_down("fire_repulsor")
	_down("move_forward")
	var first: int = -1
	var to_30: float = -1.0
	for i: int in 8 * _hz:
		await _tick()
		if first < 0 and _flat() > 0.5:
			first = i + 1
		if to_30 < 0.0 and _flat() >= 30.0:
			to_30 = float(i + 1) / _hz
	var mean: float = _sum / _ticks
	_check(first > 0 and first <= 2, "first response to the line", "%d ticks" % first)
	_check(to_30 > 0.0 and to_30 <= 3.0, "30 m/s from a standstill on flat ground", "%.2f s" % to_30)
	_check(mean > 28.0, "holding the line over flat ground", "mean %.1f top %.1f m/s, %s" % [mean, _top, _mix()])
	_check(_switches / 8.0 <= 6.0, "state changes", "%.1f a second" % (_switches / 8.0))
	_keys_up()
	# Nothing held: a smooth end, neither a wall nor ice.
	var v0: float = _flat()
	var stop: float = -1.0
	for i: int in 6 * _hz:
		await _tick()
		if stop < 0.0 and _flat() < 0.6:
			stop = float(i + 1) / _hz
	_check(stop > 1.0 and stop < 4.5, "everything let go", "from %.0f m/s to a stand in %.2f s" % [v0, stop])


func _suite_stop() -> void:
	await _place(HOME, HOME + Vector3.FORWARD * 400.0, Vector3(0, 0, -34))
	_watch()
	_hero.set("_halt", true)
	var stop: float = -1.0
	for i: int in 4 * _hz:
		await _tick()
		if stop < 0.0 and _flat() < 0.6:
			stop = float(i + 1) / _hz
	_check(stop > 0.5 and stop < 2.0, "F rolls to a stop", "from 34 m/s in %.2f s" % stop)
	# Space is a jump on the very tick.
	await _place(HOME, HOME + Vector3.FORWARD * 400.0)
	_down("jump_ascend")
	await get_tree().physics_frame
	await get_tree().physics_frame
	_check(_hero.velocity.y > 8.0, "jump at once", "%.1f m/s up after two ticks" % _hero.velocity.y)
	_up("jump_ascend")
	await _s(1.2)


func _suite_land() -> void:
	for speed: float in [20.0, 36.0]:
		await _place(HOME + Vector3.UP * 14.0, HOME + Vector3.FORWARD * 400.0)
		_hero.velocity = Vector3(0, -4, -speed)
		_down("move_forward")
		_watch()
		var before: float = 0.0
		for i: int in 3 * _hz:
			before = _flat()
			await _tick()
			if _hero.is_on_floor():
				break
		await _s(0.05)
		var kept: float = _flat() / maxf(1.0, before)
		var after: float = _flat()
		await _s(1.2)
		_check(kept >= 0.75, "landing at %.0f m/s keeps its speed" % speed, "%.0f%%, %.1f m/s after 1.2 s" % [kept * 100.0, _flat()])
		_check(_flat() > GritConfig.skein_num("ground_speed") * 0.95 and (after < 18.0 or _flat() > after * 0.5), "and bleeds it off slowly", "%.1f -> %.1f m/s" % [after, _flat()])
		_keys_up()


func _suite_swing() -> void:
	# Round the two rings of pylons, looking ahead along the circle.
	await _place(Vector3(0, 22, 72), Vector3(60, 0, 72))
	_hero.velocity = Vector3(20, 4, 0)
	_watch()
	_down("fire_repulsor")
	var lines: int = 0
	var was: bool = false
	var lowest: float = INF
	var travelled: float = 0.0
	for i: int in 20 * _hz:
		var at: Vector3 = _hero.global_position
		_look(at + Vector3(at.z, 0, -at.x).normalized() * 40.0 - Vector3(at.x, 0, at.z).normalized() * (Vector2(at.x, at.z).length() - 72.0), 0.15)
		await _tick()
		travelled += at.distance_to(_hero.global_position)
		lines += int(_hero.is_swinging() and not was)
		was = _hero.is_swinging()
		if was:
			lowest = minf(lowest, _hero.global_position.y)
	_check(lines >= 6, "swings from pylon to pylon", "%d lines in 20 s, %.0f m, mean %.1f top %.1f m/s, %s" % [lines, travelled, _sum / _ticks, _top, _mix()])
	_check(_share([SkeinMotor.State.SWING]) > 0.35, "most of it on a line", "%.0f%%" % (100.0 * _share([SkeinMotor.State.SWING])))
	_check(lowest > 0.3, "never dragged over the ground", "lowest %.1f m" % lowest)
	_check(_switches / 20.0 <= 6.0, "state changes while swinging", "%.1f a second" % (_switches / 20.0))
	_check(_bad == 0, "every number finite", "%d bad" % _bad)
	_keys_up()
	await _s(1.0)


func _suite_glide() -> void:
	await _place(HOME + Vector3.UP * 60.0, HOME + Vector3.FORWARD * 400.0)
	_hero.velocity = Vector3(0, 0, -30)
	_down("fire_missiles")
	_watch()
	var from: Vector3 = _hero.global_position
	await _seconds(8.0)
	var fell: float = from.y - _hero.global_position.y
	_check(_hero.is_gliding() and fell / 8.0 < 5.0, "glide", "%.1f m/s down, %.0f m far, %.1f m/s" % [fell / 8.0, (_hero.global_position - from).length(), _flat()])
	# Dive and pull up: never higher than where the dive began.
	await _place(HOME + Vector3.UP * 70.0, HOME + Vector3.FORWARD * 400.0)
	_hero.velocity = Vector3(0, 0, -26)
	_down("fire_missiles")
	await _s(0.3)
	var top: float = _hero.global_position.y
	_down("jet_boost")
	await _seconds(1.4)
	var dived: float = _hero.velocity.length()
	_up("jet_boost")
	_down("move_back")
	var peak: float = 0.0
	for i: int in 3 * _hz:
		await _tick()
		peak = maxf(peak, _hero.global_position.y)
	_check(dived > 32.0, "a dive gathers speed", "%.1f m/s" % dived)
	_check(peak <= top + 0.5, "pulling up never beats the start", "%.1f of %.1f m" % [peak, top])
	_up("fire_missiles")
	await get_tree().physics_frame
	await _s(0.1)
	_check(not _hero.is_gliding(), "folds when let go", SkeinMotor.State.keys()[_hero.get_mode()])
	_keys_up()
	await _s(0.5)


func _suite_zip() -> void:
	var sandbox: Node = get_tree().get_first_node_in_group("sandbox_mode")
	sandbox.call("clear_all_enemies")
	var hits: int = 0
	var hurt: int = 0
	for i: int in 4:
		await _place(HOME, HOME + Vector3.FORWARD * 400.0)
		var foe: EnemyBase = sandbox.call("spawn_training_dummy") as EnemyBase
		if foe == null:
			foe = get_tree().get_first_node_in_group("enemies") as EnemyBase
		foe.global_position = HOME + Vector3([0.0, 6.0, -8.0, 3.0][i], 0.0, [-14.0, -22.0, -30.0, -36.0][i])
		await _s(0.3)
		var hp: float = foe.get_hp()
		_look(foe.global_position, 0.0)
		_aim_at(Fx.center(foe))
		await _s(0.15)
		_aim_at(Fx.center(foe))
		await _s(0.05)
		_watch()
		_down("fire_repulsor")
		var zipped: bool = false
		for t: int in roundi(1.2 * _hz):
			await _tick()
			zipped = zipped or _hero.get_mode() == SkeinMotor.State.ZIP
			if zipped and _hero.get_mode() != SkeinMotor.State.ZIP:
				break
		var after: float = _hero.velocity.length()
		_keys_up()
		await _s(0.2)
		hits += int(zipped)
		hurt += int(not is_instance_valid(foe) or foe.get_hp() < hp)
		print("  zip %d: %s, %.0f of %.0f hp left, %.1f m/s out" % [i, zipped, foe.get_hp() if is_instance_valid(foe) else 0.0, hp, after])
		sandbox.call("clear_all_enemies")
		await _s(0.8)
	_check(hits == 4, "a fresh press on a foe zips", "%d of 4" % hits)
	_check(hurt == 4, "and the kick lands", "%d of 4" % hurt)


func _aim_at(at: Vector3) -> void:
	for i: int in 3:
		var from: Vector3 = _hero.get_camera_rig().get_camera().global_position
		var to: Vector3 = at - from
		_hero.get_camera_rig().set_yaw(atan2(-to.x, -to.z))
		_hero.get_camera_rig().set("_pitch", atan2(to.y, Vector2(to.x, to.z).length()))


func _suite_wall() -> void:
	# A 2.4 m pylon of the outer ring, head on and then a glancing touch.
	var pylon: Node3D = get_tree().root.find_child("SwingPylon_96_0", true, false) as Node3D
	var out: Vector3 = Vector3(pylon.global_position.x, 0, pylon.global_position.z).normalized()
	await _place(pylon.global_position + out * 14.0 + Vector3.UP * 0.2, pylon.global_position)
	_watch()
	_down("move_forward")
	_down("jet_boost")
	await _seconds(0.5)
	_down("jump_ascend")
	await _tick()
	_up("jump_ascend")
	var high: float = 0.0
	for i: int in 3 * _hz:
		await _tick()
		high = maxf(high, _hero.global_position.y)
	_check(_counts.has(SkeinMotor.State.WALLRUN) and high > 9.0, "runs up a wall", "%.1f m high, %s" % [high, _mix()])
	_keys_up()
	await _s(1.5)


# --- Islands -------------------------------------------------------------------------------------

func _suite_island() -> void:
	var seconds: float = float(NetManager.option("--seconds", "60"))
	await _enter_island(int(NetManager.option("--seed", "1")))
	var from_biome: int = int(NetManager.option("--biome", "0"))
	for biome: int in [from_biome] if from_biome > 0 else [1, 2, 3, 4]:
		await _roam(biome, seconds, "seed %d %s" % [_world.get_seed(), GameTypes.BiomeType.keys()[biome]])


func _suite_fuzz() -> void:
	var from: int = int(NetManager.option("--from", "0"))
	for i: int in int(NetManager.option("--count", "4")):
		await _enter_island(from + i)
		await _roam(1 + (from + i) % 4, float(NetManager.option("--seconds", "20")), "fuzz %d" % (from + i))


func _enter_island(seed_no: int) -> void:
	_keys_up()
	_world.generate(seed_no)
	await _s(0.2)


## Line held, eyes wandering from place to place, a glide and a zip now and then.
func _roam(biome: int, seconds: float, label: String) -> void:
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.seed = hash([_world.get_seed(), biome, "bench"])
	var spots: Array[Vector3] = _world.get_spawn_points(biome, 24)
	if spots.size() < 2:
		print("SKEIN BENCH skip %s: no room" % label)
		return
	await _place(spots[0] + Vector3.UP * 0.3, spots[1])
	_watch()
	_down("fire_repulsor")
	_down("move_forward")
	var goal: int = 1
	var mark: Vector3 = _hero.global_position
	var stuck: int = 0
	var gone: float = 0.0
	var trail: PackedStringArray = PackedStringArray()
	var swings: int = 0
	var skips: int = 0
	var was: int = -1
	var yaw: float = _hero.get_camera_rig().get_yaw()
	var glide_until: int = 0
	for i: int in roundi(seconds * _hz):
		var to: Vector3 = (spots[goal] - _hero.global_position) * Vector3(1, 0, 1)
		if to.length() < 25.0 or i % (15 * _hz) == 15 * _hz - 1:
			goal = (goal + 1) % spots.size()
		yaw = rotate_toward(yaw, atan2(-to.x, -to.z), 2.2 / _hz)
		_hero.get_camera_rig().set_yaw(yaw + sin(float(i) / _hz * 0.9) * 0.25)
		_hero.get_camera_rig().set("_pitch", 0.08 + sin(float(i) / _hz * 0.6) * 0.18)
		if i % (9 * _hz) == 8 * _hz:
			_up("fire_repulsor")
			_down("fire_missiles")
			glide_until = i + roundi(1.6 * _hz)
		elif i == glide_until:
			_up("fire_missiles")
			_down("fire_repulsor")
		await _tick()
		var mode: int = _hero.get_mode()
		gone += _hero.velocity.length() / _hz
		if i % (_hz / 5) == 0:
			trail.append("%s %s %.0f" % [SkeinMotor.State.keys()[mode], _hero.global_position.snapped(Vector3.ONE), _hero.velocity.length()])
		if mode != was:
			swings += int(mode == SkeinMotor.State.SWING)
			skips += int(mode == SkeinMotor.State.SKIP)
			was = mode
		if i % (3 * _hz) == 3 * _hz - 1:
			# Out and back again is a turn, not a trap: she is stuck when she has hardly moved at all.
			if _hero.global_position.distance_to(mark) < 12.0 and gone < 24.0:
				stuck += 1
				print("  stuck near %s in %s, v=%s wall=%s" % [_hero.global_position.snapped(Vector3.ONE), SkeinMotor.State.keys()[mode], _hero.velocity.snapped(Vector3.ONE * 0.1), _hero.is_on_wall()])
				print("  %.0f m travelled: %s" % [gone, "; ".join(trail)])
			gone = 0.0
			trail.clear()
			mark = _hero.global_position
	_keys_up()
	var mean: float = _sum / maxf(1.0, _ticks)
	print("  %s: mean %.1f top %.1f m/s, %d swings %d skips (%.0f%% real anchors), %s" % [label, mean, _top, swings, skips, 100.0 * swings / maxf(1.0, swings + skips), _mix()])
	_check(stuck == 0, label + " never stuck", "%d times" % stuck)
	_check(mean > 18.0, label + " keeps moving", "%.1f m/s" % mean)
	_check(_bad == 0 and _deepest > -0.9, label + " stays on the map", "%d bad numbers, deepest %.2f m" % [_bad, _deepest])
	_check(_switches / seconds <= 6.0, label + " state changes", "%.1f a second" % (_switches / seconds))


## The picture while she weaves, skips and lands: it may lean and open up, never twitch.
func _suite_cam() -> void:
	await _place(HOME, HOME + Vector3(0, 0, -60))
	get_tree().get_first_node_in_group("sandbox_mode").call("clear_all_enemies")
	var rig: HeroCamera = _hero.get_camera_rig()
	var cam: Camera3D = rig.get_camera()
	rig.activate()
	await _s(0.5)
	_down("move_forward")
	_down("fire_repulsor")
	var roll_top: float = 0.0
	var roll_rate: float = 0.0
	var fov_top: float = 0.0
	var fov_rate: float = 0.0
	var spike: float = 0.0
	var last_roll: float = 0.0
	var last_fov: float = cam.fov
	var last_at: Vector3 = cam.global_position
	var last_go: Vector3 = Vector3.ZERO
	for i: int in 9 * _hz:
		rig.set_yaw(sin(i / float(_hz) * 0.9) * 0.8)
		if i == 5 * _hz:
			_up("fire_repulsor")
		if i == int(5.5 * _hz):
			_down("fire_repulsor")
		await get_tree().process_frame
		var roll: float = rad_to_deg(cam.rotation.z)
		# How hard the eye itself is shoved about, whatever she does; turning the mouse swings it round her on purpose.
		var go: Vector3 = (cam.global_position - last_at) * _hz
		if i > _hz:
			if _log and (go.distance_to(last_go) * _hz > 120.0 or absf(cam.fov - last_fov) * _hz > 30.0):
				print("  t=%.2f %s v=%s fov %.1f shoved %.0f at %s" % [i / float(_hz), SkeinMotor.State.keys()[_hero.get_mode()], str(_hero.velocity.snapped(Vector3.ONE)), cam.fov, go.distance_to(last_go) * _hz, str((cam.global_position - _hero.global_position).snapped(Vector3.ONE * 0.01))])
			roll_top = maxf(roll_top, absf(roll))
			roll_rate = maxf(roll_rate, absf(roll - last_roll) * _hz)
			fov_top = maxf(fov_top, cam.fov)
			fov_rate = maxf(fov_rate, absf(cam.fov - last_fov) * _hz)
			spike = maxf(spike, go.distance_to(last_go) * _hz)
		last_roll = roll
		last_fov = cam.fov
		last_at = cam.global_position
		last_go = go
	_keys_up()
	var told: String = "roll %.1f deg at most, %.0f deg/s; fov %.1f at most, %.0f deg/s; the eye is shoved by at most %.0f m/s2" % [roll_top, roll_rate, fov_top, fov_rate, spike]
	_check(roll_top > 1.5 and roll_top < 8.5 and roll_rate < 45.0 and fov_top < 87.5 and fov_rate < 45.0 and spike < 300.0, "the camera leans and opens, never twitches", told)
