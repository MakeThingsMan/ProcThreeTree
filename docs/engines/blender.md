# Import a tree into Blender

Tested with Blender 5.2.1. The add-on imports editable meshes. [Watch the recording (0:40)](https://youtu.be/q_VGgTOiThQ)

1. In Preferences → Add-ons, use **Install from Disk** and select `plugins/blender/treegen.py` from the [engine kit](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.25.0/TreeGen-Engines.zip). Enable TreeGen Studio.
2. Use **File → Import → TreeGen** to load `Oak.treegen` or `Oak.ptt`. For a full mesh, import `OakNanite.treegen`.
3. Expand the tree root in the Outliner. Inspect the bark and leaf materials, UVs and **Tree tint**. Lower mesh levels start hidden. Save as a `.blend`.

![Full oak rendered in Blender Cycles](../images/screens/blender.webp)

## Check your import

The sample has six packed maps. Blender keeps the tree static and stores the wind weights in the **Tree wind** attribute.

## Start the bridge with Blender

The [live bridge](live-bridge.md) needs a small local server. The add-on can run it for you, so no terminal stays open.

1. Install Node.js 20 or newer and extract the complete engine kit to a permanent folder.
2. In Preferences → Add-ons → TreeGen Studio, set **Engine kit folder** to the folder that contains `scripts` and `dist`.
3. Switch on **Start the Studio bridge with Blender**. It is off by default. Or press **Start bridge** in the TreeGen sidebar when you need it.

The server stops when Blender closes or when you press **Stop bridge**. A bridge that already runs is used as it is and never stopped. Set **Node.js program** only if the add-on cannot find Node.js.

[More fixes](../reference/troubleshooting.md) · [BlenderCLI and tests](plugins.md#blender) · [Export a whole scene](scene-projects.md)
