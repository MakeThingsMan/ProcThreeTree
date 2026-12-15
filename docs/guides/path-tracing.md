# Path tracing

In **Mesh**, use the lighting button to adjust **Rim light** and **Ground bounce**. The rim separates the silhouette from the background. Ground bounce controls a warm fill from below. Switch to **Path trace** to calculate light transfer between surfaces.

[Open the path-traced editor](https://samg-coder.github.io/ProcThreeTree/?view=path&species=Great+Basin+Bristlecone+Pine). Choose **Path trace** above the viewport. Use the **Scene** tab or sun icon to open the controls. On a narrow screen, open the inspector first. The preview traces the full tree, including alpha-cutout leaves and bark detail.

![Clear sky with snow, golden hour with sand and blue hour with earth](../images/path.webp)

| Control | What changes |
| --- | --- |
| Skybox | Clear sky, Overcast, Golden hour, Blue hour or Softbox studio. Each preset sets the sun elevation, power, radius and sky brightness. |
| Load panorama | Choose a 2:1 equirectangular Radiance HDR, JPEG or PNG on your device. Loading a panorama switches off the separate sun. Increase **Intensity** to add one. |
| Ground | Studio matte, Grass, Earth, Sand or Snow. **Off** leaves the sky visible below the horizon. |
| Ground reflectance | Changes how much light the ground reflects. Try grass and snow with the same camera and sun. |
| Sky rotation | Turns the sky around the tree. **Sun direction** sets the direct light independently. |
| Sun radius | Larger angles produce softer shadow edges. |
| Exposure | Brightens or darkens the image without restarting the render. |
| Indirect light | Scales the light returned from secondary paths once. At zero only the direct sun and visible environment remain. |
| Leaf transmission | Adjusts the proportion of light scattered through thin foliage, including the colour of filtered sunlight. |
| Samples | 8–512 paths per pixel. The default is 128. Raise the limit for cleaner shadows. |
| Bounces | Up to eight indirect scattering steps, with four by default. More bounces can bring light deeper into the canopy. |
| Resolution cap | **Native** follows the viewport drawing buffer by default. Optional caps from 256 to 4096 pixels limit its longest edge. Use 512 or 768 for faster iteration. The sample counter shows the actual trace dimensions. |
| Denoise preview | Applies a light edge-aware filter that fades to zero at 16 samples. Toggle it without losing samples. |

The editor shows the regular mesh while you move, then progressively refines the image once the camera settles. Changing the camera, geometry, light or environment starts a fresh image. Wind, wireframe, grid and turntable controls are disabled in this mode. Click the **spp** counter after one sample to pause or resume. **Export → Viewport** saves the current scene, including the background and display adjustments. The scene settings and any imported panorama stay local to this editor session. Mesh files, recipes and impostor bakes contain no path-traced lighting.

Rendering speed depends on the GPU, resolution, canopy complexity and bounce count. Early samples can be noisy. If the browser lacks floating-point render targets or the tree is too large, use **Mesh** or reduce the mesh detail and leaf density. [Technical details](../reference/threejs.md#progressive-path-tracing)
