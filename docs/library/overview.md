# Browse the library

Studio has 2,137 models: **958 trees, 229 shrubs, 134 grasses, 376 wildflowers, 42 crops, 19 ferns, 300 other botanical presets**, 54 scenery assets and 25 rocks. Every one is generated from a recipe, so you can change its shape, age and materials. [Open the library](https://samg-coder.github.io/ProcThreeTree/?library=grid) or use the filters there to narrow it by kind, region, habitat and tag.

## Find species for a scene

Combine tags in the editor or query them from Three.js. Try [European conifers](https://samg-coder.github.io/ProcThreeTree/?tags=europe,conifer&sort=height-desc), [North American autumn trees](https://samg-coder.github.io/ProcThreeTree/?tags=north-america,autumn) or [tropical coastal trees](https://samg-coder.github.io/ProcThreeTree/?tags=tropical,coastal).

```js
import { createSpeciesPicker, createTree, findSpecies } from 'threejs-tree-gen'

const tags = ['north-america', 'conifer']
const candidates = findSpecies({ tags, sort: 'height-desc' })
const next = createSpeciesPicker(tags, 42)
const tree = createTree(next())
scene.add(tree)
```

Each call to `next()` returns a species name and a tree seed. [See the query API and guidance for large forests](../reference/threejs.md#choose-trees-by-tag).

## Landmark trees, epiphytes and reef species

[Browse the 72 new models](https://samg-coder.github.io/ProcThreeTree/?collection=expansion) or open a collection directly. Try [Australian Boab](https://samg-coder.github.io/ProcThreeTree/?collection=landmarkTrees&species=Australian+Boab), [Cooktown Orchid](https://samg-coder.github.io/ProcThreeTree/?collection=epiphytes&species=Cooktown+Orchid) or [Brain Coral](https://samg-coder.github.io/ProcThreeTree/?collection=reef&species=Brain+Coral). Every model now belongs to a named collection. Search can combine words from names and tags.

[![The nine new collections, from landmark trees to reef scenery](../images/collections.webp)](collections.md)

## Nature collections

Select **Asset library → All categories → All nature collections** to [browse 140 new models](https://samg-coder.github.io/ProcThreeTree/?collection=nature). Use **Shape → Growth form** for a winter crown, storm damage, moss or snow. Open [**Shape → Roots**](../guides/roots.md#surface-roots) to inspect the flare and adjust exposed roots. Use [**Root site**](../guides/roots.md#root-sites) to fit a tree or shrub to a slope, generated rocks or an imported mesh. The original 428 preset IDs remain stable.

[![The new nature collections in catalogue order](../images/nature.webp)](nature.md)

Open [**LODs**](https://samg-coder.github.io/ProcThreeTree/?view=lod) and expand **Advanced impostors** for full-sphere capture, live parallax and lighting, tile inspection and channel export. [Choose a camera layout and estimate GPU cost](../guides/impostors.md).

## 25 rocks, stones and formations

[Open the rock collection](https://samg-coder.github.io/ProcThreeTree/?collection=rocks) · [Try a rocky riverbank](https://samg-coder.github.io/ProcThreeTree/?collection=riverbank&view=forest&count=80&seed=734) · [Material controls and Three.js API](rocks.md)

[![Twenty procedural rock presets rendered in Three.js](../images/rocks.webp)](rocks.md)

[Compare the new rock surfaces](rocks.md#surface-comparison). The original 20 rocks open at a fixed 4 m scale. Formations start framed to fit. Use the scale menu for smaller specimens or press **F** to frame one.

Choose a finish, cut fractures into the surface, adjust the mineral colours and inspect the normal and height maps. Each rock uses one visible mesh and one draw call. The original 20 stones use 588 triangles at the first Mobile level. Formations have individual mesh budgets.

## 1,958 plant presets

[Michigan Natives](michigan.md) groups 92 new presets with 76 existing plants. Try a [garden bed](michigan.md#forest-garden-beds) or preview flowering and winter colour with the [Detroit planting calendar](calendar.md).

[**Browse the 16 country collections**](countries.md) for model links, visual references and native ranges. **All categories → Countries** includes cultivated and introduced plants. Choose **Native range · Kew** for a recorded native distribution, or **Country additions** to isolate a habitat.

[Compare 100 New Zealand plants](new-zealand.md) from ancient forest and fern gullies to tussock country and the high mountains.

[Compare 200 South African trees](south-africa.md) by crown, bark and foliage. Select **South Africa** under **Countries** for the whole collection or choose one of the nine new habitat groups under **Country additions**.

Explore [Bohemian flora](countries.md#bohemian-flora) in ten groups, from whitebeams and thorny hedges to woodland flowers and sedges. Search **Bohemia** for the 100 additions or open [Czechia](https://samg-coder.github.io/ProcThreeTree/?collection=czechia) to include existing species.

Open [**Southern Chile**](https://samg-coder.github.io/ProcThreeTree/?collection=southern-chile&species=Coig%C3%BCe) under **Regional palettes** for Alerce, Coigüe, Canelo, Ulmo, Avellano chileno and Tepa. [Compare the six models with their botanical references](countries.md#chile).

To plant a grove, choose [Japan / Mountain forest](https://samg-coder.github.io/ProcThreeTree/?collection=japan-mountain-forest&species=Japanese+Hemlock). Open **Forest**, set the species limit to **4** and set the instance count above four. Keep the seed fixed when comparing the Full and Mobile profiles.

[![Japanese mountain forest and woodland edge presets](../images/country-japan.webp)](countries.md#japan)

[**Ecuador**](ecuador.md) has 194 native presets, including 120 new models. Open [the cloud forest](https://samg-coder.github.io/ProcThreeTree/?view=forest&collection=ecuador-andean-cloud-forest&seed=734&count=36&epiphytes=Mixed&epiphyteScale=1.65) or [a tree with nine bromeliads](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador&species=Polylepis+reticulata&epiphytes=Guzmania+conifera&epiphyteScale=1.32&epiphyteDensity=0.75&epiphyteMaxAngle=63). In **Shape → Epiphytes**, choose an attached species and set density, minimum height, branch angle and scale. The [attachment guide](ecuador.md#attach-plants-to-a-tree) covers the mesh, forest and JavaScript controls.

[![Polylepis reticulata with nine Guzmania conifera plants in the editor](../images/ecuador-epiphytes.jpg)](ecuador.md)

[**Madagascar**](madagascar.md) has 153 presets, including 100 new models in 12 groups. Compare the [six native baobabs](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-baobabs) or open [Madagascar only](https://samg-coder.github.io/ProcThreeTree/?collection=madagascar-only) for 80 species with native records confined to Madagascar in the range data. The [grove tutorial](madagascar.md#reproduce-the-grove) uses seed 734 and 36 trees.

[![Madagascar baobabs and bottle trees in the editor](../images/madagascar-grove.jpg)](madagascar.md)

[**Brazil**](brazil.md) has 235 presets, including 128 new models. Open **All categories → Brazil biomes** for Amazon, Atlantic Forest, Cerrado, Caatinga, Pantanal or Pampa. The [habitat guide](brazil.md#choose-a-plant-or-a-grove) shows how to build a floodplain grove and compare full and reduced meshes.

[![Pantanal floodplain woodland in the editor](../images/brazil-grove.jpg)](brazil.md)

[Colombian mountain forest](https://samg-coder.github.io/ProcThreeTree/?collection=colombia-forest&species=Quind%C3%ADo+Wax+Palm) · [Colombian páramo](https://samg-coder.github.io/ProcThreeTree/?collection=colombia-paramo&species=Frailej%C3%B3n) · [All 194 Colombia presets](https://samg-coder.github.io/ProcThreeTree/?collection=colombia&species=Red+Mangrove) · [Photo references and triangle counts](colombia.md)

| Mountain forest | Páramo |
| --- | --- |
| [![Quindío Wax Palm, Andean Oak and Polylepis](../images/colombia-forest.webp)](colombia.md#mountain-forest) | [![Frailejón, Páramo Grass and Páramo Bamboo](../images/colombia-paramo.webp)](colombia.md#páramo) |

[Browse the 13 Kutch plants](https://samg-coder.github.io/ProcThreeTree/?collection=kutch&species=Babul) · [Model notes, triangle counts and reference photos](kutch.md)

[![Kutch trees, shrubs, succulent, grasses and mangrove rendered in Studio](../images/kutch.webp)](kutch.md)

[Browse 19 ferns](https://samg-coder.github.io/ProcThreeTree/?collection=ferns) · [Inspect a frond](https://samg-coder.github.io/ProcThreeTree/?species=Autumn+Fern&focus=frond) · [Fern guide and photo references](ferns.md)

[![Sixteen procedural ferns grouped by frond structure](../images/ferns.webp)](ferns.md)

[Browse 42 crops](https://samg-coder.github.io/ProcThreeTree/?collection=crops) · [Filter by Edible](https://samg-coder.github.io/ProcThreeTree/?tags=edible) · [Crop guide and code](crops.md)

[![Grains, pulses and oilseeds, fruiting crops, and leaf and root crops](../images/crops.webp)](crops.md)

[Browse 100 field plants](https://samg-coder.github.io/ProcThreeTree/?collection=flora) · [Full list and botanical references](field.md) · [Inspect a Wild Daffodil](https://samg-coder.github.io/ProcThreeTree/?species=Wild%20Daffodil&focus=flower)

[![Ten field collections, each with four trees, two shrubs, two grasses and two wildflowers](../images/field.webp)](field.md)

Select **Field collections** to explore the Great Lakes, Himalayan slopes, Eastern Australia and seven other regions. For a narrower mix, [combine Eastern Australia and woodland](https://samg-coder.github.io/ProcThreeTree/?tags=eastern-australia,woodland).

[Browse 50 regional plants](https://samg-coder.github.io/ProcThreeTree/?collection=regions) · [Gallery and species list](regions.md) · [Open a box–gum woodland](https://samg-coder.github.io/ProcThreeTree/?collection=boxGum&view=forest&count=80)

Select **Regional palettes** to load one of ten mixes. Each includes two trees, a shrub, a grass and a wildflower.

[Browse 24 landscape plants](https://samg-coder.github.io/ProcThreeTree/?collection=landscapes) · [Gallery and botanical references](landscapes.md) · [Try an Australian dune scene](https://samg-coder.github.io/ProcThreeTree/?collection=duneMix&view=forest&count=80&seed=734)

Under **All categories → Landscape palettes**, choose prairie, heathland, dunes, savanna, montane woodland or floodplain. Each palette pairs a tree and shrub with a grass and a wildflower. Switch to **Forest** to scatter the filtered mix.

[Explore Understorey](https://samg-coder.github.io/ProcThreeTree/?collection=understorey) · [15 shrubs, grasses and wildflowers by region](understorey.md)

[![English Bluebell, Crown Anemone, Desert Five-spot, Japanese Trout Lily and Red Hot Poker](../images/understorey-blooms.webp)](https://samg-coder.github.io/ProcThreeTree/?collection=understorey&kind=flower)

[Open the 15 woodland trees](https://samg-coder.github.io/ProcThreeTree/?collection=woodlands) · [Compare their crowns and foliage](woodlands.md)

[Inspect a 3D iris](https://samg-coder.github.io/ProcThreeTree/?species=Yellow%20Flag%20Iris&focus=flower) · [View 17 close-ups and photo checks for 35 species](flowers.md)

The editor opens the original 92 wildflowers as full 3D patches with petals, leaves and stems. **Shape → Inspect bloom** moves the camera to one bloom. Distant levels use cards that share the material. The editor preserves more of the thin foliage as the plant gets smaller on screen.

[Explore the 25 habitat additions](https://samg-coder.github.io/ProcThreeTree/?collection=habitats&theme=dark) · [Gallery and quality review](habitats.md)

Filter by plant type, region, habitat and growth variant. Shrubs grow multiple stems. Grass and flowers use procedural cutouts on flat, crossed, star or hash layouts, from 2 to 8 triangles per clump.

[Browse shrubs](https://samg-coder.github.io/ProcThreeTree/?kind=shrub) · [Try crossed grass](https://samg-coder.github.io/ProcThreeTree/?kind=grass&variant=seeded&planes=cross) · [See peak bloom](https://samg-coder.github.io/ProcThreeTree/?kind=flower&variant=peak&planes=hash) · [Fly through a meadow](https://samg-coder.github.io/ProcThreeTree/?view=forest&tags=groundcover&count=1000&theme=dark) · [Gallery and reference guide](plants.md)

[![A meadow of procedural grass and wildflowers in the editor](../images/meadow.webp)](https://samg-coder.github.io/ProcThreeTree/?view=forest&tags=groundcover&count=1000&theme=dark)

### Trees

All trees, including pines, start at **100% leaf opacity**. GLB and glTF export needle cutouts as `MASK` at `0.43`. Open [Workspace → Settings](https://samg-coder.github.io/ProcThreeTree/?species=Scots+Pine&view=settings) to store your defaults or force cutout exports from older recipes. [Settings and Godot import results](conifers.md#foliage-opacity)

[![Scots Pine rendered in Godot. Left 60% BLEND, right 100% MASK.](../images/godot-pine-opacity.webp)](conifers.md#foliage-opacity)

*Scots Pine in Godot 4.8 Forward+. Left 60% `BLEND`, right 100% `MASK`. Both use the same Game mesh and lighting.*

Inspect [Douglas Fir](https://samg-coder.github.io/ProcThreeTree/?species=Douglas+Fir&focus=foliage), [Western Redcedar](https://samg-coder.github.io/ProcThreeTree/?species=Western+Redcedar&focus=foliage) and [Western Larch](https://samg-coder.github.io/ProcThreeTree/?species=Western+Larch&focus=foliage). Close-up uses solid shoots near the inspection point. Game and Mobile project the same shoots onto folded cutouts.

[![Conifer shoots and their Game mesh triangle counts](../images/conifer-shoots.webp)](conifers.md#douglas-fir-western-redcedar-and-western-larch)

The 10 spruces and 44 true pines now follow their supporting branches. Spruces carry individual needles. Pines carry bundles along shoots that grow from buds near the branch tips. [Inspect Blue Spruce](https://samg-coder.github.io/ProcThreeTree/?species=Blue%20Spruce&focus=foliage), [inspect Scots Pine](https://samg-coder.github.io/ProcThreeTree/?species=Scots%20Pine&focus=foliage) or [compare the branches in WebGL and Godot](conifers.md).

[![Procedural oak, spruce, acacia, ginkgo and palm foliage with cherry, magnolia, pōhutukawa, wattle and apple details](../images/shoots-highlights-preview.webp)](shoots.md)

The flowering trees, [Apple Tree](https://samg-coder.github.io/ProcThreeTree/?species=Apple%20Tree) and Sweet Orange open with 3D blossoms or fruit throughout the crown. Use **Shape → Foliage → Inspect foliage** on any of the 906 trees. Orbit a [spruce shoot](https://samg-coder.github.io/ProcThreeTree/?species=Blue%20Spruce&focus=foliage), open a [cherry blossom](https://samg-coder.github.io/ProcThreeTree/?species=Cherry%20Bloom&focus=bloom) or inspect an [apple](https://samg-coder.github.io/ProcThreeTree/?species=Apple%20Tree&focus=fruit). Turn off **Isolate selection** to see the branch. [Browse the first 105 foliage renders, 15 blooms, two fruits and reference notes](shoots.md).

[Monterey Cypress](https://samg-coder.github.io/ProcThreeTree/?species=Monterey%20Cypress) has its own [coastal growth controls](species.md#monterey-cypress). Hold the seed constant and change exposure to compare upright growth with sweeping, wind-pruned limbs.

[![The fourteen new trees, from Great Basin Bristlecone Pine to Mexican Weeping Pine](../images/century.webp)](https://samg-coder.github.io/ProcThreeTree/?collection=century)

[Centenary collection](https://samg-coder.github.io/ProcThreeTree/?collection=century) · [Biome collection](https://samg-coder.github.io/ProcThreeTree/?collection=biomes) · [Full catalogue](species.md)

Build a high-elevation scene with [alpine trees](https://samg-coder.github.io/ProcThreeTree/?tags=alpine), fill an [orchard](https://samg-coder.github.io/ProcThreeTree/?tags=orchard) with apples and oranges or try the two opposing rows of paddle leaves on the [Traveller’s Tree](https://samg-coder.github.io/ProcThreeTree/?species=Traveller%E2%80%99s+Tree).
