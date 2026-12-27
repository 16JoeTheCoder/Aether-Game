extends Node
## Scene-mode compile sweep: autoloads are active here, so scripts that reference
## GameEvents / NetProtocol / AssetResolver compile correctly. Run:
##   godot --headless --path aether res://tools/parse_check.tscn

const SELF_PATH: String = "res://tools/parse_check.gd"


func _ready() -> void:
	var files: Array[String] = []
	_collect("res://", files)
	files.sort()
	var failed: Array[String] = []
	var checked: int = 0
	for path: String in files:
		if path == SELF_PATH:
			continue
		checked += 1
		var res: Resource = ResourceLoader.load(path, "GDScript", ResourceLoader.CACHE_MODE_IGNORE)
		var ok: bool = res is GDScript and (res as GDScript).can_instantiate()
		if not ok:
			failed.append(path)
			print("PARSE FAIL ", path)
	print("PARSE CHECK total=%d failed=%d" % [checked, failed.size()])
	get_tree().quit(0 if failed.is_empty() else 1)


func _collect(dir_path: String, out: Array[String]) -> void:
	var dir: DirAccess = DirAccess.open(dir_path)
	if dir == null:
		return
	dir.list_dir_begin()
	var entry: String = dir.get_next()
	while entry != "":
		if not entry.begins_with("."):
			var full: String = ("res://" + entry) if dir_path == "res://" else dir_path.path_join(entry)
			if dir.current_is_dir():
				_collect(full, out)
			elif entry.ends_with(".gd"):
				out.append(full)
		entry = dir.get_next()
	dir.list_dir_end()
