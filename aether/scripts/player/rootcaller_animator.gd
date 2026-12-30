class_name RootcallerAnimator
extends HeroRigAnimator

## Rootcaller's visual extras: mossy stone pauldrons, emerald arcane palm cores,
## and a crystal-bark horn crest mounted on head_visor.

var _palm_l: MeshInstance3D
var _palm_r: MeshInstance3D
var _pulse: float = 0.0
const GEAR: String = "generated.hero_rootcaller.rootcaller_"
var _glows: Array[Node3D] = []


func _has_jets() -> bool:
	return false


func _uses_authored_flight() -> bool:
	return false


func _ready() -> void:
	super()
	var stone_mat: StandardMaterial3D = Fx.matte(Color(0.32, 0.38, 0.26), 0.85)
	var bark_mat: StandardMaterial3D = Fx.matte(Color(0.36, 0.25, 0.15), 0.88)
	var emerald_mat: StandardMaterial3D = Fx.glow(Color(0.45, 0.96, 0.38), 3.2)

	# Mossy stone pauldrons
	for side_key: String in ["shoulder_l", "shoulder_r"]:
		var sock: Node3D = get_socket(side_key)
		var pauldron: MeshInstance3D = Fx.mesh(Fx.box(Vector3(0.26, 0.18, 0.28)), stone_mat)
		pauldron.name = "MossPauldron_" + side_key
		var tuft: MeshInstance3D = Fx.mesh(Fx.ball(0.11), Fx.matte(Color(0.24, 0.48, 0.2), 0.9))
		tuft.position = Vector3(0.0, 0.09, 0.0)
		tuft.scale = Vector3(1.1, 0.65, 1.1)
		pauldron.add_child(tuft)
		if sock != null:
			sock.add_child(pauldron)
		else:
			add_child(pauldron)
			pauldron.position = Vector3(0.28 if side_key == "shoulder_l" else -0.28, 1.45, 0.0)
		# Only the right shoulder has a generated piece; the moss stays on the left.
		if side_key == "shoulder_l":
			# The clavicle's axes put the block across her chest: sit it on the upper arm instead.
			var skeleton: Skeleton3D = find_child("Skeleton3D", true, false) as Skeleton3D
			if skeleton != null:
				var arm: BoneAttachment3D = BoneAttachment3D.new()
				arm.bone_name = "upperarm_l"
				skeleton.add_child(arm)
				pauldron.reparent(arm, false)
				pauldron.position = Vector3(-0.02, 0.04, 0.0)
				pauldron.scale = Vector3(0.55, 0.8, 0.6)
			HeroGear.register(self, "pauldron_l", pauldron)
		elif HeroGear.wear(self, GEAR + "root_pauldron", "upperarm_r", Vector3(-0.03, 0.03, 0.0), Vector3(0, 180, 0), "pauldron_r", false, 0.6) != null:
			pauldron.visible = false
		else:
			HeroGear.register(self, "pauldron_r", pauldron)

	# Emerald arcane palm cores
	_palm_l = Fx.mesh(Fx.ball(0.065), emerald_mat)
	_palm_l.name = "EmeraldPalmL"
	_palm_l.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var pl_sock: Node3D = get_socket("palm_l")
	if pl_sock != null:
		pl_sock.add_child(_palm_l)
	else:
		add_child(_palm_l)

	_palm_r = Fx.mesh(Fx.ball(0.065), emerald_mat)
	_palm_r.name = "EmeraldPalmR"
	_palm_r.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var pr_sock: Node3D = get_socket("palm_r")
	if pr_sock != null:
		pr_sock.add_child(_palm_r)
	else:
		add_child(_palm_r)

	# Crystal-bark horn crest on head_visor
	var head_sock: Node3D = get_socket("head_visor")
	var crest: Node3D = Node3D.new()
	crest.name = "CrystalBarkCrest"
	for side: float in [-1.0, 1.0]:
		var horn: MeshInstance3D = Fx.mesh(Fx.tube(0.032, 0.26, 0.008), bark_mat)
		horn.position = Vector3(side * 0.11, 0.14, -0.04)
		horn.rotation = Vector3(deg_to_rad(-22.0), 0.0, deg_to_rad(side * -28.0))
		crest.add_child(horn)
	var gem: MeshInstance3D = Fx.mesh(Fx.box(Vector3(0.07, 0.12, 0.05)), emerald_mat)
	gem.position = Vector3(0.0, 0.12, 0.03)
	gem.rotation = Vector3(0.0, 0.0, deg_to_rad(45.0))
	crest.add_child(gem)
	if head_sock != null:
		head_sock.add_child(crest)
	else:
		add_child(crest)
		crest.position = Vector3(0.0, 1.72, 0.04)
	_wear_gear(crest)


func _wear_gear(crest: Node3D) -> void:
	var left: Node3D = HeroGear.wear(self, GEAR + "gauntlet_l", "hand_l", Vector3(0.0, 0.06, 0.0), Vector3.ZERO, "gauntlet_l", true, 0.55)
	var right: Node3D = HeroGear.wear(self, GEAR + "gauntlet_r", "hand_r", Vector3(0.0, 0.06, 0.0), Vector3.ZERO, "gauntlet_r", true, 0.55)
	_palm_l.visible = left == null
	_palm_r.visible = right == null
	var belt: Node3D = HeroGear.wear(self, GEAR + "seed_pod_belt", "pelvis", Vector3.ZERO, Vector3.ZERO, "belt", false, 0.68)
	for piece: Node3D in [left, right, belt]:
		var glow: Node3D = HeroGear.part(piece, "emissive_slot")
		if glow != null:
			_glows.append(glow)
	if HeroGear.wear(self, "generated.hero_alt_gear.rootcaller_alt_crown", "Head", Vector3(0.0, 0.10, 0.0), Vector3.ZERO, "helmet", false, 0.75) != null:
		crest.visible = false
	HeroGear.wear(self, GEAR + "stone_bracer", "lowerarm_l", Vector3(0.0, 0.16, 0.0), Vector3(0, 180, 0), "", true, 0.65)
	HeroGear.wear(self, GEAR + "back_roots", "spine_03", Vector3(0.0, 0.05, -0.14), Vector3.ZERO, "back", false, 0.6)


func update_pose(state: int, velocity: Vector3, yaw: float, on_floor: bool, max_bank: float, delta: float) -> void:
	super(state, velocity, yaw, on_floor, max_bank, delta)
	_pulse += delta * 3.2
	var s: float = 0.92 + 0.14 * sin(_pulse)
	if _palm_l != null:
		_palm_l.scale = Vector3.ONE * s
	if _palm_r != null:
		_palm_r.scale = Vector3.ONE * s
	for glow: Node3D in _glows:
		glow.scale = Vector3.ONE * s
