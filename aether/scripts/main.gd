class_name Main
extends Node3D

## Boots the lobby and moves the game through its phases.

const WIPE_GRACE_S: float = 3.0
const UPLINK_GRACE_S: float = 30.0

static var skip_direct_sandbox_once: bool = false

var current_phase: int = -1
var _run_started: bool = false
var _wipe_clock: float = 0.0
var _poll: float = 0.0

@onready var _net: NetManager = $NetManager
@onready var _world: WorldGenerator = $WorldRoot/WorldGenerator
@onready var _compound: LobbyController = $WorldRoot/StarterCompound
@onready var _director: RunDirector = $Systems/RunDirector
@onready var _companions: Node3D = $Entities/CompanionRoot
@onready var _hud_layer: CanvasLayer = $HudLayer


func _enter_tree() -> void:
	# Off by default, on for the bodies that Fx.smooth names.
	physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_OFF


func _ready() -> void:
	GameEvents.world_seed_ready.connect(_on_world_seed_ready)
	GameEvents.desperate_last_stand_triggered.connect(_on_last_stand)
	GameEvents.victory_cutscene_started.connect(func(_at: Vector3, _states: Array) -> void: _set_phase(GameTypes.GamePhase.VICTORY_CUTSCENE))
	GameEvents.run_completed.connect(_on_run_completed)
	if not NetManager.is_dedicated():
		_hud_layer.add_child((load("res://scenes/ui/hud_root.tscn") as PackedScene).instantiate())
	var dismember: DismemberPool = DismemberPool.new()
	dismember.name = "DismemberPool"
	$Systems.add_child(dismember)
	var collapse_fx: CollapseFx = CollapseFx.new()
	collapse_fx.name = "CollapseFx"
	$Systems.add_child(collapse_fx)
	$Systems.add_child(MotionFx.new())
	var cooked: CookedLedger = CookedLedger.new()
	cooked.name = "Cooked"
	$Systems.add_child(cooked)
	cooked.word_shouted.connect(func(word: String, at: Vector3, size: float) -> void: ComicWords.pop(word, at, Color(1.0, 0.86, 0.25), size))
	var pings: PingBoard = PingBoard.new()
	pings.name = "PingBoard"
	add_child(pings)
	_compound.close_blast_doors()
	var companion: HalyardWingman = (load(Identity.COMPANION_SCENE) as PackedScene).instantiate() as HalyardWingman
	companion.setup(1)
	companion.position = Vector3(3, 3, 8)
	_companions.add_child(companion)
	_set_phase(GameTypes.GamePhase.LOBBY_DANGER_ROOM)
	_net.ensure_solo_host()
	var user_args: PackedStringArray = OS.get_cmdline_user_args()
	var enter_direct_sandbox: bool = user_args.has("--sandbox") and not skip_direct_sandbox_once
	skip_direct_sandbox_once = false
	if enter_direct_sandbox:
		enter_sandbox()
	elif user_args.has("--test-world"):
		add_child(TestWorld.new())
	if user_args.has("--quick-test"):
		_net.set_quick_test(true)


static func return_to_home(tree: SceneTree) -> void:
	if tree == null:
		return
	skip_direct_sandbox_once = true
	TitleScreen.reset_for_home()
	if DisplayServer.get_name() != "headless":
		Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	tree.paused = false
	tree.reload_current_scene()


func _exit_tree() -> void:
	CreatureAnims.release()
	HeroMotion.release()
	PetrelPoses.release()
	TempestPoses.release()
	PetrelAnimator.release()
	PetrelMissile.release()
	SurfaceKit.release()
	ArtStyle.release()
	Warmup.release()
	Identity.release()
	DismemberPool.clear_mesh_cache()


func enter_sandbox() -> void:
	if get_tree().get_first_node_in_group("sandbox_mode") != null:
		return
	_run_started = true
	var script: Script = load("res://scripts/dev/sandbox_mode.gd") as Script
	if script != null:
		add_child(script.new() as Node)


func set_sandbox_active() -> void:
	_run_started = true
	_set_phase(GameTypes.GamePhase.ACTIVE_RUN)


func _set_phase(phase: int) -> void:
	if phase != current_phase:
		current_phase = phase
		GameEvents.game_phase_changed.emit(phase)


func _on_world_seed_ready(world_seed: int, mutators: Array[int]) -> void:
	if _run_started:
		return
	_run_started = true
	var loader: Node = _show_loading_screen("GENERATING ISLAND...")
	if loader != null and DisplayServer.get_name() != "headless":
		await get_tree().process_frame
	if not NetManager.is_dedicated():
		add_child(Warmup.new())
	if loader != null and loader.has_method("set_progress"):
		loader.call("set_progress", 0.35, "SHAPING TERRAIN & BIOMES...")
	_world.generate(world_seed, mutators)
	if loader != null and loader.has_method("set_progress"):
		loader.call("set_progress", 0.78, "AWAKENING TITANS & OUTPOSTS...")
	_director.apply_mutators(mutators)
	_director.start_run()
	_compound.open_blast_doors()
	_set_phase(GameTypes.GamePhase.ACTIVE_RUN)
	for node: Node in get_tree().get_nodes_in_group("heroes"):
		if node.has_method("settle_on_ground"):
			node.call("settle_on_ground", 3, false)
	if loader != null and loader.has_method("finish_loading"):
		loader.call("finish_loading")


func _show_loading_screen(status_text: String) -> Node:
	if NetManager.is_dedicated() or DisplayServer.get_name() == "headless":
		return null
	var path: String = "res://scripts/ui/loading_screen.gd"
	if not ResourceLoader.exists(path):
		return null
	var script: Script = load(path) as Script
	if script == null:
		return null
	var loader: Node = script.new() as Node
	if loader != null:
		loader.name = "LoadingScreen"
		add_child(loader)
		if loader.has_method("set_progress"):
			loader.call("set_progress", 0.1, status_text)
	return loader


func _on_last_stand() -> void:
	if current_phase == GameTypes.GamePhase.ACTIVE_RUN:
		_set_phase(GameTypes.GamePhase.DESPERATE_LAST_STAND)


func _on_run_completed(victory: bool, _summary: Dictionary) -> void:
	_set_phase(GameTypes.GamePhase.POST_RUN_SUMMARY if victory else GameTypes.GamePhase.SQUAD_WIPE)


func _process(delta: float) -> void:
	if current_phase != GameTypes.GamePhase.ACTIVE_RUN and current_phase != GameTypes.GamePhase.DESPERATE_LAST_STAND:
		return
	_poll += delta
	if _poll < 0.25 or not NetProtocol.is_server_authority():
		return
	_wipe_clock = _wipe_clock + _poll if _everyone_out() and not CutsceneDirector.is_holding() else 0.0
	_poll = 0.0
	if _wipe_clock > (UPLINK_GRACE_S if _halyard_up() else WIPE_GRACE_S):
		_wipe_clock = 0.0
		NetProtocol.end_run.rpc("squad_wipe")


func _everyone_out() -> bool:
	var heroes: Array[Node] = get_tree().get_nodes_in_group("heroes")
	return not heroes.is_empty() and heroes.all(func(hero: Node) -> bool: return bool(hero.call("is_eliminated")))


## A lone eliminated player gets half a minute at the command terminal with Halyard still flying.
func _halyard_up() -> bool:
	var companion: HalyardWingman = get_tree().get_first_node_in_group("jarvis_wingman") as HalyardWingman
	return current_phase == GameTypes.GamePhase.DESPERATE_LAST_STAND and companion != null and companion.is_active()
