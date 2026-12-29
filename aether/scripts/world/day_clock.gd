class_name DayClock
extends RefCounted

## The time of day and the everyday weather, worked out from the run clock and the seed alone. The host sends and saves
## the run clock already, so every machine, late joiner and old save agrees without another message.

const SUNRISE: float = 5.5
const SUNSET: float = 19.5
## What each region's sky can bring besides clear air. Purely for the eye and ear.
const WEATHERS: Array[Array] = [
	["clear", "petals", "drizzle"], ["clear", "petals", "drizzle", "mist"], ["clear", "motes", "mist"], ["clear", "snowfall", "mist"], ["embers"],
]


static func hour(elapsed_s: float) -> float:
	return fposmod(GameConfig.num("sky.start_hour", 8.0) + elapsed_s / maxf(60.0, GameConfig.num("sky.day_length_s", 1800.0)) * 24.0, 24.0)


## 0 by day, 1 at night, sliding at dawn and dusk.
static func night(at_hour: float) -> float:
	return maxf(smoothstep(18.7, 20.7, at_hour), 1.0 - smoothstep(4.7, 6.6, at_hour))


static func is_night(elapsed_s: float) -> bool:
	return night(hour(elapsed_s)) > 0.5


## Where the sun stands (towards it). Below the ground at night.
static func sun_way(at_hour: float) -> Vector3:
	return _arc((at_hour - SUNRISE) / (SUNSET - SUNRISE), deg_to_rad(58.0), -0.9)


static func moon_way(at_hour: float) -> Vector3:
	return _arc(fposmod(at_hour - SUNSET + 0.3, 24.0) / (24.0 - SUNSET + SUNRISE), deg_to_rad(38.0), 0.5)


## `t` 0 rises, 1 sets; the arc leans over by `turn`.
static func _arc(t: float, top: float, turn: float) -> Vector3:
	var height: float = sin(clampf(t, -0.2, 1.2) * PI) * top
	var way: float = lerpf(-1.25, 1.25, t)
	return (Basis(Vector3.UP, turn) * Vector3(sin(way) * cos(height), sin(height), -cos(way) * cos(height))).normalized()


static func weather(world_seed: int, elapsed_s: float, biome: int) -> String:
	var slot: int = int(elapsed_s / maxf(30.0, GameConfig.num("sky.weather_slot_s", 260.0)))
	var kinds: Array = WEATHERS[clampi(biome, 0, 4)]
	return str(kinds[posmod(hash("%d/%d/%d" % [world_seed, slot, biome]), kinds.size())])


static func has_aurora(world_seed: int, elapsed_s: float) -> bool:
	return posmod(hash("aurora%d/%d" % [world_seed, int(elapsed_s / GameConfig.num("sky.day_length_s", 1800.0) + 0.5)]), 3) != 0
