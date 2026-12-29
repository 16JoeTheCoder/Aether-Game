extends Node

## Plays whole runs against the real RunRules, second by second, with made-up teams. No world, no fights.
## Run: godot --headless --path aether res://tools/survival_sim.tscn
## Only the teams below are invented; every number of the game comes from RunRules and game_config.json.

## pack_s / alpha_s / death_s: seconds between kills, alphas and deaths. boss_first_min + boss_gap_min: when the team
## goes looking for its next boss. fight_min: how long one takes. win: share of fights it wins. guard: share of a
## neglected boss's siege the team prevents.
const TEAMS: Array[Dictionary] = [
	{"name": "idle", "size": 1, "expect": "LOST"},
	{"name": "good", "size": 4, "pack_s": 100, "alpha_s": 900, "death_s": 1500, "outposts": [10, 25, 45], "boss_first_min": 18, "boss_gap_min": 10, "fight_min": 6, "win": 1.0, "guard": 1.0, "expect": "WON"},
	{"name": "average", "size": 3, "pack_s": 200, "alpha_s": 2400, "death_s": 600, "outposts": [25, 70, 130], "boss_first_min": 28, "boss_gap_min": 14, "fight_min": 9, "win": 0.8, "guard": 0.8, "expect": "WON"},
	{"name": "poor", "size": 2, "pack_s": 420, "alpha_s": 0, "death_s": 240, "outposts": [50], "boss_first_min": 50, "boss_gap_min": 25, "fight_min": 12, "win": 0.35, "guard": 0.2, "expect": "LOST"},
]
const VILLAGE_BUILDINGS: float = 8000.0
const RUNS: int = 20


func _ready() -> void:
	var failed: int = 0
	for team: Dictionary in TEAMS:
		var won: int = 0
		var minutes: float = 0.0
		var stability: float = 0.0
		var bosses: float = 0.0
		var neglected: float = 0.0
		var ends: Dictionary = {}
		for i: int in RUNS:
			seed(1000 + i)
			var r: Dictionary = _play(team)
			won += 1 if r["won"] else 0
			minutes += float(r["min"]) / RUNS
			stability += float(r["low"]) / RUNS
			bosses += float(r["bosses"]) / RUNS
			neglected += float(r["neglected"]) / RUNS
			ends[r["end"]] = int(ends.get(r["end"], 0)) + 1
		var ok: bool = (won >= RUNS * 0.6) if team["expect"] == "WON" else (won <= RUNS * 0.2)
		failed += 0 if ok else 1
		print("SIM %-8s won=%d/%d avg_end=%.0f min lowest_stability=%.0f bosses=%.1f/8 neglected=%.1f ends=%s %s" % [team["name"], won, RUNS, minutes, stability, bosses, neglected, ends, "PASS" if ok else "FAIL"])
	var zero: float = _idle_zero_min()
	var ok_zero: bool = zero > 190.0 and zero < 235.0
	failed += 0 if ok_zero else 1
	print("SIM drain     stability reaches 0 after %.0f min without a single kill %s" % [zero, "PASS" if ok_zero else "FAIL"])
	print("SURVIVAL SIM %s failed=%d" % ["PASS" if failed == 0 else "FAIL", failed])
	get_tree().quit(0 if failed == 0 else 1)


func _idle_zero_min() -> float:
	var rules: RunRules = RunRules.new()
	rules.start(false, [])
	while rules.stability > 0.0 and not rules.is_time_up():
		rules.tick(1.0, true)
	return rules.elapsed_s / 60.0


func _every(rules: RunRules, seconds: float) -> bool:
	return seconds > 0.0 and randf() < 1.0 / seconds


func _play(team: Dictionary) -> Dictionary:
	var rules: RunRules = RunRules.new()
	rules.start(false, [])
	var village: float = VILLAGE_BUILDINGS + GameConfig.num("building.compound_core_max_hp", 1500.0)
	var next_boss_s: float = float(team.get("boss_first_min", 9999)) * 60.0
	var fight_left: float = 0.0
	var fight_id: StringName = &""
	var walk_left: float = 0.0
	var siege: bool = false
	var neglected: int = 0
	var low: float = 100.0
	var stood: bool = true
	while true:
		rules.tick(1.0, fight_left > 0.0)
		low = minf(low, rules.stability)
		var rough: float = 1.0 + 0.3 * (rules.beast_stage - 1)
		if _every(rules, float(team.get("pack_s", 0)) / 3.0):
			rules.on_pack_kill()
		if _every(rules, float(team.get("alpha_s", 0))):
			rules.restore(GameConfig.num("survival.alpha_kill_stability", 5.0), "alpha")
		for minute: int in team.get("outposts", []):
			if int(rules.elapsed_s) == minute * 60:
				rules.restore(GameConfig.num("survival.outpost_reclaim_stability", 10.0), "outpost")
		if _every(rules, float(team.get("death_s", 0)) / rough / (2.0 if fight_left > 0.0 else 1.0)):
			rules.on_death(int(team["size"]))
			if not stood and randf() < 0.35:
				return _result(rules, "squad_wipe", low, neglected)
		if fight_left > 0.0:
			fight_left -= 1.0
			if siege and rules.elapsed_s > walk_left and randf() >= float(team.get("guard", 0.0)):
				village -= GameConfig.num("survival.siege_damage", 220.0) / GameConfig.num("survival.siege_interval_s", 4.0)
			if fight_left <= 0.0:
				if randf() < float(team.get("win", 0.0)):
					rules.mark_beaten(fight_id)
					rules.restore(GameConfig.num("survival.boss_kill_stability", 20.0), "boss")
				elif fight_id == RunRules.FINAL_BOSS:
					return _result(rules, "cataclysm_countdown", low, neglected)
				siege = false
				next_boss_s = rules.elapsed_s + float(team.get("boss_gap_min", 9999)) * 60.0
				if rules.is_won():
					return _result(rules, "won", low, neglected)
		elif rules.elapsed_s >= next_boss_s:
			fight_id = RunRules.FINAL_BOSS if rules.unbeaten().is_empty() else rules.unbeaten().pick_random()
			fight_left = float(team["fight_min"]) * 60.0
		elif rules.is_neglect_due():
			neglected += 1
			fight_id = rules.unbeaten().pick_random()
			walk_left = rules.elapsed_s + GameConfig.num("combat_pass9.boss_march_min_duration_s", 240.0)
			fight_left = GameConfig.num("combat_pass9.boss_march_min_duration_s", 240.0) + float(team.get("fight_min", 10)) * 60.0
			siege = true
		if village <= 0.0 and stood:
			stood = false
			if team["name"] == "idle":
				return _result(rules, "squad_wipe", low, neglected)
		if rules.is_time_up():
			return _result(rules, "time_cap", low, neglected)
	return {}


func _result(rules: RunRules, end: String, low: float, neglected: int) -> Dictionary:
	return {"won": end == "won", "end": end, "min": rules.elapsed_s / 60.0, "low": low, "bosses": rules.beaten.size(), "neglected": neglected}
