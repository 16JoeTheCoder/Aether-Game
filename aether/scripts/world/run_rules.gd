class_name RunRules
extends RefCounted

## The survival rules as plain code: clock, stability, beast stage, beaten bosses and neglect.
## RunDirector drives it in the game, tools/survival_sim.gd drives it without one, and a save is its to_dict().

const FINAL_BOSS: StringName = &"ASHEN_COLOSSUS"

var elapsed_s: float = 0.0
var stability: float = 100.0
var beast_stage: int = 1
var beaten: Array[StringName] = []
## Bosses the crew has met: someone came near the lair, or the boss woke. The map shows the others as a question mark.
var found: Array[StringName] = []
var quick: bool = false
var mutators: Array[int] = []
## Play time since a boss was last awake.
var quiet_s: float = 0.0
var last_death_cost_s: float = -1000.0
var pack_earned: float = 0.0
var pack_kills: int = 0


func start(is_quick: bool, active_mutators: Array[int]) -> void:
	quick = is_quick
	mutators = active_mutators.duplicate()
	stability = GameConfig.num("mutators.RAPID_COLLAPSE.start_stability", 50.0) if mutators.has(GameTypes.MutatorId.RAPID_COLLAPSE) else GameConfig.num("stability_and_director.start_stability", 100.0)
	update_beast_stage()


## Quick test squeezes every waiting time.
func pace() -> float:
	return GameConfig.num("quick_test_pacing.time_scale_pacing", 6.0) if quick else 1.0


func duration_s() -> float:
	return GameConfig.num("quick_test_pacing.run_duration_s", 600.0) if quick else GameConfig.num("survival.run_duration_s", 14400.0)


func is_time_up() -> bool:
	return elapsed_s >= duration_s() and not is_won()


# --- Bosses --------------------------------------------------------------------------------------

func is_beaten(id: StringName) -> bool:
	return beaten.has(id)


## The finale stays shut until every other boss has fallen.
func is_locked(id: StringName) -> bool:
	return id == FINAL_BOSS and not unbeaten().is_empty()


func is_won() -> bool:
	return is_beaten(FINAL_BOSS)


## The bosses that still stand between the team and the finale.
func unbeaten() -> Array[StringName]:
	var out: Array[StringName] = []
	for kit: BossKitResource in Roster.boss_kits():
		if kit.boss_id != FINAL_BOSS and not beaten.has(kit.boss_id):
			out.append(kit.boss_id)
	return out


## True when this kill is new.
func mark_beaten(id: StringName) -> bool:
	if beaten.has(id):
		return false
	beaten.append(id)
	quiet_s = 0.0
	return true


func is_neglect_due() -> bool:
	return elapsed_s >= GameConfig.num("survival.neglect_min_elapsed_s", 1200.0) / pace() and quiet_s >= GameConfig.num("survival.neglect_after_s", 900.0) / pace() and not unbeaten().is_empty()


## Bosses that lose patience together: two under Double Feature.
func neglect_count() -> int:
	return mini(unbeaten().size(), 2 if mutators.has(GameTypes.MutatorId.DOUBLE_FEATURE) else 1)


# --- Clock and stability -------------------------------------------------------------------------

## `held`: a scene plays. Time passes, nothing is lost by it.
func tick(delta: float, boss_alive: bool, held: bool = false) -> void:
	elapsed_s += delta
	if held:
		return
	quiet_s = 0.0 if boss_alive else quiet_s + delta
	if not is_won():
		drain(drain_rate_per_min() / 60.0 * delta)


func drain_rate_per_min() -> float:
	var mins: float = elapsed_s / 60.0
	for tier: int in [1, 2]:
		if mins < GameConfig.num("survival.drain_tier%d_end_min" % tier, 80.0 * tier):
			return GameConfig.num("survival.drain_tier%d_per_min" % tier, 0.25 * tier)
	return GameConfig.num("survival.drain_tier3_per_min", 0.75)


func drain(amount: float) -> void:
	set_stability(stability - amount * (GameConfig.num("quick_test_pacing.stability_drain_mult", 3.0) if quick else 1.0))


func set_stability(pct: float) -> void:
	stability = clampf(pct, 0.0, 100.0)
	update_beast_stage()


## Returns what was really gained: more when the island is nearly lost, capped for ordinary packs.
func restore(amount: float, source: String = "generic") -> float:
	if amount <= 0.0:
		return 0.0
	var gain: float = amount
	if stability < GameConfig.num("survival.low_stability_threshold", 25.0):
		gain *= GameConfig.num("survival.low_stability_restore_mult", 1.5)
	if source == "pack":
		var cap: float = maxf(4.0, elapsed_s / 60.0) * GameConfig.num("survival.pack_kill_max_per_min", 0.125)
		gain = minf(gain, maxf(0.0, cap - pack_earned))
		pack_earned += gain
	set_stability(stability + gain)
	return gain


## Every third ordinary kill counts as a pack.
func on_pack_kill() -> float:
	pack_kills += 1
	if pack_kills < 3:
		return 0.0
	pack_kills = 0
	return restore(GameConfig.num("survival.pack_kill_stability", 1.0), "pack")


## Charges a hero's death, at most once a minute. Returns the share of the stash that is lost, or -1 when it was free.
func on_death(players: int) -> float:
	if elapsed_s - last_death_cost_s < GameConfig.num("survival.death_cost_cooldown_s", 60.0) and last_death_cost_s >= 0.0:
		return -1.0
	last_death_cost_s = elapsed_s
	var cost: float = lerpf(GameConfig.num("survival.death_stability_solo", 6.0), GameConfig.num("survival.death_stability_full_team", 3.0), float(clampi(players, 1, 5) - 1) / 4.0)
	set_stability(stability - cost * brutality())
	return GameConfig.num("survival.death_stash_loss_pct", 0.15) * brutality()


func death_stash_cap() -> int:
	return int(GameConfig.num("survival.death_stash_loss_cap", 150.0) * brutality())


func brutality() -> float:
	return 2.0 if mutators.has(GameTypes.MutatorId.IRONMAN_BRUTALITY) else 1.0


## Beasts grow at 50% and 25%, and only calm down once stability is well above the line again.
func update_beast_stage() -> void:
	var calm: float = GameConfig.num("survival.stage_recovery_hysteresis", 15.0)
	if stability <= 25.0:
		beast_stage = 3
	elif stability <= 50.0 and beast_stage < 2:
		beast_stage = 2
	if beast_stage == 3 and stability > 25.0 + calm:
		beast_stage = 2
	if beast_stage == 2 and stability > 50.0 + calm:
		beast_stage = 1


## Contracts add up, capped, and pay out on bosses, outposts and score. Never on pack drops.
static func contract_multiplier(active: Array[int]) -> float:
	var bonuses: Dictionary = GameConfig.section("survival.contract_bonuses")
	var mult: float = 1.0
	for id: int in active:
		mult += float(bonuses.get(str(GameTypes.MutatorId.find_key(id)), 0.0))
	return minf(mult, GameConfig.num("survival.contract_max_multiplier", 2.5))


# --- Save and late join --------------------------------------------------------------------------

func to_dict() -> Dictionary:
	return {
		"elapsed_s": elapsed_s, "stability": stability, "beast_stage": beast_stage, "quick": quick,
		"beaten": beaten.map(func(id: StringName) -> String: return String(id)), "mutators": mutators.duplicate(),
		"found": found.map(func(id: StringName) -> String: return String(id)),
		"quiet_s": quiet_s, "last_death_cost_s": last_death_cost_s, "pack_earned": pack_earned, "pack_kills": pack_kills,
	}


func from_dict(data: Dictionary) -> void:
	elapsed_s = float(data.get("elapsed_s", 0.0))
	stability = float(data.get("stability", 100.0))
	beast_stage = int(data.get("beast_stage", 1))
	quick = bool(data.get("quick", false))
	beaten.clear()
	for id: Variant in data.get("beaten", []):
		beaten.append(StringName(str(id)))
	found.clear()
	for id: Variant in data.get("found", []):
		found.append(StringName(str(id)))
	mutators.clear()
	for id: Variant in data.get("mutators", []):
		mutators.append(int(id))
	quiet_s = float(data.get("quiet_s", 0.0))
	last_death_cost_s = float(data.get("last_death_cost_s", -1000.0))
	pack_earned = float(data.get("pack_earned", 0.0))
	pack_kills = int(data.get("pack_kills", 0))
