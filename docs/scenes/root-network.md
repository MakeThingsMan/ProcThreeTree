# Root network

In the Scene Designer inspector, expand **Root network**, select **Add root network**, then **Bake**. The component uses visible procedural trees, including painted instances and recipe overrides. Each tree anchors to the terrain at its trunk's X/Z position. This also projects floating trees onto the ground. Imported models and hidden trees are excluded.

**X-ray roots** draws the network through the ground in the editor. Turn it off to release the overlay meshes while keeping the bake. Play mode hides the overlay. **Remove** clears the component and its bake. These actions support undo and redo.

## Reading the overlay

- **Copper roots** taper away from the trunk. Root reach (0.5–4 m) controls their maximum extent. Steeper slopes shorten individual arms. Burial depth (0.1–2 m) controls the typical depth below the sampled surface, with shallower collars.
- **Gold grafts** show possible woody unions between nearby trees of the same recipe species, within one reach. Sustained contact can lead to fusion of root tissues. Field studies in jack pine found that proximity helped predict grafting. The species filter and distance cutoff are artistic choices for this tool. [Alcalá-Pajares, Montoro Girona and DesRochers, 2025](https://doi.org/10.1007/s00468-025-02624-y) · [Tarroux, DesRochers and Tremblay, 2014](https://treegenesdb.org/Publication/41321)
- **Cyan filaments** illustrate mycorrhizal links between fine roots, including across species, within twice the reach. Fungal hyphae can connect roots of multiple plants. The simulation draws hypothetical connections only. It models neither fungal compatibility nor resource transfer. [Karst, Jones and Hoeksema, 2023](https://doi.org/10.1038/s41559-023-01986-1)

The two link types have independent switches. Distance includes the elevation difference between the two ground anchors. Each pair has one owner, the tree with the lexicographically smaller ID. Each owner picks at most one nearest candidate of each kind, with graft eligibility taking priority for any given pair. Incoming links can add further connections. In crowded stands the search samples up to 24 higher IDs in each of nine nearby 8 m cells, so it can miss the closest tree. The drawing approximates the surface with bounded segment counts. Sharp sculpted features may intersect a segment between sampled vertices.

## Updating a scene

After moving, adding, hiding or deleting trees, changing species or sculpting terrain, check the **stale tiles** count. The editor hides stale tiles and counts trees and links from current tiles. Select **Update** to replace affected tiles and remove empty ones. Changing reach, depth or either link setting affects the entire bake. Toggling X-ray leaves the bake current.

Each 16 m tile stores an input signature and a row per tree containing its ID, a packed 32-bit bearing and three arm lengths, and optional graft and fungal target IDs. The signature covers local trees and their eight neighboring tiles, terrain dimensions and height samples across the possible root and link extent, including interpolation boundaries. Terrain paint and foliage color have no effect. The editor checks inputs on committed edits. Only an explicit bake searches for neighbors. Clean tiles retain their baked data and visible meshes. The component has no animation tick.

## Performance fixture

Run `node --test test/scene-root-network.test.js` to reproduce the benchmark. A 160 × 125 stand spaced 2.5 m apart on a flat 513 × 513 grid gave the following results on a Linux VM with Node 24.24.0. Timings include input inspection and exclude scene packing and rendering.

| Operation                       | Tiles rebuilt | Tiles reused | Candidate checks | Elapsed |
| ------------------------------- | ------------: | -----------: | ---------------: | ------: |
| Bake 20,000 trees               |           520 |            0 |          879,134 |  149 ms |
| Move one tree 0.25 m and update |             9 |          511 |           16,200 |   70 ms |

The fixture's network JSON used 1,035,072 bytes with short sequential IDs. Longer scene IDs increase storage. In a separate run, building all X-ray geometries took 220 ms and allocated about 75 MiB of vertex and index data. The test checks search counts and reuse because elapsed times vary by machine.
