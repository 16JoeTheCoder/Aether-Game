extends Node

## Makes many islands and checks every rule in IslandPlan.problems(), on the host's plan and on a client's copy of it.
## godot --headless --path aether res://tools/island_check.tscn -- --from=0 --count=60
## 500 seeds: `npm run islands` splits them over several processes.


func _ready() -> void:
	var from: int = 0
	var count: int = 20
	for arg: String in OS.get_cmdline_user_args():
		if arg.begins_with("--from="):
			from = int(arg.trim_prefix("--from="))
		elif arg.begins_with("--count="):
			count = int(arg.trim_prefix("--count="))
	var failed: int = 0
	var slowest: int = 0
	var total: int = 0
	var tries: int = 0
	for i: int in range(from, from + count):
		var started: int = Time.get_ticks_msec()
		var plan: IslandPlan = IslandPlan.make(hash("island %d" % i))
		var spent: int = Time.get_ticks_msec() - started
		slowest = maxi(slowest, spent)
		total += spent
		tries += plan.salt + 1
		var wrong: PackedStringArray = plan.problems()
		if i % 10 == 0:
			var copy: IslandPlan = IslandPlan.from_dict(bytes_to_var(var_to_bytes(plan.to_dict())) as Dictionary)
			if copy.heights != plan.heights or copy.sites != plan.sites:
				wrong.append("a client's copy differs")
		if not wrong.is_empty():
			failed += 1
			print("ISLAND FAIL %d: %s" % [i, "; ".join(wrong)])
	print("ISLANDS from=%d checked=%d failed=%d avg_ms=%d slowest_ms=%d tries_per_island=%.2f" % [from, count, failed, total / maxi(1, count), slowest, float(tries) / count])
	get_tree().quit(0 if failed == 0 else 1)
