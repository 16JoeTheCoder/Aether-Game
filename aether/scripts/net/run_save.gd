class_name RunSave
extends RefCounted

## The one saved run of a host or server. The file is a checksum followed by the data. It is written beside the old one
## and then swapped in, and the one before stays as a backup, so a crash at any moment leaves a run that loads.

const FORMAT: int = 1
const HASH_BYTES: int = 32
const MAX_LOCAL_SLOTS: int = 10

## The smoke test points this elsewhere, so it never touches a real run.
static var stem: String = "user://run_save"
## Base stem for the 10 singleplayer local save slots (independent of host/server `run_save`).
static var local_slot_stem: String = "user://sp_slot_"


static func slot_stem(slot: int) -> String:
	return "%s%02d" % [local_slot_stem, clampi(slot, 1, MAX_LOCAL_SLOTS)]


## Lists metadata for all 10 singleplayer local slots: [{slot, exists, status, label, hero, saved_at, summary}].
static func list_local_slots() -> Array[Dictionary]:
	var out: Array[Dictionary] = []
	for slot: int in range(1, MAX_LOCAL_SLOTS + 1):
		var saved: Dictionary = read_local_slot(slot)
		var st: String = str(saved["status"])
		var data: Dictionary = saved.get("data", {}) as Dictionary
		var entry: Dictionary = {
			"slot": slot,
			"exists": st != "none",
			"status": st,
			"label": str(data.get("slot_name", "Slot %d" % slot)) if st == "ok" else ("Slot %d (Empty)" % slot),
			"hero": str(data.get("hero_name", "")),
			"saved_at": int(data.get("saved_at", 0)),
			"summary": describe(data) if st == "ok" else str(saved.get("message", "")),
		}
		out.append(entry)
	return out


static func read_local_slot(slot: int) -> Dictionary:
	return _read_from(slot_stem(slot))


static func write_local_slot(slot: int, data: Dictionary, slot_name: String = "", hero_name: String = "") -> bool:
	var copy: Dictionary = data.duplicate(true)
	copy["slot_name"] = slot_name if not slot_name.is_empty() else "Slot %d" % clampi(slot, 1, MAX_LOCAL_SLOTS)
	if not hero_name.is_empty():
		copy["hero_name"] = hero_name
	return _write_to(slot_stem(slot), copy)


static func delete_local_slot(slot: int) -> void:
	var base: String = slot_stem(slot)
	for ext: String in [".dat", ".bak", ".tmp"]:
		if FileAccess.file_exists(base + ext):
			DirAccess.remove_absolute(base + ext)


## "none", "ok", "broken" or "other_version".
static func status() -> String:
	return str(read()["status"])


## {status, data, message}
static func read() -> Dictionary:
	return _read_from(stem)


static func _read_from(base: String) -> Dictionary:
	var broken: bool = false
	for path: String in [base + ".dat", base + ".bak"]:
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
	return _write_to(stem, data)


static func _write_to(base: String, data: Dictionary) -> bool:
	data["format"] = FORMAT
	data["generator"] = int((data.get("plan", {}) as Dictionary).get("version", IslandPlan.VERSION))
	data["saved_at"] = int(Time.get_unix_time_from_system())
	var body: PackedByteArray = var_to_bytes(data)
	var file: FileAccess = FileAccess.open(base + ".tmp", FileAccess.WRITE)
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
	if FileAccess.file_exists(base + ".dat"):
		DirAccess.rename_absolute(base + ".dat", base + ".bak")
	return DirAccess.rename_absolute(base + ".tmp", base + ".dat") == OK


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
