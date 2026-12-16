# Export an animated 2D tree

Make an eight-frame wind loop for a 2D game.

1. Select a tree and choose **Export → Sprite & sheet**, or [open the exporter](https://samg-coder.github.io/ProcThreeTree/?view=sprites&species=English+Oak&seed=42). Select the target engine.
2. Choose **Animation**. For this English Oak, set the frame size to **Custom**, 192 × 256 px, with eight frames in four columns at 6 FPS.
3. Choose **Lanczos 3** and **Pixel art**. Set the pixel size to 2 × 2 and Adaptive to 24 colours, then turn on **Outline**. Select Autumn and adjust Wind.
4. Use **Sheet** to check all eight poses. Save a PNG for the image alone or export a ZIP for the engine files and frame data.

![Sprite export in Studio with an autumn English Oak and a 24-colour palette](../images/screens/sprites.webp)

## Use it in your engine

| Engine | What to do |
| --- | --- |
| RPG Maker MV / MZ | Copy the exported `!$` PNG to `img/characters`. Set the event to the middle pose, enable Direction Fix and turn on Stepping. |
| Godot 4 | Import the scene and its PNG together. |
| Unity 6 | Copy the sheet and its `.png.meta` file together. |
| GameMaker | Import the strip. |
| Phaser, PixiJS | Load the atlas JSON. |
| Construct, GDevelop | Import the numbered frames. |

## Open a finished project

[Download the 2D projects](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.16.3/TreeGen-2D-projects.zip) and extract the ZIP. The River Red Gum examples use 16 frames at 8 fps.

- **GameMaker:** open `TreeGenStrip.yyp` and press F5. Space switches between the sprite and the raw strip.
- **GDevelop:** open `game.json` and preview Grove.
- **Construct 3:** open `TreeGen.c3p` and preview Grove.
- **RPG Maker MZ:** copy the included map and PNG into a new, empty project and choose Game → Playtest.

![Still and animated River Red Gum in the Construct 3 preview](../images/screens/construct-preview.jpg)

## Next

- [Sprite settings and lighting maps](../guides/sprites.md)
