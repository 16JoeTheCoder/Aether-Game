class_name RootcallerHero
extends PetrelHero

## Hero #5 — Rootcaller: earth & nature warden who raises rocks straight from bare ground,
## snares packs with living roots, builds temporary stone cover walls, and launches foes skyward.


func _kit_path() -> String:
	return "res://data/heroes/rootcaller_kit.tres"


func _make_animator() -> HeroRigAnimator:
	var s: Script = load("res://scripts/player/rootcaller_animator.gd") as Script
	return s.new() as HeroRigAnimator if s != null else HeroRigAnimator.new()


func _make_combat() -> HeroCombat:
	return RootcallerCombat.new()


func _suit_hp() -> float:
	return GameConfig.num("hero_rootcaller.max_hp", 240.0)


func _air_state() -> int:
	return GameTypes.MovementState.GROUNDED
