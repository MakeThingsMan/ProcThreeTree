# Import a tree into Unreal Engine

Tested with Unreal Engine 5.9, DX12 and Shader Model 6. [Watch the recording (0:40)](https://youtu.be/COUlEY3nes8)

1. Copy `plugins/unreal/TreeGen` from the [engine kit](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.16.0/TreeGen-Engines.zip) into `<Project>/Plugins/TreeGen`. Rebuild the C++ Editor target and enable **TreeGen Studio**.
2. In the Content Browser, import `OakNanite.treegen` or your own **Unreal Nanite** export. Save the mesh and its dependencies. Keep the wind collection at `/Game/TreeGen/MPC_TreeGen`.
3. Open the Static Mesh Editor and check **Enable Nanite Support**. Place a **Wind Directional Source** in the level and change its speed from 0 to 2. Keep World Position Offset enabled on foliage instances.

![Nanite mesh in the Base Color pass](../images/screens/unreal.webp)

## Check your import

The sample builds from 216,384 triangles. Check Nanite visualization to confirm it is active. Use the regular **Engine plugins** export for authored mesh LODs.

- **Nanite downloaded a `.treegen` file:** that is expected. Unreal builds the Nanite data on import.
- **No wind:** check World Position Offset and the shared collection.

[More fixes](../reference/troubleshooting.md) · [Material settings and tests](plugins.md#unreal) · [Export a whole scene](scene-projects.md)
