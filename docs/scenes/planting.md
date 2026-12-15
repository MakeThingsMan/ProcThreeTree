# Planting brushes

Paint a mix of trees with rules for spacing, slope and ground.

1. Select one or more trees in **Project** or the Hierarchy.
2. Open **Plant trees** in the Inspector and choose **From selection**.
3. Name the brush and set a weight for each species.
4. Choose **Plant** and drag over the terrain. **Erase** removes planted trees.
5. **Save** keeps the settings with the scene.

## Settings

| Setting | What it does |
| --- | --- |
| Placement | **Instanced** shares one prefab and draws in batches. **Normal · independent** gives every tree its own recipe. Use it for a few hero trees. |
| Stroke seed | **Repeatable** places the same trees along the same stroke on unchanged ground. |
| Tree variants | 0 keeps each prefab’s seed. 1 to 16 grows a pool of different trees and reuses it. |
| Leaf tint A / B, Tint mix | Multiplies leaves by a random colour between the two. |
| Ground layer | Plants only on one painted material. |

The remaining fields limit spacing, scale, rotation, elevation and slope.

## Scatter rocks

Right-click the ground and choose **Rock…** for one stone, or **Scatter rocks…** for a group. Set the count, radius, spacing and size variation. Each batch shares one model and follows the slope. [Rock presets](../library/rocks.md)
