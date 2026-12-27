shader_type spatial;
render_mode cull_disabled;
// A square carpet of blades that follows the camera. Each blade snaps to the terrain height map, so the whole
// island has turf for the price of one MultiMesh. Steep ground is already thinned out in the turf map.
// Instances are never rotated or scaled, so subtracting the seat undoes the model matrix.

uniform sampler2D height_map : filter_linear, repeat_disable;
uniform sampler2D turf_map : source_color, filter_linear, repeat_disable;
uniform vec3 center;
uniform float patch_size = 90.0;
uniform float half_extent = 800.0;
uniform float map_size = 257.0;
uniform float gust = 1.0;

varying vec3 tint;
varying float height_ratio;

float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

vec2 to_uv(vec2 p) { return ((p + half_extent) / (2.0 * half_extent) * (map_size - 1.0) + 0.5) / map_size; }

void vertex() {
	vec2 seat = MODEL_MATRIX[3].xz;
	vec2 at = mod(seat - center.xz + patch_size * 0.5, patch_size) - patch_size * 0.5 + center.xz;
	float r1 = hash(seat);
	float r2 = hash(seat + 7.3);
	vec2 uv = to_uv(at);
	float h = textureLod(height_map, uv, 0.0).r;
	vec4 turf = textureLod(turf_map, uv, 0.0);
	float keep = step(r2, turf.a) * step(0.6, h + r1 * 0.5);
	float edge = 1.0 - smoothstep(patch_size * 0.34, patch_size * 0.5, distance(at, center.xz));
	float size = keep * edge * mix(0.55, 1.35, r1);

	height_ratio = UV.y;
	float yaw = r2 * 6.2831;
	vec3 v = VERTEX;
	v.xz = mat2(vec2(cos(yaw), sin(yaw)), vec2(-sin(yaw), cos(yaw))) * v.xz;
	float bend = height_ratio * height_ratio;
	float wind = sin(TIME * 1.7 + at.x * 0.13 + at.y * 0.09) + 0.5 * sin(TIME * 4.1 + at.x * 0.7 + r1 * 6.0);
	v.xz += vec2(0.16, 0.1) * wind * bend * gust + (vec2(r1, r2) - 0.5) * 0.5 * bend;
	v *= size;
	VERTEX = vec3(at.x + v.x, h - 0.05 + v.y, at.y + v.z) - MODEL_MATRIX[3].xyz;
	NORMAL = normalize(vec3((r1 - 0.5) * 0.5, 1.0, (r2 - 0.5) * 0.5));
	tint = turf.rgb * mix(0.75, 1.35, r1);
}

void fragment() {
	NORMAL = normalize((VIEW_MATRIX * vec4(0.0, 1.0, 0.0, 0.0)).xyz * 0.75 + NORMAL * 0.25);
	ALBEDO = tint * mix(0.45, 1.5, height_ratio);
	BACKLIGHT = tint * 0.5 * height_ratio;
	ROUGHNESS = 0.85;
	SPECULAR = 0.15;
	AO = mix(0.4, 1.0, height_ratio);
}
