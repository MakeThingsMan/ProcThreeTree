# Troubleshooting

## Leaves look grey or sparse

Compare the same seed, detail preset and camera first. In Unity, use Linear colour space. Use sRGB only for albedo and keep vertex tint, normal and ORM values linear. Check sky reflections, ambient light and exposure before changing the leaf colour. A Mobile tree uses fewer, larger leaf cards than the full one. [Compare the levels](../guides/levels.md)

## An OBJ has rectangular leaves

The standalone OBJ contains geometry only. Use **Model + materials**, extract all the files together and check that the leaf opacity image drives an alpha cutout. Try a threshold of 0.43 and double-sided rendering.

## There is no wind

Use an engine plugin and a flexible plant. Check the strength in Studio, then the direction and speed of the source. In Unreal, check World Position Offset and the shared collection. Bind a Wind Zone in Unity or assign the Area3D in Godot. Static formats have no live wind, and Blender imports static meshes.

## Nanite downloaded a .treegen file

Unreal builds the Nanite data itself. Import the file with the plugin enabled, save the Static Mesh and check Nanite visualization on supported hardware. The source keeps full geometry and a full fallback, which takes more storage.

## The editor cannot reach Studio

Use the complete kit and keep the terminal open. Close duplicate Studio tabs, reopen from the correct editor menu and wait for generation to finish. The address should start with `http://127.0.0.1:47831/` and end with your editor’s name.

## An exported scene asks to compile in Unreal

Scenes with wind or Blueprints include C++. Install Visual Studio with the C++ game workload, then open the project again. Scenes without them open without compiling.

## The web export is a blank page

Browsers block the player when you open `index.html` as a file. Serve the extracted folder over HTTP.

## Studio will not start

Studio needs WebGL2. Turn on hardware acceleration in the browser settings and reload.

## Still stuck?

[Open an issue](https://github.com/SamG-Coder/ProcThreeTree/issues) with the saved recipe, your browser or engine version and a screenshot.
