extends Node

## Dev tool: a player without hands, for testing a real server. It joins, says what it sees and does one job.
## godot --headless --path aether res://tools/bot.tscn -- --join=127.0.0.1:7777 --password=x --token=bot_one --hero=1 --job=walk --seconds=30
## With --host=7777 instead of --join it opens its own game to others.
## Jobs, comma separated and run in order: launch, walk, fight, roam, bosses, fall, summary, new_run, stay, ping.

var _job: String = ""
var _started: int = 0
var _beaten: int = 0


func _ready() -> void:
	name = "Bot"
	# Nobody is there to watch, and the fight would wait for the scene.
	CutsceneDirector.auto_skip = not NetManager.option("--scenes", "").contains("watch")
	_go.call_deferred()


func _go() -> void:
	# The game must be the current scene and stand at /root/Main, as in every other copy, or no RPC would find its way.
	var tree: SceneTree = get_tree()
	get_parent().remove_child(self)
	tree.root.add_child(self)
	tree.change_scene_to_file("res://scenes/main.tscn")
	await _wait(1.0)
	_started = Time.get_ticks_msec()
	GameEvents.run_completed.connect(func(victory: bool, _s: Dictionary) -> void: _say("RUN OVER victory=%s" % victory))
	GameEvents.boss_collapsed.connect(func(_at: Vector3, _a: bool) -> void: _beaten += 1)
	GameEvents.chaos_ticker_logged.connect(func(line: String) -> void: _say("ticker: " + line))
	var hosting: bool = not NetManager.option("--host").is_empty()
	if hosting:
		_net().host_game(int(NetManager.option("--host")), NetManager.option("--password"))
	else:
		_net().join_game(NetManager.option("--join", "127.0.0.1:7777"), NetManager.PORT, NetManager.option("--password"))
	if not await _until(func() -> bool: return _hero() != null and _net().is_networked() and _net().is_host() == hosting, 30.0):
		_say("NOT IN: networked=%s" % _net().is_networked())
		tree.quit(2)
		return
	_say("IN")
	_report.call_deferred()
	if OS.get_cmdline_user_args().has("--refit"):
		NetProtocol.select_suit_augment.rpc_id(1, _hero().get_kit().augment_pool[0])
		_hero().debug_set_hp(150.0)
	var end: int = _started + int(float(NetManager.option("--seconds", "30")) * 1000.0)
	for job: String in NetManager.option("--job", "stay").split(","):
		_job = job
		await call("_job_" + job)
	_job = "stay"
	# Whoever got in late still stays long enough to hear how things stand.
	end = maxi(end, Time.get_ticks_msec() + 1500)
	while Time.get_ticks_msec() < end:
		await _wait(0.5)
	_say("LEAVING " + _state())
	_net()._keep_line = false
	tree.quit(0)


func _wait(seconds: float) -> void:
	await get_tree().create_timer(seconds, true).timeout


func _until(done: Callable, seconds: float) -> bool:
	var end: int = Time.get_ticks_msec() + int(seconds * 1000.0)
	while Time.get_ticks_msec() < end:
		if bool(done.call()):
			return true
		await _wait(0.1)
	return false


func _say(line: String) -> void:
	print("BOT %s %5.1f %s" % [NetManager.option("--token", "?"), (Time.get_ticks_msec() - _started) / 1000.0, line])


func _net() -> NetManager:
	return get_tree().get_first_node_in_group("net_manager") as NetManager


func _director() -> RunDirector:
	return get_tree().get_first_node_in_group("run_director") as RunDirector


func _world() -> WorldGenerator:
	return get_tree().get_first_node_in_group("world_generator") as WorldGenerator


func _hero() -> PetrelHero:
	return _net().get_local_hero() as PetrelHero if _net() != null else null


func _state() -> String:
	var hero: PetrelHero = _hero()
	if hero == null or _director() == null:
		return "no hero"
	var others: Array = get_tree().get_nodes_in_group("heroes").filter(func(h: Node) -> bool: return h != hero).map(func(h: Node) -> String: return "%s@%s" % [(h as PetrelHero).get_kit().display_name, (h as PetrelHero).global_position.round()])
	return "hero=%d mk=%d hp=%.0f aug=%d at=%s captain=%s phase=%d t=%.0f stab=%.1f beaten=%d aether=%d enemies=%d hash=%d others=%s" % [
		_net().get_hero_pick(_net().get_local_peer_id()), hero.get_origin_tier() + 1, hero.get_hp(), hero.get_augments().size(), hero.global_position.round(), _net().is_captain(),
		(get_tree().current_scene.get("current_phase") if get_tree().current_scene != null else -1), _director().get_elapsed_s(), _director().get_stability(), _director().rules.beaten.size(), _net().get_shared_aether(),
		get_tree().get_nodes_in_group("enemies").size(), _world().layout_hash() if _world().is_generated() else 0, str(others)]


func _report() -> void:
	while is_inside_tree():
		_say("%s | %s" % [_job, _state()])
		await _wait(float(NetManager.option("--every", "5")))


func _in_run() -> bool:
	return _world() != null and _world().is_generated() and _hero() != null


# --- Jobs ----------------------------------------------------------------------------------------

func _job_stay() -> void:
	pass


func _job_squad_ready() -> void:
	var want_hero: int = int(NetManager.option("--pick", "-1"))
	if want_hero >= 0:
		_net().choose_hero(want_hero)
		await _wait(0.6)
	_net().set_squad_ready(true)
	var expect: int = int(NetManager.option("--expect", "2"))
	await _until(func() -> bool:
		var rc: Dictionary = _net().get_ready_counts()
		return int(rc["total"]) >= expect and int(rc["ready"]) >= expect
	, 40.0)
	var slots: Array[Dictionary] = _net().get_squad_slots()
	var occ: Array[String] = []
	for s: Dictionary in slots:
		if bool(s.get("occupied", false)):
			occ.append("%s:%d:host=%s:ready=%s:peer=%d" % [str(s["name"]), int(s["hero"]), str(s["is_host"]), str(s["ready"]), int(s["peer_id"])])
	_say("SQUAD slots=%d occupied=%d [%s]" % [slots.size(), occ.size(), ",".join(occ)])


func _job_squad_deploy() -> void:
	var deployed: bool = _net().deploy_squad()
	_say("squad deploy=%s run_started=%s" % [str(deployed), str(await _until(_in_run, 60.0))])


func _job_launch() -> void:
	if not _in_run():
		_net().order("launch")
	_say("run started: %s" % await _until(_in_run, 60.0))


func _job_new_run() -> void:
	_net().order("new_run")
	_say("back in the lobby: %s" % await _until(func() -> bool: return _hero() != null and _net().is_networked() and not _world().is_generated(), 30.0))


func _job_ping() -> void:
	(get_tree().get_first_node_in_group("ping_board") as PingBoard).ping(_hero().global_position + Vector3(20, 0, 0))


## Real keys: walks a square, jumps and takes off.
func _job_walk() -> void:
	await _until(_in_run, 60.0)
	for key: String in ["move_forward", "move_left", "move_back", "move_right", "jump_ascend"]:
		Input.action_press(key)
		await _wait(1.0)
		Input.action_release(key)


## Goes where the beasts are and hits them through the same path as a weapon.
func _job_fight() -> void:
	await _until(_in_run, 60.0)
	var end: int = Time.get_ticks_msec() + int(float(NetManager.option("--fight", "20")) * 1000.0)
	while Time.get_ticks_msec() < end:
		_strike(200.0)
		_keep_alive()
		await _wait(0.25)


## Late game load: all over the island, shooting, with the keys held.
func _job_roam() -> void:
	await _until(_in_run, 60.0)
	var end: int = Time.get_ticks_msec() + int(float(NetManager.option("--fight", "60")) * 1000.0)
	var spots: Array[Vector3] = _world().get_poi_positions()
	Input.action_press("fire_repulsor")
	while Time.get_ticks_msec() < end and _hero() != null:
		_hero().recall_to(spots.pick_random() + Vector3(0, 3, 12))
		for i: int in 24:
			_strike(20.0)
			_keep_alive()
			await _wait(0.25)
	Input.action_release("fire_repulsor")


func _keep_alive() -> void:
	if _hero() != null and _hero().get_hp() < 120.0 and not _hero().is_eliminated():
		_hero().repair_full()


func _strike(damage: float) -> void:
	var hero: PetrelHero = _hero()
	if hero == null:
		return
	var foe: Node3D = Fx.nearest(get_tree(), &"enemies", hero.global_position, 60.0)
	if foe != null:
		PhysicsImpactBus.impact(foe, hero.get_peer_id(), damage, "bot", Vector3.ZERO, foe.global_position)


## All eight, the way a crew would: stand at the lair, press F, bring it down.
func _job_bosses() -> void:
	await _until(_in_run, 60.0)
	for kit: BossKitResource in Roster.boss_kits():
		var id: StringName = kit.boss_id
		if _director().is_boss_beaten(id) or id == RunRules.FINAL_BOSS:
			continue
		await _slay(id)
	await _slay(RunRules.FINAL_BOSS)


func _slay(id: StringName) -> void:
	var before: int = _director().rules.beaten.size()
	_hero().recall_to(_director().get_lair_position(id) + Vector3(0, 2, 12))
	await _wait(0.8)
	_director().request_challenge_lair(id)
	if not await _until(func() -> bool: return _director().get_boss_by_id(id) != null, 15.0):
		_say("BOSS %s never woke" % id)
		return
	var began: int = Time.get_ticks_msec()
	while _director() != null and _director().rules.beaten.size() == before and Time.get_ticks_msec() - began < 90000:
		var boss: BossBase = _director().get_boss_by_id(id)
		if boss != null and _hero() != null:
			_hero().recall_to(boss.global_position + Vector3(0, 6, 16))
			PhysicsImpactBus.impact(boss, _hero().get_peer_id(), 900.0, "bot", Vector3.ZERO, boss.global_position + Vector3(0, 3, 0))
			_keep_alive()
		await _wait(0.2)
	_say("BOSS %s down=%s after %.0f s" % [id, _director() != null and _director().rules.beaten.size() > before, (Time.get_ticks_msec() - began) / 1000.0])
	await _wait(1.0)


## Waits for the end of the run to be shown.
func _job_summary() -> void:
	_say("summary: %s" % await _until(func() -> bool: return int(get_tree().current_scene.get("current_phase")) >= GameTypes.GamePhase.POST_RUN_SUMMARY, 40.0))


## Tears the beacon down, then waits for the end with everyone dead.
func _job_fall() -> void:
	await _wait(8.0)
	var core: Node3D = get_tree().get_first_node_in_group("compound_core") as Node3D
	for i: int in 60:
		PhysicsImpactBus.impact(core, 0, 2000.0, "bot", Vector3.ZERO, core.global_position)
		await _wait(0.1)
		if int(get_tree().current_scene.get("current_phase")) == GameTypes.GamePhase.DESPERATE_LAST_STAND:
			break
	_say("village fell: %s" % (int(get_tree().current_scene.get("current_phase")) == GameTypes.GamePhase.DESPERATE_LAST_STAND))


## Pictures for a person to look at (run it with a window): the map, the menu and the saved-run question.
func _job_pictures() -> void:
	await _until(_in_run, 60.0)
	await _wait(6.0)
	var hud: Node = get_tree().get_first_node_in_group("hud_root") if get_tree().has_group("hud_root") else get_tree().current_scene.find_child("Hud*", true, false).get_child(0)
	for i: int in 2:
		if not hud.get_map_overlay().is_open():
			hud.get_map_overlay().toggle()
		await _wait(1.5)
		await _picture("map_%d" % i)
		await _wait(2.5)
	hud.get_map_overlay().toggle()
	hud._show_menu(true)
	await _wait(0.5)
	await _picture("menu")
	hud._show_menu(false)
	hud._on_save_found(true, "1 h 20 min played, 3 of 8 bosses beaten, 4 heroes")
	await _wait(0.5)
	await _picture("saved")


func _picture(what: String) -> void:
	await RenderingServer.frame_post_draw
	get_viewport().get_texture().get_image().save_png("%s/%s.png" % [NetManager.option("--out", "user:/"), what])


func _plane() -> DwarfPlane:
	return get_tree().get_first_node_in_group("planes") as DwarfPlane


## Watches the plane for a while: how high it got and the worst step between two ticks beyond what its speed explains.
func _watch_plane(seconds: float) -> void:
	var end: int = Time.get_ticks_msec() + int(seconds * 1000.0)
	var was: Vector3 = _plane().global_position
	var top: float = 0.0
	var jolt: float = 0.0
	var lost: int = 0
	while Time.get_ticks_msec() < end:
		await get_tree().physics_frame
		var plane: DwarfPlane = _plane()
		jolt = maxf(jolt, was.distance_to(plane.global_position) - plane.get_speed() / 60.0)
		was = plane.global_position
		top = maxf(top, was.y)
		if _hero().get_ride() != plane:
			lost += 1
	_say("PLANE mode=%d top=%.0f jolt=%.2f lost=%d crew=%d pilot=%d aboard=%s" % [_plane().get_mode(), top, jolt, lost, _plane().get_crew().size(), _plane().get_pilot(), _hero().get_ride() != null])


func _job_board() -> void:
	await _until(_in_run, 60.0)
	# Raiders are not what this is about.
	_hero().set("_invulnerable_until_ms", Time.get_ticks_msec() + 120000)
	_hero().recall_to(_plane().to_global(Vector3(0, 0.3, -6.6)))
	_say("aboard: %s" % await _until(func() -> bool: return _hero().get_ride() != null, 5.0))
	Input.action_press("move_forward")
	await _wait(0.4)
	Input.action_release("move_forward")
	await _until(func() -> bool: return _plane().get_crew().size() >= 2, 30.0)


## Takes off with real keys, lets go of the yoke in the air and stays aboard.
func _job_pilot() -> void:
	await _job_board()
	_plane().ask_seat.rpc_id(1, true)
	_say("at the yoke: %s" % await _until(func() -> bool: return _hero().is_piloting(), 5.0))
	Input.action_press("move_forward")
	Input.action_press("jump_ascend")
	await _watch_plane(9.0)
	Input.action_release("move_forward")
	Input.action_release("jump_ascend")
	_plane().ask_seat.rpc_id(1, false)
	await _watch_plane(12.0)


func _job_ride() -> void:
	await _job_board()
	await _until(func() -> bool: return _plane().is_airborne(), 30.0)
	await _watch_plane(12.0)


## Joins late and only looks.
## Tempest away from the host: throw and haul, then the Odinforce. The server must start it, time it and end it.
func _job_odin() -> void:
	await _until(func() -> bool: return _in_run() and _friend() != null, 60.0)
	# The server lists a friend some seconds before that friend has loaded the island and can see anything.
	await _wait(11.0)
	var combat: TempestCombat = _hero().get_combat() as TempestCombat
	combat.throw_hammer()
	var flew: bool = not combat.has_hammer()
	await _wait(0.3)
	combat.recall_hammer(true)
	_say("HAMMER out=%s home=%s" % [flew, await _until(combat.has_hammer, 4.0)])
	_hero().apply_super_charge()
	combat.start_beam()
	_say("ODIN on=%s mult=%.2f" % [await _until(combat.is_odinforce, 4.0), combat.damage_dealt_mult()])
	_say("ODIN over=%s" % await _until(func() -> bool: return not combat.is_odinforce(), 40.0))


## What a friend's Odinforce looks like from here.
func _job_odin_watch() -> void:
	await _until(func() -> bool: return _in_run() and _friend() != null, 60.0)
	var id: int = _friend().get_instance_id()
	var away: Callable = func() -> bool:
		var hero: TempestHero = instance_from_id(id) as TempestHero
		return hero != null and not (hero.get_combat() as TempestCombat).has_hammer()
	var raging: Callable = func() -> bool:
		var hero: TempestHero = instance_from_id(id) as TempestHero
		return hero != null and (hero.get_combat() as TempestCombat).is_odinforce()
	var helmet: Callable = func() -> bool:
		var hero: TempestHero = instance_from_id(id) as TempestHero
		return hero != null and (hero.get_animator() as TempestAnimator).get_regalia().is_helmet_shown()
	_say("WATCH hammer=%s" % await _until(away, 20.0))
	_say("WATCH on=%s helmet=%s" % [await _until(raging, 12.0), helmet.call()])
	# It has to end while he is still here: leaving would end it too.
	var over: bool = await _until(func() -> bool: return not bool(raging.call()), 40.0)
	_say("WATCH over=%s helmet=%s" % [over and is_instance_id_valid(id), helmet.call()])


## Comes in while it lasts.
func _job_odin_late() -> void:
	var seen: Callable = func() -> bool:
		for node: Node in get_tree().get_nodes_in_group("heroes"):
			if node is TempestHero and ((node as TempestHero).get_combat() as TempestCombat).is_odinforce():
				return true
		return false
	_say("LATE sees=%s" % await _until(seen, 6.0))


## Skein travels on real keys: skips, a glide, a zip kick on a foe the host put there, and one lie the host must not believe.
func _job_skein() -> void:
	await _until(func() -> bool: return _in_run() and _friend() != null, 60.0)
	await _wait(9.0)
	var skein: SkeinHero = _hero() as SkeinHero
	if skein == null:
		_say("SKEIN missing")
		return
	var modes: Dictionary = {}
	var top: float = 0.0
	var start: Vector3 = skein.global_position
	skein.repair_full()
	Input.action_press("move_forward")
	Input.action_press("fire_repulsor")
	var end: int = Time.get_ticks_msec() + 7000
	while Time.get_ticks_msec() < end:
		await get_tree().physics_frame
		modes[skein.get_mode()] = true
		top = maxf(top, skein.velocity.length())
	_all_up()
	skein.recall_to(skein.global_position + Vector3.UP * 45.0)
	skein.velocity = skein.get_camera_rig().get_yaw_basis() * Vector3(0, 0, -25)
	await _wait(0.3)
	Input.action_press("fire_missiles")
	end = Time.get_ticks_msec() + 2500
	while Time.get_ticks_msec() < end:
		await get_tree().physics_frame
		modes[skein.get_mode()] = true
	_all_up()
	# The fight is where she landed: the run may have ended over water or behind a hill.
	skein.recall_to(start + Vector3.UP)
	_say("SKEIN modes=%s top=%.0f" % [_mode_names(modes), top])
	var foe: Array = [null]
	# The host clears the old ones away first.
	await _wait(2.0)
	await _until(func() -> bool:
		foe[0] = Fx.nearest(get_tree(), &"enemies", skein.global_position, 400.0)
		return foe[0] != null
	, 15.0)
	if foe[0] == null:
		_say("SKEIN no foe")
		return
	# Nobody is believed who hits from across the island.
	skein.recall_to((foe[0] as Node3D).global_position + Vector3(0, 90, 0))
	await _wait(0.6)
	if not is_instance_valid(foe[0]):
		_say("SKEIN the foe is gone")
		return
	(skein.get_combat() as SkeinCombat).claim(foe[0], "zip_kick", Vector3(0, 0, 60))
	await _wait(0.5)
	var blows: Array[int] = [0]
	for go: int in 3:
		if not is_instance_valid(foe[0]):
			break
		var at: Vector3 = Fx.center(foe[0])
		skein.recall_to(at + Vector3(0, 5, 20))
		await _wait(0.35)
		if not is_instance_valid(foe[0]):
			break
		var to: Vector3 = Fx.center(foe[0]) - skein.get_camera_rig().get_camera().global_position
		skein.get_camera_rig().set_yaw(atan2(-to.x, -to.z))
		skein.get_camera_rig().set("_pitch", atan2(to.y, Vector2(to.x, to.z).length()))
		await _wait(0.12)
		Input.action_press("fire_repulsor")
		if await _until(func() -> bool: return skein.get_mode() == SkeinMotor.State.ZIP, 0.5):
			await _until(func() -> bool: return skein.get_mode() != SkeinMotor.State.ZIP, 2.0)
			blows[0] += 1
			_say("SKEIN kick from %s foe %s, %.1f m apart, hit at %.0f m/s" % [(at + Vector3(0, 5, 20)).round(), Fx.center(foe[0]).round(), Fx.center(foe[0]).distance_to(skein.global_position), skein.get_motor().hit_velocity.length()])
		else:
			_say("SKEIN no zip: %s, lock %s, %.0f m from the foe" % [SkeinMotor.State.keys()[skein.get_mode()], skein.get_motor().probe.lock, Fx.center(foe[0]).distance_to(skein.global_position) if is_instance_valid(foe[0]) else -1.0])
		_all_up()
	_say("SKEIN kicks=%d" % blows[0])


func _all_up() -> void:
	for key: String in ["move_forward", "fire_repulsor", "fire_missiles"]:
		Input.action_release(key)


func _mode_names(modes: Dictionary) -> String:
	var names: Array = modes.keys().map(func(m: int) -> String: return SkeinMotor.State.keys()[m])
	names.sort()
	return ",".join(names)


## The same Skein as her host sees her; he also provides the foe.
func _job_skein_watch() -> void:
	await _until(func() -> bool: return _in_run() and _friend() != null, 60.0)
	await _until(func() -> bool: return _friend() is SkeinHero, 10.0)
	var skein: SkeinHero = _friend() as SkeinHero
	if skein == null:
		_say("WATCH no Skein")
		return
	var modes: Dictionary = {}
	var lined: int = 0
	var on_line: int = 0
	var seen: float = 0.0
	var step: float = 0.0
	var last: Vector3 = skein.global_position
	var foe: EnemyBase = null
	var down_ms: int = 0
	var blows: Array[int] = []
	var said: PackedStringArray = PackedStringArray()
	var her_id: int = skein.get_peer_id()
	# A lambda keeps the value a variable has now, so the foe to come goes in a box.
	var box: Array = [null]
	GameEvents.hero_damage_dealt.connect(func(peer: int, _amount: float, tag: String) -> void:
		if peer == her_id and tag == "zip_kick" and is_instance_valid(skein) and is_instance_valid(box[0]):
			blows.append(int(skein.global_position.distance_to((box[0] as Node3D).global_position))))
	var end: int = Time.get_ticks_msec() + 42000
	while Time.get_ticks_msec() < end and is_instance_valid(skein) and blows.size() < 3:
		await get_tree().physics_frame
		if not is_instance_valid(skein):
			break
		var mode: int = skein.get_mode()
		var why: String = (skein.get_combat() as SkeinCombat).refused
		if not why.is_empty() and not said.has(why):
			said.append(why)
		modes[mode] = true
		seen = maxf(seen, skein.get_seen_speed())
		if mode == SkeinMotor.State.SKIP or mode == SkeinMotor.State.SWING:
			on_line += 1
			lined += int(skein.is_on_line())
			step = maxf(step, skein.global_position.distance_to(last))
		last = skein.global_position
		if down_ms == 0 and modes.has(SkeinMotor.State.GLIDE) and mode != SkeinMotor.State.GLIDE:
			down_ms = Time.get_ticks_msec()
		if foe == null and down_ms > 0 and Time.get_ticks_msec() > down_ms + 1000:
			_director().clear_enemies()
			foe = _director().spawn_enemy(skein.global_position + Vector3(0, 1, -12), 0, 0)
			box[0] = foe
			foe.set_max_hp(50000.0)
			foe.set_modifiers(0.0, 0.0, 0.0)
	_say("WATCH refusals: %s" % "; ".join(said))
	_say("WATCH blows at=%s" % ",".join(blows.map(func(d: int) -> String: return str(d))))
	_say("WATCH modes=%s line=%d%% seen=%.0f step=%.2f" % [_mode_names(modes), 100 * lined / maxi(1, on_line), seen, step])


func _job_look() -> void:
	await _until(_in_run, 60.0)
	await _wait(2.0)
	await _watch_plane(2.0)


func _friend() -> PetrelHero:
	for node: Node in get_tree().get_nodes_in_group("heroes"):
		if node != _hero():
			return node as PetrelHero
	return null


## Lies down next to the boot, gets kicked, then falls into the arms of a friend in the air.
func _job_ball() -> void:
	await _until(func() -> bool: return _in_run() and _friend() != null, 60.0)
	await _wait(3.0)
	_hero().recall_to(Vector3(20, 1, 0))
	await _wait(0.5)
	_hero().set("_hit_immunity_until_ms", 0)
	_hero().tumble(Vector3(0, 9, 24))
	var from: Vector3 = Vector3.ZERO
	await _until(func() -> bool: return _hero().is_kickable(), 5.0)
	from = _hero().global_position
	var told: bool = await _until(func() -> bool: return _hero().global_position.distance_to(from) > 8.0, 8.0)
	_say("PUNTED %s" % told)
	await _until(func() -> bool: return _hero().get_movement_state() != GameTypes.MovementState.RAGDOLL, 9.0)
	await _until(func() -> bool: return _friend().is_flying() and _friend().global_position.y > 12.0, 12.0)
	_hero().recall_to(_friend().global_position + Vector3(-13, 0, 0))
	_hero().set("_hit_immunity_until_ms", 0)
	_hero().tumble(Vector3(24, 9, 0))
	_say("CAUGHT %s" % await _until(func() -> bool: return _hero().get_movement_state() != GameTypes.MovementState.RAGDOLL and _hero().global_position.y > 6.0, 3.0))
	await _wait(1.0)
	CookedLedger.note(_hero().get_peer_id(), "airtime", 15.0)
	await _wait(0.5)


func _job_boot() -> void:
	await _until(func() -> bool: return _in_run() and _friend() != null, 60.0)
	_hero().set("_invulnerable_until_ms", Time.get_ticks_msec() + 120000)
	await _until(func() -> bool: return _friend().is_kickable(), 30.0)
	_hero().recall_to(_friend().global_position + Vector3(1.5, 0.3, 0))
	await _wait(0.3)
	_say("HINT " + _hero().get_interact_hint())
	_hero().interact()
	await _wait(3.0)
	_hero().recall_to(Vector3(20, 16, 0))
	_hero().set_state(GameTypes.MovementState.HOVER)
	for i: int in 60:
		if not _hero().is_flying():
			_hero().set_state(GameTypes.MovementState.HOVER)
		await _wait(0.2)


func _job_tally() -> void:
	await _until(_in_run, 60.0)
	await _wait(1.0)
	_say("TALLY %s" % JSON.stringify(CookedLedger.tally(_hero().get_peer_id())))


## Two titans, watching every scene to its end, while Halyard's people keep the hero alive only as much as the game does.
func _job_scenes() -> void:
	await _until(_in_run, 60.0)
	if NetManager.option("--lead", "no") == "yes":
		await _until(func() -> bool: return _friend() != null, 60.0)
		await _wait(4.0)
		for id: StringName in [&"HIVE_LORD", &"RIFT_ARCHON"]:
			await _slay(id)
			await _wait(12.0)
	else:
		await _wait(75.0)


var _in_scene: bool = false
var _scene_ms: int = 0
var _scene_hp: float = 0.0
var _listening: bool = false


func _process(_delta: float) -> void:
	if not _listening and CookedLedger.me() != null:
		_listening = true
		CookedLedger.me().cards_ready.connect(func(cards: Array) -> void:
			_say("CARDS %d %s" % [cards.size(), "|".join(cards.map(func(c: Dictionary) -> String: return str(c["title"])))]))
	if _hero() == null or CutsceneDirector.is_playing() == _in_scene:
		return
	_in_scene = not _in_scene
	if _in_scene:
		_scene_ms = Time.get_ticks_msec()
		_scene_hp = _hero().get_hp()
	else:
		_say("SCENE s=%.1f lost=%.0f" % [(Time.get_ticks_msec() - _scene_ms) / 1000.0, maxf(0.0, _scene_hp - _hero().get_hp())])
