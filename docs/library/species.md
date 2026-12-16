# Species library


When the filter panel is collapsed, the active filters appear below Search. Select the × on a filter to remove just that condition, or choose **Clear filters** to reset the search and all filters. Favourites stay saved when you clear the filter.

Use [country collections](countries.md) to narrow the library. **All categories → Countries** shows every tagged plant, including crops. **Native range · Kew** shows plants with a native record for that country. **Country additions** shows one of 69 groups from 453 new models. **Ecuador** has [mainland and Galápagos filters](ecuador.md). Select a tree and open **Shape → Epiphytes** to [attach plants to its branches](ecuador.md#attach-plants-to-a-tree). **Madagascar** has [separate filters](madagascar.md) for the six native baobabs and for species recorded as native only in Madagascar. **Brazil biomes** filters [Brazil](brazil.md) by six recorded phytogeographic domains. The number beside each menu item is the unfiltered count. Search and tags can reduce it further.

Under **All categories → Regional palettes**, choose [Colombian mountain forest](https://samg-coder.github.io/ProcThreeTree/?collection=colombia-forest&species=Quind%C3%ADo+Wax+Palm) or [Colombian páramo](https://samg-coder.github.io/ProcThreeTree/?collection=colombia-paramo&species=Frailej%C3%B3n) to browse three mountain forest presets or eight páramo presets. Choose [Colombia](https://samg-coder.github.io/ProcThreeTree/?collection=colombia&species=Red+Mangrove) to see all 194 presets. [Compare the original six additions with the field photos](colombia.md).

Choose **All categories → Regional palettes → Kutch · 13** to browse [Kutch plants](kutch.md). Search for `Khejri` to find the existing *Prosopis cineraria* preset. Saved projects keep the name `Ghaf Tree`.

[Browse new bushes](https://samg-coder.github.io/ProcThreeTree/?collection=bushes). Australian scrub, garden and hedge, woodland margins, arid scrub, and dwarf and trailing shrubs each add eight models. Choose **Bushes & shrubs** to see all 105. Fountain, columnar, vase, prostrate, layered and cushion growth change the cane structure, branching and outline.

**Scene → Shader wind** previews branch sway and leaf flutter. [Export the GLB with a Three.js shader](../guides/skeletal-wind.md#shader-wind).

Choose **All categories → All new trees · 295** to browse the [arboretum](arboretum.md). Start with the 24 material studies or choose a regional collection. The original 640 asset IDs are unchanged.

Open **All categories → Nature expansion · 72** to browse the [nine new collections](collections.md). They include trees, berries, kitchen herbs, orchids, air plants, mosses, liverworts, lichens, fungi, marsh plants, shells, timber, corals and sponges. Every one of the 1,538 assets is in a named collection.

For the earliest models, choose **First 101 trees**, **Original trees**, **Original shrubs**, **Original grasses** or **Original wildflowers** in the same menu. Under **Tree categories**, **Fern** shows the two tree ferns. The **Ferns** asset type lists the 16 ground ferns.

Choose **Wild landscapes · 24** under **All categories** to browse six habitat groups. The **Landscape palettes** group lets you isolate four presets for one region. Select **Forest** to use that selection as the species pool. [Compare the six palettes and open example scenes](landscapes.md).

Click the **TreeGen Studio** logo or title to return to the default editor, clearing the current view and filters. Save any edits you want to keep first.

[Open Understorey](https://samg-coder.github.io/ProcThreeTree/?collection=understorey) to browse five regional trios of shrubs, grasses and wildflowers. [See the gallery and botanical references](understorey.md).

[Open Woodlands](https://samg-coder.github.io/ProcThreeTree/?collection=woodlands) to browse 15 additional trees. [Compare the silhouettes and leaves](woodlands.md).

Choose **Wildflowers** and select **Inspect bloom** under **Shape** to move the camera to an open flower. **Frame plant** returns to the whole patch. [View the comparison gallery](flowers.md).

Choose **All categories → Habitats · 25** to [browse regional plants](habitats.md). Switching plant type clears an incompatible tree category and keeps any compatible growth variant.

Open [Field collections](field.md) for 100 plants in ten regional groups. Choose one from the category menu, then narrow it by growth form or habitat. **Fit** keeps the whole specimen in view as you compare a flower with a tree.

Select **Trees**, **Bushes & shrubs**, **Grasses**, **Wildflowers**, **Crops** or **Ferns** in the plant library. Choose a growth variant to filter compatible species and apply it when you select a thumbnail. [Compare shrubs, grass and flower presets](plants.md) and learn how to switch between card layouts.

Search by common or botanical name, filter by category or star a favourite. Combine words from names and tags in any order. Try **Australia orchid**, **red fan** or **purple kitchen**. Grid, List and Details use the same filters. Favourites stay on this device when the browser allows local storage.

Use **Add tag** to combine regions, habitats, tree types, visible traits, bark and foliage. Every selected tag must match. The tags below the current species name are clickable. Select **+** to reveal the remaining tags, remove an active tag with **×**, or choose **Clear filters** to return to all 1,538 assets. Sort by name, preset height, type, category, first region or geometry statistics. Filtering leaves the current tree in the viewport until you select another.

Open [European conifers, tallest first](https://samg-coder.github.io/ProcThreeTree/?tags=europe,conifer&sort=height-desc) for a worked example. Locations and habitats are suggestions for scene design. A species can have several regions and the tags do not describe its entire range.

### Regional palettes

[Browse the 50 regional species](regions.md) or choose a region from **All categories → Regional palettes**. Each region filters the library to two trees, a shrub, a grass and a wildflower. Set the forest species limit to at least five to use all five together.

### Monterey Cypress

[Open the sheltered tree](https://samg-coder.github.io/ProcThreeTree/?species=Monterey%20Cypress&exposure=0) · [Open the exposed tree](https://samg-coder.github.io/ProcThreeTree/?species=Monterey%20Cypress&exposure=0.85)

![Seed 831 in shelter on the left and under coastal exposure on the right](../images/monterey.webp)

Both trees use seed 831. Under **Shape → Coastal growth**, move **Exposure** from 0 to 1 to lower the crown, reduce windward foliage and extend the leeward branches. **Wind direction** sets the direction of growth downwind. Zero points along +X, 90° along +Z. The Wind toolbar button controls temporary animation independently.

The model approximates long-term coastal pruning. It does not simulate salt deposition or wind loads. See the [Gymnosperm Database description](https://s3.lite.msu.edu/res/msu/botonl/b_online/earle/cu/cup/macrocarpa.htm) and [Royal Botanic Gardens Victoria](https://hortflora.rbg.vic.gov.au/taxon/ad8abc98-5340-11e7-b82b-005056b0018f). In the module, try the following recipe.

```js
const tree = createTree({ species: 'Monterey Cypress', seed: 831, coastalExposure: 0.85, windAngle: 0 })
```

[Open a coastal cypress grove](https://samg-coder.github.io/ProcThreeTree/?view=forest&tags=california,coastal,windswept&count=1000). The trees share a prevailing wind with small variations in orientation.

### Centenary collection

[Open the 14 presets](https://samg-coder.github.io/ProcThreeTree/?collection=century). The gallery follows the table by row. In **Material**, use **Fruit colour** for Apple Tree and Sweet Orange. Their fruit uses crossed cutout cards in the same atlas as the leaves.

![Fourteen new tree presets](../images/century.webp)

| Species | Botanical name | Details to inspect |
| --- | --- | --- |
| [Great Basin Bristlecone Pine](https://samg-coder.github.io/ProcThreeTree/?collection=century&species=Great+Basin+Bristlecone+Pine) | *Pinus longaeva* | Gnarled trunk and exposed windward snags |
| [Swiss Stone Pine](https://samg-coder.github.io/ProcThreeTree/?collection=century&species=Swiss+Stone+Pine) | *Pinus cembra* | Dense, tapering crown of alpine pine needles |
| [Himalayan Rhododendron](https://samg-coder.github.io/ProcThreeTree/?collection=century&species=Himalayan+Rhododendron) | *Rhododendron arboreum* | Scarlet flower heads and narrow leaves |
| [Mountain Birch](https://samg-coder.github.io/ProcThreeTree/?collection=century&species=Mountain+Birch) | *Betula pubescens subsp. czerepanovii* | Low, leaning clump with pale stems |
| [Andean Polylepis](https://samg-coder.github.io/ProcThreeTree/?collection=century&species=Andean+Polylepis) | *Polylepis tarapacana* | Multiple twisted leaders with copper-coloured bark |
| [Silver Tree Fern](https://samg-coder.github.io/ProcThreeTree/?collection=century&species=Silver+Tree+Fern) | *Cyathea dealbata* | Tall fibrous trunk and spreading fronds |
| [Chilean Wine Palm](https://samg-coder.github.io/ProcThreeTree/?collection=century&species=Chilean+Wine+Palm) | *Jubaea chilensis* | Thick column with a dense feathered crown |
| [Traveller’s Tree](https://samg-coder.github.io/ProcThreeTree/?collection=century&species=Traveller%E2%80%99s+Tree) | *Ravenala madagascariensis* | Opposing ranks of paddle leaves with split edges |
| [Sea Grape](https://samg-coder.github.io/ProcThreeTree/?collection=century&species=Sea+Grape) | *Coccoloba uvifera* | Round leaves with strongly coloured veins |
| [Argan Tree](https://samg-coder.github.io/ProcThreeTree/?collection=century&species=Argan+Tree) | *Sideroxylon spinosum* | Rugged low trunk and broad, open canopy |
| [Sweet Orange](https://samg-coder.github.io/ProcThreeTree/?collection=century&species=Sweet+Orange) | *Citrus × sinensis* | Rounded crown and orange fruit clusters |
| [Apple Tree](https://samg-coder.github.io/ProcThreeTree/?collection=century&species=Apple+Tree) | *Malus domestica* | Spreading crown and red fruit clusters |
| [Ghaf Tree](https://samg-coder.github.io/ProcThreeTree/?collection=century&species=Ghaf+Tree) | *Prosopis cineraria* | Fine compound foliage hanging from a wide crown |
| [Mexican Weeping Pine](https://samg-coder.github.io/ProcThreeTree/?collection=century&species=Mexican+Weeping+Pine) | *Pinus patula* | High tiers of descending needle sprays |

### Biome collection

[Browse the 20 biome presets](https://samg-coder.github.io/ProcThreeTree/?collection=biomes). The gallery follows the table from left to right. Each species link opens its editable preset.

![Twenty procedural trees for cold, dry, wet and tropical scenes](../images/biomes.webp)

| Species | Botanical name | Details to inspect |
| --- | --- | --- |
| [Cuban Royal Palm](https://samg-coder.github.io/ProcThreeTree/?collection=biomes&species=Cuban+Royal+Palm) | *Roystonea regia* | Pale swollen stem with a green crownshaft |
| [Tamarack](https://samg-coder.github.io/ProcThreeTree/?collection=biomes&species=Tamarack) | *Larix laricina* | Gold needles on a narrow boreal crown |
| [Golden Wattle](https://samg-coder.github.io/ProcThreeTree/?collection=biomes&species=Golden+Wattle) | *Acacia pycnantha* | Golden sprays among blue-green phyllodes |
| [Quiver Tree](https://samg-coder.github.io/ProcThreeTree/?collection=biomes&species=Quiver+Tree) | *Aloidendron dichotomum* | Repeated forks topped with succulent rosettes |
| [Brazil Nut Tree](https://samg-coder.github.io/ProcThreeTree/?collection=biomes&species=Brazil+Nut+Tree) | *Bertholletia excelsa* | High crown above a long exposed bole |
| [Tasmanian Tree Fern](https://samg-coder.github.io/ProcThreeTree/?collection=biomes&species=Tasmanian+Tree+Fern) | *Dicksonia antarctica* | Arching fronds divided into paired pinnae |
| [Chilean Firebush](https://samg-coder.github.io/ProcThreeTree/?collection=biomes&species=Chilean+Firebush) | *Embothrium coccineum* | Scarlet flowers among dark leaves |
| [Doum Palm](https://samg-coder.github.io/ProcThreeTree/?collection=biomes&species=Doum+Palm) | *Hyphaene thebaica* | Forking stems with pleated fans |
| [Snow Gum](https://samg-coder.github.io/ProcThreeTree/?collection=biomes&species=Snow+Gum) | *Eucalyptus pauciflora* | Pale, leaning stems in a loose clump |
| [Siberian Fir](https://samg-coder.github.io/ProcThreeTree/?collection=biomes&species=Siberian+Fir) | *Abies sibirica* | Dense evergreen spire |
| [Guanacaste](https://samg-coder.github.io/ProcThreeTree/?collection=biomes&species=Guanacaste) | *Enterolobium cyclocarpum* | Low spreading umbrella crown |
| [Açaí Palm](https://samg-coder.github.io/ProcThreeTree/?collection=biomes&species=A%C3%A7a%C3%AD+Palm) | *Euterpe oleracea* | Several slender stems sharing a base |
| [Desert Ironwood](https://samg-coder.github.io/ProcThreeTree/?collection=biomes&species=Desert+Ironwood) | *Olneya tesota* | Small lavender flowers on a dryland crown |
| [Kauri](https://samg-coder.github.io/ProcThreeTree/?collection=biomes&species=Kauri) | *Agathis australis* | Massive columnar trunk |
| [Lenga Beech](https://samg-coder.github.io/ProcThreeTree/?collection=biomes&species=Lenga+Beech) | *Nothofagus pumilio* | Wind-shaped red autumn canopy |
| [Loop-root Mangrove](https://samg-coder.github.io/ProcThreeTree/?collection=biomes&species=Loop-root+Mangrove) | *Rhizophora mucronata* | Arched stilt roots and descending braces |
| [Date Palm](https://samg-coder.github.io/ProcThreeTree/?collection=biomes&species=Date+Palm) | *Phoenix dactylifera* | Dense silver-green fountain of fronds |
| [Jack Pine](https://samg-coder.github.io/ProcThreeTree/?collection=biomes&species=Jack+Pine) | *Pinus banksiana* | Irregular tiers of needles |
| [Black Alder](https://samg-coder.github.io/ProcThreeTree/?collection=biomes&species=Black+Alder) | *Alnus glutinosa* | Several stems rising from wet ground |
| [Tualang](https://samg-coder.github.io/ProcThreeTree/?collection=biomes&species=Tualang) | *Koompassia excelsa* | Tall buttresses and an elevated crown |

### Canopy collection

[Open the ten canopy presets](https://samg-coder.github.io/ProcThreeTree/?collection=canopy). The gallery follows the table from left to right, starting with the top row. Search accepts names with or without accents and apostrophes, including `pohutukawa` and `parana`.

![The canopy collection rendered from their default recipes](../images/canopy.webp)

| Species | Botanical name | Details to inspect |
| --- | --- | --- |
| [Pōhutukawa](https://samg-coder.github.io/ProcThreeTree/?collection=canopy&species=P%C5%8Dhutukawa) | *Metrosideros excelsa* | Scarlet brush flowers on a low, leaning crown |
| [Norfolk Island Pine](https://samg-coder.github.io/ProcThreeTree/?collection=canopy&species=Norfolk+Island+Pine) | *Araucaria heterophylla* | Regular whorls of fine sprays on a narrow cone |
| [Grandidier’s Baobab](https://samg-coder.github.io/ProcThreeTree/?collection=canopy&species=Grandidier%E2%80%99s+Baobab) | *Adansonia grandidieri* | A tall, thick trunk with a short crown of palmate leaves |
| [Himalayan Birch](https://samg-coder.github.io/ProcThreeTree/?collection=canopy&species=Himalayan+Birch) | *Betula utilis* | Three white stems growing from a shared base |
| [Blue Palo Verde](https://samg-coder.github.io/ProcThreeTree/?collection=canopy&species=Blue+Palo+Verde) | *Parkinsonia florida* | Green bark and yellow flowers among fine leaflets |
| [Paraná Pine](https://samg-coder.github.io/ProcThreeTree/?collection=canopy&species=Paran%C3%A1+Pine) | *Araucaria angustifolia* | Long bare limbs with upward branches and terminal scales |
| [Persian Silk Tree](https://samg-coder.github.io/ProcThreeTree/?collection=canopy&species=Persian+Silk+Tree) | *Albizia julibrissin* | Pale pink flower clusters above a broad canopy |
| [Windmill Palm](https://samg-coder.github.io/ProcThreeTree/?collection=canopy&species=Windmill+Palm) | *Trachycarpus fortunei* | Pleated fans on a slender, fibrous trunk |
| [Fever Tree](https://samg-coder.github.io/ProcThreeTree/?collection=canopy&species=Fever+Tree) | *Vachellia xanthophloea* | Yellow-green bark and airy compound foliage |
| [American Tulip Tree](https://samg-coder.github.io/ProcThreeTree/?collection=canopy&species=American+Tulip+Tree) | *Liriodendron tulipifera* | Gold leaves with four lobes and a notched tip |

### Forest collection

[Open the 20 presets](https://samg-coder.github.io/ProcThreeTree/?collection=forest). The gallery follows the table from left to right, starting with the top row.

![Forest collection rendered from the default recipes](../images/forest.webp)

| Species | Botanical name | Selected tags |
| --- | --- | --- |
| [Norway Spruce](https://samg-coder.github.io/ProcThreeTree/?collection=forest&species=Norway+Spruce) | *Picea abies* | temperate · boreal · mountain · evergreen · conical · drooping |
| [Douglas Fir](https://samg-coder.github.io/ProcThreeTree/?collection=forest&species=Douglas+Fir) | *Pseudotsuga menziesii* | temperate · mountain · coastal · rainforest · evergreen · conical |
| [Black Spruce](https://samg-coder.github.io/ProcThreeTree/?collection=forest&species=Black+Spruce) | *Picea mariana* | boreal · wetland · evergreen · columnar |
| [Eastern White Pine](https://samg-coder.github.io/ProcThreeTree/?collection=forest&species=Eastern+White+Pine) | *Pinus strobus* | temperate · mountain · evergreen · tiered |
| [Japanese Black Pine](https://samg-coder.github.io/ProcThreeTree/?collection=forest&species=Japanese+Black+Pine) | *Pinus thunbergii* | temperate · coastal · evergreen · windswept · tiered |
| [Deodar Cedar](https://samg-coder.github.io/ProcThreeTree/?collection=forest&species=Deodar+Cedar) | *Cedrus deodara* | temperate · mountain · evergreen · tiered · drooping |
| [Canary Island Date Palm](https://samg-coder.github.io/ProcThreeTree/?collection=forest&species=Canary+Island+Date+Palm) | *Phoenix canariensis* | subtropical · coastal · dry · evergreen · arching |
| [California Fan Palm](https://samg-coder.github.io/ProcThreeTree/?collection=forest&species=California+Fan+Palm) | *Washingtonia filifera* | desert · dry · riparian · evergreen · fan-shaped |
| [Cabbage Tree](https://samg-coder.github.io/ProcThreeTree/?collection=forest&species=Cabbage+Tree) | *Cordyline australis* | temperate · coastal · wetland · evergreen · rosette |
| [Sugar Maple](https://samg-coder.github.io/ProcThreeTree/?collection=forest&species=Sugar+Maple) | *Acer saccharum* | temperate · woodland · deciduous · autumn · orange · rounded |
| [American Sycamore](https://samg-coder.github.io/ProcThreeTree/?collection=forest&species=American+Sycamore) | *Platanus occidentalis* | temperate · riparian · woodland · deciduous · spreading |
| [Northern Red Oak](https://samg-coder.github.io/ProcThreeTree/?collection=forest&species=Northern+Red+Oak) | *Quercus rubra* | temperate · woodland · deciduous · autumn · red · spreading |
| [Sweetgum](https://samg-coder.github.io/ProcThreeTree/?collection=forest&species=Sweetgum) | *Liquidambar styraciflua* | temperate · subtropical · wetland · deciduous · autumn · red · conical |
| [European Hornbeam](https://samg-coder.github.io/ProcThreeTree/?collection=forest&species=European+Hornbeam) | *Carpinus betulus* | temperate · woodland · deciduous · rounded |
| [Southern Magnolia](https://samg-coder.github.io/ProcThreeTree/?collection=forest&species=Southern+Magnolia) | *Magnolia grandiflora* | temperate · subtropical · woodland · evergreen · white · rounded |
| [Golden Trumpet Tree](https://samg-coder.github.io/ProcThreeTree/?collection=forest&species=Golden+Trumpet+Tree) | *Handroanthus chrysotrichus* | tropical · subtropical · woodland · deciduous · yellow · spreading |
| [Silk Floss Tree](https://samg-coder.github.io/ProcThreeTree/?collection=forest&species=Silk+Floss+Tree) | *Ceiba speciosa* | tropical · subtropical · dry · deciduous · pink · spreading |
| [Cork Oak](https://samg-coder.github.io/ProcThreeTree/?collection=forest&species=Cork+Oak) | *Quercus suber* | mediterranean · dry · woodland · evergreen · spreading |
| [Marula](https://samg-coder.github.io/ProcThreeTree/?collection=forest&species=Marula) | *Sclerocarya birrea* | savanna · dry · woodland · deciduous · spreading |
| [Moreton Bay Fig](https://samg-coder.github.io/ProcThreeTree/?collection=forest&species=Moreton+Bay+Fig) | *Ficus macrophylla* | subtropical · rainforest · coastal · evergreen · spreading · buttressed |

### World collection

[Open the 10 presets](https://samg-coder.github.io/ProcThreeTree/?collection=latest). The gallery follows the table from left to right, starting with the top row.

![World collection rendered from the default recipes](../images/latest.webp)

| Species | Botanical name | Details to inspect |
| --- | --- | --- |
| [Italian Stone Pine](https://samg-coder.github.io/ProcThreeTree/?collection=latest&species=Italian+Stone+Pine) | *Pinus pinea* | A high, spreading umbrella of dark needles above a bare trunk |
| [Eastern Redbud](https://samg-coder.github.io/ProcThreeTree/?collection=latest&species=Eastern+Redbud) | *Cercis canadensis* | Pink blossom clusters along the wood and heart-shaped spring leaves |
| [Joshua Tree](https://samg-coder.github.io/ProcThreeTree/?collection=latest&species=Joshua+Tree) | *Yucca brevifolia* | Elbowed arms with dense, spiky rosettes at their tips |
| [Red Mangrove](https://samg-coder.github.io/ProcThreeTree/?collection=latest&species=Red+Mangrove) | *Rhizophora mangle* | Arching prop roots that fork before they reach the ground |
| [Bismarck Palm](https://samg-coder.github.io/ProcThreeTree/?collection=latest&species=Bismarck+Palm) | *Bismarckia nobilis* | Silver-blue pleated fans on long stalks around a stout stem |
| [European Larch](https://samg-coder.github.io/ProcThreeTree/?collection=latest&species=European+Larch) | *Larix decidua* | Gold autumn needles on drooping side shoots with upturned tips |
| [Rainbow Eucalyptus](https://samg-coder.github.io/ProcThreeTree/?collection=latest&species=Rainbow+Eucalyptus) | *Eucalyptus deglupta* | Long strips of peeling green, ochre and mauve bark beneath a high crown |
| [Quaking Aspen](https://samg-coder.github.io/ProcThreeTree/?collection=latest&species=Quaking+Aspen) | *Populus tremuloides* | Pale trunk with dark scars and rounded, toothed yellow leaves |
| [Golden Chain Tree](https://samg-coder.github.io/ProcThreeTree/?collection=latest&species=Golden+Chain+Tree) | *Laburnum anagyroides* | Pendent yellow flower clusters among three-part leaves |
| [Kapok](https://samg-coder.github.io/ProcThreeTree/?collection=latest&species=Kapok) | *Ceiba pentandra* | Tall buttresses, palm-like leaflets and a broad, tiered canopy |

### Global collection

[Open the global collection](https://samg-coder.github.io/ProcThreeTree/?collection=global).

![Ten species rendered from their default recipes](../images/global.webp)

| Species | Botanical name | Details to inspect |
| --- | --- | --- |
| [African Baobab](https://samg-coder.github.io/ProcThreeTree/?collection=global&species=African+Baobab) | *Adansonia digitata* | Swollen trunk with finger-like leaflets |
| [Coast Redwood](https://samg-coder.github.io/ProcThreeTree/?collection=global&species=Coast+Redwood) | *Sequoia sempervirens* | Tall straight trunk, reddish bark and a tapered crown |
| [Ginkgo](https://samg-coder.github.io/ProcThreeTree/?collection=global&species=Ginkgo) | *Ginkgo biloba* | Golden fans with notched rims and radiating veins |
| [Mediterranean Olive](https://samg-coder.github.io/ProcThreeTree/?collection=global&species=Mediterranean+Olive) | *Olea europaea* | Twisting, fluted trunk and silvery leaves |
| [Monkey Puzzle](https://samg-coder.github.io/ProcThreeTree/?collection=global&species=Monkey+Puzzle) | *Araucaria araucana* | Upturned branches in whorls with overlapping scales |
| [Dragon's Blood Tree](https://samg-coder.github.io/ProcThreeTree/?collection=global&species=Dragon%27s+Blood+Tree) | *Dracaena cinnabari* | Repeated forks ending in rosettes of sword-shaped leaves |
| [Indian Banyan](https://samg-coder.github.io/ProcThreeTree/?collection=global&species=Indian+Banyan) | *Ficus benghalensis* | Hanging roots and thicker props reaching the ground |
| [Royal Poinciana](https://samg-coder.github.io/ProcThreeTree/?collection=global&species=Royal+Poinciana) | *Delonix regia* | Scarlet flowers and green compound leaves in a shared atlas |
| [Bald Cypress](https://samg-coder.github.io/ProcThreeTree/?collection=global&species=Bald+Cypress) | *Taxodium distichum* | Flared base, root knees and copper autumn foliage |
| [European Beech](https://samg-coder.github.io/ProcThreeTree/?collection=global&species=European+Beech) | *Fagus sylvatica* | Smooth grey bark and a dense, rounded crown |

### Original species

![The original 16 presets arranged in four rows](../images/species.webp)

| Row | 1 | 2 | 3 | 4 |
| --- | --- | --- | --- | --- |
| 1 | English Oak | Silver Birch | Red Maple | Blue Spruce |
| 2 | Golden Ash | Scots Pine | Cherry Bloom | Lombardy |
| 3 | Weeping Willow | River Red Gum | Flat-top Acacia | Japanese Maple |
| 4 | Coconut Palm | Atlas Cedar | Jacaranda | Italian Cypress |

Compare the curved limbs and hanging shoots of Weeping Willow with the flat crown of Acacia. Coconut Palm grows arching fronds with paired leaflets. Atlas Cedar and Japanese Maple form tiers of branches.
