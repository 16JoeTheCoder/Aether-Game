class_name RingwrightHero
extends PetrelHero

## Hero #4 — Ringwright: golden-teal chakram warden with hovering ring propulsion,
## returning ring saw, snare cage, parry guard, and ring-step blink.


func _kit_path() -> String:
	return "res://data/heroes/ringwright_kit.tres"


func _make_animator() -> HeroRigAnimator:
	var s: Script = load("res://scripts/player/ringwright_animator.gd") as Script
	return s.new() as HeroRigAnimator if s != null else HeroRigAnimator.new()


func _make_combat() -> HeroCombat:
	return RingwrightCombat.new()


func _suit_hp() -> float:
	return GameConfig.num("hero_ringwright.max_hp", 190.0)
