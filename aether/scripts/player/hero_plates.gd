class_name HeroPlates
extends Node

## The look of cooked armour. Six plates per hero hang on the skeleton; a lost one flies off and leaves something
## silly underneath, and the session's doneness paints soot over whatever is left. Picture only: CookedLedger
## decides, every peer shows. Everything is built once; nothing is created during a fight.

const OVERLAY: String = "res://assets/shaders/hero_cooked.gdshader"
const PLATE: String = "generated.hero_wearables."
const GREAVE: String = "generated.hero_cores_plates.hero_boot_greave_"
const CLANG: String = "hit_metal"
## Heroes whose head is part of one modelled helmet or hood: losing it swaps in a bare head.
const HOODED: Array[String] = ["PETREL", "WEB_SLINGER", "HEXHAND"]
## Suits whose chest is modelled armour or cloth of their own.
const MODELLED: Array[String] = ["PETREL", "STORM_BREAKER", "WEB_SLINGER"]
const NECK_Y: float = 1.555
## Petrel's jaw starts at y 1.58 and the gorget rings end at 1.57: the bare-head cut falls between them.
const PETREL_NECK_Y: float = 1.575
const SLOTS: Array[Array] = [["helmet"], ["chest"], ["pauldron_l", "pauldron_r"], ["gauntlet_l", "gauntlet_r"], ["back"], ["greave_l", "greave_r"]]
## What a hero is given where her own gear has nothing in the slot:
## [role, bone, offset, turn in degrees, along the bone, size].
const FITTINGS: Dictionary = {
	"pauldron_l": [PLATE + "hero_shoulder_plate_l", "upperarm_l", Vector3(-0.005, 0.035, 0.0), Vector3(0, 180, 0), false, 0.44],
	"pauldron_r": [PLATE + "hero_shoulder_plate_r", "upperarm_r", Vector3(0.005, 0.035, 0.0), Vector3(0, 180, 0), false, 0.44],
	"gauntlet_l": [GREAVE + "l", "lowerarm_l", Vector3(0.0, 0.17, 0.0), Vector3.ZERO, true, 0.55],
	"gauntlet_r": [GREAVE + "r", "lowerarm_r", Vector3(0.0, 0.17, 0.0), Vector3.ZERO, true, 0.55],
	"back": [PLATE + "hero_rocket_pack", "spine_03", Vector3(0.0, -0.04, -0.11), Vector3.ZERO, false, 0.6],
	"greave_l": [GREAVE + "l", "calf_l", Vector3(0.0, -0.22, 0.008), Vector3.ZERO, false, 0.78],
	"greave_r": [GREAVE + "r", "calf_r", Vector3(0.0, -0.22, 0.008), Vector3.ZERO, false, 0.78],
}
## How far in front of the spine each hero's chest is: the breastplate and the tape sit on it.
const CHEST_Z: Dictionary = {"PETREL": 0.215, "STORM_BREAKER": 0.175, "WEB_SLINGER": 0.165, "RINGWRIGHT": 0.15, "ROOTCALLER": 0.15, "HEXHAND": 0.165}
const SKINS: Dictionary = {"ROOTCALLER": Color(0.36, 0.5, 0.2), "STORM_BREAKER": Color(0.82, 0.55, 0.38)}
## Petrel's sculpted add-on plates: vertex paint codes for the armour shader (primary plate, accent trim).
const PETREL_PAINT: Color = Color(0.01, 0.05, 0.156)
const PETREL_TRIM: Color = Color(0.686, 0.60, 0.45)
## Spine clearance for the Arc Refocuser: in the rest pose the back plate's outer face sits at model-space
## z = PETREL_BACK_OUTER_Z (width 2 * PETREL_BACK_HALF_WIDTH, y 1.27..1.45); a 0.25 m hub on spine_03
## sits on top of it, centred behind z = -0.21.
const PETREL_BACK_OUTER_Z: float = -0.205
const PETREL_BACK_HALF_WIDTH: float = 0.105
## Built once per process and shared by every Petrel spawn; keyed by piece.
static var _petrel_cache: Dictionary = {}

## For stages and checks that have no PetrelHero: whose plates to show.
var preview_peer: int = 0

var _animator: HeroRigAnimator
var _skeleton: Skeleton3D
var _built: bool = false
var _ledger: CookedLedger
var _peer: int = 0
var _missing: int = 0
var _cracked: int = 0
var _tier: int = 0
## Per plate: the pieces, and for each the node that is shown or hidden.
var _pieces: Array[Array] = []
var _holders: Array[Array] = []
var _meshes: Array[MeshInstance3D] = []
var _worn_overlay: Array[Material] = []
var _overlay: ShaderMaterial
var _bare_head: Node3D
var _tape: Array[Node3D] = []
var _wisp: GPUParticles3D
var _sputter: GPUParticles3D
var _sputter_left: float = 0.0


func _ready() -> void:
	_animator = get_parent() as HeroRigAnimator
	_build.call_deferred()


func _build() -> void:
	if _built or _animator == null or NetManager.is_dedicated():
		return
	_skeleton = _animator.find_child("Skeleton3D", true, false) as Skeleton3D
	if _skeleton == null:
		return
	_built = true
	_collect()
	_apply()


## Takes stock of what the hero wears now. Runs again when something was swapped out: a new Mark reforges Tempest's
## weapon, and whatever else is replaced gets its plate, soot and bare patches the same way.
func _collect() -> void:
	var worn: Dictionary[String, Node3D] = HeroGear.pieces_of(_animator)
	_pieces.clear()
	_holders.clear()
	for plate: int in SLOTS.size():
		var pieces: Array[Node3D] = []
		for slot: String in SLOTS[plate]:
			var piece: Node3D = worn[slot] if worn.has(slot) and _alive(worn[slot]) else null
			if piece == null:
				piece = _cap() if slot == "helmet" else (_breastplate() if slot == "chest" else _fit(slot))
			if piece != null:
				pieces.append(piece)
		if plate == CookedLedger.Plate.GAUNTLET:
			var bracer: Node = _skeleton.find_child("Gear_rootcaller_stone_bracer", false, false)
			if bracer != null and bracer.get_child_count() > 0:
				pieces.append(bracer.get_child(0) as Node3D)
		var holders: Array[Node3D] = []
		for piece: Node3D in pieces:
			var mount: Node = piece.get_parent()
			holders.append(mount as Node3D if mount is BoneAttachment3D and String(mount.name).begins_with("Gear_") else piece)
			# Kept on the piece: the second stock-take must not take a crooked helmet for a straight one.
			if not piece.has_meta("plate_rest"):
				piece.set_meta("plate_rest", piece.transform)
			PlateDebris.prepare_cracks(piece)
		_pieces.append(pieces)
		_holders.append(holders)
	_collect_meshes()
	_build_extras()


## False for what was freed and for what will be at the end of this frame.
func _alive(node: Variant) -> bool:
	if not is_instance_valid(node):
		return false
	var at: Node = node as Node
	while at != null and at != _animator:
		if at.is_queued_for_deletion():
			return false
		at = at.get_parent()
	return true


func _stale() -> bool:
	if not is_instance_valid(_skeleton):
		return true
	for mi: Variant in _meshes:
		if not _alive(mi):
			return true
	for list: Array in _pieces:
		for piece: Variant in list:
			if not _alive(piece):
				return true
	return false


func _refresh() -> void:
	if not _built or not _stale():
		return
	if not is_instance_valid(_skeleton):
		_skeleton = _animator.find_child("Skeleton3D", true, false) as Skeleton3D
		if _skeleton == null:
			_built = false
			return
	_collect()
	_apply()


func _fit(slot: String) -> Node3D:
	if slot == "back" and _animator is TempestAnimator:
		return _mantle_plate()
	if _animator._is_petrel_suit():
		var petrel: Node3D = _petrel_fitting(slot)
		if petrel != null:
			return petrel
	var spec: Array = FITTINGS[slot]
	var piece: Node3D = HeroGear.wear(_animator, spec[0], spec[1], spec[2], spec[3], slot, spec[4], spec[5])
	if piece == null:
		return null
	var kit: HeroKitResource = _animator.get_kit()
	for mat: ShaderMaterial in SurfaceKit.dress(piece, HeroRigAnimator.SHADER):
		mat.set_shader_parameter("paint_primary", kit.primary_color)
		mat.set_shader_parameter("paint_accent", kit.accent_color)
		mat.set_shader_parameter("emissive_core", kit.emissive_color.darkened(0.45))
		# Liveries, wear and glow reach these with the rest of the suit.
		_animator._materials.append(mat)
	return piece


## Petrel's add-on armour for the slots her own model leaves plain: sculpted red plates with gold trim,
## built once as shared meshes and painted through the suit's armour shader. Petrel only.
func _petrel_fitting(slot: String) -> Node3D:
	match slot:
		"back":
			return _petrel_piece("back", "back", "spine_03", "PetrelBack")
		"gauntlet_l":
			return _petrel_piece(slot, "gauntlet_l", "lowerarm_l", "PetrelGauntlet_l")
		"gauntlet_r":
			return _petrel_piece(slot, "gauntlet_r", "lowerarm_r", "PetrelGauntlet_r")
		"pauldron_l":
			return _petrel_piece(slot, "pauldron_l", "upperarm_l", "PetrelPauldron_l")
		"pauldron_r":
			return _petrel_piece(slot, "pauldron_r", "upperarm_r", "PetrelPauldron_r")
		"greave_l":
			return _petrel_piece(slot, "greave_l", "calf_l", "PetrelGreave_l")
		"greave_r":
			return _petrel_piece(slot, "greave_r", "calf_r", "PetrelGreave_r")
	return null


func _petrel_piece(slot: String, key: String, bone: String, piece_name: String) -> Node3D:
	var piece: Node3D = Node3D.new()
	piece.name = piece_name
	var plate: MeshInstance3D = MeshInstance3D.new()
	plate.name = "Plate"
	plate.mesh = _petrel_mesh(key)
	piece.add_child(plate)
	_dress_petrel(piece)
	_mount_model(piece, bone)
	HeroGear.register(_animator, slot, piece)
	return piece


func _dress_petrel(piece: Node3D) -> void:
	var kit: HeroKitResource = _animator.get_kit()
	for mat: ShaderMaterial in SurfaceKit.dress(piece, HeroRigAnimator.SHADER):
		mat.set_shader_parameter("paint_primary", kit.primary_color)
		mat.set_shader_parameter("paint_accent", kit.accent_color)
		mat.set_shader_parameter("emissive_core", kit.emissive_color.darkened(0.45))
		_animator._materials.append(mat)


## Hangs a piece whose vertices are written in model (rest-pose) space on a bone.
func _mount_model(node: Node3D, bone: String) -> void:
	var rest: Transform3D = _skeleton.get_bone_global_rest(_skeleton.find_bone(bone))
	_mount(node, bone, -rest.origin, Basis.IDENTITY)


## A skull cap with a crest. A hooded hero's sits inside the modelled head: unseen until it flies off.
func _cap() -> Node3D:
	if _animator._is_petrel_suit():
		return _petrel_piece("helmet", "cap", "Head", "Cap")
	var kit: HeroKitResource = _animator.get_kit()
	var hidden: bool = HOODED.has(String(kit.hero_id))
	var cap: Node3D = Node3D.new()
	cap.name = "Cap"
	if _animator is TempestAnimator:
		return _circlet(cap)
	var shell: SphereMesh = SphereMesh.new()
	shell.radius = 0.118
	shell.height = 0.11
	shell.is_hemisphere = true
	shell.radial_segments = 10
	shell.rings = 4
	var paint: StandardMaterial3D = Fx.matte(kit.primary_color, 0.7)
	var trim: StandardMaterial3D = Fx.matte(kit.accent_color, 0.7)
	var dome: MeshInstance3D = Fx.mesh(shell, paint)
	cap.add_child(dome)
	var band: MeshInstance3D = Fx.mesh(Fx.ring(0.118, 0.014), trim)
	cap.add_child(band)
	var crest: MeshInstance3D = Fx.mesh(Fx.box(Vector3(0.028, 0.05, 0.19)), trim)
	crest.position = Vector3(0.0, 0.112, -0.01)
	cap.add_child(crest)
	for side: float in [-1.0, 1.0]:
		var wing: MeshInstance3D = Fx.mesh(Fx.box(Vector3(0.022, 0.11, 0.07)), trim)
		wing.position = Vector3(side * 0.128, 0.045, -0.02)
		wing.rotation = Vector3(-0.5, 0.0, side * -0.3)
		cap.add_child(wing)
	_mount(cap, "Head", Vector3(0.0, 0.095 if hidden else 0.152, -0.008), Basis(Vector3.RIGHT, -0.22))
	if hidden:
		cap.scale = Vector3.ONE * 0.45
	HeroGear.register(_animator, "helmet", cap)
	return cap


## Tempest goes bareheaded: a narrow iron circlet with a bronze brow plate, so the horned helm is an event.
func _circlet(cap: Node3D) -> Node3D:
	var band: MeshInstance3D = Fx.mesh(Fx.ring(0.104, 0.005), Fx.matte(Color(0.13, 0.14, 0.16), 0.7))
	band.scale = Vector3(0.84, 1.9, 1.04)
	band.position.z = 0.011
	cap.add_child(band)
	var brow: MeshInstance3D = Fx.mesh(Fx.box(Vector3(0.017, 0.017, 0.007)), Fx.matte(Color(0.34, 0.24, 0.13), 0.72))
	brow.position = Vector3(0.0, 0.0, 0.122)
	brow.rotation.z = PI * 0.25
	cap.add_child(brow)
	_mount(cap, "Head", Vector3(0.0, 0.135, -0.004), Basis(Vector3.RIGHT, -0.16))
	HeroGear.register(_animator, "helmet", cap)
	return cap


## The iron plate the cape hangs from; no rocket pack under a cape.
func _mantle_plate() -> Node3D:
	var plate: Node3D = Node3D.new()
	plate.name = "Breast"
	var iron: MeshInstance3D = Fx.mesh(Fx.box(Vector3(0.2, 0.1, 0.022)), Fx.matte(Color(0.13, 0.14, 0.16), 0.72))
	plate.add_child(iron)
	_mount(plate, "spine_03", Vector3(0.0, 0.1, -0.125), Basis(Vector3.RIGHT, 0.2))
	HeroGear.register(_animator, "back", plate)
	return plate


## A curved front plate with the hero's light in it. A modelled suit has one already, so there it stays inside the body.
func _breastplate() -> Node3D:
	if _animator._is_petrel_suit():
		return _petrel_piece("chest", "breast", "spine_03", "Breast")
	var kit: HeroKitResource = _animator.get_kit()
	var id: String = String(kit.hero_id)
	var hidden: bool = MODELLED.has(id)
	var chest: Node3D = Node3D.new()
	chest.name = "Breast"
	var shell: SphereMesh = SphereMesh.new()
	shell.radius = 0.14
	shell.height = 0.14
	shell.is_hemisphere = true
	shell.radial_segments = 8
	shell.rings = 3
	var dome: MeshInstance3D = Fx.mesh(shell, Fx.matte(kit.primary_color.lightened(0.12), 0.7))
	dome.rotation.x = PI * 0.5
	dome.scale = Vector3(1.0, 0.45, 0.85)
	chest.add_child(dome)
	var boss: MeshInstance3D = Fx.mesh(Fx.ball(0.038), Fx.matte(kit.accent_color, 0.7))
	boss.position.z = 0.062
	chest.add_child(boss)
	var front: float = CHEST_Z.get(id, 0.17)
	_mount(chest, "spine_03", Vector3(0.0, 0.03, front - (0.12 if hidden else 0.055)), Basis.IDENTITY)
	if hidden:
		chest.scale = Vector3.ONE * 0.4
	HeroGear.register(_animator, "chest", chest)
	return chest


func _collect_meshes() -> void:
	var id: String = String(_animator.get_kit().hero_id)
	if _overlay == null:
		_overlay = ShaderMaterial.new()
		_overlay.shader = load(OVERLAY) as Shader
		_overlay.set_shader_parameter("face_from", 9.0 if HOODED.has(id) else NECK_Y)
		_overlay.set_shader_parameter("skin_color", SKINS.get(id, Color(0.93, 0.66, 0.5)))
	_meshes.clear()
	_worn_overlay.clear()
	for found: Node in _skeleton.get_parent().find_children("*", "MeshInstance3D", true, false):
		var mi: MeshInstance3D = found as MeshInstance3D
		var added: bool = ["Cap", "Breast"].has(String(mi.get_parent().name))
		if not (mi.mesh is ArrayMesh or added) or String(mi.name).begins_with("Cracks") or not _alive(mi):
			continue
		if mi.skin != null:
			var own: ShaderMaterial = mi.material_override as ShaderMaterial
			if own == null or not bool(own.get_shader_parameter("use_rest")):
				mi.mesh = SurfaceKit.with_rest_positions(mi.mesh as ArrayMesh)
			mi.set_instance_shader_parameter("body", true)
		var before: Material = _overlay.next_pass if mi.material_overlay == _overlay else mi.material_overlay
		_meshes.append(mi)
		_worn_overlay.append(before)
		if _overlay.next_pass == null:
			_overlay.next_pass = before


## The things no plate owns: bare head, tape and smoke.
func _build_extras() -> void:
	if is_instance_valid(_wisp):
		return
	_tape.clear()
	var id: String = String(_animator.get_kit().hero_id)
	if HOODED.has(id):
		_bare_head = _head()
	var front: float = CHEST_Z.get(id, 0.17)
	var tape: StandardMaterial3D = Fx.matte(Color(0.86, 0.86, 0.8), 0.7)
	for spec: Array in [["spine_03", Vector3(0.015, 0.03, front - 0.008), 0.6, 0.24], ["spine_03", Vector3(0.015, 0.03, front - 0.005), -0.6, 0.24], ["Head", Vector3(0.0, 0.15, 0.108), 0.35, 0.17]]:
		var strip: MeshInstance3D = Fx.mesh(Fx.box(Vector3(float(spec[3]), 0.05, 0.02)), tape)
		_mount(strip, spec[0], spec[1], Basis(Vector3.BACK, float(spec[2])))
		strip.visible = false
		_tape.append(strip)
	_wisp = _smoke(Color(0.2, 0.2, 0.22, 0.55), 14, 1.3, 0.075)
	_mount(_wisp, "spine_03", Vector3(0.05, 0.22, -0.12), Basis.IDENTITY)
	_sputter = _smoke(Color(0.12, 0.11, 0.11, 0.8), 16, 0.7, 0.1)
	_mount(_sputter, "spine_03", Vector3(0.0, -0.06, -0.22), Basis.IDENTITY)


## A pink round head with mismatched eyes and three hairs.
func _head() -> Node3D:
	var head: Node3D = Node3D.new()
	head.name = "BareHead"
	var skin: StandardMaterial3D = Fx.matte(SKINS.get(String(_animator.get_kit().hero_id), Color(0.93, 0.66, 0.5)), 0.8)
	var white: StandardMaterial3D = Fx.matte(Color(0.95, 0.95, 0.92), 0.7)
	var dark: StandardMaterial3D = Fx.matte(Color(0.09, 0.06, 0.05), 0.8)
	var skull: MeshInstance3D = Fx.mesh(Fx.ball(0.115), skin)
	skull.scale = Vector3(1.0, 1.12, 1.0)
	head.add_child(skull)
	var neck: MeshInstance3D = Fx.mesh(Fx.tube(0.055, 0.12), skin)
	neck.position.y = -0.12
	head.add_child(neck)
	for side: float in [-1.0, 1.0]:
		var eye: MeshInstance3D = Fx.mesh(Fx.ball(0.034 if side > 0.0 else 0.027), white)
		eye.position = Vector3(side * 0.045, 0.02, 0.1)
		head.add_child(eye)
		var pupil: MeshInstance3D = Fx.mesh(Fx.ball(0.012), dark)
		pupil.position = Vector3(side * 0.04, 0.02, 0.134 if side > 0.0 else 0.128)
		head.add_child(pupil)
		var ear: MeshInstance3D = Fx.mesh(Fx.ball(0.032), skin)
		ear.position = Vector3(side * 0.118, 0.0, 0.0)
		head.add_child(ear)
	var nose: MeshInstance3D = Fx.mesh(Fx.ball(0.022), skin)
	nose.position = Vector3(0.0, -0.025, 0.12)
	head.add_child(nose)
	var mouth: MeshInstance3D = Fx.mesh(Fx.box(Vector3(0.05, 0.012, 0.01)), dark)
	mouth.position = Vector3(0.0, -0.065, 0.104)
	head.add_child(mouth)
	for i: int in 3:
		var hair: MeshInstance3D = Fx.mesh(Fx.tube(0.007, 0.09, 0.002), dark)
		hair.position = Vector3((i - 1) * 0.028, 0.155, 0.0)
		hair.rotation.z = (1 - i) * 0.5
		head.add_child(hair)
	_mount(head, "Head", Vector3(0.0, 0.11, 0.01), Basis.IDENTITY)
	head.visible = false
	return head


## Hangs a node on a bone, placed in model space at the rest pose like HeroGear does.
func _mount(node: Node3D, bone: String, offset: Vector3, spin: Basis) -> void:
	var mount: BoneAttachment3D = BoneAttachment3D.new()
	mount.bone_name = bone
	_skeleton.add_child(mount)
	mount.add_child(node)
	var rest: Transform3D = _skeleton.get_bone_global_rest(_skeleton.find_bone(bone))
	node.transform = rest.affine_inverse() * Transform3D(spin, rest.origin + offset)


func _smoke(color: Color, amount: int, seconds: float, size: float) -> GPUParticles3D:
	var p: GPUParticles3D = GPUParticles3D.new()
	var process: ParticleProcessMaterial = ParticleProcessMaterial.new()
	process.direction = Vector3.UP
	process.spread = 30.0
	process.initial_velocity_min = 0.2
	process.initial_velocity_max = 0.7
	process.gravity = Vector3(0, 0.9, 0)
	process.scale_min = 0.5
	process.scale_max = 1.3
	var grow: Curve = Curve.new()
	grow.add_point(Vector2(0.0, 0.35))
	grow.add_point(Vector2(0.6, 1.0))
	grow.add_point(Vector2(1.0, 0.0))
	var curve: CurveTexture = CurveTexture.new()
	curve.curve = grow
	process.scale_curve = curve
	p.process_material = process
	var puff: SphereMesh = SphereMesh.new()
	puff.radius = size * 0.5
	puff.height = size
	puff.radial_segments = 7
	puff.rings = 4
	var mat: StandardMaterial3D = StandardMaterial3D.new()
	mat.albedo_color = color
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	puff.material = mat
	p.draw_pass_1 = puff
	p.amount = amount
	p.lifetime = seconds
	p.local_coords = false
	p.emitting = false
	p.visibility_aabb = AABB(Vector3(-4, -4, -4), Vector3(8, 8, 8))
	return p


# --- Listening -------------------------------------------------------------------------------------

func _process(delta: float) -> void:
	_refresh()
	if not _built:
		return
	var hero: PetrelHero = _animator.get_parent() as PetrelHero
	var peer: int = hero.get_peer_id() if hero != null else preview_peer
	var ledger: CookedLedger = CookedLedger.me()
	if ledger != _ledger or peer != _peer:
		_listen(ledger, peer)
	if (_missing & (1 << CookedLedger.Plate.THRUSTER)) != 0:
		_sputter_left -= delta
		if _sputter_left <= 0.0:
			var spell: Array = GameConfig.list("hero_plates.sputter_s")
			_sputter_left = randf_range(float(spell[0]), float(spell[1]))
			_sputter.emitting = not _sputter.emitting


func _listen(ledger: CookedLedger, peer: int) -> void:
	if ledger != _ledger:
		# A freed ledger took its connections with it.
		_ledger = ledger
		if ledger != null:
			ledger.plates_changed.connect(_on_plates)
			ledger.plate_lost.connect(_on_lost)
			ledger.tier_changed.connect(_on_tier)
	_peer = peer
	show_state(CookedLedger.missing(peer), CookedLedger.cracked(peer), CookedLedger.tier(peer))


func _on_plates(peer: int, gone: int, weak: int) -> void:
	if peer == _peer:
		show_state(gone, weak, _tier)


func _on_tier(peer: int, tier: int) -> void:
	if peer == _peer:
		show_state(_missing, _cracked, tier)


## The plate flies off with a clang. It is hidden here; the ledger's new state follows.
func _on_lost(peer: int, plate: int, impulse: Vector3) -> void:
	_refresh()
	if peer != _peer or not _built or (_missing & (1 << plate)) != 0:
		return
	for i: int in _pieces[plate].size():
		var piece: Node3D = _pieces[plate][i]
		if not piece.is_visible_in_tree():
			continue
		var at: Transform3D = piece.global_transform
		var full: bool = piece.name == &"Cap" or piece.name == &"Breast"
		var size: float = 0.28 if full else 0.42 * at.basis.get_scale().x
		var away: Vector3 = impulse * GameConfig.num("hero_plates.debris_speed", 0.22) + Vector3(randf_range(-3, 3), 6.0, randf_range(-3, 3))
		PlateDebris.drop(piece, at, away.limit_length(16.0), Vector3(randf_range(-9, 9), randf_range(-9, 9), 0), Vector3.ONE * size)
		VfxManager.spark(at.origin, Vector3.UP, Color(1.0, 0.75, 0.3), 14)
		VfxManager.sound(CLANG, at.origin)
	show_state(_missing | (1 << plate), _cracked, _tier)


# --- Showing ---------------------------------------------------------------------------------------

func show_state(gone: int, weak: int, tier: int) -> void:
	var back: int = _missing & ~gone
	_missing = gone
	_cracked = weak
	_tier = clampi(tier, 0, CookedLedger.TIERS.size() - 1)
	if _built:
		_refresh()
		_apply()
		_pop(back)


func _apply() -> void:
	for plate: int in _pieces.size():
		var bit: int = 1 << plate
		for holder: Node3D in _holders[plate]:
			holder.visible = (_missing & bit) == 0
		for piece: Node3D in _pieces[plate]:
			PlateDebris.show_damage(piece, 0.7 if (_cracked & bit) != 0 else 0.0)
	_animator.set_wear_floor(_of("wear_floor"))
	_animator.set_glow_scale(GameConfig.num("hero_plates.cooked_glow", 0.45) if _missing == CookedLedger.ALL else 1.0)
	var helmetless: bool = (_missing & (1 << CookedLedger.Plate.HELMET)) != 0
	if _bare_head != null:
		_bare_head.visible = helmetless
	var cut: float = PETREL_NECK_Y if _animator._is_petrel_suit() else NECK_Y
	for mi: MeshInstance3D in _meshes:
		var own: ShaderMaterial = mi.material_override as ShaderMaterial
		if own != null and mi.skin != null and _bare_head != null:
			own.set_shader_parameter("hide_above", cut if helmetless else 0.0)
	var broken: int = _cracked & ~_missing
	_overlay.set_shader_parameter("crack_mask", broken)
	var painted: bool = _missing != 0 or broken != 0 or _tier > 0
	_overlay.set_shader_parameter("bare_mask", _missing)
	_overlay.set_shader_parameter("soot", _of("soot"))
	_overlay.set_shader_parameter("dents", _of("dents"))
	_overlay.set_shader_parameter("ember", _of("ember"))
	for i: int in _meshes.size():
		_meshes[i].material_overlay = _overlay if painted else _worn_overlay[i]
	# The helmet sits askew once it has been well and truly cooked.
	for piece: Node3D in _pieces[CookedLedger.Plate.HELMET]:
		var tilt: float = _of("crooked_rad")
		var rest: Transform3D = piece.get_meta("plate_rest")
		piece.transform = Transform3D(rest.basis * Basis(Vector3.BACK, tilt), rest.origin + rest.basis.x * tilt * 0.08)
	for i: int in _tape.size():
		var on_head: bool = i == 2
		_tape[i].visible = _tier >= 4 and not (on_head and helmetless and _bare_head == null)
	_wisp.emitting = _missing == CookedLedger.ALL or _tier >= 4
	if (_missing & (1 << CookedLedger.Plate.THRUSTER)) == 0:
		_sputter.emitting = false


func _of(key: String) -> float:
	var list: Array = GameConfig.list("hero_plates." + key)
	return float(list[_tier]) if _tier < list.size() else 0.0


## Plates that came back grow into place with a glint.
func _pop(back: int) -> void:
	for plate: int in _pieces.size():
		if (back & (1 << plate)) == 0:
			continue
		for piece: Node3D in _pieces[plate]:
			if not piece.is_visible_in_tree():
				continue
			var full: Vector3 = piece.scale
			piece.scale = full * 0.05
			piece.create_tween().tween_property(piece, "scale", full, 0.35).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
			VfxManager.spark(piece.global_position, Vector3.UP, Color(0.85, 0.95, 1.0), 6)


# --- For checks ------------------------------------------------------------------------------------

func is_built() -> bool:
	return _built


func piece_count(plate: int) -> int:
	return _pieces[plate].size() if _built else 0


## Meshes that soot and bare patches reach, all of them alive.
func painted_count() -> int:
	return _meshes.filter(func(mi: Variant) -> bool: return _alive(mi)).size()


func shown_count(plate: int) -> int:
	_refresh()
	var n: int = 0
	if _built:
		for holder: Node3D in _holders[plate]:
			n += int(holder.visible)
	return n


## How many Petrel plate meshes have been built so far (they are cached and shared).
static func petrel_mesh_cache_size() -> int:
	return _petrel_cache.size()


# --- Petrel plate geometry -------------------------------------------------------------------------
# Everything below is authored in model space at the rest pose (+X left, +Y up, +Z front) and built
# once into vertex-coloured ArrayMeshes the suit's armour shader paints red with gold trim.

static func _petrel_mesh(key: String) -> ArrayMesh:
	if _petrel_cache.has(key):
		return _petrel_cache[key] as ArrayMesh
	var st: SurfaceTool = _st()
	match key:
		"cap":
			_petrel_cap(st)
		"breast":
			_petrel_breast(st)
		"back":
			_petrel_back(st)
		"pauldron_l":
			_petrel_pauldron(st, 1.0)
		"pauldron_r":
			_petrel_pauldron(st, -1.0)
		"gauntlet_l":
			_petrel_gauntlet(st, 1.0)
		"gauntlet_r":
			_petrel_gauntlet(st, -1.0)
		"greave_l":
			_petrel_greave(st, 1.0)
		"greave_r":
			_petrel_greave(st, -1.0)
	var mesh: ArrayMesh = st.commit()
	_petrel_cache[key] = mesh
	return mesh


static func _st() -> SurfaceTool:
	var st: SurfaceTool = SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	return st


## Linear interpolation through rows of [x, a, b, ...].
static func _interp(rows: Array, x: float) -> Array:
	if x <= float(rows[0][0]):
		return rows[0]
	for i: int in rows.size() - 1:
		var a: Array = rows[i]
		var b: Array = rows[i + 1]
		var xa: float = float(a[0])
		var xb: float = float(b[0])
		if x <= xb:
			var k: float = (x - xa) / maxf(1e-6, xb - xa)
			var out: Array = [x]
			for j: int in range(1, a.size()):
				out.append(lerpf(float(a[j]), float(b[j]), k))
			return out
	return rows[rows.size() - 1]


## One smooth triangle, wound clockwise from outside (Godot's front face) using the outward normals.
static func _add_tri(st: SurfaceTool, a: Vector3, b: Vector3, c: Vector3, ca: Color, cb: Color, cc: Color,
		na: Vector3, nb: Vector3, nc: Vector3) -> void:
	var geom: Vector3 = (c - a).cross(b - a)
	if geom.length_squared() < 1e-14:
		return
	if geom.dot(na + nb + nc) < 0.0:
		var tv: Vector3 = b
		b = c
		c = tv
		var tc: Color = cb
		cb = cc
		cc = tc
		var tn: Vector3 = nb
		nb = nc
		nc = tn
	var pairs: Array = [[a, ca, na], [b, cb, nb], [c, cc, nc]]
	for pair: Array in pairs:
		st.set_color(pair[1] as Color)
		st.set_normal(pair[2] as Vector3)
		st.add_vertex(pair[0] as Vector3)


## One flat triangle oriented by an outward hint.
static func _add_flat(st: SurfaceTool, a: Vector3, b: Vector3, c: Vector3, color: Color, hint: Vector3) -> void:
	var geom: Vector3 = (c - a).cross(b - a)
	if geom.length_squared() < 1e-14:
		return
	var n: Vector3 = geom.normalized()
	if n.dot(hint) < 0.0:
		var tv: Vector3 = b
		b = c
		c = tv
		n = -n
	var pts: Array[Vector3] = [a, b, c]
	for p: Vector3 in pts:
		st.set_color(color)
		st.set_normal(n)
		st.add_vertex(p)


static func _add_grid(st: SurfaceTool, pts: Array[PackedVector3Array], nrm: Array[PackedVector3Array], col: Array[PackedColorArray]) -> void:
	var rows: int = pts.size()
	var cols: int = pts[0].size()
	for r: int in rows - 1:
		for c: int in cols - 1:
			_add_tri(st, pts[r][c], pts[r][c + 1], pts[r + 1][c + 1], col[r][c], col[r][c + 1], col[r + 1][c + 1],
				nrm[r][c], nrm[r][c + 1], nrm[r + 1][c + 1])
			_add_tri(st, pts[r][c], pts[r + 1][c + 1], pts[r + 1][c], col[r][c], col[r + 1][c + 1], col[r + 1][c],
				nrm[r][c], nrm[r + 1][c + 1], nrm[r + 1][c])


## Closes the edge between an outer and an inner boundary ring; `away` and `up` point out of the patch.
static func _add_rim(st: SurfaceTool, outer: PackedVector3Array, inner: PackedVector3Array, colors: PackedColorArray,
		away: Vector3, up: Vector3) -> void:
	var hint: Vector3 = away + up * 0.25
	if hint.length_squared() < 1e-12:
		hint = up
	for i: int in outer.size() - 1:
		var a: Vector3 = outer[i]
		var b: Vector3 = outer[i + 1]
		var c: Vector3 = inner[i + 1]
		var d: Vector3 = inner[i]
		_add_flat(st, a, b, c, colors[i], hint)
		_add_flat(st, a, c, d, colors[i], hint)


## A thick curved plate patch: outer skin, inner skin `thickness` below it, and all four closed edges.
## `pos(u, v)` and `hint(u, v)` take normalised grid coords; `color_at(row, col)` picks the vertex paint.
static func _add_shell(st: SurfaceTool, rows: int, cols: int, pos: Callable, hint: Callable, color_at: Callable, thickness: float) -> void:
	var op: Array[PackedVector3Array] = []
	var on: Array[PackedVector3Array] = []
	var oc: Array[PackedColorArray] = []
	var ip: Array[PackedVector3Array] = []
	var inn: Array[PackedVector3Array] = []
	var ic: Array[PackedColorArray] = []
	for r: int in rows:
		var u: float = float(r) / float(rows - 1)
		var pr: PackedVector3Array = PackedVector3Array()
		var nr: PackedVector3Array = PackedVector3Array()
		var cr: PackedColorArray = PackedColorArray()
		var ir: PackedVector3Array = PackedVector3Array()
		var inr: PackedVector3Array = PackedVector3Array()
		var icr: PackedColorArray = PackedColorArray()
		for c: int in cols:
			var v: float = float(c) / float(cols - 1)
			var p: Vector3 = pos.call(u, v)
			var h: Vector3 = (hint.call(u, v) as Vector3).normalized()
			var color: Color = color_at.call(r, c)
			pr.append(p)
			nr.append(h)
			cr.append(color)
			ir.append(p - h * thickness)
			inr.append(-h)
			icr.append(color)
		op.append(pr)
		on.append(nr)
		oc.append(cr)
		ip.append(ir)
		inn.append(inr)
		ic.append(icr)
	_add_grid(st, op, on, oc)
	_add_grid(st, ip, inn, ic)
	var mid_c: int = cols / 2
	var mid_r: int = rows / 2
	_add_rim(st, op[0], ip[0], oc[0], op[0][mid_c] - op[1][mid_c], on[0][mid_c])
	_add_rim(st, op[rows - 1], ip[rows - 1], oc[rows - 1], op[rows - 1][mid_c] - op[rows - 2][mid_c], on[rows - 1][mid_c])
	var lo: PackedVector3Array = PackedVector3Array()
	var li: PackedVector3Array = PackedVector3Array()
	var lc: PackedColorArray = PackedColorArray()
	var ro: PackedVector3Array = PackedVector3Array()
	var ri: PackedVector3Array = PackedVector3Array()
	var rc: PackedColorArray = PackedColorArray()
	for r: int in rows:
		lo.append(op[r][0])
		li.append(ip[r][0])
		lc.append(oc[r][0])
		ro.append(op[r][cols - 1])
		ri.append(ip[r][cols - 1])
		rc.append(oc[r][cols - 1])
	_add_rim(st, lo, li, lc, op[mid_r][0] - op[mid_r][1], on[mid_r][0])
	_add_rim(st, ro, ri, rc, op[mid_r][cols - 1] - op[mid_r][cols - 2], on[mid_r][cols - 1])


## A tapered, bevelled bar: the front (+Z local) face is `front_scale` of `size`, the back `back_scale`.
static func _add_bevel(st: SurfaceTool, center: Vector3, basis: Basis, size: Vector3, back_scale: Vector2,
		front_scale: Vector2, color: Color) -> void:
	var h: Vector3 = size * 0.5
	var corners: Array[Vector2] = [Vector2(-1.0, -1.0), Vector2(1.0, -1.0), Vector2(1.0, 1.0), Vector2(-1.0, 1.0)]
	var ring: Array[Vector3] = []
	for k: Vector2 in corners:
		ring.append(Vector3(k.x * h.x * front_scale.x, k.y * h.y * front_scale.y, h.z))
	for k: Vector2 in corners:
		ring.append(Vector3(k.x * h.x * back_scale.x, k.y * h.y * back_scale.y, -h.z))
	var faces: Array = [
		[0, 1, 2, 3, Vector3(0, 0, 1)],
		[7, 6, 5, 4, Vector3(0, 0, -1)],
		[0, 4, 5, 1, Vector3(0, -1, 0)],
		[1, 5, 6, 2, Vector3(1, 0, 0)],
		[2, 6, 7, 3, Vector3(0, 1, 0)],
		[3, 7, 4, 0, Vector3(-1, 0, 0)],
	]
	for f: Array in faces:
		var pts: Array[Vector3] = []
		for k: int in 4:
			pts.append(center + basis * ring[int(f[k])])
		var hint: Vector3 = basis * (f[4] as Vector3)
		_add_flat(st, pts[0], pts[1], pts[2], color, hint)
		_add_flat(st, pts[0], pts[2], pts[3], color, hint)


## Slim crown/brow guard for Petrel's rounded helmet dome: follows the dome's own curve 6 mm proud of it,
## starting at y 1.795 so the gold mask (top 1.788), eye slits and ear discs stay clear.
static func _petrel_cap(st: SurfaceTool) -> void:
	var base: Vector3 = Vector3(0.0, 1.748, -0.005)
	var dome_h: float = 0.104
	var k0: float = (1.796 - 1.748) / dome_h
	var pos: Callable = func(u: float, v: float) -> Vector3:
		var k: float = lerpf(k0, 1.0, u)
		var rad: float = pow(maxf(0.0, 1.0 - pow(k, 2.25)), 1.0 / 2.25)
		var p: float = 2.0 / (2.3 - 0.3 * k)
		var lon: float = lerpf(-PI, PI, v)
		var s: float = sin(lon)
		var c: float = cos(lon)
		var x: float = sign(s) * pow(absf(s), p) * 0.093 * rad
		var z: float = sign(c) * pow(absf(c), p) * (0.101 if c >= 0.0 else 0.108) * rad
		var y: float = base.y + dome_h * k
		var away: Vector3 = Vector3(x, y - base.y, z)
		if away.length_squared() < 1e-12:
			away = Vector3(0.0, 1.0, 0.0)
		return Vector3(x, y, z + base.z) + away.normalized() * 0.006
	var hint: Callable = func(u: float, v: float) -> Vector3:
		var p: Vector3 = pos.call(u, v)
		return Vector3(p.x, (p.y - base.y) * 0.9, p.z - base.z + 0.0001)
	# All red: a gold edge up here reads as a headband.
	var color_at: Callable = func(_r: int, _c: int) -> Color:
		return PETREL_PAINT
	_add_shell(st, 9, 41, pos, hint, color_at, 0.007)


## Breastplate that frames Petrel's chest reactor: two pectoral shells round the round bezel (radius 0.088),
## a gold-trimmed rib plate and a badge. The opening stays clear of the bezel and lens.
static func _petrel_breast(st: SurfaceTool) -> void:
	var torso: Array = [[1.20, 0.138, 0.116], [1.24, 0.152, 0.130], [1.30, 0.168, 0.143], [1.36, 0.176, 0.148],
		[1.41, 0.178, 0.148], [1.44, 0.168, 0.135], [1.47, 0.148, 0.112], [1.50, 0.107, 0.080]]
	var zc: float = -0.008
	var rows: int = 8
	var cols: int = 9
	for side: float in [1.0, -1.0]:
		var pos: Callable = func(u: float, v: float) -> Vector3:
			var y: float = lerpf(1.25, 1.445, u)
			var row: Array = _interp(torso, y)
			var ang: float = lerpf(0.48, 1.28, v) * side
			var s: float = sin(ang)
			var c: float = cos(ang)
			return Vector3(sign(s) * pow(absf(s), 0.77) * (float(row[1]) + 0.020), y,
				zc + sign(c) * pow(absf(c), 0.77) * (float(row[2]) + 0.020))
		var hint: Callable = func(_u: float, v: float) -> Vector3:
			var ang: float = lerpf(0.48, 1.28, v) * side
			return Vector3(sin(ang), 0.0, cos(ang))
		var color_at: Callable = func(r: int, c: int) -> Color:
			return PETREL_TRIM if c == 0 or r == rows - 1 else PETREL_PAINT
		_add_shell(st, rows, cols, pos, hint, color_at, 0.014)
	# Lower rib plate under the reactor, gold edged.
	var rib_rows: int = 6
	var rib_cols: int = 11
	var rib_pos: Callable = func(u: float, v: float) -> Vector3:
		var y: float = lerpf(1.205, 1.292, u)
		var row: Array = _interp(torso, y)
		var ang: float = lerpf(-0.72, 0.72, v)
		var s: float = sin(ang)
		var c: float = cos(ang)
		return Vector3(sign(s) * pow(absf(s), 0.77) * (float(row[1]) + 0.020), y,
			zc + sign(c) * pow(absf(c), 0.77) * (float(row[2]) + 0.020))
	var rib_hint: Callable = func(_u: float, v: float) -> Vector3:
		var ang: float = lerpf(-0.72, 0.72, v)
		return Vector3(sin(ang), 0.0, cos(ang))
	var rib_color: Callable = func(r: int, c: int) -> Color:
		return PETREL_TRIM if r == 0 or r == rib_rows - 1 or c == 0 or c == rib_cols - 1 else PETREL_PAINT
	_add_shell(st, rib_rows, rib_cols, rib_pos, rib_hint, rib_color, 0.014)
	# Gold badge on the rib plate under the reactor.
	var badge_row: Array = _interp(torso, 1.252)
	var badge_z: float = zc + float(badge_row[2]) + 0.024
	_add_bevel(st, Vector3(0.0, 1.252, badge_z), Basis.IDENTITY, Vector3(0.064, 0.036, 0.020),
		Vector2(1.0, 1.0), Vector2(0.5, 0.35), PETREL_TRIM)


## Sculpted back plate following the spine of the torso, flat enough at the centre for the refocuser hub.
## Its outer face sits at z = PETREL_BACK_OUTER_Z (about -0.204) at the spine.
static func _petrel_back(st: SurfaceTool) -> void:
	var back_rows: Array = [[1.20, -0.139], [1.24, -0.152], [1.28, -0.163], [1.32, -0.168],
		[1.36, -0.172], [1.40, -0.173], [1.44, -0.169], [1.47, -0.140]]
	var rows: int = 11
	var cols: int = 13
	var pos: Callable = func(u: float, v: float) -> Vector3:
		var y: float = lerpf(1.268, 1.448, u)
		var uu: float = lerpf(-1.0, 1.0, v)
		var width: float = 0.068 + 0.038 * sin(u * PI)
		var zb: float = float(_interp(back_rows, y)[1])
		var bulge: float = 1.0 - pow(absf(uu), 1.6)
		var z: float = zb + 0.050 * uu * uu - 0.012 - 0.020 * bulge
		return Vector3(uu * width, y, z)
	var hint: Callable = func(_u: float, v: float) -> Vector3:
		var uu: float = lerpf(-1.0, 1.0, v)
		return Vector3(0.55 * uu, 0.0, -1.0)
	var color_at: Callable = func(r: int, c: int) -> Color:
		return PETREL_TRIM if r == 0 or r == rows - 1 or c == 0 or c == cols - 1 else PETREL_PAINT
	_add_shell(st, rows, cols, pos, hint, color_at, 0.016)


## Layered pauldron: a red shoulder shell with a gold arm-hole rim and a raised gold-bordered top plate.
## Sized to hug the shoulder pad (x to 0.34, top 1.583) with about 12-15 mm of armour pride.
static func _petrel_pauldron(st: SurfaceTool, side: float) -> void:
	var c: Vector3 = Vector3(side * 0.205, 1.452, -0.066)
	var rows: int = 9
	var cols: int = 15
	var rx: float = 0.148
	var ry: float = 0.146
	var rz: float = 0.134
	var pos: Callable = func(u: float, v: float) -> Vector3:
		var th: float = lerpf(-1.87, 1.87, v)
		var ph: float = lerpf(-0.20, PI * 0.5, u)
		return c + Vector3(side * rx * cos(th) * cos(ph), ry * sin(ph), rz * sin(th) * cos(ph))
	var hint: Callable = func(u: float, v: float) -> Vector3:
		var th: float = lerpf(-1.87, 1.87, v)
		var ph: float = lerpf(-0.20, PI * 0.5, u)
		return Vector3(side * cos(th) * cos(ph) / rx, sin(ph) / ry, sin(th) * cos(ph) / rz)
	var color_at: Callable = func(r: int, c: int) -> Color:
		return PETREL_TRIM if r == 0 or c == 0 or c == cols - 1 else PETREL_PAINT
	_add_shell(st, rows, cols, pos, hint, color_at, 0.016)
	var prows: int = 7
	var pcols: int = 9
	var sx: float = 0.158
	var sy: float = 0.156
	var sz: float = 0.144
	var plate_pos: Callable = func(u: float, v: float) -> Vector3:
		var th: float = lerpf(-0.42, 0.42, v)
		var ph: float = lerpf(0.26, PI * 0.5, u)
		return c + Vector3(side * sx * cos(th) * cos(ph), sy * sin(ph), sz * sin(th) * cos(ph))
	var plate_hint: Callable = func(u: float, v: float) -> Vector3:
		var th: float = lerpf(-0.42, 0.42, v)
		var ph: float = lerpf(0.26, PI * 0.5, u)
		return Vector3(side * cos(th) * cos(ph) / sx, sin(ph) / sy, sin(th) * cos(ph) / sz)
	var plate_color: Callable = func(r: int, c: int) -> Color:
		return PETREL_TRIM if r == 0 or c == 0 or c == pcols - 1 else PETREL_PAINT
	_add_shell(st, prows, pcols, plate_pos, plate_hint, plate_color, 0.008)


## Tapered gauntlet cuff over the outer forearm, gold cuffs at both ends and a gold dorsal ridge.
## Radii follow the forearm so it hugs it, and it stops short of the wrist so hand and palm stay clear.
static func _petrel_gauntlet(st: SurfaceTool, side: float) -> void:
	var cy: float = 1.441
	var cz: float = -0.068
	var radii: Array = [[0.0, 0.062, 0.060], [0.25, 0.072, 0.068], [0.45, 0.081, 0.075],
		[0.65, 0.079, 0.073], [0.85, 0.073, 0.068], [1.0, 0.069, 0.065]]
	var rows: int = 11
	var cols: int = 17
	var pos: Callable = func(u: float, v: float) -> Vector3:
		var x: float = side * lerpf(0.495, 0.695, u)
		var al: float = lerpf(-1.95, 1.95, v)
		var rr: Array = _interp(radii, u)
		return Vector3(x, cy + float(rr[1]) * cos(al), cz + float(rr[2]) * sin(al))
	var hint: Callable = func(_u: float, v: float) -> Vector3:
		var al: float = lerpf(-1.95, 1.95, v)
		return Vector3(0.0, cos(al), sin(al))
	var color_at: Callable = func(r: int, c: int) -> Color:
		return PETREL_TRIM if r == 0 or r == rows - 1 or c == 0 or c == cols - 1 else PETREL_PAINT
	_add_shell(st, rows, cols, pos, hint, color_at, 0.016)
	# Dorsal ridge: local +Y runs down the arm, local +Z out of the top of the forearm.
	var basis: Basis = Basis(Vector3(0.0, 0.0, side), Vector3(side, 0.0, 0.0), Vector3(0.0, 1.0, 0.0))
	_add_bevel(st, Vector3(side * 0.600, cy + 0.084, cz), basis, Vector3(0.046, 0.150, 0.024),
		Vector2(1.0, 1.0), Vector2(0.5, 0.86), PETREL_TRIM)


## Tapered greave over the shin: red shell with gold cuff bands and a raised gold shin ridge.
static func _petrel_greave(st: SurfaceTool, side: float) -> void:
	var knee: Vector3 = Vector3(side * 0.089, 0.532, -0.001)
	var axis: Vector3 = Vector3(0.0, -0.428, -0.035).normalized()
	var front: Vector3 = (Vector3(0.0, 0.0, 1.0) - axis * axis.z).normalized()
	var radii: Array = [[0.0, 0.081, 0.086], [0.30, 0.086, 0.090], [0.65, 0.084, 0.088], [1.0, 0.072, 0.074]]
	var rows: int = 11
	var cols: int = 17
	var pos: Callable = func(u: float, v: float) -> Vector3:
		var t: float = lerpf(0.075, 0.365, u)
		var al: float = lerpf(-1.92, 1.92, v)
		var rr: Array = _interp(radii, u)
		var ctr: Vector3 = knee + axis * t
		return ctr + Vector3(1.0, 0.0, 0.0) * (float(rr[1]) * sin(al)) + front * (float(rr[2]) * cos(al))
	var hint: Callable = func(_u: float, v: float) -> Vector3:
		var al: float = lerpf(-1.92, 1.92, v)
		return (Vector3(1.0, 0.0, 0.0) * sin(al) + front * cos(al)).normalized()
	var color_at: Callable = func(r: int, c: int) -> Color:
		return PETREL_TRIM if r == 0 or r == rows - 1 or c == 0 or c == cols - 1 else PETREL_PAINT
	_add_shell(st, rows, cols, pos, hint, color_at, 0.012)
	# Gold shin ridge: local +Y up the leg, local +Z out of the front of the shin.
	var basis: Basis = Basis(Vector3(1.0, 0.0, 0.0), -axis, front)
	var ridge: Vector3 = knee + axis * 0.22 + front * 0.094
	_add_bevel(st, ridge, basis, Vector3(0.056, 0.24, 0.024), Vector2(1.0, 1.0), Vector2(0.5, 0.82), PETREL_TRIM)
