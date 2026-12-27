shader_type sky;
render_mode use_half_res_pass;

uniform vec3 zenith : source_color = vec3(0.12, 0.3, 0.62);
uniform vec3 horizon : source_color = vec3(0.86, 0.72, 0.55);
uniform vec3 ground : source_color = vec3(0.12, 0.14, 0.17);
uniform vec3 cloud_lit : source_color = vec3(1.0, 0.93, 0.83);
uniform vec3 cloud_dark : source_color = vec3(0.38, 0.42, 0.54);
uniform vec3 rift_color : source_color = vec3(1.0, 0.25, 0.1);
uniform float cloud_cover : hint_range(0.0, 1.0) = 0.45;
uniform float rift : hint_range(0.0, 1.0) = 0.0;
uniform float stars : hint_range(0.0, 1.0) = 0.0;
uniform sampler2D noise_tex : repeat_enable, filter_linear_mipmap;

float cloud_fbm(vec2 p) {
	return texture(noise_tex, p).r * 0.55 + texture(noise_tex, p * 2.3 + 0.3).r * 0.28 + texture(noise_tex, p * 5.1 + 0.7).r * 0.17;
}

void sky() {
	vec3 d = EYEDIR;
	float up = clamp(d.y, 0.0, 1.0);
	vec3 col = mix(horizon, zenith, pow(up, 0.48));
	col = mix(col, ground, smoothstep(0.0, -0.12, d.y));
	float sun = 0.0;
	if (LIGHT0_ENABLED) {
		sun = max(0.0, dot(d, LIGHT0_DIRECTION));
		col += LIGHT0_COLOR * (pow(sun, 6.0) * 0.14 + pow(sun, 90.0) * 0.5);
		col += LIGHT0_COLOR * smoothstep(0.9994, 0.9998, sun) * 14.0 * step(0.0, d.y);
	}
	if (stars > 0.0 && d.y > 0.0) {
		vec3 cell = floor(d * 190.0);
		float s = fract(sin(dot(cell, vec3(12.99, 78.23, 37.71))) * 43758.5);
		col += vec3(0.8, 0.88, 1.0) * step(0.9975, s) * stars * smoothstep(0.05, 0.4, d.y);
	}
	if (d.y > 0.0) {
		vec2 p = d.xz / (d.y + 0.14) * 0.055;
		vec2 drift = vec2(TIME * 0.0009, TIME * 0.0004);
		float density = cloud_fbm(p + drift);
		float shade = cloud_fbm(p + drift + LIGHT0_DIRECTION.xz * 0.012);
		float cover = smoothstep(0.74 - cloud_cover * 0.42, 0.9 - cloud_cover * 0.36, density) * smoothstep(0.015, 0.16, d.y);
		vec3 lit = mix(cloud_dark, cloud_lit, clamp(0.5 + (density - shade) * 5.0, 0.0, 1.0));
		col = mix(col, lit + LIGHT0_COLOR * pow(sun, 12.0) * 0.35, cover * 0.92);
		if (rift > 0.0) {
			// The tear: a jagged wound across the sky with light bleeding out of it.
			vec2 q = d.xz / (d.y + 0.25);
			float seam = abs(q.x * 0.55 + (cloud_fbm(q * 0.09 + 0.2) - 0.5) * 2.4);
			float width = 0.02 + 0.13 * rift;
			float body = 1.0 - smoothstep(width * 0.25, width, seam);
			float halo = exp(-seam * (9.0 - 5.0 * rift));
			float reach = smoothstep(2.6 * rift + 0.2, 0.0, abs(q.y));
			float churn = texture(noise_tex, q * 0.3 + vec2(TIME * 0.01, 0.0)).r;
			col = mix(col, vec3(0.02, 0.0, 0.03), body * reach);
			col += rift_color * (halo * 0.9 + body * smoothstep(0.55, 0.75, churn) * 5.0) * reach * rift;
		}
	}
	COLOR = col;
}
