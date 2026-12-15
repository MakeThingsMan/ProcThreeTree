// Painted Scene Designer grass: the wind, soil blend and view-biased light of Studio's
// grass on the cutouts baked into Ground.glb. UV2 holds height in metres and soil red.
// CUSTOM0 holds soil green and blue.
shader_type spatial;
render_mode cull_disabled;

uniform sampler2D albedo_map : source_color, filter_linear_mipmap_anisotropic;
uniform float tree_grass_time = 0.0;
uniform int zone_count = 0;
uniform vec4 zones[8];
uniform vec4 gusts[8];
varying vec3 soil;
varying vec3 facing;
varying float rise;

void vertex() {
	vec3 site = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	vec2 push = vec2(0.0);
	for (int i = 0; i < zone_count; i++) {
		vec3 offset = site - zones[i].xyz;
		float weight = zones[i].w > 0.0 ? max(0.0, 1.0 - length(offset) / zones[i].w) : 1.0;
		vec2 wind = zones[i].w > 0.0 ? normalize(offset.xz + vec2(0.0001)) * length(gusts[i].xy) : gusts[i].xy;
		float pulse = sin(dot(site.xz, vec2(0.83, 0.41)) + tree_grass_time * gusts[i].w * 2.0);
		float flutter = sin(7.0 * tree_grass_time + site.z * 12.0) * gusts[i].z;
		push += wind * weight * UV2.x * (0.11 + 0.06 * pulse + 0.016 * flutter);
	}
	VERTEX.xz += push;
	soil = vec3(UV2.y, CUSTOM0.xy);
	rise = UV2.x > 0.0 ? 1.0 : 0.0;
	facing = (VIEW_MATRIX * MODEL_MATRIX * vec4(NORMAL, 0.0)).xyz;
}

void fragment() {
	vec4 base = texture(albedo_map, UV);
	// Averaged mips thin the blades out. Restore their coverage with distance.
	float level = textureQueryLod(albedo_map, UV).y;
	if (base.a * (1.0 + max(0.0, level) * 0.25) < 0.43) {
		discard;
	}
	vec3 color = base.rgb * COLOR.rgb;
	// Blades grow out of the colour of the ground and melt back into it with distance.
	float up = clamp(rise, 0.0, 1.0);
	float far = smoothstep(14.0, 90.0, length(VERTEX));
	color = mix(color, soil * 0.8, 0.82 * pow(1.0 - up, 1.5) * (1.0 - far));
	ALBEDO = mix(color, soil * mix(0.62, 1.02, up), 0.34 * far);
	// The same normal on both faces, leaning towards the viewer.
	NORMAL = normalize(mix(normalize(facing), VIEW, 0.23));
	ROUGHNESS = 0.94;
	SPECULAR = 0.0;
}

void light() {
	vec3 through = vec3(1.0);
	if (LIGHT_IS_DIRECTIONAL) {
		through += vec3(0.72, 0.53, 0.22) * rise * pow(max(0.0, dot(-VIEW, LIGHT)), 3.0);
	}
	DIFFUSE_LIGHT += max(0.0, dot(NORMAL, LIGHT)) * ATTENUATION * LIGHT_COLOR / PI * through;
}
