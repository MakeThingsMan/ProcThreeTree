# Quality and tree LODs

Balance detail and speed for the whole scene. Select **Scene** and open **Play & quality**.

| Preset | Tree detail | Textures | Near meshes | Shadow map |
| --- | ---: | ---: | ---: | ---: |
| Mobile | 3% | 128 px | 8 | Off |
| Low | 6% | 128 px | 32 | 512 px |
| Medium | 12% | 256 px | 80 | 2048 px |
| High | 25% | 512 px | 160 | 2048 px |
| Epic | 50% | 1024 px | 320 | 4096 px |

Changing any value switches the preset to Custom.

## Tree LOD

| Transitions | How it works |
| --- | --- |
| Default · budget | The nearest trees use full meshes up to the near mesh budget. The rest are billboards. |
| Screen pixels | Switches between three meshes by the tree’s height on screen. Hysteresis stops flicker when the camera hovers near a switch. |
| 360° silhouette bake | Compares ten reductions from 16 directions and keeps the pair that changes the outline least. Choose **Bake LODs**. |
| Meshlets only | No swaps and no billboards. Meshes are drawn in small groups. |

A silhouette bake is stored per recipe and reused by Play and export. Change the recipe, quality or pixel budget and it needs baking again. The results are estimates from sampled angles. They do not cover shading or moving leaves.

Web, Godot, Unity and Unreal switch levels at runtime. Blender picks a level at import and keeps all three collections. [Scene exports](../engines/scene-projects.md)
