shader_type spatial;
render_mode cull_disabled, diffuse_burley;

// Raw silk, woven on the bias, with a few thicker warp threads that carry the load to wrist and ankle.
uniform vec3 silk : source_color = vec3(0.74, 0.69, 0.58);
uniform vec3 thread : source_color = vec3(0.86, 0.47, 0.16);
uniform float glow = 0.35;

void fragment() {
	float weft = abs(fract((UV.x + UV.y * 0.35) * 26.0) - 0.5) * 2.0;
	float warp = abs(fract((UV.x - UV.y * 0.35) * 26.0) - 0.5) * 2.0;
	float weave = mix(0.86, 1.06, weft * 0.5 + warp * 0.5);
	float near = clamp(1.0 - length(VERTEX) / 30.0, 0.0, 1.0);
	float rib = 1.0 - smoothstep(0.025, 0.06, abs(fract(UV.x * 3.0 + 0.5) - 0.5));
	float hem = max(smoothstep(0.955, 0.985, UV.x), smoothstep(0.96, 0.985, UV.y));
	float mark = max(rib, hem);
	ALBEDO = mix(silk * mix(1.0, weave, near), thread, mark * 0.8);
	ROUGHNESS = 0.78;
	SPECULAR = 0.2;
	// Sun through the cloth.
	BACKLIGHT = silk * 0.45;
	EMISSION = thread * mark * glow;
	NORMAL = FRONT_FACING ? NORMAL : -NORMAL;
}
