# The Studio workspace

Arrange the panels, compare models and save your work. New here? Start with [your first tree](../tutorials/first-tree.md).

[Open the editor](https://samg-coder.github.io/ProcThreeTree/) · [Download for offline use](https://samg-coder.github.io/ProcThreeTree/TreeGen.zip) · [Integration guide](../reference/threejs.md) · [Overview](../../README.md)

## Arrange your workspace

On desktop, drag **Asset library** or **Inspector** by its title bar to float the panel. Drop it on either screen edge to dock it. Double-click the title bar to switch between docked and floating. Press **Esc** to cancel a drag.

- Resize from the inner edge of a docked panel or the bottom-right corner of a floating one. Double-click the divider to reset its width. With a divider focused, use the arrow keys to resize it. Hold Shift for larger steps.
- Close a panel with its header button. Reopen it from the viewport edge or the **Workspace** menu beside Undo and Redo. Use **H** for an unobstructed view.
- **Workspace → Compare statistics** widens the library and switches to Details. **Swap sides** docks the panels on opposite sides. **Reset layout** restores the default panel positions without changing the plant.
- On phones and smaller tablets, use the tree and sliders icons above the viewport. Drag a drawer's inside edge to resize it. Swipe the title bar towards the outer edge or tap **×** to close. The funnel beside Search shows the extra filters.

The browser remembers panel sizes, positions, visibility, library view and sort order locally when storage is available. Drawer widths are independent of the desktop arrangement.

In the **Inspector**, open a section by its heading. Closed sections show a summary such as the height, mesh detail or number of props. **Shape** starts with the main tree controls folded. Use **Expand all** or **Collapse all** for the current panel. The curved arrow (**Restore default sections**) resets which groups are open without changing the plant.

Section choices stay in this browser, separately for each inspector tab and asset type. Root sites have their own layout. Fold an enabled growth or attachment section with its chevron to keep the effect active. Its switch turns the effect on or off.

## Viewport scale

Manual zoom, orbit angle and pan carry across model selections. If the next object is outside the view, use **Frame** or **F**. In a detail view the camera follows the corresponding feature when available.

The scale menu beside **Perspective** is available in Mesh, Path trace, Impostor and Forest. Plants, scenery and formations start on **Fit**. Individual rocks start at **4 m**. Choose **Fit** to frame each new selection or **15 cm**, **75 cm**, **2 m**, **4 m**, **10 m**, **25 m** or **60 m** to compare models at the same scale. The number measures the shorter viewport axis at the orbit target. An explicit choice carries across plant and rock selections. **F** frames the current specimen once. In Forest, **Fit** returns to Overview and scale is independent of the individual model. Viewport scale leaves export dimensions unchanged.

## Compare presets

Open any asset and select **Compare** next to the scale menu or **Workspace → Compare assets**. The editor pins a snapshot in A. Pick another asset in the library or edit its recipe to update B. Each pane shows the seed, measured height and triangle count. On portrait screens A appears above B.

Orbit, pan and zoom affect both panes. **Fit each** frames each shape independently. **True scale** uses a common camera distance. Select a metre span to lock both views to a particular scale. **Pin B** replaces the reference. Press Escape or use the close button to return to the current asset. Comparison shows the base meshes. Model exports use the editable asset.

[Browse ferns](../library/ferns.md) and choose **Shape → Inspect frond** to study the leaflets. Tune **Unfurl**, **Frond arch** and **Frond width** on the whole plant.

[Try the crop library](../library/crops.md) or select **Add tag → Edible** to include fruit trees and berry shrubs in the same search.

![Comparing tree geometry and mobile triangle counts in the expanded library](../images/workspace.webp)

Choose **Grid** for thumbnails, **List** for common and botanical names or **Details** to compare preset measurements. In Details, click a column heading to sort, then click again to reverse. On narrower panels the values stack below the model name. The sort menu above the view buttons offers all fields in every layout.

| Field | Meaning |
| --- | --- |
| Category / Asset type | The category distinguishes conifers, broadleaf trees, palms and other groups. Asset type includes botanical, scenery and geological groups. |
| Region | First listed region. A + number indicates additional regions. Use tags to search all regions. |
| Height | Height parameter of the preset, in metres. |
| Tris | Triangle count at the preset seed and default inspection detail. |
| Game / Mobile | Triangle counts for the first mesh level when opening the preset with each quality profile. |
| Foliage | Leaf count for woody plants, stems for flowers and crops, fronds for ferns, planes for cards and surface counts for the new continuous meshes. |
| Created | First introduction of the preset. |
| Last updated | Last revision of that preset's recipe, profile, catalogue metadata or thumbnail. |

Click **Created** or **Last updated** to sort from oldest to newest. Click again to reverse. The editor shows local dates and times and sorts by the full UTC timestamp. Opening a model, editing a seed or saving a personal project leaves these catalogue timestamps unchanged. Use **Projects** for personal saves.

[Explore the nature collections and tree conditions](../library/nature.md) or [set up advanced impostor baking](impostors.md).

[Browse the 25 rocks and formations](../library/rocks.md) or [open the most recently changed models](https://samg-coder.github.io/ProcThreeTree/?library=details&sort=updated-desc).

Counts are precomputed. Changing the view or sort order does not rebuild the scene. A different seed, growth settings, card layout or material detail can change the result. Check the status bar for the actual model on screen.

## Save, recover and share

Open **Projects** in the status bar. The browser keeps the last successful edits for up to six designs. Edits to the same species or forest in one session update its entry. Select a row to restore it or use the cross to remove that local copy. Browser cleanup and private browsing can erase recent designs.

- **Save JSON** downloads a versioned recipe. Use **Ctrl+S** to save and **Ctrl+O** to open, or **Cmd** on macOS. The editor accepts older unversioned plant recipes and version 1 forests. Each file is limited to 64 KiB.
- **Copy link** puts the recipe in the URL fragment. Anyone with the link can read the settings. If clipboard access is unavailable, copy the selected text. Links made offline open the hosted editor.
- A plant recipe keeps the seed, shape, growth, materials and LOD settings. A forest recipe keeps the species pool and layout settings. Camera position, lighting, uploaded panoramas and generated meshes are excluded. Keep the release ZIP with the JSON if you need to reproduce a design with the same generator version.

## Browser agents and searchable controls

Open **Workspace → WebMCP tools** or **Projects → WebMCP** to inspect the [17 browser commands](../reference/webmcp.md). Open a dropdown and type part of a label or group name. Use the arrow keys and Enter, or tap a result. Escape dismisses the picker. The phone layout fits the space above the on-screen keyboard.

[Grass tiles](grass.md) opens from Workspace, Projects, a grass species or the forest inspector. A forest recipe keeps custom soil and grass settings. The individual tile export includes a separate ground recipe.
