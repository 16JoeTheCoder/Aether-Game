extends Node

## Autoload: AssetResolver (Frozen Phase-0 Asset Bridge) — v2
## Resolves curated pack assets and custom starter GLBs from res://data/asset_catalog.json
## without compile-time preload() races between parallel builders.
## Catalog values may be: String path, Array of String paths (first usable wins), or nested Dictionary.
## Every method is null/fallback-safe: missing art NEVER crashes gameplay.

const CATALOG_PATH: String = "res://data/asset_catalog.json"
const PLACEHOLDER_META_KEY: String = "asset_resolver_placeholder"

var _catalog: Dictionary = {}


func _ready() -> void:
	reload_catalog()


func reload_catalog() -> void:
	_catalog.clear()
	if not FileAccess.file_exists(CATALOG_PATH):
		return
	var text: String = FileAccess.get_file_as_string(CATALOG_PATH)
	var parsed: Variant = JSON.parse_string(text)
	if parsed is Dictionary:
		_catalog = parsed as Dictionary


func _lookup(role_path: String) -> Variant:
	var parts: PackedStringArray = role_path.split(".")
	var cursor: Variant = _catalog
	for p: String in parts:
		if cursor is Dictionary and (cursor as Dictionary).has(p):
			cursor = (cursor as Dictionary)[p]
		else:
			return null
	return cursor


func get_path_for_role(role_path: String, fallback_path: String = "") -> String:
	var cursor: Variant = _lookup(role_path)
	if cursor is String:
		var s: String = (cursor as String).strip_edges()
		return s if not s.is_empty() else fallback_path
	if cursor is Array:
		for item: Variant in (cursor as Array):
			if item is String and not (item as String).strip_edges().is_empty():
				return item as String
	return fallback_path


func get_paths_for_role(role_path: String) -> Array[String]:
	var out: Array[String] = []
	var cursor: Variant = _lookup(role_path)
	if cursor is String:
		if not (cursor as String).strip_edges().is_empty():
			out.append(cursor as String)
	elif cursor is Array:
		for item: Variant in (cursor as Array):
			if item is String and not (item as String).strip_edges().is_empty():
				out.append(item as String)
	return out


func has_role(role_path: String) -> bool:
	return not get_paths_for_role(role_path).is_empty()


## Scenes stay referenced: without this every explosion read its effect from disk again and froze the game for 0.2 s.
var _scenes: Dictionary = {}


func load_scene(role_path: String) -> PackedScene:
	if not _scenes.has(role_path):
		_scenes[role_path] = _find_scene(role_path)
	return _scenes[role_path] as PackedScene


func _find_scene(role_path: String) -> PackedScene:
	for res_path: String in get_paths_for_role(role_path):
		if ResourceLoader.exists(res_path):
			var loaded: Resource = ResourceLoader.load(res_path)
			if loaded is PackedScene:
				return loaded as PackedScene
	return null


func load_texture(role_path: String) -> Texture2D:
	for res_path: String in get_paths_for_role(role_path):
		if ResourceLoader.exists(res_path):
			var loaded: Resource = ResourceLoader.load(res_path)
			if loaded is Texture2D:
				return loaded as Texture2D
	return null


## Loads + instantiates the first usable catalog entry for role_key.
## If the catalog entry is missing/unloadable, calls fallback_fn and returns its Node3D result.
## If fallback_fn is invalid or does not return a Node3D, returns a tagged placeholder box.
func load_scene_or_fallback(role_key: String, fallback_fn: Callable) -> Node3D:
	var scene: PackedScene = load_scene(role_key)
	if scene != null:
		var inst: Node = scene.instantiate()
		if inst is Node3D:
			return inst as Node3D
		inst.queue_free()
	if fallback_fn.is_valid():
		var made: Variant = fallback_fn.call()
		if made is Node3D:
			return made as Node3D
	return instantiate_or_placeholder(role_key)


func instantiate_or_placeholder(role_path: String, placeholder_size: Vector3 = Vector3.ONE, placeholder_color: Color = Color(0.8, 0.25, 0.2)) -> Node3D:
	var scene: PackedScene = load_scene(role_path)
	if scene != null:
		var inst: Node = scene.instantiate()
		if inst is Node3D:
			return inst as Node3D
		inst.queue_free()
	var root := Node3D.new()
	root.name = "Placeholder_" + role_path.replace(".", "_")
	root.set_meta(PLACEHOLDER_META_KEY, true)
	var mi := MeshInstance3D.new()
	mi.name = "PlaceholderMesh"
	var box := BoxMesh.new()
	box.size = placeholder_size
	var mat := StandardMaterial3D.new()
	mat.albedo_color = placeholder_color
	mat.roughness = 0.75
	box.material = mat
	mi.mesh = box
	root.add_child(mi)
	return root


func is_placeholder(node: Node) -> bool:
	return node != null and node.has_meta(PLACEHOLDER_META_KEY)


func load_audio(sfx_key: String) -> AudioStream:
	for res_path: String in get_paths_for_role("audio." + sfx_key):
		if ResourceLoader.exists(res_path):
			var loaded: Resource = ResourceLoader.load(res_path)
			if loaded is AudioStream:
				return loaded as AudioStream
	return null
