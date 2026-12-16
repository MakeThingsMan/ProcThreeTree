# Prefabs, imports and animation

Reuse trees and models across a scene from the **Project** panel.

## Folders

| Folder | Contents |
| --- | --- |
| Prefabs | Trees and models you saved for this scene |
| Saved Trees | Trees saved from Mesh in this browser |
| Imports | GLB models and TreeGen recipes you brought in |
| In scene | Everything already placed |
| Asset Library | Built-in trees from the Mesh library |

Use **Grid**, **List** or **Details** to browse trees. **Filters** opens collection, variant, tag, favourites and sorting controls. Scene filters don't change your Mesh results.

Drag a tree onto the terrain. The translucent preview follows the ground, and the ring marks the planting point. Drop to plant, or press **Esc** to cancel. For repeated placement, select a card and click the ground. Each click varies the tree's size and rotation.

Select assets and choose **+ Prefab**, or use **Save as prefab** in the Inspector. Prefabs keep recipe changes.

## Import a model

Choose **Import**, or drop a file on Project. Drop it on the terrain to place it at once. Studio accepts self-contained `.glb` files and TreeGen `.json` recipes. The scene stores the model once, however many times you place it.

## Rigged models

Studio lists the skeletons and clips in a GLB. Each placement can choose a clip, override the Animator or remove it. Clips run in Play.

**Exported scenes show rigged models in a still pose.** The original GLB and the settings are in the archive’s `components.json`, so you can connect the animation in your engine.
