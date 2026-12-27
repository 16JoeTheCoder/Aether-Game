shader_type spatial;
// The Ashen Colossus: cooled basalt over moving magma. `heat` rises as the fight goes on.

#include "surface_detail.gdshaderinc"

uniform float heat = 1.0;
uniform float hit_flash = 0.0;
uniform float cooled : hint_range(0.0, 1.0) = 0.0;
uniform float detail_scale = 1.0;
uniform bool use_rest = false;

varying vec3 rest;

void vertex() {
	rest = (use_rest ? CUSTOM0.xyz : VERTEX) * detail_scale;
}

void fragment() {
	vec3 c = COLOR.rgb;
	float red = max(c.r, 0.001);
	float molten = smoothstep(0.35, 0.5, c.r) * (1.0 - smoothstep(0.5, 0.66, c.b / red));
	float hot = molten * smoothstep(0.35, 0.65, c.g);

	float grit = value_noise(rest * 170.0) * detail_fade(rest, 170.0);
	float coarse = fbm3(rest * 26.0);
	float pits = smoothstep(0.62, 0.7, value_noise(rest * 62.0)) * detail_fade(rest, 62.0);

	// Thin crust drifts over the magma, so big glowing patches break up into cracks.
	vec3 flow = rest * 24.0 + vec3(0.0, TIME * 0.12, TIME * 0.05);
	float a = abs(value_noise(flow) - 0.5) * 2.0;
	float b = abs(value_noise(flow * 2.3 + 9.0) - 0.5) * 2.0;
	float crack = 1.0 - smoothstep(0.05, 0.42, min(a, b * 1.25));
	float glow = molten * mix(crack, 1.0, hot * 0.85) * (1.0 - cooled);

	vec3 stone = c * (0.62 + 0.75 * coarse) * (0.85 + 0.3 * grit) * (1.0 - 0.45 * pits);
	vec3 crust = vec3(0.035, 0.026, 0.024) * (0.6 + coarse);
	vec3 base = mix(stone, crust, molten);
	// Ash settles on whatever faces the sky.
	vec3 world_normal = (INV_VIEW_MATRIX * vec4(NORMAL, 0.0)).xyz;
	float ash = smoothstep(0.45, 0.85, world_normal.y + (coarse - 0.5) * 0.9) * (1.0 - molten);
	base = mix(base, vec3(0.3, 0.28, 0.26) * (0.8 + 0.4 * grit), ash * 0.6);

	ALBEDO = base;
	METALLIC = 0.0;
	ROUGHNESS = clamp(0.9 - 0.25 * coarse + 0.1 * ash, 0.4, 1.0);
	SPECULAR = 0.35;
	AO = 1.0 - 0.45 * pits;
	NORMAL = bump_normal(NORMAL, VERTEX, (coarse * 0.012 + grit * 0.0022 - pits * 0.004) / detail_scale * length(MODEL_MATRIX[1].xyz), 1.0);

	float beat = 0.82 + 0.18 * sin(TIME * 1.7 + rest.y * 5.0);
	vec3 lava = mix(vec3(1.0, 0.13, 0.015), vec3(1.0, 0.52, 0.12), clamp(crack * 0.6 + hot, 0.0, 1.0));
	EMISSION = lava * glow * (2.2 + 3.2 * hot) * heat * beat + vec3(1.0, 0.75, 0.5) * hit_flash * 0.35;
}
