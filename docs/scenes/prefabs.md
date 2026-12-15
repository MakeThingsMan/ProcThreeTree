# Prefabs, imports and animation

Reuse trees and models across a scene from the **Project** panel.

## Folders

| Folder | Contents |
| --- | --- |
| Prefabs | Trees and models you saved for this scene |
| Saved Trees | Trees saved from Mesh in this browser |
| Imports | GLB models and TreeGen recipes you brought in |
| In scene | Everything already placed |
| Asset Library | All built-in species and scenery |

Select assets and choose **+ Prefab**, or use **Save as prefab** in the Inspector. Prefabs keep recipe changes.

## Import a model

Choose **Import**, or drop a file on Project. Drop it on the terrain to place it at once. Studio accepts self-contained `.glb` files and TreeGen `.json` recipes. The scene stores the model once, however many times you place it.

## Rigged models

Studio lists the skeletons and clips in a GLB. Each placement can choose a clip, override the Animator or remove it. Clips run in Play.

**Exported scenes show rigged models in a still pose.** The original GLB and the settings are in the archive’s `components.json`, so you can connect the animation in your engine.
