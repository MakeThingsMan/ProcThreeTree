# TreeGen Studio 2.25.0

[Offline Studio](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.25.0/TreeGen.zip) · [Engine kit](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.25.0/TreeGen-Engines.zip) · [Foliage guide](https://github.com/SamG-Coder/ProcThreeTree/blob/v2.25.0/docs/guides/foliage.md)

## Cards for palms, ferns and flowers

- **Palms and tree ferns:** **Shape → Foliage → Branch cards** puts a whole frond on each card. Coconut Palm goes from 30,596 to 12,016 triangles.
- **Small ferns and flowers:** set **Mesh detail** to **Close-up**, then turn on **Frond cards** or **Flower cards**. Oxeye Daisy goes from 79,600 to 240 triangles.

## Lighter bushes

With branch cards on, shrubs have a new choice, **Each card holds → A whole branch**. The cards sit straight on the main stems. Common Hazel goes from 15,846 to about 7,000 triangles.

## Softer light on the crown

**Shape → Foliage** has two new sliders for trees and shrubs. **Rounded shading** points the leaf normals away from the middle of the crown and hides the edges of cards. **Inner shade** sets how dark the leaves inside are. Exports keep both.

## Wood

- **Shape → Roots → Roots above ground** can be turned off, for example when your terrain covers the base.
- **Material → Custom textures → Cut wood** takes your own images for cut and broken ends.

## Engines

- **Unity, Unreal and Godot:** new exports include a trunk collider. The setting is **LODs → Collision**, and your browser may remember **None** from before.
- **Unreal:** when an import fails, the plugin now says why: an old plugin, a damaged file or a wrong file.
- **Blender:** the add-on can start and stop the live bridge, also together with Blender. Switch it on in the add-on's preferences. [Blender guide](https://github.com/SamG-Coder/ProcThreeTree/blob/v2.25.0/docs/engines/blender.md)
- **Spawn:** TreeGen can now build a mod for Spawn games. [Spawn guide](https://github.com/SamG-Coder/ProcThreeTree/blob/v2.25.0/docs/engines/spawn.md)

## Fixes

- Whole flowers and shrubs no longer bounce up and down in the wind.
- Branch cards of small-leaved trees such as Hard Beech and Silver Birch show leaves at their real size.

## Good to know

- Library models look the same as in 2.24.0. Only trees with branch cards on look different.
- Thanks to tobyplowy, Jinkel92, ofdrykkja and DeepD1ver for the reports and ideas.

[Changes since 2.24.0](https://github.com/SamG-Coder/ProcThreeTree/compare/v2.24.0...v2.25.0) · [SHA-256 checksums](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.25.0/SHA256SUMS)

# TreeGen Studio 2.24.0

[Offline Studio](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.24.0/TreeGen.zip) · [Engine kit](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.24.0/TreeGen-Engines.zip) · [Pictures of the cuts](https://github.com/SamG-Coder/ProcThreeTree/blob/v2.24.0/docs/images/cut-trunk.webp)

## Cut trunks

**Shape → Cut trunk** saws a tree through at the height and angle you choose. On a shrub it is called **Cut stems**. Keep or remove the branches below the cut, and use **Years since cut** to let new shoots grow.

- Every cut shows bark, sapwood, heartwood and growth rings in the colours of the species.
- Dead stubs, pollards and storm damage show the same wood in place of the plain ends they had before.
- **Material → Cut wood** sets the colour of the wood and how weathered it is.
- A cut shrub now sprouts from all of its stems. Before, the new shoots came from one point.

Exports, lower mesh levels and distant pictures include the wood. Only **BlenderCLI** files still show bark on the cuts. [Cutting guide](https://github.com/SamG-Coder/ProcThreeTree/blob/v2.24.0/docs/guides/shape.md#cut-the-trunk)

## Hanging plants

Scene Designer has a new tool, **Hanging plants** (key **5**). Pick up to six plants and drag over a wall, railing, ledge, tree trunk or the ground. The plants grow over that area, fall over edges in strands of different lengths and swing in the wind.

- Ten plants: English, variegated and Boston ivy, Virginia creeper, creeping jenny, golden pothos, star jasmine, bougainvillea, trailing petunia and ivy geranium.
- Set the length, thickness, flowers, leaf size and flower colour. Paint more, erase a part or come back later to change them.
- They export with the scene to Unity, Unreal, Godot, Blender and the web.

Three.js projects can use `createHangingPlants`. [Hanging plants guide](https://github.com/SamG-Coder/ProcThreeTree/blob/v2.24.0/docs/scenes/hanging-plants.md)

## Branch cards for shrubs

**Shape → Foliage → Branch cards** now works on 228 shrubs. The cards take the leaf size, shape and colour of the shrub, and flowers and fruit stay separate models. Common Lilac goes from 68,536 to 22,016 triangles with crossed cards.

## Leaves by height

**Shape → Foliage** has two new sliders, **Lowest leaves** and **Highest leaves**. They remove the leaves, flowers and fruit below or above a height and leave the branches in place.

## Fixes

- Flowers keep their colour at the lower mesh levels.
- Trees with branch cards no longer lose their fruit when you move through the calendar.
- Painted textures in exported files are sharper and take less space.

## Good to know

- The README now says how you can use the plants you make: the MIT licence covers them, commercial games included, and credit is optional.
- @maxkemal added a test that checks box hedges have leaves on all four sides.
- Files with cut wood hold a third part named `cut`. Update the Unity, Unreal or Godot plugin before you import one. Older plugins stop with an error.
- Library models look the same as in 2.23.0. Saved recipes with a **Cut height** look different, and the control moved from **Pruning and rootstock** to **Cut trunk**.

[Changes since 2.23.0](https://github.com/SamG-Coder/ProcThreeTree/compare/v2.23.0...v2.24.0) · [SHA-256 checksums](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.24.0/SHA256SUMS)

# TreeGen Studio 2.23.0

[Offline Studio](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.23.0/TreeGen.zip) · [Engine kit](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.23.0/TreeGen-Engines.zip) · [New Zealand guide](https://samg-coder.github.io/ProcThreeTree/docs/library/new-zealand.html)

## 100 New Zealand plants

The library now has 2,137 models. The new ones were modelled from reference photos of the real species.

- **Forest:** southern beeches, rātā, kāmahi, pukatea, kohekohe, nīkau and more, with their own bark, leaves, flowers and fruit.
- **Coast and hills:** kānuka, rangiora, horopito, toothed lancewood, large-leaved kōwhai and mountain neinei.
- **Fern gullies:** four tree ferns, nine ground ferns, puawānanga and kiekie.
- **Tussock and scrub:** red tussock, toetoe, harakeke, hebes, kākābeak and matagouri.
- **High country and islands:** Mount Cook lily, Chatham Island forget-me-not, giant vegetable sheep, Ross lily and other alpine plants.

The New Zealand collection has 128 plants with the species that were already in the library, and six groups to filter by. Names and descriptions are translated into every Studio language.

## Faster trees

Trees build faster than in 2.22.0. In a local test, a typical tree went from 61 ms to 33 ms. Shapes and textures of existing models are unchanged.

## Good to know

- The alpine flowers are listed under Herbs, not Wildflowers.

[Changes since 2.22.0](https://github.com/SamG-Coder/ProcThreeTree/compare/v2.22.0...v2.23.0) · [SHA-256 checksums](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.23.0/SHA256SUMS)

# TreeGen Studio 2.22.0

[Offline Studio](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.22.0/TreeGen.zip) · [Engine kit](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.22.0/TreeGen-Engines.zip) · [Before and after](https://github.com/SamG-Coder/ProcThreeTree/blob/v2.22.0/docs/images/quality-2-22.webp)

## A quality pass over the whole library

Every model was rendered and reviewed, and the flagged ones were checked against reference photos. 1,709 of the 2,037 models now look visibly different.

- **Trees:** crowns follow the habit of the species more closely, conifers taper to a leader, and eucalypt leaves are separate blades. Many shrubby species now grow from several stems.
- **Bark and trunks:** corrected colours and patterns, new peeling and sheet bark, and smoother root flares and buttresses.
- **Flowers and fruit:** trees have blossoms built for their species in place of a shared star shape. Sausage Tree, Hanging Pod Tree, Starfruit and others carry their fruit.
- **Shrubs, grasses and wildflowers:** new flower heads, seed heads, leaf shapes and growth forms.
- **Garden, desert and tropical plants:** reworked cacti, succulents, orchids, lavender, peony, dahlia, tulip and more.
- **Scenery and crops:** reworked mushrooms, shells, corals, rocks, topiary and crops.

The library uses slightly fewer triangles in total than 2.21.0. Some individual models use more.

## Good to know

- Saved projects still open, but their plants are rebuilt with the new shapes, bark and flowers. Keep the 2.21.0 offline edition or your exported files if you need the earlier look.
- Library thumbnails, triangle counts and plant descriptions match the new models.

[Changes since 2.21.0](https://github.com/SamG-Coder/ProcThreeTree/compare/v2.21.0...v2.22.0) · [SHA-256 checksums](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.22.0/SHA256SUMS)

# TreeGen Studio 2.21.0

[Offline Studio](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.21.0/TreeGen.zip) · [Engine kit](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.21.0/TreeGen-Engines.zip) · [Compare all 200 trees](https://github.com/SamG-Coder/ProcThreeTree/blob/v2.21.0/docs/library/south-africa.md)

## 200 South African trees

- Explore nine new habitat groups, from rocky slopes to coastal forests. The library now contains 2,037 models, including 906 trees. The new presets retain the original catalogue IDs and add 200 distinct species with illustrated references and Kew range records.
- Compare paired leaflets, shallow and deep leaf clefts, raised thorn bases, flared trunks and terminal leaf clusters. The gallery shows each crown alongside its bark and foliage.

## Shape and materials

- Set cut height and years since cutting for coppice and pollard regrowth. Prune against volumes and adjust rootstock vigour. Requested by [Sprhopco](https://github.com/Sprhopco) in [#63](https://github.com/SamG-Coder/ProcThreeTree/issues/63).
- Split single or crossed branch cards into forks and adjust their fan width. [#67](https://github.com/SamG-Coder/ProcThreeTree/issues/67)
- Adjust bamboo proportions and explore eight revised grove presets. [#68](https://github.com/SamG-Coder/ProcThreeTree/issues/68)
- Import PNG, JPEG and WebP texture maps for bark, leaves and branch cards, including normal, height, packed ORM and individual channels. [#69](https://github.com/SamG-Coder/ProcThreeTree/issues/69)

Thanks to [tobyplowy](https://github.com/tobyplowy) for the branch card sketches, bamboo scale examples and custom texture request.

## Studio fixes

- Fixed a blank canvas flash on resize, panel clipping and toolbar layout on narrow stages. The view scale control now fits its available width.

[Changes since 2.20.0](https://github.com/SamG-Coder/ProcThreeTree/compare/v2.20.0...v2.21.0) · [SHA-256 checksums](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.21.0/SHA256SUMS)

# TreeGen Studio 2.20.0

[Offline Studio](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.20.0/TreeGen.zip) · [Engine kit](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.20.0/TreeGen-Engines.zip) · [GIANTS converter](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.20.0/TreeGen-Giants.zip)

## Branch cards and forest colliders

- Single and Crossed branch cards now vary fork spacing, side and leaf placement across two or three seeded layouts within the existing atlas, keeping older 2D leaf-painted projects on their original layout (#64).
- Added `createForestColliders(forest, mode?)` to query nearby trunk and branch collision capsules in instanced forests using a spatial index without rebuilding on camera movement or LOD changes (#57).

## Engine plugins and fixes

- Added the **GIANTS Engine (Farming Simulator 25)** `.i3d` converter (`plugins/giants/treegen_giants.py`) with LODs, static collision, BC1 DDS textures, and an optional Blender add-on, now packaged as `TreeGen-Giants.zip` (#65).
- Fixed a crash in the Blender 5.2.3 add-on (`plugins/blender/treegen.py`) when `Principled BSDF` could not be found by name in `surface()` (#66).

[Changes since 2.19.1](https://github.com/SamG-Coder/ProcThreeTree/compare/v2.19.1...v2.20.0) · [SHA-256 checksums](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.20.0/SHA256SUMS)

# TreeGen Studio 2.19.1

[Try Aleppo Pine](https://samg-coder.github.io/ProcThreeTree/?species=Aleppo+Pine&seed=81623&v=2.19.1) · [Offline Studio](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.19.1/TreeGen.zip) · [Engine kit](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.19.1/TreeGen-Engines.zip)

## Tree crowns, bark and foliage

- **Aleppo Pine** has a taller exposed trunk, ascending forks, tight clusters of needles and pale bark with warm fissures.
- **[Rimu](https://samg-coder.github.io/ProcThreeTree/?species=Rimu&v=2.19.1)** and **Kahikatea** retain more foliage at a distance. Western Redcedar, Douglas Fir, hemlocks and other conifers have fuller sprays.
- Western Redcedar bark now shows long fibres, Douglas Fir has deeper furrows, and dogwoods and willows have pale lenticels.
- **Traveller’s Tree** has curved, torn leaf blades that stay attached to their stalks in Game and Mobile. Thick limbs and close-up branches have smoother contours.

## Plant and forest floor details

- **[Queen Victoria Agave](https://samg-coder.github.io/ProcThreeTree/?species=Queen+Victoria+Agave&v=2.19.1)** now grows as a compact rosette with white leaf markings. It previously generated the Amazon Water Lily model.
- Elephant Ear, Giant Water Taro, plantation crops, cacti, pitcher plants and aquatic plants have more detailed leaves, stems and flowers.
- Logs and stumps have irregular bark and curved roots. Pinecones, acorns and beech husks have more detailed surfaces.

The catalogue keeps all 1,837 model IDs. Regenerating an affected recipe can change its appearance and triangle count. Across one default specimen of each model, total triangles increased by 2.06% at library detail, 0.89% for Game and 0.36% for Mobile. Individual changes vary.

[Changes since 2.19.0](https://github.com/SamG-Coder/ProcThreeTree/compare/v2.19.0...v2.19.1) · [SHA-256 checksums](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.19.1/SHA256SUMS)

# TreeGen Studio 2.19.0

[Browse Czechia](https://samg-coder.github.io/ProcThreeTree/?collection=czechia&species=Bohemian+Whitebeam&v=2.19.0) · [Download the offline editor](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.19.0/TreeGen.zip)

## Bohemian flora

- Search **Bohemia** for 100 new procedural plants: 10 trees, 20 shrubs, 20 grasses, sedges and rushes, and 50 wildflowers and herbs.
- Choose **Czechia** for all 309 matching species. The collection reuses 209 existing presets, preserves their IDs and checks new species against accepted Kew records to avoid duplicates under synonyms.
- Find Bohemian Whitebeam by **jeřáb český**, **jerab cesky**, **Aria bohemica** or **Sorbus bohemica**. Exact Czech names rank ahead of partial matches.
- Move the planting calendar from early Mezereon blossoms to autumn whitebeam fruit. Seasonal windows are approximate. **Leaves only** hides seasonal tree blossoms, catkins and fruit.
- New plant labels and botanical notes are available in all 17 offline languages. The library now has 1,837 models.

[Species list and references](https://github.com/SamG-Coder/ProcThreeTree/blob/v2.19.0/docs/library/countries.md#czechia) · [Changes since 2.18.0](https://github.com/SamG-Coder/ProcThreeTree/compare/v2.18.0...v2.19.0)

# TreeGen Studio 2.18.0

[Try English Oak](https://samg-coder.github.io/ProcThreeTree/?species=English+Oak&v=2.18.0) · [Browse UK wildlife farm](https://samg-coder.github.io/ProcThreeTree/?collection=uk-wildlife-farm&species=Early+Crocus&v=2.18.0) · [Offline Studio](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.18.0/TreeGen.zip)

## Branch cards

Under **Mesh → Shape → Foliage**, set **Branch cards** to **Single** to replace fine twigs and their leaves with one folded, textured surface per shoot. **Crossed** adds a second surface for side views. **Off** keeps the original geometry and remains the default.

| English Oak · Balanced · seed 334 | Triangles | Reduction |
| --- | ---: | ---: |
| Off | 216,196 | — |
| Single | 41,920 | 80.6% |
| Crossed | 47,968 | 77.8% |

- Adjust **Leaves per card** from 5 to 33 without adding surfaces. The texture includes twig colour, foliage and seasonal accents. Conifers use needle clusters.
- The cards share the foliage material, move with the shoot and persist in saved recipes, mesh LODs and GLB, glTF and OBJ exports. Inspect the whole shoot in close-up. Use Off for individual leaves.
- Fixed visible gaps where reduced leaves met branches. Triangle savings vary by species and do not predict frame rate.

## UK wildlife farm

- All [199 requested plants](https://github.com/SamG-Coder/ProcThreeTree/blob/v2.18.0/docs/library/countries.md#united-kingdom) are included: 166 flowering plants and herbs, 11 shrubs, 10 crops, 9 grasses and 3 orchard trees. IDs 1538–1736 bring the library to 1,737 models without renumbering existing recipes.
- Search by common or scientific name, or choose **United Kingdom / Wildlife farm**. This palette includes introduced and cultivated plants. **Native range · Kew** matches 124 of the additions to native records for Great Britain, not to the provenance of individual cultivars.
- Enable **Shape → Planting calendar** to compare winter crocuses, summer fennel and autumn quince or sea buckthorn. Dates are approximate, not site-specific forecasts. All new plants are procedural, with mobile cutouts and close-up geometry.

Thanks to [tobyplowy](https://github.com/SamG-Coder/ProcThreeTree/issues/58) for requesting branch cards and [Sprhopco](https://github.com/SamG-Coder/ProcThreeTree/issues/59) for the planting lists and references.

## Languages

All 17 offline packs cover the new controls, farm labels, tags and botanical notes. Changing **Settings → Language** keeps the underlying search terms and recipe IDs unchanged. Translations are machine-assisted; uncommon plants may use their scientific names.

[Branch card guide](https://github.com/SamG-Coder/ProcThreeTree/blob/v2.18.0/docs/guides/foliage.md#branch-cards) · [Changes since 2.17.3](https://github.com/SamG-Coder/ProcThreeTree/compare/v2.17.3...v2.18.0) · [SHA-256 checksums](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.18.0/SHA256SUMS)

# TreeGen Studio 2.17.3

[Language settings](https://samg-coder.github.io/ProcThreeTree/?view=settings&v=2.17.3) · [Offline Studio](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.17.3/TreeGen.zip) · [Engine kit](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.17.3/TreeGen-Engines.zip)

## Seven new Studio languages

- Choose **Filipino (Tagalog), Hindi, Indonesian, Vietnamese, Bengali, Russian or Ukrainian** in **Settings → Language**. Select **Save settings** to remember your choice, or **Automatic** to follow the browser.
- All 17 languages work offline. Tagalog browser preferences select Filipino, and Bengali supports both India and Bangladesh.
- Changing the display language leaves library searches, scientific names and saved projects unchanged. Translations are machine-assisted; some names and help text remain in English.
- Long statistics now scroll within the footer so the header and Export button stay on screen on narrow phones.

[Changes since 2.17.2](https://github.com/SamG-Coder/ProcThreeTree/compare/v2.17.2...v2.17.3) · [SHA-256 checksums](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.17.3/SHA256SUMS)

# TreeGen Studio 2.17.2

[Open Studio](https://samg-coder.github.io/ProcThreeTree/?v=2.17.2) · [Settings](https://samg-coder.github.io/ProcThreeTree/?view=settings&v=2.17.2) · [Offline Studio](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.17.2/TreeGen.zip)

## Workspaces and Settings

- **Mesh** and **Scene Designer** share the same tabs and header actions. On phones, the tabs stay visible below the header and the Scene side panels collapse when the window narrows.
- In Mesh, use **Path trace** or **Impostor** in the viewport. Select the same button again to return to the mesh.
- Open **Settings** from the gear in either workspace. Choose a **Language** and select **Save settings** to remember it in this browser. Choose **Automatic** to follow the browser again.
- In Scene Designer, open **Export**, choose Web, Godot, Unity, Unreal or Blender, then select **Export ZIP**.

[Changes since 2.17.1](https://github.com/SamG-Coder/ProcThreeTree/compare/v2.17.1...v2.17.2) · [SHA-256 checksums](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.17.2/SHA256SUMS)

# TreeGen Studio 2.17.1

[Open Japan · Mountain woodland](https://samg-coder.github.io/ProcThreeTree/?collection=japan-mountain-woodland&species=Fuji+Cherry&v=2.17.1) · [Offline Studio](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.17.1/TreeGen.zip) · [Engine kit](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.17.1/TreeGen-Engines.zip)

## Japan’s mountain woodlands

- [Fuji Cherry](https://samg-coder.github.io/ProcThreeTree/?species=Fuji+Cherry&focus=bloom&v=2.17.1) (*Prunus incisa*) has low spreading forks, toothed leaves and pale five-petalled blossoms.
- [Longstalk Holly](https://samg-coder.github.io/ProcThreeTree/?species=Longstalk+Holly&focus=fruit&v=2.17.1) (*Ilex pedunculosa*) has glossy evergreen leaves and red fruit on long, slender stalks. Adjust fruit size and frequency in the foliage controls.
- Search **Japanese oak** to find the six existing Japanese *Quercus* species. The library now has 693 trees and 1,538 models, with existing IDs unchanged.

## Studio languages

- Studio follows your browser language. Choose **Workspace → Settings → Language** to save a different language or return to **Automatic**.
- English, Spanish, Simplified Chinese, Japanese, German, Brazilian Portuguese, French, Korean, Italian and Polish are available offline.
- Switching languages leaves library searches, scientific names and saved projects unchanged. Translations are machine-assisted, and some common names remain in English.

[Changes since 2.17.0](https://github.com/SamG-Coder/ProcThreeTree/compare/v2.17.0...v2.17.1) · [SHA-256 checksums](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.17.1/SHA256SUMS)

# TreeGen Studio 2.17.0

[Open Mesh Paint](https://samg-coder.github.io/ProcThreeTree/?view=paint&v=2.17.0) · [Offline Studio](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.17.0/TreeGen.zip) · [Engine kit](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.17.0/TreeGen-Engines.zip)

## Mesh Paint

- Paint a single branch or sweep across a crown. Strokes stick to the visible bark or leaves as you orbit. Each projection remembers its camera.
- Use Brush, Airbrush, Mixer, Smudge, Blur and Eraser with pressure, flow, hardness, opacity and layer blending.
- Edit the repeating bark texture or leaf atlas in 2D. Studio preserves leaf cutouts and generates normals, height, roughness and ambient occlusion.
- Save JSON to keep layers editable. Flatten visible paint into UV patches for static GLB, glTF and packaged OBJ exports. Projected paint also appears in distant billboards and pinned comparisons, but not rigs or instanced scenes.

## Scene Designer and exports

- Preview where a tree will land as you drag it across terrain. Scene Designer reuses the preview geometry and shares the Mesh library views, with filters in a separate menu.
- Static GLB and glTF trees now show blended bark at branch and root joins in standard viewers. The original UVs are preserved. This is a shading change, not a mesh weld.

[Changes since 2.16.3](https://github.com/SamG-Coder/ProcThreeTree/compare/v2.16.3...v2.17.0) · [SHA-256 checksums](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.17.0/SHA256SUMS)

# TreeGen Studio 2.16.3

[Open Studio](https://samg-coder.github.io/ProcThreeTree/?v=2.16.3) · [Offline Studio](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.16.3/TreeGen.zip) · [Engine kit](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.16.3/TreeGen-Engines.zip)

## Procedural Michigan leaves

- Sassafras, American Beech, Staghorn Sumac, Common Milkweed and Wild Geranium now always use procedural leaves. Studio generates their outlines, veins, colour and surface relief without embedded leaf images.
- Older recipes that requested image textures still open and use the procedural leaves instead. The previous default appearance is unchanged.
- Removing seven embedded textures shrinks the standalone editor by 2.58 MB. The Michigan collection, garden beds and seasonal calendar are unchanged.

[Changes since 2.16.2](https://github.com/SamG-Coder/ProcThreeTree/compare/v2.16.2...v2.16.3) · [SHA-256 checksums](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.16.3/SHA256SUMS)

# TreeGen Studio 2.16.2

[Open Studio](https://samg-coder.github.io/ProcThreeTree/?v=2.16.2) · [Offline Studio](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.16.2/TreeGen.zip) · [Engine kit](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.16.2/TreeGen-Engines.zip)

## Mesh playback

- **Effects → Play** now works even when no effect is selected. Use it to resume rain, seasonal snowfall and twinkling lights. If your device requests reduced motion, Studio still starts paused.
- The Christmas and First snow themes have the same playback switch. On short screens, scroll the theme picker to reach the light controls.

## Trees and library

- Australian gums have fuller crowns at a distance, with clusters of species-specific leaves alongside individual blades. Flowering gums keep their blooms near the shoot tips.
- Dragging the library scrollbar across changing rows no longer jumps to the bottom in Details, Grid or List view.
- Replaced 45 Michigan thumbnails that showed the editor instead of just the plant.

[Changes since 2.16.1](https://github.com/SamG-Coder/ProcThreeTree/compare/v2.16.1...v2.16.2) · [SHA-256 checksums](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.16.2/SHA256SUMS)

# TreeGen Studio 2.16.1

[Open Studio](https://samg-coder.github.io/ProcThreeTree/?v=2.16.1) · [Offline Studio](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.16.1/TreeGen.zip) · [Engine kit](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.16.1/TreeGen-Engines.zip)

## Wind fixes

- Wind and the turntable start again when you return to **Mesh** from Scene Designer, Forest or Path trace. They used to stay off.
- Leaves flutter in exported Unity, Godot and Unreal scenes, using the same motion as Studio. Before, trees only tilted as a whole. Export your scene again to get it.
- New scenes start with a **Breeze**. Select it in the Hierarchy to change or delete it. Scenes you already have need a wind zone: choose **Create → Directional wind**.

## Also fixed

- Leaf tints now show in exported Unity scenes.
- Sunlight shines through leaves in Unity URP.
- The grey ball at the centre of exported Unreal scenes is gone.

Blender scenes still have no wind. Unity needs URP for moving leaves.

[Changes since 2.16.0](https://github.com/SamG-Coder/ProcThreeTree/compare/v2.16.0...v2.16.1) · [SHA-256 checksums](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.16.1/SHA256SUMS)

# TreeGen Studio 2.16.0

[Open Scene Designer](https://samg-coder.github.io/ProcThreeTree/?view=scene&v=2.16.0) · [Build your first scene](https://samg-coder.github.io/ProcThreeTree/docs/tutorials/first-scene.html) · [Documentation](https://samg-coder.github.io/ProcThreeTree/docs/) · [Offline Studio](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.16.0/TreeGen.zip) · [Engine kit](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.16.0/TreeGen-Engines.zip)

## Scene Designer

Build whole scenes in the browser and press **Play** to walk through them.

- Click a tree in the library, then click the ground to place it. Press **1** to **4** to shape the land, paint the ground, paint grass or plant trees, with the brushes right in the viewport. Hold the right mouse button and use **W A S D** to fly.
- Grass has no limit. A field of 1.65 million plants adds about 300 KB to the file and draws in 3 to 4 ms per frame on an RTX 5080, because only the cards that matter from the current view are built and drawn.
- Add props, rocks, lights, cameras and wind. Join terrain chunks, fit roots to the ground and bake tree LODs.
- Connect nodes in **Blueprints** to move objects, follow paths and react to input.

[Scene Designer guide](https://samg-coder.github.io/ProcThreeTree/docs/scenes/overview.html)

## Export a scene as an engine project

Choose Unity, Unreal, Godot, Blender or Web and export a ZIP that opens as a real project, without an importer. Terrain, trees, grass, lights, cameras, sky colour, haze and Blueprints come with it. Each project starts with its engine's better lighting: Lumen and Nanite in Unreal, SDFGI in Godot, Forward+ in Unity URP and Cycles in Blender. [What carries over](https://samg-coder.github.io/ProcThreeTree/docs/engines/scene-projects.html)

## Wood workshop

Fell a tree with a chainsaw that works its way through the trunk. The tree falls the way you push the saw, and you can cut it again while it is still falling. Cut logs and sticks, char them, let termites or lightning bring a tree down, then age the timber up to 50 years. [Wood workshop guide](https://samg-coder.github.io/ProcThreeTree/docs/scenes/wood.html)

## Trees and plants

- An audit of all 686 generated trees corrected the leaves, bark or crowns of 538 species.
- 92 new models bring the library to 1,536, with a 168-species Michigan collection and a planting calendar that changes 103 plants through the year. Contributed by Nick George.
- Root sites now survive every LOD. Contributed by maxliebscher. Dead stubs are capped and rigged. Contributed by MiloAchille.

## Studio

- 25 themes with filters, including seasonal ones. The Christmas theme hangs working lights on conifers in the viewport. They are never exported.
- Switching themes, dragging panels and scrolling the library are many times faster.
- The documentation is now a searchable site with 13 step-by-step tutorials.

## Upgrading

Plant projects from earlier versions open unchanged.

[Changes since 2.15.0](https://github.com/SamG-Coder/ProcThreeTree/compare/v2.15.0...v2.16.0) · [SHA-256 checksums](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.16.0/SHA256SUMS)

# TreeGen Studio 2.15.0

[Open Southern Chile](https://samg-coder.github.io/ProcThreeTree/?collection=southern-chile&species=Coig%C3%BCe&v=2.15.0) · [Height guide](https://github.com/SamG-Coder/ProcThreeTree/blob/v2.15.0/docs/studio.md#adjust-the-trunk-and-mesh) · [Root sites](https://github.com/SamG-Coder/ProcThreeTree/blob/v2.15.0/docs/studio.md#root-sites) · [Offline Studio](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.15.0/TreeGen.zip) · [Engine kit](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.15.0/TreeGen-Engines.zip)

## Natural height

Raising **Shape → Trunk → Height** now grows a taller tree instead of enlarging the whole model. The trunk extends, new shoots fill the crown and leaves stay near their preset size. An English Oak taken from 10 m to 20 m keeps 18 cm leaves and grows from 38,299 to 89,847 of them. [Compare both modes](https://github.com/SamG-Coder/ProcThreeTree/blob/v2.15.0/docs/height-comparison.png).

- **Mesh** shows the generated height and width beside the controls.
- **Legacy scaling** keeps the previous proportions. Saved plant projects with a custom height open in this mode.
- **Three.js and WebMCP:** recipes that set a custom `height` now use natural growth. Pass `heightMode: 'legacy'` to keep the earlier result. Taller trees can have more triangles, so check your LODs.

## Southern Chile

Find Alerce, Coigüe, Canelo, Ulmo, Avellano chileno and Tepa under **Regional palettes**. Coigüe (*Nothofagus nitida*), Ulmo and Tepa are new models. Alerce has whorled scale foliage and Avellano chileno has toothed leaflets. [Compare all six with their references](https://github.com/SamG-Coder/ProcThreeTree/blob/v2.15.0/docs/countries.md#chile).

Chile joins the country and native-range filters. Search accepts the local names and lists exact matches first. The library now has 1,444 models.

## Roots, trunks and mesh detail

- Fit roots to slopes, boulders and imported GLB, OBJ or STL props with **Shape → Roots → Root site**. Export the plant alone or the complete site.
- Shape the trunk with noise and path smoothing, set the branch tip radius and add dead stubs. Adjust curve and ring resolution under **Mesh detail**. **Human scale** shows a 1.8 m figure. Contributed by MiloAchille.

## Three.js

- The optional `threejs-tree-gen/webgpu` entry point adds TSL tree materials, wind and [meshlet forests](https://github.com/SamG-Coder/ProcThreeTree/blob/v2.15.0/docs/forest.md#webgpu-forests) for Three.js 0.187.0.
- Impostors can receive directional shadows, cross-fade and work with reversed depth. [BC3 compression](https://github.com/SamG-Coder/ProcThreeTree/blob/v2.15.0/docs/rendering.md#optional-bc3-compression) cuts the colour atlas to a quarter of its size on supported devices.
- Wind follows its world-space heading on rotated trees.

Contributed by Adam Sturrock.

[Changes since 2.14.0](https://github.com/SamG-Coder/ProcThreeTree/compare/v2.14.0...v2.15.0) · [SHA-256 checksums](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.15.0/SHA256SUMS)

# TreeGen Studio 2.14.0

[Draw an English Oak from the ground](https://samg-coder.github.io/ProcThreeTree/?view=draw&ground&species=English+Oak&seed=17&v=2.14.0) · [Drawing guide](https://samg-coder.github.io/ProcThreeTree/docs/#draw) · [Editable oak project](https://samg-coder.github.io/ProcThreeTree/docs/drawn-english-oak.json) · [Offline Studio](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.14.0/TreeGen.zip) · [Engine kit](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.14.0/TreeGen-Engines.zip)

## Draw branches

Press **B** on a tree. Click wood to sprout a branch, drag to draw a curve, or choose **Start from ground** and draw the trunk first. Scroll during a stroke to control depth.

- Choose **Leafy**, **Twig** or **Bare**. Adjust thickness, tip width, side shoots, shoot length and foliage per stroke.
- Press **V** to bend a limb or extend its tip. Drag the white base onto another stem to move the whole fork. **Fan out** adds two rotated copies with their children.
- Choose **Grow crown** to fill a drawn trunk. Press **X** to inspect the wood. Save the JSON project to keep the strokes editable.
- Mesh exports include the new bark and foliage. Lower detail levels retain the stems that support drawn branches, including fine twigs.

The [example oak](https://samg-coder.github.io/ProcThreeTree/docs/screens/draw-branches.webp) has a drawn trunk, seven editable branches and 52,958 generated leaves. A project supports up to 96 drawn branches. Shape and cut tools edit drawn strokes. Generated limbs can serve as attachment points.

# TreeGen Studio 2.13.0

[Open Realism](https://samg-coder.github.io/ProcThreeTree/?view=shader&species=English+Oak&seed=42&shader=realism&v=2.13.0) · [Open Anime](https://samg-coder.github.io/ProcThreeTree/?view=shader&species=English+Oak&seed=42&shader=anime&v=2.13.0) · [Graph tutorial](https://github.com/SamG-Coder/ProcThreeTree/blob/v2.13.0/docs/shader-graph.md) · [Offline Studio](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.13.0/TreeGen.zip) · [Engine kit](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.13.0/TreeGen-Engines.zip)

## Shader graph

Open **Workspace → Shader graph** to edit foliage, bark and vertex deformation together. Start from one of [nine editable examples](https://samg-coder.github.io/ProcThreeTree/docs/screens/shader-examples.webp) or choose **New**.

- Connect 48 node types. Share values, adjust colour ramps, preview material channels and compare the original under four lighting setups.
- **Realism** samples foliage density in 13 directions to estimate sky visibility. **Anime** maps canopy exposure into cel bands and uses unlit colour. [Download the Woodland daylight oak project](https://samg-coder.github.io/ProcThreeTree/docs/woodland-oak.json).
- Set foliage and bark resolution independently up to 4096 × 4096. Edit albedo, normals, occlusion, roughness, metallic and height.
- Save the graph with a project. Use **Export → Misc → Shader graph** for JSON and GLSL. WebMCP supports inspection, validation and edits with `treegen_shader` and `treegen_set_shader`.

## Exports and importers

GLB and glTF include the graph in model extras alongside baked vertex colours, geometry and materials. Unlit graphs use `KHR_materials_unlit`. The updated Godot, Unity and Unreal plugins read the baked style and retain wind data. Use the matching plugins from this release. To change nodes, edit the project in Studio and re-export.

Tested the Woodland example with a GLB reload and Godot 4.8 Forward+ lighting and wind. Separate import tests covered Unity Built-in, Unreal Engine 5.9 including Nanite, and Godot Compatibility and Forward+. The Unity URP and HDRP changes have not been visually verified.

[Changes since 2.12.1](https://github.com/SamG-Coder/ProcThreeTree/compare/v2.12.1...v2.13.0) · [SHA-256 checksums](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.13.0/SHA256SUMS)

# TreeGen Studio 2.12.1

[Download the 2D projects](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.12.1/TreeGen-2D-projects.zip) · [Setup instructions](https://github.com/SamG-Coder/ProcThreeTree/blob/v2.12.1/examples/sprites/README.md) · [Sprite guide](https://samg-coder.github.io/ProcThreeTree/docs/#sprites) · [Offline Studio](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.12.1/TreeGen.zip)

## Sprite projects and import settings

The new ZIP includes three River Red Gum projects and a sample English Oak map for RPG Maker MZ. The images come from the [v2.12.0 export examples](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.12.0/TreeGen-2D-examples.zip). Playback was tested on Windows in all four editors.

- **GameMaker LTS 2026.1.1.34** split the PNG strip into 16 frames. All 1,048,576 pixels matched the source, including alpha. The project sets 8 fps and a custom origin of (149, 213). Press Space to compare the imported asset with the strip loaded at runtime.
- **GDevelop 5.6.289** and **Construct 3 Free** preview a still tree next to a two-second wind and rain loop. All 16 numbered frames in both projects match the exported PNGs.
- **RPG Maker MZ 1.10.0** displayed three 144 × 192 poses without moving the event anchors. Use the supplied map in a new blank project. For existing games, copy only the character PNG.

New exports include clearer instructions for slicing, pivot placement, frame timing and MZ playtesting in `IMPORT.txt`.

[Changes since 2.12.0](https://github.com/SamG-Coder/ProcThreeTree/compare/v2.12.0...v2.12.1) · [SHA-256 checksums](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.12.1/SHA256SUMS)

# TreeGen Studio 2.12.0

[Open the sprite exporter](https://samg-coder.github.io/ProcThreeTree/?view=sprites&species=English+Oak&seed=42) · [Animated guide](https://samg-coder.github.io/ProcThreeTree/docs/#sprites) · [Offline Studio](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.12.0/TreeGen.zip) · [Engine kit](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.12.0/TreeGen-Engines.zip)

## 2D sprites and animation sheets

Select an individual model and open **Export → Sprite & sheet**. Export a transparent PNG, a wind loop or a series of camera directions. The camera scale and planting point stay fixed between frames.

- Combine wind with season, environment and damage effects. Include or hide particles. Preview playback, scrub frames or inspect the complete sheet.
- Choose Studio, pixel art, cel shading or ink print. Pixel art supports a shared palette, dithering, outlines and adjustable pixel blocks.
- Set width and height independently from 16 to 2048 pixels per frame. Choose Nearest, Area, Bilinear, Bicubic or Lanczos 3. Pack up to 64 frames as a grid or strip.
- Export a ZIP for the recipe, frame rectangles, timing and pivot. Optional maps include albedo, normals, front and back depth, ambient occlusion, leaf coverage and roughness.

[View the export panel](https://github.com/SamG-Coder/ProcThreeTree/blob/v2.12.0/docs/screens/sprites.png) · [Import instructions](https://github.com/SamG-Coder/ProcThreeTree/blob/v2.12.0/docs/sprites.md)

## Engine examples

[Download the 2D examples](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.12.0/TreeGen-2D-examples.zip) and open **TreeGen-Sprite-Preview.html** to compare four animated styles and five resize filters offline. Each engine folder includes import instructions.

- **RPG Maker MV / MZ** exports one map object with three poses and four matching rows. Keep the filename prefix and enable Stepping and Direction Fix.
- **Godot 4** includes an AnimatedSprite2D scene. **Unity 6** includes importer metadata for pre-sliced frames. Keep the original GUID when updating an existing asset.
- **GameMaker** uses a horizontal strip. **Phaser 3 / PixiJS** use a JSON atlas. **Construct / GDevelop** use numbered PNG frames.

Import checks covered Godot 4.8, Unity 6000.6.7f1, Phaser 3.90 and PixiJS 8.23. RPG Maker MV checks used CoreScript's image classification, slicing and stepping functions. For MZ, GameMaker, Construct and GDevelop, validation covered the file format or image data only.

[Changes since 2.11.0](https://github.com/SamG-Coder/ProcThreeTree/compare/v2.11.0...v2.12.0) · [Build checksums](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.12.0/SHA256SUMS) · [2D examples checksum](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.12.0/TreeGen-2D-examples.zip.sha256)

# TreeGen Studio 2.11.0

[Open Studio](https://samg-coder.github.io/ProcThreeTree/) · [Offline editor](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.11.0/TreeGen.zip) · [Engine kit](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.11.0/TreeGen-Engines.zip) · [Illustrated guide](https://samg-coder.github.io/ProcThreeTree/docs/#roots)

## Australian trees

- Revised 67 presets, including 48 eucalypts. Compare the low stems of [Red Mallee](https://samg-coder.github.io/ProcThreeTree/?species=Red+Mallee), the spreading forks of [River Red Gum](https://samg-coder.github.io/ProcThreeTree/?species=River+Red+Gum) and the clear trunk of [Mountain Ash Eucalypt](https://samg-coder.github.io/ProcThreeTree/?species=Mountain+Ash+Eucalypt).
- Updated shedding bark patterns, leaf orientation and flower placement. Red Flowering Gum and Coral Gum now have individual stamens in close-up meshes.
- The revised presets use the existing catalogue IDs. Regenerating an older recipe with the same seed can produce a different silhouette.

[Compare six trees before and after](https://github.com/SamG-Coder/ProcThreeTree/blob/v2.11.0/docs/screens/australian-trees.png)

## Surface roots

- Open [Moreton Bay Fig](https://samg-coder.github.io/ProcThreeTree/?species=Moreton+Bay+Fig&view=roots&surfaceRoots=0.84) and use **Shape → Roots**. Adjust **Root flare** and **Surface roots** separately. **Inspect roots** frames the generated spread.
- Compact and exposed roots now share the same ground-level base across 628 tree presets. Adjusting root spread preserves the branches, foliage and attached plants. Specialised root systems retain their own geometry.
- Reduced meshes retain the point where each exposed root forks. Roots stay pinned in the wind rig. The generator assumes flat ground at Y = 0.

[Compare root geometry](https://github.com/SamG-Coder/ProcThreeTree/blob/v2.11.0/docs/screens/surface-roots.png) · [Changes since 2.10.0](https://github.com/SamG-Coder/ProcThreeTree/compare/v2.10.0...v2.11.0) · [Archive checksums](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.11.0/SHA256SUMS)

# TreeGen Studio 2.10.0

[Open Studio](https://samg-coder.github.io/ProcThreeTree/) · [Offline editor](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.10.0/TreeGen.zip) · [Engine kit](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.10.0/TreeGen-Engines.zip) · [Tutorial](https://samg-coder.github.io/ProcThreeTree/docs/#describe)

## Describe a tree

In **Asset library → Describe a tree**, enter “A 12 m English Oak with Silver Birch bark and Japanese Maple leaves, seed 42”. Review the sources before generating. Edit the result, save the JSON recipe or export the mesh.

- The English model recognises tree parts and predicts shape and material settings. It runs in JavaScript on the CPU. The 654,694-byte weights are embedded in the editor, including the offline build.
- Combine named sources or describe a silhouette and colours. Try “a volcanic tree with a mushroom shaped crown”. TreeGen builds the geometry and texture maps locally.
- **Bark source** now carries species-specific patterns and relief independently of the host tree. The inspector shows both bark and foliage sources for mixed trees.

## Training and licences

The [training pipeline](https://github.com/SamG-Coder/ProcThreeTree/tree/v2.10.0/scripts/tree-prompt) uses 216,000 generated English examples. TreeGen code uses the [MIT licence](https://github.com/SamG-Coder/ProcThreeTree/blob/v2.10.0/LICENSE). The modified Google BERT-Tiny weights use [Apache 2.0](https://github.com/SamG-Coder/ProcThreeTree/blob/v2.10.0/editor/tree-prompt/LICENSE-2.0.txt). Both editor archives include the [model notice](https://github.com/SamG-Coder/ProcThreeTree/blob/v2.10.0/editor/tree-prompt/NOTICE.md).

[Changes since 2.9.0](https://github.com/SamG-Coder/ProcThreeTree/compare/v2.9.0...v2.10.0) · [Archive checksums](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.10.0/SHA256SUMS)

# TreeGen Studio 2.9.0

[Open Studio](https://samg-coder.github.io/ProcThreeTree/) · [Offline editor](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.9.0/TreeGen.zip) · [Engine kit](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.9.0/TreeGen-Engines.zip) · [Plugin downloads and tutorials](https://samg-coder.github.io/ProcThreeTree/docs/#downloads)

## Asset library and editor

- Search, sorting and favourites reuse the existing cards and statistics across 1,441 assets. Studio loads thumbnails as they approach the visible area.
- On small screens, remove individual filters while the filter panel is collapsed. The Export menu groups models, rigging, engine formats and textures. Use the arrow keys to move through the options and Escape to close the menu.
- The preview stops requesting frames when idle. Wind, camera movement and other active previews resume drawing on demand. Leaf rim lighting preserves more of the foliage colour.

## Trees and forests

- On [English Oak](https://samg-coder.github.io/ProcThreeTree/?species=English+Oak&seed=413), adjust **Material → Foliage → Autumn progress** and **Late colour**. The change follows the seed and exports through the leaf texture and vertex colours.
- [Inspect surface roots](https://samg-coder.github.io/ProcThreeTree/?view=roots&species=English+Oak&seed=413) and adjust **Shape → Trunk → Surface roots**. The roots share the bark mesh and carry through the LODs.
- Open a [boreal forest](https://samg-coder.github.io/ProcThreeTree/?view=forest&tags=boreal&seed=734&count=100) and choose **Export → Forest scene** to save the full stand and a separate ground mesh in one GLB. The importer must support `EXT_mesh_gpu_instancing`. [Forest export details](https://github.com/SamG-Coder/ProcThreeTree/blob/v2.9.0/docs/forest.md).

Thanks to [maxliebscher](https://github.com/maxliebscher) for the autumn foliage, surface roots, forest export, idle rendering and leaf lighting contributions.

[Full changes since 2.8.0](https://github.com/SamG-Coder/ProcThreeTree/compare/v2.8.0...v2.9.0) · [Archive checksums](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.9.0/SHA256SUMS)

# TreeGen Studio 2.8.0

[Open Studio](https://samg-coder.github.io/ProcThreeTree/) · [Offline editor](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.8.0/TreeGen.zip) · [Engine kit](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.8.0/TreeGen-Engines.zip) · [Installation and downloads](https://samg-coder.github.io/ProcThreeTree/docs/#downloads)

## Country collections

- Browse 1,362 plant presets, 54 scenery assets and 25 rocks. The [country guide](https://github.com/SamG-Coder/ProcThreeTree/blob/v2.8.0/docs/countries.md) covers 448 additions across 13 countries and 67 groups, with model comparisons, reference photos and native ranges.
- Filter by [Brazilian biome](https://github.com/SamG-Coder/ProcThreeTree/blob/v2.8.0/docs/brazil.md), [Madagascar collections](https://github.com/SamG-Coder/ProcThreeTree/blob/v2.8.0/docs/madagascar.md) or [mainland Ecuador and Galápagos](https://github.com/SamG-Coder/ProcThreeTree/blob/v2.8.0/docs/ecuador.md).
- Includes the Kutch and Colombian additions since 2.7.0, revised bark and foliage on older models, and updated grass, palm, conifer and broadleaf geometry.

## Branch attachments

Open [Polylepis with nine bromeliads](https://samg-coder.github.io/ProcThreeTree/?collection=ecuador&species=Polylepis+reticulata&epiphytes=Guzmania+conifera&epiphyteScale=1.32&epiphyteDensity=0.75&epiphyteMaxAngle=63). Under **Shape → Epiphytes**, choose a plant or mix and adjust density, height, angle and scale. Attachments follow the branch through mesh reduction and rigging. The [tutorial](https://github.com/SamG-Coder/ProcThreeTree/blob/v2.8.0/docs/ecuador.md#attach-plants-to-a-tree) includes the editable recipe and a forest example.

## Export changes

- Pine foliage defaults to 100% opacity with alpha cutout. Saved foliage preferences let you override opacity for game exports.
- **Export → Misc → Leaf transforms** provides per-leaf base positions, rotations, scale and stable IDs for replacing the foliage on reduced meshes. See the [export guide](https://github.com/SamG-Coder/ProcThreeTree/blob/v2.8.0/docs/exports.md).
- Download the combined kit or individual Unity, Unreal, Godot and Blender plugins. The Unreal plugin includes C++ source for compilation in your editor. The [sample oak](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.8.0/TreeGen-Oak.zip) includes conventional and Nanite import examples.

The release includes the Three.js library archive, offline tutorials and `SHA256SUMS`. The [recorded grove](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.7.0/TreeGen-Grove.zip) used in the video tutorials remains available with 2.7.0.

# TreeGen Studio 2.7.0

[Open Studio](https://samg-coder.github.io/ProcThreeTree/) · [Illustrated tutorials](https://samg-coder.github.io/ProcThreeTree/docs/) · [All four plugins and live bridge](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.7.0/TreeGen-Engines.zip) · [Example oak](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.7.0/TreeGen-Oak.zip)

## Take a tree into your engine

1. Extract `TreeGen-Engines.zip` and follow the [Unity](https://samg-coder.github.io/ProcThreeTree/docs/#unity), [Unreal Engine](https://samg-coder.github.io/ProcThreeTree/docs/#unreal), [Godot](https://samg-coder.github.io/ProcThreeTree/docs/#godot) or [Blender](https://samg-coder.github.io/ProcThreeTree/docs/#blender) installation steps.
2. Use **Export → Engine plugins** or open `Oak.treegen` from the sample. File import works offline. For live editing, start `node scripts/bridge.js` in the extracted kit and open Studio from the plugin.
3. For Nanite, use **Export → Unreal Nanite** or import `OakNanite.treegen`. The Unreal plugin builds the native Static Mesh from the full source. Save the mesh, materials, textures and wind collection together.

## What changed

- Unity imports LODGroups, collision capsules, foliage materials and WindZone motion. Built-in, URP and HDRP support Terrain tree instances. Linear tint and leaf underside handling improve colour matching.
- Unreal builds conventional mesh LODs or Nanite meshes with explicit tangents, masked foliage, collision and wind on individual and instanced trees. The release includes C++ plugin source for compiling against your editor.
- Godot imports PackedScenes with camera-driven mesh levels, Area3D wind and capsule collision. Blender keeps the mesh editable, with packed maps and wind attributes for authoring.
- Added standalone OBJ, FBX, USDZ, PLY, STL, PTT1 and engine exports. The OBJ ZIP still includes materials and textures. Single-model links now respect the requested seed.
- Since 2.6.1, Studio also gained field-reference comparisons, adjustable leaf opacity and flutter rate, updated conifer shoots and improved rendering of overlapping transparent foliage.

## Downloads and checks

Use the individual platform ZIPs for file importing, `TreeGen-Guide.zip` for offline tutorials, `TreeGen.zip` for the standalone browser editor or `threejs-tree-gen-2.7.0.tgz` for the Three.js library. [Download guide and formats](https://samg-coder.github.io/ProcThreeTree/docs/#downloads).

The oak was tested on Windows in Unity 6000.6.7f1, Unreal 5.9, Godot 4.8 and Blender 5.2.1. See the [test instructions](https://github.com/SamG-Coder/ProcThreeTree/blob/main/docs/engines.md#verification-from-a-checkout) for the tested workflows and limits.

---

# TreeGen Studio 2.6.1

[Open TreeGen](https://samg-coder.github.io/ProcThreeTree/?v=2.6.1) · [WebMCP guide](https://github.com/SamG-Coder/ProcThreeTree/blob/main/docs/webmcp.md) · [Grass tiles](https://samg-coder.github.io/ProcThreeTree/?view=grass&v=2.6.1) · [New bushes](https://samg-coder.github.io/ProcThreeTree/?collection=bushes&v=2.6.1)

Extract `TreeGen.zip` to open the offline editor. The Three.js library is available in `threejs-tree-gen-2.6.1.tgz`.

## New in 2.6.1

- Trail view now lowers the camera for dwarf plantings and leaves room for spreading shrubs along the path.
- Automatic grass scales with the plants. Fine soil detail keeps the path visible up close.

## New in 2.6.0

- Compatible browser agents can use 17 WebMCP tools to search, generate and edit assets, simulate growth, configure wind, bake impostors, build forests and prepare exports. Open Workspace or Projects to inspect the tools. The same commands are available through the local JavaScript API.
- Create seeded grass tiles from nine presets with six soil materials, three geometry budgets and adjustable variation. Export the GLB, five seamless maps and a reloadable recipe. Forests use instanced grass near the camera.
- Added 40 bushes across five collections and six new shrub growth forms. The catalogue now contains 975 assets, including 500 trees and 100 shrubs. Existing IDs remain stable.
- Preview leaf flutter with wind strength, speed and direction controls. Export GLB leaf weights and the matching Three.js shader.
- Changing impostor methods clears the previous capture immediately. A cancelled or failed bake cannot leave an old impostor on screen.
- Search dropdowns from a keyboard or touchscreen. Alpine, Ember, Lagoon and Orchid bring the editor to 12 themes plus Follow system.

## New in 2.5.0

- Browse 295 additional trees, including 24 material studies. The catalogue now has 500 trees and 935 assets. Existing asset IDs remain stable.
- Select from 25 procedural bark surfaces. Adjust the grain, furrows, rough base and young bark. Raised strips follow the trunk during skeletal animation.
- Transfer foliage between 560 trees and shrubs. Edit leaf outlines, veins, margins, spacing, curvature and growth. Add flowers, fruit or cones and set leaf roughness independently of bark.
- Choose eight editor themes from the palette button. Hover or use the keyboard to preview them, or follow the system setting. Preferences stay on your device.
- Windswept trees in a mixed stand now face a common prevailing wind. Existing recipes still load. Retuned procedural surfaces may change the appearance of older designs.

## New in 2.4.0

- **Export → Skeletal mesh** creates a skinned GLB or glTF for 531 trees and flexible plants. Choose a bone budget and optionally include a looping wind animation.
- Preview one, three or nine instances. Drag a branch to bend it and watch it settle. Check joint placement, wind strength, speed, direction and contact radius before export.
- The Three.js module now provides `createTreeRig`, `createWindClip` and `createSkinnedInstances`. Load the exported model or generate a rig from a recipe. The runtime shares geometry and uses a separate GPU skinning palette for each instance.

## New in 2.3.0

- Choose **Export → Roblox Studio** on any individual model. Rotate the preview and check its height in studs before downloading.
- **Textured mesh** creates a GLB with embedded textures, vertex colours and up to 20,000 triangles per MeshPart. Choose Game or Mobile for fewer triangles.
- **Editable blocks** creates a native RBXMX model of anchored, coloured parts. Pick one of five grid sizes, check the part count and optionally turn on collisions.

## New in 2.2.0

- Browse 72 new models across nine collections, from Wollemi Pine and Australian Boab to orchids, shell beds and reef scenery. The original 568 asset IDs stay the same.
- Open **Asset library → All categories** to find the original trees, shrubs, grasses and wildflowers. All 640 models now belong to a collection.
- Search across names and tags with phrases such as **Australia orchid** and **red fan**. The **Fern** tree category now shows just the two tree ferns.
- Compare the new models in **Details** for measured triangle counts at default, Game and Mobile quality.

## New in 2.1.0

- Open [**Effects**](https://github.com/SamG-Coder/ProcThreeTree/blob/v2.1.0/docs/studio.md#model-effects) beside **Compare**. Layer one season, one environment and one damage effect. Each has its own strength control.
- Pause the motion, toggle the original or drag the split to compare both sides from the same camera. Adjust the view while the test runs.
- All 12 effects are temporary. They start off and stay out of projects, shared links, undo history, model and image exports, and impostor bakes.

## New in 2.0.1

- Keep the current impostor visible while changing methods, presets, capture settings or the model itself. The preview updates automatically once the new tiles are ready.
- Keep **Follow camera** active when editing LOD switches. Select **Mesh** to cancel a pending bake.
- Atlas inspection and exports wait for the latest capture. If a bake exceeds the memory limit, the last successful preview stays on screen.

## New in 2.0.0

- [Browse 140 new models](https://samg-coder.github.io/ProcThreeTree/?collection=nature), including cacti, bamboo, fungi, fallen timber, aquatic plants and rock formations. The original 428 preset IDs stay the same.
- [Compare ten tree conditions](https://github.com/SamG-Coder/ProcThreeTree/blob/v2.0.0/docs/nature.md#tree-conditions) on all 197 trees. Choose **Shape → Growth form** and switch back to Natural to restore the original tree.
- Choose **LODs → Advanced impostors** to adjust capture angles, edge quality, frame blending, parallax and lighting. [Compare the six presets](https://github.com/SamG-Coder/ProcThreeTree/blob/v2.0.0/docs/impostors.md), inspect individual atlas tiles and export five separate PNG channels.
- Project links, saved recipes, atlas metadata and LOD bundles retain the new settings. Existing v1 recipes and atlases keep their defaults.

## New in 1.7.1

- [Compare the fern materials](https://github.com/SamG-Coder/ProcThreeTree/blob/v1.7.1/docs/ferns.md#fern-materials). All 16 species have softer highlights, varied pigment, branching veins and fine edge wear.
- Broad blades have integrated tapered midribs. Sword and Boston ferns have slimmer leaflets, while maidenhairs have rounded, scalloped fans.
- Adjust **Vein strength** and **Blemishes** under **Material**. Distant views now pick up leaf colour and roughness from the same procedural surfaces.

## New in 1.7.0

- [Browse 16 new ferns](https://samg-coder.github.io/ProcThreeTree/?collection=ferns) in four collections. Filter by region, habitat and growth variant or plant a fern understorey in Forest.
- Inspect a single 3D frond. Tune its width, arch and unfurling, then compare the result with [the photo guide](https://github.com/SamG-Coder/ProcThreeTree/blob/v1.7.0/docs/ferns.md).
- Generate lightweight fern cards from the same seeded geometry for mobile and distance LODs. Existing asset IDs are unchanged.

## New in 1.6.2

- Keep lower grain leaves above ground and connect cabbage, lettuce and strawberry crowns to the soil. Check root height across all 160 crop and growth variant combinations.

## New in 1.6.1

- [Review all 32 crop models with their photo references](https://github.com/SamG-Coder/ProcThreeTree/blob/v1.6.1/docs/crops.md#photo-review). Grain heads, fruit clusters, runners, wrapper leaves and root crowns have new geometry.
- Compare leaf veins, skin texture and surface roughness in the closer, more elevated crop view.
- Distant cards now project the crop mesh from multiple angles with depth testing. The first three views match across Close-up and Balanced.

## New in 1.6.0

- [Browse 32 crops](https://samg-coder.github.io/ProcThreeTree/?collection=crops) across four collections. Inspect 3D plants up close and use procedural cards in the distance.
- [Filter by Edible](https://samg-coder.github.io/ProcThreeTree/?tags=edible) across crops, trees and shrubs.
- Choose **Compare** and pick a second asset. Inspect both models together with linked cameras, individual framing or true scale. Portrait layouts stack the views.

## New in 1.5.1

- Keep the four bracts separate across the entire canopy of [Flowering Dogwood](https://samg-coder.github.io/ProcThreeTree/?species=Flowering%20Dogwood) and [Kousa Dogwood](https://samg-coder.github.io/ProcThreeTree/?species=Kousa%20Dogwood). The outer blooms now retain the notched or pointed tips visible in the close-up.

## New in 1.5.0

- [Browse 100 new plants](https://samg-coder.github.io/ProcThreeTree/?collection=flora) in ten field collections. Each collection includes four trees, two shrubs, two grasses and two wildflowers.
- Compare four-bracted dogwoods, longleaf pine tufts, berry clusters, bottlebrush spikes and the seed heads of Blue Grama and Northern Sea Oats.
- Inspect 3D flowers including Wild Columbine, Common Snowdrop, Wild Daffodil, Great White Trillium and African Lily. Distant LODs use matching procedural cutouts.
- Filter forests by regional tags such as `great-lakes` and `eastern-australia`. Existing asset IDs and preset seeds are preserved.

[Species gallery and modelling notes](https://github.com/SamG-Coder/ProcThreeTree/blob/v1.5.0/docs/field.md)

## New in 1.4.1

- Choose Fit or seven fixed world spans beside Perspective in Mesh, Path trace, Impostor and Forest, including on mobile.
- Compare plants and rocks at the same scale across selections. Forest keeps its own scale and Fit returns to Overview.

## New in 1.4.0

- [Explore 50 new species](https://samg-coder.github.io/ProcThreeTree/?collection=regions) in ten regional palettes. The library now has 146 trees, 40 shrubs, 36 grasses, 38 wildflowers and 20 rocks.
- Switch back to recent models faster with a bounded cache for generated geometry and textures. The existing 230 asset IDs stay unchanged.
- Control the rim light and ground fill in Mesh. Leaf backlighting follows shadow visibility.
- [Path trace](https://samg-coder.github.io/ProcThreeTree/?view=path) starts at native viewport resolution, 128 samples and four bounces. Early denoising fades out at 16 samples. Lower the resolution cap on slower GPUs.
- Adjust indirect light and leaf transmission. The tracer now follows glossy reflections, filters sunlight through foliage and supports up to eight bounces.

## New in 1.3.1

- [Compare the rock surfaces](https://github.com/SamG-Coder/ProcThreeTree/blob/v1.3.1/docs/rocks.md#surface-comparison). All 20 presets have new shapes, irregular fractures, mineral detail and 1024 × 1024 maps by default. Existing project files keep their chosen texture size.
- Rocks open with a fixed 4 m view. Choose a span from 15 cm to 60 m, opt into Fit or press **F** to frame one model.
- Selecting a different model keeps manual zoom, pan and orbit. Inspection views follow the corresponding feature when available.

## New in 1.3.0

- [Browse 20 rocks](https://samg-coder.github.io/ProcThreeTree/?collection=rocks) including eight boulders, six stones and six pebbles. Choose natural, worn, fractured or polished finishes.
- Edit dimensions, erosion, pores, mineral colours and surface relief. Export one visible mesh with PBR textures, game LODs and optional impostors.
- [Sort all 230 models by date](https://samg-coder.github.io/ProcThreeTree/?library=details&sort=updated-desc). Details shows Created and Last updated in local time on desktop and mobile.
- Try a [rocky riverbank](https://samg-coder.github.io/ProcThreeTree/?collection=riverbank&view=forest&count=80&seed=734). Existing plant IDs and plant-only catalogue queries are preserved.

## New in 1.2.0

- [Browse 24 new species](https://samg-coder.github.io/ProcThreeTree/?collection=landscapes) across six regions. The catalogue now includes 126 trees, 30 shrubs, 26 grasses and 28 wildflowers. Existing species keep their IDs.
- Choose a **Landscape palette** in the category menu to generate mixed prairie, heathland, dune, savanna, montane or floodplain scenes.
- Inspect Coast Banksia spikes, paired Mopane leaflets and six new 3D wildflowers. Grass cards include paired seed heads, radiating spinifex heads and bamboo leaves with pale margins.
- Compare the new presets by their default, Game and Mobile triangle counts. [View the gallery and references](https://github.com/SamG-Coder/ProcThreeTree/blob/v1.2.0/docs/landscapes.md).

## New in 1.1.0

- Float, resize, dock, collapse and swap the plant library and inspector. The editor remembers your layout on the device.
- Choose **Workspace → Compare species** or **Plant library → Details** to compare presets and sort by category, region, botanical name, height, foliage or default, Game and Mobile triangle counts.
- Resize mobile drawers by touch, swipe the title bar out to dismiss them and use the filter button to make more room for results.
- Geometry counts use the default presets. Sorting and layout changes avoid regenerating meshes. The status bar continues to report the current model.

## Fixed in 1.0.1

- Removing a recent design now preserves changes made in another tab while the Projects dialog was open.
- The Projects and texture preview dialogs now display their close icons correctly.

## New in 1.0.0

- Recover recent plant and forest designs from **Projects**, share a link, or keep a versioned JSON file. Older unversioned plant recipes still open.
- Undo and redo changes to the LOD, atlas and collision settings.
- Add optional trunk or main-limb collision capsules to individual tree exports. The same shapes work across the LOD chain.
- Download the standalone editor and the tested Three.js package from this release.

## Downloads

Extract **TreeGen.zip** and open **TreeGen.html** in a WebGL2 browser. For the library, download **threejs-tree-gen-2.5.0.tgz** and run the following command from your app.

```sh
npm install three@0.187.0 ./threejs-tree-gen-2.5.0.tgz
```

**SHA256SUMS** covers both downloads and the deployed editor. The ZIP contains the same HTML as the site's index.html.

## Compatibility

The editor targets WebGL2. Forest buffers can be consumed by other renderers. Growth and collision are procedural approximations. Your engine must create physics bodies from the exported capsule data. Large forests, high-resolution atlases and path tracing depend on the device's available memory.
