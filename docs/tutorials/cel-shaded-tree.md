# Build a cel-shaded canopy

Use the shader graph to turn an oak into an anime tree, then export the result.

1. Open an [English Oak at seed 42](https://samg-coder.github.io/ProcThreeTree/?view=shader&species=English+Oak&seed=42), or choose **Workspace → Shader graph** on any tree. Select **Anime**. Drag the preview to orbit.
2. In **Vertices**, change the radius on **Canopy light** to group nearby leaves. Try three or five **Leaf bands**.
3. Select **Foliage palette** to set the shadow, midtone and highlight colours. Click **Original** to compare.
4. Choose **Apply style** and export a GLB. **Export → Misc → Shader graph** saves the editable JSON and GLSL.

![The foliage and bark palettes connected to vertex tint beside the live oak preview](../images/screens/shader-graph.webp)

## Try a realistic graph

Choose **Realism** for a lit oak. Change **Sky visibility → Density** to adjust interior shading and switch between **Daylight** and **Backlight** to check the leaves. [Download the oak project](../files/woodland-oak.json) · [Compare the original and shaded tree](../images/screens/woodland-daylight.webp) · [Inspect the graph](../images/screens/woodland-graph.webp)

![English Oak, Japanese Maple and Scots Pine before and after the Anime graph](../images/screens/anime-canopy.webp)

## Next

- [Shader graph reference](../guides/shader-graph.md)
- [All nine styles reloaded from GLB](../images/screens/shader-examples.webp)
