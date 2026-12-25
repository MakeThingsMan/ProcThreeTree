# Import a tree into Unity

Tested with Unity 6000.6.7f1 in the Built-in, URP and HDRP pipelines. [Watch the recording (0:40)](https://youtu.be/30V00_FTOcY)

1. In Package Manager, choose **Install package from disk**. Select `plugins/unity/package.json` from the [engine kit](https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.24.0/TreeGen-Engines.zip) and keep that folder in place.
2. Copy `Oak.treegen` into Assets. Drag the imported root into the scene. Inspect its **LODGroup**, or add it as a Terrain tree prototype.
3. Select a Wind Zone and choose **Tools → TreeGen → Bind Wind Zone**. Bind one per scene. Try Main at 0, then 2. For spherical wind, place the tree inside the zone radius.

![Two oak instances on Unity Terrain](../images/screens/terrain.webp)

## Check your import

The sample has three LODs and 22 collision capsules. The trunk stays rooted while the canopy moves.

- **Grey or washed-out leaves:** use Linear colour space. Only albedo is sRGB.
- **No colliders:** in Studio set **LODs → Collision** to **Trunk** or **Trunk + limbs**, then export the `.treegen` file again. The importer adds a CapsuleCollider for each capsule.
- **No wind:** bind a Wind Zone, then check its Main value.

[More fixes](../reference/troubleshooting.md) · [Material settings and tests](plugins.md#unity) · [Export a whole scene](scene-projects.md)
