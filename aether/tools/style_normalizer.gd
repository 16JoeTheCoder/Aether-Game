@tool
extends EditorScenePostImport

## Quaternius-Midpoint Smooth Matte PBR Normalizer (Godot 4.8, POST_ZIP_DELTA v2.1)
## Attach via .import (import_script/path="res://tools/style_normalizer.gd") or batch import settings
## for all curated third-party scenes under res://assets/packs/. NEVER attach it to the custom
## vertex-color GLBs (iron_man_lod0.glb, jarvis_companion_lod0.glb): they carry no textures to normalize.
##
## 3-tier band (kept in sync with game_config.json -> style_normalizer):
##   BELOW_QUATERNIUS    -> lift up   (roughness 0.72–0.82, soft Fresnel rim 0.22 / rim_tint 0.35)
##   MIDPOINT_QUATERNIUS -> baseline  (roughness 0.68–0.80, canonical Quaternius 2024–2026 matte look)
##   ABOVE_QUATERNIUS    -> clamp down (roughness 0.68–0.85, normal_scale <= 0.35, specular <= 0.20)

const TIER_BELOW: String = "BELOW_QUATERNIUS"
const TIER_MID: String = "MIDPOINT_QUATERNIUS"
const TIER_ABOVE: String = "ABOVE_QUATERNIUS"


func _post_import(scene: Node) -> Object:
	var src_path: String = get_source_file().to_lower()
	var tier: String = _infer_tier(src_path)
	_normalize_recursive(scene, tier)
	scene.set_meta("style_tier", tier)
	return scene


func _infer_tier(path_lower: String) -> String:
	if path_lower.contains("kaykit") or path_lower.contains("kenney"):
		return TIER_BELOW
	if path_lower.contains("bestiary") or path_lower.contains("highpoly") or path_lower.contains("synty") \
			or path_lower.ends_with("packs/mobs/imp.glb") or path_lower.ends_with("packs/mobs/puglin.glb"):
		return TIER_ABOVE
	return TIER_MID


func _normalize_recursive(node: Node, tier: String) -> void:
	if node is MeshInstance3D:
		var mi: MeshInstance3D = node as MeshInstance3D
		if mi.mesh != null:
			for surf_idx: int in range(mi.mesh.get_surface_count()):
				var mat: Material = mi.get_active_material(surf_idx)
				if mat is StandardMaterial3D:
					var std: StandardMaterial3D = (mat as StandardMaterial3D).duplicate() as StandardMaterial3D
					_apply_tier_rules(std, tier)
					mi.mesh.surface_set_material(surf_idx, std)
	for child: Node in node.get_children():
		_normalize_recursive(child, tier)


func _apply_tier_rules(mat: StandardMaterial3D, tier: String) -> void:
	mat.metallic = minf(mat.metallic, 0.15)
	mat.metallic_specular = minf(mat.metallic_specular, 0.25)
	match tier:
		TIER_BELOW:
			mat.roughness = clampf(mat.roughness, 0.72, 0.82)
			mat.rim_enabled = true
			mat.rim = 0.22
			mat.rim_tint = 0.35
		TIER_MID:
			mat.roughness = clampf(mat.roughness, 0.68, 0.80)
		TIER_ABOVE:
			mat.roughness = clampf(mat.roughness, 0.68, 0.85)
			mat.metallic_specular = minf(mat.metallic_specular, 0.20)
			if mat.normal_enabled:
				mat.normal_scale = minf(mat.normal_scale, 0.35)
		_:
			mat.roughness = clampf(mat.roughness, 0.68, 0.80)
