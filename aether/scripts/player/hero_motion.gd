class_name HeroMotion
extends RefCounted

## What every hero action looks like: a cut from the Universal Animation Library, timed so that its contact frame falls
## on the moment the game deals the blow. The tables are data/hero_moves/shared.json and one file per hero over it.
##
## A move:
##   clip     library clip
##   from     where the wind-up starts, hit = the contact frame, to = where the follow-through ends (seconds in the clip)
##   hit_s    seconds from the key press to the contact, end_s = to the end of the follow-through (seconds in the game)
##   then     a second clip for the way back to rest, with then_from, then_to and then_s (its length in the game)
##   body     "full", "upper" (legs keep doing what they did) or "auto": full when standing on the ground, else upper
##   in, out  seconds to blend in and out
##   loop, mirror (swap left and right), travel (keep the hips' own movement over the ground), hold (the caller's time counts)

const FOLDER: String = "res://data/hero_moves/"
const FPS: float = 30.0

static var _tables: Dictionary = {}
static var _baked: Dictionary = {}


static func release() -> void:
	_baked.clear()


static func table(hero_id: StringName) -> Dictionary:
	var key: String = String(hero_id).to_lower()
	if not _tables.has(key):
		var moves: Dictionary = _read("shared")
		moves.merge(_read(key), true)
		_tables[key] = moves
	return _tables[key]


static func _read(name: String) -> Dictionary:
	var path: String = FOLDER + name + ".json"
	if not FileAccess.file_exists(path):
		return {}
	var data: Variant = JSON.parse_string(FileAccess.get_file_as_string(path))
	if not data is Dictionary:
		push_error("%s is not valid JSON" % path)
		return {}
	return data as Dictionary


## Puts the hero's moves into its player, over whatever had the same name.
static func fill(player: AnimationPlayer, skeleton: Skeleton3D, hero_id: StringName) -> void:
	var library: AnimationLibrary = player.get_animation_library("")
	var prefix: String = HeroPoseBank.detect_skeleton_prefix(player, skeleton)
	var rig: int = _rig_hash(skeleton, prefix)
	var moves: Dictionary = table(hero_id)
	for move: String in moves:
		var spec: Dictionary = moves[move]
		var key: String = "%d/%s" % [rig, JSON.stringify(spec)]
		if not _baked.has(key):
			_baked[key] = _make(spec, skeleton, prefix, move)
		if _baked[key] == null:
			continue
		if library.has_animation(move):
			library.remove_animation(move)
		library.add_animation(move, _baked[key] as Animation)


static func _rig_hash(skeleton: Skeleton3D, prefix: String) -> int:
	var rests: Array = [prefix]
	for b: int in skeleton.get_bone_count():
		rests.append(skeleton.get_bone_rest(b))
	return hash(rests)


static func _make(spec: Dictionary, skeleton: Skeleton3D, prefix: String, move: String) -> Animation:
	var source: Animation = CreatureAnims.source_clip(str(spec["clip"]))
	if source == null:
		push_error("Move %s: the library has no clip %s" % [move, spec["clip"]])
		return null
	var from: float = float(spec.get("from", 0.0))
	var to: float = minf(float(spec.get("to", source.length)), source.length)
	var hit: float = float(spec.get("hit", to))
	var end_s: float = float(spec.get("end_s", to - from))
	var hit_s: float = float(spec.get("hit_s", end_s if hit >= to else end_s * (hit - from) / maxf(0.01, to - from)))
	var frames: Array[Array] = []
	var count: int = maxi(2, int(ceilf(end_s * FPS)) + 1)
	for f: int in count:
		var at: float = end_s * f / (count - 1)
		var t: float = remap(at, 0.0, hit_s, from, hit) if at <= hit_s and hit_s > 0.0 else remap(at, hit_s, maxf(end_s, hit_s + 0.001), hit, to)
		frames.append([source, clampf(t, 0.0, source.length), at])
	if spec.has("then"):
		var after: Animation = CreatureAnims.source_clip(str(spec["then"]))
		if after == null:
			push_error("Move %s: the library has no clip %s" % [move, spec["then"]])
			return null
		var then_from: float = float(spec.get("then_from", 0.0))
		var then_to: float = float(spec.get("then_to", after.length))
		var then_s: float = float(spec.get("then_s", then_to - then_from))
		var steps: int = maxi(2, int(ceilf(then_s * FPS)))
		for f: int in range(1, steps + 1):
			frames.append([after, lerpf(then_from, then_to, float(f) / steps), end_s + then_s * f / steps])
	return CreatureAnims.bake(frames, skeleton, prefix, bool(spec.get("loop", false)), bool(spec.get("mirror", false)), not bool(spec.get("travel", false)))
