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
uniform float aurora : hint_range(0.0, 1.0) = 0.0;
uniform vec3 sun_way = vec3(0.0, 1.0, 0.0);
uniform vec3 sun_color : source_color = vec3(1.0, 0.9, 0.7);
uniform vec3 moon_way = vec3(0.0, -1.0, 0.0);
uniform vec3 moon_color : source_color = vec3(0.86, 0.92, 1.0);
// Angular radius in radians: the real moon has 0.0045.
uniform float moon_size = 0.12;
uniform float moon_glow = 0.0;
uniform sampler2D noise_tex : repeat_enable, filter_linear_mipmap;

float cloud_fbm(vec2 p) {
	return texture(noise_tex, p).r * 0.55 + texture(noise_tex, p * 2.3 + 0.3).r * 0.28 + texture(noise_tex, p * 5.1 + 0.7).r * 0.17;
}

float star_layer(vec3 d, float cells, float rarity) {
	vec3 p = d * cells;
	vec3 cell = floor(p);
	float s = fract(sin(dot(cell, vec3(12.99, 78.23, 37.71))) * 43758.5);
	float dotted = smoothstep(0.42, 0.08, length(fract(p) - 0.5));
	return step(rarity, s) * dotted * (0.55 + 0.45 * sin(TIME * (1.0 + s * 4.0) + s * 900.0)) * (0.35 + 0.65 * fract(s * 311.0));
}

// xyz colour, w how much of the sky behind it is hidden.
vec4 moon(vec3 d) {
	float angle = acos(clamp(dot(d, moon_way), -1.0, 1.0));
	float q = angle / moon_size;
	vec3 halo = moon_color * (exp(-angle * 7.0) * 0.34 + exp(-max(0.0, q - 1.0) * 3.2) * 0.3) * moon_glow;
	if (q > 1.0) {
		return vec4(halo, 0.0);
	}
	vec3 side = normalize(cross(moon_way, vec3(0.0, 1.0, 0.001)));
	vec3 top = cross(side, moon_way);
	vec2 p = vec2(dot(d, side), dot(d, top)) / sin(moon_size);
	vec3 n = vec3(p, sqrt(max(0.0, 1.0 - dot(p, p))));
	// Seas, then craters with a bright rim: two sizes, laid on the sphere so that they thin out toward the edge.
	vec2 uv = p * (1.0 + 0.32 * dot(p, p));
	float seas = smoothstep(0.42, 0.62, cloud_fbm(uv * 0.09 + 0.31));
	float relief = 0.0;
	for (int i = 0; i < 2; i++) {
		float scale = i == 0 ? 3.2 : 7.0;
		vec2 g = uv * scale + 13.7;
		vec2 id = floor(g);
		vec2 h = fract(sin(vec2(dot(id, vec2(127.1, 311.7)), dot(id, vec2(269.5, 183.3)))) * 43758.5);
		float r = 0.16 + 0.22 * h.x;
		float c = length(fract(g) - 0.5 - (h - 0.5) * 0.4) / r;
		relief += (smoothstep(0.75, 1.0, c) * smoothstep(1.35, 1.0, c) * 0.35 - smoothstep(0.95, 0.4, c) * 0.2) * step(0.35, h.y) / float(i + 1);
	}
	float light = 0.62 + 0.38 * clamp(dot(n, normalize(vec3(-0.45, 0.35, 0.82))), 0.0, 1.0);
	vec3 face = moon_color * (mix(1.0, 0.68, seas) + relief) * light;
	float edge = smoothstep(1.0, 0.985, q);
	return vec4(halo * (1.0 - edge) + face * edge * (0.25 + 1.35 * moon_glow), edge * (0.25 + 0.75 * moon_glow));
}

void sky() {
	vec3 d = EYEDIR;
	float up = clamp(d.y, 0.0, 1.0);
	vec3 col = mix(horizon, zenith, pow(up, 0.48));
	col = mix(col, ground, smoothstep(0.0, -0.12, d.y));
	float sun = max(0.0, dot(d, sun_way));
	float risen = smoothstep(-0.1, 0.06, sun_way.y);
	// Light gathers around a low sun, wide and soft.
	col += sun_color * risen * (pow(sun, 5.0) * 0.16 + pow(sun, 60.0) * 0.45);
	col += sun_color * risen * pow(sun, 3.0) * (1.0 - up) * (1.0 - smoothstep(0.05, 0.4, sun_way.y)) * 0.35;
	col += sun_color * smoothstep(0.9992, 0.9997, sun) * 14.0 * step(0.0, d.y) * risen;
	if (d.y > 0.0) {
		vec4 disc = moon(d);
		if (stars > 0.0) {
			float veil = 1.0 - disc.a;
			float low = smoothstep(0.02, 0.3, d.y);
			col += (vec3(0.8, 0.88, 1.0) * star_layer(d, 120.0, 0.985) * 1.5 + vec3(1.0, 0.86, 0.72) * star_layer(d.zxy, 210.0, 0.975) * 0.7) * stars * low * veil;
			// The river of stars.
			float river = exp(-pow(dot(d, normalize(vec3(0.5, 0.35, 0.78))) * 3.2, 2.0));
			float dust = cloud_fbm(d.xz * 0.5 + d.y * 0.3);
			col += mix(vec3(0.2, 0.26, 0.5), vec3(0.5, 0.36, 0.55), dust) * river * smoothstep(0.35, 0.8, dust) * 0.34 * stars * low * veil;
		}
		if (aurora > 0.0) {
			vec2 q = d.xz / (d.y + 0.22);
			float curtain = 0.0;
			for (int i = 0; i < 3; i++) {
				float bend = q.y * (0.6 + 0.2 * float(i)) + (texture(noise_tex, vec2(q.x * 0.045 + TIME * 0.0016, 0.17 + 0.23 * float(i))).r - 0.5) * 5.0;
				float rays = texture(noise_tex, vec2(q.x * 0.6 + float(i) * 0.4, TIME * 0.004)).r;
				curtain += exp(-abs(bend + 1.1 - float(i) * 0.8) * 2.6) * mix(0.35, 1.0, rays);
			}
			col += mix(vec3(0.12, 0.95, 0.6), vec3(0.6, 0.3, 1.0), smoothstep(0.15, 0.75, d.y)) * curtain * aurora * 0.34 * smoothstep(0.04, 0.3, d.y);
		}
		col = mix(col, disc.rgb, disc.a) + disc.rgb * (1.0 - disc.a);

		vec2 p = d.xz / (d.y + 0.14) * 0.055;
		vec2 drift = vec2(TIME * 0.0009, TIME * 0.0004);
		vec3 lamp = sun_way.y > 0.0 ? sun_way : moon_way;
		vec3 lamp_color = sun_way.y > 0.0 ? sun_color * risen : moon_color * moon_glow * 0.5;
		float toward = max(0.0, dot(d, lamp));
		// Large slow billows, broken up at the edges.
		float density = cloud_fbm(p + drift) * 0.8 + texture(noise_tex, p * 0.37 + drift * 0.5).r * 0.2;
		float shade = cloud_fbm(p + drift + lamp.xz * 0.014) * 0.8 + texture(noise_tex, p * 0.37 + drift * 0.5 + lamp.xz * 0.02).r * 0.2;
		float cover = smoothstep(0.74 - cloud_cover * 0.42, 0.92 - cloud_cover * 0.34, density) * smoothstep(0.015, 0.2, d.y);
		float body = smoothstep(0.2, 0.9, cover);
		vec3 lit = mix(cloud_lit, cloud_dark, clamp(body * 0.55 - (density - shade) * 5.0, 0.0, 1.0));
		// Thin edges in front of the light glow.
		lit += lamp_color * (pow(toward, 9.0) * 0.45 + pow(toward, 40.0) * (1.0 - body) * 1.1);
		col = mix(col, lit, cover * 0.88);
		// High silk.
		float silk = texture(noise_tex, d.xz / (d.y + 0.3) * vec2(0.05, 0.19) + drift * 0.6).r;
		col = mix(col, cloud_lit + lamp_color * pow(toward, 6.0) * 0.25, smoothstep(0.52, 0.85, silk) * 0.3 * smoothstep(0.08, 0.35, d.y) * (1.0 - cover));

		if (rift > 0.0) {
			// The tear: a jagged wound across the sky with light bleeding out of it.
			vec2 q = d.xz / (d.y + 0.25);
			float seam = abs(q.x * 0.55 + (cloud_fbm(q * 0.09 + 0.2) - 0.5) * 2.4);
			float width = 0.02 + 0.13 * rift;
			float wound = 1.0 - smoothstep(width * 0.25, width, seam);
			float halo = exp(-seam * (9.0 - 5.0 * rift));
			float reach = smoothstep(2.6 * rift + 0.2, 0.0, abs(q.y));
			float churn = texture(noise_tex, q * 0.3 + vec2(TIME * 0.01, 0.0)).r;
			col = mix(col, vec3(0.02, 0.0, 0.03), wound * reach);
			col += rift_color * (halo * 0.9 + wound * smoothstep(0.55, 0.75, churn) * 5.0) * reach * rift;
		}
	}
	COLOR = col;
}
