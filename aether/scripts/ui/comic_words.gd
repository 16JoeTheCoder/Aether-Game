class_name ComicWords
extends Node3D

## BONK, SPLAT and friends: twelve pooled words that pop in the world, tilt and fade. The HUD makes the pool once;
## anybody calls `ComicWords.pop()`. Nothing happens on a dedicated server or with "Comic words" turned off.

const POOL: int = 12
const PATH: String = "user://comic_words.cfg"
const DEFAULT: Color = Color(1.0, 0.82, 0.2)

static var _me: ComicWords
static var _enabled: int = -1

var _words: Array[Label3D] = []
var _age: Array[float] = []
var _size: Array[float] = []
var _tilt: Array[float] = []
var _next: int = 0


static func is_enabled() -> bool:
	if _enabled < 0:
		var file: ConfigFile = ConfigFile.new()
		var default_on: bool = GritConfig.flag("grit_palette.comic_words_default", false)
		if file.load(PATH) == OK:
			_enabled = 1 if bool(file.get_value("ui", "comic_words", default_on)) else 0
		else:
			_enabled = 1 if default_on else 0
	return _enabled == 1


static func reset_cache() -> void:
	_enabled = -1


static func set_enabled(on: bool) -> void:
	_enabled = 1 if on else 0
	var file: ConfigFile = ConfigFile.new()
	file.set_value("ui", "comic_words", on)
	file.save(PATH)
	if not on and _me != null:
		_me._hide_all()


static func pop(word: String, at: Vector3, color: Color = DEFAULT, size: float = 1.0) -> void:
	if _me != null and _me.is_inside_tree() and not NetManager.is_dedicated() and is_enabled():
		_me._pop(word, at, color, size)


func _enter_tree() -> void:
	_me = self


func _exit_tree() -> void:
	if _me == self:
		_me = null


func _ready() -> void:
	var font: SystemFont = SystemFont.new()
	font.font_names = PackedStringArray(["Bangers", "Komika Axis", "Impact", "Anton", "Arial Black", "Barlow", "sans-serif"])
	font.font_weight = 900
	font.font_italic = true
	for i: int in POOL:
		var label: Label3D = Label3D.new()
		label.font = font
		label.font_size = 96
		label.outline_size = 34
		label.outline_modulate = Color(0.07, 0.03, 0.05)
		label.pixel_size = 0.01
		label.no_depth_test = true
		label.render_priority = 20
		label.outline_render_priority = 19
		label.shaded = false
		# The letters are drawn into the font atlas now, not at the first hit of a fight.
		label.text = "BONK PUNT! STRIKE! SPLAT"
		label.visible = false
		add_child(label)
		_words.append(label)
		_age.append(-1.0)
		_size.append(1.0)
		_tilt.append(0.0)


func _pop(word: String, at: Vector3, color: Color, size: float) -> void:
	var i: int = _next
	_next = (_next + 1) % POOL
	_words[i].text = word
	_words[i].modulate = color
	_words[i].position = at
	_words[i].visible = true
	_age[i] = 0.0
	_size[i] = size
	_tilt[i] = randf_range(0.08, 0.22) * (1.0 if _next % 2 == 0 else -1.0)
	_place(i)


func _hide_all() -> void:
	for i: int in _words.size():
		_words[i].visible = false
		_age[i] = -1.0


func _process(delta: float) -> void:
	for i: int in _words.size():
		if _age[i] < 0.0:
			continue
		_age[i] += delta
		if _age[i] >= GameConfig.num("cooked_ui.word_s", 0.9):
			_age[i] = -1.0
			_words[i].visible = false
		else:
			_place(i)


## Faces the camera, a touch crooked. Far words are made bigger so they stay readable at 40 m.
func _place(i: int) -> void:
	var camera: Camera3D = get_viewport().get_camera_3d()
	if camera == null:
		return
	var life: float = GameConfig.num("cooked_ui.word_s", 0.9)
	var age: float = maxf(0.0, _age[i])
	var bounce: float = lerpf(0.3, 1.25, age / 0.09) if age < 0.09 else lerpf(1.25, 1.0, clampf((age - 0.09) / 0.09, 0.0, 1.0))
	var far: float = clampf(camera.global_position.distance_to(_words[i].global_position) / 12.0, 0.75, 3.4)
	var basis_now: Basis = camera.global_basis.orthonormalized() * Basis(Vector3.BACK, _tilt[i])
	_words[i].global_basis = basis_now.scaled_local(Vector3.ONE * bounce * far * _size[i])
	var fade: float = clampf((life - age) / 0.25, 0.0, 1.0)
	_words[i].modulate.a = fade
	_words[i].outline_modulate.a = fade
