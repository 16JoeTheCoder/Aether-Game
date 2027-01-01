class_name HeroKitResource
extends Resource

## Hero-agnostic kit definition (data-driven hero spine, POST_ZIP_DELTA v2.1).
## Pass 1 ships exactly one kit: res://data/heroes/iron_man_kit.tres (created by Main in Phase 0).
## Heroes #2–#5 (STORM_BREAKER, RIFT_WEAVER, MACH_BLINK, AEGIS_TITAN) plug in later as new .tres files
## plus their own scene — no refactor of the HUD, lobby, JARVIS or PhysicsImpactBus.

@export var hero_id: StringName = &"IRON_MAN"                         # matches GameTypes.HeroId keys
@export var display_name: String = "Iron Man"
@export var subtitle: String = "Armored Arcane-Tech Flyer"
@export var glb_role_key: String = "hero_iron_man"                    # AssetResolver role key
@export var hero_scene_path: String = "res://scenes/player/iron_man_hero.tscn"
@export var socket_map: Dictionary = {
	"palm_l": "Socket_PalmL", "palm_r": "Socket_PalmR", "chest_core": "Socket_ChestCore",
	"shoulder_l": "Socket_ShoulderPodL", "shoulder_r": "Socket_ShoulderPodR",
	"boot_l": "Socket_BootJetL", "boot_r": "Socket_BootJetR", "back_flaps": "Socket_BackFlaps", "head_visor": "Socket_HeadVisor"
}
@export var mark_submeshes: Dictionary = {
	"MK1_SCRAP": "MkI_ScrapPlates", "MK2_AERIAL": "MkII_ShoulderPods", "OMEGA_SUIT": "Omega_WingFlaps_ChestAperture"
}
@export var ground_speed: float = 8.5
@export var hover_speed: float = 16.0
@export var boost_speed: float = 62.0
@export var max_roll_bank_deg: float = 40.0
@export var ability_tags: Array[StringName] = [&"repulsor", &"micro_missiles", &"unibeam", &"superhero_slam", &"tractor_grab", &"air_brake_roll", &"assemble"]
@export var movement_states: Array[StringName] = [
	&"GROUNDED", &"HOVER", &"FLIGHT_CRUISE", &"FLIGHT_BOOST", &"ICING_STALL",
	&"AERIAL_EXECUTION", &"RAGDOLL", &"MORTAL_DEPOWERED", &"DOWNED"
]
@export var origin_beats: Array[StringName] = [&"MK1_SCRAP", &"MK2_AERIAL", &"OMEGA_SUIT"]
@export var augment_pool: Array[int] = []
@export var primary_color: Color = Color(0.76, 0.11, 0.12)
@export var accent_color: Color = Color(0.92, 0.72, 0.2)
@export var emissive_color: Color = Color(0.25, 0.85, 1.0)
@export var ultimate_id: StringName = &"unibeam"
@export var default_origin_tier: int = GameTypes.OriginTier.MK1_SCRAP
@export var max_augments: int = 4
@export var prism_relay_compatible: bool = true
@export var passive_marker: String = "MRK-1"
## Appended in Pass 1B: what a new hero needs so that nothing else has to know its name.
@export var model_path: String = ""
## Clothes for a pack body, by species (assets/models/raider_gear). Empty: the model comes dressed.
@export var gear: String = ""
@export_multiline var controls_hint: String = ""
## The shared key layout, in this hero's words: slots 1-3 as [name, LMB / RMB], stances of Z, and Q, E, R, V, X.
@export var weapon_names: Array[String] = ["Weapon 1", "Weapon 2", "Weapon 3"]
@export var weapon_modes: Array[String] = ["", "", ""]
@export var stance_names: Array[String] = ["THRUST", "WEAPON", "SHIELD"]
@export var ability_names: Array[String] = ["Q", "E", "R", "Finisher", "Ultimate"]
## Own liveries by cosmetic preset: [primary, accent, emissive]. Missing presets use the crew-wide ones.
@export var liveries: Dictionary = {}
## The display in the helmet: lock brackets, damage arcs and waits at the reticle instead of the plain one.
@export var tactical_visor: bool = false
## One bar of energy, shown as a reactor ring. Without it: the energy bar and the heat arc.
@export var energy_ring_hud: bool = false
## How this hero gets off a harpoon.
@export var break_free_hint: String = "ROLL [ALT]"


## Safe loader: returns a default Iron Man kit when the resource is missing (never null).
static func load_kit(path: String) -> HeroKitResource:
	if path.is_empty() or not ResourceLoader.exists(path):
		return HeroKitResource.new()
	var res: Resource = ResourceLoader.load(path)
	if res is HeroKitResource:
		return res as HeroKitResource
	return HeroKitResource.new()
