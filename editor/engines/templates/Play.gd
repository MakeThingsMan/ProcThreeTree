extends Node3D

const KEYS = KEY_CODES
var Clock := 0.0
var Delta := 0.0
var budget := 0
var first := true
var data: Dictionary
var items: Array
var nodes: Array[Node3D] = []
var actors: Array[int] = []
var winds: Array[int] = []
var trees: Array[int] = []
var levels := {}
var variables := {}
var memo := {}
var grass := {}
var foliage := {}
var tinted := {}
var timers := {}
var modes := {}
var streams := {}
var queue := []
var Payload := 0.0
var held := {}
var down := {}
var up := {}

# Leaves flutter in their own shader. It also lets the sun through and drops the sky sheen,
# which would turn them grey.
func dress_leaves(node: Node) -> void:
	if node is MeshInstance3D:
		for i in node.mesh.get_surface_count():
			var source = node.mesh.surface_get_material(i)
			if not source is BaseMaterial3D or source.resource_name != "leaf":
				continue
			if not foliage.has(source):
				var material := ShaderMaterial.new()
				material.shader = load("res://Leaf.gdshader")
				material.set_shader_parameter("tint", source.albedo_color)
				material.set_shader_parameter("albedo_map", source.albedo_texture)
				material.set_shader_parameter("normal_map", source.normal_texture)
				material.set_shader_parameter("orm_map", source.roughness_texture)
				foliage[source] = material
			node.set_surface_override_material(i, foliage[source])
	for child in node.get_children():
		dress_leaves(child)

# The imported cutouts work without this. The shader adds Studio's wind and soil blend.
func plant_grass(node: Node) -> void:
	if node is MeshInstance3D and node.name.begins_with("Grass"):
		var source = node.mesh.surface_get_material(0)
		var texture: Texture2D = source.albedo_texture if source is BaseMaterial3D else null
		if texture:
			if not grass.has(texture):
				var material := ShaderMaterial.new()
				material.shader = load("res://Grass.gdshader")
				material.set_shader_parameter("albedo_map", texture)
				grass[texture] = material
			node.material_override = grass[texture]
		node.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		# Import LODs would merge the separate cards.
		node.lod_bias = 128.0
	for child in node.get_children():
		plant_grass(child)

func blow_grass() -> void:
	var zones: Array[Vector4] = []
	var gusts: Array[Vector4] = []
	for i in winds:
		if zones.size() == 8 or not nodes[i].visible:
			continue
		var zone: Dictionary = items[i].wind
		var yaw := Read(i, 4)
		zones.append(Vector4(Read(i, 0), Read(i, 1), Read(i, 2), zone.radius * Read(i, 6) if zone.mode == "sphere" else 0.0))
		gusts.append(Vector4(cos(yaw) * zone.strength, -sin(yaw) * zone.strength, zone.flutter, zone.pulse))
	var count := zones.size()
	zones.resize(8)
	gusts.resize(8)
	for material in grass.values() + foliage.values() + tinted.values():
		material.set_shader_parameter("tree_grass_time", Clock)
		material.set_shader_parameter("zone_count", count)
		material.set_shader_parameter("zones", zones)
		material.set_shader_parameter("gusts", gusts)

func _ready():
	dress_leaves(self)
	plant_grass($Ground)
	data = JSON.parse_string(FileAccess.get_file_as_string("res://manifest.json"))
	items = data.items
	for i in items.size():
		nodes.append(get_node("Item%d" % i))
		if Graph(i) >= 0:
			actors.append(i)
			variables[i] = {}
			timers[i] = {}
			modes[i] = {}
			streams[i] = {}
		if items[i].kind == "wind":
			winds.append(i)
		if items[i].kind == "tree":
			trees.append(i)
			if items[i].has("lod"):
				levels[i] = -1
			if items[i].has("tint"):
				var tint: Array = items[i].tint
				for mesh in nodes[i].find_children("*", "MeshInstance3D", true, false):
					if not str(mesh.name).ends_with(" leaf"):
						continue
					var mat = mesh.get_active_material(0)
					if mat is ShaderMaterial:
						# Trees that share a colour share a material.
						var key := str(mat.get_instance_id(), tint)
						if not tinted.has(key):
							var copy: ShaderMaterial = mat.duplicate()
							copy.set_shader_parameter("tint", Color(tint[0], tint[1], tint[2]).linear_to_srgb())
							tinted[key] = copy
						mesh.material_override = tinted[key]

func update_levels(camera: Camera3D):
	var pixels := get_viewport().get_visible_rect().size.y
	for i in levels:
		var node := nodes[int(i)]
		if not node.visible:
			continue
		var lod: Dictionary = items[i].lod
		var span := camera.size
		if camera.projection == Camera3D.PROJECTION_PERSPECTIVE:
			var depth := -camera.to_local(node.global_position).z
			span = 2.0 * maxf(camera.near, depth) * tan(deg_to_rad(camera.fov) * 0.5)
		var h: float = pixels * lod.height * node.scale.y / span
		var old: int = levels[i]
		var band: float = 1.0 + lod.hysteresis / 100.0
		var level := 0
		if h < lod.high * (band if old > 0 else 1.0):
			level = 2 if h < lod.low * (band if old > 1 else 1.0) else 1
		if old != level:
			levels[i] = level
			var model := node.get_node("Model")
			for j in 3:
				model.get_child(j).visible = j == level

func _input(event):
	if event is InputEventKey and not event.echo:
		var key := KEYS.find(event.physical_keycode if event.physical_keycode else event.keycode)
		if key < 0:
			return
		if event.pressed and not held.has(key):
			down[key] = true
			held[key] = true
		elif not event.pressed and held.erase(key):
			up[key] = true

func _notification(what):
	if what == NOTIFICATION_APPLICATION_FOCUS_OUT:
		held.clear()
		up.clear()
		down.clear()

func Graph(who: int) -> int:
	return int(items[who].graph)

func Held(key: int) -> bool:
	return held.has(key)

func Read(who: int, channel: int) -> float:
	return items[who].pose[channel]

func Variable(who: int, slot: int) -> float:
	return variables[who].get(slot, 0.0)

func Store(who: int, slot: int, value: float, next: int) -> int:
	if budget >= 0:
		variables[who][slot] = value
	return next

func Write(who: int, channel: int, value: float, add: int, next: int) -> int:
	if budget < 0:
		return -1
	var p: Array = items[who].pose
	if add:
		value += p[channel]
	var node := nodes[who]
	if channel == 9:
		node.visible = value != 0.0
		p[channel] = float(node.visible)
	elif channel < 3:
		p[channel] = clampf(value, -16384.0, 16384.0)
		node.position = Vector3(p[0], p[1], p[2])
	else:
		p[channel] = fmod(value, TAU) if channel < 6 else clampf(value, 0.01, 100.0)
		var size := Vector3.ONE if node is Camera3D or node is Light3D else Vector3(p[6], p[7], p[8])
		node.basis = Basis.from_euler(Vector3(p[3], p[4], p[5]), EULER_ORDER_XYZ) * Basis.from_scale(size)
	return next

func V(who: int, pc: int) -> float:
	if not memo.has(pc):
		budget -= 1
		if budget < 0:
			return 0.0
		var result := Step(who, pc)
		memo[pc] = result if is_finite(result) and absf(result) <= 1e9 else 0.0
	return memo[pc]

# Timers, states and events follow Studio's runtime step for step: the same order,
# work limit and random sequence. Signals wait in a queue until the sending chain ends.
func Armed(who: int, timer: int) -> bool:
	return timers[who].has(timer)

func Disarm(who: int, timer: int, next: int) -> int:
	timers[who].erase(timer)
	return next

func Arm(who: int, timer: int, seconds: float, repeat: int, next: int) -> int:
	if budget < 0:
		return -1
	if not seconds > 0.0:
		return Disarm(who, timer, next)
	timers[who][timer] = [seconds, seconds, repeat != 0]
	return next

func post(who: int, kind: int, signal_id: int, value: float) -> void:
	if budget > 0 and Graph(who) >= 0:
		queue.append([who, kind, signal_id, value])

func Send(who: int, signal_id: int, value: float, next: int) -> int:
	post(who, 8, signal_id, value)
	return next

func InState(who: int, machine: int, state: int) -> bool:
	return modes[who].get(machine, -1) == state

func Shift(who: int, machine: int, state: int, next: int) -> int:
	var previous: int = modes[who].get(machine, -1)
	if previous != state:
		modes[who][machine] = state
		if previous >= 0:
			post(who, 7, previous, 0.0)
		post(who, 6, state, 0.0)
	return next

# Mulberry32 in unsigned 32-bit arithmetic.
func Draw(who: int, node: int, seed_value: int, shared: int, low: float, high: float) -> float:
	const MASK := 0xffffffff
	var n: int = seed_value & MASK
	if streams[who].has(node):
		n = streams[who][node]
	elif not shared:
		for c in String(items[who].id).to_utf8_buffer():
			n = ((n ^ c) * 16777619) & MASK
	n = (n + 0x6d2b79f5) & MASK
	streams[who][node] = n
	n = ((n ^ (n >> 15)) * (n | 1)) & MASK
	n ^= (n + (((n ^ (n >> 7)) * (n | 61)) & MASK)) & MASK
	return low + (n ^ (n >> 14)) / 4294967296.0 * (high - low)

func run(who: int, pc: int) -> void:
	while pc >= 0:
		budget -= 1
		if budget < 0:
			return
		memo.clear()
		pc = int(Step(who, pc))

func flush() -> void:
	var i := 0
	while i < queue.size() and budget > 0:
		var message: Array = queue[i]
		Payload = message[3]
		for trigger in data.programs[Graph(message[0])].triggers:
			if int(trigger.event) == message[1] and int(trigger.signal) == message[2] and budget > 0:
				run(message[0], int(trigger.pc))
		i += 1
	queue.clear()
	Payload = 0.0

func advance_timers() -> void:
	for who in actors:
		for timer in timers[who].keys():
			budget -= 1
			if budget < 0:
				return
			var t: Array = timers[who][timer]
			t[1] -= Delta
			if t[1] > 1e-12 or Delta <= 0.0:
				continue
			# One trigger per frame, keeping the phase of the next deadline.
			if t[2]:
				t[1] = t[0] + fmod(minf(0.0, t[1]), t[0])
				if t[1] < 1e-12:
					t[1] = t[0]
			else:
				timers[who].erase(timer)
			post(who, 5, timer, 0.0)
	flush()

func dispatch(starting: bool):
	for who in actors:
		for trigger in data.programs[Graph(who)].triggers:
			var code := int(trigger.event)
			if code >= 5 or (code == 0) != starting:
				continue
			budget -= 1
			if budget < 0:
				return
			if code >= 2 and not [down, up, held][code - 2].has(int(trigger.key)):
				continue
			run(who, int(trigger.pc))
			flush()

func sway():
	if winds.is_empty():
		return
	blow_grass()
	var zones := []
	for i in winds:
		if nodes[i].visible and zones.size() < 8:
			zones.append(i)
	for tree in trees:
		var pos := nodes[tree].position
		var phase := Clock * 1.7 + pos.x * 0.17 + pos.z * 0.11
		var flow := Vector2.ZERO
		for i in zones:
			var zone: Dictionary = items[i].wind
			var force: float = zone.strength
			if zone.mode == "sphere":
				force *= 1.0 - smoothstep(0.0, zone.radius * Read(i, 6), pos.distance_to(nodes[i].position))
			if zone.pulse > 0:
				force *= 1.0 + 0.24 * sin(Clock * zone.pulse + phase)
			flow += Vector2.from_angle(-Read(i, 4)) * force * (sin(phase) + 0.1 * zone.flutter * sin(phase * 4.0))
		var axis := nodes[tree].basis.orthonormalized().inverse() * Vector3(flow.y, 0, -flow.x)
		nodes[tree].get_node("Model").basis = Basis.from_euler(axis * 0.025)

func _process(dt: float):
	Delta = minf(dt, 0.1)
	Clock += Delta
	budget = 200000
	if first:
		dispatch(true)
		first = false
	advance_timers()
	dispatch(false)
	down.clear()
	up.clear()
	var active := int(data.camera)
	var camera: Camera3D = nodes[active] if active >= 0 and nodes[active].visible else $EditorView
	if not camera.current:
		camera.make_current()
	update_levels(camera)
	sway()
