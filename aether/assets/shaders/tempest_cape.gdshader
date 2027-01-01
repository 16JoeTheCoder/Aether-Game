shader_type spatial;
render_mode diffuse_burley, cull_disabled;
// Tempest's war cloak: heavy dark-crimson wool. The 9x12 cloth sheet lives slot 0 (RGBAF point grid in
// `sim_tex`, bicubic Catmull-Rom interpolation and analytic normals done here in the vertex shader);
// `mode = 1` is the fur/leather mantle roll driven by the 15-point `roll_tex` spline.

#include "surface_detail.gdshaderinc"

uniform float mode = 0.0;
uniform sampler2D sim_tex : filter_nearest, repeat_disable;
uniform sampler2D roll_tex : filter_nearest, repeat_disable;
uniform vec2 sim_size = vec2(9.0, 12.0);
uniform vec3 roll_up = vec3(0.0, 1.0, 0.0);
uniform vec3 roll_alt = vec3(0.0, 0.0, 1.0);

uniform float roughness_cape : hint_range(0.68, 0.85) = 0.82;
uniform float specular_cape : hint_range(0.0, 0.25) = 0.18;
uniform float storm : hint_range(0.0, 1.0) = 0.0;
uniform float grit_amount : hint_range(0.0, 1.0) = 0.0;
uniform float hem_cut : hint_range(0.0, 0.2) = 0.058;

vec4 cr_w(float t) {
	float t2 = t * t;
	float t3 = t2 * t;
	return vec4(-0.5 * t + t2 - 0.5 * t3, 1.0 - 2.5 * t2 + 1.5 * t3, 0.5 * t + 2.0 * t2 - 1.5 * t3, -0.5 * t2 + 0.5 * t3);
}

vec4 cr_d(float t) {
	float t2 = t * t;
	return vec4(-0.5 + 2.0 * t - 1.5 * t2, -5.0 * t + 4.5 * t2, 0.5 + 4.0 * t - 4.5 * t2, -t + 1.5 * t2);
}

vec3 sim_p(ivec2 p) {
	ivec2 hi = ivec2(int(sim_size.x) - 1, int(sim_size.y) - 1);
	p = clamp(p, ivec2(0), hi);
	return textureLod(sim_tex, (vec2(p) + 0.5) / sim_size, 0.0).xyz;
}

vec3 roll_p(int i) {
	i = clamp(i, 0, 14);
	return textureLod(roll_tex, vec2((float(i) + 0.5) / 16.0, 0.5), 0.0).xyz;
}

void vertex() {
	if (mode > 0.5) {
		// Fur mantle roll: Catmull-Rom over the 15 control points, tube around the path.
		float gs = UV.x * 14.0;
		float cellf = min(floor(gs), 13.0);
		int cell = int(cellf);
		float t = gs - cellf;
		vec4 w = cr_w(t);
		vec4 d = cr_d(t);
		vec3 c0 = roll_p(cell - 1);
		vec3 c1 = roll_p(cell);
		vec3 c2 = roll_p(cell + 1);
		vec3 c3 = roll_p(cell + 2);
		vec3 cen = c0 * w.x + c1 * w.y + c2 * w.z + c3 * w.w;
		vec3 tng = c0 * d.x + c1 * d.y + c2 * d.z + c3 * d.w;
		if (dot(tng, tng) < 1.0e-8) {
			tng = vec3(1.0, 0.0, 0.0);
		}
		tng = normalize(tng);
		float s = clamp(UV.x, 0.0, 1.0);
		float ang = UV.y * 6.2831853;
		float ss = max(sin(s * 3.14159265), 0.0);
		float rad = 0.022 + 0.016 * pow(ss, 0.6) + 0.003 * sin(s * 18.8496 + 1.0) * sin(s * 18.8496 + 1.0);
		float md = 1.0 + 0.10 * sin(ang * 3.0 + gs * 1.31) * sin(ang * 5.0 - gs * 0.77 + 1.0) + 0.05 * sin(ang * 2.0 + 2.0);
		vec3 e1 = roll_up - tng * dot(tng, roll_up);
		if (dot(e1, e1) < 1.0e-6) {
			e1 = roll_alt - tng * dot(tng, roll_alt);
		}
		e1 = normalize(e1);
		vec3 e2 = cross(tng, e1);
		vec3 rdir = e1 * cos(ang) + e2 * sin(ang);
		VERTEX = cen + rdir * rad * md;
		NORMAL = rdir;
	} else {
		// Cloth sheet: bicubic Catmull-Rom over the 9x12 sim grid, analytic normals from du x dv.
		vec2 hi = sim_size - vec2(1.0);
		vec2 g = UV * hi;
		vec2 cell = min(floor(g), hi - vec2(1.0));
		vec2 f = g - cell;
		vec4 wx = cr_w(f.x);
		vec4 dwx = cr_d(f.x);
		vec4 wy = cr_w(f.y);
		vec4 dwy = cr_d(f.y);
		ivec2 ic = ivec2(cell);
		vec3 p = vec3(0.0);
		vec3 du = vec3(0.0);
		vec3 dv = vec3(0.0);
		for (int j = 0; j < 4; j++) {
			ivec2 rowi = ivec2(0, ic.y - 1 + j);
			vec3 q0 = sim_p(ivec2(ic.x - 1, rowi.y));
			vec3 q1 = sim_p(ivec2(ic.x, rowi.y));
			vec3 q2 = sim_p(ivec2(ic.x + 1, rowi.y));
			vec3 q3 = sim_p(ivec2(ic.x + 2, rowi.y));
			vec3 acc = q0 * wx.x + q1 * wx.y + q2 * wx.z + q3 * wx.w;
			vec3 accu = q0 * dwx.x + q1 * dwx.y + q2 * dwx.z + q3 * dwx.w;
			float wyj = (j == 0) ? wy.x : ((j == 1) ? wy.y : ((j == 2) ? wy.z : wy.w));
			float dwyj = (j == 0) ? dwy.x : ((j == 1) ? dwy.y : ((j == 2) ? dwy.z : dwy.w));
			p += acc * wyj;
			du += accu * wyj;
			dv += acc * dwyj;
		}
		vec3 n = cross(du, dv);
		float nl = length(n);
		NORMAL = nl > 1.0e-9 ? n / nl : vec3(0.0, 0.0, -1.0);
		VERTEX = p;
	}
}

void fragment() {
	if (mode > 0.5) {
		// Dark woolly fur / oiled leather mantle.
		float n1 = value_noise(vec3(UV.x * 95.0, UV.y * 42.0, 1.0));
		float n2 = value_noise(vec3(UV.x * 240.0, UV.y * 90.0, 5.0));
		vec3 fur = mix(vec3(0.018, 0.013, 0.010), vec3(0.058, 0.043, 0.034), clamp(COLOR.r * 0.55 + n1 * 0.55, 0.0, 1.0));
		fur *= 0.82 + 0.30 * n2;
		if (grit_amount > 0.001) {
			float luma = dot(fur, vec3(0.299, 0.587, 0.114));
			fur = mix(fur, vec3(luma) * vec3(0.86, 0.84, 0.86), 0.28 * grit_amount);
		}
		ALBEDO = fur;
		METALLIC = 0.0;
		ROUGHNESS = 0.85;
		SPECULAR = 0.12;
		NORMAL = bump_normal(NORMAL, VERTEX, (n2 - 0.5) * 0.0012, 1.0);
		if (!FRONT_FACING) {
			NORMAL = -NORMAL;
		}
	} else {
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
		wool += vec3(0.024, 0.007, 0.008) * smoothstep(0.55, 0.85, blotch) * (0.4 + 0.6 * fade_mid);

		// Grime: rain, mud and soot gather towards the hem and in the folds.
		float hem = smoothstep(0.08, 1.0, uv.y);
		float grime_noise = fbm3(p * vec3(6.5, 3.5, 1.0) + 3.0);
		float grime_hem = hem * (0.38 + 0.62 * grime_noise);
		float grime_spots = smoothstep(0.58, 0.82, fbm3(p * 2.9 + 5.2)) * 0.45;
		float grime = clamp(grime_hem * 0.85 + grime_spots, 0.0, 1.0);
		vec3 mud = vec3(0.042, 0.030, 0.023);
		vec3 col = mix(wool, mud, grime * 0.78);
		float streak = smoothstep(0.62, 0.9, value_noise(vec3(p.x * 46.0, p.y * 2.2, 9.0)));
		col = mix(col, vec3(0.018, 0.015, 0.014), streak * 0.35 * (0.3 + 0.7 * hem));

		// Inside of the cloak: dark oiled leather lining.
		float inside = FRONT_FACING ? 0.0 : 1.0;
		vec3 lining = mix(vec3(0.060, 0.011, 0.016), vec3(0.030, 0.006, 0.009), blotch);
		lining *= 1.0 + 0.22 * slub;
		col = mix(col, lining, inside);

		// Frayed, torn hem cut through alpha scissor.
		float ragged = fbm3(vec3(uv.x * 34.0, 2.2, 7.0)) * hem_cut + fbm3(vec3(uv.x * 9.0, 4.4, 1.0)) * hem_cut * 0.85;
		float tears = smoothstep(0.68, 0.86, fbm3(vec3(uv.x * 14.0, uv.y * 5.5, 2.5))) * smoothstep(0.70, 0.97, uv.y);
		float cut = 1.0 - ragged - tears * 0.045;
		float side = min(uv.x, 1.0 - uv.x);
		float side_nick = smoothstep(0.035, 0.0, side) * smoothstep(0.55, 1.0, uv.y) * (0.4 + 0.6 * fbm3(vec3(1.0, uv.y * 20.0, uv.x * 40.0)));
		float alpha = step(uv.y, cut) * step(side_nick, 0.55);
		ALPHA = alpha;
		ALPHA_SCISSOR_THRESHOLD = 0.5;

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

		float height = woven * 0.00075 + slub * 0.0011;
		NORMAL = bump_normal(NORMAL, VERTEX, height, 1.0);

		vec3 n_view = normalize(NORMAL);
		vec3 v_view = normalize(VIEW);
		float fres = pow(clamp(1.0 - abs(dot(n_view, v_view)), 0.0, 1.0), 4.0);
		float sheen = fres * (0.55 + 0.45 * blotch) * (1.0 - 0.75 * inside);
		EMISSION = vec3(0.34, 0.24, 0.24) * sheen * 0.075;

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
}
