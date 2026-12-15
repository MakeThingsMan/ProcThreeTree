# Terrain and grass

Select **Terrain** in the Hierarchy to sculpt, paint and extend the ground.

## Brushes

| Brush | Effect |
| --- | --- |
| Raise, Lower | Move the surface up or down. |
| Smooth | Even out sharp changes. |
| Flatten | Pull the ground to a set height. |
| Noise | Add small random bumps. |
| Stamp | Press a greyscale PNG or JPEG into the ground. |
| Thermal | Let steep slopes slump. |
| Hydraulic | Wear channels as if water had run over it. |
| Paint | Apply Grass, Dirt, Rock, Sand or Leaf litter. |
| Grass, Erase grass | Add or remove grass patches. |

**Radius** goes from 1 to 128 m. **Strength** sets how much each pass changes and **Falloff** how softly the edge fades. Press **Esc** to finish. Each stroke is one undo step. Trees stay on the surface as you sculpt.

## Size and chunks

Under **Terrain dimensions**:

- **Chunk width** and **Samples** set the size and the resolution. **Resample terrain** applies them and keeps the current shape.
- **Join chunk** adds an equal-sized chunk on the side chosen in **Join edge**. Neighbours share height and material samples, so edits cross the seam.
- **Remove chunk** deletes the chunk selected in **Chunk centre**.

## Painted grass

Grass is drawn as batches of layered cutouts rather than separate blades, so a field stays light to draw.

| Setting | Range |
| --- | --- |
| Patches / m² | 0.01 to 100 |
| Scale | 0.1 to 4 |
| Seed | Same seed and stroke, same layout |

Grass reacts to wind zones in Play. It exports to every engine target. Unity URP, Godot and Unreal get matching grass shaders with wind and soil blending. Blender and the web player show the same cutouts, without the engine shader. [Scene exports](../engines/scene-projects.md)

For a repeating ground material instead, use [Grass tiles](../guides/grass.md).

## Roots on uneven ground

Open **Root fitting** and turn on **Live terrain & props** to fit surface roots to the ground and nearby props. Select trees and choose **Bake / refit** to keep the fitted shape. Live fitting covers up to 32 different fits at once, and one bake covers up to 64 selected trees.

[Tutorial: sculpt terrain and paint grass](../tutorials/terrain-and-grass.md)
