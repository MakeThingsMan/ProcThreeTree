# Export your first tree

Start with an English Oak, choose how much detail to keep and take it into your project. You need a browser with WebGL2. Nothing is uploaded: Studio builds the tree on your computer.

[Open the oak in Studio](https://samg-coder.github.io/ProcThreeTree/?species=English+Oak&seed=413)

![English Oak with the Shape inspector open](../images/screens/studio.webp)

## 1. Save the shape

The link opens seed 413. Change the height under **Shape → Trunk**. Natural growth adds shoots as the tree gets taller and keeps leaves near their preset size. Choose **Save** for an editable JSON recipe. **Open** restores it later.

## 2. Choose the geometry

Open **LODs**, select **Game** and set three mesh levels. Click a level to preview it.

![Game preset and three mesh levels in the LOD inspector](../images/screens/levels.webp)

Scroll to **Collision → Trunk + limbs** to add capsules. Adjust sway and flutter under **Scene → Shader wind**.

## 3. Export the model

![Studio export menu with Engine plugins and Unreal Nanite](../images/screens/export.webp)

| You want | Choose | File |
| --- | --- | --- |
| A tree for Unity, Unreal or Godot with wind and LODs | **Export → Engine plugins** | `.treegen` |
| A full-resolution Nanite source | **Export → Unreal Nanite** | `.treegen` |
| A textured model for any 3D tool | **Export → 3D model · Binary** | GLB |
| An OBJ with textures | **Export → Model + materials** | OBJ ZIP |

## Check the result

The sample oak has 216,384 triangles at full detail and 11,496 at the first Mobile level. An edited recipe gives different counts. If the colours or leaves look wrong in your engine, see [Troubleshooting](../reference/troubleshooting.md).

**Prefer a ready-made test?** [Download the sample oak](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.19.0/TreeGen-Oak.zip). It includes a three-level Mobile tree, the Nanite source, a recipe, OBJ and FBX.

## Next

- [Install the engine plugins](../engines/install.md)
- [Build your first scene](first-scene.md)
- [Compare every export format](../engines/formats.md)
