shader_type spatial;
// A soft disc behind a titan, always turned to the camera, so its outline reads against any sky.
render_mode blend_add, unshaded, shadows_disabled, depth_draw_never, cull_disabled, fog_disabled;

uniform vec3 halo_color : source_color = vec3(0.6, 0.85, 1.0);
uniform float strength = 0.6;

void fragment() {
	vec2 p = (UV - 0.5) * 2.0;
	float d = length(p);
	ALBEDO = halo_color * strength * pow(1.0 - smoothstep(0.0, 1.0, d), 1.6);
}
