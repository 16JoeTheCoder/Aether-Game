class_name TempestRegalia
extends Node3D

## Tempest's higher gear: Odin's horned helm (materialises from the brow upward behind a white-hot burn edge and
## shatters in a burst of shards and sparks), the glowing eyes overlays (subtle at rest, blazing in Odinforce with
## trailing wisps) and the forge dressing of his maul / axe / crowned axe. Picture only: no damage, no state that
## the game logic reads. Safe on a dedicated server and headless: nothing is built there, every call still answers.

const HELMET_MODEL: String = "res://assets/models/tempest_gear/odin_helmet.glb"
const HELMET_SHADER: String = "res://assets/shaders/tempest_helmet.gdshader"
const EYES_SHADER: String = "res://assets/shaders/tempest_eyes.gdshader"
const WEAPON_SHADER: String = "res://assets/shaders/tempest_weapon.gdshader"
const HEAD_BONE: String = "Head"

## Helm fit on the rest-pose head (model space, +Z the face): scale 0.27 puts the brow band just over the eyebrows,
## the nasal guard in front of the nose and the dome clear of the hair.
const HELMET_SCALE: float = 0.27
const HELMET_CENTER: Vector3 = Vector3(0.0, 1.765, 0.005)
const HELMET_RUNE_GLOW: float = 0.42
const HELMET_FLASH_S: float = 0.34

## Eye overlays: eyeballs sit at x = +-0.0338, y = 1.6655, front z = 0.1035 in rest pose. The core is a curved patch
## on a sphere just proud of each eyeball (front z = 0.1050, 1.5 mm clear, still behind the upper lashes at 0.107).
const EYE_X: float = 0.0338
const EYE_CY: float = 1.6655
const EYE_CZ: float = 0.0900
const EYE_R: float = 0.0150
const EYE_PATCH_W: float = 0.0165
const EYE_PATCH_H: float = 0.0098
const EYE_GLOW_REST_FALLBACK: float = 1.1
const EYE_GLOW_ODIN_FALLBACK: float = 6.0
const BLAZE_RATE: float = 6.0
const EYE_CORE_COLOR: Color = Color(0.95, 0.98, 1.0)
const EYE_EDGE_COLOR: Color = Color(0.34, 0.66, 1.0)
const EYE_HALO_COLOR: Color = Color(0.36, 0.66, 1.0)

const HELMET_MATERIALISE_FALLBACK: float = 0.55
const HELMET_SHATTER_FALLBACK: float = 0.45

var _animator: Node3D
var _skeleton: Skeleton3D
var _built: bool = false

# Helm
var _head_mount: BoneAttachment3D
var _helmet: Node3D
var _helmet_mat: ShaderMaterial
var _shards: GPUParticles3D
var _sparks: GPUParticles3D
var _shown: bool = false
var _dissolve: float = 0.0
var _dissolve_from: float = 0.0
var _dissolve_to: float = 0.0
var _dissolve_t: float = 1.0
var _dissolve_dur: float = 0.5
var _flash: float = 0.0

# Eyes
var _eye_core_mat: ShaderMaterial
var _eye_halo_mat: ShaderMaterial
var _eye_wisp_mat: ShaderMaterial
var _blaze: float = 0.0
var _blaze_target: float = 0.0

# Weapons (instance id -> [node, material])
var _weapons: Dictionary = {}
var _weapon_charge: float = 0.0
var _grit: float = 0.0


func _ready() -> void:
	physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_OFF
	set_process(false)


static func _visuals_off() -> bool:
	return NetManager.is_dedicated() or DisplayServer.get_name() == "headless"


func setup(animator: Node3D, skeleton: Skeleton3D) -> void:
	_animator = animator
	_skeleton = skeleton
	if _built or _visuals_off():
		return
	if skeleton == null or skeleton.find_bone(HEAD_BONE) < 0:
		return
	_grit = 1.0 if GritConfig.flag("grit_palette.enabled", false) else 0.0
	_build_head(skeleton)
	_built = true
	_apply_helmet_state()
	_apply_eye_look()
	var events: Node = get_node_or_null("/root/GameEvents")
	if events != null and events.has_signal("grit_config_reloaded") and not events.is_connected("grit_config_reloaded", _on_grit_changed):
		events.connect("grit_config_reloaded", _on_grit_changed)


func _on_grit_changed() -> void:
	_grit = 1.0 if GritConfig.flag("grit_palette.enabled", false) else 0.0
	if _helmet_mat != null:
		_helmet_mat.set_shader_parameter("grit", _grit)
	for id: int in _weapons.keys():
		var mat: ShaderMaterial = _weapon_entry_mat(id)
		if mat != null:
			mat.set_shader_parameter("grit", _grit)


# --- Helm --------------------------------------------------------------------------------------------

## Odin's helm on or off. Materialises upward over tempest_helmet_materialise_s; shatters back down over
## tempest_helmet_shatter_s with shards and sparks. `instant` skips the dissolve and the burst.
func show_helmet(on: bool, instant: bool = false) -> void:
	_shown = on
	if not _built or _helmet_mat == null:
		return
	if instant:
		_dissolve = 1.0 if on else 0.0
		_dissolve_from = _dissolve
		_dissolve_to = _dissolve
		_dissolve_t = 1.0
		_flash = 0.0
		_apply_helmet_state()
		set_process(_dissolve > 0.001)
		return
	var mat_s: float = maxf(0.05, GritConfig.tempest_num("tempest_helmet_materialise_s", HELMET_MATERIALISE_FALLBACK))
	var shat_s: float = maxf(0.05, GritConfig.tempest_num("tempest_helmet_shatter_s", HELMET_SHATTER_FALLBACK))
	if on:
		if _dissolve_to >= 1.0 and _dissolve >= 0.999:
			return
		_dissolve_from = _dissolve
		_dissolve_to = 1.0
		_dissolve_t = 0.0
		_dissolve_dur = mat_s * clampf(1.0 - _dissolve, 0.15, 1.0)
		if _dissolve <= 0.001:
			_emit_burst(false)
		set_process(true)
	else:
		if _dissolve <= 0.001 and _dissolve_to <= 0.0:
			_apply_helmet_state()
			return
		_dissolve_from = _dissolve
		_dissolve_to = 0.0
		_dissolve_t = 0.0
		_dissolve_dur = shat_s * clampf(_dissolve, 0.15, 1.0)
		if _dissolve > 0.05:
			_emit_burst(true)
		set_process(true)


func is_helmet_shown() -> bool:
	return _shown


## Current glass value 0..1 (0 gone, 1 fully formed). Handy for captures and tests.
func get_helmet_dissolve() -> float:
	return _dissolve


## Force a dissolve value and hold it (capture tool / debug).
func hold_helmet_dissolve(value: float) -> void:
	_dissolve = clampf(value, 0.0, 1.0)
	_dissolve_from = _dissolve
	_dissolve_to = _dissolve
	_dissolve_t = 1.0
	_flash = 0.0
	_apply_helmet_state()
	set_process(_dissolve > 0.001)


func _apply_helmet_state() -> void:
	if _helmet == null or _helmet_mat == null:
		return
	var showing: bool = _dissolve > 0.001
	_helmet.visible = showing
	_helmet_mat.set_shader_parameter("dissolve", _dissolve)
	_helmet_mat.set_shader_parameter("flash", _flash * _flash)
	# The bareheaded circlet sits on the forehead: tuck it away while the helm is on.
	_sync_head_gear(showing)


## Hides HeroPlates' Tempest "Cap" (the iron circlet) while the helm is worn, and restores it afterwards.
## Looks the node up each time: HeroPlates may rebuild it after a plate loss or a new Mark.
func _sync_head_gear(hidden: bool) -> void:
	if _animator == null or not is_instance_valid(_animator):
		return
	for found: Node in _animator.find_children("Cap", "Node3D", true, false):
		var cap: Node3D = found as Node3D
		if cap == null:
			continue
		if hidden:
			if cap.visible:
				cap.visible = false
				cap.set_meta(&"regalia_hidden", true)
		elif cap.has_meta(&"regalia_hidden"):
			cap.visible = true
			cap.remove_meta(&"regalia_hidden")


func _build_head(skeleton: Skeleton3D) -> void:
	var head_idx: int = skeleton.find_bone(HEAD_BONE)
	var rest: Transform3D = skeleton.get_bone_global_rest(head_idx)
	_head_mount = BoneAttachment3D.new()
	_head_mount.name = "Regalia_Head"
	_head_mount.bone_name = HEAD_BONE
	skeleton.add_child(_head_mount)
	# Children are authored in rest-pose model space; this lifts them into the Head bone's own space.
	var space: Node3D = Node3D.new()
	space.name = "HeadRestSpace"
	space.transform = rest.affine_inverse()
	space.physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_OFF
	_head_mount.add_child(space)
	_build_helmet(space)
	_build_eyes(space)
	_build_burst()


func _build_helmet(parent: Node3D) -> void:
	if not ResourceLoader.exists(HELMET_MODEL) or not ResourceLoader.exists(HELMET_SHADER):
		return
	var packed: PackedScene = load(HELMET_MODEL) as PackedScene
	if packed == null:
		return
	var root: Node3D = packed.instantiate() as Node3D
	if root == null:
		return
	var meshes: Array[MeshInstance3D] = []
	for found: Node in root.find_children("*", "MeshInstance3D", true, false):
		meshes.append(found as MeshInstance3D)
	if root is MeshInstance3D:
		meshes.append(root as MeshInstance3D)
	if meshes.is_empty():
		root.queue_free()
		return
	var shader: Shader = load(HELMET_SHADER) as Shader
	if shader == null:
		root.queue_free()
		return
	var source: BaseMaterial3D = meshes[0].mesh.surface_get_material(0) as BaseMaterial3D
	_helmet_mat = ShaderMaterial.new()
	_helmet_mat.resource_name = "TempestOdinHelmet"
	_helmet_mat.shader = shader
	if source != null:
		_helmet_mat.set_shader_parameter("albedo_tex", source.albedo_texture)
		var orm: Texture2D = source.roughness_texture if source.roughness_texture != null else source.orm_texture
		if orm == null:
			orm = source.metallic_texture
		_helmet_mat.set_shader_parameter("orm_tex", orm)
		_helmet_mat.set_shader_parameter("normal_tex", source.normal_texture)
	_helmet_mat.set_shader_parameter("normal_strength", 0.20)
	_helmet_mat.set_shader_parameter("rune_glow", HELMET_RUNE_GLOW)
	_helmet_mat.set_shader_parameter("grit", _grit)
	_helmet_mat.set_shader_parameter("dissolve", 0.0)
	_helmet_mat.set_shader_parameter("flash", 0.0)
	for mi: MeshInstance3D in meshes:
		mi.material_override = _helmet_mat
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
		mi.physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_OFF
	root.name = "OdinHelmet"
	root.transform = Transform3D(Basis.IDENTITY.scaled(Vector3.ONE * HELMET_SCALE), HELMET_CENTER)
	root.visible = false
	root.physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_OFF
	parent.add_child(root)
	_helmet = root


# --- Eyes --------------------------------------------------------------------------------------------

## 0 = rest, 1 = full Odinforce. Eased every frame.
func set_blaze(amount: float) -> void:
	_blaze_target = clampf(amount, 0.0, 1.0)
	if _built and _eye_core_mat != null:
		set_process(true)


func _build_eyes(parent: Node3D) -> void:
	if not ResourceLoader.exists(EYES_SHADER):
		return
	var shader: Shader = load(EYES_SHADER) as Shader
	if shader == null:
		return
	_eye_core_mat = _eye_material(shader, 0, 2)
	_eye_halo_mat = _eye_material(shader, 1, 1)
	_eye_wisp_mat = _eye_material(shader, 2, 3)
	for side: float in [-1.0, 1.0]:
		var cx: float = EYE_X * side
		var core: MeshInstance3D = _overlay_node(_almond_patch(cx), _eye_core_mat)
		parent.add_child(core)
		# Soft halo, only visible while blazing.
		var halo_mesh: QuadMesh = QuadMesh.new()
		halo_mesh.size = Vector2(0.084, 0.060)
		var halo: MeshInstance3D = _overlay_node(halo_mesh, _eye_halo_mat)
		halo.position = Vector3(cx, EYE_CY, EYE_CZ + EYE_R + 0.0008)
		parent.add_child(halo)
		# Two tiny crackling wisps trailing from the outer corner.
		for w: int in 2:
			var dir: Vector3 = Vector3(side * (0.52 if w == 0 else 0.88), 0.78 if w == 0 else 0.26, -0.34 if w == 0 else -0.50).normalized()
			var length: float = 0.056 if w == 0 else 0.044
			var width: float = 0.020 if w == 0 else 0.016
			var wisp_mesh: QuadMesh = QuadMesh.new()
			wisp_mesh.size = Vector2(width, length)
			var facing: Vector3 = Vector3(side * 0.30, 0.12, 1.0).normalized()
			var bx: Vector3 = dir.cross(facing).normalized()
			var bz: Vector3 = bx.cross(dir).normalized()
			var root: Vector3 = Vector3(cx + side * 0.0135, EYE_CY + (0.0025 if w == 0 else -0.0005), EYE_CZ + EYE_R - 0.0045)
			var wisp: MeshInstance3D = _overlay_node(wisp_mesh, _eye_wisp_mat)
			wisp.transform = Transform3D(Basis(bx, dir, bz), root + dir * (length * 0.5))
			parent.add_child(wisp)


func _eye_material(shader: Shader, part: int, priority: int) -> ShaderMaterial:
	var mat: ShaderMaterial = ShaderMaterial.new()
	mat.shader = shader
	mat.render_priority = priority
	mat.set_shader_parameter("part", part)
	mat.set_shader_parameter("energy", EYE_GLOW_REST_FALLBACK)
	mat.set_shader_parameter("blaze", 0.0)
	mat.set_shader_parameter("core_color", EYE_CORE_COLOR)
	mat.set_shader_parameter("edge_color", EYE_EDGE_COLOR)
	mat.set_shader_parameter("halo_color", EYE_HALO_COLOR)
	return mat


func _overlay_node(mesh: Mesh, mat: ShaderMaterial) -> MeshInstance3D:
	var mi: MeshInstance3D = MeshInstance3D.new()
	mi.mesh = mesh
	mi.material_override = mat
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	mi.gi_mode = GeometryInstance3D.GI_MODE_DISABLED
	mi.physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_OFF
	return mi


## Curved almond canvas hugging the eyeball: a rectangular grid mapped onto a sphere just proud of the eye.
func _almond_patch(cx: float) -> ArrayMesh:
	var cols: int = 12
	var rows: int = 6
	var verts: PackedVector3Array = PackedVector3Array()
	var norms: PackedVector3Array = PackedVector3Array()
	var uvs: PackedVector2Array = PackedVector2Array()
	var indices: PackedInt32Array = PackedInt32Array()
	for j: int in rows + 1:
		var v: float = float(j) / float(rows) * 2.0 - 1.0
		for i: int in cols + 1:
			var u: float = float(i) / float(cols) * 2.0 - 1.0
			var x: float = u * EYE_PATCH_W
			var y: float = v * EYE_PATCH_H
			var z: float = sqrt(maxf(EYE_R * EYE_R - x * x - y * y, 0.000001))
			verts.append(Vector3(cx + x, EYE_CY + y, EYE_CZ + z))
			norms.append(Vector3(x, y, z).normalized())
			uvs.append(Vector2(u * 0.5 + 0.5, v * 0.5 + 0.5))
	for j: int in rows:
		for i: int in cols:
			var a: int = j * (cols + 1) + i
			var b: int = a + 1
			var c: int = a + cols + 1
			var d: int = c + 1
			indices.append_array(PackedInt32Array([a, b, d, a, d, c]))
	var arrays: Array = []
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX] = verts
	arrays[Mesh.ARRAY_NORMAL] = norms
	arrays[Mesh.ARRAY_TEX_UV] = uvs
	arrays[Mesh.ARRAY_INDEX] = indices
	var mesh: ArrayMesh = ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
	return mesh


func _apply_eye_look() -> void:
	var rest_e: float = GritConfig.tempest_num("tempest_eye_glow_rest", EYE_GLOW_REST_FALLBACK)
	var odin_e: float = GritConfig.tempest_num("tempest_eye_glow_odinforce", EYE_GLOW_ODIN_FALLBACK)
	var energy: float = lerpf(rest_e, odin_e, _blaze)
	for mat: ShaderMaterial in [_eye_core_mat, _eye_halo_mat, _eye_wisp_mat]:
		if mat == null:
			continue
		mat.set_shader_parameter("energy", energy)
		mat.set_shader_parameter("blaze", _blaze)


# --- Shatter / materialise burst ---------------------------------------------------------------------

func _build_burst() -> void:
	# Shards: small irregular iron flakes that spin out and fall.
	_shards = GPUParticles3D.new()
	_shards.name = "HelmShards"
	_shards.amount = 26
	_shards.lifetime = 0.8
	_shards.one_shot = true
	_shards.explosiveness = 1.0
	_shards.randomness = 0.45
	_shards.local_coords = false
	_shards.emitting = false
	_shards.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	_shards.physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_OFF
	var pmat: ParticleProcessMaterial = ParticleProcessMaterial.new()
	pmat.direction = Vector3.UP
	pmat.spread = 180.0
	pmat.initial_velocity_min = 1.1
	pmat.initial_velocity_max = 3.4
	pmat.gravity = Vector3(0.0, -6.5, 0.0)
	pmat.angular_velocity_min = -420.0
	pmat.angular_velocity_max = 420.0
	pmat.scale_min = 0.45
	pmat.scale_max = 1.35
	pmat.damping_min = 0.8
	pmat.damping_max = 1.6
	_shards.process_material = pmat
	_shards.draw_pass_1 = _shard_mesh()
	add_child(_shards)

	# Sparks: soft round blue-white specks (unshaded additive billboard on a small radial texture).
	_sparks = GPUParticles3D.new()
	_sparks.name = "HelmSparks"
	_sparks.amount = 30
	_sparks.lifetime = 0.5
	_sparks.one_shot = true
	_sparks.explosiveness = 0.95
	_sparks.randomness = 0.6
	_sparks.local_coords = false
	_sparks.emitting = false
	_sparks.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	_sparks.physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_OFF
	var smat: ParticleProcessMaterial = ParticleProcessMaterial.new()
	smat.direction = Vector3.UP
	smat.spread = 180.0
	smat.initial_velocity_min = 0.8
	smat.initial_velocity_max = 3.4
	smat.gravity = Vector3(0.0, -3.4, 0.0)
	smat.scale_min = 0.40
	smat.scale_max = 1.05
	smat.damping_min = 1.4
	smat.damping_max = 3.2
	_sparks.process_material = smat
	_sparks.draw_pass_1 = _spark_mesh()
	add_child(_sparks)


## Soft round spark: a small quad with a radial alpha texture, additive, billboarded.
func _spark_mesh() -> QuadMesh:
	var size: int = 24
	var img: Image = Image.create(size, size, false, Image.FORMAT_RGBA8)
	for y: int in size:
		for x: int in size:
			var q: Vector2 = Vector2((float(x) + 0.5) / float(size) * 2.0 - 1.0, (float(y) + 0.5) / float(size) * 2.0 - 1.0)
			var r: float = q.length()
			var a: float = clampf(1.0 - r, 0.0, 1.0)
			var core: float = clampf(1.0 - r * 1.8, 0.0, 1.0)
			var v: float = clampf(pow(a, 1.7) * 0.7 + core * 0.6, 0.0, 1.0)
			img.set_pixel(x, y, Color(v, v, v, v))
	var tex: ImageTexture = ImageTexture.create_from_image(img)
	var mat: StandardMaterial3D = StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mat.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	mat.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES
	mat.billboard_keep_scale = true
	mat.albedo_texture = tex
	mat.albedo_color = Color(0.72, 0.90, 1.0, 1.0)
	mat.vertex_color_use_as_albedo = true
	mat.disable_receive_shadows = true
	var quad: QuadMesh = QuadMesh.new()
	quad.size = Vector2(0.052, 0.052)
	quad.material = mat
	return quad


func _shard_mesh() -> ArrayMesh:
	var a: Vector3 = Vector3(0.0, 0.0, 0.0)
	var b: Vector3 = Vector3(0.026, 0.004, 0.002)
	var c: Vector3 = Vector3(0.006, 0.034, 0.004)
	var d: Vector3 = Vector3(0.008, 0.004, 0.020)
	var tris: Array[Vector3] = [a, b, c, a, c, d, a, d, b, b, d, c]
	var verts: PackedVector3Array = PackedVector3Array()
	var norms: PackedVector3Array = PackedVector3Array()
	for i: int in range(0, tris.size(), 3):
		var n: Vector3 = (tris[i + 1] - tris[i]).cross(tris[i + 2] - tris[i]).normalized()
		for k: int in 3:
			verts.append(tris[i + k])
			norms.append(n)
	var arrays: Array = []
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX] = verts
	arrays[Mesh.ARRAY_NORMAL] = norms
	var mesh: ArrayMesh = ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
	var mat: StandardMaterial3D = StandardMaterial3D.new()
	mat.albedo_color = Color(0.058, 0.056, 0.054)
	mat.metallic = 0.34
	mat.roughness = 0.76
	mat.specular_mode = BaseMaterial3D.SPECULAR_SCHLICK_GGX
	mat.metallic_specular = 0.20
	mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	mat.emission_enabled = true
	mat.emission = Color(0.14, 0.22, 0.36)
	mat.emission_energy_multiplier = 0.12
	mesh.surface_set_material(0, mat)
	return mesh


func _emit_burst(shatter: bool) -> void:
	if _shards == null or _sparks == null:
		return
	var at: Vector3 = global_position + Vector3(0.0, 1.76, 0.0)
	if _helmet != null and is_instance_valid(_helmet) and _helmet.is_inside_tree():
		at = _helmet.global_position
	if shatter:
		_shards.global_position = at
		_shards.restart()
		_shards.emitting = true
		_sparks.amount = 30
		_sparks.lifetime = 0.5
		_sparks.explosiveness = 0.95
		_sparks.global_position = at
		_sparks.restart()
		_sparks.emitting = true
	else:
		# Forming: a small crackle of sparks where the burn line starts.
		_sparks.amount = 12
		_sparks.lifetime = 0.34
		_sparks.explosiveness = 0.65
		_sparks.global_position = at + Vector3(0.0, -0.10, 0.0)
		_sparks.restart()
		_sparks.emitting = true


# --- Weapons -----------------------------------------------------------------------------------------

## Dresses every MeshInstance3D below `weapon` with the forged storm shader: tier 0 maul, 1 axe, 2 crowned axe.
## Safe to call twice on the same weapon, and on the thrown copy while the in-hand one stays dressed.
func dress_weapon(weapon: Node3D, tier: int) -> void:
	if weapon == null or not is_instance_valid(weapon):
		return
	if _visuals_off() or not _built or not ResourceLoader.exists(WEAPON_SHADER):
		return
	_prune_weapons()
	var id: int = weapon.get_instance_id()
	if _weapons.has(id):
		var kept: ShaderMaterial = _weapon_entry_mat(id)
		if kept != null:
			kept.set_shader_parameter("tier", float(clampi(tier, 0, 2)))
		return
	var shader: Shader = load(WEAPON_SHADER) as Shader
	if shader == null:
		return
	var mat: ShaderMaterial = ShaderMaterial.new()
	mat.resource_name = "TempestWeapon%d" % clampi(tier, 0, 2)
	mat.shader = shader
	mat.set_shader_parameter("tier", float(clampi(tier, 0, 2)))
	mat.set_shader_parameter("charge", _weapon_charge)
	mat.set_shader_parameter("grit", _grit)
	var dressed: int = 0
	for found: Node in weapon.find_children("*", "MeshInstance3D", true, false):
		var mi: MeshInstance3D = found as MeshInstance3D
		if mi.mesh == null:
			continue
		mi.material_override = mat
		dressed += 1
	if weapon is MeshInstance3D and (weapon as MeshInstance3D).mesh != null:
		(weapon as MeshInstance3D).material_override = mat
		dressed += 1
	if dressed == 0:
		return
	_weapons[id] = [weapon, mat]


## 0..1, fans every dressed weapon up while Odinforce burns (lit runes, hotter edges, crackle).
func set_weapon_charge(amount: float) -> void:
	_weapon_charge = clampf(amount, 0.0, 1.0)
	if not _built:
		return
	_prune_weapons()
	for id: int in _weapons.keys():
		var mat: ShaderMaterial = _weapon_entry_mat(id)
		if mat != null:
			mat.set_shader_parameter("charge", _weapon_charge)


func _prune_weapons() -> void:
	for id: int in _weapons.keys():
		var node: Variant = (_weapons[id] as Array)[0]
		if not is_instance_valid(node) or not (node is Node3D) or (node as Node3D).is_queued_for_deletion():
			_weapons.erase(id)


func _weapon_entry_mat(id: int) -> ShaderMaterial:
	if not _weapons.has(id):
		return null
	var entry: Array = _weapons[id] as Array
	var node: Variant = entry[0]
	if not is_instance_valid(node):
		_weapons.erase(id)
		return null
	return entry[1] as ShaderMaterial


# --- Frame -------------------------------------------------------------------------------------------

func _process(delta: float) -> void:
	var active: bool = false
	var helm_on: bool = _helmet_mat != null and _dissolve > 0.001
	if helm_on:
		# Keeps the circlet hidden even if HeroPlates rebuilds it mid-Odinforce.
		_sync_head_gear(true)
	if _helmet_mat != null:
		if _dissolve_t < 1.0:
			active = true
			_dissolve_t = minf(1.0, _dissolve_t + delta / maxf(0.001, _dissolve_dur))
			var k: float = _dissolve_t * _dissolve_t * (3.0 - 2.0 * _dissolve_t)
			_dissolve = lerpf(_dissolve_from, _dissolve_to, k)
			if _dissolve_t >= 1.0 and _dissolve_to >= 1.0 and _dissolve_from < 0.999:
				_flash = 1.0
			_apply_helmet_state()
			helm_on = _dissolve > 0.001
		if _flash > 0.0:
			active = true
			_flash = maxf(0.0, _flash - delta / HELMET_FLASH_S)
			_helmet_mat.set_shader_parameter("flash", _flash * _flash)
	if _eye_core_mat != null and absf(_blaze - _blaze_target) > 0.0005:
		active = true
		_blaze = lerpf(_blaze, _blaze_target, 1.0 - exp(-BLAZE_RATE * delta))
		if absf(_blaze - _blaze_target) < 0.003:
			_blaze = _blaze_target
		_apply_eye_look()
	if not active and not helm_on:
		set_process(false)
