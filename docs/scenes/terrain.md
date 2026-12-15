# Terrain and grass

Shape, paint and cover the ground from the toolbar in the viewport. Select **Terrain** in the Hierarchy to change its size.

## Brushes

Press **1** to shape the land, **2** to paint the ground, **3** for grass and **4** for trees, or use the same buttons in the viewport toolbar.

| Brush | Effect |
| --- | --- |
| Raise, Lower | Move the surface up or down. |
| Smooth | Even out sharp changes. |
| Flatten | Pull the ground to a set height. |
| Bumps | Add small random bumps. |
| Stamp | Press a greyscale PNG or JPEG into the ground. |
| Crumble | Let steep slopes slump. |
| Rain wear | Wear channels as if water had run over it. |
| Ground material | Apply Grass, Dirt, Rock, Sand or Leaf litter. |
| Grass: Paint, Erase | Add or remove grass. |

**Size** goes from 1 to 128 m. The **[** and **]** keys change it too. **Strength** sets how much each pass changes and **Soft edge** how it fades. Press **Esc** to finish. Each stroke is one undo step. Trees stay on the surface as you sculpt.

## Size and chunks

Under **Terrain dimensions**:

- **Chunk width** and **Samples** set the size and the resolution. **Resample terrain** applies them and keeps the current shape.
- **Join chunk** adds an equal-sized chunk on the side chosen in **Join edge**. Neighbours share height and material samples, so edits cross the seam.
- **Remove chunk** deletes the chunk selected in **Chunk centre**.

## Painted grass

Paint as much as you like. There is no limit on grass. Scenes store a painted mask, so a million plants add about 200 KB to the file, and only the cards that matter from the current view are built and drawn. Distant plants thin out and the rest widen to cover the ground.

| Setting | Range |
| --- | --- |
| Kind | Meadows, lawns and grass species, up to 16 per scene. Sets a sensible thickness |
| Thickness | 0.05 to 60 plants per m² |
| Height | 10 to 400% |

Grass reacts to wind zones in Play. It exports to every engine target. Unity URP, Godot, Unreal and the web player get matching grass shaders with wind and soil blending. Blender shows the same cutouts, without wind. Exported files hold up to 600,000 cards. Beyond that, plants are thinned evenly and widened. [Scene exports](../engines/scene-projects.md)

For a repeating ground material instead, use [Grass tiles](../guides/grass.md).

## Roots on uneven ground

Open **Root fitting** and turn on **Live terrain & props** to fit surface roots to the ground and nearby props. Select trees and choose **Bake / refit** to keep the fitted shape. Live fitting covers up to 32 different fits at once, and one bake covers up to 64 selected trees.

[Tutorial: sculpt terrain and paint grass](../tutorials/terrain-and-grass.md)
