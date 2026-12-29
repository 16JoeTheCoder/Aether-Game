class_name Identity
extends RefCounted

## Names, voice, palettes and model paths of the two original leads.
## The frozen contract in scripts/shared keeps its working ids (HeroId.IRON_MAN = slot 0, jarvis_* signals);
## nothing the player sees uses them. Everything visible comes from here.

const HERO_NAME: String = "Petrel"
const HERO_SUBTITLE: String = "Storm-Runner Flight Suit"
const HERO_MODEL: String = "res://assets/models/petrel_lod0.glb"
const HERO_KIT: String = "res://data/heroes/petrel_kit.tres"
const HERO_SCENE: String = "res://scenes/player/petrel_hero.tscn"
const COMPANION_NAME: String = "Halyard"
const COMPANION_MODEL: String = "res://assets/models/jarvis_companion_lod0.glb"
const COMPANION_SCENE: String = "res://scenes/enemies/halyard.tscn"
const COMPANION_PEER_ID: int = 9001
const BEAM_NAME: String = "Keel Beam"

## Halyard is a dry old bosun. Keys match the event categories in HalyardWingman.
const LINES: Dictionary = {
	"friendly_launch": "Crewmate overboard, Captain. Upward, mostly.",
	"icing_stall": "We're icing up. Point us at the ground and mean it.",
	"plate_drop": "Plate's come loose off the big fellow. Finders keepers.",
	"last_stand": "Beacon's dark. No more second chances, so spend this one well.",
	"prism_ready": "Prism's trimmed and holding. Shoot through me, not at me.",
	"tow_rescue": "Line's on you, Captain. Do stop wriggling.",
	"supercharged_boss": "That one's bigger than the chart said. I never liked the chart.",
	"aerial_execution": "Clean catch. I'll be scrubbing the hull till spring.",
	"upgrade": "New rigging fitted. Feels a decade younger. Sounds a decade older.",
	"early_rise": "Horizon just stood up, Captain.",
}

const ROASTS: Array[String] = [
	"%s sent %s %.0f metres. The gulls filed a complaint.",
	"%s called it teamwork. %s called it %.0f metres of regret.",
	"%s, %s, %.0f metres. I've logged it under 'weather'.",
]

## Lobby plaques: hero slot -> [name, subtitle, colour].
const ROSTER: Array[Array] = [
	["Petrel", "Storm-Runner Flight Suit", Color(1.0, 0.55, 0.2)],
	["Tempest", "Thunderhead Brawler", Color(0.45, 0.7, 1.0)],
	["Skein", "Loom-Line Slinger", Color(1.0, 0.4, 0.3)],
	["Ringwright", "Chakram Warden", Color(0.28, 0.92, 0.85)],
	["Rootcaller", "Stone & Thorn Warden", Color(0.45, 0.96, 0.38)],
	["Hexhand", "Arcane Card & Staff Duelist", Color(0.98, 0.26, 0.78)],
]

const PALETTE_NAMES: Array[String] = ["Storm & Bone", "Carbon Cyan", "Silver Blue", "Inferno", "Ascended White"]
const _PALETTE_KEYS: Array[String] = ["", "STEALTH_CARBON_CYAN", "TITANIUM_SILVER_BLUE", "INFERNO_PLASMA", "WHITE_GOLD_ASCENDED"]


## {primary, accent, emissive} colours. Preset 0 is Petrel's own livery; the rest come from game_config.json.
static func palette(preset: int) -> Dictionary:
	var out: Dictionary = {"primary": Color(0.1, 0.24, 0.4), "accent": Color(0.8, 0.76, 0.64), "emissive": Color(1.0, 0.5, 0.14)}
	if preset > 0 and preset < _PALETTE_KEYS.size():
		var raw: Dictionary = GameConfig.section("cosmetics." + _PALETTE_KEYS[preset])
		for key: String in out.keys():
			var c: Array = raw.get(key, [])
			if c.size() >= 3:
				out[key] = Color(float(c[0]), float(c[1]), float(c[2]))
	return out


static var _scenes: Dictionary = {}


static func release() -> void:
	_scenes.clear()


## Instantiates a model scene, or a labelled box when it is missing, so a partial checkout still runs.
static func model(path: String, size: Vector3, color: Color) -> Node3D:
	if ResourceLoader.exists(path):
		# Kept, so a second hammer or shard never touches the disk again.
		if not _scenes.has(path):
			_scenes[path] = load(path) as PackedScene
		var scene: PackedScene = _scenes[path] as PackedScene
		if scene != null:
			var built: Node3D = scene.instantiate() as Node3D
			if path.contains("/models/custom/") or path.contains("/models/shared_attachments/"):
				SurfaceKit.dress_prop(built)
			return built
	var holder: Node3D = Node3D.new()
	var box: MeshInstance3D = Fx.mesh(Fx.box(size), Fx.matte(color))
	box.position.y = size.y * 0.5
	holder.add_child(box)
	holder.set_meta("asset_resolver_placeholder", true)
	return holder
