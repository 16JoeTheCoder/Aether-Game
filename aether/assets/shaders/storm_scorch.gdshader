shader_type spatial;
render_mode unshaded, blend_mix, cull_disabled, depth_draw_never, shadows_disabled;

// Lightning scar: jagged radial fissures that branch outward at 20-50 degrees from a soot-black core.
// age is real seconds since the strike and life the total visible seconds (tweened by StormFx),
// so the glow cools white -> blue -> dull ember in about 1.2 s whatever the total lifetime is.

instance uniform float age = 0.0;
instance uniform float life = 6.0;
instance uniform float variant = 0.0;
// channel count multiplier so large scars keep the same crack spacing as small hits
instance uniform float detail = 1.0;

varying vec2 v_uv;

float hash2(vec2 p) {
	vec3 p3 = fract(vec3(p.xyx) * 0.1031);
	p3 += dot(p3, p3.yzx + 33.33);
	return fract((p3.x + p3.y) * p3.z);
}

float noise2(vec2 p) {
	vec2 i = floor(p);
	vec2 f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	float a = hash2(i);
	float b = hash2(i + vec2(1.0, 0.0));
	float c = hash2(i + vec2(0.0, 1.0));
	float d = hash2(i + vec2(1.0, 1.0));
	return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
	float acc = 0.0;
	float amp = 0.5;
	for (int i = 0; i < 4; i++) {
		acc += noise2(p) * amp;
		p = mat2(vec2(0.8, 0.6), vec2(-0.6, 0.8)) * p * 2.03 + vec2(17.3, 9.1);
		amp *= 0.5;
	}
	return acc;
}

// Piecewise-linear lattice noise: gives the crooked, angular kinks of a real fracture.
float kink(float j, float r, float salt, float freq) {
	float x = r * freq;
	float c = floor(x);
	float f = fract(x);
	float a = hash2(vec2(j * 1.71 + salt * 7.3 + variant * 3.0, c + 5.0));
	float b = hash2(vec2(j * 1.71 + salt * 7.3 + variant * 3.0, c + 6.0));
	return (mix(a, b, f) - 0.5) * 2.0;
}

// Sideways wander of radial channel j at radius fraction r, in channel-spacing units.
float channel_wobble(float j, float r, float salt) {
	float e = smoothstep(0.015, 0.18, r);
	float w = kink(j, r, salt, 5.0) * 0.60 + kink(j, r, salt + 3.0, 11.0) * 0.34 * smoothstep(0.06, 0.24, r);
	return w * e * 0.44;
}

float main_width(float j, float r) {
	float h = hash2(vec2(j * 5.3 + variant * 9.0, 17.1));
	return (0.009 + 0.016 * h) * (1.0 - 0.82 * clamp(r, 0.0, 1.0)) / max(detail, 0.4);
}

void vertex() {
	v_uv = UV;
}

void fragment() {
	float guard = 1.0 - smoothstep(0.92, 1.0, max(abs(v_uv.x), abs(v_uv.y)));
	if (guard <= 0.002) {
		discard;
	}
	float r = length(v_uv);
	float ang = atan(v_uv.y, v_uv.x);
	float ang01 = ang / 6.2831853 + 0.5;
	float n_edge = fbm(v_uv * 2.3 + variant * 3.0);
	float ragged = 0.84 + 0.16 * n_edge;
	float rr = r / max(ragged, 0.3);
	float fade = 1.0 - smoothstep(0.70, 1.0, age / max(life, 0.05));
	float detail_floor = max(detail, 0.4);
	float outer = 1.0 - smoothstep(0.30, 0.72, rr);

	// --- main radial fissures, jagged, each with forks splitting off at 20-50 degrees ---
	float n1 = 5.0 * detail_floor;
	float u = ang01 * n1;
	float ir = floor(u);
	float crack = 0.0;
	for (int k = 0; k <= 1; k++) {
		float j = ir + float(k);
		float du = abs(u - (j + channel_wobble(j, rr, 1.0)));
		float dist = du / n1 * 6.2831853 * max(rr, 0.025);
		float w = main_width(j, rr);
		crack = max(crack, 1.0 - smoothstep(w * 0.22, w, dist));
		for (int b = 0; b <= 1; b++) {
			float salt = 11.0 + float(b) * 5.0;
			float bh = hash2(vec2(j * 2.3 + variant * 3.7, salt));
			if (bh >= 0.46) {
				float s = mix(0.14, 0.52, hash2(vec2(j * 1.9 + salt, 21.4)));
				float e = min(0.90, s + mix(0.18, 0.42, hash2(vec2(j * 2.7 + salt, 33.9))));
				if (rr > s && rr < e) {
					float side = hash2(vec2(j * 3.1 + salt, 41.2)) > 0.5 ? 1.0 : -1.0;
					float deg = mix(20.0, 50.0, clamp((bh - 0.42) / 0.58, 0.0, 1.0));
					float rad = radians(deg);
					float p_ang = (j + channel_wobble(j, s, 1.0)) / n1;
					float b_ang = p_ang + side * (tan(rad) / 6.2831853) * log(rr / s);
					float dt = ang01 - b_ang;
					dt -= floor(dt + 0.5);
					float bd = abs(dt) * 6.2831853 * rr * cos(rad);
					float taper = pow(clamp((e - rr) / (e - s), 0.0, 1.0), 1.35);
					float wb = main_width(j, s) * 0.30 * taper;
					if (wb > 0.0004) {
						float bm = 1.0 - smoothstep(wb * 0.22, wb, bd);
						bm *= smoothstep(s, s + 0.025, rr);
						crack = max(crack, bm * 0.85);
					}
				}
			}
		}
	}

	// --- fine crumbly cracks close to the strike point ---
	float n2 = 14.0 * detail_floor;
	float u2 = ang01 * n2;
	float ir2 = floor(u2);
	for (int k = 0; k <= 1; k++) {
		float j = ir2 + float(k);
		float alive = step(0.54, hash2(vec2(j * 3.3 + 77.0, variant * 2.1)));
		if (alive > 0.5) {
			float h = hash2(vec2(j * 4.1 + 13.0, variant * 6.0));
			float end_r = 0.14 + 0.24 * h;
			if (rr < end_r) {
				float du = abs(u2 - (j + channel_wobble(j + 31.0, rr * 1.4, 4.0)));
				float dist = du / n2 * 6.2831853 * max(rr, 0.02);
				float w = (0.007 + 0.009 * h) / detail_floor;
				float fm = 1.0 - smoothstep(w * 0.24, w, dist);
				fm *= 1.0 - smoothstep(end_r - 0.08, end_r, rr);
				crack = max(crack, fm * 0.68);
			}
		}
	}

	// rough breaks along the fissures and a soft outer fade
	crack *= 0.72 + 0.28 * smoothstep(0.18, 0.52, fbm(vec2(ang01 * 13.0 + variant, rr * 7.0)));
	crack *= outer * guard;

	// --- soot-black burnt centre, ragged at the rim ---
	float soot_noise = fbm(v_uv * 3.2 + variant * 2.0);
	float soot = 1.0 - smoothstep(0.06, 0.76, rr + (soot_noise - 0.5) * 0.24);
	soot = clamp(soot * (0.84 + 0.16 * fbm(v_uv * 7.0)), 0.0, 1.0);
	float core_r = 1.0 - smoothstep(0.0, 0.10, rr + (soot_noise - 0.5) * 0.08);

	// --- cooling in real seconds: white-hot, blue, dull ember, then only char ---
	float white = 1.0 - smoothstep(0.01, 0.12, age);
	float blue = 1.0 - smoothstep(0.10, 0.50, age);
	float ember = 1.0 - smoothstep(0.45, 1.20, age);
	vec3 white_col = vec3(0.78, 0.89, 1.0) * 1.7;
	vec3 blue_col = vec3(0.28, 0.46, 1.0) * 0.7;
	vec3 ember_col = vec3(1.0, 0.25, 0.045) * 0.7;
	vec3 glow_col = mix(ember_col, blue_col, blue * 0.9);
	glow_col = mix(glow_col, white_col, white);
	float heat = max(white, max(blue * 0.36, ember * 0.28));
	float core_glow = core_r * (white * 1.0 + blue * 0.22 + ember * 0.12);
	float glow_i = crack * heat + core_glow * 0.7;

	vec3 char_col = vec3(0.012, 0.013, 0.016) * (0.75 + 0.5 * soot_noise);
	ALBEDO = mix(char_col, glow_col, clamp(glow_i * 1.5, 0.0, 1.0));
	float alpha = soot * 0.9 + clamp(glow_i * 1.6, 0.0, 1.0);
	ALPHA = clamp(alpha, 0.0, 1.0) * fade * guard;
}
