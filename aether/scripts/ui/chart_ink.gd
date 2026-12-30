class_name ChartInk
extends RefCounted

## The unchanging ink of the island chart, drawn into an image on a worker thread from copies of the plan: coast and
## water lines from the real heights, hatched slopes and mountains, marks for each land, and the roads.
## Returns ink with its strength in alpha; the parchment under it is the shader's work.

const SIZE: int = 1024
const WORLD: float = 1600.0
const COARSE: int = 320
const INK: Color = Color(0.2, 0.12, 0.06)
const SEA_INK: Color = Color(0.16, 0.25, 0.3)
const WASH: Array[Color] = [Color(0.45, 0.5, 0.18), Color(0.62, 0.3, 0.14), Color(0.28, 0.36, 0.6), Color(0.5, 0.12, 0.08)]

var _image: Image
var _heights: PackedFloat32Array
var _weights: PackedColorArray
var _res: int = 257


static func bake(heights: PackedFloat32Array, weights: PackedColorArray, res: int, roads: Array[PackedVector3Array], clear: PackedVector3Array) -> Image:
	var ink: ChartInk = ChartInk.new()
	ink._heights = heights
	ink._weights = weights
	ink._res = res
	return ink._draw(roads, clear)


func _height(x: float, z: float) -> float:
	var gx: float = clampf((x + WORLD * 0.5) / WORLD * (_res - 1), 0.0, _res - 1.001)
	var gz: float = clampf((z + WORLD * 0.5) / WORLD * (_res - 1), 0.0, _res - 1.001)
	var ix: int = int(gx)
	var iz: int = int(gz)
	var at: int = iz * _res + ix
	var fx: float = gx - ix
	return lerpf(lerpf(_heights[at], _heights[at + 1], fx), lerpf(_heights[at + _res], _heights[at + _res + 1], fx), gz - iz)


## Metres from the shore for every coarse cell of water.
func _sea_distance() -> PackedFloat32Array:
	var cell: float = WORLD / COARSE
	var far: PackedFloat32Array = PackedFloat32Array()
	far.resize(COARSE * COARSE)
	for iz: int in COARSE:
		for ix: int in COARSE:
			far[iz * COARSE + ix] = 9999.0 if _height((ix + 0.5) * cell - WORLD * 0.5, (iz + 0.5) * cell - WORLD * 0.5) < IslandPlan.WATER_Y else 0.0
	for pass_no: int in 2:
		var sign: int = 1 if pass_no == 0 else -1
		for row: int in COARSE:
			var iz: int = row if sign > 0 else COARSE - 1 - row
			for column: int in COARSE:
				var ix: int = column if sign > 0 else COARSE - 1 - column
				var at: int = iz * COARSE + ix
				var best: float = far[at]
				if best <= 0.0:
					continue
				var bx: bool = ix - sign >= 0 and ix - sign < COARSE
				var bz: bool = iz - sign >= 0 and iz - sign < COARSE
				if bx:
					best = minf(best, far[at - sign] + cell)
				if bz:
					best = minf(best, far[at - sign * COARSE] + cell)
					if bx:
						best = minf(best, far[at - sign * COARSE - sign] + cell * 1.414)
					if ix + sign >= 0 and ix + sign < COARSE:
						best = minf(best, far[at - sign * COARSE + sign] + cell * 1.414)
				far[at] = best
	return far


func _draw(roads: Array[PackedVector3Array], clear: PackedVector3Array) -> Image:
	var far: PackedFloat32Array = _sea_distance()
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.seed = hash(_heights.size()) ^ int(_heights[_heights.size() / 2] * 1000.0)
	var wobble: FastNoiseLite = FastNoiseLite.new()
	wobble.frequency = 0.03
	var px: float = WORLD / SIZE
	var data: PackedByteArray = PackedByteArray()
	data.resize(SIZE * SIZE * 4)
	for iy: int in SIZE:
		var z: float = (iy + 0.5) * px - WORLD * 0.5
		for ix: int in SIZE:
			var x: float = (ix + 0.5) * px - WORLD * 0.5
			var h: float = _height(x, z)
			var dx: float = _height(x + 3.0, z) - _height(x - 3.0, z)
			var dz: float = _height(x, z + 3.0) - _height(x, z - 3.0)
			var rise: float = maxf(0.02, sqrt(dx * dx + dz * dz) / 6.0)
			var shore: float = absf(h - IslandPlan.WATER_Y) / rise
			var color: Color = Color(INK, 0.0)
			if h < IslandPlan.WATER_Y:
				var gx: float = clampf((x + WORLD * 0.5) / WORLD * COARSE - 0.5, 0.0, COARSE - 1.001)
				var gz: float = clampf((z + WORLD * 0.5) / WORLD * COARSE - 0.5, 0.0, COARSE - 1.001)
				var c: int = int(gz) * COARSE + int(gx)
				var d: float = lerpf(lerpf(far[c], far[c + 1], fmod(gx, 1.0)), lerpf(far[c + COARSE], far[c + COARSE + 1], fmod(gx, 1.0)), fmod(gz, 1.0)) + wobble.get_noise_2d(x * 2.0, z * 2.0) * 3.0
				color = Color(SEA_INK, 0.24)
				for ring: Array in [[11.0, 0.55], [24.0, 0.38], [41.0, 0.22]]:
					if absf(d - float(ring[0])) < 1.3:
						color.a = float(ring[1])
			else:
				var at: int = clampi(int((z + WORLD * 0.5) / WORLD * _res), 0, _res - 1) * _res + clampi(int((x + WORLD * 0.5) / WORLD * _res), 0, _res - 1)
				var share: Color = _weights[at]
				var sum: float = maxf(0.001, share.r + share.g + share.b + share.a)
				color = (WASH[0] * share.r + WASH[1] * share.g + WASH[2] * share.b + WASH[3] * share.a) / sum
				color.a = 0.24
				# Shadow side of the slopes, cut in slanting strokes.
				var shade: float = (dx + dz) / 6.0
				if shade > 0.14 and fposmod(x - z + wobble.get_noise_2d(x, z) * 5.0, 9.0) < 1.7:
					color = color.lerp(Color(INK, 1.0), clampf((shade - 0.14) * 2.2, 0.0, 0.75))
				if absf(fposmod(h, 14.0) - 7.0) / rise < 0.7:
					color = color.lerp(Color(INK, 1.0), 0.16)
			var coast: float = 2.3 + wobble.get_noise_2d(x * 3.0, z * 3.0) * 1.1
			if shore < coast:
				color = color.lerp(Color(INK, 0.95), clampf((coast - shore) * 1.4, 0.0, 1.0))
			var o: int = (iy * SIZE + ix) * 4
			data[o] = int(color.r * 255.0)
			data[o + 1] = int(color.g * 255.0)
			data[o + 2] = int(color.b * 255.0)
			data[o + 3] = int(color.a * 255.0)
	_image = Image.create_from_data(SIZE, SIZE, false, Image.FORMAT_RGBA8, data)
	_roads(roads)
	_land_marks(rng, clear)
	_image.generate_mipmaps()
	return _image


func _pixel(x: float, z: float) -> Vector2:
	return (Vector2(x, z) + Vector2.ONE * WORLD * 0.5) / WORLD * SIZE


func _dot(at: Vector2, r: float, color: Color) -> void:
	for y: int in range(int(at.y - r), int(at.y + r) + 1):
		for x: int in range(int(at.x - r), int(at.x + r) + 1):
			if x >= 0 and y >= 0 and x < SIZE and y < SIZE and Vector2(x, y).distance_to(at) <= r:
				_image.set_pixel(x, y, _image.get_pixel(x, y).blend(color))


func _line(a: Vector2, b: Vector2, r: float, color: Color = Color(INK, 0.85)) -> void:
	var steps: int = maxi(1, int(a.distance_to(b) / maxf(0.7, r * 0.8)))
	for i: int in steps + 1:
		_dot(a.lerp(b, float(i) / steps), r, color)


func _roads(roads: Array[PackedVector3Array]) -> void:
	for road: PackedVector3Array in roads:
		var run: float = 0.0
		for i: int in road.size() - 1:
			var a: Vector2 = _pixel(road[i].x, road[i].z)
			var b: Vector2 = _pixel(road[i + 1].x, road[i + 1].z)
			var steps: int = maxi(1, int(a.distance_to(b)))
			for k: int in steps:
				run += a.distance_to(b) / steps
				if fmod(run, 11.0) < 6.0:
					_dot(a.lerp(b, float(k) / steps), 1.2, Color(0.45, 0.16, 0.08, 0.7))


## One mark in each cell of a loose grid: a peak where it is high, else what grows or lies in that land.
func _land_marks(rng: RandomNumberGenerator, clear: PackedVector3Array) -> void:
	var gap: float = 62.0
	var rows: int = int(WORLD / gap)
	for row: int in rows:
		for column: int in rows:
			var x: float = (column + 0.5 * (row % 2) + rng.randf_range(0.2, 0.8)) * gap - WORLD * 0.5
			var z: float = (row + rng.randf_range(0.25, 0.75)) * gap - WORLD * 0.5
			if absf(x) > WORLD * 0.49 or absf(z) > WORLD * 0.49:
				continue
			var h: float = _height(x, z)
			var covered: bool = false
			# x, z = place, y = how much room it needs.
			for keep: Vector3 in clear:
				covered = covered or Vector2(x - keep.x, z - keep.z).length() < keep.y
			if covered or h < IslandPlan.WATER_Y + 3.0:
				continue
			var p: Vector2 = _pixel(x, z)
			if h > 22.0:
				_peak(p, clampf(10.0 + h * 0.28, 14.0, 34.0))
				continue
			if rng.randf() > 0.55:
				continue
			var share: Color = _weights[clampi(int((z + WORLD * 0.5) / WORLD * _res), 0, _res - 1) * _res + clampi(int((x + WORLD * 0.5) / WORLD * _res), 0, _res - 1)]
			var most: float = maxf(maxf(share.r, share.g), maxf(share.b, share.a))
			if most == share.r:
				for k: int in 3:
					var t: Vector2 = p + Vector2((k - 1) * 10.0, absf(k - 1.0) * 4.0)
					_line(t + Vector2(0, -9), t + Vector2(-4, 1), 0.9)
					_line(t + Vector2(0, -9), t + Vector2(4, 1), 0.9)
					_line(t + Vector2(-4, 1), t + Vector2(4, 1), 0.9)
					_line(t + Vector2(0, 1), t + Vector2(0, 5), 0.9)
			elif most == share.g:
				_line(p + Vector2(-9, 2), p + Vector2(-2, -2), 1.0)
				_line(p + Vector2(-2, -2), p + Vector2(3, 3), 1.0)
				_line(p + Vector2(3, 3), p + Vector2(10, -1), 1.0)
			elif most == share.b:
				for k: int in 2:
					var t: Vector2 = p + Vector2(k * 9.0 - 4.0, k * 4.0)
					_line(t + Vector2(0, -8), t + Vector2(3, 0), 0.8)
					_line(t + Vector2(3, 0), t + Vector2(0, 4), 0.8)
					_line(t + Vector2(0, 4), t + Vector2(-3, 0), 0.8)
					_line(t + Vector2(-3, 0), t + Vector2(0, -8), 0.8)
			else:
				_line(p + Vector2(-7, 3), p + Vector2(0, -6), 1.0)
				_line(p + Vector2(0, -6), p + Vector2(7, 3), 1.0)
				_dot(p + Vector2(1, -11), 1.6, Color(0.55, 0.14, 0.05, 0.8))


func _peak(p: Vector2, size: float) -> void:
	var top: Vector2 = p + Vector2(0, -size * 0.7)
	var left: Vector2 = p + Vector2(-size * 0.8, size * 0.4)
	var right: Vector2 = p + Vector2(size * 0.8, size * 0.4)
	# Paper inside the outline, so a peak stands in front of what lies behind.
	for y: int in range(int(top.y), int(left.y)):
		var t: float = (y - top.y) / maxf(1.0, left.y - top.y)
		for x: int in range(int(lerpf(top.x, left.x, t)), int(lerpf(top.x, right.x, t))):
			if x >= 0 and y >= 0 and x < SIZE and y < SIZE:
				_image.set_pixel(x, y, Color(0.86, 0.76, 0.54, 0.75))
	_line(left, top, 1.4)
	_line(top, right, 1.4)
	var ridge: Vector2 = top.lerp(p + Vector2(size * 0.12, size * 0.4), 0.6)
	_line(top, ridge, 0.9)
	for k: int in 4:
		var t: float = 0.22 + k * 0.18
		var from: Vector2 = top.lerp(right, t)
		_line(from, from + Vector2(-size * 0.28 * (0.5 + t), size * 0.22 * (0.5 + t)), 0.8)
