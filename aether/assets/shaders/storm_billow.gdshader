shader_type spatial;
render_mode blend_mix, cull_disabled, depth_draw_never, shadows_disabled;

// One low dust smear of the thunder wave's pressure front. Instances live in a MultiMesh; their custom data is:
// x = angle around the ring (0..1), y = radius fraction of the running front (0..1), z = phase (0..1),
// w = size (0..1). Position, rise and billboard happen here from wave_t; the material is lit so the dust takes
// the scene's sun, ambient and the cold front light, and stays soft and translucent rather than dark lumps.

instance uniform float wave_t = 0.0;
instance uniform float env = 1.0;
instance uniform float radius = 22.0;
instance uniform float seed = 0.0;

uniform vec3 dust_colour : source_color = vec3(0.62, 0.59, 0.53);
uniform vec3 cool_glow : source_color = vec3(0.52, 0.66, 1.0);

varying vec2 v_q;
varying float v_phase;
varying float v_glow;
varying float v_near;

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
	vec4 cd = INSTANCE_CUSTOM;
	float ang = cd.x * 6.2831853;
	float front = 0.8 + (radius - 0.8) * (1.0 - pow(1.0 - wave_t, 3.0));
	vec2 dir = vec2(cos(ang), sin(ang));
	vec3 center = MODEL_MATRIX[3].xyz;
	// low front: mixed heights under 0.9 m for pulses, up to 1.6 m for the big ultimate wave
	float tall = mix(0.34, 0.9, cd.w) * mix(1.0, 1.8, smoothstep(18.0, 20.0, radius));
	tall *= mix(0.55, 1.0, smoothstep(0.0, 0.28, wave_t));
	// stretched across the front so neighbouring smears overlap into one soft band
	float wide = tall * mix(1.6, 2.3, fract(cd.w * 7.3 + cd.z * 3.1 + seed));
	float base_y = 0.02 + 0.12 * cd.z + wave_t * mix(0.05, 0.25, cd.z) * (1.0 - smoothstep(0.72, 1.0, wave_t));
	vec3 base = center + vec3(dir.x * front * cd.y, base_y, dir.y * front * cd.y);
	v_q = vec2(VERTEX.x + 0.5, VERTEX.y + 0.5);
	v_phase = cd.z;
	float buzz = pow(max(0.0, sin(TIME * 41.0 + cd.z * 47.0 + seed * 9.0)), 5.0);
	// cold glow inside only during the first 40 % of the wave
	v_glow = buzz * (1.0 - smoothstep(0.28, 0.40, wave_t));
	vec3 to_cam = INV_VIEW_MATRIX[3].xyz - base;
	v_near = smoothstep(1.5, 4.5, length(to_cam)) * smoothstep(0.03 * radius, 0.18 * radius, front * cd.y);
	vec3 right = INV_VIEW_MATRIX[0].xyz;
	vec3 up = INV_VIEW_MATRIX[1].xyz;
	vec3 world = base + right * (VERTEX.x * wide) + up * ((VERTEX.y + 0.5) * tall);
	VERTEX = (inverse(MODEL_MATRIX) * vec4(world, 1.0)).xyz;
}

void fragment() {
	vec2 q = v_q;
	float guard_x = smoothstep(0.0, 0.16, q.x) * (1.0 - smoothstep(0.84, 1.0, q.x));
	float guard_y = smoothstep(0.0, 0.12, q.y) * (1.0 - smoothstep(0.88, 1.0, q.y));
	// soft horizontal wisps: stretched sideways, low contrast, torn only gently
	vec2 np = vec2(q.x * 1.25 + v_phase * 9.0 + seed, q.y * 2.7 + v_phase * 4.0 - TIME * 0.08);
	float n = fbm(np);
	float n2 = fbm(np * 2.3 + vec2(TIME * 0.06, -v_phase * 5.0));
	float body = n * 0.62 + n2 * 0.38;
	// very soft broad ellipse: no hard rim anywhere, overlaps blend into one veil
	vec2 c = (q - vec2(0.5, 0.34)) * vec2(1.12, 1.18);
	float radial = length(c);
	float blob = 1.0 - smoothstep(0.10, 0.98, radial + (0.5 - body) * 0.45);
	blob *= guard_x * guard_y;
	// thins out as the ring grows
	float thin = 1.0 - 0.55 * smoothstep(0.12, 0.85, wave_t);
	float alpha = blob * (0.5 + 0.5 * body) * env * v_near * thin;
	ALBEDO = dust_colour * mix(0.82, 1.05, q.y) * (0.86 + 0.22 * body);
	ALBEDO += cool_glow * v_glow * 0.10 * blob;
	ROUGHNESS = 0.95;
	SPECULAR = 0.04;
	METALLIC = 0.0;
	// camera-facing billboard normal so lights and ambient shade the dust evenly
	NORMAL = vec3(0.0, 0.0, 1.0);
	ALPHA = clamp(alpha * 0.20, 0.0, 0.15);
}
