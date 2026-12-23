# Wood workshop

Cut a procedural tree into logs and sticks, settle the pile, weather it and save it as a prefab you can keep editing. [Start with the tutorial](../tutorials/cut-and-weather-wood.md)

![Logs cut from a tree in the Wood workshop](../images/wood-workshop.webp)

Select one procedural tree and choose **Cut into wood…**. Select a saved wood prefab and choose **Edit wood…** to reopen it.

For a stump or a pollard you do not need the workshop. Use [**Shape → Cut trunk**](../guides/shape.md#cut-the-trunk) on a single model.

## Damage and falls

Choose **Termites** and use **Wait 1 year** to advance decay or **Until it falls** to see the trunk give way. **How strong** sets the dose. A strong **Lightning strike** or **Bushfire** can break an intact tree immediately. The timing is an artistic estimate, not a prediction of real tree failure.

Use **Chainsaw** to cut the fallen tree again, even while it is still falling. **Logs** and **Sticks** replace the current cuts with sections from the original tree using the selected piece’s treatments. **Undo** reverses the last edit.

## Cutting

- **Fell the tree** saws through the trunk near the ground.
- **Chainsaw:** hold on the wood and the bar works its way through. Push the pointer across to steer the cut and lean on the saw. Thick wood takes longer. Right-drag to look around.
- **Logs** and **Sticks** cut up the whole tree. Set **Each piece** from 0.1 to 20 m and **At most** up to 64.
- **Start again** brings the standing tree back. **Esc** lifts the saw out of an unfinished cut.

The saw only cuts the wood under the bar. Branches and leaves stay attached to whichever half they grow from. Cut faces get end grain and a bevelled rim.

## Physics

**Let pieces fall after each edit** drops the pieces as you work. A felled tree falls the way you pushed the saw. **Pin in place** holds a piece where it is. **Drop again** records up to 15 seconds at 30 fps and **Replay** plays it back. Cut a moving piece and both halves keep their speed. Pieces rest on the sculpted terrain and touch each other as simple boxes around the trunk. Leaves and thin branches give way.

## Weathering

**Surface age** runs from 0 to 50 years, independently of damage. Leaves fall, bark peels and the timber greys, including the ends of dead stubs. **Fresh**, **Dry** and **Deadwood** are shortcuts.

Choose **Moisture** or **Borers** to treat the selected piece, or check **Apply to every piece** first.

## Saving

| Button | Result |
| --- | --- |
| Replace tree & save prefab | Swaps the tree for the wood and adds a prefab |
| Update wood prefab | Saves over a prefab used in one place |
| Save selection as new prefab | Makes a copy when the prefab is used elsewhere |
| Export GLB | Downloads the posed pieces as one static model |

A prefab keeps up to 128 cuts and 64 pieces.
