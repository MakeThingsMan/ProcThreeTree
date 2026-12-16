# Model effects

Open [**Effects**](https://samg-coder.github.io/ProcThreeTree/?view=effects) beside **Compare** in the model viewport. On narrow screens, tap the sparkles icon. Try **Autumn**, **Rain** and **Storm** together, then press **Split view** and drag the handle across the crown. The original stays on the left and the test stays on the right. Orbit and zoom to check both sides at the same scale.

![Twelve previews of a single English oak in the order shown in the Effects dropdown](../images/model-effects.webp)

| Layer | Choices | What to look for |
| --- | --- | --- |
| Season | Spring, Summer, Autumn, Winter | New growth and petals, summer greens and pollen, turning and falling leaves, then frost and leaf loss on deciduous trees. Evergreens retain their needles. |
| Environment | Rain, Snow, Mist, Moss | Wet highlights and puddles, powder on upward surfaces, fog close to the ground and moss on sheltered bark or stone. |
| Damage | Drought, Insects, Storm, Fire | Drying leaves, bite holes, windward foliage loss and soot with glowing cracks. Use **Inspect foliage** for a closer look at insect damage. |

Choose one tile per row. Move its slider to adjust strength. Select the same tile again to remove that layer. The eye button shows the original without clearing the test. Use the arrow keys on the split handle to move it or press **Escape** there to return to a single view. **Clear** removes all three layers.

**Play** and **Pause** control model effects, seasonal snowfall and twinkling lights, even without a selected layer. Motion starts paused if your device requests reduced motion. Wind and turntable rotation have their own toolbar buttons.

[Export → Sprite & sheet](sprites.md) can bake the selected layers into the sprite. Effects leave the recipe, project link, undo history, mesh, PBR maps, viewport PNG and impostor atlas unchanged. Reloading clears the test. For a condition stored in the recipe, choose **Shape → Growth form**.

Effects run on real-time meshes, LOD previews and lit impostors. Forest, Compare, Path trace and impostor diagnostic views suspend them. An impostor uses its captured colours, normals and depth to estimate leaf coverage. It cannot reveal branches hidden by the foliage when it was baked. Use Mesh to inspect individual leaves and branches.
