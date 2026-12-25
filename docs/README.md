# TreeGen Studio docs

[Read these with search](https://samg-coder.github.io/ProcThreeTree/docs/index.html) on the website. This list comes from `docs/site/pages.json`. Run `npm run docs:index` after editing it.

## Tutorials

Short step-by-step lessons. Start with your first tree.

- [Export your first tree](tutorials/first-tree.md): Make an English Oak in TreeGen Studio, pick a level of detail and export it to GLB, OBJ, Unity, Unreal or Godot.
- [Describe a tree in English](tutorials/describe-a-tree.md): Type a sentence and let a local AI model pick the trunk, bark and leaves of a procedural tree. Nothing leaves your browser.
- [Draw a tree from the ground](tutorials/draw-a-tree.md): Draw a trunk and branches by hand in the browser, then grow the crown automatically.
- [Inspect the crown and roots](tutorials/crown-and-roots.md): Compare how trees fork and spread surface roots with the root tools in TreeGen Studio.
- [Build your first scene](tutorials/first-scene.md): Place trees on sculpted terrain, add a camera and wind, and press Play in the browser.
- [Sculpt terrain and paint grass](tutorials/terrain-and-grass.md): Raise hills, erode slopes, paint a path and fill a field with procedural grass.
- [Make something move with Blueprints](tutorials/first-blueprint.md): Spin an object and switch a light with a key, using visual scripting and no code.
- [Cut a tree into logs](tutorials/cut-and-weather-wood.md): Saw a procedural tree into logs, let them settle with physics and age them into deadwood.
- [Export a scene to a game engine](tutorials/export-a-scene.md): Export a whole scene as a ready-to-open Unity, Unreal, Godot or Blender project, or a web page.
- [Build a cel-shaded canopy](tutorials/cel-shaded-tree.md): Turn a procedural oak into an anime-style tree with the shader graph.
- [Export an animated 2D tree](tutorials/animated-sprite.md): Bake a pixel art wind loop of a tree for RPG Maker, Godot, Unity, GameMaker, Phaser or Construct.
- [Add a tree to Three.js](tutorials/threejs-tree.md): Install the TreeGen module and generate procedural trees with wind in your own Three.js scene.
- [Place 100 trees in four editors](tutorials/grove-in-four-engines.md): Watch and reproduce the same 100-tree grove in Unity, Unreal Engine, Godot and Blender.

## Studio guides

How each part of the tree editor works.

- [The Studio workspace](guides/workspace.md): Arrange panels, compare two models, change the viewport scale and save or recover your work.
- [Shape a tree](guides/shape.md): Change height, trunk and stems, cut the trunk, prune the crown and set mesh resolution and collision.
- [Draw branches](guides/draw-branches.md): Every control for drawing, bending and reconnecting branches by hand.
- [Roots and root sites](guides/roots.md): Set root flare and surface roots, and fit roots to slopes, boulders or an imported mesh.
- [Tree growth](guides/growth.md): Grow a tree from sapling to veteran and compare soil, water, light and wind.
- [Bark and leaf materials](guides/materials.md): Adjust procedural bark, weathering, leaf shape, veins and colour.
- [Leaf shapes and references](guides/foliage.md): Branch cards, leaves by height, custom textures and the botanical references behind the leaf shapes.
- [Custom leaves](guides/custom-leaves.md): Draw a leaf blade or import a GLB or OBJ leaf, and read stable leaf transforms.
- [Shader graph](guides/shader-graph.md): Edit foliage, bark and vertex shaders with nodes, from realistic PBR to anime.
- [Levels of detail and export](guides/levels.md): Build mesh LODs, choose an impostor and pick the right export for your project.
- [Impostors](guides/impostors.md): Bake octahedral and hemispherical impostor atlases, and estimate their GPU cost.
- [Skeletal meshes and wind](guides/skeletal-wind.md): Export rigged trees with a wind loop and make them react to contact in Three.js.
- [2D sprites and sheets](guides/sprites.md): Export single sprites, wind loops and directional sheets with lighting maps for 2D engines.
- [Grass tiles and ground](guides/grass.md): Design seamless grass and soil tiles and export them as GLB or texture maps.
- [Forests](guides/forest.md): Generate stands of up to 100,000 trees from tags, with meshlets, terrain and WebGPU buffers.
- [Model effects](guides/effects.md): Preview seasons, weather and damage on a tree and bake them into sprites.
- [Path tracing](guides/path-tracing.md): Render trees with global illumination, HDR skies and leaf transmission in the browser.
- [Editor themes](guides/themes.md): Choose from 25 editor themes, including Christmas lights on conifers.

## Scene Designer

Build, light, script and play whole scenes.

- [Scene Designer overview](scenes/overview.md): Panels, keys and tools for building a scene of trees, terrain, props and lights in the browser.
- [Terrain and grass](scenes/terrain.md): Sculpt, erode and paint terrain, join chunks and paint layered grass.
- [Planting brushes](scenes/planting.md): Paint weighted mixes of trees and scatter rocks with slope, height and spacing rules.
- [Hanging plants](scenes/hanging-plants.md): Paint ivy, climbers and trailing flowers over walls, railings, ledges and tree trunks.
- [Cameras, lights and wind](scenes/cameras-lights-wind.md): Set up cameras, lights, baked terrain lighting, fog, wind zones and scene materials.
- [Blueprints](scenes/blueprints.md): Reference for every visual scripting node: events, timers, states, variables and random values.
- [Wood workshop](scenes/wood.md): Cut trees into logs and sticks, bake physics, weather the timber and reopen it later.
- [Prefabs, imports and animation](scenes/prefabs.md): Reuse trees and GLB models, and play rigged animation clips per placement.
- [Quality and tree LODs](scenes/quality.md): Pick a quality preset and choose how trees switch level of detail in a scene.
- [Root network](scenes/root-network.md): Bake an X-ray view of root grafts and mycorrhizal links between the trees in a scene.

## Game engines

Unity, Unreal, Godot, Blender and file formats.

- [Install the plugins](engines/install.md): Set up the TreeGen plugins for Unity, Unreal Engine, Godot and Blender.
- [Unity](engines/unity.md): Import procedural trees with LODs, wind and collision into Unity Built-in, URP and HDRP.
- [Unreal Engine and Nanite](engines/unreal.md): Import procedural trees into Unreal Engine 5 as Nanite static meshes with wind.
- [Godot](engines/godot.md): Import procedural trees with LODs and Area3D wind into Godot 4.
- [Blender](engines/blender.md): Import editable procedural trees with packed materials into Blender.
- [GIANTS Engine](engines/giants.md): Convert trees to Farming Simulator 25 .i3d files with LODs, collision and DDS textures.
- [Scene exports](engines/scene-projects.md): What transfers when a scene is exported as a Unity, Unreal, Godot, Blender or web project.
- [Spawn mod](engines/spawn.md): Build the TreeGen mod for games on spawn.co from this repository.
- [Live bridge and local API](engines/live-bridge.md): Send trees straight from Studio to an open engine editor and script Studio over HTTP.
- [Export formats and Roblox](engines/formats.md): Compare GLB, glTF, FBX, OBJ, USDZ, PLY, STL and Roblox exports of the same tree.
- [Share textures between LODs](engines/shared-lods.md): Pack every mesh LOD of a tree into one GLB that shares its textures.
- [Plugin reference](engines/plugins.md): Material settings, native APIs, bridge calls and tests for each engine plugin.

## Plant library

2,137 models by habitat, country and type.

- [Browse the library](library/overview.md): Find your way around 2,137 procedural trees, shrubs, flowers, crops, ferns and rocks.
- [Michigan natives](library/michigan.md): Open six planted gardens and explore the species, geometry and seasonal cues of Michigan native plants.
- [Detroit planting calendar](library/calendar.md): Set a day of the year to preview flowering, foliage and seed heads for 103 plants in southeast Michigan.
- [Michigan seasonal review](library/scorecard.md): Check the timing evidence and visual limits for each plant in the Detroit planting calendar.
- [Species library](library/species.md): Every tree species collection, with presets and growth notes.
- [Countries](library/countries.md): Native and cultivated plants for 11 countries, grouped by habitat.
- [Brazil](library/brazil.md): 234 plants from the Amazon, Atlantic Forest, Cerrado, Caatinga, Pantanal and Pampa.
- [Colombia](library/colombia.md): 194 plants from Andean forest, páramo and tropical lowlands.
- [Ecuador](library/ecuador.md): 194 native plants from the Amazon, the Andes, the coast and the Galápagos, with attached epiphytes.
- [South Africa](library/south-africa.md): Compare the crowns, bark and leaves of 200 trees with illustrated species accounts and native range records.
- [New Zealand](library/new-zealand.md): 128 plants, including beeches, tree ferns, flax, tussocks and alpine flowers, compared with photos of the real species.
- [Madagascar](library/madagascar.md): 153 plants, including six native baobabs and spiny thicket species.
- [Kutch](library/kutch.md): 13 trees, shrubs, grasses and mangroves from the Kutch region of India.
- [Regional palettes](library/regions.md): Ten regional mixes of trees, shrubs, grasses and wildflowers.
- [Landscape palettes](library/landscapes.md): Prairie, heathland, dune, savanna, montane and floodplain plants.
- [Habitat additions](library/habitats.md): 25 plants that fill gaps in existing habitats, with a quality review.
- [Woodland trees](library/woodlands.md): 15 woodland trees compared by crown and foliage.
- [Understorey plants](library/understorey.md): 15 shrubs, grasses and wildflowers for the forest floor.
- [Field plants](library/field.md): 100 field plants in ten collections, with botanical references.
- [Shrubs, grasses and flowers](library/plants.md): How non-tree plants are modelled, with variants and triangle counts.
- [Wildflowers](library/flowers.md): 3D wildflower close-ups checked against photographs.
- [Crops](library/crops.md): 32 edible crops, from wheat and rice to strawberries.
- [Ferns](library/ferns.md): 16 procedural ferns grouped by frond structure.
- [Rocks and formations](library/rocks.md): 25 procedural rocks with fractures, minerals and moss.
- [Nature collections](library/nature.md): 140 fungi, cacti, corals, vines, driftwood and other natural scenery.
- [Landmark, epiphyte and reef collections](library/collections.md): 72 models in nine collections, from baobabs to brain coral.
- [The arboretum](library/arboretum.md): 295 trees with 24 bark and leaf studies.
- [Spruces, pines and conifers](library/conifers.md): How conifer needles and shoots are built, with WebGL and Godot comparisons.
- [Foliage shoots](library/shoots.md): Close-up renders of 3D shoots, blossom and fruit for 105 trees.
- [Field references](library/field-references.md): How measurements and sources are recorded and compared for each species.
- [Broadleaf comparisons](library/broadleaf-comparisons.md): 78 broadleaf trees and four shrubs before and after revision.
- [Palm, fern and conifer comparisons](library/evergreen-comparisons.md): 23 palms, tree ferns and conifers before and after revision.
- [Grass and wildflower comparisons](library/plant-comparisons.md): 32 grasses, wildflowers and trees before and after revision.

## Reference

APIs, shortcuts, downloads and fixes.

- [Downloads](reference/downloads.md): Download offline TreeGen Studio, the engine plugins, sample trees and the Three.js module.
- [Troubleshooting](reference/troubleshooting.md): Fix grey leaves, missing wind, OBJ cutouts, Nanite imports and connection problems.
- [Keyboard shortcuts](reference/shortcuts.md): Every keyboard shortcut in Studio, Scene Designer and the Blueprint editor.
- [Three.js API](reference/threejs.md): Generate trees, LODs, impostors, rigs and forests from JavaScript with Three.js.
- [WebMCP tools](reference/webmcp.md): Let a browser agent search, edit and export trees through Studio’s WebMCP tools.
- [Test and deploy the project](reference/development.md): Run the test suites, build the site and publish it to GitHub Pages.
