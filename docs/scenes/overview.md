# Scene Designer

Arrange trees, props, terrain, lights and cameras in one editable scene, test it with Play and export it to an engine. [Open Scene Designer](https://samg-coder.github.io/ProcThreeTree/?view=scene), or choose it at the top of Studio.

![Scene Designer with the Hierarchy, viewport, Inspector and Project panels](../images/scene-designer.webp)

## Panels

| Panel | What it holds |
| --- | --- |
| **Hierarchy** | Everything in the scene. Select **Scene** for global settings or **Terrain** for its size and rocks. **Create** adds objects. |
| **Inspector** | Settings for the selection. Changes apply to every selected item. |
| **Project** | Assets to place: Prefabs, Saved Trees, Imports, In scene and the Asset Library. |

Drag a panel’s edge to resize it. **Shift + Space** gives the viewport the whole window.

## Keys

| Key | Action |
| --- | --- |
| Q | Pan |
| W / E / R | Move / rotate / scale |
| F | Frame the selection |
| 1 / 2 / 3 / 4 / 5 | Shape the land / paint the ground / grass / plant trees / hanging plants |
| [ and ] | Smaller or larger brush |
| Right-drag, Alt + drag | Look around |
| Hold right mouse + W A S D | Fly. Q and E go down and up, Shift goes faster |
| Ctrl + D | Duplicate |
| Ctrl + A | Select everything visible |
| Ctrl + Z, Ctrl + Shift + Z | Undo, redo |
| Delete, Backspace | Remove the selection |
| Esc | Finish a brush, or clear the selection |
| Shift + Space | Maximise the scene |

The **X**, **Y** and **Z** buttons look along an axis. **Persp** returns to the perspective view. Switch the transform handles between global and local axes with the globe in the toolbar. The magnet turns snapping on. Set the distances under **Scene view**.

## Right-click to create

Right-click the ground, or choose **Create**, to add an Empty, Camera, point, spot or directional light, wind zone, rock, or an empty with a Blueprint.

## Edit a placed tree

Double-click a tree to open its recipe. Choose whether the edit applies to **This instance** or the **Shared prefab**, then **Apply & return**.

## Save

**Save** writes the whole scene to one JSON file, including terrain, imported models and Blueprints. Studio keeps a recovery copy in the browser. Older forest projects open in **Settings → Legacy Terrain**.

## In this section

- [Terrain and grass](terrain.md)
- [Planting brushes](planting.md)
- [Hanging plants](hanging-plants.md)
- [Cameras, lights and wind](cameras-lights-wind.md)
- [Blueprints](blueprints.md)
- [Wood workshop](wood.md)
- [Prefabs, imports and animation](prefabs.md)
- [Quality and tree LODs](quality.md)
- [Root network](root-network.md)
