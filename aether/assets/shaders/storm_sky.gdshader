shader_type spatial;
render_mode unshaded, blend_mix, cull_disabled, depth_draw_never, shadows_disabled, fog_disabled;

// A large dark boiling cloud disc overhead, lit from inside by the lightning. UV 0..1 across a plane.

instance uniform float t = 0.0;       // 0..1 across the effect's life
instance uniform float power = 1.0;
instance uniform float variant = 0.0;

uniform vec3 cloud_dark : source_color = vec3(0.014, 0.017, 0.028);
uniform vec3 cloud_lit : source_color = vec3(0.52, 0.66, 1.0);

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
	for (int i = 0; i < 5; i++) {
		acc += noise2(p) * amp;
		p = mat2(vec2(0.8, 0.6), vec2(-0.6, 0.8)) * p * 2.05 + vec2(11.3, 7.7);
		amp *= 0.5;
	}
	return acc;
}

float flash_curve(float x) {
	float f = exp(-pow((x - 0.045) / 0.028, 2.0));
	f += 0.9 * exp(-pow((x - 0.125) / 0.022, 2.0));
	f += 0.75 * exp(-pow((x - 0.24) / 0.03, 2.0));
	f += 0.55 * exp(-pow((x - 0.40) / 0.045, 2.0));
	return clamp(f, 0.0, 1.6);
}

void vertex() {
	v_p = UV * 2.0 - 1.0;
}

void fragment() {
	vec2 c = v_p;
	float r = length(c);
	float ang = atan(c.y, c.x);
	// swirling storm: inner rings turn faster, slowly churning
	float swirl = ang + (1.0 - r) * 2.1 + TIME * 0.14;
	vec2 sp = vec2(cos(swirl), sin(swirl)) * r;
	float n = fbm(sp * 3.1 + variant);
	float n2 = fbm(sp * 6.4 - vec2(TIME * 0.09, variant * 3.0));
	float density = n * 0.64 + n2 * 0.36;
	float fade_in = smoothstep(0.0, 0.09, t);
	float fade_out = 1.0 - smoothstep(0.62, 1.0, t);
	float env = fade_in * fade_out;
	float edge = smoothstep(1.02, 0.6, r + (density - 0.5) * 0.45);
	float flash = flash_curve(t) * power;
	// bright veins coiled inside the cloud mass
	float veins = pow(clamp((density - 0.56) / 0.26, 0.0, 1.0), 2.2);
	float flick = 0.72 + 0.28 * sin(TIME * 36.0 + r * 26.0);
	float lit = flash * (veins * 1.9 * flick + density * 0.22);
	vec3 col = mix(cloud_dark, cloud_lit, clamp(lit, 0.0, 1.0) * 0.7) + cloud_lit * veins * flash * flick * 0.55;
	ALBEDO = col;
	ALPHA = clamp((0.52 + 0.48 * density) * edge * env * min(1.0, 0.62 + 0.38 * power), 0.0, 1.0);
}
