# Shader graph

Open a tree and choose **Workspace → Shader graph**, or use **Shader graph** under the viewport. The graph editor works offline. It opens a draft with the active graph or the Anime canopy example. **New** starts with the original materials. **Apply style** commits the draft as one model edit. Closing with **×** discards the draft.

![Foliage and bark colours driven by light and density on the same node canvas](../images/screens/shader-graph.webp)

## Try Realism with a live light

Select **Realism** in the examples strip to load **Woodland daylight**. To start with the exact English Oak below, open the [seed 19 Studio project](../files/woodland-oak.json) in Studio. Then open **Workspace → Shader graph**.

![The same English Oak before and after applying Woodland daylight, reloaded from separate GLBs](../images/screens/woodland-daylight.webp)

1. In **Vertices**, select **Sky visibility**. The graph samples the crown in 13 upward directions. Increase **Density** to darken sheltered leaves. Set it to zero to treat the whole crown as open sky. **Radius** sets the size of a neighbourhood and **Grouping** blends exposure towards one value per leaf.
2. Adjust **Sky contrast** and the **Leaf light** and **Wood light** ramps. These scale the species' existing materials. **Ambient shading** mixes the result with its original vertex colours. **Leaf scale** uses normalised tree height to keep smaller leaves near the tips. Set its scale to 0 and bias to 1 for the original sizes.
3. In **Foliage**, follow **Surface height → Raised veins**. That mask varies roughness over the blade. **Leaf wax** controls the base roughness. **Bark ridges** drives the tint and occlusion of recessed areas. **Relief** adjusts normal strength independently.
4. Keep **PBR lighting** on. In the 3D preview, switch **Daylight** to **Overcast**, **Backlight** or **Low sun**. Only the preview lights change. Orbit and toggle **Original**. The species' leaf transmission is visible in Studio. A standard GLB carries cutouts, vertex colours and PBR maps. Lighting, shadows and thin-leaf scattering depend on the receiving renderer.

The example uses a 14 m height setting, 26 main branches, 10 forks, 1.8 density and 0.152 m base leaf size. It has 79,749 leaves and 410,092 triangles. Both renders use the same lighting and geometry settings. The receiving scene provides the floor, sky and shadow map.

[Inspect the vertex graph](../images/screens/woodland-graph.webp) · [NC State English Oak photographs](https://plants.ces.ncsu.edu/plants/quercus-robur/) · [Japanese Maple](https://plants.ces.ncsu.edu/plants/acer-palmatum/) · [Scots Pine](https://plants.ces.ncsu.edu/plants/pinus-sylvestris/)

## Make a cel-shaded oak

1. Choose **English Oak**, seed **42**. Open the graph and choose **Anime**.
2. Select **Canopy light** in the Vertices group. The node builds a 3D density field from the actual foliage. Radius controls the size of the clumps. Raise Shade to darken sheltered areas. Set Grouping to 1 to give each recorded leaf one exposure, or lower it to let light vary across a leaf.
3. Set **Leaf bands** to 3. Try 5 for a softer transition. On **Foliage palette**, change the shadow, midtone and light swatches or enter exact hex values in the inspector. The default colours are `#17375a`, `#35a16c` and `#e2f579`.
4. Set **Leaf scale** to 1 for the original size, then try 1.96 for thicker groups. Scaling uses the recorded leaf base. **Spread** widens the crown towards the top. The renderer keeps the same triangle count.
5. Follow the purple wire to **Tree output**. Leave **Unlit colour** on to preserve the painted palette. **PBR lighting** uses the scene lights. Click **Original** to compare. Drag the divider to enlarge the preview.
6. Apply, select another species, then export a GLB. The graph follows library selections. To return to the original style, choose **Remove style → Apply style**.

These are separate GLBs reloaded at seed 42. The top row uses each species' original materials. The bottom row uses the same Anime graph for all three species.

![English Oak, Japanese Maple and Scots Pine before and after cel shading](../images/screens/anime-canopy.webp)

## Build a material from an empty graph

1. Choose **New**. The three output nodes feed **Tree output** on one canvas. Choose **Go to → Bark**. Drag from the **Metallic** input to empty space and choose **Number**. Set it to 0.75. Drag from **Roughness** to another number and set it to 0.35.
2. Drag from **Base colour** and add **Colour ramp**. Connect **Tile noise** to the ramp's value. Set Frequency to 8 and change the ramp swatches. Drag the same noise output to **Height**. To invert a mask, insert **One minus** between its source and destination.
3. Select **Bark / Metallic**, **Bark / Height** or **Bark / Normal** in the preview menu. Return to **3D model** to orbit. A height map and a tangent-space normal are separate outputs. **Relief** scales the normal's XY components. Try **Normal from XY** with two different signed slopes.
4. Choose **Go to → Tree output** and select **2048** for foliage and **4096** for bark. **Model** inherits the model settings. The output switches bypass whole branches without losing their nodes.
5. Use **Save** in the graph window to keep the editable JSON. **GLSL** saves the graph, shader functions and integration notes. **Apply style** bakes the full model and **Export → PBR textures** downloads the maps.

The preview evaluates the surface functions per fragment. Map inspection samples up to 512 pixels per side. The worker evaluates the final maps at source texel centres before generating coverage mipmaps. Thin outlines and patterns can differ slightly with resolution and filtering. A 4096² material takes 192 MiB for three raw RGBA8 images before mipmaps, staging buffers and GPU copies. Forest variants observe the selected forest texture budget.

## Navigate and connect

| Action | Control |
| --- | --- |
| Pan and zoom | Drag the background or minimap. Scroll over the point of interest. |
| Navigate | **Home** or **Frame all** shows the whole graph. **F** frames the selected node. **Go to** centres a group. Click the zoom percentage to frame the current group. |
| Add nodes | Press **A**, right-click the background or drag a socket into empty space. Search by name. Choose a group in the browser for a new node. |
| Wire | Drag or click two compatible sockets. Mint carries numbers, amber carries RGB. The inspector also lists source nodes for each input. |
| Disconnect | Right-click an input or choose its default in the inspector. Escape cancels a pending wire. |
| Share | Connect a colour, number or independent expression to multiple branches. A change to the source updates every connected output. |
| Rename, copy, remove | Select a node and edit its heading, choose **Copy**, or press **Delete**. The four output nodes are permanent. |
| Arrange and review | **Arrange** rebuilds the layout. Use the gallery icon to collapse the examples. Drag the preview divider or double-click to reset it. |
| Undo and redo | **Ctrl+Z** and **Ctrl+Shift+Z** edit the draft. After applying, use Studio's model history. |

## Examples

![Nine example styles rendered from reloaded GLBs](../images/screens/shader-examples.webp)

| Preset ID | What to edit |
| --- | --- |
| `realism` | Sky visibility, species colours, vein roughness, bark occlusion and live PBR light |
| `anime` | Exposure, three cel bands, separate wood and canopy palettes, attachment scale |
| `sakura` | A four-band pink palette with wider branches and pale highlights |
| `woodcut` | Two hatching directions, luminance masks and print colours |
| `aurora` | Height gradient masked to foliage, noise flecks and crown twist |
| `ember` | A tapered silhouette, sine-driven twist and five bands of orange and red |
| `copper` | Noise drives the patina, metallic response and surface height |
| `porcelain` | Fine hatching, cobalt colours and a wave controlling the radius |
| `gale` | A bend that increases towards the crown with a second offset in Z |

## Model and export data

| Format | What travels with the asset |
| --- | --- |
| Studio project | The complete graph, parameters, wires, node positions, resolution overrides and seed. Graph **Open** also accepts a plant project containing a shader. |
| GLB and glTF | Mesh positions, normals, linear vertex tint, cutout, normal and packed material maps. The model extras include `treegenShader`. Unlit styles use `KHR_materials_unlit`. Wind and rig exports use the styled mesh. |
| PBR textures and OBJ ZIP | Albedo, tangent-space normal, AO, roughness, metallic, height and packed ORM PNGs for each material in use. OBJ ZIP also separates opacity. OBJ readers vary in support for vertex colours, PBR texture names and unlit shading. |
| Engine pack and Nanite | Baked mesh, tint, wind, three packed textures per material and the graph in the recipe. Use the matching Unity, Godot or Unreal importer for the unlit switch. Unreal builds the Nanite asset on import. |
| Sprites and sheets | The renderer captures the styled model. Sprite effects and pixel styles are additional processing. |
| Shader graph ZIP | Editable JSON and GLSL ES 3.00 functions for unstyled inputs. Available under **Export → Misc → Shader graph** after applying. |
| Geometry-only formats | Only supported geometry channels survive. STL cannot carry a material or vertex palette. |

Packed ORM uses red for ambient occlusion, green for roughness and blue for metallic. The engine pack carries height in ORM alpha. The texture ZIP provides height separately. Leaf albedo alpha stays dedicated to coverage. A connected opacity multiplies the original alpha, so transparent card corners stay transparent. Height is a texture signal. Use the vertex group for mesh deformation.

## WebMCP and local JavaScript

Use `treegen_shader` to read or validate and `treegen_set_shader` to modify. With the graph window open, both tools address the draft. With the window closed, each successful write is a model history entry. Use the individual model view. A download still needs a user click.

```js
const call = (name, args = {}) => window.treeGenStudio.call('treegen_' + name, args)
const { nodes, presets, mapSizes, graph } = await call('shader', {
  catalog: true, preset: 'anime',
})
await call('set_shader', { graph })
await call('set_shader', { stage: 'vertex', node: 'steps', params: { steps: 4 } })
await call('set_shader', {
  stage: 'vertex', node: 'canopy', params: { lights: '#ffe889' },
})
await call('set_shader', { output: { leafSize: 1024, barkSize: 2048 } })
await call('export', { format: 'shaderGraph' })
```

For Realism, patch sky density directly. The scene light still comes from the renderer.

```js
await call('set_shader', { preset: 'realism' })
await call('set_shader', { stage: 'vertex', node: 'sky', params: { density: 0.31 } })
```

A minimal graph can share one value across materials. The following code validates before applying, then disconnects only the bark input.

```js
const style = {
  version: 1,
  name: 'Shared finish',
  leaf: [
    { id: 'finish', type: 'value', params: { value: 0.56 } },
    { id: 'out', type: 'surface', inputs: { roughness: 'finish' } },
  ],
  bark: [{ id: 'out', type: 'surface', inputs: { roughness: 'leaf:finish' } }],
}
const checked = await call('shader', { graph: style, glsl: true })
await call('set_shader', { graph: checked.graph })
await call('set_shader', { stage: 'bark', node: 'out', inputs: { roughness: null } })
await call('set_shader', { clear: true })
```

Each supplied branch requires one output. Omitted branches pass through. IDs are unique within a branch. Use `stage:id` for shared expressions. Texture sampling stays inside its material, and vertex-only inputs stay in the vertex branch. Shape controls use constants and height to keep coincident vertices together. Bend and sweep are fractions of height, twist is measured in turns and spread is a change in radius. Leaf scale applies to recorded attachments. Up to four combined sky and canopy fields and 40 nodes per branch are supported.

The package exposes `shaderGraph`, `shaderPresets`, `shaderNodes`, `shaderGLSL` and `shaderAttributes`. Construct a model with `createTree({ species: 'English Oak', seed: 42, shader: 'anime' })` or provide a validated graph. For runtime GLSL, prepare the unstyled positions and optional field with `shaderAttributes(graph, woodGeometry, leafGeometry, span)`. Span is the original maximum local Y across both geometries, with a minimum of 0.001. Use one returned record per material in bark, leaf order. Applying the functions to an already baked model would apply the style twice. Native importers consume the baked results. They do not create editable engine shader graphs.
