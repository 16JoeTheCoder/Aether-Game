class_name RunSave
extends RefCounted

## The one saved run of a host or server. The file is a checksum followed by the data. It is written beside the old one
## and then swapped in, and the one before stays as a backup, so a crash at any moment leaves a run that loads.

const FORMAT: int = 1
const HASH_BYTES: int = 32

## The smoke test points this elsewhere, so it never touches a real run.
static var stem: String = "user://run_save"


## "none", "ok", "broken" or "other_version".
static func status() -> String:
	return str(read()["status"])


## {status, data, message}
static func read() -> Dictionary:
	var broken: bool = false
	for path: String in [stem + ".dat", stem + ".bak"]:
		if not FileAccess.file_exists(path):
			continue
		var data: Dictionary = _read_file(path)
		if data.is_empty():
			broken = true
			continue
		if int(data.get("format", 0)) != FORMAT or not _is_known(int(data.get("generator", 0))):
			return {"status": "other_version", "data": {}, "message": "The saved run was made by another version of the game (island %d, this game builds %d). It was not touched. Use the version that made it, or start a new run." % [int(data.get("generator", 0)), IslandPlan.VERSION]}
		return {"status": "ok", "data": data, "message": "Loaded the backup: the newest save was damaged." if broken else ""}
	return {"status": "broken" if broken else "none", "data": {}, "message": "The saved run is damaged and cannot be loaded." if broken else ""}


static func _is_known(generator: int) -> bool:
	return generator >= IslandPlan.OLDEST and generator <= IslandPlan.VERSION


static func _read_file(path: String) -> Dictionary:
	var bytes: PackedByteArray = FileAccess.get_file_as_bytes(path)
	if bytes.size() <= HASH_BYTES:
		return {}
	var body: PackedByteArray = bytes.slice(HASH_BYTES)
	if bytes.slice(0, HASH_BYTES) != _hash(body):
		return {}
	var data: Variant = bytes_to_var(body)
	return data as Dictionary if data is Dictionary else {}


static func _hash(body: PackedByteArray) -> PackedByteArray:
	var context: HashingContext = HashingContext.new()
	context.start(HashingContext.HASH_SHA256)
	context.update(body)
	return context.finish()


static func write(data: Dictionary) -> bool:
	data["format"] = FORMAT
	data["generator"] = int((data.get("plan", {}) as Dictionary).get("version", IslandPlan.VERSION))
	data["saved_at"] = int(Time.get_unix_time_from_system())
	var body: PackedByteArray = var_to_bytes(data)
	var file: FileAccess = FileAccess.open(stem + ".tmp", FileAccess.WRITE)
	if file == null:
		push_warning("Could not save the run: %s" % error_string(FileAccess.get_open_error()))
		return false
	file.store_buffer(_hash(body) + body)
	file.flush()
	var stored: bool = file.get_error() == OK
	file.close()
	if not stored:
		push_warning("Could not save the run: the disk may be full.")
		return false
	if FileAccess.file_exists(stem + ".dat"):
		DirAccess.rename_absolute(stem + ".dat", stem + ".bak")
	return DirAccess.rename_absolute(stem + ".tmp", stem + ".dat") == OK


## The run is over. A save this game cannot read is never deleted, only moved aside.
static func clear() -> void:
	var state: String = status()
	for path: String in [stem + ".dat", stem + ".bak"]:
		if not FileAccess.file_exists(path):
			continue
		if state in ["other_version", "broken"]:
			DirAccess.rename_absolute(path, "%s.%d.old" % [path, int(Time.get_unix_time_from_system())])
		else:
			DirAccess.remove_absolute(path)


## One line for the menu: how long, how many bosses, who.
static func describe(data: Dictionary) -> String:
	var rules: Dictionary = data.get("rules", {})
	var mins: int = int(float(rules.get("elapsed_s", 0.0)) / 60.0)
	return "%d h %02d min played, %d of 8 bosses beaten, %d heroes" % [mins / 60, mins % 60, (rules.get("beaten", []) as Array).size(), (data.get("characters", {}) as Dictionary).size()]
