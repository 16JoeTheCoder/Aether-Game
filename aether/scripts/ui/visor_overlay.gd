class_name VisorOverlay
extends Control

## The helmet display, drawn by hand each frame: vitals, reticle arcs, compass, boss bar, locks, pings and cracks.

const BONE: Color = Color(0.93, 0.9, 0.82)
const DIM: Color = Color(0.93, 0.9, 0.82, 0.5)
const AMBER: Color = Color(1.0, 0.62, 0.24)
const TEAL: Color = Color(0.45, 0.93, 0.86)
const RED: Color = Color(1.0, 0.27, 0.2)
const VOID: Color = Color(0.02, 0.035, 0.055, 0.55)
const TIER_NAMES: Array[String] = ["CALM SKIES", "FRACTURED SKY", "RIFT STORM", "CATACLYSM"]
const TIER_COLORS: Array[Color] = [Color(1.0, 0.85, 0.5), Color(1.0, 0.6, 0.35), Color(0.6, 0.72, 1.0), Color(1.0, 0.27, 0.2)]
const WEATHER_NAMES: Array[String] = ["", "BLOOD MOON", "LOW GRAVITY", "LIGHTNING STORM", "ASH FOG"]
const ABILITY_KEYS: Array[String] = ["Q", "E", "R"]
const PING_NAMES: Array[String] = ["WEAKPOINT", "RESCUE", "DROP ZONE", "BREACH", "RALLY", "ASSEMBLE"]
const COMPASS: Array[String] = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"]

var hero: PetrelHero
var font: Font
var stability: float = 100.0
var tier: int = 0
var weather: int = 0
var elapsed: float = 0.0
var remaining: float = 3600.0
var in_run: bool = false
var aether: int = 0
var core_hp: float = 1.0
var speed: float = 0.0
var altitude: float = 0.0
var second_boss: Array = []
var boss_name: String = ""
var boss_hp: float = 0.0
var boss_max: float = 1.0
var boss_phase: int = 0
var boss_plates: int = 4
var meltdown: float = 0.0
var mission: Dictionary = {}
var critical: bool = false
var hit_flash: float = 0.0
var kick: float = 0.0
var banner: float = 0.0

var _pings: Array[Dictionary] = []
var _hp_lag: float = 1.0
var _boss_lag: float = 1.0
var _cracks: Array[PackedVector2Array] = []
var _time: float = 0.0
## Peer -> doneness tier, as told by `tier_changed`.
var _tiers: Dictionary = {}
## Helmet gone: seconds into the burst of static (negative: quiet), and until the next one.
var _burst: float = -1.0
var _until_burst: float = 1.0
var _hud_idle_s: float = 0.0
var _hud_alpha: float = 1.0


func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.seed = 11
	for corner: Vector2 in [Vector2(0.04, 0.1), Vector2(0.97, 0.74)]:
		for i: int in 9:
			var at: Vector2 = corner
			var heading: float = rng.randf() * TAU
			var line: PackedVector2Array = PackedVector2Array([at])
			for s: int in rng.randi_range(3, 6):
				heading += rng.randf_range(-0.5, 0.5)
				at += Vector2(cos(heading), sin(heading) * 1.6) * rng.randf_range(0.015, 0.05)
				line.append(at)
			_cracks.append(line)


func add_ping(kind: int, at: Vector3) -> void:
	_pings.append({"kind": kind, "at": at, "left": 5.0})


func _process(delta: float) -> void:
	_time += delta
	hit_flash = maxf(0.0, hit_flash - delta * 2.5)
	kick = maxf(0.0, kick - delta * 4.0)
	banner = maxf(0.0, banner - delta * 2.0)
	for ping: Dictionary in _pings:
		ping["left"] = float(ping["left"]) - delta
	_pings = _pings.filter(func(p: Dictionary) -> bool: return float(p["left"]) > 0.0)
	if is_instance_valid(hero):
		var ratio: float = hero.get_hp() / maxf(1.0, hero.get_max_hp())
		_hp_lag = maxf(ratio, move_toward(_hp_lag, ratio, delta * 0.35))
		var full_idle: bool = ratio >= 0.99 and hero.get_energy() >= 99.0 and hero.get_heat() < 5.0 and not hero.is_flying() and boss_phase == 0 and hit_flash < 0.05 and kick < 0.05 and not hero.get_combat().is_command_open()
		_hud_idle_s = _hud_idle_s + delta if full_idle else 0.0
		var want_alpha: float = 0.34 if _hud_idle_s > 3.5 else 1.0
		_hud_alpha = move_toward(_hud_alpha, want_alpha, delta * (1.2 if want_alpha < _hud_alpha else 5.0))
	_boss_lag = maxf(boss_hp / boss_max, move_toward(_boss_lag, boss_hp / boss_max, delta * 0.12))
	_tick_glitch(delta)
	queue_redraw()


# --- Cooked armour -------------------------------------------------------------------------------

func set_tier(peer: int, value: int) -> void:
	_tiers[peer] = value


func forget_tiers() -> void:
	_tiers.clear()


func tier_of(peer: int) -> int:
	return int(_tiers[peer]) if _tiers.has(peer) else CookedLedger.tier(peer)


func badge_word(peer: int) -> String:
	return CookedBadge.word(tier_of(peer))


func is_glitching() -> bool:
	return is_instance_valid(hero) and CookedLedger.lacks(hero.get_peer_id(), CookedLedger.Plate.HELMET)


## Letters of a companion line lost to static. Spaces stay, so the line can still be read.
static func garble(line: String, rng: RandomNumberGenerator) -> String:
	var out: String = ""
	for i: int in line.length():
		var c: String = line[i]
		out += ("▒" if rng.randf() < 0.5 else "░") if c != " " and i > 8 and rng.randf() < GameConfig.num("cooked_ui.lost_letters", 0.12) else c
	return out


func _tick_glitch(delta: float) -> void:
	if not is_glitching():
		_burst = -1.0
		_until_burst = 0.3
		return
	if _burst >= 0.0:
		_burst += delta
		if _burst > GameConfig.num("cooked_ui.burst_s", 0.7):
			_burst = -1.0
			# Never less than half a second apart, so there are at most two soft pulses in any second.
			_until_burst = maxf(0.5, randf_range(1.0, GameConfig.num("cooked_ui.burst_gap_s", 4.0)))
	else:
		_until_burst -= delta
		if _until_burst <= 0.0:
			_burst = 0.0


## 0 to 1 and back over a burst.
func _pulse() -> float:
	return sin(PI * clampf(_burst / GameConfig.num("cooked_ui.burst_s", 0.7), 0.0, 1.0)) if _burst >= 0.0 else 0.0


func _draw_glitch() -> void:
	# A thin dim line rolls down all the time; bursts add torn strips and speckle. All of it faint.
	var roll: float = fmod(_time * 90.0, size.y)
	draw_rect(Rect2(0, roll, size.x, 2.0), Color(0.7, 0.9, 1.0, 0.07))
	var strength: float = _pulse()
	if strength <= 0.0:
		return
	for y: int in range(0, int(size.y), 6):
		draw_rect(Rect2(0, y, size.x, 1.5), Color(0, 0, 0, 0.07 * strength))
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.seed = int(_time * 14.0)
	for i: int in 5:
		draw_rect(Rect2(0, rng.randf() * size.y, size.x, rng.randf_range(3.0, 14.0)), Color(0.65, 0.85, 1.0, 0.09 * strength))
	for i: int in 260:
		var light: float = rng.randf()
		draw_rect(Rect2(rng.randf() * size.x, rng.randf() * size.y, rng.randf_range(2.0, 7.0), 2.0), Color(light, light, light, 0.22 * strength))


## A small figure of the six plates: whole, cracked or gone. Drawn only while something is wrong.
func _draw_plates() -> void:
	var peer: int = hero.get_peer_id()
	var gone: int = CookedLedger.missing(peer)
	var weak: int = CookedLedger.cracked(peer)
	if gone == 0 and weak == 0:
		return
	var o: Vector2 = Vector2(266, size.y - 136)
	draw_rect(Rect2(o - Vector2(7, 7), Vector2(56, 76)), VOID)
	var parts: Dictionary = {
		CookedLedger.Plate.HELMET: [Rect2(14, 0, 14, 13)],
		CookedLedger.Plate.CHEST: [Rect2(12, 15, 18, 18)],
		CookedLedger.Plate.PAULDRON: [Rect2(2, 14, 9, 9), Rect2(31, 14, 9, 9)],
		CookedLedger.Plate.GAUNTLET: [Rect2(0, 27, 8, 13), Rect2(34, 27, 8, 13)],
		CookedLedger.Plate.THRUSTER: [Rect2(14, 35, 14, 8)],
		CookedLedger.Plate.GREAVES: [Rect2(12, 45, 8, 17), Rect2(22, 45, 8, 17)],
	}
	for plate: int in parts:
		var bit: int = 1 << plate
		for r: Rect2 in parts[plate]:
			var at: Rect2 = Rect2(o + r.position, r.size)
			if gone & bit != 0:
				draw_rect(at, RED, false, 1.5)
			elif weak & bit != 0:
				draw_rect(at, Color(AMBER, 0.9))
				draw_polyline(PackedVector2Array([at.position + Vector2(at.size.x * 0.7, 0), at.position + at.size * Vector2(0.35, 0.45), at.position + at.size * Vector2(0.65, 0.6), at.position + at.size * Vector2(0.3, 1.0)]), Color(0.1, 0.05, 0.02, 0.95), 1.6, true)
			else:
				draw_rect(at, Color(BONE, 0.55))


## Name and doneness over a teammate close enough to care about.
func _draw_nameplate(at: Vector2, mate: PetrelHero) -> void:
	var peer: int = mate.get_peer_id()
	var net: NetManager = get_tree().get_first_node_in_group("net_manager") as NetManager
	var who: String = net.get_display_name(peer) if net != null else mate.get_kit().display_name
	var half: float = maxf(36.0, font.get_string_size(who, HORIZONTAL_ALIGNMENT_LEFT, -1, 15).x * 0.5 + 8.0)
	draw_rect(Rect2(at + Vector2(-half, -48), Vector2(half * 2.0, 38)), VOID)
	_text(at + Vector2(0, -31), who, 15, BONE, HORIZONTAL_ALIGNMENT_CENTER)
	if CookedLedger.me() != null:
		var tier_now: int = tier_of(peer)
		var word: String = CookedBadge.word(tier_now)
		var wide: float = font.get_string_size(word, HORIZONTAL_ALIGNMENT_LEFT, -1, 13).x
		CookedBadge.icon(self, at + Vector2(-wide * 0.5 - 5.0, -18), 5.0, tier_now)
		_text(at + Vector2(7, -13), word, 13, CookedBadge.COLORS[tier_now].lightened(0.25), HORIZONTAL_ALIGNMENT_CENTER)


# --- Drawing helpers -----------------------------------------------------------------------------

func _text(at: Vector2, text: String, points: int, color: Color, align: HorizontalAlignment = HORIZONTAL_ALIGNMENT_LEFT) -> void:
	var width: float = 600.0
	var from: Vector2 = at
	if align == HORIZONTAL_ALIGNMENT_CENTER:
		from.x -= width * 0.5
	elif align == HORIZONTAL_ALIGNMENT_RIGHT:
		from.x -= width
	draw_string_outline(font, from, text, align, width, points, 4, Color(0, 0, 0, 0.45 * color.a))
	draw_string(font, from, text, align, width, points, color)


## A slanted bar; `lag` shows recent losses in a paler tone.
func _bar(at: Vector2, bar_size: Vector2, ratio: float, color: Color, lag: float = 0.0, ticks: int = 0) -> void:
	var lean: float = bar_size.y * 0.55
	var quad: Callable = func(from: float, to: float) -> PackedVector2Array:
		var a: float = at.x + bar_size.x * from
		var b: float = at.x + bar_size.x * to
		return PackedVector2Array([Vector2(a + lean, at.y), Vector2(b + lean, at.y), Vector2(b, at.y + bar_size.y), Vector2(a, at.y + bar_size.y)])
	draw_colored_polygon(quad.call(0.0, 1.0), VOID)
	ratio = clampf(ratio, 0.0, 1.0)
	if lag > ratio + 0.005:
		draw_colored_polygon(quad.call(ratio, minf(lag, 1.0)), Color(1, 1, 1, 0.55))
	if ratio > 0.004:
		draw_colored_polygon(quad.call(0.0, ratio), color)
	for i: int in range(1, ticks):
		var x: float = at.x + bar_size.x * i / ticks
		draw_line(Vector2(x + lean, at.y), Vector2(x, at.y + bar_size.y), Color(0, 0, 0, 0.6), 1.5)


func _arc(center: Vector2, radius: float, from: float, to: float, ratio: float, color: Color) -> void:
	draw_arc(center, radius, from, to, 40, Color(color, 0.16), 3.0, true)
	if ratio > 0.01:
		draw_arc(center, radius, from, lerpf(from, to, clampf(ratio, 0.0, 1.0)), 40, color, 3.0, true)


func _diamond(at: Vector2, radius: float, color: Color, width: float = 2.0) -> void:
	draw_polyline(PackedVector2Array([at + Vector2(0, -radius), at + Vector2(radius, 0), at + Vector2(0, radius), at + Vector2(-radius, 0), at + Vector2(0, -radius)]), color, width, true)


## Screen position of a world point, pushed to the edge when it is out of view.
func _project(world: Vector3) -> Array:
	var camera: Camera3D = get_viewport().get_camera_3d()
	if camera == null:
		return []
	var behind: bool = camera.is_position_behind(world)
	var at: Vector2 = camera.unproject_position(world)
	var middle: Vector2 = size * 0.5
	if behind:
		at = middle - (at - middle)
		at = middle + (at - middle).normalized() * size.length()
	var frame: Rect2 = Rect2(Vector2(70, 120), size - Vector2(140, 270))
	var inside: bool = frame.has_point(at) and not behind
	return [at.clamp(frame.position, frame.end), inside]


# --- Frame ---------------------------------------------------------------------------------------

func _draw() -> void:
	if font == null:
		return
	_draw_edges()
	if is_glitching():
		_draw_glitch()
	_draw_compass()
	_draw_world_state()
	_draw_markers()
	if is_instance_valid(hero):
		_draw_vitals()
		if not hero.is_eliminated():
			_draw_plates()
		if not hero.is_eliminated():
			_draw_reticle()
	if boss_phase > GameTypes.BossPhase.SKY_TEAR_INTRO and boss_phase < GameTypes.BossPhase.COLLAPSE_MONUMENT:
		_draw_boss()


func _draw_edges() -> void:
	var glow: Color = Color(RED, 0.5 * hit_flash)
	if critical:
		glow = Color(RED, maxf(glow.a, 0.16 + 0.1 * sin(_time * 5.0)))
	if banner > 0.0:
		glow = Color(1.0, 0.85, 0.5, banner * 0.5)
	if glow.a > 0.01:
		var deep: float = size.y * 0.16
		var none: Color = Color(glow, 0.0)
		draw_polygon(PackedVector2Array([Vector2.ZERO, Vector2(size.x, 0), Vector2(size.x, deep), Vector2(0, deep)]), PackedColorArray([glow, glow, none, none]))
		draw_polygon(PackedVector2Array([Vector2(0, size.y), size, size - Vector2(0, deep), Vector2(0, size.y - deep)]), PackedColorArray([glow, glow, none, none]))
		draw_polygon(PackedVector2Array([Vector2.ZERO, Vector2(deep, 0), Vector2(deep, size.y), Vector2(0, size.y)]), PackedColorArray([glow, none, none, glow]))
		draw_polygon(PackedVector2Array([Vector2(size.x, 0), Vector2(size.x - deep, 0), Vector2(size.x - deep, size.y), size]), PackedColorArray([glow, none, none, glow]))
	if critical:
		for line: PackedVector2Array in _cracks:
			var scaled_line: PackedVector2Array = PackedVector2Array()
			for p: Vector2 in line:
				scaled_line.append(p * size)
			draw_polyline(scaled_line, Color(0.85, 0.95, 1.0, 0.4), 1.4, true)
			for i: int in scaled_line.size():
				scaled_line[i] += Vector2(1.5, 1.5)
			draw_polyline(scaled_line, Color(0, 0, 0, 0.35), 1.2, true)
	# Subtle radial speed lines at high flight / swing velocity.
	var speed_alpha: float = smoothstep(34.0, 62.0, speed) * 0.24
	if speed_alpha > 0.01:
		var center: Vector2 = size * 0.5
		var outer_r: float = size.length() * 0.54
		for i: int in 16:
			var ang: float = i * TAU / 16.0 + sin(_time * 7.0 + i) * 0.04
			var dir: Vector2 = Vector2(cos(ang), sin(ang))
			var pulse: float = 0.72 + 0.14 * fmod(_time * 3.6 + i * 0.37, 1.0)
			draw_line(center + dir * outer_r * pulse, center + dir * outer_r, Color(0.92, 0.96, 1.0, speed_alpha), 1.4, true)


func _draw_compass() -> void:
	var camera: Camera3D = get_viewport().get_camera_3d()
	if camera == null or not in_run:
		return
	var heading: float = rad_to_deg(-camera.global_rotation.y)
	var y: float = 26.0
	for i: int in 24:
		var offset: float = wrapf(i * 15.0 - heading, -180.0, 180.0)
		if absf(offset) > 62.0:
			continue
		var x: float = size.x * 0.5 + offset * 5.2
		var fade: float = 1.0 - absf(offset) / 62.0
		if i % 3 == 0:
			_text(Vector2(x, y + 4), COMPASS[i / 3], 17 if i % 6 == 0 else 13, Color(BONE, fade), HORIZONTAL_ALIGNMENT_CENTER)
		else:
			draw_line(Vector2(x, y - 6), Vector2(x, y + 2), Color(BONE, 0.45 * fade), 1.5)
	# Everyone's ping: a diamond in their colour. Out of view it waits at the end of the compass.
	var board: PingBoard = get_tree().get_first_node_in_group("ping_board") as PingBoard
	for peer: int in board.get_pings() if board != null else {} as Dictionary[int, Vector3]:
		var to: Vector3 = board.get_pings()[peer] - camera.global_position
		var bearing: float = clampf(wrapf(rad_to_deg(atan2(to.x, -to.z)) - heading, -180.0, 180.0), -64.0, 64.0)
		_diamond(Vector2(size.x * 0.5 + bearing * 5.2, y + 13.0), 6.0, PingBoard.color_of(peer, get_tree()))


func _draw_world_state() -> void:
	var middle: float = size.x * 0.5
	if in_run:
		var color: Color = TIER_COLORS[tier]
		_bar(Vector2(middle - 170, 44), Vector2(340, 9), stability * 0.01, color, 0.0, 4)
		_text(Vector2(middle - 176, 72), TIER_NAMES[tier], 14, color)
		_text(Vector2(middle + 178, 72), "%d%%" % ceili(stability), 14, color, HORIZONTAL_ALIGNMENT_RIGHT)
		_text(Vector2(middle, 74), "%02d:%02d" % [int(remaining) / 60, int(remaining) % 60], 18, BONE, HORIZONTAL_ALIGNMENT_CENTER)
		if weather > 0:
			_text(Vector2(middle, 94), WEATHER_NAMES[weather], 13, RED if weather == 1 else TEAL, HORIZONTAL_ALIGNMENT_CENTER)
	var right: float = size.x - 40.0
	_diamond(Vector2(right - 6, 40), 8.0, TEAL)
	_text(Vector2(right - 24, 48), str(aether), 26, BONE, HORIZONTAL_ALIGNMENT_RIGHT)
	_text(Vector2(right, 66), "AETHER", 11, DIM, HORIZONTAL_ALIGNMENT_RIGHT)
	_bar(Vector2(right - 150, 78), Vector2(146, 6), core_hp, TEAL if core_hp > 0.35 else RED)
	_text(Vector2(right, 100), "VILLAGE" if core_hp > 0.0 else "VILLAGE FALLEN", 11, DIM if core_hp > 0.35 else RED, HORIZONTAL_ALIGNMENT_RIGHT)
	if int(mission.get("type", -1)) >= 0:
		_text(Vector2(right, 134), str(mission["title"]), 15, AMBER, HORIZONTAL_ALIGNMENT_RIGHT)
		_text(Vector2(right, 152), "%d s left" % ceili(float(mission["left_s"])), 13, DIM, HORIZONTAL_ALIGNMENT_RIGHT)


func _draw_markers() -> void:
	var from: Vector3 = hero.global_position if is_instance_valid(hero) else Vector3.ZERO
	if int(mission.get("type", -1)) >= 0:
		var spot: Array = _project((mission["at"] as Vector3) + Vector3.UP * 5.0)
		if not spot.is_empty():
			_diamond(spot[0], 9.0, AMBER)
			_text((spot[0] as Vector2) + Vector2(0, 28), "%d m" % int(from.distance_to(mission["at"])), 13, AMBER, HORIZONTAL_ALIGNMENT_CENTER)
	for ping: Dictionary in _pings:
		var spot: Array = _project(ping["at"])
		if spot.is_empty():
			continue
		var color: Color = Color(TEAL, minf(1.0, ping["left"]))
		draw_arc(spot[0], 10.0 + 8.0 * fmod(_time, 1.0), 0, TAU, 24, Color(color, 1.0 - fmod(_time, 1.0)), 2.0, true)
		draw_circle(spot[0], 4.0, color)
		_text((spot[0] as Vector2) + Vector2(0, -18), PING_NAMES[clampi(int(ping["kind"]), 0, 5)], 13, color, HORIZONTAL_ALIGNMENT_CENTER)
	if not is_instance_valid(hero):
		return
	for other: Node in get_tree().get_nodes_in_group("heroes"):
		if other != hero and not bool(other.call("is_eliminated")):
			var mate: Node3D = other as Node3D
			var spot: Array = _project(mate.global_position + Vector3.UP * 2.4)
			if not spot.is_empty():
				draw_colored_polygon(PackedVector2Array([spot[0], (spot[0] as Vector2) + Vector2(-6, -9), (spot[0] as Vector2) + Vector2(6, -9)]), TEAL)
				if bool(spot[1]) and from.distance_to(mate.global_position) <= GameConfig.num("cooked_ui.nameplate_range_m", 60.0):
					_draw_nameplate(spot[0], mate as PetrelHero)
	var core: Node3D = hero.get_power_core_node()
	if core != null:
		var spot: Array = _project(core.global_position)
		if not spot.is_empty():
			_diamond(spot[0], 10.0 + 3.0 * sin(_time * 8.0), RED, 3.0)
			_text((spot[0] as Vector2) + Vector2(0, 28), "POWER CORE", 13, RED, HORIZONTAL_ALIGNMENT_CENTER)
	if hero.get_combat().is_sensing():
		_draw_weak_points(from)
	for target: Node3D in hero.get_combat().get_locks():
		if not is_instance_valid(target):
			continue
		var spot: Array = _project(Fx.center(target))
		if not spot.is_empty() and bool(spot[1]):
			_diamond(spot[0], 15.0 + 2.0 * sin(_time * 12.0), RED, 2.5)
			_diamond(spot[0], 4.0, RED, 2.0)


## Reflex Overdrive: seals and hearts of titans, and foes ready for a finisher.
func _draw_weak_points(from: Vector3) -> void:
	var spots: Array[Vector3] = []
	for titan: Node in get_tree().get_nodes_in_group("boss"):
		spots.append_array((titan as BossBase).get_weak_points())
	for foe: Node3D in Fx.near(get_tree(), &"enemies", from, 50.0):
		if bool(foe.call("is_finishable")):
			spots.append(Fx.center(foe))
	for at: Vector3 in spots:
		var spot: Array = _project(at)
		if not spot.is_empty() and bool(spot[1]):
			_diamond(spot[0], 12.0 + 3.0 * sin(_time * 10.0), AMBER, 3.0)


func _draw_vitals() -> void:
	var a: float = _hud_alpha
	var y: float = size.y - 62.0
	var hp: float = hero.get_hp() / maxf(1.0, hero.get_max_hp())
	var hull: Color = Color(BONE if hp > 0.35 else RED, a)
	_text(Vector2(46, y - 14), str(ceili(hero.get_hp())), 34, hull)
	_text(Vector2(126, y - 14), hero.get_kit().display_name.to_upper() if hero.is_armored() else "DOWNED", 13, Color(DIM if hero.is_armored() else RED, a))
	_bar(Vector2(40, y), Vector2(260, 11), hp, hull, _hp_lag, 6)
	_bar(Vector2(36, y + 16), Vector2(260, 5), hero.get_shield() / HeroCombat.SHIELD_MAX, Color(TEAL, a))
	_bar(Vector2(32, y + 25), Vector2(260, 5), hero.get_energy() * 0.01, Color(AMBER, a))
	var right: float = size.x - 40.0
	if hero.is_armored():
		_draw_arsenal(right, y)
	if hero.is_flying():
		_text(Vector2(right, y - 80), "%d" % int(speed), 30, BONE, HORIZONTAL_ALIGNMENT_RIGHT)
		_text(Vector2(right - 74, y - 80), "M/S   ALT %d" % int(altitude), 13, DIM, HORIZONTAL_ALIGNMENT_RIGHT)


## Weapon slots, what the mouse does with the chosen one, the stance, and the clocks of Q, E and R.
func _draw_arsenal(right: float, y: float) -> void:
	var kit: HeroKitResource = hero.get_kit()
	var combat: HeroCombat = hero.get_combat()
	if combat.is_command_open():
		var lines: Array[String] = combat.get_command_lines()
		_text(Vector2(right, y - 62), combat.get_command_title(), 13, TEAL, HORIZONTAL_ALIGNMENT_RIGHT)
		for i: int in lines.size():
			_text(Vector2(right, y - 40 + i * 20), "%s   %d" % [lines[i], i + 1], 15, BONE, HORIZONTAL_ALIGNMENT_RIGHT)
		return
	var a: float = _hud_alpha
	for i: int in 3:
		var on: bool = combat.weapon == i
		var x: float = right - 334.0 + i * 114.0
		_bar(Vector2(x, y + 4), Vector2(102, 4), 1.0, Color(AMBER, a) if on else Color(BONE, 0.2 * a))
		_text(Vector2(x, y - 3), "%d  %s" % [i + 1, kit.weapon_names[i]], 13, Color(AMBER, a) if on else Color(DIM, a))
	_text(Vector2(right, y - 24), kit.weapon_modes[combat.weapon], 13, Color(BONE, a), HORIZONTAL_ALIGNMENT_RIGHT)
	var stance: String = kit.stance_names[combat.suit_mode]
	if combat.get_cooldown("z") > 0.0:
		stance += "  %d" % ceili(combat.get_cooldown("z"))
	_text(Vector2(right, y - 44), "Z  %s" % stance, 13, Color(TEAL, a), HORIZONTAL_ALIGNMENT_RIGHT)
	for i: int in 3:
		var left: float = combat.get_cooldown(ABILITY_KEYS[i].to_lower())
		var x: float = right - 334.0 + i * 114.0
		var label: String = "%s  %s" % [ABILITY_KEYS[i], kit.ability_names[i]] if left <= 0.0 else "%s  %.1f" % [ABILITY_KEYS[i], left]
		_text(Vector2(x, y + 28), label, 12, Color(BONE if left <= 0.0 else DIM, a))
	if combat.prism_left > 0.0:
		_text(Vector2(right, y - 64), "PRISM SPLIT %d" % ceili(combat.prism_left), 13, TEAL, HORIZONTAL_ALIGNMENT_RIGHT)


func _draw_reticle() -> void:
	var c: Vector2 = size * 0.5
	if is_glitching():
		var px: float = GameConfig.num("cooked_ui.wobble_px", 3.0)
		c += Vector2(sin(_time * 6.1), cos(_time * 4.7)) * px * (0.5 + _pulse())
	var combat: HeroCombat = hero.get_combat()
	var heat: float = hero.get_heat() * 0.01
	var hot: Color = AMBER.lerp(RED, smoothstep(0.55, 1.0, heat))
	if combat.is_overdriven():
		hot = Color(1.0, 0.9, 0.55)
	_arc(c, 46.0, PI * 1.22, PI * 0.78, hero.get_energy() * 0.01, BONE)
	_arc(c, 46.0, -PI * 0.22, PI * 0.22, heat, hot)
	draw_circle(c, 1.8, BONE)
	var gap: float = 8.0 + 7.0 * kick + (5.0 if hero.get_movement_state() == GameTypes.MovementState.FLIGHT_BOOST else 0.0)
	for i: int in 3:
		var dir: Vector2 = Vector2.UP.rotated(i * TAU / 3.0)
		draw_line(c + dir * gap, c + dir * (gap + 7.0), Color(BONE, 0.9), 2.0, true)
	var note: String = ""
	match hero.get_movement_state():
		GameTypes.MovementState.ICING_STALL:
			note = "ICED UP: SLAM [E] OR VENT [R]"
		GameTypes.MovementState.DOWNED:
			var resp: MortalRespawn = hero.get_mortal_respawn()
			if resp != null and resp.is_respawning():
				note = "RESPAWNING IN %d S" % ceili(resp.get_respawn_left())
			elif resp != null and resp.get_downed_left() > 0.0:
				note = "DOWNED: CRAWL TO COVER (%d S)" % ceili(resp.get_downed_left())
	if hero.is_tethered():
		note = "HARPOONED: ROLL [ALT]"
	elif combat.is_overdriven():
		note = "STORM-CHARGED 150%" if combat.is_storm_charged() else "OVERDRIVE"
	if not note.is_empty():
		_text(c + Vector2(0, 92), note, 17, Color(hot, 0.7 + 0.3 * sin(_time * 9.0)), HORIZONTAL_ALIGNMENT_CENTER)


func _draw_boss() -> void:
	var width: float = minf(720.0, size.x * 0.5)
	var at: Vector2 = Vector2((size.x - width) * 0.5, 122.0)
	_text(Vector2(size.x * 0.5, at.y - 8), boss_name.to_upper(), 20, BONE, HORIZONTAL_ALIGNMENT_CENTER)
	_bar(at, Vector2(width, 14), boss_hp / boss_max, RED, _boss_lag, 10)
	for i: int in 4:
		var pip: Vector2 = Vector2(size.x * 0.5 + (i - 1.5) * 26.0, at.y + 30)
		if i < boss_plates:
			_diamond(pip, 7.0, TEAL, 3.0)
		else:
			_diamond(pip, 7.0, Color(BONE, 0.2), 1.5)
	if not second_boss.is_empty():
		_text(Vector2(at.x + width, at.y + 34), str(second_boss[0]).to_upper(), 13, DIM, HORIZONTAL_ALIGNMENT_RIGHT)
		_bar(Vector2(at.x + width - 220.0, at.y + 40), Vector2(216, 6), float(second_boss[1]), RED)
	if meltdown > 0.0:
		_text(Vector2(size.x * 0.5, at.y + 66), "MELTDOWN %d" % ceili(meltdown), 28, Color(RED, 0.75 + 0.25 * sin(_time * 7.0)), HORIZONTAL_ALIGNMENT_CENTER)
