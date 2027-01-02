shader_type spatial;
render_mode unshaded, blend_add, cull_disabled, depth_draw_never, shadows_disabled, fog_disabled;

// Camera-facing lightning ribbon. StormFx writes the centreline into VERTEX, the tangent into NORMAL,
// the side sign (-1 / +1) into UV.y and (half width in metres, brightness) into UV2.
// One mesh holds the trunk and all its forks. The core is white hot; the halo falls off blue-violet.

instance uniform float age = 0.0;   // seconds since the bolt appeared, tweened by StormFx
instance uniform float life = 0.3;  // seconds the ribbon stays visible
instance uniform float variant = 0.0;
instance uniform float gain = 1.0;
instance uniform float halo_scale = 1.0;
instance uniform float gold_mix = 0.0;

uniform vec3 core_colour : source_color = vec3(0.95, 0.97, 1.0);
uniform vec3 halo_colour : source_color = vec3(0.36, 0.44, 1.0);
uniform vec3 gold_core_colour : source_color = vec3(1.0, 0.98, 0.88);
uniform vec3 gold_halo_colour : source_color = vec3(1.0, 0.68, 0.14);

varying float v_side;
varying float v_along;
varying float v_half;
varying float v_bright;
varying float v_variant;
varying float v_core;

void vertex() {
	v_side = UV.y;
	v_along = UV.x;
	v_half = UV2.x;
	v_bright = UV2.y;
	v_variant = COLOR.r;
	v_core = COLOR.g;
	vec3 center = VERTEX;
	vec3 to_cam = normalize(INV_VIEW_MATRIX[3].xyz - center);
	vec3 tangent = normalize(NORMAL + vec3(0.0, 0.0001, 0.0));
	vec3 side = cross(tangent, to_cam);
	float side_len = length(side);
	side = side_len > 0.0001 ? side / side_len : vec3(1.0, 0.0, 0.0);
	// slight pull toward the camera so the ribbon does not bury itself in the ground it strikes
	VERTEX = center + side * (v_side * v_half) + to_cam * (v_half * 0.06);
}

void fragment() {
	float a = clamp(age, 0.0, life);
	// two or three fast restrikes, then a cooling afterimage that dies with the bolt
	float p1 = exp(-pow(a / 0.014, 2.0));
	float p2 = 0.82 * exp(-pow((a - 0.030 - v_variant * 0.008) / 0.010, 2.0));
	float p3 = 0.46 * exp(-pow((a - 0.058 - v_variant * 0.010) / 0.010, 2.0));
	float cool = clamp((a - 0.012) / max(life - 0.012, 0.05), 0.0, 1.0);
	float after = 0.24 * pow(1.0 - cool, 2.6);
	float env = max(max(p1, p2), max(p3, after)) * (1.0 - smoothstep(life * 0.86, life, a));
	float lateral = abs(v_side);
	float d = lateral * v_half;
	// white-hot core a few centimetres wide on a chain arc, 15-25 cm on a sky strike
	float core_r = max(v_half * 0.135 * v_core, 0.006);
	float halo_r = max(v_half * 0.62, 0.02);
	float core = exp(-pow(d / core_r, 2.0) * 1.45);
	float halo = exp(-pow(d / halo_r, 1.5) * 2.4) * (1.0 - smoothstep(0.6, 1.0, lateral));
	float v = variant * 7.31;
	float shimmer = 0.86 + 0.14 * sin(v_along * (44.0 + v * 3.0) + v * 11.0 + a * 26.0);
	float body = v_bright * gain * env * shimmer;
	float halo_amt = halo * halo_scale;
	vec3 cc = mix(core_colour, gold_core_colour, clamp(gold_mix, 0.0, 1.0));
	vec3 hc = mix(halo_colour, gold_halo_colour, clamp(gold_mix, 0.0, 1.0));
	ALBEDO = (cc * core * 3.0 + hc * halo_amt * 1.45) * body * 1.8;
	ALPHA = clamp((core * 1.15 + halo_amt * 0.85) * body, 0.0, 1.0);
}
