# Import a tree into Godot

Tested with Godot 4.8 in Forward+. [Watch the recording (0:40)](https://youtu.be/A_GRCrj6N7k)

1. Copy `plugins/godot/addons/treegen` from the [engine kit](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.17.3/TreeGen-Engines.zip) into `res://addons/treegen`. Enable **TreeGen Studio** under **Project Settings → Plugins**.
2. Drop `Oak.treegen` into the project and instantiate the imported **PackedScene**. Add a camera and a light. Move the camera away to check the LOD switch.
3. Add an **Area3D** and assign it to **Wind Area** on the tree root. Set the wind force magnitude to 2. Rotate the area or its wind source to turn the wind.

![Mobile oak in Godot Forward+](../images/screens/godot.webp)

## Check your import

The foliage responds to the area. Without the assignment the tree uses the wind settings from Studio.

[More fixes](../reference/troubleshooting.md) · [Material settings and tests](plugins.md#godot) · [Export a whole scene](scene-projects.md)
