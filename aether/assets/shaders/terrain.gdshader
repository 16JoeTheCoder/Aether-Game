shader_type spatial;
// Island ground: vertex colour picks the biome tint, alpha carries the Ash Rift weight. Slope decides turf or rock.

#include "surface_detail.gdshaderinc"

uniform sampler2D grain : repeat_enable, filter_linear_mipmap_anisotropic;
uniform sampler2D grain_normal : hint_normal, repeat_enable, filter_linear_mipmap_anisotropic;
uniform float rift_heat = 1.0;
uniform float wetness = 0.0;

varying vec3 world;
varying vec3 world_normal;

void vertex() {
	world = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	world_normal = NORMAL;
}

float tri(vec3 p, vec3 w) {
	return texture(grain, p.zy).r * w.x + texture(grain, p.xz).r * w.y + texture(grain, p.xy).r * w.z;
}

void fragment() {
	vec3 n = normalize(world_normal);
	vec3 w = pow(abs(n), vec3(5.0));
	w /= w.x + w.y + w.z;
	float macro = texture(grain, world.xz * 0.0045).r;
	float mid = tri(world * 0.045, w);
	float near = tri(world * 0.31, w);
	float slope = 1.0 - n.y;
	float rock = smoothstep(0.14, 0.3, slope + (mid - 0.5) * 0.22);

	vec3 c = COLOR.rgb;
	vec3 turf = c * mix(0.62, 1.32, near) * mix(0.78, 1.2, macro);
	turf = mix(turf, turf * vec3(1.22, 1.06, 0.7), smoothstep(0.52, 0.75, macro) * 0.7);
	// Rock shows warped sediment bands.
	float band = sin((world.y + (mid - 0.5) * 9.0) * 1.7) * 0.5 + 0.5;
	vec3 cliff = c * mix(0.55, 1.15, band * 0.55 + near * 0.45) * mix(0.8, 1.15, macro);
	vec3 base = mix(turf, cliff, rock);

	float shore = smoothstep(1.6, -1.2, world.y);
	base *= mix(1.0, 0.55, clamp(shore + wetness * (1.0 - rock), 0.0, 1.0));

	vec2 uv = world.xz * 0.16;
	vec3 t1 = texture(grain_normal, uv).xyz * 2.0 - 1.0;
	vec3 t2 = texture(grain_normal, world.xz * 0.027 + 0.37).xyz * 2.0 - 1.0;
	vec3 side = texture(grain_normal, vec2(world.x + world.z, world.y) * 0.11).xyz * 2.0 - 1.0;
	vec3 bumped = normalize(n + vec3(t1.x + t2.x, 0.0, t1.y + t2.y) * 0.42 * (1.0 - rock) + (vec3(side.x, side.y, -side.x)) * 0.6 * rock);

	// Fissures in the Ash Rift.
	float ash = COLOR.a;
	float reach = length(VERTEX);
	float crack = abs(texture(grain, world.xz * 0.0065).r - 0.5) + abs(near - 0.5) * 0.02;
	float width = mix(0.007, 0.02, smoothstep(0.45, 0.7, macro));
	float fissure = (1.0 - smoothstep(width * 0.3, width, crack)) * ash * (1.0 - rock * 0.85) * smoothstep(0.42, 0.55, texture(grain, world.zx * 0.0021).r);
	fissure *= mix(1.0, 0.55, smoothstep(150.0, 500.0, reach));
	base = mix(base, vec3(0.02), fissure);

	ALBEDO = base;
	NORMAL = normalize((VIEW_MATRIX * vec4(bumped, 0.0)).xyz);
	ROUGHNESS = mix(mix(0.96, 0.8, rock), 0.28, clamp(shore * 0.8 + wetness * 0.7 * smoothstep(0.55, 0.4, mid), 0.0, 1.0));
	SPECULAR = 0.3;
	AO = mix(0.72, 1.0, near);
	EMISSION = vec3(1.0, 0.2, 0.03) * fissure * 3.5 * rift_heat * (0.75 + 0.25 * sin(TIME * 1.3 + world.x * 0.1));
}
