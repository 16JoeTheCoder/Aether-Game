class_name StructureController
extends Node3D

## One placed building instance. All state scenes (under_construction / intact / damaged / destroyed) are
## instantiated once at setup; state changes toggle visibility, process_mode and deferred collider disabled flags.
## Host decides (apply_damage / set_construction / repair); rpc_set_state relays (state_index, time, seed, kind) once.
##
## Catalog contract (role keys):
##   structures.<asset_id>.meta                  -> res://.../<asset_id>.json
##   structures.<asset_id>.<state>               -> res://.../<asset_id>_<state>.tscn
## Collapse placements (optional): res://data/structure_collapse.json -> assets.<asset_id>

const STATES: Array[String] = ["under_construction", "intact", "damaged", "destroyed"]
const STATE_INDEX: Dictionary = {
	"under_construction": 0,
	"intact": 1,
	"damaged": 2,
	"destroyed": 3,
}
const COLLAPSE_PATH: String = "res://data/structure_collapse.json"
const COLLISION_LAYER_BUILT: int = 2
const SWAP_DELAY_S: Dictionary = {
	"to_under_construction": 0.0,
	"to_intact_build": 0.45,
	"to_intact_repair": 0.12,
	"to_damaged": 0.05,
	"to_destroyed": 0.16,
}
const DEFAULT_DAMAGED_RATIO: float = 0.6
const DEFAULT_HEAL_RATIO: float = 0.95

static var _collapse_cache: Dictionary = {}
static var _collapse_cache_loaded: bool = false

var asset_id: String = ""
var max_hp: float = 1000.0
var hp: float = 1000.0
var damaged_ratio: float = DEFAULT_DAMAGED_RATIO
var heal_ratio: float = DEFAULT_HEAL_RATIO
var current_state: String = "intact"
var instance_seed: int = 0

var _state_roots: Dictionary = {}      # String -> Node3D
var _state_shapes: Dictionary = {}     # String -> Array[CollisionShape3D]
var _collapse: Dictionary = {}         # collapse-story entry (may be empty)
var _transition_left: float = 0.0
var _pending_state: String = ""
var _pending_kind: String = ""
var _transition_seed: int = 0
var _swapped: bool = true
var _collapse_fx: CollapseFx


static func preload_collapse_data() -> void:
	if _collapse_cache_loaded:
		return
	_collapse_cache_loaded = true
	if not FileAccess.file_exists(COLLAPSE_PATH):
		return
	var parsed: Variant = JSON.parse_string(FileAccess.get_file_as_string(COLLAPSE_PATH))
	if parsed is Dictionary:
		var all_assets: Variant = (parsed as Dictionary).get("assets", {})
		if all_assets is Dictionary:
			_collapse_cache = all_assets as Dictionary


## Call before add_child(): asset_id is the catalog id (e.g. "house_cottage_small"),
## initial_state is "under_construction" for a build site or "intact" for a ready building.
func setup(p_asset_id: String, initial_state: String = "intact", p_max_hp: float = 1000.0, p_seed: int = 0) -> void:
	asset_id = p_asset_id
	max_hp = p_max_hp
	hp = p_max_hp
	instance_seed = p_seed if p_seed != 0 else int(Time.get_ticks_msec() ^ hash(p_asset_id))
	if STATES.has(initial_state):
		current_state = initial_state


func _ready() -> void:
	add_to_group("damageable")
	add_to_group("built_structure")
	add_to_group("late_sync")
	set_process(false)
	_load_collapse_story()
	_load_states()
	_collapse_fx = CollapseFx.new()
	_collapse_fx.name = "CollapseFx"
	add_child(_collapse_fx)
	_apply_state(current_state, true)


func _load_states() -> void:
	for st: String in STATES:
		var role: String = "structures.%s.%s" % [asset_id, st]
		var scene: PackedScene = AssetResolver.load_scene(role)
		if scene == null:
			continue
		var root: Node3D = scene.instantiate() as Node3D
		if root == null:
			continue
		root.name = "State_" + st
		add_child(root)
		_state_roots[st] = root
		for body_node: Node in root.find_children("*", "StaticBody3D", true, false):
			var body: StaticBody3D = body_node as StaticBody3D
			if body != null:
				body.collision_layer = COLLISION_LAYER_BUILT
				body.collision_mask = 0
		var shapes: Array[CollisionShape3D] = []
		for found: Node in root.find_children("*", "CollisionShape3D", true, false):
			var shape: CollisionShape3D = found as CollisionShape3D
			if shape != null:
				shapes.append(shape)
		_state_shapes[st] = shapes
		# LOD0 hides exactly when LOD1 begins (pair scenes only set LOD1.visibility_range_begin).
		var lod0: GeometryInstance3D = root.find_child("LOD0", true, false) as GeometryInstance3D
		var lod1: GeometryInstance3D = root.find_child("LOD1", true, false) as GeometryInstance3D
		if lod0 != null and lod1 != null and lod1.visibility_range_begin > 0.0:
			lod0.visibility_range_end = lod1.visibility_range_begin
			lod0.visibility_range_end_margin = 0.0
		root.visible = false
		root.process_mode = Node.PROCESS_MODE_DISABLED


func _load_collapse_story() -> void:
	preload_collapse_data()
	var entry: Variant = _collapse_cache.get(asset_id, {})
	if entry is Dictionary:
		_collapse = entry as Dictionary


## Visibility / process / collider swap. Collider toggles are deferred so physics queries are safe.
func _apply_state(next_state: String, _instant: bool = false) -> void:
	if not _state_roots.has(next_state):
		return
	for st_key: Variant in _state_roots.keys():
		var st: String = str(st_key)
		var root: Node3D = _state_roots[st] as Node3D
		var active: bool = st == next_state
		if root != null:
			root.visible = active
			root.process_mode = Node.PROCESS_MODE_INHERIT if active else Node.PROCESS_MODE_DISABLED
		if _state_shapes.has(st):
			var shapes: Array[CollisionShape3D] = _state_shapes[st] as Array[CollisionShape3D]
			for shape: CollisionShape3D in shapes:
				if shape != null:
					shape.set_deferred("disabled", not active)
	current_state = next_state
	_swapped = true
	set_process(false)


# --- Public accessors & host economy: damage / construction / repair ----------------------------

func get_hp() -> float:
	return hp


func get_state_index() -> int:
	return int(STATE_INDEX.get(current_state, 1))


## Brings a peer that joins late up to date.
func sync_peer(peer_id: int) -> void:
	if current_state != "intact":
		_rpc_join_state.rpc_id(peer_id, get_state_index())


@rpc("authority", "call_remote", "reliable")
func _rpc_join_state(state_index: int) -> void:
	_apply_state(STATES[clampi(state_index, 0, STATES.size() - 1)], true)


func apply_damage(payload: Dictionary) -> void:
	if not NetProtocol.is_server_authority() or current_state == "destroyed" or current_state == "under_construction":
		return
	var amount: float = float(payload.get("amount", 0.0))
	if amount <= 0.0:
		return
	set_hp(maxf(0.0, hp - amount))


func repair(amount: float) -> void:
	if not NetProtocol.is_server_authority() or amount <= 0.0:
		return
	set_hp(minf(max_hp, hp + amount))


## Host-only: asks for a state transition through the thresholds (no-op when state does not change).
func set_hp(value: float) -> void:
	hp = clampf(value, 0.0, max_hp)
	if current_state == "intact" and hp <= max_hp * damaged_ratio:
		_host_transition("damaged" if hp > 0.0 else "destroyed")
	elif current_state == "damaged":
		if hp <= 0.0:
			_host_transition("destroyed")
		elif hp >= max_hp * heal_ratio:
			_host_transition("intact", "repair")


## Host-only: 0.0..1.0 build progress. Swaps to intact at >= 1.0 with the build_complete cue.
func set_construction(progress: float) -> void:
	if not NetProtocol.is_server_authority():
		return
	if current_state == "under_construction" and progress >= 1.0:
		hp = max_hp
		_host_transition("intact", "build")


func _host_transition(target: String, kind: String = "") -> void:
	if not _state_roots.has(target) or target == current_state:
		return
	var k: String = kind if not kind.is_empty() else target
	instance_seed = int(instance_seed + 1) & 0x7fffffff
	var server_time_ms: int = Time.get_ticks_msec()
	var fx_seed: int = hash([asset_id, instance_seed, int(STATE_INDEX[target]), server_time_ms])
	rpc_set_state.rpc(int(STATE_INDEX[target]), server_time_ms, fx_seed, k)


@rpc("authority", "call_local", "reliable")
func rpc_set_state(state_index: int, server_time_ms: int, fx_seed: int, kind: String) -> void:
	var target: String = STATES[clampi(state_index, 0, STATES.size() - 1)]
	begin_transition(target, server_time_ms, fx_seed, kind)


## Called on host (via RPC call_local) and on every client. Starts VFX + audio now, swaps after the masked delay.
func begin_transition(target: String, _server_time_ms: int, fx_seed: int, kind: String) -> void:
	if not _state_roots.has(target) or target == current_state:
		return
	_transition_seed = fx_seed
	_pending_state = target
	_pending_kind = kind
	_swapped = false
	_transition_left = _delay_for(target, kind)
	var origin: Vector3 = global_position + _breach_offset()
	var scale_hint: float = float(_collapse.get("effect_scale", 1.0))
	if _collapse_fx != null:
		_collapse_fx.play_collapse(global_position, origin, _transition_seed, target, kind, scale_hint)
	AudioMixer.play_structure_transition(asset_id, kind if not kind.is_empty() else target, origin, _transition_seed)
	if _transition_left <= 0.0:
		_finish_transition()
	else:
		set_process(true)


func _delay_for(target: String, kind: String) -> float:
	if target == "destroyed":
		return float(SWAP_DELAY_S["to_destroyed"])
	if target == "damaged":
		return float(SWAP_DELAY_S["to_damaged"])
	if target == "intact":
		return float(SWAP_DELAY_S["to_intact_repair"]) if kind == "repair" else float(SWAP_DELAY_S["to_intact_build"])
	return float(SWAP_DELAY_S["to_under_construction"])


func _finish_transition() -> void:
	if _swapped or _pending_state.is_empty():
		return
	_apply_state(_pending_state, false)
	_pending_state = ""


func _process(delta: float) -> void:
	if _swapped:
		set_process(false)
		return
	_transition_left -= delta
	if _transition_left <= 0.0:
		_finish_transition()


func _breach_offset() -> Vector3:
	var breach: Variant = _collapse.get("breach", null)
	if breach is Dictionary:
		var centre: Variant = (breach as Dictionary).get("centre", [])
		if centre is Array and (centre as Array).size() == 3:
			var arr: Array = centre as Array
			return Vector3(float(arr[0]), float(arr[1]), float(arr[2]))
	var roof: Variant = _collapse.get("roof_hole", null)
	if roof is Dictionary:
		var c2: Variant = (roof as Dictionary).get("centre", [])
		if c2 is Array and (c2 as Array).size() == 3:
			var arr2: Array = c2 as Array
			return Vector3(float(arr2[0]), float(arr2[1]), float(arr2[2]))
	return Vector3(0.0, 1.5, 0.0)
