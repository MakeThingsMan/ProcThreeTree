# Place 100 trees in four editors

Watch the same grove built in Unity, Unreal Engine, Godot and Blender, then reproduce it.

[![The Unity, Unreal Engine, Godot and Blender viewports showing the same grove](../images/screens/grove.webp)](https://youtu.be/YPlR0Tr0738)

[Watch the comparison (1:24)](https://youtu.be/YPlR0Tr0738)

| Recording | Shows |
| --- | --- |
| [Unity 6.6 (0:40)](https://youtu.be/30V00_FTOcY) | LOD Group and Wind Zone |
| [Unreal Engine 5.9 (0:40)](https://youtu.be/COUlEY3nes8) | Nanite Triangles and wind speed |
| [Godot 4.8 (0:40)](https://youtu.be/A_GRCrj6N7k) | PackedScene and Area3D wind |
| [Blender 5.2 (0:40)](https://youtu.be/q_VGgTOiThQ) | Linked meshes and wind shape keys |

The recordings use 14 oaks, 21 birches, 13 maples and 52 spruces. The plugins import the trees. A script in each editor reads the same positions from `Planting.csv`. Cameras and lighting differ between editors.

## Reproduce the first row

1. [Download TreeGen-Grove.zip (163 MiB)](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.7.0/TreeGen-Grove.zip). It contains four Studio projects, Game and Nanite sources, the ground, the placement and camera files and `Autumn-Grove.blend`.
2. Import the Game trees, or use the Nanite sources in Unreal. Place the meadow at the origin.
3. Set the first oak’s uniform scale to 1.08, then use the position and rotation for your editor:

| Editor | Position | Rotation |
| --- | --- | --- |
| Unity | (−4.8, 0.0916, 0.4) m | Y 9.167° |
| Unreal | (−480, −40, 9.16) cm | Z 9.167° |
| Godot | (−4.8, 0.0916, −0.4) m | Y −0.16 rad |
| Blender | (−4.8, 0.4, 0.0916) m | Z −0.16 rad |

The archive’s README gives the conversions for all 100 rows. In Blender, open the supplied scene and play frames 1–480.

## Next

- [Install the plugins](../engines/install.md)
- [Share textures between LODs in one GLB](../engines/shared-lods.md)
