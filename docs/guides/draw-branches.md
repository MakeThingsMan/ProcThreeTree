# Draw branches

Choose an upright tree or woody shrub. Press **B**, use the pencil in the viewport, or choose **Workspace → Draw branches**. The editor pauses wind and turntable motion while you work.

![A hand-drawn English Oak with the selected branch and its three handles](../images/screens/draw-branches.webp)

[Download the editable oak](../files/drawn-english-oak.json). In Studio, choose **Open**, select the JSON, press **B** and select **Branch 1**. Drag its white base higher up the trunk. **Branch 7** moves with it.

## From the ground up

1. Choose **Start from ground**. Begin at the ground marker or place the base anywhere in the view and drag upwards. The first completed stroke replaces the tree. **Undo** restores it. Press **Esc** before finishing to cancel a stroke.
2. Choose a brush under **Next stroke**. **Leafy** grows side shoots, **Twig** creates a thinner branch with fewer shoots and **Bare** draws the wood alone. Hover over wood to see the snap point and a dashed preview. Click to sprout, or hold and draw a different curve. New branches can begin on earlier strokes or generated twigs.
3. Scroll during the stroke to move its end closer or farther away. For a different drawing plane, drag empty space to orbit first. Scrolling between strokes zooms. **F** frames the result.
4. Select the trunk in **Drawn branches** and choose **Grow crown** to add procedural side branches. Use **Remove crown** to return to your own strokes. A bare branch also has **Grow foliage**.
5. Choose **Done**. In the regular Shape inspector, **Edit drawing** reopens the tool and **Scale height** resizes the drawn tree. **Save** writes an editable JSON project. Open it and press **B** to continue. Exported meshes include the generated bark and foliage. The drawing guides stay in Studio.

## Edit a fork

| Control | Result |
| --- | --- |
| **Shape** or **V** | Select a drawn branch on the tree or in the list. Drag the curve to bend it. Pull the green tip to extend or shorten it. |
| White base handle | Drop the selected branch onto another stem to move it and its descendants. Dropping in empty space cancels the move. |
| **Thickness**, **Tip width**, **Side shoots**, **Shoot length**, **Foliage** | Adjust the selected stroke. Choose **New stroke** to set the brush for future strokes. |
| **Fan out** | Add two copies of the selected fork and its descendants at ±120° around the parent stem. |
| **Vary** | Regenerate the selected stroke’s side shoots with another seed while keeping its path. |
| Eye button or **X** | Toggle wood-only inspection. The exported model keeps its leaves. |
| **Delete** | Cut a drawn branch and its descendants. **Ctrl/Cmd+Z** undoes the operation. Add **Shift** to redo. |
| **B** | Return to drawing. Choose another woody preset while drawing a custom trunk to apply its species and scale to the same strokes. |

You can add branches to a generated tree without starting over. The original procedural branches serve as attachment points. **Shape** and **Delete** operate on your strokes. When a procedural fork disappears after a settings change, the attached stroke moves to the closest surviving ancestor. The saved attachment stays available if the fork returns.

Each project supports a trunk plus up to 96 drawn branches. Studio resamples each stroke to at most 32 points and stores attachments relative to their parent. A dense drawing can reach the geometry budget sooner. Reduce **Side shoots** or **Foliage** on long branches if prompted. For large drawings, use a JSON file instead of a share link.
