shader_type spatial;
// Painted flight armour: matte panels over brushed metal, chipped edges, soot, blood and lantern glow.
// Vertex colours say what a panel is (navy = paint, bone = accent, tangerine = lantern); uniforms say how it looks.

#include "surface_detail.gdshaderinc"

uniform vec3 paint_primary : source_color = vec3(0.1, 0.24, 0.4);
uniform vec3 paint_accent : source_color = vec3(0.8, 0.76, 0.64);
uniform vec3 emissive_core : source_color = vec3(1.0, 0.5, 0.14);
uniform float damage_wear : hint_range(0.0, 1.0) = 0.0;
uniform float blood_splatter : hint_range(0.0, 1.0) = 0.0;
uniform float roughness_base : hint_range(0.68, 0.85) = 0.72;
uniform float glow_boost = 1.0;
uniform float grit_amount : hint_range(0.0, 1.0) = 0.0;
uniform bool recolor = true;
uniform bool use_rest = false;
// A lost helmet takes the modelled head with it; HeroPlates shows a bare one instead.
uniform float hide_above = 0.0;

varying vec3 rest;

void vertex() {
	rest = use_rest ? CUSTOM0.xyz : VERTEX;
}

void fragment() {
	if (hide_above > 0.0 && rest.y > hide_above) {
		discard;
	}
	vec3 c = COLOR.rgb;
	float red = max(c.r, 0.001);
	float ratio = c.b / red;
	float emit = smoothstep(0.45, 0.6, c.r) * (1.0 - smoothstep(0.4, 0.62, ratio));
	float mint = smoothstep(0.55, 0.75, c.g) * (1.0 - smoothstep(0.2, 0.35, c.r));
	float primary = smoothstep(2.0, 2.8, ratio) * smoothstep(0.01, 0.03, c.b) * (1.0 - mint);
	// Vertex alpha below one marks skin, hair, cloth and leather: no bare metal.
	float organic = 1.0 - COLOR.a;
	float accent = smoothstep(0.12, 0.22, c.r) * smoothstep(0.5, 0.58, ratio) * (1.0 - smoothstep(0.96, 1.04, ratio)) * (1.0 - emit);

	vec3 base = c;
	if (recolor) {
		base = mix(base, paint_primary * clamp(c.b / 0.156, 0.45, 1.6), primary);
		base = mix(base, paint_accent * clamp(c.r / 0.686, 0.4, 1.25), accent);
	}
	float paint = clamp(primary + accent, 0.0, 1.0);

	float fine = detail_fade(rest, 90.0);
	float grime = fbm3(rest * 14.0);
	float brushed = value_noise(rest * vec3(38.0, 420.0, 38.0)) * detail_fade(rest, 420.0);
	float orange_peel = value_noise(rest * 260.0) * detail_fade(rest, 260.0);
	float scratch = smoothstep(0.8, 0.86, value_noise(rest * vec3(190.0, 24.0, 90.0) + grime * 4.0)) * fine;
	float chip = smoothstep(0.7 - damage_wear * 0.28, 0.74 - damage_wear * 0.28, fbm3(rest * 30.0)) * (0.25 + 0.75 * damage_wear);
	float bare = clamp(max(chip, scratch * (0.35 + damage_wear + 0.28 * grit_amount)), 0.0, 1.0) * paint * step(organic, 0.1);

	vec3 metal = vec3(0.36, 0.38, 0.41) * (0.8 + 0.4 * brushed);
	base = mix(base * (0.86 + 0.22 * grime), metal, bare);
	if (grit_amount > 0.001) {
		float luma = dot(base, vec3(0.299, 0.587, 0.114));
		base = mix(base, vec3(luma) * vec3(0.84, 0.85, 0.88), 0.34 * grit_amount);
		base *= mix(1.0, 0.88 + 0.12 * grime, grit_amount);
	}
	base = mix(base, vec3(0.03, 0.028, 0.026), smoothstep(0.45, 0.8, grime) * (damage_wear * 0.75 + grit_amount * 0.16));
	float blood = smoothstep(1.0 - blood_splatter * 0.62, 1.04 - blood_splatter * 0.62, fbm3(rest * 9.0 + 5.0) + 0.12 * orange_peel) * step(0.01, blood_splatter);
	base = mix(base, vec3(0.16, 0.006, 0.004), blood);

	float solid = 1.0 - max(emit, mint);
	ALBEDO = base * mix(0.25, 1.0, solid);
	METALLIC = mix(0.55, 0.15, paint * (1.0 - bare)) * solid * (1.0 - blood) * step(organic, 0.1);
	float rough_raw = mix(roughness_base * 0.62 + brushed * 0.18, roughness_base * 0.52, paint) + (grime - 0.5) * 0.22 + damage_wear * 0.2 - blood * 0.2;
	ROUGHNESS = clamp(mix(rough_raw, roughness_base + 0.04, 0.55 * grit_amount), 0.68, 0.85);
	SPECULAR = mix(0.25, 0.20, grit_amount);
	NORMAL = bump_normal(NORMAL, VERTEX, orange_peel * 0.0006 + bare * -0.0012 + brushed * 0.0004, 1.0);

	float pulse = 0.93 + 0.07 * sin(TIME * 3.0 + rest.y * 9.0);
	vec3 lantern = (recolor ? emissive_core : c) * (1.0 + 1.4 * smoothstep(0.45, 0.8, c.g));
	float grit_emit = mix(1.0, 0.62, grit_amount);
	EMISSION = (lantern * emit * 3.2 + c * mint * 2.4) * glow_boost * grit_emit * pulse;
	// A thin cool rim keeps the silhouette readable against dark sky and dark ground.
	float rim = pow(1.0 - clamp(dot(NORMAL, VIEW), 0.0, 1.0), 4.0);
	EMISSION += vec3(0.3, 0.42, 0.6) * rim * mix(0.14, 0.10, grit_amount) * solid;
}
