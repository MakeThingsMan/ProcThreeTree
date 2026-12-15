# Make something move with Blueprints

Blueprints add behaviour without code. You will spin an object, then switch a light on with a key.

## Spin an object

1. In [Scene Designer](https://samg-coder.github.io/ProcThreeTree/?view=scene), select a tree or prop.
2. In the Inspector, open **Blueprint** and choose **New blueprint**. It starts from the **Spin** example: **Tick** runs every frame and **Add to transform** turns the Y axis.
3. Check that **Attach to selection** is on and choose **Apply**.
4. Press **Play**. The object turns until you press **Stop**.

![The Blueprint editor with the timed switch example](../images/blueprint-editor.webp)

## Switch a light with the space bar

1. Choose **Create → Point light** and place it near a tree. Keep it selected.
2. Open **Blueprint → New blueprint**, then pick **New from… → Timed switch**.
3. Read the graph from left to right. **Key pressed** sets the state to On and starts a three second timer. **On timer** sets it back to Off. **Enter state** shows or hides the light.
4. Select **Start timer** and change the seconds to 5.
5. Choose **Apply**, press **Play**, then press **Space**.

## Next

- [Every node and its settings](../scenes/blueprints.md)
- [What Blueprints do in each engine](../engines/scene-projects.md)
