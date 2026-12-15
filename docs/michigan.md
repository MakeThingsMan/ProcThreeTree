# Michigan Natives

For garden beds, pan to the planting you want to inspect in Forest and select **Near plants → Full detail · 24**. This replaces nearby cards with specimen geometry without moving the plants. In Studio the detail follows the camera across the bed. The [Forest guide](forest.md#garden-detail) explains the limits and `planForest` / `createForest` option `nearDetail: { x: 0, z: 0, cap: 24 }` (off by default).

The 168 Michigan taxa use 68 existing presets and all 100 local recipes at IDs 1444–1543 (previously 1441–1540 on the demo branch). When importing a demo bed, add three to its Michigan placement IDs only; leave upstream IDs unchanged. Coigüe, Ulmo and Tepa retain 1441–1443. The library now has 1,544 entries. Comparing single plants and groups against field photos led to these choices:

| Taxon | Michigan collection | Reason | Alternate ID |
|---|---|---|---|
| Fagus grandifolia | American Beech (Michigan) (1466) | Smooth blue-grey bark and fresh yellow-green crown | 653 |
| Sassafras albidum | Sassafras (Michigan) (1468) | Lighter yellow-green foliage | 654 |
| Lindera benzoin | Spicebush (1462) | Open stems with early yellow bloom before leaf-out | 954 |
| Physocarpus opulifolius | Ninebark (1460) | Wild green rather than purple cultivar foliage | 958 |
| Symphyotrichum novae-angliae | New England Aster (Michigan) (1447) | Local recipe | 1004 |
| Schizachyrium scoparium | Little Bluestem (Michigan) (1456) | Local tuft and arching option | 1007 |
| Coreopsis lanceolata | Lance-leaved Coreopsis (1476) | Local recipe | 1006 |
| Geum triflorum | Prairie Smoke (Michigan) (1482) | Local recipe | 1008 |

### Forest garden beds

Download the raw [prairie](beds/prairie.json), [wet meadow](beds/wet.json) or [woodland floor](beds/wood.json) JSON and use **Open** in the editor. These are separate Forest projects, not changes to automatic ground. Pan to a patch and set **Near plants → Full detail · 24**.

Each project mixes six species in seeded groups above a low instanced grass layer. Prairie combines little bluestem, dropseed and Indian grass with oxeye, purple prairie clover and butterfly milkweed over dry thatch. Wet meadow places arrowhead and fragrant white water lily in a shallow channel between sedges, iris, turtlehead and Michigan lily. Woodland combines sedge, spring ephemerals and shrubs over patchy litter. Water and fine grass are preview effects, not exported specimens. Use **New layout** for different drifts. In flat, trail-free Michigan beds of up to 512 plants, **Near plants** grows individually seeded specimens around the selected focus; the background shares variants to bound memory.

### Optional mixed beds

Import `community` from `src/forest/michigan.js`. Iterate `community('prairie')`, `community('wet')` or `community('wood')`; pass each `recipe` to `createTree`, set `position.set(x, 0, z)`, `rotation.y = yaw` and `scale.setScalar(scale)`. For individual patches use `drift([1493], 32, 183009, 0.192)` (IDs, count, seed, target mean nearest distance in metres before jitter). These small beds trade instancing for unique meshes. Use `planForest` for larger scenes.

Use `groundSettings({ ...communityGround(site), size: 3 })` with `generateGroundMaps` for the corresponding floor; import `communityGround` alongside `community`. Prairie layers forbs over Little Bluestem (Michigan), Prairie Dropseed and Indian Grass. The opt-in `arching: true` recipe on Little Bluestem (Michigan) spreads finer outer blades. Wet meadow uses a Soft Rush matrix. Woodland pairs ginger, Pennsylvania sedge, sensitive and Christmas ferns with the `woodland` ground preset (leaf litter). These are illustrative planting densities, not field surveys.

## Status

In Forest, choose **Near plants → Full detail** and a number. That number caps how many nearby plants can use full 3D models. More distant plants use flat views baked from the models. Thin stems and small flowers can disappear at the switch. Choose a lower number or Off if moving the camera feels slow.

These are the 55 local recipes. Season describes the preset, not a calendar simulation. Close-up leaves are illustrative.

| Species | ID | Season | Known limit |
|---|---:|---|---|
| Common Milkweed | 1444 | Summer | Flower hoods are simplified. |
| Butterfly Milkweed | 1445 | Summer | Orange heads can merge at a distance. |
| Swamp Milkweed | 1446 | Summer | Small flowers read as a pink mass. |
| New England Aster (Michigan) | 1447 | Fall | Discs are small and distant stems can disappear. |
| Stiff Goldenrod | 1448 | Late summer | Individual florets blend together. |
| Marsh Blazing Star | 1449 | Summer | Spikes show a single flowering stage. |
| Spotted Joe Pye Weed | 1450 | Late summer | Stem spots are hard to see at garden scale. |
| Golden Alexanders | 1451 | Spring | Fine umbel branches simplify at distance. |
| Wild Lupine | 1452 | Spring | Individual leaflets can overlap. |
| Wild Geranium | 1453 | Spring | Leaf lobes are approximate. |
| Virginia Mountain Mint | 1454 | Summer | Small blooms blend into pale clusters. |
| Great Blue Lobelia | 1455 | Late summer | Flower throats are simplified. |
| Little Bluestem (Michigan) | 1456 | Fall | Fine hairs on seed heads are approximate. |
| Prairie Dropseed | 1457 | Late summer | Thin sprays can vanish on distant cards. |
| Pennsylvania Sedge | 1458 | Spring | A single tuft does not show colony spread. |
| Serviceberry | 1459 | Spring | Flowering view omits mature berries. |
| Ninebark | 1460 | Early summer | Peeling bark is suggested by shading. |
| American Elderberry | 1461 | Early summer | Flowering view omits ripe fruit. |
| Spicebush | 1462 | Early spring | Bare flowering twigs, not summer foliage. |
| Black Chokeberry | 1463 | Late summer | Dark fruit can blend into shade. |
| Winterberry | 1464 | Winter | Leafless fruiting female only. |
| Staghorn Sumac | 1465 | Late summer | Cones become red dots at distance. |
| American Beech (Michigan) | 1466 | Summer | Broad oval crown restored; check density on distant cards. |
| Black Cherry | 1467 | Summer | Distant cards fill some crown gaps. |
| Sassafras (Michigan) | 1468 | Summer | Leaf shapes are illustrative. |
| Showy Goldenrod | 1469 | Fall | Plumes lose detail at distance. |
| Canada Goldenrod | 1470 | Late summer | Small sprays blend into bands. |
| Smooth Aster | 1471 | Fall | Ray counts are approximate. |
| Rough Blazing Star | 1472 | Late summer | Bracts are simplified. |
| Gray-headed Coneflower | 1473 | Summer | Cone texture is illustrative. |
| Missouri Ironweed | 1474 | Late summer | Florets read as tufts. |
| Boneset | 1475 | Late summer | Joined leaf bases are hard to see. |
| Lance-leaved Coreopsis | 1476 | Early summer | Ray notches are simplified. |
| Ohio Spiderwort | 1477 | Early summer | Blooms stay open throughout the view. |
| Culver's Root | 1478 | Summer | Tiny flowers merge along spikes. |
| Foxglove Beardtongue | 1479 | Early summer | Throat hairs are not resolved. |
| Rattlesnake Master | 1480 | Summer | Head spines are simplified. |
| Compass Plant | 1481 | Summer | Basal leaves are too small. |
| Prairie Smoke (Michigan) | 1482 | Spring | Fine seed hairs blend together. |
| Sweet Black-eyed Susan | 1483 | Late summer | Disc texture is illustrative. |
| Blue Flag Iris | 1484 | Early summer | Petal markings are approximate. |
| Blue Vervain | 1485 | Summer | Small blooms merge along spikes. |
| Wild Blue Phlox | 1486 | Spring | Petal edges are simplified. |
| Obedient Plant | 1487 | Late summer | Flower positions are fixed. |
| Indian Grass | 1488 | Fall | Fine awns fade at distance. |
| Virginia Bluebells | 1489 | Spring | Bud-to-flower color changes are static. |
| Bloodroot | 1490 | Early spring | Leaves do not expand after bloom. |
| Mayapple | 1491 | Spring | Flowers can hide beneath leaves. |
| Jack-in-the-pulpit | 1492 | Spring | Hood can obscure the central spike. |
| Wild Ginger | 1493 | Spring | Ground-level flowers are hard to see. |
| Virginia Wild Strawberry | 1494 | Spring | Flowering view does not show runner growth. |
| Canada Anemone | 1495 | Late spring | Leaf divisions are approximate. |
| Sensitive Fern | 1496 | Summer | Frond edges simplify at distance. |
| Cinnamon Fern | 1497 | Late spring | Fertile fronds show a single stage. |
| Christmas Fern | 1498 | Summer | Fine leaflet teeth are illustrative. |
| Cup Plant | 1499 | Summer | Opposite foliage; yellow flowers. |
| Prairie Dock | 1500 | Summer | Basal foliage; yellow flowers. |
| Oxeye Sunflower | 1501 | Summer | Opposite foliage; yellow flowers. |
| Purple Prairie Clover | 1502 | Summer | Alternate foliage; purple flowers. |
| Nodding Wild Onion | 1503 | Summer | Basal foliage; pink flowers. |
| Tall Coreopsis | 1504 | Summer | Whorled foliage; yellow flowers. |
| Cylindrical Blazing Star | 1505 | Summer | Alternate foliage; purple flowers. |
| Whorled Milkweed | 1506 | Summer | Whorled foliage; white flowers. |
| Hairy Beardtongue | 1507 | Summer | Opposite foliage; lavender flowers. |
| Sky-blue Aster | 1508 | Fall | Alternate foliage; blue flowers. |
| Tussock Sedge | 1509 | Summer | Basal foliage; green tuft. |
| June Grass | 1510 | Spring | Basal foliage; silver tuft. |
| Ohio Goldenrod | 1511 | Fall | Alternate foliage; yellow flowers. |
| Prairie Phlox | 1512 | Spring | Opposite foliage; pink flowers. |
| Maryland Senna | 1513 | Summer | Alternate foliage; yellow flowers. |
| Solomon's Seal | 1514 | Spring | Alternate foliage; white flowers. |
| False Solomon's Seal | 1515 | Spring | Alternate foliage; white flowers. |
| Large-flowered Bellwort | 1516 | Spring | Perfoliate foliage; yellow flowers. |
| Trout Lily | 1517 | Spring | Basal foliage; yellow flowers. |
| Dutchman's Breeches | 1518 | Spring | Basal foliage; white flowers. |
| Sharp-lobed Hepatica | 1519 | Spring | Basal foliage; lavender flowers. |
| Spring Beauty | 1520 | Spring | Opposite foliage; pink flowers. |
| Foamflower | 1521 | Spring | Basal foliage; white flowers. |
| Golden Ragwort | 1522 | Spring | Basal foliage; yellow flowers. |
| Zigzag Goldenrod | 1523 | Fall | Alternate foliage; yellow flowers. |
| Blue-stemmed Goldenrod | 1524 | Fall | Alternate foliage; yellow flowers. |
| Heart-leaved Aster | 1525 | Fall | Alternate foliage; blue flowers. |
| Big-leaved Aster | 1526 | Fall | Basal foliage; lavender flowers. |
| Jacob's Ladder | 1527 | Spring | Pinnate foliage; blue flowers. |
| Virginia Waterleaf | 1528 | Spring | Alternate foliage; lavender flowers. |
| Northern White Cedar | 1529 | Summer | Opposite foliage; sprays. |
| American Witch-hazel | 1530 | Fall | Alternate foliage; flowers. |
| Pagoda Dogwood | 1531 | Spring | Alternate foliage; cymes. |
| American Cranberrybush | 1532 | Spring | Opposite foliage; lacecaps. |
| Nannyberry | 1533 | Fall | Opposite foliage; fruit. |
| American Hazelnut | 1534 | Fall | Alternate foliage; nuts. |
| Pussy Willow | 1535 | Spring | Alternate foliage; catkins. |
| Chokecherry | 1536 | Summer | Alternate foliage; fruit. |
| Gray Dogwood | 1537 | Fall | Opposite foliage; fruit. |
| Northern Bush-honeysuckle | 1538 | Summer | Opposite foliage; flowers. |
| White Turtlehead | 1539 | Summer | Opposite foliage; turtle. |
| Southern Blue Flag | 1540 | Spring | Basal foliage; iris. |
| Michigan Lily | 1541 | Summer | Whorled foliage; lily. |
| Broad-leaved Arrowhead | 1542 | Summer | Basal foliage; arrow. |
| Fragrant White Water Lily | 1543 | Summer | Floating foliage; pad. |

## Close-up leaf panels

These five presets use `src/plants/native-leaves.js` in close-up mode. Counts and ratios are modelling choices, not measurements. The geometry is folded but single-sided in thickness; the studio shades the reverse separately. The default remains procedural. In this fork, try `createTree({ species: 'Sassafras', detail: 'closeup', leafImages: true, resolution: 1475 })` to use experimental [image blades](michigan-textures.md) on these five species. Sassafras, Common Milkweed and sumac are photo-derived; beech and geranium retain generated scan-style images. The alpha contour cuts the folded grid, and green-channel detail drives normals and a directional transmission mask in ORM alpha. The atlas is synchronous and self-contained; the indexed data adds to bundle size even when disabled. Recreate the tree to toggle. Balanced detail and unselected compound cards retain procedural shading. The table describes the procedural baseline, not measured image features.

| NC State profile | Blade, attachment and vein targets |
|---|---|
| [Sassafras](https://plants.ces.ncsu.edu/plants/sassafras-albidum/) | Cuneate, entire; 40:30:30 unlobed/mitten/three-lobed; low lateral forks |
| [Common Milkweed](https://plants.ces.ncsu.edu/plants/asclepias-syriaca/) | Opposite pairs rotated 90°, short petiole, oblong blade, pale midrib and 13 looping lateral pairs |
| [Wild Geranium](https://plants.ces.ncsu.edu/plants/geranium-maculatum/) | Long petiole, five toothed lobes with radiating veins |
| [Staghorn Sumac](https://plants.ces.ncsu.edu/plants/rhus-typhina/) | 17 serrate leaflets; selected inspection shoots have separate blades on a tapered rachis |
| [American Beech](https://plants.ces.ncsu.edu/plants/fagus-grandifolia/) | Short petiole, pointed oval blade, 11 pairs of lateral veins and marginal teeth |

The leaf atlas stays within the existing material and mip chain. Inspect trees with `focus=foliage`; flower inspection still targets blooms.

[Open Michigan Natives](http://localhost:5173/?collection=michigan) in the local studio (`npm run dev`; adjust the port if needed), or choose **Field collections → Michigan Natives**. The collection spans several habitats, not a single planting mix.

## New plants

The linked profiles give mature dimensions, habit and flower colour. Height is the preset scale in metres; spread controls the procedural clump, not a planting distance.

| Plant | Botanical reference | Height (m) |
| --- | --- | ---: |
| Common Milkweed | [*Asclepias syriaca*](https://plants.ces.ncsu.edu/plants/asclepias-syriaca/) | 1.24 |
| Butterfly Milkweed | [*Asclepias tuberosa*](https://plants.ces.ncsu.edu/plants/asclepias-tuberosa/) | 0.55 |
| Swamp Milkweed | [*Asclepias incarnata*](https://plants.ces.ncsu.edu/plants/asclepias-incarnata/) | 1.32 |
| New England Aster (Michigan) | [*Symphyotrichum novae-angliae*](https://plants.ces.ncsu.edu/plants/symphyotrichum-novae-angliae/) | 1.33 |
| Stiff Goldenrod | [*Solidago rigida*](https://missouribotanicalgarden.org/PlantFinder/PlantFinderDetails.aspx?kempercode=f610) | 1.18 |
| Marsh Blazing Star | [*Liatris spicata*](https://plants.ces.ncsu.edu/plants/liatris-spicata/) | 1.15 |
| Spotted Joe Pye Weed | [*Eutrochium maculatum*](https://plants.ces.ncsu.edu/plants/eutrochium-maculatum/) | 1.82 |
| Golden Alexanders | [*Zizia aurea*](https://plants.ces.ncsu.edu/plants/zizia-aurea/) | 0.58 |
| Wild Lupine | [*Lupinus perennis*](https://plants.ces.ncsu.edu/plants/lupinus-perennis/) | 0.64 |
| Wild Geranium | [*Geranium maculatum*](https://plants.ces.ncsu.edu/plants/geranium-maculatum/) | 0.43 |
| Virginia Mountain Mint | [*Pycnanthemum virginianum*](https://plants.ces.ncsu.edu/plants/pycnanthemum-virginianum/) | 0.84 |
| Great Blue Lobelia | [*Lobelia siphilitica*](https://plants.ces.ncsu.edu/plants/lobelia-siphilitica/) | 0.91 |
| Little Bluestem (Michigan) | [*Schizachyrium scoparium*](https://plants.ces.ncsu.edu/plants/schizachyrium-scoparium/) | 1.02 |
| Prairie Dropseed | [*Sporobolus heterolepis*](https://plants.ces.ncsu.edu/plants/sporobolus-heterolepis/) | 0.78 |
| Pennsylvania Sedge | [*Carex pensylvanica*](https://plants.ces.ncsu.edu/plants/carex-pensylvanica/) | 0.2 |

## Woody plants

The first link gives native status at Michigan Flora Online; the second gives NC State Extension dimensions and morphology. Serviceberry here is Allegheny serviceberry, not downy serviceberry. Michigan Flora includes glabrous *A. melanocarpa* within native *Aronia prunifolia* (record 2427), rather than listing it separately. Seasons describe the default appearance.

| Michigan Flora | NC State | Mature H × W (ft) | Preset H (m) | Blade length (in), form | Bark; seasonal cue |
|---|---|---|---:|---|---|
| [Serviceberry](https://michiganflora.net/record/2424) | [*Amelanchier laevis*](https://plants.ces.ncsu.edu/plants/amelanchier-laevis/) | 15–25 × 15–20 | 6 | 2–4 oval, serrate; bronze when unfolding | Gray streaks; spring, several stems and drooping white 4 in racemes |
| [Ninebark](https://michiganflora.net/record/2500) | [*Physocarpus opulifolius*](https://plants.ces.ncsu.edu/plants/physocarpus-opulifolius/) | 5–8 × 4–6 | 2 | ≤4 rounded, 3–5 lobes | Peeling brown canes; early summer domed pink-white corymbs |
| [American Elderberry](https://michiganflora.net/record/11) | [*Sambucus canadensis*](https://plants.ces.ncsu.edu/plants/sambucus-canadensis/) | 5–12 × 6–12 | 2.6 | 2–6 per leaflet, opposite compound leaves with 5–11 leaflets | Gray-brown canes; early summer flat white cymes 4–10 in across |
| [Spicebush](https://michiganflora.net/record/1611) | [*Lindera benzoin*](https://plants.ces.ncsu.edu/plants/lindera-benzoin/) | 8–15 × 6–15 | 3 | ≤5 obovate | Gray-brown; early spring yellow clusters before leaves |
| [Black Chokeberry](https://michiganflora.net/record/2427) | [*Aronia melanocarpa*](https://plants.ces.ncsu.edu/plants/aronia-melanocarpa/) | 3–10 × 3–6 | 1.5 | 1–3 glossy elliptic, finely toothed | Dark brown; late summer black-purple pomes in bunches |
| [Winterberry](https://michiganflora.net/record/170) | [*Ilex verticillata*](https://plants.ces.ncsu.edu/plants/ilex-verticillata/) | 3–15 × 3–12 | 2.4 | 1.5–4 obovate, toothed | Dark gray; female in winter with persistent red axillary fruit |
| [Staghorn Sumac](https://michiganflora.net/record/97) | [*Rhus typhina*](https://plants.ces.ncsu.edu/plants/rhus-typhina/) | 8–25 × 8–25 | 4.5 | 16–24 pinnate, 11–31 serrate leaflets | Velvety gray-brown forks; late summer upright hairy red fruit |
| [American Beech](https://michiganflora.net/record/1372) | [*Fagus grandifolia*](https://plants.ces.ncsu.edu/plants/fagus-grandifolia/) | 60–80 × 40–80 | 22 | 2–5 ovate-oblong, coarsely toothed | Smooth gray; summer foliage (prickly husks later) |
| [Black Cherry](https://michiganflora.net/record/2527) | [*Prunus serotina*](https://plants.ces.ncsu.edu/plants/prunus-serotina/) | 60–80 × 30–60 | 21 | 3–6 narrow elliptic, fine teeth | Dark curling plates; summer foliage after white racemes |
| [Sassafras](https://michiganflora.net/record/1612) | [*Sassafras albidum*](https://plants.ces.ncsu.edu/plants/sassafras-albidum/) | 30–60 × 25–40 | 12 | 4–6 entire, mitten or three lobes | Warm furrows; summer tiers (blue-black drupes on female trees) |

Dimensions are reference ranges, not mesh bounds. Large crowns use enlarged representative blades for canopy coverage.

## Existing presets

These exact scientific names are marked native (`N`) in the [Michigan Flora Online checklist](https://michiganflora.net/api/v1.0/flora_search_sp?n_results=0). The same exact check applies to the herbaceous additions. Broad names that would require guessing a local segregate, such as Royal Fern and Lady Fern, are omitted.

| Plant | Michigan Flora Online |
| --- | --- |
| Alpine Timothy | [*Phleum alpinum*](https://michiganflora.net/record/2182) |
| American Basswood | [*Tilia americana*](https://michiganflora.net/record/1681) |
| American Cranberry | [*Vaccinium macrocarpon*](https://michiganflora.net/record/1234) |
| American Elm | [*Ulmus americana*](https://michiganflora.net/record/2748) |
| American Hophornbeam | [*Ostrya virginiana*](https://michiganflora.net/record/558) |
| American Sycamore | [*Platanus occidentalis*](https://michiganflora.net/record/1988) |
| American Tulip Tree | [*Liriodendron tulipifera*](https://michiganflora.net/record/1664) |
| Big Bluestem | [*Andropogon gerardii*](https://michiganflora.net/record/2006) |
| Black Crowberry | [*Empetrum nigrum*](https://michiganflora.net/record/1213) |
| Black Spruce | [*Picea mariana*](https://michiganflora.net/record/1921) |
| Black Tupelo | [*Nyssa sylvatica*](https://michiganflora.net/record/1731) |
| Black Walnut | [*Juglans nigra*](https://michiganflora.net/record/1496) |
| Black-eyed Susan | [*Rudbeckia hirta*](https://michiganflora.net/record/436) |
| Bottlebrush Grass | [*Elymus hystrix*](https://michiganflora.net/record/2098) |
| Boxelder | [*Acer negundo*](https://michiganflora.net/record/2649) |
| Bracken | [*Pteridium aquilinum*](https://michiganflora.net/record/1168) |
| Broadleaf Cattail | [*Typha latifolia*](https://michiganflora.net/record/2746) |
| Bur Oak | [*Quercus macrocarpa*](https://michiganflora.net/record/1378) |
| Buttonbush | [*Cephalanthus occidentalis*](https://michiganflora.net/record/2578) |
| Canada Wild Rye | [*Elymus canadensis*](https://michiganflora.net/record/2096) |
| Cardinal Flower | [*Lobelia cardinalis*](https://michiganflora.net/record/703) |
| Common Duckweed | [*Lemna minor*](https://michiganflora.net/record/174) |
| Common Yarrow | [*Achillea millefolium*](https://michiganflora.net/record/207) |
| Cotton Grass | [*Eriophorum angustifolium*](https://michiganflora.net/record/1123) |
| Cutleaf Anemone | [*Anemone multifida*](https://michiganflora.net/record/2359) |
| Eastern Cottonwood | [*Populus deltoides*](https://michiganflora.net/record/2613) |
| Eastern Hemlock | [*Tsuga canadensis*](https://michiganflora.net/record/1927) |
| Eastern Redbud | [*Cercis canadensis*](https://michiganflora.net/record/1279) |
| Eastern White Pine | [*Pinus strobus*](https://michiganflora.net/record/1925) |
| Fireweed | [*Chamaenerion angustifolium*](https://michiganflora.net/record/1744) |
| Flowering Dogwood | [*Cornus florida*](https://michiganflora.net/record/867) |
| Great White Trillium | [*Trillium grandiflorum*](https://michiganflora.net/record/2732) |
| Hart’s Tongue Fern | [*Asplenium scolopendrium*](https://michiganflora.net/record/203) |
| Highbush Blueberry | [*Vaccinium corymbosum*](https://michiganflora.net/record/1233) |
| Hornwort | [*Ceratophyllum demersum*](https://michiganflora.net/record/809) |
| Jack Pine | [*Pinus banksiana*](https://michiganflora.net/record/1922) |
| Kentucky Coffeetree | [*Gymnocladus dioicus*](https://michiganflora.net/record/1304) |
| Labrador Tea | [*Rhododendron groenlandicum*](https://michiganflora.net/record/1220) |
| Leadplant | [*Amorpha canescens*](https://michiganflora.net/record/1267) |
| Lingonberry | [*Vaccinium vitis-idaea*](https://michiganflora.net/record/1241) |
| Marsh Marigold | [*Caltha palustris*](https://michiganflora.net/record/2365) |
| Northern Maidenhair | [*Adiantum pedatum*](https://michiganflora.net/record/6) |
| Northern Red Oak | [*Quercus rubra*](https://michiganflora.net/record/1383) |
| Northern Sea Oats | [*Chasmanthium latifolium*](https://michiganflora.net/record/2050) |
| Ostrich Fern | [*Matteuccia struthiopteris*](https://michiganflora.net/record/531) |
| Paper Birch | [*Betula papyrifera*](https://michiganflora.net/record/551) |
| Prairie Coreopsis | [*Coreopsis palmata*](https://michiganflora.net/record/297) |
| Purple Coneflower | [*Echinacea purpurea*](https://michiganflora.net/record/310) |
| Quaking Aspen | [*Populus tremuloides*](https://michiganflora.net/record/2617) |
| Red Maple | [*Acer rubrum*](https://michiganflora.net/record/2654) |
| Red Osier Dogwood | [*Cornus sericea*](https://michiganflora.net/record/870) |
| Round-leaved Sundew | [*Drosera rotundifolia*](https://michiganflora.net/record/1178) |
| Shagbark Hickory | [*Carya ovata*](https://michiganflora.net/record/1494) |
| Sideoats Grama | [*Bouteloua curtipendula*](https://michiganflora.net/record/2022) |
| Soft Rush | [*Juncus effusus*](https://michiganflora.net/record/1510) |
| Stinging Nettle | [*Urtica dioica*](https://michiganflora.net/record/2759) |
| Sugar Maple | [*Acer saccharum*](https://michiganflora.net/record/2656) |
| Switchgrass | [*Panicum virgatum*](https://michiganflora.net/record/2176) |
| Tamarack | [*Larix laricina*](https://michiganflora.net/record/1918) |
| Tufted Hairgrass | [*Deschampsia cespitosa*](https://michiganflora.net/record/2064) |
| Water Horsetail | [*Equisetum fluviatile*](https://michiganflora.net/record/1198) |
| Wavy Hair-grass | [*Avenella flexuosa*](https://michiganflora.net/record/2065) |
| White Oak | [*Quercus alba*](https://michiganflora.net/record/1373) |
| Wild Bergamot | [*Monarda fistulosa*](https://michiganflora.net/record/1574) |
| Wild Columbine | [*Aquilegia canadensis*](https://michiganflora.net/record/2362) |
| Wild Strawberry | [*Fragaria vesca*](https://michiganflora.net/record/2482) |
| Wood Millet | [*Milium effusum*](https://michiganflora.net/record/2150) |
| Woodland Sunflower | [*Helianthus divaricatus*](https://michiganflora.net/record/348) |

## Herbaceous measurements

Height bands (m) use the species profiles linked above (NC State Extension and Missouri Botanical Garden), rounded outward. H × spread are default close-up mesh targets (metres; height above soil and larger horizontal span, not planting distances). Leaf targets are modelling choices in cm within or approximating the profile descriptions, not specimen measurements. Divided leaves give leaflet size; grasses use approximate blade length. See also [Illinois Wildflowers](https://www.illinoiswildflowers.info/prairie/plantx/com_milkweedx.htm) for common milkweed. Little Bluestem (Michigan) represents late summer, blue-green with sparse pale seed hairs. Sedge is vegetative.

Swatches are reference pixels (nearest sRGB pixel to a leading palette colour in the linked detail photo after resizing to 160 px), not calibrated reflectance; grasses use foliage instead of flowers. Links are habit / detail. Context photos may show stands or partial stems and different seasons. The close-up mesh is distinct from the reduced card LOD.

| Plant | Height band | H × spread | Leaf L × W | Arrangement and shape | Sample | Commons |
|---|---|---|---|---|---|---|
| Common Milkweed | 0.91–1.53 | 1.19 × 0.36 | 19.3×10.2 | opposite oval | `#c7aab0` | [Copyrighted free use](<https://commons.wikimedia.org/wiki/File:2010-08-15_Unbekannte_Schnecken_und_Pflanze_15_km_s%C3%BCdlich_von_Kecskemet.jpg>) / [CC BY-SA 2.0 ca](<https://commons.wikimedia.org/wiki/File:Asclepias_syriaca.jpg>) |
| Butterfly Milkweed | .30–.61 | 0.56 × 0.46 | 7.9×2.1 | alternate lance | `#f97e2c` | [CC BY-SA 4.0](<https://commons.wikimedia.org/wiki/File:Asclepias_tuberosa_interior.jpg>) / [CC BY 2.0](<https://commons.wikimedia.org/wiki/File:Ascepias_tuberosa_subsp._interior.jpg>) |
| Swamp Milkweed | .91–1.53 | 1.30 × 0.62 | 13.2×2.1 | opposite lance | `#d17fa1` | [Public domain](<https://commons.wikimedia.org/wiki/File:Ascleias_incarnata_028_php.jpg>) / [CC BY-SA 3.0](<https://commons.wikimedia.org/wiki/File:Swamp_milkweed_monarch.jpg>) |
| New England Aster (Michigan) | .91–1.83 | 1.30 × 0.82 | 7.8×3.2 | alternate clasping | `#9554c3` | [CC BY-SA 4.0](<https://commons.wikimedia.org/wiki/File:Aster_novae-angliae_0zz.jpg>) / [CC BY-SA 4.0](<https://commons.wikimedia.org/wiki/File:2023-10-19_15_10_38_New_England_Aster_blooming_along_New_Jersey_State_Route_31_at_Mercer_County_Route_612_(Marshalls_Corner-Woodsville_Road)_in_Hopewell_Township,_Mercer_County,_New_Jersey.jpg>) |
| Stiff Goldenrod | .91–1.53 | 1.16 × 0.50 | 9.4×5.5 | alternate clasping oval + basal | `#e6c921` | [Public domain](<https://commons.wikimedia.org/wiki/File:Oligoneuron_rigidum_EPA-1.jpg>) / [CC BY-SA 2.0](<https://commons.wikimedia.org/wiki/File:Solidago_rigida_(4991315217).jpg>) |
| Marsh Blazing Star | .91–1.83 | 1.12 × 0.46 | 18.8×0.9 | alternate linear + basal | `#c451c6` | [CC BY-SA 2.5](<https://commons.wikimedia.org/wiki/File:Liatris_spicata_(Compositae)_plant.JPG>) / [CC BY-SA 3.0](<https://commons.wikimedia.org/wiki/File:Liatris_spicata_003.JPG>) |
| Spotted Joe Pye Weed | 1.21–2.14 | 1.83 × 0.93 | 24×9 | whorls of five, toothed | `#b47d95` | [CC BY 2.0](<https://commons.wikimedia.org/wiki/File:2016.08.23_17.45.25_DSC05684_-_Flickr_-_andrey_zharkikh.jpg>) / [CC BY 2.0](<https://commons.wikimedia.org/wiki/File:2016.08.23_17.45.16_DSC05683_-_Flickr_-_andrey_zharkikh.jpg>) |
| Golden Alexanders | .30–.61 | 0.58 × 0.51 | 5.1×3.2 | alternate ternate | `#fbda1d` | [CC BY 2.0](<https://commons.wikimedia.org/wiki/File:Golden_Alexanders,_Golden_Zizia_(Zizia_aurea)_-_Schulenberg_Prairie_-_Flickr_-_Jay_Sturner.jpg>) / [GFDL 1.2](<https://commons.wikimedia.org/wiki/File:Golden_Alexanders_Zizia_aurea_Flowers_3008px.JPG>) |
| Wild Lupine | .30–.77 | 0.61 × 0.37 | 5.1×1.4 | alternate palmate, nine | `#6e5db2` | [CC BY-SA 3.0](<https://commons.wikimedia.org/wiki/File:Canoelandingprairie2.jpg>) / [CC BY-SA 4.0](<https://commons.wikimedia.org/wiki/File:Lupinus_perennis_in_flower.jpg>) |
| Wild Geranium | .35–.46 | 0.42 × 0.34 | 12×12 | basal five-lobed | `#cec6e2` | [CC BY-SA 3.0](<https://commons.wikimedia.org/wiki/File:Geranium_maculatum_plant_001.JPG>) / [CC BY-SA 3.0](<https://commons.wikimedia.org/wiki/File:Geranium_maculatum_Leatherwood_Lake.jpg>) |
| Virginia Mountain Mint | .60–.92 | 0.82 × 0.48 | 6×0.65 | opposite linear | `#f5f0f3` | [Public domain](<https://commons.wikimedia.org/wiki/File:Pycnanthemum-virginianum.JPG>) / [Public domain](<https://commons.wikimedia.org/wiki/File:Pycnanthemum_tenuifolium001.jpg>) |
| Great Blue Lobelia | .45–1.22 | 0.87 × 0.35 | 13.4×3.8 | alternate lance | `#4f55be` | [CC BY-SA 4.0](<https://commons.wikimedia.org/wiki/File:Lobelia_siphilitica.jpg>) / [Public domain](<https://commons.wikimedia.org/wiki/File:Great_blue_lobelia_plant_flower_lobelia_siphilitica.jpg>) |
| Little Bluestem (Michigan) | .61–1.22 | 1.00 × 0.63 | 60×0.19 | upright linear | `#749583` | [CC BY 3.0](<https://commons.wikimedia.org/wiki/File:Schizachyrium_scoparium_-_JBM.jpg>) / [CC0](<https://commons.wikimedia.org/wiki/File:Little_bluestem_prairie_grass_(35769297770).jpg>) |
| Prairie Dropseed | .60–.92 | 0.78 × 0.84 | 52×0.14 | arching linear | `#7f9a43` | [Public domain](<https://commons.wikimedia.org/wiki/File:Sporobolus_heterolepis_-_Botanischer_Garten_M%C3%BCnchen-Nymphenburg_-_DSC07704.JPG>) / [Public domain](<https://commons.wikimedia.org/wiki/File:Sporobolus_heterolepis_-_Berlin_Botanical_Garden_-_IMG_8612.JPG>) |
| Pennsylvania Sedge | .025–.205 | 0.19 × 0.29 | 18×0.14 | basal linear | `#759141` | [CC0](<https://commons.wikimedia.org/wiki/File:Carex_pensylvanica_-_Garden_in_the_Wood_-_Massachusetts.jpg>) / [Public domain](<https://commons.wikimedia.org/wiki/File:CarexPensylvanica.jpg>) |

## Prairie and meadow perennials

108 Michigan entries before the wetland and woodland additions. Links: mature ranges from NC State or Missouri Botanical Garden, then Michigan Flora status. Blade dimensions are representative modelling choices in cm, not specimen measurements. Colours sample the nearest matching pixel to a target swatch in a flowering or fruiting Commons photograph. Spread includes colony growth; the render represents one clump.

[Prairie Blazing Star](https://michiganflora.net/record/399) is A, replaced by *Ratibida pinnata* under Gray-headed Coneflower because Prairie Coneflower names *R. columnifera* here. Michigan Flora calls *V. missurica* the commoner ironweed; native [*V. gigantea*](https://michiganflora.net/record/515) barely enters Michigan.

| Dimensions | Michigan Flora | H × spread (ft) | Blade cm, arrangement | Sample | Stage |
|---|---|---|---|---|---|
| [Showy Goldenrod](https://plants.ces.ncsu.edu/plants/solidago-speciosa/) | [*Solidago speciosa*](https://michiganflora.net/record/470) N | 2-7 × 2-3 | 11 × 2.5, alternate | `#f5cd15` | fall bloom |
| [Canada Goldenrod](https://plants.ces.ncsu.edu/plants/solidago-canadensis/) | [*Solidago canadensis*](https://michiganflora.net/record/454) N | 2-6 × 4-6 | 13 × 2.6, alternate | `#f6df3b` | fall bloom |
| [Smooth Aster](https://plants.ces.ncsu.edu/plants/symphyotrichum-laeve/) | [*Symphyotrichum laeve*](https://michiganflora.net/record/484) N | 2-4 × 2-4 | 7 × 2.2, alternate | `#a497ee` | fall bloom |
| [Rough Blazing Star](https://plants.ces.ncsu.edu/plants/liatris-aspera/) | [*Liatris aspera*](https://michiganflora.net/record/396) N | 3-5 × 1-1.5 | 17 × 1, alternate | `#b859b7` | fall bloom |
| [Gray-headed Coneflower](https://missouribotanicalgarden.org/PlantFinder/PlantFinderDetails.aspx?kempercode=l940) | [*Ratibida pinnata*](https://michiganflora.net/record/434) N | 3-5 × 1.5-2 | 13 × 8, alternate | `#ecc321` | summer bloom |
| [Missouri Ironweed](https://missouribotanicalgarden.org/PlantFinder/PlantFinderDetails.aspx?taxonid=277486) | [*Vernonia missurica*](https://michiganflora.net/record/516) N | 3-5 × 3-4 | 16 × 4, alternate | `#923795` | summer bloom |
| [Boneset](https://plants.ces.ncsu.edu/plants/eupatorium-perfoliatum/) | [*Eupatorium perfoliatum*](https://michiganflora.net/record/322) N | 4-6 × 3-4 | 17 × 4, opposite | `#f2f2dc` | summer bloom |
| [Lance-leaved Coreopsis](https://plants.ces.ncsu.edu/plants/coreopsis-lanceolata/) | [*Coreopsis lanceolata*](https://michiganflora.net/record/296) N | 1-3 × 1-2 | 12 × 2.7, opposite | `#fabf0c` | summer bloom |
| [Ohio Spiderwort](https://plants.ces.ncsu.edu/plants/tradescantia-ohiensis/) | [*Tradescantia ohiensis*](https://michiganflora.net/record/825) N | 2-3 × 1.5-2.5 | 32 × 2.6, alternate | `#7155d7` | summer bloom |
| [Culver's Root](https://plants.ces.ncsu.edu/plants/veronicastrum-virginicum/) | [*Veronicastrum virginicum*](https://michiganflora.net/record/1987) N | 4-7 × 2-4 | 15 × 3, whorled | `#f8f3ee` | summer bloom |
| [Foxglove Beardtongue](https://plants.ces.ncsu.edu/plants/penstemon-digitalis/) | [*Penstemon digitalis*](https://michiganflora.net/record/1957) N | 2-4 × 1.5-2 | 11 × 3.6, opposite | `#f2f5fe` | spring bloom |
| [Rattlesnake Master](https://plants.ces.ncsu.edu/plants/eryngium-yuccifolium/) | [*Eryngium yuccifolium*](https://michiganflora.net/record/122) N | 4-6 × 3-6 | 48 × 3.2, alternate | `#dae6d0` | summer bloom |
| [Compass Plant](https://missouribotanicalgarden.org/PlantFinder/PlantFinderDetails.aspx?kempercode=f580) | [*Silphium laciniatum*](https://michiganflora.net/record/446) N | 5-9 × 1.5-3 | 48 × 24, alternate | `#eedb07` | summer bloom |
| [Prairie Smoke (Michigan)](https://missouribotanicalgarden.org/PlantFinder/PlantFinderDetails.aspx?taxonid=286420) | [*Geum triflorum*](https://michiganflora.net/record/2489) N | .5-1.5 × .5-1 | 12 × 4, basal | `#ae414e` | spring flowering, nodding urns in threes |
| [Sweet Black-eyed Susan](https://plants.ces.ncsu.edu/plants/rudbeckia-subtomentosa/) | [*Rudbeckia subtomentosa*](https://michiganflora.net/record/438) N | 3-5 × 1-2 | 16 × 8, alternate | `#f6d126` | summer bloom |

## Wetland and woodland additions

168 Michigan entries. [Hoary Vervain](https://michiganflora.net/record/2773) is A, so Wild Blue Phlox takes its place. Virginia Wild Strawberry distinguishes the native taxon from the existing Wild Strawberry (*F. vesca*).

The first link gives mature height and spread (NC State or Missouri Botanical Garden); spread can include colonies. Blade dimensions are in cm, with ⁎ marking modelling estimates where a source does not give both dimensions. Samples are nearest pixels to the intended swatch in Commons photographs, not calibrated colours; the last three are fertile frond or foliage samples.

| Plant | Michigan Flora | Height × spread (ft) | Blade or frond (cm), arrangement | Sample | Stage |
|---|---|---|---|---|---|
| [Blue Flag Iris](https://plants.ces.ncsu.edu/plants/iris-versicolor/) | [Iris versicolor](https://michiganflora.net/record/1478) N | 2–3 × 2–2.5 | 61 × 2.5 basal fan | `#7e73cc` | summer bloom |
| [Blue Vervain](https://plants.ces.ncsu.edu/plants/verbena-hastata/) | [Verbena hastata](https://michiganflora.net/record/2770) N | 2–5 × 1–2.5 | 8–15 × 2.5–7.6 opposite | `#7760ce` | summer bloom |
| [Wild Blue Phlox](https://plants.ces.ncsu.edu/plants/phlox-divaricata/) | [Phlox divaricata](https://michiganflora.net/record/2254) N | 0.5–1 × 0.83–1.67 | 5 × 1.6⁎ opposite | `#b3abee` | spring bloom |
| [Obedient Plant](https://plants.ces.ncsu.edu/plants/physostegia-virginiana/) | [Physostegia virginiana](https://michiganflora.net/record/1579) N | 3–4 × 2–3 | 10 × 2.3⁎ opposite | `#eea0cb` | summer bloom |
| [Indian Grass](https://plants.ces.ncsu.edu/plants/sorghastrum-nutans/) | [Sorghastrum nutans](https://michiganflora.net/record/2222) N | 5–7 × 1–2 | 61 × 1.3 alternate | `#d8a24d` | late summer panicles |
| [Virginia Bluebells](https://plants.ces.ncsu.edu/plants/mertensia-virginica/) | [Mertensia virginica](https://michiganflora.net/record/583) N | 1.5–2 × 1–1.5 | 8–15 × 2.5–7.6 alternate | `#7c99f0` | spring bloom |
| [Bloodroot](https://www.missouribotanicalgarden.org/PlantFinder/PlantFinderDetails.aspx?taxonid=284854) | [Sanguinaria canadensis](https://michiganflora.net/record/1901) N | 0.5–0.75 × 0.25–0.5 | 15 × 15⁎ single clasping | `#ece7db` | spring bloom |
| [Mayapple](https://plants.ces.ncsu.edu/plants/podophyllum-peltatum/) | [Podophyllum peltatum](https://michiganflora.net/record/546) N | 1–1.5 × 0.75–1 | 26 × 26⁎ paired peltate | `#f4fcef` | spring bloom |
| [Jack-in-the-pulpit](https://plants.ces.ncsu.edu/plants/arisaema-triphyllum/) | [Arisaema triphyllum](https://michiganflora.net/record/172) N | 1–2.5 × 1–2 | 16 × 10⁎ ternate leaflet | `#593f3f` | spring bloom |
| [Wild Ginger](https://plants.ces.ncsu.edu/plants/asarum-canadense/) | [Asarum canadense](https://michiganflora.net/record/198) N | 0.5–1 × 0.33–0.5 | 8–15 × 8–15 paired | `#652534` | spring bloom |
| [Virginia Wild Strawberry](https://plants.ces.ncsu.edu/plants/fragaria-virginiana/) | [Fragaria virginiana](https://michiganflora.net/record/2483) N | 0.33–0.75 × 1–2 | 5 × 3⁎ trifoliate leaflet | `#fffbf3` | spring bloom |
| [Canada Anemone](https://www.missouribotanicalgarden.org/PlantFinder/PlantFinderDetails.aspx?kempercode=b330) | [Anemone canadensis](https://michiganflora.net/record/2357) N | 1–2 × 2–2.5 | 14 × 12⁎ basal and whorled | `#c2c2c3` | late spring bloom |
| [Sensitive Fern](https://plants.ces.ncsu.edu/plants/onoclea-sensibilis/) | [Onoclea sensibilis](https://michiganflora.net/record/532) N | 1–2 × 2–3 | 50 × 24⁎ once divided | `#733b2a` | late summer beads |
| [Cinnamon Fern](https://plants.ces.ncsu.edu/plants/osmundastrum-cinnamomeum/) | [Osmundastrum cinnamomeum](https://michiganflora.net/record/1874) N | 2–6 × 2–4 | 120 × 30⁎ pinnate vase | `#89523e` | early summer fertile |
| [Christmas Fern](https://plants.ces.ncsu.edu/plants/polystichum-acrostichoides/) | [Polystichum acrostichoides](https://michiganflora.net/record/1189) N | 1–3 × 1–3 | 55 × 12⁎ evergreen crown | `#27572f` | summer frond |

## Prairie additions

Michigan Flora status N; links in the next column are Kew records. Dimensions are working bounds and recipe targets, not diagnostic limits. Spread is the nominal planting envelope (height × spread factor); colours are model swatches. Coreopsis tripteris is listed under alternative taxonomy at Kew; retained under Michigan Flora's name. Ohio Goldenrod uses Solidago ohioensis rather than Oligoneuron ohioense.

Excluded: [Agastache foeniculum](https://michiganflora.net/record/1532) A, [Liatris ligulistylis](https://michiganflora.net/) no N record, [Parthenium integrifolium](https://michiganflora.net/record/419) A. Replacements in order: Ohio Goldenrod, Prairie Phlox and Maryland Senna.

| Michigan Flora | POWO | Height m | Spread m | Blade cm / arrangement | Tips | Season |
|---|---|---|---|---|---|---|
| [Silphium perfoliatum](https://michiganflora.net/record/447) N | [Silphium perfoliatum](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:236461-2) | 1.5–2.5 | 1.10 | 34 × 21, opposite | #ffdf28 | summer |
| [Silphium terebinthinaceum](https://michiganflora.net/record/448) N | [Silphium terebinthinaceum](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:30257140-2) | 1.5–3 | 0.80 | 58 × 33, basal | #ffdb15 | summer |
| [Heliopsis helianthoides](https://michiganflora.net/record/360) N | [Heliopsis helianthoides](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:213534-1) | 1–1.5 | 0.95 | 15 × 7.8, opposite | #ffbd19 | summer |
| [Dalea purpurea](https://michiganflora.net/record/1286) N | [Dalea purpurea](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:490847-1) | .3–.9 | 0.46 | 7.5 × 0.6, alternate | #de4cbe | summer |
| [Allium cernuum](https://michiganflora.net/record/39) N | [Allium cernuum](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:527801-1) | .25–.6 | 0.24 | 31 × 0.6, basal | #df96d7 | summer |
| [Coreopsis tripteris](https://michiganflora.net/record/299) N | [Coreopsis tripteris](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:65938-2) | 1.5–2.5 | 0.78 | 16 × 2, whorled | #ffce26 | summer |
| [Liatris cylindracea](https://michiganflora.net/record/397) N | [Liatris cylindracea](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:230560-1) | .25–.65 | 0.20 | 9 × 0.6, alternate | #b94cb7 | summer |
| [Asclepias verticillata](https://michiganflora.net/record/164) N | [Asclepias verticillata](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:94722-1) | .3–.9 | 0.42 | 10 × 0.4, whorled | #ffffff | summer |
| [Penstemon hirsutus](https://michiganflora.net/record/1960) N | [Penstemon hirsutus](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:808137-1) | .3–.75 | 0.34 | 7 × 2, opposite | #c1a2df | summer |
| [Symphyotrichum oolentangiense](https://michiganflora.net/record/489) N | [Symphyotrichum oolentangiense](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:981870-1) | .55–1.2 | 0.65 | 9 × 3, alternate | #9099fc | fall |
| [Carex stricta](https://michiganflora.net/record/1057) N | [Carex stricta](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:30020383-2) | .5–1.2 | 0.67 | 75 × 0.6, basal | #729461 | summer |
| [Koeleria macrantha](https://michiganflora.net/record/2140) N | [Koeleria macrantha](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:406615-1) | .25–.7 | 0.33 | 20 × 0.32, basal | #bdc89c | spring |
| [Solidago ohioensis](https://michiganflora.net/record/462) N | [Solidago ohioensis](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:249754-1) | .5–1.2 | 0.50 | 12 × 2, alternate | #ffdf18 | fall |
| [Phlox pilosa](https://michiganflora.net/record/2260) N | [Phlox pilosa](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:193620-2) | .25–.6 | 0.26 | 6 × 0.8, opposite | #da66c3 | spring |
| [Senna hebecarpa](https://michiganflora.net/record/1345) N | [Senna hebecarpa](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:234488-2) | 1–2 | 1.12 | 26 × 3.2, alternate | #ffca18 | summer |

## Woodland floor (1514–1528)

Michigan Flora N (state names retained); POWO accepted records and native regions from Kew WCVP. Polygonatum pubescens represents the wider Michigan distribution rather than [P. biflorum](https://michiganflora.net/record/834). Measurements below are model targets in cm, spread is a planting envelope, and hex values are illustrative flower colours, not measured spectra.

| Michigan Flora | POWO | Height × spread | Blade length × width / arrangement | Flower | Season |
|---|---|---|---|---|---|
| [Polygonatum pubescens](https://michiganflora.net/record/836) N | [Polygonatum pubescens](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:540213-1) | 52 × 48 | 10 × 4 / alternate | #e2edb3 | spring |
| [Maianthemum racemosum](https://michiganflora.net/record/830) N | [Maianthemum racemosum](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:538037-1) | 65 × 58 | 13 × 5 / alternate | #fff9dc | spring |
| [Uvularia grandiflora](https://michiganflora.net/record/842) N | [Uvularia grandiflora](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:543399-1) | 43 × 33 | 10 × 4 / perfoliate | #ffe266 | spring |
| [Erythronium americanum](https://michiganflora.net/record/1625) N | [Erythronium americanum](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:276827-2) | 19 × 24 | 14 × 4 / basal | #ffcb22 | spring |
| [Dicentra cucullaria](https://michiganflora.net/record/1891) N | [Dicentra cucullaria](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:672639-1) | 26 × 30 | 13 × 10 / basal | #fffef6 | spring |
| [Hepatica acutiloba](https://michiganflora.net/record/2376) N | [Hepatica americana var. acuta](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:77330585-1) | 13 × 22 | 6 × 7 / basal | #d7bdfc | spring |
| [Claytonia virginica](https://michiganflora.net/record/1698) N | [Claytonia virginica](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:319144-2) | 15 × 13 | 9 × 0.7 / opposite | #fff1f5 | spring |
| [Tiarella cordifolia](https://michiganflora.net/record/2672) N | [Tiarella cordifolia](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:30175905-2) | 32 × 31 | 8 × 9 / basal | #fff8f0 | spring |
| [Packera aurea](https://michiganflora.net/record/413) N | [Packera aurea](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:1016222-2) | 51 × 34 | 7 × 6 / basal | #ffd119 | spring |
| [Solidago flexicaulis](https://michiganflora.net/record/455) N | [Solidago flexicaulis](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:240229-2) | 74 × 39 | 11 × 7 / alternate | #ffcf14 | fall |
| [Solidago caesia](https://michiganflora.net/record/453) N | [Solidago caesia](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:240139-2) | 83 × 70 | 10 × 2.4 / alternate | #ffce17 | fall |
| [Symphyotrichum cordifolium](https://michiganflora.net/record/479) N | [Symphyotrichum cordifolium](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:981790-1) | 99 × 63 | 10 × 6 / alternate | #a5a9f3 | fall |
| [Eurybia macrophylla](https://michiganflora.net/record/326) N | [Eurybia macrophylla](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:1032470-2) | 72 × 54 | 18 × 14 / basal | #ceb8f7 | fall |
| [Polemonium reptans](https://michiganflora.net/record/2263) N | [Polemonium reptans](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:690014-1) | 36 × 36 | 15 × 5 / pinnate | #8491ef | spring |
| [Hydrophyllum virginianum](https://michiganflora.net/record/575) N | [Hydrophyllum virginianum](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:432277-1) | 47 × 45 | 15 × 11 / alternate | #c8b6eb | spring |

## Woodland edges and open water (1529–1543)

Michigan Flora N only. Kew WCVP accepted records with native US distributions. Dimensions in cm are design targets for one adult, not population limits; colours are illustrative. Habit links point to species profiles for comparison. Water lily height measures emergence above the water, not rooting depth. Michigan Flora's Viburnum trilobum excludes introduced V. opulus; Cornus foemina follows the state treatment.

| Michigan Flora | POWO | Height × spread | Leaf length × width / arrangement | Seasonal colour | Habit |
|---|---|---|---|---|---|
| [Thuja occidentalis](https://michiganflora.net/record/890) N | [Thuja occidentalis](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:263956-1) | 1200 × 350 | .3 × .2 / opposite | #93ab53 summer sprays | [profile](https://plants.ces.ncsu.edu/plants/thuja-occidentalis/) |
| [Hamamelis virginiana](https://michiganflora.net/record/1433) N | [Hamamelis virginiana](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:430697-1) | 420 × 440 | 12 × 8 / alternate | #ffc928 fall flowers | [profile](https://plants.ces.ncsu.edu/plants/hamamelis-virginiana/) |
| [Cornus alternifolia](https://michiganflora.net/record/863) N | [Cornus alternifolia](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:271502-1) | 550 × 650 | 11 × 6 / alternate | #fff8d5 spring cymes | [profile](https://plants.ces.ncsu.edu/plants/cornus-alternifolia/) |
| [Viburnum trilobum](https://michiganflora.net/record/2824) N | [Viburnum trilobum](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:264986-2) | 300 × 300 | 10 × 10 / opposite | #fffff5 spring lacecaps | [profile](https://plants.ces.ncsu.edu/plants/viburnum-trilobum/) |
| [Viburnum lentago](https://michiganflora.net/record/18) N | [Viburnum lentago](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:326266-2) | 450 × 350 | 9 × 5 / opposite | #27243b fall fruit | [profile](https://plants.ces.ncsu.edu/plants/viburnum-lentago/) |
| [Corylus americana](https://michiganflora.net/record/556) N | [Corylus americana](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:295439-1) | 250 × 300 | 11 × 9 / alternate | #b59b49 fall nuts | [profile](https://plants.ces.ncsu.edu/plants/corylus-americana/) |
| [Salix discolor](https://michiganflora.net/record/2625) N | [Salix discolor](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:284528-2) | 360 × 320 | 9 × 3 / alternate | #e1e0d8 spring catkins | [profile](https://plants.ces.ncsu.edu/plants/salix-discolor/) |
| [Prunus virginiana](https://michiganflora.net/record/2530) N | [Prunus virginiana](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:30003056-2) | 480 × 380 | 10 × 5 / alternate | #611531 summer fruit | [profile](https://plants.ces.ncsu.edu/plants/prunus-virginiana/) |
| [Cornus foemina](https://michiganflora.net/record/868) N | [Cornus foemina](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:271575-1) | 240 × 310 | 10 × 4 / opposite | #fffce4 fall fruit | [profile](https://plants.ces.ncsu.edu/plants/cornus-foemina/) |
| [Diervilla lonicera](https://michiganflora.net/record/1169) N | [Diervilla lonicera](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:148473-1) | 80 × 120 | 9 × 4 / opposite | #ffd221 summer flowers | [profile](https://plants.ces.ncsu.edu/plants/diervilla-lonicera/) |
| [Chelone glabra](https://michiganflora.net/record/1935) N | [Chelone glabra](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:274468-2) | 85 × 45 | 14 × 3 / opposite | #fffbf7 summer turtle | [profile](https://plants.ces.ncsu.edu/plants/chelone-glabra/) |
| [Iris virginica](https://michiganflora.net/record/1479) N | [Iris virginica](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:439249-1) | 75 × 52 | 60 × 3 / basal | #7262c9 spring iris | [profile](https://plants.ces.ncsu.edu/plants/iris-virginica/) |
| [Lilium michiganense](https://michiganflora.net/record/1628) N | [Lilium michiganense](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:140138-2) | 130 × 45 | 12 × 2 / whorled | #f97422 summer lily | [profile](https://plants.ces.ncsu.edu/plants/lilium-michiganense/) |
| [Sagittaria latifolia](https://michiganflora.net/record/33) N | [Sagittaria latifolia](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:225280-2) | 72 × 56 | 23 × 15 / basal | #fffefa summer arrow | [profile](https://plants.ces.ncsu.edu/plants/sagittaria-latifolia/) |
| [Nymphaea odorata](https://michiganflora.net/record/1730) N | [Nymphaea odorata](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:171201-2) | 9 × 75 | 22 × 21 / floating | #fffef7 summer pad | [profile](https://plants.ces.ncsu.edu/plants/nymphaea-odorata/) |
