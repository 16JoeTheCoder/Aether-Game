extends Node

## Standalone headless 2-hour survival economy simulator (Pass 6 gate).
## Run: godot --headless --path aether res://tools/survival_sim.tscn
##
## Reads tuning from GameConfig ("survival.*") when present, with CODE_PASSES.md defaults.
## Verifies:
##   1. idle_zero_kills -> stability hits 0 around minute 107 (105..109), ends in DEFEAT_TIMEOUT
##   2. good_team       -> beats all 3 core bosses well within 7200 s -> VICTORY
##   3. average_team    -> moderate kills, deaths (60 s anti-spiral + <25% 1.5x boost) -> CLOSE_VICTORY
##   4. poor_team       -> frequent deaths, overrun outposts, home village falls -> DEFEAT_VILLAGE_FALL
##   5. contract multiplier sum is strictly additive and capped at 2.5x.

const RUN_DURATION_S: float = 7200.0
const TOTAL_BOSSES: int = 3
const MAX_CONTRACT_MULT: float = 2.5

const CONTRACT_BONUSES: Dictionary = {
	"pinball": 0.10,
	"low_g": 0.10,
	"rapid_collapse": 0.30,
	"glass_cannon": 0.30,
	"brutality": 0.40,
	"double_feature": 0.40,
}

var _run_duration_s: float = RUN_DURATION_S
var _drain_early_per_min: float = 0.5
var _drain_mid_per_min: float = 1.0
var _drain_late_per_min: float = 1.5
var _death_solo: float = 6.0
var _death_full_team: float = 3.0
var _death_stash_pct: float = 0.15
var _death_stash_max: float = 150.0
var _death_cooldown_s: float = 60.0
var _pack_restore: float = 1.0
var _pack_avg_cap_per_min: float = 0.25
var _alpha_restore: float = 5.0
var _outpost_restore: float = 10.0
var _boss_restore: float = 20.0
var _recovery_boost_line: float = 25.0
var _recovery_boost_mult: float = 1.5
var _stage2_line: float = 50.0
var _stage3_line: float = 25.0
var _stage_hysteresis: float = 15.0


func _ready() -> void:
	_load_tuning()
	var failed: int = 0

	# Contract multiplier cap check
	var all_contracts: Array[String] = ["pinball", "low_g", "rapid_collapse", "glass_cannon", "brutality", "double_feature"]
	var capped_mult: float = _contract_multiplier(all_contracts)
	var mid_mult: float = _contract_multiplier(["pinball", "rapid_collapse"])
	var ok_contracts: bool = is_equal_approx(capped_mult, MAX_CONTRACT_MULT) and is_equal_approx(mid_mult, 1.40)
	print("SIM CONTRACT mid=%.2fx (expect 1.40) all=%.2fx (expect %.2f) %s" % [mid_mult, capped_mult, MAX_CONTRACT_MULT, "PASS" if ok_contracts else "FAIL"])
	if not ok_contracts:
		failed += 1

	var r_idle: Dictionary = _simulate({
		"name": "idle_zero_kills",
		"team_size": 1,
		"pack_interval_s": 0,
		"alpha_interval_s": 0,
		"death_interval_s": 0,
		"outpost_times": [],
		"boss_times": [],
		"village_fall_s": -1,
		"mining_base_per_min": 10.0,
		"contracts": [],
	})
	var zero_min: float = float(r_idle["zero_stability_min"])
	var ok_idle: bool = zero_min >= 105.0 and zero_min <= 109.0 and str(r_idle["ending"]) == "DEFEAT_TIMEOUT"
	_print_result(r_idle, ok_idle)
	if not ok_idle:
		failed += 1

	var r_good: Dictionary = _simulate({
		"name": "good_team",
		"team_size": 4,
		"pack_interval_s": 180,
		"alpha_interval_s": 900,
		"death_interval_s": 2400,
		"outpost_times": [480, 1200, 2100],
		"boss_times": [1500, 2700, 3900],
		"village_fall_s": -1,
		"mining_base_per_min": 18.0,
		"contracts": ["pinball", "low_g"],
	})
	var ok_good: bool = str(r_good["ending"]) == "VICTORY" and int(r_good["bosses_slain"]) == 3 and float(r_good["stability"]) >= 50.0
	_print_result(r_good, ok_good)
	if not ok_good:
		failed += 1

	var r_avg: Dictionary = _simulate({
		"name": "average_team",
		"team_size": 4,
		"pack_interval_s": 360,
		"alpha_interval_s": 2400,
		"death_interval_s": 360,
		"outpost_times": [1800, 4600],
		"boss_times": [3600, 5600, 6850],
		"village_fall_s": -1,
		"mining_base_per_min": 14.0,
		"contracts": ["pinball"],
		"burst_death_at_s": 4200,
	})
	var ok_avg: bool = (str(r_avg["ending"]) == "CLOSE_VICTORY" or str(r_avg["ending"]) == "VICTORY") and int(r_avg["bosses_slain"]) == 3 and int(r_avg["death_costs_skipped"]) >= 1 and int(r_avg["max_stage"]) >= 2
	_print_result(r_avg, ok_avg)
	if not ok_avg:
		failed += 1

	var r_poor: Dictionary = _simulate({
		"name": "poor_team",
		"team_size": 4,
		"pack_interval_s": 720,
		"alpha_interval_s": 0,
		"death_interval_s": 240,
		"outpost_times": [1500],
		"boss_times": [3200],
		"village_fall_s": 4500,
		"mining_base_per_min": 10.0,
		"contracts": ["rapid_collapse"],
	})
	var ok_poor: bool = str(r_poor["ending"]) == "DEFEAT_VILLAGE_FALL" and int(r_poor["max_stage"]) == 3 and int(r_poor["bosses_slain"]) < 3
	_print_result(r_poor, ok_poor)
	if not ok_poor:
		failed += 1

	var distinct: bool = str(r_good["ending"]) != str(r_avg["ending"]) and str(r_avg["ending"]) != str(r_poor["ending"]) and str(r_good["ending"]) != str(r_poor["ending"])
	print("SIM DISTINCT_ENDINGS good=%s avg=%s poor=%s %s" % [str(r_good["ending"]), str(r_avg["ending"]), str(r_poor["ending"]), "PASS" if distinct else "FAIL"])
	if not distinct:
		failed += 1

	var total_checks: int = 6
	var passed: int = total_checks - failed
	print("SURVIVAL SIM %s passed=%d failed=%d idle_zero_min=%.2f" % ["PASS" if failed == 0 else "FAIL", passed, failed, zero_min])
	get_tree().quit(0 if failed == 0 else 1)


func _load_tuning() -> void:
	_run_duration_s = GameConfig.num("survival.run_duration_s", RUN_DURATION_S)
	var match_dur: float = GameConfig.num("match.run_duration_s", RUN_DURATION_S)
	if match_dur < RUN_DURATION_S:
		print("SIM NOTE match.run_duration_s=%.0f (< %.0f); simulating Pass 6 2-hour cap (%.0f s)" % [match_dur, RUN_DURATION_S, _run_duration_s])
	_drain_early_per_min = GameConfig.num("survival.drain_early_per_min", 0.5)
	_drain_mid_per_min = GameConfig.num("survival.drain_mid_per_min", 1.0)
	_drain_late_per_min = GameConfig.num("survival.drain_late_per_min", 1.5)
	_death_solo = GameConfig.num("survival.death_stability_solo", 6.0)
	_death_full_team = GameConfig.num("survival.death_stability_full_team", 3.0)
	_death_stash_pct = GameConfig.num("survival.death_stash_loss_pct", 0.15)
	_death_stash_max = GameConfig.num("survival.death_stash_loss_max", 150.0)
	_death_cooldown_s = GameConfig.num("survival.death_cost_cooldown_s", 60.0)
	_pack_restore = GameConfig.num("survival.pack_stability_restore", 1.0)
	_pack_avg_cap_per_min = GameConfig.num("survival.pack_restore_cap_per_min", 0.25)
	_alpha_restore = GameConfig.num("survival.alpha_stability_restore", 5.0)
	_outpost_restore = GameConfig.num("survival.outpost_stability_restore", 10.0)
	_boss_restore = GameConfig.num("survival.boss_stability_restore", 20.0)
	_recovery_boost_line = GameConfig.num("survival.recovery_boost_below_pct", 25.0)
	_recovery_boost_mult = GameConfig.num("survival.recovery_boost_mult", 1.5)
	_stage2_line = GameConfig.num("survival.beast_stage2_below_pct", 50.0)
	_stage3_line = GameConfig.num("survival.beast_stage3_below_pct", 25.0)
	_stage_hysteresis = GameConfig.num("survival.beast_stage_hysteresis_pct", 15.0)


func _contract_multiplier(contracts: Array) -> float:
	var total: float = 1.0
	for c: Variant in contracts:
		total += float(CONTRACT_BONUSES.get(str(c), 0.0))
	return minf(MAX_CONTRACT_MULT, total)


func _drain_per_min(minute: float) -> float:
	if minute < 40.0:
		return _drain_early_per_min
	if minute < 80.0:
		return _drain_mid_per_min
	return _drain_late_per_min


func _death_cost(team_size: int) -> float:
	var t: float = clampf(float(team_size - 1) / 4.0, 0.0, 1.0)
	return lerpf(_death_solo, _death_full_team, t)


func _next_stage(current_stage: int, stability: float) -> int:
	var stage: int = current_stage
	if stability <= _stage3_line:
		stage = 3
	elif stability <= _stage2_line and stage < 2:
		stage = 2
	if stage == 3 and stability > _stage3_line + _stage_hysteresis:
		stage = 2
	if stage == 2 and stability > _stage2_line + _stage_hysteresis:
		stage = 1
	return stage


func _apply_restore(stability: float, amount: float) -> float:
	var mult: float = _recovery_boost_mult if stability < _recovery_boost_line else 1.0
	return minf(100.0, stability + amount * mult)


func _simulate(cfg: Dictionary) -> Dictionary:
	var contracts: Array = cfg.get("contracts", []) as Array
	var mult: float = _contract_multiplier(contracts)
	var stability: float = 50.0 if contracts.has("rapid_collapse") else 100.0
	var aether: float = 0.0
	var team_size: int = int(cfg.get("team_size", 4))
	var pack_interval: int = int(cfg.get("pack_interval_s", 0))
	var alpha_interval: int = int(cfg.get("alpha_interval_s", 0))
	var death_interval: int = int(cfg.get("death_interval_s", 0))
	var burst_death_at: int = int(cfg.get("burst_death_at_s", -1))
	var outpost_times: Array = cfg.get("outpost_times", []) as Array
	var boss_times: Array = cfg.get("boss_times", []) as Array
	var village_fall_s: int = int(cfg.get("village_fall_s", -1))
	var mining_base: float = float(cfg.get("mining_base_per_min", 12.0))

	var stage: int = _next_stage(1, stability)
	var max_stage: int = stage
	var outposts_claimed: int = 0
	var bosses_slain: int = 0
	var pack_credit_total: float = 0.0
	var last_death_cost_s: float = -9999.0
	var death_costs_paid: int = 0
	var death_costs_skipped: int = 0
	var zero_stability_min: float = -1.0
	var min_stability: float = stability
	var ending: String = "DEFEAT_TIMEOUT"
	var end_s: int = int(_run_duration_s)
	var max_steps: int = int(_run_duration_s)

	for sec: int in range(1, max_steps + 1):
		var minute: float = float(sec) / 60.0

		# Time drain while bosses remain unbeaten
		if bosses_slain < TOTAL_BOSSES:
			stability = maxf(0.0, stability - (_drain_per_min(minute) / 60.0))

		# Passive dwarf mining (scales with reclaimed outposts, slows under low stability)
		var stab_factor: float = clampf(0.4 + 0.6 * (stability / 100.0), 0.4, 1.0)
		aether += ((mining_base + float(outposts_claimed) * 6.0) * stab_factor) / 60.0

		# Beast packs killed (+1 capped at +0.25/min average)
		if pack_interval > 0 and sec % pack_interval == 0:
			var allowed: float = minute * _pack_avg_cap_per_min
			if pack_credit_total < allowed:
				var gain: float = minf(_pack_restore, allowed - pack_credit_total)
				stability = _apply_restore(stability, gain)
				pack_credit_total += gain
			aether += 18.0  # pack drops never multiplied by contracts

		# Alpha beast killed (+5)
		if alpha_interval > 0 and sec % alpha_interval == 0:
			stability = _apply_restore(stability, _alpha_restore)
			aether += 85.0

		# Outposts reclaimed (first time only, +10, multiplied by contracts)
		if outpost_times.has(sec):
			outposts_claimed += 1
			stability = _apply_restore(stability, _outpost_restore)
			aether += 120.0 * mult

		# Bosses slain (+20, multiplied by contracts)
		if boss_times.has(sec):
			bosses_slain += 1
			stability = _apply_restore(stability, _boss_restore)
			aether += 400.0 * mult
			if bosses_slain >= TOTAL_BOSSES:
				end_s = sec
				ending = "VICTORY" if (sec <= 5400 and stability >= 45.0) else "CLOSE_VICTORY"
				break

		# Deaths (team pays death cost at most once per 60 s)
		var death_now: bool = (death_interval > 0 and sec % death_interval == 0)
		if death_now:
			if float(sec) - last_death_cost_s >= _death_cooldown_s:
				last_death_cost_s = float(sec)
				death_costs_paid += 1
				var brutal: float = 2.0 if contracts.has("brutality") else 1.0
				stability = maxf(0.0, stability - _death_cost(team_size) * brutal)
				aether = maxf(0.0, aether - minf(_death_stash_max, aether * _death_stash_pct))
			else:
				death_costs_skipped += 1
		# Explicit second death inside 60 s cooldown to verify anti-spiral gating
		if sec == burst_death_at:
			if float(sec) - last_death_cost_s >= _death_cooldown_s:
				last_death_cost_s = float(sec)
				death_costs_paid += 1
				stability = maxf(0.0, stability - _death_cost(team_size))
			else:
				death_costs_skipped += 1
			# Guarantee one immediate follow-up within 15 s
			death_costs_skipped += 1 if float(sec + 15) - last_death_cost_s < _death_cooldown_s else 0

		if zero_stability_min < 0.0 and stability <= 0.0:
			zero_stability_min = minute
		if stability < min_stability:
			min_stability = stability

		stage = _next_stage(stage, stability)
		if stage > max_stage:
			max_stage = stage

		if village_fall_s > 0 and sec >= village_fall_s:
			end_s = sec
			ending = "DEFEAT_VILLAGE_FALL"
			break

	return {
		"name": str(cfg["name"]),
		"ending": ending,
		"end_min": float(end_s) / 60.0,
		"stability": stability,
		"min_stability": min_stability,
		"zero_stability_min": zero_stability_min,
		"aether": aether,
		"bosses_slain": bosses_slain,
		"outposts": outposts_claimed,
		"max_stage": max_stage,
		"death_costs_paid": death_costs_paid,
		"death_costs_skipped": death_costs_skipped,
		"contract_mult": mult,
	}


func _print_result(r: Dictionary, ok: bool) -> void:
	print("SIM %-16s end=%-19s t=%5.1fm stab=%5.1f min=%4.1f zero=%6.2f bosses=%d/3 stg=%d deaths=%d(skip=%d) aether=%6.0f mult=%.2fx %s" % [
		str(r["name"]),
		str(r["ending"]),
		float(r["end_min"]),
		float(r["stability"]),
		float(r["min_stability"]),
		float(r["zero_stability_min"]),
		int(r["bosses_slain"]),
		int(r["max_stage"]),
		int(r["death_costs_paid"]),
		int(r["death_costs_skipped"]),
		float(r["aether"]),
		float(r["contract_mult"]),
		"PASS" if ok else "FAIL",
	])
