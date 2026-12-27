shader_type spatial;
// Built things: riveted hull panels (style 0) or weathered masonry (style 1), projected in world space so any box
// or cylinder gets believable seams, wear and grime at the same scale.

#include "surface_detail.gdshaderinc"

uniform vec3 tint : source_color = vec3(0.22, 0.27, 0.34);
uniform vec3 trim : source_color = vec3(1.0, 0.58, 0.22);
uniform int style = 0;
uniform vec2 cell = vec2(2.6, 1.7);
uniform float moss = 0.0;

varying vec3 world;
varying vec3 world_normal;

void vertex() {
	world = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	world_normal = normalize((MODEL_MATRIX * vec4(NORMAL, 0.0)).xyz);
}

void fragment() {
	vec3 a = abs(world_normal);
	vec2 uv = a.y > 0.7 ? world.xz : (a.x > a.z ? world.zy : world.xy);
	vec2 size = a.y > 0.7 ? vec2(cell.x) : cell;
	vec2 grid = uv / size;
	float row = floor(grid.y);
	grid.x += style == 1 ? mod(row, 2.0) * 0.5 : hash31(vec3(row, 3.0, 1.0)) * 0.6;
	vec2 id = floor(grid);
	vec2 f = fract(grid);
	float seed = hash31(vec3(id, 5.0 + float(style)));
	float broad = fbm3(world * 0.35);
	float fine = fbm3(world * 3.4);
	vec2 edge = min(f, 1.0 - f) * size;
	float rim = min(edge.x, edge.y) - (style == 1 ? (fine - 0.5) * 0.09 : 0.0);
	float fade = detail_fade(world, 3.0);
	float groove = 1.0 - smoothstep(0.012, style == 1 ? 0.075 : 0.04, rim);
	float bevel = 1.0 - smoothstep(0.03, 0.12, rim);

	vec3 c = tint * mix(0.72, 1.3, seed) * mix(0.72, 1.22, broad);
	float height = -groove * 0.03 + fine * (style == 1 ? 0.035 : 0.004);
	float rough = style == 1 ? 0.92 : mix(0.5, 0.82, fine);
	float metal = 0.0;
	if (style == 0) {
		// Corner rivets, scraped edges, and a hazard stripe on the odd panel.
		vec2 corner = edge - 0.17;
		float rivet = 1.0 - smoothstep(0.035, 0.05, length(corner));
		height += rivet * 0.02;
		c = mix(c, c * 1.5, rivet);
		float scrape = bevel * smoothstep(0.45, 0.7, fine + broad * 0.25) * (1.0 - groove);
		c = mix(c, vec3(0.62, 0.64, 0.66), scrape * 0.75);
		metal = scrape * 0.6 + 0.15;
		if (seed > 0.93 && a.y < 0.7) {
			float stripe = step(0.5, fract((uv.x + uv.y) * 2.2)) * step(f.y, 0.2);
			c = mix(c, trim * 0.75, stripe * smoothstep(0.3, 0.55, fine + 0.2));
		}
		float run = smoothstep(0.62, 0.8, value_noise(vec3(uv.x * 3.2, uv.y * 0.35, seed * 9.0))) * (1.0 - a.y);
		c *= 1.0 - run * 0.35;
	} else {
		c *= mix(0.75, 1.18, fine);
		float green = moss * smoothstep(0.35, 0.75, broad * 0.8 + world_normal.y * 0.45 + groove * 0.2);
		c = mix(c, vec3(0.13, 0.2, 0.05) * mix(0.7, 1.4, fine), green);
	}
	c *= 1.0 - groove * 0.62 * mix(0.35, 1.0, fade);

	ALBEDO = c;
	ROUGHNESS = rough;
	METALLIC = metal;
	SPECULAR = 0.35;
	AO = 1.0 - groove * 0.5;
	NORMAL = bump_normal(normalize(NORMAL), VERTEX, height * 3.0, fade);
}
