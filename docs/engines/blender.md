# Import a tree into Blender

Tested with Blender 5.2.1. The add-on imports editable meshes. [Watch the recording (0:40)](https://youtu.be/q_VGgTOiThQ)

1. In Preferences → Add-ons, use **Install from Disk** and select `plugins/blender/treegen.py` from the [engine kit](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.17.0/TreeGen-Engines.zip). Enable TreeGen Studio.
2. Use **File → Import → TreeGen** to load `Oak.treegen` or `Oak.ptt`. For a full mesh, import `OakNanite.treegen`.
3. Expand the tree root in the Outliner. Inspect the bark and leaf materials, UVs and **Tree tint**. Lower mesh levels start hidden. Save as a `.blend`.

![Full oak rendered in Blender Cycles](../images/screens/blender.webp)

## Check your import

The sample has six packed maps. Blender keeps the tree static and stores the wind weights in the **Tree wind** attribute.

[More fixes](../reference/troubleshooting.md) · [BlenderCLI and tests](plugins.md#blender) · [Export a whole scene](scene-projects.md)
