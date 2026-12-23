# Hanging plants

Paint ivy, climbers and trailing flowers onto walls, railings, ledges, tree trunks and the ground. The plants grow from the area you paint, fall over edges and follow the surface.

![Ivy and bougainvillea hanging from a balcony](../images/hanging-plants.webp)

1. Add something to grow on. Drop a GLB model of a wall or balcony into the scene, or use a tree that is already there.
2. Press **5**, or choose **Hanging plants** in the viewport toolbar.
3. Pick up to six plants.
4. Drag over the surface. The plants grow when you let go.
5. Paint more to extend them, or change a setting to grow them again. **Erase** removes the part you drag over.

**Start new plants** leaves the current ones as they are and begins another group. To change plants later, select them and choose **Edit hanging plants…** in the Inspector.

## Plants

| Plant | How it grows |
| --- | --- |
| English Ivy, Variegated Ivy, Virginia Creeper, Golden Pothos | Climbs walls and hangs over edges |
| Boston Ivy | Climbs and covers walls |
| Star Jasmine | Climbs and hangs, with flowers |
| Creeping Jenny, Bougainvillea, Trailing Petunia, Ivy Geranium | Hangs in long strands, with flowers |

With more than one plant, a slider sets the share of each. Flowering plants have a flower colour.

## Settings

| Setting | What it does |
| --- | --- |
| Brush size | Radius of the painted area. **[** and **]** change it too. |
| Length | How far the strands hang. They stop above the ground. |
| Thickness | How many strands grow. |
| Flowers | How many flowers grow. |
| Leaf size | Scales the leaves and flowers. |
| Uneven ends | 0 gives an even hem. Higher values mix long and short strands. |
| Growth | **Automatic** follows the plant. The other choices make every plant hang, climb or do both. |

**New shape** grows the same plants another way.

## Good to know

- A group is one model. When it is full, your next stroke starts a new group.
- The plants do not follow a wall or tree that you move later. Move both together, or edit the plants to grow them again.
- Strands swing in Play and in web exports. In Unity, Unreal and Godot the leaves flutter in the leaf shader. Blender has no wind.

[Use hanging plants in Three.js](../reference/threejs.md#hanging-plants)
