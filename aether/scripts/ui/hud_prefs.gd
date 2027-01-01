class_name HudPrefs
extends RefCounted

## What the player wants from the helmet display: how much of it, and how much of it may move. Kept on this machine.

enum Level { FULL, CALM, BARE }

const PATH: String = "user://hud_prefs.cfg"
const LEVEL_NAMES: Array[String] = ["FULL", "CALM", "BARE"]
const ALPHA: Array[float] = [1.0, 0.62, 0.4]

static var _level: int = -1
static var _still: bool = false


static func _read() -> void:
	if _level >= 0:
		return
	var file: ConfigFile = ConfigFile.new()
	file.load(PATH)
	_level = clampi(int(file.get_value("ui", "hud_intensity", Level.FULL)), 0, 2)
	_still = bool(file.get_value("ui", "reduce_motion", false))


static func _write() -> void:
	var file: ConfigFile = ConfigFile.new()
	file.set_value("ui", "hud_intensity", _level)
	file.set_value("ui", "reduce_motion", _still)
	file.save(PATH)


static func hud_intensity() -> int:
	_read()
	return _level


static func alpha() -> float:
	_read()
	return ALPHA[_level]


static func reduce_motion() -> bool:
	_read()
	return _still


static func set_hud_intensity(level: int) -> void:
	_read()
	_level = clampi(level, 0, 2)
	_write()


static func set_reduce_motion(on: bool) -> void:
	_read()
	_still = on
	_write()
