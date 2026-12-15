# Blueprints

A Blueprint is a graph of events, actions and values that runs while the scene plays. Attach one to any tree, prop, light, camera or empty. [Start with the tutorial](../tutorials/first-blueprint.md)

![The Blueprint editor with the timed switch example](../images/blueprint-editor.webp)

## The editor

Select an object, open **Blueprint** in the Inspector and choose **New blueprint** or **Edit graph**. Pick a node on the left to add it. Drag between matching ports to connect them. Right-click a port to unlink it. Drag to pan, scroll to zoom and press **Home** to see everything. **Apply** saves the graph as a scene asset that other objects can share.

**New from…** starts with an example: Blank, Spin, Blink light, Timed switch or Random turn.

## Events

| Node | Runs |
| --- | --- |
| Start | Once, on the first frame of Play |
| Tick | Every frame |
| Key pressed / released / held | On a physical key code such as `KeyW`, `ArrowUp` or `Space` |
| On timer | When a named timer fires |
| Enter state / Exit state | When a state machine changes |
| Custom event | When another object sends it |

## Actions

| Node | Does |
| --- | --- |
| Branch | Follows **then** or **else**. Zero is false, any other number is true. |
| Set variable | Stores a number. Variables start at 0 and belong to one object. |
| Set transform / Add to transform | Changes position, rotation or scale on one axis, in metres, radians or scale factor |
| Set visible / Toggle visibility | Shows or hides a target |
| Start timer / Stop timer | Runs once or repeats. A repeating timer fires at most once per frame, and Pause freezes it. |
| Set state | Changes the state, then queues Exit and Enter |
| Send event | Calls matching Custom event nodes on a target and passes a number |

## Values

Number, Time, Delta time, Is key held, Get variable, Get transform, Is visible, Timer active, Is in state, Event value, Compare, **Math** (add, subtract, multiply, divide, min, max, modulo), **Function** (sin, cos, abs, floor, round, sqrt, negate, not) and **Seeded random**.

Multiply by **Delta time** for a rate per second. Seeded random repeats the same sequence each time you press Play. **Shared seed** gives every object the same draws. **Per object** varies them.

## Limits

A scene holds up to 128 graphs of up to 128 nodes. Connections cannot loop. Use Tick and a variable to repeat something.

## In the engines

Unity, Unreal and Godot run every node as generated C#, C++ or GDScript. Blender bakes five seconds without keyboard input. [Scene exports](../engines/scene-projects.md)
