# TreeGen for Spawn

2,137 trees, shrubs, flowers, grasses, ferns, cacti, crops, rocks, fungi and water plants. Each is grown in the game from a seed, so one oak is never the same as the next. Leaves move in the wind and trunks stop players.

## Use the menu

Press T, or the Trees button. Search or pick a kind, choose a model, then click the ground to place it. The bar sets its form, seed, height and turn. "Remove a model" takes one away. People who build the game also get "Save to game", which writes the garden into `treegen-garden.yml` in your game.

## Use it in your own code

    oak: { at: [1, 0, 0, -10], size: [1, 1, 1], passable: true, mods/treegen/tree: { model: 0, seed: 7 } }

- `model`: the number from `mods/treegen/models.md`. `variant`: its form, counted from 0. `seed`: any number up to 65,535.
- `size` scales it: `[2, 2, 2]` is twice as tall. Keep `passable: true` on plants. The mod stops players at the trunk.
- Use a few seeds for each model in a forest. Trees with the same model and seed share their shape, which keeps it fast.
- A thing with a `wind` field `{ x, z }` in meters a second sets the breeze.

## Settings

`mods/treegen/settings.js` says who may open the menu and how many models may be placed.

A world holds about 25 different kinds at once. Any number of trees can share them.

Made with TreeGen Studio, MIT licence: https://github.com/SamG-Coder/ProcThreeTree
