# Cameras, lights and wind

Add these from **Create** or by right-clicking the ground.

## Cameras

Choose **Perspective** or **Orthographic**, then set the field of view or view height and the clipping range. **Preview** looks through the camera. **Align to view** moves it to where you are now. **Make active** picks the camera used by Play and by exports.

## Lights

| Light | Use |
| --- | --- |
| Point | Lamps and fires. |
| Spot | A cone with a soft edge. |
| Directional | An extra sun or moon. |

Up to four lights cast shadows at once. The sun and sky are under **Scene → Environment**.

## Baked terrain lighting

Select **Scene**, open **Lighting** and choose **Bake terrain**. The bake stores light and shadow on the ground using the bounds of trees and props. Moving something marks it **Out of date** and brings live lighting back until you choose **Rebake terrain**. **Fog** is in the same panel.

## Wind zones

Add a **Directional wind** for the whole scene or a **Spherical wind** for one area. Rotate the Y axis to aim it.

| Setting | Range |
| --- | --- |
| Strength | 0 to 2 |
| Leaf flutter | 0 to 2 |
| Pulse rate | 0 to 12 |
| Radius | Spherical zones only |

The first eight visible zones blend together in Play.

## Materials

Open **Materials** to assign a [shader graph](../guides/shader-graph.md) to the selected trees. The graph is shared, so editing it updates every tree that uses it. Deleting it restores their original look.
