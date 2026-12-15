# Wood workshop

Cut a procedural tree into logs and sticks, settle the pile, weather it and save it as a prefab you can keep editing. [Start with the tutorial](../tutorials/cut-and-weather-wood.md)

![Logs cut from a tree in the Wood workshop](../images/wood-workshop.webp)

Select one procedural tree and choose **Cut into wood…**. Select a saved wood prefab and choose **Edit wood…** to reopen it.

## Cutting

- **Chainsaw:** click to crosscut, or drag a line. Right-drag to orbit.
- **Logs** and **Sticks** cut the whole tree. Set **Length** from 0.1 to 20 m and **Max pieces** up to 64.
- **Restore standing tree** starts again.

Cut faces get end grain and a bevelled rim.

## Physics

**Settle after cuts & edits** drops the pieces as you work. **Pin** holds a piece where it is. **Bake physics** records up to 15 seconds at 30 fps. **Replay** plays it back. Pieces rest on the sculpted terrain, and touch each other as simple boxes.

## Weathering

**Years elapsed** runs from 0 to 50. Leaves fall, bark peels and the timber greys. **Fresh**, **Dry** and **Deadwood** are shortcuts.

## Saving

| Button | Result |
| --- | --- |
| Replace tree & save prefab | Swaps the tree for the wood and adds a prefab |
| Update wood prefab | Saves over a prefab used in one place |
| Save selection as new prefab | Makes a copy when the prefab is used elsewhere |
| Export GLB | Downloads the posed pieces as one static model |

A prefab keeps up to 128 cuts and 64 pieces.
