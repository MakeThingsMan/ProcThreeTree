# Roots and root sites

## Surface roots

Choose a tree, open **Shape → Roots** and select **Inspect roots**. **Root flare** controls the widening at the foot of the trunk. **Surface roots** sets how far the roots extend along the ground. Start at zero to see the compact base, then increase it to 0.8 to see the same roots spread and fork. The seed determines which roots stay nearly flush with the ground. **Frame tree** returns to the full tree.

Set **Roots above ground** to **Off** for a trunk without any root geometry, for example when a terrain or your own mesh covers the base. An English Oak saves 1,440 triangles at full detail. The branches stay the same. In code, use `baseRoots: 'off'`.

Compare **River Red Gum** (0.27) with **Moreton Bay Fig** (0.84) to see how root spread and buttresses interact. To open a specific inspection, append `?species=River+Red+Gum&view=roots&surfaceRoots=0.27` to the editor URL. With no value supplied, the roots view uses 0.8.

The recipe saves both settings. Roots share the bark mesh, stay pinned in the wind rig and carry through to mesh LODs and exports. With no site, the generator uses flat ground at Y = 0 and keeps the preset’s usual root system.

## Root sites

1. Select a tree or shrub in **Mesh** view. Open **Roots** on the viewport toolbar or **Shape → Roots → Root site**. Uprooted trees keep their original geometry.
2. Start with **Boulder**, **Slope**, **Rocky bank** or **Flat ground**. To use your own geometry, choose **Import a prop** and select a static GLB, OBJ or STL file.
3. Open **Props**. Add a boulder, block, wedge, sphere or cylinder, or import another mesh. Drag a prop to move it. Select it to edit its dimensions, position and rotation. For a boulder, change the stone or seed to vary its surface.
4. Use **Ground → Incline** for a grade up to 60°. **Uphill** sets the direction from +X at 0° towards +Z at 90°. The trunk stays upright. **Plant** lets you click a planting point on the surface, moving the site as a unit relative to the tree. **Esc** cancels placement.
5. **Frame** centres the view on the trunk base. Orbit to inspect the downhill side. Use **Root growth → Reach** to extend the roots, **Exposure** to adjust how much is visible and **Forks** to vary branching. The leaf and eye buttons affect the preview only.
6. Choose **Done** to keep the site or **Remove site** to restore the preset’s ground. **Save** embeds the prop geometry and settings in the project. Use **Open** to edit them again. For model files, see [export placement](../engines/formats.md#root-site-placement).

The generator uses the preset’s species, growth form and traits to choose a root profile. For example, compare the shallow spread of [Norway Spruce](https://research.fs.usda.gov/feis/species-reviews/picabi) with the stilt roots of [Red Mangrove](https://www.floridamuseum.ufl.edu/southflorida/habitats/mangroves/adaptations/). Profiles approximate growth habits. The seed controls individual paths and forks. Photo references for the shapes include [roots over a boulder](https://commons.wikimedia.org/wiki/File:Tree_roots_over_rock_Owen_Pond_Trail_Lake_Placid_NY_2024-07-11_12-34-43_1.jpg) and [exposed beech roots on a bank](https://commons.wikimedia.org/wiki/File:Beech_tree_with_exposed_roots_near_Cat_Crags_-_geograph.org.uk_-_2556234.jpg).

On a flat or sloping site with no props, Game and Mobile mesh levels keep both ends and every fork of each root. Fewer rings describe the stretches in between. Adding a prop keeps every ring along the root path so it still follows ledges and corners.

Use a simple surface with a clear top. Roots sample the upper surface and probe steep sides. They do not trace tunnels or the underside of a bridge. Each site accepts 12 props, with up to 60,000 vertices and 60,000 triangles across imported meshes. The file limit is 24 MiB per prop. Use uncompressed GLB geometry. Imported props supply geometry only and appear with a neutral material.
