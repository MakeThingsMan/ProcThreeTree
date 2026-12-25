# Bark and leaf materials

## Paint bark and leaves

[Open Mesh Paint](https://samg-coder.github.io/ProcThreeTree/?view=paint&v=2.25.0) or select **Paint** in Mesh. Choose the surface according to where you want a stroke to appear.

| Surface | Where the stroke appears |
| --- | --- |
| 3D Mesh | Only on the visible parts of the selected bark or leaf layer. Use this for a highlight on one side of the crown. |
| 2D Bark | Everywhere the bark tile repeats. Use this to change the grain across the tree. |
| 2D Leaves | On every leaf that uses the painted part of the atlas. Transparent cutouts stay transparent. |

1. Choose a layer and colour. Try Airbrush for a soft highlight, Mixer to pick up existing pigment or Smudge to drag it. Use **[** and **]** to resize the brush.
2. In 3D, hold **Space** and drag to orbit. Painting from another angle starts a new projection. To erase, blur or smudge an earlier stroke, select its layer and click the camera button to return to its view.
3. In 2D, adjust relief and inspect the generated normal, height, roughness and ambient occlusion maps. Switch back to colour to paint.
4. Choose **Done**, then save the project as JSON to keep the layers. Large painted projects may not fit in a share link.

**Flatten & optimize UVs** previews the transparent overrides without deleting layers. Static GLB, glTF and packaged OBJ exports bake the visible projections automatically. The atlas is limited to 4096 pixels per side for each target. Fine leaf edges may look different after baking. Rigs and instanced scenes do not include projected paint.

## Inspect bark and foliage

[Compare the first 101 procedural leaf shapes and botanical references](foliage.md). Tree presets include species-specific leaf card proportions, margins and venation. Older saved recipes retain their own colours.

![Bark close-ups of oak, spruce, birch, gum, palm and beech](../images/bark.webp)

*Top row — English Oak, Blue Spruce and Silver Birch. Bottom row — River Red Gum, Coconut Palm and European Beech.*

[Open an English Oak in the bark view](https://samg-coder.github.io/ProcThreeTree/?view=bark) or select **Material → Bark → Inspect bark** on any tree. The camera centres on the lower trunk. Orbit around it, then lower the sun to see the shadows inside the furrows. Press **F** to frame the whole tree.

| Control | Effect |
| --- | --- |
| Surface | Choose one of 25 patterns, from smooth bark to ironbark. |
| Bark scale | Change the spacing of the pattern and the corresponding trunk ridges while reusing the maps. |
| Pattern scale and groove depth | Control the size of the pattern and the depth of ridges on supported surfaces. |
| Grain lean | Slant the grain around a stem. |
| Loose strips and peel lift | Add attached strips of bark and change how far their tips stand out on peeling surfaces. |
| Rough base | Set the fraction of the trunk that retains mature bark. Use 1 to carry it to the top. |
| Young bark and twig smoothness | Tint new growth and soften the surface of small branches. |
| Weathering | Fade exposed fibres and vary staining around the roots. |
| Lichen | Control the coverage of pale-edged colonies. Set it to zero for clean bark. |
| Branch scars | Increase the number and size of healed sockets. Ringed bark omits these. |
| Bark relief | Adjust the normal strength and apparent depth of cracks at close range. |
| Bark map size | Choose **Auto** to follow the shared texture size, or set 256 to 2048 independently. |

The furrowed and plate finishes use the same seeded ridges for trunk displacement and PBR detail. Smaller chips and pores come from the maps. The [Rainbow Eucalyptus](https://samg-coder.github.io/ProcThreeTree/?view=bark&species=Rainbow+Eucalyptus) adds vertical bands of colour as successive bark layers peel away. Older recipes render with the updated bark.

![Twenty-five generated bark colour maps at a shared seed](../images/bark-families.webp)

Open **Material → Bark structure** to adjust the controls supported by the selected surface. **Restore species bark** keeps your leaf edits. For an example with raised strips, inspect [Paperbark Maple](https://samg-coder.github.io/ProcThreeTree/?view=bark&species=Paperbark+Maple).

Trees with a sawn trunk, dead stubs or broken branches also have **Material → Cut wood**, with a **Wood colour** and **Weathering** of their own. [Cut a trunk](shape.md#cut-the-trunk)

### Leaf designer

For autumn foliage, open **Material → Foliage** on an English Oak and set **Autumn progress** to 60%. The upper and outer leaves turn gold in patches before taking on the **Late colour**. Lower it to 0% to restore the original leaves. The same seed keeps the branches, leaf positions and wind unchanged.

These controls are available on broadleaf profiles. Save a recipe or export a GLB to keep the result. The leaf texture gets paler as the colour moves into the mesh, so import both the texture and vertex colours. An OBJ reader that ignores vertex colours will miss the patchwork. The seasonal preview under **Effects** stays temporary.

Open [Workspace → Settings](https://samg-coder.github.io/ProcThreeTree/?view=settings) or **Export → Foliage settings** to store default opacity for pines and other trees. Both start at 100%. For existing projects with blended leaves, turn on **Always export leaves at 100% (MASK)** to force cutout foliage in GLB, glTF and engine plugin files. [Foliage settings and Godot import results](../library/conifers.md#foliage-opacity)

1. Open **Material → Foliage** and choose a **Leaf source** from the 612 trees and shrubs, or choose a general **Profile**. The tree keeps its branching, leaf colour and bark. **Restore native leaf profile** returns the blade and arrangement to the original species.
2. Expand **Leaf shape and edge**. Try lobes on Japanese Maple, paired leaflets on Silver Wattle or needle bundles on Radiata Pine. Available sliders follow the profile.
3. Under **Arrangement and growth**, change the spacing and choose alternate, opposite, whorled or spiral growth. Curl, twist, folding and cupping affect the mesh. Try **Leaf maturity** on Lancewood.
4. Under **Veins and finish**, change vein direction and width, colour variation or blemishes. Bark and leaf roughness are independent. Underside tint and transmission use the live shader and do not bake into ordinary PBR maps.
5. Choose **Flowers, fruit and cones → Growth** for a separate accent. Adjust colour, frequency and size. Choose **Leaves only** to remove the accent or **As grown** to return to the preset.

![Bark colour and normals followed by leaf colour and normals](../images/maps.webp)

**Material** offers 25 bark types and 33 foliage profiles. Tune weathering, relief, veins, blemishes and roughness. Each quadrant of the leaf atlas varies shape, colour and wear. Select a map to inspect it and download a PNG. The **Flame**, **Redbud**, **Raceme**, **Magnolia**, **Floss**, **Brush** and **Silk** profiles share the atlas between foliage and flowers. Adjust **Leaf colour** and **Flower colour** independently.

**Export → PBR textures** includes the recipe, three maps each for bark, leaves and any cut wood, and a grayscale **bark-height.png**. Bright pixels represent raised bark. Albedo stores colour, normal stores tangent-space detail and ORM packs ambient occlusion, roughness and metallic into red, green and blue. With mipmaps, 2048px bark and 512px foliage use about 68 MiB of GPU memory. Setting both to 2048px uses about 128 MiB before geometry or impostors.

## How bark is generated

[![Previous and current English Oak bark rendered under the same side light](../images/bark-comparison.webp)](https://samg-coder.github.io/ProcThreeTree/?view=bark)

*English Oak under the same side light, with the previous bark on the left and the current bark on the right.*

[Inspect bark up close](https://samg-coder.github.io/ProcThreeTree/?view=bark) and move the sun across the trunk. The grain bends around old branch scars, chipped ridges catch the light and lichen grows in patches. Every detail comes from the seed and material controls. Increase bark resolution independently of the foliage and export the height map for use in another renderer.

## Branch collars

[![Same oak fork before and after adding the procedural collar](../images/junction.webp)](https://samg-coder.github.io/ProcThreeTree/?view=join)

*Same English Oak and camera. The previous branch intersection is on the left. On the right, the wood flares out of the trunk and the grain turns into the limb.*

[Inspect the join](https://samg-coder.github.io/ProcThreeTree/?view=join) and orbit around the branch. The generator fits extra rings to the existing trunk triangles and blends normals and bark coordinates across the collar. In Studio the wood stays in a single draw call. This is a visual blend with overlapping surfaces, not a watertight mesh.

**Static GLB and glTF trees** bake branch and root joins into a second bark material, **Bark collars**. Keep its second UV set (`TEXCOORD_1`) when importing. The original repeating bark UVs (`TEXCOORD_0`) are unchanged. The extra draw and texture maps let ordinary viewers show the blend without Studio's shader. Close-ups can look softer than the live preview, and the bake does not reproduce view-dependent bark relief.

**Skeletal trees, instanced forests, Scene Designer trees and shared multi-scene LOD files** keep their existing draw counts instead. TreeGen exports the trunk UVs and blend weight in the custom `_JOINT` attribute (U, V, weight), separate from skeleton indices. Importers need a compatible shader to show the blend in these files. For a standard viewer, export a static tree instead.
