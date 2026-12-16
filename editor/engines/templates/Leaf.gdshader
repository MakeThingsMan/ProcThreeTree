// Tree leaves with Studio's flutter. UV2 holds the weight from stem to tip and the phase of
// each leaf. CUSTOM0 holds its flexibility and length in metres.
shader_type spatial;
render_mode cull_disabled;

uniform vec4 tint : source_color = vec4(1.0);
uniform sampler2D albedo_map : source_color, filter_linear_mipmap_anisotropic;
uniform sampler2D normal_map : hint_normal, filter_linear_mipmap_anisotropic;
uniform sampler2D orm_map : filter_linear_mipmap_anisotropic;
uniform float tree_grass_time = 0.0;
uniform int zone_count = 0;
uniform vec4 zones[8];
uniform vec4 gusts[8];

void vertex() {
	vec3 origin = MODEL_MATRIX[3].xyz;
	float offset = origin.x * 0.17 + origin.z * 0.11;
	vec2 flow = vec2(0.0);
	float loose = 0.0;
	for (int i = 0; i < zone_count; i++) {
		float force = zones[i].w > 0.0 ? 1.0 - smoothstep(0.0, zones[i].w, distance(zones[i].xyz, origin)) : 1.0;
		force *= 1.0 + 0.24 * sin(tree_grass_time * gusts[i].w + offset);
		flow += gusts[i].xy * force;
		loose += gusts[i].z * length(gusts[i].xy) * force;
	}
	float speed = length(flow);
	if (speed > 0.00001) {
		float phase = 6.283185 * UV2.y + offset;
		float turn = tree_grass_time * (8.0 + CUSTOM0.x * 7.0);
		float tip = UV2.x * UV2.x * CUSTOM0.y * min(2.0, speed) * min(2.0, loose / speed) * (0.055 + 0.13 * CUSTOM0.x);
		float wave = sin(turn + phase) + 0.34 * sin(turn * 1.71 + 2.71 * phase);
		vec2 way = flow / speed;
		float gust = 0.78 + 0.27 * sin(tree_grass_time * 1.72 + offset + dot(VERTEX.xz, vec2(0.35, 0.22)));
		vec3 bend = normalize(mat3(MODEL_MATRIX) * NORMAL) * wave + vec3(way.x, 0.35, way.y) * 0.48 * cos(turn + phase);
		VERTEX += inverse(mat3(MODEL_MATRIX)) * (bend * tip * gust);
	}
}

void fragment() {
	vec4 base = texture(albedo_map, UV) * tint;
	vec3 orm = texture(orm_map, UV).rgb;
	ALBEDO = base.rgb * COLOR.rgb;
	ALPHA = base.a;
	ALPHA_SCISSOR_THRESHOLD = 0.43;
	NORMAL_MAP = texture(normal_map, UV).rgb;
	AO = orm.r;
	ROUGHNESS = orm.g;
	METALLIC = orm.b;
	SPECULAR = 0.1;
	// Thin leaves let some of the sun through.
	BACKLIGHT = vec3(0.34, 0.36, 0.28);
}
