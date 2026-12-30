uniform vec4 tint : source_color = vec4(1.0);
uniform sampler2D paint : source_color, hint_default_white, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D bumps : hint_normal, filter_linear_mipmap_anisotropic, repeat_enable;
uniform float bump_strength = 0.0;
uniform vec4 glow : source_color = vec4(0.0);
uniform sampler2D glow_map : source_color, hint_default_white, filter_linear_mipmap, repeat_enable;
uniform float glow_energy = 0.0;
uniform bool vertex_paint = false;
// 0 for anything that moves: the grain is fixed in the world.
uniform float grain = 1.0;
// Windows and lanterns of a lived-in building light up at night. They are known by the colours the builders painted them.
uniform float lamps = 0.0;

varying vec3 world;

void vertex() {
	world = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	if (!vertex_paint) {
		COLOR = vec4(1.0);
	}
}

void fragment() {
	vec3 raw = tint.rgb * texture(paint, UV).rgb * COLOR.rgb;
	vec3 c = house_palette(raw);
	if (grain > 0.0) {
		c = house_grain(c, world, grain);
	}
	ALBEDO = c;
	ROUGHNESS = HOUSE_ROUGHNESS;
	SPECULAR = HOUSE_SPECULAR;
	RIM = HOUSE_RIM;
	RIM_TINT = 0.6;
	if (bump_strength > 0.0) {
		NORMAL_MAP = texture(bumps, UV).rgb;
		NORMAL_MAP_DEPTH = bump_strength;
	}
	EMISSION = glow.rgb * texture(glow_map, UV).rgb * glow_energy * mix(0.7, 1.15, night_share);
	if (lamps > 0.0) {
		float pane = step(raw.r * 1.9, raw.b) * step(raw.g * 1.35, raw.b) * step(0.045, raw.b) * step(raw.b, 0.17);
		float flame = step(0.55, raw.r) * step(raw.g, raw.r * 0.62) * step(raw.r * 0.44, raw.g) * step(raw.b, raw.r * 0.25);
		// One room in four sleeps. Warm amber window glow (capped so bloom never blows windows out to harsh white).
		float awake = step(0.25, hash31(floor(world / 2.4)));
		EMISSION += lamps * night_share * (vec3(0.92, 0.42, 0.10) * pane * awake * 0.45 + vec3(0.95, 0.44, 0.12) * flame * 1.15);
	}
}
