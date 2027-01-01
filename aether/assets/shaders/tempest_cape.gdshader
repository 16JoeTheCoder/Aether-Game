shader_type spatial;
render_mode diffuse_burley, cull_disabled;
// Tempest's war cloak: heavy dark-crimson wool. Woven micro detail, grime creeping up from a tattered,
// frayed hem (alpha scissor), dark leather lining on the inside, faint grazing sheen and storm-charged
// light along the hem and creases.

#include "surface_detail.gdshaderinc"

uniform float roughness_cape : hint_range(0.68, 0.85) = 0.82;
uniform float specular_cape : hint_range(0.0, 0.25) = 0.18;
uniform float storm : hint_range(0.0, 1.0) = 0.0;
uniform float grit_amount : hint_range(0.0, 1.0) = 0.0;
uniform float hem_cut : hint_range(0.0, 0.2) = 0.058;

void fragment() {
	vec2 uv = UV;
	// Cloth coordinates in metres-ish: u across the cloak, v from shoulder (0) to hem (1).
	vec3 p = vec3(uv.x * 1.55, uv.y * 1.12, 2.0);
	float fade_hi = detail_fade(p, 260.0);
	float fade_mid = detail_fade(p, 70.0);

	// Weathered wool: large faded patches and slubs.
	float blotch = fbm3(p * 4.6 + vec3(1.7, 0.3, 0.0));
	float slub = fbm3(p * vec3(26.0, 44.0, 1.0)) * fade_mid;
	float weave_a = value_noise(vec3(p.x * 330.0, p.y * 410.0, 0.0));
	float weave_b = value_noise(vec3(p.x * 310.0 + 13.0, p.y * 180.0, 3.0));
	float twill = 0.5 + 0.5 * sin((p.x * 300.0 + p.y * 360.0) * 1.1);
	float weave = mix(weave_a, weave_b, 0.5) * 0.7 + twill * 0.3;
	float woven = (weave - 0.5) * fade_hi;

	// Dark crimson wool, never toy red.
	vec3 wool = vec3(0.115, 0.017, 0.021);
	wool *= 0.78 + 0.36 * blotch;
	wool *= 1.0 + 0.22 * slub + 0.30 * woven;
	// A whisper of faded rose on the worn high points of the weave.
	wool += vec3(0.024, 0.007, 0.008) * smoothstep(0.55, 0.85, blotch) * (0.4 + 0.6 * fade_mid);

	// Grime: rain, mud and soot gather towards the hem and in the folds.
	float hem = smoothstep(0.08, 1.0, uv.y);
	float grime_noise = fbm3(p * vec3(6.5, 3.5, 1.0) + 3.0);
	float grime_hem = hem * (0.38 + 0.62 * grime_noise);
	float grime_spots = smoothstep(0.58, 0.82, fbm3(p * 2.9 + 5.2)) * 0.45;
	float grime = clamp(grime_hem * 0.85 + grime_spots, 0.0, 1.0);
	vec3 mud = vec3(0.042, 0.030, 0.023);
	vec3 col = mix(wool, mud, grime * 0.78);
	// Sooty streaks running down the length.
	float streak = smoothstep(0.62, 0.9, value_noise(vec3(p.x * 46.0, p.y * 2.2, 9.0)));
	col = mix(col, vec3(0.018, 0.015, 0.014), streak * 0.35 * (0.3 + 0.7 * hem));

	// Inside of the cloak: dark oiled leather lining.
	float inside = FRONT_FACING ? 0.0 : 1.0;
	vec3 lining = mix(vec3(0.070, 0.050, 0.040), vec3(0.042, 0.030, 0.025), blotch);
	lining *= 1.0 + 0.22 * slub;
	col = mix(col, lining, inside);

	// Frayed, torn hem cut through alpha scissor.
	float ragged = fbm3(vec3(uv.x * 34.0, 2.2, 7.0)) * hem_cut + fbm3(vec3(uv.x * 9.0, 4.4, 1.0)) * hem_cut * 0.85;
	float tears = smoothstep(0.68, 0.86, fbm3(vec3(uv.x * 14.0, uv.y * 5.5, 2.5))) * smoothstep(0.70, 0.97, uv.y);
	float cut = 1.0 - ragged - tears * 0.045;
	// Small frayed nicks on the lower side edges.
	float side = min(uv.x, 1.0 - uv.x);
	float side_nick = smoothstep(0.035, 0.0, side) * smoothstep(0.55, 1.0, uv.y) * (0.4 + 0.6 * fbm3(vec3(1.0, uv.y * 20.0, uv.x * 40.0)));
	float alpha = step(uv.y, cut) * step(side_nick, 0.55);
	ALPHA = alpha;
	ALPHA_SCISSOR_THRESHOLD = 0.5;

	// Grit palette option: desaturate and dull slightly.
	if (grit_amount > 0.001) {
		float luma = dot(col, vec3(0.299, 0.587, 0.114));
		col = mix(col, vec3(luma) * vec3(0.86, 0.84, 0.86), 0.30 * grit_amount);
		col *= mix(1.0, 0.90, grit_amount);
	}

	ALBEDO = col;
	METALLIC = 0.0;
	SPECULAR = specular_cape;
	float rough = roughness_cape + (blotch - 0.5) * 0.06 + grime * 0.04;
	rough = mix(rough, 0.85, inside * 0.6);
	ROUGHNESS = clamp(rough, 0.68, 0.85);

	// Woven cloth relief.
	float height = woven * 0.00075 + slub * 0.0011;
	NORMAL = bump_normal(NORMAL, VERTEX, height, 1.0);

	// Subtle grazing sheen from the nap of the wool.
	vec3 n_view = normalize(NORMAL);
	vec3 v_view = normalize(VIEW);
	float fres = pow(clamp(1.0 - abs(dot(n_view, v_view)), 0.0, 1.0), 4.0);
	float sheen = fres * (0.55 + 0.45 * blotch) * (1.0 - 0.75 * inside);
	EMISSION = vec3(0.34, 0.24, 0.24) * sheen * 0.075;

	// Storm charge: faint electric light along the hem and through creases.
	if (storm > 0.001) {
		float flicker = 0.62 + 0.38 * sin(TIME * 8.3 + uv.x * 17.0 + sin(TIME * 3.7) * 3.0);
		float veins = smoothstep(0.60, 0.82, fbm3(vec3(uv.x * 10.0 + 1.0, uv.y * 3.6 + TIME * 0.22, 5.0)));
		veins *= smoothstep(0.30, 0.95, uv.y);
		float hem_band = smoothstep(0.80, 0.985, uv.y) * (0.30 + 0.70 * fbm3(vec3(uv.x * 24.0, 1.0, TIME * 1.3)));
		float crease = smoothstep(0.45, 0.85, 1.0 - abs(dot(n_view, v_view)));
		float glow = hem_band * 0.46 + veins * 0.30 + crease * veins * 0.34;
		vec3 spark = vec3(0.30, 0.58, 1.0) * (0.65 + 0.35 * flicker);
		EMISSION += spark * glow * storm * mix(1.0, 0.34, inside);
	}
	if (!FRONT_FACING) {
		NORMAL = -NORMAL;
	}
}
