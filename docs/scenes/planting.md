# Planting brushes

Paint a mix of trees with rules for spacing, slope and ground.

1. Click one or more trees in **Project**. Hold **Ctrl** to pick several.
2. Press **4**, or choose **Plant trees** in the viewport toolbar. Studio makes a brush from the trees you picked.
3. Drag over the terrain to plant. **Erase** removes planted trees.
4. Open **More options** to name the brush and set a weight for each species.
5. **Save** keeps the settings with the scene.

## Settings

| Setting | What it does |
| --- | --- |
| Placement | **Instanced** shares one prefab and draws in batches. **Normal · independent** gives every tree its own recipe. Use it for a few hero trees. |
| Stroke seed | **Repeatable** places the same trees along the same stroke on unchanged ground. |
| Tree variants | 0 keeps each prefab’s seed. 1 to 16 grows a pool of different trees and reuses it. |
| Leaf tint A / B, Tint mix | Multiplies leaves by a random colour between the two. |
| Ground layer | Plants only on one painted material. |

**Size**, **Trees per dab** and **Spacing** set how dense a stroke is. The remaining fields limit scale, rotation, elevation and slope.

## Scatter rocks

Right-click the ground and choose **Rock…** for one stone, or **Scatter rocks…** for a group. Set the count, radius, spacing and size variation. Each batch shares one model and follows the slope. [Rock presets](../library/rocks.md)
