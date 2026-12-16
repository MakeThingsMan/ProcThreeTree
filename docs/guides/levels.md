# Levels of detail and export

## Preview and export

For 2D games, open **Export → Textures & images → Sprite & sheet**. Choose a single image, wind animation or directional views. Set the frame resolution, resize filter, style and target engine. [Preview and import the exported sheet](sprites.md).

For wind and interaction, choose [**Export → Skeletal mesh**](https://samg-coder.github.io/ProcThreeTree/?view=rig&species=English+Oak&profile=game&v=2.17.2). Switch to three instances, push one branch and compare it with the others. The download contains one skinned model and an optional wind clip. [Read the skeletal mesh guide](skeletal-wind.md).

Use [**Export → Roblox Studio**](https://samg-coder.github.io/ProcThreeTree/?view=roblox&species=English+Oak) for an individual model. Choose a textured GLB or a blocky RBXMX with editable parts, then check the size in studs in the preview. [See both import workflows](../engines/formats.md#roblox-studio).

Open **Lighting** and try Daylight, Sunset or Dark. Change the sun angle and sky intensity to check surface detail. Use **LODs → Bake & preview** to compare the result with the full mesh. Orbit the camera and move the sun without rebaking. Changing the model or its capture settings automatically refreshes an active impostor preview. The previous capture stays visible while the new one bakes. Select **Mesh** to return or cancel a bake.

[Inspect join](https://samg-coder.github.io/ProcThreeTree/?view=join) in **Material** frames the first fitted branch collar. The control is available on trees that have an eligible main limb. Try moving the sun to a low angle, then compare **Balanced** and **Close-up**.

### Build a set of levels

1. Open [LODs](https://samg-coder.github.io/ProcThreeTree/?view=lod). Pick **Full detail**, **Game** or **Mobile · low poly** under **Geometry preset**. The preset determines the base mesh in both single-model and bundle exports. **Mesh levels** includes LOD 0. Pick one to six. **Final impostor** is optional and adds one extra level.
2. Choose one of the [seven impostor methods](impostors.md) or **Mesh only**. **Full sphere** and **Latitude rows** support cameras below a model. **Advanced impostors** contains the capture, blend, lighting and map export controls.
3. Click any level to preview its geometry. **Below** is the projected tree height as a percentage of the viewport. For example, 20% on a 1080p screen means 216 pixels. Enter descending values or click **Auto balance** to derive switches from the tree's triangle count and number of levels. Editing a value keeps it fixed across tree changes.
4. Enable **Follow camera** and zoom out. **Switch buffer** adds hysteresis to avoid repeated swaps near a boundary. With a 20% switch and an 8% buffer, the higher level returns at 21.6%. Switching is discrete.
5. Choose **Bundle format** and **Export LOD bundle**. The ZIP contains [one GLB with shared textures](../engines/shared-lods.md) or one file per mesh, `lod.json` with screen thresholds, bounds and triangle counts, `recipe.json` with the editor settings, and the selected atlas if enabled. Import the recipe to edit again. Use the [runtime example](../reference/threejs.md#screen-size-lods) to switch levels in Three.js.

### Export a single asset

Focus **Export** and press the down arrow to open the menu. Use the up and down arrows to move between actions, Enter to select one and Escape to return to **Export**. Expand **Misc** for the additional file formats.

**Export → Misc → Leaf transforms** downloads a JSON file of the current tree’s attachment IDs and transforms for each mesh LOD. **Shape → Foliage → Custom leaves** previews a drawn blade or an imported GLB or OBJ. [Read the custom leaves guide](custom-leaves.md) for coordinates, sizing and GLB export.

**Export → Wavefront mesh** writes a single OBJ with normals, UVs and vertex colours. **Model + materials** writes an OBJ ZIP with an MTL, colour and normal textures, leaf opacity and PBR maps. Keep the unzipped files together. OBJ support for vertex colours and transparency varies by importer. **3D model · Binary** writes a GLB and **3D model · JSON** writes a self-contained glTF. FBX and the **Misc** formats USDZ, PLY and STL also use the selected profile’s LOD 0. Use **Export → Viewport** in mesh mode for a transparent PNG.

For an animated tree in Unity, Unreal or Godot, choose **Engine plugins**. For a full source mesh with Nanite enabled on import, choose **Unreal Nanite**. Both actions write `.treegen` files. The Blender add-on also accepts the **Misc → BlenderCLI** `.ptt` format. See [engine setup, wind controls and format limits](../engines/plugins.md).

For fruit, blossoms or whole wildflower patches, export **Close-up · 3D**. [See reloaded models and importer settings](../engines/formats.md). Isolating a shoot changes the viewport and its PNG capture. The model export keeps the full plant.

**Export → Impostor atlas** bakes the current tree if needed and downloads a ZIP. It includes `atlas.json`, `colour.rgba`, `surface.rgba` and two PNG previews. Choose **Output → Packed + PNGs** for individual maps. Load the [raw atlas in Three.js](../reference/threejs.md#rendering-many-trees) to render distant trees without creating their source meshes.

| Control | Action |
| --- | --- |
| Drag / right drag / scroll | Orbit / pan / zoom |
| **F** | Frame the tree |
| **H** | Toggle the sidebars |
| **Ctrl** or **Cmd** + **Z** | Undo a recipe edit |
| **Ctrl** or **Cmd** + **Shift** + **Z** | Redo |

## Choose what to export

| What you need | Editor action | Output |
| --- | --- | --- |
| An editable tree | **Save** | JSON recipe with seed and parameters |
| A static model | **Export → Wavefront mesh**, **Model + materials**, **3D model** or **Autodesk FBX** | OBJ, OBJ + MTL ZIP, GLB, glTF or FBX |
| Other mesh formats | **Export → Misc** | USDZ, PLY or STL |
| [Leaf attachments](custom-leaves.md) | **Export → Misc → Leaf transforms** | JSON with stable IDs, bases, rotations and sizes per mesh LOD |
| [Custom leaves](https://samg-coder.github.io/ProcThreeTree/?species=English+Oak&view=leaves) | **Shape → Foliage → Custom leaves** | Draw a folded blade or import a GLB or OBJ. Export the blade or the tree as GLB. |
| [Unity, Unreal or Godot](../engines/plugins.md) | **Export → Engine plugins** | Mesh LODs, PBR maps, wind and optional collision in a `.treegen` file |
| [Unreal Nanite](../engines/plugins.md#unreal) | **Export → Unreal Nanite** | Full source for the Unreal plugin to build a Nanite Static Mesh |
| [Blender and BlenderCLI](../engines/plugins.md#blender) | **Engine plugins** or **Misc → BlenderCLI** | Editable meshes and packed materials via `.treegen` or `.ptt` |
| [A skinned model](skeletal-wind.md) | **Export → Skeletal mesh** | GLB or embedded glTF with bones, weights and an optional wind loop |
| [A Roblox model](../engines/formats.md#roblox-studio) | [**Export → Roblox Studio**](https://samg-coder.github.io/ProcThreeTree/?view=roblox&species=English+Oak) | Textured GLB in studs or editable RBXMX blocks |
| A complete LOD set | **Export → LOD bundle** | Mesh files, thresholds, recipe and optional impostor atlas |
| Textures for another renderer | **Export → PBR textures** | Seven PNGs including bark height, plus the recipe |
| Trees for a distant forest | **Export → Impostor atlas** | Colour and surface data, previews and metadata |
| A 2D game asset | [**Export → Sprite & sheet**](sprites.md) | Transparent PNG, animation or directional sheet, optional lighting maps and engine files |
| A rendered image | **Export → Viewport** | Transparent mesh PNG or path-traced scene PNG |

For the complete 3D specimen, select **Close-up · 3D** and export GLB. [Compare the source mesh with the reloaded GLB, glTF and OBJ files](../engines/formats.md).
