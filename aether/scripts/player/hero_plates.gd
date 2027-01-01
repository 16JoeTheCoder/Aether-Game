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
	if _animator._is_petrel_suit() and (slot == "back" or slot.begins_with("gauntlet")):
		return _flat_plate(slot)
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


## Petrel's back and forearms: plain bevelled plates in the suit's own paint. Nothing on him looks like a jet pack.
func _flat_plate(slot: String) -> Node3D:
	var plate: Node3D = Node3D.new()
	plate.name = "Flat"
	var side: float = 1.0 if slot.ends_with("_l") else -1.0
	if slot == "back":
		plate.add_child(_slab(Vector3(0.2, 0.2, 0.03), false))
		_mount(plate, "spine_03", Vector3(0.0, 0.03, -0.175), Basis.IDENTITY)
	else:
		var bone: String = "lowerarm_" + slot.right(1)
		var rest: Transform3D = _skeleton.get_bone_global_rest(_skeleton.find_bone(bone))
		plate.add_child(_slab(Vector3(0.075, 0.15, 0.02), true))
		# Y runs down the forearm, Z out of its outer side.
		var down: Vector3 = (_skeleton.get_bone_global_rest(_skeleton.find_bone("hand_" + slot.right(1))).origin - rest.origin).normalized()
		var out: Vector3 = Vector3(side, 0.0, 0.0)
		out = (out - down * out.dot(down)).normalized()
		_mount(plate, bone, down * 0.13 + out * 0.06, Basis(down.cross(out), down, out))
	var kit: HeroKitResource = _animator.get_kit()
	for mat: ShaderMaterial in SurfaceKit.dress(plate, HeroRigAnimator.SHADER):
		mat.set_shader_parameter("paint_primary", kit.primary_color)
		mat.set_shader_parameter("paint_accent", kit.accent_color)
		mat.set_shader_parameter("emissive_core", kit.emissive_color.darkened(0.45))
		_animator._materials.append(mat)
	HeroGear.register(_animator, slot, plate)
	return plate


## A box whose outer face is drawn in, as a vertex-coloured mesh the armour shader can paint.
func _slab(size: Vector3, accent: bool) -> MeshInstance3D:
	var h: Vector3 = size * 0.5
	var bevel: float = minf(minf(h.x, h.y) * 0.4, size.z)
	var ring: Array[Vector3] = []
	for face: Array in [[h.x, h.y, -h.z], [h.x - bevel, h.y - bevel, h.z]]:
		for corner: Vector2 in [Vector2(-1, -1), Vector2(1, -1), Vector2(1, 1), Vector2(-1, 1)]:
			ring.append(Vector3(corner.x * float(face[0]), corner.y * float(face[1]), float(face[2])))
	var tool: SurfaceTool = SurfaceTool.new()
	tool.begin(Mesh.PRIMITIVE_TRIANGLES)
	tool.set_smooth_group(-1)
	tool.set_color(Color(0.686, 0.60, 0.45) if accent else Color(0.01, 0.05, 0.156))
	for quad: Array in [[4, 5, 6, 7], [3, 2, 1, 0], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]:
		for k: int in [0, 2, 1, 0, 3, 2]:
			tool.add_vertex(ring[int(quad[k])])
	tool.generate_normals()
	return Fx.mesh(tool.commit(), null)


## A skull cap with a crest. A hooded hero's sits inside the modelled head: unseen until it flies off.
func _cap() -> Node3D:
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
	for mi: MeshInstance3D in _meshes:
		var own: ShaderMaterial = mi.material_override as ShaderMaterial
		if own != null and mi.skin != null and _bare_head != null:
			own.set_shader_parameter("hide_above", NECK_Y if helmetless else 0.0)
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
