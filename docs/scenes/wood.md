# Wood workshop

Cut a procedural tree into logs and sticks, settle the pile, weather it and save it as a prefab you can keep editing. [Start with the tutorial](../tutorials/cut-and-weather-wood.md)

![Logs cut from a tree in the Wood workshop](../images/wood-workshop.webp)

Select one procedural tree and choose **Cut into wood…**. Select a saved wood prefab and choose **Edit wood…** to reopen it.

## Damage and falls

Apply **Termites** and use **+1 year** to advance decay or **Skip to fall** to bake the break and replay the fall. A strong **Lightning strike** or **Bushfire** can break an intact tree immediately. The timing is an artistic estimate, not a prediction of real tree failure.

Use **Chainsaw** to cut the fallen tree repeatedly. **Logs** and **Sticks** replace the current cuts with sections from the original tree using the selected piece’s treatments. **Undo** reverses the last edit.

## Cutting

- **Chainsaw:** click to crosscut, or drag a line. Right-drag to orbit.
- **Logs** and **Sticks** cut the whole tree. Set **Length** from 0.1 to 20 m and **Max pieces** up to 64.
- **Restore standing tree** starts again.

Cut faces get end grain and a bevelled rim.

## Physics

**Settle after cuts & edits** drops the pieces as you work. **Pin** holds a piece where it is. **Bake physics** records up to 15 seconds at 30 fps. **Replay** plays it back. Pieces rest on the sculpted terrain, and touch each other as simple boxes.

## Weathering

**Surface age** runs from 0 to 50 years, independently of damage. Leaves fall, bark peels and the timber greys. **Fresh**, **Dry** and **Deadwood** are shortcuts.

Apply **Moisture** or **Wood borers** to a selected piece, or check **Apply to all pieces**.

## Saving

| Button | Result |
| --- | --- |
| Replace tree & save prefab | Swaps the tree for the wood and adds a prefab |
| Update wood prefab | Saves over a prefab used in one place |
| Save selection as new prefab | Makes a copy when the prefab is used elsewhere |
| Export GLB | Downloads the posed pieces as one static model |

A prefab keeps up to 128 cuts and 64 pieces.
