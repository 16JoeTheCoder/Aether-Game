class_name TacticalVisor
extends Control

## The fighting half of the helmet display, for heroes whose kit asks for it (`tactical_visor`, `energy_ring_hud`):
## brackets on what the missiles have picked, a small reticle that kicks with each shot, the reactor ring with the waits
## round it, arcs towards whoever hit him and a soft edge. What is ready stays quiet; only waits and charges show.
## Everything it draws with is made once: nothing is allocated per frame.

const BLUE: Color = Color(0.5, 0.84, 1.0)
const ICE: Color = Color(0.9, 0.97, 1.0)
const AMBER: Color = Color(1.0, 0.66, 0.28)
const RED: Color = Color(1.0, 0.3, 0.22)
const HOT: Color = Color(1.0, 0.46, 0.18)
const DARK: Color = Color(0.02, 0.05, 0.08, 0.5)
const MAX_BRACKETS: int = 4
const MAX_HURTS: int = 4
const SEGMENTS: int = 12
const RING_R: float = 30.0
const SNAP_S: float = 0.14
const LINGER_S: float = 0.7
const HURT_S: float = 1.1
const HIT_S: float = 0.14
const KEYS: Array[String] = ["rmb", "q", "e", "x"]
const LABELS: Array[String] = ["SALVO", "REFOCUSER", "UNIBOOSTER", "UNIBEAM"]
## Where each wait sits beside the reactor ring.
const SEATS: Array[Vector2] = [Vector2(-154, 4), Vector2(-78, 4), Vector2(78, 4), Vector2(154, 4)]


class Bracket:
	var foe: Node3D
	var pips: int = 0
	var age: float = 0.0
	var held: bool = false
	var left: float = 0.0


class Hurt:
	var way: Vector3 = Vector3.ZERO
	var left: float = 0.0
	var power: float = 0.0


var font: Font
var visor: VisorOverlay

var _hero: PetrelHero
var _arms: PetrelCombat
var _brackets: Array[Bracket] = []
var _hurts: Array[Hurt] = []
var _next_hurt: int = 0
var _edge: GradientTexture2D
var _one: Array[Node3D] = [null]
var _fade: float = 1.0
var _energy: float = 1.0
var _dry: float = 0.0
## While the ring is on, its seat shows how far the piercing point is back.
## Per wait: how visible it is, and how long ago it came back.
var _shown: PackedFloat32Array = PackedFloat32Array([0.0, 0.0, 0.0, 0.0])
var _since: PackedFloat32Array = PackedFloat32Array([9.0, 9.0, 9.0, 9.0])
var _corner: PackedVector2Array = PackedVector2Array([Vector2.ZERO, Vector2.ZERO, Vector2.ZERO])
var _hit_left: float = 0.0
var _hit_kind: int = 0
var _hit_age: float = 0.0
var _hit_count: int = 0
## Deployable Arc Refocuser mode: only drawn while the arms report it active.
var _has_refocuser: bool = false
var _refocus_on: bool = false
var _refocus_left: float = 0.0
var _refocus_span: float = 8.0
var _refocus_tenth: int = -1
var _refocus_text: String = ""


func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	for i: int in MAX_BRACKETS:
		_brackets.append(Bracket.new())
	for i: int in MAX_HURTS:
		_hurts.append(Hurt.new())
	var ramp: Gradient = Gradient.new()
	ramp.offsets = PackedFloat32Array([0.0, 0.66, 1.0])
	ramp.colors = PackedColorArray([Color(1, 1, 1, 0), Color(1, 1, 1, 0), Color(1, 1, 1, 1)])
	_edge = GradientTexture2D.new()
	_edge.gradient = ramp
	_edge.fill = GradientTexture2D.FILL_RADIAL
	_edge.fill_from = Vector2(0.5, 0.5)
	_edge.fill_to = Vector2(1.0, 1.0)
	_edge.width = 256
	_edge.height = 144
	GameEvents.hero_missile_locks_updated.connect(_on_locks)
	GameEvents.hero_hit_confirmed.connect(_on_hit_confirmed)


func is_on() -> bool:
	return is_instance_valid(_hero) and _arms != null and _hero.get_kit().tactical_visor


func set_hero(hero: PetrelHero) -> void:
	if hero == _hero:
		return
	if is_instance_valid(_hero) and _hero.hurt_from.is_connected(_on_hurt):
		_hero.hurt_from.disconnect(_on_hurt)
	_hero = hero
	_arms = null
	_has_refocuser = false
	_refocus_on = false
	_refocus_left = 0.0
	_refocus_tenth = -1
	for b: Bracket in _brackets:
		b.foe = null
	for h: Hurt in _hurts:
		h.left = 0.0
	if is_instance_valid(hero):
		_arms = hero.get_combat() as PetrelCombat
		_has_refocuser = _arms != null and _arms.has_method("is_refocuser_active") and _arms.has_method("get_refocuser_left")
		hero.hurt_from.connect(_on_hurt)


## A quick salvo picks and fires in one tick; the brackets still have to show what it is after.
func _on_locks(locks: Array) -> void:
	if is_on() and not locks.is_empty():
		_take(locks)


func _on_hit_confirmed(peer: int, kind: int) -> void:
	if not is_on() or not is_instance_valid(_hero) or peer != _hero.get_peer_id():
		return
	_hit_left = HIT_S
	_hit_kind = kind
	_hit_age = 0.0
	_hit_count += 1


func get_hit_marker() -> float:
	return _hit_left


func _on_hurt(way: Vector3, amount: float) -> void:
	var hurt: Hurt = _hurts[_next_hurt]
	_next_hurt = (_next_hurt + 1) % MAX_HURTS
	hurt.way = way
	hurt.left = HURT_S
	hurt.power = clampf(amount / 30.0, 0.35, 1.0)


func get_bracket_count() -> int:
	var count: int = 0
	for b: Bracket in _brackets:
		count += 1 if is_instance_valid(b.foe) and b.held else 0
	return count


func get_hurt_count() -> int:
	var count: int = 0
	for h: Hurt in _hurts:
		count += 1 if h.left > 0.0 else 0
	return count


func _process(delta: float) -> void:
	visible = is_on()
	if not visible:
		return
	_fade = HudPrefs.alpha()
	_follow_locks(delta)
	for h: Hurt in _hurts:
		h.left = maxf(0.0, h.left - delta)
	_hit_left = maxf(0.0, _hit_left - delta)
	_hit_age += delta
	var share: float = _hero.get_energy() * 0.01
	_dry = maxf(0.0, _dry - delta * 3.0)
	if share < 0.06:
		_dry = 1.0
	_energy = share if HudPrefs.reduce_motion() else lerpf(_energy, share, 1.0 - exp(-18.0 * delta))
	for i: int in KEYS.size():
		var wait: float = _arms.wait_share(KEYS[i])
		_since[i] = 0.0 if wait > 0.0 else _since[i] + delta
		var wanted: bool = wait > 0.0 or _since[i] < 0.9 or _is_running(i) or (i == 3 and _arms.is_ultimate_ready())
		_shown[i] = move_toward(_shown[i], 1.0 if wanted else 0.0, delta * 5.0)
	_tick_refocuser()
	queue_redraw()


## Reads the mode from the arms only when it is running; the timer text is rebuilt when its tenth changes.
func _tick_refocuser() -> void:
	if not _has_refocuser or _arms == null:
		_refocus_on = false
		return
	if not bool(_arms.call("is_refocuser_active")):
		_refocus_on = false
		_refocus_tenth = -1
		return
	var left: float = maxf(0.0, float(_arms.call("get_refocuser_left")))
	if left <= 0.0:
		_refocus_on = false
		_refocus_tenth = -1
		return
	if not _refocus_on:
		_refocus_span = maxf(0.1, GritConfig.petrel_num("petrel_refocuser_duration_s", 8.0))
	_refocus_on = true
	_refocus_left = left
	if _refocus_span < left:
		_refocus_span = left
	var tenth: int = ceili(left * 10.0)
	if tenth != _refocus_tenth:
		_refocus_tenth = tenth
		_refocus_text = "%d.%d" % [floori(float(tenth) / 10.0), tenth % 10]


func _is_running(i: int) -> bool:
	match i:
		0:
			return not _arms.get_locks().is_empty()
		1:
			return _arms.is_charging_nova()
		2:
			return _arms.is_ramming()
	return _arms.is_channelling()


## The brackets hold on to their foe until the missiles had time to arrive.
func _follow_locks(delta: float) -> void:
	for b: Bracket in _brackets:
		b.held = false
		b.age += delta
		b.left -= delta
		if not is_instance_valid(b.foe) or not b.foe.is_inside_tree() or b.left <= 0.0:
			b.foe = null
	_one[0] = _arms.get_beam_foe()
	_take(_arms.get_locks() if _one[0] == null else _one)


func _take(locks: Array) -> void:
	for b: Bracket in _brackets:
		b.held = false
	for i: int in locks.size():
		var foe: Node3D = locks[i] as Node3D
		if not is_instance_valid(foe):
			continue
		var seat: Bracket = null
		for b: Bracket in _brackets:
			if b.foe == foe:
				seat = b
				break
		if seat == null:
			for b: Bracket in _brackets:
				if b.foe == null:
					seat = b
					b.foe = foe
					b.age = 0.0
					break
		if seat == null:
			continue
		if not seat.held:
			seat.held = true
			seat.pips = 0
			seat.left = LINGER_S
		seat.pips += 1


# --- Drawing -------------------------------------------------------------------------------------

func _draw() -> void:
	if not is_on() or font == null or _hero.is_eliminated() or not _hero.is_armored():
		return
	_draw_edge()
	_draw_brackets()
	_draw_hurts()
	_draw_reticle()
	_draw_reactor()


func _tint(color: Color, alpha: float) -> Color:
	return Color(color, color.a * alpha * _fade)


func _label(at: Vector2, text: String, points: int, color: Color) -> void:
	draw_string_outline(font, at - Vector2(70, 0), text, HORIZONTAL_ALIGNMENT_CENTER, 140, points, 4, Color(0, 0, 0, 0.5 * color.a))
	draw_string(font, at - Vector2(70, 0), text, HORIZONTAL_ALIGNMENT_CENTER, 140, points, color)


func _draw_edge() -> void:
	if HudPrefs.hud_intensity() == HudPrefs.Level.BARE:
		return
	var glow: Color = Color(0.03, 0.08, 0.13, 0.34)
	if visor.critical:
		glow = Color(RED, 0.3 if HudPrefs.reduce_motion() else 0.28 + 0.1 * sin(Time.get_ticks_msec() * 0.005))
	elif visor.hit_flash > 0.01:
		glow = glow.lerp(Color(RED, 0.55), visor.hit_flash)
	elif _arms.is_ramming() or _arms.is_channelling():
		glow = Color(BLUE, 0.2)
	draw_texture_rect(_edge, Rect2(Vector2.ZERO, size), false, _tint(glow, 1.0))
	if visor.knock_left > 0.01:
		var k: float = clampf(visor.knock_left / 0.8, 0.0, 1.0) * visor.knock_power
		draw_texture_rect(_edge, Rect2(Vector2.ZERO, size), false, Color(0.0, 0.015, 0.03, 0.62 * k))


func _draw_brackets() -> void:
	var camera: Camera3D = get_viewport().get_camera_3d()
	if camera == null:
		return
	for b: Bracket in _brackets:
		if b.foe == null or not is_instance_valid(b.foe):
			continue
		var world: Vector3 = Fx.center(b.foe)
		if camera.is_position_behind(world):
			continue
		var at: Vector2 = camera.unproject_position(world)
		var snap: float = 1.0 if HudPrefs.reduce_motion() else smoothstep(0.0, SNAP_S, b.age)
		var alpha: float = snap * (1.0 if b.held else clampf(b.left / LINGER_S, 0.0, 1.0))
		var reach: float = clampf(900.0 / maxf(8.0, camera.global_position.distance_to(world)), 15.0, 54.0)
		var half: float = lerpf(reach * 2.2, reach, snap)
		var arm: float = half * 0.42
		var color: Color = _tint(AMBER if b.held else BLUE, alpha)
		for i: int in 4:
			var sx: float = 1.0 if i % 2 == 0 else -1.0
			var sy: float = 1.0 if i < 2 else -1.0
			_corner[0] = at + Vector2(sx * (half - arm), sy * half)
			_corner[1] = at + Vector2(sx * half, sy * half)
			_corner[2] = at + Vector2(sx * half, sy * (half - arm))
			draw_polyline(_corner, color, 2.0, true)
		# One pip for each missile on its way there.
		for i: int in b.pips:
			draw_rect(Rect2(at.x + (i - (b.pips - 1) * 0.5) * 8.0 - 2.5, at.y + half + 6.0, 5.0, 5.0), color)


func _draw_hurts() -> void:
	var camera: Camera3D = get_viewport().get_camera_3d()
	if camera == null:
		return
	var c: Vector2 = size * 0.5
	for h: Hurt in _hurts:
		if h.left <= 0.0:
			continue
		var bearing: float = atan2(h.way.x, -h.way.z) + camera.global_rotation.y - PI * 0.5
		var t: float = h.left / HURT_S
		var radius: float = 118.0 + (0.0 if HudPrefs.reduce_motion() else 14.0 * t * t)
		var wide: float = 0.22 + 0.16 * h.power
		draw_arc(c, radius, bearing - wide, bearing + wide, 14, _tint(RED, t * 0.35), 11.0, true)
		draw_arc(c, radius, bearing - wide * 0.8, bearing + wide * 0.8, 14, _tint(RED.lightened(0.2), t), 3.5, true)


func _draw_reticle() -> void:
	var c: Vector2 = size * 0.5
	var still: bool = HudPrefs.reduce_motion()
	var kick: float = 0.0 if still else _arms.get_kick()
	var boost: float = 5.0 if _hero.get_movement_state() == GameTypes.MovementState.FLIGHT_BOOST else 0.0
	var gap: float = 9.0 + 7.0 * kick + boost
	var color: Color = _tint(ICE.lerp(RED, _dry * 0.8), 0.92)
	draw_circle(c, 2.0, _tint(Color(0, 0, 0), 0.5))
	draw_circle(c, 1.5, color)
	# Left and right belong to the palms: the one that just fired jumps.
	var right: bool = _arms.is_right_hand()
	var far: float = gap + 4.0 * kick
	draw_line(c + Vector2(far if right else gap, 0), c + Vector2((far if right else gap) + 8.0, 0), color, 2.0, true)
	draw_line(c - Vector2(gap if right else far, 0), c - Vector2((gap if right else far) + 8.0, 0), color, 2.0, true)
	draw_line(c + Vector2(0, gap), c + Vector2(0, gap + 5.0), _tint(ICE, 0.6), 2.0, true)
	# Hit confirmed: four crisp ticks around the reticle.
	if _hit_left > 0.0:
		var still_hit: bool = HudPrefs.reduce_motion()
		var life: float = _hit_left / HIT_S
		var hit_color: Color = AMBER if _hit_kind == 1 else ICE
		var radius: float = 15.0 + (0.0 if still_hit else 4.0 * (1.0 - life))
		var tick: float = 7.0 + (0.0 if still_hit else 2.0 * life)
		var alpha_hit: float = 0.95 * clampf(life * 1.6, 0.0, 1.0)
		for i: int in 4:
			var sx: float = 1.0 if i % 2 == 0 else -1.0
			var sy: float = 1.0 if i < 2 else -1.0
			var from_p: Vector2 = c + Vector2(sx, sy) * radius
			var to_p: Vector2 = c + Vector2(sx, sy) * (radius + tick)
			draw_line(from_p, to_p, _tint(hit_color, alpha_hit), 2.4, true)
	# Something gathers: the ring closes round the crosshair.
	var charge: float = _arms.charge_share()
	if charge > 0.0:
		var radius: float = 34.0 if still else lerpf(58.0, 30.0, charge)
		draw_arc(c, radius, -PI * 0.5, -PI * 0.5 + TAU * charge, 40, _tint(BLUE, 0.9), 3.0, true)
	# Low on energy: said where he looks.
	if _energy < 0.3:
		draw_arc(c, 40.0, PI * 0.5 - 0.5, PI * 0.5 + 0.5, 16, _tint(DARK, 1.0), 4.0, true)
		if _energy > 0.01:
			draw_arc(c, 40.0, PI * 0.5 + 0.5 - _energy / 0.3, PI * 0.5 + 0.5, 16, _tint(AMBER, 0.95), 3.0, true)


func _draw_reactor() -> void:
	var c: Vector2 = Vector2(size.x * 0.5, size.y - 62.0)
	var words: bool = HudPrefs.hud_intensity() != HudPrefs.Level.BARE
	var hot: bool = _refocus_on
	var still: bool = HudPrefs.reduce_motion()
	var pulse: float = 1.0 if still else 0.82 + 0.18 * sin(Time.get_ticks_msec() * 0.007)
	var live: Color = AMBER if _energy < 0.3 else BLUE
	if _arms.is_overdriven():
		live = Color(1.0, 0.9, 0.55)
	if hot:
		# Running dry folds the mode, so the low warning stays readable.
		live = RED if _energy < 0.3 else HOT
	draw_circle(c, RING_R + 7.0, _tint(DARK, 0.9))
	draw_arc(c, RING_R + 7.0, 0.0, TAU, 48, _tint(HOT if hot else ICE, (0.75 * pulse) if hot else 0.28), 2.0 if hot else 1.2, true)
	var step: float = TAU / SEGMENTS
	for i: int in SEGMENTS:
		var from: float = -PI * 0.5 + i * step + 0.05
		var full: float = clampf(_energy * SEGMENTS - i, 0.0, 1.0)
		draw_arc(c, RING_R, from, from + step - 0.1, 6, _tint(ICE, 0.14), 6.0, true)
		if full > 0.02:
			draw_arc(c, RING_R, from, from + (step - 0.1) * full, 6, _tint(live, 0.95), 6.0, true)
	draw_circle(c, 15.0, _tint(live, 0.22 if hot else (0.16 + 0.2 * _energy)))
	draw_arc(c, 15.0, 0.0, TAU, 32, _tint(live, 0.95 if hot else 0.7), 2.2 if hot else 1.6, true)
	if words:
		_label(c + Vector2(0, 5), _refocus_text if hot else "ARC", 12, _tint(ICE, 0.95))
	for i: int in KEYS.size():
		if _shown[i] > 0.01:
			_draw_wait(i, c + SEATS[i], words)
	if hot:
		_draw_refocuser(c, pulse)


## The mode timer: an arc round the reactor that drains; the seconds stand in the core.
func _draw_refocuser(c: Vector2, pulse: float) -> void:
	var share: float = clampf(_refocus_left / _refocus_span, 0.0, 1.0)
	draw_arc(c, RING_R + 13.0, 0.0, TAU, 48, _tint(HOT, 0.16), 2.0, true)
	if share > 0.005:
		draw_arc(c, RING_R + 13.0, -PI * 0.5, -PI * 0.5 + TAU * share, 48, _tint(HOT, 0.9 * pulse), 3.5, true)


func _draw_wait(i: int, at: Vector2, words: bool) -> void:
	var alpha: float = _shown[i]
	var wait: float = _arms.wait_share(KEYS[i])
	var ready: bool = wait <= 0.0
	var poor: bool = ready and not _arms.can_afford(_arms.cost_of(KEYS[i]))
	var color: Color = ICE if ready else BLUE
	if _is_running(i):
		color = AMBER
	elif poor:
		color = Color(RED, 0.8)
	draw_circle(at, 12.0, _tint(DARK, alpha))
	draw_arc(at, 12.0, 0.0, TAU, 24, _tint(ICE, 0.18 * alpha), 2.5, true)
	var full: float = _arms.point_share() if i == 2 and _arms.is_ramming() else 1.0 - wait
	draw_arc(at, 12.0, -PI * 0.5, -PI * 0.5 + TAU * full, 24, _tint(color, alpha), 2.5, true)
	if ready:
		var flash: float = 0.0 if HudPrefs.reduce_motion() else maxf(0.0, 1.0 - _since[i] * 3.0)
		draw_circle(at, 4.0 + 5.0 * flash, _tint(color, alpha * (1.0 - 0.5 * flash)))
	if words:
		_label(at + Vector2(0, 29), LABELS[i], 11, _tint(color, alpha * 0.9))
