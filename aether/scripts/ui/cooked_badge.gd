class_name CookedBadge
extends RefCounted

## The little doneness mark: one drawing used over teammates' heads, on the map and on the report cards.

## Fill per tier, from pink to burnt gold. Ink versions are for paper.
const COLORS: Array[Color] = [Color(0.98, 0.55, 0.6), Color(1.0, 0.68, 0.36), Color(0.93, 0.48, 0.18), Color(0.64, 0.6, 0.58), Color(1.0, 0.8, 0.2)]
const INKS: Array[Color] = [Color(0.72, 0.16, 0.28), Color(0.75, 0.32, 0.08), Color(0.6, 0.22, 0.05), Color(0.17, 0.14, 0.13), Color(0.56, 0.36, 0.0)]


static func word(tier: int) -> String:
	return CookedLedger.TIERS[clampi(tier, 0, CookedLedger.TIERS.size() - 1)]


## A dot for Raw, then one more flame lick for each step of doneness.
static func icon(on: CanvasItem, at: Vector2, radius: float, tier: int) -> void:
	var t: int = clampi(tier, 0, COLORS.size() - 1)
	var licks: int = t
	for i: int in licks:
		var x: float = (i - (licks - 1) * 0.5) * radius * 0.55
		var tall: float = radius * (1.9 if i % 2 == 0 else 1.55)
		var flame: PackedVector2Array = PackedVector2Array([at + Vector2(x - radius * 0.38, -radius * 0.45), at + Vector2(x, -tall), at + Vector2(x + radius * 0.38, -radius * 0.45)])
		on.draw_colored_polygon(flame, COLORS[t])
	on.draw_circle(at, radius + 1.5, Color(0, 0, 0, 0.6), true, -1.0, true)
	on.draw_circle(at, radius, COLORS[t], true, -1.0, true)
	on.draw_circle(at, radius * 0.45, COLORS[t].lightened(0.45) if t < 3 else COLORS[t].darkened(0.45), true, -1.0, true)
