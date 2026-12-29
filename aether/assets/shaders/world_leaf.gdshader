shader_type spatial;
render_mode diffuse_lambert_wrap, cull_disabled, depth_prepass_alpha;
// Leaves, flowers and grass tufts of every pack: they sway, and light comes through them.
#include "house_style.gdshaderinc"

uniform vec4 tint : source_color = vec4(1.0);
uniform sampler2D paint : source_color, hint_default_white, filter_linear_mipmap_anisotropic, repeat_enable;
uniform float cut = 0.4;
uniform bool vertex_paint = false;
// 0 for bark, 1 for leaves.
uniform float sway = 1.0;

varying float lift;

void vertex() {
	if (!vertex_paint) {
		COLOR = vec4(1.0);
	}
	vec3 at = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	vec3 root = MODEL_MATRIX[3].xyz;
	float high = max(0.0, at.y - root.y);
	float gust = sin(TIME * 0.7 + root.x * 0.05 + root.z * 0.04) * 0.6 + 0.6;
	float bend = min(high * 0.012, 0.16) * gust;
	vec3 push = vec3(sin(TIME * 1.1 + root.x), 0.0, cos(TIME * 0.9 + root.z)) * bend;
	push += vec3(sin(TIME * 3.1 + at.x * 2.0 + at.y), sin(TIME * 2.7 + at.z * 2.0), cos(TIME * 2.9 + at.z * 2.0)) * 0.018 * sway * min(high, 1.0);
	VERTEX += (inverse(mat3(MODEL_MATRIX)) * push);
	// Normals lean outward and up, so a crown shades like one soft body.
	NORMAL = normalize(mix(NORMAL, normalize(vec3(VERTEX.x, abs(VERTEX.y) * 0.35 + 0.8, VERTEX.z)), 0.65 * sway));
	lift = high;
}

void fragment() {
	vec4 t = texture(paint, UV);
	vec3 c = house_palette(tint.rgb * t.rgb * COLOR.rgb);
	ALBEDO = c;
	ALPHA = t.a * tint.a;
	ALPHA_SCISSOR_THRESHOLD = cut;
	ROUGHNESS = HOUSE_ROUGHNESS + 0.07;
	SPECULAR = 0.12;
	BACKLIGHT = c * 0.55 * sway;
	RIM = HOUSE_RIM * 0.6;
	RIM_TINT = 0.7;
	if (!FRONT_FACING) {
		NORMAL = -NORMAL;
	}
}
