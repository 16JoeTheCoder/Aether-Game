class_name IconKit
extends RefCounted

## One consistent ink / parchment / amber / teal icon set, drawn procedurally into cached ImageTextures.
## Glyphs are signed-distance shapes evaluated per pixel with 1px analytic antialiasing, so the set needs
## no external files, no scene tree and no runtime allocations after the first request.

const INK: Color = Color(0.045, 0.058, 0.078, 1.0)
const INK_DEEP: Color = Color(0.018, 0.025, 0.038, 1.0)
const PARCHMENT: Color = Color(0.93, 0.9, 0.82, 1.0)
const TEAL: Color = Color(0.45, 0.93, 0.86, 1.0)
const CARD_PATH: String = "res://data/hero_cards.json"

## Every icon id this kit can draw: 23 ability icons, 4 stat icons, 10 map/world icons, 10 UI/status icons.
const ALL_ICONS: Array[String] = [
	# Abilities (23)
	"petrel_repulsor",
	"petrel_missiles",
	"petrel_keel_beam",
	"petrel_nova",
	"petrel_unibooster",
	"tempest_hammer",
	"tempest_fissure",
	"tempest_storm_strike",
	"tempest_throw",
	"tempest_stormcall",
	"tempest_odinforce",
	"skein_web_line",
	"skein_web_strike",
	"skein_web_blitz",
	"ringwright_volley",
	"ringwright_saw",
	"ringwright_barrage",
	"rootcaller_boulder",
	"rootcaller_snare",
	"rootcaller_rootquake",
	"hexhand_cards",
	"hexhand_staff",
	"hexhand_wild_storm",
	# Role / stats (4)
	"stat_damage",
	"stat_aoe",
	"stat_mobility",
	"stat_toughness",
	# Map & world (10)
	"map_village",
	"map_settlement",
	"map_outpost",
	"map_airfield",
	"map_boss_active",
	"map_boss_sealed",
	"map_boss_unknown",
	"map_boss_beaten",
	"map_plane",
	"map_poi",
	# UI / status (10)
	"ui_skull",
	"ui_save",
	"ui_party",
	"ui_ult_ready",
	"ui_shield",
	"ui_aether",
	"ui_stability",
	"ui_play",
	"ui_sandbox",
	"ui_settings",
]

static var _cache: Dictionary = {}
static var _cards: Array[Dictionary] = []
static var _cards_loaded: bool = false


# --- Public API -----------------------------------------------------------------------------------

static func get_icon(icon_id: String, tint: Color = Color(0.98, 0.86, 0.56), size: int = 36) -> Texture2D:
	var px: int = clampi(size, 16, 128)
	var key: int = (px << 32) | int(tint.to_rgba32())
	var bucket: Dictionary = _cache.get(icon_id, {}) as Dictionary
	if bucket.has(key):
		return bucket[key] as Texture2D
	var image: Image = _bake(icon_id, tint, px)
	var texture: ImageTexture = ImageTexture.create_from_image(image)
	bucket[key] = texture
	_cache[icon_id] = bucket
	return texture


static func has_icon(icon_id: String) -> bool:
	return ALL_ICONS.has(icon_id)


static func list_icons() -> PackedStringArray:
	var out: PackedStringArray = PackedStringArray()
	for icon_id: String in ALL_ICONS:
		out.append(icon_id)
	return out


static func load_hero_cards() -> Array[Dictionary]:
	if not _cards_loaded:
		_read_cards()
	var out: Array[Dictionary] = []
	for card: Dictionary in _cards:
		out.append(card)
	return out


static func get_hero_card(index: int) -> Dictionary:
	var cards: Array[Dictionary] = load_hero_cards()
	for card: Dictionary in cards:
		if int(card.get("index", -1)) == index:
			return card
	if index >= 0 and index < cards.size():
		return cards[index]
	return {}


# --- Hero cards -----------------------------------------------------------------------------------

static func _read_cards() -> void:
	_cards_loaded = true
	_cards.clear()
	if not FileAccess.file_exists(CARD_PATH):
		push_warning("IconKit: missing %s" % CARD_PATH)
		return
	var file: FileAccess = FileAccess.open(CARD_PATH, FileAccess.READ)
	if file == null:
		push_warning("IconKit: cannot read %s" % CARD_PATH)
		return
	var parsed: Variant = JSON.parse_string(file.get_as_text())
	var raw: Array = []
	if parsed is Dictionary:
		var holder: Dictionary = parsed as Dictionary
		var list_variant: Variant = holder.get("heroes", [])
		if list_variant is Array:
			raw = list_variant as Array
	elif parsed is Array:
		raw = parsed as Array
	else:
		push_warning("IconKit: invalid JSON in %s" % CARD_PATH)
		return
	var by_index: Dictionary = {}
	for entry: Variant in raw:
		if entry is Dictionary:
			var card: Dictionary = entry as Dictionary
			by_index[int(card.get("index", by_index.size()))] = card
	var keys: Array = by_index.keys()
	keys.sort()
	for key: Variant in keys:
		_cards.append(by_index[key] as Dictionary)


# --- Rasterizer -----------------------------------------------------------------------------------

static func _bake(icon_id: String, tint: Color, size: int) -> Image:
	var data: PackedByteArray = PackedByteArray()
	data.resize(size * size * 4)
	var fscale: float = float(size)
	for y: int in size:
		for x: int in size:
			var u: float = (float(x) + 0.5) / fscale
			var v: float = (float(y) + 0.5) / fscale
			var badge: float = _box(u, v, 0.5, 0.5, 0.46, 0.46, 0.13)
			var cov: float = clampf(0.5 - badge * fscale, 0.0, 1.0)
			var col: Color = Color(0.0, 0.0, 0.0, 0.0)
			if cov > 0.0:
				var shade: float = clampf(1.0 - v * 1.1, 0.0, 1.0)
				var bg: Color = INK_DEEP.lerp(INK, shade)
				col = Color(bg.r, bg.g, bg.b, cov)
				var frame: float = absf(_box(u, v, 0.5, 0.5, 0.412, 0.412, 0.10)) - 0.015
				col = _put(col, frame, Color(PARCHMENT.r, PARCHMENT.g, PARCHMENT.b, 0.38), fscale)
				col = _draw_glyph(icon_id, u, v, tint, fscale, col)
			var o: int = (y * size + x) * 4
			data[o] = clampi(int(roundf(col.r * 255.0)), 0, 255)
			data[o + 1] = clampi(int(roundf(col.g * 255.0)), 0, 255)
			data[o + 2] = clampi(int(roundf(col.b * 255.0)), 0, 255)
			data[o + 3] = clampi(int(roundf(col.a * 255.0)), 0, 255)
	return Image.create_from_data(size, size, false, Image.FORMAT_RGBA8, data)


static func _put(base: Color, sdf: float, src: Color, px: float) -> Color:
	var a: float = clampf(0.5 - sdf * px, 0.0, 1.0) * src.a
	if a <= 0.0:
		return base
	var out_a: float = a + base.a * (1.0 - a)
	if out_a <= 0.0:
		return Color(0.0, 0.0, 0.0, 0.0)
	var k: float = base.a * (1.0 - a)
	return Color(
		(src.r * a + base.r * k) / out_a,
		(src.g * a + base.g * k) / out_a,
		(src.b * a + base.b * k) / out_a,
		out_a
	)


# --- Signed-distance primitives -------------------------------------------------------------------

static func _circle(x: float, y: float, cx: float, cy: float, r: float) -> float:
	var dx: float = x - cx
	var dy: float = y - cy
	return sqrt(dx * dx + dy * dy) - r


static func _ring(x: float, y: float, cx: float, cy: float, r: float, t: float) -> float:
	var dx: float = x - cx
	var dy: float = y - cy
	return absf(sqrt(dx * dx + dy * dy) - r) - t * 0.5


static func _box(x: float, y: float, cx: float, cy: float, hx: float, hy: float, rad: float = 0.0) -> float:
	var qx: float = absf(x - cx) - hx + rad
	var qy: float = absf(y - cy) - hy + rad
	var ox: float = maxf(qx, 0.0)
	var oy: float = maxf(qy, 0.0)
	return sqrt(ox * ox + oy * oy) + minf(maxf(qx, qy), 0.0) - rad


static func _rbox(x: float, y: float, cx: float, cy: float, hx: float, hy: float, ang: float, rad: float = 0.0) -> float:
	var dx: float = x - cx
	var dy: float = y - cy
	var ca: float = cos(ang)
	var sa: float = sin(ang)
	var lx: float = dx * ca + dy * sa
	var ly: float = -dx * sa + dy * ca
	var qx: float = absf(lx) - hx + rad
	var qy: float = absf(ly) - hy + rad
	var ox: float = maxf(qx, 0.0)
	var oy: float = maxf(qy, 0.0)
	return sqrt(ox * ox + oy * oy) + minf(maxf(qx, qy), 0.0) - rad


static func _seg_raw(x: float, y: float, ax: float, ay: float, bx: float, by: float) -> float:
	var pax: float = x - ax
	var pay: float = y - ay
	var bax: float = bx - ax
	var bay: float = by - ay
	var denom: float = bax * bax + bay * bay
	var h: float = clampf((pax * bax + pay * bay) / maxf(denom, 0.000001), 0.0, 1.0)
	var dx: float = pax - bax * h
	var dy: float = pay - bay * h
	return sqrt(dx * dx + dy * dy)


static func _seg(x: float, y: float, ax: float, ay: float, bx: float, by: float, t: float) -> float:
	return _seg_raw(x, y, ax, ay, bx, by) - t * 0.5


static func _tri(x: float, y: float, ax: float, ay: float, bx: float, by: float, cx: float, cy: float) -> float:
	var d: float = minf(_seg_raw(x, y, ax, ay, bx, by), minf(_seg_raw(x, y, bx, by, cx, cy), _seg_raw(x, y, cx, cy, ax, ay)))
	var c1: float = (bx - ax) * (y - ay) - (by - ay) * (x - ax)
	var c2: float = (cx - bx) * (y - by) - (cy - by) * (x - bx)
	var c3: float = (ax - cx) * (y - cy) - (ay - cy) * (x - cx)
	var inside: bool = (c1 >= 0.0 and c2 >= 0.0 and c3 >= 0.0) or (c1 <= 0.0 and c2 <= 0.0 and c3 <= 0.0)
	return -d if inside else d


static func _rhombus(x: float, y: float, cx: float, cy: float, rx: float, ry: float) -> float:
	var px: float = absf(x - cx)
	var py: float = absf(y - cy)
	var dd: float = rx * rx + ry * ry
	var h: float = clampf(((rx - 2.0 * px) * rx - (ry - 2.0 * py) * ry) / maxf(dd, 0.000001), -1.0, 1.0)
	var qx: float = px - 0.5 * rx * (1.0 - h)
	var qy: float = py - 0.5 * ry * (1.0 + h)
	var d: float = sqrt(qx * qx + qy * qy)
	var side: float = px * ry + py * rx - rx * ry
	return d * (-1.0 if side < 0.0 else 1.0)


static func _shield(x: float, y: float, cx: float, cy: float, w: float, top: float, mid: float, tip: float) -> float:
	var l: float = cx - w
	var r: float = cx + w
	var d: float = _tri(x, y, cx, cy, l, top, r, top)
	d = minf(d, _tri(x, y, cx, cy, r, top, r, mid))
	d = minf(d, _tri(x, y, cx, cy, r, mid, cx, tip))
	d = minf(d, _tri(x, y, cx, cy, cx, tip, l, mid))
	d = minf(d, _tri(x, y, cx, cy, l, mid, l, top))
	return d


static func _rock(x: float, y: float) -> float:
	var d: float = _tri(x, y, 0.50, 0.44, 0.50, 0.20, 0.66, 0.27)
	d = minf(d, _tri(x, y, 0.50, 0.44, 0.66, 0.27, 0.76, 0.44))
	d = minf(d, _tri(x, y, 0.50, 0.44, 0.76, 0.44, 0.66, 0.60))
	d = minf(d, _tri(x, y, 0.50, 0.44, 0.66, 0.60, 0.46, 0.64))
	d = minf(d, _tri(x, y, 0.50, 0.44, 0.46, 0.64, 0.32, 0.56))
	d = minf(d, _tri(x, y, 0.50, 0.44, 0.32, 0.56, 0.25, 0.39))
	d = minf(d, _tri(x, y, 0.50, 0.44, 0.25, 0.39, 0.35, 0.26))
	d = minf(d, _tri(x, y, 0.50, 0.44, 0.35, 0.26, 0.50, 0.20))
	return d


static func _spiral(x: float, y: float) -> float:
	var d: float = _seg(x, y, 0.28, 0.26, 0.52, 0.16, 0.055)
	d = minf(d, _seg(x, y, 0.52, 0.16, 0.76, 0.28, 0.055))
	d = minf(d, _seg(x, y, 0.76, 0.28, 0.84, 0.52, 0.055))
	d = minf(d, _seg(x, y, 0.84, 0.52, 0.70, 0.72, 0.055))
	d = minf(d, _seg(x, y, 0.70, 0.72, 0.44, 0.78, 0.055))
	d = minf(d, _seg(x, y, 0.44, 0.78, 0.24, 0.60, 0.055))
	d = minf(d, _seg(x, y, 0.24, 0.60, 0.26, 0.38, 0.055))
	d = minf(d, _seg(x, y, 0.26, 0.38, 0.48, 0.30, 0.055))
	d = minf(d, _seg(x, y, 0.48, 0.30, 0.64, 0.44, 0.055))
	d = minf(d, _seg(x, y, 0.64, 0.44, 0.58, 0.62, 0.055))
	d = minf(d, _seg(x, y, 0.58, 0.62, 0.42, 0.60, 0.055))
	return d


static func _question_curve(x: float, y: float) -> float:
	var d: float = _seg(x, y, 0.38, 0.36, 0.44, 0.26, 0.08)
	d = minf(d, _seg(x, y, 0.44, 0.26, 0.56, 0.24, 0.08))
	d = minf(d, _seg(x, y, 0.56, 0.24, 0.64, 0.32, 0.08))
	d = minf(d, _seg(x, y, 0.64, 0.32, 0.61, 0.43, 0.08))
	d = minf(d, _seg(x, y, 0.61, 0.43, 0.50, 0.50, 0.08))
	d = minf(d, _seg(x, y, 0.50, 0.50, 0.50, 0.57, 0.08))
	return d


static func _pulse_line(x: float, y: float) -> float:
	var d: float = _seg(x, y, 0.25, 0.52, 0.40, 0.52, 0.042)
	d = minf(d, _seg(x, y, 0.40, 0.52, 0.45, 0.40, 0.042))
	d = minf(d, _seg(x, y, 0.45, 0.40, 0.54, 0.64, 0.042))
	d = minf(d, _seg(x, y, 0.54, 0.64, 0.60, 0.52, 0.042))
	d = minf(d, _seg(x, y, 0.60, 0.52, 0.75, 0.52, 0.042))
	return d


static func _missile(c: Color, x: float, y: float, ox: float, oy: float, tint: Color, px: float) -> Color:
	var sx: float = 0.42 + ox
	var sy: float = 0.62 + oy
	var ex: float = sx + 0.127
	var ey: float = sy - 0.127
	var out: Color = _put(c, _seg(x, y, sx - 0.085, sy + 0.085, sx, sy, 0.045), PARCHMENT, px)
	out = _put(out, _seg(x, y, sx, sy, ex, ey, 0.085), tint, px)
	out = _put(out, _tri(x, y, ex + 0.060, ey - 0.060, ex - 0.046, ey - 0.046, ex + 0.046, ey + 0.046), tint, px)
	return out


# --- Glyphs ---------------------------------------------------------------------------------------

static func _draw_glyph(icon_id: String, x: float, y: float, tint: Color, px: float, base: Color) -> Color:
	var c: Color = base
	var dim: Color = Color(tint.r, tint.g, tint.b, 0.75)
	var mid: Color = tint.darkened(0.25)
	var dark: Color = tint.darkened(0.5)
	match icon_id:
		"petrel_repulsor":
			c = _put(c, _box(x, y, 0.34, 0.56, 0.10, 0.15, 0.05), tint, px)
			c = _put(c, _ring(x, y, 0.34, 0.56, 0.065, 0.035), INK, px)
			c = _put(c, _circle(x, y, 0.34, 0.56, 0.03), PARCHMENT, px)
			c = _put(c, _seg(x, y, 0.46, 0.49, 0.78, 0.34, 0.055), tint, px)
			c = _put(c, _seg(x, y, 0.46, 0.56, 0.84, 0.56, 0.055), tint, px)
			c = _put(c, _seg(x, y, 0.46, 0.63, 0.78, 0.78, 0.055), tint, px)
		"petrel_missiles":
			c = _missile(c, x, y, -0.105, -0.105, tint, px)
			c = _missile(c, x, y, 0.0, 0.0, tint, px)
			c = _missile(c, x, y, 0.105, 0.105, tint, px)
		"petrel_nova":
			c = _put(c, _ring(x, y, 0.5, 0.5, 0.33, 0.045), tint, px)
			c = _put(c, _ring(x, y, 0.5, 0.5, 0.21, 0.03), dim, px)
			c = _put(c, _circle(x, y, 0.5, 0.5, 0.10), tint, px)
			c = _put(c, _circle(x, y, 0.5, 0.5, 0.05), PARCHMENT, px)
		"petrel_unibooster":
			c = _put(c, _seg(x, y, 0.16, 0.84, 0.40, 0.60, 0.09), dim, px)
			c = _put(c, _ring(x, y, 0.42, 0.58, 0.20, 0.05), tint, px)
			c = _put(c, _seg(x, y, 0.42, 0.58, 0.82, 0.18, 0.06), PARCHMENT, px)
			c = _put(c, _seg(x, y, 0.82, 0.18, 0.58, 0.20, 0.05), tint, px)
			c = _put(c, _seg(x, y, 0.82, 0.18, 0.80, 0.42, 0.05), tint, px)
		"petrel_keel_beam":
			c = _put(c, _seg(x, y, 0.22, 0.78, 0.70, 0.30, 0.20), dim, px)
			c = _put(c, _seg(x, y, 0.22, 0.78, 0.70, 0.30, 0.10), tint, px)
			c = _put(c, _seg(x, y, 0.22, 0.78, 0.70, 0.30, 0.035), PARCHMENT, px)
			c = _put(c, _circle(x, y, 0.22, 0.78, 0.075), tint, px)
			c = _put(c, _circle(x, y, 0.22, 0.78, 0.035), PARCHMENT, px)
			c = _put(c, _seg(x, y, 0.70, 0.16, 0.70, 0.44, 0.045), tint, px)
			c = _put(c, _seg(x, y, 0.56, 0.30, 0.84, 0.30, 0.045), tint, px)
		"tempest_hammer":
			c = _put(c, _seg(x, y, 0.24, 0.78, 0.62, 0.40, 0.07), tint, px)
			c = _put(c, _circle(x, y, 0.24, 0.78, 0.05), PARCHMENT, px)
			c = _put(c, _rbox(x, y, 0.64, 0.36, 0.17, 0.085, 0.785398, 0.03), tint, px)
			c = _put(c, _rbox(x, y, 0.64, 0.36, 0.03, 0.09, 0.785398), INK, px)
		"tempest_fissure":
			c = _put(c, _seg(x, y, 0.60, 0.16, 0.42, 0.44, 0.075), tint, px)
			c = _put(c, _seg(x, y, 0.42, 0.44, 0.54, 0.46, 0.075), tint, px)
			c = _put(c, _seg(x, y, 0.54, 0.46, 0.46, 0.74, 0.075), tint, px)
			c = _put(c, _seg(x, y, 0.46, 0.74, 0.26, 0.84, 0.05), tint, px)
			c = _put(c, _seg(x, y, 0.46, 0.74, 0.66, 0.84, 0.05), tint, px)
			c = _put(c, _seg(x, y, 0.16, 0.84, 0.26, 0.84, 0.045), PARCHMENT, px)
			c = _put(c, _seg(x, y, 0.66, 0.84, 0.84, 0.84, 0.045), PARCHMENT, px)
			c = _put(c, _seg(x, y, 0.26, 0.66, 0.17, 0.58, 0.04), PARCHMENT, px)
			c = _put(c, _seg(x, y, 0.74, 0.64, 0.84, 0.58, 0.04), PARCHMENT, px)
		"tempest_storm_strike":
			c = _put(c, _seg(x, y, 0.50, 0.16, 0.50, 0.58, 0.14), dim, px)
			c = _put(c, _seg(x, y, 0.50, 0.16, 0.50, 0.58, 0.07), tint, px)
			c = _put(c, _tri(x, y, 0.50, 0.80, 0.34, 0.56, 0.66, 0.56), tint, px)
			c = _put(c, minf(_seg(x, y, 0.28, 0.82, 0.40, 0.86, 0.04), _seg(x, y, 0.60, 0.86, 0.72, 0.82, 0.04)), PARCHMENT, px)
			c = _put(c, _seg(x, y, 0.26, 0.66, 0.16, 0.66, 0.045), tint, px)
			c = _put(c, _seg(x, y, 0.74, 0.66, 0.84, 0.66, 0.045), tint, px)
			c = _put(c, _seg(x, y, 0.28, 0.46, 0.18, 0.38, 0.045), tint, px)
			c = _put(c, _seg(x, y, 0.72, 0.46, 0.82, 0.38, 0.045), tint, px)
		"tempest_throw":
			# The hammer on its way, three speed lines behind it.
			c = _put(c, _seg(x, y, 0.44, 0.58, 0.64, 0.38, 0.06), tint, px)
			c = _put(c, _rbox(x, y, 0.68, 0.34, 0.16, 0.08, 0.785398, 0.03), tint, px)
			c = _put(c, _rbox(x, y, 0.68, 0.34, 0.028, 0.085, 0.785398), INK, px)
			c = _put(c, _seg(x, y, 0.14, 0.72, 0.30, 0.56, 0.045), PARCHMENT, px)
			c = _put(c, _seg(x, y, 0.22, 0.84, 0.40, 0.66, 0.045), PARCHMENT, px)
			c = _put(c, _seg(x, y, 0.36, 0.86, 0.50, 0.72, 0.045), PARCHMENT, px)
		"tempest_stormcall":
			# A cloud, and a bolt that forks to three foes.
			c = _put(c, minf(_circle(x, y, 0.36, 0.28, 0.12), minf(_circle(x, y, 0.52, 0.23, 0.14), _circle(x, y, 0.67, 0.29, 0.11))), dim, px)
			c = _put(c, _seg(x, y, 0.52, 0.36, 0.42, 0.54, 0.06), tint, px)
			c = _put(c, _seg(x, y, 0.42, 0.54, 0.54, 0.56, 0.06), tint, px)
			c = _put(c, _seg(x, y, 0.54, 0.56, 0.48, 0.80, 0.055), tint, px)
			c = _put(c, _seg(x, y, 0.42, 0.54, 0.20, 0.76, 0.04), tint, px)
			c = _put(c, _seg(x, y, 0.54, 0.56, 0.80, 0.74, 0.04), tint, px)
			c = _put(c, minf(_circle(x, y, 0.20, 0.79, 0.05), minf(_circle(x, y, 0.48, 0.83, 0.05), _circle(x, y, 0.80, 0.78, 0.05))), PARCHMENT, px)
		"tempest_odinforce":
			# The helmet: dome, nose guard and two horns.
			c = _put(c, minf(_seg(x, y, 0.28, 0.46, 0.14, 0.34, 0.07), _seg(x, y, 0.14, 0.34, 0.16, 0.14, 0.045)), PARCHMENT, px)
			c = _put(c, minf(_seg(x, y, 0.72, 0.46, 0.86, 0.34, 0.07), _seg(x, y, 0.86, 0.34, 0.84, 0.14, 0.045)), PARCHMENT, px)
			c = _put(c, _circle(x, y, 0.50, 0.46, 0.23), tint, px)
			c = _put(c, _box(x, y, 0.50, 0.68, 0.23, 0.14, 0.03), tint, px)
			c = _put(c, _box(x, y, 0.38, 0.64, 0.075, 0.05, 0.02), INK, px)
			c = _put(c, _box(x, y, 0.62, 0.64, 0.075, 0.05, 0.02), INK, px)
			c = _put(c, _box(x, y, 0.50, 0.80, 0.07, 0.10, 0.02), INK, px)
			c = _put(c, _seg(x, y, 0.50, 0.24, 0.50, 0.70, 0.03), dark, px)
		"skein_web_line":
			# Corner spiderweb: three radial strands + two curved cross-threads, with a taut web line to it.
			c = _put(c, _seg(x, y, 0.84, 0.16, 0.38, 0.16, 0.04), tint, px)
			c = _put(c, _seg(x, y, 0.84, 0.16, 0.50, 0.50, 0.04), tint, px)
			c = _put(c, _seg(x, y, 0.84, 0.16, 0.84, 0.64, 0.04), tint, px)
			c = _put(c, minf(_seg(x, y, 0.58, 0.16, 0.656, 0.344, 0.038), _seg(x, y, 0.656, 0.344, 0.84, 0.42, 0.038)), tint, px)
			c = _put(c, minf(_seg(x, y, 0.44, 0.16, 0.557, 0.443, 0.038), _seg(x, y, 0.557, 0.443, 0.84, 0.56, 0.038)), tint, px)
			c = _put(c, _seg(x, y, 0.18, 0.82, 0.54, 0.46, 0.065), tint, px)
			c = _put(c, _seg(x, y, 0.28, 0.72, 0.46, 0.54, 0.02), PARCHMENT, px)
		"skein_web_strike":
			c = _put(c, _seg(x, y, 0.16, 0.40, 0.32, 0.40, 0.045), PARCHMENT, px)
			c = _put(c, _seg(x, y, 0.14, 0.50, 0.30, 0.50, 0.055), PARCHMENT, px)
			c = _put(c, _seg(x, y, 0.16, 0.60, 0.32, 0.60, 0.045), PARCHMENT, px)
			c = _put(c, _circle(x, y, 0.58, 0.50, 0.15), tint, px)
			c = _put(c, _tri(x, y, 0.86, 0.50, 0.68, 0.40, 0.68, 0.60), tint, px)
			c = _put(c, _tri(x, y, 0.58, 0.14, 0.49, 0.40, 0.67, 0.40), tint, px)
			c = _put(c, _tri(x, y, 0.58, 0.86, 0.49, 0.60, 0.67, 0.60), tint, px)
			c = _put(c, _tri(x, y, 0.40, 0.50, 0.52, 0.42, 0.52, 0.58), dim, px)
			c = _put(c, _tri(x, y, 0.44, 0.20, 0.50, 0.40, 0.58, 0.30), dim, px)
			c = _put(c, _tri(x, y, 0.76, 0.80, 0.58, 0.70, 0.68, 0.60), dim, px)
			c = _put(c, _circle(x, y, 0.58, 0.50, 0.055), INK, px)
			c = _put(c, _circle(x, y, 0.58, 0.50, 0.025), PARCHMENT, px)
		"skein_web_blitz":
			c = _put(c, _ring(x, y, 0.50, 0.50, 0.22, 0.04), PARCHMENT, px)
			c = _put(c, _seg(x, y, 0.50, 0.16, 0.50, 0.84, 0.05), tint, px)
			c = _put(c, _seg(x, y, 0.16, 0.50, 0.84, 0.50, 0.05), tint, px)
			c = _put(c, _seg(x, y, 0.26, 0.26, 0.74, 0.74, 0.045), dim, px)
			c = _put(c, _seg(x, y, 0.74, 0.26, 0.26, 0.74, 0.045), dim, px)
			c = _put(c, _circle(x, y, 0.50, 0.50, 0.09), INK, px)
			c = _put(c, _circle(x, y, 0.50, 0.50, 0.055), tint, px)
		"ringwright_volley":
			c = _put(c, _ring(x, y, 0.50, 0.28, 0.11, 0.055), tint, px)
			c = _put(c, _ring(x, y, 0.30, 0.62, 0.11, 0.055), tint, px)
			c = _put(c, _ring(x, y, 0.70, 0.62, 0.11, 0.055), tint, px)
			c = _put(c, _circle(x, y, 0.50, 0.28, 0.028), PARCHMENT, px)
			c = _put(c, _circle(x, y, 0.30, 0.62, 0.028), PARCHMENT, px)
			c = _put(c, _circle(x, y, 0.70, 0.62, 0.028), PARCHMENT, px)
			c = _put(c, _seg(x, y, 0.42, 0.74, 0.42, 0.82, 0.035), PARCHMENT, px)
			c = _put(c, _seg(x, y, 0.58, 0.74, 0.58, 0.82, 0.035), PARCHMENT, px)
		"ringwright_saw":
			c = _put(c, _ring(x, y, 0.50, 0.50, 0.22, 0.08), tint, px)
			c = _put(c, _ring(x, y, 0.50, 0.50, 0.12, 0.035), PARCHMENT, px)
			c = _put(c, _circle(x, y, 0.50, 0.50, 0.055), tint, px)
			c = _put(c, _circle(x, y, 0.50, 0.50, 0.025), INK, px)
			c = _put(c, _seg(x, y, 0.50, 0.27, 0.50, 0.16, 0.055), tint, px)
			c = _put(c, _seg(x, y, 0.50, 0.73, 0.50, 0.84, 0.055), tint, px)
			c = _put(c, _seg(x, y, 0.27, 0.50, 0.16, 0.50, 0.055), tint, px)
			c = _put(c, _seg(x, y, 0.73, 0.50, 0.84, 0.50, 0.055), tint, px)
			c = _put(c, _seg(x, y, 0.34, 0.34, 0.26, 0.26, 0.055), tint, px)
			c = _put(c, _seg(x, y, 0.66, 0.66, 0.74, 0.74, 0.055), tint, px)
			c = _put(c, _seg(x, y, 0.66, 0.34, 0.74, 0.26, 0.055), tint, px)
			c = _put(c, _seg(x, y, 0.34, 0.66, 0.26, 0.74, 0.055), tint, px)
		"ringwright_barrage":
			c = _put(c, _ring(x, y, 0.38, 0.50, 0.20, 0.055), tint, px)
			c = _put(c, _seg(x, y, 0.38, 0.43, 0.38, 0.32, 0.04), tint, px)
			c = _put(c, _seg(x, y, 0.38, 0.57, 0.38, 0.68, 0.04), tint, px)
			c = _put(c, _seg(x, y, 0.31, 0.50, 0.20, 0.50, 0.04), tint, px)
			c = _put(c, _seg(x, y, 0.45, 0.50, 0.54, 0.50, 0.04), tint, px)
			c = _put(c, _circle(x, y, 0.38, 0.50, 0.055), PARCHMENT, px)
			c = _put(c, _ring(x, y, 0.68, 0.28, 0.085, 0.045), tint, px)
			c = _put(c, _ring(x, y, 0.76, 0.50, 0.075, 0.045), tint, px)
			c = _put(c, _ring(x, y, 0.68, 0.72, 0.085, 0.045), tint, px)
		"rootcaller_boulder":
			c = _put(c, _rock(x, y), tint, px)
			c = _put(c, _seg(x, y, 0.50, 0.22, 0.50, 0.44, 0.035), INK, px)
			c = _put(c, _seg(x, y, 0.50, 0.44, 0.68, 0.50, 0.03), INK, px)
			c = _put(c, _seg(x, y, 0.50, 0.44, 0.37, 0.56, 0.03), INK, px)
			c = _put(c, _seg(x, y, 0.32, 0.78, 0.32, 0.70, 0.045), PARCHMENT, px)
			c = _put(c, _seg(x, y, 0.50, 0.82, 0.50, 0.72, 0.045), PARCHMENT, px)
			c = _put(c, _seg(x, y, 0.68, 0.78, 0.68, 0.70, 0.045), PARCHMENT, px)
			c = _put(c, minf(_seg(x, y, 0.18, 0.84, 0.34, 0.86, 0.04), _seg(x, y, 0.66, 0.86, 0.82, 0.84, 0.04)), dim, px)
		"rootcaller_snare":
			c = _put(c, _spiral(x, y), tint, px)
			c = _put(c, _tri(x, y, 0.70, 0.12, 0.62, 0.20, 0.68, 0.26), tint, px)
			c = _put(c, _tri(x, y, 0.88, 0.50, 0.79, 0.44, 0.78, 0.58), tint, px)
			c = _put(c, _tri(x, y, 0.38, 0.86, 0.40, 0.76, 0.50, 0.79), tint, px)
			c = _put(c, _tri(x, y, 0.14, 0.66, 0.24, 0.55, 0.30, 0.63), tint, px)
		"rootcaller_rootquake":
			c = _put(c, _seg(x, y, 0.16, 0.82, 0.34, 0.82, 0.045), PARCHMENT, px)
			c = _put(c, _seg(x, y, 0.66, 0.82, 0.84, 0.82, 0.045), PARCHMENT, px)
			c = _put(c, _tri(x, y, 0.26, 0.40, 0.16, 0.82, 0.36, 0.82), mid, px)
			c = _put(c, _tri(x, y, 0.74, 0.38, 0.64, 0.82, 0.84, 0.82), mid, px)
			c = _put(c, _tri(x, y, 0.50, 0.16, 0.34, 0.82, 0.66, 0.82), tint, px)
			c = _put(c, _seg(x, y, 0.50, 0.24, 0.50, 0.78, 0.035), INK, px)
			c = _put(c, _seg(x, y, 0.50, 0.56, 0.61, 0.78, 0.03), INK, px)
			c = _put(c, _seg(x, y, 0.27, 0.46, 0.31, 0.76, 0.03), INK, px)
			c = _put(c, _seg(x, y, 0.73, 0.44, 0.69, 0.76, 0.03), INK, px)
			c = _put(c, _seg(x, y, 0.16, 0.64, 0.24, 0.56, 0.04), PARCHMENT, px)
			c = _put(c, _seg(x, y, 0.84, 0.64, 0.76, 0.56, 0.04), PARCHMENT, px)
		"hexhand_cards":
			c = _put(c, _rbox(x, y, 0.36, 0.54, 0.105, 0.155, -0.35, 0.025), dim, px)
			c = _put(c, _rbox(x, y, 0.64, 0.54, 0.105, 0.155, 0.35, 0.025), dim, px)
			c = _put(c, _rbox(x, y, 0.50, 0.48, 0.135, 0.185, 0.0, 0.03), PARCHMENT, px)
			c = _put(c, _rbox(x, y, 0.50, 0.48, 0.115, 0.165, 0.0, 0.02), tint, px)
			c = _put(c, _rhombus(x, y, 0.50, 0.44, 0.055, 0.08), INK, px)
			c = _put(c, _circle(x, y, 0.50, 0.64, 0.025), INK, px)
		"hexhand_staff":
			c = _put(c, _seg(x, y, 0.22, 0.80, 0.58, 0.42, 0.07), tint, px)
			c = _put(c, _ring(x, y, 0.60, 0.40, 0.075, 0.035), PARCHMENT, px)
			c = _put(c, _circle(x, y, 0.68, 0.32, 0.105), tint, px)
			c = _put(c, _circle(x, y, 0.68, 0.32, 0.045), PARCHMENT, px)
			c = _put(c, _seg(x, y, 0.68, 0.13, 0.68, 0.20, 0.04), tint, px)
			c = _put(c, _seg(x, y, 0.80, 0.32, 0.87, 0.32, 0.04), tint, px)
			c = _put(c, _seg(x, y, 0.78, 0.22, 0.84, 0.16, 0.04), tint, px)
		"hexhand_wild_storm":
			c = _put(c, _rbox(x, y, 0.30, 0.30, 0.085, 0.055, -0.55, 0.02), dim, px)
			c = _put(c, _rbox(x, y, 0.70, 0.30, 0.085, 0.055, 0.55, 0.02), dim, px)
			c = _put(c, _rbox(x, y, 0.30, 0.70, 0.085, 0.055, 0.55, 0.02), dim, px)
			c = _put(c, _rbox(x, y, 0.70, 0.70, 0.085, 0.055, -0.55, 0.02), dim, px)
			c = _put(c, _rhombus(x, y, 0.50, 0.50, 0.12, 0.26), tint, px)
			c = _put(c, _rhombus(x, y, 0.50, 0.50, 0.26, 0.12), tint, px)
			c = _put(c, _circle(x, y, 0.50, 0.50, 0.065), PARCHMENT, px)
		"stat_damage":
			c = _put(c, _seg(x, y, 0.50, 0.22, 0.50, 0.62, 0.095), tint, px)
			c = _put(c, _tri(x, y, 0.50, 0.12, 0.43, 0.24, 0.57, 0.24), tint, px)
			c = _put(c, _seg(x, y, 0.34, 0.64, 0.66, 0.64, 0.06), tint, px)
			c = _put(c, _seg(x, y, 0.50, 0.64, 0.50, 0.80, 0.05), PARCHMENT, px)
			c = _put(c, _circle(x, y, 0.50, 0.82, 0.055), tint, px)
			c = _put(c, _seg(x, y, 0.50, 0.28, 0.50, 0.58, 0.025), PARCHMENT, px)
		"stat_aoe":
			c = _put(c, _ring(x, y, 0.50, 0.50, 0.27, 0.045), dim, px)
			c = _put(c, _ring(x, y, 0.50, 0.50, 0.17, 0.05), tint, px)
			c = _put(c, _circle(x, y, 0.50, 0.50, 0.085), tint, px)
			c = _put(c, _circle(x, y, 0.50, 0.50, 0.035), PARCHMENT, px)
			c = _put(c, _seg(x, y, 0.50, 0.13, 0.50, 0.20, 0.045), tint, px)
			c = _put(c, _seg(x, y, 0.50, 0.80, 0.50, 0.87, 0.045), tint, px)
			c = _put(c, _seg(x, y, 0.13, 0.50, 0.20, 0.50, 0.045), tint, px)
			c = _put(c, _seg(x, y, 0.80, 0.50, 0.87, 0.50, 0.045), tint, px)
		"stat_mobility":
			c = _put(c, _seg(x, y, 0.18, 0.38, 0.30, 0.38, 0.045), PARCHMENT, px)
			c = _put(c, _seg(x, y, 0.15, 0.50, 0.30, 0.50, 0.055), PARCHMENT, px)
			c = _put(c, _seg(x, y, 0.18, 0.62, 0.30, 0.62, 0.045), PARCHMENT, px)
			c = _put(c, minf(_seg(x, y, 0.38, 0.28, 0.56, 0.50, 0.075), _seg(x, y, 0.56, 0.50, 0.38, 0.72, 0.075)), tint, px)
			c = _put(c, minf(_seg(x, y, 0.60, 0.28, 0.78, 0.50, 0.075), _seg(x, y, 0.78, 0.50, 0.60, 0.72, 0.075)), tint, px)
		"stat_toughness":
			c = _put(c, _shield(x, y, 0.50, 0.46, 0.22, 0.20, 0.50, 0.82), tint, px)
			c = _put(c, minf(_seg(x, y, 0.38, 0.50, 0.47, 0.60, 0.065), _seg(x, y, 0.47, 0.60, 0.64, 0.38, 0.065)), INK, px)
		"map_village":
			c = _put(c, _tri(x, y, 0.30, 0.32, 0.16, 0.50, 0.44, 0.50), dim, px)
			c = _put(c, _box(x, y, 0.30, 0.64, 0.12, 0.15, 0.015), dim, px)
			c = _put(c, _tri(x, y, 0.70, 0.32, 0.56, 0.50, 0.84, 0.50), dim, px)
			c = _put(c, _box(x, y, 0.70, 0.64, 0.12, 0.15, 0.015), dim, px)
			c = _put(c, _tri(x, y, 0.50, 0.20, 0.26, 0.50, 0.74, 0.50), tint, px)
			c = _put(c, _box(x, y, 0.50, 0.66, 0.17, 0.18, 0.02), tint, px)
			c = _put(c, _box(x, y, 0.50, 0.74, 0.055, 0.10, 0.025), INK, px)
			c = _put(c, _box(x, y, 0.50, 0.57, 0.045, 0.035, 0.01), INK, px)
		"map_settlement":
			c = _put(c, _seg(x, y, 0.50, 0.12, 0.50, 0.30, 0.03), PARCHMENT, px)
			c = _put(c, _tri(x, y, 0.50, 0.12, 0.70, 0.17, 0.50, 0.23), PARCHMENT, px)
			c = _put(c, _tri(x, y, 0.50, 0.22, 0.62, 0.36, 0.38, 0.36), tint, px)
			c = _put(c, _box(x, y, 0.50, 0.48, 0.11, 0.13, 0.01), tint, px)
			c = _put(c, _box(x, y, 0.32, 0.58, 0.06, 0.07, 0.01), tint, px)
			c = _put(c, _box(x, y, 0.68, 0.58, 0.06, 0.07, 0.01), tint, px)
			c = _put(c, _box(x, y, 0.50, 0.70, 0.28, 0.12, 0.02), tint, px)
			c = _put(c, _box(x, y, 0.50, 0.74, 0.06, 0.08, 0.03), INK, px)
			c = _put(c, _box(x, y, 0.50, 0.46, 0.03, 0.05, 0.01), INK, px)
			c = _put(c, _box(x, y, 0.32, 0.60, 0.02, 0.04, 0.01), INK, px)
			c = _put(c, _box(x, y, 0.68, 0.60, 0.02, 0.04, 0.01), INK, px)
		"map_outpost":
			c = _put(c, _seg(x, y, 0.50, 0.14, 0.50, 0.34, 0.03), tint, px)
			c = _put(c, _tri(x, y, 0.50, 0.14, 0.70, 0.20, 0.50, 0.27), tint, px)
			c = _put(c, _box(x, y, 0.50, 0.38, 0.16, 0.05, 0.015), tint, px)
			c = _put(c, _box(x, y, 0.50, 0.60, 0.11, 0.20, 0.01), tint, px)
			c = _put(c, _box(x, y, 0.50, 0.56, 0.03, 0.075, 0.025), INK, px)
			c = _put(c, _seg(x, y, 0.20, 0.82, 0.80, 0.82, 0.05), PARCHMENT, px)
		"map_airfield":
			c = _put(c, _box(x, y, 0.50, 0.70, 0.32, 0.075, 0.02), tint, px)
			c = _put(c, _box(x, y, 0.30, 0.70, 0.05, 0.015, 0.0), INK, px)
			c = _put(c, _box(x, y, 0.50, 0.70, 0.05, 0.015, 0.0), INK, px)
			c = _put(c, _box(x, y, 0.70, 0.70, 0.05, 0.015, 0.0), INK, px)
			c = _put(c, _box(x, y, 0.30, 0.46, 0.065, 0.14, 0.01), tint, px)
			c = _put(c, _box(x, y, 0.30, 0.33, 0.10, 0.05, 0.015), PARCHMENT, px)
			c = _put(c, _seg(x, y, 0.30, 0.28, 0.30, 0.16, 0.035), tint, px)
			c = _put(c, _circle(x, y, 0.30, 0.16, 0.035), tint, px)
		"map_boss_active":
			c = _put(c, _seg(x, y, 0.30, 0.26, 0.20, 0.16, 0.05), tint, px)
			c = _put(c, _seg(x, y, 0.50, 0.23, 0.50, 0.15, 0.05), tint, px)
			c = _put(c, _seg(x, y, 0.70, 0.26, 0.80, 0.16, 0.05), tint, px)
			c = _put(c, _seg(x, y, 0.22, 0.46, 0.13, 0.44, 0.05), tint, px)
			c = _put(c, _seg(x, y, 0.78, 0.46, 0.87, 0.44, 0.05), tint, px)
			c = _put(c, _circle(x, y, 0.50, 0.49, 0.19), tint, px)
			c = _put(c, _box(x, y, 0.50, 0.68, 0.11, 0.12, 0.035), tint, px)
			c = _put(c, _circle(x, y, 0.42, 0.48, 0.055), INK, px)
			c = _put(c, _circle(x, y, 0.58, 0.48, 0.055), INK, px)
			c = _put(c, _circle(x, y, 0.41, 0.47, 0.016), PARCHMENT, px)
			c = _put(c, _circle(x, y, 0.57, 0.47, 0.016), PARCHMENT, px)
			c = _put(c, _tri(x, y, 0.50, 0.58, 0.46, 0.52, 0.54, 0.52), INK, px)
			c = _put(c, _seg(x, y, 0.44, 0.70, 0.44, 0.79, 0.028), INK, px)
			c = _put(c, _seg(x, y, 0.50, 0.70, 0.50, 0.79, 0.028), INK, px)
			c = _put(c, _seg(x, y, 0.56, 0.70, 0.56, 0.79, 0.028), INK, px)
		"map_boss_sealed":
			c = _put(c, _ring(x, y, 0.50, 0.42, 0.13, 0.06), tint, px)
			c = _put(c, _box(x, y, 0.50, 0.62, 0.21, 0.17, 0.045), tint, px)
			c = _put(c, _circle(x, y, 0.50, 0.59, 0.05), INK, px)
			c = _put(c, _box(x, y, 0.50, 0.69, 0.03, 0.06, 0.01), INK, px)
		"map_boss_unknown":
			c = _put(c, _circle(x, y, 0.50, 0.15, 0.018), Color(PARCHMENT.r, PARCHMENT.g, PARCHMENT.b, 0.5), px)
			c = _put(c, _circle(x, y, 0.74, 0.26, 0.018), Color(PARCHMENT.r, PARCHMENT.g, PARCHMENT.b, 0.5), px)
			c = _put(c, _circle(x, y, 0.85, 0.50, 0.018), Color(PARCHMENT.r, PARCHMENT.g, PARCHMENT.b, 0.5), px)
			c = _put(c, _circle(x, y, 0.74, 0.74, 0.018), Color(PARCHMENT.r, PARCHMENT.g, PARCHMENT.b, 0.5), px)
			c = _put(c, _circle(x, y, 0.50, 0.85, 0.018), Color(PARCHMENT.r, PARCHMENT.g, PARCHMENT.b, 0.5), px)
			c = _put(c, _circle(x, y, 0.26, 0.74, 0.018), Color(PARCHMENT.r, PARCHMENT.g, PARCHMENT.b, 0.5), px)
			c = _put(c, _circle(x, y, 0.15, 0.50, 0.018), Color(PARCHMENT.r, PARCHMENT.g, PARCHMENT.b, 0.5), px)
			c = _put(c, _circle(x, y, 0.26, 0.26, 0.018), Color(PARCHMENT.r, PARCHMENT.g, PARCHMENT.b, 0.5), px)
			c = _put(c, _question_curve(x, y), tint, px)
			c = _put(c, _circle(x, y, 0.50, 0.69, 0.05), tint, px)
		"map_boss_beaten":
			c = _put(c, _circle(x, y, 0.44, 0.44, 0.18), dim, px)
			c = _put(c, _box(x, y, 0.44, 0.63, 0.11, 0.11, 0.035), dim, px)
			c = _put(c, _circle(x, y, 0.37, 0.44, 0.048), INK, px)
			c = _put(c, _circle(x, y, 0.51, 0.44, 0.048), INK, px)
			c = _put(c, _tri(x, y, 0.44, 0.55, 0.40, 0.50, 0.48, 0.50), INK, px)
			c = _put(c, _seg(x, y, 0.40, 0.68, 0.40, 0.73, 0.025), INK, px)
			c = _put(c, _seg(x, y, 0.48, 0.68, 0.48, 0.73, 0.025), INK, px)
			c = _put(c, minf(_seg(x, y, 0.54, 0.66, 0.67, 0.80, 0.085), _seg(x, y, 0.67, 0.80, 0.86, 0.50, 0.085)), TEAL, px)
		"map_plane":
			c = _put(c, _box(x, y, 0.50, 0.46, 0.30, 0.055, 0.025), tint, px)
			c = _put(c, _box(x, y, 0.50, 0.72, 0.14, 0.04, 0.015), tint, px)
			c = _put(c, _seg(x, y, 0.50, 0.24, 0.50, 0.80, 0.10), tint, px)
			c = _put(c, _tri(x, y, 0.50, 0.12, 0.43, 0.27, 0.57, 0.27), tint, px)
			c = _put(c, _box(x, y, 0.50, 0.36, 0.04, 0.055, 0.02), PARCHMENT, px)
			c = _put(c, _seg(x, y, 0.50, 0.78, 0.50, 0.86, 0.04), tint, px)
		"map_poi":
			c = _put(c, _circle(x, y, 0.50, 0.38, 0.165), tint, px)
			c = _put(c, _tri(x, y, 0.50, 0.82, 0.36, 0.48, 0.64, 0.48), tint, px)
			c = _put(c, _circle(x, y, 0.50, 0.38, 0.075), INK, px)
			c = _put(c, _circle(x, y, 0.50, 0.38, 0.032), PARCHMENT, px)
		"ui_skull":
			c = _put(c, _circle(x, y, 0.50, 0.44, 0.21), tint, px)
			c = _put(c, _box(x, y, 0.50, 0.64, 0.12, 0.13, 0.04), tint, px)
			c = _put(c, _circle(x, y, 0.42, 0.44, 0.058), INK, px)
			c = _put(c, _circle(x, y, 0.58, 0.44, 0.058), INK, px)
			c = _put(c, _tri(x, y, 0.50, 0.56, 0.455, 0.50, 0.545, 0.50), INK, px)
			c = _put(c, _seg(x, y, 0.44, 0.68, 0.44, 0.77, 0.026), INK, px)
			c = _put(c, _seg(x, y, 0.50, 0.68, 0.50, 0.77, 0.026), INK, px)
			c = _put(c, _seg(x, y, 0.56, 0.68, 0.56, 0.77, 0.026), INK, px)
		"ui_save":
			c = _put(c, _box(x, y, 0.50, 0.50, 0.29, 0.29, 0.05), tint, px)
			c = _put(c, _box(x, y, 0.57, 0.31, 0.085, 0.065, 0.015), INK, px)
			c = _put(c, _box(x, y, 0.57, 0.31, 0.035, 0.045, 0.005), PARCHMENT, px)
			c = _put(c, _box(x, y, 0.50, 0.65, 0.18, 0.11, 0.015), PARCHMENT, px)
			c = _put(c, _box(x, y, 0.50, 0.61, 0.12, 0.015, 0.0), INK, px)
			c = _put(c, _box(x, y, 0.50, 0.68, 0.12, 0.015, 0.0), INK, px)
		"ui_party":
			c = _put(c, _circle(x, y, 0.32, 0.36, 0.085), PARCHMENT, px)
			c = _put(c, _box(x, y, 0.32, 0.65, 0.135, 0.155, 0.075), PARCHMENT, px)
			c = _put(c, _circle(x, y, 0.63, 0.38, 0.10), tint, px)
			c = _put(c, _box(x, y, 0.63, 0.68, 0.16, 0.17, 0.085), tint, px)
		"ui_ult_ready":
			c = _put(c, _ring(x, y, 0.50, 0.50, 0.275, 0.045), dim, px)
			c = _put(c, _tri(x, y, 0.50, 0.25, 0.44, 0.47, 0.56, 0.47), tint, px)
			c = _put(c, _tri(x, y, 0.50, 0.75, 0.44, 0.53, 0.56, 0.53), tint, px)
			c = _put(c, _tri(x, y, 0.25, 0.50, 0.47, 0.44, 0.47, 0.56), tint, px)
			c = _put(c, _tri(x, y, 0.75, 0.50, 0.53, 0.44, 0.53, 0.56), tint, px)
			c = _put(c, _circle(x, y, 0.50, 0.50, 0.07), PARCHMENT, px)
		"ui_shield":
			c = _put(c, _shield(x, y, 0.50, 0.46, 0.23, 0.19, 0.50, 0.83), tint, px)
			c = _put(c, _shield(x, y, 0.50, 0.47, 0.155, 0.28, 0.52, 0.72), INK, px)
			c = _put(c, _rhombus(x, y, 0.50, 0.50, 0.055, 0.11), tint, px)
			c = _put(c, _circle(x, y, 0.50, 0.50, 0.028), PARCHMENT, px)
		"ui_aether":
			c = _put(c, _rhombus(x, y, 0.50, 0.50, 0.26, 0.35), tint, px)
			c = _put(c, _seg(x, y, 0.30, 0.42, 0.70, 0.42, 0.035), INK, px)
			c = _put(c, _seg(x, y, 0.50, 0.42, 0.50, 0.82, 0.03), INK, px)
			c = _put(c, _seg(x, y, 0.34, 0.42, 0.50, 0.66, 0.025), INK, px)
			c = _put(c, _seg(x, y, 0.66, 0.42, 0.50, 0.66, 0.025), INK, px)
			c = _put(c, _rhombus(x, y, 0.50, 0.29, 0.095, 0.085), PARCHMENT, px)
		"ui_stability":
			c = _put(c, _circle(x, y, 0.38, 0.36, 0.145), tint, px)
			c = _put(c, _circle(x, y, 0.62, 0.36, 0.145), tint, px)
			c = _put(c, _tri(x, y, 0.50, 0.82, 0.235, 0.44, 0.765, 0.44), tint, px)
			c = _put(c, _pulse_line(x, y), INK, px)
		"ui_play":
			c = _put(c, _ring(x, y, 0.50, 0.50, 0.30, 0.045), dim, px)
			c = _put(c, _tri(x, y, 0.34, 0.26, 0.34, 0.74, 0.76, 0.50), tint, px)
		"ui_sandbox":
			c = _put(c, _tri(x, y, 0.50, 0.22, 0.78, 0.37, 0.50, 0.52), tint, px)
			c = _put(c, _tri(x, y, 0.50, 0.22, 0.50, 0.52, 0.22, 0.37), tint, px)
			c = _put(c, _tri(x, y, 0.22, 0.37, 0.50, 0.52, 0.50, 0.82), mid, px)
			c = _put(c, _tri(x, y, 0.22, 0.37, 0.50, 0.82, 0.22, 0.67), mid, px)
			c = _put(c, _tri(x, y, 0.78, 0.37, 0.50, 0.52, 0.50, 0.82), dark, px)
			c = _put(c, _tri(x, y, 0.78, 0.37, 0.50, 0.82, 0.78, 0.67), dark, px)
			c = _put(c, minf(_seg(x, y, 0.22, 0.37, 0.50, 0.52, 0.035), _seg(x, y, 0.50, 0.52, 0.78, 0.37, 0.035)), INK, px)
			c = _put(c, _seg(x, y, 0.50, 0.52, 0.50, 0.82, 0.035), INK, px)
			c = _put(c, _rhombus(x, y, 0.50, 0.37, 0.055, 0.035), PARCHMENT, px)
		"ui_settings":
			c = _put(c, _ring(x, y, 0.50, 0.50, 0.19, 0.13), tint, px)
			c = _put(c, _seg(x, y, 0.50, 0.30, 0.50, 0.18, 0.09), tint, px)
			c = _put(c, _seg(x, y, 0.50, 0.70, 0.50, 0.82, 0.09), tint, px)
			c = _put(c, _seg(x, y, 0.30, 0.50, 0.18, 0.50, 0.09), tint, px)
			c = _put(c, _seg(x, y, 0.70, 0.50, 0.82, 0.50, 0.09), tint, px)
			c = _put(c, _seg(x, y, 0.642, 0.642, 0.714, 0.714, 0.09), tint, px)
			c = _put(c, _seg(x, y, 0.358, 0.642, 0.286, 0.714, 0.09), tint, px)
			c = _put(c, _seg(x, y, 0.642, 0.358, 0.714, 0.286, 0.09), tint, px)
			c = _put(c, _seg(x, y, 0.358, 0.358, 0.286, 0.286, 0.09), tint, px)
			c = _put(c, _circle(x, y, 0.50, 0.50, 0.10), INK, px)
			c = _put(c, _circle(x, y, 0.50, 0.50, 0.045), tint, px)
		_:
			c = _put(c, _rhombus(x, y, 0.50, 0.50, 0.20, 0.26), dim, px)
			c = _put(c, _circle(x, y, 0.50, 0.50, 0.06), PARCHMENT, px)
	return c
