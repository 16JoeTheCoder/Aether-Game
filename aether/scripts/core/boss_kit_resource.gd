class_name BossKitResource
extends Resource

## Everything the game needs to know about one titan. A new boss is a kit in data/bosses, a scene and a BossBase
## subclass with its moves; the director, HUD, lobby and cutscene read the kit and never change.

@export var boss_id: StringName = &"ASHEN_COLOSSUS"
@export var display_name: String = "The Ashen Colossus"
@export var ascended_name: String = "Ascended Colossus"
@export var arrival_line: String = "It is marching on the village"
@export var salvage_name: String = "core"
@export var boss_scene_path: String = "res://scenes/boss/ashen_colossus.tscn"
@export var model_path: String = "res://assets/models/colossus_lod0.glb"

@export_group("Body")
## Metres of finished height divided by the scale: the config's 4.5 on a 1.75 m model is about 19 m with 2.4.
@export var model_factor: float = 2.4
@export var base_scale: float = 4.5
@export var ascended_scale: float = 5.5
@export var base_hp: float = 8500.0
@export var ascended_hp: float = 13500.0
@export var plate_count: int = 4
@export var plate_hp: float = 750.0
@export var plate_reach_m: float = 4.6
@export var march_speed: float = 5.6
@export var glow_color: Color = Color(1.0, 0.32, 0.06)
## Backlight behind the silhouette: pick the opposite of the body colour.
@export var halo_color: Color = Color(0.45, 0.8, 1.0)

@export_group("Animation")
@export var looping_clips: Array[String] = ["idle", "march", "beam"]
## Species key and clip names for models that borrow the Universal Animation Library. Empty when the model has its own.
@export var clip_species: String = ""
@export var clip_map: Dictionary = {}

@export_group("Climbable hide")
@export var surface_bones: Array[String] = ["Head", "spine_03", "upperarm_l", "upperarm_r", "pelvis"]
@export var surface_offsets: Array[Vector3] = [Vector3(0, 0.12, 0), Vector3(0, 0.12, 0), Vector3(0, 0.12, 0), Vector3(0, 0.12, 0), Vector3.ZERO]
@export var surface_sizes: Array[Vector3] = [Vector3(0.26, 0.3, 0.3), Vector3(0.62, 0.42, 0.5), Vector3(0.3, 0.34, 0.3), Vector3(0.3, 0.34, 0.3), Vector3(0.44, 0.3, 0.36)]
