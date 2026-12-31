extends Node3D

## Dev tool: Grit Pass Stage 4 Petrel visual capture — 6 labeled 1280x720 PNG stills plus a 3x2 contact sheet.
## Stages HeroRigAnimator with Roster.hero_kit(0) (Petrel) on a dark studio floor and renders:
##   01 back 3/4 FLIGHT_BOOST (no jetpack, blue/red back-port cones, boot + palm thrusters)
##   02 front 3/4 HOVER (palm stabilizers, boot lift thrusters, clean armor silhouette)
##   03 continuous palm Repulsor blast (cyan outer + hot white-gold inner beam, palm_r)
##   04 Repulsor Guard brace pose with shield arc on the off-arm gauntlet
##   05 Thruster Dash mid-air_brake_flip with flared thrusters and speed rings
##   06 Unibeam (wide amber sleeve + white-gold inner core from chest_core with core flare)
##
## Usage (never headless for rendering):
##   XDG_DATA_HOME=/tmp/xdg_petrel_reel gdq --path aether --resolution 1280x720 res://tools/petrel_reel.tscn -- --out <dir>
## Also accepts `--out=<dir>`.

const DEFAULT_OUT: String = "/home/main/Documents/Aether-Game/build/review/petrel_stage4"
const SHEET_NAME: String = "petrel_stage4_sheet.png"
const HERO_INDEX: int = 0
const HOVER_Y: float = 1.45
const SHOT_FILES: Array[String] = [
	"01_back_no_jetpack_flight.png",
	"02_front_hover_thrusters.png",
	"03_repulsor_blast.png",
	"04_repulsor_guard.png",
	"05_thruster_dash.png",
	"06_unibeam.png",
]
const SHOT_TITLES: Array[String] = [
	"01 / 06  ·  REAR 3/4 — FLIGHT BOOST (NO JETPACK)",
	"02 / 06  ·  FRONT 3/4 — HOVER THRUSTERS",
	"03 / 06  ·  CONTINUOUS PALM REPULSOR BLAST",
	"04 / 06  ·  REPULSOR GUARD (OFF-ARM SHIELD ARC)",
	"05 / 06  ·  THRUSTER DASH + SPEED RINGS",
	"06 / 06  ·  UNIBEAM (WIDE AMBER SLEEVE + CORE)",
]
const SHOT_NOTES: Array[String] = [
	"Back ports: blue core / red cones · boot lift thrusters · palm stabilizers · no jetpack mesh",
	"HOVER · boot lift thrusters · palm stabilizer jets · clean suit silhouette",
	"repulsor_aim_r · set_repulsor_muzzle(1, fire) · cyan outer sleeve + hot white-gold core from palm_r",
	"repulsor_guard brace · set_guard_shield(true) · curved cyan/gold shield arc on the left gauntlet",
	"air_brake_flip · set_dash_thrusters(true) · flared boot / palm / back-port cones · trailing speed rings",
	"keelbeam_brace · amber outer sleeve + white-gold inner core from chest_core · core flare + impact ring",
]
const FOOTER_TEXT: String = "PETREL · GRIT PASS STAGE 4 · 6-SHOT CAPTURE"

var _out: String = DEFAULT_OUT
var _body: CharacterBody3D
var _animator: HeroRigAnimator
var _camera: Camera3D
var _title: Label
var _note: Label
var _velocity: Vector3 = Vector3.ZERO
var _state: int = GameTypes.MovementState.GROUNDED
var _yaw: float = 0.0
var _on_floor: bool = true

# Repulsor FX
var _rp_outer: MeshInstance3D
var _rp_inner: MeshInstance3D
var _rp_muzzle: MeshInstance3D
var _rp_muzzle_ring: MeshInstance3D
var _rp_target_core: MeshInstance3D
var _rp_target_halo: MeshInstance3D
var _rp_target_ring: MeshInstance3D

# Unibeam FX
var _ub_outer: MeshInstance3D
var _ub_inner: MeshInstance3D
var _ub_core: MeshInstance3D
var _ub_core_halo: MeshInstance3D
var _ub_aperture: MeshInstance3D
var _ub_target_core: MeshInstance3D
var _ub_target_halo: MeshInstance3D
var _ub_target_ring: MeshInstance3D

var _fx_light: OmniLight3D
var _dash_rings: Array[MeshInstance3D] = []
var _fx_kind: String = ""
var _beam_dir: Vector3 = Vector3(0.0, 0.0, 1.0)
var _beam_reach: float = 4.8
var _beam_width: float = 1.0
var _shots: Array[Image] = []


func _ready() -> void:
	_out = _parse_out()
	var mk: Error = DirAccess.make_dir_recursive_absolute(_out)
	if mk != OK and mk != ERR_ALREADY_EXISTS:
		push_error("PETREL REEL: cannot create out dir %s (err %d)" % [_out, int(mk)])
	_stage()
	_run.call_deferred()


func _parse_out() -> String:
	var result: String = DEFAULT_OUT
	var uargs: PackedStringArray = OS.get_cmdline_user_args()
	for i: int in uargs.size():
		var arg: String = uargs[i]
		if arg == "--out" and i + 1 < uargs.size():
			var nxt: String = uargs[i + 1]
			if not nxt.is_empty() and not nxt.begins_with("--"):
				result = nxt
		elif arg.begins_with("--out="):
			var val: String = arg.substr(6)
			if not val.is_empty():
				result = val
	return result


func _stage() -> void:
	_build_environment()
	_build_stage_geometry()
	_build_hero()
	_build_camera()
	_build_hud()
	_build_fx()


func _build_environment() -> void:
	var world: WorldEnvironment = WorldEnvironment.new()
	var env: Environment = Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color(0.045, 0.058, 0.085)
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color(0.55, 0.65, 0.86)
	env.ambient_light_energy = 0.65
	env.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	env.tonemap_exposure = 1.08
	env.tonemap_white = 1.0
	env.glow_enabled = true
	env.glow_intensity = 0.38
	env.glow_strength = 0.95
	env.glow_bloom = 0.02
	env.glow_hdr_threshold = 1.05
	env.glow_hdr_scale = 1.5
	env.glow_blend_mode = Environment.GLOW_BLEND_MODE_ADDITIVE
	world.environment = env
	add_child(world)

	var key: DirectionalLight3D = DirectionalLight3D.new()
	key.rotation_degrees = Vector3(-46.0, 28.0, 0.0)
	key.light_color = Color(1.0, 0.97, 0.92)
	key.light_energy = 1.7
	key.shadow_enabled = true
	key.directional_shadow_max_distance = 35.0
	add_child(key)

	var rim: DirectionalLight3D = DirectionalLight3D.new()
	rim.rotation_degrees = Vector3(-24.0, 206.0, 0.0)
	rim.light_color = Color(0.55, 0.74, 1.0)
	rim.light_energy = 0.95
	add_child(rim)

	var fill: DirectionalLight3D = DirectionalLight3D.new()
	fill.rotation_degrees = Vector3(-16.0, 112.0, 0.0)
	fill.light_color = Color(0.82, 0.88, 1.0)
	fill.light_energy = 0.4
	add_child(fill)


func _build_stage_geometry() -> void:
	var floor_mat: ShaderMaterial = ShaderMaterial.new()
	var floor_shader: Shader = Shader.new()
	floor_shader.code = "shader_type spatial;\nvarying vec3 w;\nvoid vertex() { w = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; }\nvoid fragment() {\n\tvec2 p = w.xz + 0.001;\n\tvec2 c = floor(p);\n\tfloat chk = mod(c.x + c.y, 2.0);\n\tvec3 col = mix(vec3(0.020, 0.026, 0.038), vec3(0.030, 0.038, 0.055), chk);\n\tvec2 f = fract(p);\n\tfloat line = step(0.965, max(f.x, f.y));\n\tcol = mix(col, vec3(0.085, 0.115, 0.170), line * 0.6);\n\tALBEDO = col;\n\tROUGHNESS = 0.86;\n\tMETALLIC = 0.0;\n}\n"
	floor_mat.shader = floor_shader
	var slab: MeshInstance3D = Fx.mesh(Fx.box(Vector3(160.0, 0.2, 160.0)), floor_mat)
	slab.position = Vector3(0.0, -0.1, 0.0)
	add_child(slab)


func _build_hero() -> void:
	_body = CharacterBody3D.new()
	_body.name = "PetrelBody"
	add_child(_body)
	_animator = (load("res://scripts/player/hero_rig_animator.gd") as Script).new() as HeroRigAnimator
	_animator.name = "HeroRigAnimator"
	_animator.configure(Roster.hero_kit(HERO_INDEX))
	_body.add_child(_animator)


func _build_camera() -> void:
	_camera = Camera3D.new()
	_camera.name = "ReelCamera"
	_camera.fov = 36.0
	_camera.near = 0.05
	_camera.far = 300.0
	_camera.current = true
	add_child(_camera)


func _build_hud() -> void:
	var layer: CanvasLayer = CanvasLayer.new()
	layer.name = "ReelHud"
	layer.layer = 10
	add_child(layer)

	var panel: PanelContainer = PanelContainer.new()
	panel.position = Vector2(26.0, 24.0)
	var style: StyleBoxFlat = StyleBoxFlat.new()
	style.bg_color = Color(0.02, 0.03, 0.05, 0.82)
	style.border_color = Color(0.36, 0.80, 1.0, 0.95)
	style.border_width_left = 4
	style.corner_radius_top_right = 4
	style.corner_radius_bottom_right = 4
	style.content_margin_left = 16.0
	style.content_margin_right = 20.0
	style.content_margin_top = 9.0
	style.content_margin_bottom = 10.0
	panel.add_theme_stylebox_override("panel", style)
	layer.add_child(panel)

	var box: VBoxContainer = VBoxContainer.new()
	box.add_theme_constant_override("separation", 2)
	panel.add_child(box)

	_title = Label.new()
	_title.add_theme_font_size_override("font_size", 25)
	_title.add_theme_color_override("font_color", Color(0.94, 0.98, 1.0))
	_title.add_theme_color_override("font_outline_color", Color(0.0, 0.0, 0.0, 0.85))
	_title.add_theme_constant_override("outline_size", 5)
	box.add_child(_title)

	_note = Label.new()
	_note.add_theme_font_size_override("font_size", 15)
	_note.add_theme_color_override("font_color", Color(0.78, 0.89, 0.99))
	_note.add_theme_color_override("font_outline_color", Color(0.0, 0.0, 0.0, 0.8))
	_note.add_theme_constant_override("outline_size", 4)
	box.add_child(_note)

	var footer: Label = Label.new()
	footer.text = FOOTER_TEXT
	footer.add_theme_font_size_override("font_size", 14)
	footer.add_theme_color_override("font_color", Color(0.72, 0.82, 0.94, 0.92))
	footer.add_theme_color_override("font_outline_color", Color(0.0, 0.0, 0.0, 0.8))
	footer.add_theme_constant_override("outline_size", 4)
	footer.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	layer.add_child(footer)
	footer.set_anchors_preset(Control.PRESET_BOTTOM_RIGHT)
	footer.offset_left = -420.0
	footer.offset_top = -40.0
	footer.offset_right = -24.0
	footer.offset_bottom = -14.0


func _neon_material(color: Color, energy: float, alpha: float, priority: int = 0) -> ShaderMaterial:
	var shader: Shader = Shader.new()
	shader.code = "shader_type spatial;\nrender_mode unshaded, cull_disabled, shadows_disabled, depth_draw_never;\nuniform vec4 tint = vec4(1.0);\nuniform float energy = 1.0;\nuniform float alpha = 1.0;\nvoid fragment() {\n\tALBEDO = tint.rgb * energy;\n\tALPHA = alpha;\n}\n"
	var mat: ShaderMaterial = ShaderMaterial.new()
	mat.shader = shader
	mat.render_priority = priority
	mat.set_shader_parameter("tint", color)
	mat.set_shader_parameter("energy", energy)
	mat.set_shader_parameter("alpha", alpha)
	return mat


func _fx_mesh(shape: Mesh, color: Color, energy: float, alpha: float, priority: int = 0) -> MeshInstance3D:
	var mi: MeshInstance3D = Fx.mesh(shape, _neon_material(color, energy, alpha, priority))
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	mi.visible = false
	add_child(mi)
	return mi


func _build_fx() -> void:
	# Repulsor: layered cyan outer sleeve + hot white-gold inner core from palm_r.
	_rp_outer = _fx_mesh(Fx.tube(0.15, 1.0), Color(0.14, 0.62, 1.0), 0.95, 0.55, 0)
	_rp_inner = _fx_mesh(Fx.tube(0.058, 1.0), Color(1.0, 0.88, 0.58), 1.9, 1.0, 2)
	_rp_muzzle = _fx_mesh(Fx.ball(0.11), Color(1.0, 0.93, 0.74), 1.9, 0.96, 3)
	_rp_muzzle_ring = _fx_mesh(Fx.ring(1.0, 0.08), Color(0.22, 0.74, 1.0), 1.1, 0.82, 2)
	_rp_target_core = _fx_mesh(Fx.ball(0.14), Color(1.0, 0.90, 0.64), 2.0, 0.96, 3)
	_rp_target_halo = _fx_mesh(Fx.ball(0.28), Color(0.14, 0.60, 1.0), 0.8, 0.24, 1)
	_rp_target_ring = _fx_mesh(Fx.ring(1.0, 0.08), Color(0.22, 0.74, 1.0), 1.1, 0.82, 2)

	# Unibeam: wide amber outer sleeve + bright white-gold inner core from chest_core.
	_ub_outer = _fx_mesh(Fx.tube(0.42, 1.0), Color(1.0, 0.56, 0.16), 1.0, 0.56, 0)
	_ub_inner = _fx_mesh(Fx.tube(0.20, 1.0), Color(1.0, 0.90, 0.66), 1.9, 1.0, 2)
	_ub_core = _fx_mesh(Fx.ball(0.24), Color(1.0, 0.92, 0.72), 2.0, 0.96, 3)
	_ub_core_halo = _fx_mesh(Fx.ball(0.42), Color(1.0, 0.58, 0.18), 0.85, 0.34, 1)
	_ub_aperture = _fx_mesh(Fx.ring(1.0, 0.07), Color(1.0, 0.74, 0.34), 1.1, 0.82, 2)
	_ub_target_core = _fx_mesh(Fx.ball(0.34), Color(1.0, 0.91, 0.68), 2.0, 0.95, 3)
	_ub_target_halo = _fx_mesh(Fx.ball(0.62), Color(1.0, 0.56, 0.16), 0.9, 0.32, 1)
	_ub_target_ring = _fx_mesh(Fx.ring(1.0, 0.085), Color(1.0, 0.74, 0.34), 1.1, 0.82, 2)

	_fx_light = OmniLight3D.new()
	_fx_light.light_energy = 0.0
	_fx_light.omni_range = 7.0
	_fx_light.shadow_enabled = false
	_fx_light.visible = false
	add_child(_fx_light)

	# Trailing speed rings for the Thruster Dash shot.
	var ring_alphas: Array[float] = [0.72, 0.58, 0.45, 0.33, 0.22]
	var ring_radii: Array[float] = [0.60, 0.57, 0.54, 0.51, 0.48]
	for i: int in ring_alphas.size():
		var ring: MeshInstance3D = _fx_mesh(Fx.ring(1.0, 0.06), Color(0.20, 0.68, 1.0), 1.15, ring_alphas[i], 1)
		ring.set_meta("ring_radius", ring_radii[i])
		_dash_rings.append(ring)


func _physics_process(delta: float) -> void:
	if _animator == null or not _animator.is_inside_tree():
		return
	_animator.update_pose(_state, _velocity, _yaw, _on_floor, 0.6, delta)
	_update_live_fx()


func _ring_transform(pos: Vector3, axis: Vector3, radius: float) -> Transform3D:
	var y: Vector3 = axis.normalized()
	var ref: Vector3 = Vector3.UP if absf(y.y) < 0.9 else Vector3.RIGHT
	var x: Vector3 = ref.cross(y).normalized()
	var z: Vector3 = x.cross(y)
	return Transform3D(Basis(x * radius, y * radius, z * radius), pos)


func _set_fx_visible(nodes: Array[MeshInstance3D], on: bool) -> void:
	for mi: MeshInstance3D in nodes:
		mi.visible = on


func _hide_all_fx() -> void:
	_fx_kind = ""
	_set_fx_visible([_rp_outer, _rp_inner, _rp_muzzle, _rp_muzzle_ring, _rp_target_core, _rp_target_halo, _rp_target_ring], false)
	_set_fx_visible([_ub_outer, _ub_inner, _ub_core, _ub_core_halo, _ub_aperture, _ub_target_core, _ub_target_halo, _ub_target_ring], false)
	_fx_light.visible = false
	_fx_light.light_energy = 0.0
	for ring: MeshInstance3D in _dash_rings:
		ring.visible = false


func _show_repulsor_fx() -> void:
	_hide_all_fx()
	_beam_dir = Vector3(0.0, -0.02, 1.0).normalized()
	_beam_reach = 2.85
	_fx_kind = "repulsor"
	_set_fx_visible([_rp_outer, _rp_inner, _rp_muzzle, _rp_muzzle_ring, _rp_target_core, _rp_target_halo, _rp_target_ring], true)
	_fx_light.visible = true
	_fx_light.light_color = Color(0.42, 0.76, 1.0)
	_fx_light.light_energy = 2.2
	_fx_light.omni_range = 5.5
	_update_live_fx()


func _show_unibeam_fx() -> void:
	_hide_all_fx()
	_beam_dir = Vector3(0.0, -0.015, 1.0).normalized()
	_beam_reach = 3.4
	_beam_width = 1.42
	_fx_kind = "unibeam"
	_set_fx_visible([_ub_outer, _ub_inner, _ub_core, _ub_core_halo, _ub_aperture, _ub_target_core, _ub_target_halo, _ub_target_ring], true)
	_fx_light.visible = true
	_fx_light.light_color = Color(1.0, 0.66, 0.30)
	_fx_light.light_energy = 3.0
	_fx_light.omni_range = 7.5
	_update_live_fx()


func _show_dash_rings(center: Vector3, dir: Vector3) -> void:
	_hide_all_fx()
	_fx_kind = ""
	var fwd: Vector3 = dir.normalized()
	for i: int in _dash_rings.size():
		var ring: MeshInstance3D = _dash_rings[i]
		var radius: float = float(ring.get_meta("ring_radius", 0.5))
		var back: float = 1.5 + float(i) * 0.62
		ring.global_transform = _ring_transform(center - fwd * back, fwd, radius)
		ring.visible = true


func _update_live_fx() -> void:
	if _fx_kind == "repulsor":
		var palm: Vector3 = _animator.get_socket("palm_r").global_position
		var dir: Vector3 = _beam_dir
		var end: Vector3 = palm + dir * _beam_reach
		Fx.stretch(_rp_outer, palm, end, 1.0)
		Fx.stretch(_rp_inner, palm, end, 1.0)
		_rp_muzzle.global_position = palm + dir * 0.08
		_rp_muzzle_ring.global_transform = _ring_transform(palm + dir * 0.20, dir, 0.27)
		_rp_target_core.global_position = end
		_rp_target_halo.global_position = end
		_rp_target_ring.global_transform = _ring_transform(end, dir, 0.46)
		_fx_light.global_position = palm + dir * 0.35
	elif _fx_kind == "unibeam":
		var dir2: Vector3 = _beam_dir
		var chest: Vector3 = _animator.get_socket("chest_core").global_position + dir2 * 0.16
		var end2: Vector3 = chest + dir2 * _beam_reach
		Fx.stretch(_ub_outer, chest, end2, _beam_width)
		Fx.stretch(_ub_inner, chest, end2, _beam_width * 0.95)
		_ub_core.global_position = chest + dir2 * 0.10
		_ub_core_halo.global_position = chest + dir2 * 0.02
		_ub_aperture.global_transform = _ring_transform(chest + dir2 * 0.28, dir2, 0.62)
		_ub_target_core.global_position = end2
		_ub_target_halo.global_position = end2
		_ub_target_ring.global_transform = _ring_transform(end2, dir2, 0.72)
		_fx_light.global_position = chest + dir2 * 0.75


func _set_camera(pos: Vector3, target: Vector3, fov: float) -> void:
	_camera.fov = fov
	_camera.global_position = pos
	_camera.look_at(target, Vector3.UP)


func _rest() -> void:
	_velocity = Vector3.ZERO
	_state = GameTypes.MovementState.GROUNDED
	_on_floor = true
	_yaw = 0.0
	_body.global_position = Vector3.ZERO
	_animator.rotation = Vector3.ZERO
	_animator.set_hit_phase(GameTypes.HitPhase.NONE)
	_animator.set_guard_shield(false)
	_animator.set_repulsor_muzzle(0, "off")
	_animator.set_dash_thrusters(false)
	_animator.play_upper("", 0.0)
	_animator.play_once("", 0.0)
	_hide_all_fx()


func _wait(seconds: float) -> void:
	await get_tree().create_timer(seconds).timeout


func _set_caption(index: int) -> void:
	_title.text = SHOT_TITLES[index]
	_note.text = SHOT_NOTES[index]


func _capture(index: int) -> void:
	await get_tree().process_frame
	await RenderingServer.frame_post_draw
	var shot: Image = get_viewport().get_texture().get_image()
	if shot == null:
		push_error("PETREL REEL: viewport image was null for shot %d" % (index + 1))
		return
	var path: String = _out.path_join(SHOT_FILES[index])
	var err: Error = shot.save_png(path)
	_shots.append(shot)
	print("REEL %s saved=%s size=%dx%d err=%d bytes=%d" % [SHOT_FILES[index], path, shot.get_width(), shot.get_height(), int(err), shot.get_data().size()])


func _save_sheet() -> void:
	if _shots.size() != 6:
		push_error("PETREL REEL: expected 6 shots for the sheet, got %d" % _shots.size())
		return
	var cell: Vector2i = Vector2i(640, 360)
	var sheet: Image = Image.create(cell.x * 3, cell.y * 2, false, _shots[0].get_format())
	for i: int in _shots.size():
		var tile: Image = _shots[i].duplicate() as Image
		var sw: int = tile.get_width()
		var sh: int = tile.get_height()
		var crop_w: int = sw
		var crop_h: int = sh
		if float(sw) / float(sh) > 16.0 / 9.0:
			crop_w = int(round(float(sh) * 16.0 / 9.0))
		elif float(sw) / float(sh) < 16.0 / 9.0:
			crop_h = int(round(float(sw) * 9.0 / 16.0))
		var ox: int = int((sw - crop_w) * 0.5)
		var oy: int = int((sh - crop_h) * 0.5)
		tile = tile.get_region(Rect2i(ox, oy, crop_w, crop_h))
		tile.resize(cell.x, cell.y, Image.INTERPOLATE_LANCZOS)
		var at: Vector2i = Vector2i((i % 3) * cell.x, 0 if i < 3 else cell.y)
		sheet.blit_rect(tile, Rect2i(Vector2i.ZERO, cell), at)
	var path: String = _out.path_join(SHEET_NAME)
	var err: Error = sheet.save_png(path)
	print("REEL sheet saved=%s size=%dx%d err=%d bytes=%d" % [path, sheet.get_width(), sheet.get_height(), int(err), sheet.get_data().size()])


func _log_preflight() -> void:
	var player: AnimationPlayer = _animator.get_animation_player()
	print("PETREL REEL out=%s sockets=%s jetpack=%s thrusters=%s" % [_out, str(_animator.has_all_sockets()), str(_animator.has_jetpack_attachment()), str(_animator.get_thruster_nodes())])
	for clip: String in ["flight_boost_hero", "hover_hero", "repulsor_aim_r", "repulsor_guard", "air_brake_flip", "keelbeam_brace"]:
		var present: bool = player != null and player.has_animation(clip)
		print("PETREL REEL clip %s=%s" % [clip, str(present)])


func _run() -> void:
	await _wait(0.4)
	_log_preflight()
	await _shot_flight_boost(0)
	await _shot_hover(1)
	await _shot_repulsor(2)
	await _shot_guard(3)
	await _shot_dash(4)
	await _shot_unibeam(5)
	_save_sheet()
	CreatureAnims.release()
	HeroMotion.release()
	get_tree().quit()


func _shot_flight_boost(index: int) -> void:
	_rest()
	_set_caption(index)
	_state = GameTypes.MovementState.FLIGHT_BOOST
	_on_floor = false
	_velocity = Vector3(0.0, 0.0, 52.0)
	_body.global_position = Vector3(0.0, HOVER_Y + 0.1, 0.0)
	_camera.fov = 36.0
	_camera.global_position = Vector3(-2.25, 3.28, -2.95)
	_camera.look_at(Vector3(0.05, HOVER_Y + 0.97, 0.2), Vector3.UP)
	await _wait(0.95)
	for nm: String in ["BackPortThruster_L", "BackPortThruster_R", "Thruster_boot_l", "Thruster_boot_r", "Thruster_palm_l", "Thruster_palm_r"]:
		var node: Node3D = _animator.find_child(nm, true, false) as Node3D
		if node != null:
			print("PETREL REEL thruster %s visible=%s" % [nm, str(node.is_visible_in_tree())])
	await _capture(index)


func _shot_hover(index: int) -> void:
	_rest()
	_set_caption(index)
	_state = GameTypes.MovementState.HOVER
	_on_floor = false
	_velocity = Vector3.ZERO
	_body.global_position = Vector3(0.0, HOVER_Y, 0.0)
	_camera.fov = 35.0
	_camera.global_position = Vector3(2.5, HOVER_Y + 1.46, 3.85)
	_camera.look_at(Vector3(0.0, HOVER_Y + 0.93, 0.0), Vector3.UP)
	await _wait(0.85)
	await _capture(index)


func _shot_repulsor(index: int) -> void:
	_rest()
	_set_caption(index)
	_state = GameTypes.MovementState.HOVER
	_on_floor = false
	_velocity = Vector3.ZERO
	_body.global_position = Vector3(0.0, HOVER_Y, 0.0)
	_camera.fov = 38.0
	_camera.global_position = Vector3(-4.1, HOVER_Y + 1.35, 4.5)
	_camera.look_at(Vector3(-0.05, HOVER_Y + 0.88, 1.25), Vector3.UP)
	await _wait(0.8)
	_animator.set_aim_target(Vector3(0.0, 0.0, 1.0), 8.0, 1)
	_animator.play_upper("repulsor_aim_r", 8.0)
	_animator.set_repulsor_muzzle(1, "fire")
	await _wait(0.2)
	_show_repulsor_fx()
	await _wait(0.35)
	var palm: Vector3 = _animator.get_socket("palm_r").global_position
	print("PETREL REEL repulsor palm_r=%s" % str(palm))
	await _capture(index)


func _shot_guard(index: int) -> void:
	_rest()
	_set_caption(index)
	_state = GameTypes.MovementState.GROUNDED
	_on_floor = true
	_velocity = Vector3.ZERO
	_yaw = -0.35
	_body.global_position = Vector3.ZERO
	_camera.fov = 34.0
	_camera.global_position = Vector3(2.5, 1.52, 3.62)
	_camera.look_at(Vector3(0.05, 1.08, 0.02), Vector3.UP)
	await _wait(0.8)
	_animator.play_upper("repulsor_guard", 6.0)
	_animator.set_guard_shield(true)
	await _wait(0.45)
	var palm_l: Vector3 = _animator.get_socket("palm_l").global_position
	var palm_r: Vector3 = _animator.get_socket("palm_r").global_position
	var shield: Node3D = _animator.find_child("RepulsorGuardShield", true, false) as Node3D
	var normal_str: String = "none"
	if shield != null:
		normal_str = str(shield.global_transform.basis.z.normalized())
	print("PETREL REEL guard palm_l=%s palm_r=%s shield_normal=%s upper_clip=%s upper_blend=%.2f" % [str(palm_l), str(palm_r), normal_str, _animator.get_upper_clip(), _animator.get_upper_blend()])
	await _capture(index)


func _shot_dash(index: int) -> void:
	_rest()
	_set_caption(index)
	_state = GameTypes.MovementState.HOVER
	_on_floor = false
	_velocity = Vector3(0.0, 0.0, 46.0)
	_body.global_position = Vector3(0.0, HOVER_Y + 0.2, 0.0)
	_camera.fov = 39.0
	_camera.global_position = Vector3(-4.2, 2.87, 2.25)
	_camera.look_at(Vector3(0.32, 2.50, -0.75), Vector3.UP)
	await _wait(0.9)
	_animator.set_dash_thrusters(true)
	_animator.play_once("air_brake_flip", 5.0)
	await _wait(0.07)
	_show_dash_rings(Vector3(0.0, HOVER_Y + 0.72, -0.1), Vector3(0.0, 0.0, 1.0))
	print("PETREL REEL dash base_clip=%s override_upper=%s" % [_animator.get_base_clip(), _animator.get_upper_clip()])
	await _capture(index)


func _shot_unibeam(index: int) -> void:
	_rest()
	_set_caption(index)
	_state = GameTypes.MovementState.HOVER
	_on_floor = false
	_velocity = Vector3.ZERO
	_body.global_position = Vector3(0.0, HOVER_Y, 0.0)
	_camera.fov = 41.0
	_camera.global_position = Vector3(-4.35, HOVER_Y + 1.5, 4.75)
	_camera.look_at(Vector3(0.0, HOVER_Y + 0.95, 1.62), Vector3.UP)
	await _wait(0.8)
	_animator.set_aim_target(Vector3(0.0, 0.0, 1.0), 8.0, 0)
	_animator.play_upper("keelbeam_brace", 8.0)
	_show_unibeam_fx()
	await _wait(0.24)
	var chest: Vector3 = _animator.get_socket("chest_core").global_position
	print("PETREL REEL unibeam chest_core=%s upper_clip=%s" % [str(chest), _animator.get_upper_clip()])
	await _capture(index)
