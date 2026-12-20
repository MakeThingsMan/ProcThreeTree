# Add a tree to Three.js

Generate trees at runtime in your own Three.js scene.

## 1. Install the package

Use the release archive with Three.js r187.

```sh
npm install three@0.187.0 https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.20.0/threejs-tree-gen-2.20.0.tgz
```

## 2. Create a tree

Pass a recipe, or the JSON saved by Studio, in a scene that already has lights.

```js
import { ThreeJSTreeGen } from 'threejs-tree-gen'

const tree = new ThreeJSTreeGen({
  species: 'English Oak',
  seed: 334,
  height: 10,
  detail: 'balanced',
  resolution: 512,
})
scene.add(tree)
```

## 3. Add wind

Call this in your animation loop.

```js
tree.updateWind(clock.getElapsedTime(), 0.5)
```

## 4. Clean up

```js
scene.remove(tree)
tree.dispose()
```

## Pick trees by tag

```js
import { createSpeciesPicker, createTree } from 'threejs-tree-gen'

const next = createSpeciesPicker(['north-america', 'conifer'], 42)
scene.add(createTree(next()))
```

## Next

- [Full Three.js API](../reference/threejs.md)
- [Forests of thousands of trees](../guides/forest.md)
