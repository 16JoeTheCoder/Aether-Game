extends Node

## Pictures of every shot of the cutscenes, two per shot, in one numbered sheet per scene.
## godot --path aether --resolution 960x540 res://tools/cutscene_reel.tscn -- --out=<dir> [--out <dir>] [--scene=boss_entrance,victory] [--boss=HIVE_LORD] [--hour=12]

var _out: String = "user://cutscenes"
var _only: String = ""
var _boss: StringName = &"HIVE_LORD"
var _hour: float = 12.0


func _ready() -> void:
	var args: PackedStringArray = OS.get_cmdline_user_args() + OS.get_cmdline_args()
	var i: int = 0
	while i < args.size():
		var arg: String = args[i]
		if arg.begins_with("--out="):
			_out = arg.trim_prefix("--out=")
		elif arg == "--out" and i + 1 < args.size() and not args[i + 1].begins_with("--"):
			_out = args[i + 1]
			i += 1
		elif arg.begins_with("--scene="):
			_only = arg.trim_prefix("--scene=")
		elif arg.begins_with("--boss="):
			_boss = StringName(arg.trim_prefix("--boss="))
		elif arg.begins_with("--hour="):
			_hour = float(arg.trim_prefix("--hour="))
		i += 1
	if _out.strip_edges().is_empty():
		_out = "user://cutscenes"
	_out = ProjectSettings.globalize_path(_out)
	RunSave.stem = "user://reel_run_save"
	DirAccess.make_dir_recursive_absolute(_out)
	_run.call_deferred()


func _run() -> void:
	var main: Node = (load("res://scenes/main.tscn") as PackedScene).instantiate()
	add_child(main)
	await get_tree().create_timer(0.8).timeout
	var director: RunDirector = get_tree().get_first_node_in_group("run_director") as RunDirector
	var world: WorldGenerator = get_tree().get_first_node_in_group("world_generator") as WorldGenerator
	var scenes: CutsceneDirector = get_tree().get_first_node_in_group("cutscenes") as CutsceneDirector
	var sky: EnvironmentController = get_tree().get_first_node_in_group("environment_controller") as EnvironmentController
	director.set_sandbox(true)
	GameEvents.world_seed_ready.emit(1337, [] as Array[int])
	if sky != null:
		sky.hold_hour(_hour)
	await get_tree().create_timer(2.0).timeout
	for id: String in CutsceneDirector.data()["scenes"]:
		if not _only.is_empty() and not _only.split(",").has(id):
			continue
		var boss_id: StringName = RunRules.FINAL_BOSS if id in ["victory", "boss_death_final"] else _boss
		var facts: Dictionary = {"boss": boss_id, "at": director.get_lair_position(boss_id), "name": Roster.boss_kits()[Roster.boss_index(boss_id)].display_name, "card": CutsceneDirector.card_of(boss_id), "island": "Island 4KD2", "about": world.get_plan().describe()}
		director.rules.beaten.append(boss_id)
		world.raise_trophies(director.rules.beaten)
		if id.begins_with("boss_"):
			var boss: BossBase = director.summon_boss(boss_id, facts["at"])
			facts["name"] = boss.get_display_name()
			if id.begins_with("boss_death"):
				boss.begin_fight_now()
				await get_tree().create_timer(0.3).timeout
				boss._rpc_collapse(Vector3.BACK)
		if id == "victory":
			scenes._on_victory(facts["at"], [])
		else:
			scenes.play(id, facts)
		var shots: Array = CutsceneDirector.data()["scenes"][id]["shots"]
		var frames: Array[Image] = []
		var began: int = Time.get_ticks_msec()
		var into: float = 0.0
		for shot: Dictionary in shots:
			for part: float in [0.3, 0.85]:
				var due: float = into + float(shot["s"]) * part
				while (Time.get_ticks_msec() - began) * 0.001 < due:
					await get_tree().process_frame
				await RenderingServer.frame_post_draw
				var picture: Image = get_viewport().get_texture().get_image()
				picture.resize(640, 360)
				frames.append(picture)
			into += float(shot["s"])
		while CutsceneDirector.is_playing():
			await get_tree().process_frame
		var sheet: Image = Image.create(1280, 360 * shots.size(), false, frames[0].get_format())
		for i: int in frames.size():
			sheet.blit_rect(frames[i], Rect2i(0, 0, 640, 360), Vector2i(640 * (i % 2), 360 * (i / 2)))
		sheet.save_png("%s/%s_%s.png" % [_out, id, boss_id])
		print("REEL ", id)
	CutsceneDirector.auto_skip = false
	main.queue_free()
	await get_tree().process_frame
	await get_tree().process_frame
	get_tree().quit()
