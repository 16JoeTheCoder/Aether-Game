class_name GameTypes
extends RefCounted

## Frozen Phase-0 Contracts — Single Source of Enums, Sockets & Typed Payloads.
## Workers MUST NOT edit this file. Lead owns all schema changes.

enum GamePhase {
	LOBBY_DANGER_ROOM,
	ACTIVE_RUN,
	DESPERATE_LAST_STAND,
	VICTORY_CUTSCENE,
	POST_RUN_SUMMARY,
	SQUAD_WIPE
}

enum SuitMode {
	THRUSTERS,
	WEAPONS,
	SHIELDS
}

enum MovementState {
	GROUNDED,
	HOVER,
	FLIGHT_CRUISE,
	FLIGHT_BOOST,
	ICING_STALL,
	AERIAL_EXECUTION,
	RAGDOLL,
	MORTAL_DEPOWERED,
	DOWNED
}

enum OriginTier {
	MK1_SCRAP,
	MK2_AERIAL,
	OMEGA_SUIT
}

enum StabilityTier {
	GOLDEN_MYTHIC,
	FRACTURED_SKY,
	RIFT_STORM,
	CATACLYSM
}

enum BiomeType {
	COMPOUND_PLATEAU,
	SUNLIT_WILDS,
	BASALT_CANYONS,
	CRYSTAL_HIGHLANDS,
	ASH_RIFT
}

enum BuildModuleType {
	REINFORCED_WALL,
	CATWALK_FLOOR,
	RAMP_45,
	KINETIC_JUMP_PAD,
	ARC_AUTO_TURRET,
	AETHER_CAPACITOR,
	REPULSOR_BUMPER,
	TARGETING_PYLON
}

enum ProtocolType {
	SHOCK_FENCE_PULSE,
	ORBITAL_REPULSOR_BARRAGE
}

enum MissionType {
	AETHER_SIPHON_SPIRE,
	UNSTABLE_RELIC_ESCORT,
	COLOSSUS_HUNT,
	EMERGENCY_COMPOUND_SIEGE,
	AETHER_METEOR
}

enum JarvisTier {
	TIER_1_RECON = 1,
	TIER_2_PRISM = 2,
	TIER_3_OVERDRIVE = 3
}

enum JarvisState {
	ESCORT,
	INTERCEPT,
	COMBO_SYNC,
	RESCUE_TOW,
	RAGDOLL_SPIN
}

enum RiftWeatherType {
	CLEAR,
	BLOOD_MOON_FRENZY,
	LOW_GRAVITY_SHATTER,
	ARCANE_LIGHTNING_STORM,
	DENSE_ASH_FOG
}

enum AugmentType {
	TWIN_LINKED_MISSILES,
	REPULSOR_GRAVITY_WELL,
	AFTERBURNER_NAPALM_WAKE,
	KINETIC_ABSORBER_SHIELD,
	METEOR_DIVE_THRUSTERS,
	AUXILIARY_DRONE_SWARM,
	RICOCHET_STORM_HAMMER,
	STATIC_VORTEX,
	METEOR_ANVIL,
	SYMBIOTE_IMPACT_WEBS,
	TRIPLE_TETHER_WRECKING_BALL,
	RAPID_RESCUE_SLINGSHOT
}

enum PingType {
	BOSS_WEAKPOINT,
	POWER_CORE_RESCUE,
	ORBITAL_DROP_ZONE,
	COMPOUND_BREACH,
	RALLY_HERE,
	ASSEMBLE_CONVERGENCE
}

enum MutatorId {
	PINBALL_CHAOS,
	ORBITAL_LOW_G,
	RAPID_COLLAPSE,
	GLASS_CANNON,
	IRONMAN_BRUTALITY,
	DOUBLE_FEATURE
}

enum CosmeticPresetId {
	CRIMSON_GOLD,
	STEALTH_CARBON_CYAN,
	TITANIUM_SILVER_BLUE,
	INFERNO_PLASMA,
	WHITE_GOLD_ASCENDED
}

enum EnemyGimmickType {
	STANDARD,
	BILE_TICK,
	HOOK_HARPY,
	MIRROR_SENTINEL,
	RIFT_LEECH_JUGGERNAUT,
	SIEGE_BREACHER,
	VOID_HUNTER
}

enum BadgeId {
	ASCENDED_SLAYER,
	LAST_STAND_CLUTCH,
	UNTOUCHED_COMPOUND,
	FASTBALL_SPECIAL,
	FRIENDLY_FIRE_MENACE,
	ICED_OUT,
	SKY_CARRIER,
	LAST_HERO_STANDING,
	OVERCLOCK_MASTER
}

enum BossPhase {
	DORMANT,
	SKY_TEAR_INTRO,
	PHASE_1_ARMORED_MARCH,
	PHASE_2_SKY_BREAKER,
	PHASE_3_CORE_MELTDOWN,
	COLLAPSE_MONUMENT,
	EARLY_RISING
}

## Full 5-Hero roster ids (Pass 1 builds ONLY HeroId.IRON_MAN; 2–5 are holographic lobby silhouettes
## + data slots in HeroKitResource so they plug in later without refactors).
enum HeroId {
	IRON_MAN,
	STORM_BREAKER,
	RIFT_WEAVER,
	MACH_BLINK,
	AEGIS_TITAN,
	WEB_SLINGER
}

## Tactical Overlord Mode (Desperate Last Stand): eliminated players command the compound
## instead of spectating. `OverlordMode` is the HUD/command-terminal state;
## `OverlordAction` is what gets sent through NetProtocol.request_overlord_action().
enum OverlordMode {
	NONE,
	TURRET,
	PYLON_PAINT,
	BARRAGE,
	PILOT_JARVIS
}

enum OverlordAction {
	FIRE_TURRET,
	PAINT_PYLON_LOCK,
	CALL_ORBITAL_BARRAGE,
	PILOT_JARVIS
}

enum HitTag {
	CHIP,
	STAGGER,
	LAUNCH
}

enum HitPhase {
	NONE,
	LAUNCH,
	IMPACT,
	DOWN,
	GET_UP
}

## Danger Room "Wall of Shame" record: the previous match's worst friendly-fire launch.
## Flat composed outer class inside GameTypes (never make a script inherit its own inner class).
class WallOfShameRecord extends RefCounted:
	var culprit_name: String = "Hero"
	var victim_name: String = "Hero"
	var launch_distance_m: float = 0.0
	var impact_speed_mps: float = 0.0
	var trajectory_points: PackedVector3Array = PackedVector3Array()
	var jarvis_roast: String = ""

	func to_dict() -> Dictionary:
		var pts: Array = []
		for p: Vector3 in trajectory_points:
			pts.append([p.x, p.y, p.z])
		return {
			"culprit_name": culprit_name,
			"victim_name": victim_name,
			"launch_distance_m": launch_distance_m,
			"impact_speed_mps": impact_speed_mps,
			"trajectory_points": pts,
			"jarvis_roast": jarvis_roast
		}

	static func from_dict(d: Dictionary) -> WallOfShameRecord:
		var r: WallOfShameRecord = WallOfShameRecord.new()
		r.culprit_name = str(d.get("culprit_name", "Hero"))
		r.victim_name = str(d.get("victim_name", "Hero"))
		r.launch_distance_m = float(d.get("launch_distance_m", 0.0))
		r.impact_speed_mps = float(d.get("impact_speed_mps", 0.0))
		r.jarvis_roast = str(d.get("jarvis_roast", ""))
		var raw: Variant = d.get("trajectory_points", [])
		if raw is Array:
			for item: Variant in (raw as Array):
				if item is Array and (item as Array).size() >= 3:
					var a: Array = item as Array
					r.trajectory_points.append(Vector3(float(a[0]), float(a[1]), float(a[2])))
				elif item is Vector3:
					r.trajectory_points.append(item as Vector3)
		return r

## Canonical BoneAttachment3D Sockets — Iron Man (`models/iron_man/`)
const HERO_SOCKETS: Dictionary = {
	"palm_l": "Socket_PalmL",
	"palm_r": "Socket_PalmR",
	"chest_core": "Socket_ChestCore",
	"shoulder_l": "Socket_ShoulderPodL",
	"shoulder_r": "Socket_ShoulderPodR",
	"boot_l": "Socket_BootJetL",
	"boot_r": "Socket_BootJetR",
	"back_flaps": "Socket_BackFlaps",
	"head_visor": "Socket_HeadVisor"
}

const HERO_MARK_SUBMESHES: Dictionary = {
	OriginTier.MK1_SCRAP: "MkI_ScrapPlates",
	OriginTier.MK2_AERIAL: "MkII_ShoulderPods",
	OriginTier.OMEGA_SUIT: "Omega_WingFlaps_ChestAperture"
}

## Canonical BoneAttachment3D Sockets — JARVIS (`models/jarvis_companion/`)
const JARVIS_SOCKETS: Dictionary = {
	"sensor_eye": "Socket_SensorEye",
	"rail_l": "Socket_RailArmL",
	"rail_r": "Socket_RailArmR",
	"prism_core": "Socket_PrismCore",
	"ventral_tractor": "Socket_VentralTractor",
	"thruster_ring": "Socket_ThrusterRing",
	"drone_l": "Socket_DroneBayL",
	"drone_r": "Socket_DroneBayR"
}

const ARMOR_SHADER_PARAMS: Dictionary = {
	"primary": "paint_primary",
	"accent": "paint_accent",
	"emissive": "emissive_core",
	"damage": "damage_wear",
	"splatter": "blood_splatter"
}

class DamagePayload extends RefCounted:
	var source_peer_id: int = 0
	var amount: float = 0.0
	var impulse: Vector3 = Vector3.ZERO
	var hit_position: Vector3 = Vector3.ZERO
	var hit_normal: Vector3 = Vector3.UP
	var is_overkill_gore: bool = false
	var is_friendly_allowed: bool = true
	var source_tag: String = ""

	func to_dict() -> Dictionary:
		return {
			"source_peer_id": source_peer_id,
			"amount": amount,
			"impulse": impulse,
			"hit_position": hit_position,
			"hit_normal": hit_normal,
			"is_overkill_gore": is_overkill_gore,
			"is_friendly_allowed": is_friendly_allowed,
			"source_tag": source_tag
		}

	static func dict_from_damage(d: Dictionary) -> Dictionary:
		## Normalizes a raw payload dict so receivers can rely on every key existing.
		var raw_impulse: Variant = d.get("impulse", Vector3.ZERO)
		var raw_pos: Variant = d.get("hit_position", Vector3.ZERO)
		var raw_normal: Variant = d.get("hit_normal", Vector3.UP)
		return {
			"source_peer_id": int(d.get("source_peer_id", 0)),
			"amount": float(d.get("amount", 0.0)),
			"impulse": raw_impulse if raw_impulse is Vector3 else Vector3.ZERO,
			"hit_position": raw_pos if raw_pos is Vector3 else Vector3.ZERO,
			"hit_normal": raw_normal if raw_normal is Vector3 else Vector3.UP,
			"is_overkill_gore": bool(d.get("is_overkill_gore", false)),
			"is_friendly_allowed": bool(d.get("is_friendly_allowed", true)),
			"source_tag": str(d.get("source_tag", ""))
		}

class GorePayload extends RefCounted:
	var position: Vector3 = Vector3.ZERO
	var direction: Vector3 = Vector3.UP
	var intensity: float = 1.0
	var is_arcane_ichor: bool = false
	var is_boss_magma: bool = false
	var spawn_gibs: bool = true
	var gib_count: int = 6

class PlayerVisualState extends RefCounted:
	var peer_id: int = 1
	var display_name: String = "Hero"
	var cosmetic_id: int = CosmeticPresetId.CRIMSON_GOLD
	var origin_tier: int = OriginTier.MK1_SCRAP
	var damage_wear: float = 0.0
	var blood_splatter: float = 0.0
	var is_last_stand: bool = false
	var is_mortal: bool = false
	var is_jarvis: bool = false

	func to_dict() -> Dictionary:
		return {
			"peer_id": peer_id,
			"display_name": display_name,
			"cosmetic_id": cosmetic_id,
			"origin_tier": origin_tier,
			"damage_wear": damage_wear,
			"blood_splatter": blood_splatter,
			"is_last_stand": is_last_stand,
			"is_mortal": is_mortal,
			"is_jarvis": is_jarvis
		}

	static func from_dict(d: Dictionary) -> PlayerVisualState:
		var s := PlayerVisualState.new()
		s.peer_id = int(d.get("peer_id", 1))
		s.display_name = str(d.get("display_name", "Hero"))
		s.cosmetic_id = int(d.get("cosmetic_id", CosmeticPresetId.CRIMSON_GOLD))
		s.origin_tier = int(d.get("origin_tier", OriginTier.MK1_SCRAP))
		s.damage_wear = float(d.get("damage_wear", 0.0))
		s.blood_splatter = float(d.get("blood_splatter", 0.0))
		s.is_last_stand = bool(d.get("is_last_stand", false))
		s.is_mortal = bool(d.get("is_mortal", false))
		s.is_jarvis = bool(d.get("is_jarvis", false))
		return s
