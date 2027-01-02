shader_type spatial;
render_mode blend_mix, depth_draw_opaque, cull_back, diffuse_burley, specular_schlick_ggx;
// Tempest's forged storm weapons, dressed from vertex colours alone:
//   cyan = rune inlay panels, bluish light grey = cutting edges, warm gold = trim,
//   dark red-brown = harness/copper band, dark purple/brown = leather grips, rest = dark forged steel.
// Every rune panel is remapped to dark blued steel with thin carved glyph strokes that light up; nothing keeps
// its source paint (no pale faces, pink bands or flat cyan slabs).
// `tier` 0 MK1 scrap axe (plain weathered iron, leather grip, zero rune emission at rest),
// 1 MK2 storm axe (forged dark steel, glowing cyan rune inlay, brass/bronze bands, keen edge),
// 2 Omega crowned storm axe (blazing runes, climbing haft energy pulse). `charge` 0..1 fans everything up.

#include "surface_detail.gdshaderinc"

uniform float tier : hint_range(0.0, 2.0) = 1.0;
uniform float charge : hint_range(0.0, 1.0) = 0.0;
uniform float grit : hint_range(0.0, 1.0) = 0.0;
uniform vec3 rune_color : source_color = vec3(0.36, 0.78, 1.0);
uniform vec3 ember_color : source_color = vec3(1.0, 0.50, 0.18);
uniform vec3 hot_color : source_color = vec3(1.0, 0.80, 0.58);

varying vec3 obj;
varying vec3 obj_n;

void vertex() {
	obj = VERTEX;
	obj_n = NORMAL;
}

float hash12(vec2 p) {
	vec3 p3 = fract(vec3(p.xyx) * 0.1031);
	p3 += dot(p3, p3.yzx + 33.33);
	return fract((p3.x + p3.y) * p3.z);
}

float noise2(vec2 p) {
	vec2 i = floor(p);
	vec2 f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), f.x), mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), f.x), f.y);
}

float seg_dist(vec2 p, vec2 a, vec2 b) {
	vec2 pa = p - a;
	vec2 ba = b - a;
	float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.0001), 0.0, 1.0);
	return length(pa - ba * h);
}

// Angular rune strokes in a grid of cells, in the plane of the panel: distance (in cells) to the nearest stroke.
float rune_carving(vec2 p, float cell) {
	vec2 g = p / cell;
	vec2 id = floor(g);
	vec2 f = fract(g) - 0.5;
	float h = hash12(id + 11.3);
	float ox = (fract(h * 5.7) - 0.5) * 0.24;
	float d = seg_dist(f, vec2(ox, -0.34), vec2(ox, 0.34));
	float side = fract(h * 13.1) > 0.5 ? 1.0 : -1.0;
	d = min(d, seg_dist(f, vec2(ox - 0.24 * side, -0.24), vec2(ox + 0.24 * side, 0.28)));
	float by = (fract(h * 29.3) - 0.5) * 0.44;
	d = min(d, seg_dist(f, vec2(-0.30, by), vec2(0.12, by + (fract(h * 41.7) - 0.5) * 0.20)));
	if (fract(h * 53.9) > 0.60) {
		d = min(d, length(f - vec2(0.25, -0.28)) - 0.05);
	}
	return d * cell;
}

void fragment() {
	vec3 c = COLOR.rgb;
	float rune = smoothstep(0.55, 0.85, c.b) * smoothstep(0.45, 0.65, c.g) * (1.0 - smoothstep(0.12, 0.28, c.r));
	float edge = step(c.r, c.g) * step(c.g, c.b) * smoothstep(0.17, 0.21, c.r) * (1.0 - smoothstep(0.42, 0.48, c.r)) * (1.0 - rune);
	float gold = smoothstep(0.20, 0.26, c.r) * step(c.b, c.r) * step(c.g, c.r) * smoothstep(0.10, 0.16, c.g) * (1.0 - rune);
	// Dark red-brown harness band (the hammer's core band): aged copper, not paint.
	float copper = smoothstep(0.16, 0.19, c.r) * (1.0 - smoothstep(0.23, 0.26, c.r)) * step(c.b, c.g) * step(c.g, c.r) * (1.0 - smoothstep(0.09, 0.12, c.g)) * (1.0 - gold) * (1.0 - rune);
	float wrap = step(c.g, c.r) * step(c.r, c.b) * smoothstep(0.05, 0.07, c.b) * (1.0 - smoothstep(0.13, 0.17, c.b)) * (1.0 - gold) * (1.0 - rune);
	float leather = step(c.b, c.g) * step(c.g, c.r) * smoothstep(0.045, 0.06, c.r) * (1.0 - smoothstep(0.13, 0.17, c.r)) * (1.0 - copper) * (1.0 - gold) * (1.0 - edge) * (1.0 - rune);
	float grip = clamp(leather + wrap, 0.0, 1.0);
	float steel = clamp(1.0 - rune - edge - gold - copper - grip, 0.0, 1.0);

	// Tier weights.
	float t1 = clamp(tier, 0.0, 1.0);
	float t2 = clamp(tier - 1.0, 0.0, 1.0);

	// Pitting and forge scale in the weapon's own space.
	float big = fbm3(obj * 9.0);
	float fine = value_noise(obj * 85.0);
	float scratch = smoothstep(0.74, 0.88, value_noise(obj * vec3(150.0, 26.0, 90.0) + big * 5.0)) * detail_fade(obj, 26.0);
	float pit = smoothstep(0.32, 0.50, value_noise(obj * 140.0 + 4.0)) * detail_fade(obj, 22.0);

	// Dark forged steel: duller on the maul, darker and keener on the axe. (All values linear.)
	vec3 steel_a = mix(vec3(0.038, 0.037, 0.036), vec3(0.026, 0.028, 0.034), t1);
	steel_a = mix(steel_a, vec3(0.022, 0.024, 0.031), t2);
	vec3 steel_b = mix(vec3(0.086, 0.084, 0.080), vec3(0.062, 0.066, 0.076), t1);
	vec3 metal_c = mix(steel_a, steel_b, clamp(big * 0.85 + 0.15, 0.0, 1.0));
	metal_c *= mix(0.74, 1.08, fine);
	metal_c = mix(metal_c, metal_c * 0.58, pit);
	metal_c = mix(metal_c, vec3(0.105, 0.103, 0.100), scratch * 0.45);
	metal_c = mix(metal_c, vec3(0.044, 0.028, 0.016), smoothstep(0.60, 0.84, big) * mix(0.55, 0.25, t1));

	// Grips: dark oiled leather, a shade warmer than the steel; the axe's wraps keep a cold blue-black tone.
	vec3 grip_c = mix(vec3(0.032, 0.023, 0.015), vec3(0.022, 0.019, 0.018), t1);
	grip_c = mix(grip_c, vec3(0.020, 0.018, 0.030) * mix(0.85, 1.05, fine), wrap);
	grip_c *= mix(0.80, 1.10, fine);

	// Aged dark bronze on the trims: kept dark and muted so big braced parts read as forged metal, never wood.
	vec3 gold_d = mix(vec3(0.028, 0.021, 0.012), vec3(0.038, 0.027, 0.013), t1);
	gold_d = mix(gold_d, vec3(0.046, 0.033, 0.016), t2);
	vec3 gold_l = mix(vec3(0.062, 0.047, 0.025), vec3(0.092, 0.066, 0.032), t1);
	vec3 gold_c = mix(gold_d, gold_l, clamp((big - 0.35) * 1.3 + 0.45, 0.0, 1.0));
	gold_c = mix(gold_c, vec3(0.020, 0.016, 0.012), smoothstep(0.58, 0.84, big + (fine - 0.5) * 0.4) * 0.55);

	// Aged copper/leather harness band on the maul.
	vec3 copper_c = mix(vec3(0.030, 0.017, 0.010), vec3(0.074, 0.040, 0.020), clamp((big - 0.3) * 1.2 + 0.4, 0.0, 1.0));
	copper_c = mix(copper_c, vec3(0.016, 0.012, 0.009), smoothstep(0.55, 0.82, big + (fine - 0.5) * 0.4) * 0.65);

	// Cutting edges / blade plates: dark forged steel, only a shade brighter than the faces and never emissive
	// at rest. Kept dark so low warm sun cannot wash them pale.
	vec3 edge_c = mix(vec3(0.036, 0.037, 0.040), vec3(0.058, 0.060, 0.066), t1);
	edge_c = mix(edge_c, vec3(0.078, 0.082, 0.090), t2);
	edge_c *= mix(0.80, 1.04, clamp(fine * 0.7 + big * 0.5, 0.0, 1.0));
	edge_c = mix(edge_c, edge_c * 0.70, scratch * 0.5);

	// Rune inlay panels: dark blued steel, so only the carved glyph strokes glow.
	vec3 inlay_c = mix(vec3(0.016, 0.022, 0.032), vec3(0.012, 0.018, 0.030), t1);
	inlay_c *= mix(0.80, 1.15, fine);

	vec3 base = metal_c * steel + grip_c * grip + gold_c * gold + copper_c * copper + edge_c * edge + inlay_c * rune;

	// Roughness (0.68 - 0.85) and metallic per part.
	float rough = mix(0.85, 0.82, t1) + (big - 0.5) * 0.08 + (fine - 0.5) * 0.04;
	rough = mix(rough, 0.82, grip);
	rough = mix(rough, 0.75 + (big - 0.5) * 0.08, gold);
	rough = mix(rough, 0.78, copper);
	rough = mix(rough, 0.705 + (fine - 0.5) * 0.04 - 0.012 * t1, edge);
	rough = mix(rough, 0.80, rune);
	float metal = mix(mix(0.38, 0.44, t1), 0.52, gold);
	metal = mix(metal, 0.50, copper);
	metal = mix(metal, 0.58, edge);
	metal = mix(metal, 0.04, grip);
	metal = mix(metal, 0.22, rune);
	metal *= 1.0 - 0.55 * clamp(smoothstep(0.62, 0.86, big) * (1.0 - edge) * (1.0 - rune * 0.5), 0.0, 1.0);

	// Grit palette: drier metal, cooler light.
	vec3 grey = vec3(dot(base, vec3(0.299, 0.587, 0.114)));
	base = mix(base, grey * vec3(0.86, 0.88, 0.92), 0.28 * grit);
	base *= mix(1.0, 0.86, grit);
	rough = clamp(rough + 0.035 * grit, 0.68, 0.85);

	ALBEDO = base;
	METALLIC = clamp(metal, 0.0, 0.70);
	ROUGHNESS = clamp(rough, 0.68, 0.85);
	SPECULAR = mix(0.24, 0.19, grit);

	// Forged surface bumps (kept shallow, normal scale well under 0.35).
	float height = (big - 0.5) * 0.0022 + (fine - 0.5) * 0.0007 - pit * 0.0012;
	NORMAL = bump_normal(NORMAL, VERTEX, height, 0.45);

	// --- Carved rune glyphs ---------------------------------------------------------------------------
	vec3 an = abs(obj_n);
	vec2 rp;
	if (an.z >= an.x && an.z >= an.y) {
		rp = obj.xy;
	} else if (an.x >= an.y) {
		rp = obj.zy;
	} else {
		rp = obj.xz;
	}
	float dcar = rune_carving(rp, 0.070);
	float aa = fwidth(dcar) * 1.1;
	float glyph = 1.0 - smoothstep(0.0024 - aa, 0.0024 + aa, dcar);
	// Thin bevel highlight around each stroke so the engraving reads even when cold.
	float bevel = (1.0 - smoothstep(0.0050, 0.0090, dcar)) * (1.0 - glyph);
	base = mix(base, base * 0.55, glyph * rune);
	base += vec3(0.020, 0.026, 0.036) * bevel * rune;
	ALBEDO = base;

	// --- Light ---------------------------------------------------------------------------------------
	// MK1 (tier 0) has ZERO rune/haft emission at rest — plain weathered iron & leather; lightning only on hit/charge.
	// MK2 (tier 1) lights the carved rune inlay blue-white; Omega (tier 2) blazes with a climbing haft energy pulse.
	float pulse = 0.86 + 0.14 * sin(TIME * 3.2 - obj.y * 2.6);
	float climb = pow(0.5 + 0.5 * sin(obj.y * 5.2 - TIME * 2.2), 5.0);
	float wave = exp(-pow((fract(TIME * 0.22) * 2.2 - 1.1 - obj.y) * 5.5, 2.0)) * t1;

	vec3 glow = vec3(0.0);
	vec3 rune_t0 = vec3(0.0);
	vec3 rune_t1 = mix(rune_color, vec3(0.80, 0.93, 1.0), 0.34) * (0.95 * pulse);
	vec3 rune_t2 = mix(rune_color, vec3(0.90, 0.97, 1.0), 0.52) * (1.60 * pulse);
	vec3 rune_e = mix(rune_t0, rune_t1, t1);
	rune_e = mix(rune_e, rune_t2, t2);
	glow += rune_e * rune * (glyph * 1.15 + 0.015 * t1 + climb * t2 * glyph * 0.55);

	// Edge arc sheen on MK2/Omega (never glowing at MK1).
	glow += mix(rune_color, vec3(0.86, 0.95, 1.0), 0.4) * edge * (0.04 * t1 + 0.09 * t2) * pulse;

	// Slow wave of energy climbing the haft on MK2/Omega: blue light along trims and grip seams only.
	float seam = grip * smoothstep(0.55, 0.75, value_noise(obj * vec3(60.0, 22.0, 60.0)));
	float path_light = gold * 0.22 + copper * 0.26 + seam * 0.55 + steel * 0.02;
	glow += rune_color * path_light * (wave * 0.45 + climb * t2 * 0.32) * (0.30 * t1 + 0.85 * t2);

	// Odinforce / hit charge: lights runes even on MK1 and crawls electric arcs across the metal.
	glow *= 1.0 + 0.60 * charge;
	if (charge > 0.001) {
		glow += rune_color * rune * glyph * 0.85 * charge * (1.0 - t1);
		vec3 an2 = abs(obj_n);
		vec2 ap;
		if (an2.z >= an2.x && an2.z >= an2.y) {
			ap = obj.xy;
		} else if (an2.x >= an2.y) {
			ap = obj.zy;
		} else {
			ap = obj.xz;
		}
		float n1 = noise2(vec2(ap.x * 26.0 + TIME * 7.5, ap.y * 7.0 - TIME * 2.2));
		float n2 = noise2(vec2(ap.y * 23.0 - TIME * 6.0 + 4.0, ap.x * 6.0 + TIME * 2.6));
		float arc_a = 1.0 - smoothstep(0.003, 0.022, abs(n1 - 0.5));
		float arc_b = 1.0 - smoothstep(0.003, 0.020, abs(n2 - 0.5));
		float patches = smoothstep(0.58, 0.80, noise2(ap * 4.5 + vec2(TIME * 0.5, 1.7)));
		float flick2 = 0.30 + 0.70 * step(0.45, hash12(vec2(floor(TIME * 15.0), 3.1)));
		float arcs = clamp(arc_a + arc_b * 0.65, 0.0, 1.0) * patches * flick2;
		glow += mix(rune_color, vec3(0.90, 0.96, 1.0), 0.45) * arcs * charge * (0.55 + 0.28 * t1 + 0.28 * t2) * (0.55 + 0.45 * steel + 0.30 * edge);
	}
	// Thin cold rim keeps MK2/Omega/Odinforce readable against dark ground and sky (zero at MK1 rest).
	float rim = pow(1.0 - clamp(dot(NORMAL, VIEW), 0.0, 1.0), 3.5);
	glow += vec3(0.30, 0.44, 0.68) * rim * (0.055 * t1 + 0.04 * t2 + 0.08 * charge);

	EMISSION = glow * mix(1.0, 0.72, grit);
}
