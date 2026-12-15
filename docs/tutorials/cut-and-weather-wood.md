# Cut a tree into logs

Fell a tree, stack the logs and let them age.

1. In [Scene Designer](https://samg-coder.github.io/ProcThreeTree/?view=scene), select one procedural tree and choose **Cut into wood…** in the Inspector.
2. In the **Wood workshop**, choose **Chainsaw** and click the trunk to crosscut it, or drag a cut line. Drag with the right mouse button to orbit.
3. To cut the whole tree at once, set **Length** to 2 and **Max pieces** to 12, then choose **Logs**. **Sticks** uses the thinner limbs.
4. The pieces fall and settle by themselves. Tick **Pin** to hold one in place, or use **Move** and **Rotate** to arrange them, then choose **Bake physics**.
5. Drag **Surface age**, or choose **Deadwood**, to strip the bark and grey the timber.
6. Choose **Replace tree & save prefab**.

![Logs cut from a tree in the Wood workshop](../images/wood-workshop.webp)

Select the logs later and choose **Edit wood…** to keep cutting. Editing a prefab used in several places makes a new copy for the selected one. To start with a damaged tree instead, try [termites, lightning or bushfire](../scenes/wood.md#damage-and-falls).

## Next

- [Wood settings and limits](../scenes/wood.md)
- [Save and reuse prefabs](../scenes/prefabs.md)
