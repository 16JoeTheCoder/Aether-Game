shader_type spatial;
render_mode blend_mix, depth_draw_opaque, cull_back, diffuse_burley, specular_schlick_ggx;
// Odin's helm. Remaps the Mint horned helmet's own three textures (no triplanar) into dark weathered iron with
// aged-bronze bands and blackened horns whose worn tips catch the light. The brown leather strap and lining are
// discarded so nothing hangs through the beard. `dissolve` 0..1 reveals it from the brow upward behind a thin
// white-hot electric burn; `flash` is the brief afterglow when it finishes forming.

#include "surface_detail.gdshaderinc"

uniform sampler2D albedo_tex : source_color, filter_linear_mipmap, repeat_enable;
uniform sampler2D orm_tex : hint_default_white, filter_linear_mipmap, repeat_enable;
uniform sampler2D normal_tex : hint_normal, filter_linear_mipmap, repeat_enable;
uniform float normal_strength : hint_range(0.0, 0.35) = 0.32;
uniform float dissolve : hint_range(0.0, 1.0) = 1.0;
uniform float rune_glow : hint_range(0.0, 3.0) = 0.55;
uniform float flash : hint_range(0.0, 1.0) = 0.0;
uniform float grit : hint_range(0.0, 1.0) = 0.0;

varying vec3 obj;

void vertex() {
	obj = VERTEX;
}

void fragment() {
	vec3 tc = texture(albedo_tex, UV).rgb;
	vec3 orm = texture(orm_tex, UV).rgb;
	vec3 tn = texture(normal_tex, UV).xyz * 2.0 - 1.0;
	float lum = dot(tc, vec3(0.299, 0.587, 0.114));
	float warm = tc.r - tc.b;

	float horn = smoothstep(0.42, 0.58, lum) * smoothstep(0.025, 0.075, warm);
	float leather = (1.0 - horn) * smoothstep(0.020, 0.050, warm) * (1.0 - smoothstep(0.24, 0.34, lum));
	// Only the chin strap hanging under the cheeks is dropped (it would sit inside the beard). The lining and the
	// warm grime baked into the steel texture stay put, as dark oiled leather / tarnish, so nothing opens holes.
	if (obj.y < -0.835 || (leather > 0.35 && obj.y < -0.53)) {
		discard;
	}

	// Reveal line climbs the helm's own height, from below the brow band to above the horn tips.
	float line = mix(-0.82, 1.02, dissolve);
	float jitter = (value_noise(obj * 6.5) - 0.5) * 0.07 + (value_noise(obj * 29.0) - 0.5) * 0.03;
	float cut = line + jitter;
	if (obj.y > cut || dissolve < 0.002) {
		discard;
	}
	float burn = smoothstep(cut - 0.045, cut, obj.y) * step(dissolve, 0.998);

	// Bronze bands: brow ring, crest strip, nasal guard and the horn sockets.
	float brow = smoothstep(-0.275, -0.235, obj.y) * (1.0 - smoothstep(-0.095, -0.060, obj.y));
	float strip = 1.0 - smoothstep(0.050, 0.085, abs(obj.x));
	float guard_strip = 1.0 - smoothstep(0.075, 0.115, abs(obj.x));
	float crest = strip * smoothstep(-0.070, -0.030, obj.y);
	float nasal = guard_strip * (1.0 - smoothstep(-0.070, -0.030, obj.y)) * smoothstep(0.18, 0.28, obj.z);
	float socket = (1.0 - smoothstep(0.055, 0.095, abs(abs(obj.x) - 0.44))) * (1.0 - smoothstep(0.20, 0.28, abs(obj.z))) * smoothstep(-0.34, -0.28, obj.y) * (1.0 - smoothstep(0.22, 0.30, obj.y));
	float band = clamp(brow + crest + nasal + socket, 0.0, 1.0) * (1.0 - horn) * (1.0 - leather);

	// Weathering fields, all in the helm's own space so they stay put on the head.
	float big = fbm3(obj * 5.5);
	float mid = fbm3(obj * 18.0 + 3.1);
	float fine = value_noise(obj * 64.0);
	float scratch = smoothstep(0.83, 0.93, value_noise(obj * vec3(110.0, 22.0, 64.0) + big * 6.0)) * detail_fade(obj, 30.0);

	// Dark weathered iron (dome, cheeks, neck guard).
	vec3 iron_a = vec3(0.013, 0.015, 0.019);
	vec3 iron_b = vec3(0.054, 0.054, 0.056);
	float tex_v = smoothstep(0.18, 0.52, lum);
	vec3 iron = mix(iron_a, iron_b, clamp(tex_v * 0.80 + (big - 0.5) * 0.55 + 0.10, 0.0, 1.0));
	iron *= mix(0.74, 1.10, mid);
	iron *= mix(0.72, 1.0, smoothstep(0.18, 0.36, fine));
	iron = mix(iron, vec3(0.068, 0.066, 0.063), scratch * 0.35);
	iron = mix(iron, vec3(0.038, 0.024, 0.014), smoothstep(0.58, 0.82, big + (mid - 0.5) * 0.5) * 0.38);

	// Aged bronze bands with tarnish in the recesses.
	vec3 bronze_d = vec3(0.040, 0.027, 0.015);
	vec3 bronze_l = vec3(0.118, 0.081, 0.040);
	vec3 bronze = mix(bronze_d, bronze_l, clamp((tex_v - 0.22) * 1.15 + (mid - 0.5) * 0.75 + 0.18, 0.0, 1.0));
	bronze = mix(bronze, vec3(0.022, 0.019, 0.016), smoothstep(0.55, 0.82, big) * 0.62);
	bronze *= mix(0.82, 1.08, fine);
	bronze = mix(bronze, vec3(0.150, 0.114, 0.064), scratch * 0.25);

	// Blackened horns, worn lighter toward the tips.
	float tip = smoothstep(0.55, 0.93, abs(obj.x)) * smoothstep(0.02, 0.40, obj.y);
	vec3 horn_d = vec3(0.013, 0.014, 0.017);
	vec3 horn_m = vec3(0.030, 0.029, 0.028);
	vec3 horn_t = vec3(0.128, 0.112, 0.090);
	float horn_v = smoothstep(0.50, 0.82, lum);
	vec3 horn_c = mix(horn_d, horn_m, horn_v * (0.55 + 0.45 * mid));
	horn_c = mix(horn_c, horn_t, smoothstep(0.28, 0.86, tip) * (0.42 + 0.58 * horn_v));
	horn_c *= mix(0.84, 1.08, fine);

	// Dark oiled leather lining and strap stays (also stands in for warm grime in the steel texture).
	vec3 leather_c = vec3(0.020, 0.016, 0.014) * mix(0.80, 1.15, fine);

	vec3 base = mix(iron, bronze, band);
	base = mix(base, horn_c, horn);
	base = mix(base, leather_c, leather * (1.0 - horn));

	// Roughness stays inside the house range (0.68 - 0.85); metallic is kept moderate so daylight never turns it
	// into a pale sky mirror.
	float rough = mix(0.84, 0.72, smoothstep(0.10, 0.55, orm.g));
	rough += (big - 0.5) * 0.10 + (fine - 0.5) * 0.05;
	rough = mix(rough, 0.74 + (big - 0.5) * 0.10, band);
	rough = mix(rough, mix(0.81, 0.71, smoothstep(0.3, 0.9, tip)), horn);
	float metal = mix(0.34, 0.48, band);
	metal = mix(metal, mix(0.24, 0.38, smoothstep(0.3, 0.9, tip)), horn);
	metal *= 1.0 - 0.45 * clamp(smoothstep(0.58, 0.84, big) + 0.4 * smoothstep(0.72, 0.9, fine), 0.0, 1.0);
	metal = mix(metal, 0.06, leather);
	rough = mix(rough, 0.85, leather);
	metal = clamp(metal, 0.06, 0.52);

	// Grit palette: same helm, drier and a touch greyer.
	vec3 grey = vec3(dot(base, vec3(0.299, 0.587, 0.114)));
	base = mix(base, grey * vec3(0.86, 0.88, 0.92), 0.30 * grit);
	base *= mix(1.0, 0.86, grit);
	rough = clamp(rough + 0.04 * grit, 0.68, 0.85);

	float core = smoothstep(0.72, 1.0, burn);
	base = mix(base, vec3(0.018, 0.018, 0.022), core * 0.6);

	ALBEDO = base;
	METALLIC = metal;
	ROUGHNESS = rough;
	SPECULAR = mix(0.24, 0.19, grit);
	NORMAL_MAP = texture(normal_tex, UV).rgb;
	NORMAL_MAP_DEPTH = normal_strength;

	// Faint blue-white rune light in the engraved / rimmed parts, the burn edge and the forming flash.
	float eng = smoothstep(0.10, 0.34, length(tn.xy)) * detail_fade(obj, 24.0);
	float pulse = 0.70 + 0.30 * sin(TIME * 2.4 + obj.y * 5.0);
	float rim = pow(1.0 - clamp(dot(NORMAL, VIEW), 0.0, 1.0), 3.0);
	float rune = eng * band * 1.15 + rim * 0.15 * (0.35 + 0.65 * band);
	vec3 glow = vec3(0.52, 0.78, 1.0) * rune * rune_glow * pulse * mix(1.0, 0.70, grit);
	glow += vec3(0.34, 0.50, 0.78) * rim * 0.05;
	glow += vec3(1.0, 0.94, 0.86) * core * 8.0;
	glow += vec3(0.38, 0.68, 1.0) * smoothstep(0.18, 0.85, burn) * 2.6;
	glow += vec3(0.55, 0.78, 1.0) * flash * (0.30 + 0.9 * eng + 0.6 * band) * 3.2;
	EMISSION = glow;
}
