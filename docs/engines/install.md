# Install the engine plugins

The plugins import `.treegen` files with mesh LODs, materials, wind and optional collision.

1. [Download the complete engine kit](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.21.0/TreeGen-Engines.zip) and extract it to a permanent folder. It holds all four plugins, the offline editor and the local server.
2. Follow the page for your engine:
   - [Unity](unity.md)
   - [Unreal Engine and Nanite](unreal.md)
   - [Godot](godot.md)
   - [Blender](blender.md)
   - [GIANTS Engine (Farming Simulator 25)](giants.md)
3. Export your own tree with **Export → Engine plugins**, or [download the sample oak](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.21.0/TreeGen-Oak.zip).

Importing a file works without the server. To pull edits from an open Studio tab, set up the [live bridge](live-bridge.md).

## Which route do I need?

| You have | Use |
| --- | --- |
| One tree or plant | The plugin for your engine |
| A whole scene | [Export a scene](scene-projects.md). It opens as its own project and needs no plugin. |
| Another 3D tool | [GLB, FBX, OBJ and other formats](formats.md) |
