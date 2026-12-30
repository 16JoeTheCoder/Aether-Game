class_name HexhandHero
extends PetrelHero

## Hero #6 — Hexhand: kinetic arcane duelist combining charged talisman cards,
## a 3-hit explosive staff melee combo, card traps, and acrobatic staff vaulting.


func _kit_path() -> String:
	return "res://data/heroes/hexhand_kit.tres"


func _make_animator() -> HeroRigAnimator:
	var s: Script = load("res://scripts/player/hexhand_animator.gd") as Script
	return s.new() as HeroRigAnimator if s != null else HeroRigAnimator.new()


func _make_combat() -> HeroCombat:
	return HexhandCombat.new()


func _suit_hp() -> float:
	return GameConfig.num("hero_hexhand.max_hp", 185.0)


## Signature move (Addendum 1B): Alt / air-brake performs acrobatic Arcane Staff Vault on ground or in air.
func _update_state(delta: float, can_act: bool) -> void:
	if can_act and Input.is_action_just_pressed("air_brake_roll") and _combat != null and _combat.has_method("ability_q"):
		_combat.call("ability_q")
		return
	super(delta, can_act)
