# Export a scene as an engine project

[Follow the short tutorial](../tutorials/export-a-scene.md)

In **Scene Designer**, stop Play, select a target next to **Export ZIP**, then extract the whole archive to a fresh folder. Game engine and Blender exports are ready-to-open projects. Unity, Unreal and Blender build the scene the first time and save it in their own format. Each archive includes the editable `scene.json` for Studio. These packages are separate from the [single-tree plugins](install.md).

| Target | Open the export | Blueprint behaviour |
| --- | --- | --- |
| Web | Serve the extracted folder over HTTP. | Studio player and keyboard controls. |
| Godot 4.5+ | Import `project.godot` and press F5. | Generated GDScript on the scene root. |
| Unity 6 (experimental) | Add the folder in Unity Hub, open it and press Play. | C# component; works with the Input System package or the legacy Input Manager. |
| Unreal 5.9 (experimental) | Open `TreeGenScene.uproject`. Scenes with wind or Blueprints ask to compile C++ first, which needs Visual Studio. | Blueprint-callable C++ component, not editable Unreal graphs. |
| Blender 5.2+ | Open `TreeGenScene.blend` and choose **Allow Execution**. For 4.3 to 5.1 run `import_scene.py`. | Five seconds of keyframes at 30 fps, up to 500 animated targets. No input, camera switching or wind simulation. |

## Tree LODs in the export

**Tree LOD** in the Inspector controls all procedural trees in a scene:

- **Default · budget** keeps the near mesh budget and Studio billboards. Exports use a single mesh per prototype.
- **Screen pixels** switches between three meshes generated from the same tree. Set the projected height in pixels for each reduction. Hysteresis adds a margin when moving closer, so small camera movements don't repeatedly switch meshes.
- **360° silhouette bake** starts with the screen pixel settings. Click **Bake LODs** to compare ten reductions from 16 directions, measuring branch and alpha-tested leaf coverage separately in 128×128 masks. The bake chooses a pair that doesn't increase either sampled error over the standard reductions and caps each level at 35% more triangles. If necessary it lowers the switch heights to approach the changed-pixel budgets. These are estimates, not guarantees about shaded pixels, moving leaves or every camera angle. Baking is optional, cancellable and undoable. The scene stores the chosen ratios and errors per recipe; preview, Play and export reuse them without another sweep. Changed recipes, quality or pixel budgets need rebaking.
- **Meshlets only** bypasses level swaps and billboards. Studio, WebGL, Unity and Godot use indexed groups of adjacent tree meshlets (up to eight draws per material). Blender imports editable groups. These are conventional meshes, not GPU mesh shaders; groups can cost more draws than ordinary trees. Unreal asks Nanite to rebuild its own clusters on tree static meshes. Use opaque or masked materials and a Nanite-capable project. Props and terrain are unchanged.

For screen pixels and silhouette baking, Web, Godot, Unity and Unreal switch levels at runtime. Blender picks a level at import and keeps all three collections. Plane assets and imported props stay at one level. Custom modes disable automatic mesh LOD generation in the exported Godot project's scene import defaults.

## Add a scene to an existing project

To add a scene to an existing project, use the importer inside the archive. Its `README.txt` has the steps for each engine.

## Lighting, wind and limits

Native exports share static GLB meshes at the chosen quality. In the game targets trees sway as a whole and leaves flutter in a shader. Blender has no wind. Light levels are converted for each engine, and each project opens with its better lighting on: Lumen and Nanite in Unreal, SDFGI with SSIL in Godot, Cycles in Blender, and Forward+ with ambient occlusion in Unity URP. Baked terrain lighting and live shader graphs do not transfer. Unreal needs a material hookup for leaf tint and C++ for runtime LOD switching. See the archive's `README.txt` for setup and limits.

## Painted grass

The sky colour and haze of the scene carry over to every engine.

Unity URP, Godot, Unreal and web projects include grass shaders with Studio’s wind, soil blend and view-based light. Other Unity pipelines keep the imported cutouts. Blender raises its transparent bounce limit so dense grass renders clearly, without wind.

## Rigged models

Rigged GLB models export in a still pose. The original model and Animator settings are in `components.json`, so you can connect the clips in your engine.
