shader_type spatial;
// Additive overlay for creatures: biome-coloured rim light, hit flash and elite charge veins.
render_mode blend_add, unshaded, shadows_disabled, depth_draw_never;

#include "surface_detail.gdshaderinc"

uniform vec3 rim_color : source_color = vec3(1.0, 0.8, 0.4);
uniform float rim_power = 3.2;
uniform float rim_strength = 0.5;
uniform float hit_flash = 0.0;
uniform float charge = 0.0;

void fragment() {
	float rim = pow(1.0 - clamp(dot(NORMAL, VIEW), 0.0, 1.0), rim_power);
	vec3 light = rim_color * rim * rim_strength;
	if (charge > 0.0) {
		vec3 world = (INV_VIEW_MATRIX * vec4(VERTEX, 1.0)).xyz;
		float vein = abs(value_noise(world * 3.1 + vec3(0.0, TIME * 1.3, 0.0)) - 0.5);
		light += rim_color * (1.0 - smoothstep(0.0, 0.05, vein)) * charge;
	}
	ALBEDO = light + vec3(1.0, 0.85, 0.7) * hit_flash * 0.7;
}
