# Build your first scene

Place trees on sculpted ground, light them and walk through the result. Scene Designer runs in the browser and saves one editable project.

1. Choose **Scene Designer** at the top of Studio, or [open an empty scene](https://samg-coder.github.io/ProcThreeTree/?view=scene).
2. In **Project**, open **Asset Library** and click a tree, then click the ground wherever you want one. Each gets its own turn and size. Press **Esc** to stop, or drag a tree in instead.
3. Press **W** to move, **E** to rotate and **R** to scale. Drag with the right mouse button to look around, or hold it and fly with **W A S D**. Press **F** to frame the selection.
4. Press **1** to shape the land and drag on the ground to make a hill. Trees follow the surface.
5. Select **Scene** in the Hierarchy. Under **Environment**, lower **Sun intensity** and turn **Sun azimuth** until the light rakes across the ground.

![A scene with trees on sculpted terrain in Scene Designer](../images/scene-designer.webp)

## Add a camera and press Play

1. Choose **Create → Camera**, then use **Align to view** in the Inspector to match what you see.
2. Choose **Create → Directional wind**. Rotate its Y axis to aim it.
3. Press **Play**. The scene runs from the active camera and the trees sway. **Stop** returns every object to where it was.

## Save it

**Save** downloads the scene as one JSON file. Studio also keeps a recovery copy in your browser.

## Next

- [Sculpt terrain and paint grass](terrain-and-grass.md)
- [Make objects move with Blueprints](first-blueprint.md)
- [Export the scene to an engine](export-a-scene.md)
