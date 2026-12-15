# Sculpt terrain and paint grass

Shape the ground, join a second chunk, then fill it with grass.

1. Open [Scene Designer](https://samg-coder.github.io/ProcThreeTree/?view=scene) and select **Terrain** in the Hierarchy.
2. Under **Sculpt & paint terrain**, choose **Raise**. Set **Radius** to 12 and drag out a ridge. Use **Smooth** where it looks sharp.
3. Choose **Hydraulic** and drag over the slope to wear channels into it. **Thermal** lets steep faces slump.
4. Choose **Paint**, pick **Dirt** as the material and draw a path.

![Terrain with a painted path and layered grass](../images/painted-grass.webp)

## Paint grass

1. Choose **Grass** and pick a **Grass type**.
2. Leave **Patches / m²** at 24 and drag over the ground. Raise the density for a lawn, or change **Scale** for taller growth.
3. Switch type and paint over the edges to mix species.
4. Choose **Erase grass** to clear the path.

The seed fixes where each patch falls, so the field looks the same every time you open it. **New seed** gives a different layout for the next strokes.

## Join another chunk

Under **Terrain dimensions**, pick a side in **Join edge** and choose **Join chunk**. The new chunk shares its height and materials along the edge, so a brush stroke can cross the seam.

## Next

- [Every terrain and grass setting](../scenes/terrain.md)
- [Plant trees with a brush](../scenes/planting.md)
