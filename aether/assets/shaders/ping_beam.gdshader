shader_type spatial;
render_mode blend_mix, unshaded, cull_disabled, shadows_disabled, depth_draw_never, fog_disabled;
// A player's ping: a pillar of light, bright at its core, that fades into the sky.

uniform vec3 tint : source_color = vec3(1.0);
uniform float strength = 1.0;

void fragment() {
	float core = pow(abs(dot(normalize(NORMAL), normalize(VIEW))), 2.2);
	float rise = 1.0 - UV.y * 2.0;
	float flow = 0.82 + 0.18 * sin(UV.y * 90.0 + TIME * 5.0);
	ALBEDO = mix(tint * 1.5, vec3(1.6), smoothstep(0.75, 1.0, core) * 0.6);
	ALPHA = clamp(core * flow * strength * mix(1.0, 0.25, clamp(rise, 0.0, 1.0)), 0.0, 1.0);
}
