class_name GameConfig
extends RefCounted

## Read-only access to res://data/game_config.json by dotted path. Parsed once, never written back.

const PATH: String = "res://data/game_config.json"

static var _data: Dictionary = {}


static func value(path: String, fallback: Variant = null) -> Variant:
	if _data.is_empty():
		var parsed: Variant = JSON.parse_string(FileAccess.get_file_as_string(PATH))
		if parsed is Dictionary:
			_data = parsed as Dictionary
	var cursor: Variant = _data
	for key: String in path.split("."):
		if cursor is Dictionary and (cursor as Dictionary).has(key):
			cursor = (cursor as Dictionary)[key]
		else:
			return fallback
	return cursor


static func num(path: String, fallback: float = 0.0) -> float:
	return float(value(path, fallback))


static func section(path: String) -> Dictionary:
	var found: Variant = value(path, {})
	return found as Dictionary if found is Dictionary else {}


static func list(path: String) -> Array:
	var found: Variant = value(path, [])
	return found as Array if found is Array else []
