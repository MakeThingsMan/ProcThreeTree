# Leaf shapes and botanical references

## Branch cards

In **Shape → Foliage → Branch cards**, select **Single** to replace the final twig and its leaves with one folded, cutout surface. **Crossed** adds a second surface at right angles for silhouettes seen from the side. **Leaves per card** changes the procedural texture, not the number of surfaces. Conifers group needle sprays rather than individual needles.

For example, `createTree({ species: 'English Oak', branchCards: 'single', cardLeaves: 17 })` uses the tree's own foliage and bark colours. The cards share the leaf material and export with the mesh. Reduced mesh levels simplify the fold. Leaf transforms identify each surface as a `shoot`, not each painted leaf.

The option applies to the entire recipe, including Close-up. Leave it **Off** for individual foliage or detailed flower geometry. Bare trees retain their twigs, and hand-drawn branches retain their support wood. Plants without branching shoots, such as succulents, have no card control.

Shrubs have cards too. Each one shows a leafy shoot with the shrub's own leaf size, shape and colour. Flowers and fruit stay separate, in front of the leaves. Shrub cards start at 32 leaves and take up to 60. With crossed cards, Common Lilac goes from 68,536 to 22,016 triangles. Winterberry, Golden Bell and Pussy Willow flower or fruit on bare wood and offer cards once they are in leaf.

For a lighter bush, set **Each card holds** to **A whole branch**. Only the main stems stay solid, and larger cards take the place of the side branches and their twigs. Common Hazel drops from 15,846 to about 7,000 triangles with single cards. Shrubs that show their own twigs, such as Pilu and Gugal, don't have this choice. In code, use `cardSpan: 'branch'`.

### Palms, ferns and flowers

Palms and tree ferns put a whole frond on each card. Coconut Palm goes from 30,596 to 12,016 triangles, and the fronds keep their curve. Fan palms use fewer, simpler blades instead of a flat picture.

Small ferns and flowers have their own switch. Set **Mesh detail** to **Close-up**, then turn on **Frond cards** or **Flower cards**. TreeGen draws one plant from the side and its flower head from above, and stands the pictures on crossed cards. Oxeye Daisy goes from 79,600 to 240 triangles. Use it for plants seen from a few metres away. In code, use `createTree({ species: 'Oxeye Daisy', detail: 'closeup', patchCards: 'on' })`.

![Common Lilac without and with crossed cards, Bigleaf Hydrangea with crossed cards, and an English Oak with its lower or upper leaves removed](../images/shrub-cards.webp)

**Branch splits** adds long forks to the painted shoot. **Fan width** sets their spread. **Stem thickness** and **Normal strength** control the wood and relief. The first row below uses 23 leaves and three splits with fan widths of 1 and 0.1.

**Tip alignment** turns cards toward the parent branch direction. **Tip clustering** concentrates shoots near the end. **Scale variation** changes size within a seeded range. Use negative **Card droop** to lift tips. These settings apply to the mesh, including cards with imported textures.

![Wide and narrow fans, an English Oak crown and crossed cards on Black Bamboo](../images/cards-comparison.jpg)

## Light the crown as one mass

**Rounded shading** bends the leaf normals away from the middle of the crown. At 0 every leaf or card catches the light on its own. Higher values give soft, even light across the crown and hide the edges of large cards. Try 0.6 to 0.8 with branch cards. The normals are part of the mesh, so every export has them.

**Inner shade** sets how much darker the leaves inside the crown are. The value 1 is the usual look, 0 removes the shade and 2 deepens it.

In code, use `leafRounding: 0.7` and `crownShade: 1.3`.

## Limit leaves by height

Under **Shape → Foliage**, **Lowest leaves** and **Highest leaves** remove the leaves below or above a share of the plant's height. The branches stay. Flowers and fruit go with the leaves around them. The edge varies a little from branch to branch, so it does not look trimmed. To move the branches themselves, use **Crown start**.

In code, use `createTree({ species: 'English Oak', leafLow: 0.45, leafHigh: 1 })`.

## Custom textures

Open **Material → Custom textures**, expand **Bark**, **Leaf**, **Branch card** or **Cut wood**, and import PNG, JPEG or WebP images. Supply a single blade or shoot on a transparent background, base at bottom centre. A separate grayscale opacity map overrides albedo alpha. Use **Remove** to restore a generated channel. Activate cards in Shape to see a card override. **Cut wood** appears once the tree has a cut or broken end. Its image holds all the ends side by side, so export the current maps first and paint over them.

- Albedo uses sRGB. Supply tangent-space normals and linear data maps. ORM stores occlusion in red, roughness in green and metalness in blue. Individual grayscale maps override those channels. Height occupies the fourth ORM channel.
- Choose texture resolution before importing. Studio fits each image into a square at up to 2048 pixels, bounded by the current texture size or the half-width of an atlas tile. On bamboo, stems and blades share the leaf atlas.
- Save a plant JSON to keep the embedded images. Large recipes can exceed the link budget. The encoded image set has a 28 MiB limit. Studio uses the same maps for preview and mesh export.

The example applies Silver Birch bark and Red Maple foliage maps to an English Oak. The geometry and camera stay fixed within each pair.

![Bark, leaf, branch card and normal map replacements](../images/textures-comparison.jpg)

## Reference galleries

The [evergreen comparison gallery](../library/evergreen-comparisons.md) shows 23 revised trees. Switch to Close-up to inspect the scale pairs on Italian Cypress and Monterey Cypress, the lateral needles on Siberian Fir and the flat sprays of English Yew. Balanced uses a projection of the same shoot. The galleries below the Monterey Cypress sample are historical examples.

The [broadleaf gallery](../library/broadleaf-comparisons.md) compares the crowns, bark and leaves of 78 trees and four shrubs. The first foliage tile is shown at its model proportions.

The [plant comparison gallery](../library/plant-comparisons.md) shows the revised bark, leaf and shoot maps for five birches, Quaking Aspen, Ginkgo and seven conifers.

The [spruce gallery](../library/conifers.md) shows the current branching shoots for all ten spruces and supersedes their samples in the original chart below.

[Editor](https://samg-coder.github.io/ProcThreeTree/) · [Species library](../library/species.md) · [Foliage profiles](../../src/foliage.js)

![Monterey Cypress scale foliage](../images/monterey-leaf.webp)

![Procedural foliage samples for the first 100 species](../images/foliage.webp)

Each sample shows the first foliage tile at its nominal card proportions. The chart scales each sample to fit its cell. The actual trees vary the size and orientation, curve or fold the geometry and use up to four tiles. A conifer tile represents a short shoot. A palm tile may represent one leaflet, and a fern tile represents a section of the frond.

[See the habitat gallery](../library/habitats.md) for Paper Birch, Black Tupelo, Mango, Tawa and the newer shrubs.

Inspect [the first 105 trees](../library/shoots.md) and [15 woodland additions](../library/woodlands.md) in 3D. The tiles above show Balanced mode. Close-up reserves the fourth tile for the surfaces of the detailed meshes.

## What to inspect

Choose a tree in the first column, then use **Material → Foliage → Albedo** to inspect its complete atlas. The second column links to reference material for the species. The images above come from the procedural generator.

- Compare the lobes of Red Maple, Japanese Maple and Sugar Maple. Their depth, width and edge teeth differ. English Oak has rounded lobes, while Northern Red Oak has pointed ones.
- Check the rachis and the size and spacing of the leaflets on Golden Ash, acacias and Persian Silk Tree. Small secondary leaflets are grouped on the card to keep the triangle count manageable.
- For Cherry Bloom, Jacaranda and Golden Trumpet Tree, the two foliage tiles and two flower tiles use separate colours. The shape of the foliage still shows between flowers.
- Compare the parallel veins of palm leaflets with the radiating folds of fan palms, and the curved blades of River Red Gum with the narrower willow leaves.

The profiles interpret botanical descriptions for real-time graphics. Individual needle counts, complex branching and leaf proportions are approximations. Changing **Material → Profile** to another shape selects its generic form. The built-in profile restores species-specific adjustments.

## Reference index

| Open in TreeGen | Botanical reference |
| --- | --- |
| [English Oak](https://samg-coder.github.io/ProcThreeTree/?species=English%20Oak) | [Quercus robur](https://hortflora.rbg.vic.gov.au/taxon/ad8df7fa-5340-11e7-b82b-005056b0018f) |
| [Silver Birch](https://samg-coder.github.io/ProcThreeTree/?species=Silver%20Birch) | [Betula pendula](https://hortflora.rbg.vic.gov.au/taxon/ad8e0916-5340-11e7-b82b-005056b0018f) |
| [Red Maple](https://samg-coder.github.io/ProcThreeTree/?species=Red%20Maple) | [Acer rubrum](https://pmc.ncbi.nlm.nih.gov/articles/PMC3827356/pdf/#page=18) |
| [Blue Spruce](https://samg-coder.github.io/ProcThreeTree/?species=Blue%20Spruce) | [Picea pungens](https://hortflora.rbg.vic.gov.au/taxon/ad8b1896-5340-11e7-b82b-005056b0018f) |
| [Golden Ash](https://samg-coder.github.io/ProcThreeTree/?species=Golden%20Ash) | [Fraxinus excelsior](https://vicflora.rbg.vic.gov.au/flora/taxon/fc2622ed-46f4-4a2b-9907-9917b14585ca) |
| [Scots Pine](https://samg-coder.github.io/ProcThreeTree/?species=Scots%20Pine) | [Pinus sylvestris](https://www.ucc.ie/en/tree-explorers/trees/a-z/pinussylvestris/) |
| [Cherry Bloom](https://samg-coder.github.io/ProcThreeTree/?species=Cherry%20Bloom) | [Prunus serrulata](https://www.nzpcn.org.nz/flora/species/prunus-serrulata/?download=pdf#page=1) |
| [Lombardy](https://samg-coder.github.io/ProcThreeTree/?species=Lombardy) | [Populus nigra](https://ask.ifas.ufl.edu/publication/ST501) |
| [Weeping Willow](https://samg-coder.github.io/ProcThreeTree/?species=Weeping%20Willow) | [Salix babylonica](https://hortflora.rbg.vic.gov.au/taxon/ad92c37a-5340-11e7-b82b-005056b0018f) |
| [River Red Gum](https://samg-coder.github.io/ProcThreeTree/?species=River%20Red%20Gum) | [Eucalyptus camaldulensis](https://vicflora.rbg.vic.gov.au/flora/taxon/b81ef7c6-89a0-45d7-9b2b-cebb16c7033a) |
| [Flat-top Acacia](https://samg-coder.github.io/ProcThreeTree/?species=Flat-top%20Acacia) | [Vachellia tortilis](https://biodiversityadvisor.sanbi.org/search/detail/35081161-63a7-45f4-9aff-b06f993aa774) |
| [Japanese Maple](https://samg-coder.github.io/ProcThreeTree/?species=Japanese%20Maple) | [Acer palmatum](https://hortflora.rbg.vic.gov.au/taxon/ad9c508e-5340-11e7-b82b-005056b0018f) |
| [Coconut Palm](https://samg-coder.github.io/ProcThreeTree/?species=Coconut%20Palm) | [Cocos nucifera](https://hort.ifas.ufl.edu/trees/cocnuca.pdf#page=2) |
| [Atlas Cedar](https://samg-coder.github.io/ProcThreeTree/?species=Atlas%20Cedar) | [Cedrus atlantica](https://uri.yale.edu/sites/default/files/publication/files/uri-guidetonewhavenstrees-web_2.pdf#page=25) |
| [Jacaranda](https://samg-coder.github.io/ProcThreeTree/?species=Jacaranda) | [Jacaranda mimosifolia](https://hortflora.rbg.vic.gov.au/taxon/ada33e62-5340-11e7-b82b-005056b0018f) |
| [Italian Cypress](https://samg-coder.github.io/ProcThreeTree/?species=Italian%20Cypress) | [Cupressus sempervirens](https://www.rhs.org.uk/plants/5079/cupressus-sempervirens/details) |
| [African Baobab](https://samg-coder.github.io/ProcThreeTree/?species=African%20Baobab) | [Adansonia digitata](https://www.zimbabweflora.co.zw/speciesdata/species.php?species_id=139770) |
| [Coast Redwood](https://samg-coder.github.io/ProcThreeTree/?species=Coast%20Redwood) | [Sequoia sempervirens](https://friendsofsanpedrovalleypark.org/coast-redwood/) |
| [Ginkgo](https://samg-coder.github.io/ProcThreeTree/?species=Ginkgo) | [Ginkgo biloba](https://edis.ifas.ufl.edu/publication/ST273/pdf#page=2) |
| [Mediterranean Olive](https://samg-coder.github.io/ProcThreeTree/?species=Mediterranean%20Olive) | [Olea europaea](https://vicflora.rbg.vic.gov.au/flora/taxon/d89d5b58-21a1-4acc-9d0e-0502dd9b7b83) |
| [Monkey Puzzle](https://samg-coder.github.io/ProcThreeTree/?species=Monkey%20Puzzle) | [Araucaria araucana](https://hortflora.rbg.vic.gov.au/taxon/ad8a66a8-5340-11e7-b82b-005056b0018f) |
| [Dragon's Blood Tree](https://samg-coder.github.io/ProcThreeTree/?species=Dragon%27s%20Blood%20Tree) | [Dracaena cinnabari](https://www.rhs.org.uk/plants/20885/dracaena-cinnabari/details) |
| [Indian Banyan](https://samg-coder.github.io/ProcThreeTree/?species=Indian%20Banyan) | [Ficus benghalensis](https://research.iitmandi.ac.in/botanical/Plantdescription/Ficus%20benghalensis.pdf#page=1) |
| [Royal Poinciana](https://samg-coder.github.io/ProcThreeTree/?species=Royal%20Poinciana) | [Delonix regia](https://ask.ifas.ufl.edu/publication/ST228/pdf#page=2) |
| [Bald Cypress](https://samg-coder.github.io/ProcThreeTree/?species=Bald%20Cypress) | [Taxodium distichum](https://hort.ifas.ufl.edu/trees/TAXDISA.pdf#page=2) |
| [European Beech](https://samg-coder.github.io/ProcThreeTree/?species=European%20Beech) | [Fagus sylvatica](https://herbaria.plants.ox.ac.uk/bol/plants400/Profiles/EF/Fagus) |
| [Italian Stone Pine](https://samg-coder.github.io/ProcThreeTree/?species=Italian%20Stone%20Pine) | [Pinus pinea](https://plantnet.rbgsyd.nsw.gov.au/cgi-bin/NSWfl.pl?lvl=sp&name=Pinus~pinea&page=nswfl) |
| [Eastern Redbud](https://samg-coder.github.io/ProcThreeTree/?species=Eastern%20Redbud) | [Cercis canadensis](https://edis.ifas.ufl.edu/publication/ST145/pdf#page=2) |
| [Joshua Tree](https://samg-coder.github.io/ProcThreeTree/?species=Joshua%20Tree) | [Yucca brevifolia](https://psfaculty.plantsciences.ucdavis.edu/courses/enh101/Favorite%20Tree%2CPDFs/JoeSchlottman.pdf#page=4) |
| [Red Mangrove](https://samg-coder.github.io/ProcThreeTree/?species=Red%20Mangrove) | [Rhizophora mangle](https://ask.ifas.ufl.edu/publication/FR460.pdf#page=2) |
| [Bismarck Palm](https://samg-coder.github.io/ProcThreeTree/?species=Bismarck%20Palm) | [Bismarckia nobilis](https://hortflora.rbg.vic.gov.au/taxon/adad1f2c-5340-11e7-b82b-005056b0018f) |
| [European Larch](https://samg-coder.github.io/ProcThreeTree/?species=European%20Larch) | [Larix decidua](https://www.pubs.ext.vt.edu/content/pubs_ext_vt_edu/en/3010/3010-1481/3010-1481.html) |
| [Rainbow Eucalyptus](https://samg-coder.github.io/ProcThreeTree/?species=Rainbow%20Eucalyptus) | [Eucalyptus deglupta](https://www.nparks.gov.sg/FloraFaunaWeb/Flora/2/8/2886) |
| [Quaking Aspen](https://samg-coder.github.io/ProcThreeTree/?species=Quaking%20Aspen) | [Populus tremuloides](https://dnr.illinois.gov/content/dam/soi/en/web/dnr/inpc/documents/vmg/vmg-18-quaking-aspen-revised-2017.pdf#page=1) |
| [Golden Chain Tree](https://samg-coder.github.io/ProcThreeTree/?species=Golden%20Chain%20Tree) | [Laburnum anagyroides](https://ask.ifas.ufl.edu/publication/ST340/pdf#page=2) |
| [Kapok](https://samg-coder.github.io/ProcThreeTree/?species=Kapok) | [Ceiba pentandra](https://www.efloras.org/florataxon.aspx?flora_id=3&taxon_id=200013784) |
| [Norway Spruce](https://samg-coder.github.io/ProcThreeTree/?species=Norway%20Spruce) | [Picea abies](https://journals.flvc.org/edis/article/download/142595/147784#page=2) |
| [Douglas Fir](https://samg-coder.github.io/ProcThreeTree/?species=Douglas%20Fir) | [Pseudotsuga menziesii](https://hort.ifas.ufl.edu/trees/psemena.pdf#page=1) |
| [Black Spruce](https://samg-coder.github.io/ProcThreeTree/?species=Black%20Spruce) | [Picea mariana](https://www.gov.mb.ca/nrnd/forest/pubs/health/fieldguidefinal.pdf#page=22) |
| [Eastern White Pine](https://samg-coder.github.io/ProcThreeTree/?species=Eastern%20White%20Pine) | [Pinus strobus](https://ask.ifas.ufl.edu/publication/ST473/pdf#page=2) |
| [Japanese Black Pine](https://samg-coder.github.io/ProcThreeTree/?species=Japanese%20Black%20Pine) | [Pinus thunbergii](https://hortflora.rbg.vic.gov.au/taxon/ad8b4424-5340-11e7-b82b-005056b0018f) |
| [Deodar Cedar](https://samg-coder.github.io/ProcThreeTree/?species=Deodar%20Cedar) | [Cedrus deodara](https://hort.ifas.ufl.edu/database/documents/pdf/tree_fact_sheets/ceddeoa.pdf#page=2) |
| [Canary Island Date Palm](https://samg-coder.github.io/ProcThreeTree/?species=Canary%20Island%20Date%20Palm) | [Phoenix canariensis](https://hort.ifas.ufl.edu/database/documents/pdf/tree_fact_sheets/phocana.pdf#page=2) |
| [California Fan Palm](https://samg-coder.github.io/ProcThreeTree/?species=California%20Fan%20Palm) | [Washingtonia filifera](https://dendro.cnre.vt.edu/dendrology/syllabus/factsheet.cfm?ID=598) |
| [Cabbage Tree](https://samg-coder.github.io/ProcThreeTree/?species=Cabbage%20Tree) | [Cordyline australis](https://www.nzplants.auckland.ac.nz/en/about/seed-plants-flowering/asparagaceae/cordyline-australis.html) |
| [Sugar Maple](https://samg-coder.github.io/ProcThreeTree/?species=Sugar%20Maple) | [Acer saccharum](https://www.treesandshrubsonline.org/articles/acer/acer-saccharum/) |
| [American Sycamore](https://samg-coder.github.io/ProcThreeTree/?species=American%20Sycamore) | [Platanus occidentalis](https://ask.ifas.ufl.edu/publication/ST484) |
| [Northern Red Oak](https://samg-coder.github.io/ProcThreeTree/?species=Northern%20Red%20Oak) | [Quercus rubra](https://tidcf.nrcan.gc.ca/en/trees/factsheet/66) |
| [Sweetgum](https://samg-coder.github.io/ProcThreeTree/?species=Sweetgum) | [Liquidambar styraciflua](https://edis.ifas.ufl.edu/publication/ST358/pdf#page=2) |
| [European Hornbeam](https://samg-coder.github.io/ProcThreeTree/?species=European%20Hornbeam) | [Carpinus betulus](https://hort.ifas.ufl.edu/database/documents/pdf/tree_fact_sheets/carbeta.pdf#page=2) |
| [Southern Magnolia](https://samg-coder.github.io/ProcThreeTree/?species=Southern%20Magnolia) | [Magnolia grandiflora](https://hort.ifas.ufl.edu/database/documents/pdf/tree_fact_sheets/maggraa.pdf#page=2) |
| [Golden Trumpet Tree](https://samg-coder.github.io/ProcThreeTree/?species=Golden%20Trumpet%20Tree) | [Handroanthus chrysotrichus](https://plantnet.rbgsyd.nsw.gov.au/cgi-bin/NSWfl.pl?lvl=sp&name=Handroanthus~chrysotrichus&page=nswfl) |
| [Silk Floss Tree](https://samg-coder.github.io/ProcThreeTree/?species=Silk%20Floss%20Tree) | [Ceiba speciosa](https://www.nparks.gov.sg/florafaunaweb/flora/2/8/2802) |
| [Cork Oak](https://samg-coder.github.io/ProcThreeTree/?species=Cork%20Oak) | [Quercus suber](https://www.treesandshrubsonline.org/articles/quercus/quercus-suber/) |
| [Marula](https://samg-coder.github.io/ProcThreeTree/?species=Marula) | [Sclerocarya birrea](https://www.kew.org/sites/default/files/2019-04/Sustainable%20wild%20plants.pdf#page=80) |
| [Moreton Bay Fig](https://samg-coder.github.io/ProcThreeTree/?species=Moreton%20Bay%20Fig) | [Ficus macrophylla](https://plantnet.rbgsyd.nsw.gov.au/cgi-bin/NSWfl.pl?lvl=in&name=Ficus~macrophylla~f.+macrophylla&page=nswfl) |
| [Pōhutukawa](https://samg-coder.github.io/ProcThreeTree/?species=P%C5%8Dhutukawa) | [Metrosideros excelsa](https://www.nzplants.auckland.ac.nz/en/about/seed-plants-flowering/myrtaceae/metrosideros-excelsa.html) |
| [Norfolk Island Pine](https://samg-coder.github.io/ProcThreeTree/?species=Norfolk%20Island%20Pine) | [Araucaria heterophylla](https://hort.ifas.ufl.edu/database/documents/pdf/tree_fact_sheets/araheta.pdf#page=2) |
| [Grandidier’s Baobab](https://samg-coder.github.io/ProcThreeTree/?species=Grandidier%E2%80%99s%20Baobab) | [Adansonia grandidieri](https://plantuse.plantnet.org/en/Adansonia_grandidieri_%28PROTA%29) |
| [Himalayan Birch](https://samg-coder.github.io/ProcThreeTree/?species=Himalayan%20Birch) | [Betula utilis](https://landscapeplants.oregonstate.edu/plants/betula-utilis) |
| [Blue Palo Verde](https://samg-coder.github.io/ProcThreeTree/?species=Blue%20Palo%20Verde) | [Parkinsonia florida](https://arboretum.arizona.edu/parkinsonia-florida-blue-paloverde) |
| [Paraná Pine](https://samg-coder.github.io/ProcThreeTree/?species=Paran%C3%A1%20Pine) | [Araucaria angustifolia](https://conifers.org/ar/Araucaria_angustifolia.php) |
| [Persian Silk Tree](https://samg-coder.github.io/ProcThreeTree/?species=Persian%20Silk%20Tree) | [Albizia julibrissin](https://hortflora.rbg.vic.gov.au/taxon/ad979a4e-5340-11e7-b82b-005056b0018f) |
| [Windmill Palm](https://samg-coder.github.io/ProcThreeTree/?species=Windmill%20Palm) | [Trachycarpus fortunei](https://hortflora.rbg.vic.gov.au/taxon/adadc990-5340-11e7-b82b-005056b0018f) |
| [Fever Tree](https://samg-coder.github.io/ProcThreeTree/?species=Fever%20Tree) | [Vachellia xanthophloea](https://biodiversityadvisor.sanbi.org/search/detail/2157faee-6568-4758-bf45-70db11099e8b) |
| [American Tulip Tree](https://samg-coder.github.io/ProcThreeTree/?species=American%20Tulip%20Tree) | [Liriodendron tulipifera](https://tidcf.nrcan.gc.ca/en/trees/factsheet/328) |
| [Cuban Royal Palm](https://samg-coder.github.io/ProcThreeTree/?species=Cuban%20Royal%20Palm) | [Roystonea regia](https://directory.afrda.org/afrda-tree/roystonea-regia-1198/) |
| [Tamarack](https://samg-coder.github.io/ProcThreeTree/?species=Tamarack) | [Larix laricina](https://web.uri.edu/wp-content/uploads/sites/2078/Larix-laricina.pdf#page=1) |
| [Golden Wattle](https://samg-coder.github.io/ProcThreeTree/?species=Golden%20Wattle) | [Acacia pycnantha](https://plantnet.rbgsyd.nsw.gov.au/cgi-bin/NSWfl.pl?lvl=sp&name=Acacia~pycnantha&page=wattle) |
| [Quiver Tree](https://samg-coder.github.io/ProcThreeTree/?species=Quiver%20Tree) | [Aloidendron dichotomum](https://biodiversityadvisor.sanbi.org/search/detail/1086e350-eb6b-44c0-93a4-c875f3bd0f2b?index=bodatsa_20260331&province=&year=%7C1886) |
| [Brazil Nut Tree](https://samg-coder.github.io/ProcThreeTree/?species=Brazil%20Nut%20Tree) | [Bertholletia excelsa](https://apps.worldagroforestry.org/treedb/AFTPDFS/Bertholletia_excelsa.PDF#page=1) |
| [Tasmanian Tree Fern](https://samg-coder.github.io/ProcThreeTree/?species=Tasmanian%20Tree%20Fern) | [Dicksonia antarctica](https://dicotkey.utas.edu.au/dicotkey/ferns/gDicksonia.htm) |
| [Chilean Firebush](https://samg-coder.github.io/ProcThreeTree/?species=Chilean%20Firebush) | [Embothrium coccineum](https://hortflora.rbg.vic.gov.au/taxon/ad97f07a-5340-11e7-b82b-005056b0018f) |
| [Doum Palm](https://samg-coder.github.io/ProcThreeTree/?species=Doum%20Palm) | [Hyphaene thebaica](https://ntbg.org/database/plants/detail/hyphaene-thebaica) |
| [Snow Gum](https://samg-coder.github.io/ProcThreeTree/?species=Snow%20Gum) | [Eucalyptus pauciflora](https://vicflora.rbg.vic.gov.au/flora/taxon/f6c2d8e7-9d03-4677-b4c8-1caee39964c7) |
| [Siberian Fir](https://samg-coder.github.io/ProcThreeTree/?species=Siberian%20Fir) | [Abies sibirica](https://www.rhs.org.uk/plants/69/abies-sibirica/details) |
| [Guanacaste](https://samg-coder.github.io/ProcThreeTree/?species=Guanacaste) | [Enterolobium cyclocarpum](https://www.feedipedia.org/node/296) |
| [Açaí Palm](https://samg-coder.github.io/ProcThreeTree/?species=A%C3%A7a%C3%AD%20Palm) | [Euterpe oleracea](https://identify.plantnet.org/en-au/k-caribbean/species/Euterpe%20oleracea%20Mart./data) |
| [Desert Ironwood](https://samg-coder.github.io/ProcThreeTree/?species=Desert%20Ironwood) | [Olneya tesota](https://yavapaiplants.extension.arizona.edu/olneya-tesota) |
| [Kauri](https://samg-coder.github.io/ProcThreeTree/?species=Kauri) | [Agathis australis](https://www.nzplants.auckland.ac.nz/en/about/seed-plants-non-flowering/structure/native-conifer-leaves.html) |
| [Lenga Beech](https://samg-coder.github.io/ProcThreeTree/?species=Lenga%20Beech) | [Nothofagus pumilio](https://pangea.stanford.edu/sesfs/ftp/pub/dunbar/All%20Edu%20Resources%20BOSP%20Patagonia%202023/Forests%20and%20Fires/Guzzetti%20et%20al.%202008%20Birkhauser%20-%20Trees%20In%20Patagonia.pdf#page=180) |
| [Loop-root Mangrove](https://samg-coder.github.io/ProcThreeTree/?species=Loop-root%20Mangrove) | [Rhizophora mucronata](https://bsi.gov.in/uploads/documents/Public_Information/publication/books/miscellaneous/Mangroves%20in%20India%20-%20Identification%20Manual.pdf#page=111) |
| [Date Palm](https://samg-coder.github.io/ProcThreeTree/?species=Date%20Palm) | [Phoenix dactylifera](https://hortflora.rbg.vic.gov.au/taxon/adad75b2-5340-11e7-b82b-005056b0018f) |
| [Jack Pine](https://samg-coder.github.io/ProcThreeTree/?species=Jack%20Pine) | [Pinus banksiana](https://www.rhs.org.uk/plants/13057/pinus-banksiana/details) |
| [Black Alder](https://samg-coder.github.io/ProcThreeTree/?species=Black%20Alder) | [Alnus glutinosa](https://hortflora.rbg.vic.gov.au/taxon/ad8e0114-5340-11e7-b82b-005056b0018f) |
| [Tualang](https://samg-coder.github.io/ProcThreeTree/?species=Tualang) | [Koompassia excelsa](https://www.worldfloraonline.org/taxon/wfo-0000193200) |
| [Great Basin Bristlecone Pine](https://samg-coder.github.io/ProcThreeTree/?species=Great%20Basin%20Bristlecone%20Pine) | [Pinus longaeva](https://www.conifers.org/pi/Pinus_longaeva.php) |
| [Swiss Stone Pine](https://samg-coder.github.io/ProcThreeTree/?species=Swiss%20Stone%20Pine) | [Pinus cembra](https://www.arboretum.purdue.edu/explorer/plants/487/) |
| [Himalayan Rhododendron](https://samg-coder.github.io/ProcThreeTree/?species=Himalayan%20Rhododendron) | [Rhododendron arboreum](https://scholar.lib.vt.edu/ejournals/JARS/v59n3/v59n3-tiwari.html) |
| [Mountain Birch](https://samg-coder.github.io/ProcThreeTree/?species=Mountain%20Birch) | [Betula pubescens subsp. czerepanovii](https://www.rhs.org.uk/plants/25042/betula-pubescens-subsp-czerepanovii/details) |
| [Andean Polylepis](https://samg-coder.github.io/ProcThreeTree/?species=Andean%20Polylepis) | [Polylepis tarapacana](https://simbio.mma.gob.cl/Especies/Details/13367) |
| [Silver Tree Fern](https://samg-coder.github.io/ProcThreeTree/?species=Silver%20Tree%20Fern) | [Cyathea dealbata](https://www.nzplants.auckland.ac.nz/en/about/ferns/native-ferns/cyatheaceae-black-silver-tree-ferns/cyathea-dealbata.html) |
| [Chilean Wine Palm](https://samg-coder.github.io/ProcThreeTree/?species=Chilean%20Wine%20Palm) | [Jubaea chilensis](https://hortflora.rbg.vic.gov.au/taxon/adad4bbe-5340-11e7-b82b-005056b0018f) |
| [Traveller’s Tree](https://samg-coder.github.io/ProcThreeTree/?species=Traveller%E2%80%99s%20Tree) | [Ravenala madagascariensis](https://edis.ifas.ufl.edu/publication/ST565/pdf#page=2) |
| [Sea Grape](https://samg-coder.github.io/ProcThreeTree/?species=Sea%20Grape) | [Coccoloba uvifera](https://edis.ifas.ufl.edu/publication/ST175/pdf#page=2) |
| [Argan Tree](https://samg-coder.github.io/ProcThreeTree/?species=Argan%20Tree) | [Sideroxylon spinosum](https://pmc.ncbi.nlm.nih.gov/articles/PMC11360053/pdf/#page=3) |
| [Sweet Orange](https://samg-coder.github.io/ProcThreeTree/?species=Sweet%20Orange) | [Citrus × sinensis](https://www.worldfloraonline.org/taxon/wfo-0001249323) |
| [Apple Tree](https://samg-coder.github.io/ProcThreeTree/?species=Apple%20Tree) | [Malus domestica](https://apps.worldagroforestry.org/treedb2/AFTPDFS/Malus_domestica.PDF#page=1) |
| [Ghaf Tree](https://samg-coder.github.io/ProcThreeTree/?species=Ghaf%20Tree) | [Prosopis cineraria](https://apps.worldagroforestry.org/treedb2/speciesprofile.php/AFTPDFS/docs/docs/img/Photos/IMG01286.JPG?Spid=1743) |
| [Mexican Weeping Pine](https://samg-coder.github.io/ProcThreeTree/?species=Mexican%20Weeping%20Pine) | [Pinus patula](https://directory.afrda.org/afrda-tree/pinus-patula-1249/) |
| [Monterey Cypress](https://samg-coder.github.io/ProcThreeTree/?species=Monterey%20Cypress) | [Hesperocyparis macrocarpa](https://hortflora.rbg.vic.gov.au/taxon/ad8abc98-5340-11e7-b82b-005056b0018f) |
