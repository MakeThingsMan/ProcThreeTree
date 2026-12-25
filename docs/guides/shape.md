# Shape a tree

## Cut the trunk

Switch on **Shape → Cut trunk** (**Cut stems** on a shrub) to saw the plant through. Switch it off to get the whole plant back.

- **Cut height** is in metres. **Cut angle** slants the cut by up to 45 degrees.
- **Lower branches** keeps or removes the side branches below the cut.
- **Years since cut** starts at zero with a fresh cut. After that, new shoots grow from just below it. Cut below 0.6 m for a coppice and higher for a pollard. A palm does not grow back.
- **Inspect cut** moves the camera to the end grain.

![A fresh oak stump, a slanted and weathered pine cut, a spruce with its lower branches, a cut hazel before and after three years, and a dead stub](../images/cut-trunk.webp)

The cut shows bark, sapwood, heartwood and growth rings in the colours of the species. Dead stubs, pollards and storm damage show the same wood. Open **Material → Cut wood** to change the **Wood colour** and the **Weathering** of every cut on the tree.

Models with cut wood export with a third mesh and texture named `cut`. For Unity, Unreal and Godot, [update the plugin](../engines/plugins.md#cut-wood) first. Drawn branches and uprooted trees have no cut control. To saw a tree into logs that fall and settle, use the [wood workshop](../scenes/wood.md).

In code, use `createTree({ species: 'English Oak', cutHeight: 0.8, cutAngle: 10, cutBranches: 'clear', regrowthYears: 0, cutWeathering: 0.4 })`.

## Pruning and rootstock

Open **Shape → Pruning and rootstock** to hold the crown inside a volume or change the vigour of the tree.

**Height cap**, **Width cap** and **Depth cap** are in metres. Zero leaves an axis unrestricted. Shoots near the limits grow more densely and the outer growth bends into the selected volume. A shallow depth and a higher cut can form a narrow screen. **Rootstock vigour** multiplies the growth target and stem radius. For a 6 m target, 0.5× gives a 3 m target. Choose the factor for your cultivar and site.

The pictures show a hazel coppice and an oak pollard after [cutting](#cut-the-trunk), a hazel clipped to a hedge with the caps, and an apple tree on dwarfing rootstock. Each pair shares its seed and camera.

![Common Hazel, English Oak and Apple Tree before and after coppicing, pollarding, clipping and dwarfing](../images/pruning-comparison.jpg)

## Adjust the trunk and mesh

Open **Shape → Trunk** (**Stems** for shrubs). **Height** sets the growth target in metres. The **Mesh** readout measures the generated bounding box including roots. Width is the larger horizontal extent. The top of the crown can finish above or below the target, especially on a leaning, pollarded or wind-shaped tree.

- **Natural growth** is the default. Raising Height lengthens the trunk, lets branches spread more slowly than the tree grows tall and gives longer shoots more foliage. Palms gain most of their height below the fronds. Leaves and fruit retain their preset size, with a size limit for extreme miniatures. Use **Shape → Foliage → Leaf scale** for larger leaves. **Base radius** stays independently editable.
- **Legacy scaling** reproduces the previous height behaviour, including proportional broadleaf sizing. Older saved TreeGen plant projects with a custom height open in this mode. Choose **Natural growth** and save to switch.

To compare, select **English Oak**, set seed **42**, choose **25 m** for the [viewport scale](workspace.md#viewport-scale) and enable **Human scale**. Compare the same tree at **10 m** and **20 m**, then switch Height mode. **Fit** automatically changes the camera distance. A taller crown can increase the triangle count, so check your LODs before export.

![English Oak with the 10 m preset and both 20 m height modes at the same viewport scale](../images/height-comparison.webp)

Open **Shape → Mesh & textures → Advanced mesh**. **Along curve** sets the number of segments along each limb. **Ring profile** sets the number of sides around it. Both accept 0.25× to 2×. Start at 1×, reduce one slider at a time and check the silhouette in wireframe. These controls keep the seed, leaf positions and drawn endpoints fixed.

Open **Shape → Trunk → Noise and smoothing**. Use **Trunk noise** for bends, **Noise scale** for their frequency and **Path smooth** to soften them. **Tip radius** is the fraction of the branch base radius retained at its tip. Increasing it closes the wider ends in both full and reduced meshes.

On a generated tree with woody branches, switch on **Dead stubs**. Set **Lowest on bole** and **Highest on bole** to position broken branches along the trunk. Adjust **Amount** for the count, **Length** for reach and **Thickness** for diameter. **Taper** makes higher stubs thinner; **Variation** varies thickness between stubs. The ends show [cut wood](#cut-the-trunk). Older recipes map **Scale** to **Length**. The **Human scale** button shows a 1.8 m figure in the viewport. The figure stays out of model exports.

The same settings are available through `treegen_edit`. For example, select English Oak and pass `{"curveRes":1.25,"ringRes":1.1,"tipRadius":0.12,"deadStubs":{"amount":0.3,"low":0.1,"high":0.45,"length":0.6}}`. Call `treegen_controls` to check which fields apply to the selected model.

The editor accepts one to 56 main branches and one to 10 forks per branch. Density goes up to 1.8. Increasing both mesh controls to 2× can roughly quadruple the number of wood triangles. Use **Balanced** when shaping large trees.

MiloAchille contributed the trunk controls and [human scale reference](https://github.com/SamG-Coder/ProcThreeTree/pull/11).

## Tree collision

Open **LODs → Collision** on an individual tree. Choose **Trunk** for ground movement or **Trunk + limbs** for a few major branches. Use the capsule button to download just the JSON. The same settings apply to GLB, glTF, OBJ ZIP and the LOD bundle. New projects start with **Trunk**. A browser that already remembers **None** keeps it until you change it. See [the capsule format](../reference/threejs.md#tree-collision) for engine integration.

## Tree growth

[Open the age controls](https://samg-coder.github.io/ProcThreeTree/?age=12). Turn on **Shape → Tree growth**, select a site and press **Grow**. Pause to edit or export a particular year. Switch growth off to return to your original settings. [See the controls, site comparisons and limits](growth.md).

## Shape a specimen

1. Choose **Shape → Randomise** to vary the seed. Keep a seed you like and switch between **Natural**, **Sapling**, **Old growth** and **Windswept** to compare forms.
2. Adjust lean, branch spread, irregularity and density. Height sets the growth scale. In code, read `tree.bounds` for the actual dimensions.
3. Use **Shape → Foliage → Inspect foliage** for a [close-up of any tree](../library/shoots.md). Use **Inspect bloom** or **Inspect fruit** where available. Uncheck **Isolate selection** for branch context or press **F** to frame the whole tree. Under **Shape → Mesh & textures → Mesh detail** choose **Mobile · low poly**, **Game**, **Balanced** or **Close-up**. Mobile and Game set the matching LOD preset and preview the reduced base mesh. Balanced and Close-up restore full geometry. Set **Texture size** separately, from 128 to 2048 pixels. A manual **Material → Bark structure → Bark map size** overrides this for bark.
4. Use **Save** to keep the editable recipe. **Open** restores it. Version 0.1 recipes still load in 0.2, but the generation rules changed. Keep the original GLB or atlas if you need the exact silhouette.
