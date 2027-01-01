shader_type spatial;
render_mode unshaded, blend_mix, cull_disabled, depth_draw_never, shadows_disabled;

// Faint dust-streaked band pressed into the ground behind the thunder wave's front.
// The mesh is conformed to the ground by StormFx; wave_t and env are tweened per wave.

instance uniform float wave_t = 0.0;
instance uniform float env = 1.0;
instance uniform float radius = 22.0;
instance uniform float seed = 0.0;

uniform vec3 wake_dark : source_color = vec3(0.16, 0.15, 0.14);
uniform vec3 wake_dust : source_color = vec3(0.56, 0.52, 0.45);

varying vec2 v_p;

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
		p = mat2(vec2(0.8, 0.6), vec2(-0.6, 0.8)) * p * 2.07 + vec2(13.7, 5.1);
		amp *= 0.5;
	}
	return acc;
}

void vertex() {
	v_p = UV * 2.0 - 1.0;
}

void fragment() {
	float half_extent = radius * 1.06;
	float r_m = length(v_p) * half_extent;
	if (r_m > radius * 1.02) {
		discard;
	}
	float front = 0.8 + (radius - 0.8) * (1.0 - pow(1.0 - wave_t, 3.0));
	float behind = front - r_m;
	if (behind < -1.0) {
		discard;
	}
	float band = smoothstep(-0.8, 0.8, behind) * (1.0 - smoothstep(front * 0.45, front * 0.95, r_m));
	float ang = atan(v_p.y, v_p.x);
	// streaks dragged radially outward and left behind the front
	float n = fbm(vec2(ang * 6.0 + seed * 3.0, r_m * 0.22 - wave_t * 2.0));
	float n2 = fbm(vec2(ang * 13.0 - seed, r_m * 0.5 - wave_t * 3.0));
	float streak = smoothstep(0.30, 0.68, n * 0.65 + n2 * 0.35);
	float a = band * (0.22 + 0.78 * streak) * env;
	ALBEDO = mix(wake_dark, wake_dust, streak * 0.7);
	ALPHA = clamp(a * 0.26, 0.0, 0.28);
}
