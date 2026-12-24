# TreeGen for Spawn

The [TreeGen mod](https://www.spawn.co/mods/treegen) grows the library inside games on spawn.co. It is built from this repository:

```sh
npm run build:spawn            # writes dist/spawn/treegen
npm run build:spawn -- <folder>  # or straight into mods/treegen of a Spawn game
```

- **Shared:** the generator, the model list, the wind data and the rule for which models open as full plants all come from `src/` and `editor/detail.js`. Change them there and rebuild. Do not edit the copy inside a Spawn game.
- **Spawn only:** `plugins/spawn/mod` holds the menu, placing and saving, and the WGSL material. Its wind repeats the formula in `src/wind.js`.
- **Check:** `node --test test/spawn-plugin.test.js` fails when the wind constants, the meshes or the wind data differ from the library.

Flowers, grasses, ferns and crops are full plants up close and cards further away. Phones always use the cards.

After adding models, upload new thumbnail sheets of 144 to Spawn and list them in `plugins/spawn/sheets.json`.
